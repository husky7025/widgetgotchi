// (agy) backup v1 — 이전 설정 백업과 전체 백업을 읽고, 복원 실패 시 이전 파일로 되돌린다.
const fs = require('fs');
const path = require('path');
const { writeJson, isBlocked, allowWrites } = require('./jsonStore');
const { sanitizeNote, MAX_NOTES } = require('./tools/(agy)notesStore_v1');
const { sanitizeEvent, MAX_EVENTS } = require('./tools/(agy)calendarStore_v1');
const { normalizeUrl, isLaunchablePath, MAX_ITEMS } = require('./tools/(agy)launcherStore_v1');
const LIMIT = 128 * 1024 * 1024;
const filters = [{name:'위젯고치',extensions:['json']}];

function check(valid) {
  if (!valid) throw Error('백업 파일이나 저장 위치를 확인하세요.');
}

function checkedList(items, max, clean, seen = new Set()) {
  check(Array.isArray(items) && items.length <= max);
  return items.map(item => {
    const value = clean(item);
    check(value && typeof value.id === 'string' && value.id && !seen.has(value.id));
    seen.add(value.id);
    return value;
  });
}

function toolFiles(tools, data) {
  const seen = new Set();
  const { sites, apps, kakaoPath } = data.launcher;
  const validPath = p => isLaunchablePath(p, () => true);
  check(!kakaoPath || (validPath(kakaoPath) && /\\kakaotalk\.exe$/i.test(kakaoPath)));
  return [
    ...(data.desk ? [[tools.desk.store.filePath,require('./tools/(agy)deskStore_v1').clean(data.desk)]] : []),
    [tools.notes.filePath, {version:1, notes:checkedList(data.notes,MAX_NOTES,sanitizeNote)}],
    [tools.calendar.filePath, {version:1, events:checkedList(data.events,MAX_EVENTS,sanitizeEvent)}],
    [tools.launcher.filePath, {
      version:1, kakaoPath,
      sites:checkedList(sites,MAX_ITEMS,s => normalizeUrl(s.url) && s,seen),
      apps:checkedList(apps,MAX_ITEMS,a => validPath(a.path) && a,seen),
    }],
  ];
}

function imagesOf(config) {
  return new Set([config.customImage, ...(config.images || []).map(i => i.file)].filter(Boolean));
}

function copyImages(dir, next, images, created) {
  const names = new Map();
  let serial = Date.now();
  for (const name of imagesOf(next)) {
    const encoded = images[name];
    check(typeof encoded === 'string');
    const bytes = Buffer.from(encoded, 'base64');
    check(bytes.length && bytes.length <= 10 * 1024 * 1024 && bytes.toString('base64') === encoded);
    let fresh;
    do { fresh = 'custom-character-' + serial++ + path.extname(name); }
    while (fs.existsSync(path.join(dir, fresh)));
    const target = path.join(dir, fresh);
    fs.writeFileSync(target, bytes, {flag:'wx'});
    created.push(target);
    names.set(name, fresh);
  }
  if (next.customImage) next.customImage = names.get(next.customImage);
  for (const img of next.images || []) img.file = names.get(img.file);
}

function commit(files) {
  const undo = [];
  try {
    for (const [file, value] of files) {
      const previous = fs.existsSync(file) ? fs.readFileSync(file) : null;
      check(writeJson(file, value, !isBlocked(file), true));
      undo.push([file,previous]);
    }
    for (const [file] of files) allowWrites(file);
  } catch (error) {
    for (const [file,previous] of undo.reverse()) {
      if (!previous) fs.unlinkSync(file);
      else {
        fs.writeFileSync(file + '.restore', previous);
        fs.renameSync(file + '.restore',file);
      }
    }
    throw error;
  }
}

function createTransfer(cleanConfig) {
  return async function transfer(kind, ctx) {
    const {dialog, growth, configFile, tools, defaults} = ctx;
    const dir = path.dirname(configFile);
    const current = () => ctx.getConfig ? ctx.getConfig() : ctx.config;
    if (kind === 'backup') {
      const {filePath} = await dialog.showSaveDialog({defaultPath:'WidgetGotchi-backup.json', filters});
      if (!filePath) return;
      check(![configFile,growth.filePath,tools?.desk?.store.filePath,tools?.notes.filePath,tools?.calendar.filePath,tools?.launcher.filePath]
          .some(f => f && (isBlocked(f) || path.resolve(f).toLowerCase() === path.resolve(filePath).toLowerCase())));
      if (tools) check((await tools.sync?.()) !== false);
      const config = current();
      check(!imagesOf(config).has(path.basename(filePath).toLowerCase()) || path.dirname(filePath).toLowerCase() !== dir.toLowerCase());
      const data = {format:'WidgetGotchi/1', config, growth:growth.state};
      if (tools) {
        check(tools.flush() !== false);
        const {sites, apps, kakaoPath} = tools.launcher;
        Object.assign(data, {format:'WidgetGotchi/2',desk:tools.desk?.store.data,notes:tools.notes.list(),events:tools.calendar.events,
          launcher:{sites,apps,kakaoPath},images:{}});
      }
      const names = tools ? [...imagesOf(cleanConfig(config))] : [];
      await new Promise((resolve, reject) => {
        const { Worker } = require('node:worker_threads');
        const worker = new Worker(path.join(__dirname, '(agy)backupWorker_v1.js'), {
          workerData: { data, dir, names, filePath, limit: LIMIT }
        });
        worker.once('error', reject);
        worker.once('exit', code => code ? reject(Error('백업 저장 실패')) : resolve());
      });
      return {saved:true};
    }

    const {filePaths} = await dialog.showOpenDialog({properties:['openFile'],filters});
    const file = filePaths[0];
    if (!file) return;
    check(fs.statSync(file).size <= LIMIT);
    const data = JSON.parse(fs.readFileSync(file,'utf8'));
    if (data.format === 'TokenGotchi/1') return {error:true,reason:'other-app'};
    const full = data.format === 'WidgetGotchi/2';
    check((full || data.format === 'WidgetGotchi/1') && data.config?.petName?.trim() && Number.isFinite(data.growth?.points));
    const next = cleanConfig(data.config);
    const files = full ? toolFiles(tools,data) : [];
    const answer = await dialog.showMessageBox({
      type:'question', message:full ? '설정·성장 기록·메모·일정·즐겨찾기·할 일·상용구를 교체하고 도구 창을 닫을까요?' :
        '현재 설정과 성장 기록을 백업 내용으로 바꿀까요?',
      detail:full ? '신뢰하는 백업만 복원하세요. 입력 중인 일정은 먼저 저장하세요.' : '메모와 일정, 실행 목록은 유지됩니다.',
      buttons:['취소','복원'],defaultId:0,cancelId:0,
    });
    if (answer.response !== 1) return;
    check((await tools?.sync?.()) !== false);
    check((isBlocked(growth.filePath) || growth.flush()) && (!tools || tools.flush()));
    const created = [];
    let config;
    try {
      if (full) {
        check(data.images && typeof data.images === 'object');
        copyImages(dir,next,data.images,created);
      } else {
        delete next.customImage;
        delete next.images;
      }
      config = {...(full ? defaults : current()), ...next};
      if (config.character === 'custom' && !config.customImage) config.character = 'rat';
      commit([...files,[growth.filePath,data.growth],[configFile,config]]);
    } catch (error) {
      for (const f of created) fs.rmSync(f,{force:true});
      throw error;
    }
    growth._load();
    growth.pending = [];
    growth.achieved = [];
    if (full) tools.reload();
    return {next:config};
  };
}
module.exports = {createTransfer};

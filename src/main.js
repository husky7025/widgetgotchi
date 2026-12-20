const { app, BrowserWindow, ipcMain, Tray, screen, nativeImage, dialog, powerMonitor } = require('electron');
// Windows 투명 창은 가속을 강제로 끄면 캔버스가 그려져도 화면에 표시되지 않을 수 있다.
const path = require('path');
const fs = require('fs');
const { Growth } = require('./growth');
const { readJson, writeJson, blocked, recovered, isBlocked } = require('./jsonStore');
const { createStartup } = require('./startup');
const { renderPawIcon } = require('./(agy)pawIcon_v1');

let mainWindow = null;
let tray = null;
let isQuitting = false;

const PET_WIN_W = 420;
const PET_BASE_SIZE = 88; // pet.js 의 BASE_PIXEL(5.5) * 16
const PET_HEADROOM = 382; // 펫 위 말풍선·상태창 공간


let growth = null; // 앱 준비 후 만든다
const startup = createStartup({ app, appDir: path.join(__dirname, '..') });

const DEFAULT_CONFIG = {
  character: 'cat', // 'cat' | 'bot' | 'slime' | ... | 'custom' (목록은 (agy)preferences_v1.js)
  customImage: null, // userData 폴더에 복사해 둔 내 이미지 파일 이름
  petName: '위젯냥',
  scale: 2, // 0.85 | 1 | 1.25 | 1.5 | 2
  roamMode: 'taskbar', // 'taskbar' | 'free' | 'stay'
  // 해금한 외형 중 직접 고른 항목 (slot -> 해금 레벨 | null)
  wardrobe: {},
  // 장식 위치 보정 (캐릭터 -> {head,face,body: {x,y,s}})
  decorFit: {},
  menuItems: [...require('./(agy)preferences_v1').MENU_IDS], // 원형 메뉴에 보일 항목과 순서
  alwaysOnTop: true, opacity: 1, monitorId: "",
};

let config = { ...DEFAULT_CONFIG };

function getConfigPath() {
  return path.join(app.getPath('userData'), 'widgetgotchi-config.json');
}

function loadConfig() {
  const raw = readJson(getConfigPath(), v => typeof v.petName === "string" && !!v.petName.trim());
  config = { ...DEFAULT_CONFIG, ...sanitize(raw), menuVersion: 2 };
  if (raw?.menuVersion !== 2) config.menuItems = [...DEFAULT_CONFIG.menuItems];
}

function saveConfigToDisk() {
  return writeJson(getConfigPath(), config);
}

const IMAGE_TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function getCustomImagePath() {
  if (!config.customImage) return null;
  const p = path.join(app.getPath('userData'), path.basename(config.customImage));
  return fs.existsSync(p) ? p : null;
}

function readCustomImage() {
  const p = getCustomImagePath();
  if (!p) return null;
  const type = IMAGE_TYPES[path.extname(p).slice(1).toLowerCase()];
  try {
    return `data:${type};base64,${fs.readFileSync(p).toString('base64')}`;
  } catch {
    return null;
  }
}

// 고른 이미지를 userData 로 복사해 두어 원본을 옮겨도 계속 보이게 한다
async function pickCustomImage() {
  const picked = await dialog.showOpenDialog(mainWindow, {
    title: '캐릭터로 쓸 이미지 고르기',
    properties: ['openFile'],
    filters: [{ name: '이미지', extensions: Object.keys(IMAGE_TYPES) }],
  });
  if (picked.canceled || !picked.filePaths.length) return {};

  const source = picked.filePaths[0];
  const ext = path.extname(source).slice(1).toLowerCase();
  if (!IMAGE_TYPES[ext]) return { error: 'PNG, JPG, WEBP, GIF 파일만 쓸 수 있어요' };

  try {
    if (fs.statSync(source).size > MAX_IMAGE_BYTES) return { error: '10MB 이하 이미지를 골라 주세요' };
    const name = `custom-character-${Date.now()}.${ext}`;
    fs.copyFileSync(source, path.join(app.getPath('userData'), name));
    const images = [...(config.images||[])];
    if (config.customImage && !images.some(i=>i.file===config.customImage)) images.push({file:config.customImage,label:'기존 이미지'});
    images.push({file:name,label:path.parse(source).name});
    const next = applyConfig({ character: 'custom', customImage: name, images });
    if (next.saveFailed) return { error: '이미지 설정을 저장하지 못했어요.' };
    // 이전 설정 백업이 가리키는 이미지도 보존한다.
    return { config: next };
  } catch {
    return { error: '이미지를 불러오지 못했어요' };
  }
}

function createTrayIcon() {
  const size = 32;
  const buf = renderPawIcon(size, { format: 'bgra' });
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

let lastWorkArea = null;
let lastWorkAreasKey = '';

function sameRect(a, b) {
  return Boolean(a && b && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);
}

// 연결된 모든 모니터의 작업 영역 목록을 반환한다
function getAllWorkAreas() {
  if (selected()) return [selected().workArea];
  return screen.getAllDisplays().map((d) => d.workArea);
}

// 펫 창이 있는 모니터의 작업 영역을 반환한다 (멀티 모니터 지원)
function getWorkArea(bounds) {
  if (selected()) return selected().workArea;
  const rect = bounds || (mainWindow && !mainWindow.isDestroyed() ? mainWindow.getBounds() : null);
  const display = rect ? screen.getDisplayMatching(rect) : screen.getPrimaryDisplay();
  return display.workArea;
}

function syncWorkArea(bounds, force = false) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const wa = getWorkArea(bounds);
  const areas = getAllWorkAreas();
  const areasKey = JSON.stringify(areas);
  if (force || !sameRect(wa, lastWorkArea) || areasKey !== lastWorkAreasKey) {
    lastWorkArea = wa;
    lastWorkAreasKey = areasKey;
    mainWindow.webContents.send('workarea-change', { workArea: wa, workAreas: areas });
  }
}

function getPetWinHeight() {
  return Math.round(PET_HEADROOM + PET_BASE_SIZE * (Number(config.scale) || 1));
}

function createWindow() {
  const wa = getWorkArea();
  const winH = getPetWinHeight();
  const startX = Math.round(wa.x + wa.width * 0.5 - PET_WIN_W / 2);
  const startY = Math.round(wa.y + wa.height - winH);

  mainWindow = new BrowserWindow({
    x: startX,
    y: startY,
    width: PET_WIN_W,
    height: winH,
    transparent: true,
    frame: false,
    alwaysOnTop: config.alwaysOnTop,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setAlwaysOnTop(config.alwaysOnTop, 'screen-saver');

  mainWindow.webContents.on('console-message', (_e, level, message, line) => {
    console.log(`[renderer:${level}] ${message} (L${line})`);
  });

  mainWindow.once('ready-to-show', () => {
    visibility();
    mainWindow.setAlwaysOnTop(config.alwaysOnTop, 'screen-saver');
    console.log('[main] window shown at', mainWindow.getBounds());
  });

  // Electron 35.5.0 이후 버그(electron/electron#47946): 투명 창이 포커스를 잃으면
  // Windows 제목 표시줄이 그려진다. 배경을 다시 투명으로 지정하면 사라진다.
  const keepTransparent = () => mainWindow.setBackgroundColor('#00000000');
  mainWindow.on('blur', () => {
    keepTransparent();
    // 밖을 눌러 포커스를 잃으면 육성·원형 메뉴를 접는다 (트레이 클릭과의 순서는 렌더러가 처리한다)
    sendPetCommand({ type: 'collapse' });
  });
  mainWindow.on('focus', keepTransparent);

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      hidePet();
    }
  });

  const onDisplayChange = () => syncWorkArea(null, true);
  screen.on('display-metrics-changed', onDisplayChange);
  screen.on('display-added', onDisplayChange);
  screen.on('display-removed', onDisplayChange);
}

function updateTrayTooltip() {
  if (!tray) return;
  const { level } = growth.snapshot();
  tray.setToolTip(`위젯고치 (${config.petName}) · Lv.${level}`);
}

const { globalShortcut } = require('electron');

const { sanitize, transfer } = require('./(agy)preferences_v1');
const dataPath = name => path.join(app.getPath('userData'),name+'.json');
let quiet = false, full = false, asleep = false, stopWatch;
let quitting = false, lastWarning = 0;
function warn(message = '저장 실패 · 잠시 후 다시 시도합니다') {
  if (quitting || quiet || full || !tray || Date.now()-lastWarning < 10000) return;
  lastWarning = Date.now();
  tray.displayBalloon({title:'위젯고치',content:message});
}
function selected() {
  return screen.getAllDisplays().find(d => String(d.id) === config.monitorId);
}
function visibility() {
  if (!mainWindow || mainWindow.isDestroyed() || quitting) return;
  if (quiet || full || asleep) mainWindow.hide();
  else if (!mainWindow.isVisible()) mainWindow.showInactive();
  updateTrayMenu();
}
function presentation() {
  quiet = !quiet;
  visibility();
}
function desktopSettings() {
  mainWindow.setOpacity(config.opacity || 1);
  if (config.autoHide && !stopWatch && process.platform==='win32') {
    stopWatch = tools.watchFullscreen(on => {
      if (full !== on) { full = on; visibility(); }
    });
  } else if (!config.autoHide && stopWatch) {
    stopWatch();
    stopWatch = null;
    full = false;
    visibility();
  }
  globalShortcut.unregisterAll();
  if (config.shortcuts) {
    for (const [key,fn] of Object.entries({
      P:presentation, G:summonPet
    })) {
      if (!globalShortcut.register('Control+Alt+'+key,fn)) warn('단축키 충돌 · Ctrl+Alt+'+key);
    }
  }
}
// 돌봄 한 번을 처리한다. 물주기는 과열을 식히고, 성장은 쓰담·간식보다 적게(0.5점) 올린다.
function performCare(kind) {
  if (kind === 'water') {
    // 과열은 늘 식히고, 성장 게이지는 하루 한도 안에서만 조금 찬다
    return growth.water();
  }
  return growth.care(kind);
}

// 잠들면 화면에서 사라지고 트레이에만 남는다
function hidePet() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  asleep = true;
  mainWindow.hide();
  updateTrayMenu();
}

// 자고 있으면 깨워서 화면에 다시 보인다
function wakePet() {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isVisible()) return false;
  asleep = false;
  if (quiet || full) return false;
  mainWindow.show();
  sendPetCommand({ type: 'wake' });
  updateTrayMenu();
  return true;
}

async function careFromTray(kind) {
  wakePet();
  sendPetCommand({ type: 'care', result: performCare(kind) });
}

// 현재 마우스 커서가 있는 모니터 중앙으로 펫을 소환한다
function summonPet() {
  wakePet();
  const wa = selected()?.workArea || screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const areas = getAllWorkAreas();
  lastWorkArea = wa;
  lastWorkAreasKey = JSON.stringify(areas);
  sendPetCommand({ type: 'summon', workArea: wa, workAreas: areas });
}

function sendPetCommand(cmd) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('pet-command', cmd);
  }
}

function updateTrayMenu() {
  if (!tray || quitting) return;
  require('./(agy)tray_v1')({
    tray, config, mainWindow, quiet, presentation, applyConfig, careFromTray, wakePet,
    sendPetCommand, summonPet, getCustomImagePath, pickCustomImage,
    openTool: (id) => {
      // 발표 모드·전체화면에서는 펫을 깨우지 않는다 (도구 창은 따로 떠서 그대로 열린다)
      try {
        if ((quiet || full) && ['timer','clipboard','todo','favorites'].includes(id)) {
          tray.displayBalloon({title:'위젯고치',content:'발표 모드나 전체 화면을 종료한 뒤 열어 주세요.'});
          return;
        }
        if (!quiet && !full && id!=='capture') wakePet();
        tools?.openTool(id); sendPetCommand({ type: 'tool-used', id }); } catch { /* 열지 못하면 조용히 넘어간다 */ }
    }
  });
}

function applyConfig(partial, restored = false) {
  if (!restored) partial = sanitize(partial);
  const moved = 'monitorId' in partial && partial.monitorId !== config.monitorId;
  // 내 이미지를 바꾸면 그 그림에 맞춰 둔 장식 위치는 맞지 않으므로 초기화한다
  if (!restored && partial.customImage && partial.customImage !== config.customImage && config.decorFit?.custom) {
    const { custom, ...rest } = config.decorFit;
    partial.decorFit = 'decorFit' in partial ? { ...partial.decorFit } : rest;
    delete partial.decorFit.custom;
  }
  const previous = config;
  config = restored ? { ...partial, menuVersion: 2 } : { ...config, ...partial };
  if (!restored && !saveConfigToDisk()) {
    config = previous;
    return { ...config, saveFailed: true };
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    desktopSettings();
    if (moved) { syncWorkArea(null,true); summonPet(); }
    updateTrayMenu();
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    if ('alwaysOnTop' in partial) mainWindow.setAlwaysOnTop(config.alwaysOnTop, 'screen-saver');
    mainWindow.webContents.send('config-update', config);
  }
  if ('petName' in partial || 'character' in partial || 'customImage' in partial) {
    updateTrayMenu();
    updateTrayTooltip();
  }
  return config;
}

function setupTray() {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('위젯고치');
  tray.on('click', () => {
    // 자고 있으면 깨우기만 하고, 깨어 있으면 상태창을 여닫는다
    if (!wakePet()) sendPetCommand({ type: 'toggle-hud' });
  });
  updateTrayMenu();
}

let tools = null;
let syncService = null; // 여러 PC 동기화(선택 기능)
let syncing = false;
let idleTimer = null, retryTimer = null, transferring = false, quitAfterTransfer = false;
// 여러 PC 동기화: 로그인하지 않으면 아무 일도 하지 않는다. 화면은 항목 종류만 보내고 서버 통신은 모두 여기서 한다.
function setupSync() {
  const { safeStorage, net, shell } = require('electron');
  // 포장된 앱의 package.json 에는 build 항목이 없으므로 이름으로 판을 구분한다(공개판 이름: widgetgotchi-public, userData 폴더와 같은 이름)
  const edition = /-public$/.test(require('../package.json').name || '') ? 'public' : 'full';
  const { createAuthStore, createApi } = require('./(agy)syncClient_v1');
  const { createAdapters } = require('./(agy)syncAdapters_v1');
  const { createService } = require('./(agy)syncService_v1');
  const dir = app.getPath('userData');
  const authStore = createAuthStore({ file: path.join(dir, 'sync-auth.bin'), safeStorage });
  const api = createApi({ fetch: (url, init) => net.fetch(url, init), getToken: () => authStore.load()?.token });
  const adapters = createAdapters({
    edition, getConfig: () => config, applyConfig: (partial) => applyConfig(partial), sanitizeConfig: sanitize, growth, tools,
    onGrowthApplied: (snapshot) => sendPetCommand({ type: 'growth-update', growth: snapshot }),
  });
  syncService = createService({
    api, authStore, adapters, edition, stateFile: path.join(dir, 'sync-state.json'),
    openExternal: (url) => shell.openExternal(url),
    onStatus: (s) => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('sync-status', s); },
  });
  // 처리방침은 고정 주소만 연다(화면이 보낸 주소는 쓰지 않는다)
  ipcMain.on('sync-privacy', () => { shell.openExternal(require('./(agy)syncClient_v1').SERVER_URL + '/privacy'); });
  ipcMain.handle('sync-status', () => syncService.status());
  ipcMain.handle('sync-login', () => syncService.login());
  ipcMain.handle('sync-cancel', () => syncService.cancelLogin());
  ipcMain.handle('sync-now', async () => { await syncService.syncNow(); return syncService.status(); });
  ipcMain.handle('sync-logout', () => syncService.logout());
  ipcMain.handle('sync-resolve', async (_, choice) => { await syncService.resolve(choice); return syncService.status(); });
  ipcMain.handle('sync-delete', async () => {
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: 'warning', buttons: ['취소', '계정 삭제'], defaultId: 0, cancelId: 0,
      message: '클라우드의 계정과 저장된 데이터를 모두 지울까요?',
      detail: '다른 PC의 연결도 모두 해제돼요. 이 PC의 설정·성장 기록은 그대로 남아요. 되돌릴 수 없어요.',
    });
    if (response !== 1) return syncService.status();
    await syncService.deleteAccount();
    return syncService.status();
  });
}

function setupIPC() {
  ipcMain.handle('monitors',()=>screen.getAllDisplays().map((d,i)=>({id:String(d.id),name:(i+1)+' · '+d.bounds.width+'×'+d.bounds.height})));
  ipcMain.handle('transfer',async (_,kind)=>{
    if (syncing || transferring || !['backup','restore'].includes(kind)) return;
    transferring = true;
    const release = await (syncService?.hold() ?? (() => {})); // 진행 중인 동기화가 끝난 뒤에 복원한다
    try {
      const result = await transfer(kind,{dialog,getConfig:()=>config,defaults:DEFAULT_CONFIG,tools,growth,configFile:getConfigPath()});
      if (result?.next) {
        applyConfig(result.next, true);
        syncService?.onRestore(); // 복원한 내용이 클라우드 내용으로 되돌려지지 않게 고를 때까지 멈춘다
        return {growth:growth.snapshot(), config};
      }
      return result;
    } catch { return {error:true}; } finally {
      release();
      transferring = false;
      if (quitAfterTransfer) { quitAfterTransfer = false; setImmediate(() => app.quit()); }
    }
  });
  ipcMain.handle('get-initial-state', async () => {
    const bounds = mainWindow ? mainWindow.getBounds() : { x: 400, y: 400, width: PET_WIN_W, height: getPetWinHeight() };
    const areas = getAllWorkAreas();
    lastWorkAreasKey = JSON.stringify(areas);
    return {
      config,
      growth: growth.snapshot(),
      workArea: getWorkArea(),
      workAreas: areas,
      winBounds: bounds,
      appVersion: app.getVersion(),
    };
  });

  require('./(agy)ipc_v1')({
    getWindow: () => mainWindow, pickCustomImage, readCustomImage,
    applyConfig, performCare, growth, hidePet, startup,
    syncWorkArea, getWorkArea
  });
  tools = require('./(agy)tools_v1').createTools({ electron: require('electron'), userDataDir: app.getPath('userData'), getPetWindow: () => mainWindow,
    restorePet: visibility,
    award: () => growth.rewardDesk(),
    notify: text => { if (tray && !quiet && !full) tray.displayBalloon({title:'위젯고치',content:text}); },
    onToolUsed: (id) => sendPetCommand({ type: 'tool-used', id }) });
  tools.register();
  setupSync();
  ipcMain.on('quit-app', () => {
    app.quit();
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) summonPet();
  });

  app.whenReady().then(() => {
    loadConfig();
    growth = new Growth(path.join(app.getPath('userData'), 'widgetgotchi-growth.json'));
    if (growth.needsInitialSave && !isBlocked(growth.filePath)) growth._save();
    setupIPC();
    createWindow();
    if (blocked.size || recovered.size) {
      const files = [...blocked].map(file => path.basename(file));
      const copies = [...recovered].map(([file, n]) => path.basename(file) + '.bak' + n);
      dialog.showMessageBoxSync({
        type: blocked.size ? 'warning' : 'info',
        message: blocked.size ? '읽지 못한 파일의 저장을 중지했어요.' : '자동 백업에서 데이터를 복구했어요.',
        detail: [
          files.length && files.join(', ') + '\n파일 접근 상태를 확인한 뒤 다시 실행하거나 설정에서 백업을 복원해 주세요.',
          copies.length && '복구에 사용한 사본은 ' + copies.join(', ') + '입니다. 최근 변경 내역을 확인해 주세요.'
        ].filter(Boolean).join('\n')
      });
    }
    tools?.restoreNotes();
    // 사용자가 컴퓨터를 만지지 않은 시간(분)을 펫에게 알린다. 쉬라는 안내·졸음·대사에 쓰인다 (입력 내용은 보지 않는다).
    const pollIdle = () => {
      try {
        const pendingTodo = !quiet && !full && !asleep && mainWindow?.isVisible() &&
          config.todoReminder !== 'off' && tools.desk.store.data.tasks.some(t => !t.done);
        sendPetCommand({ type: 'idle', pendingTodo, minutes: Math.floor(powerMonitor.getSystemIdleTime() / 60) });
      } catch {}
    };
    setTimeout(pollIdle, 3000);
    idleTimer = setInterval(pollIdle, 10000);
    powerMonitor.on('resume', () => { pollIdle(); tools.desk.clock.check(); });
    powerMonitor.on('unlock-screen', pollIdle);
    setupTray();
    syncService?.start();

    desktopSettings();
    retryTimer = setInterval(() => {
      growth.flush();
      if (tools.notes.dirty) void tools.notes.flushAsync();
    }, 5000);
    require('./jsonStore').onFailure(file => warn(
      [growth.filePath, tools.notes.filePath].includes(file)
        ? '저장 실패 · 5초 후 다시 시도합니다' : '저장 실패 · 변경을 확인해 주세요'
    ));
  });

  app.on('before-quit', (e) => {
    if (quitting) return;
    e.preventDefault();
    if (transferring) { quitAfterTransfer = true; return; }
    if (syncing) return;
    syncing = true;
    const pending = tools?.sync();
    // 종료 직전, 올릴 변경이 있으면 잠깐(최대 3초) 클라우드에 올려 본다
    const done = (synced) => (syncService ? syncService.flush().catch(() => {}) : Promise.resolve()).then(() => finishQuit(synced));
    if (pending) pending.then(done);
    else setImmediate(done, true);
  });

  function finishQuit(synced) {
    syncing = false;
    const notesSaved = tools?.flush() ?? true;
    const growthSaved = growth?.flush() ?? true;
    if ((!synced || !notesSaved || !growthSaved) && dialog.showMessageBoxSync({
      type: 'warning', message: '저장하지 못한 메모나 성장 기록이 있어요. 종료하면 사라질 수 있어요.',
      buttons: ['계속 사용', '저장하지 않고 종료'], defaultId: 0, cancelId: 0,
    }) !== 1) return;
    clearInterval(retryTimer);
    syncService?.stop();
    isQuitting = quitting = true;
    globalShortcut.unregisterAll();
    stopWatch?.();
    clearInterval(idleTimer);
    try { tools?.desk.stop(); tools?.closeAll(); } catch {}
    app.quit();
  }
}

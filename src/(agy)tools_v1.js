// (agy) tools v1 — 계산기·포스트잇·달력 독립 창 관리 (메인 프로세스)
// 렌더러는 항목 id와 검사된 값만 보낸다. 어느 창이 보냈는지는 webContents.id 로 확인하고, 포스트잇은 창에 묶인 id 만 고칠 수 있다.
const path = require('path');
const { NotesStore, sanitizePatch } = require('./tools/(agy)notesStore_v1');
const { CalendarStore } = require('./tools/(agy)calendarStore_v1');
const { LauncherStore, normalizeUrl, isLaunchablePath, kakaoCandidates } = require('./tools/(agy)launcherStore_v1');

const {MENU_IDS:TOOL_IDS} = require('./(agy)preferences_v1');
const NOTE_BG = { yellow: '#fff3a8', pink: '#ffd3e0', green: '#cdf2c8', blue: '#cfe6ff', purple: '#e3d4ff' };
const TOOLS_DIR = path.join(__dirname, 'tools');
const page = (name) => path.join(TOOLS_DIR, name);

function intersects(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

// 저장된 위치가 지금 모니터 밖이면 null (새로 배치)
function visibleBounds(bounds, screen) {
  if (!Number.isInteger(bounds.x) || !Number.isInteger(bounds.y)) return null;
  const rect = { x: bounds.x, y: bounds.y, width: bounds.w, height: bounds.h };
  const ok = screen.getAllDisplays().some((d) => {
    const wa = d.workArea;
    // 끌어 옮길 머리 줄(위쪽 28px)이 작업 영역 안에 보여야 한다
    const head = { x: rect.x, y: rect.y, width: rect.width, height: 28 };
    const w = Math.min(head.x + head.width, wa.x + wa.width) - Math.max(head.x, wa.x);
    const h = Math.min(head.y + head.height, wa.y + wa.height) - Math.max(head.y, wa.y);
    return intersects(wa, head) && w >= 80 && h >= 24;
  });
  return ok ? { x: bounds.x, y: bounds.y } : null;
}

function createTools({ electron, nativeNotes = true, award, notify, restorePet, userDataDir, getPetWindow, onToolUsed = () => {} }) {
  const { BrowserWindow, ipcMain, screen, shell, dialog } = electron;
  const notes = new NotesStore(path.join(userDataDir, 'notes.json'));
  const calendar = new CalendarStore(path.join(userDataDir, 'calendar.json'));
  const launcher = new LauncherStore(path.join(userDataDir, 'launcher.json'));
  const say = (text) => { const w = getPetWindow(); if (w && !w.isDestroyed()) w.webContents.send('pet-command', { type: 'say', text }); };
  const registry = new Map(); // webContents.id → { kind, win, noteId? }
  const single = {}; // calc, calendar 는 하나만
  let cascade = 0;
  let flushTimer = null;
  const scheduleFlush = () => { clearTimeout(flushTimer); flushTimer = setTimeout(() => notes.flushAsync(), 400); };

  let fallbackWatch;
  const host = nativeNotes ? require('./(agy)noteHost_v1').createNoteHost({
    electron,
    onChange(id, patch, command) {
      if (command === 'new') return newNote();
      if (command === 'delete') return notes.remove(id);
      const defer = !patch.hidden && !patch.color;
      notes.update(id, patch, {defer});
      if (defer) scheduleFlush();
    },
    onFailure(ids, watch) {
      if (watch) fallbackWatch = require('./(agy)desktop_v1').watchFullscreen(watch);
      for (const id of ids) {
        const note = notes.get(id);
        if (note) openNote(note,{focus:false});
      }
    }
  }) : null;
  function watchFullscreen(callback) {
    if (!host?.watch(callback)) return require('./(agy)desktop_v1').watchFullscreen(callback);
    return () => {
      fallbackWatch?.();
      fallbackWatch = null;
      host.watch(null);
    };
  }

  function baseOptions(extra) {
    return {
      show: false,
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, '(agy)toolPreload_v1.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false,
      },
      ...extra,
    };
  }

  function lock(win) {
    win.setMenuBarVisibility(false);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
  }

  function track(win, entry) {
    const id = win.webContents.id;
    registry.set(id, { ...entry, win });
    win.on('closed', () => registry.delete(id));
  }

  function openSingle(kind, file, title, size) {
    const existing = single[kind];
    if (existing && !existing.isDestroyed()) {
      if (existing.isMinimized()) existing.restore();
      existing.show();
      existing.focus();
      return existing;
    }
    const wa = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    const win = new BrowserWindow(baseOptions({
      title,
      width: size.w, height: size.h, minWidth: size.minW, minHeight: size.minH,
      x: Math.round(wa.x + (wa.width - size.w) / 2), y: Math.round(wa.y + (wa.height - size.h) / 2),
      resizable: true,
      backgroundColor: '#fffaf0',
    }));
    lock(win);
    track(win, { kind });
    single[kind] = win;
    win.once('ready-to-show', () => { win.show(); win.focus(); });
    win.loadFile(page(file));
    return win;
  }

  function noteBounds(note) {
    const pos = visibleBounds(note, screen);
    if (pos) return { ...pos, width: note.w, height: note.h };
    const wa = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    const step = (cascade++ % 8) * 28;
    return {
      x: Math.round(wa.x + wa.width / 2 - note.w / 2 + step),
      y: Math.round(wa.y + wa.height / 2 - note.h / 2 + step - 60),
      width: note.w, height: note.h,
    };
  }

  function openNote(note, { focus = true } = {}) {
    const b = noteBounds(note);
    if (host?.open(note,b,focus)) return note;
    const win = new BrowserWindow(baseOptions({
      ...b, minWidth: 160, minHeight: 120, maxWidth: 800, maxHeight: 900,
      frame: false, resizable: true, skipTaskbar: true, hasShadow: true,
      backgroundColor: NOTE_BG[note.color] || NOTE_BG.yellow,
      title: '포스트잇',
    }));
    lock(win);
    track(win, { kind: 'note', noteId: note.id });
    let timer = null;
    const saveBounds = () => {
      timer = null;
      if (win.isDestroyed() || win.isMinimized()) return;
      const r = win.getBounds();
      notes.update(note.id, { x: r.x, y: r.y, w: r.width, h: r.height }, { defer: true });
      scheduleFlush();
    };
    const later = () => { clearTimeout(timer); timer = setTimeout(saveBounds, 400); };
    win.on('move', later);
    win.on('resize', later);
    const entry = registry.get(win.webContents.id);
    entry.capture = () => {
      if (timer) { clearTimeout(timer); saveBounds(); }
    };
    win.on('closed', () => clearTimeout(timer));
    win.on('close', () => {
      if (!notes.get(note.id)) return;
      entry.capture();
      notes.update(note.id, { hidden: true });
    });
    win.once('ready-to-show', () => { focus ? (win.show(), win.focus()) : win.showInactive(); });
    win.loadFile(page('(agy)note_v1.html'));
    return win;
  }

  function newNote() {
    const base = { w: 240, h: 240 };
    const note = notes.create(base);
    if (!note) { say(require('./jsonStore').isBlocked(notes.filePath) ? '메모 파일을 먼저 복구해 주세요.' : '포스트잇은 100장까지 만들 수 있어요.'); return null; }
    openNote(note);
    return note;
  }

  function restoreNotes() {
    const visible = notes.list().filter(n => !n.hidden);
    for (const note of visible.slice(0, 8)) openNote(note, { focus: false });
    if (visible.length > 8) say('나머지 메모는 포스트잇 메뉴에서 열 수 있어요.');
  }

  function reveal(id) {
    if (host?.ids.has(id) || [...registry.values()].some(e => e.noteId === id)) return;
    const note = notes.get(id);
    if (!note) return;
    notes.update(id, { hidden: false });
    return openNote(note);
  }

  function openMemo() {
    const open = new Set([...registry.values()].map(e => e.noteId));
    for (const id of host?.ids || []) open.add(id);
    const closed = notes.list().filter(n => !open.has(n.id));
    if (!closed.length) return newNote();
    if (closed.length === 1) return reveal(closed[0].id);
    const items = closed.map((n, i) => ({
      label: (i + 1) + '. ' + (n.text.trim().replace(/\s+/g, ' ').slice(0, 32).replaceAll('&','&&') || '빈 메모'),
      click: () => reveal(n.id),
    }));
    electron.Menu.buildFromTemplate([{label:'새 포스트잇', click:newNote}, {type:'separator'}, ...items]).popup();
  }

  function flush() {
    for (const entry of registry.values()) entry.capture?.();
    clearTimeout(flushTimer);
    return notes.flush();
  }

  // .lnk 는 옵션 없이 .exe 를 가리킬 때만 실행한다. 반환: { ok } 또는 { error }
  function checkRunnable(p) {
    if (typeof p !== 'string' || !isLaunchablePath(p, () => true)) return { error: 'bad-path' };
    if (!isLaunchablePath(p)) return { error: 'missing' };
    if (/\.lnk$/i.test(p)) {
      let link;
      try { link = shell.readShortcutLink(p); } catch { return { error: 'bad-link' }; }
      if (link.args || !isLaunchablePath(link.target) || !/\.exe$/i.test(link.target)) return { error: 'bad-link' };
      return { ok: true, run: link.target }; // 검사한 대상 exe 를 직접 실행한다 (검사 뒤 바로가기가 바뀌어도 영향 없음)
    }
    return { ok: true, run: p };
  }
  async function runPath(p) {
    const check = checkRunnable(p);
    if (check.error) return check;
    const err = await shell.openPath(check.run).catch(() => 'failed');
    return err ? { error: 'failed' } : { ok: true };
  }

  let kakaoBusy = false;
  async function openKakao() {
    if (kakaoBusy) return;
    kakaoBusy = true;
    try { await openKakaoInner(); } catch { say('카카오톡을 열지 못했어요 😢'); } finally { kakaoBusy = false; }
  }
  async function openKakaoInner() {
    let p = launcher.kakaoPath && isLaunchablePath(launcher.kakaoPath) ? launcher.kakaoPath : kakaoCandidates().find((c) => isLaunchablePath(c));
    if (!p) {
      const pet = getPetWindow();
      const pick = await dialog.showOpenDialog(pet && !pet.isDestroyed() ? pet : undefined, {
        title: '카카오톡(KakaoTalk.exe)을 찾아 주세요', properties: ['openFile'], filters: [{ name: '카카오톡', extensions: ['exe'] }],
      });
      if (pick.canceled || !pick.filePaths[0] || !launcher.setKakaoPath(pick.filePaths[0])) { say('카카오톡을 찾지 못했어요. 설치되어 있는지 확인해 주세요 🙏'); return; }
      p = launcher.kakaoPath;
    } else if (p !== launcher.kakaoPath) launcher.setKakaoPath(p);
    const r = await runPath(p);
    say(r.error ? '카카오톡을 열지 못했어요 😢' : '카카오톡을 열어요! 💬');
  }

  const desk = require('./(agy)desk_v1').createDesk({electron,userDataDir,getPetWindow,launcher,checkRunnable,runPath,openKakao,award,notify,restorePet});
  function openTool(id) {
    if (desk.open(id)) return true;
    if (id === 'calc') return openSingle('calc', '(agy)calc_v1.html', '계산기', { w: 320, h: 480, minW: 280, minH: 420 });
    if (id === 'calendar') return openSingle('calendar', '(agy)calendar_v1.html', '달력', { w: 760, h: 640, minW: 600, minH: 540 });
    if (id === 'memo') return openMemo();
    if (id === 'web') return openSingle('web', '(agy)web_v1.html', '인터넷', { w: 420, h: 480, minW: 340, minH: 360 });
    if (id === 'app') return openSingle('app', '(agy)apps_v1.html', '내 앱', { w: 420, h: 480, minW: 340, minH: 360 });
    if (id === 'kakao') { openKakao(); return null; }
    return null;
  }

  // 보낸 창이 어떤 종류인지 확인한다. 맞지 않으면 null.
  const from = (event, kind) => {
    const entry = registry.get(event.sender.id);
    return entry && entry.kind === kind && !entry.win.isDestroyed() ? entry : null;
  };

  function register() {
    ipcMain.handle('desk',desk.handle);
    ipcMain.on('open-tool', (event, id) => {
      const pet = getPetWindow();
      if (!pet || pet.isDestroyed() || event.sender !== pet.webContents) return;
      if (typeof id === 'string' && (TOOL_IDS.includes(id) || ['web','app','kakao'].includes(id))) { try { openTool(id); onToolUsed(id); } catch { /* 창을 못 만들어도 앱은 계속 */ } }
    });

    ipcMain.handle('tool:close', (event) => {
      const entry = registry.get(event.sender.id);
      if (entry) entry.win.close();
    });

    ipcMain.handle('tool:note:get', (event) => {
      const entry = from(event, 'note');
      return entry ? notes.get(entry.noteId) : null;
    });
    ipcMain.handle('tool:note:update', (event, patch) => {
      const entry = from(event, 'note');
      if (!entry || !patch || typeof patch !== 'object') return null;
      // 렌더러는 내용과 색만 바꿀 수 있다. 위치·크기는 창이 알아서 저장한다.
      const { text, color } = sanitizePatch({ text: patch.text, color: patch.color });
      const next = notes.update(entry.noteId, { text, color }, { defer: !color });
      if (!color) scheduleFlush(); else notes.flush();
      if (next && color) entry.win.setBackgroundColor(NOTE_BG[next.color]);
      return next;
    });
    ipcMain.handle('tool:note:delete', (event) => {
      const entry = from(event, 'note');
      if (!entry) return false;
      if (!notes.remove(entry.noteId)) return false;
      entry.win.close();
      return true;
    });
    ipcMain.handle('tool:note:new', (event) => (from(event, 'note') ? Boolean(newNote()) : false));

    // 인터넷·내 앱: 렌더러는 id 만 보낸다. 주소·경로는 저장소에 있는 값을 실행 직전에 다시 검사한다.
    ipcMain.handle('tool:launch:list', (event) => {
      const v = launcher.view();
      if (from(event, 'web')) return { sites: v.sites, apps: [] };
      if (from(event, 'app')) return { sites: [], apps: v.apps };
      return { sites: [], apps: [] };
    });
    ipcMain.handle('tool:launch:run', async (event, id) => {
      if (typeof id !== 'string') return { error: 'denied' };
      if (from(event, 'web')) {
        const site = launcher.getSite(id);
        const url = site && normalizeUrl(site.url);
        if (!url) return { error: 'bad-url' };
        try { await shell.openExternal(url); return { ok: true }; } catch { return { error: 'failed' }; }
      }
      if (from(event, 'app')) {
        const app = launcher.getApp(id);
        return app ? runPath(app.path) : { error: 'denied' };
      }
      return { error: 'denied' };
    });
    ipcMain.handle('tool:launch:remove', (event, id) => {
      if (typeof id !== 'string') return false;
      if (from(event, 'web') && launcher.getSite(id)) return launcher.remove(id);
      if (from(event, 'app') && launcher.getApp(id)) return launcher.remove(id);
      return false;
    });
    ipcMain.handle('tool:launch:addsite', (event, raw) => (from(event, 'web') ? launcher.addSite(raw) : { error: 'denied' }));
    ipcMain.handle('tool:launch:addapp', async (event) => {
      const entry = from(event, 'app');
      if (!entry) return { error: 'denied' };
      const pick = await dialog.showOpenDialog(entry.win, {
        title: '추가할 프로그램을 고르세요', properties: ['openFile'],
        filters: [{ name: '프로그램·바로가기', extensions: ['exe', 'lnk'] }],
      });
      if (pick.canceled || !pick.filePaths[0]) return { canceled: true };
      const p = pick.filePaths[0];
      const check = checkRunnable(p);
      if (check.error) return check;
      return launcher.addApp(p);
    });

    ipcMain.handle('tool:cal:list', (event, fromKey, toKey) => (from(event, 'calendar') ? calendar.list(fromKey, toKey) : []));
    ipcMain.handle('tool:cal:add', (event, raw) => (from(event, 'calendar') ? calendar.add(raw) : { error: 'denied' }));
    ipcMain.handle('tool:cal:update', (event, id, raw) => (from(event, 'calendar') && typeof id === 'string' ? calendar.update(id, raw) : { error: 'denied' }));
    ipcMain.handle('tool:cal:remove', (event, id) => (from(event, 'calendar') && typeof id === 'string' ? calendar.remove(id) : false));
  }

  function closeAll() {
    host?.reset();
    clearTimeout(flushTimer);
    for (const { win } of registry.values()) if (!win.isDestroyed()) win.destroy();
  }

  function reload() {
    closeAll();
    notes.load();
    notes.dirty = false;
    calendar.load();
    launcher.load();
    desk.reload();
    restoreNotes();
  }

  return { desk, sync: () => host?.sync(), watchFullscreen, register, reload, openTool, restoreNotes, flush, closeAll, notes, calendar, launcher, registry };
}

module.exports = { createTools, TOOL_IDS, visibleBounds };

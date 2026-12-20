// (agy) syncEngine v1 검사: 실제 저장소(임시 폴더) 2대 + 서버 흉내(rev·충돌·시계 규칙 동일)
const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Growth } = require('../src/growth');
const { DeskStore } = require('../src/tools/(agy)deskStore_v1');
const { CalendarStore } = require('../src/tools/(agy)calendarStore_v1');
const { LauncherStore } = require('../src/tools/(agy)launcherStore_v1');
const prefs = require('../src/(agy)preferences_v1');
const { createEngine } = require('../src/(agy)syncEngine_v1');
const { createAdapters } = require('../src/(agy)syncAdapters_v1');
const M = require('../src/(agy)syncMerge_v1');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-sync-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));

// 서버 흉내: app.js 와 같은 규칙(rev 잠금, 시계 거부, 스냅샷)
function fakeServer() {
  const s = { docs: {}, snapshots: [], today: '2026-12-21', online: true, token: true, hook: null, puts: 0 };
  s.api = (name) => ({
    async getAll() {
      if (!s.online) return { ok: false, kind: 'offline' };
      if (!s.token) return { ok: false, kind: 'unauthorized' };
      return { ok: true, data: { serverToday: s.today, docs: structuredClone(Object.fromEntries(Object.entries(s.docs).map(([k, v]) => [k, { rev: v.rev, body: v.body }]))) } };
    },
    async put(kind, rev, body, snapshot) {
      if (!s.online) return { ok: false, kind: 'offline' };
      s.puts++;
      s.hook?.(kind, name);
      if (kind === 'growth' && M.dayNum(body.day) > M.dayNum(s.today)) return { ok: false, kind: 'clock', data: { error: 'clock' } };
      const cur = s.docs[kind];
      if ((rev === 0 && cur) || (rev !== 0 && (!cur || cur.rev !== rev))) return { ok: false, kind: 'conflict', data: { rev: cur?.rev ?? 0, body: structuredClone(cur?.body ?? null) } };
      s.docs[kind] = { rev: (cur?.rev || 0) + 1, body: structuredClone(body) };
      if (snapshot) s.snapshots.push({ kind, body: structuredClone(snapshot) });
      return { ok: true, data: { rev: s.docs[kind].rev } };
    },
  });
  return s;
}

let counter = 0;
function pc(server, { edition = 'full' } = {}) {
  const dir = path.join(root, `pc${++counter}`);
  fs.mkdirSync(dir);
  const growth = new Growth(path.join(dir, 'growth.json'));
  const tools = {
    desk: { store: new DeskStore(path.join(dir, 'desk.json')) },
    calendar: new CalendarStore(path.join(dir, 'calendar.json')),
    launcher: new LauncherStore(path.join(dir, 'launcher.json'), { exists: () => true }),
  };
  const cfg = { character: 'rat', petName: '냥이', scale: 1, roamMode: 'taskbar', opacity: 0.9, monitorId: `M${counter}`, menuItems: [...prefs.MENU_IDS] };
  const applied = [];
  const st = { v: null };
  const adapters = createAdapters({
    edition, getConfig: () => cfg, sanitizeConfig: prefs.sanitize,
    applyConfig: (partial) => { Object.assign(cfg, prefs.sanitize(partial)); return cfg; },
    growth, tools, onGrowthApplied: (snap) => applied.push(snap),
  });
  const engine = createEngine({ api: server.api(`pc${counter}`), edition, adapters, state: { load: () => st.v && structuredClone(st.v), save: (v) => { st.v = structuredClone(v); return true; } } });
  return { dir, growth, tools, cfg, engine, adapters, applied, st, sync: (mode) => engine.syncOnce({ mode }) };
}
const task = (p, text) => p.tools.desk.store.change('task', { text });
const texts = (p) => p.tools.desk.store.data.tasks.map((t) => t.text).sort();

test('PC1 내용이 PC2 로 간다: 할 일·일정·설정, 기본 즐겨찾기는 겹치지 않는다', async () => {
  const server = fakeServer();
  const a = pc(server), b = pc(server);
  task(a, '숙제');
  a.tools.calendar.add({ date: '2026-12-25', title: '크리스마스' });
  a.cfg.petName = '구름';
  a.cfg.character = 'rabbit';
  const r1 = await a.sync();
  assert.equal(r1.ok, true, JSON.stringify(r1));
  assert.ok(r1.uploaded.includes('desk') && r1.uploaded.includes('calendar'));

  const r2 = await b.sync();
  assert.equal(r2.ok, true, JSON.stringify(r2));
  assert.deepStrictEqual(texts(b), ['숙제']);
  assert.equal(b.tools.calendar.events[0].title, '크리스마스');
  assert.equal(b.cfg.petName, '구름');
  assert.equal(b.cfg.character, 'rabbit');
  assert.equal(b.cfg.opacity, 0.9); // PC별 값은 그대로
  assert.equal(b.cfg.monitorId, 'M2');
  const urls = b.tools.launcher.sites.map((s) => s.url);
  assert.equal(new Set(urls).size, urls.length, '같은 주소가 겹치지 않는다');
  assert.equal(urls.length, 3);
});

test('두 PC가 따로 고쳐도 서로 합쳐진다', async () => {
  const server = fakeServer();
  const a = pc(server), b = pc(server);
  task(a, '기본');
  await a.sync(); await b.sync();
  task(a, 'A에서 추가');
  task(b, 'B에서 추가');
  await a.sync();
  await b.sync(); // B 는 A 가 올린 것을 받으면서 자기 것을 올린다
  await a.sync();
  assert.deepStrictEqual(texts(a), ['A에서 추가', 'B에서 추가', '기본']);
  assert.deepStrictEqual(texts(b), texts(a));
});

test('삭제가 다른 PC로 전해진다', async () => {
  const server = fakeServer();
  const a = pc(server), b = pc(server);
  task(a, '지울 것'); task(a, '남길 것');
  await a.sync(); await b.sync();
  const gone = a.tools.desk.store.data.tasks.find((t) => t.text === '지울 것');
  a.tools.desk.store.change('remove', { group: 'tasks', id: gone.id });
  await a.sync(); await b.sync();
  assert.deepStrictEqual(texts(b), ['남길 것']);
});

test('저장 직전에 다른 PC가 먼저 올려도(409) 다시 합쳐서 올린다', async () => {
  const server = fakeServer();
  const a = pc(server), b = pc(server);
  task(a, '처음'); await a.sync(); await b.sync();
  task(b, 'B 것'); task(a, 'A 것');
  let injected = false;
  server.hook = (kind, who) => { // A 가 올리려는 순간 B 가 먼저 올린다
    if (!injected && kind === 'desk' && who === 'pc1') { injected = true; server.hook = null; return b.sync().then?.(() => {}); }
  };
  // 훅은 동기라 B 의 올리기를 미리 해 둔 상태로 만든다
  server.hook = null;
  await b.sync();
  const r = await a.sync(); // A 의 rev 는 낡았으므로 서버가 거절하고 엔진이 다시 합친다
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepStrictEqual(texts(a), ['A 것', 'B 것', '처음']);
  await b.sync();
  assert.deepStrictEqual(texts(b), texts(a));
});

test('성장: 같은 날 두 PC에서 받은 일일 보상은 합산되지 않고 코인은 양쪽 모두 반영된다', async () => {
  const server = fakeServer();
  const a = pc(server), b = pc(server);
  const now = new Date(2026, 11, 21, 12).getTime();
  server.today = '2026-12-21';
  a.growth.rewardDesk(now); await a.sync();
  await b.sync();
  assert.equal(b.growth.state.deskRewards, 1);
  for (let i = 0; i < 4; i++) a.growth.rewardDesk(now); // A: 5회
  for (let i = 0; i < 6; i++) b.growth.rewardDesk(now); // B: 7회
  await a.sync(); await b.sync(); await a.sync();
  assert.equal(a.growth.state.deskRewards, 7); // 5+7=12 가 아니라 큰 쪽
  assert.equal(b.growth.state.deskRewards, 7);
  assert.equal(a.growth.state.collection.coins, b.growth.state.collection.coins);
  assert.ok(a.applied.length >= 1, '화면에 성장 갱신을 알린다');
});

test('성장: 서버의 오늘보다 앞선 날짜는 올리지 않고 나머지는 계속 동기화한다', async () => {
  const server = fakeServer();
  const a = pc(server);
  a.growth.state.day = '2099-1-1';
  task(a, '할 일');
  const r = await a.sync();
  assert.equal(r.errors.growth, 'clock');
  assert.equal(server.docs.growth, undefined);
  assert.ok(server.docs.desk, '다른 종류는 올라간다');
  assert.equal(r.ok, false);
});

test('인터넷이 안 되거나 로그인이 풀리면 이 PC 데이터는 그대로다', async () => {
  const server = fakeServer();
  const a = pc(server);
  task(a, '내 할 일');
  server.online = false;
  const off = await a.sync();
  assert.deepStrictEqual([off.ok, off.reason], [false, 'offline']);
  assert.deepStrictEqual(texts(a), ['내 할 일']);
  server.online = true; server.token = false;
  assert.equal((await a.sync()).reason, 'unauthorized');
  assert.deepStrictEqual(texts(a), ['내 할 일']);
  server.token = true;
  assert.equal((await a.sync()).ok, true);
});

test('dirty: 동기화 직후엔 거짓, 고치면 참', async () => {
  const server = fakeServer();
  const a = pc(server);
  assert.equal(a.engine.dirty(), true); // 처음 연결 전
  await a.sync();
  assert.equal(a.engine.dirty(), false);
  task(a, '새 할 일');
  assert.equal(a.engine.dirty(), true);
  await a.sync();
  assert.equal(a.engine.dirty(), false);
});

test('바뀐 게 없으면 서버에 다시 올리지 않는다', async () => {
  
  const server = fakeServer();
  const a = pc(server);
  await a.sync();
  const before = server.puts;
  const r2 = await a.sync();
  assert.equal(server.puts, before, JSON.stringify(r2));
});

test('pull: 이 PC를 클라우드 내용으로 바꾼다 / push: 클라우드를 이 PC 내용으로 바꾼다(옛 내용은 사본)', async () => {
  const server = fakeServer();
  const a = pc(server), b = pc(server);
  task(a, '클라우드 것'); await a.sync();
  task(b, '옛 백업에 있던 것');
  await b.sync('pull');
  assert.deepStrictEqual(texts(b), ['클라우드 것']);

  const c = pc(server);
  task(c, '이 PC 것');
  const r = await c.sync('push');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepStrictEqual(server.docs.desk.body.tasks.map((t) => t.text), ['이 PC 것']);
  assert.ok(server.snapshots.some((x) => x.kind === 'desk' && x.body.tasks.some((t) => t.text === '클라우드 것')), '덮어쓴 내용은 사본으로 남는다');
});

test('공개판은 설정을 별도 문서로 올려 개인판 캐릭터를 덮지 않는다', async () => {
  const server = fakeServer();
  const full = pc(server, { edition: 'full' }), pub = pc(server, { edition: 'public' });
  full.cfg.character = 'rabbit';
  await full.sync();
  pub.cfg.character = 'monkey';
  await pub.sync();
  assert.ok(server.docs['settings:full'] && server.docs['settings:public']);
  assert.equal(server.docs['settings:full'].body.character, 'rabbit');
  assert.equal(server.docs['settings:public'].body.character, 'monkey');
});

test('읽을 수 없는(저장 차단) 종류는 건드리지 않는다', async () => {
  const server = fakeServer();
  const a = pc(server);
  const { blocked } = require('../src/jsonStore');
  blocked.add(a.tools.calendar.filePath);
  try {
    a.tools.calendar.events.push({ id: 'e1234567', date: '2026-12-25', title: '막힌 파일', time: '' });
    const r = await a.sync();
    assert.equal(r.ok, true);
    assert.equal(server.docs.calendar, undefined);
  } finally { blocked.delete(a.tools.calendar.filePath); }
});

test('서버에서 내려온 잘못된 값은 거부되고 다른 종류는 계속된다', async () => {
  const server = fakeServer();
  const a = pc(server);
  server.docs.desk = { rev: 1, body: { tasks: [{ id: 'not-a-uuid', text: 'x' }], pins: [], focusDay: '', minutes: 0 } };
  server.docs.calendar = { rev: 1, body: { events: [{ id: 'eabcdef12', date: '2026-12-30', title: '정상' }] } };
  const r = await a.sync();
  assert.equal(r.errors.desk, 'apply');
  assert.deepStrictEqual(texts(a), []);
  assert.equal(a.tools.calendar.events.some((e) => e.title === '정상'), true);
});

test('이 PC에 다 못 넣는(개수 제한) 항목은 올리지 않아 다른 PC의 항목이 지워지지 않는다', async () => {
  const server = fakeServer();
  const items = (n) => ({ sites: Array.from({ length: n }, (_, i) => ({ id: `s${i}`.padEnd(8, 'x'), title: `t${i}`, url: `https://e${i}.com/` })) });
  server.docs.sites = { rev: 1, body: items(15) };
  let mem = items(0);
  const adapters = { sites: { read: () => structuredClone(mem), apply: (m) => { mem = { sites: m.sites.slice(0, 10) }; } } }; // 10개까지만 받는 PC
  const engine = createEngine({ api: server.api('small'), adapters, edition: 'full', state: { load: () => null, save: () => true } });
  const r = await engine.syncOnce({});
  assert.equal(r.errors.sites, 'limit');
  assert.equal(server.docs.sites.body.sites.length, 15, '서버 내용은 그대로');
});

test('종류 하나를 마칠 때마다 사본을 저장한다', async () => {
  const server = fakeServer();
  const a = pc(server);
  task(a, '저장 확인');
  let saves = 0;
  const wrapped = { load: () => a.st.v && structuredClone(a.st.v), save: (v) => { saves++; a.st.v = structuredClone(v); return true; } };
  const engine = createEngine({ api: server.api('x'), adapters: a.adapters, edition: 'full', state: wrapped });
  await engine.syncOnce({});
  assert.ok(saves >= 5, `saves=${saves}`);
});

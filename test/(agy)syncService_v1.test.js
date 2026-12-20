// (agy) syncService v1 검사: 기기 연결 흐름, 로그인 풀림, 복원 뒤 멈춤, 자동 실행 시점
const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createService, MIN_GAP_MS, PULL_MS, BACKOFF_MS } = require('../src/(agy)syncService_v1');
const { createAuthStore, createApi } = require('../src/(agy)syncClient_v1');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-svc-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const TOKEN = 'wg_' + 'a'.repeat(43);
let n = 0;

function setup({ encryption = true } = {}) {
  const dir = path.join(root, `s${++n}`); fs.mkdirSync(dir);
  const clock = { t: 1_800_000_000_000 };
  const safeStorage = { isEncryptionAvailable: () => encryption, encryptString: (s) => Buffer.from('enc:' + s), decryptString: (b) => b.toString().replace(/^enc:/, '') };
  const authStore = createAuthStore({ file: path.join(dir, 'sync-auth.bin'), safeStorage });
  const server = { docs: {}, polls: [], opened: [], loggedOut: 0, deleted: 0, getAllResult: null };
  const fetch = async (url, opt) => {
    const route = url.replace('https://widgetgotchi-sync.vercel.app', '');
    const body = opt.body ? JSON.parse(opt.body) : null;
    const res = (status, data, headers = {}) => ({ status, headers: { get: (k) => headers[k] }, json: async () => data });
    if (route === '/api/device/start') return res(200, { deviceCode: 'd'.repeat(40), userCode: 'ABCD-EFGH', verifyUrl: 'https://widgetgotchi-sync.vercel.app/link', expiresIn: 300, interval: 3 });
    if (route === '/api/device/poll') { const next = server.polls.shift() || { status: 202, data: { status: 'pending' } }; return res(next.status, next.data); }
    if (!opt.headers.authorization) return res(401, {});
    if (route === '/api/sync' && server.getAllResult) return server.getAllResult;
    if (route === '/api/sync') return res(200, { serverToday: '2026-12-21', docs: server.docs });
    if (route.startsWith('/api/sync/')) {
      const kind = decodeURIComponent(route.slice(10)); const cur = server.docs[kind];
      if ((body.rev === 0 && cur) || (body.rev !== 0 && cur?.rev !== body.rev)) return res(409, { rev: cur?.rev || 0, body: cur?.body });
      server.docs[kind] = { rev: (cur?.rev || 0) + 1, body: body.body };
      return res(200, { rev: server.docs[kind].rev });
    }
    if (route === '/api/logout') { server.loggedOut++; return res(200, {}); }
    if (route === '/api/account') { server.deleted++; return res(200, {}); }
    return res(404, {});
  };
  const api = createApi({ fetch, getToken: () => authStore.load()?.token });
  const mem = { events: [] };
  const adapters = { calendar: { read: () => structuredClone(mem), apply: (m) => { mem.events = structuredClone(m.events); } } };
  const statuses = [];
  const service = createService({
    api, authStore, adapters, stateFile: path.join(dir, 'sync-state.json'),
    openExternal: (u) => server.opened.push(u), onStatus: (s) => statuses.push(s),
    now: () => clock.t, sleep: async (ms) => { clock.t += ms; },
  });
  return { service, server, mem, clock, authStore, dir, statuses, fetch };
}
const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };

test('연결: 코드가 화면에 나오고, 승인되면 토큰을 암호화해 저장하고 첫 동기화를 한다', async () => {
  const t = setup();
  t.mem.events.push({ id: 'e1abcdef', date: '2026-12-25', title: '행사' });
  t.server.polls.push({ status: 202, data: { status: 'pending' } }, { status: 200, data: { token: TOKEN, deviceId: 'dev-1', serverToday: '2026-12-21' } });
  const s = await t.service.login();
  assert.equal(s.linking.userCode, 'ABCD-EFGH');
  assert.deepStrictEqual(t.server.opened, ['https://widgetgotchi-sync.vercel.app/link']); // 코드는 주소에 넣지 않는다
  await settle();
  const after = t.service.status();
  assert.equal(after.loggedIn, true);
  assert.equal(after.linking, null);
  assert.ok(after.lastSync > 0);
  assert.ok(t.server.docs.calendar, '첫 동기화로 올라갔다');
  const raw = fs.readFileSync(path.join(t.dir, 'sync-auth.bin'), 'utf8');
  assert.ok(raw.startsWith('enc:'), '암호화 저장');
  assert.ok(!JSON.stringify(after).includes(TOKEN), '상태에 토큰이 나오지 않는다');
});

test('암호화를 못 쓰는 PC는 연결하지 않고 평문으로 저장하지도 않는다', async () => {
  const t = setup({ encryption: false });
  const s = await t.service.login();
  assert.equal(s.error, 'no-encryption');
  assert.equal(fs.existsSync(path.join(t.dir, 'sync-auth.bin')), false);
});

test('다른 곳을 가리키는 주소는 열지 않는다', async () => {
  const t = setup();
  const orig = t.fetch;
  const evil = async (url, opt) => {
    const r = await orig(url, opt);
    if (url.endsWith('/api/device/start')) { const d = await r.json(); return { ...r, json: async () => ({ ...d, verifyUrl: 'https://evil.example/link' }) }; }
    return r;
  };
  const authStore = t.authStore;
  const svc = createService({ api: createApi({ fetch: evil, getToken: () => null }), authStore, adapters: {}, stateFile: path.join(t.dir, 'x.json'), openExternal: (u) => t.server.opened.push(u), sleep: () => new Promise(() => {}) });
  await svc.login();
  assert.deepStrictEqual(t.server.opened, []);
});

test('코드 시간이 지나면 만료로 끝난다', async () => {
  const t = setup();
  const s = await t.service.login();
  assert.ok(s.linking);
  await settle();
  assert.equal(t.service.status().error, 'expired'); // 가짜 시계가 sleep 마다 흘러 만료
  assert.equal(t.service.status().loggedIn, false);
});

test('연결 취소', async () => {
  const t = setup();
  await t.service.login();
  const s = t.service.cancelLogin();
  assert.equal(s.linking, null);
  await settle();
  assert.equal(t.service.status().loggedIn, false);
});

async function connected() {
  const t = setup();
  t.server.polls.push({ status: 200, data: { token: TOKEN, deviceId: 'dev-1' } });
  await t.service.login(); await settle();
  assert.equal(t.service.status().loggedIn, true);
  return t;
}

test('다른 곳에서 이 기기를 해제하면 로그아웃 상태가 되고 데이터는 남는다', async () => {
  const t = await connected();
  t.mem.events.push({ id: 'e2abcdef', date: '2026-12-26', title: '내 일정' });
  t.server.getAllResult = { status: 401, headers: { get: () => null }, json: async () => ({}) };
  const r = await t.service.syncNow();
  assert.equal(r.ok, false);
  const s = t.service.status();
  assert.equal(s.loggedIn, false);
  assert.equal(s.error, 'relogin');
  assert.equal(t.mem.events.length, 1);
  assert.equal(fs.existsSync(path.join(t.dir, 'sync-auth.bin')), false);
});

test('복원 뒤에는 고를 때까지 자동 동기화가 멈춘다', async () => {
  const t = await connected();
  t.service.onRestore();
  assert.equal(t.service.status().paused, true);
  t.mem.events.push({ id: 'e3abcdef', date: '2026-12-27', title: '복원한 것' });
  t.clock.t += PULL_MS + 1;
  const puts = JSON.stringify(t.server.docs);
  await t.service.tick();
  assert.equal(JSON.stringify(t.server.docs), puts, '멈춘 동안은 올리지 않는다');
  const r = await t.service.resolve('push');
  assert.equal(r.ok, true);
  assert.equal(t.service.status().paused, false);
  assert.ok(t.server.docs.calendar.body.events.some((e) => e.title === '복원한 것'));
  assert.equal((await t.service.resolve('nope')).ok, false);
});

test('자동 실행: 바뀐 게 있고 30초가 지났을 때, 또는 10분마다', async () => {
  const t = await connected();
  const before = t.server.docs.calendar.rev;
  await t.service.tick(); // 방금 동기화함: 아무 일 없음
  assert.equal(t.server.docs.calendar.rev, before);
  t.mem.events.push({ id: 'e4abcdef', date: '2026-12-28', title: '새 일정' });
  await t.service.tick(); // 바뀌었지만 마지막 시도 직후
  assert.equal(t.server.docs.calendar.rev, before);
  t.clock.t += MIN_GAP_MS + 1;
  await t.service.tick();
  assert.equal(t.server.docs.calendar.rev, before + 1);
});

test('인터넷이 안 되면 잠시 쉬었다가 다시 시도한다', async () => {
  const t = await connected();
  t.mem.events.push({ id: 'e5abcdef', date: '2026-12-29', title: '또 다른' });
  t.clock.t += MIN_GAP_MS + 1;
  const orig = t.server.getAllResult;
  t.server.getAllResult = { status: 500, headers: { get: () => null }, json: async () => ({}) };
  await t.service.tick();
  assert.equal(t.service.status().error, 'server');
  t.server.getAllResult = orig;
  const calls = t.server.docs.calendar.rev;
  t.clock.t += MIN_GAP_MS + 1;
  await t.service.tick(); // 쉬는 중
  assert.equal(t.server.docs.calendar.rev, calls);
  t.clock.t += BACKOFF_MS;
  await t.service.tick();
  assert.equal(t.service.status().error, null);
  assert.equal(t.server.docs.calendar.rev, calls + 1);
});

test('Vercel 보안 확인(403)은 잠시 쓸 수 없음으로 다룬다', async () => {
  const t = await connected();
  t.server.getAllResult = { status: 403, headers: { get: (k) => (k === 'x-vercel-mitigated' ? 'challenge' : null) }, json: async () => { throw Error('html'); } };
  const r = await t.service.syncNow();
  assert.equal(r.reason, 'blocked');
  assert.equal(t.service.status().loggedIn, true, '로그인은 유지된다');
});

test('로그아웃: 서버에 알리고 토큰을 지우며 이 PC 데이터는 그대로', async () => {
  const t = await connected();
  const s = await t.service.logout();
  assert.equal(s.loggedIn, false);
  assert.equal(t.server.loggedOut, 1);
  assert.equal(fs.existsSync(path.join(t.dir, 'sync-auth.bin')), false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(t.dir, 'sync-state.json'), 'utf8')).lastSync, 0);
});

test('계정 삭제', async () => {
  const t = await connected();
  assert.equal((await t.service.deleteAccount()).ok, true);
  assert.equal(t.server.deleted, 1);
  assert.equal(t.service.status().loggedIn, false);
});

test('종료 직전 flush: 올릴 것이 있으면 올리고, 없으면 아무것도 하지 않는다', async () => {
  const t = await connected();
  const rev = t.server.docs.calendar.rev;
  await t.service.flush();
  assert.equal(t.server.docs.calendar.rev, rev);
  t.mem.events.push({ id: 'e6abcdef', date: '2026-12-30', title: '종료 전' });
  await t.service.flush();
  assert.equal(t.server.docs.calendar.rev, rev + 1);
});

test('복원 준비(hold): 진행 중인 동기화를 기다리고, 풀 때까지 새 동기화를 막는다', async () => {
  const t = await connected();
  const release = await t.service.hold();
  t.mem.events.push({ id: 'e7abcdef', date: '2026-12-31', title: '복원 중' });
  t.clock.t += MIN_GAP_MS + 1;
  const rev = t.server.docs.calendar.rev;
  await t.service.tick();
  assert.equal(t.server.docs.calendar.rev, rev);
  assert.equal((await t.service.syncNow()).ok, false);
  release(); release();
  await t.service.tick();
  assert.equal(t.server.docs.calendar.rev, rev + 1);
});

test('멈춘 상태에서는 지금 동기화도 되지 않는다', async () => {
  const t = await connected();
  t.service.onRestore();
  assert.equal((await t.service.syncNow()).reason, 'paused');
});

test('날짜 이상 같은 계속되는 오류는 1분마다 다시 요청하지 않는다', async () => {
  const t = await connected();
  t.server.getAllResult = { status: 422, headers: { get: () => null }, json: async () => ({}) };
  await t.service.syncNow();
  let calls = 0;
  t.mem.events.push({ id: 'e8abcdef', date: '2026-12-31', title: '변경' });
  t.clock.t += 5 * 60 * 1000;
  t.server.getAllResult = { status: 200, headers: { get: () => null }, json: async () => { calls++; return { serverToday: '2026-12-21', docs: t.server.docs }; } };
  await t.service.tick(); // 쉬는 중
  assert.equal(calls, 0);
});

// (agy) syncService v1 — 동기화 켜기/끄기(기기 연결), 자동 실행 시점, 상태 알림을 맡는 메인 프로세스 쪽 관리자.
// 네트워크·암호화·브라우저 열기·타이머는 모두 밖에서 받는다(테스트에서 바꿔 끼움). 토큰은 이 파일 밖으로 나가지 않는다.
const fs = require('fs');
const { createEngine } = require('./(agy)syncEngine_v1');
const { deviceLabel } = require('./(agy)syncClient_v1');

const CHECK_MS = 60 * 1000;          // 변경이 있는지 확인하는 간격
const MIN_GAP_MS = 30 * 1000;        // 변경 후 올리기까지 최소 간격
const PULL_MS = 10 * 60 * 1000;      // 변경이 없어도 다른 PC 변경을 받아 오는 간격
const BACKOFF_MS = 2 * 60 * 1000;    // 인터넷·서버 문제 뒤 쉬는 시간
const QUIT_WAIT_MS = 3000;           // 종료할 때 마지막으로 올려 보는 최대 시간

function createService({
  api, authStore, adapters, edition = 'full', stateFile, openExternal,
  onStatus = () => {}, now = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  setInterval: setIntervalFn = setInterval, clearInterval: clearIntervalFn = clearInterval,
}) {
  // 동기화 상태 파일은 일반 데이터 파일과 따로 다룬다(깨져도 시작 때 '읽지 못한 파일' 안내를 띄우지 않고, 처음 연결 상태로 돌아간다)
  const readState = () => { try { const v = JSON.parse(fs.readFileSync(stateFile, 'utf8')); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
  const writeState = (v) => { try { fs.writeFileSync(`${stateFile}.tmp`, JSON.stringify(v)); fs.renameSync(`${stateFile}.tmp`, stateFile); return true; } catch { return false; } };
  let auth = authStore.load();                 // { token, deviceId, deviceName } | null
  let linking = null;                          // { userCode, expiresAt, cancelled }
  let syncing = false;
  let error = null;                            // 화면에 보일 마지막 문제(코드)
  let backoffUntil = 0, lastAttempt = 0, timer = null, failures = 0, held = 0, current = null;

  const file = readState;
  const patchFile = (patch) => writeState({ ...readState(), ...patch });

  const engine = createEngine({
    api, edition, adapters, now,
    state: {
      load: () => file(),
      save: (v) => patchFile({ rev: v.rev, base: v.base, lastSync: v.lastSync }),
    },
  });

  const status = () => ({
    supported: authStore.available(),
    loggedIn: !!auth,
    deviceName: auth?.deviceName || '',
    linking: linking && !linking.cancelled ? { userCode: linking.userCode, expiresAt: linking.expiresAt } : null,
    syncing,
    paused: !!auth && !!file().paused,
    lastSync: file().lastSync || 0,
    error,
  });
  const emit = () => { try { onStatus(status()); } catch { /* 화면이 없을 때 */ } };
  const setError = (code) => { error = code; emit(); };

  // 엔진 결과를 서비스 상태에 반영한다
  function handle(report) {
    lastAttempt = now();
    if (report.ok) { error = null; backoffUntil = 0; failures = 0; return report; }
    const reason = report.reason || Object.values(report.errors || {})[0] || 'error';
    failures++;
    if (reason === 'unauthorized' && !authStore.load()) { // 토큰을 읽지 못했을 뿐(암호화 일시 오류)이면 연결을 풀지 않는다
      error = 'error'; backoffUntil = now() + BACKOFF_MS; return report;
    }
    if (reason === 'unauthorized') { // 다른 곳에서 이 기기를 해제했거나 오래 안 썼다
      authStore.clear(); auth = null; patchFile({ rev: {}, base: {}, lastSync: 0, paused: false });
      error = 'relogin';
    } else {
      error = reason;
      // 인터넷·서버 문제는 2분, 그 밖의 계속되는 오류(날짜 이상·용량 초과 등)는 10분부터 두 배씩(최대 1시간) 쉰다
      backoffUntil = now() + (['offline', 'blocked', 'server', 'busy'].includes(reason) ? BACKOFF_MS : Math.min(3600000, 600000 * 2 ** Math.min(failures - 1, 3)));
    }
    return report;
  }

  async function run(mode = 'merge') {
    if (!auth || syncing || held) return { ok: false, reason: syncing || held ? 'busy' : 'unauthorized' };
    syncing = true; emit();
    const job = (async () => {
      try { return handle(await engine.syncOnce({ mode })); }
      catch { error = 'error'; return { ok: false, reason: 'error' }; }
      finally { syncing = false; current = null; emit(); }
    })();
    current = job;
    return job;
  }

  // ---- 로그인(기기 연결) ----
  async function login() {
    if (auth) return status();
    if (linking && !linking.cancelled) return status();
    if (!authStore.available()) { setError('no-encryption'); return status(); }
    const start = await api.start(deviceLabel(edition, new Date(now())));
    if (!start.ok || !start.data?.deviceCode || !start.data?.userCode) { setError(start.kind === 'ok' ? 'error' : start.kind); return status(); }
    const { deviceCode, userCode, verifyUrl } = start.data;
    const expiresAt = now() + (Number(start.data.expiresIn) || 300) * 1000;
    const link = { userCode, expiresAt, cancelled: false };
    linking = link; error = null; emit();

    // 서버가 알려 준 주소가 우리 서버가 맞을 때만 연다. 코드는 주소에 넣지 않고 사용자가 직접 입력한다.
    try {
      if (new URL(verifyUrl).origin === new URL(api.baseUrl).origin) openExternal(verifyUrl);
    } catch { /* 주소를 열지 못해도 코드는 화면에 있다 */ }

    // 기다리는 일은 백그라운드로 돌린다(화면은 바로 코드를 보여 준다)
    void (async () => {
      const interval = Math.max(3, Number(start.data.interval) || 3) * 1000;
      while (!link.cancelled && now() < expiresAt) {
        await sleep(interval);
        if (link.cancelled) break;
        const res = await api.poll(deviceCode);
        if (link.cancelled) break;
        if (res.ok && res.data?.token) {
          const saved = authStore.save({ token: res.data.token, deviceId: res.data.deviceId, deviceName: deviceLabel(edition, new Date(now())) });
          linking = null;
          if (!saved) { setError('no-encryption'); return; }
          auth = authStore.load();
          patchFile({ rev: {}, base: {}, lastSync: 0, paused: false });
          error = null; emit();
          await run('merge');
          return;
        }
        if (res.kind === 'expired' || res.kind === 'not_found') break;
        // pending(202)·busy(429)·offline 은 계속 기다린다
      }
      if (!link.cancelled) { linking = null; setError('expired'); }
    })();
    return status();
  }

  function cancelLogin() { if (linking) { linking.cancelled = true; linking = null; error = null; emit(); } return status(); }

  async function logout() {
    cancelLogin();
    if (auth) { try { await api.logout(); } catch { /* 서버에 닿지 않아도 이 PC에서는 해제한다 */ } }
    authStore.clear(); auth = null;
    patchFile({ rev: {}, base: {}, lastSync: 0, paused: false });
    error = null; emit();
    return status();
  }

  async function deleteAccount() {
    if (!auth) return { ok: false, reason: 'unauthorized' };
    const res = await api.deleteAccount();
    if (!res.ok) { setError(res.kind); return { ok: false, reason: res.kind }; }
    authStore.clear(); auth = null;
    patchFile({ rev: {}, base: {}, lastSync: 0, paused: false });
    error = null; emit();
    return { ok: true };
  }

  // ---- 복원 뒤: 클라우드에 바로 올라가면 복원한 내용이 되돌려질 수 있으므로 사용자가 고를 때까지 멈춘다 ----
  // 복원을 시작하기 전에 부른다: 진행 중인 동기화가 끝나길 기다리고, 끝날 때까지 새 동기화를 막는다
  async function hold() {
    held++;
    if (current) await current.catch(() => {});
    let released = false;
    return () => { if (!released) { released = true; held--; } };
  }
  function onRestore() { if (auth) { patchFile({ paused: true }); emit(); } }
  async function resolve(choice) {
    if (!auth) return { ok: false, reason: 'unauthorized' };
    if (!['pull', 'push', 'merge'].includes(choice)) return { ok: false, reason: 'bad-choice' };
    const mode = choice;
    patchFile({ paused: false });
    const report = await run(mode);
    if (!report.ok) patchFile({ paused: true });
    return report;
  }

  // ---- 자동 실행 ----
  async function tick() {
    if (!auth || syncing || held || linking || file().paused || now() < backoffUntil) return;
    const last = file().lastSync || 0;
    const due = now() - last >= PULL_MS || (engine.dirty() && now() - lastAttempt >= MIN_GAP_MS);
    if (due) await run('merge');
  }
  function start() {
    if (timer) return;
    timer = setIntervalFn(() => { void tick(); }, CHECK_MS);
    void sleep(5000).then(() => timer && tick()); // 시작 직후 한 번
  }
  function stop() { if (timer) clearIntervalFn(timer); timer = null; }

  // 종료 직전: 올릴 것이 있으면 잠깐만 시도한다(오래 걸려도 종료를 막지 않는다)
  async function flush(ms = QUIT_WAIT_MS) {
    if (!auth || syncing || held || file().paused || !engine.dirty()) return;
    await Promise.race([run('merge'), sleep(ms)]);
  }

  return { status, login, cancelLogin, logout, deleteAccount, onRestore, hold, resolve, syncNow: () => (file().paused ? Promise.resolve({ ok: false, reason: 'paused' }) : run('merge')), start, stop, flush, tick, engine };
}

module.exports = { createService, CHECK_MS, MIN_GAP_MS, PULL_MS, BACKOFF_MS };

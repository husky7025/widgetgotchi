// (agy) syncClient v1 — 동기화 서버와의 통신(기기 연결·문서 주고받기)과 기기 토큰의 암호화 보관. 메인 프로세스 전용.
// 네트워크 함수(fetch)와 암호화(safeStorage)는 밖에서 받는다(테스트에서 바꿔 끼움). 비밀값은 로그·화면·백업에 내보내지 않는다.
const fs = require('fs');

const SERVER_URL = 'https://widgetgotchi-sync.vercel.app';

// 토큰 파일: Windows DPAPI(safeStorage)로 암호화한다. 암호화를 쓸 수 없으면 저장하지 않는다(평문 저장 금지).
function createAuthStore({ file, safeStorage }) {
  const available = () => { try { return safeStorage.isEncryptionAvailable() === true; } catch { return false; } };
  return {
    available,
    load() {
      try {
        if (!available() || !fs.existsSync(file)) return null;
        const data = JSON.parse(safeStorage.decryptString(fs.readFileSync(file)));
        return typeof data?.token === 'string' && /^wg_[A-Za-z0-9_-]{20,80}$/.test(data.token) ? data : null;
      } catch { return null; }
    },
    save(data) {
      if (!available() || !/^wg_[A-Za-z0-9_-]{20,80}$/.test(data?.token)) return false;
      try {
        const tmp = `${file}.tmp`;
        fs.writeFileSync(tmp, safeStorage.encryptString(JSON.stringify(data)));
        fs.renameSync(tmp, file);
        return true;
      } catch { return false; }
    },
    clear() { try { fs.rmSync(file, { force: true }); } catch { /* 이미 없음 */ } },
    file,
  };
}

// 응답을 앱이 다루기 쉬운 종류로 나눈다
//  offline 인터넷 안 됨 · blocked Vercel 보안 확인(403) · unauthorized 토큰 만료/해제 · conflict 다른 PC가 먼저 저장
//  clock 날짜 이상 · too_large/quota 용량 · busy 너무 자주 요청 · server 서버 오류
function classify(status, headers) {
  if (status >= 200 && status < 300) return 'ok';
  if (status === 403 && headers?.get?.('x-vercel-mitigated')) return 'blocked';
  return { 401: 'unauthorized', 409: 'conflict', 422: 'clock', 413: 'too_large', 429: 'busy', 404: 'not_found', 410: 'expired' }[status] || (status >= 500 ? 'server' : 'error');
}

function createApi({ baseUrl = SERVER_URL, fetch: fetchImpl, getToken = () => null, timeoutMs = 15000 }) {
  async function request(method, route, body, { auth = true } = {}) {
    const headers = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (auth) {
      const token = getToken();
      if (!token) return { ok: false, kind: 'unauthorized', status: 0 };
      headers.authorization = `Bearer ${token}`;
    }
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(baseUrl + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal });
      let data = null;
      try { data = await res.json(); } catch { /* 본문 없음/HTML */ }
      const kind = classify(res.status, res.headers);
      return { ok: kind === 'ok', kind, status: res.status, data };
    } catch {
      return { ok: false, kind: 'offline', status: 0 };
    } finally { clearTimeout(timer); }
  }
  return {
    baseUrl,
    start: (name) => request('POST', '/api/device/start', { name }, { auth: false }),
    poll: (deviceCode) => request('POST', '/api/device/poll', { deviceCode }, { auth: false }),
    getAll: () => request('GET', '/api/sync'),
    put: (kind, rev, body, snapshot) => request('PUT', `/api/sync/${encodeURIComponent(kind)}`, snapshot ? { rev, body, snapshot } : { rev, body }),
    devices: () => request('GET', '/api/devices'),
    logout: () => request('POST', '/api/logout', {}),
    deleteAccount: () => request('DELETE', '/api/account', { confirm: 'DELETE' }),
  };
}

// 이 PC를 서버에 보일 이름. 사용자 이름·컴퓨터 이름은 보내지 않는다(학교 PC 이름에 개인 정보가 있을 수 있어서)
function deviceLabel(edition, now = new Date()) {
  const d = `${now.getMonth() + 1}/${now.getDate()}`;
  return `위젯고치 ${edition === 'public' ? '' : '개인판 '}PC (${d} 연결)`.replace('  ', ' ');
}

module.exports = { SERVER_URL, createAuthStore, createApi, classify, deviceLabel };

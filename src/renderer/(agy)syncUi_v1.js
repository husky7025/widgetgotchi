// (agy) syncUi v1 — 설정 창의 '여러 PC 연동' 영역. 서버 통신은 모두 메인이 하고 여기서는 상태만 그린다(토큰은 화면에 오지 않는다).
(() => {
  const api = window.widgetgotchi?.sync;
  const $ = (id) => document.getElementById(id);
  if (!api || !$('sync-box')) return;

  const MESSAGES = {
    offline: '인터넷에 연결되지 않았어요. 연결되면 다시 시도해요.',
    blocked: '서버가 잠시 확인 중이에요. 조금 뒤에 다시 시도해요.',
    server: '서버가 바쁘거나 점검 중이에요. 조금 뒤에 다시 시도해요.',
    busy: '서버가 바쁘거나 점검 중이에요. 조금 뒤에 다시 시도해요.',
    relogin: '연결이 해제됐어요. 다시 연결해 주세요.',
    expired: '코드 시간이 지났어요. 다시 시도해 주세요.',
    'no-encryption': '이 PC에서는 연결 정보를 안전하게 저장할 수 없어 연동을 쓸 수 없어요.',
    clock: 'PC 날짜가 서버와 맞지 않아 성장 기록은 올리지 않았어요. 날짜를 확인해 주세요.',
    too_large: '저장 용량을 넘었어요. 일부는 올리지 못했어요.',
    apply: '다른 PC의 내용 일부를 적용하지 못했어요.',
  };
  const show = (id, on) => { $(id).style.display = on ? '' : 'none'; };
  const when = (t) => (t ? new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '아직 없음');

  let last = null;
  function render(s) {
    if (!s) return;
    last = s;
    show('sync-out', !s.loggedIn && !s.linking && s.supported !== false);
    show('sync-linking', !!s.linking);
    show('sync-in', s.loggedIn);
    show('sync-restore', s.loggedIn && s.paused);
    if (s.linking) $('sync-code').textContent = s.linking.userCode;
    if (s.loggedIn) {
      $('sync-line').textContent = (s.syncing ? '동기화하는 중… ' : '연결됨 · ') + '마지막 동기화 ' + when(s.lastSync);
      $('sync-now').disabled = s.syncing || s.paused;
    }
    $('sync-msg').textContent = s.error ? (MESSAGES[s.error] || '동기화 중 문제가 생겼어요. 잠시 뒤 다시 시도해요.') : '';
    if (s.supported === false && !s.loggedIn) $('sync-msg').textContent = MESSAGES['no-encryption'];
  }

  const run = (id, fn) => { $(id).onclick = async () => { const b = $(id); b.disabled = true; try { render(await fn()); } finally { b.disabled = false; render(last); } }; };
  run('sync-login', () => api.login());
  run('sync-cancel', () => api.cancel());
  run('sync-now', () => api.now());
  run('sync-logout', () => api.logout());
  run('sync-delete', () => api.deleteAccount());
  for (const b of document.querySelectorAll('[data-sync-resolve]')) {
    b.onclick = async () => { b.disabled = true; try { render(await api.resolve(b.dataset.syncResolve)); } finally { b.disabled = false; } };
  }
  $('sync-privacy').onclick = (e) => { e.preventDefault(); api.openPrivacy(); };
  api.onStatus(render);
  api.status().then(render);
})();

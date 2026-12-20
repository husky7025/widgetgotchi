// (agy) launcher v1 — 인터넷 즐겨찾기 / 내 앱 창. 이름은 textContent 로만 넣고, 실행은 항목 id 만 main 에 보낸다.
(() => {
  const mode = document.body.dataset.mode; // 'web' | 'app'
  const list = document.getElementById('list');
  const msg = document.getElementById('msg');
  const say = (t) => { msg.textContent = t || ''; };
  const ERR = { 'bad-url': '주소를 확인해 주세요. (http/https 주소만 돼요)', full: '더 넣을 수 없어요. 안 쓰는 것을 지워 주세요.',
    'bad-path': '실행할 수 없는 파일이에요. (.exe 또는 바로가기만 돼요)', 'bad-link': '옵션이 붙은 바로가기는 쓸 수 없어요.', duplicate: '이미 있어요.', denied: '할 수 없어요.', missing: '파일을 찾을 수 없어요.', failed: '실행하지 못했어요.' };

  async function render() {
    const data = await window.tool.launchList();
    const items = mode === 'web' ? data.sites : data.apps;
    list.replaceChildren(...items.map((it) => {
      const li = document.createElement('li');
      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'go';
      go.textContent = it.title;
      if (it.url) { go.title = it.url; const host = (() => { try { return new URL(it.url).hostname.replace(/^www\./, ''); } catch { return ''; } })(); go.setAttribute('aria-label', `${it.title} ${host}`); }
      go.addEventListener('click', async () => {
        const r = await window.tool.launchRun(it.id);
        say(r && r.error ? ERR[r.error] || '실행하지 못했어요.' : '');
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'del';
      del.textContent = '삭제';
      del.setAttribute('aria-label', `${it.title} 삭제`);
      del.addEventListener('click', async () => { if (!await window.tool.launchRemove(it.id)) return say('삭제를 저장하지 못했어요.'); await render(); (list.querySelector('.go') || document.querySelector('input, #pick'))?.focus(); });
      li.append(go, del);
      return li;
    }));
    if (!items.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = mode === 'web' ? '즐겨찾기가 없어요' : '아직 추가한 프로그램이 없어요'; list.append(li); }
  }

  if (mode === 'web') {
    document.getElementById('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const url = document.getElementById('site-url');
      const r = await window.tool.launchAddSite({ title: document.getElementById('site-title').value, url: url.value });
      if (r && r.error) { say(ERR[r.error] || '추가하지 못했어요.'); return; }
      url.value = ''; document.getElementById('site-title').value = ''; say(''); render();
    });
  } else {
    document.getElementById('pick').addEventListener('click', async () => {
      const r = await window.tool.launchAddApp(); // 파일 고르는 창은 main 이 연다
      if (r && r.error) say(ERR[r.error] || '추가하지 못했어요.'); else if (r && r.ok) say('');
      render();
    });
  }
  render();
})();

// (agy) petHub v1
(() => {
  const byId = id => document.getElementById(id);
  const labels = { footprints:'발자국', house:'잠자는 집', talk:'시간대별 대사', breaks:'50분 작업 후 휴식 안내' };
  const pages = document.querySelectorAll('[data-hub]');
  const tabs = document.querySelectorAll('#hub-nav button');
  const checks = {};
  function select(page) {
    window.Arcade.page(page);
    for (const tab of tabs) tab.setAttribute('aria-pressed',tab.dataset.page === page);
    for (const panel of pages) panel.hidden = panel.dataset.hub !== page;
    byId('wardrobe-modal').scrollTop = 0;
    byId('hub-message').hidden = true;
  }
  function bind({save, care, ending, title}) {
    for (const tab of tabs) tab.onclick = () => select(tab.dataset.page);
    for (const [key,text] of Object.entries(labels)) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.id = 'hub-'+key;
      input.onchange = () => save({[key]:input.checked});
      label.append(text,input);
      byId('hub-options').append(label);
      checks[key] = input;
    }
    byId('tg-titles').onclick = (e) => { const b = e.target.closest('button'); if (b) title(b.dataset.title); };
    byId('tg-ending').onclick = (e) => { const b = e.target.closest('button'); if (b) ending(b.dataset.choice); };
    byId('hub-default').onclick = () => save({rare:false});
    byId('hub-rare').onclick = () => save({rare:true});
    for (const kind of ['pet','snack']) byId('hub-'+kind).onclick = () => care(kind);
  }
  function updateActions(g,formatWait) {
    if (!g) return;
    let completed = 0;
    for (const [kind,action] of Object.entries(g.actions)) {
      const btn = byId('hub-'+kind);
      const wait = action.readyAt-Date.now();
      const done = action.used > 0;
      if (done) completed++;
      const next = action.used >= action.limit ? '내일 다시' : wait>0 ? formatWait(wait)+' 뒤' : '지금 가능';
      btn.querySelector('small').textContent = (done?'✓ 완료':'한 번 하기')+' · '+next;
      btn.classList.toggle('complete',done);
      btn.disabled = wait>0 || action.used>=action.limit;
    }
    byId('hub-count').textContent = completed+' / 2 완료';
  }
  function render(g,cfg,formatWait) {
    if (!g) return;
    updateActions(g,formatWait);
    byId('hub-streak').textContent = '🔥 연속 '+g.streak+'일';
    byId('hub-best').textContent = '최장 연속 돌봄 '+g.bestStreak+'일 · 오늘 '+(g.caredToday?'출석 완료':'첫 돌봄 대기');
    byId('hub-progress').style.width = g.progress+'%';
    byId('hub-next').textContent = g.level>=g.maxLevel ? '최종 진화 완료!' :
      '돌봄 '+g.toNext+'회 더 하면 Lv.'+(g.level+1)+' · '+window.Evolution.nameFor(g.level+1);
    const unlocked = g.points>=3;
    const active = unlocked && !!cfg.rare;
    byId('hub-rare').disabled = !unlocked;
    byId('hub-rare').setAttribute('aria-pressed',active);
    byId('hub-default').setAttribute('aria-pressed',!active);
    byId('hub-unlock').textContent = unlocked ? (active?'별빛':'기본')+' 스킨 사용 중' :
      '쓰담이나 간식을 '+(3-g.points)+'회 더 하면 별빛 스킨을 얻어요.';
    for (const [key,input] of Object.entries(checks)) input.checked = cfg[key]!==false;
    renderTraining(g);
    const awards = [
      [unlocked,'첫 친구', '돌봄 3회 · 별빛 스킨'],
      [g.bestStreak>=7,'일주일 단짝','7일 연속 돌봄'],
      [g.level>=g.maxLevel,'최고의 친구','Lv.'+g.maxLevel],
      [g.collection.wins>=1,'첫 승리','게임 8점 이상'],
      [g.collection.wins>=10,'오락실 단골','게임 10승'],
      [g.collection.veteran || Object.values(g.collection.scores).every(n=>n>=12) || (g.collection.legacy && Object.values(g.collection.legacy).every(n=>n===12)),'완벽한 하루','전 종목 12점 이상'],
      [g.collection.owned.length>=12,'스타일리스트','옷가게 12종 수집'],
      [g.collection.owned.length===window.Collection.items.length,'패션왕','옷가게 전종 수집'],
      ...(g.achievements||[]).map((a)=>[a.done,a.icon+' '+a.name,a.text+' · 🪙'+a.coins+' · 칭호 「'+a.title+'」'])
    ];
    byId('hub-achieved').textContent = awards.filter(a=>a[0]).length+' / '+awards.length+' 달성';
    byId('tg-awards').replaceChildren(...awards.map(([done,name,hint])=>{
      const row = document.createElement('div');
      const title = document.createElement('strong');
      const rule = document.createElement('small');
      row.classList.toggle('complete',!!done);
      title.textContent = (done?'✅ ':'○ ')+name;
      rule.textContent = hint;
      row.append(title,rule);
      return row;
    }));
  }
  let confirmReset = false;
  function renderTraining(g) {
    const t = g.training, T = window.Training;
    if (!t) return;
    const p = T.PERSONALITIES[t.personality];
    byId('tg-gen').textContent = t.generation + '세대 · ' + p.icon + ' ' + p.name;
    byId('tg-stats').replaceChildren(...T.STATS.map(({key,icon,label}) => {
      const row = document.createElement('div'), bar = document.createElement('i'), fill = document.createElement('b');
      row.className = 'tg-stat';
      fill.style.width = t.stats[key] + '%';
      bar.append(fill);
      row.append(icon + ' ' + label, bar, String(t.stats[key]));
      return row;
    }));
    const box = byId('tg-ending');
    box.hidden = !t.ending;
    if (!box.hidden) {
      const e = t.ending;
      const title = document.createElement('strong'), text = document.createElement('p'), pair = document.createElement('div');
      title.textContent = e.icon + ' ' + e.name + ' 엔딩!';
      text.textContent = e.text;
      pair.className = 'hub-pair';
      pair.innerHTML = '<button class="px-btn" data-choice="keep">💞 이대로 함께하기</button><button class="px-btn" data-choice="reset">🌱 새로 키우기</button>';
      if (t.choice === 'keep') {
        title.textContent = e.icon + ' ' + e.name;
        text.textContent = '함께하는 중이에요. 마음이 바뀌면 언제든 새로 키울 수 있어요.';
        pair.style.gridTemplateColumns = '1fr';
        pair.innerHTML = '<button class="px-btn" data-choice="reset">🌱 새로 키우기</button>';
      }
      if (confirmReset) {
        pair.style.gridTemplateColumns = '';
        text.textContent = '2세대가 Lv.0부터 시작해요. 코인·옷·게임 기록·엔딩 도감은 남아요. 정말 새로 키울까요?';
        pair.innerHTML = '<button class="px-btn" data-choice="cancel">아니요</button><button class="px-btn" data-choice="reset">네, 새로 키워요</button>';
      }
      box.replaceChildren(title, text, pair);
    }
    // 컨디션·칭호·추억
    const L = window.Legacy, cond = g.condition;
    if (cond) {
      byId('tg-condition').textContent = '오늘 컨디션 ' + cond.icon + ' ' + cond.name + (cond.bonus ? ' · 보너스 🪙+1 받음' : cond.id === 'great' ? '' : ' · 돌봄과 게임 승리로 올라가요');
    }
    const got = g.collection.achievements, current = g.collection.title;
    const titleOf = (id) => L.achievement(id)?.title || '';
    byId('tg-title-now').textContent = current ? '「' + titleOf(current) + '」' : '없음';
    const mk = (label, id) => {
      const b = document.createElement('button');
      b.className = 'px-btn';
      b.textContent = label;
      b.dataset.title = id;
      b.setAttribute('aria-pressed', current === id);
      return b;
    };
    byId('tg-titles').replaceChildren(mk('없음', ''), ...got.map((a) => mk(titleOf(a.id), a.id)));
    const names = { ending: (id) => T.ENDINGS.find((e) => e.id === id)?.name, item: (id) => window.Collection.item(id)?.name };
    const mem = [...g.collection.memories].reverse().slice(0, 20);
    byId('tg-memory-count').textContent = g.collection.memories.length + '개';
    byId('tg-memories').replaceChildren(...(mem.length ? mem.map((m) => {
      const row = document.createElement('div'), when = document.createElement('small');
      when.textContent = m.day;
      row.append(L.memoryText(m, names), when);
      return row;
    }) : [Object.assign(document.createElement('div'), { textContent: '아직 추억이 없어요. 함께한 순간이 여기에 쌓여요.' })]));
    byId('tg-ending-count').textContent = t.endings.length + ' / ' + T.ENDINGS.length;
    byId('tg-endings').replaceChildren(...T.ENDINGS.map((e) => {
      const seen = t.endings.find((x) => x.id === e.id), row = document.createElement('div');
      row.classList.toggle('lock', !seen);
      row.append(seen ? e.icon + ' ' + e.name : (e.id === 'legend' ? '❓ 숨은 엔딩' : '❓ ???'), seen ? seen.generation + '세대' : '');
      return row;
    }));
  }
  function askReset(on) { confirmReset = on; }
  window.PetHub = {askReset,bind,select,render,updateActions};
})();
// (agy) calendar v1 — 달력 화면 (공휴일 표시 + 일정 등록·수정·삭제). 텍스트는 textContent 로만 넣는다.
(() => {
  const { monthGrid, shiftMonth, keyOf, key } = window.CalendarMath;
  const H = window.HolidaysKr;
  const $ = (id) => document.getElementById(id);
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth() + 1;
  let selected = keyOf(now);
  let events = new Map(); // 날짜 키 → 일정 배열
  let editing = null; // 수정 중인 일정 id

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  $('week').replaceChildren(...WEEK.map((w, i) => el('div', i === 0 ? 'sun' : i === 6 ? 'sat' : '', w)));

  let loadSeq = 0;
  async function load() {
    const seq = ++loadSeq;
    const cells = monthGrid(year, month, H.nameOf);
    const list = await window.tool.calList(cells[0].key, cells[41].key);
    if (seq !== loadSeq) return; // 더 새로운 요청이 있으면 버린다
    events = new Map();
    for (const ev of list) {
      if (!events.has(ev.date)) events.set(ev.date, []);
      events.get(ev.date).push(ev);
    }
    render(cells);
  }

  function render(cells = monthGrid(year, month, H.nameOf)) {
    $('title').textContent = `${year}년 ${month}월`;
    const today = keyOf(new Date());
    $('grid').replaceChildren(...cells.map((c) => {
      const b = el('button', 'cal-cell');
      b.type = 'button';
      b.dataset.key = c.key;
      if (c.key === selected) b.setAttribute('aria-pressed', 'true'); else b.setAttribute('aria-pressed', 'false');
      if (c.key === today) b.setAttribute('aria-current', 'date');
      if (!c.inMonth) b.classList.add('out');
      if (c.weekday === 0) b.classList.add('sun');
      if (c.weekday === 6) b.classList.add('sat');
      if (c.holiday) b.classList.add('holiday');
      if (c.key === today) b.classList.add('today');
      if (c.key === selected) b.classList.add('selected');
      b.append(el('span', 'num', String(c.day)));
      if (c.holiday) b.append(el('span', 'hol', c.holiday));
      const list = events.get(c.key) || [];
      for (const ev of list.slice(0, 2)) b.append(el('span', 'ev', ev.title));
      if (list.length > 2) b.append(el('span', 'more', `+${list.length - 2}개`));
      b.setAttribute('aria-label', `${c.key}${c.holiday ? ' ' + c.holiday : ''}${list.length ? ' 일정 ' + list.length + '개' : ''}`);
      b.addEventListener('click', () => select(c.key));
      return b;
    }));
    renderDay();
    if (refocus) { const cell = $('grid').querySelector('.selected'); if (cell) cell.focus(); refocus = false; }
    $('note').textContent = H.covers(year) ? '공휴일은 2026~2028년 표 기준이에요. 정부 발표로 바뀔 수 있어요.' : '이 해의 공휴일 표는 아직 없어요 (2026~2028년만 있어요).';
  }

  let refocus = false;
  function select(k) {
    refocus = true;
    selected = k;
    const [y, m] = k.split('-').map(Number);
    if (y !== year || m !== month) { year = y; month = m; cancelEdit(); load(); return; }
    cancelEdit();
    render();
  }

  function renderDay() {
    const [y, m, d] = selected.split('-').map(Number);
    $('day-title').textContent = `${m}월 ${d}일 (${WEEK[new Date(y, m - 1, d).getDay()]})`;
    $('day-hol').textContent = H.nameOf(selected) || '';
    const list = events.get(selected) || [];
    $('day-list').replaceChildren(...list.map((ev) => {
      const li = el('li');
      li.append(el('span', 't', ev.time || '종일'));
      const t = el('button', 'title', ev.title);
      t.type = 'button';
      t.title = '눌러서 고치기';
      t.addEventListener('click', () => startEdit(ev));
      const del = el('button', 'del', '삭제');
      del.type = 'button';
      del.setAttribute('aria-label', `${ev.title} 삭제`);
      del.addEventListener('click', async () => { if (!await window.tool.calRemove(ev.id)) { $('note').textContent = '삭제를 저장하지 못했어요.'; return; } if (editing === ev.id) cancelEdit(); load(); });
      li.append(t, del);
      return li;
    }));
    if (!list.length) $('day-list').append(el('li', 't', '일정이 없어요'));
  }

  function startEdit(ev) {
    editing = ev.id;
    $('time').value = ev.time || '';
    $('what').value = ev.title;
    $('submit').textContent = '수정';
    $('cancel').hidden = false;
    $('what').focus();
  }
  function cancelEdit() {
    editing = null;
    $('time').value = '';
    $('what').value = '';
    $('submit').textContent = '추가';
    $('cancel').hidden = true;
  }
  $('cancel').addEventListener('click', cancelEdit);

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = $('what').value.trim();
    if (!title) { $('what').focus(); return; }
    const payload = { date: selected, title, time: $('time').value };
    const result = editing ? await window.tool.calUpdate(editing, payload) : await window.tool.calAdd(payload);
    if (result?.error) { $('note').textContent = result.error === 'full' ? '일정이 너무 많아요. 지난 일정을 지워 주세요.' : '일정을 저장하지 못했어요.'; return; }
    cancelEdit();
    await load();
    $('what').focus();
  });

  function go(delta) {
    ({ year, month } = shiftMonth(year, month, delta));
    selected = key(year, month, 1);
    cancelEdit();
    load();
  }
  $('prev').addEventListener('click', () => go(-1));
  $('next').addEventListener('click', () => go(1));
  $('today').addEventListener('click', () => {
    const t = new Date();
    year = t.getFullYear(); month = t.getMonth() + 1; selected = keyOf(t);
    cancelEdit();
    load();
  });
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) { if (e.key === 'Escape') cancelEdit(); return; }
    if (e.key === 'PageUp') go(-1);
    else if (e.key === 'PageDown') go(1);
  });

  load();
})();

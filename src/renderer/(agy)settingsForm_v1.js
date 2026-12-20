// (agy) settingsForm v1 — 설정 창의 화면·펫 생활 옵션 (사용량 항목 제거판)
(() => {
  const api = window.widgetgotchi;
  const byId = id => document.getElementById(id);
  const el = (tag,text='',cls='') => {
    const n = document.createElement(tag);
    n.textContent = text;
    n.className = cls;
    return n;
  };
  const options = {
    '바탕화면':{autoHide:'전체화면 자동 숨김', lowPower:'저전력 모드',shortcuts:'전역 단축키'},
    '펫 생활':{footprints:'발자국',house:'잠자는 집',talk:'시간대별 대사',rare:'별빛 스킨 · 돌봄 3회 달성'}
  };
  const OFF_BY_DEFAULT = ['autoHide','lowPower','shortcuts','rare'];
  const settings = byId('more-settings');
  for (const [section, flags] of Object.entries(options)) {
    settings.append(el('strong',section));
    const grid = el('div','','tg-grid');
    for (const [key,text] of Object.entries(flags)) {
      const label = el('label');
      const box = el('input');
      box.type = 'checkbox';
      box.dataset.option = key;
      label.append(box,text);
      grid.append(label);
    }
    settings.append(grid);
  }
  // 원형 메뉴: 보일 항목과 순서
  const menuItems = () => window.RadialMenu.DEFAULT_ITEMS; // 스크립트 로드 순서와 무관하게 쓰는 시점에 읽는다
  settings.append(el('strong','원형 메뉴 (체크한 것만 보이고, ▲▼로 순서를 바꿔요)'));
  const menuList = el('div','','tg-menu-list');
  settings.append(menuList);
  function menuRow(item, checked) {
    const row = el('div','','tg-menu-row');
    row.setAttribute('role','listitem');
    row.dataset.id = item.id;
    const label = el('label');
    const box = el('input');
    box.type = 'checkbox';
    box.checked = checked;
    label.append(box,`${item.icon} ${item.label}`);
    const up = el('button','▲'), down = el('button','▼');
    up.type = down.type = 'button';
    up.setAttribute('aria-label',`${item.label} 위로`);
    down.setAttribute('aria-label',`${item.label} 아래로`);
    up.onclick = () => { if (row.previousElementSibling) menuList.insertBefore(row,row.previousElementSibling); refreshMenuButtons(); up.focus(); };
    down.onclick = () => { if (row.nextElementSibling) menuList.insertBefore(row.nextElementSibling,row); refreshMenuButtons(); down.focus(); };
    box.addEventListener('change', () => { // 마지막 하나는 끌 수 없다
      if (![...menuList.querySelectorAll('input')].some(b => b.checked)) { box.checked = true; menuNote.textContent = '메뉴에는 최소 한 개가 필요해요.'; }
      else menuNote.textContent = '';
    });
    row.append(label,up,down);
    return row;
  }
  const menuNote = el('div','','tg-menu-note');
  menuNote.setAttribute('role','status');
  settings.append(menuNote);
  menuList.setAttribute('role','list');
  menuList.setAttribute('aria-label','원형 메뉴 항목');
  function refreshMenuButtons() { // 맨 위 ▲, 맨 아래 ▼ 는 쓸 수 없다
    const rows = [...menuList.children];
    rows.forEach((r, i) => {
      const [up, down] = r.querySelectorAll('button');
      up.disabled = i === 0;
      down.disabled = i === rows.length - 1;
    });
  }
  function syncMenu(cfg) {
    const shown = Array.isArray(cfg.menuItems) && cfg.menuItems.length ? cfg.menuItems : menuItems().map(i => i.id);
    const order = [...shown, ...menuItems().map(i => i.id).filter(id => !shown.includes(id))];
    menuList.replaceChildren(...order.map(id => menuRow(menuItems().find(i => i.id === id), shown.includes(id))));
    refreshMenuButtons();
    menuNote.textContent = '';
  }
  function menuValues() {
    const ids = [...menuList.children].filter(r => r.querySelector('input').checked).map(r => r.dataset.id);
    return ids.length ? ids : menuItems().map(i => i.id); // (마지막 하나는 끌 수 없지만 안전장치)
  }
  const monitor = byId('tg-monitor');
  const reminder = byId('todo-reminder');
  reminder.onchange = () => { byId('todo-schedule').hidden = reminder.value !== 'auto'; };
  function sync(cfg) {
    reminder.value = cfg.todoReminder ?? 'auto';
    reminder.onchange();
    syncMenu(cfg);
    for (const box of settings.querySelectorAll('input[data-option]')) {
      const key = box.dataset.option;
      box.checked = cfg[key] ?? !OFF_BY_DEFAULT.includes(key);
    }
    monitor.replaceChildren(new Option('모든 모니터',''));
    if (cfg.monitorId) monitor.add(new Option('현재 모니터',cfg.monitorId,true,true));
    byId('tg-opacity').value = Math.round((cfg.opacity || 1)*100);
    api.monitors().then(list => {
      monitor.replaceChildren(new Option('모든 모니터',''),...list.map(d=>new Option(d.name,d.id)));
      monitor.value = cfg.monitorId || '';
    });
  }
  function values() {
    const result = {monitorId:monitor.value,opacity:Number(byId('tg-opacity').value)/100,menuItems:menuValues()};
    for (const box of settings.querySelectorAll('input[data-option]')) result[box.dataset.option] = box.checked;
    result.todoReminder = reminder.value;
    return result;
  }
  window.SettingsForm = {sync,values};
})();

// (agy) radialMenu v1 — 원형 메뉴 DOM·애니메이션·키보드 (배치 계산은 (agy)radialLayout_v1.js)
(() => {
  const ICON = 48;

  // 메뉴에 올릴 수 있는 전체 항목 (보일 항목과 순서는 설정의 menuItems)
  const DEFAULT_ITEMS = [
    { id: 'timer', icon: '⏱️', label: '타이머' },
    { id: 'todo', icon: '✅', label: '오늘 할 일' },
    { id: 'calendar', icon: '📅', label: '달력' },
    { id: 'capture', icon: '📸', label: '화면 캡처' },
    { id: 'favorites', icon: '⭐', label: '즐겨찾기' },
    { id: 'calc', icon: '🧮', label: '계산기' },
    { id: 'memo', icon: '📝', label: '포스트잇' },
    { id: 'clipboard', icon: '📋', label: '클립보드' },
  ];

  function create({ root, items: initialItems = DEFAULT_ITEMS, layout, onSelect }) {
    let items = initialItems;
    let open = false;
    let buttons = [];
    root.setAttribute('role', 'menu');
    root.setAttribute('aria-label', '편의기능 메뉴');

    function build(positions, center) {
      root.replaceChildren();
      buttons = positions.map((pos, i) => {
        const item = items[i];
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'radial-item';
        b.dataset.id = item.id;
        b.dataset.label = item.label;
        b.setAttribute('role', 'menuitem');
        b.setAttribute('aria-label', item.label);
        b.textContent = item.icon;
        b.style.left = pos.x - ICON / 2 + 'px';
        b.style.top = pos.y - ICON / 2 + 'px';
        b.style.setProperty('--dx', center.x - pos.x + 'px');
        b.style.setProperty('--dy', center.y - pos.y + 'px');
        b.style.transitionDelay = i * 20 + 'ms';
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          onSelect(item.id);
        });
        root.append(b);
        return b;
      });
    }

    /** center·bounds는 창 좌표. minRadius는 펫 몸집에 맞춰 호출하는 쪽이 정한다. */
    function show(center, bounds, opt = {}) {
      const result = layout.layout(center, bounds, items.length, { icon: ICON, ...opt });
      build(result.items, center);
      root.classList.add('open');
      open = true;
      // 한 프레임 뒤에 제자리로 펼친다 (transition 시작점을 만들기 위해)
      requestAnimationFrame(() => { if (open) root.classList.add('spread'); });
      buttons[0]?.focus({ preventScroll: true });
      return result;
    }

    function hide() {
      open = false;
      root.classList.remove('spread', 'open');
      root.replaceChildren();
      buttons = [];
    }

    function contains(x, y) {
      return buttons.some((b) => {
        // 펼치는 동안에는 크기·위치가 변하므로 최종 자리와 고정 크기로 판정한다
        const left = parseFloat(b.style.left), top = parseFloat(b.style.top);
        return x >= left && x <= left + ICON && y >= top && y <= top + ICON;
      });
    }

    function key(e) {
      if (!open || !buttons.length) return false;
      const i = buttons.indexOf(document.activeElement);
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (step) {
        buttons[(Math.max(0, i) + step + buttons.length) % buttons.length].focus();
        return true;
      }
      if (/^[1-9]$/.test(e.key) && buttons[Number(e.key) - 1]) {
        buttons[Number(e.key) - 1].click();
        return true;
      }
      return false;
    }

    // 보이는 항목과 순서를 바꾼다 (다음에 열 때부터 적용). 비어 있으면 기본값.
    function setItems(next) { items = Array.isArray(next) && next.length ? next : DEFAULT_ITEMS; }

    return { show, hide, contains, key, setItems, isOpen: () => open, count: () => buttons.length };
  }

  const api = { ICON, DEFAULT_ITEMS, create };
  if (typeof window !== 'undefined') window.RadialMenu = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

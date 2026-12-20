// (agy) clickState v1 — 접힘 / 육성(care) / 원형 메뉴(radial) 상태기계
// 순수 함수: reduce(state, event) → { state, effects }. DOM·Electron을 모르고, 모든 입구가 이 함수를 거친다.
(() => {
  const GUARD_MS = 250; // 상태가 바뀐 직후의 중복 클릭을 무시한다 (더블클릭이 메뉴를 깜빡이지 않게)

  const initial = () => ({ mode: 'collapsed', at: 0 });

  // effects 이름: showCare, hideCare, showRadial, hideRadial, focusWindow, select(id)
  function go(state, mode, now, effects) {
    return { state: { mode, at: now }, effects };
  }

  function reduce(state, event) {
    const now = Number.isFinite(event.now) ? event.now : Date.now();
    const mode = state.mode;
    const same = { state, effects: [] };

    switch (event.type) {
      case 'petClick':
        if (now - state.at < GUARD_MS && state.at) return same;
        if (mode === 'collapsed') return go(state, 'radial', now, ['showRadial', 'focusWindow']); // 처음 누르면 편의목록
        if (mode === 'radial') return go(state, 'care', now, ['hideRadial', 'showCare']); // 다시 누르면 육성으로
        return go(state, 'radial', now, ['hideCare', 'showRadial']); // 육성에서 누르면 다시 편의목록

      case 'trayToggle': // 트레이 클릭: 열려 있으면 접고, 접혀 있으면 육성을 연다
        if (mode === 'collapsed') return go(state, 'care', now, ['showCare', 'focusWindow']);
        return go(state, 'collapsed', now, collapseEffects(mode));

      case 'openRadial': // 단축키·우클릭: 바로 원형 메뉴
        if (mode === 'radial') return same;
        return go(state, 'radial', now, [...(mode === 'care' ? ['hideCare'] : []), 'showRadial', 'focusWindow']);

      case 'select':
        if (mode !== 'radial') return same;
        return go(state, 'collapsed', now, ['hideRadial', { select: String(event.id) }]);

      case 'outside': // 밖 클릭 · 포커스 잃음 · Esc · 드래그 시작 · 패널 열림
        if (mode === 'collapsed') return same;
        return go(state, 'collapsed', now, collapseEffects(mode));

      case 'dragStart': // 끌기 시작: 원형 메뉴만 접는다 (육성 창은 펫을 따라간다)
        if (mode !== 'radial') return same;
        return go(state, 'collapsed', now, ['hideRadial']);

      default:
        return same;
    }
  }

  function collapseEffects(mode) {
    return mode === 'care' ? ['hideCare'] : mode === 'radial' ? ['hideRadial'] : [];
  }

  const api = { GUARD_MS, initial, reduce };
  if (typeof window !== 'undefined') window.ClickState = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

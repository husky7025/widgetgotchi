// (agy) toolActions v1 — 메뉴 선택 및 도구별 반응
window.createToolActions = ({ standStill, showSpeech }) => {
  // 모든 메뉴 항목은 main 이 창을 열거나 프로그램을 실행한다 (렌더러는 항목 id 만 보낸다).
  const TOOL_IDS = window.RadialMenu.DEFAULT_ITEMS.map(i=>i.id);
  // 편의기능을 쓰면 캐릭터가 반응한다 (점수는 주지 않는다: 돌봄 점수는 쓰담·간식만)
  const TOOL_LINES = {
    calc: ['계산은 맡겨! 🧮', '숫자 계산 중이구나!'],
    memo: ['잊기 전에 적어 두자 📝', '포스트잇 붙였다!'],
    calendar: ['일정 챙기는 중이네 📅', '오늘 뭐 있더라?'],
    web: ['어디 구경 가볼까? 🌐', '인터넷 나들이!'],
    app: ['내 프로그램 켠다! 🧩'],
  };
  let lastToolLineAt = 0;
  function onToolUsedReaction(id) {
    const lines = TOOL_LINES[id];
    const now = Date.now();
    if (!lines || now - lastToolLineAt < 8000) return;
    lastToolLineAt = now;
    standStill('happy', 1200);
    showSpeech(lines[Math.floor(Math.random() * lines.length)], 2200);
  }

  function onMenuSelect(id) {
    if (TOOL_IDS.includes(id)) {
      window.widgetgotchi.openTool(id);
      standStill('happy', 1200);
      return;
    }
    const item = window.RadialMenu.DEFAULT_ITEMS.find((i) => i.id === id);
    standStill('happy', 1200);
    showSpeech(`${item ? item.label : id} 기능은 곧 만들어져요 🛠️`, 2600);
  }

  return { onToolUsedReaction, onMenuSelect };
};

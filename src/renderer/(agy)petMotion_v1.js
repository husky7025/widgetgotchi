// (agy) petMotion v1
// 펫의 움직임 계산(순수 함수). 그리기는 sprites.js 가 맡는다.
// 한 번 뛸 때마다 한 발씩 든다: 위상 θ 에서 몸은 |sinθ|, 발은 sinθ 를 쓰므로 접지 시점이 맞는다.
(() => {
  const SPEED = { stroll: 0.0065, work: 0.02, expect: 0.007, happy: 0.015, eat: 0.012 };
  const HEIGHT = { stroll: 3, work: 8, expect: 14, happy: 16 };
  const BLINK_STATES = ['idle', 'rest', 'stroll'];

  const phase = (state, time) => time * (SPEED[state] || 0);

  // 발을 번갈아 든다. 달리기·산책에서만 -1~1 을 돌려준다.
  function swing(state, time, side) {
    if (state !== 'stroll' && state !== 'work') return 0;
    return Math.sin(phase(state, time)) * side;
  }

  function foot(state, time, side) {
    if (state === 'drag') return { x: side * 3, y: 5 };
    const s = swing(state, time, side);
    if (state === 'work') return { x: s * 12, y: -Math.max(0, s) * 10 };
    if (state === 'stroll') return { x: s * 6, y: -Math.max(0, s) * 5 };
    return { x: 0, y: 0 };
  }

  // 팔은 반대편 발과 함께 흔든다
  function arm(state, time, side) {
    const s = -swing(state, time, side);
    if (state === 'work') return { x: s * 8, y: -s * 9 };
    if (state === 'stroll') return { x: s * 4, y: -s * 4 };
    return { x: 0, y: 0 };
  }

  // 뛰어오르는 높이와 착지 순간의 납작함. squash 는 캐릭터별 탄성(0이면 변형 없음).
  function hop(theta, height, squash) {
    const s = Math.abs(Math.sin(theta));
    const landing = Math.max(0, 1 - s / 0.22); // 바닥에 가까울수록 1
    return {
      dy: -s * height,
      scaleX: 1 - 0.03 * s * squash + 0.06 * landing * squash,
      scaleY: 1 + 0.04 * s * squash - 0.08 * landing * squash,
    };
  }

  function motion(state, flipX, time, squash = 1) {
    const base = { dx: 0, dy: 0, angle: 0, scaleX: 1, scaleY: 1 };
    const jump = (name) => ({ ...base, ...hop(phase(name, time), HEIGHT[name], squash) });

    if (state === 'work') return { ...jump('work'), angle: flipX ? -0.1 : 0.1 }; // 달리는 쪽으로 기울인다
    if (state === 'stroll') return { ...jump('stroll'), angle: Math.sin(phase('stroll', time)) * 0.04 };
    if (state === 'expect') return jump('expect');
    if (state === 'happy') return jump('happy');
    if (state === 'eat') {
      // 뛰지 않고 고개를 끄덕이며 먹는다
      const nod = Math.sin(phase('eat', time));
      return { ...base, dy: -Math.abs(nod) * 3, angle: nod * 0.03, scaleY: 1 - 0.015 * Math.abs(nod) * squash };
    }
    if (state === 'overheat') return { ...base, dx: Math.sin(time * 0.04) * 4 };
    if (state === 'drag') return { ...base, angle: Math.sin(time * 0.008) * 0.15 };
    if (state === 'sleep') return { ...base, scaleX: 1.06, scaleY: 0.86 + 0.025 * Math.sin(time * 0.0018) };
    const breath = Math.sin(time * 0.003);
    return { ...base, scaleX: 1 - 0.015 * breath, scaleY: 1 + 0.025 * breath };
  }

  // 높이 뜰수록 그림자는 작고 옅어진다
  function shadow(lift) {
    const k = Math.min(1, Math.max(0, lift) / 20);
    return { rx: 52 * (1 - 0.3 * k), alpha: 0.18 * (1 - 0.5 * k) };
  }

  function blinking(state, time) {
    return BLINK_STATES.includes(state) && time % 3600 < 140;
  }

  const api = { phase, swing, foot, arm, hop, motion, shadow, blinking, SPEED, HEIGHT };
  if (typeof window !== 'undefined') window.PetMotion = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

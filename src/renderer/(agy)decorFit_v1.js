// (agy) decorFit v1
// 장식 위치 보정: 머리·얼굴·몸 기준점마다 이동(x,y)과 크기(s, %)를 캐릭터별로 저장한다.
// 기본값(0, 0, 100)에서는 그림이 달라지지 않는다.
(() => {
  const node = typeof window === 'undefined';
  const ANCHORS = ['head', 'face', 'body'];
  const LIMITS = { x: [-30, 30], y: [-30, 30], s: [60, 140] };
  const DEFAULT = { x: 0, y: 0, s: 100 };
  const MAX_CHARACTERS = 40;

  const clampInt = (v, [lo, hi], fallback) => (Number.isInteger(v) ? Math.max(lo, Math.min(hi, v)) : fallback);
  const entry = (raw) => ({
    x: clampInt(raw?.x, LIMITS.x, 0),
    y: clampInt(raw?.y, LIMITS.y, 0),
    s: clampInt(raw?.s, LIMITS.s, 100),
  });
  const isDefault = (e) => e.x === 0 && e.y === 0 && e.s === 100;

  // 한 캐릭터의 보정. 기본값인 기준점은 저장하지 않는다.
  function fitFor(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const a of ANCHORS) {
      const e = entry(raw[a]);
      if (!isDefault(e)) out[a] = e;
    }
    return out;
  }

  // config.decorFit 전체 검증: 캐릭터 키 형식, 최대 개수, 값 범위
  function sanitize(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const [key, value] of Object.entries(raw)) {
      if (!/^[a-z0-9_-]{1,24}$/.test(key) || Object.keys(out).length >= MAX_CHARACTERS) continue;
      const fit = fitFor(value);
      if (Object.keys(fit).length) out[key] = fit;
    }
    return out;
  }

  // 한 단계 바꾼다. field: x|y|s, 결과는 범위 안으로 맞춘다.
  function nudge(fit, anchor, field, delta) {
    if (!ANCHORS.includes(anchor) || !LIMITS[field]) return fitFor(fit);
    const next = { ...fitFor(fit) };
    const e = entry(next[anchor]);
    e[field] = clampInt(e[field] + delta, LIMITS[field], e[field]);
    if (isDefault(e)) delete next[anchor];
    else next[anchor] = e;
    return next;
  }

  // 끌기: 시작할 때의 보정(base)에 이동량(dx, dy)을 더한 값으로 한 번에 정한다. 범위는 같다.
  function move(base, anchor, dx, dy) {
    if (!ANCHORS.includes(anchor) || !Number.isFinite(dx) || !Number.isFinite(dy)) return fitFor(base);
    const next = { ...fitFor(base) };
    const e = entry(next[anchor]);
    e.x = clampInt(Math.round(e.x + dx), LIMITS.x, e.x);
    e.y = clampInt(Math.round(e.y + dy), LIMITS.y, e.y);
    if (isDefault(e)) delete next[anchor];
    else next[anchor] = e;
    return next;
  }

  const reset = (fit, anchor) => {
    const next = { ...fitFor(fit) };
    delete next[anchor];
    return next;
  };

  // 기준점 (ax, ay) 둘레로 이동·확대하는 그림 변환. fit 가 없으면 아무것도 하지 않는다.
  function apply(ctx, fit, anchor, ax, ay, draw) {
    const e = fit && fit[anchor];
    if (!e) { draw(); return; }
    ctx.save();
    ctx.translate(ax + e.x, ay + e.y);
    ctx.scale(e.s / 100, e.s / 100);
    ctx.translate(-ax, -ay);
    try { draw(); } finally { ctx.restore(); }
  }

  const api = { ANCHORS, LIMITS, DEFAULT, MAX_CHARACTERS, fitFor, sanitize, nudge, move, reset, apply };
  if (node) module.exports = api;
  else window.DecorFit = api;
})();

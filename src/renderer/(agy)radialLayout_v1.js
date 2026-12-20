// (agy) radialLayout v1 — 원형 메뉴 아이콘 배치 (위쪽 반원, 화면 가장자리에서는 각도 범위를 좁힘)
// 좌표는 창 안 픽셀(y는 아래로 증가). 각도는 +x축에서 위쪽으로 잰 도(°), 12~168.
(() => {
  const STEP = 1; // 각도 탐색 간격(°)
  const MIN_DEG = 12; // 펫과 같은 높이까지 내려오지 않게
const MAX_DEG = 168;
const MAX_SPACING_DEG = 38; // 아이콘이 적을 때 너무 벌어지지 않게

  function spot(center, radius, deg) {
    const a = (deg * Math.PI) / 180;
    return { x: center.x + radius * Math.cos(a), y: center.y - radius * Math.sin(a) };
  }

  function fits(p, half, bounds) {
    return p.x - half >= bounds.left && p.x + half <= bounds.right && p.y - half >= bounds.top && p.y + half <= bounds.bottom;
  }

  // 아이콘이 모두 bounds 안에 들어오는 가장 긴 연속 각도 구간 [from,to] (없으면 null)
  function longestRange(center, radius, half, bounds) {
    let best = null;
    let start = null;
    for (let d = MIN_DEG; d <= MAX_DEG + STEP; d += STEP) {
      const ok = d <= MAX_DEG && fits(spot(center, radius, d), half, bounds);
      if (ok && start === null) start = d;
      if (!ok && start !== null) {
        const range = { from: start, to: d - STEP };
        if (!best || range.to - range.from > best.to - best.from) best = range;
        start = null;
      }
    }
    return best;
  }

  /**
   * @param {{x:number,y:number}} center 펫 중심(창 좌표)
   * @param {{left:number,top:number,right:number,bottom:number}} bounds 아이콘이 있어야 할 영역(창 좌표, 작업 영역과 창의 교집합)
   * @param {number} count 아이콘 수
   * @param {{minRadius?:number,maxRadius?:number,icon?:number,gap?:number}} opt
   * @returns {{items:{x:number,y:number,deg:number}[],radius:number,shown:number,hidden:number}}
   */
  function layout(center, bounds, count, opt = {}) {
    const icon = opt.icon ?? 48;
    const gap = opt.gap ?? 8;
    const minR = opt.minRadius ?? 110;
    const maxR = opt.maxRadius ?? 150;
    const half = icon / 2;
    if (count <= 0) return { items: [], radius: minR, shown: 0, hidden: 0 };

    if (opt.circle && count <= 8 && minR >= (icon+gap) / Math.sqrt(2-Math.SQRT2)) {
      const ring = Array.from({length:count},(_,i)=>{
        const deg = 90 - 360*i/count;
        return {...spot(center,minR,deg),deg};
      });
      if (ring.every(p=>fits(p,half,bounds))) return {items:ring, radius:minR, shown:count,hidden:0};
    }

    for (let r = minR; r <= maxR; r += 6) {
      const range = longestRange(center, r, half, bounds);
      if (!range) continue;
      const spacing = 2 * Math.asin(Math.min(1, (icon + gap) / (2 * r))) * (180 / Math.PI);
      const needed = (count - 1) * spacing;
      if (needed <= range.to - range.from + 1e-9) {
        const spacingUsed = count === 1 ? 0 : Math.min(MAX_SPACING_DEG, (range.to - range.from) / (count - 1));
        const span = spacingUsed * (count - 1);
        const mid = (range.from + range.to) / 2;
        return { items: place(center, r, mid - span / 2, spacingUsed, count), radius: r, shown: count, hidden: 0 };
      }
    }

    // 끝까지 모자라면 맞는 만큼만 보여 준다
    const range = longestRange(center, maxR, half, bounds);
    if (!range) return { items: [], radius: maxR, shown: 0, hidden: count };
    const spacing = 2 * Math.asin(Math.min(1, (icon + gap) / (2 * maxR))) * (180 / Math.PI);
    const fit = Math.max(1, Math.min(count, Math.floor((range.to - range.from) / spacing) + 1));
    const span = spacing * (fit - 1);
    const mid = (range.from + range.to) / 2;
    return { items: place(center, maxR, mid - span / 2, fit === 1 ? 0 : spacing, fit), radius: maxR, shown: fit, hidden: count - fit };
  }

  function place(center, radius, startDeg, spacing, count) {
    // 왼쪽(큰 각도)에서 오른쪽(작은 각도) 순서가 아니라, 오른쪽→왼쪽 시계 반대 방향 순서로 번호가 매겨지도록 큰 각도부터 놓는다
    return Array.from({ length: count }, (_, i) => {
      const deg = startDeg + spacing * (count - 1 - i);
      const p = spot(center, radius, deg);
      return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, deg: Math.round(deg * 10) / 10 };
    });
  }

  const api = { layout, longestRange };
  if (typeof window !== 'undefined') window.RadialLayout = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

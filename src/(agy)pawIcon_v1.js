// (agy) pawIcon v1
// 고양이 발바닥(젤리) 트레이/앱 아이콘을 안티앨리어싱 RGBA 버퍼로 렌더링한다.

function ellipseSdf(px, py, cx, cy, rx, ry, angleRad) {
  const dx = px - cx;
  const dy = py - cy;
  const c = Math.cos(-angleRad);
  const s = Math.sin(-angleRad);
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const nx = lx / rx;
  const ny = ly / ry;
  const len = Math.hypot(nx, ny);
  if (len === 0) return -Math.min(rx, ry);
  return (len - 1) * Math.min(rx, ry);
}

function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

const TOES = [
  { cx: 0.175, cy: 0.47, rx: 0.095, ry: 0.125, rot: -0.38 },
  { cx: 0.375, cy: 0.24, rx: 0.095, ry: 0.132, rot: -0.12 },
  { cx: 0.625, cy: 0.24, rx: 0.095, ry: 0.132, rot: 0.12 },
  { cx: 0.825, cy: 0.47, rx: 0.095, ry: 0.125, rot: 0.38 },
];

function pawSdf(x, y) {
  let toeDist = Infinity;
  for (const t of TOES) {
    const d = ellipseSdf(x, y, t.cx, t.cy, t.rx, t.ry, t.rot);
    if (d < toeDist) toeDist = d;
  }
  const topDome = ellipseSdf(x, y, 0.50, 0.63, 0.175, 0.15, 0);
  const leftLobe = ellipseSdf(x, y, 0.36, 0.745, 0.155, 0.14, -0.15);
  const rightLobe = ellipseSdf(x, y, 0.64, 0.745, 0.155, 0.14, 0.15);
  const palm = smin(topDome, smin(leftLobe, rightLobe, 0.075), 0.075);
  return Math.min(toeDist, palm);
}

function highlightSdf(x, y) {
  let d = ellipseSdf(x, y, 0.44, 0.60, 0.058, 0.038, -0.35);
  for (const t of TOES) {
    const hd = ellipseSdf(x, y, t.cx - 0.018, t.cy - 0.032, t.rx * 0.34, t.ry * 0.3, t.rot);
    if (hd < d) d = hd;
  }
  return d;
}

// RGBA 또는 BGRA(Electron nativeImage.createFromBitmap 용) 버퍼를 생성한다.
function renderPawIcon(size, options = {}) {
  const format = options.format === 'bgra' ? 'bgra' : 'rgba';
  const buf = Buffer.alloc(size * size * 4, 0);
  const samples = size <= 32 ? 4 : 2;
  const invSamples = 1 / (samples * samples);
  const outlineWidth = size <= 32 ? 0.042 : 0.035;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const nx = (px + (sx + 0.5) / samples) / size;
          const ny = (py + (sy + 0.5) / samples) / size;
          const d = pawSdf(nx, ny);

          if (d <= outlineWidth) {
            let r;
            let g;
            let b;
            if (d <= 0) {
              // 코랄 핑크 젤리 그라데이션 (위쪽 밝고 아래쪽 살짝 진하게)
              const t = Math.max(0, Math.min(1, (ny - 0.15) / 0.75));
              r = 255;
              g = Math.round(154 - t * 38);
              b = Math.round(178 - t * 30);

              if (highlightSdf(nx, ny) <= 0) {
                r = Math.min(255, r + 24);
                g = Math.min(255, g + 58);
                b = Math.min(255, b + 52);
              }
            } else {
              // 레트로 다크 브라운 외곽선 (#2D221E)
              r = 45;
              g = 34;
              b = 30;
            }
            rSum += r;
            gSum += g;
            bSum += b;
            aSum += 255;
          }
        }
      }

      const a = Math.round(aSum * invSamples);
      if (a === 0) continue;
      const denom = aSum / 255;
      const r = Math.round(rSum / denom);
      const g = Math.round(gSum / denom);
      const b = Math.round(bSum / denom);

      const idx = (py * size + px) * 4;
      if (format === 'bgra') {
        buf[idx] = b;
        buf[idx + 1] = g;
        buf[idx + 2] = r;
        buf[idx + 3] = a;
      } else {
        buf[idx] = r;
        buf[idx + 1] = g;
        buf[idx + 2] = b;
        buf[idx + 3] = a;
      }
    }
  }
  return buf;
}

module.exports = {
  renderPawIcon,
};

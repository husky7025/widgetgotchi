// (agy) radialLayout test v1
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { layout } = require('../src/renderer/(agy)radialLayout_v1');

const win = { left: 0, top: 0, right: 420, bottom: 558 };
const center = { x: 210, y: 470 };
const inside = (items, b, half = 24) => items.every(p => p.x - half >= b.left && p.x + half <= b.right && p.y - half >= b.top && p.y + half <= b.bottom);

test('가운데에서는 위쪽 반원에 6개가 모두 들어가고 좌우 대칭이다', () => {
  const r = layout(center, win, 6);
  assert.equal(r.shown, 6);
  assert.equal(r.hidden, 0);
  assert.ok(inside(r.items, win));
  assert.ok(r.items.every(p => p.y < center.y)); // 전부 펫 중심보다 위
  const mid = r.items.reduce((a, p) => a + p.x, 0) / 6;
  assert.ok(Math.abs(mid - center.x) < 1);
});
test('아이콘 수 1·3·8이 모두 겹치지 않게 배치된다', () => {
  for (const n of [1, 3, 8]) {
    const r = layout(center, win, n);
    assert.equal(r.items.length, n, 'n=' + n);
    for (let i = 0; i < r.items.length; i++) for (let j = i + 1; j < r.items.length; j++) {
      assert.ok(Math.hypot(r.items[i].x - r.items[j].x, r.items[i].y - r.items[j].y) >= 48, `겹침 n=${n}`);
    }
  }
});
test('왼쪽 화면 가장자리에서는 오른쪽으로 치우친 구간만 쓴다', () => {
  const edge = { left: 150, top: 0, right: 420, bottom: 558 }; // 작업 영역이 창 왼쪽을 잘라 냄
  const r = layout({ x: 170, y: 470 }, edge, 4);
  assert.ok(inside(r.items, edge));
  assert.ok(r.items.every(p => p.x >= 150 + 24));
});
test('오른쪽 가장자리, 위쪽이 좁은 경우도 영역 밖으로 나가지 않는다', () => {
  const right = { left: 0, top: 0, right: 260, bottom: 558 };
  assert.ok(inside(layout({ x: 240, y: 470 }, right, 5).items, right));
  const lowCeil = { left: 0, top: 300, right: 420, bottom: 558 };
  const r = layout(center, lowCeil, 5);
  assert.ok(inside(r.items, lowCeil));
});
test('공간이 모자라면 들어가는 만큼만 보여 주고 나머지는 hidden으로 센다', () => {
  const tiny = { left: 150, top: 380, right: 270, bottom: 558 };
  const r = layout(center, tiny, 8);
  assert.ok(r.shown < 8);
  assert.equal(r.shown + r.hidden, 8);
  assert.ok(inside(r.items, tiny));
});
test('아이콘이 0개면 빈 결과', () => {
  assert.deepEqual(layout(center, win, 0).items, []);
});
test('화면 끝에 붙은 펫도 반지름을 키우면 6개가 모두 들어간다', () => {
  const edge = { left: 130, top: 0, right: 420, bottom: 558 }; // 작업 영역이 창 왼쪽 130px를 잘라 냄
  const r = layout({ x: 180, y: 470 }, edge, 6, { minRadius: 110, maxRadius: 200 });
  assert.equal(r.shown, 6);
  assert.ok(inside(r.items, edge));
});

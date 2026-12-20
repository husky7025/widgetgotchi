// (agy) petMotion_v1.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const M = require('../src/renderer/(agy)petMotion_v1');

const STATES = ['idle', 'rest', 'stroll', 'work', 'expect', 'happy', 'eat', 'sleep', 'drag', 'overheat'];

test('모든 상태·시간에서 값이 유한하다', () => {
  for (const state of STATES) for (const flip of [false, true]) for (let t = 0; t < 12000; t += 37) {
    for (const v of Object.values(M.motion(state, flip, t, 1.5))) assert.ok(Number.isFinite(v), `${state} ${t}`);
    for (const side of [-1, 1]) {
      for (const v of [...Object.values(M.foot(state, t, side)), ...Object.values(M.arm(state, t, side))]) assert.ok(Number.isFinite(v));
    }
  }
});

test('산책과 달리기에서 왼발과 오른발이 번갈아 올라간다', () => {
  for (const state of ['stroll', 'work']) {
    let lifted = { '-1': 0, '1': 0 };
    for (let t = 0; t < 4000; t += 5) {
      const l = M.foot(state, t, -1).y, r = M.foot(state, t, 1).y;
      assert.ok(l === 0 || r === 0, `${state} ${t}: 두 발이 동시에 올라감`);
      if (l < 0) lifted['-1']++;
      if (r < 0) lifted['1']++;
    }
    assert.ok(lifted['-1'] > 100 && lifted['1'] > 100);
  }
});

test('발을 드는 순간이 몸이 가장 높은 순간과 맞는다', () => {
  // 몸이 바닥에 닿는 순간(dy≈0)에는 두 발 모두 바닥에 있다
  for (const state of ['stroll', 'work']) {
    const t = Math.PI / M.SPEED[state]; // θ = π: 착지
    assert.ok(Math.abs(M.motion(state, false, t).dy) < 1e-6);
    assert.ok(Math.abs(M.foot(state, t, 1).y) < 1e-6 && Math.abs(M.foot(state, t, -1).y) < 1e-6);
  }
});

test('팔은 같은 쪽 발과 반대로 움직인다', () => {
  const t = 300;
  assert.ok(M.foot('work', t, 1).x * M.arm('work', t, 1).x < 0);
});

test('착지 순간에 납작해지고 공중에서 길쭉해지며 탄성 0이면 변하지 않는다', () => {
  const land = Math.PI / M.SPEED.happy;
  const peak = (Math.PI / 2) / M.SPEED.happy;
  assert.ok(M.motion('happy', false, land, 1).scaleY < 1);
  assert.ok(M.motion('happy', false, land, 1).scaleX > 1);
  assert.ok(M.motion('happy', false, peak, 1).scaleY > 1);
  const flat = M.motion('happy', false, land, 0);
  assert.deepEqual([flat.scaleX, flat.scaleY], [1, 1]);
});

test('기쁨은 먹기보다 훨씬 높이 뛴다', () => {
  let happy = 0, eat = 0;
  for (let t = 0; t < 3000; t += 5) {
    happy = Math.max(happy, -M.motion('happy', false, t).dy);
    eat = Math.max(eat, -M.motion('eat', false, t).dy);
  }
  assert.ok(happy >= 14 && eat <= 3.01);
});

test('높이 뜰수록 그림자가 작고 옅다', () => {
  const ground = M.shadow(0), high = M.shadow(20);
  assert.ok(high.rx < ground.rx && high.alpha < ground.alpha);
  assert.deepEqual(M.shadow(-5), ground);
});

test('쉬는 중에도 깜빡이고 자거나 기쁠 때는 깜빡이지 않는다', () => {
  assert.ok(M.blinking('rest', 10) && M.blinking('stroll', 10) && M.blinking('idle', 10));
  assert.ok(!M.blinking('rest', 1000));
  for (const s of ['sleep', 'happy', 'eat', 'work', 'drag']) assert.ok(!M.blinking(s, 10));
});

// (agy) decorFit_v1.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/renderer/(agy)decorFit_v1');
const { sanitize } = require('../src/(agy)preferences_v1');

test('범위를 넘거나 숫자가 아닌 값은 고치고, 기본값은 저장하지 않는다', () => {
  const out = D.sanitize({ cat: { head: { x: 99, y: -99, s: 500 }, face: { x: '3', y: 1.5, s: 100 }, body: { x: 0, y: 0, s: 100 } }, 'BAD KEY': { head: { x: 1 } }, bot: 5 });
  assert.deepEqual(out, { cat: { head: { x: 30, y: -30, s: 140 } } });
  assert.deepEqual(D.sanitize(null), {});
  assert.deepEqual(D.sanitize([1]), {});
});

test('캐릭터는 최대 40개까지만 저장한다', () => {
  const raw = {};
  for (let i = 0; i < 60; i++) raw['c' + i] = { head: { x: 1, y: 0, s: 100 } };
  assert.equal(Object.keys(D.sanitize(raw)).length, 40);
});

test('nudge: 한 단계씩 바꾸고 범위에서 멈추며 기본값이 되면 지운다', () => {
  let fit = D.nudge({}, 'face', 'x', 5);
  assert.deepEqual(fit, { face: { x: 5, y: 0, s: 100 } });
  fit = D.nudge(fit, 'face', 'x', -5);
  assert.deepEqual(fit, {});
  fit = D.nudge({}, 'head', 's', 999);
  assert.equal(fit.head.s, 140);
  assert.deepEqual(D.nudge({}, 'nose', 'x', 1), {});
  assert.deepEqual(D.reset({ head: { x: 1, y: 0, s: 100 }, body: { x: 2, y: 0, s: 100 } }, 'head'), { body: { x: 2, y: 0, s: 100 } });
});

test('apply: 보정이 없으면 그대로 그리고, 있으면 기준점 둘레로 변환한다', () => {
  const calls = [];
  const ctx = { save: () => calls.push('save'), restore: () => calls.push('restore'),
    translate: (x, y) => calls.push(['t', x, y]), scale: (x, y) => calls.push(['s', x, y]) };
  let drawn = 0;
  D.apply(ctx, {}, 'head', 80, 40, () => drawn++);
  assert.equal(drawn, 1);
  assert.deepEqual(calls, []);
  D.apply(ctx, { head: { x: 4, y: -2, s: 120 } }, 'head', 80, 40, () => drawn++);
  assert.equal(drawn, 2);
  assert.deepEqual(calls, ['save', ['t', 84, 38], ['s', 1.2, 1.2], ['t', -80, -40], 'restore']);
});

test('환경설정 검증이 decorFit 을 걸러 낸다', () => {
  assert.deepEqual(sanitize({ decorFit: { custom: { body: { x: 40, y: 2, s: 80 } }, Bad: {} } }).decorFit, { custom: { body: { x: 30, y: 2, s: 80 } } });
  assert.equal('decorFit' in sanitize({}), false);
});

test('move: 시작 보정에 이동량을 더하고 범위에서 멈춘다', () => {
  assert.deepEqual(D.move({}, 'head', 6.4, -3.6), { head: { x: 6, y: -4, s: 100 } });
  assert.deepEqual(D.move({ head: { x: 20, y: 0, s: 100 } }, 'head', 99, 0).head.x, 30);
  assert.deepEqual(D.move({ head: { x: 5, y: 0, s: 100 } }, 'head', -5, 0), {}); // 기본값이 되면 지운다
  assert.deepEqual(D.move({ face: { x: 1, y: 0, s: 100 } }, 'nose', 3, 3), { face: { x: 1, y: 0, s: 100 } });
  assert.deepEqual(D.move({}, 'head', NaN, 1), {});
});

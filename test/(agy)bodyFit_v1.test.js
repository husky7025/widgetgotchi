// (agy) bodyFit_v1.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const B = require('../src/renderer/(agy)bodyFit_v1');

test('체형표는 v2.0.0까지 쓰던 숫자와 같다', () => {
  assert.deepEqual(B.fitFor('cat'), { x: 80, y: 130, scale: 1 });
  assert.deepEqual(B.fitFor('bot'), { x: 80, y: 130, scale: 1 });
  assert.deepEqual(B.fitFor('slime'), { x: 80, y: 139, scale: 0.8 });
  assert.deepEqual(B.fitFor('friend'), { x: 80, y: 130, scale: 1 });
  assert.deepEqual(B.fitFor('모르는 종류'), B.BODY.cat);
});

test('sprites.js 는 의상 위치 숫자를 직접 쓰지 않고 체형표를 쓴다', () => {
  const src = fs.readFileSync(__dirname + '/../src/renderer/sprites.js', 'utf8');
  assert.equal(/drawCoat\(ctx,\s*t,\s*\d/.test(src), false);
  const expected = 1; // 12띠 공통 의상 레이어
  assert.equal((src.match(/drawCoat\(ctx,t,'\w+'\)/g) || []).length, expected);
});

test('의상 실루엣: 허용 목록 안의 값만 쓰고, 안 적은 의상은 tee', () => {
  const Collection = require('../src/renderer/(agy)collection_v1');
  const Costumes = require('../src/renderer/(agy)costumes_v1');
  const coats = Collection.items.filter((i) => i.slot === 'coat');
  assert.ok(coats.every((i) => Collection.SILHOUETTES.includes(i.silhouette)));
  assert.deepEqual(Collection.SILHOUETTES, Costumes.SILHOUETTES);
  assert.equal(coats.find((i) => i.id === 'rugby').silhouette, 'tee');
  const changed = coats.filter((i) => i.silhouette !== 'tee');
  assert.equal(changed.length, 10);
  assert.equal(new Set(changed.map((i) => i.silhouette)).size, 5); // tee 말고 다섯 가지 모두 쓴다
  for (const key of Costumes.SILHOUETTES) if (key !== 'cape') assert.ok(Costumes.SHAPES[key], key + ' 경로');
});

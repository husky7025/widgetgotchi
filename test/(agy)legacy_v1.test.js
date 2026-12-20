// (agy) legacy_v1.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/renderer/(agy)legacy_v1');

test('컨디션은 돌봄 1점 + 게임 승리 2점으로 네 단계가 된다', () => {
  assert.equal(L.conditionFor({ cares: 0, wins: 0, streak: 0 }).id, 'bored');
  assert.equal(L.conditionFor({ cares: 0, wins: 0, streak: 3 }).id, 'normal'); // 연속 출석 중이면 심심하지 않다
  assert.equal(L.conditionFor({ cares: 2 }).id, 'normal');
  assert.equal(L.conditionFor({ cares: 3 }).id, 'good');
  assert.equal(L.conditionFor({ cares: 2, wins: 2 }).id, 'great');
  assert.equal(L.conditionFor({ cares: 6 }).score, 6);
  assert.equal(L.conditionFor({ cares: -4, wins: NaN }).id, 'bored');
});

test('업적은 조건을 채울 때 한 번만 새로 나온다', () => {
  assert.deepEqual(L.newlyEarned({}, []), []);
  assert.deepEqual(L.newlyEarned({ endings: ['bond'] }, []), ['first_ending']);
  assert.deepEqual(L.newlyEarned({ endings: ['bond'] }, ['first_ending']), []);
  const all = L.newlyEarned({ endings: ['a', 'b', 'c', 'd', 'e', 'f'], generation: 3, bestStreak: 30, peakLevel: 99,
    scores: { run: 12, merge: 12, fish: 12, block: 12, bubble: 12 }, stats: { bond: 100 } }, []);
  assert.equal(all.length, L.ACHIEVEMENTS.length);
  assert.equal(new Set(L.ACHIEVEMENTS.map((a) => a.id)).size, L.ACHIEVEMENTS.length);
  assert.equal(new Set(L.ACHIEVEMENTS.map((a) => a.title)).size, L.ACHIEVEMENTS.length);
});

test('추억: 모양이 맞지 않는 항목과 중복은 버리고 60개까지만 남긴다', () => {
  const clean = L.sanitizeMemories([
    { k: 'ending', ref: 'bond-g1', day: '2026-12-17' }, { k: 'ending', ref: 'bond-g1', day: '2026-12-18' },
    { k: 'evil', ref: 'x', day: '2026-12-17' }, { k: 'gen', ref: '../x', day: '2026-12-17' }, { k: 'gen', ref: '2', day: 'tomorrow' }, null,
  ]);
  assert.deepEqual(clean, [{ k: 'ending', ref: 'bond-g1', day: '2026-12-17' }]);
  const list = [];
  for (let i = 0; i < 80; i++) L.remember(list, 'level', 'l' + i, '2026-12-17');
  assert.equal(list.length, 60);
  assert.equal(L.remember(list, 'level', 'l79', '2026-12-17'), false);
  assert.equal(L.sanitizeMemories(list).length, 60);
});

test('추억 문장', () => {
  const names = { ending: (id) => ({ bond: '평생 단짝' })[id], item: (id) => '리본' };
  assert.equal(L.memoryText({ k: 'ending', ref: 'bond-g2' }, names), '엔딩 · 평생 단짝 (2세대)');
  assert.equal(L.memoryText({ k: 'gen', ref: '2' }), '2세대를 새로 시작했어요');
  assert.equal(L.memoryText({ k: 'level', ref: 'l50g1' }), 'Lv.50 달성 (1세대)');
  assert.equal(L.memoryText({ k: 'ach', ref: 'streak7' }), '업적 · 일주일 연속');
});

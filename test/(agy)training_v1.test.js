// (agy) training_v1.test.js
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const T = require('../src/renderer/(agy)training_v1');
const Legacy = require('../src/renderer/(agy)legacy_v1');
const { Growth, RULES, MAX_POINTS } = require('../src/growth');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tg-training-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const file = (n) => path.join(dir, `${n}.json`);
const at = (day, hour, minute = 0) => new Date(2026, 0, 1 + day, hour, minute).getTime();
function careAllDay(g, day) {
  for (let m = 8 * 60; m <= 18 * 60; m += 10) for (const k of Object.keys(RULES)) g.care(k, at(day, 0, m));
}
const finish = (g) => { for (let d = 0; d < 20; d++) careAllDay(g, d); };

test('능력치는 100에서 멈추고 줄지 않는다', () => {
  const s = T.initial({});
  for (let i = 0; i < 150; i++) T.care(s, 'pet', 'd');
  assert.equal(s.stats.bond, 100);
  assert.deepEqual(T.care(s, 'pet', 'd'), {});
});

test('게임은 종목별 하루 한 번, 승리했을 때만 능력치를 준다', () => {
  const s = T.initial({});
  assert.deepEqual(T.game(s, 'block', false, 'd'), {});
  assert.deepEqual(T.game(s, 'block', true, 'd'), { smart: 5 });
  assert.deepEqual(T.game(s, 'block', true, 'd'), {});
  T.newDay(s);
  assert.deepEqual(T.game(s, 'block', true, 'e'), { smart: 5 });
});

test('엔딩 6종 판정', () => {
  const s = (b, h, m, t) => ({ bond: b, health: h, smart: m, talent: t });
  assert.equal(T.endingFor(s(100, 100, 100, 100)), 'legend');
  assert.equal(T.endingFor(s(80, 70, 60, 80)), 'all');
  assert.equal(T.endingFor(s(100, 10, 10, 10)), 'bond');
  assert.equal(T.endingFor(s(10, 100, 10, 10)), 'health');
  assert.equal(T.endingFor(s(10, 10, 100, 10)), 'smart');
  assert.equal(T.endingFor(s(10, 10, 10, 100)), 'talent');
  assert.equal(T.endingFor(s(0, 0, 0, 0)), 'all');
});

test('성격은 최근 7일 비율로 하루 한 번 정한다', () => {
  const s = T.initial({});
  for (let d = 1; d <= 3; d++) { T.care(s, 'pet', `d${d}`); for (let i = 0; i < 4; i++) T.care(s, 'pet', `d${d}`); }
  assert.equal(T.judge(s, 'd4'), 'bond');
  assert.equal(s.judgedDay, 'd4');
  s.personality = 'x';
  assert.equal(T.judge(s, 'd4'), 'x'); // 같은 날은 다시 보지 않는다
});

test('기록이 적으면 성격을 바꾸지 않는다', () => {
  const s = T.initial({});
  T.care(s, 'pet', 'd1');
  assert.equal(T.judge(s, 'd2'), 'baby');
});

test('저장 값이 깨져도 기본값으로 복구한다', () => {
  const s = T.initial({ stats: { bond: 999, health: -3, smart: 'x' }, personality: 'zzz', ending: 'nope', endings: [{ id: 'bond' }, { id: 'bond' }, null] });
  assert.deepEqual(s.stats, { bond: 100, health: 0, smart: 0, talent: 0 });
  assert.equal(s.personality, 'baby');
  assert.equal(s.ending, null);
  assert.equal(s.endings.length, 1);
});

test('이전 버전 파일은 레벨에 맞춰 능력치를 받는다', () => {
  const p = file('old');
  fs.writeFileSync(p, JSON.stringify({ points: MAX_POINTS }));
  const s = new Growth(p).snapshot(at(0, 9));
  assert.equal(s.level, 99);
  assert.deepEqual(Object.values(s.training.stats), [29, 29, 29, 29]);
  assert.equal(s.training.ending.id, 'all');
});

test('Lv.99 도달 때 엔딩이 정해지고 care 결과에 담긴다', () => {
  const g = new Growth(file('end'));
  let ending = null;
  for (let d = 0; d < 20; d++) for (let m = 480; m <= 1080; m += 10) for (const k of Object.keys(RULES)) {
    const r = g.care(k, at(d, 0, m));
    if (r.ending) ending = r.ending;
  }
  assert.ok(ending);
  const s = g.snapshot(at(20, 9));
  assert.equal(s.level, 99);
  assert.equal(s.training.ending.id, ending.id);
  assert.equal(s.training.stats.bond, 100);
  assert.equal(s.training.stats.health, 100);
});

test('유지: 레벨과 엔딩이 그대로고, 이후에도 초기화할 수 있다', () => {
  const g = new Growth(file('keep'));
  finish(g);
  assert.equal(g.chooseEnding('keep', at(21, 9)).ok, true);
  const s = g.snapshot(at(21, 9));
  assert.equal(s.level, 99);
  assert.equal(s.training.choice, 'keep');
  assert.equal(g.chooseEnding('reset', at(21, 9)).ok, true);
});

test('초기화: Lv.0 새 세대, 코인과 엔딩 도감은 남는다', () => {
  const p = file('reset');
  const g = new Growth(p);
  finish(g);
  const coins = g.snapshot(at(21, 9)).collection.coins;
  const first = g.snapshot(at(21, 9)).training.ending.id;
  assert.equal(g.chooseEnding('reset', at(21, 9)).ok, true);
  const s = new Growth(p).snapshot(at(21, 9)); // 다시 불러와도 유지
  assert.equal(s.level, 0);
  assert.equal(s.training.generation, 2);
  assert.deepEqual(Object.values(s.training.stats), [0, 0, 0, 0]);
  assert.equal(s.training.ending, null);
  assert.equal(s.collection.coins, coins + 20); // 새 출발 업적
  assert.deepEqual(s.training.endings.map((e) => e.id), [first]);
  assert.equal(s.bestStreak >= 20, true);
});

test('엔딩 전에는 선택할 수 없다', () => {
  const g = new Growth(file('early'));
  assert.equal(g.chooseEnding('reset').ok, false);
  assert.equal(g.chooseEnding('keep').ok, false);
  assert.equal(g.chooseEnding('boom').ok, false);
});

test('거절된 돌봄은 능력치를 주지 않는다', () => {
  const g = new Growth(file('reject'));
  g.care('pet', at(0, 9));
  const r = g.care('pet', at(0, 9, 5));
  assert.equal(r.accepted, false);
  assert.equal(r.growth.training.stats.bond, 1);
});

test('게임 승리 보상이 능력치에 반영된다', () => {
  const g = new Growth(file('game'));
  const r = g.game({ type: 'play', id: 'merge', score: 9 }, at(0, 9));
  assert.deepEqual(r.statGain, { smart: 5 });
  assert.equal(r.growth.training.stats.smart, 5);
  assert.equal(g.game({ type: 'play', id: 'merge', score: 20 }, at(0, 10)).growth.training.stats.smart, 5);
});

test('물주기는 쓰담·간식보다 적게(0.5점) 크고 코인·능력치는 없다', () => {
  const { WATER } = require('../src/growth');
  const g = new Growth(file('water'));
  const coins = g.snapshot(at(0, 9)).collection.coins;
  const r = g.water(at(0, 9));
  assert.equal(r.accepted, true);
  assert.equal(r.growth.points, 0.5);
  assert.ok(WATER.points < 1);
  assert.equal(r.growth.collection.coins, coins);
  assert.deepEqual(Object.values(r.growth.training.stats), [0, 0, 0, 0]);
  assert.equal(r.growth.streak, 0);
});

test('물주기는 간격과 하루 4번 제한이 있고 다음 날 다시 된다', () => {
  const g = new Growth(file('water-limit'));
  assert.ok(g.water(at(0, 8)).accepted);
  assert.equal(g.water(at(0, 8, 30)).reason, 'wait');
  for (const h of [9, 10, 11]) assert.ok(g.water(at(0, h)).accepted);
  const over = g.water(at(0, 14));
  assert.equal(over.reason, 'limit');
  assert.equal(over.growth.points, 2);
  assert.ok(g.water(at(1, 8)).accepted);
});

test('물주기 0.5점은 저장 후에도 유지되고 2번이면 쓰담 1번만큼 큰다', () => {
  const p = file('water-save');
  const g = new Growth(p);
  g.water(at(0, 8));
  assert.equal(new Growth(p).snapshot(at(0, 8, 5)).points, 0.5);
  g.water(at(0, 9));
  assert.equal(new Growth(p).snapshot(at(0, 9, 5)).points, 1);
});

test('새로 키워도 최고 레벨이 남아 해금한 장식을 유지한다', () => {
  const p = file('peak');
  const g = new Growth(p);
  finish(g);
  assert.equal(g.snapshot(at(21, 9)).peakLevel, 99);
  assert.equal(g.chooseEnding('reset', at(21, 9)).ok, true);
  const s = new Growth(p).snapshot(at(21, 9));
  assert.equal(s.level, 0);
  assert.equal(s.peakLevel, 99);
});

test('최고 레벨은 줄지 않고, 이전 버전 2세대 파일은 99로 복원한다', () => {
  const p = file('peak-old');
  fs.writeFileSync(p, JSON.stringify({ points: 10, training: { generation: 2 } }));
  assert.equal(new Growth(p).snapshot(at(0, 9)).peakLevel, 99);
  const q = file('peak-new');
  const g = new Growth(q);
  g.care('pet', at(0, 9));
  assert.equal(g.snapshot(at(0, 9)).peakLevel, 0);
  fs.writeFileSync(q, JSON.stringify({ points: 100 }));
  assert.equal(new Growth(q).snapshot(at(0, 9)).peakLevel, 45);
});

test('보상 아이템: 능력치 50이 되면 영구히 받고, 코인으로는 살 수 없다', () => {
  const Collection = require('../src/renderer/(agy)collection_v1');
  const p = file('reward-stat');
  fs.writeFileSync(p, JSON.stringify({ points: 0, training: { stats: { bond: 49, health: 0, smart: 0, talent: 0 } } }));
  const g = new Growth(p);
  assert.equal(g.snapshot(at(0, 8)).collection.owned.includes('ribbon'), false);
  assert.equal(g.game({ type: 'equip', id: 'ribbon', buy: true }, at(0, 8)).ok, false); // 코인이 있어도 구매 불가
  const r = g.care('pet', at(0, 9)); // 친밀도 +1 → 50
  assert.equal(r.growth.training.stats.bond, 50);
  assert.deepEqual(r.growth.rewards, ['ribbon']);
  assert.equal(new Growth(p).snapshot(at(0, 10)).collection.owned.includes('ribbon'), true);
  assert.deepEqual(new Growth(p).snapshot(at(0, 10)).rewards, []); // 알림은 한 번만
  assert.equal(Collection.item('ribbon').price, 0);
});

test('보상 아이템: 성격·게임 점수 조건과 이미 달성한 기록의 소급 지급', () => {
  const p = file('reward-old');
  fs.writeFileSync(p, JSON.stringify({ points: 5, collection: { scores: { run: 12, fish: 11 } }, training: { personality: 'smart', judgedDay: '2026-1-1' } }));
  const owned = new Growth(p).snapshot(at(0, 9)).collection.owned;
  assert.ok(owned.includes('flag'), '달리기 12점');
  assert.ok(!owned.includes('puffer'), '낚시는 11점이라 아직');
  assert.ok(owned.includes('labcoat'), '학자 성격');
  const g = new Growth(file('reward-game'));
  const res = g.game({ type: 'play', id: 'bubble', score: 12 }, at(0, 9));
  assert.ok(res.growth.collection.owned.includes('bubbles'));
  assert.deepEqual(res.growth.rewards, ['bubbles']);
});

test('코디 프리셋 저장·삭제와 잘못된 값 거부, 새로 키워도 유지', () => {
  const p = file('preset');
  const g = new Growth(p);
  assert.equal(g.game({ type: 'preset', slot: 0, name: '일상용 코디입니다 아주 길게', picks: { head: 'Sberet', coat: 'auto', bad: '<x>' } }).ok, true);
  const saved = new Growth(p).snapshot(at(0, 9)).collection.presets[0];
  assert.equal(saved.name.length, 8);
  assert.deepEqual(Object.keys(saved.picks).sort(), ['coat', 'head']);
  assert.equal(g.game({ type: 'preset', slot: 5, name: 'x', picks: { head: 'auto' } }).ok, false);
  assert.equal(g.game({ type: 'preset', slot: 1, name: 'x', picks: {} }).ok, false);
  assert.equal(g.game({ type: 'preset-delete', slot: 0 }).ok, true);
  assert.equal(new Growth(p).snapshot(at(0, 9)).collection.presets[0], null);
  assert.equal(new Growth(p).snapshot(at(0, 9)).collection.presets.length, 5);
});

test('v2.0.0: 엔딩을 보면 전설 아이템·업적·추억이 영구히 남는다', () => {
  const p = file('legacy');
  const g = new Growth(p);
  finish(g);
  const s = g.snapshot(at(21, 9));
  const id = s.training.ending.id;
  const legend = { bond: 'heartballoon', health: 'explorer', smart: 'atom', talent: 'showhat', all: 'herocape', legend: 'guardian' }[id];
  assert.ok(s.collection.owned.includes(legend), '엔딩 전설 아이템 지급');
  assert.ok(s.collection.achievements.some((a) => a.id === 'first_ending'));
  assert.ok(s.collection.memories.some((m) => m.k === 'ending' && m.ref === id + '-g1'));
  assert.ok(s.collection.memories.some((m) => m.k === 'level' && m.ref === 'l99g1'));
  const coins = s.collection.coins;
  assert.equal(g.snapshot(at(21, 9)).collection.coins, coins); // 두 번 받지 않는다
  assert.equal(g.chooseEnding('reset', at(21, 9)).ok, true);
  const next = new Growth(p).snapshot(at(21, 9));
  assert.ok(next.collection.owned.includes(legend), '새로 키워도 전설 아이템 유지');
  assert.ok(next.collection.memories.some((m) => m.k === 'gen' && m.ref === '2'));
  assert.ok(next.achievements.find((a) => a.id === 'gen2').done);
});

test('v2.0.0: 칭호는 달성한 업적만 고를 수 있다', () => {
  const Collection = require('../src/renderer/(agy)collection_v1');
  const c = Collection.initial({ achievements: [{ id: 'streak7', day: '2026-12-1' }, { id: 'nope', day: '2026-12-1' }] });
  assert.deepEqual(c.achievements.map((a) => a.id), ['streak7']);
  assert.equal(Collection.change(c, { type: 'title', id: 'gen3' }).ok, false);
  assert.equal(Collection.change(c, { type: 'title', id: 'streak7' }).ok, true);
  assert.equal(c.title, 'streak7');
  assert.equal(Collection.initial(c).title, 'streak7');
  assert.equal(Collection.change(c, { type: 'title', id: '' }).ok, true);
  assert.equal(c.title, '');
  assert.equal(Collection.initial({ title: 'gen3' }).title, ''); // 달성 안 한 칭호는 버린다
});

test('v2.0.0: 컨디션은 돌봄과 승리로 오르고 최고 단계 보너스는 하루 한 번', () => {
  const p = file('cond');
  const g = new Growth(p);
  const t0 = at(1, 9);
  assert.equal(g.snapshot(t0).condition.id, 'bored');
  const base = g.snapshot(t0).collection.coins;
  for (let i = 0; i < 3; i++) g.care('pet', t0 + i * 3 * 3600000);
  assert.equal(g.snapshot(t0 + 12 * 3600000).condition.id, 'good');
  g.care('snack', t0 + 12 * 3600000);
  const win = { type: 'play', id: 'run', score: 12 };
  g.game(win, t0 + 13 * 3600000);
  const s = g.snapshot(t0 + 13 * 3600000);
  assert.equal(s.condition.id, 'great');
  assert.equal(s.condition.bonus, true);
  const earned = Legacy.conditionFor({ cares: 4, wins: 1 }).id;
  assert.equal(earned, 'great');
  const coins = s.collection.coins;
  g.game({ type: 'play', id: 'merge', score: 12 }, t0 + 14 * 3600000);
  assert.equal(g.snapshot(t0 + 14 * 3600000).collection.coins - coins, 12 / 3 + 3); // 보너스 코인은 다시 없다
  assert.equal(new Growth(p).snapshot(t0 + 14.5 * 3600000).condition.id, 'great'); // 저장 뒤에도 유지
  assert.equal(g.snapshot(t0 + 25 * 3600000).condition.id !== 'great', true); // 다음 날 새로 시작
  assert.ok(base >= 0);
});

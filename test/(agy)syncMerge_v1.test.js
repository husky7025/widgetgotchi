// (agy) syncMerge v1 단위 검사: 여러 PC 병합 규칙
const { test } = require('node:test');
const assert = require('node:assert');
const M = require('../src/(agy)syncMerge_v1');
const prefs = require('../src/(agy)preferences_v1');

const t = (id, text, extra = {}) => ({ id, text, ...extra });
const ids = (list) => list.map((x) => x.id);

test('목록: 한쪽만 추가·수정하면 그대로 합쳐진다', () => {
  const base = [t('a', '가'), t('b', '나')];
  const local = [t('a', '가'), t('b', '나'), t('c', '다')]; // 이 PC가 c 추가
  const remote = [t('a', '가 수정'), t('b', '나')]; // 서버에서 a 수정
  const out = M.mergeList(base, local, remote);
  assert.deepStrictEqual(out, [t('a', '가 수정'), t('b', '나'), t('c', '다')]);
});

test('목록: 한쪽이 지운 것은 전파된다', () => {
  const base = [t('a', '가'), t('b', '나')];
  assert.deepStrictEqual(ids(M.mergeList(base, [t('a', '가')], base)), ['a']); // 이 PC 삭제
  assert.deepStrictEqual(ids(M.mergeList(base, base, [t('b', '나')])), ['b']); // 서버 삭제
});

test('목록: 같은 항목을 둘 다 고치면 이 PC가 이긴다', () => {
  const base = [t('a', '원본')];
  const out = M.mergeList(base, [t('a', 'PC1')], [t('a', 'PC2')]);
  assert.strictEqual(out[0].text, 'PC1');
});

test('목록: 지운 쪽과 고친 쪽이 부딪히면 고친 쪽을 남긴다', () => {
  const base = [t('a', '원본')];
  assert.deepStrictEqual(M.mergeList(base, [], [t('a', '수정')]), [t('a', '수정')]);
  assert.deepStrictEqual(M.mergeList(base, [t('a', '수정')], []), [t('a', '수정')]);
});

test('목록: 처음 연결(base 없음)이면 두 PC 항목이 합쳐진다', () => {
  const out = M.mergeList(null, [t('a', 'x'), t('b', 'y')], [t('c', 'z'), t('a', 'x')]);
  assert.deepStrictEqual(ids(out).sort(), ['a', 'b', 'c']);
});

test('목록: 서로 다른 항목을 다른 PC가 지워도 둘 다 지워진다', () => {
  const base = [t('a', '1'), t('b', '2'), t('c', '3')];
  const out = M.mergeList(base, [t('b', '2'), t('c', '3')], [t('a', '1'), t('b', '2')]);
  assert.deepStrictEqual(ids(out), ['b']);
});

test('설정: 이 PC에서 바꾼 키만 이기고 나머지는 서버 값', () => {
  const base = { petName: '냥', scale: 1, roamMode: 'free' };
  const local = { petName: '야옹', scale: 1, roamMode: 'free' };
  const remote = { petName: '냥', scale: 1.5, roamMode: 'free' };
  assert.deepStrictEqual(M.mergeFields(base, local, remote), { petName: '야옹', scale: 1.5, roamMode: 'free' });
});

test('설정: PC에 묶인 값은 동기화 대상에서 빠진다', () => {
  const picked = M.pickSettings({ character: 'cat', monitorId: 'M1', opacity: 0.5, alwaysOnTop: true, customImage: 'custom-character-1.png', petName: '냥' });
  assert.deepStrictEqual(picked, { character: 'cat', petName: '냥' });
});

test('설정: 내 이미지 캐릭터는 이 PC에 파일이 없으면 가져오지 않는다', () => {
  const local = { character: 'cat', opacity: 0.8 };
  const out = M.applySettings(local, { character: 'custom', petName: '새이름' }, prefs.sanitize);
  assert.strictEqual(out.character, 'cat');
  assert.strictEqual(out.petName, '새이름');
  assert.strictEqual(out.opacity, 0.8); // PC별 값 유지
  const withImage = M.applySettings({ character: 'cat', customImage: 'custom-character-1.png' }, { character: 'custom' }, prefs.sanitize);
  assert.strictEqual(withImage.character, 'custom');
});

test('설정: 이 판이 모르는 값은 무시하고 이 PC 값을 유지한다', () => {
  const out = M.applySettings({ character: 'cat' }, { character: 'no-such-character', scale: 2 }, prefs.sanitize);
  assert.strictEqual(out.character, 'cat');
  assert.strictEqual(out.scale, 2);
});

test('할 일·상용구: 합치고 파일 링크(PC 경로)는 그대로 둔다', () => {
  const link = { id: 'L', kind: 'folder', path: 'C:\\문서', text: '문서' };
  const local = { tasks: [t('a', '가', { done: true })], pins: [], links: [link], focusDay: '2026-12-20', minutes: 30 };
  const remote = { tasks: [t('a', '가'), t('b', '나')], pins: [t('p', '인사')], links: [], focusDay: '2026-12-20', minutes: 50 };
  const base = { tasks: [t('a', '가')], pins: [], focusDay: '2026-12-20', minutes: 30 };
  const merged = M.mergeDesk(base, local, remote);
  assert.strictEqual(merged.tasks.find((x) => x.id === 'a').done, true);
  assert.deepStrictEqual(ids(merged.tasks).sort(), ['a', 'b']);
  assert.strictEqual(merged.pins.length, 1);
  assert.strictEqual(merged.minutes, 50); // 같은 날은 합산하지 않고 큰 값
  const applied = M.applyDesk(local, merged);
  assert.deepStrictEqual(applied.links, [link]);
});

test('집중 시간: 더 최근 날짜가 이긴다', () => {
  const merged = M.mergeDesk(null, { focusDay: '2026-12-21', minutes: 5, tasks: [], pins: [] }, { focusDay: '2026-12-20', minutes: 90, tasks: [], pins: [] });
  assert.deepStrictEqual([merged.focusDay, merged.minutes], ['2026-12-21', 5]);
});

test('메모: 위치·크기는 이 PC 값을 지키고 새 메모는 기본 위치', () => {
  const local = [{ id: 'n1', text: '옛', color: 'pink', x: 100, y: 200, w: 300, h: 250 }];
  const merged = [{ id: 'n1', text: '새 내용', color: 'blue' }, { id: 'n2', text: '다른 PC 메모', color: 'yellow' }];
  const out = M.applyNotes(local, merged);
  assert.deepStrictEqual(out[0], { id: 'n1', text: '새 내용', color: 'blue', x: 100, y: 200, w: 300, h: 250 });
  assert.deepStrictEqual([out[1].x, out[1].y], [null, null]);
  assert.deepStrictEqual(Object.keys(M.pickNotes(local)[0]).sort(), ['color', 'id', 'text']);
});

// ---- 성장 ----
const growth = (over = {}) => ({
  born: 1000, day: '2026-12-20', points: 40, peakLevel: 17, deskRewards: 0, streak: 3, bestStreak: 5, lastCareDay: '2026-12-20',
  used: { pet: 0, snack: 0, water: 0 }, lastAt: { pet: 0, snack: 0, water: 0 },
  cond: { day: '2026-12-20', cares: 0, wins: 0, bonus: false },
  collection: { coins: 10, daily: [] }, training: { generation: 1, endings: [] }, ...over,
});

test('성장: 같은 날 두 PC에서 10코인씩 벌어도 하루 한도는 10', () => {
  const a = growth({ deskRewards: 10 });
  const b = growth({ deskRewards: 10 });
  assert.strictEqual(M.mergeGrowth(null, a, b).merged.deskRewards, 10);
  assert.strictEqual(M.mergeGrowth(null, growth({ deskRewards: 4 }), growth({ deskRewards: 7 })).merged.deskRewards, 7);
});

test('성장: 하루 돌봄 횟수도 합산하지 않고 큰 쪽', () => {
  const a = growth({ used: { pet: 6, snack: 1, water: 0 } });
  const b = growth({ used: { pet: 2, snack: 5, water: 3 } });
  assert.deepStrictEqual(M.mergeGrowth(null, a, b).merged.used, { pet: 6, snack: 5, water: 3 });
});

test('성장: 날짜는 뒤로 가지 않는다', () => {
  const a = growth({ day: '2026-12-19', points: 60 });
  const b = growth({ day: '2026-12-21', points: 30, deskRewards: 10 });
  const { merged } = M.mergeGrowth(null, a, b);
  assert.strictEqual(merged.day, '2026-12-21');
  assert.strictEqual(merged.points, 60); // 더 진행된 쪽
  assert.strictEqual(merged.deskRewards, 10); // 그날 이미 받은 것은 되살아나지 않는다
});

test('성장: 처음 연결(base 없음)이면 코인은 큰 쪽이 남고 더하지 않는다', () => {
  const a = growth({ points: 80, collection: { coins: 3, daily: [] } });
  const b = growth({ points: 50, collection: { coins: 99, daily: [] } });
  const { merged, loser } = M.mergeGrowth(null, a, b);
  assert.strictEqual(merged.collection.coins, 99);
  assert.strictEqual(merged.points, 80); // 육성 상태는 더 진행된 쪽
  assert.strictEqual(loser.points, 50); // 진 쪽은 스냅샷 보관용으로 돌려준다
});

test('성장: 새로 키운 세대(점수는 낮아도)가 더 진행된 것으로 본다', () => {
  const old = growth({ points: 220, training: { generation: 1, endings: [] } });
  const next = growth({ points: 5, training: { generation: 2, endings: [] } });
  assert.strictEqual(M.mergeGrowth(null, old, next).merged.training.generation, 2);
  assert.strictEqual(M.mergeGrowth(null, next, old).merged.training.generation, 2);
});

test('성장: 엔딩 도감은 합치고 최고 기록은 큰 값', () => {
  const a = growth({ bestStreak: 9, peakLevel: 30, training: { generation: 2, endings: [{ id: 'x', generation: 1, day: 'd' }] } });
  const b = growth({ bestStreak: 4, peakLevel: 99, points: 10, training: { generation: 1, endings: [{ id: 'y', generation: 1, day: 'd' }] } });
  const { merged } = M.mergeGrowth(null, a, b);
  assert.deepStrictEqual(merged.training.endings.map((e) => e.id).sort(), ['x', 'y']);
  assert.strictEqual(merged.bestStreak, 9);
  assert.strictEqual(merged.peakLevel, 99);
});

test('성장: 같은 문서끼리는 변화 없고 진 쪽 스냅샷도 없다', () => {
  const g = growth();
  const { merged, loser } = M.mergeGrowth(null, g, structuredClone(g));
  assert.strictEqual(merged.points, g.points);
  assert.strictEqual(merged.collection.coins, g.collection.coins);
  assert.strictEqual(loser, null);
});

test('성장: 입력을 바꾸지 않는다', () => {
  const a = growth({ deskRewards: 3 }), b = growth({ deskRewards: 8, points: 99 });
  const copyA = structuredClone(a), copyB = structuredClone(b);
  M.mergeGrowth(null, a, b);
  assert.deepStrictEqual(a, copyA);
  assert.deepStrictEqual(b, copyB);
});

test('시계 조작: 서버 오늘보다 앞선 날짜는 거부 대상', () => {
  assert.strictEqual(M.dayAheadOfServer({ day: '2027-1-5' }, '2026-12-20'), true);
  assert.strictEqual(M.dayAheadOfServer({ day: '2026-12-20' }, '2026-12-20'), false);
  assert.strictEqual(M.dayAheadOfServer({ day: '' }, '2026-12-20'), false);
});

// ---- 검수에서 나온 경우 ----
test('성장: 동점이어도 상대 PC가 번 코인은 사라지지 않는다(base 기준 합산)', () => {
  const base = growth();
  const a = growth({ deskRewards: 10, collection: { coins: 20, daily: [] } }); // +10 (이 PC)
  const b = growth({ collection: { coins: 10, daily: [] } });
  assert.strictEqual(M.mergeGrowth(base, b, a).merged.collection.coins, 20);
  const c = growth({ deskRewards: 5, collection: { coins: 15, daily: [] } }); // +5 (다른 PC)
  assert.strictEqual(M.mergeGrowth(base, a, c).merged.collection.coins, 25);
});

test('성장: 한 PC의 구매는 다른 PC의 돌봄 때문에 사라지지 않는다', () => {
  const base = growth({ collection: { coins: 10, daily: [], owned: [] } });
  const bought = growth({ collection: { coins: 0, daily: [], owned: ['hat'] } });
  const cared = growth({ points: 41, collection: { coins: 11, daily: [], owned: [] } });
  const { merged } = M.mergeGrowth(base, bought, cared);
  assert.deepStrictEqual(merged.collection.owned, ['hat']);
  assert.strictEqual(merged.collection.coins, 1); // 10 - 10 + 1
  assert.strictEqual(M.mergeGrowth(base, cared, bought).merged.collection.coins, 1);
});

test('성장: 코인은 음수가 되지 않는다', () => {
  const base = growth({ collection: { coins: 5, daily: [] } });
  const a = growth({ collection: { coins: 0, daily: [] } });
  const b = growth({ collection: { coins: 0, daily: [] } });
  assert.strictEqual(M.mergeGrowth(base, a, b).merged.collection.coins, 0);
});

test('성장: 컨디션 보너스를 받았다는 표시는 지워지지 않는다', () => {
  const a = growth({ points: 80, cond: { day: '2026-12-20', cares: 3, wins: 0, bonus: true } });
  const b = growth({ cond: { day: '2026-12-20', cares: 4, wins: 1, bonus: false } });
  const { merged } = M.mergeGrowth(null, a, b);
  assert.strictEqual(merged.cond.bonus, true);
  assert.deepStrictEqual([merged.cond.cares, merged.cond.wins], [4, 1]);
});

test('성장: 오늘 능력치를 받은 게임 종목은 합친다', () => {
  const a = growth({ points: 80, training: { generation: 1, endings: [], dailyGames: [] } });
  const b = growth({ training: { generation: 1, endings: [], dailyGames: ['snake'] } });
  assert.deepStrictEqual(M.mergeGrowth(null, a, b).merged.training.dailyGames, ['snake']);
});

test('성장: 이긴 쪽 날짜가 옛날이면 그날의 게임 기록을 가져오지 않는다', () => {
  const old = growth({ day: '2026-12-19', points: 80, training: { generation: 1, endings: [], dailyGames: ['snake'] } });
  const today = growth({ training: { generation: 1, endings: [], dailyGames: [] } });
  const { merged } = M.mergeGrowth(null, old, today);
  assert.strictEqual(merged.day, '2026-12-20');
  assert.deepStrictEqual(merged.training.dailyGames, []);
});

test('성장: 산 아이템·업적은 합집합', () => {
  const a = growth({ collection: { coins: 1, daily: [], owned: ['x'], achievements: [{ id: 'A', day: '2026-12-1' }] } });
  const b = growth({ collection: { coins: 1, daily: [], owned: ['y'], achievements: [{ id: 'B', day: '2026-12-2' }] } });
  const { merged } = M.mergeGrowth(null, a, b);
  assert.deepStrictEqual(merged.collection.owned.sort(), ['x', 'y']);
  assert.deepStrictEqual(merged.collection.achievements.map((x) => x.id).sort(), ['A', 'B']);
});

test('할 일: 한쪽이 보상을 받았으면 다른 쪽이 글만 고쳐도 보상 기록이 남는다', () => {
  const base = [{ id: 'a', text: 't', done: false, rewarded: false }];
  const local = [{ id: 'a', text: 't2', done: false, rewarded: false }];
  const remote = [{ id: 'a', text: 't', done: true, rewarded: true }];
  assert.deepStrictEqual(M.mergeList(base, local, remote, ['rewarded']), [{ id: 'a', text: 't2', done: true, rewarded: true }]);
  // 반대로 둘 다 같은 필드를 바꾸면 이 PC가 이기되 rewarded 는 OR
  const l2 = [{ id: 'a', text: 'L', done: true, rewarded: false }];
  const r2 = [{ id: 'a', text: 'R', done: true, rewarded: true }];
  const out = M.mergeList(base, l2, r2, ['rewarded'])[0];
  assert.deepStrictEqual([out.text, out.rewarded], ['L', true]);
});

test('집중 시간: 같은 날 두 PC가 따로 쓴 시간은 base 이후 늘어난 만큼 더한다', () => {
  const base = { focusDay: '2026-12-20', minutes: 30, tasks: [], pins: [] };
  const merged = M.mergeDesk(base, { ...base, minutes: 50 }, { ...base, minutes: 70 });
  assert.strictEqual(merged.minutes, 90);
  assert.strictEqual(M.mergeDesk(base, { ...base, minutes: 1400 }, { ...base, minutes: 1400 }).minutes, 1440);
});

test('설정: 이 PC에서 지운 키는 서버에도 반영된다', () => {
  assert.deepStrictEqual(M.mergeFields({ x: 1, y: 2 }, { y: 2 }, { x: 1, y: 2 }), { y: 2 });
  assert.deepStrictEqual(M.mergeFields({ x: 1 }, {}, { x: 5 }), { x: 5 }); // 지운 쪽과 고친 쪽: 고친 쪽
});

test('부작용: 결과를 고쳐도 입력이 바뀌지 않는다', () => {
  const local = growth(), remote = growth({ points: 99 });
  const r1 = M.mergeGrowth(null, local, null).merged;
  r1.points = -1;
  assert.strictEqual(local.points, 40);
  const r2 = M.mergeGrowth(null, null, remote).merged;
  r2.points = -1;
  assert.strictEqual(remote.points, 99);
  const list = [t('a', 'x')];
  M.mergeList(list, list, list)[0].text = 'changed';
  assert.strictEqual(list[0].text, 'x');
  const { merged } = M.mergeGrowth(null, growth({ training: { generation: 1, endings: [{ id: 'e', generation: 1, day: 'd' }] } }), growth());
  merged.training.endings[0].id = 'changed';
});

test('부작용: 합집합으로 만든 업적·엔딩을 고쳐도 입력이 바뀌지 않는다', () => {
  const L = growth({ collection: { coins: 1, daily: [], achievements: [{ id: 'a', day: '2026-12-1' }] }, training: { generation: 1, endings: [{ id: 'e', generation: 1, day: 'd' }] } });
  const R = growth({ points: 1 });
  const { merged } = M.mergeGrowth(growth(), L, R);
  merged.collection.achievements[0].day = 'changed';
  merged.training.endings[0].day = 'changed';
  assert.strictEqual(L.collection.achievements[0].day, '2026-12-1');
  assert.strictEqual(L.training.endings[0].day, 'd');
});

test('성장 동점에서도 다른 PC에서 바꾼 장착과 해제를 슬롯별로 반영한다',()=>{
  const base=growth({collection:{equipped:{head:'a',face:'b'}}});
  const local=growth({collection:{equipped:{head:'a',face:'b',body:'new'}}});
  const remote=growth({collection:{equipped:{head:'c'}}});
  for(const [a,b] of [[local,remote],[remote,local]]) {
    assert.deepStrictEqual(M.mergeGrowth(base,a,b).merged.collection.equipped,{head:'c',body:'new'});
  }
});
test('즐겨찾기 해제는 전파하고 양쪽의 새 즐겨찾기는 유지한다',()=>{
  const f=favorites=>growth({collection:{favorites}});
  const a=f(['a','b']),b=f(['c']);
  for(const [l,r] of [[a,b],[b,a]]) {
    assert.deepStrictEqual(M.mergeGrowth(f(['a']),l,r).merged.collection.favorites.sort(),['b','c']);
    assert.deepStrictEqual(M.mergeGrowth(null,l,r).merged.collection.favorites.sort(),['a','b','c']);
  }
});

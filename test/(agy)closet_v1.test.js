// (agy) closet_v1.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/renderer/(agy)closet_v1');
const Collection = require('../src/renderer/(agy)collection_v1');
const Evolution = require('../src/renderer/evolution');

const fresh = (extra = {}) => Collection.initial(extra);
const levelHat = (n) => 'L' + Evolution.STEPS.filter((s) => s.slot === 'hat')[n].level;
const paid = Collection.items.find((i) => i.slot === 'cap' && i.price > 0);
const free = Collection.items.find((i) => i.slot === 'cap' && !i.price);

test('기존 112종과 신규 22종이 하나도 빠지지 않고 한 목록에 있다', () => {
  const ids = new Set();
  let total = 0;
  for (const g of C.GROUPS) for (const it of C.items(g, 99, fresh())) { total++; assert.ok(!ids.has(it.id), it.id); ids.add(it.id); }
  assert.equal(total, 134);
  const have = (slot) => Evolution.STEPS.filter((s) => s.slot === slot).length;
  assert.equal(C.items(C.group('head'), 99, fresh()).length, have('hat') + Collection.items.filter((i) => i.slot === 'cap').length);
  assert.equal(C.items(C.group('prop'), 99, fresh()).length, have('prop') + Collection.items.filter((i) => i.slot === 'charm').length);
});

test('해금 여부: 최고 레벨 이하는 해금, 옷가게는 보유한 것만', () => {
  const g = C.group('head');
  const list = C.items(g, 5, fresh());
  assert.ok(list.filter((i) => i.kind === 'level').every((i) => i.unlocked === (i.level <= 5)));
  assert.equal(list.find((i) => i.shopId === paid.id).unlocked, false);
  assert.equal(C.items(g, 5, fresh({ owned: [paid.id] })).find((i) => i.shopId === paid.id).unlocked, true);
  assert.equal(list.find((i) => i.shopId === free.id).unlocked, true);
});

test('머리: 옷가게 모자를 고르면 도감 모자와 겹치지 않고 하나만 입는다', () => {
  const col = fresh({ owned: [paid.id] });
  const p = C.plan({ head: levelHat(2) }, {}, col);
  assert.equal(p.wardrobe.hat, Number(levelHat(2).slice(1)));
  assert.deepEqual(p.shopActions, []);
  const q = C.plan({ head: 'S' + paid.id }, { hat: 3 }, col);
  assert.deepEqual(q.shopActions, [{ type: 'equip', id: paid.id, buy: false }]);
  assert.equal(q.cost, 0);
  // 옷가게 모자를 쓰고 있다가 도감 모자를 고르면 옷가게 모자는 벗는다
  const colEq = fresh({ owned: [paid.id], equipped: { cap: paid.id } });
  const r = C.plan({ head: levelHat(1) }, {}, colEq);
  assert.deepEqual(r.shopActions, [{ type: 'remove', id: 'cap' }]);
  assert.equal(r.equipped.cap, undefined);
});

test('현재 입은 것: 옷가게 모자가 우선, 없으면 도감 선택, 키 없음은 자동, null 은 벗기', () => {
  const head = C.group('head');
  assert.equal(C.current(head, { hat: 4 }, { cap: free.id }), 'S' + free.id);
  assert.equal(C.current(head, { hat: 4 }, {}), 'L4');
  assert.equal(C.current(head, {}, {}), 'auto');
  assert.equal(C.current(head, { hat: null }, {}), 'none');
  assert.equal(C.current(C.group('coat'), {}, {}), 'none');
});

test('자동·벗기: 도감 키를 지우거나 null 로 두고 옷가게 장착은 벗는다', () => {
  const col = fresh({ owned: [paid.id], equipped: { cap: paid.id } });
  const auto = C.plan({ head: 'auto' }, { hat: 3 }, col);
  assert.equal(Object.hasOwn(auto.wardrobe, 'hat'), false);
  assert.deepEqual(auto.shopActions, [{ type: 'remove', id: 'cap' }]);
  const none = C.plan({ head: 'none' }, {}, col);
  assert.equal(none.wardrobe.hat, null);
  // 옷가게 전용 의상은 자동이 없고 벗기만 한다
  const coat = Collection.items.find((i) => i.slot === 'coat' && !i.price);
  const off = C.plan({ coat: 'none' }, {}, fresh({ equipped: { coat: coat.id } }));
  assert.deepEqual(off.shopActions, [{ type: 'remove', id: 'coat' }]);
});

test('여러 부위를 한꺼번에 고르면 비용을 합치고 보유품은 0 으로 센다', () => {
  const coat = Collection.items.find((i) => i.slot === 'coat' && i.price > 0);
  const charm = Collection.items.find((i) => i.slot === 'charm' && i.price > 0);
  const p = C.plan({ head: 'S' + paid.id, coat: 'S' + coat.id, prop: 'S' + charm.id, glasses: 'L' + Evolution.STEPS.find((s) => s.slot === 'glasses').level }, {}, fresh());
  assert.equal(p.cost, paid.price + coat.price + charm.price);
  assert.equal(p.count, 4);
  assert.equal(p.shopActions.filter((a) => a.buy).length, 3);
  const owned = C.plan({ head: 'S' + paid.id }, {}, fresh({ owned: [paid.id] }));
  assert.equal(owned.cost, 0);
});

test('미리보기는 저장된 것을 바꾸지 않고, 잘못된 id 는 무시한다', () => {
  const wardrobe = { hat: 2 };
  const col = fresh();
  const before = JSON.stringify([wardrobe, col]);
  const v = C.preview({ head: 'S' + paid.id, coat: 'Sno-such', glasses: 'auto' }, wardrobe, col);
  assert.equal(v.equipped.cap, paid.id);
  assert.equal(Object.hasOwn(v.wardrobe, 'glasses'), false);
  assert.equal(JSON.stringify([wardrobe, col]), before);
  assert.equal(C.plan({ coat: 'S' + paid.id }, {}, col).count, 0); // 다른 슬롯 아이템을 의상에 넣어도 비용·동작 없음
  assert.equal(C.plan({ coat: 'S' + paid.id }, {}, col).cost, 0);
});

test('수집 현황은 해금 + 보유를 센다', () => {
  assert.deepEqual(C.progress(0, fresh()), { have: 4 /* 무료 옷가게 4종 */, total: 134 });
  assert.equal(C.progress(99, fresh()).have, 88 + 4);
});

test('희귀도는 4단계이고 보상 아이템은 조건 전에는 살 수도 입을 수도 없다', () => {
  const col = fresh();
  const reward = Collection.items.find((i) => i.reward);
  const g = C.GROUPS.find((x) => x.shop === reward.slot);
  const it = C.items(g, 99, col).find((i) => i.id === 'S' + reward.id);
  assert.ok(it, '보상 아이템이 목록에 있다');
  assert.equal(it.unlocked, false);
  assert.equal(it.rarity, 2);
  const p = C.plan({ [g.key]: it.id }, {}, col);
  assert.equal(p.count, 0);
  assert.equal(p.shopActions.length, 0);
  const owned = { ...col, owned: [...col.owned, reward.id] };
  assert.equal(C.plan({ [g.key]: it.id }, {}, owned).count, 1);
  assert.equal(C.RARITY.length, 4);
});

test('세트 6종은 모든 조각이 실제 아이템이고, 가진 조각만 입는다', () => {
  assert.equal(C.SETS.length, 6);
  for (const set of C.SETS) {
    const pieces = C.setPieces(set, 99, fresh());
    assert.ok(pieces.every((p) => p.item), set.id + ' 조각이 모두 존재');
  }
  const magic = C.SETS.find((s) => s.id === 'magic');
  const d = C.setDraft(magic, 99, fresh());
  assert.deepEqual(Object.keys(d), ['prop']); // 레벨 아이템만 입을 수 있고 옷가게 조각은 아직 없음
  const all = { ...fresh(), owned: fresh().owned.concat(['wizard', 'mage']) };
  assert.equal(Object.keys(C.setDraft(magic, 99, all)).length, 3);
});

test('프리셋: 저장 모양을 만들고 불러올 때 입을 수 있는 것만 남긴다', () => {
  const col = fresh();
  const picks = C.snapshotPicks({ hat: 2 }, col, { glasses: 'none' });
  assert.equal(picks.glasses, 'none');
  const d = C.presetDraft({ name: 'x', picks: { head: 'L2', coat: 'Sno-such', glasses: 'none' } }, 99, col);
  assert.equal(d.glasses, 'none');
  assert.equal(d.coat, undefined);
  assert.deepEqual(C.presetDraft(null, 99, col), {});
});

test('즐겨찾기: 추가·삭제·중복·잘못된 id·최대 개수', () => {
  const col = fresh();
  assert.deepEqual(col.favorites, []);
  assert.equal(Collection.change(col, { type: 'favorite', id: 'Srugby', on: true }).ok, true);
  Collection.change(col, { type: 'favorite', id: 'Srugby', on: true });
  Collection.change(col, { type: 'favorite', id: 'L5', on: true });
  assert.deepEqual(col.favorites, ['Srugby', 'L5']);
  assert.equal(Collection.change(col, { type: 'favorite', id: 'Sno-such', on: true }).ok, false);
  assert.equal(Collection.change(col, { type: 'favorite', id: 'L0', on: true }).ok, false);
  assert.equal(Collection.change(col, { type: 'favorite', id: 'L5', on: 'yes' }).ok, false);
  assert.equal(Collection.change(col, { type: 'favorite', id: 'L5', on: false }).ok, true);
  assert.deepEqual(col.favorites, ['Srugby']);
  const many = fresh({ favorites: Array.from({ length: 99 }, (_, i) => 'L' + (i + 1)).concat('Sbad', 'L5') });
  assert.equal(many.favorites.length, Collection.MAX_FAVORITES);
  assert.equal(Collection.change(many, { type: 'favorite', id: 'Srugby', on: true }).full, true);
});

test('즐겨찾기는 부위 안에서 앞으로 오고, 모음 탭은 부위 순서로 나온다', () => {
  const col = fresh({ favorites: ['Srugby', 'S' + paid.id] });
  const coat = C.GROUPS.find((g) => g.key === 'coat');
  const list = C.favoritesFirst(C.items(coat, 99, col), col.favorites);
  assert.equal(list[0].id, 'Srugby');
  assert.equal(list.length, C.items(coat, 99, col).length);
  const all = C.favoriteItems(99, col);
  assert.deepEqual(all.map((x) => x.item.id), ['Srugby', 'S' + paid.id].sort((a, b) => C.GROUPS.findIndex((g) => g.key === all.find((x) => x.item.id === a).group) - C.GROUPS.findIndex((g) => g.key === all.find((x) => x.item.id === b).group)));
});

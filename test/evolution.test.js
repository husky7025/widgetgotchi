// 옷장·도감: 해금한 아이템만 골라 장착할 수 있고, 벗기·자동 복귀가 동작한다
const { test } = require('node:test');
const assert = require('node:assert');
const Evolution = require('../src/renderer/evolution');

test('해금한 이전 아이템을 골라 장착하고 벗길 수 있다', () => {
  const hats = Evolution.STEPS.filter((s) => s.slot === 'hat');
  const firstHat = hats[0];
  const secondHat = hats[1];

  // 두 번째 모자를 얻은 레벨에서는 기본이 두 번째 모자
  const autoLook = Evolution.appearance(secondHat.level);
  assert.equal(autoLook.hat, secondHat.value);

  // 첫 번째 모자로 골라 입기
  const picked = Evolution.appearance(secondHat.level, { hat: firstHat.level });
  assert.equal(picked.hat, firstHat.value);

  // 모자 벗기
  const bare = Evolution.appearance(secondHat.level, { hat: null });
  assert.equal(bare.hat, null);
});

test('아직 해금하지 않은 아이템이나 다른 종류 슬롯 지정은 무시한다', () => {
  const hats = Evolution.STEPS.filter((s) => s.slot === 'hat');
  const glasses = Evolution.STEPS.filter((s) => s.slot === 'glasses');

  // 미해금 레벨 지정 무시
  const locked = Evolution.appearance(hats[0].level, { hat: hats[1].level });
  assert.equal(locked.hat, hats[0].value);

  // 다른 슬롯(안경)의 레벨을 모자에 넣어도 무시
  const wrongSlot = Evolution.appearance(99, { hat: glasses[0].level });
  assert.equal(wrongSlot.hat, 'crown');
});

test('도감은 현재 레벨 기준으로 해금 개수를 정확히 센다', () => {
  const cat0 = Evolution.catalog(0);
  assert.equal(cat0.unlockedCount, 0);
  assert.equal(cat0.totalCount, 99);

  const cat15 = Evolution.catalog(15);
  assert.equal(cat15.unlockedCount, 15);
  for (const slot of cat15.slots) {
    for (const item of slot.items) {
      assert.equal(item.unlocked, item.level <= 15);
    }
  }
});

test('unlocked(최고 레벨)가 높으면 낮은 레벨에서도 해금한 장식을 고를 수 있다', () => {
  const hats = Evolution.STEPS.filter((s) => s.slot === 'hat');
  const late = hats[hats.length - 2];
  assert.notEqual(Evolution.appearance(1, { hat: late.level }).hat, late.value);
  assert.equal(Evolution.appearance(1, { hat: late.level }, late.level).hat, late.value);
  // 아직 도달하지 못한 레벨은 여전히 막힌다
  assert.notEqual(Evolution.appearance(1, { hat: late.level }, late.level - 1).hat, late.value);
});

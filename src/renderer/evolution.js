// 레벨 1~99 의 변화표. 1업마다 정확히 한 가지가 바뀐다.
// 같은 종류는 나중에 얻은 것이 앞의 것을 대신한다.
(() => {
  // [종류, 말풍선에 보여 줄 이름, [[값, 이름], ...]]
  const SIZE_NAMES = Array.from({ length: 10 }, (_, i) => [Number((0.775 + i * 0.025).toFixed(3)), `몸집 ${i + 1}단계 성장`]);

  const color = (body, light, shade, belly) => ({ body, light, shade, belly });

  const SLOTS = [
    ['size', SIZE_NAMES],
    ['color', [
      [color('#ffc6ad', '#ffe6da', '#f59c7c', '#fff3ee'), '복숭아색 몸'],
      [color('#fff0a0', '#fffbd9', '#f2d35c', '#fffdf0'), '레몬색 몸'],
      [color('#baf0cf', '#e4fbed', '#7fd3a3', '#f2fff7'), '민트색 몸'],
      [color('#b7e2ff', '#e3f4ff', '#7dbdf0', '#f2faff'), '하늘색 몸'],
      [color('#d9c8ff', '#f0e9ff', '#ad90ee', '#f8f5ff'), '라벤더색 몸'],
      [color('#ffc4dc', '#ffe8f2', '#f58fba', '#fff4f9'), '벚꽃색 몸'],
      [color('#f1f3f8', '#ffffff', '#c3cbdd', '#ffffff'), '구름색 몸'],
      [color('#e2c4a6', '#f5e5d6', '#bd9271', '#fbf3ec'), '카라멜색 몸'],
      [color('#a9ece8', '#e0fbf9', '#66cbc8', '#f0fffe'), '바다색 몸'],
      [color('#ffd77a', '#fff1c4', '#efad2f', '#fff8e3'), '황금색 몸'],
    ]],
    ['cheek', [
      ['coral', '산호빛 볼'],
      ['lines', '빗금 볼'],
      ['star', '별 볼'],
      ['heart', '하트 볼'],
    ]],
    ['eyes', [
      [['#2456b8', '#8fd0ff'], '파란 눈'],
      [['#17795a', '#8dff9e'], '에메랄드 눈'],
      [['#6a3fb5', '#d3a6ff'], '보라 눈'],
      [['#b0304f', '#ff9fb4'], '루비 눈'],
    ]],
    ['pattern', [
      ['dots', '물방울 무늬'],
      ['stripes', '줄무늬'],
      ['diamonds', '마름모 무늬'],
      ['flowers', '꽃 무늬'],
      ['hearts', '하트 무늬'],
      ['stars', '별 무늬'],
    ]],
    ['hat', [
      ['sprout', '머리 새싹'],
      ['flower', '머리 꽃'],
      ['ribbon', '리본 머리핀'],
      ['clover', '네잎클로버'],
      ['cap', '야구 모자'],
      ['beanie', '털모자'],
      ['strawberry', '딸기 모자'],
      ['party', '파티 고깔'],
      ['straw', '밀짚모자'],
      ['headphones', '헤드폰'],
      ['chef', '요리사 모자'],
      ['wizard', '마법사 모자'],
      ['halo', '천사 고리'],
      ['tiara', '티아라'],
      ['crown', '왕관'],
    ]],
    ['glasses', [
      ['round', '동그란 안경'],
      ['square', '네모 안경'],
      ['monocle', '외알 안경'],
      ['heart', '하트 안경'],
      ['star', '별 안경'],
      ['sun', '선글라스'],
    ]],
    ['neck', [
      ['bandana', '빨간 손수건'],
      ['bell', '금방울'],
      ['bowtie', '파란 나비넥타이'],
      ['scarf', '초록 목도리'],
      ['pearl', '진주 목걸이'],
      ['stripeScarf', '줄무늬 목도리'],
      ['tie', '넥타이'],
      ['lei', '꽃목걸이'],
      ['silver', '은메달'],
      ['gold', '금메달'],
    ]],
    ['back', [
      ['redCape', '빨간 망토'],
      ['backpack', '노란 책가방'],
      ['blueCape', '파란 망토'],
      ['miniWings', '꼬마 날개'],
      ['butterflyWings', '나비 날개'],
      ['jetpack', '제트팩'],
      ['starCape', '별빛 망토'],
      ['angelWings', '천사 날개'],
    ]],
    ['prop', [
      ['lollipop', '막대사탕'],
      ['balloon', '빨간 풍선'],
      ['flag', '깃발'],
      ['coffee', '코코아 한 잔'],
      ['book', '책'],
      ['pot', '화분'],
      ['wand', '요술봉'],
      ['trophy', '트로피'],
    ]],
    ['ground', [
      ['grass', '풀밭 자리'],
      ['flowerbed', '꽃밭 자리'],
      ['cushion', '폭신한 방석'],
      ['cloud', '구름 방석'],
      ['podium', '황금 받침대'],
    ]],
    ['companion', [
      ['butterfly', '나비 친구'],
      ['chick', '병아리 친구'],
      ['bee', '꿀벌 친구'],
      ['fish', '물고기 친구'],
      ['ufo', '꼬마 비행접시'],
      ['moon', '초승달 친구'],
    ]],
    ['effect', [
      ['sparkles', '반짝임 효과'],
      ['bubbles', '비눗방울 효과'],
      ['petals', '꽃잎 효과'],
      ['hearts', '하트 효과'],
      ['glow', '푸른 후광'],
      ['rainbowRing', '무지개 고리'],
    ]],
  ];

  // 종류가 골고루 섞이도록 각 종류를 1~98 레벨에 고르게 펼친다
  const entries = [];
  SLOTS.forEach(([slot, items], order) => {
    items.forEach(([value, name], i) => {
      entries.push({ slot, value, name, at: (i + 0.5) / items.length + order * 0.0001 });
    });
  });
  entries.sort((a, b) => a.at - b.at);

  const STEPS = entries.map(({ slot, value, name }, idx) => ({ level: idx + 1, slot, value, name }));
  STEPS.push({ level: STEPS.length + 1, slot: 'final', value: true, name: '전설의 최종 진화' });

  const SLOT_META = [
    { key: 'hat', label: '모자' },
    { key: 'glasses', label: '안경' },
    { key: 'color', label: '색상' },
    { key: 'eyes', label: '눈' },
    { key: 'cheek', label: '볼' },
    { key: 'pattern', label: '무늬' },
    { key: 'neck', label: '목' },
    { key: 'back', label: '등' },
    { key: 'prop', label: '소품' },
    { key: 'ground', label: '바닥' },
    { key: 'companion', label: '친구' },
    { key: 'effect', label: '효과' },
  ];

  const BASE = { size: 0.75, final: false };

  // unlocked: 지금까지 도달한 최고 레벨. 새로 키워도 해금한 장식은 고를 수 있다.
  function appearance(level, wardrobe, unlocked = level) {
    const safeLevel = Math.max(0, Math.floor(Number(level) || 0));
    const look = { ...BASE };
    for (const step of STEPS.slice(0, safeLevel)) look[step.slot] = step.value;
    if (look.final) {
      look.hat = 'crown';
      look.glasses = null;
      look.back = 'finalWings';
      look.effect = 'legend';
      look.color = { ...look.color, rainbow: true };
    }
    if (wardrobe && typeof wardrobe === 'object') {
      for (const { key } of SLOT_META) {
        if (!Object.hasOwn(wardrobe, key)) continue;
        const pick = wardrobe[key];
        if (pick === null) {
          look[key] = null;
        } else if (Number.isInteger(pick) && pick >= 1 && pick <= Math.max(safeLevel, Math.floor(Number(unlocked) || 0))) {
          const step = STEPS[pick - 1];
          if (step && step.slot === key) look[key] = step.value;
        }
      }
    }
    return look;
  }

  function catalog(level) {
    const safeLevel = Math.max(0, Math.floor(Number(level) || 0));
    return {
      unlockedCount: Math.min(safeLevel, STEPS.length),
      totalCount: STEPS.length,
      slots: SLOT_META.map(({ key, label }) => ({
        key,
        label,
        items: STEPS.filter((s) => s.slot === key).map((s) => ({
          level: s.level,
          name: s.name,
          unlocked: s.level <= safeLevel,
        })),
      })),
    };
  }

  const api = {
    STEPS, // STEPS[0] 이 레벨 1
    SLOT_META,
    appearance,
    catalog,
    nameFor(level) {
      return STEPS[level - 1]?.name || '';
    },
  };

  if (typeof window !== 'undefined') window.Evolution = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

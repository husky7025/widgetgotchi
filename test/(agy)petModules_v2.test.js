// (agy) petModules.test v2
// pet.js에서 분리한 파티클·레이아웃·물리(멀티모니터 포함) 모듈 단위 테스트
const { test } = require('node:test');
const assert = require('node:assert');
const { createParticles } = require('../src/renderer/(agy)petParticles_v1');
const Layout = require('../src/renderer/(agy)petLayout_v2');
const Physics = require('../src/renderer/(agy)petPhysics_v2');

test('PetParticles: 파티클 생성 후 시간이 지나면 수명이 다해 제거된다', () => {
  const particles = createParticles();
  particles.spawn('heart', 3, { pos: { x: 100, y: 200 }, size: 88, flipX: false });
  assert.equal(particles.list.length, 3);

  particles.update(0.2);
  assert.equal(particles.list.length, 3);
  assert.ok(particles.list.every((p) => p.life < 1));

  particles.update(5);
  assert.equal(particles.list.length, 0);
});

test('PetLayout: 배율에 따른 크기·바닥 좌표·히트박스를 정확히 계산한다', () => {
  assert.equal(Layout.getPixelSize(2), 11);
  assert.equal(Layout.getPetSize(2), 176);
  assert.equal(Layout.getNormalWinHeight(2), 382 + 176);

  const workArea = { x: 0, y: 0, width: 1920, height: 1040 };
  assert.equal(Layout.getFloorWinY(workArea, 2), 1040 - (382 + 176));

  const pos = Layout.getLocalPetPos(420, 558, 2);
  assert.equal(Layout.isPointOverPet(pos.x + 88, pos.y + 88, pos, 176), true);
  assert.equal(Layout.isPointOverPet(0, 0, pos, 176), false);
});

test('PetLayout: 듀얼모니터 전체 가로 범위와 현재 위치의 모니터를 정확히 판별한다', () => {
  const leftMon = { x: -1920, y: 0, width: 1920, height: 1040 };
  const rightMon = { x: 0, y: 0, width: 2560, height: 1400 };
  const areas = [leftMon, rightMon];

  const bounds = Layout.getHorizontalBounds(areas, 420, 2);
  const singleRight = Layout.getHorizontalBounds(rightMon, 420, 2);
  assert.ok(bounds.minWinX < -1920);
  assert.equal(bounds.maxWinX, singleRight.maxWinX);

  assert.deepEqual(Layout.getWorkAreaAt(areas, -500, 500, rightMon), leftMon);
  assert.deepEqual(Layout.getWorkAreaAt(areas, 500, 500, leftMon), rightMon);
});

test('PetLayout: 상하로 배치된 듀얼모니터의 자유 탐험 세로 범위를 합친다', () => {
  const topMon = { x: 0, y: -1080, width: 1920, height: 1040 };
  const bottomMon = { x: 0, y: 0, width: 1920, height: 1040 };
  const vertical = Layout.getVerticalBounds([topMon, bottomMon], 960, 2, bottomMon);
  assert.equal(vertical.minWinY, -1080 - 120);
  assert.equal(vertical.floorWinY, Layout.getFloorWinY(bottomMon, 2));
});

test('PetPhysics: 작업표시줄 모드에서 공중에 있으면 바닥까지 중력으로 낙하한다', () => {
  const pet = { vx: 40, vy: 0, flipX: false, state: 'stroll', stateTimer: 5000, frame: 0, frameAcc: 0, dragging: false, settingsOpen: false, hudOpen: false, lastInteractionAt: Date.now() };
  const spawned = [];
  let winX = 500;
  let winY = 100;
  const floorWinY = 500;

  for (let i = 0; i < 60; i++) {
    const res = Physics.stepPhysics({
      dt: 0.05,
      pet,
      config: { roamMode: 'taskbar' },
      usage: { heat: 0, idleMinutes: 0 },
      mood: 'rest',
      sleeping: false,
      workArea: { x: 0, y: 0, width: 1920, height: 1040 },
      winX,
      winY,
      floorWinY,
      minWinX: 0,
      maxWinX: 3000,
      spawnParticle: (type, count) => spawned.push({ type, count }),
      random: () => 0.5,
    });
    winX = res.winX;
    winY = res.winY;
    if (winY === floorWinY) break;
  }

  assert.equal(winY, floorWinY);
  assert.ok(winX > 500, '낙하 중에도 가로 이동을 유지한다');
  assert.equal(pet.vy, 0);
  assert.ok(spawned.some((s) => s.type === 'sparkle'));
});

test('PetPhysics: 확인 대기(done)와 과열(heat>=75) 상태를 우선 선택한다', () => {
  const pet = { vx: 10, vy: 5, flipX: false, state: 'stroll', stateTimer: 0, dragging: false, settingsOpen: false, hudOpen: false, lastInteractionAt: Date.now() };

  Physics.pickNextBehavior({ pet, config: { roamMode: 'taskbar' }, usage: { heat: 90, idleMinutes: 0 }, mood: 'done', sleeping: false });
  assert.equal(pet.state, 'expect');
  assert.equal(pet.vx, 0);

  Physics.pickNextBehavior({ pet, config: { roamMode: 'taskbar' }, usage: { heat: 80, idleMinutes: 0 }, mood: 'rest', sleeping: false });
  assert.equal(pet.state, 'overheat');
  assert.equal(pet.vx, 0);
});

test('PetPhysics: 한도에 걸린 도구는 작업·확인 판정에서 빼고 limit 으로 본다', () => {
  const tools = ['claude', 'codex', 'gemini'];
  const resolve = (activity, exhausted) => Physics.resolveMood({ activity, tools, exhausted: new Set(exhausted) });

  assert.equal(resolve({ claude: 'done', codex: 'idle', gemini: 'idle' }, ['claude']), 'limit');
  assert.equal(resolve({ claude: 'working', codex: 'idle', gemini: 'idle' }, ['claude']), 'limit');
  assert.equal(resolve({ claude: 'idle', codex: 'idle', gemini: 'idle' }, ['codex']), 'limit');
  assert.equal(resolve({ claude: 'working', codex: 'idle', gemini: 'idle' }, ['codex']), 'working');
  assert.equal(resolve({ claude: 'done', codex: 'working', gemini: 'idle' }, []), 'done');
  assert.equal(resolve({ claude: 'idle', codex: 'idle', gemini: 'idle' }, []), 'rest');
});

test('PetPhysics: limit 상태에서는 과열 표정으로 멈춘다', () => {
  const pet = { vx: 10, vy: 5, flipX: false, state: 'work', stateTimer: 0, dragging: false, settingsOpen: false, hudOpen: false, lastInteractionAt: Date.now() };
  Physics.pickNextBehavior({ pet, config: { roamMode: 'taskbar' }, usage: { heat: 80, idleMinutes: 0 }, mood: 'limit', sleeping: false });
  assert.equal(pet.state, 'overheat');
  assert.equal(pet.vx, 0);
});

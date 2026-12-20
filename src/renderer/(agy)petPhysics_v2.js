// (agy) petPhysics v2
// 펫 행동 상태 전이(산책·작업·과열·수면), 멀티모니터 중력/경계 이동, 프레임·파티클 트리거
(() => {
  const FRAME_INTERVALS = {
    work: 110,
    happy: 180,
    eat: 180,
    expect: 300,
    rest: 900,
  };

  function standStill(pet, state, duration) {
    pet.state = state;
    pet.vx = 0;
    pet.vy = 0;
    pet.stateTimer = duration;
  }

  // 한도에 걸린 도구의 작업·확인 기록은 대개 한도 오류라서 빼고, 남은 도구 기준으로 모습을 정한다.
  // 확인 대기 > 작업 중 > 한도 도달 > 휴식
  function resolveMood({ activity, tools, exhausted }) {
    const live = (state) => tools.some((tool) => activity?.[tool] === state && !exhausted.has(tool));
    if (live('done')) return 'done';
    if (live('working')) return 'working';
    if (exhausted.size) return 'limit';
    return 'rest';
  }

  function pickNextBehavior({ pet, config, usage, mood, sleeping, now = Date.now(), random = Math.random }) {
    if (pet.dragging || pet.settingsOpen || sleeping) return;

    if (mood === 'done') {
      standStill(pet, 'expect', 1500);
      return;
    }

    if (mood === 'working') {
      const keepDirection = pet.state === 'work' && random() < 0.75;
      const dir = keepDirection ? (pet.flipX ? -1 : 1) : random() < 0.5 ? -1 : 1;
      const inPlace = config.roamMode === 'stay' || pet.hudOpen || pet.radialOpen;
      pet.state = 'work';
      pet.flipX = dir < 0;
      pet.vx = inPlace ? 0 : dir * (110 + random() * 50);
      pet.vy = !inPlace && config.roamMode === 'free' ? (random() - 0.5) * 70 : 0;
      pet.stateTimer = 2000 + random() * 2000;
      return;
    }

    if (mood === 'limit' || (usage && usage.heat >= 75)) {
      standStill(pet, 'overheat', 3000);
      return;
    }

    const noInteraction = now - pet.lastInteractionAt > 60_000;
    const hour = new Date(now).getHours();
    const night = hour >= 22 || hour < 6;
    if (usage && usage.idleMinutes >= (night ? 10 : 25) && noInteraction) {
      standStill(pet, 'sleep', 5000);
      return;
    }

    // 대기 중에도 제자리 고정이 아니면 천천히 산책하고 가끔 잠깐 멈춘다
    if (config.roamMode !== 'stay' && !pet.hudOpen && !pet.radialOpen && random() < 0.72) {
      const keepDirection = pet.state === 'stroll' && random() < 0.7;
      const dir = keepDirection ? (pet.flipX ? -1 : 1) : random() < 0.5 ? -1 : 1;
      pet.state = 'stroll';
      pet.flipX = dir < 0;
      pet.vx = dir * (22 + random() * 18);
      pet.vy = config.roamMode === 'free' ? (random() - 0.5) * 20 : 0;
      pet.stateTimer = 3000 + random() * 3500;
      return;
    }

    standStill(pet, 'rest', 2200 + random() * 2000);
  }

  function stepPhysics({
    dt,
    pet,
    config,
    usage,
    mood,
    sleeping,
    workArea,
    winX,
    winY,
    minWinY,
    floorWinY,
    minWinX,
    maxWinX,
    spawnParticle,
    random = Math.random,
  }) {
    let nextX = winX;
    let nextY = winY;
    let moved = false;

    if (!pet.dragging && !pet.settingsOpen) {
      pet.stateTimer -= dt * 1000;
      if (pet.stateTimer <= 0) {
        pickNextBehavior({ pet, config, usage, mood, sleeping, random });
      }

      if (config.roamMode === 'taskbar' && nextY < floorWinY) {
        // 다른 모니터의 더 낮은 작업표시줄로 넘어갈 때도 가로 이동을 유지하며 자연스럽게 낙하한다
        nextX += pet.vx * dt;
        pet.vy += 950 * dt;
        nextY += pet.vy * dt;
        if (nextY >= floorWinY) {
          nextY = floorWinY;
          pet.vy = 0;
          spawnParticle('sparkle', 2);
        }
      } else {
        nextX += pet.vx * dt;
        nextY += pet.vy * dt;
      }

      if (nextX < minWinX) {
        nextX = minWinX;
        pet.vx = Math.abs(pet.vx);
        pet.flipX = false;
      } else if (nextX > maxWinX) {
        nextX = maxWinX;
        pet.vx = -Math.abs(pet.vx);
        pet.flipX = true;
      }

      if (config.roamMode === 'free') {
        const topBound = Number.isFinite(minWinY) ? minWinY : workArea.y - 120;
        if (nextY < topBound) {
          nextY = topBound;
          pet.vy = Math.abs(pet.vy);
        } else if (nextY > floorWinY) {
          nextY = floorWinY;
          pet.vy = -Math.abs(pet.vy);
        }
      }

      // 크기를 키웠거나 더 높은 작업표시줄 모니터로 넘어갈 때 작업표시줄 아래로 내려가지 않게 한다
      if (nextY > floorWinY) nextY = floorWinY;
      moved = true;
    }

    const frameInterval = FRAME_INTERVALS[pet.state] || 520;
    pet.frameAcc += dt * 1000;
    if (pet.frameAcc >= frameInterval) {
      pet.frameAcc = 0;
      pet.frame = (pet.frame + 1) % 2;

      if (pet.state === 'sleep' && random() < 0.55) {
        spawnParticle('zzz', 1);
      } else if (pet.state === 'overheat') {
        spawnParticle(random() < 0.65 ? 'steam' : 'sweat', 1);
      } else if (pet.state === 'work') {
        if (random() < 0.6) spawnParticle('dust', 1);
        if (random() < (usage && usage.heat >= 75 ? 0.35 : 0.08)) spawnParticle('sweat', 1);
      } else if (pet.state === 'expect' && random() < 0.35) {
        spawnParticle('sparkle', 1);
      } else if (pet.state === 'rest' && random() < 0.3) {
        spawnParticle('note', 1);
      }
    }

    return { winX: nextX, winY: nextY, moved };
  }

  const api = { standStill, resolveMood, pickNextBehavior, stepPhysics };
  if (typeof window !== 'undefined') window.PetPhysics = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

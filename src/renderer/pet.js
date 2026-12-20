(() => {
  const canvas = document.getElementById('pet-canvas');
  const ctx = canvas.getContext('2d');
  const speechEl = document.getElementById('speech-bubble');
  const hudCard = document.getElementById('hud-card');
  const settingsModal = document.getElementById('settings-modal');

  // HUD elements
  const hudPetName = document.getElementById('hud-pet-name');
  const hudLevel = document.getElementById('hud-level');
  const hudStreak = document.getElementById('hud-streak');
  const hudMood = document.getElementById('hud-mood');
  const hudXpText = document.getElementById('hud-xp-text');
  const hudXpBar = document.getElementById('hud-xp-bar');
  const wardrobeModal = document.getElementById('wardrobe-modal');
  const wardrobePreview = document.getElementById('wardrobe-preview');
  const wardrobePreviewCtx = wardrobePreview.getContext('2d');
  const wardrobePreviewName = document.getElementById('wardrobe-preview-name');
  const wardrobePreviewSub = document.getElementById('wardrobe-preview-sub');
  const wardrobePreviewHint = document.getElementById('wardrobe-preview-hint');
  const petLevel = document.getElementById('pet-level');

  // Settings elements
  const inputPetName = document.getElementById('input-pet-name');
  const selectScale = document.getElementById('select-scale');
  const selectRoam = document.getElementById('select-roam');
  const charButtons = Object.entries(window.Zodiac).map(([id,[animal,icon]]) => {
    const button = document.createElement('button');
    button.className = 'char-option';
    button.dataset.char = id;
    button.textContent = icon + ' ' + animal;
    document.querySelector('.char-selector').append(button);
    return button;
  });
  const imageButton = document.getElementById('btn-image');
  const startupSwitch = document.getElementById('btn-startup');
  const appVersionEl = document.getElementById('app-version');

  const NORMAL_W = 420;
  const MODAL_W = 380;
  const MODAL_H = 710;
  const WARDROBE_H = 640;


  const Layout = window.PetLayout;
  const Physics = window.PetPhysics;
  const particles = window.PetParticles.createParticles();

  let config = {
    character: 'rat',
    petName: '띠동이',
    scale: 2,
    roamMode: 'taskbar',
  };
  // 사용량 추적이 없는 제품이라 물리·대사 모듈에는 중립 값을 넘긴다 (M4에서 실제 유휴 시간으로 교체)
  // idleMinutes: 컴퓨터를 만지지 않은 시간(main 이 10초마다 알려 준다). 처음엔 활동 중으로 본다.
  const usage = { heat: 0, idleMinutes: 0 };
  let growth = null; // { level, progress, toNext, actions }
  let look = window.Evolution.appearance(0);

  let workArea = { x: 0, y: 0, width: 1920, height: 1040 };
  let workAreas = [workArea];
  let winX = 600;
  let winY = 600;
  let lastSentWinX = -9999;
  let lastSentWinY = -9999;

  const pet = {
    vx: 0,
    vy: 0,
    flipX: false,
    state: 'idle',
    stateTimer: 2000,
    frame: 0,
    frameAcc: 0,
    dragging: false,
    dragStartScreenX: 0,
    dragStartScreenY: 0,
    dragStartWinX: 0,
    dragStartWinY: 0,
    pointerDownPos: null,
    lastInteractionAt: Date.now(),
    hudOpen: false,
    radialOpen: false,
    settingsOpen: false,
    selectedCharDraft: 'rat',
  };

  let customImage = null; // 불러오기에 성공한 내 이미지
  let customImageName = null;
  let speechTimer = null;
  let lastIgnoreMouse = false;
  let sleepTimer = null; // 트레이로 들어가기 전 대기
  let previewHopUntil = 0; // 옷장에서 아이템을 바꿨을 때 살짝 점프한다

  function getPixelSize() {
    return Layout.getPixelSize(config.scale);
  }

  function getPetSize() {
    return Layout.getPetSize(config.scale);
  }

  function getLocalPetPos() {
    if (pet.radialOpen) return {x:(innerWidth-getPetSize())/2,y:innerHeight-190-getPetSize()/2};
    return Layout.getLocalPetPos(window.innerWidth, window.innerHeight, config.scale);
  }

  function getNormalWinHeight() {
    return Layout.getNormalWinHeight(config.scale);
  }

  function getActiveWorkArea() {
    const cx = winX + window.innerWidth / 2;
    const cy = winY + getNormalWinHeight() - getPetSize() / 2;
    return Layout.getWorkAreaAt(workAreas, cx, cy, workArea);
  }

  function getFloorWinY(wa = getActiveWorkArea()) {
    return Layout.getFloorWinY(wa, config.scale);
  }

  function getHorizontalBounds(areas = workAreas) {
    return Layout.getHorizontalBounds(areas, window.innerWidth, config.scale);
  }

  function resizeCanvas() {
    document.body.style.setProperty('--clock-y', (getPetSize()+15)+'px');
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    updateSpeechPosition();
    updateHudPosition();
    updateLevelPosition();
  }

  // 레벨에 따라 몸집이 커지므로 펫 몸의 오른쪽 위 모서리를 따라간다
  function updateLevelPosition() {
    if (petLevel.hidden) return;
    const { left, top } = Layout.computeLevelPosition({
      pos: getLocalPetPos(),
      size: getPetSize(),
      lookSize: look.size,
      winW: window.innerWidth,
      badgeW: petLevel.offsetWidth,
    });
    petLevel.style.left = `${left}px`;
    petLevel.style.top = `${top}px`;
  }

  function syncWindowPosition(force = false) {
    const rx = Math.round(winX);
    const ry = Math.round(winY);
    if (force || rx !== lastSentWinX || ry !== lastSentWinY) {
      lastSentWinX = rx;
      lastSentWinY = ry;
      window.widgetgotchi.moveWindow(rx, ry);
    }
  }

  function hideSpeech() {
    clearTimeout(speechTimer);
    speechEl.classList.remove('visible','clickable');
    speechEl.onclick = null;
    refreshPassthrough();
  }
  function showSpeech(text, duration = 4000, action = null) {
    if (speechEl.onclick) hideSpeech();
    speechEl.classList.toggle('clickable', !!action);
    speechEl.onclick = action;
    speechEl.textContent = text;
    speechEl.classList.add('visible');
    updateSpeechPosition();
    if (speechTimer) clearTimeout(speechTimer);
    if (action) refreshPassthrough();
    speechTimer = setTimeout(hideSpeech, duration);
  }

  function updateSpeechPosition() {
    if (!speechEl.classList.contains('visible')) return;
    const { left, top } = Layout.computeSpeechPosition({
      pos: getLocalPetPos(),
      size: getPetSize(),
      winW: window.innerWidth,
      speechW: speechEl.offsetWidth || 180,
      speechH: speechEl.offsetHeight || 36,
    });
    speechEl.style.left = `${left}px`;
    speechEl.style.top = `${top}px`;
  }

  function updateHudPosition() {
    if (!pet.hudOpen) return;
    const { left, top } = Layout.computeHudPosition({
      pos: getLocalPetPos(),
      winW: window.innerWidth,
      hudW: hudCard.offsetWidth || 338,
      hudH: hudCard.offsetHeight || 230,
    });
    hudCard.style.left = `${left}px`;
    hudCard.style.top = `${top}px`;
  }

  async function refreshCustomImage() {
    const name = config.character === 'custom' ? config.customImage || null : null;
    if (name === customImageName) return;
    customImageName = name;
    customImage = null;
    if (!name) return;

    const image = new Image();
    image.src = (await window.widgetgotchi.getCustomImage()) || '';
    try {
      await image.decode();
      if (name === customImageName) customImage = image;
    } catch {
      showSpeech('이미지를 읽지 못했어요. 다른 파일을 골라 주세요', 4000);
    }
  }

  function markSelectedCharacter() {
    for (const btn of charButtons) {
      btn.classList.toggle('active', btn.dataset.char === pet.selectedCharDraft);
    }
    imageButton.classList.toggle('active', pet.selectedCharDraft === 'custom');
    const pick=document.getElementById('pick-friends');
    pick.classList.toggle('active',pet.selectedCharDraft!=='custom' && !charButtons.some(btn=>btn.dataset.char===pet.selectedCharDraft));
    pick.textContent='🐾 친구 도감 · '+window.FriendPicker.label(pet.selectedCharDraft);
  }

  function getMood() {
    return desk.focusing() ? 'working' : 'rest';
  }

  function formatWait(ms) {
    const minutes = Math.max(1, Math.ceil(ms / 60_000));
    const hours = Math.floor(minutes / 60);
    if (!hours) return `${minutes}분`;
    return minutes % 60 ? `${hours}시간 ${minutes % 60}분` : `${hours}시간`;
  }

  function refreshLook() {
    look = dress(window.Evolution.appearance(growth ? growth.level : 0, config.wardrobe, growth?.peakLevel),growth?.collection?.equipped);
    look.fit = config.decorFit?.[config.character] || {};
  }

  function dress(base,eq={}) {
    const result = {...base};
    for(const key of Object.keys(window.Collection.slots)) result[key]=window.Collection.item(eq[key]);
    return result;
  }

  function renderGrowthUI() {
    if (!growth) return;
    const max = growth.level >= growth.maxLevel;
    hudLevel.textContent = max ? `Lv.${growth.level} ★` : `Lv.${growth.level}`;
    petLevel.textContent = hudLevel.textContent;
    petLevel.hidden = false;
    updateLevelPosition();
    hudXpText.textContent = max ? '최종 진화 완료!' : `다음 레벨까지 돌봄 ${growth.toNext}번`;
    hudXpBar.style.width = `${growth.progress}%`;

    if (growth.streak > 0) {
      hudStreak.hidden = false;
      hudStreak.textContent = `🔥${growth.streak}일`;
      hudStreak.classList.toggle('pending', !growth.caredToday);
      hudStreak.title = growth.caredToday
        ? `연속 ${growth.streak}일 돌봄 (최고 ${growth.bestStreak}일)`
        : `연속 ${growth.streak}일째 · 오늘 돌봄 대기 중 (최고 ${growth.bestStreak}일)`;
    } else {
      hudStreak.hidden = true;
    }

    const now = Date.now();
    if (growth.water) {
      const left = growth.water.limit - growth.water.used;
      const wait = growth.water.readyAt - now;
      document.getElementById('btn-water').classList.toggle('waiting', wait > 0);
      document.getElementById('care-water').textContent =
        left <= 0 ? '식힘만 · 내일 성장' : wait > 0 ? `식힘 · ${formatWait(wait)} 뒤 성장` : `성장 · 오늘 ${left}번`;
    }
    for (const [kind, action] of Object.entries(growth.actions)) {
      const left = action.limit - action.used;
      const wait = action.readyAt - now;
      const button = document.getElementById(`btn-${kind}`);
      button.classList.toggle('waiting', wait > 0);
      document.getElementById(`care-${kind}`).textContent =
        left <= 0 ? '내일 또' : wait > 0 ? `${formatWait(wait)} 뒤` : `오늘 ${left}번`;
    }
  }

  function applyGrowth(next) {
    if (!next) return;
    growth = next;
    if (next.achieved?.length) {
      const names = next.achieved.map((id) => window.Legacy.achievement(id)?.name).filter(Boolean);
      showSpeech('🏅 업적 달성: ' + names.join(', ') + '!', 4600);
    }
    if (next.rewards?.length) {
      const names = next.rewards.map((id) => window.Collection?.item?.(id)?.name).filter(Boolean);
      showSpeech('🎁 새 아이템 도착: ' + (names.join(', ') || next.rewards.length + '개') + '!', 4200);
    }
    refreshLook();
    renderGrowthUI();
    if (wardrobeModal.classList.contains('open')) renderWardrobeUI();
  }

  const CARE_REACTIONS = {
    pet: {
      state: 'happy',
      particle: 'heart',
      lines: ['쓰담쓰담 좋아~ ♥', '헤헤, 기분 최고야!', '오늘도 같이 힘내자!'],
      wait: '조금 전에 쓰다듬었잖아~',
    },
    snack: {
      state: 'eat',
      particle: 'token',
      lines: ['냠냠, 맛있다!', '힘이 솟아나!', '간식 최고야~'],
      wait: '아직 배불러~',
    },
    water: {
      state: 'happy',
      particle: 'water',
      lines: ['꿀꺽꿀꺽, 시원하다~ 💧', '열기가 쏙 내려갔어!', '살 것 같아!'],
      wait: '물은 방금 마셨어~ 열은 식혔어!',
    },
  };

  const STREAK_LINES = {
    3: '🔥 3일 연속 돌봄! 벌써 정들었어~',
    7: '🔥 일주일 연속 함께했어! 최고야~',
    14: '🔥 2주 연속 출석! 우리 진짜 단짝이야!',
    20: '🔥 20일 연속 돌봄 달성! 대단해!!',
  };

  // 돌봄 결과를 펫의 반응으로 보여 준다
  function showCare(result) {
    if (!result) return;
    const reaction = CARE_REACTIONS[result.kind];
    if (result.accepted) previewHopUntil = performance.now()+900;
    applyGrowth(result.growth);
    pet.lastInteractionAt = Date.now();
    standStill(reaction.state, 2200);
    spawnParticle(reaction.particle, 5);

    if (result.ending) {
      spawnParticle('sparkle', 14);
      showSpeech(`${result.ending.icon} ${result.ending.name} 엔딩! 성장 탭에서 선택해 줘`, 8000);
    } else if (result.levelUp) {
      const { level } = result.growth;
      const suffix = result.streakMilestone ? ` · 🔥${result.streakMilestone}일 연속!` : '';
      spawnParticle('sparkle', 12);
      showSpeech(
        level >= result.growth.maxLevel
          ? `🌈 Lv.99! 전설의 최종 진화!!${suffix}`
          : `✨ Lv.${level}! ${window.Evolution.nameFor(level)}${suffix}`,
        6000
      );
    } else if (result.streakMilestone) {
      spawnParticle('sparkle', 10);
      showSpeech(
        STREAK_LINES[result.streakMilestone] || `🔥 ${result.streakMilestone}일 연속 돌봄 달성! 고마워~`,
        5500
      );
    } else if (result.accepted) {
      showSpeech(reaction.lines[Math.floor(Math.random() * reaction.lines.length)], 2800);
    } else {
      const when = result.reason === 'limit' ? '내일 다시 해 줘' : `${formatWait(result.waitMs)} 뒤에 해 줘`;
      showSpeech(`${reaction.wait} ${when}`, 3200);
    }
  }

  async function care(kind) {
    wakeUp();
    showCare(await window.widgetgotchi.care(kind));
  }

  // 잠깐 인사하고 트레이로 들어간다
  function goToSleep() {
    if (sleepTimer) return;
    dispatch({ type: 'outside' });
    if (pet.settingsOpen) openSettings(false);
    standStill('sleep', 5000);
    spawnParticle('zzz', 3);
    showSpeech('잘 자~ 트레이에서 불러 줘 💤', 2000);
    sleepTimer = setTimeout(() => {
      sleepTimer = null;
      speechEl.classList.remove('visible');
      window.widgetgotchi.sleepPet();
    }, 2000);
  }

  // 잠드는 중에 다른 일을 시키면 잠자기를 취소한다
  function wakeUp() {
    if (!sleepTimer) return;
    clearTimeout(sleepTimer);
    sleepTimer = null;
  }

  function spawnParticle(type, count = 1) {
    particles.spawn(type, count, { pos: getLocalPetPos(), size: getPetSize(), flipX: pet.flipX });
  }

  function renderHud() {
    hudPetName.textContent = config.petName || '띠동이';
    hudMood.textContent = pet.state === 'sleep' ? '💤 쿨쿨 낮잠 중...' : '😌 편안히 쉬는 중';
  }

  function standStill(state, duration) {
    Physics.standStill(pet, state, duration);
  }

  function updatePhysics(dt) {
    const activeWa = getActiveWorkArea();
    workArea = activeWa;
    const { minWinX, maxWinX } = getHorizontalBounds(workAreas);
    const vertical =
      config.roamMode === 'free'
        ? Layout.getVerticalBounds(workAreas, winX + window.innerWidth / 2, config.scale, activeWa)
        : { minWinY: activeWa.y - 120, floorWinY: getFloorWinY(activeWa) };
    const result = Physics.stepPhysics({
      dt,
      pet,
      config,
      usage,
      mood: getMood(),
      sleeping: Boolean(sleepTimer),
      workArea: activeWa,
      winX,
      winY,
      minWinY: vertical.minWinY,
      floorWinY: vertical.floorWinY,
      minWinX,
      maxWinX,
      spawnParticle,
    });
    winX = result.winX;
    winY = result.winY;
    if (result.moved) syncWindowPosition();

    particles.update(dt);
    updateSpeechPosition();
    updateHudPosition();
    updateLevelPosition();
  }

  let lastTs = performance.now();
  function loop(now) {
    if (now-lastTs < (config.lowPower ? 60 : 30) && !pet.dragging) { requestAnimationFrame(loop); return; }
    const dt = Math.min(config.lowPower ? .09 : .05, (now - lastTs) / 1000);
    lastTs = now;

    if (desk.active()) { setTimeout(()=>requestAnimationFrame(loop),100); return; }
    if (!pet.radialOpen) updatePhysics(dt);

    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    const pos = getLocalPetPos();
    window.Life.draw(ctx,config,growth,pet,pos,getPetSize(),winX,winY,now);
    ctx.save();
    applySkin(ctx);
    const scene = {
      state: pet.state,
      flipX: pet.flipX,
      x: pos.x,
      y: pos.y,
      pixelSize: getPixelSize(),
      time: now,
      look,
    };
    if (config.character === 'custom' && customImage) {
      window.PetSprites.drawImagePet(ctx, { ...scene, image: customImage });
    } else {
      window.PetSprites.drawPet(ctx, { ...scene, character: config.character });
    }

    ctx.restore();
    particles.draw(ctx);
    if (wardrobeModal.classList.contains('open')) drawWardrobePreview(now);
    requestAnimationFrame(loop);
  }

  function applySkin(context) {
    if (config.rare && growth?.points >= 3) {
      context.filter = 'hue-rotate(234deg) saturate(1.5) drop-shadow(0 0 5px #fcce54)';
    }
  }

  function drawWardrobePreview(now) {
    const w = 116;
    const h = 100;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    if (wardrobePreview.width !== Math.floor(w * dpr) || wardrobePreview.height !== Math.floor(h * dpr)) {
      wardrobePreview.width = Math.floor(w * dpr);
      wardrobePreview.height = Math.floor(h * dpr);
    }
    wardrobePreviewCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wardrobePreviewCtx.clearRect(0, 0, w, h);
    wardrobePreviewCtx.save();
    applySkin(wardrobePreviewCtx);

    const pixelSize = 5.0; // 16 * 5 = 80px
    const petSize = pixelSize * 16;
    const scene = {
      state: now < previewHopUntil ? 'happy' : 'idle',
      flipX: false,
      x: Math.round((w - petSize) / 2),
      y: Math.round(h - petSize - 6),
      pixelSize,
      time: now,
      look: closetLook(),
      quiet: true, // 작은 미리보기에서는 말풍선이 잘리므로 그리지 않는다
    };
    if (config.character === 'custom' && customImage) {
      window.PetSprites.drawImagePet(wardrobePreviewCtx, { ...scene, image: customImage });
    } else {
      window.PetSprites.drawPet(wardrobePreviewCtx, { ...scene, character: config.character });
    }
    wardrobePreviewCtx.restore();
  }

  // 옷장에서 고르는 중인 코디(아직 적용 전)를 포함한 미리보기 모습
  function closetLook() {
    const draft = window.Closet.preview(config.wardrobe || {}, growth?.collection || {});
    const fit = window.Closet.fitPreview() || look.fit; // 위치 맞추기 중이면 그 값을 바로 보여 준다
    if (!draft) return { ...look, fit };
    const dressed = dress(window.Evolution.appearance(growth ? growth.level : 0, draft.wardrobe, growth?.peakLevel), draft.equipped);
    dressed.fit = fit;
    return dressed;
  }

  // 옷장 카드의 작은 그림: 기본 모습에 그 아이템 하나만 입힌다
  function drawClosetThumb(canvas, patch) {
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, canvas.width, canvas.height);
    const scene = {
      state: 'idle', flipX: false, x: 28, y: 34, pixelSize: 7, time: 1000, quiet: true,
      look: { ...window.Evolution.appearance(0), size: 1, fit: look.fit, ...patch },
    };
    if (config.character === 'custom' && customImage) window.PetSprites.drawImagePet(c, { ...scene, image: customImage });
    else window.PetSprites.drawPet(c, { ...scene, character: config.character });
  }

  // 옷장에서 고른 코디를 적용한다: 구매·착용을 먼저, 도감 장식은 마지막에 저장
  async function applyCloset(plan) {
    const message = document.getElementById('hub-message');
    for (const action of plan.shopActions) {
      const result = await window.widgetgotchi.game(action);
      if (result?.growth) applyGrowth(result.growth);
      if (!result?.ok) {
        message.hidden = false;
        message.textContent = '적용하지 못했어요. 코인을 확인하고 다시 시도해 주세요.';
        return false;
      }
    }
    config = await window.widgetgotchi.saveConfig({ wardrobe: plan.wardrobe });
    message.hidden = !config.saveFailed;
    message.textContent = config.saveFailed ? '저장 실패 · 다시 선택해 주세요' : '';
    refreshLook();
    previewHopUntil = performance.now() + 700;
    showSpeech('새 코디, 어때? ✨', 2400);
    return !config.saveFailed;
  }

  function isPointInRect(px, py, rect) {
    return Layout.isPointInRect(px, py, rect);
  }

  function isPointOverPet(px, py) {
    return Layout.isPointOverPet(px, py, getLocalPetPos(), getPetSize());
  }

  function updateMousePassthrough(clientX, clientY) {
    if (pet.dragging || pet.settingsOpen) {
      if (lastIgnoreMouse) {
        lastIgnoreMouse = false;
        window.widgetgotchi.setIgnoreMouse(false);
      }
      return;
    }

    let interactive = isPointOverPet(clientX, clientY);
    if (!interactive && speechEl.onclick) interactive = isPointInRect(clientX, clientY, speechEl.getBoundingClientRect());
    if (!interactive && pet.radialOpen) interactive = radial.contains(clientX, clientY);
    if (!interactive && pet.hudOpen) {
      interactive = isPointInRect(clientX, clientY, hudCard.getBoundingClientRect());
    }

    const shouldIgnore = !interactive;
    if (shouldIgnore !== lastIgnoreMouse) {
      lastIgnoreMouse = shouldIgnore;
      window.widgetgotchi.setIgnoreMouse(shouldIgnore);
    }
  }

  window.bindPetInteraction({
    canvas,pet,updateMousePassthrough,isPointOverPet,wakeUp,showSpeech,
    onClick: () => dispatch({ type: 'petClick' }),
    onDragStart: () => dispatch({ type: 'dragStart' }),
    position:()=>({x:winX,y:winY}),
    move(x,y) {
      winX=x;
      winY=y;
      if (config.monitorId && workAreas.length===1) {
        const {minWinX,maxWinX}=getHorizontalBounds();
        winX=Math.max(minWinX,Math.min(maxWinX,x));
        winY=Math.max(workArea.y-getLocalPetPos().y,Math.min(getFloorWinY(),y));
      }
      syncWindowPosition(true);
    }
  });

  // ── 클릭 상태기계: 육성(care)·원형 메뉴(radial)는 모두 dispatch 를 거친다 (직접 호출 금지)
  const radial = window.RadialMenu.create({
    root: document.getElementById('radial-menu'),
    layout: window.RadialLayout,
    onSelect: (id) => dispatch({ type: 'select', id }),
  });
  // 설정의 menuItems(보일 항목과 순서)를 원형 메뉴에 반영한다
  function applyMenuItems() {
    const all = window.RadialMenu.DEFAULT_ITEMS;
    const ids = Array.isArray(config.menuItems) ? config.menuItems : all.map((i) => i.id);
    radial.setItems(ids.map((id) => all.find((i) => i.id === id)).filter(Boolean));
  }
  let clickState = window.ClickState.initial();
  let lastBlurCollapseAt = 0;

  // 포커스를 못 받아 blur도 오지 않는 경우의 안전장치: 창에 포커스가 없고 10초가 지나면 접는다
  setInterval(() => {
    if (clickState.mode === 'collapsed' || pet.settingsOpen || pet.dragging || document.hasFocus()) return;
    if (Date.now() - clickState.at > 10000) dispatch({ type: 'outside' });
  }, 1000);

  function dispatch(event) {
    const result = window.ClickState.reduce(clickState, { ...event, now: Date.now() });
    clickState = result.state;
    for (const effect of result.effects) runEffect(effect);
  }

  function runEffect(effect) {
    if (typeof effect === 'object') return onMenuSelect(effect.select);
    if (effect === 'showCare') setCare(true);
    else if (effect === 'hideCare') setCare(false);
    else if (effect === 'showRadial') showRadial();
    else if (effect === 'hideRadial') hideRadial();
    else if (effect === 'focusWindow') window.widgetgotchi.focusWindow();
  }

  let radialOrigin = null;
  function showRadial() {
    pet.radialOpen = true;
    hideSpeech();
    pet.vx = pet.vy = 0;
    const wa = getActiveWorkArea();
    radialOrigin = {x:winX,y:winY};
    winX = Math.max(wa.x, Math.min(wa.x+wa.width-window.innerWidth,winX));
    winY = Math.min(wa.y+wa.height-window.innerHeight, Math.max(wa.y+380-window.innerHeight, winY));
    syncWindowPosition(true);
    const center = {x:window.innerWidth/2,y:window.innerHeight-190};
    const bounds = {left:0,top:0,right:window.innerWidth,bottom:window.innerHeight};
    const result = radial.show(center,bounds,{circle:true,minRadius:144});
    updateLevelPosition();
    refreshPassthrough();
    setTimeout(refreshPassthrough, 220);
    if (result.shown === 0) {
      dispatch({ type: 'outside' });
      showSpeech('여기선 메뉴가 안 들어가요. 화면 가운데로 옮겨 줘!', 3200);
    }
  }

  // 마우스가 멈춰 있어도 아이콘이 생기고 사라진 뒤 클릭 통과 여부를 다시 정한다
  const lastMouse = { x: -1, y: -1 };
  window.addEventListener('mousemove', (e) => { lastMouse.x = e.clientX; lastMouse.y = e.clientY; });
  function refreshPassthrough() {
    if (lastMouse.x >= 0) updateMousePassthrough(lastMouse.x, lastMouse.y);
  }

  function hideRadial() {
    pet.radialOpen = false;
    radial.hide();
    if (radialOrigin) {
      winX=radialOrigin.x; winY=radialOrigin.y;
      radialOrigin=null; syncWindowPosition(true);
    }
    refreshPassthrough();
  }

  const { onToolUsedReaction, onMenuSelect } = window.createToolActions({ standStill, showSpeech });

  window.addEventListener('keydown', (e) => {
    if (pet.settingsOpen) return;
    if (e.key === 'Escape' && clickState.mode !== 'collapsed') {
      dispatch({ type: 'outside' });
      return;
    }
    if (radial.key(e)) e.preventDefault();
  });

  function setCare(on) {
    pet.hudOpen = Boolean(on);
    hudCard.classList.toggle('open', pet.hudOpen);
    if (pet.hudOpen) {
      pet.vx = 0;
      pet.vy = 0;
      renderHud();
      renderGrowthUI();
      updateHudPosition();
      // 날짜가 바뀌었을 수 있으니 돌봄 상태를 새로 읽는다
      window.widgetgotchi.getGrowth().then(applyGrowth);
    }
  }

  // 설정·옷장은 한 번에 하나만 연다. 열려 있는 동안 펫은 멈춘다.
  const desk = window.createDeskPanel({
    open(panel) { dispatch({type:'outside'}); showPanel(panel, Math.min(540,workArea.height)); window.widgetgotchi.focusWindow(); },
    close(completed) {
      showPanel(null);
      if (completed === true) {
        showSpeech('오늘 할 일을 모두 마쳤어요! 선생님, 고생하셨어요!',5000);
        standStill('happy',2000);
        spawnParticle('sparkle',6);
      }
    }
  });
  let reminderState = {}, checkingReminder = false;
  try { reminderState = JSON.parse(localStorage.getItem('todoReminder')) || {}; } catch {}
  function canRemind() {
    return !document.hidden && !pet.settingsOpen && !pet.hudOpen && !pet.radialOpen &&
      !pet.dragging && !pet.pointerDownPos && !sleepTimer && usage.idleMinutes < 5 &&
      !desk.focusing() && !speechEl.classList.contains('visible') &&
      window.TodoReminder.due(config.todoReminder ?? 'auto', reminderState.last, new Date());
  }
  async function remindTodo() {
    if (checkingReminder || !canRemind()) return;
    checkingReminder = true;
    try {
      const {tasks} = await window.widgetgotchi.desk('todo','view');
      if (!tasks || !canRemind()) return;
      const now = new Date();
      const next = window.TodoReminder.prompt(tasks,reminderState.id,now);
      if (!next) return;
      standStill('happy',12000);
      showSpeech(next.text,12000,() => desk.open('todo'));
      reminderState = {last:now.getTime(),id:next.id};
      try { localStorage.setItem('todoReminder',JSON.stringify(reminderState)); } catch {}
    } finally { checkingReminder = false; }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && speechEl.onclick) hideSpeech();
  });
  function showPanel(panel, height) {
    if (panel && speechEl.onclick) hideSpeech();
    if (panel !== desk.root) desk.hide();
    settingsModal.classList.toggle('open', panel === settingsModal);
    if (panel !== wardrobeModal) window.Arcade.page(null);
    wardrobeModal.classList.toggle('open', panel === wardrobeModal);
    pet.settingsOpen = Boolean(panel);
    if (panel) {
      pet.vx = 0;
      pet.vy = 0;
      window.widgetgotchi.resizeWindow(MODAL_W, height);
      lastIgnoreMouse = false;
      window.widgetgotchi.setIgnoreMouse(false);
    } else {
      window.widgetgotchi.resizeWindow(NORMAL_W, getNormalWinHeight());
      lastSentWinY = -9999; // 크기 변경 후 위치를 다시 보낸다
    }
  }

  function renderWardrobeUI() {
    window.Arcade.refresh(growth?.collection);
    window.FriendPicker.mark(config);
    window.PetHub.render(growth,config,formatWait);
    const level = growth ? growth.level : 0;
    const wardrobe = config.wardrobe || {};
    const titleId = growth?.collection?.title;
    wardrobePreviewName.textContent = (config.petName || '띠동이') + ' · Lv.' + level + (titleId ? ' · ' + (window.Legacy.achievement(titleId)?.title || '') : '');
    wardrobePreviewSub.textContent = window.FriendPicker.label(config.character)+' · '+(growth?.points || 0)+'점 · '+(config.rare && growth?.points>=3?'별빛':'기본')+' 스킨';
    wardrobePreviewHint.textContent =
      config.character === 'custom'
        ? '내 이미지에서는 옷 위치가 다를 수 있어요.'
        : '여러 부위를 골라 미리 본 뒤 한 번에 입어요.';
    window.Closet.render(growth, config);
  }

  function openWardrobe(open = true, page = 'closet') {
    if (open) {
      window.PetHub.select(page);
      renderWardrobeUI();
      window.widgetgotchi.getGrowth().then(applyGrowth);
    }
    showPanel(open ? wardrobeModal : null, Math.min(WARDROBE_H, workArea.height));
  }

  function renderStartup(on) {
    startupSwitch.setAttribute('aria-checked', String(on));
    startupSwitch.textContent = on ? '켜짐' : '꺼짐';
  }

  function openSettings(open = true) {
    if (open) {
      // 작업 관리자·윈도우 설정에서 바꿨을 수 있으니 열 때마다 다시 읽는다
      window.widgetgotchi.getStartup().then(renderStartup);
      pet.selectedCharDraft = config.character;
      syncSettingsForm();
      renderHud();
    }
    showPanel(open ? settingsModal : null, Math.min(MODAL_H, workArea.height));
  }

  function syncSettingsForm() {
    window.SettingsForm.sync(config);
    syncImages();
    inputPetName.value = config.petName || '띠동이';
    selectScale.value = String(config.scale || 2);
    selectRoam.value = config.roamMode || 'taskbar';
    markSelectedCharacter();
  }

  // 저장 버튼 없이 바로 적용한다
  startupSwitch.addEventListener('click', async () => {
    const wanted = startupSwitch.getAttribute('aria-checked') !== 'true';
    const actual = await window.widgetgotchi.setStartup(wanted);
    renderStartup(actual);
    if (actual !== wanted) startupSwitch.textContent = '변경 실패';
  });

  const savedImages = document.getElementById('saved-images');
  function syncImages() {
    savedImages.hidden = !config.images?.length;
    savedImages.replaceChildren(new Option('등록한 내 이미지',''),...(config.images||[]).map(i=>new Option(i.label,i.file)));
    savedImages.value = config.character==='custom' ? config.customImage : '';
  }
  savedImages.onchange = async () => {
    if (!savedImages.value) return;
    config=await window.widgetgotchi.saveConfig({character:'custom',customImage:savedImages.value});
    pet.selectedCharDraft='custom';
    markSelectedCharacter();
    refreshCustomImage();
  };
  document.getElementById('pick-friends').onclick=()=>openWardrobe(true,'friends');
  imageButton.addEventListener('click', async () => {
    const result = await window.widgetgotchi.pickImage();
    if (result.error) showSpeech(result.error, 4000);
    if (!result.config) return;
    config = result.config;
    syncImages();
    pet.selectedCharDraft = 'custom';
    markSelectedCharacter();
    refreshCustomImage();
  });

  document.getElementById('btn-hud-close').addEventListener('click', () => dispatch({ type: 'outside' }));
  for (const kind of ['pet', 'snack', 'water']) {
    document.getElementById(`btn-${kind}`).addEventListener('click', () => care(kind));
  }
  document.getElementById('btn-sleep').addEventListener('click', goToSleep);

  // 상태창이 열려 있는 동안 남은 시간을 갱신한다
  setInterval(() => {
    if (pet.hudOpen) renderGrowthUI();
    if (wardrobeModal.classList.contains('open')) window.PetHub.updateActions(growth,formatWait);
  }, 10_000);

  document.getElementById('btn-settings').addEventListener('click', () => {
    dispatch({ type: 'outside' });
    openSettings(true);
  });

  document.getElementById('btn-modal-close').addEventListener('click', () => openSettings(false));

  window.Arcade.bind(async action=>{
    const result=await window.widgetgotchi.game(action);
    applyGrowth(result.growth);
    if(result.ok) previewHopUntil=performance.now()+550;
    return result;
  },(context,cx,bottom,size,state,seconds)=>{
    context.save();
    applySkin(context);
    const scene={x:cx-size/2,y:bottom-size*.95,pixelSize:size/16,state,time:seconds*1000,
      flipX:false,quiet:true,look:{...look,size:1,ground:null}};
    if(config.character==='custom' && customImage)window.PetSprites.drawImagePet(context,{...scene,image:customImage});
    else window.PetSprites.drawPet(context,{...scene,character:config.character});
    context.restore();
  });
  window.FriendPicker.bind(async character=>{
    config=await window.widgetgotchi.saveConfig({character});
    previewHopUntil=performance.now()+450;
    renderWardrobeUI();
  });
  // 위치 맞추기: 미리보기 그림을 끌면 고른 기준점이 움직인다(그림 좌표 1칸 = 화면 0.5px)
  {
    let from = null;
    const UNITS_PER_PX = 2;
    wardrobePreview.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !window.Closet.fitDrag('start')) return;
      from = { x: e.clientX, y: e.clientY };
      wardrobePreview.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    });
    wardrobePreview.addEventListener('pointermove', (e) => {
      if (from) window.Closet.fitDrag('to', (e.clientX - from.x) * UNITS_PER_PX, (e.clientY - from.y) * UNITS_PER_PX);
    });
    const finish = (e) => {
      if (!from) return;
      from = null;
      wardrobePreview.releasePointerCapture?.(e.pointerId);
      window.Closet.fitDrag('end');
    };
    wardrobePreview.addEventListener('pointerup', finish);
    wardrobePreview.addEventListener('pointercancel', finish);
  }
  window.Closet.bind({
    thumb: drawClosetThumb,
    apply: applyCloset,
    // 위치 맞추기 값은 아직 저장 전이라 미리보기 그림만 다시 그린다(다음 프레임에 자동 반영)
    refreshPreview: () => {},
    saveFit: async (fit) => {
      const next = { ...(config.decorFit || {}) };
      if (Object.keys(fit).length) next[config.character] = fit; else delete next[config.character];
      config = await window.widgetgotchi.saveConfig({ decorFit: next });
      refreshLook();
    },
    act: async (action) => {
      const result = await window.widgetgotchi.game(action);
      if (result?.growth) applyGrowth(result.growth);
    },
  });
  window.PetHub.bind({
    care,
    async ending(choice) {
      if (choice === 'reset' && !window.PetHub.confirming) { window.PetHub.confirming = true; window.PetHub.askReset(true); return renderWardrobeUI(); }
      window.PetHub.confirming = false;
      window.PetHub.askReset(false);
      if (choice === 'cancel') return renderWardrobeUI();
      const result = await window.widgetgotchi.chooseEnding(choice);
      applyGrowth(result.growth);
      if (result.ok) showSpeech(choice === 'reset' ? '🌱 2세대 시작! 처음부터 잘 부탁해~' : '💞 앞으로도 쭉 함께하자!', 4500);
    },
    async title(id) {
      const result = await window.widgetgotchi.game({ type: 'title', id });
      if (result?.growth) applyGrowth(result.growth);
    },
    async save(partial) {
      config = await window.widgetgotchi.saveConfig(partial);
      const message = document.getElementById('hub-message');
      message.hidden = !config.saveFailed;
      message.textContent = config.saveFailed ? '저장 실패 · 다시 선택해 주세요' : '';
      if ('rare' in partial) previewHopUntil = performance.now()+700;
      renderWardrobeUI();
    },
  });

  function openPetHub() {
    dispatch({ type: 'outside' });
    openWardrobe(true, 'home');
  }
  document.getElementById('btn-pet-hub').addEventListener('click', openPetHub);
  document.getElementById('btn-wardrobe').addEventListener('click', () => {
    dispatch({ type: 'outside' });
    openWardrobe(true);
  });
  document.getElementById('btn-wardrobe-close').addEventListener('click', () => { window.Closet.reset(); openWardrobe(false); });
  document.getElementById('btn-wardrobe-reset').addEventListener('click', async () => {
    config = await window.widgetgotchi.saveConfig({ wardrobe: {} });
    window.Closet.reset();
    refreshLook();
    previewHopUntil = performance.now() + 700;
    renderWardrobeUI();
    showSpeech('모든 외형을 레벨 자동으로 돌렸어! ✨', 2400);
  });

  for (const btn of charButtons) {
    btn.addEventListener('click', () => {
      pet.selectedCharDraft = btn.dataset.char;
      markSelectedCharacter();
    });
  }

  document.getElementById('btn-save').addEventListener('click', async () => {
    const updated = await window.widgetgotchi.saveConfig({
      ...window.SettingsForm.values(),
      character: pet.selectedCharDraft,
      petName: inputPetName.value.trim().slice(0, 6) || '띠동이',
      scale: Number(selectScale.value) || 1,
      roamMode: selectRoam.value,
    });
    config = updated;
    applyMenuItems();
    refreshCustomImage();
    renderHud();
    openSettings(false);
    if (updated.saveFailed) return showSpeech('설정 저장 실패 · 다시 저장해 주세요');
    showSpeech('설정 저장 완료! 새 모습 어때? ✨', 2800);
  });

  document.getElementById('btn-quit').addEventListener('click', () => {
    window.widgetgotchi.quitApp();
  });

  window.widgetgotchi.onConfigUpdate((nextConfig) => {
    config = nextConfig;
    applyMenuItems();
    if (config.roamMode === 'stay') { pet.vx = 0; pet.vy = 0; }
    refreshCustomImage();
    refreshLook();
    renderHud();
    if (wardrobeModal.classList.contains('open')) renderWardrobeUI();
  });

  window.widgetgotchi.onWorkAreaChange((payload) => {
    const nextWa = payload && payload.workArea ? payload.workArea : payload;
    const nextAreas = payload && Array.isArray(payload.workAreas) && payload.workAreas.length ? payload.workAreas : [nextWa];
    workAreas = nextAreas;
    workArea = nextWa;
    if (!pet.dragging && !pet.settingsOpen && !pet.radialOpen) {
      const { minWinX, maxWinX } = getHorizontalBounds(workAreas);
      const activeWa = getActiveWorkArea();
      const vertical =
        config.roamMode === 'free'
          ? Layout.getVerticalBounds(workAreas, winX + window.innerWidth / 2, config.scale, activeWa)
          : { minWinY: activeWa.y - 120, floorWinY: getFloorWinY(activeWa) };
      const clampedX = Math.max(minWinX, Math.min(maxWinX, winX));
      const clampedY = Math.min(vertical.floorWinY, Math.max(vertical.minWinY, winY));
      if (clampedX !== winX || clampedY !== winY) {
        winX = clampedX;
        winY = clampedY;
        syncWindowPosition(true);
      }
    }
  });

  window.widgetgotchi.onPetCommand((cmd) => {
    if (!cmd) return;
    if (cmd.type === 'desk-open') return desk.open(cmd.id);
    if (cmd.type === 'desk-clips') return desk.clips();
    if (cmd.type === 'desk-clock') return desk.clock(cmd.clock);
    if (cmd.type === 'growth-update') return applyGrowth(cmd.growth); // 다른 PC의 성장 기록을 받았을 때
    if (cmd.type === 'desk-done') {
      showSpeech(cmd.text,4500); standStill('happy',1800); spawnParticle('sparkle',6);
      window.widgetgotchi.getGrowth().then(applyGrowth);
      return;
    }
    if (cmd.type === 'summon') {
      if (pet.settingsOpen) showPanel(null);
      if (Array.isArray(cmd.workAreas) && cmd.workAreas.length) workAreas = cmd.workAreas;
      if (cmd.workArea) workArea = cmd.workArea;
      winX = Math.round(workArea.x + workArea.width / 2 - NORMAL_W / 2);
      winY = getFloorWinY(workArea);
      syncWindowPosition(true);
      pet.state = 'happy';
      pet.stateTimer = 2000;
      spawnParticle('sparkle', 5);
      showSpeech('부르셨나요? 여기 왔어요! 🐾', 3000);
    } else if (cmd.type === 'idle') {
      if (Number.isFinite(cmd.minutes)) usage.idleMinutes = Math.max(0, Math.min(10000, Math.floor(cmd.minutes)));
      if (cmd.pendingTodo) remindTodo().catch(console.warn);
    } else if (cmd.type === 'tool-used') {
      onToolUsedReaction(cmd.id);
    } else if (cmd.type === 'say') {
      if (typeof cmd.text === 'string') showSpeech(cmd.text.slice(0, 80), 3000);
    } else if (cmd.type === 'toggle-hud') {
      // 트레이를 누르며 포커스가 옮겨 이미 접혔다면 그 클릭은 "닫기"였으니 다시 열지 않는다
      if (Date.now() - lastBlurCollapseAt < 600) return;
      if (pet.settingsOpen) showPanel(null);
      dispatch({ type: 'trayToggle' });
    } else if (cmd.type === 'open-radial') {
      if (pet.settingsOpen) showPanel(null);
      dispatch({ type: 'openRadial' });
    } else if (cmd.type === 'collapse') {
      // 창이 포커스를 잃었다(밖을 눌렀다). 설정·옷장 창은 그대로 둔다.
      if (!pet.settingsOpen) {
        const was = clickState.mode;
        dispatch({ type: 'outside' });
        if (was !== 'collapsed') lastBlurCollapseAt = Date.now();
      }
    } else if (cmd.type === 'open-settings') {
      dispatch({ type: 'outside' });
      openSettings(true);
    } else if (cmd.type === 'open-pet-hub') {
      openPetHub();
    } else if (cmd.type === 'open-wardrobe') {
      dispatch({ type: 'outside' });
      openWardrobe(true);
    } else if (cmd.type === 'care') {
      wakeUp();
      showCare(cmd.result);
    } else if (cmd.type === 'go-sleep') {
      goToSleep();
    } else if (cmd.type === 'wake') {
      wakeUp();
      pet.lastInteractionAt = Date.now();
      standStill('happy', 1800);
      showSpeech('잘 잤다! ☀️', 2500);
    }
  });

  window.bindTransfer(result => {
    config = result.config;
    pet.selectedCharDraft = config.character;
    syncSettingsForm();
    applyGrowth(result.growth);
  });
  window.addEventListener('resize', resizeCanvas);

  window.widgetgotchi.getInitialState().then(({ config: initCfg, growth: initGrowth, workArea: wa, workAreas: initAreas, winBounds, appVersion }) => {
    if (appVersionEl && appVersion) {
      appVersionEl.textContent = `v${appVersion}`;
      appVersionEl.title = `현재 버전 v${appVersion}`;
      appVersionEl.hidden = false;
    }
    config = initCfg;
    applyMenuItems();
    refreshCustomImage();
    workArea = wa;
    workAreas = Array.isArray(initAreas) && initAreas.length ? initAreas : [wa];
    winX = winBounds.x;
    winY = winBounds.y;
    resizeCanvas();
    applyGrowth(initGrowth);
    console.log('[pet] compact window ready at', winX, winY, 'size:', window.innerWidth, window.innerHeight);
    showSpeech(`안녕! 난 ${config.petName}이야~ 오늘도 잘 부탁해!`, 5000);
    setInterval(()=>window.Life.moment(config,growth,usage,getMood(),showSpeech,
      !document.hidden && !pet.settingsOpen && !speechEl.classList.contains('visible')),30000);
    setInterval(()=>window.widgetgotchi.getGrowth().then(applyGrowth),60000);
    requestAnimationFrame(loop);
  });
})();

// (agy) petLayout v2
// 펫 크기·멀티모니터 경계·말풍선·HUD·상태 칩·레벨 배지 위치 계산
(() => {
  const BASE_PIXEL = 5.5; // 16 * 5.5 = 88px
  const PET_HEADROOM = 382; // main.js 와 같은 값
  const GROUND_RATIO = 152 / 160;

  function getPixelSize(scale) {
    return BASE_PIXEL * (Number(scale) || 1);
  }

  function getPetSize(scale) {
    return getPixelSize(scale) * 16;
  }

  // 스프라이트 바닥(GROUND=152/160)을 창 맨 아래(작업표시줄 경계)에 딱 맞춘다
  function getLocalPetPos(winW, winH, scale) {
    const size = getPetSize(scale);
    return {
      x: Math.round((winW - size) / 2),
      y: Math.round(winH - size * GROUND_RATIO - 2),
    };
  }

  function getNormalWinHeight(scale) {
    return Math.round(PET_HEADROOM + getPetSize(scale));
  }

  // 창 크기 변경은 비동기라서 innerHeight 대신 목표 높이로 바닥을 계산한다
  function getFloorWinY(workArea, scale) {
    return workArea.y + workArea.height - getNormalWinHeight(scale);
  }

  // 주어진 좌표(cx, cy)가 속하거나 가장 가까운 모니터의 workArea 를 찾는다
  function getWorkAreaAt(workAreas, cx, cy, fallback) {
    if (!Array.isArray(workAreas) || !workAreas.length) return fallback;
    const exact = workAreas.find(
      (wa) => cx >= wa.x && cx < wa.x + wa.width && cy >= wa.y && cy < wa.y + wa.height
    );
    if (exact) return exact;

    const byX = workAreas.filter((wa) => cx >= wa.x && cx < wa.x + wa.width);
    if (byX.length) {
      let best = byX[0];
      let bestDist = Infinity;
      for (const wa of byX) {
        const clampedY = Math.max(wa.y, Math.min(wa.y + wa.height, cy));
        const dist = Math.abs(cy - clampedY);
        if (dist < bestDist) {
          bestDist = dist;
          best = wa;
        }
      }
      return best;
    }

    let nearest = workAreas[0];
    let bestDistSq = Infinity;
    for (const wa of workAreas) {
      const clampedX = Math.max(wa.x, Math.min(wa.x + wa.width, cx));
      const clampedY = Math.max(wa.y, Math.min(wa.y + wa.height, cy));
      const dx = cx - clampedX;
      const dy = cy - clampedY;
      const distSq = dx * dx + dy * dy;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        nearest = wa;
      }
    }
    return nearest;
  }

  // 단일 workArea 또는 전체 workAreas 배열 기준으로 가로 이동 가능 범위를 반환한다
  function getHorizontalBounds(workAreaOrAreas, winW, scale) {
    const areas = Array.isArray(workAreaOrAreas) && workAreaOrAreas.length ? workAreaOrAreas : [workAreaOrAreas];
    let minX = Infinity;
    let maxRight = -Infinity;
    for (const wa of areas) {
      if (!wa) continue;
      if (wa.x < minX) minX = wa.x;
      if (wa.x + wa.width > maxRight) maxRight = wa.x + wa.width;
    }
    const edgePad = Math.max(0, Math.floor((winW - getPetSize(scale)) / 2) - 8);
    return {
      minWinX: minX - edgePad,
      maxWinX: maxRight - winW + edgePad,
    };
  }

  // 현재 X 위치에서 자유 탐험 모드의 세로 이동 범위를 계산한다 (상하 배치 모니터 포함)
  function getVerticalBounds(workAreas, centerX, scale, fallbackWorkArea) {
    const areas = Array.isArray(workAreas) && workAreas.length ? workAreas : [fallbackWorkArea];
    const overlapping = areas.filter((wa) => centerX >= wa.x && centerX <= wa.x + wa.width);
    const targets = overlapping.length ? overlapping : [getWorkAreaAt(areas, centerX, 0, fallbackWorkArea)];
    const minWinY = Math.min(...targets.map((wa) => wa.y)) - 120;
    const floorWinY = Math.max(...targets.map((wa) => getFloorWinY(wa, scale)));
    return { minWinY, floorWinY };
  }

  function isPointInRect(px, py, rect) {
    return px >= rect.left && px <= rect.right && py >= rect.top && py <= rect.bottom;
  }

  function isPointOverPet(px, py, pos, size) {
    const pad = 12;
    return (
      px >= pos.x - pad &&
      px <= pos.x + size + pad &&
      py >= pos.y - pad - 16 &&
      py <= pos.y + size + pad
    );
  }

  function computeLevelPosition({ pos, size, lookSize, winW, badgeW }) {
    const body = size * (lookSize || 1) * 0.78;
    const bottomY = pos.y + size * GROUND_RATIO;
    const left = Math.min(winW - badgeW - 2, pos.x + size / 2 + body / 2 - badgeW / 2);
    const top = Math.max(2, bottomY - body - 6);
    return { left: Math.round(left), top: Math.round(top) };
  }

  function computeSpeechPosition({ pos, size, winW, speechW, speechH }) {
    const left = Math.min(winW - speechW - 8, Math.max(8, pos.x + size / 2 - speechW / 2));
    const top = Math.max(8, pos.y - speechH - 10);
    return { left: Math.round(left), top: Math.round(top) };
  }

  function computeHudPosition({ pos, winW, hudW = 312, hudH = 230 }) {
    const left = Math.round((winW - hudW) / 2);
    const top = Math.max(8, pos.y - hudH - 12);
    return { left, top };
  }

  // 상태 칩(확인!/작업중)을 말풍선·HUD·화면 경계·이동 방향에 맞춰 상·하·좌·우로 유동 배치한다
  function computeChipsPosition({
    pos,
    size,
    lookSize,
    winW,
    winH,
    winX,
    winY,
    workArea,
    floorWinY,
    chipW,
    chipH,
    topBusy,
    petState,
    flipX,
  }) {
    const scale = lookSize || 1;
    const cx = pos.x + size / 2;
    const bottomY = pos.y + size * GROUND_RATIO;
    const bodyW = size * scale * 0.78;
    const bodyH = size * scale * 0.78;
    const topY = bottomY - bodyH;

    const nearTop = winY + topY - chipH - 12 < workArea.y;
    const nearBottom = winY >= floorWinY - 24;
    const screenCx = winX + cx;
    const roomLeft = screenCx - workArea.x - bodyW / 2;
    const roomRight = workArea.x + workArea.width - screenCx - bodyW / 2;

    let left;
    let top;

    if (!topBusy && !nearTop && petState !== 'work') {
      // 기본: 펫 머리 위 (작업표시줄 위에서 펫이 공중부양하지 않음)
      left = cx - chipW / 2;
      top = topY - chipH - 10;
    } else if (nearTop && !nearBottom) {
      // 화면 맨 위 근처(자유 탐험 등)에서는 펫 아래쪽
      left = cx - chipW / 2;
      top = Math.min(winH - chipH - 4, bottomY - chipH + 2);
    } else {
      // 말풍선/HUD 가 열렸거나 달리는 중이면 좌·우 여유 있는 쪽으로 배치
      let side;
      if (petState === 'work') {
        const trailing = flipX ? 'right' : 'left';
        const trailingRoom = trailing === 'right' ? roomRight : roomLeft;
        side = trailingRoom >= chipW + 12 ? trailing : roomRight >= roomLeft ? 'right' : 'left';
      } else {
        side = roomRight >= roomLeft ? 'right' : 'left';
      }
      left = side === 'right' ? cx + bodyW / 2 + 8 : cx - bodyW / 2 - chipW - 8;
      top = bottomY - bodyH * 0.55 - chipH / 2;
    }

    return {
      left: Math.round(Math.min(winW - chipW - 6, Math.max(6, left))),
      top: Math.round(Math.min(winH - chipH - 4, Math.max(4, top))),
    };
  }

  const api = {
    BASE_PIXEL,
    PET_HEADROOM,
    GROUND_RATIO,
    getPixelSize,
    getPetSize,
    getLocalPetPos,
    getNormalWinHeight,
    getFloorWinY,
    getWorkAreaAt,
    getHorizontalBounds,
    getVerticalBounds,
    isPointInRect,
    isPointOverPet,
    computeLevelPosition,
    computeSpeechPosition,
    computeHudPosition,
    computeChipsPosition,
  };

  if (typeof window !== 'undefined') window.PetLayout = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

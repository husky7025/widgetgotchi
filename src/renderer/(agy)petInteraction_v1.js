// (agy) petInteraction v1
window.bindPetInteraction = function({canvas,pet,updateMousePassthrough,isPointOverPet,wakeUp,showSpeech,onClick,onDragStart,move,position}) {
  window.addEventListener('mousemove', (e) => {
    updateMousePassthrough(e.clientX, e.clientY);

    if (pet.pointerDownPos && !pet.dragging) {
      const dx = e.screenX - pet.dragStartScreenX;
      const dy = e.screenY - pet.dragStartScreenY;
      if (Math.hypot(dx, dy) > 5) {
        pet.dragging = true;
        onDragStart?.();
        pet.state = 'drag';
        pet.vx = 0;
        pet.vy = 0;
      }
    }

    if (pet.dragging) {
      move(pet.dragStartWinX + e.screenX - pet.dragStartScreenX, pet.dragStartWinY + e.screenY - pet.dragStartScreenY);
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (!isPointOverPet(e.clientX, e.clientY)) return;
    pet.lastInteractionAt = Date.now();
    wakeUp();
    pet.pointerDownPos = { x: e.clientX, y: e.clientY };
    pet.dragStartScreenX = e.screenX;
    pet.dragStartScreenY = e.screenY;
    pet.dragStartWinX = position().x;
    pet.dragStartWinY = position().y;
  });

  window.addEventListener('mouseup', (e) => {
    if (!pet.pointerDownPos) return;
    const wasDragging = pet.dragging;
    pet.pointerDownPos = null;
    pet.dragging = false;

    if (wasDragging) {
      pet.state = 'idle';
      pet.stateTimer = 1400;
      showSpeech('우와~ 여기 뷰가 좋네!', 2200);
    } else {
      onClick(); // 연타 방지는 상태기계의 250ms 보호 구간이 맡는다
    }
  });
};

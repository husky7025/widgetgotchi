// (agy) transfer v1 — 백업 및 복원 버튼
window.bindTransfer = (restored) => {
  for (const btn of document.querySelectorAll('[data-transfer]')) {
    btn.onclick = async () => {
      const original = btn.textContent;
      btn.disabled = true;
      try {
        const result = await window.widgetgotchi.transfer(btn.dataset.transfer);
        if (!result) return;
        if (result.growth) {
          restored(result);
        }
        btn.textContent = result.reason === 'other-app' ? '토큰고치 백업은 못 불러와요' : result.error ? '실패 · 파일 확인' : '완료 ✓';
      } finally {
        setTimeout(()=>{btn.textContent=original;btn.disabled=false;},1800);
      }
    };
  }
};

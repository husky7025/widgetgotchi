// (agy) note v1 — 포스트잇 화면. 내용은 textarea 의 value 로만 다룬다(HTML로 해석하지 않음).
(() => {
  const COLORS = ['yellow', 'pink', 'green', 'blue', 'purple'];
  const text = document.getElementById('text');
  const del = document.getElementById('del');
  let color = 'yellow';
  let confirmTimer = null;

  function paint(next) {
    color = next;
    document.body.classList.remove(...COLORS);
    document.body.classList.add(color);
  }

  text.addEventListener('input', () => window.tool.noteUpdate({ text: text.value }));
  document.getElementById('hide').onclick = () => window.tool.close();

  document.getElementById('color').addEventListener('click', async () => {
    const next = COLORS[(COLORS.indexOf(color) + 1) % COLORS.length];
    paint(next);
    await window.tool.noteUpdate({ color: next });
  });
  document.getElementById('new').addEventListener('click', () => window.tool.noteNew());

  // 내용이 있으면 한 번 더 눌러야 지워진다
  function resetDelete() {
    clearTimeout(confirmTimer);
    del.textContent = '✕';
    del.classList.remove('confirm');
  }
  del.addEventListener('click', async () => {
    if (!text.value.trim() || del.classList.contains('confirm')) {
      if (!await window.tool.noteDelete()) { resetDelete(); del.textContent = '삭제 실패'; }
      return;
    }
    del.textContent = '정말 지울까요?';
    del.classList.add('confirm');
    confirmTimer = setTimeout(resetDelete, 2500);
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') resetDelete(); });

  window.tool.noteGet().then((note) => {
    if (!note) return;
    paint(note.color);
    text.value = note.text;
    text.focus();
    text.setSelectionRange(text.value.length, text.value.length);
  });
})();

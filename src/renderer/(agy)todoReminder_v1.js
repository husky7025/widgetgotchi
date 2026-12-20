// (agy) todo reminder v1 — local time, one prompt per slot, no backlog.
(() => {
  const modes = ['auto','daily','30','60','120','off'];
  function due(mode, last, now) {
    if (mode === 'off') return false;
    const prev = new Date(last);
    if (!last || prev.toDateString() !== now.toDateString()) return true;
    const elapsed = now - prev;
    if (mode === 'daily' || elapsed < 15 * 60000) return false;
    if (mode !== 'auto') return elapsed >= Number(mode) * 60000;
    const slot = d => [600,840,990].filter(m => m <= d.getHours()*60+d.getMinutes()).length;
    return slot(now) > slot(prev);
  }
  function prompt(tasks, previous, now) {
    const pending = tasks.filter(t => !t.done);
    if (!pending.length) return null;
    const index = pending.findIndex(t => t.id === previous);
    const task = pending[(index+1)%pending.length];
    const chars = Array.from(task.text.trim().replace(/\s+/g,' '));
    const title = chars.slice(0,28).join('') + (chars.length>28?'…':'');
    const minute = now.getHours()*60+now.getMinutes();
    const count = pending.length+'개';
    const line = minute>=990 ? '남은 '+count+'는 내일로 넘겨둘게요.' :
      minute<600 ? '선생님, 오늘 할 일이 '+count+' 있어요!' :
      minute<720 ? '오전에 하나 해볼까요? 남은 일 '+count :
      '오후에도 힘내요! 남은 일 '+count;
    return {id:task.id, text:line+'\n「'+title+'」\n할 일 보기 ›'};
  }
  const api = {modes,due,prompt};
  if (typeof module !== 'undefined') module.exports = api;
  else window.TodoReminder = api;
})();

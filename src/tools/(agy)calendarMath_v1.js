// (agy) calendarMath v1 — 월간 격자와 날짜 키 계산 (브라우저·Node 공용, 일요일 시작)
(() => {
  const pad = (n) => String(n).padStart(2, '0');
  const key = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`; // m은 1~12
  const keyOf = (date) => key(date.getFullYear(), date.getMonth() + 1, date.getDate());

  function isValidKey(text) {
    if (typeof text !== 'string') return false;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (!m) return false;
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const date = new Date(y, mo - 1, d);
    return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d;
  }

  // 6주 × 7일. 앞뒤 달 날짜는 inMonth:false
  function monthGrid(year, month, holidayName = () => null) {
    const first = new Date(year, month - 1, 1);
    const start = new Date(year, month - 1, 1 - first.getDay());
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const k = keyOf(date);
      cells.push({
        key: k,
        day: date.getDate(),
        weekday: date.getDay(),
        inMonth: date.getMonth() === month - 1,
        holiday: holidayName(k),
      });
    }
    return cells;
  }

  function shiftMonth(year, month, delta) {
    const d = new Date(year, month - 1 + delta, 1);
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  }

  const api = { key, keyOf, isValidKey, monthGrid, shiftMonth };
  if (typeof window !== 'undefined') window.CalendarMath = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

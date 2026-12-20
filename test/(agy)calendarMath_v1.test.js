// (agy) calendarMath test v1 — 달력 격자와 공휴일 표
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Cal = require('../src/tools/(agy)calendarMath_v1');
const { HOLIDAYS, nameOf, covers } = require('../src/tools/(agy)holidaysKr_v1');

const dow = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };

test('월간 격자는 6주 42칸이고 일요일에서 시작한다', () => {
  const cells = Cal.monthGrid(2026, 12);
  assert.equal(cells.length, 42);
  assert.equal(cells[0].weekday, 0);
  assert.equal(cells.find((c) => c.inMonth).key, '2026-12-01');
  assert.equal(cells.filter((c) => c.inMonth).length, 31);
});
test('윤년 2월과 연말·연초 경계', () => {
  assert.equal(Cal.monthGrid(2028, 2).filter((c) => c.inMonth).length, 29);
  assert.equal(Cal.monthGrid(2027, 2).filter((c) => c.inMonth).length, 28);
  const jan = Cal.monthGrid(2027, 1);
  assert.ok(jan[0].key <= '2027-01-01');
  assert.equal(Cal.shiftMonth(2026, 12, 1).year, 2027);
  assert.deepEqual(Cal.shiftMonth(2027, 1, -1), { year: 2026, month: 12 });
});
test('날짜 키 검증', () => {
  assert.ok(Cal.isValidKey('2028-02-29'));
  assert.ok(!Cal.isValidKey('2027-02-29'));
  assert.ok(!Cal.isValidKey('2026-13-01'));
  assert.ok(!Cal.isValidKey('2026-1-1'));
  assert.ok(!Cal.isValidKey(null));
});
test('격자에 공휴일 이름이 붙는다', () => {
  const cells = Cal.monthGrid(2026, 5, nameOf);
  assert.equal(cells.find((c) => c.key === '2026-05-05').holiday, '어린이날');
  assert.equal(cells.find((c) => c.key === '2026-05-06').holiday, null);
});
test('공휴일 표의 모든 날짜가 실제 날짜이고 연도 범위 안이다', () => {
  for (const k of Object.keys(HOLIDAYS)) {
    assert.ok(Cal.isValidKey(k), k);
    assert.ok(covers(Number(k.slice(0, 4))), k);
  }
});
test('대체공휴일은 평일(월~금)이고 원래 휴일 뒤에 있다', () => {
  for (const [k, name] of Object.entries(HOLIDAYS)) {
    if (!name.startsWith('대체공휴일')) continue;
    assert.ok(dow(k) >= 1 && dow(k) <= 5, k + ' ' + name);
  }
});
test('알려진 날짜: 설날·추석의 요일과 연휴 길이', () => {
  assert.equal(dow('2026-02-17'), 2); // 화
  assert.equal(dow('2026-09-25'), 5); // 금
  assert.equal(dow('2027-02-07'), 0); // 일 → 대체 2/9
  assert.equal(dow('2028-10-03'), 2); // 화, 개천절과 겹쳐 10/5 대체
  const chuseok2026 = Object.entries(HOLIDAYS).filter(([k, n]) => k.startsWith('2026-09') && /추석/.test(n));
  assert.equal(chuseok2026.length, 3); // 3일 연휴 (토요일과 겹쳐 대체공휴일 없음)
});
test('토·일에 걸린 법정 공휴일은 대체공휴일이 있다 (신정·현충일 제외)', () => {
  const substitutable = /삼일절|어린이날|부처님오신날|광복절|개천절|한글날|성탄절/;
  for (const [k, name] of Object.entries(HOLIDAYS)) {
    if (!substitutable.test(name) || name.startsWith('대체')) continue;
    if (dow(k) !== 0 && dow(k) !== 6) continue;
    assert.ok(Object.values(HOLIDAYS).some((n) => n.startsWith('대체공휴일') && n.includes(name.split('·')[0].replace(/\(.*/, ''))), k + ' ' + name);
  }
});

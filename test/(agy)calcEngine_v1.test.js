// (agy) calcEngine test v1
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { evaluate } = require('../src/tools/(agy)calcEngine_v1');

const v = (s) => { const r = evaluate(s); assert.ok(r.ok, s + ' → ' + r.message); return r.value; };

test('사칙연산과 우선순위', () => {
  assert.equal(v('1+2*3'), 7);
  assert.equal(v('(1+2)*3'), 9);
  assert.equal(v('10-4-3'), 3);
  assert.equal(v('2*3+4*5'), 26);
  assert.equal(v('8/2/2'), 2);
});
test('× ÷ − 기호도 받는다', () => assert.equal(v('6×7−2÷2'), 41));
test('부호와 연속 부호', () => {
  assert.equal(v('-3+5'), 2);
  assert.equal(v('2*-3'), -6);
  assert.equal(v('--4'), 4);
  assert.equal(v('+7'), 7);
});
test('부동소수점 찌꺼기를 정리한다', () => {
  assert.equal(v('0.1+0.2'), 0.3);
  assert.equal(evaluate('0.1+0.2').text, '0.3');
  assert.equal(v('1/3*3'), 1);
  assert.equal(v('.5+.5'), 1);
});
test('퍼센트: 단독이면 100으로 나누고, 덧셈·뺄셈에서는 앞 값의 비율', () => {
  assert.equal(v('50%'), 0.5);
  assert.equal(v('200+10%'), 220);
  assert.equal(v('200-25%'), 150);
  assert.equal(v('200*10%'), 20);
  assert.equal(v('(1+1)%'), 0.02);
});
test('0으로 나누기', () => {
  assert.equal(evaluate('5/0').error, 'div0');
  assert.equal(evaluate('1/(2-2)').error, 'div0');
  assert.equal(evaluate('5/0').message, '0으로 나눌 수 없어요');
});
test('잘못된 수식', () => {
  for (const bad of ['1+', '*3', '(1+2', '1+2)', '1..2', '1.2.3', 'abc', '1+a', '()', '2 3', '1++', '5%%%x']) {
    const r = evaluate(bad);
    assert.equal(r.ok, false, bad);
    assert.equal(r.error, 'syntax', bad);
  }
});
test('빈 입력과 너무 긴 수식', () => {
  assert.equal(evaluate('').error, 'empty');
  assert.equal(evaluate('   ').error, 'empty');
  assert.equal(evaluate('1+'.repeat(150) + '1').error, 'long');
});
test('아주 깊은 괄호도 멈추지 않고 오류로 처리한다', () => {
  assert.equal(evaluate('('.repeat(95) + '1' + ')'.repeat(95)).error, 'syntax');
  assert.equal(v('('.repeat(30) + '1' + ')'.repeat(30)), 1);
});
test('아주 큰 수는 지수 표기로 보여 준다', () => {
  assert.match(evaluate('1000000000000*1000000000').text, /e/);
});
test('코드 실행 시도는 문법 오류일 뿐이다', () => {
  for (const s of ['process.exit()', 'constructor', '1;2', '`1`', '1,2', '"x"', '__proto__']) assert.equal(evaluate(s).ok, false, s);
});
test('천 단위 쉼표 표기', () => assert.equal(evaluate('1234567*1').text, '1,234,567'));
test('13자리 이상 숫자도 정확하다', () => {
  assert.equal(evaluate('1234567890123+1').value, 1234567890124);
  assert.equal(evaluate('99999999999999+1').value, 100000000000000);
  assert.equal(evaluate('0.1+0.2').value, 0.3);
});

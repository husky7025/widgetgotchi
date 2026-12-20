// (agy) calcEngine v1 — eval 없이 직접 해석하는 계산기 수식 엔진 (브라우저·Node 공용)
// 문법: expr = term (('+'|'-') term)* ; term = unary (('*'|'/') unary)* ; unary = ('-'|'+') unary | postfix ; postfix = primary '%'* ; primary = number | '(' expr ')'
(() => {
  const MAX_LEN = 200;
  const MAX_DEPTH = 40;
  const MESSAGES = {
    empty: '',
    syntax: '수식을 확인해 주세요',
    div0: '0으로 나눌 수 없어요',
    range: '숫자가 너무 커요',
    long: '수식이 너무 길어요',
  };

  class CalcError extends Error {
    constructor(code) {
      super(code);
      this.code = code;
    }
  }

  function tokenize(src) {
    const text = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
    const tokens = [];
    for (let i = 0; i < text.length; ) {
      const c = text[i];
      if (/\s/.test(c)) {
        i++; // 공백은 구분자일 뿐이라 "2 3"을 23으로 합치지 않는다
      } else if (/[0-9.]/.test(c)) {
        let j = i;
        while (j < text.length && /[0-9.]/.test(text[j])) j++;
        const raw = text.slice(i, j);
        if (!/^(\d+\.?\d*|\.\d+)$/.test(raw)) throw new CalcError('syntax');
        tokens.push({ t: 'num', v: Number(raw) });
        i = j;
      } else if ('+-*/()%'.includes(c)) {
        tokens.push({ t: c });
        i++;
      } else {
        throw new CalcError('syntax');
      }
    }
    return tokens;
  }

  function parse(tokens) {
    let pos = 0;
    const peek = () => tokens[pos]?.t;

    function expr(depth) {
      if (depth > MAX_DEPTH) throw new CalcError('syntax');
      let left = term(depth);
      while (peek() === '+' || peek() === '-') {
        const op = tokens[pos++].t;
        const right = term(depth);
        // 200 + 10% → 200 에 대한 10% (일반 계산기와 같은 동작)
        const rhs = right.pct ? (left.v * right.v) : right.v;
        left = { v: op === '+' ? left.v + rhs : left.v - rhs, pct: false };
      }
      return left;
    }

    function term(depth) {
      let left = unary(depth);
      while (peek() === '*' || peek() === '/') {
        const op = tokens[pos++].t;
        const right = unary(depth);
        if (op === '/' && right.v === 0) throw new CalcError('div0');
        left = { v: op === '*' ? left.v * right.v : left.v / right.v, pct: false };
      }
      return left;
    }

    function unary(depth) {
      if (peek() === '-') {
        pos++;
        const inner = unary(depth);
        return { v: -inner.v, pct: inner.pct };
      }
      if (peek() === '+') {
        pos++;
        return unary(depth);
      }
      return postfix(depth);
    }

    function postfix(depth) {
      let node = primary(depth);
      while (peek() === '%') {
        pos++;
        node = { v: node.v / 100, pct: true };
      }
      return node;
    }

    function primary(depth) {
      const tok = tokens[pos];
      if (!tok) throw new CalcError('syntax');
      if (tok.t === 'num') {
        pos++;
        return { v: tok.v, pct: false };
      }
      if (tok.t === '(') {
        pos++;
        const inner = expr(depth + 1);
        if (peek() !== ')') throw new CalcError('syntax');
        pos++;
        return { v: inner.v, pct: false };
      }
      throw new CalcError('syntax');
    }

    const result = expr(0);
    if (pos !== tokens.length) throw new CalcError('syntax');
    return result.v;
  }

  // 부동소수점 찌꺼기(0.1+0.2)를 15자리에서 정리한다
  function clean(value) {
    if (!Number.isFinite(value)) throw new CalcError('range');
    const rounded = Number(value.toPrecision(15));
    return Object.is(rounded, -0) ? 0 : rounded;
  }

  function evaluate(src) {
    const text = String(src ?? '');
    if (!text.trim()) return { ok: false, error: 'empty', message: MESSAGES.empty };
    if (text.length > MAX_LEN) return { ok: false, error: 'long', message: MESSAGES.long };
    try {
      const value = clean(parse(tokenize(text)));
      return { ok: true, value, text: format(value) };
    } catch (e) {
      const code = e instanceof CalcError ? e.code : 'syntax';
      return { ok: false, error: code, message: MESSAGES[code] };
    }
  }

  function format(value) {
    if (Math.abs(value) >= 1e15 || (value !== 0 && Math.abs(value) < 1e-9)) return value.toExponential().replace('e+', 'e');
    return value.toLocaleString('en-US', { maximumFractionDigits: 12, useGrouping: true });
  }

  const api = { evaluate, format, MAX_LEN };
  if (typeof window !== 'undefined') window.CalcEngine = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

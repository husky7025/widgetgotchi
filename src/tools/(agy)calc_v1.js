// (agy) calc v1 — 계산기 화면
(() => {
  const exprEl = document.getElementById('expr');
  const resultEl = document.getElementById('result');
  const historyEl = document.getElementById('history');
  const keysEl = document.getElementById('keys');
  const KEYS = [
    ['C', 'fn', 'clear'], ['⌫', 'fn', 'back'], ['%', 'fn', '%'], ['÷', 'op', '÷'],
    ['7'], ['8'], ['9'], ['×', 'op', '×'],
    ['4'], ['5'], ['6'], ['−', 'op', '−'],
    ['1'], ['2'], ['3'], ['+', 'op', '+'],
    ['(', 'fn'], [')', 'fn'], ['0'], ['.'],
  ];
  const OPERATORS = '+−×÷';
  let expr = '';
  let justEvaluated = false;
  const history = []; // 창이 열려 있는 동안만 기억한다

  function show() {
    exprEl.textContent = expr;
    const r = window.CalcEngine.evaluate(expr);
    resultEl.classList.toggle('error', false);
    if (r.ok) resultEl.textContent = r.text;
    else if (!expr) resultEl.textContent = '0';
    else resultEl.textContent = lastGood;
    if (r.ok) lastGood = r.text;
    if (!r.ok && r.error === 'div0') { resultEl.textContent = r.message; resultEl.classList.add('error'); }
  }
  let lastGood = '0';

  function press(value) {
    if (justEvaluated) {
      // 결과 뒤에 숫자를 누르면 새 계산, 연산자를 누르면 결과에 이어서 계산
      if (!OPERATORS.includes(value) && value !== '%') expr = '';
      justEvaluated = false;
    }
    if (expr.length >= window.CalcEngine.MAX_LEN - 1) return;
    // 연산자를 연달아 누르면 바꿔 넣는다
    if (OPERATORS.includes(value) && OPERATORS.includes(expr.slice(-1)) && !(value === '−' && expr.slice(-1) !== '−')) expr = expr.slice(0, -1);
    expr += value;
    show();
  }

  // 지수 표기(1e+21)는 계산식으로 다시 읽을 수 없어서 풀어 쓴다
  const plain = (v) => (/e/i.test(String(v)) ? v.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 }) : String(v));

  function equals() {
    const r = window.CalcEngine.evaluate(expr);
    if (!r.ok) {
      if (r.error !== 'empty') { resultEl.textContent = r.message; resultEl.classList.add('error'); }
      return;
    }
    history.unshift({ expr, text: r.text, value: r.value });
    history.length = Math.min(history.length, 10);
    renderHistory();
    exprEl.textContent = expr + ' =';
    resultEl.textContent = r.text;
    expr = plain(r.value);
    justEvaluated = true;
    lastGood = r.text;
  }

  function renderHistory() {
    historyEl.replaceChildren(...history.map((h) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${h.expr} = ${h.text}`;
      b.title = '눌러서 결과를 이어서 계산';
      b.addEventListener('click', () => { expr = plain(h.value); justEvaluated = false; show(); });
      return b;
    }));
  }

  function action(kind) {
    if (kind === 'clear') { expr = ''; justEvaluated = false; lastGood = '0'; show(); }
    else if (kind === 'back') { if (justEvaluated) { expr = ''; justEvaluated = false; } else expr = expr.slice(0, -1); show(); }
    else if (kind === '=') equals();
    else press(kind);
  }

  for (const [label, cls, value] of KEYS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (cls) b.classList.add(cls);
    b.dataset.key = value || label;
    b.setAttribute('aria-label', { '÷': '나누기', '×': '곱하기', '−': '빼기', '+': '더하기', '⌫': '지우기', C: '모두 지우기' }[label] || label);
    b.addEventListener('click', () => action(value || label));
    keysEl.append(b);
  }
  const eq = document.createElement('button');
  eq.type = 'button';
  eq.textContent = '=';
  eq.className = 'eq';
  eq.dataset.key = '=';
  eq.addEventListener('click', () => action('='));
  keysEl.append(eq);

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (/^[0-9.()%+]$/.test(k)) press(k);
    else if (k === '-') press('−');
    else if (k === '*') press('×');
    else if (k === '/') { e.preventDefault(); press('÷'); }
    else if (k === 'Enter' || k === '=') { e.preventDefault(); action('='); }
    else if (k === 'Backspace') action('back');
    else if (k === 'Escape' || k === 'Delete') action('clear');
    else return;
    e.preventDefault();
  });
  show();
})();

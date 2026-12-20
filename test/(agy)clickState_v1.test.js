// (agy) clickState test v1 — 상태 전이 표의 모든 칸
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { reduce, initial, GUARD_MS } = require('../src/renderer/(agy)clickState_v1');

const at = (mode, t = 1000) => ({ mode, at: t });
const run = (state, type, extra = {}) => reduce(state, { type, now: 5000, ...extra });

test('접힘에서 캐릭터를 한 번 누르면 원형 메뉴가 열리고 창이 포커스를 받는다', () => {
  const r = run(initial(), 'petClick');
  assert.equal(r.state.mode, 'radial');
  assert.deepEqual(r.effects, ['showRadial', 'focusWindow']);
});
test('원형 메뉴에서 누르면 육성, 육성에서 누르면 다시 원형 메뉴', () => {
  const b = run(at('radial'), 'petClick');
  assert.equal(b.state.mode, 'care');
  assert.deepEqual(b.effects, ['hideRadial', 'showCare']);
  const a = run(at('care'), 'petClick');
  assert.equal(a.state.mode, 'radial');
  assert.deepEqual(a.effects, ['hideCare', 'showRadial']);
});
test('밖 클릭·포커스 잃음·Esc는 어느 상태에서든 접는다', () => {
  assert.deepEqual(run(at('care'), 'outside').effects, ['hideCare']);
  assert.deepEqual(run(at('radial'), 'outside').effects, ['hideRadial']);
  assert.equal(run(at('radial'), 'outside').state.mode, 'collapsed');
  const done = run(initial(), 'outside');
  assert.equal(done.state.mode, 'collapsed');
  assert.deepEqual(done.effects, []);
});
test('항목을 고르면 접히고 id가 실행 효과로 나간다', () => {
  const r = run(at('radial'), 'select', { id: 'calc' });
  assert.equal(r.state.mode, 'collapsed');
  assert.deepEqual(r.effects, ['hideRadial', { select: 'calc' }]);
  assert.deepEqual(run(at('care'), 'select', { id: 'calc' }).effects, []);
});
test('트레이 클릭은 열려 있으면 접고 접혀 있으면 육성을 연다', () => {
  assert.equal(run(initial(), 'trayToggle').state.mode, 'care');
  assert.deepEqual(run(at('radial'), 'trayToggle').effects, ['hideRadial']);
  assert.equal(run(at('care'), 'trayToggle').state.mode, 'collapsed');
});
test('단축키는 바로 원형 메뉴를 연다', () => {
  assert.deepEqual(run(initial(), 'openRadial').effects, ['showRadial', 'focusWindow']);
  assert.deepEqual(run(at('care'), 'openRadial').effects, ['hideCare', 'showRadial', 'focusWindow']);
  assert.deepEqual(run(at('radial'), 'openRadial').effects, []);
});
test('전환 직후 250ms 안의 두 번째 클릭은 무시한다', () => {
  const s = at('care', 5000 - (GUARD_MS - 1));
  const r = run(s, 'petClick');
  assert.equal(r.state, s);
  assert.deepEqual(r.effects, []);
  assert.equal(run(at('care', 5000 - GUARD_MS), 'petClick').state.mode, 'radial');
});
test('알 수 없는 이벤트는 상태를 바꾸지 않는다', () => {
  const s = at('care');
  assert.equal(run(s, 'nope').state, s);
});
test('끌기를 시작하면 원형 메뉴만 접고 육성 창은 유지한다', () => {
  assert.deepEqual(run(at('radial'), 'dragStart').effects, ['hideRadial']);
  assert.equal(run(at('care'), 'dragStart').state.mode, 'care');
});

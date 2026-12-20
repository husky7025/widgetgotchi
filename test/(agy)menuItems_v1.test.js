// (agy) menuItems test v1 — 원형 메뉴 설정 검사
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sanitize, MENU_IDS } = require('../src/(agy)preferences_v1');

test('menuItems: 알려진 id 만, 중복 제거, 순서 유지', () => {
  assert.deepEqual(sanitize({ menuItems: ['timer', 'calc', 'timer', 'evil', 5, null, 'todo'] }).menuItems, ['timer', 'calc', 'todo']);
});
test('menuItems: 비었거나 모두 모르는 값이면 무시', () => {
  assert.equal('menuItems' in sanitize({ menuItems: [] }), false);
  assert.equal('menuItems' in sanitize({ menuItems: ['x', 'y'] }), false);
  assert.equal('menuItems' in sanitize({ menuItems: 'calc' }), false);
  assert.equal(MENU_IDS.length, 8);
});

test('메뉴 id 목록이 네 곳에서 같다 (트레이·설정·도구 창·원형 메뉴)', () => {
  const fs = require('fs');
  const { TOOL_IDS } = require('../src/(agy)tools_v1');
  const radial = fs.readFileSync(require('path').join(__dirname, '../src/renderer/(agy)radialMenu_v1.js'), 'utf8');
  const tray = fs.readFileSync(require('path').join(__dirname, '../src/(agy)tray_v1.js'), 'utf8');
  const radialIds = [...radial.matchAll(/\{ id: '(\w+)', icon/g)].map((m) => m[1]);
  const trayIds = [...tray.matchAll(/\['(\w+)','[^']+'\]/g)].map((m) => m[1]);
  assert.deepEqual(radialIds, MENU_IDS);
  assert.deepEqual(trayIds, MENU_IDS);
  assert.deepEqual([...TOOL_IDS].sort(), [...MENU_IDS].sort());
});
test('메뉴 항목 없는 예전 백업을 복원하면 기본 메뉴로 돌아간다', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../src/(agy)preferences_v1.js'), 'utf8');
  assert.ok(src.includes('if (!next.menuItems) next.menuItems = [...MENU_IDS]'));
});

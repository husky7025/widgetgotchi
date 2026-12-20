// 설정·성장 기록의 안전한 저장
const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readJson, writeJson } = require('../src/jsonStore');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tg-json-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const file = (name) => path.join(dir, name);
const backups = (name) => fs.readdirSync(dir).filter((n) => n.startsWith(`${name}.broken-`));

test('쓴 값을 그대로 읽고 임시 파일을 남기지 않는다', () => {
  assert.equal(writeJson(file('a.json'), { petName: '토큰냥', n: 1 }), true);
  assert.deepEqual(readJson(file('a.json')), { petName: '토큰냥', n: 1 });
  assert.ok(!fs.existsSync(file('a.json.tmp')));
});

test('없는 파일은 null 이고 백업을 만들지 않는다', () => {
  assert.equal(readJson(file('none.json')), null);
  assert.equal(backups('none.json').length, 0);
});

test('깨졌거나 객체가 아닌 파일은 원본을 복사해 둔다', () => {
  for (const [name, content] of [['cut.json', '{"budgets":{"cla'], ['null.json', 'null'], ['list.json', '[1]']]) {
    fs.writeFileSync(file(name), content);
    assert.equal(readJson(file(name)), null);
    assert.equal(fs.readFileSync(file(backups(name)[0]), 'utf8'), content);
  }
});

test('바꿔치기에 실패하면 이전 파일이 남는다', () => {
  writeJson(file('keep.json'), { v: 1 });
  const rename = fs.renameSync;
  fs.renameSync = () => {
    throw new Error('locked');
  };
  try {
    assert.equal(writeJson(file('keep.json'), { v: 2 }), false);
  } finally {
    fs.renameSync = rename;
  }
  assert.deepEqual(readJson(file('keep.json')), { v: 1 });
});

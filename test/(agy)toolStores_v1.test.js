// (agy) toolStores test v1 — 포스트잇·일정 저장소
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { NotesStore, sanitizeNote, sanitizePatch, COLORS, MAX_NOTES, MAX_TEXT, SIZE } = require('../src/tools/(agy)notesStore_v1');
const { CalendarStore, MAX_TITLE } = require('../src/tools/(agy)calendarStore_v1');

const temp = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-tools-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test('포스트잇: 만들기·고치기·지우기와 재시작 후 복원', (t) => {
  const file = path.join(temp(t), 'notes.json');
  const store = new NotesStore(file);
  const a = store.create({ x: 100, y: 120 });
  assert.match(a.id, /^n[0-9a-z]+$/);
  store.update(a.id, { text: '장보기: 우유', color: 'pink', x: 300, y: 310, w: 260, h: 200 });
  const b = store.create();
  assert.notEqual(a.id, b.id);
  const again = new NotesStore(file);
  assert.equal(again.list().length, 2);
  assert.deepEqual(again.get(a.id), { id: a.id, text: '장보기: 우유', color: 'pink', x: 300, y: 310, w: 260, h: 200 });
  assert.equal(again.remove(a.id), true);
  assert.equal(again.remove(a.id), false);
  assert.equal(new NotesStore(file).list().length, 1);
});
test('포스트잇: 렌더러가 보낸 값은 검사한다', () => {
  assert.deepEqual(sanitizePatch({ text: 'x'.repeat(MAX_TEXT + 50), color: 'red', id: 'n999', evil: 1, x: 1.5, y: 'a' }).text.length, MAX_TEXT);
  const p = sanitizePatch({ color: 'red', id: 'nxx', evil: 1, x: 1.5, y: 'a', w: 99999, h: 1 });
  assert.deepEqual(p, { w: SIZE.maxW, h: SIZE.minH });
  assert.deepEqual(sanitizePatch(null), {});
  assert.equal(sanitizeNote({ id: '../x' }), null);
  assert.equal(sanitizeNote({ id: 'n12345' }), null); // 6자 미만 거부
  assert.equal(sanitizeNote({ id: 'nabcdef' }).color, 'yellow');
});
test('포스트잇: 갯수 상한과 색 순환', (t) => {
  const store = new NotesStore(path.join(temp(t), 'n.json'));
  const first = Array.from({ length: COLORS.length }, () => store.create().color);
  assert.deepEqual(first, COLORS);
  for (let i = store.list().length; i < MAX_NOTES; i++) assert.ok(store.create());
  assert.equal(store.create(), null);
});
test('포스트잇: 복구 사본이 없으면 손상 원본을 보존하고 새 메모 생성을 차단한다', (t) => {
  const dir = temp(t), file = path.join(dir, 'notes.json');
  fs.writeFileSync(file, '{ not json');
  const store = new NotesStore(file);
  assert.deepEqual(store.list(), []);
  assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('notes.json.broken-')));
  assert.equal(store.create(), null);
  assert.equal(fs.readFileSync(file,'utf8'), '{ not json');
});
test('포스트잇: 파일 안의 이상한 항목은 버린다', (t) => {
  const file = path.join(temp(t), 'notes.json');
  fs.writeFileSync(file, JSON.stringify({ notes: [{ id: 'nabcdefg', text: 5 }, { id: 'nabcdefg', text: 'dup' }, null, 7, { id: 'bad id' }, { id: 'nzzzzzzz', text: 'ok', color: 'blue', x: 1, y: 2, w: 10, h: 10 }] }));
  const list = new NotesStore(file).list();
  assert.equal(list.length, 2);
  assert.equal(list[0].text, '');
  assert.equal(list[1].w, SIZE.minW);
});

test('일정: 추가·정렬·기간 조회·수정·삭제', (t) => {
  const file = path.join(temp(t), 'calendar.json');
  const store = new CalendarStore(file);
  const b = store.add({ date: '2026-12-25', title: '  성탄  파티 ', time: '18:30' }).event;
  const a = store.add({ date: '2026-12-25', title: '아침 운동', time: '07:00' }).event;
  store.add({ date: '2026-12-24', title: '전날' });
  store.add({ date: '2027-01-02', title: '내년' });
  assert.equal(b.title, '성탄 파티');
  assert.deepEqual(store.list('2026-12-01', '2026-12-31').map((e) => e.title), ['전날', '아침 운동', '성탄 파티']);
  assert.equal(store.list('2026-12-01', '2027-01-31').length, 4);
  assert.deepEqual(store.list('bad', '2026-12-31'), []);
  assert.equal(store.update(a.id, { title: '조깅', time: '06:30' }).event.title, '조깅');
  assert.equal(store.update('eNone0000', { title: 'x' }).error, 'missing');
  assert.equal(store.update(a.id, { title: '   ' }).error, 'invalid');
  assert.equal(new CalendarStore(file).list('2026-12-25', '2026-12-25')[0].title, '조깅');
  assert.equal(store.remove(b.id), true);
  assert.equal(store.remove(b.id), false);
});
test('일정: 잘못된 날짜·제목·시간은 거부하거나 정리한다', (t) => {
  const store = new CalendarStore(path.join(temp(t), 'c.json'));
  assert.equal(store.add({ date: '2027-02-29', title: 'x' }).error, 'invalid');
  assert.equal(store.add({ date: '2026-13-01', title: 'x' }).error, 'invalid');
  assert.equal(store.add({ date: '2026-12-01', title: '' }).error, 'invalid');
  assert.equal(store.add({ date: '2026-12-01' }).error, 'invalid');
  assert.equal(store.add(null).error, 'invalid');
  assert.equal(store.add({ date: '2026-12-01', title: 'a', time: '25:99' }).event.time, '');
  assert.equal(store.add({ date: '2026-12-01', title: 'b'.repeat(500) }).event.title.length, MAX_TITLE);
});

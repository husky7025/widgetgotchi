// 성장 규칙: 쓰담·간식으로 20일에 Lv.99
const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Growth, RULES, MAX_POINTS } = require('../src/growth');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tg-growth-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const file = (name) => path.join(dir, `${name}.json`);
const MINUTE = 60_000;
const at = (day, hour, minute = 0) => new Date(2026, 0, 1 + day, hour, minute).getTime();

// 8~18시에 10분마다 모두 눌러 본다. 인정된 결과를 돌려준다.
function careAllDay(growth, day) {
  const accepted = [];
  for (let m = 8 * 60; m <= 18 * 60; m += 10) {
    for (const kind of Object.keys(RULES)) {
      const result = growth.care(kind, at(day, 0, m));
      if (result.accepted) accepted.push(result);
    }
  }
  return accepted;
}

test('처음은 Lv.0 이고 쓰담·간식을 바로 할 수 있다', () => {
  const s = new Growth(file('new')).snapshot(at(0, 9));
  assert.equal(s.level, 0);
  assert.deepEqual(Object.keys(s.actions), ['pet', 'snack']);
  for (const action of Object.values(s.actions)) assert.ok(action.readyAt <= at(0, 9));
});

test('간격 안에 다시 하면 점수가 없고 남은 시간을 알려 준다', () => {
  const g = new Growth(file('gap'));
  assert.ok(g.care('pet', at(0, 9)).accepted);
  const early = g.care('pet', at(0, 9, 59));
  assert.equal(early.reason, 'wait');
  assert.equal(early.waitMs, MINUTE);
  assert.ok(g.care('pet', at(0, 10)).accepted);
  g.care('snack', at(0, 10));
  assert.equal(g.care('snack', at(0, 11, 59)).reason, 'wait');
  assert.ok(g.care('snack', at(0, 12)).accepted);
});

test('하루 쓰담 6번·간식 5번까지이고 다음 날 다시 된다', () => {
  for (const [kind, limit, hours] of [['pet', 6, 1], ['snack', 5, 2]]) {
    const g = new Growth(file(`limit-${kind}`));
    for (let i = 0; i < limit; i++) assert.ok(g.care(kind, at(0, 8 + i * hours)).accepted);
    const over = g.care(kind, at(0, 22));
    assert.equal(over.reason, 'limit');
    assert.equal(over.waitMs, at(1, 0) - at(0, 22));
    assert.ok(g.care(kind, at(1, 8)).accepted);
  }
});

test('19일에는 미완, 20일째에 Lv.99', () => {
  const g = new Growth(file('twenty'));
  assert.equal(careAllDay(g, 0).length, 11);
  for (let d = 1; d < 19; d++) careAllDay(g, d);
  assert.equal(g.snapshot(at(18, 19)).level, 94);
  careAllDay(g, 19);
  const s = g.snapshot(at(19, 19));
  assert.deepEqual([s.level, s.progress, s.toNext, s.points], [99, 100, 0, MAX_POINTS]);
  assert.equal(g.care('pet', at(30, 9)).levelUp, false);
});

test('모든 레벨을 한 단계씩 거치고 남은 횟수가 정확하다', () => {
  const g = new Growth(file('steps'));
  let level = 0;
  let remaining = g.snapshot(at(0, 0)).toNext;
  for (let d = 0; d < 20; d++) {
    for (const result of careAllDay(g, d)) {
      remaining--;
      const next = result.growth.level;
      assert.ok(next - level <= 1);
      assert.equal(result.levelUp, next > level);
      if (next > level) {
        assert.equal(remaining, 0);
        remaining = result.growth.toNext;
        level = next;
      }
    }
  }
  assert.equal(level, 99);
});

test('다시 켜도 점수와 대기 시간이 유지된다', () => {
  new Growth(file('keep')).care('snack', at(0, 9));
  const again = new Growth(file('keep'));
  assert.equal(again.snapshot(at(0, 9)).points, 1);
  assert.equal(again.care('snack', at(0, 10)).reason, 'wait');
});

test('시계를 되돌려도 막히지 않는다', () => {
  const g = new Growth(file('clock'));
  g.care('pet', at(0, 15));
  assert.ok(g.care('pet', at(0, 9)).accepted);
});

test('깨진 기록은 복사해 두고 새로 시작한다', () => {
  fs.writeFileSync(file('broken'), '{oops');
  assert.equal(new Growth(file('broken')).snapshot(at(0, 9)).level, 0);
  assert.ok(fs.readdirSync(dir).some((n) => n.startsWith('broken.json.broken-')));
});

test('물주기나 모르는 이름은 성장 돌봄이 아니다', () => {
  const g = new Growth(file('unknown'));
  for (const kind of ['water', 'cool', 'toString']) assert.throws(() => g.care(kind));
});

test('연속 출석 일수와 마일스톤을 센다', () => {
  const g = new Growth(file('streak'));
  assert.equal(g.care('pet', at(0, 9)).streakMilestone, 0);
  assert.equal(g.care('snack', at(0, 9)).growth.streak, 1); // 같은 날 여러 번은 1일
  assert.equal(g.care('pet', at(1, 9)).growth.streak, 2);
  const day3 = g.care('pet', at(2, 9));
  assert.equal(day3.growth.streak, 3);
  assert.equal(day3.streakMilestone, 3);
  // 다음 날 아침(아직 안 돌봄)에도 연속 기록은 유지되고 caredToday 만 false
  const nextMorning = g.snapshot(at(3, 8));
  assert.equal(nextMorning.streak, 3);
  assert.equal(nextMorning.caredToday, false);
  // 하루를 건너뛰면 0 으로 떨어지고, 다시 돌보면 1일(최고 기록은 유지)
  assert.equal(g.snapshot(at(4, 9)).streak, 0);
  const restarted = g.care('pet', at(4, 9));
  assert.equal(restarted.growth.streak, 1);
  assert.equal(restarted.growth.bestStreak, 3);
});

test('시계를 며칠 전으로 되돌려도 하루 한도를 다시 받지 못한다', () => {
  const g = new Growth(file('rewind-day'));
  for (let m = 8 * 60; m <= 20 * 60; m += 130) g.care('snack', at(9, 0, m));
  const used = g.snapshot(at(9, 21)).actions.snack.used;
  assert.equal(used, RULES.snack.dailyLimit);
  const back = g.care('snack', at(3, 12)); // 6일 전 시각
  assert.equal(back.accepted, false);
  assert.equal(back.reason, 'limit');
  const pts = g.snapshot(at(3, 12)).points;
  for (let m = 0; m < 600; m += 130) g.care('snack', at(2, 0, 600 + m));
  assert.equal(g.snapshot(at(2, 12)).points, pts);
});
test('시계를 되돌렸다 돌아와도 연속 출석이 깨지거나 늘지 않는다', () => {
  const g = new Growth(file('rewind-streak'));
  g.care('pet', at(8, 9));
  g.care('pet', at(9, 9));
  const s = g.snapshot(at(9, 10)).streak;
  g.care('pet', at(4, 9)); // 되돌린 시계
  assert.equal(g.snapshot(at(9, 11)).streak, s);
  assert.equal(g.care('pet', at(10, 9)).growth.streak, s + 1);
});
test('9일→10일은 숫자로 비교해 새 날로 인정된다', () => {
  const g = new Growth(file('daynum'));
  g.care('pet', new Date(2026, 8, 9, 9).getTime());
  const r = g.care('pet', new Date(2026, 8, 10, 11).getTime());
  assert.ok(r.accepted); // 10일은 9일보다 뒤라 새 날로 인정된다
});
test('월·연 경계', () => {
  const g = new Growth(file('boundary'));
  g.care('pet', new Date(2026, 8, 30, 9).getTime());
  assert.ok(g.care('pet', new Date(2026, 9, 1, 9).getTime()).accepted);
  g.care('pet', new Date(2026, 11, 31, 9).getTime());
  const r = g.care('pet', new Date(2027, 0, 1, 9).getTime());
  assert.ok(r.accepted);
  assert.equal(r.growth.streak, 2);
});
test('시계를 되돌린 동안에도 연속 출석·오늘 돌봄이 어긋나지 않는다', () => {
  const g = new Growth(file('rewind-view'));
  g.care('pet', at(8, 9));
  g.care('pet', at(9, 9));
  const snap = g.snapshot(at(4, 9));
  assert.equal(snap.streak, 2);
  assert.equal(snap.caredToday, true);
  assert.ok(g.game({ type: 'play', id: 'rps' }, at(4, 10)) !== undefined);
});
test('시계를 미래로 돌렸다 되돌리면 그 날짜까지 하루 한도가 이어진다(알려진 대가)', () => {
  const g = new Growth(file('future'));
  g.care('pet', at(30, 9));
  const back = at(2, 12);
  assert.equal(g.snapshot(back).actions.pet.used, 1); // 날짜는 미래에 고정되어 어제 몫이 이어진다
  assert.ok(g.care('pet', back).accepted);
  assert.equal(g.snapshot(back).actions.pet.used, 2);
});

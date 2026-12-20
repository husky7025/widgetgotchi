// 돌봄(쓰담·간식)으로 크는 성장 규칙과 저장. 물주기는 성장과 무관하다.
// 하루 돌봄을 모두 채우면 11점이고, 20일치(220점)를 모으면 Lv.99 가 된다.
// 돌봄 한 번으로는 많아야 1레벨 오른다.
const collection = require('./renderer/(agy)collection_v1');
const Training = require('./renderer/(agy)training_v1');
const Legacy = require('./renderer/(agy)legacy_v1');
const { readJson, writeJson } = require('./jsonStore');

const MAX_LEVEL = 99;
const FULL_GROWTH_DAYS = 20;
const MINUTE = 60 * 1000;
const STREAK_MILESTONES = new Set([3, 7, 14, 20, 30, 50, 100]);

const RULES = {
  pet: { dailyLimit: 6, gapMs: 60 * MINUTE },
  snack: { dailyLimit: 5, gapMs: 120 * MINUTE },
};

// 물주기는 쓰담·간식(1점)보다 적게 크고 코인·연속 출석은 없다. 하루 목표 11점에도 넣지 않는다.
const WATER = { dailyLimit: 4, gapMs: 60 * MINUTE, points: 0.5 };

const POINTS_PER_DAY = Object.values(RULES).reduce((sum, rule) => sum + rule.dailyLimit, 0);
const MAX_POINTS = POINTS_PER_DAY * FULL_GROWTH_DAYS;

function levelFor(points) {
  return Math.floor((points * MAX_LEVEL) / MAX_POINTS);
}

// 해당 레벨이 되는 데 필요한 최소 점수
function pointsFor(level) {
  return Math.ceil((level * MAX_POINTS) / MAX_LEVEL);
}

function dayKey(now) {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// 'Y-M-D'(0 채우지 않음) 날짜 키를 숫자로 바꿔 비교한다. 빈 값은 가장 옛날.
function dayNum(key) {
  const m = /^(\d+)-(\d+)-(\d+)$/.exec(key || '');
  return m ? Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]) : 0;
}
function dayNoon(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime();
}

function prevDayKey(now) {
  const d = new Date(now);
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function startOfNextDay(now) {
  const d = new Date(now);
  d.setHours(24, 0, 0, 0);
  return d.getTime();
}

function emptyState() {
  return {
    born: Date.now(),
    collection: collection.initial(),
    training: Training.initial({}),
    peakLevel: 0, // 지금까지 도달한 최고 레벨. 새로 키워도 줄지 않아 해금 장식이 남는다
    points: 0,
    day: '',
    used: { pet: 0, snack: 0, water: 0 },
    lastAt: { pet: 0, snack: 0, water: 0 },
    streak: 0,
    bestStreak: 0,
    lastCareDay: '',
    cond: { day: '', cares: 0, wins: 0, bonus: false }, // 오늘의 컨디션 재료
  };
}

function count(value, max = Number.MAX_SAFE_INTEGER) {
  return Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;
}

function cloneTraining(t) {
  return JSON.parse(JSON.stringify(t));
}

class Growth {
  constructor(filePath) {
    this.filePath = filePath;
    this.pending = [];
    this.achieved = [];
    this.state = emptyState();
    this._load();
  }

  _load() {
    const raw = readJson(this.filePath, v => Number.isFinite(v.points));
    this.needsInitialSave = !raw?.born;
    this.dirty = false;
    if (!raw) return;
    const state = emptyState();
    state.born = count(raw.born) || Date.now();
    state.collection = collection.initial(raw.collection);
    state.points = Number.isFinite(raw.points) ? Math.min(MAX_POINTS, Math.max(0, Math.floor(raw.points * 2) / 2)) : 0;
    state.day = String(raw.day || '');
    state.deskRewards = count(raw.deskRewards,10);
    state.streak = count(raw.streak);
    state.bestStreak = Math.max(state.streak, count(raw.bestStreak));
    state.lastCareDay = String(raw.lastCareDay || '');
    state.cond = { day: String(raw.cond?.day || ''), cares: count(raw.cond?.cares, 99), wins: count(raw.cond?.wins, 99), bonus: raw.cond?.bonus === true };
    // training 이 없으면 이전 버전 파일이다. 레벨에 맞춰 능력치를 나눠 준다.
    state.training = Training.initial(raw.training, levelFor(state.points));
    // 2세대 이상이면 전에 만렙을 보았다. 이전 버전에는 기록이 없어 여기서 복원한다.
    state.peakLevel = Math.max(count(raw.peakLevel, MAX_LEVEL), levelFor(state.points), state.training.generation > 1 ? MAX_LEVEL : 0);
    for (const kind of Object.keys(RULES)) {
      state.used[kind] = count(raw.used?.[kind]);
      state.lastAt[kind] = count(raw.lastAt?.[kind]);
    }
    state.used.water = count(raw.used?.water);
    state.lastAt.water = count(raw.lastAt?.water);
    this.state = state;
  }

  game(action, now = Date.now()) {
    this._rollDay(now);
    const condition = { ...this.state.cond };
    const before = this.state.collection;
    const beforeTraining = this.state.training;
    const next = collection.initial(before);
    let result = collection.change(next,action);
    if (result.ok) {
      this.state.collection = next;
      if (action.type === 'play') {
        const training = cloneTraining(beforeTraining);
        result.statGain = Training.game(training, action.id, result.win, this.state.day);
        this.state.training = training;
        if (result.win) this._noteCondition(now, 0, 1);
      }
      this._grant(now);
      if (!this._save()) {
        this.state.cond = condition;
        this.state.collection = before;
        this.state.training = beforeTraining;
        this.pending = [];
        this.achieved = [];
        result = {ok:false,saveFailed:true};
      }
    }
    return {...result,growth:this.snapshot(now)};
  }

  // Lv.99 엔딩 뒤의 선택. keep: 그대로 키운다. reset: 새 세대로 Lv.0 부터 다시 키운다.
  // 코인·옷·게임 기록·출석·엔딩 도감은 남는다.
  chooseEnding(choice, now = Date.now()) {
    this._rollDay(now);
    this._notePeak();
    const before = { training: this.state.training, points: this.state.points };
    const training = cloneTraining(before.training);
    let ok = false;
    if (choice === 'keep') ok = Training.keep(training);
    else if (choice === 'reset') ok = Training.reset(training);
    if (!ok) return { ok: false, growth: this.snapshot(now) };
    this.state.training = training;
    if (choice === 'reset') this.state.points = 0;
    if (!this._save()) {
      this.state.training = before.training;
      this.state.points = before.points;
      return { ok: false, saveFailed: true, growth: this.snapshot(now) };
    }
    return { ok: true, choice, growth: this.snapshot(now) };
  }

  _save() {
    // 저장에 실패해도 실행 중에는 계속 자란다
    this.dirty = !writeJson(this.filePath, this.state);
    return !this.dirty;
  }

  flush() {
    return !this.dirty || this._save();
  }

  rewardDesk(now = Date.now()) {
    this._rollDay(now);
    if (this.state.deskRewards >= 10) return false;
    this.state.deskRewards++;
    this.state.collection.coins++;
    if (this._save()) return true;
    this.state.deskRewards--;
    this.state.collection.coins--;
    return false;
  }

  _rollDay(now) {
    // 날짜는 앞으로만 간다. 시계를 어제로 돌려 하루치 돌봄을 다시 받는 것을 막는다.
    const today = dayNum(dayKey(now)) > dayNum(this.state.day) ? dayKey(now) : this.state.day;
    if (this.state.day !== today) {
      this.state.day = today;
      this.state.deskRewards = 0;
      this.state.collection.daily = [];
      this.state.used = { pet: 0, snack: 0, water: 0 };
      Training.newDay(this.state.training);
      this.state.cond = { day: today, cares: 0, wins: 0, bonus: false };
    }
    Training.judge(this.state.training, today);
  }

  // 만렙이 되면 이번 세대의 엔딩을 정한다. 이전 버전에서 이미 만렙인 펫도 여기서 정해진다.
  // 능력치·성격·게임 기록·엔딩이 조건을 채우면 보상 아이템을 영구히 준다. 새로 받은 것은 pending 에 두었다가 알려 준다.
  // 업적과 추억 기록도 여기서 함께 챙긴다.
  _grant(now = Date.now()) {
    const t = this.state.training, c = this.state.collection, today = this.state.day;
    let changed = false;
    const ids = collection.rewardIds({ stats: t.stats, personality: t.personality, scores: c.scores, endings: t.endings.map((e) => e.id) })
      .filter((id) => !c.owned.includes(id));
    if (ids.length) {
      c.owned.push(...ids);
      this.pending.push(...ids);
      for (const id of ids) Legacy.remember(c.memories, 'reward', id, today);
      changed = true;
    }
    const level = levelFor(this.state.points);
    for (const e of t.endings) changed = Legacy.remember(c.memories, 'ending', `${e.id}-g${e.generation}`, e.day || today) || changed;
    if (t.generation > 1) changed = Legacy.remember(c.memories, 'gen', t.generation, today) || changed;
    for (const mark of Legacy.LEVEL_MARKS) {
      if (Math.max(level, this.state.peakLevel) >= mark) changed = Legacy.remember(c.memories, 'level', `l${mark}g${t.generation}`, today) || changed;
    }
    const have = c.achievements.map((a) => a.id);
    const fresh = Legacy.newlyEarned({ endings: t.endings.map((e) => e.id), generation: t.generation, bestStreak: this.state.bestStreak,
      peakLevel: Math.max(level, this.state.peakLevel), scores: c.scores, stats: t.stats }, have);
    for (const id of fresh) {
      c.achievements.push({ id, day: today });
      c.coins += Legacy.achievement(id).coins;
      Legacy.remember(c.memories, 'ach', id, today);
      this.achieved.push(id);
      changed = true;
    }
    return changed;
  }

  // 오늘의 컨디션 재료를 더하고, 처음 '최고'가 된 날에는 코인 1개를 준다.
  _noteCondition(now, cares, wins) {
    const cond = this.state.cond;
    cond.day = this.state.day;
    cond.cares = Math.min(99, cond.cares + cares);
    cond.wins = Math.min(99, cond.wins + wins);
    if (!cond.bonus && Legacy.conditionFor(cond).id === 'great') {
      cond.bonus = true;
      this.state.collection.coins += 1;
    }
  }

  _notePeak() {
    this.state.peakLevel = Math.max(this.state.peakLevel, levelFor(this.state.points));
  }

  _checkEnding(now) {
    if (this.state.points < MAX_POINTS || this.state.training.ending) return;
    Training.reachEnding(this.state.training, this.state.day);
    this._save();
  }

  // 점수를 받을 수 있는 시각 (지금 가능하면 now 이하)
  _readyAt(kind, now) {
    const rule = RULES[kind];
    if (this.state.used[kind] >= rule.dailyLimit) return startOfNextDay(dayNoon(this.state.day));
    const last = this.state.lastAt[kind];
    if (!last || last > now) return 0; // 시계를 되돌린 경우에도 막히지 않게 한다
    return last + rule.gapMs;
  }

  _waterReadyAt(now) {
    if (this.state.used.water >= WATER.dailyLimit) return startOfNextDay(dayNoon(this.state.day));
    const last = this.state.lastAt.water;
    if (!last || last > now) return 0;
    return last + WATER.gapMs;
  }

  // 물주기. 성장 게이지만 조금 채운다(과열 식힘은 main 이 따로 처리).
  water(now = Date.now()) {
    this._rollDay(now);
    const readyAt = this._waterReadyAt(now);
    if (readyAt > now) {
      const reason = this.state.used.water >= WATER.dailyLimit ? 'limit' : 'wait';
      return { kind: 'water', accepted: false, reason, waitMs: readyAt - now, levelUp: false, growth: this.snapshot(now) };
    }
    const before = levelFor(this.state.points);
    this.state.used.water += 1;
    this.state.lastAt.water = now;
    this.state.points = Math.min(MAX_POINTS, this.state.points + WATER.points);
    this._noteCondition(now, 1, 0);
    this._notePeak();
    this._save();
    const hadEnding = !!this.state.training.ending;
    const growth = this.snapshot(now);
    const ending = !hadEnding && growth.training.ending ? growth.training.ending : null;
    return { kind: 'water', accepted: true, reason: null, waitMs: 0, levelUp: growth.level > before, ending, growth };
  }

  _activeStreak(now) {
    const last = this.state.lastCareDay;
    if (!last || this.state.streak <= 0) return 0;
    return last === this.state.day || last === prevDayKey(dayNoon(this.state.day)) ? this.state.streak : 0;
  }

  snapshot(now = Date.now()) {
    this._rollDay(now);
    this._notePeak();
    this._checkEnding(now);
    if (this._grant(now)) this._save();
    const { points } = this.state;
    const level = levelFor(points);
    const actions = {};
    for (const [kind, rule] of Object.entries(RULES)) {
      actions[kind] = {
        used: Math.min(this.state.used[kind], rule.dailyLimit),
        limit: rule.dailyLimit,
        readyAt: this._readyAt(kind, now),
      };
    }
    return {
      level,
      peakLevel: this.state.peakLevel,
      collection: collection.initial(this.state.collection),
      birthday: now - this.state.born > 300*86400000 && dayKey(now).slice(5) === dayKey(this.state.born).slice(5),
      maxLevel: MAX_LEVEL,
      points,
      // 다음 레벨까지의 진행률
      progress: level >= MAX_LEVEL ? 100 : Math.floor(((points * MAX_LEVEL) % MAX_POINTS) / MAX_POINTS * 100),
      toNext: level >= MAX_LEVEL ? 0 : Math.ceil(pointsFor(level + 1) - points),
      water: { used: Math.min(this.state.used.water, WATER.dailyLimit), limit: WATER.dailyLimit, readyAt: this._waterReadyAt(now) },
      streak: this._activeStreak(now),
      bestStreak: this.state.bestStreak,
      caredToday: this.state.lastCareDay === this.state.day,
      rewards: this.pending.splice(0),
      achieved: this.achieved.splice(0),
      condition: { ...Legacy.conditionFor({ cares: this.state.cond.cares, wins: this.state.cond.wins, streak: this._activeStreak(now) }), bonus: this.state.cond.bonus },
      achievements: Legacy.ACHIEVEMENTS.map(({ id, icon, name, text, coins, title }) => {
        const got = this.state.collection.achievements.find((a) => a.id === id);
        return { id, icon, name, text, coins, title, done: !!got, day: got?.day || '' };
      }),
      training: Training.view(this.state.training),
      actions,
    };
  }

  // 돌봄 한 번. 때가 되었을 때만 점수를 준다.
  care(kind, now = Date.now()) {
    if (!Object.hasOwn(RULES, kind)) throw new Error(`unknown care: ${kind}`);
    this._rollDay(now);
    const readyAt = this._readyAt(kind, now);
    if (readyAt > now) {
      const reason = this.state.used[kind] >= RULES[kind].dailyLimit ? 'limit' : 'wait';
      return { kind, accepted: false, reason, waitMs: readyAt - now, levelUp: false, streakMilestone: 0, growth: this.snapshot(now) };
    }

    const before = levelFor(this.state.points);
    const today = this.state.day; // _rollDay 가 이미 앞으로만 가게 맞춰 두었다
    let streakMilestone = 0;
    if (dayNum(this.state.lastCareDay) < dayNum(today)) {
      this.state.streak = this.state.lastCareDay === prevDayKey(dayNoon(today)) ? this.state.streak + 1 : 1;
      this.state.lastCareDay = today;
      this.state.bestStreak = Math.max(this.state.bestStreak, this.state.streak);
      if (STREAK_MILESTONES.has(this.state.streak)) streakMilestone = this.state.streak;
    }

    this.state.collection.coins += 1;
    this.state.used[kind] += 1;
    this.state.lastAt[kind] = now;
    this.state.points = Math.min(MAX_POINTS, this.state.points + 1);
    this._notePeak();
    const statGain = Training.care(this.state.training, kind, today);
    this._noteCondition(now, 1, 0);
    this._grant(now);
    this._save();
    const hadEnding = !!this.state.training.ending;
    const growth = this.snapshot(now);
    const ending = !hadEnding && growth.training.ending ? growth.training.ending : null;
    return { kind, accepted: true, reason: null, waitMs: 0, levelUp: growth.level > before, streakMilestone, statGain, ending, growth };
  }
}

module.exports = { Growth, RULES, WATER, MAX_LEVEL, MAX_POINTS, FULL_GROWTH_DAYS, STREAK_MILESTONES };

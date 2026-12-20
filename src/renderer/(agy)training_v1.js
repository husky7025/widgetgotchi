// (agy) training v1
// 능력치·성격·엔딩을 계산하는 순수 모듈. 저장은 growth.js 가 맡는다.
// 능력치는 깎이지 않는다. 성격은 최근 7일 활동 비율로 하루 한 번 정한다.
(() => {
  const MAX_STAT = 100;
  const STATS = [
    { key: 'bond', icon: '💗', label: '친밀도' },
    { key: 'health', icon: '🍀', label: '건강' },
    { key: 'smart', icon: '🧠', label: '지능' },
    { key: 'talent', icon: '⚡', label: '재주' },
  ];
  const KEYS = STATS.map((s) => s.key);

  // 돌봄 한 번, 게임 종목별 하루 첫 승리(8점 이상)에 주는 능력치
  const CARE_GAIN = { pet: { bond: 1 }, snack: { health: 1 } };
  const GAME_GAIN = {
    run: { health: 3, talent: 2 },
    merge: { smart: 5 },
    block: { smart: 5 },
    fish: { bond: 2, talent: 3 },
    bubble: { talent: 5 },
  };

  const PERSONALITIES = {
    baby: { name: '아기', icon: '🍼', lines: ['응애~ 아직 뭐든 신기해!', '오늘은 뭐 하고 놀까?'] },
    bond: { name: '애교쟁이', icon: '💗', lines: ['오늘도 옆에 있어 줘서 좋아~', '쓰담쓰담 해 주면 힘이 나!', '헤헤, 같이 있으면 행복해 ♥'] },
    health: { name: '튼튼이', icon: '🍀', lines: ['기지개 쭉! 몸이 가벼워!', '간식 먹고 한 바퀴 뛰고 올까?', '물 한 잔 마시고 하자~'] },
    smart: { name: '학자', icon: '🧠', lines: ['이 작업, 거의 다 풀린 것 같아!', '오늘은 무엇을 배워 볼까?', '퍼즐 한 판으로 머리 좀 식히자 🧩'] },
    talent: { name: '장난꾸러기', icon: '⚡', lines: ['심심해~ 한 판 붙자!', '나 방금 공중제비 연습했어!', '오늘 최고 기록 깨러 갈래?'] },
    all: { name: '만능이', icon: '🌈', lines: ['뭐든지 같이 하면 즐거워!', '오늘은 골고루 해 보자~', '나 요즘 못 하는 게 없어!'] },
  };

  const ENDINGS = [
    { id: 'bond', icon: '💞', name: '평생 단짝', text: '매일 쓰다듬어 준 손길을 기억해요. 어디에 있든 당신 곁을 지키는 단짝이 되었어요.' },
    { id: 'health', icon: '🏔️', name: '씩씩한 모험가', text: '잘 먹고 잘 뛰어 튼튼하게 자랐어요. 이제 넓은 세상을 탐험하러 떠날 준비가 됐어요.' },
    { id: 'smart', icon: '🎓', name: 'AI 연구원', text: '퍼즐을 풀며 머리를 키웠어요. 이제는 당신의 AI 작업을 옆에서 함께 연구하는 동료예요.' },
    { id: 'talent', icon: '🎤', name: '무대 위 스타', text: '놀이마다 재주를 뽐내더니 바탕화면 최고의 스타가 되었어요. 앙코르!' },
    { id: 'all', icon: '🦸', name: '만능 히어로', text: '무엇이든 고루 해 낸 균형 잡힌 친구로 자랐어요. 어떤 일이 와도 든든해요.' },
    { id: 'legend', icon: '👑', name: '전설의 수호신', text: '모든 능력치를 끝까지 채웠어요. 오래오래 전해질 전설의 친구가 되었어요.' },
  ];

  const nat = (n, max = Number.MAX_SAFE_INTEGER) => (Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0);
  const zero = () => Object.fromEntries(KEYS.map((k) => [k, 0]));

  function initial(raw, level = 0) {
    const state = {
      version: 1,
      generation: 1,
      stats: zero(),
      days: [], // [{ day, bond, health, smart, talent }] 최근 7일
      personality: 'baby',
      judgedDay: '',
      ending: null, // 이번 세대에 본 엔딩 id
      endingDay: '',
      choice: '', // '' 고르기 전 · 'keep' 유지
      endings: [], // [{ id, generation, day }] 세대를 넘어 남는다
      dailyGames: [], // 오늘 능력치를 받은 종목
    };
    if (!raw || typeof raw !== 'object') {
      // 이전 버전에서 키운 펫은 레벨에 맞춰 능력치를 고르게 나눠 준다
      const seed = Math.min(MAX_STAT, Math.floor(nat(level) * 0.3));
      for (const k of KEYS) state.stats[k] = seed;
      return state;
    }
    state.generation = Math.max(1, nat(raw.generation));
    for (const k of KEYS) state.stats[k] = nat(raw.stats?.[k], MAX_STAT);
    if (Array.isArray(raw.days)) {
      state.days = raw.days
        .filter((d) => d && typeof d.day === 'string')
        .slice(-7)
        .map((d) => ({ day: d.day, ...Object.fromEntries(KEYS.map((k) => [k, nat(d[k])])) }));
    }
    state.personality = Object.hasOwn(PERSONALITIES, raw.personality) ? raw.personality : 'baby';
    state.judgedDay = String(raw.judgedDay || '');
    state.ending = ENDINGS.some((e) => e.id === raw.ending) ? raw.ending : null;
    state.endingDay = state.ending ? String(raw.endingDay || '') : '';
    state.choice = state.ending && raw.choice === 'keep' ? 'keep' : '';
    if (Array.isArray(raw.endings)) {
      const seen = new Set();
      for (const e of raw.endings) {
        if (!e || !ENDINGS.some((x) => x.id === e.id) || seen.has(e.id)) continue;
        seen.add(e.id);
        state.endings.push({ id: e.id, generation: Math.max(1, nat(e.generation)), day: String(e.day || '') });
      }
    }
    state.dailyGames = Array.isArray(raw.dailyGames) ? raw.dailyGames.filter((g) => Object.hasOwn(GAME_GAIN, g)) : [];
    return state;
  }

  function add(state, gain, day) {
    let entry = state.days[state.days.length - 1];
    if (!entry || entry.day !== day) {
      entry = { day, ...zero() };
      state.days.push(entry);
      if (state.days.length > 7) state.days.splice(0, state.days.length - 7);
    }
    const applied = {};
    for (const [k, v] of Object.entries(gain)) {
      entry[k] += v; // 성격은 능력치가 가득 차도 활동으로 정한다
      const before = state.stats[k];
      state.stats[k] = Math.min(MAX_STAT, before + v);
      if (state.stats[k] > before) applied[k] = state.stats[k] - before;
    }
    return applied;
  }

  function care(state, kind, day) {
    return CARE_GAIN[kind] ? add(state, CARE_GAIN[kind], day) : {};
  }

  // 종목별 하루 한 번, 승리했을 때만 준다. 점수에 비례하지 않는다.
  function game(state, id, win, day) {
    if (!win || !GAME_GAIN[id] || state.dailyGames.includes(id)) return {};
    state.dailyGames.push(id);
    return add(state, GAME_GAIN[id], day);
  }

  function newDay(state) {
    state.dailyGames = [];
  }

  // 최근 7일 중 오늘을 뺀 날들로 성격을 정한다. 하루 한 번만 다시 본다.
  function judge(state, today) {
    if (state.judgedDay === today) return state.personality;
    state.judgedDay = today;
    const sums = zero();
    for (const d of state.days) if (d.day !== today) for (const k of KEYS) sums[k] += d[k];
    const total = KEYS.reduce((n, k) => n + sums[k], 0);
    if (total < 10) return state.personality;
    const sorted = [...KEYS].sort((a, b) => sums[b] - sums[a]);
    const top = sorted[0];
    let next = sums[top] / total < 0.35 ? 'all' : top;
    // 지금 성격과 비슷하면 바꾸지 않는다
    const current = state.personality;
    if (next !== current && Object.hasOwn(sums, current) && sums[current] * 1.2 >= sums[top]) next = current;
    state.personality = next;
    return next;
  }

  function endingFor(stats) {
    const values = KEYS.map((k) => stats[k]);
    const max = Math.max(...values);
    const min = Math.min(...values);
    if (min >= MAX_STAT) return 'legend';
    if (max === 0 || min >= max * 0.75) return 'all';
    // 동점이면 STATS 순서가 앞선 쪽
    return KEYS.find((k) => stats[k] === max);
  }

  function reachEnding(state, day) {
    if (state.ending) return null;
    const id = endingFor(state.stats);
    state.ending = id;
    state.endingDay = day;
    state.choice = '';
    if (!state.endings.some((e) => e.id === id)) state.endings.push({ id, generation: state.generation, day });
    return id;
  }

  function keep(state) {
    if (!state.ending) return false;
    state.choice = 'keep';
    return true;
  }

  // 새 세대: 능력치·성격·엔딩을 비우고 엔딩 도감만 남긴다
  function reset(state) {
    if (!state.ending) return false;
    state.generation += 1;
    state.stats = zero();
    state.days = [];
    state.personality = 'baby';
    state.judgedDay = '';
    state.ending = null;
    state.endingDay = '';
    state.choice = '';
    state.dailyGames = [];
    return true;
  }

  function view(state) {
    const ending = ENDINGS.find((e) => e.id === state.ending) || null;
    return {
      generation: state.generation,
      stats: { ...state.stats },
      personality: state.personality,
      ending: ending && { ...ending, day: state.endingDay },
      choice: state.choice,
      endings: state.endings.map((e) => ({ ...e })),
    };
  }

  function lineFor(personality, rand = Math.random) {
    const lines = (PERSONALITIES[personality] || PERSONALITIES.baby).lines;
    return lines[Math.floor(rand() * lines.length)];
  }

  const api = {
    MAX_STAT, STATS, KEYS, CARE_GAIN, GAME_GAIN, PERSONALITIES, ENDINGS,
    initial, care, game, newDay, judge, endingFor, reachEnding, keep, reset, view, lineFor,
  };
  if (typeof window !== 'undefined') window.Training = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

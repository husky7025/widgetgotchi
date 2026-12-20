// (agy) legacy v1
// 세대 컬렉션: 업적·칭호, 오늘의 컨디션, 추억 기록을 계산하는 순수 모듈. 저장은 growth.js 가 맡는다.
(() => {
  // ctx = { endings: [id], generation, bestStreak, peakLevel, scores, stats }
  const ACHIEVEMENTS = [
    { id: 'first_ending', icon: '🎬', name: '첫 엔딩', text: '엔딩을 처음 봤어요', coins: 20, title: '첫 졸업생', ok: (c) => c.endings.length >= 1 },
    { id: 'three_endings', icon: '📚', name: '엔딩 세 가지', text: '서로 다른 엔딩 3종', coins: 30, title: '이야기꾼', ok: (c) => c.endings.length >= 3 },
    { id: 'all_endings', icon: '🏆', name: '엔딩 수집가', text: '엔딩 6종 모두', coins: 100, title: '엔딩 수집가', ok: (c) => c.endings.length >= 6 },
    { id: 'gen2', icon: '🌱', name: '새 출발', text: '2세대를 시작했어요', coins: 20, title: '새 출발', ok: (c) => c.generation >= 2 },
    { id: 'gen3', icon: '🌳', name: '대를 잇다', text: '3세대를 시작했어요', coins: 40, title: '대를 잇는 보호자', ok: (c) => c.generation >= 3 },
    { id: 'streak7', icon: '🔥', name: '일주일 연속', text: '7일 연속 돌봄', coins: 10, title: '꾸준한 보호자', ok: (c) => c.bestStreak >= 7 },
    { id: 'streak30', icon: '☀️', name: '한 달 연속', text: '30일 연속 돌봄', coins: 50, title: '한결같은 보호자', ok: (c) => c.bestStreak >= 30 },
    { id: 'games_all', icon: '🎮', name: '게임 마스터', text: '다섯 게임 모두 12점', coins: 30, title: '게임 마스터', ok: (c) => ['run', 'merge', 'fish', 'block', 'bubble'].every((k) => (c.scores?.[k] || 0) >= 12) },
    { id: 'stat_full', icon: '💯', name: '꽉 채운 하나', text: '능력치 하나를 100까지', coins: 20, title: '노력파', ok: (c) => Object.values(c.stats || {}).some((v) => v >= 100) },
    { id: 'max_level', icon: '⭐', name: '최종 진화', text: 'Lv.99에 도달', coins: 30, title: '최종 진화', ok: (c) => c.peakLevel >= 99 },
  ];
  const ACHIEVEMENT_IDS = ACHIEVEMENTS.map((a) => a.id);

  const LEVEL_MARKS = [25, 50, 75, 99];
  const MEMORY_KINDS = ['ending', 'gen', 'ach', 'reward', 'level'];
  const MAX_MEMORIES = 60;

  const CONDITIONS = [
    { id: 'bored', icon: '😴', name: '심심해요', line: '요즘 좀 심심해… 놀아 줄래?' },
    { id: 'normal', icon: '🙂', name: '보통', line: '' },
    { id: 'good', icon: '😊', name: '좋아요', line: '오늘 기분 좋아~ 계속 놀자!' },
    { id: 'great', icon: '🤩', name: '최고예요', line: '오늘 컨디션 최고야! 뭐든 할 수 있어!' },
  ];

  const nat = (n) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);

  // 오늘 돌봄 횟수, 게임 승리, 연속 출석으로 정한다. 점수는 돌봄 1점 + 승리 2점.
  function conditionFor({ cares = 0, wins = 0, streak = 0 } = {}) {
    const score = nat(cares) + nat(wins) * 2;
    let id = 'normal';
    if (score >= 6) id = 'great';
    else if (score >= 3) id = 'good';
    else if (score === 0 && !streak) id = 'bored';
    return { ...CONDITIONS.find((c) => c.id === id), score };
  }

  // 오늘 새로 달성한 업적 id 목록 (이미 받은 것은 제외)
  function newlyEarned(ctx, have = []) {
    const c = { endings: [], generation: 1, bestStreak: 0, peakLevel: 0, scores: {}, stats: {}, ...ctx };
    return ACHIEVEMENTS.filter((a) => !have.includes(a.id) && a.ok(c)).map((a) => a.id);
  }

  const achievement = (id) => ACHIEVEMENTS.find((a) => a.id === id);

  // 추억 한 줄. names 는 아이템·엔딩 이름을 찾는 함수들 { ending(id), item(id) }
  function memoryText(m, names = {}) {
    const ref = m.ref || '';
    switch (m.k) {
      case 'ending': return '엔딩 · ' + (names.ending?.(ref.split('-')[0]) || ref) + ' (' + (ref.split('-g')[1] || '1') + '세대)';
      case 'gen': return ref + '세대를 새로 시작했어요';
      case 'ach': return '업적 · ' + (achievement(ref)?.name || ref);
      case 'reward': return '새 아이템 · ' + (names.item?.(ref) || ref);
      case 'level': return 'Lv.' + (ref.match(/^l(\d+)/)?.[1] || '?') + ' 달성 (' + (ref.split('g')[1] || '1') + '세대)';
      default: return '';
    }
  }

  const DAY = /^\d{4}-\d{1,2}-\d{1,2}$/;
  const REF = /^[A-Za-z0-9_-]{1,24}$/;
  // 저장된 추억 목록 검증: 종류·날짜·ref 모양만 허용하고 같은 (종류, ref)는 한 번만
  function sanitizeMemories(raw) {
    const out = [], seen = new Set();
    if (!Array.isArray(raw)) return out;
    for (const m of raw) {
      if (!m || !MEMORY_KINDS.includes(m.k) || !REF.test(m.ref) || !DAY.test(m.day)) continue;
      const key = m.k + ':' + m.ref;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ k: m.k, ref: m.ref, day: m.day });
    }
    return out.slice(-MAX_MEMORIES);
  }

  // 추억 하나를 더한다(중복이면 false). 오래된 것부터 밀려난다.
  function remember(list, k, ref, day) {
    if (list.some((m) => m.k === k && m.ref === String(ref))) return false;
    list.push({ k, ref: String(ref), day });
    if (list.length > MAX_MEMORIES) list.splice(0, list.length - MAX_MEMORIES);
    return true;
  }

  const api = { ACHIEVEMENTS, ACHIEVEMENT_IDS, LEVEL_MARKS, MEMORY_KINDS, MAX_MEMORIES, CONDITIONS, conditionFor, newlyEarned, achievement, memoryText, sanitizeMemories, remember };
  if (typeof window !== 'undefined') window.Legacy = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

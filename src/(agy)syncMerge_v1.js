// (agy) syncMerge v1 — 여러 PC 동기화용 순수 병합 함수. 파일·네트워크·시간을 쓰지 않는다.
// 저장 파일 형식은 바꾸지 않는다. 대신 '마지막으로 동기화한 사본(base)'과 비교하는 3-way 병합을 쓴다.
//   base = 마지막 동기화 때의 문서, local = 이 PC의 지금 문서, remote = 서버의 문서.

// 키 순서가 달라도 같은 값이면 같게 본다
function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}
const same = (a, b) => stable(a) === stable(b);

// 'Y-M-D'(0 채우지 않아도 됨) 날짜 키를 숫자로. 빈 값은 가장 옛날.
function dayNum(key) {
  const m = /^(\d+)-(\d+)-(\d+)$/.exec(key || '');
  return m ? Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]) : 0;
}

// 값이 단순한 키-값 객체 병합. 이 PC에서 바꾼(또는 지운) 키는 local, 나머지는 서버 값을 쓴다.
// 지운 쪽과 고친 쪽이 부딪히면 고친 쪽을 남긴다. or 에 적은 키는 한쪽이라도 true 면 true(보상 받음 표시 등).
function mergeFields(base, local, remote, or = []) {
  const obj = (x) => (x && typeof x === 'object' ? x : {});
  const b = obj(base), l = obj(local), r = obj(remote);
  const out = {};
  for (const key of new Set([...Object.keys(r), ...Object.keys(l)])) {
    const has = (o) => Object.hasOwn(o, key);
    const changed = (o) => has(o) !== has(b) || (has(o) && !same(o[key], b[key]));
    const lc = changed(l), rc = changed(r);
    let pick;
    if (lc) pick = has(l) ? { v: l[key] } : rc && has(r) ? { v: r[key] } : null;
    else pick = has(r) ? { v: r[key] } : null;
    if (pick) out[key] = pick.v;
    if (or.includes(key) && (l[key] === true || r[key] === true)) out[key] = true;
  }
  return structuredClone(out);
}

// 항목 목록(id 가 있는 객체) 병합.
//  - 한쪽만 바꾸면 그쪽을 따른다. 둘 다 같은 항목을 바꾸면 필드 단위로 합치고 충돌한 필드는 이 PC(local)가 이긴다.
//  - 한쪽이 지우고 다른 쪽이 고쳤으면 고친 쪽을 남긴다(내용 손실보다 되살아남이 낫다).
//  - 순서: 서버 순서를 먼저, 이 PC에서만 새로 생긴 항목을 뒤에 붙인다.
function mergeList(base, local, remote, or = []) {
  const asMap = (list) => new Map((Array.isArray(list) ? list : []).filter((x) => x && typeof x.id === 'string').map((x) => [x.id, x]));
  const b = asMap(base), l = asMap(local), r = asMap(remote);
  const keep = (id) => {
    const inB = b.has(id), inL = l.has(id), inR = r.has(id);
    if (!inB) {
      if (inL && inR) return same(l.get(id), r.get(id)) ? l.get(id) : mergeFields(null, l.get(id), r.get(id), or);
      return inL ? l.get(id) : inR ? r.get(id) : null;
    }
    const localChanged = inL && !same(l.get(id), b.get(id));
    const remoteChanged = inR && !same(r.get(id), b.get(id));
    if (inL && inR) {
      if (localChanged && remoteChanged) return mergeFields(b.get(id), l.get(id), r.get(id), or);
      return localChanged ? l.get(id) : r.get(id);
    }
    if (inL) return localChanged ? l.get(id) : null; // 서버에서 지워졌다
    if (inR) return remoteChanged ? r.get(id) : null; // 이 PC에서 지웠다
    return null;
  };
  const out = [], done = new Set();
  for (const id of [...r.keys(), ...l.keys()]) {
    if (done.has(id)) continue;
    done.add(id);
    const item = keep(id);
    if (item) out.push(item);
  }
  return structuredClone(out);
}

// ---- 동기화 대상만 뽑기 / 되돌려 넣기 (PC에 묶인 값은 건드리지 않는다) ----

const SETTINGS_KEYS = ['character', 'petName', 'scale', 'roamMode', 'wardrobe', 'decorFit', 'menuItems', 'todoReminder',
  'autoHide', 'lowPower', 'shortcuts', 'breaks', 'footprints', 'house', 'rare', 'talk'];

function pickSettings(cfg) {
  const out = {};
  for (const key of SETTINGS_KEYS) if (cfg && cfg[key] !== undefined) out[key] = cfg[key];
  return out;
}

// merged 를 local 설정 위에 얹는다. sanitize 를 통과하지 못한 값(이 판이 모르는 캐릭터 등)은 local 값을 유지한다.
// 내 이미지(custom)는 이 PC에 파일이 없으면 가져오지 않는다.
function applySettings(local, merged, sanitize) {
  const base = local && typeof local === 'object' ? local : {};
  const clean = sanitize(pickSettings(merged));
  if (clean.character === 'custom' && !base.customImage) delete clean.character;
  return { ...base, ...clean };
}

function pickDesk(desk) {
  const d = desk || {};
  return { tasks: d.tasks || [], pins: d.pins || [], focusDay: d.focusDay || '', minutes: d.minutes || 0 };
}

// 집중 시간: 더 최근 날짜가 이긴다. 같은 날이면 두 PC가 따로 쓴 시간이므로 base 이후 늘어난 만큼을 더한다(하루 최대 1440분).
function mergeFocus(base, local, remote) {
  const ln = dayNum(local.focusDay), rn = dayNum(remote.focusDay);
  if (ln !== rn) return ln > rn ? { focusDay: local.focusDay, minutes: local.minutes } : { focusDay: remote.focusDay, minutes: remote.minutes };
  const bm = base.focusDay === local.focusDay ? base.minutes : 0;
  const sum = bm + Math.max(0, local.minutes - bm) + Math.max(0, remote.minutes - bm);
  return { focusDay: local.focusDay, minutes: Math.min(1440, Math.max(local.minutes, remote.minutes, sum)) };
}

// 할 일의 done·rewarded 는 한쪽이라도 보상을 받았으면 받은 것으로 둔다(같은 할 일로 코인을 두 번 받지 않게)
function mergeDesk(base, local, remote) {
  const b = pickDesk(base), l = pickDesk(local), r = pickDesk(remote);
  return {
    tasks: mergeList(b.tasks, l.tasks, r.tasks, ['rewarded']),
    pins: mergeList(b.pins, l.pins, r.pins),
    ...mergeFocus(b, l, r),
  };
}

// 이 PC의 desk 에 합친 결과를 얹는다. 파일·폴더 링크(links)는 PC 경로라 그대로 둔다.
function applyDesk(local, merged) {
  return { ...(local || {}), tasks: structuredClone(merged.tasks), pins: structuredClone(merged.pins), focusDay: merged.focusDay, minutes: merged.minutes };
}

function pickNotes(notes) {
  return (Array.isArray(notes) ? notes : []).map(({ id, text, color, hidden }) => ({ id, text, color, ...(hidden ? { hidden: true } : {}) }));
}

// 메모 위치·크기는 PC(모니터)마다 다르므로 이 PC에 있던 값을 지키고, 새 메모는 기본 위치로 둔다
function applyNotes(localNotes, mergedNotes) {
  const geo = new Map((Array.isArray(localNotes) ? localNotes : []).map((n) => [n.id, { x: n.x, y: n.y, w: n.w, h: n.h }]));
  return mergedNotes.map((n) => ({ ...n, ...(geo.get(n.id) || { x: null, y: null }) }));
}

function pickSites(sites) {
  return (Array.isArray(sites) ? sites : []).map(({ id, title, url }) => ({ id, title, url }));
}

// ---- 성장 ----
// 육성 상태(능력치·세대·장착 등)는 '더 진행된 쪽' 문서를 통째로 쓴다. 다만 되돌릴 수 없는 것은 따로 합친다.
//  - 코인: base 이후 두 PC가 번 만큼·쓴 만큼을 모두 반영한다(base + (local-base) + (remote-base)).
//  - 산 아이템·도감·업적은 합집합(한쪽 구매가 사라지지 않게).
//  - 하루 한도 표시(deskRewards·돌봄 횟수·게임 종류·컨디션 보너스)는 같은 날 사본끼리 큰 쪽/합집합이다.
//  - 알려진 한계: 동기화 전에 두 PC가 각각 하루 한도까지 코인을 벌면 코인은 둘 다 반영된다(하루 최대 'PC 수 × 한도').
//    또 오프라인에서 두 PC가 같은 코인으로 서로 다른 아이템을 사면 둘 다 갖는다. 서버 쪽 날짜·증가량 검사로 크게 막는다.

const progress = (g) => [g?.training?.generation || 1, g?.points || 0, g?.peakLevel || 0];
function moreAdvanced(a, b) {
  const pa = progress(a), pb = progress(b);
  for (let i = 0; i < pa.length; i++) if (pa[i] !== pb[i]) return pa[i] > pb[i];
  return false;
}
const union = (...lists) => [...new Set(lists.flatMap((x) => (Array.isArray(x) ? x : [])))];
const unionBy = (keyOf, ...lists) => {
  const seen = new Map();
  for (const item of lists.flatMap((x) => (Array.isArray(x) ? x : []))) if (!seen.has(keyOf(item))) seen.set(keyOf(item), item);
  return [...seen.values()];
};
const maxOf = (docs, pick) => Math.max(0, ...docs.map((d) => pick(d) || 0));

function mergeCollection(base, local, remote, winner, sameDay) {
  const c = structuredClone(winner.collection || {});
  const lc = local.collection || {}, rc = remote.collection || {}, bc = base?.collection;
  // 처음 연결(base 없음)이면 두 PC 중 적은 쪽을 base 로 보아 큰 쪽이 남게 한다
  const bcoins = bc ? bc.coins || 0 : Math.min(lc.coins || 0, rc.coins || 0);
  c.coins = Math.max(0, bcoins + ((lc.coins || 0) - bcoins) + ((rc.coins || 0) - bcoins));
  c.owned = union(lc.owned, rc.owned);
  c.seen = union(lc.seen, rc.seen);
  // Treat each slot and each favorite as an independent user choice.
  c.equipped = mergeFields(bc?.equipped, lc.equipped, rc.equipped);
  const old = new Set(bc?.favorites || []);
  const left = new Set(lc.favorites || []), right = new Set(rc.favorites || []);
  c.favorites = union(lc.favorites, rc.favorites).filter(id =>
    !old.has(id) || (left.has(id) && right.has(id)));
  c.achievements = unionBy((a) => a?.id, lc.achievements, rc.achievements);
  c.memories = unionBy((m) => stable(m), lc.memories, rc.memories);
  for (const key of new Set([...Object.keys(lc.scores || {}), ...Object.keys(rc.scores || {})])) {
    c.scores = { ...(c.scores || {}), [key]: Math.max(lc.scores?.[key] || 0, rc.scores?.[key] || 0) };
  }
  for (const key of ['plays', 'wins', 'snakeBest']) c[key] = Math.max(lc[key] || 0, rc[key] || 0);
  c.veteran = lc.veteran === true || rc.veteran === true;
  c.daily = union(...sameDay.map((g) => g.collection?.daily));
  return c;
}

function mergeTraining(local, remote, winner, sameDay) {
  const t = structuredClone(winner.training || {});
  // 엔딩 도감은 세대를 넘어 남는 기록이므로 합친다
  t.endings = unionBy((e) => `${e.id}:${e.generation}`, remote.training?.endings, local.training?.endings);
  // 오늘 능력치를 받은 게임 종목(하루 한 번씩)은 같은 날 사본의 합집합. 그날 사본이 없으면 비운다
  t.dailyGames = union(...sameDay.map((g) => g.training?.dailyGames));
  // 최근 7일 기록은 날짜별로 능력치마다 큰 값
  const days = new Map();
  for (const g of [remote, local]) {
    for (const d of g.training?.days || []) {
      const cur = days.get(d.day);
      days.set(d.day, cur ? Object.fromEntries(Object.keys({ ...cur, ...d }).map((k) => [k, k === 'day' ? d.day : Math.max(cur[k] || 0, d[k] || 0)])) : { ...d });
    }
  }
  if (days.size) t.days = [...days.values()].sort((a, b) => dayNum(a.day) - dayNum(b.day)).slice(-7);
  return t;
}

// base 는 마지막 동기화 때의 성장 문서(없으면 null). 돌려주는 loser 는 진 쪽 문서(스냅샷 보관용)이다.
function mergeGrowth(base, local, remote) {
  if (!remote) return { merged: structuredClone(local), loser: null };
  if (!local) return { merged: structuredClone(remote), loser: null };
  const winner = moreAdvanced(remote, local) ? remote : local;
  const loser = winner === local ? remote : local;
  const merged = structuredClone(winner);

  // 날짜는 앞으로만. 하루 단위 값은 그 날짜의 사본끼리만 합친다
  const day = dayNum(local.day) >= dayNum(remote.day) ? local.day : remote.day;
  merged.day = day;
  const sameDay = [local, remote].filter((g) => g.day === day);
  merged.deskRewards = maxOf(sameDay, (g) => g.deskRewards);
  merged.used = {};
  for (const kind of new Set(sameDay.flatMap((g) => Object.keys(g.used || {})))) merged.used[kind] = maxOf(sameDay, (g) => g.used?.[kind]);
  merged.lastAt = {};
  for (const kind of new Set([...Object.keys(local.lastAt || {}), ...Object.keys(remote.lastAt || {})])) {
    merged.lastAt[kind] = Math.max(local.lastAt?.[kind] || 0, remote.lastAt?.[kind] || 0);
  }
  merged.cond = {
    day,
    cares: maxOf(sameDay, (g) => g.cond?.cares),
    wins: maxOf(sameDay, (g) => g.cond?.wins),
    bonus: sameDay.some((g) => g.cond?.bonus === true), // 보너스 코인을 한 번 받았으면 다시 받지 못한다
  };
  merged.collection = mergeCollection(base, local, remote, winner, sameDay);
  if (winner.training) merged.training = mergeTraining(local, remote, winner, sameDay);

  // 연속 출석: 더 최근에 돌본 쪽. 최고 기록과 최고 레벨은 큰 값
  const careOwner = dayNum(local.lastCareDay) !== dayNum(remote.lastCareDay)
    ? (dayNum(local.lastCareDay) > dayNum(remote.lastCareDay) ? local : remote)
    : ((local.streak || 0) >= (remote.streak || 0) ? local : remote);
  merged.lastCareDay = careOwner.lastCareDay || '';
  merged.streak = careOwner.streak || 0;
  merged.bestStreak = Math.max(local.bestStreak || 0, remote.bestStreak || 0, merged.streak);
  merged.peakLevel = Math.max(local.peakLevel || 0, remote.peakLevel || 0);
  const borns = [local.born, remote.born].filter((n) => n > 0);
  if (borns.length) merged.born = Math.min(...borns);
  return { merged: structuredClone(merged), loser: same(local, remote) ? null : structuredClone(loser) };
}

// 서버가 알려 준 오늘(KST 'Y-M-D')보다 앞선 날짜를 올리면 시계 조작 의심으로 거부한다
function dayAheadOfServer(growth, serverToday) {
  return dayNum(growth?.day) > dayNum(serverToday);
}

module.exports = {
  stable, same, dayNum, mergeList, mergeFields,
  SETTINGS_KEYS, pickSettings, applySettings,
  pickDesk, mergeDesk, applyDesk, pickNotes, applyNotes, pickSites,
  mergeGrowth, dayAheadOfServer,
};

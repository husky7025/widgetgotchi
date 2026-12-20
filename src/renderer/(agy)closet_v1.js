// (agy) closet v1
// 도감(레벨 해금)과 옷가게(코인 구매)를 한 화면으로 합친 통합 옷장.
// 저장 형식은 그대로다: 도감은 config.wardrobe(슬롯→레벨번호), 옷가게는 growth.collection(owned/equipped).
// 위쪽 절반은 DOM 없이 계산만 하고, 아래쪽이 화면을 그린다.
(() => {
  const node = typeof window === 'undefined';
  const Collection = node ? require('./(agy)collection_v1') : window.Collection;
  const Evolution = node ? require('./evolution') : window.Evolution;

  // level: 도감 슬롯(config.wardrobe 키), shop: 옷가게 슬롯(collection.equipped 키)
  const GROUPS = [
    { key: 'head', label: '머리', level: 'hat', shop: 'cap' },
    { key: 'glasses', label: '안경', level: 'glasses' },
    { key: 'coat', label: '의상', shop: 'coat' },
    { key: 'neck', label: '목', level: 'neck' },
    { key: 'back', label: '등', level: 'back' },
    { key: 'prop', label: '소품', level: 'prop', shop: 'charm' },
    { key: 'ground', label: '바닥', level: 'ground' },
    { key: 'companion', label: '동행', level: 'companion' },
    { key: 'effect', label: '효과', level: 'effect' },
    { key: 'color', label: '몸색', level: 'color', look: true },
    { key: 'eyes', label: '눈', level: 'eyes', look: true },
    { key: 'cheek', label: '볼', level: 'cheek', look: true },
    { key: 'pattern', label: '무늬', level: 'pattern', look: true },
  ];
  const group = (key) => GROUPS.find((g) => g.key === key);

  // 희귀도는 모양일 뿐 능력치나 점수에는 영향이 없다
  const RARITY = [
    { key: 'common', label: '일반' },
    { key: 'rare', label: '고급' },
    { key: 'epic', label: '희귀' },
    { key: 'legend', label: '전설' },
  ];
  const rarityOf = (it) => {
    if (it.kind === 'level') return it.level <= 30 ? 0 : it.level <= 60 ? 1 : it.level <= 85 ? 2 : 3;
    if (it.reward) return it.reward.ending ? 3 : 2;
    return it.price >= 10 ? 1 : 0;
  };

  // 한 그룹의 모든 아이템 (도감 → 옷가게 순)
  function items(g, unlockedLevel, collection) {
    const list = [];
    if (g.level) {
      for (const step of Evolution.STEPS.filter((s) => s.slot === g.level)) {
        list.push({
          id: 'L' + step.level, kind: 'level', name: step.name, level: step.level, patch: { [g.level]: step.value },
          unlocked: step.level <= unlockedLevel,
        });
        list[list.length - 1].rarity = rarityOf(list[list.length - 1]);
      }
    }
    if (g.shop) {
      for (const it of Collection.items.filter((i) => i.slot === g.shop)) {
        list.push({
          id: 'S' + it.id, kind: 'shop', name: it.name, price: it.price, shopId: it.id, icon: it.icon,
          patch: { [g.shop]: it },
          unlocked: (!it.price && !it.reward) || !!collection?.owned?.includes(it.id),
          reward: it.reward || null,
        });
        list[list.length - 1].rarity = rarityOf(list[list.length - 1]);
      }
    }
    return list;
  }

  // 지금 입고 있는 것: 'L12' | 'S베레' | 'auto' | 'none'
  function current(g, wardrobe = {}, equipped = {}) {
    if (g.shop && equipped[g.shop]) return 'S' + equipped[g.shop];
    if (!g.level) return 'none';
    if (!Object.hasOwn(wardrobe, g.level)) return 'auto';
    return wardrobe[g.level] === null ? 'none' : 'L' + wardrobe[g.level];
  }

  // 고른 것(draft)을 저장 형식으로 바꾼다. shopActions 는 순서대로 실행한다.
  function plan(draft, wardrobe = {}, collection = {}) {
    const nextWardrobe = { ...wardrobe };
    const equipped = { ...(collection.equipped || {}) };
    const owned = collection.owned || [];
    const shopActions = [];
    let cost = 0, count = 0;
    for (const [key, pick] of Object.entries(draft || {})) {
      const g = group(key);
      if (!g || pick === undefined) continue;
      const clearShop = () => {
        if (g.shop && equipped[g.shop]) { shopActions.push({ type: 'remove', id: g.shop }); delete equipped[g.shop]; }
      };
      if (pick === 'auto' || pick === 'none') {
        count++;
        clearShop();
        if (g.level) { if (pick === 'auto') delete nextWardrobe[g.level]; else nextWardrobe[g.level] = null; }
      } else if (pick[0] === 'L') {
        if (!g.level) continue;
        count++;
        clearShop();
        nextWardrobe[g.level] = Number(pick.slice(1));
      } else if (pick[0] === 'S') {
        const id = pick.slice(1), it = Collection.item(id);
        if (!it || it.slot !== g.shop) continue;
        if (it.reward && !owned.includes(id)) continue; // 조건을 채워야 받는 아이템은 살 수 없다
        count++;
        const buy = !owned.includes(id);
        if (buy) cost += it.price;
        shopActions.push({ type: 'equip', id, buy });
        equipped[g.shop] = id;
      }
    }
    return { wardrobe: nextWardrobe, equipped, shopActions, cost, count };
  }

  // 미리보기용 합성(구매 여부와 관계없이 보여 준다)
  const preview = (draft, wardrobe, collection) => {
    const p = plan(draft, wardrobe, collection);
    return { wardrobe: p.wardrobe, equipped: p.equipped };
  };

  // 세트: 기존 아이템을 테마별로 묶었다. [종류, 값]에서 종류가 옷가게 슬롯(coat/cap/charm)이면 옷가게, 아니면 도감 슬롯.
  const SETS = [
    { id: 'magic', name: '마법학교', icon: '🔮', pieces: [['coat', 'wizard'], ['cap', 'mage'], ['prop', 'wand']] },
    { id: 'space', name: '우주 탐험대', icon: '🚀', pieces: [['coat', 'space'], ['cap', 'planet'], ['back', 'jetpack'], ['companion', 'ufo']] },
    { id: 'bakery', name: '달콤 베이커리', icon: '🥐', pieces: [['coat', 'chef'], ['cap', 'baker'], ['charm', 'cookie']] },
    { id: 'spring', name: '봄 소풍', icon: '🌸', pieces: [['coat', 'hanbok'], ['hat', 'flower'], ['ground', 'flowerbed'], ['effect', 'petals']] },
    { id: 'royal', name: '왕실 무도회', icon: '👑', pieces: [['coat', 'tux'], ['hat', 'crown'], ['neck', 'bowtie'], ['effect', 'glow']] },
    { id: 'sport', name: '민트 스포츠', icon: '🏅', pieces: [['coat', 'rugby'], ['cap', 'headband'], ['charm', 'flag']] },
  ];
  const SHOP_SLOTS = ['coat', 'cap', 'charm'];

  // 세트의 각 조각을 아이템과 부위로 풀어 준다. have: 지금 입을 수 있는지
  function setPieces(set, unlockedLevel, collection) {
    return set.pieces.map(([kind, value]) => {
      if (SHOP_SLOTS.includes(kind)) {
        const g = GROUPS.find((x) => x.shop === kind);
        const it = items(g, unlockedLevel, collection).find((i) => i.shopId === value);
        return { group: g.key, pick: it && 'S' + value, item: it, have: !!it?.unlocked };
      }
      const g = GROUPS.find((x) => x.level === kind);
      const step = Evolution.STEPS.find((st) => st.slot === kind && st.value === value);
      const it = step && items(g, unlockedLevel, collection).find((i) => i.id === 'L' + step.level);
      return { group: g.key, pick: it && it.id, item: it, have: !!it?.unlocked };
    });
  }

  // 세트에서 입을 수 있는 조각을 골라 draft 로 만든다
  function setDraft(set, unlockedLevel, collection) {
    const draft = {};
    for (const p of setPieces(set, unlockedLevel, collection)) if (p.have) draft[p.group] = p.pick;
    return draft;
  }

  // 지금 모습을 부위별 선택으로 적는다(프리셋 저장용). draft 가 있으면 그것이 우선한다.
  function snapshotPicks(wardrobe, collection, draft = {}) {
    const picks = {};
    for (const g of GROUPS) picks[g.key] = draft[g.key] ?? current(g, wardrobe, collection?.equipped || {});
    return picks;
  }

  // 저장된 코디에서 지금 입을 수 있는 것만 남긴다
  function presetDraft(preset, unlockedLevel, collection) {
    const draft = {};
    if (!preset) return draft;
    for (const [key, pick] of Object.entries(preset.picks)) {
      const g = group(key);
      if (!g) continue;
      if (pick === 'auto' || pick === 'none') { if (pick === 'none' || g.level) draft[key] = pick; continue; }
      if (items(g, unlockedLevel, collection).find((i) => i.id === pick)?.unlocked) draft[key] = pick;
    }
    return draft;
  }

  // 즐겨찾기를 부위 순서대로 모은다. 없어진 id 는 건너뛴다.
  function favoriteItems(unlockedLevel, collection) {
    const favs = collection?.favorites || [];
    const out = [];
    for (const g of GROUPS) {
      for (const it of items(g, unlockedLevel, collection)) if (favs.includes(it.id)) out.push({ group: g.key, item: it });
    }
    return out;
  }

  // 한 부위 안에서 즐겨찾기를 앞으로 (나머지 순서는 유지)
  const favoritesFirst = (list, favs = []) => [...list.filter((i) => favs.includes(i.id)), ...list.filter((i) => !favs.includes(i.id))];

  // 수집 현황: 크기·최종 진화는 성장이라 제외
  function progress(unlockedLevel, collection) {
    let have = 0, total = 0;
    for (const g of GROUPS) for (const it of items(g, unlockedLevel, collection)) { total++; if (it.unlocked) have++; }
    return { have, total };
  }

  const logic = { GROUPS, group, items, current, plan, preview, progress, RARITY, SETS, setPieces, setDraft, snapshotPicks, presetDraft, favoriteItems, favoritesFirst };
  if (node) { module.exports = logic; return; }

  // ---------- 화면 ----------
  const byId = (id) => document.getElementById(id);
  let ctx = null; // pet.js 가 넘겨 준다: { thumb(canvas, patch), apply(plan) }
  let active = 'head';
  let draft = {};
  let busy = false;
  let fitDraft = null; // 위치 맞추기 중인 보정값(저장 전). 패널을 닫으면 버린다.
  let fitAnchor = 'head';
  let fitStep = 1;
  let dragBase = null;
  let rerender = null; // 끌기가 끝나면 패널 숫자를 다시 그린다

  const make = (tag, text, cls = '') => {
    const n = document.createElement(tag);
    n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const button = (label, fn, cls = '') => {
    const n = make('button', label, 'px-btn ' + cls);
    n.onclick = fn;
    return n;
  };

  const fixedLook = (character) => !!window.Playmates?.data?.[character] || character === 'custom';

  function render(growth, config) {
    const root = byId('closet');
    if (!root || !growth) return;
    rerender = () => render(growth, config);
    const collection = growth.collection;
    const unlocked = Math.max(growth.level, growth.peakLevel || 0);
    const wardrobe = config.wardrobe || {};
    const blocked = (g) => g.look && fixedLook(config.character);
    const g = group(active) || GROUPS[0];
    const SPECIAL = ['sets', 'presets', 'favs', 'fit'];
    const special = SPECIAL.includes(active);
    const favs = collection.favorites || [];
    const old = root.querySelector('.shop-grid')?.scrollTop || 0;

    const seen = collection.seen || [];
    const freshIds = (key) => (SPECIAL.includes(key) ? [] : items(group(key), unlocked, collection)
      .filter((i) => i.reward && i.unlocked && !seen.includes(i.id)).map((i) => i.id));
    // 탭을 떠날 때 그 탭에서 본 새 아이템을 확인한 것으로 기록한다
    const leave = (next) => {
      const ids = freshIds(active);
      if (active === 'fit') { fitDraft = null; ctx?.refreshPreview?.(); }
      active = next;
      if (next === 'fit') fitDraft = { ...(config.decorFit?.[config.character] || {}) };
      if (ids.length) ctx?.act({ type: 'seen', ids });
      else render(growth, config);
    };

    const nav = make('div', '', 'shop-nav closet-nav');
    const specialNav = make('div', '', 'shop-nav closet-special');
    for (const x of [{ key: 'sets', label: '🎁 세트' }, { key: 'presets', label: '💾 코디' }, { key: 'favs', label: '★ 찜' }, { key: 'fit', label: '📐 위치' }, ...GROUPS]) {
      if (x.key === active) { /* 현재 탭 */ }
      const btn = button(x.label, () => { if (x.key !== active) leave(x.key); root.querySelector('.shop-grid')?.scrollTo?.(0, 0); });
      if (freshIds(x.key).length) btn.classList.add('fresh');
      btn.setAttribute('aria-pressed', active === x.key);
      btn.dataset.group = x.key;
      if (draft[x.key] !== undefined) btn.classList.add('changed');
      (SPECIAL.includes(x.key) ? specialNav : nav).append(btn);
    }

    const picked = draft[g.key] ?? current(g, wardrobe, collection.equipped);
    const grid = make('div', '', 'shop-grid');
    const list = special ? [] : favoritesFirst(items(g, unlocked, collection), favs);
    if (active === 'favs') renderFavs(grid, unlocked, collection, wardrobe, () => render(growth, config));
    if (active === 'fit') renderFit(grid, config, () => render(growth, config));
    if (active === 'sets') renderSets(grid, unlocked, collection, () => render(growth, config));
    if (active === 'presets') renderPresets(grid, wardrobe, unlocked, collection, () => render(growth, config));
    if (!special && blocked(g)) {
      grid.append(make('p', '이 친구는 몸색·눈·볼·무늬를 바꿀 수 없어요. 원본 그림은 그대로 보여 줘요.'));
    }
    for (const it of blocked(g) ? [] : list) {
      const tile = button('', () => { draft[g.key] = it.id; render(growth, config); }, 'shop-tile');
      tile.dataset.item = it.id;
      tile.dataset.rarity = RARITY[it.rarity].key;
      tile.setAttribute('aria-pressed', picked === it.id);
      const lockedReward = it.reward && !it.unlocked;
      if ((it.kind === 'level' && !it.unlocked) || lockedReward) { tile.disabled = true; tile.classList.add('locked'); }
      const canvas = make('canvas', '');
      canvas.width = 168; canvas.height = 150;
      ctx?.thumb(canvas, it.patch);
      const now = current(g, wardrobe, collection.equipped) === it.id;
      const status = now ? '✓ 착용 중' : it.kind === 'level' ? (it.unlocked ? '해금' : '🔒 Lv.' + it.level)
        : it.unlocked ? '보유' : lockedReward ? '🔒 ' + it.reward.text : '🪙 ' + it.price;
      tile.append(canvas, make('b', it.name), make('small', status), make('i', RARITY[it.rarity].label, 'rarity'));
      if (it.reward && it.unlocked && !seen.includes(it.id)) tile.append(make('em', 'NEW', 'new-badge'));
      grid.append(withStar(tile, it.id, favs));
    }

    const modes = make('div', '', 'closet-modes');
    if (!special) {
      if (g.level) {
        const auto = button('✨ 자동', () => { draft[g.key] = 'auto'; render(growth, config); });
        auto.setAttribute('aria-pressed', picked === 'auto');
        modes.append(auto);
      }
      const none = button('🚫 벗기', () => { draft[g.key] = 'none'; render(growth, config); });
      none.setAttribute('aria-pressed', picked === 'none');
      modes.append(none);
    }

    const p = plan(draft, wardrobe, collection);
    if (active === 'fit') { root.replaceChildren(specialNav, nav, grid); grid.scrollTop = 0; return; }
    const short = p.cost > collection.coins;
    const apply = button(p.count === 0 ? '아이템 선택' : short ? '🪙 ' + (p.cost - collection.coins) + ' 부족'
      : p.cost ? '🪙 ' + p.cost + ' 구매하고 입기' : p.count + '곳 입기', async () => {
      if (busy) return;
      busy = true;
      try { if (await ctx.apply(p)) draft = {}; } finally { busy = false; }
      render(growth, config);
    });
    apply.id = 'closet-apply';
    apply.disabled = p.count === 0 || short;
    const undo = button('되돌리기', () => { draft = {}; render(growth, config); });
    undo.id = 'closet-undo';
    undo.disabled = p.count === 0;
    const actions = make('div', '', 'shop-actions');
    actions.append(apply, undo);

    const { have, total } = progress(unlocked, collection);
    const note = make('p', p.count ? '미리보기 · ' + p.count + '곳 고르는 중 · 탭을 옮겨도 유지돼요.'
      : '수집 ' + have + ' / ' + total + ' · 눌러서 입어 보세요. 새로 키워도 해금한 장식은 남아요.');
    root.replaceChildren(specialNav, nav, note, modes, grid, actions);
    grid.scrollTop = old;
  }

  // 카드 모서리의 ★ (버튼 안에 버튼을 두지 않으려고 카드 옆에 겹쳐 둔다)
  function withStar(tile, id, favs) {
    const wrap = make('div', '', 'tile-wrap');
    const on = favs.includes(id);
    const star = make('button', on ? '★' : '☆', 'star' + (on ? ' on' : ''));
    star.setAttribute('aria-label', on ? '즐겨찾기 해제' : '즐겨찾기');
    star.setAttribute('aria-pressed', on);
    star.dataset.star = id;
    star.onclick = (e) => { e.stopPropagation(); ctx?.act({ type: 'favorite', id, on: !on }); };
    wrap.append(tile, star);
    return wrap;
  }

  // 즐겨찾기 탭: 부위와 상관없이 모아 보고, 누르면 그 부위 선택에 들어간다
  function renderFavs(grid, unlocked, collection, wardrobe, again) {
    const list = favoriteItems(unlocked, collection);
    const favs = collection.favorites || [];
    if (!list.length) { grid.append(make('p', '아이템 카드의 ☆를 누르면 여기에 모여요.', 'fav-empty')); return; }
    for (const { group: key, item: it } of list) {
      const picked = (draft[key] ?? current(group(key), wardrobe, collection.equipped)) === it.id;
      const lockedAny = !it.unlocked;
      const tile = button('', () => { draft[key] = it.id; again(); }, 'shop-tile');
      tile.dataset.item = it.id;
      tile.dataset.rarity = RARITY[it.rarity].key;
      tile.setAttribute('aria-pressed', picked);
      if (lockedAny) { tile.disabled = true; tile.classList.add('locked'); }
      const canvas = make('canvas', '');
      canvas.width = 168; canvas.height = 150;
      ctx?.thumb(canvas, it.patch);
      tile.append(canvas, make('b', it.name), make('small', lockedAny ? (it.reward ? '🔒 ' + it.reward.text : it.kind === 'level' ? '🔒 Lv.' + it.level : '🪙 ' + it.price) : '보유'));
      grid.append(withStar(tile, it.id, favs));
    }
  }

  // 위치 맞추기: 미리보기(위쪽 큰 그림)를 보면서 머리·얼굴·몸 기준점을 조금씩 옮긴다
  function renderFit(grid, config, again) {
    const D = window.DecorFit;
    const names = { head: '머리', face: '얼굴', body: '몸' };
    const fit = fitDraft || {};
    const e = { ...D.DEFAULT, ...(fit[fitAnchor] || {}) };
    const bump = (field, d) => { fitDraft = D.nudge(fitDraft || {}, fitAnchor, field, d); ctx?.refreshPreview?.(); again(); };
    const box = make('div', '', 'fit-panel');
    box.style.gridColumn = '1 / -1';
    const tabs = make('div', '', 'fit-anchors');
    for (const a of D.ANCHORS) {
      const b = button(names[a], () => { fitAnchor = a; again(); });
      b.setAttribute('aria-pressed', fitAnchor === a);
      b.dataset.anchor = a;
      tabs.append(b);
    }
    const pad = make('div', '', 'fit-pad');
    const mk = (label, field, d, id) => { const b = button(label, () => bump(field, d * fitStep)); b.dataset.fit = id; return b; };
    pad.append(make('span', ''), mk('▲', 'y', -1, 'up'), make('span', ''),
      mk('◀', 'x', -1, 'left'), make('span', e.x + ', ' + e.y, 'fit-val'), mk('▶', 'x', 1, 'right'),
      make('span', ''), mk('▼', 'y', 1, 'down'), make('span', ''));
    const size = make('div', '', 'fit-size');
    const minus = button('−', () => bump('s', -fitStep)); minus.dataset.fit = 'smaller';
    const plus = button('＋', () => bump('s', fitStep)); plus.dataset.fit = 'bigger';
    size.append(make('span', '크기 ' + e.s + '%'), minus, plus);
    const step = button(fitStep === 1 ? '1칸씩' : '5칸씩', () => { fitStep = fitStep === 1 ? 5 : 1; again(); });
    const reset = button('이 부위 초기화', () => { fitDraft = D.reset(fitDraft || {}, fitAnchor); ctx?.refreshPreview?.(); again(); });
    reset.dataset.fit = 'reset';
    const changed = JSON.stringify(D.fitFor(fitDraft)) !== JSON.stringify(D.fitFor(config.decorFit?.[config.character]));
    const save = button('저장', async () => { await ctx?.saveFit(D.fitFor(fitDraft)); fitDraft = { ...(D.fitFor(fitDraft)) }; again(); });
    save.id = 'fit-save'; save.disabled = !changed;
    const cancel = button('되돌리기', () => { fitDraft = { ...(config.decorFit?.[config.character] || {}) }; ctx?.refreshPreview?.(); again(); });
    cancel.id = 'fit-cancel'; cancel.disabled = !changed;
    const row = make('div', '', 'shop-actions'); row.append(save, cancel);
    const side = make('div', '', 'fit-side');
    side.append(size, step, reset);
    const main = make('div', '', 'fit-main');
    main.append(pad, side);
    box.append(make('p', '위쪽 미리보기를 보며 장식을 옮겨요. 저장하면 이 친구에게만 적용돼요.'), tabs, main, row);
    grid.append(box);
  }

  // 세트 탭: 세트별 조각 현황과 '세트 입기'
  function renderSets(grid, unlocked, collection, again) {
    for (const set of SETS) {
      const pieces = setPieces(set, unlocked, collection);
      const have = pieces.filter((p) => p.have).length;
      const card = make('div', '', 'set-card');
      card.dataset.set = set.id;
      const head = make('div', '', 'set-head');
      head.append(make('b', set.icon + ' ' + set.name), make('small', have + ' / ' + pieces.length));
      const row = make('div', '', 'set-pieces');
      for (const p of pieces) row.append(make('span', (p.item?.name || '?') + (p.have ? '' : ' 🔒'), p.have ? 'have' : 'lack'));
      const wear = button(have === pieces.length ? '세트 입기' : have ? '가진 것만 입기' : '조각 없음', () => {
        Object.assign(draft, setDraft(set, unlocked, collection));
        again();
      }, 'set-wear');
      wear.disabled = have === 0;
      card.append(head, row, wear);
      grid.append(card);
    }
  }

  // 코디 탭: 5칸에 지금 모습을 저장하고 불러온다
  function renderPresets(grid, wardrobe, unlocked, collection, again) {
    (collection.presets || []).forEach((pr, slot) => {
      const row = make('div', '', 'preset-row');
      row.dataset.slot = slot;
      row.append(make('b', (slot + 1) + '. ' + (pr ? pr.name : '비어 있음')));
      const save = button('저장', () => ctx?.act({ type: 'preset', slot, name: pr?.name || '코디' + (slot + 1),
        picks: snapshotPicks(wardrobe, collection, draft) }), 'preset-save');
      row.append(save);
      if (pr) {
        const load = button('입어 보기', () => { draft = presetDraft(pr, unlocked, collection); again(); }, 'preset-load');
        const del = button('삭제', () => ctx?.act({ type: 'preset-delete', slot }), 'preset-del');
        row.append(load, del);
      }
      grid.append(row);
    });
  }

  window.Closet = {
    ...logic,
    bind(handlers) { ctx = handlers; },
    render,
    // 아직 적용하지 않은 코디. 없으면 null.
    preview(wardrobe, collection) { return Object.keys(draft).length ? preview(draft, wardrobe, collection) : null; },
    reset() { draft = {}; fitDraft = null; if (active === 'fit') active = 'head'; },
    // 위치 맞추기 중 미리보기를 끄는 동작. start: 시작, to: 이동량(그림 좌표), end: 끝(패널 갱신)
    fitDrag(kind, dx = 0, dy = 0) {
      if (active !== 'fit' || !fitDraft) return false;
      if (kind === 'start') { dragBase = fitDraft; return true; }
      if (!dragBase) return false;
      if (kind === 'to') fitDraft = window.DecorFit.move(dragBase, fitAnchor, dx, dy);
      if (kind === 'end') { dragBase = null; rerender?.(); }
      return true;
    },
    // 위치 맞추기 중인 보정값(없으면 null)
    fitPreview() { return active === 'fit' && fitDraft ? fitDraft : null; },
  };
})();

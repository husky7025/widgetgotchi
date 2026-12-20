// (agy) syncAdapters v1 — 동기화 엔진이 이 PC의 저장소를 읽고 쓰는 통로. 쓸 때는 항상 각 저장소의 검사 함수를 거친다.
// 읽지 못하는 상태(저장 차단 등)이면 read() 가 null 을 돌려줘서 엔진이 그 종류를 건드리지 않는다.
const M = require('./(agy)syncMerge_v1');
const { writeJson, isBlocked } = require('./jsonStore');
const { clean: cleanDesk } = require('./tools/(agy)deskStore_v1');
const { sanitizeEvent, MAX_EVENTS } = require('./tools/(agy)calendarStore_v1');
const { normalizeUrl, MAX_ITEMS } = require('./tools/(agy)launcherStore_v1');

const byDateTime = (a, b) => (a.date + (a.time || '99:99')).localeCompare(b.date + (b.time || '99:99'));
const fail = (what) => { throw Error(what); };

function createAdapters({ edition = 'full', getConfig, applyConfig, sanitizeConfig, growth, tools, onGrowthApplied = () => {} }) {
  const settingsKind = `settings:${edition === 'public' ? 'public' : 'full'}`;
  return {
    [settingsKind]: {
      read: () => M.pickSettings(getConfig()),
      apply(merged) {
        const next = M.applySettings(getConfig(), merged, sanitizeConfig);
        const result = applyConfig(M.pickSettings(next)); // 저장·화면 갱신까지 기존 설정 저장 경로를 쓴다
        if (result?.saveFailed) fail('settings save');
      },
    },
    growth: {
      read: () => (isBlocked(growth.filePath) ? null : structuredClone(growth.state)),
      apply(merged) {
        if (!writeJson(growth.filePath, merged)) fail('growth save');
        growth._load(); // 읽으면서 다시 검사한다
        growth.pending = [];
        growth.achieved = [];
        onGrowthApplied(growth.snapshot());
      },
    },
    desk: {
      read: () => (tools.desk.store.invalid || isBlocked(tools.desk.store.filePath) ? null : M.pickDesk(structuredClone(tools.desk.store.data))),
      apply(merged) {
        const store = tools.desk.store;
        const data = cleanDesk(M.applyDesk(store.data, merged)); // 형식이 어긋나면 여기서 던진다
        if (!writeJson(store.filePath, data)) fail('desk save');
        store.data = data;
      },
    },
    calendar: {
      read: () => (isBlocked(tools.calendar.filePath) ? null : { events: tools.calendar.events.map((e) => ({ ...e })) }),
      apply(merged) {
        const seen = new Set();
        const events = [];
        for (const raw of merged.events || []) {
          const ev = sanitizeEvent(raw);
          if (ev && !seen.has(ev.id) && events.length < MAX_EVENTS) { seen.add(ev.id); events.push(ev); }
        }
        events.sort(byDateTime);
        if (!writeJson(tools.calendar.filePath, { version: 1, events })) fail('calendar save');
        tools.calendar.events = events;
      },
    },
    sites: {
      read: () => (isBlocked(tools.launcher.filePath) ? null : { sites: M.pickSites(tools.launcher.sites) }),
      apply(merged) {
        const launcher = tools.launcher;
        const taken = new Set(launcher.apps.map((a) => a.id));
        const sites = [];
        for (const s of merged.sites || []) {
          const url = normalizeUrl(s?.url);
          if (!url || typeof s.id !== 'string' || taken.has(s.id) || sites.length + launcher.apps.length >= MAX_ITEMS) continue;
          taken.add(s.id);
          sites.push({ id: s.id, title: String(s.title || '').replace(/\s+/g, ' ').trim().slice(0, 40) || url, url });
        }
        const previous = launcher.sites;
        launcher.sites = sites;
        if (!launcher.save()) { launcher.sites = previous; fail('sites save'); }
      },
    },
  };
}

module.exports = { createAdapters };

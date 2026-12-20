// (agy) syncEngine v1 — 로컬 저장소와 서버 문서를 맞추는 엔진. 파일·네트워크는 밖에서 받는다.
//   api      : (agy)syncClient_v1 의 createApi 결과
//   adapters : { [종류]: { read(): 문서|null, apply(문서): void } }  — 이 PC의 저장소와 이어 주는 쪽
//   state    : { load(): {rev,base,lastSync}, save(obj): boolean }  — 마지막 동기화 사본(base)과 서버 rev 보관
// 병합 규칙은 (agy)syncMerge_v1 (3-way: base / local / remote).
const M = require('./(agy)syncMerge_v1');

const MAX_RETRY = 3;

function dedupeByUrl(sites) {
  const seen = new Set();
  return sites.filter((s) => (seen.has(s.url) ? false : seen.add(s.url)));
}

function kindsFor(edition) {
  const settings = `settings:${edition === 'public' ? 'public' : 'full'}`;
  return {
    [settings]: {
      // 처음 연결하는 PC(base 없음)는 새로 깐 기본값일 수 있으므로, 충돌하는 설정은 클라우드 값을 따른다
      merge: (base, local, remote) => ({ merged: base ? M.mergeFields(base, local, remote) : M.mergeFields(null, remote, local) }),
    },
    growth: {
      merge: (base, local, remote) => M.mergeGrowth(base, local, remote),
    },
    desk: {
      merge: (base, local, remote) => ({ merged: M.mergeDesk(base, local, remote) }),
    },
    calendar: {
      merge: (base, local, remote) => ({ merged: { events: M.mergeList(base?.events, local?.events, remote?.events) } }),
    },
    sites: {
      // 두 PC의 기본 즐겨찾기(구글·네이버·유튜브)는 id 가 달라서 같은 주소가 겹치므로 주소 기준으로 한 번만 남긴다
      merge: (base, local, remote) => ({ merged: { sites: dedupeByUrl(M.mergeList(base?.sites, local?.sites, remote?.sites)) } }),
    },
  };
}

function createEngine({ api, state, adapters, edition = 'full', now = Date.now }) {
  const defs = kindsFor(edition);
  const kinds = Object.keys(defs).filter((k) => adapters[k]);
  let running = false;

  const snapshotState = () => {
    const s = state.load() || {};
    return { rev: s.rev || {}, base: s.base || {}, lastSync: s.lastSync || 0 };
  };

  // 서버와 마지막으로 맞춘 뒤 이 PC에서 바뀐 것이 있는가(가벼운 비교, 네트워크 없음)
  function dirty() {
    const { base } = snapshotState();
    return kinds.some((k) => {
      const local = adapters[k].read();
      return local && !M.same(local, base[k]);
    });
  }

  // mode: 'merge'(기본) · 'pull'(클라우드 내용으로 이 PC를 바꿈) · 'push'(이 PC 내용으로 클라우드를 바꿈)
  async function syncOnce({ mode = 'merge' } = {}) {
    if (running) return { ok: false, reason: 'busy' };
    running = true;
    const report = { ok: true, changed: [], uploaded: [], errors: {} };
    try {
      const all = await api.getAll();
      if (!all.ok) return { ok: false, reason: all.kind };
      const serverToday = all.data?.serverToday;
      const st = snapshotState();
      st.lastSync = st.lastSync || 0;
      const remoteDocs = all.data?.docs || {};
      // 종류 하나를 마칠 때마다 저장한다(종료 제한시간에 걸려도 사본이 낡지 않게)
      const persist = () => state.save({ rev: st.rev, base: st.base, lastSync: st.lastSync });

      for (const kind of kinds) {
        const adapter = adapters[kind];
        let local = adapter.read();
        if (!local) continue; // 읽지 못하는 상태(저장 차단 등)에서는 건드리지 않는다
        let remote = remoteDocs[kind] || null;
        const base = st.base[kind] ?? null;
        const limited = kind === 'sites' || kind === 'calendar'; // 개수 제한 때문에 일부를 못 받는 종류
        let snapshot;

        try {
          if (mode === 'pull') {
            if (remote) { if (!M.same(remote.body, local)) { adapter.apply(remote.body); report.changed.push(kind); } st.base[kind] = adapter.read(); st.rev[kind] = remote.rev; persist(); }
            continue;
          }
          if (kind === 'growth' && M.dayAheadOfServer(local, serverToday)) { report.errors[kind] = 'clock'; continue; }

          // 이미 같은 내용이면 합치지 않는다(합치면서 빈 필드가 채워져 불필요한 재저장이 생기는 것을 막는다)
          if (remote && M.same(local, remote.body)) { st.base[kind] = local; st.rev[kind] = remote.rev; persist(); continue; }

          let merged = local;
          if (mode === 'push') {
            if (remote) snapshot = remote.body; // 덮어쓰는 클라우드 내용은 사본으로 남긴다
          } else if (remote) {
            const out = defs[kind].merge(base, local, remote.body);
            merged = out.merged;
            if (out.loser) snapshot = out.loser;
          }
          if (!M.same(merged, local)) { adapter.apply(merged); report.changed.push(kind); }
          let final = adapter.read() || merged;
          // 이 PC에 다 넣지 못했으면(개수 제한) 올리지 않는다. 올리면 못 받은 항목이 다른 PC에서 지워진다
          if (limited && mode !== 'push' && remote && !M.same(final, merged)) { report.errors[kind] = 'limit'; continue; }

          if (remote && M.same(final, remote.body)) { st.base[kind] = final; st.rev[kind] = remote.rev; persist(); continue; }

          let rev = remote ? remote.rev : 0;
          for (let attempt = 0; ; attempt++) {
            const res = await api.put(kind, rev, final, snapshot);
            if (res.ok) { st.rev[kind] = res.data.rev; st.base[kind] = final; report.uploaded.push(kind); persist(); break; }
            if (res.kind !== 'conflict' || attempt >= MAX_RETRY) { report.errors[kind] = res.kind; break; }
            // 그 사이 다른 PC가 먼저 저장했다
            if (!Number.isInteger(res.data?.rev)) { report.errors[kind] = 'error'; break; }
            rev = res.data.rev;
            if (mode === 'push') { snapshot = res.data.body; continue; } // 올리기: 새 rev 로 같은 내용을 다시 올린다
            // 합치기: 새 서버 내용과 다시 합친다
            const again = defs[kind].merge(base, adapter.read() || final, res.data.body);
            if (again.loser) snapshot = again.loser;
            if (!M.same(again.merged, adapter.read())) { adapter.apply(again.merged); if (!report.changed.includes(kind)) report.changed.push(kind); }
            final = adapter.read() || again.merged;
          }
        } catch (error) {
          report.errors[kind] = 'apply'; // 한 종류가 실패해도 나머지는 계속한다. 내용은 로그에 남기지 않는다
        }
      }
      const hasError = Object.keys(report.errors).length > 0;
      const fatal = Object.values(report.errors).find((e) => ['unauthorized', 'blocked', 'offline'].includes(e));
      if (fatal) report.reason = fatal;
      report.ok = !hasError;
      if (!hasError) st.lastSync = now();
      persist();
      return report;
    } finally { running = false; }
  }

  return { syncOnce, dirty, kinds, isRunning: () => running, snapshotState };
}

module.exports = { createEngine, kindsFor };

// dist 폴더에서 최신 버전과 직전 버전(기본 2개)만 남기고 이전 포터블 실행파일을 삭제한다.
const fs = require('fs');
const path = require('path');

const EXE_PATTERN = /^WidgetGotchi-(?:Personal-)?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?-portable\.exe$/i;

function parseVersion(filename) {
  const match = EXE_PATTERN.exec(filename);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] || '',
  };
}

function compareVersionsDesc(a, b) {
  if (a.major !== b.major) return b.major - a.major;
  if (a.minor !== b.minor) return b.minor - a.minor;
  if (a.patch !== b.patch) return b.patch - a.patch;
  if (!a.prerelease && b.prerelease) return -1;
  if (a.prerelease && !b.prerelease) return 1;
  if (a.prerelease !== b.prerelease) {
    return b.prerelease.localeCompare(a.prerelease);
  }
  return (b.mtimeMs || 0) - (a.mtimeMs || 0);
}

function pruneDist(distDir, keepCount = 2) {
  if (!fs.existsSync(distDir)) {
    return { kept: [], deleted: [], failed: [] };
  }

  const entries = fs.readdirSync(distDir, { withFileTypes: true });
  const candidates = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const parsed = parseVersion(entry.name);
    if (!parsed) continue;
    const fullPath = path.join(distDir, entry.name);
    const stat = fs.statSync(fullPath);
    candidates.push({
      name: entry.name,
      fullPath,
      mtimeMs: stat.mtimeMs,
      ...parsed,
    });
  }

  candidates.sort(compareVersionsDesc);

  const kept = candidates.slice(0, keepCount).map((item) => item.name);
  const toDelete = candidates.slice(keepCount);
  const deleted = [];
  const failed = [];

  for (const item of toDelete) {
    try {
      fs.unlinkSync(item.fullPath);
      deleted.push(item.name);
    } catch (err) {
      failed.push({ name: item.name, error: err.message });
    }
  }

  return { kept, deleted, failed };
}

if (require.main === module) {
  const distDir = path.resolve(__dirname, '..', 'dist');
  const result = pruneDist(distDir, 2);
  console.log(`[prune-dist] Kept (${result.kept.length}): ${result.kept.join(', ') || 'none'}`);
  if (result.deleted.length > 0) {
    console.log(`[prune-dist] Deleted (${result.deleted.length}): ${result.deleted.join(', ')}`);
  } else {
    console.log('[prune-dist] No older executables to delete.');
  }
  if (result.failed.length > 0) {
    for (const f of result.failed) {
      console.error(`[prune-dist] Failed to delete ${f.name}: ${f.error}`);
    }
    process.exitCode = 1;
  }
}

module.exports = { parseVersion, compareVersionsDesc, pruneDist };

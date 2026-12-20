// 설정·성장 기록처럼 잃으면 안 되는 JSON 파일의 읽기·쓰기
const fs = require('fs');

const path = require('path');
const blocked = new Set();
const recovered = new Map();
const key = file => path.resolve(file);
const isBlocked = file => blocked.has(key(file));
const allowWrites = file => blocked.delete(key(file));

function parse(text, validate) {
  const value = JSON.parse(text);
  if (!value || typeof value !== 'object' || Array.isArray(value) || !validate(value)) throw Error('invalid data');
  return value;
}

// A busy or inaccessible file must never be replaced with defaults or an older copy.
function readJson(filePath, validate = () => true) {
  const file = key(filePath);
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') blocked.add(file);
    return null;
  }
  try {
    const data = parse(text, validate);
    allowWrites(file);
    return data;
  } catch {
    blocked.add(file);
    try {
      fs.copyFileSync(file, file + '.broken-' + Date.now(), fs.constants.COPYFILE_EXCL);
    } catch { return null; }
    for (let i = 1; i <= 3; i++) {
      try {
        const data = parse(fs.readFileSync(file + '.bak' + i, 'utf8'), validate);
        if (!writeOnce(file, data)) return null;
        recovered.set(file, i);
        allowWrites(file);
        return data;
      } catch { /* try the next older copy */ }
    }
    return null;
  }
}

// 임시 파일에 다 쓴 뒤 바꿔치기해, 쓰는 중에 꺼져도 이전 파일이 남게 한다
let onFailure = () => {};
function writeJson(filePath, value, backup = true, restoring = false) {
  if (isBlocked(filePath) && !restoring) return false;
  if (backup) {
    let text;
    try { text = fs.readFileSync(filePath, 'utf8'); }
    catch (error) {
      if (error.code !== 'ENOENT') { onFailure(filePath); return false; }
    }
    if (text !== undefined) try {
      const old = JSON.parse(text);
      if (old && typeof old === 'object' && !Array.isArray(old)) {
        for (let i = 3; i > 0; i--) {
          const from = i === 1 ? filePath : filePath + '.bak' + (i-1);
          if (fs.existsSync(from)) fs.copyFileSync(from, filePath + '.bak' + i);
        }
      }
    } catch { onFailure(filePath); return false; }
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    if (writeOnce(filePath, value)) return true;
  }
  onFailure(filePath);
  return false;
}
function writeOnce(filePath, value) {
  const temp = `${filePath}.tmp`;
  try {
    const fd = fs.openSync(temp, 'w');
    try {
      fs.writeFileSync(fd, JSON.stringify(value, null, 2), 'utf8');
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(temp, filePath);
    return true;
  } catch {
    try {
      fs.rmSync(temp, { force: true });
    } catch {
      // 임시 파일 정리에 실패해도 무시한다
    }
    return false;
  }
}

// Only the final replacement is synchronous. A newer edit, restore or explicit
// flush invalidates the pending snapshot before it can replace the live file.
async function writeDeferred(file, value, current) {
  if (isBlocked(file)) return false;
  let committed = false;
  const temp = file + '.' + require('crypto').randomUUID() + '.tmp';
  try {
    const text = JSON.stringify(value, null, 2);
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!current() || isBlocked(file)) return false;
      try {
        const handle = await fs.promises.open(temp, 'w');
        try {
          await handle.writeFile(text);
          await handle.sync();
        } finally { await handle.close(); }
        if (!current() || isBlocked(file)) return false;
        fs.renameSync(temp, file);
        committed = true;
        return true;
      } catch {
        if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 25));
      }
    }
    if (current()) onFailure(file);
    return false;
  } finally {
    if (!committed) await fs.promises.unlink(temp).catch(() => {});
  }
}

module.exports = { readJson, writeJson, writeDeferred, isBlocked, allowWrites, blocked, recovered, onFailure: fn => { onFailure = fn; } };

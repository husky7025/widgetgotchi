// 설정·성장 기록처럼 잃으면 안 되는 JSON 파일의 읽기·쓰기
const fs = require('fs');

// 읽을 수 없는 파일은 덮어쓰기 전에 따로 남기고 null 을 돌려준다
function readJson(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    const value = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('not an object');
    return value;
  } catch {
    try {
      fs.copyFileSync(filePath, `${filePath}.broken-${Date.now()}`);
    } catch {
      // 복사도 안 되면 할 수 있는 것이 없다
    }
    return null;
  }
}

// 임시 파일에 다 쓴 뒤 바꿔치기해, 쓰는 중에 꺼져도 이전 파일이 남게 한다
let onFailure = () => {};
function writeJson(filePath, value, backup = true) {
  if (backup && fs.existsSync(filePath)) {
    try {
      const old = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (old && typeof old === 'object' && !Array.isArray(old)) {
        for (let i = 3; i > 0; i--) {
          const from = i === 1 ? filePath : filePath + '.bak' + (i-1);
          if (fs.existsSync(from)) fs.copyFileSync(from, filePath + '.bak' + i);
        }
      }
    } catch { /* 손상된 파일은 정상 백업에 넣지 않는다 */ }
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    if (writeOnce(filePath, value)) return true;
    if (attempt < 2) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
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

module.exports = { readJson, writeJson, onFailure: fn => { onFailure = fn; } };

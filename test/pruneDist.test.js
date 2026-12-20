const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { pruneDist } = require('../build/prune-dist');

test('pruneDist keeps latest and previous semver executables and ignores other files', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'widgetgotchi-prune-'));
  try {
    const files = [
      'WidgetGotchi-1.0.0-portable.exe',
      'WidgetGotchi-1.1.2-portable.exe',
      'WidgetGotchi-1.1.10-portable.exe',
      'WidgetGotchi-1.1.9-portable.exe',
      'builder-debug.yml',
    ];
    for (const f of files) {
      fs.writeFileSync(path.join(tmpDir, f), 'stub');
    }

    const res = pruneDist(tmpDir, 2);
    assert.deepEqual(res.kept, [
      'WidgetGotchi-1.1.10-portable.exe',
      'WidgetGotchi-1.1.9-portable.exe',
    ]);
    assert.deepEqual(res.deleted, [
      'WidgetGotchi-1.1.2-portable.exe',
      'WidgetGotchi-1.0.0-portable.exe',
    ]);
    assert.deepEqual(res.failed, []);

    const remaining = fs.readdirSync(tmpDir).sort();
    assert.deepEqual(remaining, [
      'WidgetGotchi-1.1.10-portable.exe',
      'WidgetGotchi-1.1.9-portable.exe',
      'builder-debug.yml',
    ]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

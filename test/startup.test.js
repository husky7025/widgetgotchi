// 윈도우 시작 시 실행: 실제 윈도우 대신 같은 모양으로 동작하는 가짜 app 으로 검사한다
const { test } = require('node:test');
const assert = require('node:assert');
const { createStartup } = require('../src/startup');

const exe = 'C:\\Program Files\\x\\electron.exe';
const appDir = 'C:\\내 폴더\\AI 위젯';
const unquote = (s) => s.replace(/"/g, '');

function fakeApp() {
  const registry = new Map();
  return {
    isPackaged: false,
    registry,
    setLoginItemSettings({ name, openAtLogin, path, args }) {
      if (openAtLogin) registry.set(name, { name, path, args, enabled: true });
      else registry.delete(name);
    },
    getLoginItemSettings: () => ({
      openAtLogin: false, // 윈도우에서 이름을 지정하면 이 값은 믿을 수 없다
      launchItems: [...registry.values()].map((i) => ({ ...i, path: unquote(i.path), args: i.args.map(unquote) })),
    }),
  };
}

test('켜고 끌 수 있고, 두 경로를 따옴표로 감싸 등록한다', () => {
  const app = fakeApp();
  const startup = createStartup({ app, appDir, execPath: exe });
  assert.equal(startup.isOn(), false);
  assert.equal(startup.set(true), true);
  const item = app.registry.get('WidgetGotchi');
  assert.deepEqual([item.path, item.args], [`"${exe}"`, [`"${appDir}"`]]);
  assert.equal(startup.set(false), false);
  assert.equal(app.registry.size, 0);
});

test('폴더가 옮겨졌거나 작업 관리자에서 끄면 꺼짐으로 보인다', () => {
  const app = fakeApp();
  createStartup({ app, appDir, execPath: exe }).set(true);
  assert.equal(createStartup({ app, appDir: `${appDir} 새위치`, execPath: exe }).isOn(), false);
  app.registry.get('WidgetGotchi').enabled = false;
  assert.equal(createStartup({ app, appDir, execPath: exe }).isOn(), false);
});

test('포터블 배포판은 임시 실행 파일 대신 원본 exe 경로를 등록한다', () => {
  const app = fakeApp();
  app.isPackaged = true;
  const tempExe = 'C:\\Users\\me\\AppData\\Local\\Temp\\abc\\WidgetGotchi.exe';
  const portableExe = 'D:\\Apps\\WidgetGotchi-1.0.0-portable.exe';
  const startup = createStartup({ app, appDir, execPath: tempExe, portablePath: portableExe });
  assert.equal(startup.set(true), true);
  const item = app.registry.get('WidgetGotchi');
  assert.deepEqual([item.path, item.args], [`"${portableExe}"`, []]);
});

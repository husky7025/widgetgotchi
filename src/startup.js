// 윈도우 시작 시 실행. 켜짐 여부는 따로 저장하지 않고 윈도우에 등록된 상태를 그대로 읽는다.
// (현재 사용자의 시작 프로그램에만 등록하며 관리자 권한이 필요 없다)
const samePath = (a, b) => String(a).replace(/"/g, '').toLowerCase() === String(b).replace(/"/g, '').toLowerCase();

function createStartup({
  app,
  appDir,
  execPath = process.execPath,
  portablePath = process.env.PORTABLE_EXECUTABLE_FILE,
  name = 'WidgetGotchi',
}) {
  // 포터블 단일 실행파일은 임시 폴더로 풀려 실행되므로 원본 exe 경로를 등록한다.
  // 설치하지 않고 실행하는 개발 환경은 electron.exe 에 앱 폴더를 넘긴다.
  const targetPath = () => (app.isPackaged && portablePath ? portablePath : execPath);
  const options = () => ({ path: `"${targetPath()}"`, args: app.isPackaged ? [] : [`"${appDir}"`] });

  // 등록된 항목이 지금 이 위치의 앱을 실행하고, 작업 관리자에서 끄지 않았으면 켜짐이다.
  // (윈도우에서는 이름을 지정해 등록하면 openAtLogin 이 맞지 않아 목록으로 확인한다)
  function isOn() {
    const items = app.getLoginItemSettings(options()).launchItems || [];
    const expected = targetPath();
    return items.some(
      (item) =>
        item.name === name &&
        item.enabled &&
        samePath(item.path, expected) &&
        (app.isPackaged || samePath(item.args?.[0], appDir))
    );
  }

  function set(on) {
    app.setLoginItemSettings({ ...options(), name, openAtLogin: Boolean(on), enabled: Boolean(on) });
    return isOn();
  }

  return { isOn, set };
}

module.exports = { createStartup };

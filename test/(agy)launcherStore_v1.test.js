// (agy) launcherStore test v1
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { LauncherStore, normalizeUrl, isLaunchablePath, kakaoCandidates } = require('../src/tools/(agy)launcherStore_v1');

test('주소는 http/https 만, 속이는 형태는 거부', () => {
  assert.equal(normalizeUrl('naver.com'), 'https://naver.com/');
  assert.equal(normalizeUrl('http://a.kr/x?y=1'), 'http://a.kr/x?y=1');
  for (const bad of ['javascript:alert(1)', 'file:///c:/x', 'https://user:pw@a.com', 'ftp://a.com', 'abc', '', 'a b.com', null, ['a.com'], 'https://a.com/"x']) assert.equal(normalizeUrl(bad), null, String(bad));
});
test('실행 경로 검사: 드라이브 절대경로 .exe/.lnk 만', () => {
  const yes = () => true;
  assert.ok(isLaunchablePath('C:\\Windows\\notepad.exe', yes));
  assert.ok(isLaunchablePath('D:\\바로가기\\a.LNK', yes));
  for (const bad of ['\\\\server\\share\\a.exe', 'C:\\a.bat', 'C:\\a.exe.txt', 'notepad.exe', 'C:\\x\\..\\a.exe', 'C:\\폴더', 5, null]) assert.equal(isLaunchablePath(bad, yes), false, String(bad));
  assert.equal(isLaunchablePath('C:\\없는.exe', () => false), false);
});
test('저장소: 기본 즐겨찾기, 추가·삭제, 다시 읽기', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-l-'));
  const f = path.join(dir, 'launcher.json');
  const s = new LauncherStore(f, { exists: () => true });
  assert.equal(s.sites.length, 3);
  const r = s.addSite({ title: '  학교  ', url: 'school.kr' });
  assert.ok(r.ok);
  assert.deepEqual(s.addSite({ url: 'javascript:1' }), { error: 'bad-url' });
  assert.ok(s.addApp('C:\\Windows\\notepad.exe', '메모장').ok);
  assert.equal(s.addApp('C:\\Windows\\notepad.exe').error, 'duplicate');
  assert.equal(s.addApp('C:\\a.bat').error, 'bad-path');
  assert.ok(!JSON.stringify(s.view()).includes('notepad.exe')); // 경로는 화면에 안 보낸다
  const again = new LauncherStore(f, { exists: () => true });
  assert.equal(again.sites.length, 4);
  assert.equal(again.apps.length, 1);
  assert.ok(again.remove(r.id));
  assert.equal(again.remove('nope'), false);
});
test('손상·조작된 파일은 걸러낸다', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-l-'));
  const f = path.join(dir, 'launcher.json');
  fs.writeFileSync(f, JSON.stringify({ sites: [{ id: 'a', url: 'javascript:1' }, { id: 'b', url: 'https://ok.kr' }], apps: [{ id: 'c', path: '\\\\x\\y.exe' }, { id: 'd', path: 'C:\\a.exe' }], kakaoPath: 'C:\\evil.bat' }));
  const s = new LauncherStore(f);
  assert.deepEqual(s.sites.map((x) => x.id), ['b']);
  assert.deepEqual(s.apps.map((x) => x.id), ['d']);
  assert.equal(s.kakaoPath, '');
});
test('카카오톡 후보 경로', () => {
  const c = kakaoCandidates({ 'ProgramFiles(x86)': 'C:\\Program Files (x86)', LOCALAPPDATA: 'C:\\Users\\a\\AppData\\Local' });
  assert.ok(c[0].endsWith('Kakao\\KakaoTalk\\KakaoTalk.exe') && c.length === 2);
});
test('검수 보강: 포트 주소, 경로 우회, 카카오 파일명, 제어문자', () => {
  assert.equal(normalizeUrl('localhost:3000'), 'https://localhost:3000/');
  assert.equal(normalizeUrl('naver.com:8080'), 'https://naver.com:8080/');
  assert.equal(normalizeUrl('javascript:alert(1)'), null);
  for (const bad of ['C:\\Windows/../x.exe', 'C:\\.\\a.exe', 'C:\\a.exe:s.exe']) assert.equal(isLaunchablePath(bad, () => true), false, bad);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-l-'));
  const s = new LauncherStore(path.join(dir, 'l.json'), { exists: () => true });
  assert.equal(s.setKakaoPath('C:\\evil\\calc.exe'), false);
  assert.ok(s.setKakaoPath('C:\\Kakao\\KakaoTalk.exe'));
  assert.equal(s.addSite({ title: 'a\u202eb', url: 'x.kr' }).ok, true);
  assert.ok(!/\u202e/.test(s.sites[s.sites.length - 1].title));
});

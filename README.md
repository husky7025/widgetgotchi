# 위젯고치 (WidgetGotchi)

AI 구독이 없어도 쓸 수 있는 Windows 데스크톱 다마고치 위젯입니다.
캐릭터를 한 번 누르면 원형 메뉴가, 다시 누르면 육성 카드가 열려요.

- 원형 메뉴: 타이머 · 오늘 할 일 · 달력 · 화면 캡처 · 즐겨찾기 · 계산기 · 포스트잇 · 클립보드
- 기본 친구: 냥이, 로봇, 슬라임, 솜토끼, 단추멍, 밤판다, 보리수달, 그리고 내가 고른 이미지
- 키우기: 돌보기, 미니게임, 의상·장신구, 도감, 성장과 엔딩
- 설치 없이 실행하는 포터블 exe 한 개, 서버·DB·로그인 없음. 모든 기록은 내 PC(`%APPDATA%\widgetgotchi-public`)에만 저장돼요.

## 내려받기

[Releases](../../releases) 에서 `WidgetGotchi-버전-portable.exe` 를 받아 실행하세요.
처음 실행하면 Windows SmartScreen 경고가 뜰 수 있어요(서명하지 않은 개인 프로그램). 
그림으로 보는 사용법: **[docs/사용법_그림.md](docs/사용법_그림.md)** · 육성 규칙: [docs/육성_안내.md](docs/육성_안내.md) · 자세한 안내: [docs/사용안내.md](docs/사용안내.md)

## 직접 만들기

```powershell
npm install
npm test
npm start
npm run build
```

Windows 의 .NET Framework 4.x 컴파일러로 `native/*.cs` 를 빌드하므로 Windows 에서만 빌드됩니다.

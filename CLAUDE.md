# 위젯고치 (WidgetGotchi) — 프로젝트 지침

AI 구독이 없는 일반 Windows 사용자를 위한 데스크톱 다마고치 위젯. 캐릭터를 한 번 누르면 원형 메뉴(타이머·오늘 할 일·달력·화면 캡처·즐겨찾기·계산기·포스트잇·클립보드), 다시 누르면 육성 카드.

- 포크 원본: TokenGotchi v2.1.0 (`../18.AI 사용량 위젯_EXE`). 원본은 수정하지 않는다.
- 스택: Electron 37, 런타임 의존성 0, Vanilla JS + Canvas, 포터블 exe. DB 없음(로컬 JSON, userData).
- 테스트: `npm test` (단위), `node_modules\.bin\electron.cmd "test/(agy)smoke_v1.js"` 및 `(agy)smoke_ending_v1.js` (Electron 화면 검사).
- 규칙: 새 JS/HTML은 `(agy)이름_vN.js` + 파일 첫 줄 주석. 순수 계산은 모듈로 빼고 테스트한다. 렌더러는 항목 id만 보내고 실행·경로 검사는 메인에서 한다.
- 사용 시간: pet.js의 `usage.idleMinutes`는 main이 10초마다 보내는 시스템 유휴 시간(분)이다(입력 내용은 보지 않음). `heat`는 항상 0.

## 알려진 사항 (M0 검수)
- 기본 친구(냥이·로봇·슬라임·솜토끼·단추멍·밤판다·보리수달)와 사용자 이미지를 지원한다.
- TokenGotchi와 동시 실행하면 Ctrl+Alt+P/G 단축키가 겹친다(마우스 속도 기능은 위젯고치에 없다).
- 'breaks'(50분 작업 후 휴식)는 유휴 시간이 5분 미만인 상태가 50분 이어지면 안내한다. 할 일 첫 완료와 5분 이상 집중 완료 보상은 합산 하루 10코인이다.
- 시계를 미래로 돌렸다 되돌리면 그 날짜까지 하루 한도가 이어진다(시계 조작을 막는 대가).
- 성장 날짜는 앞으로만 간다(시계를 되돌려도 하루 한도·연속 출석이 다시 열리지 않음).
- 이름·appId 확정 전에는 배포하지 않는다(바뀌면 저장 위치가 바뀐다).

- M5: 설정에 `menuItems`(원형 메뉴에 보일 항목·순서, 알려진 id만)가 있고 백업/복원에 포함된다. 전체 백업은 메모·일정·실행 목록과 이미지도 포함한다. 트레이에 '🧰 편의기능' 메뉴가 있다.

- 마우스 속도(DPI) 기능은 제거했다(코드·설정·트레이·단축키 Ctrl+Alt+M). 예전 설정 파일의 restoreMouse 값은 무시된다.
- 캐릭터 클릭 순서: 접힘 → (한 번) 원형 메뉴 ⇄ (다시) 육성 카드. 트레이 클릭은 육성 카드를 연다.

## v0.3.0 경량화
- npm run notes로 native/WidgetNotes.cs를 Windows .NET Framework 4.x 컴파일러로 빌드한다. npm start와 npm run build는 자동으로 실행한다.
- 메모 창 및 전체 화면 감지는 WidgetNotes.exe 한 개가 담당한다. 앱의 표준 입출력 파이프로만 통신하고 저장 권한은 메인에 둔다. 도우미 실행 실패 시 기존 Electron 창 및 전체 화면 감지를 사용한다.
- 네이티브 통합 검사는 node_modules\.bin\electron.cmd "test/(agy)nativeNotes_v1.js" 명령으로 실행한다.

## v0.4.0
- 타이머, 할 일, 즐겨찾기, 클립보드는 캐릭터 창을 재사용하고 캡처 도구는 실행할 때만 시작한다. npm run notes는 두 Windows 도우미를 함께 빌드한다.
- desk.json에 할 일·상용구·문서와 폴더 링크·집중 시간을 저장한다. 임시 복사 기록은 사용자가 켤 때만 메모리에서 수집하며 파일에 기록하지 않는다.
- test/(agy)smoke_desk_v1.js는 모의 클립보드와 임시 프로필을 사용한다. test/WidgetCaptureTest.cs는 native/WidgetCapture.cs와 함께 /main:WidgetCaptureTest 로 컴파일한다.

## 개인판 / 공개판 (2026-12-20)

## 공개판 (자동 생성)
- 이 폴더는 개인판 소스에서 `npm run export:safe` 로 만든 결과다. 여기서 직접 고치지 말고 개인판에서 고친 뒤 다시 내보낸다.
- 식별값: appId `com.widgetgotchi.public` · userData 폴더 `widgetgotchi-public` · 포터블 파일 `WidgetGotchi-버전-portable.exe`.
- 기본 친구는 냥이·로봇·슬라임·솜토끼·단추멍·밤판다·보리수달과 사용자 이미지만 있다.

// (agy) tray v1
const { Menu, app } = require('electron');
module.exports = function updateTrayMenu({tray, config, mainWindow, quiet, presentation, applyConfig, careFromTray, wakePet,
    sendPetCommand, summonPet, getCustomImagePath, pickCustomImage, openTool}) {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    { label: `🐾 ${config.petName} (위젯고치)`, enabled: false },
    { type: 'separator' },
    { label: '발표 모드 · 위젯 숨김', type:'checkbox',checked:quiet,click:presentation },
    { label: '저전력 모드', type:'checkbox',checked:!!config.lowPower,click:()=>applyConfig({lowPower: !config.lowPower}) },
    { label: '💕 쓰다듬기', click: () => careFromTray('pet') },
    { label: '🍪 간식 주기', click: () => careFromTray('snack') },
    { label: '💧 물 주기', click: () => careFromTray('water') },
    mainWindow && !mainWindow.isVisible()
      ? { label: '☀️ 깨우기', click: () => wakePet() }
      : { label: '💤 잠자기 (트레이로)', click: () => sendPetCommand({ type: 'go-sleep' }) },
    { type: 'separator' },
    {
      label: '화면 중앙으로 소환',
      click: () => summonPet(),
    },
    {
      label: '🎯 원형 메뉴 열기',
      click: () => {
        wakePet();
        if (mainWindow && mainWindow.isVisible()) sendPetCommand({ type: 'open-radial' });
      },
    },
    {
      label: '🧰 편의기능',
      submenu: [['timer','⏱️ 타이머'],['todo','✅ 오늘 할 일'],['calendar','📅 달력'],['capture','📸 화면 캡처'],['favorites','⭐ 즐겨찾기'],['calc','🧮 계산기'],['memo','📝 포스트잇'],['clipboard','📋 클립보드']]
        .map(([id,label]) => ({ label, click: () => openTool(id) })),
    },
    {
      label: '🎮 다마고치 열기',
      click: () => {
        wakePet();
        sendPetCommand({ type: 'open-pet-hub' });
      },
    },
    {
      label: '👕 옷장 / 도감 열기',
      click: () => {
        wakePet();
        sendPetCommand({ type: 'open-wardrobe' });
      },
    },
    {
      label: '설정 열기',
      click: () => {
        wakePet();
        sendPetCommand({ type: 'open-settings' });
      },
    },
    { type: 'separator' },
    {
      label: '캐릭터 변경',
      submenu: [
        {
          label: '🐱 냥이',
          type: 'radio',
          checked: config.character === 'cat',
          click: () => applyConfig({ character: 'cat', petName: '위젯냥' }),
        },
        {
          label: '🤖 로봇',
          type: 'radio',
          checked: config.character === 'bot',
          click: () => applyConfig({ character: 'bot', petName: '위젯봇' }),
        },
        {
          label: '💧 슬라임',
          type: 'radio',
          checked: config.character === 'slime',
          click: () => applyConfig({ character: 'slime', petName: '위젯젤리' }),
        },
        {
          label: '🖼️ 내 이미지',
          type: 'radio',
          checked: config.character === 'custom',
          enabled: Boolean(getCustomImagePath()),
          click: () => applyConfig({ character: 'custom' }),
        },
        { type: 'separator' },
        { label: '이미지 파일 고르기…', click: () => pickCustomImage() },
      ],
    },
    { type: 'separator' },
    {
      label: '종료',
      click: () => {
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
};

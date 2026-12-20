// (agy) ipc v1
const { ipcMain } = require('electron');
module.exports = function register({getWindow, pickCustomImage, readCustomImage,
    applyConfig, performCare, growth, hidePet, startup,
    syncWorkArea, getWorkArea}) {
  ipcMain.handle('pick-image', () => pickCustomImage());
  ipcMain.handle('get-custom-image', () => readCustomImage());

  ipcMain.handle('save-config', (_e, partial) => applyConfig(partial));

  ipcMain.handle('care', (_e, kind) => performCare(kind));
  ipcMain.handle('pet-game', (_e,action)=>growth.game(action));
  ipcMain.handle('choose-ending', (_e,choice)=>growth.chooseEnding(choice));
  ipcMain.handle('get-growth', () => growth.snapshot());
  ipcMain.on('sleep-pet', () => hidePet());
  ipcMain.handle('get-startup', () => startup.isOn());
  ipcMain.handle('set-startup', (_e, on) => startup.set(on === true));

  ipcMain.on('move-pet-window', (_e, x, y) => {
    const mainWindow = getWindow();
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const b = mainWindow.getBounds();
    const nextBounds = { x: Math.round(x), y: Math.round(y), width: b.width, height: b.height };
    mainWindow.setBounds(nextBounds);
    syncWorkArea(nextBounds);
  });

  ipcMain.on('resize-pet-window', (_e, w, h) => {
    const mainWindow = getWindow();
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const b = mainWindow.getBounds();
    const newX = Math.round(b.x + (b.width - w) / 2);
    const newY = Math.round(b.y + (b.height - h));
    const wa = getWorkArea(b);
    const clampedX = Math.max(wa.x, Math.min(wa.x + wa.width - w, newX));
    const clampedY = Math.max(wa.y, Math.min(wa.y + wa.height - h, newY));
    mainWindow.setBounds({ x: clampedX, y: clampedY, width: Math.round(w), height: Math.round(h) });
  });

  ipcMain.on('focus-window', () => {
    const mainWindow = getWindow();
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.focus();
  });

  ipcMain.on('set-ignore-mouse', (_e, ignore) => {
    const mainWindow = getWindow();
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (ignore) mainWindow.setIgnoreMouseEvents(true, { forward: true });
    else mainWindow.setIgnoreMouseEvents(false);
  });
};

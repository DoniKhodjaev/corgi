/*
 * Desktop Corgi — Electron main process.
 * Creates a transparent, always-on-top, click-through window covering the
 * primary display. The corgi walks over everything, like Desktop Goose.
 */
const { app, BrowserWindow, Tray, Menu, screen, ipcMain, nativeImage, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

let win = null;
let tray = null;
let cursorTimer = null;
let interactive = false;

const SPRITE_DIR = path.join(__dirname, 'assets', 'sprites');
const SPRITE_NAMES = ['idle', 'walk1', 'walk2', 'run1', 'run2', 'sit', 'sleep', 'bark'];

function createWindow() {
  const display = screen.getPrimaryDisplay();
  const { x, y, width, height } = display.bounds;

  win = new BrowserWindow({
    x, y, width, height,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setIgnoreMouseEvents(true, { forward: true });

  // If the renderer reloads or dies while the window was interactive, the
  // invisible full-screen window must never keep swallowing clicks.
  const resetInteractive = () => {
    interactive = false;
    if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(true, { forward: true });
  };
  win.webContents.on('did-start-loading', resetInteractive);
  win.webContents.on('render-process-gone', resetInteractive);

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });

  // The window cannot be focused (focusable:false), so the renderer cannot
  // read the mouse position while click-through. Poll it here instead.
  cursorTimer = setInterval(() => {
    if (!win || win.isDestroyed()) return;
    try {
      const p = screen.getCursorScreenPoint();
      const b = win.getBounds();
      win.webContents.send('corgi:cursor', { x: p.x - b.x, y: p.y - b.y });
    } catch (e) { /* display sleeping etc. */ }
  }, 33);

  screen.on('display-metrics-changed', fitToDisplay);
  screen.on('display-added', fitToDisplay);
  screen.on('display-removed', fitToDisplay);
}

function fitToDisplay() {
  if (!win || win.isDestroyed()) return;
  const { x, y, width, height } = screen.getPrimaryDisplay().bounds;
  win.setBounds({ x, y, width, height });
}

function createTray(dataUrl) {
  if (tray) return;
  try {
    const icon = nativeImage.createFromDataURL(dataUrl);
    tray = new Tray(icon.resize({ width: 16, height: 16 }));
    tray.setToolTip('Desktop Corgi');
    const menu = Menu.buildFromTemplate([
      { label: '🐶 Ко мне!', click: () => send('come') },
      { label: '📝 Принеси записку', click: () => send('note') },
      { label: '🗣 Голос!', click: () => send('bark') },
      { label: '💤 Спать', click: () => send('sleep') },
      { type: 'separator' },
      { label: '🔇 Звук вкл/выкл', click: () => send('mute') },
      { type: 'separator' },
      { label: 'Выход (Ctrl+Alt+Q)', click: () => app.quit() }
    ]);
    tray.setContextMenu(menu);
  } catch (e) {
    console.warn('tray unavailable:', e.message);
  }
}

function send(cmd) {
  if (win && !win.isDestroyed()) win.webContents.send('corgi:command', cmd);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => send('bark'));

  ipcMain.on('corgi:set-interactive', (_e, value) => {
    if (!win || win.isDestroyed()) return;
    value = !!value;
    if (value === interactive) return;
    interactive = value;
    win.setIgnoreMouseEvents(!value, { forward: true });
  });

  ipcMain.on('corgi:tray-icon', (_e, dataUrl) => createTray(dataUrl));
  ipcMain.on('corgi:quit', () => app.quit());

  // Local sprites are handed to the renderer as data: URLs. Loading them as
  // file:// <img> would taint the canvas and silently break margin trimming.
  ipcMain.handle('corgi:sprite', (_e, name) => {
    if (SPRITE_NAMES.indexOf(name) === -1) return null;
    try {
      const buf = fs.readFileSync(path.join(SPRITE_DIR, name + '.png'));
      return 'data:image/png;base64,' + buf.toString('base64');
    } catch (e) {
      return null;
    }
  });

  app.whenReady().then(() => {
    createWindow();
    globalShortcut.register('Control+Alt+Q', () => app.quit());
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    if (cursorTimer) clearInterval(cursorTimer);
  });

  app.on('window-all-closed', () => {
    app.quit();
  });
}

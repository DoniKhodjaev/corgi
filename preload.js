const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('corgiAPI', {
  onCursor: (cb) => ipcRenderer.on('corgi:cursor', (_e, p) => cb(p)),
  onCommand: (cb) => ipcRenderer.on('corgi:command', (_e, c) => cb(c)),
  setInteractive: (v) => ipcRenderer.send('corgi:set-interactive', v),
  sendTrayIcon: (dataUrl) => ipcRenderer.send('corgi:tray-icon', dataUrl),
  getSprite: (name) => ipcRenderer.invoke('corgi:sprite', name),
  quit: () => ipcRenderer.send('corgi:quit')
});

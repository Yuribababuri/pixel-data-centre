// The small bridge between the game page and the desktop app: only what the self-updater needs.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  canSelfUpdate: () => ipcRenderer.invoke('upd:can'),
  download: (url, size) => ipcRenderer.invoke('upd:download', url, size),
  install: (relaunch) => ipcRenderer.invoke('upd:install', !!relaunch),
  onProgress: (fn) => ipcRenderer.on('upd:progress', (_e, p) => fn(p)),
});

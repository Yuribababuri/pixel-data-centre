// The small bridge between the game page and the desktop app: only what the self-updater needs.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  canSelfUpdate: () => ipcRenderer.invoke('upd:can'),
  download: (url, size) => ipcRenderer.invoke('upd:download', url, size),
  install: (relaunch) => ipcRenderer.invoke('upd:install', !!relaunch),
  onProgress: (fn) => ipcRenderer.on('upd:progress', (_e, p) => fn(p)),
  appVersion: () => ipcRenderer.invoke('app:version'),
  // live game-file updates from the GitHub repo
  liveState: () => ipcRenderer.invoke('live:state'),
  liveCheck: () => ipcRenderer.invoke('live:check'),
  liveAuto: (on) => ipcRenderer.invoke('live:auto', !!on),
  liveChannel: (ch) => ipcRenderer.invoke('live:channel', ch === 'beta' ? 'beta' : 'stable'),
  liveApply: () => ipcRenderer.invoke('live:apply'),
  liveReset: () => ipcRenderer.invoke('live:reset'),
  onLive: (fn) => ipcRenderer.on('live:change', (_e, st) => fn(st)),
});

// Desktop wrapper: opens the game in its own window. The game itself is plain HTML/JS in ../index.html.
const { app, BrowserWindow, Menu, shell, ipcMain, net } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const live = require('./live');

// ---------------------------------------------------------------- self-update (Windows portable exe)
// The game finds a newer release on GitHub and asks for its .exe. We download it next to the exe the
// player launched (as "<name>.new"), then a tiny script waits for the game to close, swaps the new exe
// in and (if asked) starts it again. Saves live in the app's own data folder, so they are untouched.
const DL_PREFIX = 'https://github.com/Yuribababuri/pixel-data-centre/releases/download/';
const TARGET = process.env.PORTABLE_EXECUTABLE_FILE || ''; // set by the portable launcher
let ready = null; // a downloaded update waiting to be swapped in
let swapped = false;
const canSelfUpdate = () => process.platform === 'win32' && !!TARGET;

ipcMain.handle('upd:can', () => canSelfUpdate());
ipcMain.handle('app:version', () => app.getVersion());
ipcMain.handle('live:state', () => Object.assign(live.state(), { auto: live.settings().auto, channel: live.settings().channel }));
ipcMain.handle('live:check', () => live.check());
ipcMain.handle('live:auto', (_e, on) => { live.setAuto(on); return live.settings().auto; });
// Settings → Updates → Beta: follow the beta branch too (or stop following it), then look again
ipcMain.handle('live:channel', (_e, ch) => live.setChannel(ch)); // the page checks again itself
ipcMain.handle('live:reset', (e) => { live.reset(); e.sender.loadFile(path.join(live.boot().root, 'index.html')); return true; });
// switch to the downloaded game files right away (the page saves first)
ipcMain.handle('live:apply', (e) => { e.sender.loadFile(path.join(live.boot().root, 'index.html')); return true; });
let readyUrl = null, pending = null, pendingUrl = null;
ipcMain.handle('upd:download', (e, url, size) => {
  // the page reloads between the menu and the game: reuse a finished or running download of the same file
  if (ready && readyUrl === url) return true;
  if (pending && pendingUrl === url) return pending;
  pendingUrl = url;
  pending = download(e, url, size).then((v) => { readyUrl = url; return v; }).finally(() => { pending = null; });
  return pending;
});
async function download(e, url, size) {
  if (!canSelfUpdate()) throw new Error('This copy cannot update itself');
  if (typeof url !== 'string' || !url.startsWith(DL_PREFIX) || !/\.exe$/i.test(url)) throw new Error('Not a game release file');
  const tmp = TARGET + '.download', out = TARGET + '.new';
  const r = await net.fetch(url); // follows GitHub's redirect to its file server
  if (!r.ok || !r.body) throw new Error('Download failed (' + r.status + ')');
  const total = +r.headers.get('content-length') || +size || 0;
  const file = fs.createWriteStream(tmp);
  let got = 0, last = 0;
  try {
    const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      if (!file.write(Buffer.from(value))) await new Promise((res) => file.once('drain', res));
      if (Date.now() - last > 250) { last = Date.now(); if (!e.sender.isDestroyed()) e.sender.send('upd:progress', total ? got / total : 0); }
    }
    await new Promise((res, rej) => file.end((err) => (err ? rej(err) : res())));
  } catch (err) {
    file.destroy(); try { fs.unlinkSync(tmp); } catch (_) {}
    throw err;
  }
  if (got < 1e6 || (+size && got !== +size)) { try { fs.unlinkSync(tmp); } catch (_) {} throw new Error('The download was incomplete'); }
  try { fs.unlinkSync(out); } catch (_) {}
  fs.renameSync(tmp, out);
  ready = out;
  if (!e.sender.isDestroyed()) e.sender.send('upd:progress', 1);
  return true;
}
// Write and start the swap script. It runs after we quit, so the exe is no longer in use.
function swapIn(relaunch) {
  if (!ready || swapped) return;
  swapped = true;
  const q = (p) => p.replace(/%/g, '%%');
  const bat = path.join(os.tmpdir(), 'pixel-data-centre-update-' + Date.now() + '.cmd');
  const lines = [
    '@echo off', 'chcp 65001 >nul', 'set n=0',
    ':retry', 'ping -n 2 127.0.0.1 >nul',
    `move /y "${q(ready)}" "${q(TARGET)}" >nul 2>&1`,
    'if not errorlevel 1 goto done',
    'set /a n+=1', 'if %n% lss 90 goto retry', 'goto end',
    ':done', relaunch ? `start "" "${q(TARGET)}"` : 'rem',
    ':end', '(goto) 2>nul & del "%~f0"',
  ];
  fs.writeFileSync(bat, lines.join('\r\n'), 'utf8');
  const child = spawn('cmd.exe', ['/d', '/c', bat], { detached: true, stdio: 'ignore', windowsHide: true });
  child.on('error', () => {});
  child.unref();
}
ipcMain.handle('upd:install', (_e, relaunch) => {
  if (!ready) return false;
  swapIn(relaunch);
  setTimeout(() => app.quit(), 100);
  return true;
});
// closing the game with an update downloaded installs it, ready for next time
app.on('will-quit', () => { try { swapIn(false); } catch (_) {} });

// let the game's sounds play straight away
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 860,
    minWidth: 1100,
    minHeight: 650,
    backgroundColor: '#1b1530',
    title: 'Pixel Data Centre',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') },
  });
  Menu.setApplicationMenu(null);
  // the game files: the newest ones fetched from GitHub, or the ones packed inside the exe
  win.loadFile(path.join(live.boot().root, 'index.html'));
  live.onChange((st) => { if (!win.isDestroyed()) win.webContents.send('live:change', st); });
  // check for new game files on every start (the switch is in Settings → Updates)
  if (live.settings().auto) setTimeout(() => live.check(), 1500);
  // links the game opens (the GitHub release page for updates) go to your normal web browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\/github\.com\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // F11 fullscreen, F12 devtools
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') win.setFullScreen(!win.isFullScreen());
    if (input.key === 'F12') win.webContents.toggleDevTools();
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

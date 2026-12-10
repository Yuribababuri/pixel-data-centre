// Live game updates: the exe is only a window. The game itself (index.html, css, src, fonts) can be
// fetched fresh from the GitHub repo, so pushing new code is enough to update every player.
//
// How it ships: when G.VERSION in src/update.js on the main branch is higher than the version a player
// is running, the exe downloads that exact commit's game files into its own data folder, checks each
// file against GitHub's checksum, and loads them from then on. Pushes that don't raise G.VERSION are
// ignored, so you choose when an update goes out. Changes to electron/ (this window code) still need a
// new exe.
const { app, net } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const OWNER_REPO = process.env.PDC_LIVE_REPO || 'Yuribababuri/pixel-data-centre';
const BRANCH = 'main';
const API = process.env.PDC_LIVE_API || 'https://api.github.com';
const RAW = process.env.PDC_LIVE_RAW || 'https://raw.githubusercontent.com';
const GAME_FILES = /^(index\.html|css\/.+|src\/.+|fonts\/.+)$/;
const BUNDLED = path.join(__dirname, '..');

const dir = () => path.join(app.getPath('userData'), 'live');
const pointerFile = () => path.join(dir(), 'current.json');
const settingsFile = () => path.join(dir(), 'settings.json');
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const writeJSON = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.tmp', JSON.stringify(v)); fs.renameSync(f + '.tmp', f); };

const parse = (s) => { const m = String(s || '').match(/(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:\.(\d+))?/); return m ? m.slice(1).map((x) => +x || 0) : null; };
const newer = (a, b) => { const A = parse(a), B = parse(b); if (!A || !B) return false; for (let i = 0; i < 4; i++) if (A[i] !== B[i]) return A[i] > B[i]; return false; };
const versionIn = (src) => { const m = String(src).match(/G\.VERSION\s*=\s*'([^']+)'/); return m ? m[1] : null; };
const bundledVersion = () => { try { return versionIn(fs.readFileSync(path.join(BUNDLED, 'src', 'update.js'), 'utf8')); } catch (e) { return '0'; } };

// The game files to load: a downloaded set if it is complete and newer than the ones inside the exe
function current() {
  const p = readJSON(pointerFile(), null);
  if (p && p.version && newer(p.version, bundledVersion())) {
    const root = path.join(dir(), p.folder || '');
    if (p.folder && fs.existsSync(path.join(root, 'index.html'))) return { version: p.version, root, live: true };
  }
  return { version: bundledVersion(), root: BUNDLED, live: false };
}
const settings = () => Object.assign({ auto: true }, readJSON(settingsFile(), {}));
// the game files the window has actually loaded (a newer set may be waiting for the next load)
let loaded = null;
const boot = () => { loaded = current(); state.status = 'idle'; state.progress = 0; return loaded; };

const state = { status: 'idle', version: null, progress: 0, error: '' };
let listener = null, pending = null;
const emit = () => { if (listener) try { listener(Object.assign({}, state)); } catch (e) {} };

async function get(url, as) {
  const r = await net.fetch(url, { headers: { Accept: as === 'json' ? 'application/vnd.github+json' : '*/*' }, cache: 'no-store' });
  if (!r.ok) throw new Error(r.status === 403 || r.status === 429 ? 'GitHub is busy, try again later' : 'GitHub said ' + r.status);
  return as === 'json' ? r.json() : as === 'text' ? r.text() : Buffer.from(await r.arrayBuffer());
}
// git's own checksum of a file, so each download can be checked against the repo's file list
const gitSha = (buf) => crypto.createHash('sha1').update('blob ' + buf.length + '\0').update(buf).digest('hex');

async function check() {
  const running = loaded || current();
  state.status = 'checking'; state.error = ''; emit();
  // 1. what version is on main? (one small file, no API limit)
  const remote = versionIn(await get(`${RAW}/${OWNER_REPO}/${BRANCH}/src/update.js?t=${Date.now()}`, 'text'));
  const ready = readJSON(pointerFile(), null);
  if (ready && ready.version && newer(ready.version, running.version) && fs.existsSync(path.join(dir(), ready.folder, 'index.html')) && !newer(remote, ready.version)) {
    state.status = 'downloaded'; state.version = ready.version; emit(); return state; // fetched earlier, waiting for a reload
  }
  if (!remote || !newer(remote, running.version)) { state.status = 'current'; state.version = running.version; emit(); return state; }
  state.version = remote;
  // 2. pin the exact commit, and list its game files
  const commit = await get(`${API}/repos/${OWNER_REPO}/commits/${BRANCH}`, 'json');
  const sha = commit && commit.sha;
  if (!/^[0-9a-f]{40}$/.test(sha || '')) throw new Error('Could not read the latest commit');
  const tree = await get(`${API}/repos/${OWNER_REPO}/git/trees/${sha}?recursive=1`, 'json');
  const files = (tree.tree || []).filter((t) => t.type === 'blob' && GAME_FILES.test(t.path) && !t.path.includes('..'));
  if (!files.some((f) => f.path === 'index.html') || !files.some((f) => f.path === 'src/update.js')) throw new Error('The game files are missing on GitHub');
  // that commit must still be the version we saw (main may have moved on in between)
  const pinned = versionIn(await get(`${RAW}/${OWNER_REPO}/${sha}/src/update.js`, 'text'));
  if (!pinned || !newer(pinned, running.version)) { state.status = 'current'; state.version = running.version; emit(); return state; }
  state.version = pinned;
  // 3. download every file into a fresh folder, checking each one
  state.status = 'downloading'; state.progress = 0; emit();
  const folder = 'v' + pinned.replace(/[^0-9a-z.]/gi, '') + '-' + sha.slice(0, 8);
  const tmp = path.join(dir(), folder + '.part'), final = path.join(dir(), folder);
  fs.rmSync(tmp, { recursive: true, force: true });
  let done = 0;
  const queue = files.slice();
  let failed = false;
  const worker = async () => {
    for (let f; !failed && (f = queue.shift()); ) {
      const buf = await get(`${RAW}/${OWNER_REPO}/${sha}/${f.path.split('/').map(encodeURIComponent).join('/')}`, 'buf');
      if (gitSha(buf) !== f.sha) throw new Error('A file did not download correctly (' + f.path + ')');
      const out = path.join(tmp, ...f.path.split('/'));
      if (!out.startsWith(tmp + path.sep)) throw new Error('Bad file path');
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, buf);
      state.progress = ++done / files.length; emit();
    }
  };
  const results = await Promise.allSettled([0, 1, 2, 3].map(() => worker().catch((e) => { failed = true; throw e; })));
  const bad = results.find((r) => r.status === 'rejected');
  if (bad) { fs.rmSync(tmp, { recursive: true, force: true }); throw bad.reason; }
  fs.rmSync(final, { recursive: true, force: true });
  fs.renameSync(tmp, final);
  writeJSON(pointerFile(), { version: pinned, folder, commit: sha, at: Date.now() });
  // tidy up older downloads (keep the one running right now)
  for (const name of fs.readdirSync(dir())) {
    const p = path.join(dir(), name);
    if (name !== folder && p !== running.root && fs.statSync(p).isDirectory()) fs.rmSync(p, { recursive: true, force: true });
  }
  state.status = 'downloaded'; state.progress = 1; emit();
  return state;
}

module.exports = {
  current,
  boot,
  settings,
  setAuto(on) { writeJSON(settingsFile(), Object.assign(settings(), { auto: !!on })); },
  state: () => { const r = loaded || current(); return Object.assign({}, state, { running: r.version, live: r.live }); },
  onChange(fn) { listener = fn; },
  check() {
    if (!pending) pending = check().catch((e) => { state.status = 'error'; state.error = (e && e.message) || String(e); emit(); return state; }).finally(() => { pending = null; });
    return pending;
  },
  // forget downloaded game files and go back to the ones inside the exe (Settings → Updates)
  reset() { const keep = settings(); fs.rmSync(dir(), { recursive: true, force: true }); writeJSON(settingsFile(), keep); },
  newer,
};

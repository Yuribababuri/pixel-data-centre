// Live game updates: the exe is only a window. The game itself (index.html, css, src, fonts) can be
// fetched fresh from the GitHub repo, so pushing new code is enough to update every player.
//
// How it ships: when G.VERSION in src/update.js on the main branch is higher than the version a player
// is running, the exe downloads that exact commit's game files into its own data folder, checks each
// file against GitHub's checksum, and loads them from then on. Pushes that don't raise G.VERSION are
// ignored, so you choose when an update goes out. Changes to electron/ (this window code) still need a
// new exe.
//
// Beta channel: players who switch Settings → Updates → Beta on also watch the "beta" branch, with versions
// like 0.4.0-beta.1. They get whichever of main and beta is newer, and 0.4.0 itself (on main) counts as
// newer than any 0.4.0-beta.N, so beta players move on to the real release once it's out. Stable players
// never look at the beta branch. Switching Beta off goes back to the newest stable files.
const { app, net } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const OWNER_REPO = process.env.PDC_LIVE_REPO || 'Yuribababuri/pixel-data-centre';
const BRANCHES = { stable: ['main'], beta: ['beta', 'main'] };
const API = process.env.PDC_LIVE_API || 'https://api.github.com';
const RAW = process.env.PDC_LIVE_RAW || 'https://raw.githubusercontent.com';
const GAME_FILES = /^(index\.html|css\/.+|src\/.+|fonts\/.+)$/;
const BUNDLED = path.join(__dirname, '..');

const dir = () => path.join(app.getPath('userData'), 'live');
const pointerFile = () => path.join(dir(), 'current.json');
const settingsFile = () => path.join(dir(), 'settings.json');
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const writeJSON = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.tmp', JSON.stringify(v)); fs.renameSync(f + '.tmp', f); };

// "0.4.0" -> [0,4,0,0,Infinity]; "0.4.0-beta.2" -> [0,4,0,0,2] (a beta comes before its release)
const parse = (s) => {
  const m = String(s || '').match(/(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:\.(\d+))?(?:-[a-z]+\.?(\d+)?)?/i);
  if (!m) return null;
  const n = m.slice(1, 5).map((x) => +x || 0);
  n.push(/-[a-z]/i.test(m[0]) ? +m[5] || 0 : Infinity);
  return n;
};
const newer = (a, b) => { const A = parse(a), B = parse(b); if (!A || !B) return false; for (let i = 0; i < 5; i++) if (A[i] !== B[i]) return A[i] > B[i]; return false; };
const isBeta = (v) => /\d-[a-z]/i.test(String(v || ''));
const versionIn = (src) => { const m = String(src).match(/G\.VERSION\s*=\s*'([^']+)'/); return m ? m[1] : null; };
const bundledVersion = () => { try { return versionIn(fs.readFileSync(path.join(BUNDLED, 'src', 'update.js'), 'utf8')); } catch (e) { return '0'; } };

// The game files to load: a downloaded set if it is complete and newer than the ones inside the exe
function current() {
  const p = readJSON(pointerFile(), null);
  if (p && p.version && newer(p.version, bundledVersion()) && (settings().channel === 'beta' || !isBeta(p.version))) {
    const root = path.join(dir(), p.folder || '');
    if (p.folder && fs.existsSync(path.join(root, 'index.html'))) return { version: p.version, root, live: true };
  }
  return { version: bundledVersion(), root: BUNDLED, live: false };
}
const settings = () => { const s = Object.assign({ auto: true, channel: 'stable' }, readJSON(settingsFile(), {})); if (s.channel !== 'beta') s.channel = 'stable'; return s; };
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
  const channel = settings().channel;
  // beta files still on screen after switching Beta off don't count: the stable ones are what we want
  const target = current();
  const running = loaded && (channel === 'beta' || !isBeta(loaded.version)) ? loaded : target;
  state.status = 'checking'; state.error = ''; emit();
  // 1. what version is on each branch we follow? (one small file each, no API limit). A missing beta
  //    branch is fine; main has to answer.
  let remote = null, branch = null;
  for (const b of BRANCHES[channel]) {
    let v = null;
    try { v = versionIn(await get(`${RAW}/${OWNER_REPO}/${b}/src/update.js?t=${Date.now()}`, 'text')); } catch (e) { if (b === 'main') throw e; }
    if (v && (channel === 'beta' || !isBeta(v)) && (!remote || newer(v, remote))) { remote = v; branch = b; }
  }
  const ready = readJSON(pointerFile(), null);
  if (ready && ready.version && newer(ready.version, running.version) && fs.existsSync(path.join(dir(), ready.folder, 'index.html')) && !newer(remote, ready.version) && (channel === 'beta' || !isBeta(ready.version))) {
    state.status = 'downloaded'; state.version = ready.version; emit(); return state; // fetched earlier, waiting for a reload
  }
  if (!remote || !newer(remote, running.version)) {
    // left the beta: the stable files are already here, they only need loading
    if (loaded && loaded.root !== target.root) { state.status = 'downloaded'; state.version = target.version; emit(); return state; }
    state.status = 'current'; state.version = running.version; emit(); return state;
  }
  state.version = remote;
  // 2. pin the exact commit, and list its game files
  const commit = await get(`${API}/repos/${OWNER_REPO}/commits/${branch}`, 'json');
  const sha = commit && commit.sha;
  if (!/^[0-9a-f]{40}$/.test(sha || '')) throw new Error('Could not read the latest commit');
  const tree = await get(`${API}/repos/${OWNER_REPO}/git/trees/${sha}?recursive=1`, 'json');
  const files = (tree.tree || []).filter((t) => t.type === 'blob' && GAME_FILES.test(t.path) && !t.path.includes('..'));
  if (!files.some((f) => f.path === 'index.html') || !files.some((f) => f.path === 'src/update.js')) throw new Error('The game files are missing on GitHub');
  // that commit must still be the version we saw (main may have moved on in between)
  const pinned = versionIn(await get(`${RAW}/${OWNER_REPO}/${sha}/src/update.js`, 'text'));
  if (!pinned || !newer(pinned, running.version) || (channel !== 'beta' && isBeta(pinned))) { state.status = 'current'; state.version = running.version; emit(); return state; }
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
  writeJSON(pointerFile(), { version: pinned, folder, commit: sha, branch, at: Date.now() });
  // tidy up older downloads (keep the one running right now)
  for (const name of fs.readdirSync(dir())) {
    const p = path.join(dir(), name);
    if (name !== folder && p !== running.root && (!loaded || p !== loaded.root) && fs.statSync(p).isDirectory()) fs.rmSync(p, { recursive: true, force: true });
  }
  state.status = 'downloaded'; state.progress = 1; emit();
  return state;
}

module.exports = {
  current,
  boot,
  settings,
  setAuto(on) { writeJSON(settingsFile(), Object.assign(settings(), { auto: !!on })); },
  setChannel(ch) {
    const channel = ch === 'beta' ? 'beta' : 'stable';
    writeJSON(settingsFile(), Object.assign(settings(), { channel }));
    // leaving the beta: forget downloaded beta files so the next check fetches the newest stable ones
    const p = readJSON(pointerFile(), null);
    if (channel === 'stable' && p && isBeta(p.version)) try { fs.unlinkSync(pointerFile()); } catch (e) {}
    if (state.status === 'downloaded' && channel === 'stable' && isBeta(state.version)) state.status = 'idle';
    return channel;
  },
  state: () => { const r = loaded || current(); return Object.assign({}, state, { running: r.version, live: r.live }); },
  onChange(fn) { listener = fn; },
  check() {
    if (!pending) pending = check().catch((e) => { state.status = 'error'; state.error = (e && e.message) || String(e); emit(); return state; }).finally(() => { pending = null; });
    return pending;
  },
  // forget downloaded game files and go back to the ones inside the exe (Settings → Updates)
  reset() { const keep = settings(); fs.rmSync(dir(), { recursive: true, force: true }); writeJSON(settingsFile(), keep); },
  newer,
  isBeta,
};

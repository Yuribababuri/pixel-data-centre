// Updates.
// - Game files (desktop app): the exe fetches the newest game files straight from the GitHub repo whenever
//   G.VERSION below is raised on main (see electron/live.js). They load with Reload now or on next start.
// - The exe itself: if a GitHub release holds a newer exe than this one, it downloads in the background and
//   swaps in when the game closes. Only needed when the electron/ window code changes.
// - Beta (desktop app, Settings → Updates): also takes game files from the "beta" branch, where G.VERSION
//   looks like '0.4.0-beta.1'. Players who leave it off never see beta versions.
// - In a web browser it just points at the release page.
(function (G) {
  G.VERSION = '0.3.16'; // raise this and push to main to send the new game files to every player
  const REPO = 'Yuribababuri/pixel-data-centre';
  const KEY = 'pixel-datacentre-update';
  const U = (G.update = { channel: 'stable', status: 'idle', kind: 'exe', latest: null, url: 'https://github.com/' + REPO + '/releases/latest', error: '', progress: 0, self: false, live: false, base: G.VERSION, liveVersion: null });
  const D = window.desktop; // only there in the desktop app
  U.ready = (D ? D.canSelfUpdate().catch(() => false) : Promise.resolve(false)).then((v) => { U.self = !!v; return U.self; });
  if (D) D.onProgress((p) => { U.progress = p; if (U.onprogress) U.onprogress(p); });
  // live game files: the main process does the work and tells us how it's going
  const changed = () => { if (U.onchange) U.onchange(); };
  function useLive(st) {
    if (!st || U.kind === 'exe' && (U.status === 'downloading' || U.status === 'downloaded')) return;
    U.liveVersion = st.version;
    if (st.status === 'checking') { if (U.status !== 'downloaded') U.status = 'checking'; }
    else if (st.status === 'downloading') { U.kind = 'files'; U.status = 'downloading'; U.progress = st.progress || 0; if (U.onprogress) U.onprogress(U.progress); }
    else if (st.status === 'downloaded') { U.kind = 'files'; U.status = 'downloaded'; }
    else if (st.status === 'current') { if (U.kind === 'files' || U.status === 'checking') { U.kind = 'exe'; U.status = 'current'; } }
    else if (st.status === 'error') { U.kind = 'exe'; U.status = 'error'; U.error = st.error; }
  }
  U.liveReady = D && D.liveState
    ? Promise.all([D.appVersion(), D.liveState()]).then(([shell, st]) => {
        U.live = true; U.base = shell; if (st.auto === false) U.setAuto(false);
        U.channel = st.channel === 'beta' ? 'beta' : 'stable';
        if (st.status !== 'idle') { useLive(st); changed(); }
        D.onLive((x) => { const prev = U.status; useLive(x); if (x.status === 'downloading' && prev === 'downloading') return; changed(); if (x.status === 'downloaded' && U.onready) U.onready(); });
        return true;
      }).catch(() => false)
    : Promise.resolve(false);

  // "v0.3.1", "PixelGame-0.3.1.0" or "Release 0.3" -> [0,3,1]
  const parse = (s) => { const m = String(s || '').match(/(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:\.(\d+))?/); return m ? m.slice(1).map((x) => +x || 0) : null; };
  U.newer = function (a, b) { const A = parse(a), B = parse(b); if (!A || !B) return false; for (let i = 0; i < 4; i++) if (A[i] !== B[i]) return A[i] > B[i]; return false; };
  // the beta channel needs an exe that knows about it (older ones only ever follow main)
  U.canBeta = () => !!(U.live && D.liveChannel);
  // why the switch can't be used yet (shown greyed out instead of hidden), or '' when it can
  U.betaBlocked = () => U.canBeta() ? '' : !D ? 'Only in the desktop app (Windows exe)' : 'Needs the newest exe (0.3.15 or later). It downloads by itself when you start the game, or get it from GitHub';
  U.isBeta = (v) => /\d-[a-z]/i.test(String(v || ''));
  U.setChannel = async function (ch) {
    if (!U.canBeta() || U.status === 'downloading') return U.channel;
    U.channel = await D.liveChannel(ch);
    // whatever was waiting may belong to the other channel: look again from scratch
    if (U.kind === 'files' || U.status !== 'downloaded') { U.status = 'idle'; U.kind = 'exe'; U.error = ''; }
    changed();
    U.check(true);
    return U.channel;
  };
  U.auto = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}').auto !== false; } catch (e) { return true; } };
  U.setAuto = (on) => { const c = cache(); c.auto = !!on; try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} if (U.live) D.liveAuto(on); };
  function cache() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function use(rel) {
    U.latest = rel;
    if (rel && rel.url) U.url = rel.url;
    if (U.status === 'downloading' || U.status === 'downloaded') return;
    U.kind = 'exe';
    U.status = rel && U.newer(rel.version, U.base) ? 'available' : 'current';
  }
  U.canDownload = () => U.self && U.kind === 'exe' && U.latest && U.latest.asset && U.newer(U.latest.version, U.base);
  // download the new exe in the background (desktop app only)
  U.download = async function () {
    if (!U.canDownload() || U.status === 'downloading' || U.status === 'downloaded') return U.status;
    U.status = 'downloading'; U.progress = 0; U.error = '';
    if (U.onchange) U.onchange();
    try {
      await D.download(U.latest.asset.url, U.latest.asset.size);
      U.status = 'downloaded';
    } catch (e) {
      U.status = 'available'; U.error = String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
      U.failed = true;
    }
    if (U.onchange) U.onchange();
    return U.status;
  };
  // close the game, swap in the new exe and start it again
  U.install = () => {
    if (U.status !== 'downloaded' || !D) return;
    if (G.booted && G.state && G.state() && G.save) try { G.save(G.state()); } catch (e) {} // only a game in progress, never the menu's showcase
    if (U.kind === 'files') {
      // reload into the new files and carry on with the same save
      if (G.booted && G.currentSlot) try { sessionStorage.setItem('pixel-datacentre-boot', JSON.stringify({ slot: G.currentSlot })); } catch (e) {}
      G.wiping = true;
      D.liveApply();
    } else D.install(true);
  };
  // the version that's ready to load (new game files or a new exe)
  U.nextVersion = () => (U.kind === 'files' ? U.liveVersion : U.latest && U.latest.version) || '';
  // force: skip the 3 hour cache (the Check now button)
  U.check = async function (force) {
    const c = cache();
    if (U.status === 'checking' || U.status === 'downloading' || U.status === 'downloaded') return U.status;
    // desktop app: new game files from the repo come first; the exe itself only if they're up to date
    if (await U.liveReady) {
      U.status = 'checking'; U.kind = 'files'; changed();
      useLive(await D.liveCheck());
      changed();
      if (U.status === 'downloading' || U.status === 'downloaded' || U.status === 'error') return U.status;
      U.status = 'idle';
    }
    if (!force && c.at && Date.now() - c.at < 3 * 3600e3 && c.rel && (c.rel.asset !== undefined)) { use(c.rel); return autoGet(); }
    U.status = 'checking'; U.error = '';
    if (U.onchange) U.onchange();
    try {
      const r = await fetch('https://api.github.com/repos/' + REPO + '/releases?per_page=10', { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) throw new Error(r.status === 403 ? 'GitHub is busy, try again later' : 'GitHub said ' + r.status);
      const list = (await r.json()).filter((x) => !x.draft && !x.prerelease);
      // the release with the highest version number in its tag or title
      let best = null;
      for (const x of list) {
        const v = parse(x.tag_name) ? x.tag_name : x.name;
        if (!parse(v)) continue;
        const P = parse(v);
        const exe = (x.assets || []).find((a) => /\.exe$/i.test(a.name));
        if (!best || U.newer(v, best.version)) best = { version: (P[3] ? P : P.slice(0, 3)).join('.'), tag: x.tag_name, name: x.name || x.tag_name, url: x.html_url, date: x.published_at, asset: exe ? { url: exe.browser_download_url, size: exe.size, name: exe.name } : null };
      }
      Object.assign(c, { at: Date.now(), rel: best });
      try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
      use(best);
    } catch (e) {
      U.status = 'error'; U.error = navigator.onLine === false ? 'You are offline' : e.message || 'Could not reach GitHub';
    }
    if (U.onchange) U.onchange();
    return autoGet();
  };
  // the desktop app fetches a new version straight away when automatic updates are on
  async function autoGet() {
    if (U.status === 'available' && U.auto() && (await U.ready) && U.canDownload() && !U.failed) await U.download();
    return U.status;
  }
  // open the release page (the desktop app sends it to your web browser)
  U.open = () => window.open(U.url, '_blank', 'noopener');
})(window.G);

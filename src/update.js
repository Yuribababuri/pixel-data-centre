// Update check: asks GitHub for the newest release and compares its version with this one.
// It only tells you; the download button opens the release page in your browser.
(function (G) {
  G.VERSION = '0.2.0'; // keep in step with package.json
  const REPO = 'Yuribababuri/pixel-data-centre';
  const KEY = 'pixel-datacentre-update';
  const U = (G.update = { status: 'idle', latest: null, url: 'https://github.com/' + REPO + '/releases/latest', error: '' });

  // "v0.3.1", "PixelGame-0.3.1.0" or "Release 0.3" -> [0,3,1]
  const parse = (s) => { const m = String(s || '').match(/(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:\.(\d+))?/); return m ? m.slice(1).map((x) => +x || 0) : null; };
  U.newer = function (a, b) { const A = parse(a), B = parse(b); if (!A || !B) return false; for (let i = 0; i < 4; i++) if (A[i] !== B[i]) return A[i] > B[i]; return false; };
  U.auto = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}').auto !== false; } catch (e) { return true; } };
  U.setAuto = (on) => { const c = cache(); c.auto = !!on; try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} };
  function cache() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function use(rel) {
    U.latest = rel;
    if (rel && rel.url) U.url = rel.url;
    U.status = rel && U.newer(rel.version, G.VERSION) ? 'available' : 'current';
  }
  // force: skip the 3 hour cache (the Check now button)
  U.check = async function (force) {
    const c = cache();
    if (!force && c.at && Date.now() - c.at < 3 * 3600e3 && c.rel) { use(c.rel); return U.status; }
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
        if (!best || U.newer(v, best.version)) best = { version: (P[3] ? P : P.slice(0, 3)).join('.'), tag: x.tag_name, name: x.name || x.tag_name, url: x.html_url, date: x.published_at };
      }
      Object.assign(c, { at: Date.now(), rel: best });
      try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
      use(best);
    } catch (e) {
      U.status = 'error'; U.error = navigator.onLine === false ? 'You are offline' : e.message || 'Could not reach GitHub';
    }
    if (U.onchange) U.onchange();
    return U.status;
  };
  // open the release page (the desktop app sends it to your web browser)
  U.open = () => window.open(U.url, '_blank', 'noopener');
})(window.G);

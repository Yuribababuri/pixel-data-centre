// Shared helpers. Classic script (no modules) so the game also runs by opening index.html directly.
window.G = window.G || {};
(function (G) {
  // Small deterministic PRNG (mulberry32) so generated content is identical on every machine.
  G.rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  G.pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  G.randInt = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  G.clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  G.fmt = function (n, dp) {
    if (!isFinite(n)) return '∞';
    const neg = n < 0;
    n = Math.abs(n);
    let s;
    if (n < 1000) s = n < 10 && dp !== 0 ? n.toFixed(dp == null ? 2 : dp) : Math.floor(n).toString();
    else {
      let i = Math.min(SUFFIX.length - 1, Math.floor(Math.log10(n) / 3));
      const v = n / Math.pow(1000, i);
      s = (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + SUFFIX[i];
    }
    return (neg ? '-' : '') + s;
  };
  G.money = (n, dp) => (n < 0 ? '-$' + G.fmt(-n, dp) : '$' + G.fmt(n, dp));
  G.dur = function (sec) {
    sec = Math.max(0, Math.round(sec));
    if (sec < 60) return sec + 's';
    if (sec < 3600) return Math.floor(sec / 60) + 'm ' + (sec % 60) + 's';
    const h = Math.floor(sec / 3600);
    if (h < 48) return h + 'h ' + Math.floor((sec % 3600) / 60) + 'm';
    return Math.floor(h / 24) + 'd ' + (h % 24) + 'h';
  };
  G.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let uidCounter = 1;
  G.uid = () => Date.now().toString(36) + '-' + (uidCounter++).toString(36) + Math.floor(Math.random() * 1e6).toString(36);
})(window.G);

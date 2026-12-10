// Pixel-art trees, pines, bushes and grass tufts, drawn pixel by pixel into small cached canvases.
// Shading is done with clustered tones and ordered dithering (no smooth gradients), lit from the top left,
// in a deep teal-to-lime palette like a forest clearing.
(function (G) {
  const FOL = (G.FOL = {});
  const cache = new Map();
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const dith = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  // leaf tones, darkest first
  const LEAF = ['#0e2a2f', '#143d3c', '#1d5a48', '#2a7a4f', '#3f9a50', '#67b84f', '#a2d65a', '#d4ef86'];
  const PINE = ['#0b2329', '#10343a', '#174a47', '#1f6150', '#2b7a55', '#46985a', '#7cbc63', '#b8e07c'];
  const BARK = ['#1a1220', '#2e1f24', '#4a3128', '#654430', '#83603f', '#a07c52'];
  const MOSS = ['#2f5a33', '#4a7d3a', '#78a845'];
  const OUT = '#0a1a1e';
  const SNOW = ['#c9d6ea', '#e8f0fb', '#ffffff'];


  // ------------------------------------------------------------------ the real-world season
  // From today's date (flipped for the southern hemisphere when the weather location is known).
  // Values blend smoothly through the year:
  //   bare: share of leaves gone from broadleaf trees, autumn: how far leaves have turned,
  //   blossom: spring flowers on trees, lush: -1 dull/dormant .. 1 vibrant summer,
  //   litter: fallen leaves on the ground, falling: leaves dropping from the trees now.
  const KEYS = [ // northern day of year
    [15, 0.92, 1, 0, -0.7, 0.35, 0], [60, 0.88, 1, 0, -0.5, 0.2, 0], [85, 0.55, 0, 0.35, -0.1, 0.08, 0],
    [115, 0.08, 0, 1, 0.5, 0.02, 0], [152, 0, 0, 0.15, 0.9, 0, 0], [201, 0, 0, 0, 1, 0, 0],
    [250, 0, 0.2, 0, 0.55, 0.08, 0.15], [293, 0.15, 0.9, 0, 0.1, 0.5, 0.8], [324, 0.55, 1, 0, -0.3, 0.85, 1],
    [344, 0.82, 1, 0, -0.6, 0.65, 0.35],
  ];
  const NAMES = [[0, 'Winter', '❄️'], [59, 'Late winter', '❄️'], [79, 'Early spring', '🌱'], [105, 'Spring', '🌸'], [135, 'Late spring', '🌷'], [152, 'Early summer', '☀️'], [182, 'Summer', '☀️'], [228, 'Late summer', '🌻'], [244, 'Early autumn', '🍂'], [274, 'Autumn', '🍁'], [305, 'Late autumn', '🍂'], [335, 'Early winter', '❄️']];
  let memo = null, memoT = 0;
  FOL.season = function () {
    const nowT = typeof performance !== 'undefined' ? performance.now() : 0;
    if (memo && nowT - memoT < 2000 && FOL.dayOverride === memo._ov) return memo;
    const st = G.state ? G.state() : null, cfg = st && st.weatherCfg;
    const q = typeof location !== 'undefined' && new URLSearchParams(location.search).get('day');
    const now = new Date();
    let day = q != null && q !== '' ? +q : Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
    if (FOL.dayOverride != null) day = FOL.dayOverride;
    const south = cfg && cfg.mode !== 'off' && cfg.lat != null && cfg.lat < 0;
    const d = ((south ? day + 182 : day) % 365 + 365) % 365;
    let a = KEYS[KEYS.length - 1], b = KEYS[0], da = a[0] - 365, db = b[0];
    for (let i = 0; i < KEYS.length; i++) { const k0 = KEYS[i], k1 = KEYS[(i + 1) % KEYS.length]; const e = i + 1 < KEYS.length ? k1[0] : k1[0] + 365; if (d >= k0[0] && d < e) { a = k0; b = k1; da = k0[0]; db = e; break; } }
    if (d < KEYS[0][0]) { a = KEYS[KEYS.length - 1]; b = KEYS[0]; da = a[0] - 365; db = b[0]; }
    const f = (d - da) / Math.max(1, db - da), v = (i) => a[i] + (b[i] - a[i]) * f;
    let nm = NAMES[0]; for (const n of NAMES) if (d >= n[0]) nm = n;
    const out = { day: d, south, name: nm[1], icon: nm[2], bare: v(1), autumn: v(2), blossom: v(3), lush: v(4), litter: v(5), falling: v(6) };
    out.key = [out.bare, out.autumn, out.blossom, out.lush, out.litter].map((x) => Math.round(x * 8)).join('.');
    out._ov = FOL.dayOverride; memo = out; memoT = nowT;
    return out;
  };
  const mixC = (a, b, t) => (G.sprites && G.sprites.mix ? G.sprites.mix(a, b, Math.max(0, Math.min(1, t))) : a);
  // greens dull towards olive and straw in the dormant months, and glow in summer
  FOL.tintGreen = function (col, se) {
    if (se.lush < 0) return mixC(col, '#7d7a52', -se.lush * 0.5);
    return mixC(col, G.sprites.shade(col, 0.12), se.lush * 0.5);
  };
  FOL.seasonLawn = function (lawn, se) {
    se = se || FOL.season();
    return lawn.map((c) => (se.lush < 0 ? mixC(c, '#9a9a5c', -se.lush * 0.55) : mixC(c, '#5ccf3a', se.lush * 0.12)));
  };
  // autumn leaf ramps, darkest first
  const AUT = [
    ['#2a1a14', '#4a2416', '#7a3416', '#a84a1a', '#d06a22', '#e8902e', '#f4b84a', '#fbe08a'], // orange
    ['#2a1016', '#4a1618', '#73201c', '#9c2c20', '#c43e28', '#de5c34', '#f08a4a', '#f8b878'], // red
    ['#2e2a12', '#4e4216', '#7a6418', '#a8881e', '#ccaa26', '#e4c43a', '#f2dc62', '#fbf0a0'], // yellow
    ['#24180f', '#3a2616', '#56381e', '#6e4a28', '#8a5e34', '#a47444', '#bc8c58', '#d4a874'], // brown
  ];
  FOL.AUT = AUT;
  FOL.leafColour = (r) => AUT[Math.floor(r * 4) % 4][3 + Math.floor((r * 37) % 4)];

  function canvas(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
  // paint a mask of tone indexes (-1 = empty) with a dark outline
  function paint(cv, buf, w, h, pal, outline) {
    const c = cv.getContext('2d');
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : buf[y * w + x]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = at(x, y);
      if (v !== -1) { c.fillStyle = typeof v === 'string' ? v : pal[v]; c.fillRect(x, y, 1, 1); }
      else if (outline && (at(x - 1, y) !== -1 || at(x + 1, y) !== -1 || at(x, y - 1) !== -1 || at(x, y + 1) !== -1)) { c.fillStyle = OUT; c.fillRect(x, y, 1, 1); }
    }
  }
  // tone from a light value 0..1 with dithering between neighbouring tones
  const tone = (l, x, y, n) => { const v = Math.max(0, Math.min(0.999, l)) * (n - 1); const i = Math.floor(v); return Math.min(n - 1, i + (v - i > dith(x, y) ? 1 : 0)); };

  // ------------------------------------------------------------------ broadleaf tree: trunk + canopy
  FOL.tree = function (variant, scale, snowy, se) {
    se = se || FOL.season();
    const key = `t${variant}-${scale}-${snowy ? 1 : 0}-${se.key}`;
    if (cache.has(key)) return cache.get(key);
    const r = G.rng(9100 + variant * 77);
    const s = scale / 10;
    // canopy: overlapping leaf clumps
    const CW = Math.round(70 * s) + 6, CH = Math.round(58 * s) + 8;
    const cx = CW / 2, cy = CH / 2 + 1;
    const clumps = [];
    const n = 7 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = r() * 0.55;
      const rad = (10 + r() * 8) * s;
      clumps.push({ x: cx + Math.cos(a) * d * (CW / 2 - rad - 2), y: cy + Math.sin(a) * d * (CH / 2 - rad - 3) - 1, r: rad, z: r() });
    }
    clumps.push({ x: cx, y: cy - 2 * s, r: 19 * s, z: 0.5 });
    clumps.sort((a, b) => a.y - b.y);
    clumps.forEach((k, i) => { k.hue = Math.floor(r() * 4); k.turn = r(); k.keep = r(); });
    const buf = new Array(CW * CH).fill(-1), owner = new Array(CW * CH).fill(-1);
    // branches: always there, only seen where the leaves have gone
    const BR = [BARK[1], BARK[2], BARK[3]];
    const limb = (x0, y0, x1, y1, w0) => { const L = Math.hypot(x1 - x0, y1 - y0); for (let t = 0; t <= L; t += 0.5) { const f = t / L, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f, ww = Math.max(1, Math.round(w0 * (1 - f * 0.7))); for (let k = 0; k < ww; k++) { const xi = Math.round(x - ww / 2 + k), yi = Math.round(y); if (xi >= 0 && yi >= 0 && xi < CW && yi < CH) buf[yi * CW + xi] = BR[k === 0 ? 2 : k === ww - 1 ? 0 : 1]; } } };
    if (se.bare > 0.05) {
      for (const k of clumps) {
        const ex = k.x + (k.x - cx) * 0.3, ey = k.y - k.r * 0.5;
        limb(cx, CH - 1, ex, ey, Math.max(2, Math.round(3 * s)));
        for (let j = 0; j < 3; j++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.2, L = k.r * (0.5 + r() * 0.6); limb(ex, ey, ex + Math.cos(a) * L, ey + Math.sin(a) * L, 1); }
      }
    }
    clumps.forEach((k, ki) => {
      for (let y = Math.floor(k.y - k.r - 2); y <= k.y + k.r + 2; y++) for (let x = Math.floor(k.x - k.r - 2); x <= k.x + k.r + 2; x++) {
        if (x < 0 || y < 0 || x >= CW || y >= CH) continue;
        const dx = (x - k.x) / k.r, dy = (y - k.y) / k.r, d = Math.hypot(dx, dy);
        const edge = 1 + (Math.sin(Math.atan2(dy, dx) * 7 + k.z * 9) * 0.07) + (((x * 13 + y * 7) % 5) - 2) * 0.03;
        if (d > edge) continue;
        // leaves thin out in clusters as the trees go bare
        const gone = k.keep * 0.55 + dith(x * 3 + ki, y * 5) * 0.45;
        if (gone < se.bare) continue;
        const nz = Math.sqrt(Math.max(0, 1 - d * d));
        let l = 0.35 + (-dx * 0.45 - dy * 0.6 + nz * 0.45) * 0.55 - (y / CH) * 0.25 + k.z * 0.08;
        if (d > 0.82) l -= 0.12; // rim
        buf[y * CW + x] = tone(l, x, y, LEAF.length); owner[y * CW + x] = ki;
      }
    });
    // little leaf clusters: highlight sprigs on the lit side, dark gaps in the shade
    for (let i = 0; i < 40 * s; i++) {
      const x = Math.floor(r() * CW), y = Math.floor(r() * CH), v = buf[y * CW + x];
      if (typeof v !== 'number' || v < 0) continue;
      const t = v >= 4 ? Math.min(7, v + 2) : Math.max(0, v - 2);
      for (const [ax, ay] of [[0, 0], [1, 0], [0, 1], [-1, 1]]) { const xx = x + ax, yy = y + ay; if (xx >= 0 && yy >= 0 && xx < CW && yy < CH && typeof buf[yy * CW + xx] === 'number' && buf[yy * CW + xx] >= 0) buf[yy * CW + xx] = t; }
    }
    // drooping leaf tips along the bottom
    for (let x = 1; x < CW - 1; x++) {
      let y = CH - 1; while (y > 0 && !(typeof buf[y * CW + x] === 'number' && buf[y * CW + x] >= 0)) y--;
      if (y <= 0 || y >= CH - 3) continue;
      if (r() < 0.35) { const len = 1 + Math.floor(r() * 2); for (let k = 1; k <= len; k++) { buf[(y + k) * CW + x] = Math.max(0, buf[y * CW + x] - 1); owner[(y + k) * CW + x] = owner[y * CW + x]; } }
    }
    // colour: summer greens (tinted for the season), autumn ramps clump by clump, spring blossom
    const greens = LEAF.map((c) => FOL.tintGreen(c, se));
    if (se.blossom > 0.1 || se.lush > 0.4) for (let i = 0; i < greens.length; i++) greens[i] = mixC(greens[i], G.sprites.shade(greens[i], 0.18), Math.max(se.blossom, 0) * 0.4);
    const bloomCol = variant % 2 ? ['#f7c6d9', '#ffe3ee', '#e89ab8'] : ['#ffffff', '#f4f0ff', '#e6dcf0'];
    for (let i = 0; i < buf.length; i++) {
      const v = buf[i]; if (typeof v !== 'number' || v < 0) continue;
      const k = clumps[owner[i]]; if (!k) { buf[i] = greens[v]; continue; }
      const x = i % CW, y = (i / CW) | 0;
      // a clump turns when the season's turn passes it; within it, some leaves lag behind
      const turned = k.turn * 0.75 + dith(x, y) * 0.25 < se.autumn;
      buf[i] = turned ? AUT[se.bare > 0.6 ? 3 : k.hue][v] : greens[v];
      if (se.blossom > 0.2 && v >= 3 && dith(x * 7, y * 3) < se.blossom * 0.4 && (x * 5 + y * 3) % 3 === 0) buf[i] = bloomCol[(x + y) % 3];
    }
    if (snowy) for (let x = 0; x < CW; x++) { let y = 0; while (y < CH && buf[y * CW + x] === -1) y++; for (let k = 0; k < 3 && y + k < CH; k++) if (buf[(y + k) * CW + x] !== -1) buf[(y + k) * CW + x] = SNOW[2 - Math.min(2, k)]; }
    const canopy = canvas(CW, CH); paint(canopy, buf, CW, CH, LEAF, true);

    // trunk with bark, moss on the shady side, roots at the base
    const TW = Math.round(12 * s) + 8, TH = Math.round(36 * s);
    const tb = new Array(TW * TH).fill(-1), mid = TW / 2, half = Math.max(3, 4 * s);
    for (let y = 0; y < TH; y++) {
      const flare = y > TH - 6 ? (y - (TH - 6)) * 0.9 : 0;
      const hw = half + flare;
      for (let x = 0; x < TW; x++) {
        const dx = (x + 0.5 - mid) / hw;
        if (Math.abs(dx) > 1) continue;
        let l = 0.55 - dx * 0.4;
        if (((x * 3 + Math.floor(y / 3)) % 5) === 0) l -= 0.25; // bark grooves
        if ((y + x * 5) % 11 === 0) l += 0.2;
        let v = BARK[tone(l, x, y, BARK.length)];
        if (dx > 0.2 && ((y * 7 + x * 3) % 9) < 4 && y > TH * 0.3) v = MOSS[(x + y) % 3];
        tb[y * TW + x] = v;
      }
    }
    const trunk = canvas(TW, TH); paint(trunk, tb, TW, TH, BARK, true);
    const out = { canopy, trunk, cw: CW, ch: CH, tw: TW, th: TH, leafy: 1 - se.bare };
    cache.set(key, out);
    return out;
  };

  // ------------------------------------------------------------------ conifer: stacked ragged tiers
  FOL.pine = function (variant, scale, snowy, se) {
    se = se || FOL.season();
    const key = `p${variant}-${scale}-${snowy ? 1 : 0}-${Math.round(se.lush * 4)}`;
    if (cache.has(key)) return cache.get(key);
    const r = G.rng(7300 + variant * 31);
    const s = scale / 10;
    const W = Math.round(36 * s) + 6, H = Math.round(64 * s) + 6;
    const buf = new Array(W * H).fill(-1), cx = W / 2;
    const tiers = 5 + Math.floor(r() * 2);
    const top = 2, bottom = H - Math.round(8 * s);
    // trunk first (only the bit under the lowest boughs shows)
    for (let y = bottom - 6; y < H; y++) for (let x = Math.floor(cx - 2 * s - 1); x <= cx + 2 * s; x++) buf[y * W + x] = 100 + tone(0.6 - (x - cx) * 0.15, x, y, BARK.length);
    for (let t = 0; t < tiers; t++) {
      const y0 = top + Math.floor(((bottom - top) * t) / (tiers + 0.6)), y1 = top + Math.floor(((bottom - top) * (t + 1.5)) / (tiers + 0.6));
      const wMax = (W / 2 - 2) * (0.35 + (0.65 * (t + 1)) / tiers);
      for (let y = y0; y <= Math.min(H - 1, y1); y++) {
        const f = (y - y0) / Math.max(1, y1 - y0);
        let hw = wMax * Math.pow(f, 0.85);
        for (let x = 0; x < W; x++) {
          const dx = x + 0.5 - cx;
          // jagged branch tips that droop at the tier's hem
          const jag = ((Math.abs(Math.round(dx)) + t * 3) % 4) * 0.6;
          if (Math.abs(dx) > hw - jag * (f > 0.75 ? 1 : 0.3)) continue;
          const side = dx / Math.max(1, hw);
          let l = 0.62 - side * 0.38 - f * 0.35 + (t / tiers) * -0.05;
          if (f < 0.25) l += 0.12; // the top of each tier catches the light
          buf[y * W + x] = tone(l, x, y, PINE.length);
        }
      }
    }
    // needle texture: short light dashes on the lit side
    for (let i = 0; i < 40 * s; i++) { const x = Math.floor(r() * W), y = Math.floor(r() * H); const v = buf[y * W + x]; if (v >= 3 && v < 100 && x + 1 < W && buf[y * W + x + 1] >= 0 && buf[y * W + x + 1] < 100) { buf[y * W + x] = Math.min(7, v + 2); buf[y * W + x + 1] = Math.min(7, v + 1); } }
    if (snowy) for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) { const v = buf[y * W + x]; if (v >= 0 && v < 100 && buf[(y - 1) * W + x] < 0 && (x + y) % 3) { buf[y * W + x] = SNOW[2]; if (y + 1 < H && buf[(y + 1) * W + x] >= 0) buf[(y + 1) * W + x] = SNOW[1]; } }
    const pal = PINE.map((c) => (se.lush < 0 ? mixC(c, '#1d3a3c', -se.lush * 0.25) : FOL.tintGreen(c, se))); for (let i = 0; i < BARK.length; i++) pal[100 + i] = BARK[i];
    const cv = canvas(W, H); paint(cv, buf, W, H, pal, true);
    const out = { cv, w: W, h: H, base: H - 1 };
    cache.set(key, out);
    return out;
  };

  // ------------------------------------------------------------------ bush: low leafy mound with fronds
  FOL.bush = function (variant, scale, snowy, flowers, se) {
    se = se || FOL.season();
    if (se.lush < 0.2 && se.blossom < 0.3) flowers = null; // shrubs only flower in the warm months
    const key = `b${variant}-${scale}-${snowy ? 1 : 0}-${flowers || ''}-${se.key}`;
    if (cache.has(key)) return cache.get(key);
    const r = G.rng(5100 + variant * 53);
    const s = scale / 10;
    const W = Math.round(30 * s) + 4, H = Math.round(22 * s) + 4;
    const buf = new Array(W * H).fill(-1);
    const clumps = [];
    for (let i = 0; i < 5; i++) clumps.push({ x: W / 2 + (r() - 0.5) * W * 0.5, y: H * 0.6 + (r() - 0.5) * H * 0.25, r: (6 + r() * 4) * s });
    clumps.sort((a, b) => a.y - b.y);
    for (const k of clumps) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x - k.x) / k.r, dy = (y - k.y) / k.r, d = Math.hypot(dx, dy);
      if (d > 1 + Math.sin(Math.atan2(dy, dx) * 6 + k.x) * 0.1 || y > H - 2) continue;
      const nz = Math.sqrt(Math.max(0, 1 - d * d));
      buf[y * W + x] = tone(0.35 + (-dx * 0.4 - dy * 0.6 + nz * 0.4) * 0.55 - (y / H) * 0.2, x, y, LEAF.length);
    }
    // fern fronds poking out of the top
    for (let i = 0; i < 4; i++) {
      let x = W / 2 + (r() - 0.5) * W * 0.6, y = H * 0.35; const vx = (r() - 0.5) * 1.4;
      for (let k = 0; k < 6 * s; k++) { const xi = Math.round(x), yi = Math.round(y); if (xi >= 0 && yi >= 0 && xi < W && yi < H) buf[yi * W + xi] = 5 + (k % 2); x += vx; y -= 0.8; }
    }
    if (flowers) for (let i = 0; i < 6; i++) { const x = 3 + Math.floor(r() * (W - 6)), y = 3 + Math.floor(r() * (H - 8)); if (buf[y * W + x] >= 0) { buf[y * W + x] = flowers; if (buf[y * W + x + 1] >= 0) buf[y * W + x + 1] = flowers; } }
    { // season: evergreen-ish, but some shrubs colour up in autumn
      const greens = LEAF.map((c) => FOL.tintGreen(c, se)), deciduous = variant % 3 === 0, hue = variant % 4;
      for (let i = 0; i < buf.length; i++) { const v = buf[i]; if (typeof v !== 'number' || v < 0) continue; const x = i % W, y = (i / W) | 0; buf[i] = deciduous && dith(x, y) < se.autumn * 0.85 ? AUT[se.bare > 0.6 ? 3 : hue][v] : greens[v]; }
    }
    if (snowy) for (let x = 0; x < W; x++) { let y = 0; while (y < H && buf[y * W + x] < 0) y++; for (let k = 0; k < 2 && y + k < H; k++) buf[(y + k) * W + x] = SNOW[2 - k]; }
    const cv = canvas(W, H); paint(cv, buf, W, H, LEAF, true);
    const out = { cv, w: W, h: H };
    cache.set(key, out);
    return out;
  };

  // ------------------------------------------------------------------ grass blades (drawn live so they sway)
  // tones for blades on a lawn: [shadow, mid, light, tip]
  FOL.bladeTones = function (lawn) {
    const sh = G.sprites && G.sprites.shade ? G.sprites.shade : (c) => c;
    return [sh(lawn[1], -0.28), sh(lawn[1], -0.1), lawn[2], sh(lawn[2], 0.3)];
  };
  // one blade, 1px wide, bending with the wind from its root
  FOL.blade = function (ctx, x, y, h, bend, tones) {
    for (let k = 0; k < h; k++) {
      const f = k / Math.max(1, h - 1), ox = Math.round(bend * f * f);
      ctx.fillStyle = k === h - 1 ? tones[3] : k < h * 0.4 ? tones[0] : f > 0.7 ? tones[2] : tones[1];
      ctx.fillRect(x + ox, y - k, 1, 1);
    }
  };
  // a tuft: a fan of blades of different heights
  FOL.tuft = function (ctx, x, y, h, bend, tones, seed) {
    const n = 3 + (seed % 3);
    for (let i = 0; i < n; i++) {
      const dx = i - (n >> 1), hh = Math.max(2, Math.round(h * (1 - Math.abs(dx) * 0.22) - ((seed >> i) & 1)));
      FOL.blade(ctx, x + dx, y, hh, bend + dx * 0.9, tones);
    }
  };
})(window.G);

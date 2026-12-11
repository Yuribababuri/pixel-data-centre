// Building exteriors: the front wall you see from the garden (brick house, steel-clad warehouse, glass office,
// concrete data centre) and the roof that covers the building while you're outside (tiles and a chimney,
// a corrugated roof with skylights, a flat roof with air-con units, or a data centre roof full of chillers).
// Everything static is drawn once into canvases; render.js adds the moving bits (fans, smoke, lights).
(function (G) {
  const T = G.TILE;
  const EXT = (G.EXT = {});
  function hashN(x, y, k) { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  const sh = (c, a) => G.sprites.shade(c, a);

  // wall-top colours per building type (the "cut" edge of walls seen from above)
  EXT.CAPS = {
    house: ['#4a3328', '#664634', '#2e1f19'],
    warehouse: ['#3e4554', '#566072', '#262b36'],
    office: ['#3b3f56', '#535873', '#25283a'],
    datacentre: ['#2e3340', '#454c5e', '#1b1f29'],
  };
  EXT.cap = (w) => EXT.CAPS[w.theme] || EXT.CAPS.house;

  const { VOID, WALL, FLOOR, DOOR } = G.TILES;
  const tileIn = (w, x, y) => (x < 0 || y < 0 || x >= w.W || y >= w.H ? VOID : w.tiles[y * w.W + x]);
  // a wall on the front (south) edge of the building: nothing below it
  EXT.isFront = (w, x, y) => { const t = tileIn(w, x, y); return (t === WALL || t === DOOR) && tileIn(w, x, y + 1) === VOID; };
  EXT.isRoof = (w, x, y) => tileIn(w, x, y) !== VOID && !EXT.isFront(w, x, y);

  // ---------------------------------------------------------------- front walls
  // c is the building's static canvas (0,0 = tile 0,0). Window rectangles are saved for the night glow.
  EXT.facade = function (c, w, x, y) {
    const px = x * T, py = y * T, th = w.theme;
    const F = (a, b, ww, hh, col) => { c.fillStyle = col; c.fillRect(px + a, py + b, ww, hh); };
    const isDoor = w.frontDoor && w.frontDoor.x === x && w.frontDoor.y === y;
    const nearDoor = w.frontDoor && Math.abs(w.frontDoor.x - x) === 1 && w.frontDoor.y === y;
    const above = G.world.room(w, x, y - 1);
    const leftEnd = !EXT.isFront(w, x - 1, y), rightEnd = !EXT.isFront(w, x + 1, y);
    const win = (a, b, ww, hh) => w.facadeWins.push([px + a, py + b, ww, hh]);
    w.facadeWins = w.facadeWins || [];
    const hv = hashN(x, y, 301);
    if (th === 'house') {
      // red brick, staggered, with mortar and a stone plinth
      F(0, 0, 32, 32, '#d8b9a0');
      for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) {
        const bx = k * 8 + (r % 2 ? 4 : 0), v = hashN(x * 8 + k, y * 8 + r, 302);
        const col = v < 0.2 ? '#a24c37' : v < 0.75 ? '#b5583f' : v < 0.93 ? '#c4674b' : '#8f412f';
        c.fillStyle = col; const x0 = Math.max(0, bx), x1 = Math.min(32, bx + 7); if (x1 > x0) { c.fillRect(px + x0, py + r * 4, x1 - x0, 3); c.fillStyle = sh(col, 0.15); c.fillRect(px + x0, py + r * 4, x1 - x0, 1); }
      }
      F(0, 28, 32, 4, '#8d8577'); F(0, 28, 32, 1, '#b3ab9c'); F(0, 31, 32, 1, '#5e574e');
      if (leftEnd) { F(0, 0, 3, 28, '#e9e2d4'); F(2, 0, 1, 28, '#c9c0ae'); }
      if (rightEnd) { F(29, 0, 3, 28, '#e9e2d4'); F(29, 0, 1, 28, '#c9c0ae'); F(25, 0, 2, 28, '#5d6472'); F(25, 0, 1, 28, '#7d8594'); F(23, 26, 6, 2, '#5d6472'); }
      if (isDoor) {
        F(5, 2, 22, 27, '#efe8da'); F(7, 4, 18, 25, '#7a3e3a'); F(7, 4, 18, 1, '#9c5650');
        F(9, 7, 6, 8, '#6a3431'); F(17, 7, 6, 8, '#6a3431'); F(9, 17, 6, 9, '#6a3431'); F(17, 17, 6, 9, '#6a3431');
        F(10, 8, 4, 2, '#ffe29a'); F(18, 8, 4, 2, '#ffe29a');
        F(21, 16, 2, 2, '#f2c230');
        F(4, 0, 24, 3, '#5e4232'); F(3, 2, 26, 1, '#2e1f19');
        F(3, 29, 26, 3, '#b3ab9c'); F(3, 29, 26, 1, '#d6cfc0');
        F(12, 1, 8, 2, '#d9d4c7'); F(14, 1, 1, 2, '#3d3d4a'); F(17, 1, 1, 2, '#3d3d4a');
        w.porch = [px + 29, py + 8];
        F(28, 6, 3, 5, '#2b2236'); F(28, 7, 3, 3, '#ffd27a');
        win(9, 8, 4, 2); win(18, 8, 4, 2);
      } else if (w.winPlan ? w.winPlan.front.has(x) : !nearDoor && hv < 0.72) {
        // sash window with a stone sill and sometimes a window box
        F(6, 4, 20, 19, '#f4efe4'); F(8, 6, 16, 15, '#8fc6e8'); F(8, 6, 16, 4, '#bfe3f7');
        F(15, 6, 2, 15, '#f4efe4'); F(8, 13, 16, 1, '#f4efe4');
        F(9, 7, 1, 5, '#ffffffaa'); F(18, 15, 4, 1, '#ffffff66');
        F(5, 22, 22, 3, '#c9c0ae'); F(5, 22, 22, 1, '#e9e2d4');
        if (hv < 0.35) { F(7, 25, 18, 3, '#7a4c27'); for (let i = 0; i < 5; i++) F(8 + i * 4, 23 + (i % 2), 2, 2, ['#ff7b9c', '#ffd166', '#f4f4f8', '#9b7bff', '#ff9f43'][(x + i) % 5]); }
        win(8, 6, 16, 15);
      } else if (nearDoor && !w.winPlan) {
        F(10, 8, 12, 10, '#f4efe4'); F(11, 9, 10, 8, '#8fc6e8'); F(15, 9, 2, 8, '#f4efe4'); win(11, 9, 10, 8);
      }
    } else if (th === 'warehouse') {
      // profiled steel cladding over a concrete plinth
      F(0, 0, 32, 32, '#8d9bab');
      for (let i = 0; i < 32; i += 4) { F(i, 0, 2, 24, '#a2afbe'); F(i + 3, 0, 1, 24, '#6f7c8c'); }
      F(0, 0, 32, 2, '#5c6878');
      F(0, 24, 32, 8, '#a7a39b'); F(0, 24, 32, 1, '#c8c4bb'); F(0, 31, 32, 1, '#6e6a62');
      for (let i = 0; i < 3; i++) if (hashN(x, i, 303) < 0.3) F(Math.floor(hashN(x, i, 304) * 30), 2, 1, 4 + Math.floor(hashN(x, i, 305) * 10), '#a0705055');
      const shutter = above && above.type === 'loading';
      if (isDoor) {
        F(7, 5, 18, 24, '#4d5a6c'); F(8, 6, 16, 23, '#6c7e94'); F(10, 8, 6, 5, '#bfe3f7'); F(20, 16, 2, 3, '#d9d4c7');
        F(9, 1, 14, 3, '#1f8a4c'); F(10, 2, 3, 1, '#c8ffd8'); F(15, 2, 6, 1, '#c8ffd8');
        F(4, 29, 24, 3, '#c8c4bb');
        w.porch = [px + 16, py + 2]; win(10, 8, 6, 5);
      } else if (shutter) {
        F(0, 3, 32, 26, '#5c6878');
        for (let r = 4; r < 28; r += 3) { F(1, r, 30, 2, '#b6c0cc'); F(1, r + 2, 30, 1, '#7d8898'); }
        F(0, 3, 32, 2, '#3e4554');
        if (leftEnd || !EXT.isFront(w, x - 1, y) || G.world.room(w, x - 1, y - 1) !== above) { F(0, 3, 3, 26, '#f2c230'); for (let r = 4; r < 28; r += 6) F(0, r, 3, 3, '#2b2236'); }
        if (rightEnd || G.world.room(w, x + 1, y - 1) !== above) { F(29, 3, 3, 26, '#f2c230'); for (let r = 4; r < 28; r += 6) F(29, r, 3, 3, '#2b2236'); }
      } else if (hv < 0.45) {
        F(5, 5, 22, 6, '#3e4554'); F(6, 6, 20, 4, '#9fd3f0'); F(13, 6, 1, 4, '#3e4554'); F(20, 6, 1, 4, '#3e4554'); win(6, 6, 20, 4);
      } else if (hv < 0.55) { F(11, 6, 10, 7, '#e9e2d4'); F(12, 7, 8, 5, '#e63946'); F(13, 9, 6, 1, '#ffffff'); }
      if (leftEnd) F(0, 0, 2, 24, '#5c6878');
      if (rightEnd) F(30, 0, 2, 24, '#5c6878');
    } else if (th === 'office') {
      // glass curtain wall with mullions, transoms and sky reflections
      F(0, 0, 32, 32, '#2e3e52');
      for (let r = 0; r < 2; r++) {
        const y0 = 3 + r * 12;
        for (let k = 0; k < 4; k++) {
          const gx = k * 8 + 1, tint = hashN(x * 4 + k, r, 306);
          F(gx, y0, 7, 11, tint < 0.2 ? '#4f7fa8' : '#5d8fb8'); F(gx, y0, 7, 3, '#86b4d8');
          if (((x * 4 + k + r * 3) % 7) < 2) { F(gx + 1, y0 + 9, 2, 1, '#c4e4f5'); F(gx + 3, y0 + 7, 2, 1, '#c4e4f5'); F(gx + 5, y0 + 5, 1, 1, '#c4e4f5'); }
          win(gx, y0, 7, 11);
        }
      }
      F(0, 0, 32, 3, '#c5ccdb'); F(0, 2, 32, 1, '#8a93a6');
      F(0, 27, 32, 5, '#8a93a6'); F(0, 27, 32, 1, '#c5ccdb'); F(0, 31, 32, 1, '#4a546c');
      if (isDoor) {
        F(2, 6, 28, 22, '#25344a'); F(4, 8, 11, 20, '#7fb0d6'); F(17, 8, 11, 20, '#7fb0d6'); F(4, 8, 11, 4, '#a8d0ec'); F(17, 8, 11, 4, '#a8d0ec');
        F(13, 14, 1, 6, '#d9d4c7'); F(18, 14, 1, 6, '#d9d4c7');
        F(-2 + 2, 0, 32, 5, '#3b3f56'); F(0, 4, 32, 1, '#25283a'); F(1, 0, 30, 1, '#6b7090');
        F(6, 1, 20, 2, '#ffd166');
        w.porch = [px + 16, py + 6]; win(4, 8, 11, 20); win(17, 8, 11, 20);
      }
    } else {
      // data centre: concrete panels, louvres, a security door and a CCTV camera
      F(0, 0, 32, 32, '#b9bdc4');
      F(0, 15, 32, 1, '#9aa0aa'); F(px % 64 === 0 ? 0 : 31, 0, 1, 28, '#9aa0aa');
      for (let i = 0; i < 6; i++) F(Math.floor(hashN(x, i, 307) * 30), Math.floor(hashN(i, x, 308) * 26), 2, 1, '#a7acb5');
      F(0, 4, 32, 3, '#2a9d8f'); F(0, 4, 32, 1, '#5ee6c8');
      F(0, 27, 32, 5, '#7d8594'); F(0, 27, 32, 1, '#9aa0aa');
      if (isDoor) {
        F(7, 9, 18, 20, '#3d4555'); F(8, 10, 16, 19, '#5b6680'); F(9, 11, 14, 1, '#7d8594'); F(9, 19, 14, 1, '#7d8594');
        F(26, 14, 4, 6, '#2b2236'); F(27, 15, 2, 1, '#3cff8a'); F(27, 17, 2, 2, '#9aa0aa');
        F(20, 19, 2, 3, '#d9d4c7');
        w.porch = [px + 16, py + 8]; w.keypad = [px + 27, py + 15];
      } else if (hv < 0.4 && !nearDoor) {
        F(5, 10, 22, 15, '#3d4555'); for (let r = 11; r < 24; r += 2) { F(6, r, 20, 1, '#8a93a6'); }
      } else if (hv < 0.5) { F(3, 9, 6, 4, '#2b2236'); F(8, 10, 3, 2, '#3d4555'); F(9, 10, 1, 1, '#ff3b3b'); w.cctv = (w.cctv || []).concat([[px + 9, py + 10]]); }
      if (leftEnd) F(0, 0, 3, 28, '#9aa0aa');
      if (rightEnd) F(29, 0, 3, 28, '#9aa0aa');
    }
    // soft shadow where the wall meets the ground
    c.fillStyle = 'rgba(20,10,40,0.0)';
  };

  // houses get between 4 and 7 windows in all: front, upstairs and back wall (skylights not counted)
  EXT.planWindows = function (w) {
    if (w.theme !== 'house' || w.winPlan) return;
    const r = G.rng(w.seed ^ 0x6a11);
    const fd = w.frontDoor;
    const front = [];
    for (let x = 1; x < w.W - 1; x++) if (EXT.isFront(w, x, w.H - 1) && !(fd && Math.abs(fd.x - x) <= 1)) front.push(x);
    const upper = front.slice();
    const back = w.windows.slice();
    const total = 4 + Math.floor(r() * 4);
    let nBack = Math.min(back.length, Math.max(1, Math.round(total * 0.3)));
    let nUpper = Math.min(upper.length, Math.floor((total - nBack) / 2));
    let nFront = Math.min(front.length, total - nBack - nUpper);
    // if one wall is short of spots, top up from the others
    while (nBack + nUpper + nFront < total && (nBack < back.length || nUpper < upper.length || nFront < front.length)) { if (nFront < front.length) nFront++; else if (nUpper < upper.length) nUpper++; else nBack++; }
    const spread = (list, k) => { const out = []; for (let i = 0; i < k; i++) out.push(list[Math.min(list.length - 1, Math.round(((i + 0.5) * list.length) / k - 0.5))]); return out; };
    w.winPlan = { front: new Set(spread(front, nFront)), upper: new Set(spread(upper, nUpper)), total };
    const keep = new Set(spread(back, nBack));
    w.windows = back.filter((q) => keep.has(q));
    w.winPlan.count = w.winPlan.front.size + w.winPlan.upper.size + w.windows.length;
  };

  // ---------------------------------------------------------------- roofs
  const PAD = (EXT.PAD = 8); // the roof overhangs the walls a little
  EXT.buildRoof = function (w) {
    const W = w.W * T + PAD * 2, H = w.H * T + PAD * 2;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const snow = document.createElement('canvas'); snow.width = W; snow.height = H;
    const c = cv.getContext('2d'), sc = snow.getContext('2d');
    const r = G.rng(w.seed ^ 0x51f7);
    const info = { cv, snow, fans: [], smoke: [], lights: [], blink: [], wins: [] };
    const roof = (x, y) => EXT.isRoof(w, x, y);
    // per column: first and last roof rows (for the ridge line)
    const top = [], bot = [];
    for (let x = 0; x < w.W; x++) { top[x] = -1; bot[x] = -1; for (let y = 0; y < w.H; y++) if (roof(x, y)) { if (top[x] < 0) top[x] = y; bot[x] = y; } }
    const F = (x, y, ww, hh, col) => { c.fillStyle = col; c.fillRect(x, y, ww, hh); };
    const S = (x, y, ww, hh, col) => { sc.fillStyle = col; sc.fillRect(x, y, ww, hh); };
    const th = w.theme;
    const pitched = th === 'house' || th === 'warehouse';
    // the area each roof tile covers, stretched over the overhang at the edges
    const rect = (x, y) => {
      let X = PAD + x * T, Y = PAD + y * T, ww = T, hh = T;
      if (!roof(x - 1, y)) { X -= PAD; ww += PAD; }
      if (!roof(x + 1, y)) ww += PAD;
      if (!roof(x, y - 1)) { Y -= PAD; hh += PAD; }
      return [X, Y, ww, hh];
    };
    const slate = r() < 0.4;
    const pal = th === 'house' ? (slate ? ['#5a6382', '#4d5572', '#6b7597', '#3f4660'] : ['#b9563d', '#a34a34', '#cf6b4c', '#8a3c2b']) : null;
    for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) {
      if (!roof(x, y)) continue;
      const [X, Y, ww, hh] = rect(x, y);
      const ridgeY = PAD + ((top[x] + bot[x] + 1) / 2) * T;
      if (th === 'house') {
        for (let yy = Y; yy < Y + hh; yy += 8) {
          const back = yy + 4 < ridgeY, course = Math.floor((yy - PAD) / 8);
          for (let xx = X - 8; xx < X + ww; xx += 8) {
            const ox = xx + (course % 2 ? 4 : 0), v = hashN(Math.floor(ox / 8), course, 310);
            let col = v < 0.15 ? pal[1] : v < 0.85 ? pal[0] : v < 0.95 ? pal[2] : pal[3];
            col = sh(col, back ? -0.16 : 0.04);
            const a = Math.max(X, ox), b = Math.min(X + ww, ox + 8);
            if (b <= a) continue;
            F(a, yy, b - a, 8, col); F(a, yy, b - a, 1, sh(col, 0.18)); F(a, yy + 6, b - a, 2, sh(col, -0.28));
            if (ox >= X) F(ox, yy, 1, 7, sh(col, -0.22));
          }
        }
        S(X, Y, ww, hh, '#f4f8ff');
      } else if (th === 'warehouse') {
        for (let xx = X; xx < X + ww; xx++) {
          const k = (xx - PAD + 64) % 6, back = false;
          F(xx, Y, 1, hh, k < 2 ? '#b4bfcc' : k < 5 ? '#99a5b4' : '#6f7c8c');
        }
        for (let yy = Y; yy < Y + hh; yy++) if (yy < ridgeY) { c.fillStyle = 'rgba(16,8,30,0.14)'; c.fillRect(X, yy, ww, 1); }
        if ((y * 17 + x * 3) % 9 === 0) F(X + 6, Y + 4, 1, 12, '#a0705066');
        // translucent skylight strips
        if (x % 4 === 2 && Math.abs(Y + hh / 2 - ridgeY) > 18) { F(X + 9, Y, 14, hh, '#cfe6f2'); for (let yy = Y; yy < Y + hh; yy += 4) F(X + 9, yy, 14, 1, '#a9cfe3'); F(X + 9, Y, 1, hh, '#7d8898'); F(X + 22, Y, 1, hh, '#7d8898'); info.lights.push([X + 16, Y + hh / 2, 14]); }
        S(X, Y, ww, hh, '#f4f8ff');
      } else {
        // flat roofs: membrane with gravel (office) or white cool-roof (data centre)
        const base = th === 'office' ? '#9e988e' : '#d6dbe2';
        F(X, Y, ww, hh, base);
        for (let i = 0; i < 26; i++) F(X + Math.floor(hashN(x, y, i + 320) * (ww - 1)), Y + Math.floor(hashN(y, x, i + 321) * (hh - 1)), 1, 1, i % 2 ? sh(base, -0.14) : sh(base, 0.12));
        if (x % 3 === 0) F(X, Y, 1, hh, sh(base, -0.08));
        if (y % 3 === 0) F(X, Y, ww, 1, sh(base, -0.08));
        S(X, Y, ww, hh, '#f4f8ff');
      }
      for (let i = 0; i < 10; i++) S(X + Math.floor(hashN(x, y, i + 330) * (ww - 4)), Y + Math.floor(hashN(y, x, i + 331) * (hh - 2)), 4, 1, '#dbe6f5');
    }
    // ridges, gutters, parapets
    for (let x = 0; x < w.W; x++) {
      if (top[x] < 0) continue;
      const X = PAD + x * T, ridgeY = Math.round(PAD + ((top[x] + bot[x] + 1) / 2) * T);
      const xl = roof(x - 1, top[x]) || top[x - 1] >= 0 ? X : X - PAD, xr = (top[x + 1] >= 0 ? X + T : X + T + PAD);
      if (pitched) {
        const cap = th === 'house' ? sh(pal[3], -0.1) : '#5c6878';
        F(xl, ridgeY - 3, xr - xl, 6, cap); F(xl, ridgeY - 3, xr - xl, 1, sh(cap, 0.3)); F(xl, ridgeY + 2, xr - xl, 1, '#1b113088');
        if (th === 'house') for (let xx = xl; xx < xr; xx += 8) F(xx, ridgeY - 3, 1, 6, sh(cap, -0.3));
        S(xl, ridgeY - 3, xr - xl, 3, '#ffffff');
      }
    }
    for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) {
      if (!roof(x, y)) continue;
      const [X, Y, ww, hh] = rect(x, y);
      const edgeC = pitched ? (th === 'house' ? '#e9e2d4' : '#5c6878') : th === 'office' ? '#d4cfc6' : '#8a93a6';
      const edgeD = pitched ? (th === 'house' ? '#b3ab9c' : '#3e4554') : th === 'office' ? '#8a8378' : '#5b6372';
      const ew = pitched ? 3 : 5;
      if (!roof(x, y - 1)) { F(X, Y, ww, ew, edgeC); F(X, Y + ew, ww, 1, edgeD); }
      if (!roof(x - 1, y)) { F(X, Y, ew, hh, edgeC); F(X + ew, Y, 1, hh, edgeD); }
      if (!roof(x + 1, y)) { F(X + ww - ew, Y, ew, hh, edgeC); F(X + ww - ew - 1, Y, 1, hh, edgeD); }
      if (!roof(x, y + 1)) {
        // gutter over the front wall (or a parapet on flat roofs), and a shadow on the wall below
        if (pitched) { F(X, Y + hh - 4, ww, 4, '#7d8594'); F(X, Y + hh - 4, ww, 1, '#b8c0cc'); }
        else { F(X, Y + hh - ew, ww, ew, edgeC); F(X, Y + hh - ew - 1, ww, 1, edgeD); }
        c.fillStyle = 'rgba(20,10,40,0.28)'; c.fillRect(X, Y + hh, ww, 5);
      }
      if (!pitched) { if (!roof(x, y - 1)) S(X, Y, ww, 2, '#ffffff'); }
    }
    // the upper storey of the front wall, under the eaves, so buildings look taller from the garden
    for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) {
      if (!roof(x, y) || !EXT.isFront(w, x, y + 1)) continue;
      const X = PAD + x * T, Y = PAD + y * T + 12, hh = 20, hv = hashN(x, y, 360);
      const le = !roof(x - 1, y), re = !roof(x + 1, y);
      const X0 = X, ww = 32;
      if (th === 'house') {
        F(X0, Y, ww, hh, '#d8b9a0');
        for (let rr = 0; rr < 5; rr++) for (let k = -1; k < 5; k++) { const bx = k * 8 + (rr % 2 ? 4 : 0), a = Math.max(0, bx), b = Math.min(32, bx + 7); if (b > a) { const v = hashN(x * 8 + k, rr, 361); F(X0 + a, Y + rr * 4, b - a, 3, v < 0.2 ? '#a24c37' : v < 0.8 ? '#b5583f' : '#c4674b'); } }
        if (w.winPlan ? w.winPlan.upper.has(x) : hv < 0.55 && !(w.frontDoor && w.frontDoor.x === x)) { F(X0 + 9, Y + 3, 14, 13, '#f4efe4'); F(X0 + 11, Y + 5, 10, 9, '#8fc6e8'); F(X0 + 11, Y + 5, 10, 3, '#bfe3f7'); F(X0 + 15, Y + 5, 2, 9, '#f4efe4'); F(X0 + 8, Y + 16, 16, 2, '#c9c0ae'); info.wins.push([X0 + 11, Y + 5, 10, 9]); }
        if (le) F(X0, Y, 3, hh, '#e9e2d4'); if (re) F(X0 + 29, Y, 3, hh, '#e9e2d4');
        // eaves with a gutter casting a shadow on the wall
        F(X0 - (le ? PAD : 0), Y - 6, ww + (le ? PAD : 0) + (re ? PAD : 0), 6, sh(pal[0], -0.1)); F(X0 - (le ? PAD : 0), Y - 2, ww + (le ? PAD : 0) + (re ? PAD : 0), 3, '#7d8594'); F(X0 - (le ? PAD : 0), Y - 2, ww + (le ? PAD : 0) + (re ? PAD : 0), 1, '#b8c0cc');
        c.fillStyle = 'rgba(20,10,40,0.25)'; c.fillRect(X0, Y + 1, ww, 3);
      } else if (th === 'warehouse') {
        F(X0, Y, ww, hh, '#8d9bab'); for (let i = 0; i < 32; i += 4) { F(X0 + i, Y, 2, hh, '#a2afbe'); F(X0 + i + 3, Y, 1, hh, '#6f7c8c'); }
        if (x % 6 === 2) { F(X0 + 2, Y + 5, 28, 9, '#2b2236'); F(X0 + 3, Y + 6, 26, 7, '#f2c230'); F(X0 + 6, Y + 8, 20, 3, '#2b2236'); }
        else if (hv < 0.3) { F(X0 + 6, Y + 6, 20, 5, '#3e4554'); F(X0 + 7, Y + 7, 18, 3, '#9fd3f0'); info.wins.push([X0 + 7, Y + 7, 18, 3]); }
        F(X0 - (le ? PAD : 0), Y - 4, ww + (le ? PAD : 0) + (re ? PAD : 0), 4, '#5c6878'); F(X0 - (le ? PAD : 0), Y - 4, ww + (le ? PAD : 0) + (re ? PAD : 0), 1, '#8a93a6');
        c.fillStyle = 'rgba(20,10,40,0.25)'; c.fillRect(X0, Y, ww, 3);
      } else if (th === 'office') {
        F(X0, Y, ww, hh, '#2e3e52');
        for (let k = 0; k < 4; k++) { const gx = X0 + k * 8 + 1; F(gx, Y + 3, 7, 14, '#5d8fb8'); F(gx, Y + 3, 7, 4, '#86b4d8'); if (((x * 4 + k) % 5) < 1) F(gx + 2, Y + 12, 3, 1, '#c4e4f5'); info.wins.push([gx, Y + 3, 7, 14]); }
        F(X0 - (le ? PAD : 0), Y - 4, ww + (le ? PAD : 0) + (re ? PAD : 0), 5, '#d4cfc6'); F(X0 - (le ? PAD : 0), Y + 1, ww + (le ? PAD : 0) + (re ? PAD : 0), 1, '#8a8378');
        F(X0, Y + 18, ww, 2, '#c5ccdb');
      } else {
        F(X0, Y, ww, hh, '#b9bdc4'); F(X0, Y + 10, ww, 1, '#9aa0aa'); if (x % 2 === 0) F(X0, Y, 1, hh, '#9aa0aa');
        if (x % 5 === 1) { F(X0 + 4, Y + 3, 24, 12, '#2a9d8f'); F(X0 + 6, Y + 5, 20, 2, '#5ee6c8'); F(X0 + 6, Y + 9, 12, 2, '#c4f5ec'); info.lights.push([X0 + 16, Y + 9, 16]); }
        F(X0 - (le ? PAD : 0), Y - 4, ww + (le ? PAD : 0) + (re ? PAD : 0), 5, '#8a93a6'); F(X0 - (le ? PAD : 0), Y + 1, ww + (le ? PAD : 0) + (re ? PAD : 0), 1, '#5b6372');
      }
      S(X0 - (le ? PAD : 0), Y - 6, ww + (le ? PAD : 0) + (re ? PAD : 0), hh + 6, 'rgba(0,0,0,0)');
      sc.clearRect(X0 - (le ? PAD : 0), Y, ww + (le ? PAD : 0) + (re ? PAD : 0), hh);
    }
    // rooftop things, placed on free roof spots
    const used = new Set();
    const spot = (wTiles, hTiles, pred, tries = 60) => {
      for (let i = 0; i < tries; i++) {
        const x = 1 + Math.floor(r() * (w.W - 1 - wTiles)), y = 1 + Math.floor(r() * (w.H - 1 - hTiles));
        let ok = true;
        for (let dy = -1; dy <= hTiles && ok; dy++) for (let dx = -1; dx <= wTiles && ok; dx++) if (!roof(x + dx, y + dy) || used.has(x + dx + ',' + (y + dy))) ok = false;
        if (ok && pred && !pred(x, y)) ok = false;
        if (!ok) continue;
        for (let dy = 0; dy < hTiles; dy++) for (let dx = 0; dx < wTiles; dx++) used.add(x + dx + ',' + (y + dy));
        return [PAD + x * T, PAD + y * T, x, y];
      }
      return null;
    };
    const shadow = (X, Y, ww, hh) => { c.fillStyle = 'rgba(20,10,40,0.3)'; c.fillRect(X + 3, Y + 4, ww, hh); };
    const ridgeRow = (x) => (top[x] + bot[x] + 1) / 2;
    if (th === 'house') {
      // chimney on the back slope, a skylight or two and maybe solar panels on the front
      const ch = spot(1, 1, (x, y) => y + 1 < ridgeRow(x));
      if (ch) {
        const [X, Y] = ch;
        shadow(X + 8, Y + 2, 16, 22);
        F(X + 8, Y - 6, 16, 26, '#8f412f');
        for (let rr = 0; rr < 6; rr++) for (let k = 0; k < 3; k++) F(X + 8 + k * 6 - (rr % 2 ? 3 : 0) + (rr % 2 ? 0 : 0), Y - 6 + rr * 4 + 3, 5, 1, '#d8b9a0');
        F(X + 6, Y - 9, 20, 4, '#8d8577'); F(X + 6, Y - 9, 20, 1, '#b3ab9c');
        F(X + 10, Y - 13, 5, 4, '#a34a34'); F(X + 17, Y - 13, 5, 4, '#a34a34'); F(X + 10, Y - 13, 5, 1, '#c4674b'); F(X + 17, Y - 13, 5, 1, '#c4674b');
        S(X + 6, Y - 10, 20, 2, '#ffffff');
        info.smoke.push([X + 13, Y - 14]);
      }
      const nSky = 1 + Math.floor(r() * 2);
      for (let i = 0; i < nSky; i++) {
        const sk = spot(1, 1, (x, y) => y > ridgeRow(x));
        if (!sk) continue;
        const [X, Y] = sk;
        F(X + 7, Y + 6, 18, 20, '#e9e2d4'); F(X + 9, Y + 8, 14, 16, '#5d8fb8'); F(X + 9, Y + 8, 14, 5, '#86b4d8'); F(X + 15, Y + 8, 2, 16, '#e9e2d4'); F(X + 10, Y + 9, 1, 6, '#ffffffaa');
        F(X + 7, Y + 26, 18, 2, '#1b113055');
        info.lights.push([X + 16, Y + 16, 18]);
      }
      if (r() < 0.6) {
        const sp = spot(2, 1, (x, y) => y > ridgeRow(x) && y > ridgeRow(x + 1));
        if (sp) {
          const [X, Y] = sp;
          shadow(X + 3, Y + 3, 58, 26);
          F(X + 3, Y + 3, 58, 26, '#c8d0db'); F(X + 4, Y + 4, 56, 24, '#24305a');
          for (let k = 0; k < 4; k++) for (let j = 0; j < 2; j++) { F(X + 5 + k * 14, Y + 5 + j * 12, 13, 11, '#2d3d75'); F(X + 5 + k * 14, Y + 5 + j * 12, 13, 2, '#4d63a8'); F(X + 7 + k * 14, Y + 8 + j * 12, 3, 1, '#7d93d8'); }
          S(X + 3, Y + 3, 58, 26, '#f4f8ff');
        }
      }
    } else if (th === 'warehouse') {
      // turbine roof vents along the ridge
      for (let x = 2; x < w.W - 1; x += 4) {
        if (top[x] < 0) continue;
        const X = PAD + x * T + 16, Y = Math.round(PAD + ridgeRow(x) * T);
        c.fillStyle = 'rgba(20,10,40,0.3)'; c.beginPath(); c.ellipse(X + 3, Y + 4, 9, 5, 0, 0, Math.PI * 2); c.fill();
        F(X - 7, Y - 8, 14, 10, '#c8d0db'); F(X - 7, Y - 8, 14, 2, '#e9eef5'); F(X - 3, Y + 2, 6, 3, '#8a93a6');
        info.fans.push({ x: X, y: Y - 3, r: 6, kind: 'turbine', sp: 2 + hashN(x, 1, 340) * 2 });
      }
      if (r() < 0.7) { const sp = spot(2, 1); if (sp) { const [X, Y] = sp; shadow(X + 6, Y + 8, 50, 18); F(X + 6, Y + 8, 50, 18, '#e9e2d4'); F(X + 6, Y + 8, 50, 3, '#ffffff'); F(X + 10, Y + 13, 42, 9, '#e63946'); F(X + 14, Y + 16, 34, 2, '#ffffff'); } }
    } else if (th === 'office') {
      // stair hut, air-con units, a glass atrium over the lobby, solar panels
      const hut = spot(2, 1);
      if (hut) { const [X, Y] = hut; shadow(X + 2, Y + 2, 60, 28); F(X + 2, Y - 6, 60, 34, '#c5ccdb'); F(X + 2, Y - 6, 60, 6, '#e3e7ef'); F(X + 2, Y - 1, 60, 1, '#8a93a6'); F(X + 40, Y + 8, 14, 20, '#5b6680'); F(X + 42, Y + 10, 10, 6, '#9fd3f0'); F(X + 8, Y + 8, 18, 8, '#3b3f56'); for (let k = 0; k < 4; k++) F(X + 9, Y + 9 + k * 2, 16, 1, '#8a93a6'); S(X + 2, Y - 6, 60, 6, '#ffffff'); }
      const nAc = 2 + Math.floor(r() * 3);
      for (let i = 0; i < nAc; i++) {
        const ac = spot(1, 1); if (!ac) continue;
        const [X, Y] = ac;
        shadow(X + 3, Y + 4, 26, 22);
        F(X + 3, Y + 2, 26, 24, '#d9dde3'); F(X + 3, Y + 2, 26, 3, '#f4f6f9'); F(X + 3, Y + 25, 26, 1, '#7d8594');
        F(X + 5, Y + 6, 22, 17, '#5b6372');
        c.fillStyle = '#3d4555'; c.beginPath(); c.arc(X + 16, Y + 14, 8, 0, Math.PI * 2); c.fill();
        info.fans.push({ x: X + 16, y: Y + 14, r: 7, kind: 'fan', sp: 6 + hashN(X, Y, 341) * 4 });
        F(X + 28, Y + 12, 6, 2, '#9aa0aa');
        S(X + 3, Y + 2, 26, 3, '#ffffff');
      }
      const lob = w.rooms.find((rm) => rm.type === 'lobby' || rm.type === 'openoffice');
      if (lob && lob.x1 - lob.x0 >= 3 && lob.y1 - lob.y0 >= 2) {
        const X = PAD + (lob.x0 + 1) * T, Y = PAD + (lob.y0 + 1) * T, ww = Math.min(3, lob.x1 - lob.x0 - 1) * T, hh = Math.min(2, lob.y1 - lob.y0 - 1) * T;
        let free = true; for (let yy = lob.y0 + 1; yy < lob.y0 + 1 + hh / T; yy++) for (let xx = lob.x0 + 1; xx < lob.x0 + 1 + ww / T; xx++) if (used.has(xx + ',' + yy) || !roof(xx, yy)) free = false;
        if (free) {
          for (let yy = lob.y0 + 1; yy < lob.y0 + 1 + hh / T; yy++) for (let xx = lob.x0 + 1; xx < lob.x0 + 1 + ww / T; xx++) used.add(xx + ',' + yy);
          F(X - 2, Y - 2, ww + 4, hh + 4, '#d4cfc6'); F(X, Y, ww, hh, '#4f7fa8');
          for (let xx = 0; xx < ww; xx += 12) F(X + xx, Y, 1, hh, '#c5ccdb');
          for (let yy = 0; yy < hh; yy += 12) F(X, Y + yy, ww, 1, '#c5ccdb');
          for (let k = 0; k < ww; k += 24) F(X + k + 4, Y + 3, 6, 1, '#c4e4f5');
          info.lights.push([X + ww / 2, Y + hh / 2, Math.max(ww, hh) * 0.7]);
          S(X - 2, Y - 2, ww + 4, hh + 4, '#f4f8ff');
        }
      }
      if (r() < 0.7) { const sp = spot(2, 2); if (sp) { const [X, Y] = sp; for (let j = 0; j < 2; j++) { shadow(X + 4, Y + 4 + j * 30, 56, 22); F(X + 4, Y + 4 + j * 30, 56, 22, '#c8d0db'); F(X + 5, Y + 5 + j * 30, 54, 20, '#24305a'); for (let k = 0; k < 4; k++) { F(X + 6 + k * 13, Y + 6 + j * 30, 12, 18, '#2d3d75'); F(X + 6 + k * 13, Y + 6 + j * 30, 12, 2, '#4d63a8'); } } S(X + 4, Y + 4, 56, 52, '#f4f8ff'); } }
    } else {
      // data centre: rows of chillers with big fans, cable trays and a comms mast
      const rows = [];
      for (let y = 1; y < w.H - 2; y += 3) rows.push(y);
      for (const y of rows) for (let x = 1; x < w.W - 2; x++) {
        if (!(roof(x, y) && roof(x + 1, y) && roof(x, y - 1) && roof(x, y + 1) && roof(x + 1, y + 1) && roof(x - 1, y) && roof(x + 2, y))) continue;
        if (used.has(x + ',' + y) || used.has(x + 1 + ',' + y)) continue;
        if ((x + y) % 3 === 2) continue;
        used.add(x + ',' + y); used.add(x + 1 + ',' + y);
        const X = PAD + x * T, Y = PAD + y * T;
        shadow(X + 2, Y + 2, 60, 28);
        F(X + 2, Y + 1, 60, 28, '#eef1f5'); F(X + 2, Y + 1, 60, 3, '#ffffff'); F(X + 2, Y + 28, 60, 1, '#7d8594'); F(X + 2, Y + 1, 1, 28, '#9aa0aa'); F(X + 61, Y + 1, 1, 28, '#9aa0aa');
        for (const k of [0, 1]) {
          const cx = X + 17 + k * 30, cy = Y + 15;
          c.fillStyle = '#5b6372'; c.beginPath(); c.arc(cx, cy, 11, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#2e3340'; c.beginPath(); c.arc(cx, cy, 10, 0, Math.PI * 2); c.fill();
          info.fans.push({ x: cx, y: cy, r: 9, kind: 'fan', sp: 7 + hashN(cx, cy, 342) * 5 });
        }
        F(X + 2, Y + 29, 60, 3, '#9aa0aa');
        S(X + 2, Y + 1, 60, 4, '#ffffff');
        // cable tray to the next unit
        F(X + 62, Y + 13, T * 0 + 4, 4, '#9aa0aa');
      }
      const mast = spot(1, 1);
      if (mast) { const [X, Y] = mast; shadow(X + 14, Y + 26, 6, 4); F(X + 15, Y - 18, 2, 44, '#7d8594'); F(X + 11, Y + 24, 10, 4, '#5b6372'); for (let k = 0; k < 4; k++) F(X + 12, Y - 12 + k * 10, 8, 1, '#9aa0aa'); info.blink.push([X + 15, Y - 20]); c.fillStyle = '#e3e7ef'; c.beginPath(); c.arc(X + 22, Y - 2, 5, 0, Math.PI * 2); c.fill(); F(X + 17, Y - 2, 5, 1, '#7d8594'); }
      for (let y = 2; y < w.H - 1; y += 3) { const X0 = PAD + T, X1 = PAD + (w.W - 1) * T; for (let xx = X0; xx < X1; xx += 2) { const tx = Math.floor((xx - PAD) / T); if (!roof(tx, y) || used.has(tx + ',' + y)) continue; F(xx, PAD + y * T + 14, 2, 4, (xx >> 1) % 2 ? '#c8d0db' : '#e3e7ef'); } }
    }
    return info;
  };

  // ---------------------------------------------------------------- yard props for each building type
  // (solid things outside: bins, dumpsters, pallets, chillers, a generator). Drawn y-sorted like trees.
  EXT.yardProps = function (w, add) {
    const r = G.rng(w.seed ^ 0x2bd9);
    const fd = w.frontDoor || { x: w.W >> 1 };
    const S = w.site;
    const kinds = { house: ['bins', 'logs', 'bike'], warehouse: ['dumpster', 'pallets', 'pallets', 'bins', 'container', 'container'], office: ['bikerack', 'bins', 'bikerack'], datacentre: ['chiller', 'chiller', 'chiller', 'generator', 'generator', 'tank'] }[w.theme] || ['bins'];
    const spots = [];
    const E = w.cottage;
    if (E) {
      if (S.kind === 'street') { for (let x = E.x0; x <= E.x1; x++) if (Math.abs(x - fd.x) > 2) spots.push([x, E.y1 + 2]); }
      else { for (let y = E.y0 + 1; y < E.y1; y++) { spots.push([E.x0 - 1, y]); spots.push([E.x1 + 1, y]); } for (let x = E.x0 + 1; x < E.x1; x++) spots.push([x, E.y0 - 1]); }
    } else if (S.kind === 'street') { for (let x = 0; x < w.W; x++) if (Math.abs(x - fd.x) > 2) spots.push([x, w.H + 1]); }
    else {
      for (let y = 1; y < w.H - 1; y++) { spots.push([-1, y]); spots.push([w.W, y]); }
      for (let x = 1; x < w.W - 1; x++) if (Math.abs(x - fd.x) > 3) spots.push([x, -1]);
      if (!S.garden) for (let y = 1; y < w.H - 1; y++) { spots.push([-3, y]); spots.push([w.W + 2, y]); }
    }
    for (const kind of kinds) for (let i = 0; i < 20; i++) { const [x, y] = spots[Math.floor(r() * spots.length)]; if (add(x, y, kind)) break; }
  };

  // ---------------------------------------------------------------- the ground: the plot and what's around it
  const EX = (EXT.EX = 8); // tiles of scenery drawn beyond the fence
  const LAWN = { suburb: ['#7ec850', '#72bb46', '#8fd65a'], park: ['#86cf5a', '#79c14f', '#9ad96a'], mountain: ['#74b04e', '#68a346', '#84c05c'], city: ['#79b85a', '#6dab50', '#89c768'], arctic: ['#e8f1fb', '#dbe7f5', '#f4f8ff'], moon: ['#8f8f9c', '#84848f', '#9c9ca8'] };
  EXT.LAWN = LAWN;
  EXT.buildGround = function (w) {
    const S = w.site, ox = S.l + EX, oy = S.t + EX;
    const TW = w.W + S.l + S.r + EX * 2, TH = w.H + S.t + S.b + EX * 2;
    const cv = document.createElement('canvas'); cv.width = TW * T; cv.height = TH * T;
    const c = cv.getContext('2d');
    const F = (x, y, ww, hh, col) => { c.fillStyle = col; c.fillRect(x, y, ww, hh); };
    const P = (tx, ty) => [(tx + ox) * T, (ty + oy) * T]; // tile -> canvas pixels
    const L = -S.l, R = w.W + S.r - 1, Tp = -S.t, B = w.H + S.b - 1;
    const inLot = (x, y) => x >= L && x <= R && y >= Tp && y <= B;
    const leafy = w.scene !== 'moon' && w.scene !== 'arctic';
    const SE = G.FOL.season(); // the real-world season tints the grass and drops leaves
    const [g0, g1, g2] = leafy ? G.FOL.seasonLawn(LAWN[w.scene] || LAWN.suburb, SE) : LAWN[w.scene] || LAWN.suburb;
    const flowerP = 0.012 + 0.07 * Math.max(0, Math.max(SE.blossom, SE.lush) * (1 - SE.bare));
    const H = (x, y, k) => hashN(x, y, k);
    // ground materials, tile by tile
    const lawnTile = (tx, ty, a, b2, cc, dark) => {
      const [X, Y] = P(tx, ty);
      F(X, Y, 32, 32, dark ? sh(a, -0.08) : a);
      for (let k = 0; k < 16; k++) { const v = H(tx * 4 + (k & 3), ty * 4 + (k >> 2), 50); if (v < 0.35) F(X + (k & 3) * 8, Y + (k >> 2) * 8, 8, 8, v < 0.17 ? b2 : sh(a, dark ? -0.04 : 0.04)); }
      if (leafy) { // grass strands baked into the ground: dark roots, light tips
        const tones = [sh(b2, -0.3), sh(b2, -0.12), cc, sh(cc, 0.3)];
        for (let k = 0; k < 10; k++) { const hx = Math.floor(H(tx, ty, k + 60) * 30), hy = 3 + Math.floor(H(ty, tx, k + 61) * 28), hh = 2 + Math.floor(H(tx, k, 62) * 4); if (k % 4 === 0) G.FOL.tuft(c, X + hx, Y + hy, hh + 1, (H(k, ty, 63) - 0.4) * 2, tones, tx * 7 + ty + k); else G.FOL.blade(c, X + hx, Y + hy, hh, (H(k, tx, 64) - 0.4) * 2, tones); }
      } else for (let k = 0; k < 6; k++) { const hx = Math.floor(H(tx, ty, k + 60) * 30), hy = Math.floor(H(ty, tx, k + 61) * 30); F(X + hx, Y + hy, 1, 2, k % 2 ? cc : b2); F(X + hx + 1, Y + hy + 1, 1, 1, b2); }
      const fl = H(tx, ty, 70);
      if (leafy && fl < flowerP) { const col = ['#ffffff', '#ffd166', '#ff9ec7', '#c9b8ff'][Math.floor(H(tx, ty, 71) * 4)]; const fx = X + 6 + Math.floor(H(tx, ty, 72) * 18), fy = Y + 6 + Math.floor(H(tx, ty, 73) * 18); for (const [dx, dy] of [[0, 0], [3, 1], [1, 3]]) { F(fx + dx, fy + dy, 2, 2, col); F(fx + dx, fy + dy + 2, 1, 1, '#4f9a3a'); } }
      else if (fl > 0.92 && fl < 0.94) { F(X + 10, Y + 14, 5, 3, '#9a9aa8'); F(X + 10, Y + 14, 5, 1, '#c8c8d0'); }
      if (leafy && SE.litter > 0.03 && !inLot(tx, ty)) { // fallen leaves (the garden inside the fence is yours to rake)
        const nL = Math.round(SE.litter * 9 * (0.4 + H(tx, ty, 75)));
        for (let k = 0; k < nL; k++) F(X + Math.floor(H(tx, ty, k + 76) * 30), Y + Math.floor(H(ty, tx, k + 77) * 30), 2 + (k % 2), 2, G.FOL.leafColour(SE.bare > 0.7 ? 0.75 + H(k, tx, 78) * 0.25 : H(k, ty, 78)));
      }
      if (w.scene === 'moon' && H(tx, ty, 74) < 0.05) { c.fillStyle = '#76768a'; c.beginPath(); c.ellipse(X + 16, Y + 16, 9, 5, 0, 0, 7); c.fill(); F(X + 9, Y + 13, 14, 1, '#aaaab8'); }
    };
    const asphalt = (tx, ty, base) => {
      const [X, Y] = P(tx, ty); base = base || '#5d6068';
      F(X, Y, 32, 32, base);
      for (let k = 0; k < 14; k++) F(X + Math.floor(H(tx, ty, k + 80) * 31), Y + Math.floor(H(ty, tx, k + 81) * 31), 1, 1, k % 2 ? sh(base, 0.12) : sh(base, -0.12));
      if (H(tx, ty, 82) < 0.06) { c.fillStyle = 'rgba(20,15,25,0.25)'; c.beginPath(); c.ellipse(X + 16, Y + 18, 9, 5, 0, 0, 7); c.fill(); }
      if (H(tx, ty, 83) < 0.05) { c.fillStyle = sh(base, -0.25); let cx = X + 4, cy = Y + 10; for (let i = 0; i < 14; i++) { c.fillRect(cx, cy, 1, 1); cx += 2; cy += H(i, tx, 84) < 0.5 ? 1 : -1; } }
    };
    const paving = (tx, ty, base) => {
      const [X, Y] = P(tx, ty); base = base || '#c9c3b6';
      F(X, Y, 32, 32, base);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const v = H(tx * 2 + i, ty * 2 + j, 85); F(X + i * 16, Y + j * 16, 15, 15, v < 0.3 ? sh(base, -0.05) : v > 0.85 ? sh(base, 0.06) : base); F(X + i * 16, Y + j * 16, 15, 1, sh(base, 0.12)); }
      F(X + 15, Y, 1, 32, sh(base, -0.18)); F(X, Y + 15, 32, 1, sh(base, -0.18)); F(X + 31, Y, 1, 32, sh(base, -0.18)); F(X, Y + 31, 32, 1, sh(base, -0.18));
    };
    const gravel = (tx, ty) => {
      const [X, Y] = P(tx, ty); F(X, Y, 32, 32, '#aaa59b');
      for (let k = 0; k < 40; k++) F(X + Math.floor(H(tx, ty, k + 90) * 31), Y + Math.floor(H(ty, tx, k + 91) * 31), 2, 1, ['#8f8a80', '#c4bfb4', '#9c978c', '#d4cfc4'][k % 4]);
    };
    const cobble = (tx, ty) => {
      const [X, Y] = P(tx, ty); F(X, Y, 32, 32, '#6e6a70');
      for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) { const bx = X + i * 8 + (j % 2 ? 4 : 0); const v = H(tx * 4 + i, ty * 4 + j, 92); if (bx < X - 4 || bx > X + 28) continue; F(Math.max(X, bx), Y + j * 8 + 1, Math.min(7, X + 32 - Math.max(X, bx)), 6, v < 0.3 ? '#8a8590' : v < 0.7 ? '#99949f' : '#a7a2ad'); F(Math.max(X, bx), Y + j * 8 + 1, Math.min(7, X + 32 - Math.max(X, bx)), 1, '#b8b3be'); }
    };
    // decide the material for every tile
    const nearSide = (tx, ty) => {
      // which side of the lot a scenery tile is on
      if (ty > B) return 'b'; if (ty < Tp) return 't'; if (tx < L) return 'l'; if (tx > R) return 'r'; return null;
    };
    const roadRows = S.road ? [B + 2, B + 3, B + 4] : [];
    const roadY0 = B + 2, roadY1 = B + 4;
    const forest = new Set(S.forest || []);
    for (let ty = Tp - EX; ty <= B + EX; ty++) for (let tx = L - EX; tx <= R + EX; tx++) {
      if (inLot(tx, ty)) {
        if (S.garden) lawnTile(tx, ty, g0, g1, g2);
        else if (w.theme === 'warehouse') { asphalt(tx, ty); const [X, Y] = P(tx, ty); if ((tx < -2 || tx > w.W + 1) && ty > 0 && ty < w.H - 1) { if (ty % 2 === 0) F(X, Y, 32, 2, '#e9e6de'); if (tx === -S.l + 1 || tx === w.W + S.r - 2) F(X, Y, 2, 32, '#e9e6de'); } }
        else if (w.theme === 'office') { if (ty > w.H && ty < B - 1 && (tx < w.frontDoor.x - 1 || tx > w.frontDoor.x + 1)) { asphalt(tx, ty, '#606470'); const [X, Y] = P(tx, ty); if (ty === w.H + 2 || ty === w.H + 4) { F(X, Y, 32, 2, '#e9e6de'); } if (tx % 2 === 0 && ty > w.H + 1 && ty < w.H + 5) F(X, Y, 2, 32, '#e9e6de'); } else paving(tx, ty); }
        else { const ring = tx >= -1 && ty >= -1 && tx <= w.W && ty <= w.H; if (ring) paving(tx, ty, '#bdbab2'); else gravel(tx, ty); }
        continue;
      }
      const side = nearSide(tx, ty);
      if (S.road && ty >= B + 1 && ty <= roadY1 + 1) { if (ty === B + 1 || ty === roadY1 + 1) paving(tx, ty, '#b9b4aa'); else asphalt(tx, ty, '#4f525b'); continue; }
      if (S.garden) {
        if (S.kind === 'street' && ty < Tp && ty >= Tp - 2) { cobble(tx, ty); continue; }
        lawnTile(tx, ty, g0, g1, g2, true);
      } else if (w.theme === 'office') { if ((tx + ty) % 9 === 0 || side === 't') paving(tx, ty); else lawnTile(tx, ty, g0, g1, g2, true); }
      else if (w.theme === 'warehouse') { if (side === 'l' || side === 'r') { if ((tx - L) % 10 === -2 || (tx - R) % 10 === 2) asphalt(tx, ty, '#4f525b'); else asphalt(tx, ty, '#686b73'); } else asphalt(tx, ty, '#686b73'); }
      else gravel(tx, ty);
    }
    // road markings, kerbs and parked cars
    if (S.road) {
      const [, ry] = P(0, roadY0);
      const X0 = 0, X1 = cv.width;
      F(X0, ry - 3, X1, 3, '#8d887e'); F(X0, ry - 3, X1, 1, '#d6d1c6');
      F(X0, (roadY1 + 1 + oy) * T, X1, 3, '#8d887e'); F(X0, (roadY1 + 1 + oy) * T, X1, 1, '#d6d1c6');
      const mid = ry + 48;
      for (let x = 8; x < X1; x += 40) F(x, mid - 1, 20, 3, '#f4efe4');
      const cr = G.rng(w.seed ^ 0x77);
      for (let x = 2; x < X1 - 80; x += 70 + Math.floor(cr() * 90)) {
        if (cr() < 0.35) continue;
        const col = G.pick(cr, ['#e63946', '#3d6fb0', '#f4f4f8', '#2a9d8f', '#ffd166', '#3d3d4a', '#9b7bff']);
        const vy = cr() < 0.5 ? ry + 6 : ry + 58;
        car(c, x, vy, col, w.theme === 'warehouse' && cr() < 0.4);
      }
      // a few street lamps
      for (let x = 40; x < X1; x += 260) { const [, py] = P(0, B + 1); F(x, py + 2, 3, 26, '#3d3d4a'); F(x - 4, py, 11, 4, '#3d3d4a'); F(x - 3, py + 3, 9, 2, '#ffe29a'); }
    }
    // neighbouring buildings, gardens, alleys and woods
    const rr = G.rng(w.seed ^ 0x5151);
    const blockRoof = (X, Y, ww, hh, kind) => {
      c.fillStyle = 'rgba(20,10,40,0.3)'; c.fillRect(X + 6, Y + 8, ww, hh);
      if (kind === 'tiles') { const col = G.pick(rr, ['#b9563d', '#5a6382', '#a34a34', '#7a5a4a']); for (let y = Y; y < Y + hh; y += 8) { const back = y < Y + hh / 2; F(X, y, ww, 8, sh(col, back ? -0.16 : 0.04)); F(X, y + 6, ww, 2, sh(col, -0.3)); for (let x = X + ((y >> 3) % 2) * 4; x < X + ww; x += 8) F(x, y, 1, 7, sh(col, -0.25)); } F(X, Y + hh / 2 - 3, ww, 6, sh(col, -0.35)); F(X, Y, ww, 2, '#e9e2d4'); F(X, Y + hh - 3, ww, 3, '#7d8594'); const chx = X + 10 + Math.floor(rr() * Math.max(1, ww - 30)); F(chx, Y + hh / 2 - 22, 12, 18, '#8f412f'); F(chx - 2, Y + hh / 2 - 24, 16, 3, '#8d8577'); }
      else if (kind === 'steel') { for (let x = X; x < X + ww; x++) { const k = (x - X) % 6; F(x, Y, 1, hh, k < 2 ? '#b4bfcc' : k < 5 ? '#99a5b4' : '#6f7c8c'); } F(X, Y + hh / 2 - 3, ww, 6, '#5c6878'); F(X, Y, ww, 3, '#5c6878'); F(X, Y + hh - 3, ww, 3, '#3e4554'); for (let x = X + 40; x < X + ww - 20; x += 96) F(x, Y + 4, 14, hh - 8, '#cfe6f2'); }
      else if (kind === 'flat') { F(X, Y, ww, hh, '#9e988e'); for (let k = 0; k < ww * hh / 60; k++) F(X + Math.floor(rr() * ww), Y + Math.floor(rr() * hh), 1, 1, '#857f75'); F(X, Y, ww, 5, '#d4cfc6'); F(X, Y + hh - 5, ww, 5, '#d4cfc6'); F(X, Y, 5, hh, '#d4cfc6'); F(X + ww - 5, Y, 5, hh, '#d4cfc6'); for (let k = 0; k < 3; k++) { const ax = X + 14 + Math.floor(rr() * Math.max(1, ww - 44)), ay = Y + 14 + Math.floor(rr() * Math.max(1, hh - 40)); F(ax, ay, 24, 20, '#d9dde3'); F(ax + 3, ay + 3, 18, 14, '#5b6372'); } }
      else if (kind === 'glass') { F(X, Y, ww, hh, '#7d8fa6'); for (let x = X + 6; x < X + ww - 6; x += 20) for (let y = Y + 6; y < Y + hh - 6; y += 20) { F(x, y, 18, 18, '#9fb8d0'); F(x, y, 18, 4, '#c4e4f5'); } F(X, Y, ww, 4, '#c5ccdb'); F(X, Y + hh - 4, ww, 4, '#4a546c'); }
      else if (kind === 'white') { F(X, Y, ww, hh, '#d6dbe2'); F(X, Y, ww, 4, '#8a93a6'); F(X, Y + hh - 4, ww, 4, '#8a93a6'); for (let x = X + 10; x < X + ww - 40; x += 44) { F(x, Y + 14, 36, 24, '#eef1f5'); c.fillStyle = '#2e3340'; c.beginPath(); c.arc(x + 10, Y + 26, 8, 0, 7); c.arc(x + 27, Y + 26, 8, 0, 7); c.fill(); } }
    };
    const snowy0 = w.scene === 'arctic';
    // a round leafy shape of about this radius (hedges, shrubs, street trees seen from above)
    const treeBlob = (X, Y, rad) => {
      const sc = Math.max(6, Math.min(16, Math.round(((rad * 2 - 4) / 30) * 10 * 1.15)));
      const b = G.FOL.bush(Math.floor(rr() * 6), sc, snowy0);
      c.drawImage(b.cv, Math.round(X - b.w / 2), Math.round(Y - b.h * 0.6));
    };
    const woods = (x0, y0, x1, y1) => { // dense forest: a dark understory, then trunks and canopies back to front
      if (x1 - x0 < 8 || y1 - y0 < 8) return;
      c.fillStyle = snowy0 ? '#c9d6ea' : '#123433'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (let i = 0; i < ((x1 - x0) * (y1 - y0)) / 90; i++) { c.fillStyle = snowy0 ? '#e8f0fb' : ['#173f3b', '#1b4a43', '#0f2c2d'][i % 3]; c.fillRect(Math.floor(x0 + rr() * (x1 - x0)), Math.floor(y0 + rr() * (y1 - y0)), 3, 2); }
      const list = [];
      for (let i = 0; i < ((x1 - x0) * (y1 - y0)) / 520; i++) list.push({ X: x0 + rr() * (x1 - x0), Y: y0 + 20 + rr() * (y1 - y0), pine: snowy0 || w.scene === 'mountain' || rr() < 0.35, v: Math.floor(rr() * 6), sc: 9 + Math.floor(rr() * 5) });
      list.sort((a, b2) => a.Y - b2.Y);
      c.save(); c.beginPath(); c.rect(x0 - 24, y0 - 60, x1 - x0 + 48, y1 - y0 + 60); c.clip();
      for (const t of list) {
        c.fillStyle = 'rgba(8,20,24,0.35)'; c.beginPath(); c.ellipse(Math.round(t.X + 4), Math.round(t.Y), 14, 5, 0, 0, 7); c.fill();
        if (t.pine) { const pn = G.FOL.pine(t.v, t.sc, snowy0); c.drawImage(pn.cv, Math.round(t.X - pn.w / 2), Math.round(t.Y - pn.base)); }
        else { const tr = G.FOL.tree(t.v, t.sc, snowy0); c.drawImage(tr.trunk, Math.round(t.X - tr.tw / 2), Math.round(t.Y - tr.th + 1)); c.drawImage(tr.canopy, Math.round(t.X - tr.cw / 2), Math.round(t.Y - tr.th - tr.ch + tr.th * 0.55)); }
      }
      c.restore();
    };
    const PX = (tx) => (tx + ox) * T, PY = (ty) => (ty + oy) * T;
    const hy0 = w.cottage ? w.cottage.y0 : 0, hy1 = w.cottage ? w.cottage.y1 + 1 : w.H; // the house's back and front rows
    const wallH = PY(hy1) - PY(hy0);
    if (S.garden) {
      if (S.kind === 'street') {
        // terraced neighbours either side, their back gardens, and the alley behind
        for (const sideX of [[PX(L - EX), PX(L)], [PX(R + 1), PX(R + EX + 1)]]) {
          const [xa, xb] = sideX;
          blockRoof(xa + 4, PY(hy0) - 6, xb - xa - 8, wallH + 4, 'tiles');
          // their front walls
          for (let x = xa + 4; x < xb - 4; x += 32) { F(x, PY(hy1 - 1) + 6, 32, 26, '#b5583f'); for (let y = 0; y < 26; y += 4) F(x, PY(hy1 - 1) + 6 + y, 32, 1, '#d8b9a0'); F(x + 8, PY(hy1 - 1) + 10, 16, 14, '#f4efe4'); F(x + 10, PY(hy1 - 1) + 12, 12, 10, '#8fc6e8'); }
          // their back gardens (shed, trampoline, washing line)
          const gy0 = PY(Tp) + 4, gy1 = PY(hy0) - 10;
          const gx = xa + 30 + rr() * Math.max(1, xb - xa - 120);
          if (rr() < 0.6) { F(gx, gy0 + 30, 54, 40, '#7fb27a'); for (let x = gx; x < gx + 54; x += 6) F(x, gy0 + 30, 1, 40, '#5f8f5a'); F(gx - 3, gy0 + 26, 60, 6, '#6b4a35'); }
          else { c.fillStyle = '#1b1130'; c.beginPath(); c.arc(gx + 30, gy0 + 60, 24, 0, 7); c.fill(); c.fillStyle = '#3d6fb0'; c.beginPath(); c.arc(gx + 30, gy0 + 60, 22, 0, 7); c.fill(); c.fillStyle = '#2b2236'; c.beginPath(); c.arc(gx + 30, gy0 + 60, 17, 0, 7); c.fill(); }
          F(xa + 10, gy0 + 110, xb - xa - 20, 1, '#f4f4f8'); for (let x = xa + 20; x < xb - 20; x += 18) F(x, gy0 + 111, 8, 10, G.pick(rr, ['#ff7b9c', '#6cc3ff', '#ffd166', '#f4f4f8']));
          if (rr() < 0.7) treeBlob(xa + (xb - xa) * (0.2 + rr() * 0.6), gy0 + 40 + rr() * 60, 18, '#3f8f48');
        }
        // across the alley: other gardens' fences and a few bins
        const ay = PY(Tp - 2);
        for (let x = 0; x < cv.width; x += 32) { F(x, ay - 14, 32, 14, '#8a5a35'); for (let k = 0; k < 32; k += 8) F(x + k, ay - 14, 1, 14, '#6b4428'); F(x, ay - 14, 32, 2, '#a8794d'); }
        for (let x = 30; x < cv.width; x += 140 + rr() * 120) { const col = G.pick(rr, ['#3f8f48', '#3d6fb0', '#3d3d4a']); F(x, ay + 6, 12, 18, col); F(x - 1, ay + 4, 14, 3, sh(col, -0.2)); }
        woods(0, 0, cv.width, ay - 20);
      } else {
        // detached: hedges and fields, woods on the forest sides, the road in front
        if (!forest.has('t')) { for (let x = 0; x < cv.width; x += 26) treeBlob(x + 13, PY(Tp) - 14, 13, '#2f6b4f'); }
        if (forest.has('t')) woods(0, 0, cv.width, PY(Tp) - 4);
        if (forest.has('l')) woods(0, 0, PX(L) - 4, PY(B + 1));
        if (forest.has('r')) woods(PX(R + 1) + 4, 0, cv.width, PY(B + 1));
        if (!forest.has('l')) { for (let y = PY(Tp); y < PY(B + 1) - 20; y += 26) treeBlob(PX(L) - 14, y + 13, 13, '#2f6b4f'); blockRoof(PX(L - EX) + 10, PY(Tp + 2), PX(L) - PX(L - EX) - 50, 5 * T, 'tiles'); }
        if (!forest.has('r')) { for (let y = PY(Tp); y < PY(B + 1) - 20; y += 26) treeBlob(PX(R + 1) + 14, y + 13, 13, '#2f6b4f'); blockRoof(PX(R + 1) + 40, PY(Tp + 3), PX(R + EX + 1) - PX(R + 1) - 50, 5 * T, 'tiles'); }
        if (S.road) for (let x = 20; x < cv.width; x += 220) blockRoof(x, PY(roadY1 + 2) + 8, 150, 3 * T, 'tiles');
      }
    } else {
      // industrial estate / business park / campus
      const kindN = w.theme === 'warehouse' ? 'steel' : w.theme === 'office' ? 'glass' : 'white';
      const big = (X, Y, ww, hh) => blockRoof(X, Y, ww, hh, rr() < 0.7 ? kindN : w.theme === 'office' ? 'flat' : 'steel');
      big(PX(L - EX) + 12, PY(Tp - EX) + 12, PX(L) - PX(L - EX) - 40, PY(B) - PY(Tp - EX) - 40);
      big(PX(R + 1) + 28, PY(Tp - EX) + 12, PX(R + EX + 1) - PX(R + 1) - 40, PY(B) - PY(Tp - EX) - 40);
      big(PX(L) + 20, PY(Tp - EX) + 12, PX(R) - PX(L) - 20, PY(Tp) - PY(Tp - EX) - 44);
      if (S.road) for (let x = 20; x < cv.width; x += 300) big(x, PY(roadY1 + 2) + 10, 240, 4 * T);
      if (w.theme === 'warehouse') { for (let i = 0; i < 4; i++) { const X = PX(R + 1) + 10 + rr() * 60, Y = PY(B) - 20 - i * 26; container(c, X, Y, G.pick(rr, ['#c0583a', '#2a7ab0', '#3f8f48', '#d9a030'])); } }
    }
    // the boundary: fences, walls and gates
    const fd = w.frontDoor || { x: w.W >> 1 };
    // sides first (they run into the corner tiles to meet the front and back), then the front and back
    // runs (stopping at the side line in the corners), then a post over every corner so nothing dangles
    const clipTo = (X, Y, x0, y0, x1, y1, draw) => { c.save(); c.beginPath(); c.rect(X + x0, Y + y0, x1 - x0, y1 - y0); c.clip(); draw(); c.restore(); };
    for (const tx of [L, R]) {
      for (let ty = Tp + 1; ty < B; ty++) { const [X, Y] = P(tx, ty); fence(c, X, Y, w, 'side', false, false); }
      { const [X, Y] = P(tx, Tp); clipTo(X, Y, 0, 16, 32, 32, () => fence(c, X, Y, w, 'side', false, false)); }
      { const [X, Y] = P(tx, B); clipTo(X, Y, 0, 0, 32, 16, () => fence(c, X, Y, w, 'side', false, false)); }
    }
    for (let tx = L; tx <= R; tx++) for (const ty of [Tp, B]) {
      const [X, Y] = P(tx, ty);
      const gate = (ty === B && tx === fd.x) || (ty === Tp && w.backGate && tx === w.backGate.x);
      const draw = () => fence(c, X, Y, w, ty === B ? 'front' : 'back', gate, true);
      if (tx === L) clipTo(X, Y, 12, 0, 32, 32, draw); else if (tx === R) clipTo(X, Y, 0, 0, 20, 32, draw); else draw();
    }
    for (const tx of [L, R]) for (const ty of [Tp, B]) { const [X, Y] = P(tx, ty); post(c, X, Y, w); }
    return { cv, ox, oy };
  };
  function car(c, x, y, col, van) {
    const F = (a, b, ww, hh, cc) => { c.fillStyle = cc; c.fillRect(x + a, y + b, ww, hh); };
    const len = van ? 64 : 50;
    F(3, 5, len, 26, 'rgba(20,10,40,0.3)');
    F(0, 0, len, 26, '#1b1130'); F(1, 1, len - 2, 24, col); F(1, 1, len - 2, 3, sh(col, 0.3)); F(1, 22, len - 2, 3, sh(col, -0.3));
    if (van) { F(len - 18, 4, 12, 18, '#2e3e52'); F(len - 16, 6, 8, 5, '#86b4d8'); F(6, 4, len - 28, 18, sh(col, 0.08)); }
    else { F(12, 4, 26, 18, sh(col, -0.12)); F(13, 5, 7, 16, '#2e3e52'); F(30, 5, 7, 16, '#2e3e52'); F(14, 6, 4, 4, '#86b4d8'); F(31, 6, 4, 4, '#86b4d8'); }
    F(len - 3, 3, 2, 4, '#fff3c4'); F(len - 3, 19, 2, 4, '#fff3c4'); F(1, 3, 2, 4, '#e63946'); F(1, 19, 2, 4, '#e63946');
  }
  function container(c, X, Y, col) {
    c.fillStyle = 'rgba(20,10,40,0.3)'; c.fillRect(X + 5, Y + 6, 90, 26);
    c.fillStyle = '#1b1130'; c.fillRect(X - 1, Y - 1, 92, 26); c.fillStyle = col; c.fillRect(X, Y, 90, 24);
    c.fillStyle = sh(col, 0.2); for (let x = X + 3; x < X + 88; x += 5) c.fillRect(x, Y + 1, 2, 22);
    c.fillStyle = sh(col, -0.3); c.fillRect(X, Y + 21, 90, 3);
  }
  EXT.car = car; EXT.container = container;
  // ------------------------------------------------------------------ the little house seen from the garden
  // Drawn once per look (snow on or off). Returns the picture, where it goes in the world, and the lit bits.
  EXT.cottage = function (w, snowy) {
    const E = w.cottage, st = E.style, key = (snowy ? 's' : '') + 'c';
    if (E.pic && E.pic.key === key) return E.pic;
    if (E.pics && E.pics[key]) return (E.pic = E.pics[key]); // both the plain and the snowy picture are kept
    const OV = 6, TOP = 18; // roof overhang at the sides, room above for the chimney
    const W2 = E.w * T + OV * 2, H2 = E.h * T + TOP;
    const cv = document.createElement('canvas'); cv.width = W2; cv.height = H2;
    const c = cv.getContext('2d');
    const F = (x, y, ww, hh, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(ww), Math.round(hh)); };
    const r = G.rng(w.seed ^ 0x5eed), H = (x, y) => hashN(x | 0, y | 0, 17);
    const WH = 54;                       // front wall height
    const gy = H2;                       // ground line (bottom of the footprint)
    const wy = gy - WH;                  // top of the wall
    const ry0 = TOP, ry1 = wy + 6;       // roof: from the ridge down to the eaves
    const doorX = OV + (E.door.x - E.x0) * T + 16; // centre of the door
    const [rc, rl] = st.roof, wall = st.wall, trim = st.trim;
    const wins = [];
    // ---- wall
    F(OV, wy, E.w * T, WH, sh(wall, -0.35));
    F(OV + 1, wy, E.w * T - 2, WH - 1, wall);
    if (st.brick) { for (let y = wy + 2; y < gy - 6; y += 5) for (let x = OV + 1 + ((y / 5) % 2 ? 0 : 5); x < OV + E.w * T - 1; x += 10) F(x, y, 9, 4, H(x, y) < 0.3 ? sh(wall, 0.08) : H(y, x) < 0.25 ? sh(wall, -0.1) : wall); for (let y = wy + 1; y < gy - 6; y += 5) F(OV + 1, y + 4, E.w * T - 2, 1, sh(wall, -0.22)); }
    else { for (let i = 0; i < E.w * 40; i++) F(OV + 1 + r() * (E.w * T - 3), wy + 1 + r() * (WH - 8), 1, 1, r() < 0.5 ? sh(wall, -0.06) : sh(wall, 0.06)); F(OV + 1, wy, 3, WH, trim); F(OV + E.w * T - 4, wy, 3, WH, trim); }
    F(OV, gy - 6, E.w * T, 6, '#8d887e'); F(OV, gy - 6, E.w * T, 1, '#b9b4aa'); // plinth
    F(OV + 1, wy, E.w * T - 2, 3, 'rgba(20,10,40,0.25)'); // shade under the eaves
    // ---- windows on the wall (with shutters and a window box)
    const spots = [];
    for (let x = E.x0 + 1; x <= E.x1 - 1; x++) if (Math.abs(x - E.door.x) > 1) spots.push(x);
    const left = spots.filter((x) => x < E.door.x), right = spots.filter((x) => x > E.door.x);
    const wallWins = [];
    // a window every few tiles along the front, so a big house doesn't have bare walls
    for (const side of [left, right]) { if (!side.length) continue; const ord = side[0] < E.door.x ? side.slice().reverse() : side; for (let k = 0; k < ord.length; k += 3) wallWins.push(ord[k]); }
    const win = (cx, y, ww, hh, shutters, box) => {
      const x = cx - ww / 2;
      F(x - 2, y - 2, ww + 4, hh + 4, trim); F(x, y, ww, hh, '#5a7fa8'); F(x, y, ww, hh / 2, '#8fc6e8'); F(x + 1, y + 1, 3, 3, '#e6f6ff');
      F(cx - 1, y, 2, hh, trim); F(x, y + hh / 2 - 1, ww, 2, trim);
      if (shutters) { F(x - 7, y - 1, 5, hh + 2, st.door); F(x + ww + 2, y - 1, 5, hh + 2, st.door); for (let k = 2; k < hh; k += 3) { F(x - 7, y + k, 5, 1, sh(st.door, -0.25)); F(x + ww + 2, y + k, 5, 1, sh(st.door, -0.25)); } }
      if (box) { F(x - 3, y + hh + 2, ww + 6, 4, '#7a4c27'); for (let k = 0; k < ww + 4; k += 3) F(x - 2 + k, y + hh - 1, 2, 3, ['#ff7b9c', '#ffd166', '#f4f4f8', '#9b7bff'][(k / 3) % 4 | 0]); F(x - 3, y + hh + 1, ww + 6, 1, '#3f9b4f'); }
      wins.push([x, y, ww, hh]);
    };
    for (const tx of wallWins) win(OV + (tx - E.x0) * T + 16, wy + 14, 16, 18, true, true);
    // ---- the front door, its canopy and a lamp
    F(doorX - 10, gy - 38, 20, 32, trim);
    F(doorX - 8, gy - 36, 16, 30, st.door); F(doorX - 8, gy - 36, 16, 2, sh(st.door, 0.3)); F(doorX - 6, gy - 32, 5, 10, sh(st.door, -0.18)); F(doorX + 1, gy - 32, 5, 10, sh(st.door, -0.18)); F(doorX - 6, gy - 19, 12, 8, sh(st.door, -0.18));
    F(doorX + 4, gy - 22, 2, 2, '#ffd166'); F(doorX - 3, gy - 34, 6, 3, '#8fc6e8');
    F(doorX - 14, gy - 44, 28, 5, sh(rc, -0.2)); F(doorX - 13, gy - 44, 26, 2, rl); F(doorX - 13, gy - 40, 2, 4, trim); F(doorX + 11, gy - 40, 2, 4, trim);
    F(doorX + 13, gy - 34, 4, 6, '#2b2236'); F(doorX + 14, gy - 33, 2, 3, '#ffd27a');
    // ---- the roof: rows of shingles, darker at the eaves, a ridge on top
    F(0, ry0, W2, ry1 - ry0, sh(rc, -0.4));
    for (let y = ry0 + 1; y < ry1 - 1; y += 4) {
      const f = (y - ry0) / (ry1 - ry0), col = sh(rc, 0.12 - f * 0.25);
      F(1, y, W2 - 2, 4, col);
      for (let x = 1 + ((y >> 2) % 2) * 4; x < W2 - 1; x += 8) { F(x, y + 3, 7, 1, sh(col, -0.25)); F(x + 1, y, 1, 1, sh(col, 0.18)); }
    }
    F(0, ry0, W2, 4, sh(rc, -0.3)); F(2, ry0 + 1, W2 - 4, 1, rl);   // ridge
    F(0, ry0, 3, ry1 - ry0, sh(rc, -0.45)); F(W2 - 3, ry0, 3, ry1 - ry0, sh(rc, -0.45)); // hips
    F(0, ry1 - 3, W2, 3, sh(rc, -0.5)); F(0, ry1, W2, 2, 'rgba(20,10,40,0.35)'); // eaves and their shadow
    // a gable over the door, with a little round window
    let extra = 0;
    if (st.gable) {
      const gw = 44, gh = Math.min(34, ry1 - ry0 - 6);
      for (let k = 0; k < gh; k++) { const hw = Math.round((gw / 2) * (k / gh)); F(doorX - hw - 2, ry1 - gh + k, hw * 2 + 4, 1, k === gh - 1 ? sh(rc, -0.5) : sh(rc, -0.35)); F(doorX - hw, ry1 - gh + k, hw * 2, 1, wall); }
      c.fillStyle = trim; c.beginPath(); c.arc(doorX, ry1 - gh * 0.42, 6, 0, 7); c.fill(); c.fillStyle = '#8fc6e8'; c.beginPath(); c.arc(doorX, ry1 - gh * 0.42, 4, 0, 7); c.fill(); F(doorX - 4, ry1 - gh * 0.42 - 0.5, 8, 1, trim);
      wins.push([doorX - 4, ry1 - gh * 0.42 - 4, 8, 8]); extra++;
    }
    // dormer windows in the roof (enough that the house has 4 to 7 windows in all)
    const need = Math.max(st.dormers, 4 - wallWins.length - extra);
    const dSpots = (wallWins.length ? wallWins : [E.x0 + 1, E.x1 - 1]).slice(0, Math.min(need, 3));
    if (dSpots.length < need && wallWins.length) dSpots.push(E.door.x + (st.gable ? 3 : 0));
    for (const tx of dSpots.slice(0, Math.min(need, 7 - wallWins.length - extra))) {
      const cx = OV + (tx - E.x0) * T + 16, y = ry0 + Math.max(6, (ry1 - ry0) * 0.3);
      F(cx - 11, y - 6, 22, 6, sh(rc, -0.45)); F(cx - 12, y - 7, 24, 3, rl);
      F(cx - 9, y, 18, 18, sh(wall, -0.3)); F(cx - 8, y, 16, 17, wall);
      win(cx, y + 3, 10, 11, false, false);
    }
    // chimney with a pot
    const chx = st.chimney ? W2 - OV - 34 : OV + 20;
    F(chx - 1, ry0 - 15, 16, 28, '#4e2a20'); F(chx, ry0 - 14, 14, 27, '#a85a3f'); for (let y = ry0 - 12; y < ry0 + 12; y += 4) F(chx, y, 14, 1, '#7a3e2c'); F(chx - 2, ry0 - 17, 18, 4, '#6e6a70'); F(chx + 3, ry0 - 21, 7, 5, '#c0583a');
    // snow on the roof
    if (snowy) { for (let y = ry0; y < ry1 - 3; y += 4) F(2, y, W2 - 4, 2, 'rgba(255,255,255,0.85)'); F(0, ry0 - 1, W2, 4, '#ffffff'); F(chx - 2, ry0 - 19, 18, 3, '#ffffff'); F(doorX - 14, gy - 46, 28, 2, '#ffffff'); }
    const X0 = E.x0 * T - OV, Y0 = E.y0 * T - TOP;
    E.pics = E.pics || {};
    E.pics[key] = E.pic = { key, cv, x: X0, y: Y0, wins: wins.map(([x, y, ww, hh]) => [X0 + x, Y0 + y, ww, hh]), smoke: [X0 + chx + 6, Y0 + ry0 - 22], lamp: [X0 + doorX + 15, Y0 + gy - 31], door: [X0 + doorX, Y0 + gy - 20] };
    return E.pic;
  };

  // a corner post, matching the boundary's style
  function post(c, X, Y, w) {
    const F = (a, b, ww, hh, col) => { c.fillStyle = col; c.fillRect(X + a, Y + b, ww, hh); };
    const S = w.site, th = w.theme;
    F(11, 29, 12, 3, '#00000026'); // shadow at the foot
    if (S.garden) {
      const moon = w.scene === 'moon', picket = (S.kind === 'detached' && !moon) || S.kind === 'woods';
      if (picket) { F(10, 3, 12, 27, moon ? '#7a7e8c' : '#c9b48f'); F(11, 4, 10, 25, moon ? '#b8bcc8' : '#f4ead8'); F(11, 4, 3, 25, '#ffffff55'); F(9, 1, 14, 4, moon ? '#7a7e8c' : '#c9b48f'); F(10, 1, 12, 2, moon ? '#d0d4de' : '#fffaf0'); }
      else { F(9, 1, 14, 29, '#4e3020'); F(10, 2, 12, 27, '#7a4c2c'); F(10, 2, 3, 27, '#9a6a40'); F(9, 0, 14, 3, '#5a3a22'); }
    } else if (th === 'warehouse') { F(11, 0, 10, 30, '#2e3833'); F(12, 1, 8, 28, '#5f7268'); F(12, 1, 2, 28, '#7f9288'); }
    else if (th === 'office') { F(8, 8, 16, 22, '#2f6b4f'); F(9, 9, 14, 20, '#3f8f48'); F(11, 11, 5, 3, '#58c063'); }
    else { F(12, 0, 8, 30, '#3d4555'); F(13, 1, 6, 28, '#7d8594'); F(13, 1, 2, 28, '#c8d0db'); F(11, 0, 10, 3, '#5b6372'); }
  }
  // one tile of boundary
  function fence(c, X, Y, w, where, gate, horiz) {
    const F = (a, b, ww, hh, col) => { c.fillStyle = col; c.fillRect(X + a, Y + b, ww, hh); };
    const th = w.theme, S = w.site;
    if (S.garden) {
      const moon = w.scene === 'moon';
      const picket = where === 'front' || (S.kind === 'detached' && !moon) || S.kind === 'woods';
      const fc = moon ? '#b8bcc8' : '#f4ead8', fdk = moon ? '#7a7e8c' : '#c9b48f';
      if (!horiz) {
        if (picket) { F(12, 0, 8, 32, fdk); F(13, 0, 6, 32, fc); F(13, 0, 1, 32, '#ffffff66'); F(11, 8, 10, 3, fdk); F(11, 22, 10, 3, fdk); }
        else { F(10, 0, 12, 32, '#6b4428'); F(11, 0, 10, 32, '#8a5a35'); for (let k = 0; k < 32; k += 8) F(11, k, 10, 1, '#6b4428'); F(11, 0, 2, 32, '#a8794d'); }
        return;
      }
      if (gate) {
        const gc = picket ? fc : '#8a5a35', gd = picket ? fdk : '#6b4428';
        // your front gate onto the street stands open (the way out to the neighbourhood)
        if (where === 'front' && S.road) { F(1, 4, 4, 24, gd); F(27, 4, 4, 24, gd); F(27, 6, 3, 22, gc); F(28, 10, 1, 16, gd); F(5, 6, 3, 22, gc); F(6, 10, 1, 16, gd); F(1, 1, 4, 3, gc); F(27, 1, 4, 3, gc); return; }
        F(2, 4, 4, 24, gd); F(26, 4, 4, 24, gd); F(6, 12, 20, 3, gc); F(6, 22, 20, 3, gc); F(15, 12, 2, 13, gc); F(2, 1, 28, 4, gc); return;
      }
      if (picket) { F(0, 13, 32, 3, fdk); F(0, 22, 32, 3, fdk); for (let i = 0; i < 4; i++) { F(2 + i * 8, 6, 5, 22, fc); F(3 + i * 8, 4, 3, 2, fc); F(6 + i * 8, 7, 1, 21, fdk); } F(0, 28, 32, 3, '#00000022'); }
      else { F(0, 2, 32, 26, '#8a5a35'); for (let k = 0; k < 32; k += 8) F(k, 2, 1, 26, '#6b4428'); F(0, 2, 32, 2, '#a8794d'); F(0, 26, 32, 2, '#5a3a22'); F(0, 28, 32, 3, '#00000022'); }
      return;
    }
    if (th === 'warehouse') {
      // steel palisade
      if (!horiz) { F(13, 0, 6, 32, '#3e4a44'); for (let k = 0; k < 32; k += 5) F(12, k, 8, 3, '#5f7268'); F(14, 0, 1, 32, '#7f9288'); return; }
      if (gate) { F(0, 10, 32, 14, '#f2c230'); for (let k = 0; k < 32; k += 8) F(k, 10, 4, 14, '#2b2236'); F(0, 10, 32, 2, '#ffe066'); return; }
      F(0, 12, 32, 2, '#3e4a44'); F(0, 22, 32, 2, '#3e4a44'); for (let k = 1; k < 32; k += 5) { F(k, 4, 3, 24, '#5f7268'); F(k + 1, 2, 1, 2, '#5f7268'); F(k, 4, 1, 24, '#7f9288'); } F(0, 28, 32, 3, '#00000022');
    } else if (th === 'office') {
      // low hedge with black railings
      if (!horiz) { F(9, 0, 14, 32, '#2f6b4f'); F(10, 0, 12, 32, '#3f8f48'); for (let k = 0; k < 32; k += 6) F(12 + (k % 4), k, 4, 3, '#58c063'); return; }
      if (gate) { F(0, 26, 32, 3, '#c5ccdb'); F(2, 6, 3, 22, '#2b2236'); F(27, 6, 3, 22, '#2b2236'); return; }
      F(0, 14, 32, 16, '#2f6b4f'); F(0, 14, 32, 14, '#3f8f48'); for (let k = 0; k < 32; k += 6) F(k + 1, 15 + (k % 4), 4, 3, '#58c063');
      F(0, 6, 32, 2, '#2b2236'); for (let k = 2; k < 32; k += 6) F(k, 6, 2, 10, '#2b2236');
    } else {
      // tall mesh security fence with barbed wire
      if (!horiz) { F(14, 0, 4, 32, '#7d8594'); for (let k = 0; k < 32; k += 4) { F(8, k, 16, 1, '#9aa0aa'); } F(10, 0, 1, 32, '#c8d0db'); return; }
      if (gate) { F(2, 2, 4, 26, '#3d4555'); F(6, 14, 24, 4, '#f4f4f8'); for (let k = 6; k < 30; k += 8) F(k, 14, 4, 4, '#e63946'); F(1, 0, 6, 4, '#ffd166'); return; }
      for (let k = 0; k < 32; k += 3) { F(k, 4, 1, 24, '#9aa0aa'); F(0, 4 + (k % 24), 32, 1, '#9aa0aa55'); }
      F(0, 2, 32, 2, '#7d8594'); for (let k = 0; k < 32; k += 4) { F(k, 0, 2, 1, '#c8d0db'); F(k + 2, 1, 1, 1, '#5b6372'); }
      if (((X / 32) | 0) % 4 === 0) F(14, 2, 4, 26, '#5b6372');
      F(0, 28, 32, 3, '#00000022');
    }
  }
})(window.G);

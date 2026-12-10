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
      } else if (!nearDoor && hv < 0.72) {
        // sash window with a stone sill and sometimes a window box
        F(6, 4, 20, 19, '#f4efe4'); F(8, 6, 16, 15, '#8fc6e8'); F(8, 6, 16, 4, '#bfe3f7');
        F(15, 6, 2, 15, '#f4efe4'); F(8, 13, 16, 1, '#f4efe4');
        F(9, 7, 1, 5, '#ffffffaa'); F(18, 15, 4, 1, '#ffffff66');
        F(5, 22, 22, 3, '#c9c0ae'); F(5, 22, 22, 1, '#e9e2d4');
        if (hv < 0.35) { F(7, 25, 18, 3, '#7a4c27'); for (let i = 0; i < 5; i++) F(8 + i * 4, 23 + (i % 2), 2, 2, ['#ff7b9c', '#ffd166', '#f4f4f8', '#9b7bff', '#ff9f43'][(x + i) % 5]); }
        win(8, 6, 16, 15);
      } else if (nearDoor) {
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
        if (hv < 0.55 && !(w.frontDoor && w.frontDoor.x === x)) { F(X0 + 9, Y + 3, 14, 13, '#f4efe4'); F(X0 + 11, Y + 5, 10, 9, '#8fc6e8'); F(X0 + 11, Y + 5, 10, 3, '#bfe3f7'); F(X0 + 15, Y + 5, 2, 9, '#f4efe4'); F(X0 + 8, Y + 16, 16, 2, '#c9c0ae'); info.wins.push([X0 + 11, Y + 5, 10, 9]); }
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
    const kinds = { house: ['bins', 'logs', 'bike'], warehouse: ['dumpster', 'pallets', 'pallets', 'bins'], office: ['bikerack', 'bins', 'planter'], datacentre: ['chiller', 'chiller', 'chiller', 'generator', 'tank'] }[w.theme] || ['bins'];
    const sides = [];
    for (let y = 1; y < w.H - 1; y++) { sides.push([-1, y]); sides.push([w.W, y]); }
    for (let x = 1; x < w.W - 1; x++) if (Math.abs(x - fd.x) > 3) sides.push([x, -1]);
    for (const kind of kinds) {
      for (let i = 0; i < 20; i++) {
        const [x, y] = sides[Math.floor(r() * sides.length)];
        if (add(x, y, kind)) break;
      }
    }
  };
})(window.G);

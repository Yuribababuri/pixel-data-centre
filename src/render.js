// World renderer: camera that follows the player, cached floor/wall layer, y-sorted sprites,
// animated LEDs/fans/screens, day/night sky in the windows and night lighting.
(function (G) {
  const T = G.TILE;
  const SP = G.sprites;
  const R = (G.render = {});
  let cv, ctx, light, lctx, scale = 2;
  const T_ = 32;
  const cam = { x: 0, y: 0 };
  const particles = [];
  const cat = { x: 0, y: 0, tx: 0, ty: 0, wait: 0, dir: 'right', placed: false };

  R.init = function (canvas) { cv = canvas; ctx = cv.getContext('2d'); light = document.createElement('canvas'); lctx = light.getContext('2d'); };
  R.resize = function (sw, sh) {
    scale = (sw > 1700 ? 3 : 2) * (R.gfx().chunky ? 2 : 1);
    cv.width = Math.max(200, Math.floor(sw / scale)); cv.height = Math.max(150, Math.floor(sh / scale));
    cv.style.width = cv.width * scale + 'px'; cv.style.height = cv.height * scale + 'px';
    light.width = cv.width; light.height = cv.height;
  };
  R.cam = cam;
  // graphics settings (saved with the game): retro pixel filter, chunky pixels, depth layers
  R.gfx = () => { const s = G.state && G.state(); if (!s) return { retro: true, chunky: false, depth: true }; return (s.gfx = Object.assign({ retro: true, chunky: false, depth: true }, s.gfx)); };
  R.toWorld = (clientX, clientY) => { const r = cv.getBoundingClientRect(); return { x: ((clientX - r.left) / r.width) * cv.width + cam.x, y: ((clientY - r.top) / r.height) * cv.height + cam.y }; };
  R.toScreen = (wx, wy) => { const r = cv.getBoundingClientRect(); return { x: r.left + ((wx - cam.x) * r.width) / cv.width, y: r.top + ((wy - cam.y) * r.height) / cv.height }; };

  // ---------------------------------------------------------------- DOM text above the world
  function domText(wx, wy, text, cls, color, ms) {
    const p = R.toScreen(wx, wy);
    const el = document.createElement('div');
    el.className = cls; el.textContent = text; if (color) el.style.color = color;
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), ms);
  }
  R.spawnFloater = (m, text, color) => { const c = G.chassisById[m.type]; domText((m.x + c.w / 2) * T, m.y * T - 30, text, 'floater', color, 1600); };
  R.sayAt = (x, y, text) => domText(x, y, text, 'bubble', null, 2200);
  R.say = (s, text) => domText(s.player.x, s.player.y - 50, text, 'bubble', null, 2600);

  // ---------------------------------------------------------------- static layer (floors, walls)
  const GROUND = { suburb: ['#7ec850', '#72bb46'], city: ['#5f6470', '#585d69'], park: ['#86cf5a', '#79c14f'], mountain: ['#717688', '#686d7e'], arctic: ['#eef6ff', '#dde9f6'], moon: ['#8f8f9c', '#84848f'] };
  function hashN(x, y, k) { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  let CAP = '#45375a', CAP2 = '#56466e', CAP3 = '#2b2236';
  function floorTile(c, w, x, y, rm) {
    const st = G.ROOMS[rm ? rm.type : 'hall'];
    const px = x * T, py = y * T;
    const [c0, c1] = st.c;
    const F = (a, b, ww, hh, col) => { c.fillStyle = col; c.fillRect(px + a, py + b, ww, hh); };
    const H = (k) => hashN(x, y, k);
    switch (st.floor) {
      case 'wood': {
        // planks of different lengths and tones, with grain, knots and nail heads
        const tones = [c0, c1, SP.shade(c0, 0.07), SP.shade(c1, -0.07)];
        for (let k = 0; k < 4; k++) {
          const row = y * 4 + k, off = Math.floor(hashN(row, 0, 11) * 48);
          let xx = -((px + off) % 48);
          while (xx < 32) {
            const plank = Math.floor((px + xx + off) / 48), col = tones[Math.floor(hashN(plank, row, 12) * 4)];
            const a0 = Math.max(0, xx), a1 = Math.min(32, xx + 48);
            F(a0, k * 8, a1 - a0, 8, col);
            F(a0, k * 8, a1 - a0, 1, SP.shade(col, 0.14));
            for (let g = 0; g < 2; g++) { const gy = k * 8 + 2 + Math.floor(hashN(plank, row, 13 + g) * 4); const gx = a0 + Math.floor(hashN(plank, row, 15 + g) * Math.max(1, a1 - a0 - 8)); F(gx, gy, 6 + g * 3, 1, SP.shade(col, -0.09)); }
            if (hashN(plank, row, 17) < 0.12) { const kx = a0 + Math.floor(hashN(plank, row, 18) * Math.max(1, a1 - a0 - 3)); F(kx, k * 8 + 3, 3, 2, SP.shade(col, -0.22)); F(kx + 1, k * 8 + 3, 1, 1, SP.shade(col, -0.35)); }
            if (xx > 0) { F(xx, k * 8, 1, 7, SP.shade(col, -0.3)); F(xx + 2, k * 8 + 2, 1, 1, SP.shade(col, -0.35)); F(xx + 2, k * 8 + 5, 1, 1, SP.shade(col, -0.35)); }
            xx += 48;
          }
          F(0, k * 8 + 7, 32, 1, SP.shade(c0, -0.3));
        }
        break;
      }
      case 'carpet':
        F(0, 0, 32, 32, c0);
        for (let yy = 0; yy < 32; yy += 2) for (let xx = (yy >> 1) % 2; xx < 32; xx += 2) F(xx, yy, 1, 1, SP.shade(c0, -0.05));
        for (let k = 0; k < 14; k++) F(Math.floor(H(k) * 31), Math.floor(hashN(y, x, k) * 31), 1, 1, k % 3 ? c1 : SP.shade(c0, 0.12));
        break;
      case 'checker': {
        F(0, 0, 32, 32, c0); F(0, 0, 16, 16, c1); F(16, 16, 16, 16, c1);
        F(0, 15, 32, 1, SP.shade(c1, -0.18)); F(15, 0, 1, 32, SP.shade(c1, -0.18)); F(0, 31, 32, 1, SP.shade(c1, -0.18)); F(31, 0, 1, 32, SP.shade(c1, -0.18));
        F(2, 2, 4, 1, '#ffffffaa'); F(2, 3, 1, 2, '#ffffff77'); F(18, 18, 4, 1, '#ffffff88');
        if (H(19) < 0.15) F(6 + Math.floor(H(20) * 18), 6 + Math.floor(H(21) * 18), 3, 2, '#00000014');
        break;
      }
      case 'tile':
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const col = hashN(x * 4 + i, y * 4 + j, 22) < 0.2 ? c1 : c0; F(i * 8, j * 8, 7, 7, col); F(i * 8, j * 8, 7, 1, SP.shade(col, 0.4)); }
        c.fillStyle = SP.shade(c1, -0.15); for (let k = 0; k < 4; k++) { c.fillRect(px + k * 8 + 7, py, 1, 32); c.fillRect(px, py + k * 8 + 7, 32, 1); }
        F(1, 1, 3, 1, '#ffffff');
        break;
      case 'marble':
        F(0, 0, 32, 32, (x + y) % 2 ? c0 : c1); F(0, 0, 32, 1, '#ffffff55'); F(0, 31, 32, 1, SP.shade(c1, -0.12)); F(31, 0, 1, 32, SP.shade(c1, -0.12));
        if (H(3) < 0.4) { let vx = Math.floor(H(1) * 20), vy = 0; c.fillStyle = SP.shade(c1, -0.07); while (vy < 32) { c.fillRect(px + vx, py + vy, 1, 1); vx += Math.floor(H(vy + 2) * 3) - 1 + (H(1) < 0.5 ? 1 : 0); vy += 1 + Math.floor(H(vy + 40) * 2); if (vx < 0 || vx > 30) break; } }
        F(3, 3, 5, 1, '#ffffffaa');
        break;
      case 'raised': {
        F(0, 0, 32, 32, c0); F(0, 0, 32, 2, SP.shade(c0, 0.25)); F(0, 30, 32, 2, SP.shade(c0, -0.25)); F(30, 0, 2, 32, SP.shade(c0, -0.15)); F(0, 0, 2, 32, SP.shade(c0, 0.1));
        F(3, 3, 2, 2, SP.shade(c0, -0.3)); F(27, 3, 2, 2, SP.shade(c0, -0.3)); F(3, 27, 2, 2, SP.shade(c0, -0.3)); F(27, 27, 2, 2, SP.shade(c0, -0.3));
        if ((x * 7 + y * 3) % 5 === 0) for (let yy = 7; yy < 26; yy += 3) for (let xx = 7; xx < 26; xx += 3) F(xx, yy, 2, 2, SP.shade(c0, -0.35));
        else if (H(23) < 0.2) { F(10, 14, 12, 4, SP.shade(c0, -0.12)); F(11, 15, 3, 2, SP.shade(c0, 0.2)); }
        break;
      }
      default: // concrete: trowel marks, stains, cracks and expansion joints
        F(0, 0, 32, 32, c0);
        for (let k = 0; k < 16; k++) F(Math.floor(H(k) * 31), Math.floor(hashN(y, x, k + 3) * 31), 2 + (k % 3), 1, k % 2 ? c1 : SP.shade(c0, 0.08));
        if (H(99) < 0.1) { let cx = 4 + Math.floor(H(98) * 10), cy = 6; c.fillStyle = SP.shade(c0, -0.25); for (let i = 0; i < 12; i++) { c.fillRect(px + cx, py + cy, 1, 1); cx += H(i + 60) < 0.5 ? 1 : 2; cy += H(i + 70) < 0.6 ? 1 : 0; } }
        if (H(97) < 0.07) { c.fillStyle = 'rgba(40,30,30,0.13)'; c.beginPath(); c.ellipse(px + 16, py + 18, 8 + H(96) * 4, 4 + H(95) * 3, 0, 0, Math.PI * 2); c.fill(); }
        if (x % 4 === 0) F(0, 0, 1, 32, SP.shade(c0, -0.12));
        if (y % 4 === 0) F(0, 0, 32, 1, SP.shade(c0, -0.12));
    }
    if (rm && st.lines) { const Y = '#f2c230'; if (x === rm.x0 + 2) F(0, 0, 3, 32, Y); if (x === rm.x1 - 2) F(29, 0, 3, 32, Y); if (y === rm.y0 + 2) F(0, 0, 32, 3, Y); if (y === rm.y1 - 2) F(0, 29, 32, 3, Y); }
    if (rm && st.hazard && y === rm.y1 - 1) { for (let k = 0; k < 32; k += 8) { F(k, 26, 4, 6, '#f2c230'); F(k + 4, 26, 4, 6, '#2b2236'); } }
  }

  // the inside face of a wall: a beam along the top, wallpaper or blockwork, a rail, wainscot and skirting
  const WALLSTYLE = { living: 'paper', bedroom: 'paper', office: 'paper', meeting: 'paper', lobby: 'panel', kitchen: 'tiles', bathroom: 'tiles', breakroom: 'tiles', garage: 'block', storage: 'block', hall: 'steel', loading: 'steel', openoffice: 'plain', serverhall: 'steel', cooling: 'steel', noc: 'plain' };
  function wallFace(c, x, y, st, rmType) {
    const px = x * T, py = y * T;
    const F = (a, b, ww, hh, col) => { c.fillStyle = col; c.fillRect(px + a, py + b, ww, hh); };
    const ws = WALLSTYLE[rmType] || 'plain', wall = st.wall, trim = st.trim;
    F(0, 0, 32, 32, wall);
    if (ws === 'paper') { for (let k = 0; k < 4; k++) F(k * 8 + 3, 8, 2, 13, SP.shade(wall, 0.1)); for (let k = 0; k < 4; k++) if ((k + y) % 2 === 0) F(k * 8 + 7, 11 + (k % 2) * 4, 1, 1, SP.shade(wall, -0.12)); }
    else if (ws === 'tiles') { for (let yy = 8; yy < 22; yy += 5) for (let xx = (yy % 2 ? 0 : 3); xx < 32; xx += 6) { F(xx, yy, 5, 4, SP.shade(wall, 0.08)); F(xx, yy, 5, 1, SP.shade(wall, 0.22)); } }
    else if (ws === 'block') { for (let r = 0; r < 4; r++) for (let k = -1; k < 3; k++) { const bx = k * 14 + (r % 2 ? 7 : 0); const a0 = Math.max(0, bx), a1 = Math.min(32, bx + 13); if (a1 > a0) { F(a0, 8 + r * 5, a1 - a0, 4, SP.shade(wall, hashN(x * 3 + k, r, 5) < 0.3 ? -0.05 : 0.03)); F(a0, 8 + r * 5, a1 - a0, 1, SP.shade(wall, 0.12)); } } }
    else if (ws === 'steel') { for (let k = 0; k < 32; k += 4) { F(k, 8, 2, 20, SP.shade(wall, 0.1)); F(k + 3, 8, 1, 20, SP.shade(wall, -0.12)); } }
    else if (ws === 'panel') { F(2, 10, 12, 11, SP.shade(wall, 0.06)); F(18, 10, 12, 11, SP.shade(wall, 0.06)); F(2, 10, 12, 1, SP.shade(wall, -0.1)); F(18, 10, 12, 1, SP.shade(wall, -0.1)); }
    else { F(0, 8, 32, 1, SP.shade(wall, 0.12)); }
    // beam along the top of the wall
    F(0, 0, 32, 6, CAP); F(0, 5, 32, 1, CAP2);
    const beam = ws === 'steel' || ws === 'block' ? '#5c6878' : ws === 'plain' ? SP.shade(trim, -0.25) : '#7a5236';
    F(0, 6, 32, 3, beam); F(0, 6, 32, 1, SP.shade(beam, 0.25)); F(0, 9, 32, 1, '#00000030');
    if (ws === 'steel' || ws === 'block') { if (x % 2 === 0) { F(4, 6, 2, 2, '#8a93a6'); F(26, 6, 2, 2, '#8a93a6'); } }
    else if (x % 3 === 0) F(14, 7, 2, 1, SP.shade(beam, -0.3));
    // wainscot / dado
    if (ws === 'paper' || ws === 'panel') {
      const wd = SP.shade(trim, -0.15);
      F(0, 21, 32, 1, SP.shade(trim, 0.35)); F(0, 22, 32, 7, trim); F(3, 23, 10, 5, wd); F(19, 23, 10, 5, wd); F(3, 23, 10, 1, SP.shade(trim, -0.3)); F(19, 23, 10, 1, SP.shade(trim, -0.3));
    } else if (ws === 'tiles') { F(0, 22, 32, 7, trim); F(0, 22, 32, 1, SP.shade(trim, 0.3)); for (let xx = 0; xx < 32; xx += 8) F(xx, 22, 1, 7, SP.shade(trim, -0.15)); }
    else { F(0, 24, 32, 5, trim); F(0, 24, 32, 1, SP.shade(trim, 0.3)); }
    F(0, 29, 32, 3, SP.shade(trim, -0.3)); F(0, 29, 32, 1, SP.shade(trim, -0.05));
  }

  // ---------------------------------------------------------------- wall details & clutter (static)
  const KIND = { living: 'home', bedroom: 'home', kitchen: 'home', bathroom: 'home', office: 'home', garage: 'work', hall: 'work', storage: 'work', loading: 'work', breakroom: 'office', openoffice: 'office', meeting: 'office', lobby: 'office', serverhall: 'tech', cooling: 'tech', noc: 'tech' };
  function wallDecor(c, x, y, rm, w) {
    const px = x * T, py = y * T, k = KIND[rm.type] || 'home';
    const F = (a, b, ww, hh, col) => { c.fillStyle = col; c.fillRect(px + a, py + b, ww, hh); };
    const h = hashN(x, y, 17), h2 = hashN(x, y, 23);
    // continuous runs along the top of the wall
    if (k === 'work' || rm.type === 'cooling') {
      // two pipes run along the wall, with brackets, a valve now and then and a pressure gauge
      F(0, 11, 32, 3, '#3f8f8a'); F(0, 11, 32, 1, '#6fd0c4'); F(0, 15, 32, 3, '#b0573f'); F(0, 15, 32, 1, '#e08a6a'); F(0, 18, 32, 1, '#00000025');
      if (x % 2 === 0) { F(9, 10, 3, 9, '#5c6878'); F(9, 10, 1, 9, '#8a93a6'); }
      if (h2 > 0.85) { F(20, 9, 5, 2, '#e63946'); F(22, 11, 1, 2, '#5c6878'); }
      else if (h2 < 0.08) { F(19, 7, 8, 8, '#d9dde3'); F(20, 8, 6, 6, '#f4f4f8'); F(23, 10, 2, 1, '#e63946'); F(22, 15, 1, 2, '#5c6878'); }
      if (rm.x0 === x) { F(2, 11, 3, 21, '#3f8f8a'); F(2, 11, 1, 21, '#6fd0c4'); }
    }
    if ((k === 'home' || k === 'office') && (rm.type === 'kitchen' || rm.type === 'bathroom') && x % 4 === 1) { F(0, 10, 32, 2, '#c98a4a'); F(0, 10, 32, 1, '#f0b577'); F(15, 10, 2, 20, '#c98a4a'); F(15, 10, 1, 20, '#f0b577'); F(13, 22, 6, 2, '#9aa0aa'); return; }
    if (k === 'home' && rm.type !== 'kitchen' && rm.type !== 'bathroom' && (x - rm.x0) % 5 === 0 && x !== rm.x0) {
      // exposed timber post
      F(13, 6, 6, 23, '#6b4428'); F(13, 6, 2, 23, '#8a5a35'); F(18, 6, 1, 23, '#4a2e1c'); F(12, 6, 8, 3, '#7a5236'); F(12, 27, 8, 2, '#4a2e1c');
      return;
    }
    if (h > 0.9 && k !== 'tech') { F(24, 24, 5, 4, '#f4f4f8'); F(25, 25, 1, 1, '#3d3d4a'); F(27, 25, 1, 1, '#3d3d4a'); F(26, 28, 1, 4, '#2b2236'); }
    if (k === 'tech') { F(0, 9, 32, 4, '#5b6680'); F(0, 9, 32, 1, '#8090ad'); for (let i = 2; i < 32; i += 6) F(i, 10, 3, 2, ['#5ee6c8', '#ff7b9c', '#ffd166'][(x + i) % 3]); }
    if (k === 'home' && rm.type !== 'bathroom' && rm.type !== 'kitchen') F(0, 12, 32, 1, SP.shade(G.ROOMS[rm.type].wall, -0.12));
    if (h > 0.86) return; // leave some wall bare
    const pick = Math.floor(h2 * 6);
    if (k === 'home') {
      if (pick === 0) { F(8, 13, 14, 11, '#7a4c27'); F(9, 14, 12, 9, ['#8fd3ff', '#ffd6a5', '#c4f0c2', '#ffc8dd'][x % 4]); F(10, 19, 10, 3, ['#5aa83c', '#f4a261', '#7c6b9e', '#2a9d8f'][y % 4]); F(15, 15, 3, 3, '#fff3c4'); }
      else if (pick === 1) { F(4, 18, 24, 2, '#9c6537'); F(6, 13, 3, 5, '#e76f51'); F(10, 14, 2, 4, '#2a9d8f'); F(13, 12, 3, 6, '#e9c46a'); F(19, 15, 4, 3, '#f4f4f8'); F(20, 14, 2, 1, '#c8c8d0'); F(24, 14, 3, 4, '#7dd87d'); }
      else if (pick === 2) { F(11, 12, 10, 10, '#f4f4f8'); F(11, 12, 10, 1, '#3d3d4a'); F(15, 14, 1, 4, '#3d3d4a'); F(16, 17, 3, 1, '#3d3d4a'); F(10, 13, 1, 8, '#c8c8d0'); F(21, 13, 1, 8, '#c8c8d0'); }
      else if (pick === 3) { F(13, 12, 6, 4, '#ffe8a3'); F(14, 16, 4, 3, '#c9a46c'); F(15, 19, 2, 4, '#8c5a30'); w.sconces.push([px + 16, py + 14]); }
      else if (pick === 4) { F(7, 12, 18, 12, ['#ff7b9c', '#6cc3ff', '#9b7bff', '#ffd166'][y % 4]); F(9, 14, 14, 2, '#ffffffaa'); F(9, 18, 10, 1, '#ffffff88'); F(9, 20, 12, 1, '#ffffff66'); }
      else { F(20, 16, 3, 5, '#f4f4f8'); F(21, 17, 1, 2, '#c8c8d0'); F(6, 14, 8, 8, '#e9c46a'); F(7, 15, 6, 6, '#ffffff'); F(8, 16, 4, 1, '#e76f51'); F(8, 18, 4, 1, '#2a9d8f'); }
    } else if (k === 'work') {
      if (pick < 2) { F(10, 14, 12, 11, '#f2c230'); F(10, 14, 12, 1, '#ffe066'); for (let i = 0; i < 5; i++) F(12 + i, 22 - i * 2, 8 - i * 2 + i, 1, '#2b2236'); F(15, 17, 2, 4, '#2b2236'); F(15, 22, 2, 1, '#2b2236'); }
      else if (pick === 2) { F(6, 14, 20, 11, '#a5adb8'); F(6, 14, 20, 1, '#c8d0db'); F(8, 16, 4, 7, '#3d3d4a'); F(14, 16, 4, 7, '#3d3d4a'); F(20, 16, 4, 7, '#3d3d4a'); F(9, 17, 2, 2, '#3cff8a'); F(15, 17, 2, 2, '#ffd23f'); }
      else if (pick === 3) { F(4, 13, 24, 12, '#c9a46c'); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) F(6 + i * 6, 15 + j * 5, 1, 1, '#7a5a3c'); F(7, 15, 2, 8, '#8a8a9a'); F(13, 16, 5, 2, '#e63946'); F(21, 15, 2, 7, '#3d3d4a'); }
      else { F(11, 13, 10, 12, '#f4f4f8'); F(11, 13, 10, 2, '#8c5a30'); for (let i = 0; i < 4; i++) F(13, 17 + i * 2, 6, 1, '#9aa0aa'); }
    } else if (k === 'office') {
      if (pick < 2) { F(4, 12, 24, 13, '#f4f4f8'); F(4, 12, 24, 1, '#c8c8d0'); F(7, 15, 9, 1, '#6cc3ff'); F(7, 18, 14, 1, '#ff7b9c'); F(18, 20, 6, 3, '#7dd87d'); F(4, 24, 24, 1, '#9aa0aa'); }
      else if (pick === 2) { F(11, 12, 10, 10, '#f4f4f8'); F(11, 12, 10, 1, '#3d3d4a'); F(15, 14, 1, 4, '#3d3d4a'); F(16, 17, 3, 1, '#3d3d4a'); }
      else if (pick === 3) { F(6, 13, 20, 12, '#3d3d4a'); F(7, 14, 18, 10, '#2a2f45'); for (let i = 0; i < 5; i++) F(9 + i * 3, 22 - (i * 7) % 8, 2, 2 + (i * 7) % 8, ['#5ee6c8', '#ffd166', '#ff7b9c'][i % 3]); }
      else { F(13, 12, 6, 4, '#ffe8a3'); F(14, 16, 4, 3, '#c9a46c'); w.sconces.push([px + 16, py + 14]); }
    } else {
      if (pick < 3) { F(6, 14, 20, 11, '#2b3142'); F(6, 14, 20, 1, '#4a546c'); for (let i = 0; i < 6; i++) F(8 + i * 3, 17, 2, 1, ['#3cff8a', '#3cff8a', '#ffd23f', '#3cff8a', '#6cc3ff', '#3cff8a'][(i + x) % 6]); F(8, 20, 16, 3, '#1b1f2c'); F(9, 21, (x * 5) % 14, 1, '#5ee6c8'); }
      else { F(10, 14, 12, 10, '#f2c230'); F(15, 16, 2, 4, '#2b2236'); F(15, 21, 2, 1, '#2b2236'); }
    }
  }
  function clutter(c, x, y, rm) {
    const px = x * T, py = y * T, k = KIND[rm ? rm.type : 'hall'] || 'home';
    const F = (a, b, ww, hh, col) => { c.fillStyle = col; c.fillRect(px + a, py + b, ww, hh); };
    const ox = 3 + Math.floor(hashN(x, y, 5) * 14), oy = 8 + Math.floor(hashN(x, y, 6) * 12), pick = Math.floor(hashN(x, y, 7) * 8);
    const O = (a, b, ww, hh) => { F(ox + a - 1, oy + b - 1, ww + 2, hh + 2, '#2b1e2e66'); F(ox + a + 1, oy + b + hh + 1, ww, 1, '#00000022'); };
    const box = (col, ww, hh, dx = 0, dy = 0) => { O(dx, dy, ww, hh); F(ox + dx, oy + dy, ww, hh, col); F(ox + dx, oy + dy, ww, 2, SP.shade(col, 0.3)); F(ox + dx + (ww >> 1), oy + dy, 1, hh, SP.shade(col, -0.2)); F(ox + dx, oy + dy + hh - 1, ww, 1, SP.shade(col, -0.25)); };
    const books = (n) => { for (let i = 0; i < n; i++) { const col = ['#e76f51', '#2a9d8f', '#e9c46a', '#7c6b9e', '#6cc3ff', '#ff7b9c'][(x + y + i) % 6]; const bx = ox + (i % 2), by = oy + 6 - i * 2; F(bx - 1, by - 1, 10, 4, '#2b1e2e66'); F(bx, by, 8, 2, col); F(bx, by, 8, 1, SP.shade(col, 0.3)); F(bx + 7, by, 1, 2, '#f4efe4'); } };
    const papers = () => { for (let i = 0; i < 3; i++) { const dx = i * 4 - 2, dy = (i % 2) * 3; F(ox + dx, oy + dy, 7, 9, '#2b1e2e33'); F(ox + dx, oy + dy - 1, 7, 9, '#f4efe4'); F(ox + dx + 1, oy + dy + 1, 5, 1, '#9aa0aa'); F(ox + dx + 1, oy + dy + 3, 4, 1, '#9aa0aa'); } };
    const mug = (col) => { O(0, 0, 5, 5); F(ox, oy, 5, 5, col); F(ox + 5, oy + 1, 2, 2, col); F(ox + 1, oy + 1, 3, 1, '#5a3519'); };
    const cable = (col) => { c.strokeStyle = col; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px + ox, py + oy); c.bezierCurveTo(px + ox + 10, py + oy - 6, px + ox + 2, py + oy + 10, px + ox + 14, py + oy + 6); c.stroke(); F(ox + 13, oy + 4, 3, 3, '#3d3d4a'); };
    if (k === 'home') {
      if (pick === 0) books(3);
      else if (pick === 1) mug('#f4f4f8');
      else if (pick === 2) { O(0, -1, 8, 8); F(ox, oy + 3, 8, 4, '#c98d5a'); F(ox, oy + 3, 8, 1, '#e0a878'); F(ox + 1, oy, 2, 4, '#5aa83c'); F(ox + 4, oy - 1, 2, 5, '#7dd87d'); F(ox + 6, oy + 1, 2, 3, '#4f9a3a'); }
      else if (pick === 3) { O(0, 0, 10, 4); F(ox, oy, 4, 4, '#ff7b9c'); F(ox + 6, oy, 4, 4, '#ff7b9c'); F(ox + 1, oy + 1, 2, 1, '#ffc8dd'); F(ox + 7, oy + 1, 2, 1, '#ffc8dd'); }
      else if (pick === 4) papers();
      else if (pick === 5) box('#c99a5b', 10, 8);
      else if (pick === 6) { O(0, 0, 9, 6); F(ox, oy, 9, 6, '#e63946'); F(ox, oy, 9, 2, '#ff6b6b'); F(ox + 3, oy - 2, 3, 2, '#3d3d4a'); F(ox + 1, oy + 3, 7, 1, '#9b2d36'); }
      else cable('#3d3d4a');
    } else if (k === 'work') {
      if (pick < 2) { box('#c99a5b', 10, 8); if (pick === 1) box('#b98a4b', 8, 6, 1, -5); }
      else if (pick === 2) { O(0, 0, 6, 7); F(ox, oy, 6, 7, '#6cc3ff'); F(ox, oy, 6, 2, '#c8c8d0'); F(ox + 1, oy + 3, 4, 2, '#ffffff'); }
      else if (pick === 3) { O(0, 0, 9, 6); F(ox, oy, 9, 6, '#e63946'); F(ox, oy, 9, 2, '#ff6b6b'); F(ox + 3, oy - 2, 3, 2, '#3d3d4a'); }
      else if (pick === 4) { O(0, 0, 6, 8); F(ox + 2, oy, 2, 2, '#f4f4f8'); F(ox + 1, oy + 2, 4, 2, '#ff9f43'); F(ox, oy + 4, 6, 2, '#f4f4f8'); F(ox - 1, oy + 6, 8, 2, '#ff9f43'); }
      else if (pick === 5) { O(0, 0, 6, 7); F(ox, oy, 6, 7, '#2a9d8f'); F(ox + 2, oy - 2, 2, 2, '#9aa0aa'); F(ox + 1, oy + 2, 4, 2, '#f4efe4'); }
      else if (pick === 6) { c.fillStyle = '#2b1e2e66'; c.beginPath(); c.arc(px + ox + 5, py + oy + 5, 6, 0, 7); c.fill(); c.fillStyle = '#8a6d4f'; c.beginPath(); c.arc(px + ox + 5, py + oy + 4, 5, 0, 7); c.fill(); F(ox + 1, oy + 3, 8, 2, '#3d3d4a'); }
      else cable('#f2c230');
    } else if (k === 'office') {
      if (pick < 2) { O(0, 0, 8, 7); F(ox, oy, 8, 7, '#9aa0aa'); F(ox + 1, oy + 1, 6, 2, '#c8c8d0'); F(ox + 2, oy - 1, 3, 2, '#f4efe4'); }
      else if (pick === 2) papers();
      else if (pick === 3) mug('#6cc3ff');
      else if (pick === 4) books(2);
      else if (pick === 5) { O(0, -1, 8, 8); F(ox, oy + 3, 8, 4, '#f4f4f8'); F(ox + 1, oy, 2, 4, '#5aa83c'); F(ox + 4, oy - 1, 2, 5, '#7dd87d'); }
      else box('#f4f4f8', 9, 6);
    } else {
      if (pick < 2) { O(0, 0, 8, 8); F(ox, oy, 8, 8, '#3d3d4a'); F(ox + 2, oy + 2, 4, 4, '#ffd166'); F(ox + 3, oy + 3, 2, 2, '#3d3d4a'); }
      else if (pick === 2) cable('#6cc3ff');
      else if (pick === 3) cable('#ff7b9c');
      else if (pick === 4) { O(0, 0, 10, 7); F(ox, oy, 10, 7, '#5b6680'); F(ox + 1, oy + 1, 2, 5, '#9aa0aa'); F(ox + 4, oy + 1, 2, 5, '#9aa0aa'); F(ox + 7, oy + 1, 2, 5, '#9aa0aa'); }
      else if (pick === 5) { O(0, 0, 9, 6); F(ox, oy, 9, 6, '#e63946'); F(ox, oy, 9, 2, '#ff6b6b'); F(ox + 3, oy - 2, 3, 2, '#3d3d4a'); }
      else box('#c8c8d0', 10, 6);
    }
  }

  function buildStatic(w) {
    const sc = document.createElement('canvas');
    sc.width = w.W * T; sc.height = w.H * T;
    const c = sc.getContext('2d');
    const { FLOOR, DOOR, WALL } = G.TILES;
    const tile = (x, y) => G.world.tile(w, x, y);
    const roomAt = (x, y) => G.world.room(w, x, y);
    [CAP, CAP2, CAP3] = G.EXT.cap(w);
    w.facadeWins = []; w.porch = null; w.cctv = null; w.keypad = null;
    for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) {
      const t = tile(x, y);
      if (G.EXT.isFront(w, x, y)) { G.EXT.facade(c, w, x, y); continue; }
      if (t === FLOOR) floorTile(c, w, x, y, roomAt(x, y));
      else if (t === DOOR) {
        const nb = roomAt(x, y + 1) || roomAt(x + 1, y) || roomAt(x - 1, y) || roomAt(x, y - 1);
        floorTile(c, w, x, y, nb);
        const d = w.doors.find((q) => q.x === x && q.y === y);
        if (d && !d.v) { c.fillStyle = CAP; c.fillRect(x * T, y * T, 32, 6); c.fillStyle = '#00000030'; c.fillRect(x * T, y * T + 6, 32, 6); }
        else { c.fillStyle = '#00000022'; c.fillRect(x * T, y * T, 32, 32); }
      } else if (t === WALL) {
        const below = tile(x, y + 1);
        if (below === FLOOR || below === DOOR) {
          const rm = roomAt(x, y + 1) || roomAt(x, y + 2);
          const st = G.ROOMS[rm ? rm.type : 'hall'];
          wallFace(c, x, y, st, rm ? rm.type : 'hall');
          if (tile(x + 1, y) === DOOR) { c.fillStyle = SP.shade(st.wall, -0.25); c.fillRect(x * T + 28, y * T + 6, 4, 26); }
          if (tile(x - 1, y) === DOOR) { c.fillStyle = SP.shade(st.wall, -0.25); c.fillRect(x * T, y * T + 6, 4, 26); }
        } else {
          c.fillStyle = CAP; c.fillRect(x * T, y * T, 32, 32);
          // wood grain / steel seams on the wall tops
          c.fillStyle = CAP3; for (let k = 0; k < 3; k++) { const hx = Math.floor(hashN(x, y, k + 200) * 26); c.fillRect(x * T + hx, y * T + 6 + k * 9, 6, 1); }
          c.fillStyle = CAP2;
          if (tile(x - 1, y) === FLOOR || tile(x - 1, y) === DOOR) c.fillRect(x * T, y * T, 3, 32);
          if (tile(x + 1, y) === FLOOR || tile(x + 1, y) === DOOR) c.fillRect(x * T + 29, y * T, 3, 32);
          if (tile(x, y - 1) === FLOOR || tile(x, y - 1) === DOOR) { c.fillRect(x * T, y * T, 32, 3); }
        }
      }
    }
    // soft shadows where floors meet walls (ambient occlusion)
    for (let y = 1; y < w.H; y++) for (let x = 0; x < w.W; x++) {
      if (tile(x, y) !== FLOOR && tile(x, y) !== DOOR) continue;
      if (tile(x, y - 1) === WALL) { const g = c.createLinearGradient(0, y * T, 0, y * T + 12); g.addColorStop(0, 'rgba(30,14,30,0.32)'); g.addColorStop(1, 'rgba(30,14,30,0)'); c.fillStyle = g; c.fillRect(x * T, y * T, 32, 12); }
      if (tile(x - 1, y) === WALL) { const g = c.createLinearGradient(x * T, 0, x * T + 8, 0); g.addColorStop(0, 'rgba(30,14,30,0.22)'); g.addColorStop(1, 'rgba(30,14,30,0)'); c.fillStyle = g; c.fillRect(x * T, y * T, 8, 32); }
      if (tile(x + 1, y) === WALL) { const g = c.createLinearGradient(x * T + 32, 0, x * T + 24, 0); g.addColorStop(0, 'rgba(30,14,30,0.16)'); g.addColorStop(1, 'rgba(30,14,30,0)'); c.fillStyle = g; c.fillRect(x * T + 24, y * T, 8, 32); }
      if (tile(x, y + 1) === WALL) { c.fillStyle = 'rgba(30,14,30,0.12)'; c.fillRect(x * T, y * T + 29, 32, 3); }
    }
    // wall decorations and little bits of clutter, so rooms feel lived in
    w.sconces = [];
    const winAt = new Set(w.windows.map((q) => q.x + ',' + q.y));
    for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) {
      if (tile(x, y) !== WALL || tile(x, y + 1) !== FLOOR || winAt.has(x + ',' + y)) continue;
      const rm = roomAt(x, y + 1);
      if (!rm) continue;
      wallDecor(c, x, y, rm, w);
    }
    for (let y = 1; y < w.H; y++) for (let x = 1; x < w.W - 1; x++) {
      if (tile(x, y) !== FLOOR || (tile(x, y - 1) !== WALL && tile(x - 1, y) !== WALL && tile(x + 1, y) !== WALL)) continue;
      if (w.doors.some((d) => Math.abs(d.x - x) + Math.abs(d.y - y) <= 1) || (w.frontDoor && Math.abs(w.frontDoor.x - x) <= 1 && Math.abs(w.frontDoor.y - y) <= 1)) continue;
      if (hashN(x, y, 41) < 0.42) clutter(c, x, y, roomAt(x, y));
    }
    // rugs
    for (const rg of w.rugs) {
      const x = rg.x * T + 6, y = rg.y * T + 6, ww = rg.w * T - 12, hh = rg.h * T - 12;
      c.fillStyle = SP.shade(rg.c, -0.25); c.fillRect(x - 2, y - 2, ww + 4, hh + 4);
      c.fillStyle = rg.c; c.fillRect(x, y, ww, hh);
      c.fillStyle = SP.shade(rg.c, 0.35); c.fillRect(x + 6, y + 6, ww - 12, 2); c.fillRect(x + 6, y + hh - 8, ww - 12, 2); c.fillRect(x + 6, y + 6, 2, hh - 12); c.fillRect(x + ww - 8, y + 6, 2, hh - 12);
      for (let k = x + 4; k < x + ww - 4; k += 4) { c.fillRect(k, y - 4, 1, 2); c.fillRect(k, y + hh + 2, 1, 2); }
    }
    // window frames (the sky inside is drawn live)
    for (const wn of w.windows) { const x = wn.x * T, y = wn.y * T; c.fillStyle = '#fff7e6'; c.fillRect(x + 3, y + 8, 26, 18); c.fillStyle = '#d8c9ad'; c.fillRect(x + 1, y + 24, 30, 3); }
    return sc;
  }


  // ---------------------------------------------------------------- soft, joined-up shapes for beds and paths
  // A tile that belongs to a group (garden beds, a path) fills to the edge where it meets another member.
  // Where it doesn't, the edge sits a few pixels in along a gentle wave (worked out in world space, so the
  // wave runs on from tile to tile), outside corners are rounded, and edges taper to nothing where two
  // members meet at an inside corner, so the grass between them ends in a curve, not a notch.
  // Returns runs [y, x0, x1] (tile pixels) for the shape grown by `grow` pixels. Cached.
  const blobCache = new Map();
  function blobRuns(tx, ty, has, base, R, grow, kind) {
    const nb = [has(0, -1), has(1, 0), has(0, 1), has(-1, 0), has(1, -1), has(1, 1), has(-1, 1), has(-1, -1)];
    const key = kind + tx + ',' + ty + nb.map((v) => (v ? 1 : 0)).join('') + base + R + grow;
    let runs = blobCache.get(key); if (runs) return runs;
    const [N, E, S, Wd, NE, SE, SW, NW] = nb;
    const wave = (v, edge) => base - grow + 1.5 * Math.sin(v * 0.19 + edge * 2.1) + 0.9 * Math.sin(v * 0.53 + edge * 0.7 + 1.3);
    const taper = (d) => { const f = Math.min(1, d / (R + 3)); return f * f * (3 - 2 * f); };
    const X0 = tx * 32, Y0 = ty * 32;
    const inside = (px, py) => {
      const wx = X0 + px, wy = Y0 + py;
      let iT = 0, iB = 0, iL = 0, iR = 0;
      if (!N) { iT = wave(wx, ty * 3); if (E && NE) iT *= taper(31 - px); if (Wd && NW) iT *= taper(px); }
      if (!S) { iB = wave(wx, ty * 3 + 3); if (E && SE) iB *= taper(31 - px); if (Wd && SW) iB *= taper(px); }
      if (!Wd) { iL = wave(wy, tx * 5 + 1); if (N && NW) iL *= taper(py); if (S && SW) iL *= taper(31 - py); }
      if (!E) { iR = wave(wy, tx * 5 + 6); if (N && NE) iR *= taper(py); if (S && SE) iR *= taper(31 - py); }
      if (py < iT || 31 - py < iB || px < iL || 31 - px < iR) return false;
      const r = Math.max(1, R - grow);
      const corner = (cx, cy) => (px - cx) * (px - cx) + (py - cy) * (py - cy) <= r * r;
      if (!N && !Wd && px < iL + r && py < iT + r && !corner(iL + r, iT + r)) return false;
      if (!N && !E && 31 - px < iR + r && py < iT + r && !corner(31 - iR - r, iT + r)) return false;
      if (!S && !Wd && px < iL + r && 31 - py < iB + r && !corner(iL + r, 31 - iB - r)) return false;
      if (!S && !E && 31 - px < iR + r && 31 - py < iB + r && !corner(31 - iR - r, 31 - iB - r)) return false;
      return true;
    };
    runs = [];
    for (let y = 0; y < 32; y++) { let x0 = -1; for (let x = 0; x <= 32; x++) { const ins = x < 32 && inside(x, y); if (ins && x0 < 0) x0 = x; else if (!ins && x0 >= 0) { runs.push([y, x0, x]); x0 = -1; } } }
    if (blobCache.size > 4000) blobCache.clear();
    blobCache.set(key, runs);
    return runs;
  }
  R.blobRuns = blobRuns;

  // ---------------------------------------------------------------- the garden (static ground: lawn, path, fence, flowers)
  const LAWN_OLD = { suburb: ['#7ec850', '#72bb46', '#8fd65a'], park: ['#86cf5a', '#79c14f', '#9ad96a'], mountain: ['#74b04e', '#68a346', '#84c05c'], city: ['#79b85a', '#6dab50', '#89c768'], arctic: ['#e8f1fb', '#dbe7f5', '#f4f8ff'], moon: ['#8f8f9c', '#84848f', '#9c9ca8'] };
  function buildOutdoor(w) {
    const gr = G.EXT.buildGround(w);
    const c = gr.cv.getContext('2d');
    const F = (x, y, ww, hh, col) => { c.fillStyle = col; c.fillRect(x, y, ww, hh); };
    const P = (tx, ty) => [(tx + gr.ox) * T, (ty + gr.oy) * T];
    // the path from the door(s) to the gate(s): each house has its own kind of path
    const st = w.pathStyle || 'stones', has = (x, y) => w.path.has(x + ',' + y);
    // the path runs right up to the doors and the gates (they count as path when shaping its ends)
    const ends = new Set([w.cottage ? w.cottage.door : w.frontDoor, w.cottage ? null : w.backDoor, w.gate, w.backGate, w.cottage && w.cottage.back].filter(Boolean).map((d) => d.x + ',' + d.y));
    if (w.frontDoor) ends.add(w.frontDoor.x + ',' + (w.cottage ? w.cottage.y1 : w.H - 1));
    for (const k of w.path) {
      const [tx, ty] = k.split(',').map(Number), [X, Y] = P(tx, ty);
      if (!w.site.garden) { F(X, Y, 32, 32, '#d6d1c6'); F(X, Y, 1, 32, '#a8a398'); F(X + 31, Y, 1, 32, '#a8a398'); for (let yy = 0; yy < 32; yy += 8) F(X, Y + yy, 32, 1, '#bcb7ac'); continue; }
      const H = (i, j) => hashN(tx * 7 + i, ty * 5 + j, 81);
      // soft, wavy edges and rounded corners, joined up with the next path tile (see blobRuns)
      const hasR = (dx, dy) => has(tx + dx, ty + dy) || ends.has((tx + dx) + ',' + (ty + dy));
      const l = 0, r = 32, t = 0, b = 32;
      const base = { stones: '#c9b48f', gravel: '#b8ad9c', brick: '#a8553f', flags: '#9d9a92', bark: '#7a5236', cobble: '#7d7880' }[st];
      for (const [y, a, bb] of blobRuns(tx, ty, hasR, 3, 8, 1, 'w')) F(X + a, Y + y, bb - a, 1, SP.shade(base, -0.35));
      c.save(); c.beginPath(); for (const [y, a, bb] of blobRuns(tx, ty, hasR, 3, 8, 0, 'w')) c.rect(X + a, Y + y, bb - a, 1); c.clip();
      F(X + l, Y + t, r - l, b - t, base);
      if (st === 'stones') {
        for (let i = 0; i < 14; i++) F(X + l + Math.floor(H(i, 0) * (r - l - 1)), Y + t + Math.floor(H(0, i) * (b - t - 1)), 1, 1, '#a8916b');
        const n = 2 + Math.floor(H(3, 3) * 2);
        for (let i = 0; i < n; i++) { const sw = 9 + Math.floor(H(i, 5) * 5), sh2 = 7 + Math.floor(H(5, i) * 4), sx = X + 3 + Math.floor(H(i, 6) * (26 - sw)), sy = Y + 2 + i * Math.floor(30 / n) + Math.floor(H(6, i) * 3); F(sx, sy + 2, sw, sh2, '#6f6a7c'); F(sx, sy, sw, sh2, ['#b4b0c0', '#c2bcae', '#a9b0bd'][i % 3]); F(sx + 1, sy, sw - 2, 2, '#d6d3e0'); }
      } else if (st === 'gravel') {
        for (let i = 0; i < 60; i++) F(X + l + Math.floor(H(i, 1) * (r - l - 2)), Y + t + Math.floor(H(1, i) * (b - t - 1)), 2, 1, ['#d8cfbf', '#9a8f7e', '#c4b9a6', '#e8e0d0'][i % 4]);
      } else if (st === 'brick') { // herringbone bricks
        for (let yy = t; yy < b; yy += 4) for (let xx = l - 8; xx < r; xx += 8) { const o = ((yy >> 2) % 2) * 4; F(X + Math.max(l, xx + o), Y + yy, Math.min(7, r - Math.max(l, xx + o)), 3, H(xx, yy) < 0.3 ? '#bd6a4f' : H(yy, xx) < 0.2 ? '#8e4433' : '#b25f45'); }
      } else if (st === 'flags') { // big irregular flagstones with mossy joints
        F(X + l, Y + t, r - l, b - t, '#5f7a4a');
        const cut = 10 + Math.floor(H(2, 2) * 12), cutY = 12 + Math.floor(H(4, 4) * 8);
        for (const [a0, a1, b0, b1] of [[l, cut, t, cutY], [cut, r, t, cutY - 4], [l, cut + 4, cutY, b], [cut + 4, r, cutY - 4, b]]) { if (a1 - a0 < 3 || b1 - b0 < 3) continue; F(X + a0 + 1, Y + b0 + 1, a1 - a0 - 2, b1 - b0 - 2, H(a0, b0) < 0.5 ? '#aaa69c' : '#9c988e'); F(X + a0 + 1, Y + b0 + 1, a1 - a0 - 2, 1, '#c8c4ba'); }
      } else if (st === 'bark') { // wood chips edged with little logs
        for (let i = 0; i < 40; i++) F(X + l + Math.floor(H(i, 2) * (r - l - 3)), Y + t + Math.floor(H(2, i) * (b - t - 2)), 3, 2, ['#9a6a44', '#5e3c26', '#b5835a', '#6e4a30'][i % 4]);
      } else { // cobbles
        for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) { const bx = i * 8 + (j % 2 ? 4 : 0); if (bx + 7 < l || bx > r) continue; const x0 = Math.max(l, bx), x1 = Math.min(r, bx + 7); if (j * 8 + 7 < t || j * 8 > b) continue; F(X + x0, Y + j * 8 + 1, x1 - x0, 6, H(i, j) < 0.3 ? '#8a8590' : H(j, i) < 0.6 ? '#99949f' : '#a7a2ad'); F(X + x0, Y + j * 8 + 1, x1 - x0, 1, '#b8b3be'); }
      }
      c.restore();
    }
    // back door step, mat and boot scraper
    if (w.backDoor) { const by0 = (w.cottage && w.cottage.back ? w.cottage.y0 : 0) - 1, [X, Y] = P(w.backDoor.x, by0); F(X + 2, Y + 18, 28, 14, '#b3ab9c'); F(X + 2, Y + 18, 28, 2, '#d6cfc0'); F(X + 7, Y + 21, 18, 9, '#7a4c27'); for (let k = 0; k < 18; k += 3) F(X + 7 + k, Y + 22, 1, 7, '#5a3519'); F(X + 27, Y + 8, 3, 10, '#3d3d4a'); }
    // flower border along the front of the house
    for (const f of w.flowers || []) {
      const [X, Y] = P(f.x, f.y);
      F(X, Y, 32, 9, '#6e4a32'); F(X, Y + 8, 32, 1, '#4e3322');
      for (let i = 0; i < 4; i++) { const fx = X + 3 + i * 7 + Math.floor(hashN(f.x, i, 90) * 3); F(fx + 1, Y + 2, 1, 4, '#3f9b4f'); F(fx, Y, 3, 3, i % 2 ? f.c : SP.shade(f.c, 0.3)); F(fx + 1, Y + 1, 1, 1, '#ffd166'); }
    }
    // loading-bay markings in front of roller shutters
    if (w.theme === 'warehouse') for (let x = 0; x < w.W; x++) { const rm = G.world.room(w, x, w.H - 2); if (!rm || rm.type !== 'loading') continue; const [X, Y] = P(x, w.H); for (let k = 0; k < 3; k++) { F(X, Y + k * 32, 32, 32, '#5d6068'); for (let j = -32; j < 32; j += 10) { c.fillStyle = '#f2c230'; c.beginPath(); c.moveTo(X + j, Y + k * 32 + 32); c.lineTo(X + j + 4, Y + k * 32 + 32); c.lineTo(X + j + 36, Y + k * 32); c.lineTo(X + j + 32, Y + k * 32); c.fill(); } } }
    // depth: scenery beyond the fence fades into a soft, low-contrast haze
    {
      const S = w.site, X0 = gr.ox * T - S.l * T, Y0 = gr.oy * T - S.t * T, X1 = gr.ox * T + (w.W + S.r) * T, Y1 = gr.oy * T + (w.H + S.b) * T;
      const haze = w.scene === 'arctic' ? '232,240,250' : w.scene === 'moon' ? '40,40,60' : '170,195,225';
      for (let band = 0; band < 3; band++) {
        const pad = band * 2 * T + T;
        c.save(); c.beginPath(); c.rect(0, 0, gr.cv.width, gr.cv.height); c.rect(X1 + pad, Y0 - pad, -(X1 - X0 + pad * 2), Y1 - Y0 + pad * 2); c.clip('evenodd');
        c.fillStyle = `rgba(${haze},${0.12 + band * 0.04})`; c.fillRect(0, 0, gr.cv.width, gr.cv.height); c.restore();
      }
    }
    w.outOff = [gr.ox, gr.oy];
    return gr.cv;
  }
  function drawTree(tr, time, snowy) {
    const n = WX(), wind = n.wind || 0, dir = n.windDir || 1;
    const bx = Math.round((tr.x + 0.5) * T - cam.x), by = Math.round((tr.y + 1) * T - 6 - cam.y), s = tr.s;
    if (bx < -60 || by < -10 || bx > cv.width + 60 || by > cv.height + 90) return;
    const sway = Math.sin(time * (1.4 + wind * 5) + tr.ph) * (0.6 + wind * 3) + wind * 3 * dir;
    const E = (x, y, rx, ry, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
    if (SUN.a > 0.02) E(bx + SUN.dx * 0.4, by + 2 + SUN.dy * 0.15, 14 * s + Math.abs(SUN.dx) * 0.2, 5 * s, `rgba(20,10,40,${SUN.a * 0.9})`);
    if (tr.prop) return drawProp(tr, bx, by, time, snowy);
    if (tr.kind === 'rock') { E(bx, by - 6, 12 * s, 9 * s, '#2b2236'); E(bx, by - 7, 11 * s, 8 * s, '#9a9aa8'); E(bx - 3, by - 10, 5 * s, 3 * s, '#c8c8d0'); return; }
    if (tr.kind === 'planter') { ctx.fillStyle = '#2b2236'; ctx.fillRect(bx - 12, by - 14, 24, 16); ctx.fillStyle = '#a5adb8'; ctx.fillRect(bx - 11, by - 13, 22, 14); ctx.fillStyle = '#c8d0db'; ctx.fillRect(bx - 11, by - 13, 22, 3); E(bx, by - 18, 10, 7, '#3f9b4f'); E(bx - 3, by - 21, 5, 3, '#58c063'); return; }
    const vr = ((tr.x * 7 + tr.y * 13) % 6 + 6) % 6, sc = Math.max(7, Math.min(16, Math.round(s * 10)));
    const FO = G.FOL, se = FO.season();
    // fallen leaves gathered round the base in autumn and winter
    if (se.litter > 0.05 && (tr.kind === 'tree' || tr.kind === 'bush') && !snowy) {
      const n = Math.round(se.litter * (tr.kind === 'tree' ? 26 : 12));
      const wP = G.world.get(G.state()).path; for (let i = 0; i < n; i++) { const a = hashN(tr.x, i, 51) * 6.283, d = 4 + hashN(tr.y, i, 52) * (tr.kind === 'tree' ? 26 : 16) * s; if (wP && wP.has(Math.floor((tr.x + 0.5) + Math.cos(a) * d / T) + ',' + Math.floor((tr.y + 1) - 0.2 + Math.sin(a) * d * 0.45 / T))) continue; ctx.fillStyle = FO.leafColour(hashN(i, tr.x + tr.y, 53) * (se.bare > 0.7 ? 0.25 : 1) + (se.bare > 0.7 ? 0.75 : 0)); ctx.fillRect(Math.round(bx + Math.cos(a) * d), Math.round(by - 2 + Math.sin(a) * d * 0.45), 2 + (i % 2), 2); }
    }
    if (tr.kind === 'bush') {
      const b = FO.bush(vr, sc, snowy, (tr.x * 7 + tr.y) % 3 === 0 ? '#ff7b9c' : null, se);
      ctx.drawImage(b.cv, Math.round(bx - b.w / 2 + sway / 3), by - b.h + 2);
      tr._sway = sway;
      return;
    }
    if (tr.kind === 'pittree') { ctx.fillStyle = '#5b6372'; ctx.fillRect(bx - 11, by - 7, 22, 10); ctx.fillStyle = '#3d4555'; for (let k = -9; k < 10; k += 3) ctx.fillRect(bx + k, by - 6, 1, 8); }
    if (tr.kind === 'pine') {
      const pn = FO.pine(vr, sc, snowy, se);
      // draw in horizontal slices so the top sways more than the base
      for (let y = 0; y < pn.h; y += 4) { const f = 1 - y / pn.h, off = Math.round(sway * f * 0.8); ctx.drawImage(pn.cv, 0, y, pn.w, Math.min(4, pn.h - y), Math.round(bx - pn.w / 2) + off, by - pn.base + y, pn.w, Math.min(4, pn.h - y)); }
      return;
    }
    const t = FO.tree(vr, sc, snowy, se);
    // leaves drifting down
    if (se.falling > 0.05 && t.leafy > 0.05 && Math.random() < se.falling * 0.05 * (1 + wind * 3) && particles.length < 260)
      particles.push({ x: bx + cam.x + (Math.random() - 0.5) * t.cw * 0.8, y: by + cam.y - t.th - t.ch * 0.5 + Math.random() * t.ch * 0.4, vy: 10 + Math.random() * 8, vx: wind * dir * 18, sway: Math.random() * 6, life: 2.5 + Math.random() * 1.5, c: FO.leafColour(Math.random()), leaf: 1 });
    ctx.drawImage(t.trunk, Math.round(bx - t.tw / 2), by - t.th + 1);
    const cx = Math.round(bx - t.cw / 2 + sway), cy = by - t.th - t.ch + Math.round(t.th * 0.55);
    ctx.drawImage(t.canopy, cx, cy);
    if ((tr.x + tr.y) % 2 === 0 && !snowy && tr.kind === 'tree' && se.lush > 0.3 && se.bare < 0.2 && se.autumn < 0.7 && se.blossom < 0.2) for (let k = 0; k < 5; k++) { ctx.fillStyle = '#ff6b6b'; ctx.fillRect(Math.round(cx + t.cw * 0.25 + hashN(tr.x, k, 3) * t.cw * 0.5), Math.round(cy + t.ch * 0.3 + hashN(tr.y, k, 4) * t.ch * 0.45), 2, 2); }
    // grass growing up round the base
    if (!snowy && tr.kind === 'tree') { const tones = FO.bladeTones(FO.seasonLawn(G.EXT.LAWN[G.world.get(G.state()).scene] || G.EXT.LAWN.suburb, se)); for (let i = -2; i <= 2; i++) FO.tuft(ctx, bx + i * 4 + (i > 0 ? 3 : -3), by + 1, 4 + ((i + 5) % 3), sway * 0.4, tones, tr.x * 5 + i + 7); }
  }
  // things that stand outside each kind of building
  function spin(cx, cy, r, a, col) {
    ctx.fillStyle = col;
    for (let b = 0; b < 3; b++) { const t = a + (b * Math.PI * 2) / 3; for (let i = 2; i <= r; i++) ctx.fillRect(Math.round(cx + Math.cos(t) * i) - 1, Math.round(cy + Math.sin(t) * i * 0.9) - 1, 2, 2); }
    ctx.fillStyle = '#d9dde3'; ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 3, 3);
  }
  function drawProp(tr, bx, by, time, snowy) {
    const F = (x, y, ww, hh, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(bx + x), Math.round(by + y), ww, hh); };
    const k = tr.kind;
    if (k === 'bins') {
      for (const [dx, col] of [[-12, '#3f8f48'], [1, '#3d6fb0']]) { F(dx - 1, -23, 13, 24, '#1b1130'); F(dx, -22, 11, 22, col); F(dx, -22, 11, 3, SP.shade(col, 0.3)); F(dx - 1, -24, 13, 3, SP.shade(col, -0.2)); F(dx + 2, -16, 7, 1, SP.shade(col, -0.25)); F(dx + 1, -2, 3, 3, '#2b2236'); }
      if (snowy) F(-13, -26, 26, 2, '#ffffff');
    } else if (k === 'logs') {
      for (let r2 = 0; r2 < 3; r2++) for (let i = 0; i < 4 - r2; i++) { const x = -13 + i * 7 + r2 * 3.5, y = -8 - r2 * 6; ctx.fillStyle = '#1b1130'; ctx.beginPath(); ctx.arc(Math.round(bx + x + 3), Math.round(by + y + 3), 4, 0, 7); ctx.fill(); ctx.fillStyle = '#c99a5b'; ctx.beginPath(); ctx.arc(Math.round(bx + x + 3), Math.round(by + y + 3), 3, 0, 7); ctx.fill(); F(x + 2, y + 2, 2, 2, '#8a5a35'); }
      if (snowy) F(-12, -22, 24, 2, '#ffffff');
    } else if (k === 'bike') {
      ctx.strokeStyle = '#1b1130'; ctx.lineWidth = 2; for (const dx of [-8, 8]) { ctx.beginPath(); ctx.arc(bx + dx, by - 7, 6, 0, 7); ctx.stroke(); }
      F(-8, -8, 16, 2, '#e63946'); F(-2, -15, 2, 8, '#e63946'); F(-4, -16, 6, 2, '#3d3d4a'); F(6, -16, 2, 9, '#9aa0aa'); F(4, -17, 6, 2, '#3d3d4a');
    } else if (k === 'dumpster') {
      F(-16, -24, 32, 24, '#1b1130'); F(-15, -23, 30, 22, '#3f8f48'); F(-15, -23, 30, 4, '#58c063'); F(-17, -25, 34, 3, '#2f6b4f');
      for (let i = -11; i < 13; i += 6) F(i, -18, 2, 15, '#2f6b4f'); F(-15, -1, 30, 1, '#00000055'); F(-13, 0, 4, 2, '#2b2236'); F(9, 0, 4, 2, '#2b2236');
      if (snowy) F(-17, -27, 34, 3, '#ffffff');
    } else if (k === 'pallets') {
      for (let i = 0; i < 3; i++) { F(-14, -6 - i * 5, 28, 4, '#a07a5a'); F(-14, -6 - i * 5, 28, 1, '#c99a5b'); F(-12, -3 - i * 5, 3, 2, '#5a3a26'); F(-1, -3 - i * 5, 3, 2, '#5a3a26'); F(10, -3 - i * 5, 3, 2, '#5a3a26'); }
      F(-11, -30, 12, 11, '#c99a5b'); F(-11, -30, 12, 2, '#e0b47a'); F(-6, -30, 1, 11, '#a0784a'); F(2, -26, 10, 7, '#b98a4b'); F(2, -26, 10, 2, '#d8a868');
      if (snowy) F(-12, -32, 14, 2, '#ffffff');
    } else if (k === 'bikerack') {
      for (let i = -12; i <= 8; i += 10) { ctx.strokeStyle = '#9aa0aa'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx + i + 2, by - 8, 5, Math.PI, 0); ctx.stroke(); F(i - 3, -8, 2, 8, '#9aa0aa'); F(i + 6, -8, 2, 8, '#9aa0aa'); }
      ctx.strokeStyle = '#1b1130'; ctx.lineWidth = 1.5; for (const dx of [-9, 3]) { ctx.beginPath(); ctx.arc(bx + dx, by - 5, 5, 0, 7); ctx.stroke(); } F(-9, -6, 12, 2, '#3d6fb0');
    } else if (k === 'planter') {
      F(-12, -14, 24, 16, '#2b2236'); F(-11, -13, 22, 14, '#a5adb8'); F(-11, -13, 22, 3, '#c8d0db');
      ctx.fillStyle = '#3f9b4f'; ctx.beginPath(); ctx.ellipse(bx, by - 18, 10, 7, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#58c063'; ctx.beginPath(); ctx.ellipse(bx - 3, by - 21, 5, 3, 0, 0, 7); ctx.fill();
    } else if (k === 'container') {
      const col = ['#c0583a', '#2a7ab0', '#3f8f48', '#d9a030'][(tr.x * 3 + tr.y) & 3];
      F(-17, -30, 34, 31, '#1b1130'); F(-16, -29, 32, 29, col); for (let i = -14; i < 15; i += 4) F(i, -27, 2, 26, SP.shade(col, 0.2)); F(-16, -29, 32, 3, SP.shade(col, 0.35)); F(-16, -3, 32, 3, SP.shade(col, -0.3)); F(-2, -24, 1, 20, SP.shade(col, -0.35)); F(1, -16, 2, 4, '#d9d4c7');
      if (snowy) F(-17, -32, 34, 3, '#ffffff');
    } else if (k === 'chiller') {
      F(-15, -26, 30, 26, '#1b1130'); F(-14, -25, 28, 24, '#d9dde3'); F(-14, -25, 28, 3, '#f4f6f9');
      for (let i = -12; i < 12; i += 3) F(i, -12, 2, 10, '#9aa0aa');
      ctx.fillStyle = '#2e3340'; ctx.beginPath(); ctx.ellipse(bx, by - 20, 10, 4, 0, 0, 7); ctx.fill();
      const a = time * (8 + tr.x % 3);
      ctx.fillStyle = '#7d8594'; for (let b = 0; b < 3; b++) { const t = a + (b * Math.PI * 2) / 3; for (let i = 2; i < 9; i++) ctx.fillRect(Math.round(bx + Math.cos(t) * i), Math.round(by - 20 + Math.sin(t) * i * 0.4), 2, 1); }
      F(-14, -1, 28, 1, '#5b6372'); F(10, -9, 3, 2, Math.floor(time * 2) % 2 ? '#3cff8a' : '#1f8a4c');
      if (snowy) F(-15, -28, 30, 3, '#ffffff');
    } else if (k === 'generator') {
      F(-16, -22, 32, 22, '#1b1130'); F(-15, -21, 30, 20, '#f2c230'); F(-15, -21, 30, 3, '#ffe066'); F(-12, -15, 12, 10, '#c99b1a'); for (let i = -11; i < -1; i += 2) F(i, -14, 1, 8, '#8a6a10');
      F(6, -30, 4, 10, '#5b6372'); F(5, -31, 6, 2, '#3d4555'); F(2, -10, 9, 4, '#2b2236'); F(3, -9, 3, 1, '#ff3b3b');
      if (snowy) F(-16, -24, 32, 3, '#ffffff');
    } else if (k === 'tank') {
      F(-12, -30, 24, 30, '#1b1130'); F(-11, -29, 22, 28, '#e3e7ef'); F(-11, -29, 6, 28, '#f4f6f9'); F(6, -29, 5, 28, '#c5ccdb'); F(-11, -18, 22, 2, '#2a9d8f'); F(-11, -29, 22, 3, '#c5ccdb');
      if (snowy) F(-12, -32, 24, 3, '#ffffff');
    }
  }
  // a pile of fallen leaves: bigger and taller the more have blown onto it, darker and flatter when soaked
  function leafPile(X, Y, tx, ty, n, wn) {
    const wet = /rain|drizzle|storm/.test(wn.type || ''), cols = wet ? ['#a0522d', '#8a4a22', '#b8792e', '#6e3b1c'] : ['#e07a3f', '#f2c230', '#c0582f', '#a0522d'];
    const r = 7 + n * 2, h = 3 + n * (wet ? 1 : 1.6), cx = X + 16, cy = Y + 22;
    ctx.fillStyle = '#00000026'; ctx.fillRect(cx - r, cy + 1, r * 2, 2);
    for (let i = 0; i < 6 + n * 7; i++) {
      const a = hashN(tx, i, 7), b = hashN(ty, i, 8), dx = (a - 0.5) * 2 * r, lift = (1 - Math.abs(a - 0.5) * 2) * h * b;
      ctx.fillStyle = cols[i % 4]; ctx.fillRect(Math.round(cx + dx - 1), Math.round(cy - lift - b * 3), 3, 2);
    }
  }
  // soil plots, crops, lawn length, leaves, snow and sheds (live)
  function drawGarden(s, w, time) {
    const o = s.outdoor;
    if (!o) return;
    const S = w.site;
    const x0 = Math.max(-S.l, Math.floor(cam.x / T) - 1), y0 = Math.max(-S.t, Math.floor(cam.y / T) - 1);
    const x1 = Math.min(w.W + S.r, Math.ceil((cam.x + cv.width) / T) + 1), y1 = Math.min(w.H + S.b, Math.ceil((cam.y + cv.height) / T) + 1);
    const lawn = G.EXT.LAWN[w.scene] || G.EXT.LAWN.suburb, grassy = S.garden && w.scene !== 'moon' && w.scene !== 'arctic';
    const se = G.FOL.season(), bladeT = G.FOL.bladeTones(G.FOL.seasonLawn(lawn, se)), wn = WX(), windNow = (wn.wind || 0) * (wn.windDir || 1);
    const F = (x, y, ww, hh, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, ww, hh); };
    const frost = w.scene === 'moon' ? 0 : o.frost || 0;
    for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) {
      if (!G.world.inYard(w, tx, ty) || G.world.tile(w, tx, ty) !== G.TILES.GRASS) continue;
      const X = tx * T - cam.x, Y = ty * T - cam.y, k = tx + ',' + ty, p = o.plots[k];
      if (p) {
        const wetC = SP.mix('#8a5a3c', '#4e2f1f', p.water);
        // neighbouring plots join into one soft-edged bed (see blobRuns)
        const pl = (dx, dy) => !!o.plots[(tx + dx) + ',' + (ty + dy)];
        const rim = SP.shade(wetC, -0.45), ridge = SP.shade(wetC, -0.25), hi = SP.shade(wetC, 0.15);
        for (const [y, a, b] of blobRuns(tx, ty, pl, 3.5, 9, 1, 'p')) F(X + a, Y + y, b - a, 1, rim);
        for (const [y, a, b] of blobRuns(tx, ty, pl, 3.5, 9, 0, 'p')) { const f = (y + ty * 32) % 7; F(X + a, Y + y, b - a, 1, f === 0 ? ridge : f === 6 ? hi : wetC); }
        if (p.compost) for (let i = 0; i < 6; i++) F(X + 4 + hashN(tx, i, 1) * 24, Y + 4 + hashN(ty, i, 2) * 24, 2, 1, '#2b1a10');
        if (p.weeds) for (let i = 0; i < 3; i++) { const wx2 = X + 4 + Math.floor(hashN(tx, ty, i + 9) * 22), wy = Y + 6 + Math.floor(hashN(ty, tx, i + 9) * 18); F(wx2, wy, 1, 5, '#6aa832'); F(wx2 - 2, wy + 1, 2, 1, '#6aa832'); F(wx2 + 1, wy + 2, 2, 1, '#8bc34a'); }
        if (p.water > 0.6) F(X + 6, Y + 26, 6, 1, '#9fc4ff88');
        continue;
      }
      if (grassy && !(w.path && w.path.has(k))) {
        // grass strands: short and neat when mown, long swaying tufts when it's grown
        const L = G.garden.lawnLen(s, tx, ty);
        if (L < 0.35 && (tx & 1) === 0) F(X, Y, 32, 32, 'rgba(255,255,255,0.05)');
        const n = 5 + Math.floor(L * 7), base = 2 + Math.round(L * 5);
        for (let i = 0; i < n; i++) {
          const gx = Math.round(X + 1 + hashN(tx, ty, i + 30) * 29), gy = Math.round(Y + 4 + hashN(ty, tx, i + 31) * 27);
          const hgt = base + Math.floor(hashN(tx + i, ty, 33) * 3);
          const bend = windNow * 2.2 + Math.sin(time * (1.8 + windNow * 4) + gx * 0.21 + gy * 0.13) * (0.5 + windNow * 1.6);
          if (i % 3 === 0) G.FOL.tuft(ctx, gx, gy, hgt, bend, bladeT, tx * 31 + ty * 17 + i);
          else G.FOL.blade(ctx, gx, gy, hgt, bend, bladeT);
        }
      }
      // frost: white tips on the grass and a pale rime over the lawn
      if (frost > 0.04 && o.snow < 0.6) {
        ctx.fillStyle = `rgba(228,238,252,${frost * 0.3})`; ctx.fillRect(X, Y, 32, 32);
        ctx.fillStyle = '#f6faff'; for (let i = 0; i < Math.round(frost * 16); i++) ctx.fillRect(Math.round(X + hashN(tx, ty, i + 70) * 31), Math.round(Y + hashN(ty, tx, i + 71) * 31), i % 3 ? 1 : 2, 1);
      }
      const nl = G.garden.leafAt(o, k);
      if (nl) leafPile(X, Y, tx, ty, nl, wn);
    }
    // butterflies on warm, dry summer days
    if (grassy && se.lush > 0.55 && R.darkness((s.gameTime / 3600) % 24) < 0.2 && !/rain|storm|snow|thunder|drizzle/.test(wn.type || '')) {
      const nB = Math.round((se.lush - 0.5) * 10);
      for (let i = 0; i < nB; i++) {
        const S2 = w.site, ax = (-S2.l + 2 + hashN(i, 1, 61) * (w.W + S2.l + S2.r - 4)) * T, ay = (-S2.t + 2 + hashN(i, 2, 61) * (w.H + S2.t + S2.b - 4)) * T;
        if (!(ay < 0 || ay > w.H * T || ax < 0 || ax > w.W * T)) continue; // only over the garden, not the roof
        if (w.cottage && ax >= w.cottage.x0 * T && ax <= (w.cottage.x1 + 1) * T && ay >= w.cottage.y0 * T && ay <= (w.cottage.y1 + 1) * T) continue;
        const bx2 = ax + Math.sin(time * 0.6 + i * 2) * 50 + Math.sin(time * 1.7 + i) * 12 - cam.x, by2 = ay + Math.cos(time * 0.5 + i * 3) * 30 + Math.sin(time * 9 + i) * 3 - cam.y;
        if (bx2 < -10 || by2 < -10 || bx2 > cv.width + 10 || by2 > cv.height + 10) continue;
        const col = ['#ffd166', '#ffffff', '#ff9ec7', '#8fd3ff'][i % 4], flap = Math.sin(time * 18 + i) > 0;
        F(Math.round(bx2), Math.round(by2), 1, 2, '#2b2236'); F(Math.round(bx2) - (flap ? 2 : 1), Math.round(by2) - 1, flap ? 2 : 1, 2, col); F(Math.round(bx2) + 1, Math.round(by2) - 1, flap ? 2 : 1, 2, col);
      }
    }
    // snow lying on the ground: a dusting lets the grass show through; deeper snow is solid white with soft
    // drifts, and the tracks you walk most are trodden down into grey-blue paths with footprints
    const snow = Math.max(o.snow, w.scene === 'arctic' ? 0.5 : 0), cm = o.snowCm || (w.scene === 'arctic' ? 18 : 0);
    if (snow > 0.02) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cv.width, cv.height); ctx.rect(w.W * T - cam.x, -cam.y, -w.W * T, w.H * T); ctx.clip('evenodd');
      ctx.fillStyle = `rgba(250,252,255,${Math.min(0.97, snow * (0.8 + Math.min(1, cm / 10) * 0.17))})`; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = `rgba(200,215,240,${snow * 0.5})`; for (let i = 0; i < 60; i++) ctx.fillRect(Math.floor(hashN(i, 1, 88) * cv.width), Math.floor(hashN(i, 2, 88) * cv.height), 6, 1);
      const pk = o.packed || {};
      for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) {
        if (!G.world.inYard(w, tx, ty)) continue;
        const X = tx * T - cam.x, Y = ty * T - cam.y, H = (a) => hashN(tx, ty, a);
        // drifts: the deeper the snow, the more soft mounds with a blue shadow under them
        if (cm > 5) for (let i = 0; i < Math.min(3, Math.floor(cm / 8) + 1); i++) if (H(i + 40) < 0.5) { const dx = Math.floor(H(i + 41) * 20), dy = Math.floor(H(i + 42) * 24), wd = 8 + Math.floor(H(i + 43) * 10); F(X + dx, Y + dy + 3, wd, 1, 'rgba(170,188,220,0.55)'); F(X + dx + 2, Y + dy, wd - 4, 2, '#ffffff'); }
        const pv = pk[tx + ',' + ty];
        if (pv > 0.05) {
          F(X + 3, Y + 3, 26, 26, `rgba(150,166,198,${0.12 + pv * 0.33})`); F(X + 7, Y + 6, 18, 20, `rgba(140,156,190,${pv * 0.25})`);
          for (let i = 0; i < 2 + Math.floor(pv * 4); i++) { const fx = X + 6 + Math.floor(H(i + 50) * 18), fy = Y + 4 + Math.floor(H(i + 51) * 22); F(fx, fy, 3, 4, 'rgba(110,126,165,0.55)'); F(fx + 5, fy + 3, 3, 4, 'rgba(110,126,165,0.45)'); }
        }
      }
      ctx.restore();
    }
    for (const sh of o.sheds) drawShed(w, sh);
  }
  function drawShed(w, sh) {
    const X = sh.x * T - cam.x, Y = sh.y * T - cam.y, Wd = sh.w * T, Hd = sh.h * T;
    const F = (x, y, ww, hh, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, ww, hh); };
    F(X + 6, Y + 8, Wd, Hd, 'rgba(0,0,0,0.25)');
    // plank floor
    F(X, Y, Wd, Hd, '#a07a5a');
    for (let yy = 0; yy < Hd; yy += 8) { F(X, Y + yy, Wd, 1, '#7a5a3c'); F(X + ((yy * 7) % Wd), Y + yy, 1, 8, '#7a5a3c'); }
    // back wall (wooden planks) with a little window
    const wall = sh.kind === 'big' ? '#8fb3c9' : '#7fb27a';
    F(X, Y, Wd, T, wall); for (let xx = 0; xx < Wd; xx += 6) F(X + xx, Y + 8, 1, 18, SP.shade(wall, -0.2));
    F(X, Y, Wd, 8, '#6b4a35'); F(X, Y + 6, Wd, 2, '#8a6247'); F(X, Y + 26, Wd, 6, SP.shade(wall, -0.3));
    F(X + Wd / 2 - 10, Y + 11, 20, 12, '#fff7e6'); F(X + Wd / 2 - 8, Y + 13, 16, 8, '#8fd3ff'); F(X + Wd / 2 - 1, Y + 13, 2, 8, '#fff7e6');
    // side and front walls seen from above
    F(X, Y, 8, Hd, '#6b4a35'); F(X + Wd - 8, Y, 8, Hd, '#6b4a35'); F(X + 2, Y, 2, Hd, '#8a6247'); F(X + Wd - 6, Y, 2, Hd, '#8a6247');
    const dx = (sh.w >> 1) * T;
    F(X, Y + Hd - 8, dx, 8, '#6b4a35'); F(X + dx + T, Y + Hd - 8, Wd - dx - T, 8, '#6b4a35');
    F(X, Y + Hd - 8, dx, 2, '#8a6247'); F(X + dx + T, Y + Hd - 8, Wd - dx - T, 2, '#8a6247');
    F(X + dx, Y + Hd - 2, T, 2, '#5a3a26');
    F(X + 10, Y + T + 2, Wd - 20, 2, '#00000022');
  }
  // warm sunbeams through the windows during the day, with dust motes
  function sunbeams(w, hour, time) {
    const d = R.darkness(hour), n = WX();
    if (d > 0.3 || w.scene === 'moon') return;
    const a = (n.type === 'clear' ? 0.13 : n.type === 'cloudy' ? 0.06 : 0.03) * (1 - d * 2);
    if (a <= 0.01) return;
    const lean = ((hour - 13) / 6) * 26;
    for (const wn of w.windows) {
      const x = wn.x * T - cam.x, y = wn.y * T + 26 - cam.y;
      if (x < -120 || x > cv.width + 120 || y > cv.height || y < -140) continue;
      const g = ctx.createLinearGradient(0, y, 0, y + 92);
      g.addColorStop(0, `rgba(255,236,170,${a})`); g.addColorStop(1, 'rgba(255,236,170,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + 4, y); ctx.lineTo(x + 28, y); ctx.lineTo(x + 34 + lean, y + 92); ctx.lineTo(x - 2 + lean, y + 92); ctx.fill();
      ctx.fillStyle = `rgba(255,248,220,${a * 3})`;
      for (let i = 0; i < 4; i++) { const t2 = (time * 0.15 + hashN(wn.x, i, 3)) % 1; ctx.fillRect(Math.round(x + 6 + hashN(wn.x, i, 4) * 20 + lean * t2), Math.round(y + t2 * 80), 1, 1); }
    }
  }

  // ---------------------------------------------------------------- sky
  const SKY = [[0, '#0b1026', '#1a1f45'], [5, '#151a40', '#2b2d63'], [6, '#f19a8b', '#ffd3a5'], [8, '#7cc8ff', '#c4ecff'], [17, '#7cc8ff', '#c4ecff'], [19, '#ff8f70', '#ffd08a'], [20.5, '#2a2a5e', '#4a3f7a'], [24, '#0b1026', '#1a1f45']];
  function skyAt(h) {
    for (let i = 0; i < SKY.length - 1; i++) { const [h0, a0, b0] = SKY[i], [h1, a1, b1] = SKY[i + 1]; if (h >= h0 && h <= h1) { const t = (h - h0) / (h1 - h0); return [SP.mix(a0, a1, t), SP.mix(b0, b1, t)]; } }
    return [SKY[0][1], SKY[0][2]];
  }
  R.darkness = function (h) { if (h >= 7 && h <= 18) return 0; if (h > 18 && h < 21) return ((h - 18) / 3) * 0.68; if (h > 5 && h < 7) return ((7 - h) / 2) * 0.68; return 0.68; };
  function drawWindow(w, wn, hour, time) {
    const x = wn.x * T + 5 - cam.x, y = wn.y * T + 10 - cam.y, ww = 22, hh = 13;
    const [top, bot] = w.scene === 'moon' ? ['#05050f', '#141428'] : skyAt(hour);
    const g = ctx.createLinearGradient(0, y, 0, y + hh); g.addColorStop(0, top); g.addColorStop(1, bot);
    ctx.fillStyle = g; ctx.fillRect(x, y, ww, hh);
    const night = R.darkness(hour) > 0.3 || w.scene === 'moon';
    if (night) for (let k = 0; k < 4; k++) if (((time * 2 + k + wn.x) | 0) % 5) { ctx.fillStyle = '#fff9d6'; ctx.fillRect(x + ((k * 7 + wn.x * 3) % ww), y + ((k * 5 + wn.x) % 7), 1, 1); }
    const wx = WX().type;
    const sunT = (hour - 6) / 14, gx = (wn.x * T) / (w.W * T);
    if (wx === 'clear' && w.scene !== 'moon' && sunT > 0 && sunT < 1 && Math.abs(sunT - gx) < 0.1) { ctx.fillStyle = '#ffe066'; ctx.fillRect(x + ww / 2 - 3, y + 7 - Math.sin(sunT * Math.PI) * 5, 5, 5); }
    const sc = { suburb: '#5aa83c', city: '#4b5160', park: '#4caf50', mountain: '#5f6c8a', arctic: '#ffffff', moon: '#9a9aa8' }[w.scene];
    ctx.fillStyle = night ? SP.mix(sc, '#101030', 0.6) : sc;
    if (w.scene === 'city') { ctx.fillRect(x + 2, y + 6, 5, 7); ctx.fillRect(x + 9, y + 3, 6, 10); ctx.fillRect(x + 16, y + 8, 5, 5); if (night) { ctx.fillStyle = '#ffe066'; ctx.fillRect(x + 11, y + 6, 1, 1); ctx.fillRect(x + 4, y + 9, 1, 1); } }
    else if (w.scene === 'mountain') { for (let k = 0; k < ww; k++) { const hh2 = 3 + Math.abs(((k + wn.x * 5) % 12) - 6); ctx.fillRect(x + k, y + hh - hh2, 1, hh2); } }
    else ctx.fillRect(x, y + hh - 3, ww, 3);
    if (w.scene === 'moon') { ctx.fillStyle = '#3d8bfd'; ctx.fillRect(x + 14, y + 2, 5, 5); ctx.fillStyle = '#5bd75b'; ctx.fillRect(x + 15, y + 3, 2, 2); }
    if (w.scene !== 'moon' && w.scene !== 'sea') windowWeather(wx, x, y, ww, hh, time, wn.x);
    ctx.fillStyle = '#fff7e6'; ctx.fillRect(x + 10, y, 2, hh);
    ctx.fillStyle = '#ffffff30'; ctx.fillRect(x + 1, y + 1, 3, hh - 2);
  }
  const WX = () => (G.weather ? G.weather.now : { type: 'clear', intensity: 0, wind: 0, fog: 0, clouds: 0 });
  const wet = (t) => t === 'rain' || t === 'drizzle' || t === 'storm';
  function windowWeather(wxType, x, y, ww, hh, time, k) {
    const n = WX(), I = n.intensity || 0, wind = n.wind || 0, dir = n.windDir || 1;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, ww, hh); ctx.clip();
    if (n.type !== 'clear') { ctx.fillStyle = `rgba(110,115,140,${0.2 + 0.5 * Math.max(n.clouds || 0, I)})`; ctx.fillRect(x, y, ww, hh); }
    if (n.type !== 'clear' && n.type !== 'fog') { ctx.fillStyle = `rgba(${215 - I * 90},${218 - I * 90},${230 - I * 80},0.85)`; const cx = x + ((time * (3 + wind * 12) + k * 9) % (ww + 16)) - 10; ctx.fillRect(cx, y + 1, 10, 3); ctx.fillRect(cx + 3, y, 5, 1); ctx.fillRect(cx - 8, y + 4, 8, 2); }
    if (n.fog > 0.1) { ctx.fillStyle = `rgba(222,226,236,${0.2 + n.fog * 0.6})`; ctx.fillRect(x, y, ww, hh); }
    if (wet(n.type)) {
      ctx.fillStyle = 'rgba(190,215,255,0.9)';
      const cnt = 3 + Math.round(I * 14), len = 2 + Math.round(I * 3);
      for (let i = 0; i < cnt; i++) { const px = x + ((((hashN(i, k, 3) * ww + time * (10 + wind * 60) * dir) % ww) + ww) % ww), py = y + ((hashN(i, k, 4) * hh + time * (40 + I * 60)) % hh); ctx.fillRect(Math.floor(px), Math.floor(py), 1, len); }
      // droplets running down the glass in heavy rain
      if (I > 0.5) for (let i = 0; i < 3; i++) { ctx.fillStyle = 'rgba(220,235,255,0.7)'; ctx.fillRect(x + 3 + i * 7, y + ((time * 6 + i * 5) % hh), 1, 2); }
    }
    if (n.type === 'snow') { ctx.fillStyle = '#ffffff'; for (let i = 0; i < 4 + I * 12; i++) { const px = x + ((((hashN(i, k, 5) * ww + Math.sin(time + i) * 2 + time * wind * 20 * dir) % ww) + ww) % ww), py = y + ((hashN(i, k, 6) * hh + time * (6 + I * 10)) % hh); ctx.fillRect(Math.floor(px), Math.floor(py), 1, 1); } ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y + hh - 1 - Math.round(I * 2), ww, 1 + Math.round(I * 2)); }
    if (n.type === 'storm' && flashOn(time, I)) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(x, y, ww, hh); }
    ctx.restore();
  }
  // lightning: more frequent the stronger the storm
  function flashOn(time, I) { const period = 12 - 8 * (I || 0.5); const t = time % period; return (t > 2 && t < 2.08) || (t > 2.18 && t < 2.24); }
  R.flashOn = flashOn;

  // rain / snow / hail / fog / wind over the yard, plus wet or snowy ground
  function outsideWeather(w, time, VW, VH, MW, MH, after) {
    const n = WX();
    if (w.scene === 'moon') return;
    const I = n.intensity || 0, wind = n.wind || 0, dir = n.windDir || 1;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.rect(-cam.x + MW, -cam.y, -MW, MH);
    for (const sh of (w.out && w.out.sheds) || []) ctx.rect(sh.x * T + sh.w * T - cam.x, sh.y * T - cam.y, -sh.w * T, sh.h * T);
    ctx.clip('evenodd');
    if (!after) {
      if (n.type === 'snow' || (n.freezing && n.type !== 'clear')) { ctx.fillStyle = `rgba(245,248,255,${n.type === 'snow' ? 0.3 + 0.6 * I : 0.25})`; ctx.fillRect(0, 0, VW, VH); }
      if (wet(n.type)) {
        ctx.fillStyle = `rgba(20,30,60,${0.1 + 0.25 * I})`; ctx.fillRect(0, 0, VW, VH);
        // puddles, more and bigger the heavier it rains
        for (let i = 0; i < 4 + I * 14; i++) { const px = Math.floor(hashN(i, 7, 1) * (MW + 6 * T) - 3 * T - cam.x), py = Math.floor(hashN(i, 7, 2) * (MH + 6 * T) - 3 * T - cam.y); const pw = 10 + I * 18; ctx.fillStyle = 'rgba(120,150,200,0.35)'; ctx.fillRect(px, py, pw, 4 + I * 3); ctx.fillStyle = 'rgba(200,220,255,0.35)'; ctx.fillRect(px + 2, py + 1, pw / 3, 1); }
        for (let i = 0; i < 10 + I * 40; i++) { const px = hashN(i, 9, 1) * VW, py = hashN(i, 9, 2) * VH; const r = ((time * (1.5 + I) + i * 0.37) % 1) * (3 + I * 5); ctx.strokeStyle = `rgba(200,220,255,${0.5 - r / 16})`; ctx.strokeRect(Math.floor(px - r), Math.floor(py - r / 2), Math.ceil(r * 2), Math.ceil(r)); }
      }
      if (n.type === 'cloudy' || n.type === 'storm') { ctx.fillStyle = `rgba(40,40,70,${0.06 + 0.12 * (n.clouds || I)})`; ctx.fillRect(0, 0, VW, VH); }
      // cloud shadows drifting with the wind
      if (n.type !== 'clear' && n.type !== 'fog') for (let i = 0; i < 3; i++) { const sx = ((hashN(i, 3, 3) * VW * 2 + time * (6 + wind * 40) * dir) % (VW + 200)) - 100, sy = hashN(i, 3, 4) * VH; ctx.fillStyle = 'rgba(20,20,50,0.08)'; ctx.beginPath(); ctx.ellipse(sx, sy, 90, 40, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore(); return;
    }
    const vx = wind * 420 * dir;
    if (wet(n.type)) {
      const cnt = Math.round((n.type === 'drizzle' ? 40 : 80) + I * 340), vy = (n.type === 'drizzle' ? 170 : 260) + I * 260, len = 2 + Math.round(I * 7);
      ctx.fillStyle = `rgba(200,222,255,${0.55 + I * 0.35})`;
      for (let i = 0; i < cnt; i++) {
        const px = ((((hashN(i, 1, 1) * VW + time * vx) % VW) + VW) % VW), py = ((hashN(i, 1, 2) * VH + time * vy) % VH);
        if (wind > 0.3) { const sl = Math.round((vx / vy) * len); ctx.fillRect(Math.floor(px), Math.floor(py), 1, Math.ceil(len / 2)); ctx.fillRect(Math.floor(px + sl / 2), Math.floor(py + len / 2), 1, Math.ceil(len / 2)); }
        else ctx.fillRect(Math.floor(px), Math.floor(py), 1, len);
      }
    }
    if (n.type === 'snow') {
      ctx.fillStyle = '#ffffff';
      const cnt = Math.round(30 + I * 320);
      for (let i = 0; i < cnt; i++) { const px = ((hashN(i, 2, 1) * VW + Math.sin(time * 1.3 + i) * (4 + wind * 6) + time * vx * 0.3) % VW + VW) % VW, py = ((hashN(i, 2, 2) * VH + time * (14 + I * 22 + (i % 5) * 4)) % VH); const sz = i % 4 === 0 && I > 0.5 ? 2 : 1; ctx.fillRect(Math.floor(px), Math.floor(py), sz, sz); }
    }
    if (n.hail) { ctx.fillStyle = '#e8f4ff'; for (let i = 0; i < 40 + I * 60; i++) { const px = ((hashN(i, 4, 1) * VW + time * vx) % VW + VW) % VW, py = ((hashN(i, 4, 2) * VH + time * 420) % VH); ctx.fillRect(Math.floor(px), Math.floor(py), 2, 2); } }
    // blowing leaves when it's windy
    if (wind > 0.3 && w.scene !== 'arctic') { const cols = ['#e07a3f', '#f2c230', '#8bc34a', '#c0582f']; for (let i = 0; i < Math.round(wind * 30); i++) { const px = ((hashN(i, 5, 1) * VW + time * (60 + wind * 220) * dir) % VW + VW) % VW, py = (hashN(i, 5, 2) * VH + Math.sin(time * 3 + i) * 10) % VH; ctx.fillStyle = cols[i % 4]; ctx.fillRect(Math.floor(px), Math.floor(py), 2 + (Math.floor(time * 6 + i) % 2), 2); } }
    if (n.fog > 0.1) { ctx.fillStyle = `rgba(225,228,240,${0.15 + n.fog * 0.6})`; ctx.fillRect(0, 0, VW, VH); }
    if (n.type === 'storm' && flashOn(time, I)) {
      ctx.fillStyle = `rgba(255,255,255,${0.35 + I * 0.35})`; ctx.fillRect(0, 0, VW, VH);
      // a jagged bolt somewhere in the yard
      let bx = hashN(Math.floor(time / (12 - 8 * I)), 6, 1) * VW, by = 0;
      ctx.fillStyle = '#fffbe0';
      while (by < VH * 0.7) { const nx = bx + (hashN(Math.floor(by), 6, 2) - 0.5) * 16; ctx.fillRect(Math.floor(Math.min(bx, nx)), Math.floor(by), Math.max(2, Math.abs(nx - bx)), 8); bx = nx; by += 8; }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- live overlays on sprites
  function ledColor(state, time, k) {
    if (state === 'run') return (Math.floor(time * 8 + k * 3) % 4) ? '#3cff8a' : '#13803f';
    if (state === 'hot') return (Math.floor(time * 6 + k) % 2) ? '#ff8c42' : '#ffd23f';
    if (state === 'err') return (Math.floor(time * 3) % 2) ? '#ff3b3b' : '#5a1010';
    return '#ffd23f';
  }
  const glows = [];
  function drawSprite(sp, fx, fy, fw, fh, state, time, alpha) {
    // anchor: centred on the footprint, bottom aligned with the footprint bottom
    const x = Math.round(fx + (fw - sp.w) / 2 - 1 - cam.x), y = Math.round(fy + fh - sp.h - 3 - cam.y);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = 'rgba(20,10,40,0.22)';
    ctx.beginPath(); ctx.ellipse(fx + fw / 2 - cam.x, fy + fh - 5 - cam.y, Math.max(6, sp.w / 2 - 1), 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(sp.cv, x, y);
    const on = state === 'run' || state === 'hot';
    for (const [fx2, fy2, r] of sp.fans) {
      const a = on ? time * 18 : 0.5;
      ctx.fillStyle = '#1b1530'; ctx.fillRect(x + 1 + fx2 - r, y + 1 + fy2 - r, r * 2, r * 2);
      ctx.fillStyle = on ? (sp.glow || '#8fd3ff') : '#5a5a6a';
      for (let k = 0; k < 4; k++) { const ang = a + (k * Math.PI) / 2; ctx.fillRect(Math.round(x + 1 + fx2 + Math.cos(ang) * (r - 2)) - 1, Math.round(y + 1 + fy2 + Math.sin(ang) * (r - 2)) - 1, 2, 2); }
      ctx.fillStyle = '#d0d0e0'; ctx.fillRect(x + fx2, y + fy2, 2, 2);
    }
    for (const [sx, sy, sw, sh] of sp.screens) {
      if (state === 'err') { ctx.fillStyle = (Math.floor(time * 2) % 2) ? '#5a1010' : '#2b0b0b'; ctx.fillRect(x + 1 + sx, y + 1 + sy, sw, sh); continue; }
      for (let k = 0; k < Math.floor((sh - 2) / 3); k++) { ctx.fillStyle = ['#5ee6c8', '#ff7b9c', '#ffd166', '#9b7bff', '#8fd3ff'][k % 5]; ctx.fillRect(x + 1 + sx + 2, y + 1 + sy + 2 + k * 3, Math.max(2, ((Math.floor(time * (on ? 4 : 0.5)) + k * 5) % (sw - 4))), 1); }
      glows.push([x + 1 + sx + sw / 2, y + 1 + sy + sh / 2, '#8fd3ff', 24]);
    }
    sp.leds.forEach(([lx, ly], k) => { const c = ledColor(state, time, k); ctx.fillStyle = c; ctx.fillRect(x + 1 + lx, y + 1 + ly, 2, 1); glows.push([x + 1 + lx, y + 1 + ly, c, 7]); });
    if (sp.glow) glows.push([x + sp.w / 2, y + sp.h / 2, sp.glow, 44]);
    ctx.globalAlpha = 1;
    return { x, y };
  }

  // each installed server unit: painted slab, status LED and a live activity bar (job progress)
  function drawBays(s, rack, sp, pos, stats, time) {
    const byId = G._mById || new Map(s.machines.map((m) => [m.id, m]));
    const jobs = G._jobById || new Map(s.queue.map((j) => [j.id, j]));
    const links = {}; // group -> [first bay, last bay]
    rack.bays.forEach((uid, i) => {
      const b = sp.bays[i];
      if (!b || !uid || uid === G.FILL) return;
      const u = byId.get(uid);
      if (!u) return;
      const size = G.unitSize(u), bl = sp.bays[Math.min(sp.bays.length - 1, i + size - 1)];
      const x = pos.x + 1 + b[0], y = pos.y + 1 + b[1], w = b[2], h = bl[1] + bl[3] - b[1];
      const col = u.color || G.chassisById[u.type].color;
      const st = stats.get(u.id) || { status: 'ok', throttle: 1 };
      const lead = u.grp ? G.leadOf(s, u, byId) : u;
      const job = lead.job && jobs.get(lead.job);
      const state = st.status !== 'ok' ? 'err' : job ? (st.throttle < 0.95 ? 'hot' : 'run') : 'idle';
      ctx.fillStyle = col; ctx.fillRect(x, y, w, h - 1);
      ctx.fillStyle = SP.shade(col, 0.4); ctx.fillRect(x, y, w, 1);
      ctx.fillStyle = SP.shade(col, -0.35); ctx.fillRect(x, y + h - 2, w, 1);
      if (size > 1) { // GPU sled: a vented grille with two fans
        ctx.fillStyle = SP.shade(col, -0.45);
        for (let k = 0; k < w - 8; k += 2) ctx.fillRect(x + 2 + k, y + 6, 1, h - 9);
        const spin = Math.floor(time * (job ? 12 : 3)) % 2;
        for (const fx of [x + 3, x + w - 9]) { ctx.fillStyle = '#10121a'; ctx.fillRect(fx, y + 5, 5, 5); ctx.fillStyle = SP.shade(col, 0.2); ctx.fillRect(fx + 2, y + 5 + spin * 2, 1, 1 + (1 - spin) * 2); ctx.fillRect(fx + 1 + spin * 2, y + 7, 1 + (1 - spin) * 2, 1); }
      }
      // activity bar
      const bx = x + 2, bw = w - 8;
      ctx.fillStyle = '#10121a'; ctx.fillRect(bx, y + 2, bw, 2);
      const frac = job ? Math.min(1, job.done / job.units) : 0;
      const bc = state === 'run' ? '#3cff8a' : state === 'hot' ? '#ff8c42' : state === 'err' ? ((Math.floor(time * 3) % 2) ? '#ff3b3b' : '#5a1010') : '#ffd23f';
      ctx.fillStyle = bc;
      if (state === 'err') ctx.fillRect(bx, y + 2, bw, 2);
      else if (job) { ctx.fillRect(bx, y + 2, Math.max(1, Math.round(bw * frac)), 2); if (Math.floor(time * 8 + i) % 3) { ctx.fillStyle = '#ffffff'; ctx.fillRect(bx + ((Math.floor(time * 20) + i * 3) % bw), y + 2, 1, 2); } }
      else ctx.fillRect(bx, y + 2, 2, 2);
      const lc = state === 'run' ? ((Math.floor(time * 8 + i * 3) % 4) ? '#3cff8a' : '#13803f') : bc;
      ctx.fillStyle = lc; ctx.fillRect(x + w - 4, y + 2, 2, 2);
      glows.push([x + w - 3, y + 3, lc, 7]);
      if (u.grp) { const L = links[u.grp] || (links[u.grp] = { first: i, last: i, bays: [] }); L.last = i; L.bays.push(i); }
    });
    // cluster links: a glowing cable per cluster joining its units (A and B on the left, C and D on the right)
    for (const g in links) {
      const L = links[g], col = G.GROUP_COLS[g], b0 = sp.bays[L.first], b1 = sp.bays[L.last];
      const left = g <= 2, x = pos.x + 1 + (left ? b0[0] - g : b0[0] + b0[2] + (g - 3));
      const y0 = pos.y + 1 + b0[1] + 2, y1 = pos.y + 1 + b1[1] + 3;
      ctx.fillStyle = col; ctx.fillRect(x, y0, 1, y1 - y0 + 1);
      for (const i of L.bays) ctx.fillRect(left ? x : x - 1, pos.y + 1 + sp.bays[i][1] + 2, 2, 1);
      const py = y0 + ((Math.floor(time * 30) + g * 5) % Math.max(1, y1 - y0 + 1));
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, py, 1, 2);
      glows.push([x, (y0 + y1) / 2, col, 18]);
    }
  }

  function bracket(x, y, w, h, col, t) {
    const o = Math.floor(t * 4) % 2;
    ctx.fillStyle = col;
    const L = 6;
    x -= cam.x + 2 + o; y -= cam.y + 2 + o; w += 4 + o * 2; h += 4 + o * 2;
    ctx.fillRect(x, y, L, 2); ctx.fillRect(x, y, 2, L); ctx.fillRect(x + w - L, y, L, 2); ctx.fillRect(x + w - 2, y, 2, L);
    ctx.fillRect(x, y + h - 2, L, 2); ctx.fillRect(x, y + h - L, 2, L); ctx.fillRect(x + w - L, y + h - 2, L, 2); ctx.fillRect(x + w - 2, y + h - L, 2, L);
  }

  // ---------------------------------------------------------------- the cat-bot mascot
  function lineFree(s, w, x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8); for (let i = 1; i <= n; i++) if (G.world.solidAt(s, w, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false; return true; }
  function updateCat(s, w, dt) {
    if (!cat.placed) { cat.x = s.player.x; cat.y = s.player.y; cat.tx = cat.x; cat.ty = cat.y; cat.placed = true; }
    if (G.bot) G.bot.tick(s, dt);
    if (cat.happy > 0) cat.happy -= dt;
    if (cat.fx && (cat.fx.t -= dt) <= 0) cat.fx = null;
    if (cat.wait > 0) { cat.wait -= dt; return; }
    const dx = cat.tx - cat.x, dy = cat.ty - cat.y, d = Math.hypot(dx, dy);
    if (d < 1.5) {
      const en = s.bot ? s.bot.energy : 0.7;
      cat.wait = (1 + Math.random() * 4) * (en < 0.2 ? 2.5 : 1);
      const follow = Math.random() < 0.15 + 0.45 * en;
      const bx = follow ? s.player.x : cat.x, by = follow ? s.player.y : cat.y;
      for (let k = 0; k < 15; k++) {
        const nx = bx + (Math.random() - 0.5) * 160, ny = by + (Math.random() - 0.5) * 120;
        if (!G.world.solidAt(s, w, nx, ny) && lineFree(s, w, cat.x, cat.y, nx, ny)) { cat.tx = nx; cat.ty = ny; break; }
      }
      return;
    }
    const en = s.bot ? s.bot.energy : 0.7, sp = (22 + 36 * en + (cat.happy > 0 ? 25 : 0)) * dt; // a fed Spark zips about
    const nx = cat.x + (dx / d) * Math.min(sp, d), ny = cat.y + (dy / d) * Math.min(sp, d);
    if (G.world.solidAt(s, w, nx, ny)) { cat.tx = cat.x; cat.ty = cat.y; return; }
    cat.x = nx; cat.y = ny;
    if (Math.abs(dx) > 0.5) cat.dir = dx > 0 ? 'right' : 'left';
  }
  R.resetCat = () => { cat.placed = false; };
  R.bot = cat;

  // Spark: blinks now and then, hops when it's happy, and its chest light shows how charged it is
  function drawBot(s, time) {
    const happy = cat.happy > 0, blink = !happy && (time % 4.3) < 0.13;
    const walking = cat.wait <= 0 && Math.hypot(cat.tx - cat.x, cat.ty - cat.y) > 1.5;
    const sp = SP.cat(cat.dir, walking ? Math.floor(time * 8) % 2 : 0, blink, happy);
    const hop = happy ? Math.round(Math.abs(Math.sin(time * 9)) * 3) : walking ? (Math.floor(time * 8) % 2) : 0;
    const x = Math.round(cat.x - 10 - cam.x), y = Math.round(cat.y - 25 - cam.y - hop);
    ctx.fillStyle = 'rgba(20,10,40,0.22)'; ctx.beginPath(); ctx.ellipse(Math.round(cat.x - cam.x), Math.round(cat.y - 1 - cam.y), 7 - hop * 0.5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(sp.cv, x, y);
    const en = s.bot ? s.bot.energy : 0.7;
    ctx.fillStyle = en > 0.45 ? '#7dff9b' : en > 0.2 ? '#ffd166' : (Math.floor(time * 3) % 2 ? '#ff6b6b' : '#7a2a2a');
    ctx.fillRect(x + 9, y + 20, 2, 1);
    // the spark on its antenna glows softly (more when it's well fed)
    glows.push([cat.x - cam.x, y + 4, '#ffb48a', 10 + en * 10 + Math.sin(time * 3) * 2]);
    if (cat.fx) {
      const k = cat.fx.t, up = (2.2 - k) * 10;
      if (cat.fx.kind === 'heart') { ctx.font = '9px sans-serif'; ctx.globalAlpha = Math.min(1, k); ctx.fillText('♥', x + 12, y - 2 - up); ctx.fillText('♥', x + 3, y + 2 - up * 0.7); ctx.globalAlpha = 1; }
      else if (cat.fx.kind === 'chip') {
        if (k > 1.7) ctx.drawImage(SP.chip().cv, x + 5, y + 2 - Math.round((k - 1.7) * 30)); // the chip goes in
        else { ctx.fillStyle = '#ffd166'; for (let i = 0; i < 6; i++) { const a = i * 1.047 + time * 4, r = 6 + (1.7 - k) * 10; ctx.fillRect(Math.round(cat.x + Math.cos(a) * r - cam.x), Math.round(cat.y - 10 + Math.sin(a) * r * 0.6 - cam.y), 2, 2); } }
      }
    }
  }

  // ---------------------------------------------------------------- main draw
  let lastT = 0;
  R.draw = function (s, ui, stats, time) { return G.world.view(s, () => drawFrame(s, ui, stats, time)); };
  function drawFrame(s, ui, stats, time) {
    const dt = Math.min(0.1, time - lastT || 0.016); lastT = time;
    if (R._chunk !== R.gfx().chunky) { R._chunk = R.gfx().chunky; if (G.onResize) { G.onResize(); return; } }
    // out in the neighbourhood or the park: the house and garden aren't drawn at all (see town.js)
    if (G.town && G.town.active(s)) { G.town.frame(s, ui, time, dt); return; }
    const w = G.world.get(s);
    if (!w.staticCanvas) w.staticCanvas = G.world.raw(w, () => buildStatic(w));
    // a house is a little cottage from the garden and full size inside (see G.world.view)
    const cot = w.cottage, OUT = !!cot && w.mode === 'out', IN = !!cot && w.mode === 'in';
    const inFP = (o) => o.x >= 0 && o.y >= 0 && o.x < w.W && o.y < w.H;
    const shown = (o) => !cot || (OUT ? !inFP(o) : inFP(o));
    const p = s.player;
    const VW = cv.width, VH = cv.height, MW = w.W * T, MH = w.H * T;
    // the camera can drift up to 3 tiles outside the walls so you can see the yard (and the weather)
    const S = w.site, EXc = 3 * T;
    let cx0 = -S.l * T - EXc, cx1 = (w.W + S.r) * T + EXc - VW, cy0 = -S.t * T - EXc, cy1 = (w.H + S.b) * T + EXc - VH;
    if (IN) { cx0 = -2 * T; cx1 = MW + 2 * T - VW; cy0 = -2 * T; cy1 = MH + 2 * T - VH; }
    const tx = cx1 <= cx0 ? (cx0 + cx1) / 2 : G.clamp(p.x - VW / 2, cx0, cx1);
    const ty = cy1 <= cy0 ? (cy0 + cy1) / 2 : G.clamp(p.y - VH / 2, cy0, cy1);
    cam.x += (tx - cam.x) * Math.min(1, dt * 8); cam.y += (ty - cam.y) * Math.min(1, dt * 8);
    if (Math.abs(tx - cam.x) > 300 || Math.abs(ty - cam.y) > 300 || !R._camInit) { cam.x = tx; cam.y = ty; R._camInit = true; }
    cam.x = Math.round(cam.x); cam.y = Math.round(cam.y);
    ctx.imageSmoothingEnabled = false;

    // outside ground
    const gr = GROUND[w.scene] || GROUND.suburb;
    ctx.fillStyle = gr[0]; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = gr[1];
    const ox = ((cam.x % 16) + 16) % 16, oy = ((cam.y % 16) + 16) % 16;
    for (let y = -oy; y < VH; y += 16) for (let x = -ox; x < VW; x += 16) if (hashN(Math.floor((x + cam.x) / 16), Math.floor((y + cam.y) / 16), 7) < 0.3) ctx.fillRect(x + 4, y + 6, 2, 2);
    if (!w.outCanvas || w.outSeason !== G.FOL.season().key) { w.outCanvas = G.world.raw(w, () => buildOutdoor(w)); w.outSeason = G.FOL.season().key; }
    if (IN) { ctx.fillStyle = '#120c1c'; ctx.fillRect(0, 0, VW, VH); } // inside: the rooms float in the dark
    else {
      ctx.drawImage(w.outCanvas, -w.outOff[0] * T - cam.x, -w.outOff[1] * T - cam.y);
      drawGarden(s, w, time);
      outsideWeather(w, time, VW, VH, OUT ? 0 : MW, OUT ? 0 : MH, false);
    }
    // the building's shadow follows the sun (crisp when sunny, soft when it's grey)
    {
      const hr = (s.gameTime / 3600) % 24, n = WX(), d = R.darkness(hr);
      const sunF = n.type === 'clear' ? 1 : n.type === 'cloudy' ? 0.45 - 0.25 * (n.clouds || 0.5) : n.type === 'fog' ? 0.1 : 0.12;
      SUN.dx = G.clamp((hr - 12) * 4, -26, 26); SUN.dy = 8 + Math.min(14, Math.abs(hr - 12) * 1.6); SUN.a = (0.12 + 0.28 * sunF) * (1 - d * 1.2);
      if (SUN.a > 0.02 && !IN) { ctx.fillStyle = `rgba(30,16,50,${SUN.a})`; if (OUT) ctx.fillRect(cot.x0 * T - cam.x + SUN.dx, cot.y0 * T - cam.y + SUN.dy, cot.w * T, cot.h * T); else ctx.fillRect(-cam.x + SUN.dx, -cam.y + SUN.dy, MW, MH); }
    }
    const hour = (s.gameTime / 3600) % 24;
    if (!OUT) {
      ctx.drawImage(w.staticCanvas, -cam.x, -cam.y);
      for (const wn of w.windows) drawWindow(w, wn, hour, time);
      sunbeams(w, hour, time);
    }
    // hot rooms glow a little red (with a dithered haze), cold ones a little blue
    if (s.temps) for (const z in s.temps) {
      if (OUT ? z[0] === 'r' : IN && z[0] !== 'r') continue;
      const T = s.temps[z]; if (T < 27 && T > 15) continue;
      let x0, y0, x1, y1;
      if (z[0] === 'r') { const rm = w.rooms[+z.slice(1)]; if (!rm) continue; x0 = rm.x0 + 1; y0 = rm.y0 + 1; x1 = rm.x1; y1 = rm.y1; }
      else { const sh = (s.outdoor && s.outdoor.sheds || []).find((q) => 's' + q.id === z); if (!sh) continue; x0 = sh.x + 1; y0 = sh.y + 1; x1 = sh.x + sh.w - 1; y1 = sh.y + sh.h - 1; }
      const a = T >= 27 ? Math.min(0.28, (T - 27) / 35) : Math.min(0.15, (15 - T) / 40);
      ctx.fillStyle = T >= 27 ? `rgba(255,70,40,${a})` : `rgba(90,160,255,${a})`;
      ctx.fillRect(x0 * T_ - cam.x, y0 * T_ - cam.y, (x1 - x0) * T_, (y1 - y0) * T_);
      if (T >= 32) { ctx.fillStyle = `rgba(255,180,120,${Math.min(0.5, (T - 32) / 20)})`; for (let i = 0; i < 12; i++) { const ph = (time * 0.6 + hashN(i, x0, 3)) % 1; ctx.fillRect(Math.round(x0 * T_ + hashN(i, y0, 4) * (x1 - x0) * T_ - cam.x), Math.round(y1 * T_ - ph * (y1 - y0) * T_ - cam.y), 1, 3); } }
    }

    updateCat(s, w, dt);
    glows.length = 0;

    // y-sorted objects
    const items = [];
    for (const m of s.machines) if (!m.carried && !m.rack && shown(m)) { const c = G.chassisById[m.type]; items.push({ by: (m.y + c.h) * T, t: 'm', o: m }); }
    for (const d of s.decor) if (!d.carried && !(p.carry && p.carry.id === d.id) && d.x != null && shown(d)) { const D = G.DECOR[d.kind]; items.push({ by: (d.y + D.h) * T, t: 'd', o: d }); }
    items.push({ by: p.y + 1, t: 'p' });
    for (const pet of s.pets || []) if (pet.site === s.siteId && shown({ x: pet.x / T, y: (pet.y - 4) / T })) items.push({ by: pet.y + (pet.on ? 4 : 0), t: 'pet', o: pet });
    if (shown({ x: cat.x / T, y: (cat.y - 4) / T })) items.push({ by: cat.y + 1, t: 'c' });
    const snowy = (s.outdoor && s.outdoor.snow > 0.3) || w.scene === 'arctic';
    if (OUT) items.push({ by: (cot.y1 + 1) * T, t: 'cottage' });
    if (!IN) for (const tr of w.yardTrees || []) items.push({ by: (tr.y + 1) * T - 6, t: 'tree', o: tr });
    if (s.outdoor && !IN) for (const k in s.outdoor.plots) { const pl = s.outdoor.plots[k]; if (!pl.crop) continue; const [px2, py2] = k.split(',').map(Number); items.push({ by: (py2 + 1) * T - 4, t: 'crop', o: pl, x: px2, y: py2 }); }
    items.sort((a, b) => a.by - b.by);
    for (const it of items) {
      if (it.t === 'm') {
        const m = it.o, c = G.chassisById[m.type], st = stats.get(m.id) || { status: 'ok', throttle: 1 };
        const state = st.status !== 'ok' && !m.bays ? 'err' : m.job ? (st.throttle < 0.95 ? 'hot' : 'run') : 'idle';
        const sp = SP.machine(m.type, m.color || c.color);
        const pos = drawSprite(sp, m.x * T, m.y * T, c.w * T, c.h * T, m.bays ? 'idle' : state, time);
        if (sp.bays && m.bays) drawBays(s, m, sp, pos, stats, time);
        if (state === 'hot' && Math.random() < 0.2) particles.push({ x: pos.x + cam.x + Math.random() * c.w * T, y: pos.y + cam.y, vy: -14, life: 1, c: Math.random() < 0.5 ? '#ff6b6b' : '#ffa94d' });
        if (m.role === 'manager') { const X = Math.round(m.x * T + c.w * T / 2 - cam.x), Y = Math.round(pos.y - 10); ctx.fillStyle = '#2b2236'; ctx.fillRect(X - 7, Y - 1, 14, 8); ctx.fillStyle = '#ffd166'; ctx.fillRect(X - 6, Y + 2, 12, 4); ctx.fillRect(X - 6, Y, 2, 2); ctx.fillRect(X - 1, Y - 1, 2, 3); ctx.fillRect(X + 4, Y, 2, 2); ctx.fillStyle = '#ff7b9c'; ctx.fillRect(X - 1, Y + 3, 2, 2); }
        const selM = G._mById && G._mById.get(ui.selected);
        if (ui.selected === m.id || (selM && selM.rack === m.id)) bracket(m.x * T, m.y * T, c.w * T, c.h * T, '#ffffff', time);
      } else if (it.t === 'd') {
        const d = it.o, D = G.DECOR[d.kind];
        drawSprite(SP.decor(d.kind), d.x * T, d.y * T, D.w * T, D.h * T, 'run', time);
        if (D.cooler) { const z = G.heat.zoneAt(s, w, d.x, d.y), Tz = G.heat.temp(s, z); if (Tz != null && Tz > 18.2) { ctx.fillStyle = 'rgba(190,230,255,0.8)'; for (let i = 0; i < 5; i++) { const ph = (time * 0.9 + i / 5) % 1; ctx.fillRect(Math.round(d.x * T + D.w * T / 2 + Math.sin(time * 3 + i) * 6 - cam.x), Math.round(d.y * T + 30 + ph * 26 - cam.y), 2, 1); } } }
        if (D.light && d.kind !== 'desk') glows.push([d.x * T + (D.w * T) / 2 - cam.x, d.y * T - 4 - cam.y, D.light, d.kind === 'lamp' ? 70 : 36]);
      } else if (it.t === 'tree') drawTree(it.o, time, snowy);
      else if (it.t === 'cottage') { const pic = G.EXT.cottage(w, snowy); ctx.drawImage(pic.cv, Math.round(pic.x - cam.x), Math.round(pic.y - cam.y)); R.frostPic(ctx, w, pic, Math.round(pic.x - cam.x), Math.round(pic.y - cam.y), snowy, (s.outdoor && s.outdoor.frost) || 0); cottageSmoke(pic, time); }
      else if (it.t === 'crop') { const sp = SP.crop(it.o.crop, it.o.dead ? -1 : Math.min(3, Math.floor(it.o.g * 3.999)), it.o.hp < 0.6); const sway = Math.round(Math.sin(time * 2 + it.x) * ((WX().wind || 0) * 1.5)); ctx.drawImage(sp.cv, Math.round(it.x * T + (T - sp.cv.width) / 2 - cam.x + sway), Math.round((it.y + 1) * T - 4 - sp.cv.height - cam.y)); if (it.o.g >= 1 && !it.o.dead && Math.floor(time * 2) % 2) { ctx.fillStyle = '#fff3c4'; ctx.fillRect(Math.round(it.x * T + 26 - cam.x), Math.round(it.y * T + 2 - cam.y), 2, 2); } }
      else if (it.t === 'p') drawPlayer(s, time, w, snowy);
      else if (it.t === 'pet') G.pets.draw(ctx, cam, it.o, time);
      else {
        drawBot(s, time);
      }
    }
    // the odd car or neighbour going past the end of the garden
    if (OUT && G.town) G.town.drawPassers(ctx, cam, w, time);

    // a manager's team, shown when the manager (or a team member) is selected
    {
      const sel = G._mById && G._mById.get(ui.selected);
      const boss = sel && (sel.role === 'manager' ? sel : sel.mgr && G._mById.get(sel.mgr));
      if (boss && !boss.carried) {
        const cb = G.chassisById[boss.type], bx = (boss.x + cb.w / 2) * T - cam.x, by = (boss.y + cb.h / 2) * T - cam.y;
        ctx.fillStyle = '#ffd166';
        for (const x of s.machines) {
          if (x.mgr !== boss.id || x.carried) continue;
          const p2 = x.rack ? G._mById.get(x.rack) : x; if (!p2) continue;
          const c2 = G.chassisById[p2.type], tx2 = (p2.x + c2.w / 2) * T - cam.x, ty2 = (p2.y + c2.h / 2) * T - cam.y;
          const n = Math.ceil(Math.hypot(tx2 - bx, ty2 - by) / 6), off = (time * 3) % 1;
          for (let i = 0; i < n; i++) { const f = (i + off) / n; ctx.fillRect(Math.round(bx + (tx2 - bx) * f) - 1, Math.round(by + (ty2 - by) * f) - 1, 2, 2); }
        }
      }
    }
    // interaction target / placement ghost
    const tgt = ui.target;
    if (tgt && !p.carry) {
      const fw = tgt.t === 'm' ? G.chassisById[tgt.o.type].w : G.DECOR[tgt.o.kind].w, fh = tgt.t === 'm' ? G.chassisById[tgt.o.type].h : G.DECOR[tgt.o.kind].h;
      bracket(tgt.o.x * T, tgt.o.y * T, fw * T, fh * T, '#ffe066', time);
    }
    if (ui.gtarget && !p.carry) bracket(ui.gtarget.x * T + 2, ui.gtarget.y * T + 2, T - 4, T - 4, ui.gtarget.act === 'look' ? '#ffffff88' : '#7dff9b', time);
    if ((p.carry || (ui.ghost && ui.ghost.mouse)) && ui.ghost) {
      const g = ui.ghost;
      // dragging with the mouse: show the thing itself, see-through, where it will land
      if (g.mouse && g.o) {
        if (g.t === 'm') drawSprite(SP.machine(g.o.type, g.o.color || G.chassisById[g.o.type].color), g.x * T, g.y * T, g.w * T, g.h * T, 'idle', time, 0.7);
        else drawSprite(SP.decor(g.o.kind), g.x * T, g.y * T, g.w * T, g.h * T, 'run', time, 0.7);
      }
      if (g.fine) { // faint snap grid around the spot, so you can see where it will land
        const N = G.SNAP, H2 = T / N, cx = Math.round(g.x * N), cy = Math.round(g.y * N), R = N + 2;
        for (let j = -R; j <= g.h * N + R; j++) for (let i = -R; i <= g.w * N + R; i++) {
          const gx = (cx + i) * H2, gy = (cy + j) * H2, tt = G.world.tile(w, gx / T, gy / T);
          if (tt !== G.TILES.FLOOR && tt !== G.TILES.GRASS) continue;
          const a = 0.45 - (0.4 / R) * Math.max(0, -i, i - g.w * N, -j, j - g.h * N);
          if (a <= 0.03) continue;
          ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
          ctx.fillRect(Math.round(gx - cam.x) - 1, Math.round(gy - cam.y) - 1, 2, 2);
        }
      }
      ctx.fillStyle = g.ok ? 'rgba(60,255,138,0.25)' : 'rgba(255,59,59,0.25)';
      ctx.fillRect(g.x * T - cam.x, g.y * T - cam.y, g.w * T, g.h * T);
      bracket(g.x * T, g.y * T, g.w * T, g.h * T, g.ok ? '#3cff8a' : '#ff3b3b', time);
    }

    // the roof: shown while you're outside, fades away as you walk in
    const ptx = Math.floor(p.x / T), pty = Math.floor((p.y - 2) / T);
    const insideB = ptx >= 0 && pty >= 0 && ptx < w.W && pty < w.H && G.world.tile(w, ptx, pty) !== G.TILES.VOID;
    if (cot) roofA = OUT ? 1 : 0; // the cottage has its own roof, drawn with the garden
    else {
      const rTarget = insideB || ui.roofOff ? 0 : 1;
      roofA += (rTarget - roofA) * Math.min(1, dt * 5);
      if (Math.abs(rTarget - roofA) < 0.01) roofA = rTarget;
      if (roofA > 0.01) drawRoof(s, w, time, hour);
    }

    for (let i = particles.length - 1; i >= 0; i--) { const q = particles[i]; q.y += q.vy * dt; if (q.vx || q.leaf) q.x += ((q.vx || 0) + (q.leaf ? Math.sin(time * 3 + q.sway) * 14 : 0)) * dt; q.life -= dt; if (q.life <= 0) particles.splice(i, 1); else { ctx.fillStyle = q.c; ctx.fillRect(Math.round(q.x - cam.x), Math.round(q.y - cam.y), 2, 2); } }

    if (!IN) outsideWeather(w, time, VW, VH, OUT ? 0 : MW, OUT ? 0 : MH, true);
    weatherGrade(w, VW, VH, hour, time);

    // night lighting
    const dark = w.scene === 'moon' ? Math.max(0.25, R.darkness(hour)) : R.darkness(hour);
    if (dark > 0) {
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, VW, VH);
      lctx.fillStyle = `rgba(14,10,46,${dark})`; lctx.fillRect(0, 0, VW, VH);
      lctx.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, a) => { const g = lctx.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = g; lctx.fillRect(x - r, y - r, r * 2, r * 2); };
      for (const rm of OUT ? [] : w.rooms) {
        const cx = ((rm.x0 + rm.x1 + 1) / 2) * T - cam.x, cy = ((rm.y0 + rm.y1 + 1) / 2) * T - cam.y;
        const rr = Math.min(rm.x1 - rm.x0, rm.y1 - rm.y0) * 15 + 30;
        if (roofA < 0.95 && cx > -rr && cy > -rr && cx < VW + rr && cy < VH + rr) hole(cx, cy, rr, 0.32 * (1 - roofA));
      }
      // with the roof on (you're outside), lights inside the building don't shine through it: only its windows glow
      if (roofA > 0.3) { const X0 = -cam.x, Y0 = -cam.y; for (let i = glows.length - 1; i >= 0; i--) { const [x, y] = glows[i]; if (x >= X0 && y >= Y0 && x < X0 + MW && y < Y0 + MH) glows.splice(i, 1); } }
      // lit windows on the front wall, the porch light and skylights
      const glowCols = new Set();
      const cPic = OUT ? G.EXT.cottage(w, snowy) : null;
      if (cPic) { glows.push([cPic.lamp[0] - cam.x, cPic.lamp[1] - cam.y, '#ffd27a', 44]); for (const [x, y, ww, hh] of cPic.wins) { if (hashN(x, y, 5) > 0.8) continue; hole(x + ww / 2 - cam.x, y + hh / 2 - cam.y, Math.max(ww, hh) + 6, 0.85); } }
      const winList = (OUT ? [] : w.facadeWins || []).concat(w.roof && roofA > 0.05 ? w.roof.wins.map(([x, y, ww, hh]) => [x - G.EXT.PAD, y - G.EXT.PAD, ww, hh]) : []);
      for (const [x, y, ww, hh] of winList) { if (hashN(x, y, 5) > 0.72) continue; const X = x - cam.x, Y = y - cam.y; if (X < -40 || Y < -40 || X > VW + 40 || Y > VH + 40) continue; hole(X + ww / 2, Y + hh / 2, Math.max(ww, hh) + 4, 0.8); const col = Math.floor(x / (T * 2)) + ',' + Math.floor(y / T); if (!glowCols.has(col)) { glowCols.add(col); glows.push([X + ww / 2, Y + hh + 6, '#ffd27a', 24]); } }
      if (w.porch && !cot) glows.push([w.porch[0] - cam.x, w.porch[1] - cam.y, '#ffd27a', 46]);
      if (w.roof && roofA > 0.05) for (const [x, y, r] of w.roof.lights) { hole(x - G.EXT.PAD - cam.x, y - G.EXT.PAD - cam.y, r * 0.6, 0.55 * roofA); }
      for (const sh of (!IN && s.outdoor && s.outdoor.sheds) || []) hole((sh.x + sh.w / 2) * T - cam.x, (sh.y + sh.h / 2) * T - cam.y, sh.w * 14, 0.3);
      for (const [x, y] of OUT ? [] : w.sconces || []) { glows.push([x - cam.x, y - cam.y, '#ffd27a', 40]); } // wall lights are indoors
      for (const [x, y, , r] of glows) hole(x, y, r, 0.85);
      hole(p.x - cam.x, p.y - 14 - cam.y, 50, 0.55);
      ctx.fillStyle = `rgba(255,205,120,${Math.min(0.85, dark * 1.3)})`;
      for (const [x, y, ww, hh] of OUT ? [] : w.facadeWins || []) if (hashN(x, y, 5) <= 0.72) ctx.fillRect(x - cam.x, y - cam.y, ww, hh);
      if (cPic) for (const [x, y, ww, hh] of cPic.wins) if (hashN(x, y, 5) <= 0.8) ctx.fillRect(Math.round(x - cam.x), Math.round(y - cam.y), ww, hh);
      if (w.roof && roofA > 0.05) { ctx.globalAlpha = roofA; for (const [x, y, ww, hh] of w.roof.wins) if (hashN(x - G.EXT.PAD, y - G.EXT.PAD, 5) <= 0.72) ctx.fillRect(x - G.EXT.PAD - cam.x, y - G.EXT.PAD - cam.y, ww, hh); ctx.globalAlpha = 1; }
      if (w.roof && roofA > 0.05) { ctx.globalAlpha = roofA * Math.min(1, dark * 1.4); for (const [x, y, r0] of w.roof.lights) { const r = r0 * 0.7, X = x - G.EXT.PAD - cam.x, Y = y - G.EXT.PAD - cam.y, g = ctx.createRadialGradient(X, Y, 1, X, Y, r); g.addColorStop(0, 'rgba(255,214,140,0.45)'); g.addColorStop(1, 'rgba(255,214,140,0)'); ctx.fillStyle = g; ctx.fillRect(X - r, Y - r, r * 2, r * 2); } ctx.globalAlpha = 1; }
      ctx.drawImage(light, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      for (const [x, y, c, r] of glows) { if (r < 20) continue; const g = ctx.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, c + (r < 30 ? '26' : '40')); g.addColorStop(1, c + '00'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
      ctx.globalCompositeOperation = 'source-over';
      for (const [x, y, c, r] of glows) if (r < 20) { ctx.fillStyle = c; ctx.fillRect(x, y, 2, 1); }
    } else if (roofA < 0.99) {
      // daytime: lamps and wall lights still pool warm light on the floor
      ctx.globalCompositeOperation = 'lighter';
      const k = 1 - roofA;
      const warm = (x, y, r, a) => { const g = ctx.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, `rgba(255,190,110,${a * k})`); g.addColorStop(1, 'rgba(255,190,110,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
      for (const [x, y, c, r] of glows) if (r >= 60) warm(x, y + 20, r + 10, 0.13);
      for (const [x, y] of w.sconces || []) warm(x - cam.x, y - cam.y + 6, 34, 0.12);
      ctx.globalCompositeOperation = 'source-over';
    }
    // lightning lights everything up for a moment, even at night
    if (WX().type === 'storm' && flashOn(time, WX().intensity)) { ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(220,230,255,${0.35 + 0.25 * roofA})`; ctx.fillRect(0, 0, VW, VH); ctx.globalCompositeOperation = 'source-over'; }
    // soft vignette pulls the eye to the middle, like a cosy diorama
    vignette(VW, VH);
    const gx = R.gfx();
    if (gx.depth && roofA > 0.02) foreground(w, VW, VH, time, hour);
    drawTransition(VW, VH, time, dt);
    if (gx.retro) retroFilter(VW, VH);
  }
  let vign = null;
  function vignette(VW, VH) {
    if (!vign || vign.width !== VW || vign.height !== VH) {
      vign = document.createElement('canvas'); vign.width = VW; vign.height = VH;
      const vc = vign.getContext('2d'), g = vc.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.hypot(VW, VH) * 0.6);
      g.addColorStop(0, 'rgba(24,10,34,0)'); g.addColorStop(1, 'rgba(24,10,34,0.38)'); vc.fillStyle = g; vc.fillRect(0, 0, VW, VH);
    }
    ctx.drawImage(vign, 0, 0);
  }
  // what town.js needs to draw the neighbourhood with the same camera, weather, light and filters
  R.kit = () => ({ ctx, cv, cam, light, lctx, particles, glows, SUN, drawPlayer, outsideWeather, weatherGrade, drawTransition, retroFilter, vignette, WX, hashN, flashOn });

  // chimney smoke for the cottage
  function cottageSmoke(pic, time) {
    const n = WX(), wind = (n.wind || 0) * (n.windDir || 1), cold = n.temp != null ? G.clamp((18 - n.temp) / 18, 0.25, 1) : 0.5;
    for (let k = 0; k < 7; k++) {
      const ph = (time * 0.35 + k / 7) % 1, x = pic.smoke[0] + Math.sin(time * 1.3 + k) * 2 + wind * ph * 40 + ph * 6, y = pic.smoke[1] - ph * 46, r = 3 + ph * 7;
      ctx.globalAlpha = (1 - ph) * 0.45 * cold; ctx.fillStyle = '#e9e6f0'; ctx.beginPath(); ctx.arc(Math.round(x - cam.x), Math.round(y - cam.y), r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- going in and out of the house
  // A circle closes in on you, the view swaps between the garden and the inside, and it opens again.
  let trans = null;
  R.transition = function (cb) { if (trans) return; trans = { t: 0, cb, done: false }; G.audio && G.audio.sfx('click'); };
  R.busy = () => !!trans;
  function drawTransition(VW, VH, time, dt) {
    if (!trans) return;
    trans.t += dt / 0.75;
    if (trans.t >= 0.5 && !trans.done) { trans.done = true; trans.cb(); R._camInit = false; }
    if (trans.t >= 1) { trans = null; return; }
    const S = G.state(), p = S.player;
    const f = trans.t < 0.5 ? 1 - trans.t * 2 : (trans.t - 0.5) * 2; // 1 -> 0 -> 1
    const rad = Math.max(0, Math.hypot(VW, VH) * 0.6 * f * f);
    const cx = Math.round(p.x - cam.x), cy = Math.round(p.y - 16 - cam.y);
    ctx.save(); ctx.fillStyle = '#0b0712'; ctx.beginPath(); ctx.rect(0, 0, VW, VH);
    // a stepped (pixel) circle
    const st = 4; for (let y = -rad; y < rad; y += st) { const hw = Math.sqrt(Math.max(0, rad * rad - (y + st / 2) * (y + st / 2))); const q = Math.round(hw / st) * st; if (q > 0) ctx.rect(cx + q, Math.round(cy + y), -q * 2, st); }
    ctx.fill('evenodd'); ctx.restore();
  }

  // ---------------------------------------------------------------- retro look
  // Every frame is snapped to a crisp, vibrant palette. Smooth gradients (light, shadows, haze) turn into
  // ordered-dither patterns locked to the world, so they don't shimmer when the camera moves.
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
  const LV = 10, STEP = 255 / (LV - 1);
  const QT = new Uint8Array(256 * 16); // [value*16 + bayer] -> quantised value
  for (let v = 0; v < 256; v++) for (let b = 0; b < 16; b++) { const q = Math.round((v + BAYER[b] * STEP * 0.85) / STEP); QT[v * 16 + b] = Math.max(0, Math.min(255, Math.round(q * STEP))); }
  function retroFilter(VW, VH) {
    let img;
    try { img = ctx.getImageData(0, 0, VW, VH); } catch (e) { return; }
    const d = img.data, ox = ((cam.x % 4) + 4) % 4, oy = ((cam.y % 4) + 4) % 4;
    for (let y = 0; y < VH; y++) {
      const row = ((y + oy) & 3) << 2;
      let i = y * VW * 4;
      for (let x = 0; x < VW; x++, i += 4) {
        let r = d[i], g = d[i + 1], b = d[i + 2];
        // richer colour: push away from grey, add a little contrast
        const l = (r * 77 + g * 151 + b * 28) >> 8;
        r = l + (r - l) * 1.18; g = l + (g - l) * 1.18; b = l + (b - l) * 1.18;
        r = (r - 128) * 1.08 + 128; g = (g - 128) * 1.08 + 128; b = (b - 128) * 1.08 + 128;
        r = r < 0 ? 0 : r > 255 ? 255 : r | 0; g = g < 0 ? 0 : g > 255 ? 255 : g | 0; b = b < 0 ? 0 : b > 255 ? 255 : b | 0;
        const k = row | ((x + ox) & 3);
        d[i] = QT[(r << 4) | k]; d[i + 1] = QT[(g << 4) | k]; d[i + 2] = QT[(b << 4) | k];
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  // dark, high-contrast leaves (or posts and wires in town) framing the view when you're outside
  function foreground(w, VW, VH, time, hour) {
    const n = WX(), wind = (n.wind || 0) * (n.windDir || 1);
    const leafy = w.site && w.site.garden && w.scene !== 'moon';
    ctx.globalAlpha = Math.min(1, roofA * 1.2);
    const px = -cam.x * 0.25, py = -cam.y * 0.25; // moves a bit faster than the world: it's closer to you
    const blob = (x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), r, 0, 7); ctx.fill(); };
    if (leafy) {
      // dark ferns and tall grass at the bottom, drooping leafy boughs at the top
      const night = R.darkness(hour) > 0.3;
      const se = G.FOL.season(), dull = Math.max(0, -se.lush) * 0.6, aut = se.autumn * (1 - se.bare) * 0.5;
      const c0 = night ? '#05090e' : '#0a1a17', c1 = night ? '#0b151c' : SP.mix(SP.mix('#123128', '#2e2a16', dull), '#3a2214', aut), c2 = night ? '#16242c' : SP.mix(SP.mix('#1f4a35', '#4a4224', dull), '#6a3a1a', aut);
      const P = (x, y, col, w2 = 2, h2 = 2) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w2, h2); };
      const frond = (x, y, ang, len, curl, sway, seed) => {
        let a = ang, X = x, Y = y;
        for (let t = 0; t < len; t += 2) {
          a += curl + sway * 0.004; X += Math.cos(a) * 2; Y += Math.sin(a) * 2;
          P(X, Y, c0, 3, 3);
          const leaf = Math.max(1, (1 - t / len) * len * 0.28);
          if ((t >> 1) % 2 === 0) for (const side of [-1, 1]) {
            const la = a + side * 1.2 + 0.35; // leaflets angle forward a little
            for (let k = 1; k < leaf; k += 1.5) P(X + Math.cos(la) * k, Y + Math.sin(la) * k, k > leaf - 2 ? c2 : c1, 2, 2);
          }
        }
      };
      for (const [ax, sx] of [[0, 1], [VW, -1]]) {
        const sw = Math.sin(time * 1.3 + ax) * (1 + Math.abs(wind) * 4) + wind * 3;
        // bottom: ferns fanning up and inwards
        for (let i = 0; i < 6; i++) {
          const h = hashN(i, ax, 41), len = 50 + h * 50;
          const ang = -Math.PI / 2 + sx * (0.25 + i * 0.22) - (sx < 0 ? 0 : 0);
          frond(ax + sx * (h * 40 - 10) + (px % 40) * 0.2, VH + 6 + (py % 30) * 0.15, ang, len, sx * 0.025, sw * sx, i);
        }
        // tall grass blades among them
        for (let i = 0; i < 16; i++) {
          const h = hashN(i, ax, 42), bx = ax + sx * (10 + h * 130), hh = 18 + hashN(i, 7, ax) * 34, bend = sw * 1.6 + sx * 6 * hashN(i, 9, 43);
          for (let k = 0; k < hh; k += 2) { const f = k / hh; P(bx + bend * f * f, VH - k, f > 0.8 ? c2 : c0, 2, 2); }
        }
        // a mushroom or two
        if (!night && hashN(ax, 1, 44) < 0.7) { const mx = ax + sx * 70, my = VH - 10; P(mx - 1, my - 6, '#d9cbb0', 3, 7); P(mx - 6, my - 10, '#5a2c2a', 13, 4); P(mx - 4, my - 12, '#7a3a34', 9, 2); P(mx - 3, my - 9, '#e9dcc4', 2, 1); P(mx + 2, my - 10, '#e9dcc4', 2, 1); }
        // top: boughs hanging in from the corner
        for (let i = 0; i < 4; i++) {
          const h = hashN(i, ax, 45);
          frond(ax - sx * 6, -6 + i * 14 + (py % 30) * 0.15, sx > 0 ? 0.35 + i * 0.25 : Math.PI - 0.35 - i * 0.25, 60 + h * 50, sx * 0.02, sw * sx, i + 9);
        }
      }
    } else {
      // street posts and overhead wires
      const c0 = '#11131c';
      const wx = ((px * 2) % (VW + 300) + VW + 300) % (VW + 300) - 150;
      ctx.fillStyle = c0; ctx.fillRect(Math.round(wx), 0, 10, VH); ctx.fillRect(Math.round(wx) - 14, 18, 38, 6);
      ctx.fillStyle = '#2a2f40'; ctx.fillRect(Math.round(wx) + 2, 0, 2, VH);
      ctx.strokeStyle = c0; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 30 + Math.sin(time) * 1); ctx.quadraticCurveTo(VW / 2, 58, VW, 26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 44); ctx.quadraticCurveTo(VW / 2, 70, VW, 40); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const SUN = { dx: 6, dy: 8, a: 0.25 };
  // colour grading for the weather: bright and warm when sunny, dull when cloudy, darker in the rain,
  // dark with lightning flashes in a storm. Toned down indoors, where the lamps are on.
  function weatherGrade(w, VW, VH, hour, time) {
    if (w.scene === 'moon') return;
    const n = WX(), I = n.intensity || 0, day = 1 - Math.min(1, R.darkness(hour) / 0.68);
    const k = 1 - (1 - roofA) * 0.45; // indoors: 55%
    const layer = (op, col, a) => { if (a <= 0.005) return; ctx.globalCompositeOperation = op; ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = col; ctx.fillRect(0, 0, VW, VH); };
    const t = n.type;
    if (t === 'clear') { layer('soft-light', '#ffcf8a', 0.35 * day * k); layer('screen', '#fff4dc', 0.07 * day * k); }
    else if (t === 'cloudy') { const cl = n.clouds != null ? n.clouds : 0.6; layer('saturation', '#808080', (0.15 + 0.25 * cl) * k); layer('multiply', '#c4c9d6', (0.3 + 0.35 * cl) * k); }
    else if (t === 'drizzle' || t === 'rain') { layer('saturation', '#808080', (0.3 + 0.2 * I) * k); layer('multiply', '#9aa6bd', (0.45 + 0.35 * I) * k); }
    else if (t === 'storm') { layer('saturation', '#808080', 0.45 * k); layer('multiply', '#6a7592', (0.65 + 0.3 * I) * k); }
    else if (t === 'fog') { layer('saturation', '#808080', 0.35 * k); layer('screen', '#c8ccd8', 0.25 * k); }
    else if (t === 'snow') { layer('saturation', '#808080', 0.2 * k); layer('multiply', '#dde4f0', 0.35 * k); layer('screen', '#ffffff', 0.06 * k); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  R.SUN = SUN;
  let roofA = 0;
  R.roofAlpha = () => roofA;
  function drawRoof(s, w, time, hour) {
    if (!w.roof) w.roof = G.EXT.buildRoof(w);
    const rf = w.roof, P = G.EXT.PAD, X0 = -P - cam.x, Y0 = -P - cam.y;
    ctx.globalAlpha = roofA;
    ctx.drawImage(rf.cv, X0, Y0);
    const n = WX(), o = s.outdoor;
    // rain darkens the roof, snow settles on it
    const wet = n.type === 'rain' || n.type === 'storm' || n.type === 'drizzle' ? 0.12 + 0.2 * (n.intensity || 0.5) : 0;
    if (wet) {
      if (!rf.wet) { rf.wet = document.createElement('canvas'); rf.wet.width = rf.snow.width; rf.wet.height = rf.snow.height; const c = rf.wet.getContext('2d'); c.drawImage(rf.snow, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#1a2440'; c.fillRect(0, 0, rf.wet.width, rf.wet.height); }
      ctx.globalAlpha = roofA * wet; ctx.drawImage(rf.wet, X0, Y0);
      ctx.globalAlpha = roofA * 0.5; ctx.fillStyle = '#cfe0ff';
      for (let i = 0; i < 14; i++) { const t2 = (time * 1.5 + hashN(i, 5, 9)) % 1; const rx = Math.floor(hashN(i, 1, 9) * w.W * T), ry = Math.floor(hashN(i, 2, 9) * w.H * T); if (G.EXT.isRoof(w, Math.floor(rx / T), Math.floor(ry / T))) ctx.fillRect(rx - cam.x, ry - cam.y, 2 + Math.floor(t2 * 4), 1); }
    }
    const snow = Math.max(o ? o.snow : 0, w.scene === 'arctic' ? 0.6 : 0);
    if (snow > 0.02) { ctx.globalAlpha = roofA * Math.min(0.72, snow * 0.9); ctx.drawImage(rf.snow, X0, Y0); }
    const fr = o && w.scene !== 'moon' ? o.frost || 0 : 0;
    if (fr > 0.04 && snow < 0.5) { ctx.globalAlpha = roofA * fr * 0.38; ctx.drawImage(rf.snow, X0, Y0); } // white rime on a frosty morning
    ctx.globalAlpha = roofA;
    // spinning fans and roof vents
    for (const f of rf.fans) {
      const cx = f.x + X0, cy = f.y + Y0;
      if (cx < -20 || cy < -20 || cx > cv.width + 20 || cy > cv.height + 20) continue;
      if (f.kind === 'turbine') { ctx.fillStyle = '#8a93a6'; for (let k = 0; k < 3; k++) { const ox = ((time * f.sp * 6 + k * 5) % 14) - 7; ctx.fillRect(Math.round(cx + ox), Math.round(cy - 4), 1, 7); } ctx.fillStyle = '#e9eef5'; ctx.fillRect(Math.round(cx - 7), Math.round(cy - 6), 14, 2); }
      else spin(cx, cy, f.r, time * f.sp, '#9aa0aa');
    }
    // chimney smoke drifts with the wind
    const wind = (n.wind || 0) * (n.windDir || 1);
    const cold = n.temp != null ? G.clamp((18 - n.temp) / 18, 0.25, 1) : 0.5;
    for (const [sx, sy] of rf.smoke) for (let k = 0; k < 7; k++) {
      const ph = (time * 0.35 + k / 7) % 1, x = sx + X0 + Math.sin(time * 1.3 + k) * 2 + wind * ph * 40 + ph * 6, y = sy + Y0 - ph * 46, r = 3 + ph * 7;
      ctx.globalAlpha = roofA * (1 - ph) * 0.45 * cold; ctx.fillStyle = '#e9e6f0'; ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = roofA;
    for (const [bx, by] of rf.blink) if (Math.floor(time * 1.2) % 2 === 0) { ctx.fillStyle = '#ff3b3b'; ctx.fillRect(bx + X0 - 1, by + Y0 - 1, 4, 4); }
    ctx.globalAlpha = 1;
  }

  // frost on a house seen from the garden or the street: a rimed roof and icy corners on the windows
  R.frostPic = function (c, w, pic, X, Y, snowy, fr) {
    if (fr < 0.04 || (w && w.scene === 'moon')) return;
    if (!snowy) { const sn = G.EXT.cottage(w, true); c.globalAlpha = fr * 0.45; c.drawImage(sn.cv, X, Y); c.globalAlpha = 1; }
    c.fillStyle = `rgba(240,248,255,${0.35 + fr * 0.55})`;
    const ox = X - pic.x, oy = Y - pic.y; // the window list is in world pixels
    for (const [x0, y0, ww, hh] of pic.wins || []) { const x = x0 + ox - X, y = y0 + oy - Y; const k = Math.max(2, Math.round(Math.min(ww, hh) * 0.4 * fr)); for (let i = 0; i < k; i++) { c.fillRect(X + x, Y + y + hh - 1 - i, k - i, 1); c.fillRect(X + x + ww - (k - i), Y + y + hh - 1 - i, k - i, 1); } c.fillRect(X + x, Y + y, Math.max(1, Math.round(ww * fr * 0.5)), 1); }
  };
  // standing in deep snow hides your feet (less on a trodden track)
  R.snowLegs = function (c, camv, x, y, cm) {
    if (!(cm > 1.5)) return;
    const hgt = Math.min(11, Math.round(cm / 2.2)), X = Math.round(x - 10 - camv.x), Y = Math.round(y + 1 - hgt - camv.y);
    c.fillStyle = '#f4f7ff'; c.fillRect(X, Y, 20, hgt + 1); c.fillStyle = '#ffffff'; c.fillRect(X + 2, Y - 1, 16, 1); c.fillStyle = 'rgba(160,178,212,0.7)'; c.fillRect(X, Y + hgt, 20, 1);
  };
  function drawPlayer(s, time, w, snowy) {
    const p = s.player;
    // the walk cycle follows the distance walked, so feet don't slide whatever the speed
    const frame = p.moving ? 1 + (Math.floor((p.walkD || 0) / (p.running ? 16 : 12)) % 4) : 0;
    if (p.moving && frame !== p._lastFrame && (frame === 1 || frame === 3)) { // a foot lands
      G.audio.sfx('step', { vol: p.running ? 1.2 : 0.8 });
      const outside = !G.world.room(G.world.get(s), p.x / T, p.y / T);
      if (p.running || outside) for (let i = 0; i < (p.running ? 3 : 1); i++) particles.push({ x: p.x + (Math.random() - 0.5) * 10, y: p.y - 1, vy: -6 - Math.random() * 6, life: 0.35, c: outside ? 'rgba(120,150,90,0.8)' : 'rgba(220,210,200,0.7)' });
    }
    p._lastFrame = frame;
    const sp = SP.person(p.look || G.defaultLook(), p.dir, frame);
    const x = Math.round(p.x - 14 - cam.x), y = Math.round(p.y - 44 - cam.y);
    ctx.fillStyle = 'rgba(20,10,40,0.28)';
    ctx.beginPath(); ctx.ellipse(p.x - cam.x, p.y - 1 - cam.y, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(sp.cv, x, y);
    R.snowLegs(ctx, cam, p.x, p.y, p.snowCm);
    // wading through a bush: its front leaves hide your legs
    if (p.inBush && w && w.yardTrees) {
      const tx = Math.floor(p.x / T), ty = Math.floor((p.y - 4) / T), tr = w.yardTrees.find((q) => q.kind === 'bush' && q.x === tx && q.y === ty);
      if (tr) {
        const FO = G.FOL, se = FO.season(), vr = ((tr.x * 7 + tr.y * 13) % 6 + 6) % 6, sc = Math.max(7, Math.min(16, Math.round(tr.s * 10)));
        const b = FO.bush(vr, sc, snowy, (tr.x * 7 + tr.y) % 3 === 0 ? '#ff7b9c' : null, se);
        const bx = Math.round((tr.x + 0.5) * T - cam.x), by = Math.round((tr.y + 1) * T - 6 - cam.y), top = Math.round(p.y - 17 - cam.y);
        const dx = Math.round(bx - b.w / 2 + (tr._sway || 0) / 3), dy = by - b.h + 2, cut = Math.max(0, top - dy);
        if (cut < b.h) ctx.drawImage(b.cv, 0, cut, b.w, b.h - cut, dx, dy + cut, b.w, b.h - cut);
      }
    }
    // stamina bar while sprinting or getting your breath back
    if (p.stamina != null && p.stamina < 0.999) {
      const bx = Math.round(p.x - 12 - cam.x), by = Math.round(p.y - 50 - cam.y);
      ctx.fillStyle = '#1b1130'; ctx.fillRect(bx - 1, by - 1, 26, 5);
      ctx.fillStyle = p.tired ? '#ff7b7b' : p.stamina < 0.3 ? '#ffb84d' : '#7dff9b';
      ctx.fillRect(bx, by, Math.round(24 * p.stamina), 3);
    }
    if (p.carry) {
      const ob = p.carry.t === 'm' ? s.machines.find((m) => m.id === p.carry.id) : s.decor.find((d) => d.id === p.carry.id);
      if (ob) {
        const csp = p.carry.t === 'm' ? SP.machine(ob.type, ob.color || G.chassisById[ob.type].color) : SP.decor(ob.kind);
        const k = Math.min(1, 30 / csp.w, 32 / csp.h);
        const bob = frame === 2 || frame === 4 ? -1 : 0;
        ctx.drawImage(csp.cv, Math.round(p.x - (csp.cv.width * k) / 2 - cam.x), Math.round(p.y - 38 - csp.cv.height * k - cam.y + bob), Math.round(csp.cv.width * k), Math.round(csp.cv.height * k));
      }
    }
  }
})(window.G);

// World renderer: camera that follows the player, cached floor/wall layer, y-sorted sprites,
// animated LEDs/fans/screens, day/night sky in the windows and night lighting.
(function (G) {
  const T = G.TILE;
  const SP = G.sprites;
  const R = (G.render = {});
  let cv, ctx, light, lctx, scale = 2;
  const cam = { x: 0, y: 0 };
  const particles = [];
  const cat = { x: 0, y: 0, tx: 0, ty: 0, wait: 0, dir: 'right', placed: false };

  R.init = function (canvas) { cv = canvas; ctx = cv.getContext('2d'); light = document.createElement('canvas'); lctx = light.getContext('2d'); };
  R.resize = function (sw, sh) {
    scale = sw > 1700 ? 3 : 2;
    cv.width = Math.max(200, Math.floor(sw / scale)); cv.height = Math.max(150, Math.floor(sh / scale));
    cv.style.width = cv.width * scale + 'px'; cv.style.height = cv.height * scale + 'px';
    light.width = cv.width; light.height = cv.height;
  };
  R.cam = cam;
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
  R.say = (s, text) => domText(s.player.x, s.player.y - 44, text, 'bubble', null, 2600);

  // ---------------------------------------------------------------- static layer (floors, walls)
  const GROUND = { suburb: ['#7ec850', '#72bb46'], city: ['#5f6470', '#585d69'], park: ['#86cf5a', '#79c14f'], mountain: ['#717688', '#686d7e'], arctic: ['#eef6ff', '#dde9f6'], moon: ['#8f8f9c', '#84848f'] };
  const CAP = '#45375a', CAP2 = '#56466e';
  function hashN(x, y, k) { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  function floorTile(c, w, x, y, rm) {
    const st = G.ROOMS[rm ? rm.type : 'hall'];
    const px = x * T, py = y * T;
    const [c0, c1] = st.c;
    const F = (a, b, ww, hh, col) => { c.fillStyle = col; c.fillRect(px + a, py + b, ww, hh); };
    switch (st.floor) {
      case 'wood':
        for (let k = 0; k < 4; k++) { F(0, k * 8, 32, 8, k % 2 ? c0 : c1); F(0, k * 8 + 7, 32, 1, SP.shade(c0, -0.2)); const seam = Math.floor(hashN(x, y, k) * 24) + 4; F(seam, k * 8, 1, 7, SP.shade(c0, -0.2)); F(0, k * 8, 32, 1, SP.shade(c0, 0.12)); }
        break;
      case 'carpet': F(0, 0, 32, 32, c0); for (let k = 0; k < 18; k++) F(Math.floor(hashN(x, y, k) * 32), Math.floor(hashN(y, x, k) * 32), 1, 1, c1); break;
      case 'checker': F(0, 0, 32, 32, c0); F(0, 0, 16, 16, c1); F(16, 16, 16, 16, c1); break;
      case 'tile': F(0, 0, 32, 32, c0); F(0, 15, 32, 2, c1); F(15, 0, 2, 32, c1); F(1, 1, 6, 1, '#ffffff'); break;
      case 'marble': F(0, 0, 32, 32, (x + y) % 2 ? c0 : c1); F(0, 0, 32, 1, '#ffffff55'); for (let k = 0; k < 10; k++) F(k * 3 + Math.floor(hashN(x, y, 1) * 4), k * 3, 2, 1, SP.shade(c1, -0.08)); break;
      case 'raised': {
        F(0, 0, 32, 32, c0); F(0, 0, 32, 2, SP.shade(c0, 0.25)); F(0, 30, 32, 2, SP.shade(c0, -0.25)); F(30, 0, 2, 32, SP.shade(c0, -0.15)); F(0, 0, 2, 32, SP.shade(c0, 0.1));
        if ((x * 7 + y * 3) % 5 === 0) for (let yy = 6; yy < 28; yy += 4) for (let xx = 6; xx < 28; xx += 4) F(xx, yy, 2, 2, SP.shade(c0, -0.35));
        break;
      }
      default: // concrete
        F(0, 0, 32, 32, c0);
        for (let k = 0; k < 10; k++) F(Math.floor(hashN(x, y, k) * 31), Math.floor(hashN(y, x, k + 3) * 31), 2, 1, k % 2 ? c1 : SP.shade(c0, 0.08));
        if (hashN(x, y, 99) < 0.08) F(4, 10, 14, 1, SP.shade(c0, -0.2));
        F(0, 0, 32, 1, SP.shade(c0, -0.06)); F(0, 0, 1, 32, SP.shade(c0, -0.06));
    }
    if (rm && st.lines) { const Y = '#f2c230'; if (x === rm.x0 + 2) F(0, 0, 3, 32, Y); if (x === rm.x1 - 2) F(29, 0, 3, 32, Y); if (y === rm.y0 + 2) F(0, 0, 32, 3, Y); if (y === rm.y1 - 2) F(0, 29, 32, 3, Y); }
    if (rm && st.hazard && y === rm.y1 - 1) { for (let k = 0; k < 32; k += 8) { F(k, 26, 4, 6, '#f2c230'); F(k + 4, 26, 4, 6, '#2b2236'); } }
  }

  function wallFace(c, x, y, st) {
    const px = x * T, py = y * T;
    const F = (a, b, ww, hh, col) => { c.fillStyle = col; c.fillRect(px + a, py + b, ww, hh); };
    F(0, 0, 32, 32, st.wall);
    for (let k = 0; k < 4; k++) F(k * 8 + 3, 8, 2, 18, SP.shade(st.wall, 0.12));
    F(0, 0, 32, 8, CAP); F(0, 6, 32, 2, CAP2); F(0, 8, 32, 1, '#00000030');
    F(0, 26, 32, 6, st.trim); F(0, 26, 32, 1, SP.shade(st.trim, 0.3)); F(0, 31, 32, 1, SP.shade(st.trim, -0.35));
  }

  function buildStatic(w) {
    const sc = document.createElement('canvas');
    sc.width = w.W * T; sc.height = w.H * T;
    const c = sc.getContext('2d');
    const { FLOOR, DOOR, WALL } = G.TILES;
    const tile = (x, y) => G.world.tile(w, x, y);
    const roomAt = (x, y) => G.world.room(w, x, y);
    for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) {
      const t = tile(x, y);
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
          wallFace(c, x, y, st);
          if (tile(x + 1, y) === DOOR) { c.fillStyle = SP.shade(st.wall, -0.25); c.fillRect(x * T + 28, y * T + 6, 4, 26); }
          if (tile(x - 1, y) === DOOR) { c.fillStyle = SP.shade(st.wall, -0.25); c.fillRect(x * T, y * T + 6, 4, 26); }
        } else {
          c.fillStyle = CAP; c.fillRect(x * T, y * T, 32, 32);
          c.fillStyle = CAP2;
          if (tile(x - 1, y) === FLOOR || tile(x - 1, y) === DOOR) c.fillRect(x * T, y * T, 3, 32);
          if (tile(x + 1, y) === FLOOR || tile(x + 1, y) === DOOR) c.fillRect(x * T + 29, y * T, 3, 32);
          if (tile(x, y - 1) === FLOOR || tile(x, y - 1) === DOOR) { c.fillRect(x * T, y * T, 32, 3); }
        }
      }
    }
    // soft shadow under walls on the floor
    for (let y = 1; y < w.H; y++) for (let x = 0; x < w.W; x++) {
      if (tile(x, y) === FLOOR && tile(x, y - 1) === WALL) { c.fillStyle = '#00000026'; c.fillRect(x * T, y * T, 32, 5); }
      if (tile(x, y) === FLOOR && tile(x - 1, y) === WALL) { c.fillStyle = '#0000001a'; c.fillRect(x * T, y * T, 4, 32); }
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

  // yard trees and bushes around the building (they sway in the wind)
  function yardProps(w) {
    if (w.yard) return w.yard;
    const r = G.rng(w.seed ^ 0x51ed), out = [];
    const MW = w.W * T, MH = w.H * T;
    for (let i = 0; i < Math.floor((w.W + w.H) / 2); i++) {
      const side = Math.floor(r() * 4), k = r();
      let x, y;
      if (side === 0) { x = k * MW; y = -T * (1.2 + r() * 1.5); }
      else if (side === 1) { x = k * MW; y = MH + T * (0.8 + r() * 1.8); }
      else if (side === 2) { x = -T * (0.8 + r() * 1.8); y = k * MH; }
      else { x = MW + T * (0.8 + r() * 1.8); y = k * MH; }
      out.push({ x, y, tree: r() < 0.55, s: 0.8 + r() * 0.5, ph: r() * 6 });
    }
    w.yard = out.sort((a, b) => a.y - b.y);
    return w.yard;
  }
  function drawYard(w, time) {
    if (w.scene === 'moon' || w.scene === 'city') return; // no trees on the moon or downtown
    const n = WX(), wind = n.wind || 0, dir = n.windDir || 1;
    const snowy = n.type === 'snow' || w.scene === 'arctic';
    for (const p of yardProps(w)) {
      const x = Math.round(p.x - cam.x), y = Math.round(p.y - cam.y);
      if (x < -40 || y < -60 || x > cv.width + 40 || y > cv.height + 40) continue;
      const sway = Math.round(Math.sin(time * (1.5 + wind * 5) + p.ph) * (0.5 + wind * 3) + wind * 3 * dir);
      ctx.fillStyle = 'rgba(20,10,40,0.25)'; ctx.fillRect(x - 9 * p.s, y - 2, 18 * p.s, 4);
      const g1 = w.scene === 'arctic' ? '#2f6b4f' : '#3f9b4f', g2 = w.scene === 'arctic' ? '#3f8563' : '#58c063';
      if (p.tree) {
        ctx.fillStyle = '#7a4c27'; ctx.fillRect(x - 2, y - 14 * p.s, 4, 14 * p.s);
        const cx = x + sway, cy = y - 22 * p.s, r = 11 * p.s;
        ctx.fillStyle = '#1b1130'; ctx.fillRect(cx - r - 1, cy - r + 2, r * 2 + 2, r * 2 - 2); ctx.fillRect(cx - r + 2, cy - r - 1, r * 2 - 4, r * 2 + 2);
        ctx.fillStyle = g1; ctx.fillRect(cx - r, cy - r + 2, r * 2, r * 2 - 4); ctx.fillRect(cx - r + 2, cy - r, r * 2 - 4, r * 2);
        ctx.fillStyle = g2; ctx.fillRect(cx - r + 3, cy - r + 2, r, r - 2);
        if (snowy) { ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - r + 2, cy - r, r * 2 - 4, 3 + Math.round((n.intensity || 0.5) * 3)); }
      } else {
        const cx = x + Math.round(sway / 2), r = 7 * p.s;
        ctx.fillStyle = '#1b1130'; ctx.fillRect(cx - r - 1, y - r * 1.4 - 1, r * 2 + 2, r * 1.4 + 2);
        ctx.fillStyle = g1; ctx.fillRect(cx - r, y - r * 1.4, r * 2, r * 1.4); ctx.fillStyle = g2; ctx.fillRect(cx - r + 2, y - r * 1.4 + 1, r - 1, 3);
        if (snowy) { ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - r, y - r * 1.4, r * 2, 3); }
      }
    }
  }

  // rain / snow / hail / fog / wind over the yard, plus wet or snowy ground
  function outsideWeather(w, time, VW, VH, MW, MH, after) {
    const n = WX();
    if (w.scene === 'moon') return;
    const I = n.intensity || 0, wind = n.wind || 0, dir = n.windDir || 1;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.rect(-cam.x + MW, -cam.y, -MW, MH); ctx.clip('evenodd');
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
      ctx.restore(); drawYard(w, time); return;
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
    const rackJob = rack.cluster && rack.job ? jobs.get(rack.job) : null;
    let first = -1, last = -1;
    rack.bays.forEach((uid, i) => {
      const b = sp.bays[i];
      if (!b || !uid) return;
      const u = byId.get(uid);
      if (!u) return;
      const x = pos.x + 1 + b[0], y = pos.y + 1 + b[1], w = b[2], h = b[3];
      const col = u.color || G.chassisById.unit.color;
      const st = stats.get(u.id) || { status: 'ok', throttle: 1 };
      const job = rackJob || (u.job && jobs.get(u.job));
      const state = st.status !== 'ok' ? 'err' : job ? (st.throttle < 0.95 ? 'hot' : 'run') : 'idle';
      ctx.fillStyle = col; ctx.fillRect(x, y, w, h - 1);
      ctx.fillStyle = SP.shade(col, 0.4); ctx.fillRect(x, y, w, 1);
      ctx.fillStyle = SP.shade(col, -0.35); ctx.fillRect(x, y + h - 2, w, 1);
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
      if (first < 0) first = i; last = i;
    });
    // cluster link: a glowing cable down the side joining the units
    if (rack.cluster && first >= 0) {
      const b0 = sp.bays[first], b1 = sp.bays[last];
      const x = pos.x + 1 + b0[0] - 1, y0 = pos.y + 1 + b0[1] + 2, y1 = pos.y + 1 + b1[1] + 3;
      ctx.fillStyle = '#5ee6c8'; ctx.fillRect(x, y0, 1, y1 - y0 + 1);
      for (let i = first; i <= last; i++) if (rack.bays[i]) { ctx.fillRect(x, pos.y + 1 + sp.bays[i][1] + 2, 2, 1); }
      const py = y0 + ((Math.floor(time * 30)) % Math.max(1, y1 - y0 + 1));
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, py, 1, 2);
      glows.push([x, (y0 + y1) / 2, '#5ee6c8', 22]);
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
    if (cat.wait > 0) { cat.wait -= dt; return; }
    const dx = cat.tx - cat.x, dy = cat.ty - cat.y, d = Math.hypot(dx, dy);
    if (d < 1.5) {
      cat.wait = 1 + Math.random() * 4;
      const follow = Math.random() < 0.4;
      const bx = follow ? s.player.x : cat.x, by = follow ? s.player.y : cat.y;
      for (let k = 0; k < 15; k++) {
        const nx = bx + (Math.random() - 0.5) * 160, ny = by + (Math.random() - 0.5) * 120;
        if (!G.world.solidAt(s, w, nx, ny) && lineFree(s, w, cat.x, cat.y, nx, ny)) { cat.tx = nx; cat.ty = ny; break; }
      }
      return;
    }
    const sp = 40 * dt;
    const nx = cat.x + (dx / d) * Math.min(sp, d), ny = cat.y + (dy / d) * Math.min(sp, d);
    if (G.world.solidAt(s, w, nx, ny)) { cat.tx = cat.x; cat.ty = cat.y; return; }
    cat.x = nx; cat.y = ny;
    if (Math.abs(dx) > 0.5) cat.dir = dx > 0 ? 'right' : 'left';
  }
  R.resetCat = () => { cat.placed = false; };

  // ---------------------------------------------------------------- main draw
  let lastT = 0;
  R.draw = function (s, ui, stats, time) {
    const dt = Math.min(0.1, time - lastT || 0.016); lastT = time;
    const w = G.world.get(s);
    if (!w.staticCanvas) w.staticCanvas = buildStatic(w);
    const p = s.player;
    const VW = cv.width, VH = cv.height, MW = w.W * T, MH = w.H * T;
    // the camera can drift up to 3 tiles outside the walls so you can see the yard (and the weather)
    const YD = 3 * T;
    const tx = MW + YD * 2 <= VW ? (MW - VW) / 2 : G.clamp(p.x - VW / 2, -YD, MW - VW + YD);
    const ty = MH + YD * 2 <= VH ? (MH - VH) / 2 : G.clamp(p.y - VH / 2, -YD, MH - VH + YD);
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
    outsideWeather(w, time, VW, VH, MW, MH, false);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-cam.x + 6, -cam.y + 8, MW, MH);
    ctx.drawImage(w.staticCanvas, -cam.x, -cam.y);
    const hour = (s.gameTime / 3600) % 24;
    for (const wn of w.windows) drawWindow(w, wn, hour, time);

    updateCat(s, w, dt);
    glows.length = 0;

    // y-sorted objects
    const items = [];
    for (const m of s.machines) if (!m.carried && !m.rack) { const c = G.chassisById[m.type]; items.push({ by: (m.y + c.h) * T, t: 'm', o: m }); }
    for (const d of s.decor) if (!(p.carry && p.carry.id === d.id)) { const D = G.DECOR[d.kind]; items.push({ by: (d.y + D.h) * T, t: 'd', o: d }); }
    items.push({ by: p.y + 1, t: 'p' });
    items.push({ by: cat.y + 1, t: 'c' });
    items.sort((a, b) => a.by - b.by);
    for (const it of items) {
      if (it.t === 'm') {
        const m = it.o, c = G.chassisById[m.type], st = stats.get(m.id) || { status: 'ok', throttle: 1 };
        const state = st.status !== 'ok' && !m.bays ? 'err' : m.job ? (st.throttle < 0.95 ? 'hot' : 'run') : 'idle';
        const sp = SP.machine(m.type, m.color || c.color);
        const pos = drawSprite(sp, m.x * T, m.y * T, c.w * T, c.h * T, m.bays ? 'idle' : state, time);
        if (sp.bays && m.bays) drawBays(s, m, sp, pos, stats, time);
        if (state === 'hot' && Math.random() < 0.2) particles.push({ x: pos.x + cam.x + Math.random() * c.w * T, y: pos.y + cam.y, vy: -14, life: 1, c: Math.random() < 0.5 ? '#ff6b6b' : '#ffa94d' });
        const selM = G._mById && G._mById.get(ui.selected);
        if (ui.selected === m.id || (selM && selM.rack === m.id)) bracket(m.x * T, m.y * T, c.w * T, c.h * T, '#ffffff', time);
      } else if (it.t === 'd') {
        const d = it.o, D = G.DECOR[d.kind];
        drawSprite(SP.decor(d.kind), d.x * T, d.y * T, D.w * T, D.h * T, 'run', time);
        if (D.light && d.kind !== 'desk') glows.push([d.x * T + (D.w * T) / 2 - cam.x, d.y * T - 4 - cam.y, D.light, d.kind === 'lamp' ? 70 : 36]);
      } else if (it.t === 'p') drawPlayer(s, time);
      else {
        const sp = SP.cat(cat.dir, cat.wait > 0 ? 0 : Math.floor(time * 8) % 2);
        ctx.fillStyle = 'rgba(20,10,40,0.22)'; ctx.fillRect(Math.round(cat.x - 7 - cam.x), Math.round(cat.y - 2 - cam.y), 14, 3);
        ctx.drawImage(sp.cv, Math.round(cat.x - 9 - cam.x), Math.round(cat.y - 17 - cam.y));
      }
    }

    // interaction target / placement ghost
    const tgt = ui.target;
    if (tgt && !p.carry) {
      const fw = tgt.t === 'm' ? G.chassisById[tgt.o.type].w : G.DECOR[tgt.o.kind].w, fh = tgt.t === 'm' ? G.chassisById[tgt.o.type].h : G.DECOR[tgt.o.kind].h;
      bracket(tgt.o.x * T, tgt.o.y * T, fw * T, fh * T, '#ffe066', time);
    }
    if (p.carry && ui.ghost) {
      const g = ui.ghost;
      ctx.fillStyle = g.ok ? 'rgba(60,255,138,0.25)' : 'rgba(255,59,59,0.25)';
      ctx.fillRect(g.x * T - cam.x, g.y * T - cam.y, g.w * T, g.h * T);
      bracket(g.x * T, g.y * T, g.w * T, g.h * T, g.ok ? '#3cff8a' : '#ff3b3b', time);
    }

    for (let i = particles.length - 1; i >= 0; i--) { const q = particles[i]; q.y += q.vy * dt; q.life -= dt; if (q.life <= 0) particles.splice(i, 1); else { ctx.fillStyle = q.c; ctx.fillRect(Math.round(q.x - cam.x), Math.round(q.y - cam.y), 2, 2); } }

    outsideWeather(w, time, VW, VH, MW, MH, true);
    if (WX().type === 'storm' && flashOn(time, WX().intensity)) { ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(0, 0, VW, VH); }

    // night lighting
    const dark = w.scene === 'moon' ? Math.max(0.25, R.darkness(hour)) : R.darkness(hour);
    if (dark > 0) {
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, VW, VH);
      lctx.fillStyle = `rgba(14,10,46,${dark})`; lctx.fillRect(0, 0, VW, VH);
      lctx.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, a) => { const g = lctx.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = g; lctx.fillRect(x - r, y - r, r * 2, r * 2); };
      for (const rm of w.rooms) {
        const cx = ((rm.x0 + rm.x1 + 1) / 2) * T - cam.x, cy = ((rm.y0 + rm.y1 + 1) / 2) * T - cam.y;
        const rr = Math.min(rm.x1 - rm.x0, rm.y1 - rm.y0) * 15 + 30;
        if (cx > -rr && cy > -rr && cx < VW + rr && cy < VH + rr) hole(cx, cy, rr, 0.32);
      }
      for (const [x, y, , r] of glows) hole(x, y, r, 0.85);
      hole(p.x - cam.x, p.y - 14 - cam.y, 50, 0.55);
      ctx.drawImage(light, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      for (const [x, y, c, r] of glows) { if (r < 20) continue; const g = ctx.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, c + '40'); g.addColorStop(1, c + '00'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
      ctx.globalCompositeOperation = 'source-over';
      for (const [x, y, c, r] of glows) if (r < 20) { ctx.fillStyle = c; ctx.fillRect(x, y, 2, 1); }
    }
  };

  function drawPlayer(s, time) {
    const p = s.player;
    const frame = p.moving ? 1 + (Math.floor(time * (p.running ? 12 : 8)) % 2) : 0;
    const sp = SP.person(p.look || G.defaultLook(), p.dir, frame);
    const x = Math.round(p.x - 13 - cam.x), y = Math.round(p.y - 38 - cam.y);
    ctx.fillStyle = 'rgba(20,10,40,0.28)';
    ctx.beginPath(); ctx.ellipse(p.x - cam.x, p.y - 1 - cam.y, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(sp.cv, x, y);
    if (p.carry) {
      const ob = p.carry.t === 'm' ? s.machines.find((m) => m.id === p.carry.id) : s.decor.find((d) => d.id === p.carry.id);
      if (ob) {
        const csp = p.carry.t === 'm' ? SP.machine(ob.type, ob.color || G.chassisById[ob.type].color) : SP.decor(ob.kind);
        const k = Math.min(1, 30 / csp.w, 32 / csp.h);
        const bob = Math.floor(time * 4) % 2;
        ctx.drawImage(csp.cv, Math.round(p.x - (csp.cv.width * k) / 2 - cam.x), Math.round(p.y - 34 - csp.cv.height * k - cam.y + bob), Math.round(csp.cv.width * k), Math.round(csp.cv.height * k));
      }
    }
  }
})(window.G);

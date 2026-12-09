// Pixel-art renderer. Everything is drawn from code with rectangles on a small canvas that is scaled up
// with nearest-neighbour filtering, so there are no image files to manage.
(function (G) {
  const T = 16; // tile size in art pixels
  const WALL = 48; // wall height in art pixels
  const PAD = 8;
  const R = (G.render = {});
  let cv, ctx, light, lctx, W = 0, H = 0;
  const mascot = { x: 0, y: 0, tx: 0, ty: 0, wait: 0, dir: 1 };
  const particles = [];

  R.init = function (canvas) {
    cv = canvas; ctx = cv.getContext('2d');
    light = document.createElement('canvas'); lctx = light.getContext('2d');
  };
  R.layout = function (s) {
    const b = G.BUILDINGS[s.building];
    W = b.w * T + PAD * 2; H = b.h * T + WALL + PAD;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; light.width = W; light.height = H; }
    return { W, H };
  };
  R.toTile = (px, py) => ({ x: Math.floor((px - PAD) / T), y: Math.floor((py - WALL) / T) });
  R.machineAt = function (s, px, py) {
    const { x, y } = R.toTile(px, py);
    // check from front-most (largest y) so overlapping tall sprites pick the visible one
    const ms = [...s.machines].sort((a, b) => b.y - a.y);
    return ms.find((m) => { const c = G.chassisById[m.type]; return x >= m.x && x < m.x + c.w && y >= m.y && y < m.y + c.h; }) || null;
  };
  // Floating "+$" text is drawn as crisp HTML on top of the canvas (canvas text blurs when scaled up)
  R.spawnFloater = (m, text, color) => {
    const c = G.chassisById[m.type];
    const r = cv.getBoundingClientRect(), k = r.width / cv.width;
    const el = document.createElement('div');
    el.className = 'floater';
    el.textContent = text; el.style.color = color;
    el.style.left = r.left + (PAD + (m.x + c.w / 2) * T) * k + 'px';
    el.style.top = r.top + (WALL + m.y * T - 6) * k + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1600);
  };

  const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`; };

  // ---------------------------------------------------------------- sky & daylight
  const SKY = [[0, '#0b1026', '#1a1f45'], [5, '#151a40', '#2b2d63'], [6, '#f19a8b', '#ffd3a5'], [8, '#7cc8ff', '#c4ecff'], [17, '#7cc8ff', '#c4ecff'], [19, '#ff8f70', '#ffd08a'], [20.5, '#2a2a5e', '#4a3f7a'], [24, '#0b1026', '#1a1f45']];
  function skyAt(h) {
    for (let i = 0; i < SKY.length - 1; i++) {
      const [h0, a0, b0] = SKY[i], [h1, a1, b1] = SKY[i + 1];
      if (h >= h0 && h <= h1) { const t = (h - h0) / (h1 - h0); return [mix(a0, a1, t), mix(b0, b1, t)]; }
    }
    return [SKY[0][1], SKY[0][2]];
  }
  R.darkness = function (h) {
    if (h >= 7 && h <= 18) return 0;
    if (h > 18 && h < 21) return ((h - 18) / 3) * 0.55;
    if (h > 5 && h < 7) return ((7 - h) / 2) * 0.55;
    return 0.55;
  };

  function drawWall(s, b, hour, time) {
    rect(0, 0, W, H, '#2b2236');
    rect(0, 0, W, WALL, b.wall);
    for (let y = 2; y < WALL - 6; y += 6) for (let x = (y / 6) % 2 ? 0 : 6; x < W; x += 12) rect(x, y, 11, 1, b.wall2); // bricks
    rect(0, WALL - 6, W, 6, b.wall2); // skirting
    rect(0, WALL - 6, W, 1, 'rgba(0,0,0,0.15)');
    // windows
    const n = Math.max(1, Math.floor(b.w / 4));
    const ww = 28, wh = 22, gap = (W - n * ww) / (n + 1);
    const [top, bot] = b.scene === 'sea' ? ['#0e4f6b', '#2bb5c9'] : b.scene === 'moon' ? ['#05050f', '#141428'] : skyAt(hour);
    const night = R.darkness(hour);
    const sunT = (hour - 6) / 14; // 6:00 -> 20:00 sun path
    const moonT = ((hour + 24 - 19) % 24) / 12;
    for (let i = 0; i < n; i++) {
      const wx = Math.round(gap + i * (ww + gap)), wy = 8;
      ctx.save();
      ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip();
      const grd = ctx.createLinearGradient(0, wy, 0, wy + wh); grd.addColorStop(0, top); grd.addColorStop(1, bot);
      ctx.fillStyle = grd; ctx.fillRect(wx, wy, ww, wh);
      const gx = (px) => px * W - wx; // global sky position -> window-local
      if (b.scene !== 'sea') {
        if (night > 0.2 || b.scene === 'moon') for (let k = 0; k < 6; k++) { const sx = wx + ((k * 13 + i * 7) % ww), sy = wy + ((k * 5 + i * 3) % 12); if (((time * 2 + k) | 0) % 5) rect(sx, sy, 1, 1, '#fff9d6'); }
        if (sunT > 0 && sunT < 1 && b.scene !== 'moon') { const sx = wx + gx(sunT), sy = wy + 16 - Math.sin(sunT * Math.PI) * 14; rect(sx - 2, sy - 2, 5, 5, '#ffe066'); rect(sx - 1, sy - 3, 3, 7, '#ffe066'); rect(sx - 3, sy - 1, 7, 3, '#ffe066'); }
        if (moonT > 0 && moonT < 1) { const mx = wx + gx(moonT), my = wy + 16 - Math.sin(moonT * Math.PI) * 14; rect(mx - 2, my - 2, 4, 4, '#f4f1de'); rect(mx, my - 2, 2, 2, top); }
        if (b.scene === 'moon') { const ex = wx + gx(0.3); rect(ex - 3, wy + 4, 6, 6, '#3d8bfd'); rect(ex - 1, wy + 5, 3, 2, '#5bd75b'); }
      }
      drawScene(b.scene, wx, wy, ww, wh, time, night);
      ctx.restore();
      rect(wx - 2, wy - 2, ww + 4, 2, '#fff7e6'); rect(wx - 2, wy + wh, ww + 4, 3, '#fff7e6');
      rect(wx - 2, wy, 2, wh, '#fff7e6'); rect(wx + ww, wy, 2, wh, '#fff7e6'); rect(wx + ww / 2 - 1, wy, 2, wh, '#fff7e6');
      // little plant on the sill
      rect(wx + 3, wy + wh - 4, 4, 4, '#e07a5f'); rect(wx + 3, wy + wh - 7, 1, 3, '#81b29a'); rect(wx + 5, wy + wh - 8, 1, 4, '#81b29a'); rect(wx + 6, wy + wh - 6, 1, 2, '#81b29a');
    }
    // wall clock between windows
    const h12 = hour % 12, cx = W - 12, cy = 14;
    rect(cx - 5, cy - 5, 11, 11, '#fff7e6'); rect(cx - 4, cy - 4, 9, 9, '#ffffff');
    const ang = (h12 / 12) * Math.PI * 2 - Math.PI / 2;
    rect(cx + Math.round(Math.cos(ang) * 2), cy + Math.round(Math.sin(ang) * 2), 1, 1, '#333');
    rect(cx, cy, 1, 1, '#333');
    const ma = ((hour % 1) * Math.PI * 2) - Math.PI / 2;
    rect(cx + Math.round(Math.cos(ma) * 3), cy + Math.round(Math.sin(ma) * 3), 1, 1, '#e63946');
  }

  function drawScene(scene, x, y, w, h, time, night) {
    const dk = (c) => (night > 0.3 ? mix(c, '#101030', 0.6) : c);
    const by = y + h;
    if (scene === 'suburb') { rect(x, by - 4, w, 4, dk('#6ab04c')); rect(x + 3, by - 10, 8, 6, dk('#f8c291')); rect(x + 2, by - 12, 10, 2, dk('#b33939')); rect(x + 17, by - 9, 8, 5, dk('#82ccdd')); rect(x + 16, by - 11, 10, 2, dk('#3c6382')); if (night > 0.3) { rect(x + 6, by - 8, 2, 2, '#ffe066'); rect(x + 20, by - 7, 2, 2, '#ffe066'); } }
    else if (scene === 'city' || scene === 'park') {
      const hs = [9, 14, 7, 16, 11, 13];
      for (let i = 0; i < 6; i++) { const bx = x + i * 5, bh = hs[i]; rect(bx, by - bh, 5, bh, dk(scene === 'park' ? '#6c5ce7' : '#57606f')); if (night > 0.3) for (let k = 2; k < bh - 1; k += 3) if ((i * 7 + k) % 3) rect(bx + 2, by - bh + k, 1, 1, '#ffe066'); }
      if (scene === 'park') { rect(x, by - 3, w, 3, dk('#2ecc71')); rect(x + 22, by - 8, 4, 5, dk('#27ae60')); }
    } else if (scene === 'mountain') { for (let i = 0; i < w; i++) { const hh = 6 + Math.abs(((i * 7) % 20) - 10); rect(x + i, by - hh, 1, hh, dk('#5f6c8a')); if (hh > 13) rect(x + i, by - hh, 1, 2, '#fff'); } }
    else if (scene === 'arctic') { rect(x, by - 5, w, 5, dk('#e8f4ff')); rect(x + 18, by - 9, 8, 4, dk('#cfe8ff')); for (let k = 0; k < 8; k++) rect(x + ((k * 11 + time * 6) % w), y + ((k * 7 + time * 10) % h), 1, 1, '#fff'); rect(x + 6, by - 8, 3, 3, '#222'); rect(x + 7, by - 7, 1, 1, '#fff'); }
    else if (scene === 'sea') { rect(x, by - 3, w, 3, '#c2a878'); rect(x + 4, by - 8, 1, 5, '#2ecc71'); rect(x + 6, by - 6, 1, 3, '#2ecc71'); const fx = x + ((time * 8) % (w + 10)) - 5; rect(fx, y + 8, 4, 2, '#ff9f43'); rect(fx - 1, y + 8, 1, 2, '#ff9f43'); for (let k = 0; k < 4; k++) rect(x + 20 + k % 2, by - ((time * 10 + k * 5) % h), 1, 1, '#bdf'); }
    else if (scene === 'moon') { rect(x, by - 4, w, 4, '#9a9aa8'); rect(x + 5, by - 4, 3, 1, '#7a7a88'); rect(x + 18, by - 3, 4, 1, '#7a7a88'); }
  }

  function drawFloor(b) {
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      rect(PAD + x * T, WALL + y * T, T, T, b.floor[(x + y) % 2]);
      rect(PAD + x * T, WALL + y * T, T, 1, 'rgba(255,255,255,0.06)');
    }
    rect(0, WALL, PAD, H - WALL, '#3b2f4a'); rect(W - PAD, WALL, PAD, H - WALL, '#3b2f4a'); rect(0, H - PAD, W, PAD, '#3b2f4a');
    rect(0, WALL, PAD, 2, '#4d3e60'); rect(W - PAD, WALL, PAD, 2, '#4d3e60');
  }

  // ---------------------------------------------------------------- machine sprites
  function led(x, y, state, time, k) {
    let c = '#ffd23f';
    if (state === 'run') c = (Math.floor(time * 8 + k * 3) % 4) ? '#3cff8a' : '#0f7a3d';
    else if (state === 'hot') c = (Math.floor(time * 6 + k) % 2) ? '#ff8c42' : '#ffd23f';
    else if (state === 'err') c = (Math.floor(time * 3) % 2) ? '#ff3b3b' : '#5a1010';
    rect(x, y, 1, 1, c);
    return c;
  }
  function shade(c, amt) { return mix(c.length === 7 ? c : '#cccccc', amt > 0 ? '#ffffff' : '#000000', Math.abs(amt)); }

  function drawMachine(s, m, st, time, alpha, tint) {
    const ch = G.chassisById[m.type];
    const x = PAD + m.x * T, y = WALL + m.y * T;
    const state = st.status !== 'ok' ? 'err' : m.job ? (st.throttle < 0.95 ? 'hot' : 'run') : 'idle';
    const col = tint || ch.color, dark = shade(col, -0.35), mid = shade(col, -0.15), lite = shade(col, 0.4);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    // soft shadow
    rect(x + 2, y + ch.h * T - 3, ch.w * T - 3, 3, 'rgba(0,0,0,0.25)');
    const leds = [];
    const L = (lx, ly, k) => leds.push([lx, ly, led(lx, ly, state, time, k)]);
    const fan = (fx, fy) => { rect(fx, fy, 5, 5, dark); const f = state === 'run' || state === 'hot' ? Math.floor(time * 12) % 2 : 0; rect(fx + 2, fy + 1, 1, 3, f ? lite : mid); rect(fx + 1, fy + 2, 3, 1, f ? mid : lite); };
    switch (m.type) {
      case 'mini':
        rect(x + 2, y + 6, 12, 3, lite); rect(x + 2, y + 9, 12, 6, col); rect(x + 2, y + 14, 12, 1, dark);
        rect(x + 4, y + 11, 5, 1, dark); L(x + 11, y + 11, 0); break;
      case 'tower':
        rect(x + 3, y - 2, 10, 3, lite); rect(x + 3, y + 1, 10, 14, col); rect(x + 3, y + 14, 10, 1, dark); rect(x + 12, y + 1, 1, 14, mid);
        fan(x + 5, y + 3); rect(x + 5, y + 10, 6, 1, dark); rect(x + 5, y + 12, 6, 1, dark); L(x + 10, y + 3, 0); L(x + 10, y + 5, 1); break;
      case 'work':
        // desk + monitor + tower
        rect(x + 1, y + 6, 30, 3, '#c68b59'); rect(x + 1, y + 9, 30, 2, '#a0673e'); rect(x + 2, y + 11, 2, 4, '#a0673e'); rect(x + 28, y + 11, 2, 4, '#a0673e');
        rect(x + 5, y - 4, 14, 10, '#2d2d3a'); rect(x + 6, y - 3, 12, 8, state === 'err' ? '#5a1010' : '#1b2b4b');
        if (state === 'run' || state === 'hot') for (let k = 0; k < 4; k++) rect(x + 7, y - 2 + k * 2, 2 + ((Math.floor(time * 4) + k * 3) % 8), 1, ['#5ee6c8', '#ff7b9c', '#ffd166', '#9b7bff'][k]);
        rect(x + 11, y + 5, 2, 1, '#2d2d3a');
        rect(x + 21, y - 5, 8, 11, col); rect(x + 21, y - 6, 8, 1, lite); rect(x + 28, y - 5, 1, 11, mid); fan(x + 22, y - 3); L(x + 27, y + 3, 0); L(x + 25, y + 3, 1); break;
      case 'rack':
        rect(x + 1, y - 6, 14, 3, lite); rect(x + 1, y - 3, 14, 33, '#2f3542'); rect(x + 2, y - 2, 12, 31, '#3d4454');
        for (let k = 0; k < 7; k++) { rect(x + 3, y - 1 + k * 4, 10, 3, col); rect(x + 4, y + k * 4, 5, 1, dark); L(x + 11, y + k * 4, k); }
        break;
      case 'pod':
        rect(x + 1, y - 5, 30, 4, lite); rect(x + 1, y - 1, 30, 31, col); rect(x + 1, y + 29, 30, 1, dark); rect(x + 30, y - 1, 1, 31, mid);
        for (let k = 0; k < 6; k++) fan(x + 3 + (k % 3) * 9, y + 2 + Math.floor(k / 3) * 9);
        rect(x + 3, y + 21, 26, 6, '#2d2d3a'); for (let k = 0; k < 8; k++) L(x + 5 + k * 3, y + 23, k); break;
      case 'mega':
        for (let r2 = 0; r2 < 2; r2++) {
          const rx = x + 1 + r2 * 15;
          rect(rx, y - 8, 14, 3, lite); rect(rx, y - 5, 14, 35, '#22262f'); rect(rx + 1, y - 4, 12, 33, '#2f3542');
          for (let k = 0; k < 8; k++) { rect(rx + 2, y - 3 + k * 4, 10, 3, col); L(rx + 10, y - 2 + k * 4, k + r2 * 8); L(rx + 8, y - 2 + k * 4, k + 3); }
        }
        break;
    }
    ctx.globalAlpha = 1;
    // heat shimmer particles
    if (state === 'hot' && Math.random() < 0.15) particles.push({ x: x + Math.random() * ch.w * T, y: y, vy: -8, life: 1, c: Math.random() < 0.5 ? '#ff6b6b' : '#ffa94d' });
    if (state === 'run' && Math.random() < 0.02) particles.push({ x: x + Math.random() * ch.w * T, y: y + 2, vy: -6, life: 0.8, c: '#bde0fe' });
    return leds;
  }

  function outline(m, color, dash) {
    const ch = G.chassisById[m.type || m];
    const x = PAD + m.x * T, y = WALL + m.y * T, w = ch.w * T, h = ch.h * T;
    ctx.fillStyle = color;
    for (let i = 0; i < w; i++) if (!dash || ((i >> 1) + dash) % 2) { ctx.fillRect(x + i, y, 1, 1); ctx.fillRect(x + i, y + h - 1, 1, 1); }
    for (let i = 0; i < h; i++) if (!dash || ((i >> 1) + dash) % 2) { ctx.fillRect(x, y + i, 1, 1); ctx.fillRect(x + w - 1, y + i, 1, 1); }
  }

  // ---------------------------------------------------------------- mascot (a tiny cat-bot called Byte)
  function updateMascot(s, b, dt) {
    if (mascot.wait > 0) { mascot.wait -= dt; return; }
    const tx = PAD + mascot.tx * T + 4, ty = WALL + mascot.ty * T + 6;
    const dx = tx - mascot.x, dy = ty - mascot.y, d = Math.hypot(dx, dy);
    if (d < 1) {
      mascot.wait = 1 + Math.random() * 4;
      for (let k = 0; k < 20; k++) {
        const nx = Math.floor(Math.random() * b.w), ny = Math.floor(Math.random() * b.h);
        if (!s.machines.some((m) => { const c = G.chassisById[m.type]; return nx >= m.x && nx < m.x + c.w && ny >= m.y && ny < m.y + c.h; })) { mascot.tx = nx; mascot.ty = ny; break; }
      }
      return;
    }
    const sp = 14 * dt;
    mascot.x += (dx / d) * Math.min(sp, d); mascot.y += (dy / d) * Math.min(sp, d);
    if (Math.abs(dx) > 0.5) mascot.dir = dx > 0 ? 1 : -1;
  }
  function drawMascot(time) {
    const x = Math.round(mascot.x), y = Math.round(mascot.y);
    const step = mascot.wait > 0 ? 0 : Math.floor(time * 8) % 2;
    rect(x + 1, y + 8, 7, 1, 'rgba(0,0,0,0.25)');
    rect(x + 1, y + 2, 7, 5, '#f8f8ff'); rect(x + 1, y + 1, 2, 1, '#f8f8ff'); rect(x + 6, y + 1, 2, 1, '#f8f8ff');
    rect(x + 2, y + 1, 1, 1, '#ffb3c6'); rect(x + 6, y + 1, 1, 1, '#ffb3c6');
    const ex = mascot.dir > 0 ? 1 : 0;
    rect(x + 2 + ex, y + 3, 1, 2, '#2b2236'); rect(x + 5 + ex, y + 3, 1, 2, '#2b2236');
    rect(x + 3 + ex, y + 5, 2, 1, '#ff8fab');
    rect(x + 2, y + 7, 2, 1 + step, '#d0d0e0'); rect(x + 5, y + 7, 2, 2 - step, '#d0d0e0');
    const tx = mascot.dir > 0 ? x : x + 8; rect(tx, y + 4 - step, 1, 2, '#f8f8ff');
    rect(x + 4, y - 1, 1, 2, '#9b7bff'); rect(x + 4, y - 2, 1, 1, (Math.floor(time * 2) % 2) ? '#5ee6c8' : '#ff7b9c');
  }

  // ---------------------------------------------------------------- main draw
  let lastT = 0;
  R.draw = function (s, ui, statsMap, time) {
    const dt = Math.min(0.1, time - lastT || 0.016); lastT = time;
    const b = G.BUILDINGS[s.building];
    R.layout(s);
    ctx.imageSmoothingEnabled = false;
    const hour = (s.gameTime / 3600) % 24;
    drawWall(s, b, hour, time);
    drawFloor(b);

    if (ui.hoverTile && !ui.drag && !ui.placing) { const { x, y } = ui.hoverTile; if (x >= 0 && y >= 0 && x < b.w && y < b.h) rect(PAD + x * T, WALL + y * T, T, T, 'rgba(255,255,255,0.12)'); }

    updateMascot(s, b, dt);
    const ms = [...s.machines].sort((a, b2) => (a.y + G.chassisById[a.type].h) - (b2.y + G.chassisById[b2.type].h));
    const allLeds = [];
    let mascotDrawn = false;
    for (const m of ms) {
      if (ui.drag && ui.drag.m === m && ui.drag.moved) continue;
      const bottom = WALL + (m.y + G.chassisById[m.type].h) * T;
      if (!mascotDrawn && mascot.y + 8 < bottom) { drawMascot(time); mascotDrawn = true; }
      allLeds.push(...drawMachine(s, m, statsMap.get(m.id) || { status: 'ok', throttle: 1 }, time));
      if (ui.selected === m.id) outline(m, '#ffffff', Math.floor(time * 6) % 2);
    }
    if (!mascotDrawn) drawMascot(time);

    // placement / drag ghost
    const ghost = ui.placing ? { type: ui.placing, x: ui.hoverTile && ui.hoverTile.x, y: ui.hoverTile && ui.hoverTile.y, ignore: null } : ui.drag && ui.drag.moved ? { type: ui.drag.m.type, x: ui.drag.tx, y: ui.drag.ty, ignore: ui.drag.m.id } : null;
    if (ghost && ghost.x != null) {
      const ok = G.canPlace(s, ghost.type, ghost.x, ghost.y, ghost.ignore);
      const gm = { type: ghost.type, x: ghost.x, y: ghost.y, parts: {}, job: null };
      drawMachine(s, gm, { status: 'ok', throttle: 1 }, time, 0.6, ok ? '#9cff9c' : '#ff8a8a');
      outline(gm, ok ? '#3cff8a' : '#ff3b3b', 0);
    }

    // particles
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.y += p.vy * dt; p.life -= dt; if (p.life <= 0) particles.splice(i, 1); else rect(p.x, p.y, 1, 1, p.c); }

    // night lighting: darken, then punch out ceiling-lamp pools and LED glows
    const dark = b.scene === 'moon' ? Math.max(0.3, R.darkness(hour)) : R.darkness(hour);
    if (dark > 0) {
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, W, H);
      lctx.fillStyle = `rgba(12,10,40,${dark})`; lctx.fillRect(0, 0, W, H);
      lctx.globalCompositeOperation = 'destination-out';
      const lamps = Math.max(1, Math.floor(b.w / 3));
      for (let i = 0; i < lamps; i++) {
        const lx = PAD + ((i + 0.5) * b.w * T) / lamps, ly = WALL + (b.h * T) / 2;
        const g = lctx.createRadialGradient(lx, ly, 2, lx, ly, 34);
        g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = g; lctx.fillRect(lx - 34, ly - 34, 68, 68);
      }
      for (const [lx, ly] of allLeds) { const g = lctx.createRadialGradient(lx, ly, 0, lx, ly, 5); g.addColorStop(0, 'rgba(0,0,0,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = g; lctx.fillRect(lx - 5, ly - 5, 10, 10); }
      ctx.drawImage(light, 0, 0);
      for (const [lx, ly, c] of allLeds) rect(lx, ly, 1, 1, c); // LEDs stay bright on top
    }

  };
  R.initMascot = function (s) { mascot.x = PAD + 4; mascot.y = WALL + (G.BUILDINGS[s.building].h - 1) * T + 6; mascot.tx = 0; mascot.ty = G.BUILDINGS[s.building].h - 1; };
})(window.G);

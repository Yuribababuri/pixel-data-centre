// Start menu: Continue, New Game, Load Game, Settings and Exit Game, over a little animated pixel scene.
// It runs before the game starts; picking a save calls G.boot(slot) in main.js.
(function (G) {
  const M = (G.menu = {});
  const $ = (q) => document.querySelector(q);
  let root, page = 'main', confirmDel = null, raf = 0, note = '';

  // ---------------------------------------------------------------- helpers
  const ago = (t) => {
    const s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    const d = Math.floor(s / 86400);
    return d === 1 ? 'yesterday' : d < 30 ? d + ' days ago' : new Date(t).toLocaleDateString();
  };
  const face = {};
  function avatar(look) {
    if (!look) return '';
    const k = JSON.stringify(look);
    if (!face[k]) { try { face[k] = G.sprites.person(look, 'down', 0).cv.toDataURL(); } catch (e) { face[k] = ''; } }
    return face[k] ? `<img class="smava" src="${face[k]}" alt="">` : '';
  }
  const b = (act, label, extra = '', cls = '') => `<button class="smbtn ${cls}" data-m="${act}" ${extra}>${label}</button>`;
  function slotCard(e) {
    return `${avatar(e.look)}<span class="smslot"><b>${G.esc(e.name || 'No name yet')}</b><span>${G.esc(e.building)} · Day ${e.day}</span>
      <span>${G.money(e.money, 0)} · ⭐ ${e.stars} · 🖥️ ${e.machines}</span><i>Saved ${ago(e.updated)}</i></span>`;
  }

  // sound and graphics settings, shared by every save. Seeded from the last save the first time.
  function prefs() {
    const p = G.prefs.get();
    if (!p.sound || !p.gfx) {
      const l = G.slots.last(), raw = l && G.slots.raw(l.id);
      if (raw) { if (!p.sound && raw.sound) p.sound = raw.sound; if (!p.gfx && raw.gfx) p.gfx = raw.gfx; }
    }
    p.sound = Object.assign(G.audio.defaults(), p.sound || {});
    p.gfx = Object.assign({ retro: true, chunky: false, depth: true }, p.gfx || {});
    return p;
  }

  // ---------------------------------------------------------------- pages
  function render() {
    const panel = $('#smpanel');
    let h = '';
    if (page === 'main') {
      const last = G.slots.last(), n = G.slots.list().length;
      h = `<div class="smcol">
        <button class="smbtn big" data-m="continue" ${last ? '' : 'disabled'}><span class="smlbl">▶ Continue</span>${last ? `<span class="smcard">${slotCard(last)}</span>` : '<span class="smcard dim">No saved game yet</span>'}</button>
        ${b('new', '✨ New Game')}
        ${b('load', `📂 Load Game${n ? ` <small>(${n})</small>` : ''}`, n ? '' : 'disabled')}
        ${b('settings', '⚙️ Settings')}
        ${b('exit', '🚪 Exit Game', '', 'ghost')}
      </div>${note ? `<p class="smnote">${note}</p>` : ''}`;
    } else if (page === 'load') {
      const list = G.slots.list(), cur = G.slots.last();
      h = `<h2>📂 Load Game</h2><div class="smlist">${list.map((e) => `<div class="smrow ${cur && cur.id === e.id ? 'cur' : ''}">${slotCard(e)}
          <span class="smacts">${confirmDel === e.id ? `<span class="smwarn">Delete this save?</span>${b('del', 'Yes, delete', `data-id="${e.id}"`, 'danger small')}${b('nodel', 'No', '', 'ghost small')}`
          : `${b('play', 'Play', `data-id="${e.id}"`, 'small')}${b('askdel', '🗑', `data-id="${e.id}" title="Delete save"`, 'ghost small')}`}</span></div>`).join('') || '<p class="dim">No saves yet.</p>'}</div>
        <div class="smrowb">${b('back', '◀ Back', '', 'ghost')}${b('import', '📥 Import save', '', 'ghost')}</div>`;
    } else if (page === 'import') {
      h = `<h2>📥 Import save</h2><p class="dim">Paste save text from <b>Export</b> (⚙️ Stats tab). It becomes a new save slot.</p>
        <textarea id="smImp" placeholder="Paste save text"></textarea>${note ? `<p class="smnote bad">${note}</p>` : ''}
        <div class="smrowb">${b('load', '◀ Back', '', 'ghost')}${b('doimport', 'Import')}</div>`;
    } else if (page === 'settings') {
      const p = prefs(), c = p.sound, g = p.gfx, th = G.ui.themePreset();
      const vol = (k, label) => `<div class="smvol"><span>${label}</span><input type="range" class="smrange" data-k="${k}" min="0" max="100" value="${Math.round(c[k] * 100)}"><b>${Math.round(c[k] * 100)}</b></div>`;
      const tg = (k, label, desc) => `<div class="smtog"><span>${label}<br><i>${desc}</i></span>${b('gfx', g[k] ? 'On' : 'Off', `data-k="${k}"`, g[k] ? 'small' : 'ghost small')}</div>`;
      const fs = !!document.fullscreenElement;
      h = `<h2>⚙️ Settings</h2><div class="smscroll">
        <h3>Sound</h3>${vol('master', 'Master')}${vol('weather', 'Weather')}${vol('machines', 'Computers')}${vol('fx', 'Effects')}
        <div class="smtog"><span>Mute everything<br><i>Press M in game to switch</i></span>${b('mute', c.muted ? '🔇 Muted' : '🔊 On', '', c.muted ? 'small' : 'ghost small')}</div>
        <h3>Graphics</h3>${tg('retro', 'Retro pixel style', 'Crisp pixels and dithered shading')}${tg('depth', 'Depth layers', 'Leaves framing the view, hazy distance')}${tg('chunky', 'Big pixels', 'Twice as chunky, zoomed in closer')}
        <div class="smtog"><span>Full screen<br><i>F11 also works</i></span>${b('fullscreen', fs ? 'On' : 'Off', '', fs ? 'small' : 'ghost small')}</div>
        <h3>Interface colours</h3><div class="smthemes">${Object.entries(G.ui.THEMES).map(([id, t]) => `<button class="smbtn small ${th === id ? '' : 'ghost'}" data-m="theme" data-id="${id}"><span class="chip" style="background:${t.bg};border:2px solid ${t.accent}"></span> ${t.name}</button>`).join('')}</div>
        <p class="dim small">Settings are shared by all your saves. More options (weather, character) are in the ⚙️ Stats tab in game.</p>
        </div><div class="smrowb">${b('back', '◀ Back', '', 'ghost')}</div>`;
    }
    panel.innerHTML = h;
    panel.className = 'smpanel p-' + page;
    const first = panel.querySelector('.smbtn:not(:disabled)');
    if (first && page !== 'settings') first.focus({ preventScroll: true });
  }

  function start(slot, isNew) {
    M.hide();
    G.boot(slot, isNew);
  }
  function act(e) {
    const el = e.target.closest('[data-m]');
    if (!el || el.disabled) return;
    const d = el.dataset;
    note = '';
    switch (d.m) {
      case 'continue': { const l = G.slots.last(); if (l) start(l.id); return; }
      case 'new': start(G.slots.newId(), true); return;
      case 'load': page = 'load'; confirmDel = null; break;
      case 'settings': page = 'settings'; break;
      case 'back': page = 'main'; break;
      case 'play': start(d.id); return;
      case 'askdel': confirmDel = d.id; break;
      case 'nodel': confirmDel = null; break;
      case 'del': G.slots.remove(d.id); confirmDel = null; if (!G.slots.list().length) page = 'main'; break;
      case 'import': page = 'import'; break;
      case 'doimport':
        try { G.importSave($('#smImp').value, G.slots.newId()); page = 'load'; } catch (err) { note = 'That save text is not valid.'; }
        break;
      case 'gfx': { const p = prefs(); p.gfx[d.k] = !p.gfx[d.k]; G.prefs.set(p); break; }
      case 'mute': { const p = prefs(); p.sound.muted = !p.sound.muted; G.prefs.set(p); break; }
      case 'theme': G.ui.setTheme(d.id); break;
      case 'fullscreen':
        if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
        setTimeout(render, 200); return;
      case 'exit': M.exit(); return;
    }
    render();
  }
  function onInput(e) {
    const el = e.target.closest('.smrange');
    if (!el) return;
    const p = prefs();
    p.sound[el.dataset.k] = el.value / 100;
    G.prefs.set(p);
    el.nextElementSibling.textContent = el.value;
  }
  // arrow keys move between buttons, Esc goes back
  function onKey(e) {
    if (!root || root.classList.contains('hidden')) return;
    if (e.key === 'Escape' && page !== 'main') { page = page === 'import' ? 'load' : 'main'; confirmDel = null; render(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    if (document.activeElement && document.activeElement.classList.contains('smrange')) return;
    const bs = [...root.querySelectorAll('.smbtn:not(:disabled)')];
    if (!bs.length) return;
    const i = bs.indexOf(document.activeElement);
    bs[i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus();
    e.preventDefault();
  }

  // the desktop app closes its window; a browser tab usually cannot close itself, so say so
  M.exit = function () {
    window.close();
    setTimeout(() => {
      if (root && !root.classList.contains('hidden')) { note = 'Your game is saved. You can close this browser tab now.'; page = 'main'; render(); }
      else { G.modal('<h2>Game saved</h2><p>Your game is saved. You can close this browser tab now.</p>'); }
    }, 250);
  };

  // ---------------------------------------------------------------- the scene behind the menu
  const scene = { t: 0, walkX: -20, parts: [], last: 0 };
  function drawScene(now) {
    raf = requestAnimationFrame(drawScene);
    const cv = $('#smbg');
    if (!cv) return;
    const real = Math.min(0.05, (now - (scene.last || now)) / 1000);
    scene.last = now; scene.t += real;
    const Z = 3, W = Math.ceil(innerWidth / Z), H = Math.ceil(innerHeight / Z);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; scene.parts = []; }
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    const se = G.FOL.season();
    const hr = M.hour != null ? M.hour : new Date().getHours() + new Date().getMinutes() / 60;
    const night = hr < 6.5 || hr >= 19.5, dusk = !night && (hr < 8 || hr >= 17.5);
    // sky in bands
    const sky = night ? ['#141233', '#1d1a45', '#2a2456', '#3a2f63'] : dusk ? ['#3b3a78', '#7a5a9a', '#d77fa1', '#ffb38a'] : ['#5fb6ef', '#7cc6f2', '#a2d8f5', '#cdebf7'];
    const gy = Math.round(H * 0.72);
    // the sky and the ground behind are drawn once into a cached canvas; only the moving bits are redrawn
    const g0 = G.FOL.seasonLawn(['#3f7a4a', '#4f9455', '#68b35e', '#8fd06a'], se);
    const bgKey = `${W}x${H}-${night}-${dusk}-${se.key}`;
    if (scene.bgKey !== bgKey) {
      scene.bgKey = bgKey; scene.sky = document.createElement('canvas'); scene.sky.width = W; scene.sky.height = H;
      scene.ground = document.createElement('canvas'); scene.ground.width = W; scene.ground.height = H;
      let c = scene.sky.getContext('2d');
      // banded sky with a dithered step between bands
      const band = gy / 4;
      for (let y = 0; y < gy; y++) {
        const i = Math.min(3, Math.floor(y / band)), f = y / band - i;
        c.fillStyle = sky[i]; c.fillRect(0, y, W, 1);
        if (i < 3 && f > 0.55) { c.fillStyle = sky[i + 1]; const step = f > 0.8 ? 2 : 4; for (let x = (y * 3) % step; x < W; x += step) c.fillRect(x, y, 1, 1); }
      }
      c = scene.ground.getContext('2d');
      // two layers of hills
      const hill = (col, base, amp, f, ph) => { c.fillStyle = col; for (let x = 0; x < W; x++) { const y = Math.round(base - amp * (Math.sin(x * f + ph) * 0.6 + Math.sin(x * f * 2.3 + ph * 2) * 0.4)); c.fillRect(x, y, 1, gy - y + 1); } };
      hill(night ? '#24304a' : G.sprites.mix(g0[0], sky[2], 0.55), gy - 18, 8, 0.03, 1);
      hill(night ? '#1e3a3a' : G.sprites.mix(g0[0], sky[3], 0.3), gy - 6, 5, 0.05, 3);
      // trees along the back
      const rt = G.rng(31);
      const trees = [];
      for (let x = -10; x < W + 10; x += 16 + Math.floor(rt() * 18)) trees.push({ x, pine: rt() < 0.35, v: Math.floor(rt() * 6), s: 4 + Math.floor(rt() * 3) });
      for (const t of trees) {
        if (Math.abs(t.x - W * 0.5) < 46) continue; // keep the middle clear for the menu
        if (t.pine) { const sp = G.FOL.pine(t.v, t.s, false, se); c.drawImage(sp.cv, Math.round(t.x - sp.w / 2), gy - sp.h + 3); continue; }
        const tr = G.FOL.tree(t.v, t.s, false, se), Y = gy + 3;
        c.drawImage(tr.trunk, Math.round(t.x - tr.tw / 2), Math.round(Y - tr.th + 1));
        c.drawImage(tr.canopy, Math.round(t.x - tr.cw / 2), Math.round(Y - tr.th - tr.ch + tr.th * 0.55));
      }
      // the lawn
      c.fillStyle = night ? '#1f3d2c' : g0[1]; c.fillRect(0, gy, W, H - gy);
      c.fillStyle = night ? '#25472f' : g0[2]; for (let y = gy + 2; y < H; y += 5) for (let x = (y * 7) % 9; x < W; x += 9) c.fillRect(x, y, 3, 1);
    }
    c.drawImage(scene.sky, 0, 0);
    const rnd = G.rng(77);
    if (night) for (let i = 0; i < 70; i++) { const x = rnd() * W, y = rnd() * gy * 0.7, tw = Math.sin(scene.t * 2 + i) > 0.6; c.fillStyle = tw ? '#fff8d0' : '#b8b4e0'; c.fillRect(x | 0, y | 0, 1, 1); }
    // sun or moon
    c.fillStyle = night ? '#f4f0d8' : dusk ? '#ffd88a' : '#fff4b0';
    const sx = Math.round(W * 0.78), sy = Math.round(gy * 0.25);
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 36) c.fillRect(sx + x, sy + y, 1, 1);
    if (night) { c.fillStyle = sky[0]; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if ((x - 3) * (x - 3) + (y + 2) * (y + 2) <= 25) c.fillRect(sx + x, sy + y, 1, 1); }
    // drifting clouds
    if (!night) {
      c.fillStyle = dusk ? '#f7c6c0' : '#ffffff';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 97 + scene.t * (3 + i)) % (W + 60)) - 30, cy = 10 + i * 9;
        c.fillRect(cx | 0, cy, 22, 4); c.fillRect((cx + 4) | 0, cy - 3, 12, 3); c.fillRect((cx + 14) | 0, cy - 2, 6, 2);
      }
    }
    c.drawImage(scene.ground, 0, 0);
    // a little data-centre cottage with blinking servers in the window
    const hx = Math.round(W * 0.2), hy = gy + 2;
    c.fillStyle = '#e9d8b4'; c.fillRect(hx - 16, hy - 20, 32, 20);
    c.fillStyle = '#b5523b'; for (let i = 0; i < 10; i++) c.fillRect(hx - 19 + i, hy - 21 - i, 38 - i * 2, 1);
    c.fillStyle = '#8a3a2c'; c.fillRect(hx - 19, hy - 21, 38, 1);
    c.fillStyle = '#6b4a34'; c.fillRect(hx - 4, hy - 11, 7, 11); c.fillStyle = '#ffd166'; c.fillRect(hx + 1, hy - 6, 1, 1);
    c.fillStyle = night || dusk ? '#ffe3a0' : '#9fd3ff'; c.fillRect(hx - 13, hy - 15, 7, 6); c.fillRect(hx + 7, hy - 15, 7, 6);
    for (let i = 0; i < 3; i++) { c.fillStyle = Math.sin(scene.t * 5 + i * 2) > 0 ? '#5ee6c8' : '#ff7b9c'; c.fillRect(hx + 8 + i * 2, hy - 13, 1, 1); c.fillStyle = Math.sin(scene.t * 3.3 + i) > 0.3 ? '#7dff9b' : '#2b6b4a'; c.fillRect(hx + 8 + i * 2, hy - 11, 1, 1); }
    c.fillStyle = '#7a6a5a'; c.fillRect(hx + 9, hy - 27, 4, 6);
    // chimney smoke
    for (let i = 0; i < 4; i++) { const p = (scene.t * 0.4 + i / 4) % 1; c.fillStyle = `rgba(230,230,240,${0.6 * (1 - p)})`; c.fillRect(Math.round(hx + 10 + Math.sin(p * 6 + i) * 2 + p * 6), Math.round(hy - 29 - p * 18), 2, 2); }
    // the player's character strolls past
    const last = G.slots.last();
    const look = (last && last.look) || G.defaultLook();
    scene.walkX += real * 14;
    if (scene.walkX > W + 30) scene.walkX = -30;
    const fr = 1 + (Math.floor(scene.walkX / 4) % 4 + 4) % 4;
    try { const p = G.sprites.person(look, 'right', fr).cv; c.drawImage(p, Math.round(scene.walkX), gy + 14 - 44 + Math.round((H - gy) * 0.35)); } catch (e) {}
    // grass tufts in front
    const tones = night ? ['#173322', '#22482e', '#2f5e3a', '#3d7346'] : [g0[0], g0[1], g0[2], g0[3]];
    const rg = G.rng(5);
    for (let x = 2; x < W; x += 5 + Math.floor(rg() * 6)) { const y = gy + 4 + Math.floor(rg() * (H - gy - 4)); G.FOL.tuft(c, x, y, 3 + Math.floor(rg() * 3), Math.sin(scene.t * 1.5 + x * 0.1) * 1.2, tones, Math.floor(rg() * 99)); }
    // falling leaves in autumn, petals in spring, snow or fireflies otherwise
    const kind = se.falling > 0.2 ? 'leaf' : se.blossom > 0.3 ? 'petal' : se.bare > 0.6 ? 'snow' : night ? 'fly' : null;
    if (kind && scene.parts.length < (kind === 'snow' ? 60 : 24) && Math.random() < 0.3) scene.parts.push({ x: Math.random() * W, y: kind === 'fly' ? gy - Math.random() * 30 : -4, ph: Math.random() * 6, col: kind === 'leaf' ? G.FOL.leafColour(Math.random()) : kind === 'petal' ? '#ffc6dd' : kind === 'snow' ? '#f4f8ff' : '#fff27a', kind });
    for (const p of scene.parts) {
      p.ph += real;
      if (p.kind === 'fly') { p.x += Math.sin(p.ph * 1.3) * 0.3; p.y += Math.cos(p.ph) * 0.2; if (p.ph > 8) p.y = H + 9; c.fillStyle = Math.sin(p.ph * 4) > 0 ? p.col : '#a89a3a'; }
      else { p.y += real * (p.kind === 'snow' ? 9 : 12); p.x += Math.sin(p.ph * 2) * 0.25 + real * 4; c.fillStyle = p.col; }
      c.fillRect(Math.round(p.x), Math.round(p.y), p.kind === 'leaf' ? 2 : 1, 1);
    }
    scene.parts = scene.parts.filter((p) => p.y < H + 2 && p.x < W + 4);
    $('#smseason').textContent = `${se.icon} ${se.name}`;
  }

  // ---------------------------------------------------------------- show / hide
  M.show = function () {
    G.ui.applyTheme();
    root = $('#startmenu');
    root.innerHTML = `<canvas id="smbg"></canvas><div class="smwrap">
      <div class="smlogo"><span class="smicon">🖥️</span><h1>PIXEL<br>DATA CENTRE</h1><p>build a cosy little server empire</p></div>
      <div id="smpanel" class="smpanel"></div></div>
      <div class="smfoot"><span id="smseason"></span><span>v0.1 · ↑↓ Enter to choose</span></div>`;
    root.classList.remove('hidden');
    document.body.classList.add('inmenu');
    root.addEventListener('click', act);
    root.addEventListener('input', onInput);
    window.addEventListener('keydown', onKey);
    page = 'main';
    render();
    raf = requestAnimationFrame(drawScene);
  };
  M.hide = function () {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    if (root) { root.classList.add('hidden'); root.innerHTML = ''; }
    document.body.classList.remove('inmenu');
  };
})(window.G);

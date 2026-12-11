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

  // ---------------------------------------------------------------- updates
  function updBanner() {
    const U = G.update;
    const v = G.esc(U.nextVersion()), files = U.kind === 'files';
    if (U.status === 'downloaded') return `<button class="smbtn smupd" data-m="installupd"><span>⬆️ Version ${v} is ready</span><small>${files ? 'Click to load it now (your game is saved first), or it loads next time you start' : 'Restart now to update, or it installs when you close the game'}</small></button>`;
    if (U.status === 'downloading') return `<div class="smbtn smupd"><span>⬇️ Downloading version ${v}… <b data-updpct>${Math.round(U.progress * 100)}%</b></span><small>Keep playing, it updates when you're done</small></div>`;
    if (U.status !== 'available') return '';
    return `<button class="smbtn smupd" data-m="getupdate"><span>⬆️ Version ${v} is out!</span><small>You have ${G.VERSION}. ${U.canDownload() ? 'Click to download it' : 'Get it from GitHub'}</small></button>`;
  }
  function updBox() {
    const U = G.update, on = U.auto();
    const st = { idle: 'Not checked yet.', checking: 'Checking GitHub…', current: `You have the newest version${U.latest ? '' : ' (no releases found yet)'}.`,
      available: `<b class="good">Version ${G.esc(U.latest ? U.latest.version : '')} is available.</b>${U.error ? ` <span class="bad">${G.esc(U.error)}</span>` : ''}`, error: `<span class="bad">Couldn't check: ${G.esc(U.error)}</span>`,
      downloading: `Downloading version ${G.esc(U.nextVersion())}… <b data-updpct>${Math.round(U.progress * 100)}%</b>`,
      downloaded: `<b class="good">Version ${G.esc(U.nextVersion())} is ready.</b> ${U.kind === 'files' ? 'It loads next time you start.' : 'It installs when you close the game.'}` }[U.status];
    const act = U.status === 'downloaded' ? b('installupd', U.kind === 'files' ? '⬆️ Load it now' : '⬆️ Restart now', '', 'small') : U.status === 'available' ? b('getupdate', '⬆️ Download', '', 'small') : U.status === 'downloading' ? '' : b('checkupd', 'Check now', U.status === 'checking' ? 'disabled' : '', 'ghost small');
    return `<div class="smtog"><span>This is version ${G.VERSION}<br><i>${st}</i></span>${act}</div>
      <div class="smtog"><span>Update automatically<br><i>${U.live ? 'Checks GitHub on start and downloads new versions of the game by itself' : U.self ? 'Checks GitHub on start, downloads new versions and installs them when you close the game' : "Checks the game's GitHub releases page on start"}</i></span>${b('autoupd', on ? 'On' : 'Off', '', on ? 'small' : 'ghost small')}</div>
      <div class="smtog"><span>Beta versions${U.isBeta(G.VERSION) ? ' <b class="warn">(you are on a beta)</b>' : ''}<br><i>${U.betaBlocked() ? G.esc(U.betaBlocked()) : U.channel === 'beta' ? 'Gets test versions before everyone else. They may have bugs: back up saves you care about. Switch off to go back to the normal version' : 'Try new versions before they go out to everyone. They may have bugs'}</i></span>${U.betaBlocked() && window.desktop ? b('getupdate', 'Get it', '', 'ghost small') : b('betaupd', U.channel === 'beta' ? 'On' : 'Off', U.status === 'downloading' || U.betaBlocked() ? 'disabled' : '', U.channel === 'beta' ? 'small' : 'ghost small')}</div>
      ${U.live ? `<div class="smtog"><span>Undo downloaded updates<br><i>Go back to the game files inside this exe (${G.esc(U.base)}) if an update causes trouble</i></span>${b('liveundo', 'Undo', '', 'ghost small')}</div>` : ''}
      <p class="dim small">${U.live ? 'Game updates download into the app\'s own folder; this exe stays as it is. Your saves are kept.' : U.self ? 'The new exe replaces this one in the same folder. Your saves stay where they are.' : 'Downloading opens the release page in your web browser. Grab the new exe there and replace this one; your saves stay where they are.'}</p>`;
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
      </div>${updBanner()}${note ? `<p class="smnote">${note}</p>` : ''}`;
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
        <h3>Updates</h3>${updBox()}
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
    try { sessionStorage.setItem('pixel-datacentre-boot', JSON.stringify({ slot, isNew: !!isNew })); } catch (e) {}
    location.reload();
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
      case 'getupdate': if (G.update.canDownload()) { G.update.failed = false; G.update.download(); break; } G.update.open(); return;
      case 'installupd': G.update.install(); return;
      case 'liveundo': if (window.desktop && window.desktop.liveReset) window.desktop.liveReset(); return;
      case 'checkupd': G.update.check(true); break;
      case 'autoupd': G.update.setAuto(!G.update.auto()); break;
      case 'betaupd': G.update.setChannel(G.update.channel === 'beta' ? 'stable' : 'beta'); return;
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
  // A fully built data centre, drawn by the game's own renderer: rows of full racks humming away on real
  // jobs, while your character strolls up and down the aisles. It is a throwaway state that is never saved.
  let demo = null, last = 0, route = [], leg = 0;
  function buildDemo() {
    const s = G.newState();
    G.prefs.apply(s);
    s.money = 1e30; s.runEarned = 1e30; s.unlockedFloor = 99; s.research.autoaccept = 1; s.autoAccept = true;
    s.bdef = Object.assign(G.genBuilding(6, G.rng(4242), 'datacentre'), { id: 'demo', scene: 'mountain' });
    s.demo = true; s.siteId = 'demo'; s.building = 6; s.machines = []; s.decor = []; s.outdoor = null; s.garden = null;
    G.world.newLayout(s);
    if (G.garden) G.garden.ensure(s);
    for (const c of G.CAT_ORDER) {
      const best = G.parts.filter((p) => p.cat === c).sort((x, y) => y.tier - x.tier || (y.q || 0) - (x.q || 0))[0];
      if (best) s.inventory[best.id] = 1e6;
    }
    const w = G.world.get(s);
    const shells = ['#3a4152', '#2c3242', '#3a4152', '#6cc3ff', '#2c3242', '#9b7bff'];
    const units = ['#ffd166', '#5ee6c8', '#ff7b9c', '#6cc3ff', '#f4f4f8'];
    let n = 0;
    const addRack = (type, x, y) => {
      const m = G._makeMachine(type, x, y);
      const ch = G.chassisById[type];
      m.color = shells[n++ % shells.length];
      m.bays = new Array(ch.bays).fill(null);
      for (let i = 0; i < ch.bays; i++) {
        const u = G._makeMachine('unit', -1, -1);
        u.rack = m.id; u.bay = i; u.color = units[(n + (i >> 2)) % units.length]; m.bays[i] = u.id;
        s.machines.push(u);
        G.autoFill(s, u);
      }
      s.machines.push(m);
    };
    const halls = w.rooms.filter((r) => r.type === 'serverhall').sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));
    for (const rm of halls) {
      // rows of racks with a walkway between each row
      for (let y = rm.y0 + 1; y < rm.y1 - 1; y += 3) {
        for (let x = rm.x0 + 1; x < rm.x1; ) {
          const mega = (x + y) % 5 === 0 && G.world.canPlace(s, 2, 1, x, y);
          if (mega) { addRack('mega', x, y); x += 2; }
          else { if (G.world.canPlace(s, 1, 1, x, y)) addRack('rack', x, y); x += 1; }
        }
        if (rm === halls[0]) route.push({ y: (y + 1.75) * G.TILE, x0: (rm.x0 + 1.5) * G.TILE, x1: (rm.x1 - 0.5) * G.TILE });
      }
    }
    // workstations in the control room and offices
    for (const rm of w.rooms) {
      if (!['noc', 'office', 'lobby'].includes(rm.type)) continue;
      for (let k = 0; k < 4; k++) { const x = rm.x0 + 1 + k * 2, y = rm.y0 + 1; if (x + 1 < rm.x1 && G.world.canPlace(s, 1, 1, x, y)) { const m = G._makeMachine(k % 2 ? 'tower' : 'mini', x, y); G.autoFill(s, m); s.machines.push(m); } }
    }
    const lastSave = G.slots.last();
    s.player.look = (lastSave && lastSave.look) || G.defaultLook();
    s.player.where = undefined; s.player.carry = null;
    if (!route.length) route.push({ y: s.player.y, x0: s.player.x - 64, x1: s.player.x + 64 });
    s.player.x = route[0].x0; s.player.y = route[0].y;
    const hr = M.hour != null ? M.hour : new Date().getHours() + new Date().getMinutes() / 60;
    s.gameTime = 86400 + hr * 3600;
    // let it run for a bit so every rack is busy before you see it
    for (let i = 0; i < 240; i++) G.tick(s, 0.5);
    G.events.length = 0;
    return s;
  }
  function demoFrame(now) {
    raf = requestAnimationFrame(demoFrame);
    const real = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    const s = demo;
    const res = G.tick(s, real);
    G._stats = res.stats; G._workers = res.workers; G.events.length = 0;
    G._mById = new Map(s.machines.map((m) => [m.id, m]));
    G._jobById = new Map(s.queue.map((j) => [j.id, j]));
    // keep the clock on real time so the lights match outside
    const hr = M.hour != null ? M.hour : new Date().getHours() + new Date().getMinutes() / 60;
    s.gameTime = 86400 + hr * 3600;
    // stroll along each aisle, then drop down to the next one
    const p = s.player, r = route[leg % route.length], fwd = Math.floor(leg / route.length) % 2 === 0;
    const goal = (leg % 2 === 0) === fwd ? r.x1 : r.x0;
    const dy = r.y - p.y, dx = goal - p.x, sp = 46 * real;
    const ox = p.x, oy = p.y;
    if (Math.abs(dy) > 1) { p.y += Math.sign(dy) * Math.min(sp, Math.abs(dy)); p.dir = dy > 0 ? 'down' : 'up'; }
    else if (Math.abs(dx) > 1) { p.x += Math.sign(dx) * Math.min(sp, Math.abs(dx)); p.dir = dx > 0 ? 'right' : 'left'; }
    else leg++;
    p.moving = true; p.running = false;
    p.walkD = ((p.walkD || 0) + Math.hypot(p.x - ox, p.y - oy)) % 1e6;
    G.render.draw(s, G.ui, G._stats, now / 1000);
    const se = G.FOL.season();
    const ft = $('#smseason');
    if (ft) ft.textContent = `${se.icon} ${se.name} · ${s.bdef.name}`;
  }
  function sizeStage() { const st = $('#stage'); G.render.resize(st.clientWidth, st.clientHeight); }

  // ---------------------------------------------------------------- show / hide
  M.show = function () {
    G.ui.applyTheme();
    root = $('#startmenu');
    root.innerHTML = `<div class="smwrap">
      <div class="smlogo"><span class="smicon">🖥️</span><h1>PIXEL<br>DATA CENTRE</h1><p>build a cosy little server empire</p></div>
      <div id="smpanel" class="smpanel"></div></div>
      <div class="smfoot"><span id="smseason"></span><span>v${G.VERSION} · ↑↓ Enter to choose</span></div>`;
    root.classList.remove('hidden');
    document.body.classList.add('inmenu');
    root.addEventListener('click', act);
    root.addEventListener('input', onInput);
    window.addEventListener('keydown', onKey);
    page = 'main';
    render();
    G.update.onchange = () => { if (page === 'main' || page === 'settings') { const sc = root.querySelector('.smscroll'), top = sc ? sc.scrollTop : 0; render(); const sc2 = root.querySelector('.smscroll'); if (sc2) sc2.scrollTop = top; } };
    G.update.onprogress = (p) => { for (const el of root.querySelectorAll('[data-updpct]')) el.textContent = Math.round(p * 100) + '%'; };
    if (G.update.auto()) G.update.check(false);
    // behind the buttons: a slow slideshow of pictures taken in the game (no world is built at start-up,
    // so the menu is up at once even on slow PCs). ?menuscene=1 runs the old live scene instead; that's
    // how the pictures in css/menu were taken.
    if (new URLSearchParams(location.search).get('menuscene')) setTimeout(liveScene, 60);
    else slideshow();
  };
  function liveScene() {
    if (G.booted) return;
    try {
      demo = buildDemo();
      if (G.booted) return;
      G.state = () => demo;
      G.render.init($('#cv'));
      sizeStage();
      window.addEventListener('resize', sizeStage);
      raf = requestAnimationFrame(demoFrame);
    } catch (e) { console.warn('menu scene failed', e); }
  }
  M.buildDemo = () => buildDemo();
  // the pictures live in css/menu so live updates bring new ones too
  M.SLIDES = [
    { f: 'dc-day', name: 'Snowdrift Server Farm', night: false },
    { f: 'garden-day', name: 'A cottage garden', night: false },
    { f: 'garden-snow', name: 'A snowy cottage garden', night: false },
    { f: 'dc-night', name: 'Snowdrift Server Farm by night', night: true },
    { f: 'garden-night', name: 'The garden at night', night: true },
    { f: 'hall-day', name: 'The server hall', night: false },
  ];
  let slideT = null;
  function slideshow() {
    let bg = document.getElementById('smbg');
    if (!bg) { bg = document.createElement('div'); bg.id = 'smbg'; bg.innerHTML = '<div class="smslide"></div><div class="smslide"></div>'; document.body.appendChild(bg); }
    bg.classList.remove('hidden');
    const layers = bg.querySelectorAll('.smslide');
    const hr = new Date().getHours(), night = hr < 7 || hr >= 19;
    // start on a picture that matches the time of day outside, then go round them all
    let i = Math.max(0, M.SLIDES.findIndex((x) => x.night === night)), k = 0;
    const show = () => {
      if (G.booted) return;
      const sl = M.SLIDES[i % M.SLIDES.length], el = layers[k % 2], old = layers[(k + 1) % 2];
      const img = new Image();
      img.onload = () => {
        el.style.backgroundImage = `url("${img.src}")`;
        el.classList.remove('on', 'pan0', 'pan1'); void el.offsetWidth; // restart the slow pan
        el.classList.add('on', 'pan' + (k % 2));
        setTimeout(() => { if (!el.classList.contains('on') || old === el) return; old.classList.remove('on'); }, 1700);
        const ft = $('#smseason'); if (ft) ft.textContent = sl.name;
        k++;
      };
      img.src = 'css/menu/' + sl.f + '.webp';
      i++;
    };
    show();
    clearInterval(slideT); slideT = setInterval(show, 9000);
  }
  M.hide = function () {
    cancelAnimationFrame(raf);
    clearInterval(slideT); const bg = document.getElementById('smbg'); if (bg) bg.remove();
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', sizeStage);
  };
})(window.G);

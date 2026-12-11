// Boot, main loop, mouse input and tips.
(function (G) {
  const params = new URLSearchParams(location.search);
  const SPEED = Math.max(1, +params.get('speed') || 1); // ?speed=600 fast-forwards time (for testing)
  // The start menu (menu.js) calls G.boot with the save slot to play. isNew starts a fresh game in that slot.
  G.boot = function (slot, isNew) {
  if (G.booted) return;
  G.booted = true;
  let S = isNew ? null : G.load(slot);
  if (isNew) G.currentSlot = slot;
  const fresh = !S;
  if (!S) S = G.newState();
  G.prefs.apply(S);
  G.pets.ensure(S);
  if (G.bot) G.bot.ensure(S);
  G.cloud.ensure(S);
  G.state = () => S;
  document.body.classList.add('playing');

  const cv = document.getElementById('cv');
  const stage = document.getElementById('stage');
  G.render.init(cv);
  G.ui.init(S);
  G.player.bind(S);
  // saved while out in the neighbourhood or the park: you're back at your front gate
  if (S.player.where === 'town' || S.player.where === 'park') { const w0 = G.world.get(S); if (w0.gate) { S.player.where = 'out'; S.player.x = (w0.gate.x + 0.5) * G.TILE; S.player.y = w0.gate.y * G.TILE - 6; S.player.dir = 'up'; } else S.player.where = undefined; }
  G.player.unstick(S);

  G.onResize = function () { G.render.resize(stage.clientWidth, stage.clientHeight); };
  window.addEventListener('resize', G.onResize);
  G.onResize();

  // ---------------------------------------------------------------- welcome / character creator
  const howTo = `<p>🚶 <b>WASD / arrows</b> to walk, <b>Shift</b> to sprint.<br>✋ <b>F / Space</b> picks up and puts down machines and furniture, or drag them with the mouse.<br>🔍 <b>E</b> or left click opens a machine. <b>Right click</b> anything for options.</p>
    <p>📋 Take jobs from companies, 🛒 buy parts, 🛠️ build more machines, ⭐ move to bigger buildings.</p>`;
  G.onCreatorDone = () => G.modal(`<h2>Welcome, ${G.esc(S.player.name || 'boss')}!</h2><p>Your data centre starts in a cosy little house with one Mini PC.</p>${howTo}<div class="row end"><button class="btn" data-act="welcome">Start!</button></div>`);
  if (fresh) G.player.openCreator(S, true);
  else {
    const res = G.catchUp(S);
    if (S.needsCreator) {
      delete S.needsCreator;
      G.onCreatorDone = () => G.modal(`<h2>Big update!</h2><p>Your data centre now lives in a building with rooms, and you can walk around it. Your machines have been moved in for you.</p>${howTo}<div class="row end"><button class="btn" data-act="welcome">Let's go!</button></div>`);
      G.player.openCreator(S, true);
    } else if (res) {
      const tip = S.autoAccept ? '' : '<p class="sub">Tip: hire a Sales Intern (🔬 Upgrades) so new jobs keep coming in while you are away.</p>';
      G.modal(`<h2>Welcome back${S.player.name ? ', ' + G.esc(S.player.name) : ''}!</h2><p>You were away <b>${G.dur(res.away)}</b> (${((res.away * G.TIME_SCALE) / 3600).toFixed(1)} in-game hours).</p><p>Your data centre finished <b>${res.jobs}</b> jobs and your cash changed by <b class="${res.earned >= 0 ? 'good' : 'bad'}">${G.money(res.earned)}</b>.</p>${tip}<div class="row end"><button class="btn" data-act="welcome">Let's go!</button></div>`);
    }
  }
  if (S.offers.length < 3) { const M0 = G.mults(S); for (let i = 0; i < 4; i++) S.offers.push(G.makeOffer(S, M0, { c: 10, g: 26, m: 36, gb: 4, tb: 0.24 })); }

  G.weather.start(S);
  G.audio.start(S);
  if (G.update.auto() && params.get('menu') !== '0') G.update.check(false).then((st) => {
    if (st === 'downloaded') G.toast(G.update.kind === 'files' ? `⬆️ Version ${G.esc(G.update.nextVersion())} is downloaded. It loads next time you start, or load it now from ☰ → Main menu.` : `⬆️ Version ${G.esc(G.update.nextVersion())} is downloaded. It installs when you close the game, or restart now from ☰ → Main menu.`, 'tip');
    else if (st === 'available') G.toast(`⬆️ Version ${G.esc(G.update.latest.version)} of Pixel Data Centre is out. Get it from ☰ → Main menu.`, 'tip');
  });
  document.getElementById('tWeatherBox').addEventListener('click', () => { ui.tab = 'stats'; ui.dirty = true; });

  // ---------------------------------------------------------------- tips
  const TIPS = [
    ['walk', () => true, '🚶 Walk with <b>WASD</b>. Stand next to your Mini PC and press <b>E</b> to open it.'],
    ['jobs', () => true, '📋 Accept a job in the <b>Jobs</b> tab. Your Mini PC will start crunching!'],
    ['firstcash', (s) => s.stats.jobsDone >= 1, '💰 First paycheque! Save up for a <b>Tower PC</b> (🛠️ Build), it has a GPU slot.'],
    ['carry', (s) => s.player.carry, '✋ You are carrying it! Walk to a clear floor spot and press <b>F</b> or <b>Space</b> to put it down. Doesn\'t fit? <b>Esc</b> or right click cancels: it goes back, or you get your money back.'],
    ['gpu', (s) => s.machines.some((m) => m.type === 'tower' && !m.carried), '🎮 New machines start empty. Press <b>E</b> on it, then fit parts from the 🛒 shop.'],
    ['weather', (s) => s.stats.jobsDone >= 3 && s.weatherCfg.mode === 'off', '🌦️ Want the real weather outside your data centre? Turn it on in <b>⚙️ Stats</b>. Cold days even help your cooling!'],
    ['intern', (s) => s.money >= 300 && !G.lv(s, 'autoaccept'), '🧑‍💼 You can afford a <b>Sales Intern</b> in 🔬 Upgrades: jobs get auto-accepted, even while you are away.'],
    ['oc', (s) => s.stats.jobsDone >= 15, "🔥 Try overclocking (OC +) in a machine's panel. More speed, but more heat and power. Watch the cooling bar!"],
    ['rooms', (s) => s.machines.length >= 4, '🏠 Room getting full? Pick up furniture with <b>F</b> and move it, or use the other rooms.'],
    ['move', (s) => G.nextBuilding(s) && s.money >= G.nextBuilding(s).price * 0.5, '⭐ You are halfway to affording a new building (⭐ Move tab). You keep everything you own, and old buildings keep paying you.'],
  ];
  function checkTips() {
    if (!document.getElementById('modal').classList.contains('hidden')) return;
    for (const [id, cond, text] of TIPS) {
      if (S.seenTips[id]) continue;
      if (cond(S)) { S.seenTips[id] = 1; G.toast(text, 'tip'); }
      break; // one tip at a time, in order
    }
  }

  // ---------------------------------------------------------------- mouse: click a machine to open it
  const ui = G.ui;
  G.mouse.bind(S, cv);
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'm' || e.key === 'M') && !(document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName))) { const m = G.audio.toggleMute(); G.toast(m ? '🔇 Sound muted (M to unmute)' : '🔊 Sound on'); ui.dirty = true; }
    if (e.key === 'Escape' && S.player.carry && document.getElementById('modal').classList.contains('hidden') && !(document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName))) { G.ui.cancelCarry(); return; }
    if (e.key === 'Escape' && document.getElementById('modal').classList.contains('hidden') && !ui.selected && !ui.picker && !S.player.carry) { document.getElementById('menuBtn').click(); return; }
    if (e.key === 'Escape') { ui.selected = null; ui.picker = null; ui.inspDirty = true; if (!document.getElementById('ccPreview')) document.getElementById('modal').classList.add('hidden'); }
  });

  // context prompt under the stage
  const prompt = document.getElementById('prompt');
  prompt.addEventListener('click', (e) => { if (e.target.closest('[data-cancelcarry]')) G.ui.cancelCarry(); });
  let lastPrompt = null, lastRoom = null;
  const controls = document.getElementById('controls');
  const toolbar = document.getElementById('toolbar');
  let lastTb = '';
  function updateToolbar(outside) {
    const g = S.garden;
    if (!g) return;
    const sd = g.seed && G.cropById[g.seed];
    const h = outside ? G.TOOLS.map((t) => `<span class="tool ${g.tool === t.id ? 'on' : ''}" title="${t.name}: ${t.desc}"><i>${t.key}</i>${t.icon}</span>`).join('') +
      `<span class="tinfo">💧 ${g.can}/${G.garden.CAN_MAX}<br>${sd && g.seeds[g.seed] ? `${sd.icon} ${g.seeds[g.seed]} <b>Q</b>` : 'no seeds'}</span>` : '';
    if (h !== lastTb) { toolbar.innerHTML = h; toolbar.classList.toggle('hidden', !h); lastTb = h; }
  }
  function updatePrompt() {
    const p = S.player, t = ui.target;
    let h = '';
    if (G.town && G.town.active(S)) {
      h = G.town.prompt(S) || '';
      updateToolbar(false);
      const rl = G.town.where(S);
      if (rl !== lastRoom) { controls.innerHTML = `📍 ${rl}<br><span>WASD walk · Shift sprint · E say hi · Hold left click to throw the ball</span>`; lastRoom = rl; }
      if (h !== lastPrompt) { prompt.innerHTML = h; prompt.classList.toggle('hidden', !h); lastPrompt = h; }
      return;
    }
    const cancel = ` · <button class="pcancel" data-cancelcarry title="Put it back, or get your money back if you just bought it">✕ Cancel <b>Esc</b></button>`;
    if (p.carry && p.carry.t === 'shed') h = (ui.ghost && ui.ghost.ok ? '<b>F</b> Build the shed here' : '<span class="bad">Blocked</span> · move off paths, beds and bins (trees get replanted)') + cancel;
    else if (p.carry) h = (ui.ghost && ui.ghost.ok ? '<b>F</b> Put down' : '<span class="bad">Blocked</span> · find a clear floor spot') + cancel;
    else if (t && t.t === 'm') h = `${G.chassisById[t.o.type].name} · <b>E</b> Open · <b>F</b> Pick up`;
    else if (t && G.coolerById && G.coolerById[t.o.kind]) h = `${G.DECOR[t.o.kind].name} T${(t.o.tier || 0) + 1} · cools ${G.fmt(G.heat.coolerCap(t.o) / 1000, 1)} kW · <b>E</b> ×2 Sell · <b>F</b> Pick up`;
    else if (t) h = `${G.DECOR[t.o.kind].name} · <b>E</b> Use · <b>F</b> Pick up`;
    else if (ui.pettarget) h = `${G.esc(ui.pettarget.name)} · <b>E</b> Pet · <b>Right click</b> feed or play`;
    else if (ui.bottarget) { const b = G.bot.ensure(S); h = `${G.esc(b.name)} the helper bot · ${G.bot.mood(b)} · <b>E</b> ${b.energy < 0.5 && b.chips > 0 ? 'Feed a chip' : 'Pat'} · <b>Right click</b> more`; }
    else if (ui.gtarget) h = ui.gtarget.act === 'look' ? G.esc(ui.gtarget.label) : `<b>E</b> ${G.esc(ui.gtarget.label)}`;
    const wld = G.world.get(S), outsideHouse = wld.cottage && p.where === 'out' && G.world.inFootprint(wld, Math.floor(p.x / G.TILE), Math.floor((p.y - 4) / G.TILE));
    const st = G.player.standTile(p), rm = outsideHouse ? null : G.world.room(wld, st.x, st.y);
    const sh = G.world.shedAt(wld, st.x, st.y);
    const rn = rm ? G.ROOMS[rm.type].name : sh ? G.SHEDS.find((q) => q.id === sh.kind).name : G.world.inYard(wld, st.x, st.y) || outsideHouse ? (wld.site.garden ? 'Garden' : 'Yard') : '';
    updateToolbar(wld.site.garden && (rn === 'Garden' || !!sh));
    const zone = G.heat && !outsideHouse ? G.heat.zoneAt(S, wld, st.x, st.y) : null, tz = zone ? G.heat.temp(S, zone) : null;
    const rl = rn ? `${rn}${tz != null ? ` <span class="${tz > 32 ? 'bad' : tz > 27 ? 'warn' : tz < 16 ? 'cold' : 'dim'}">🌡 ${Math.round(tz)}°C</span>` : ''}` : '';
    if (rl && rl !== lastRoom) { controls.innerHTML = `📍 ${rl}<br><span>WASD walk · Shift sprint · E use · F carry · Right click options</span>`; lastRoom = rl; }
    if (h !== lastPrompt) { prompt.innerHTML = h; prompt.classList.toggle('hidden', !h); lastPrompt = h; }
  }

  // ---------------------------------------------------------------- loop
  const STEP = 0.1;
  let acc = 0, last = performance.now(), saveT = 0, tipT = 0;
  const window30 = [];
  let secAcc = 0, secNet = 0;
  function frame(now) {
    const real = Math.min(0.1, (now - last) / 1000);
    const dt = Math.min(1, (now - last) / 1000) * SPEED;
    last = now;
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 2000) {
      const res = G.tick(S, STEP);
      G._stats = res.stats; G._workers = res.workers;
      secNet += res.earned - res.bill;
      acc -= STEP; steps++;
    }
    if (!G._stats) { const r0 = G.tick(S, 0); G._stats = r0.stats; G._workers = r0.workers; }
    G._mById = new Map(S.machines.map((m) => [m.id, m]));
    G._jobById = new Map(S.queue.map((j) => [j.id, j]));
    secAcc += dt;
    if (secAcc >= 1) { window30.push(secNet / secAcc); if (window30.length > 30) window30.shift(); secAcc = 0; secNet = 0; }
    const income = window30.length ? window30.reduce((a, b) => a + b, 0) / window30.length : 0;

    const byId = new Map(S.machines.map((m) => [m.id, m]));
    for (const ev of G.events.splice(0)) {
      if (ev.type === 'cash') { const nb = G.audio.near(S, (byId.get(ev.machine) && byId.get(ev.machine).rack) ? byId.get(byId.get(ev.machine).rack) : byId.get(ev.machine)); G.audio.sfx('cash', nb); }
      if (ev.type === 'fail') G.audio.sfx('fail');
      if (ev.type === 'cash') { let m = byId.get(ev.machine); if (m && m.rack) m = byId.get(m.rack); if (m && !m.carried) G.render.spawnFloater(m, '+' + G.money(ev.amount, 0), '#7dff9b'); }
      if (ev.type === 'contractfail') G.toast(`📜 The ${G.esc(ev.name)} contract for ${G.esc(G.companies[ev.company].name)} failed: no machine met its specs for 20 minutes (−loyalty).`, 'bad');
      if (ev.type === 'cloudlost') G.toast(`☁️ ${G.esc(G.companies[ev.company].name)} lost faith after failed jobs and moved their data elsewhere.`, 'bad');
      if (ev.type === 'fail') G.toast(`⏰ Missed a deadline for ${G.esc(G.companies[ev.job.company].name)} (−loyalty)`, 'bad');
      if (ev.type === 'hot') G.toast(`🔥 The ${G.esc(ev.name)} is getting hot (${Math.round(ev.T)}°C) and machines are slowing down. Add a fan or air con from 🛠️ Build → Cooling.`, 'bad');
      if (['contracts', 'build', 'stats'].includes(ui.tab)) ui.dirty = true;
      ui.inspDirty = true;
    }

    G.player.update(S, real);
    G.mouse.frame();
    G.pets.update(S, real);
    // a car or a neighbour goes by the end of the garden now and then
    if (G.town && S.player.where === 'out') G.town.updatePassers(S, G.world.get(S), real);
    if (G.garden) { for (const msg of G.garden.events.splice(0)) G.toast(msg); if (G.garden.ripeNow) { G.garden.ripeNow = false; } }
    G.audio.update(S, now / 1000, real, G._stats);
    G.render.draw(S, ui, G._stats, now / 1000);
    G.ui.frame(now, income);
    updatePrompt();

    saveT += real; tipT += real;
    if (saveT > 15) { saveT = 0; G.save(S); }
    if (tipT > 2) { tipT = 0; checkTips(); }
    requestAnimationFrame(frame);
  }
  window.addEventListener('beforeunload', () => { if (!G.wiping) G.save(S); });
  document.fonts && document.fonts.ready.then(() => { ui.dirty = true; G.world.get(S).staticCanvas = null; });
  requestAnimationFrame(frame);
  };

  // go back to the start menu, or reload straight into a slot (used after importing a save)
  G.toMenu = function () { const s = G.state && G.state(); if (s && !G.wiping) G.save(s); G.wiping = true; location.reload(); };
  G.restart = function (slot) { try { sessionStorage.setItem('pixel-datacentre-boot', JSON.stringify({ slot })); } catch (e) {} G.wiping = true; location.reload(); };
  let intent = null;
  try { intent = JSON.parse(sessionStorage.getItem('pixel-datacentre-boot')); sessionStorage.removeItem('pixel-datacentre-boot'); } catch (e) {}
  if (params.get('menu') === '0') { const l = G.slots.last(); G.boot(l ? l.id : 'v1', !l); } // tests skip the menu
  else if (intent && intent.slot) G.boot(intent.slot, intent.isNew);
  else G.menu.show();
})(window.G);

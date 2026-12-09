// Boot, main loop and canvas input.
(function (G) {
  const params = new URLSearchParams(location.search);
  const SPEED = Math.max(1, +params.get('speed') || 1); // ?speed=600 fast-forwards everything (for testing)
  let S = G.load();
  const fresh = !S;
  if (!S) S = G.newState();
  G.state = () => S;

  const cv = document.getElementById('cv');
  const stage = document.getElementById('stage');
  G.render.init(cv);
  G.render.layout(S);
  G.render.initMascot(S);
  G.ui.init(S);

  G.onResize = function () {
    const { W, H } = G.render.layout(S);
    const sw = stage.clientWidth - 16, sh = stage.clientHeight - 16;
    const k = Math.max(1, Math.floor(Math.min(sw / W, sh / H)));
    cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px';
  };
  window.addEventListener('resize', G.onResize);
  G.onResize();

  // ---------------------------------------------------------------- offline catch-up
  if (!fresh) {
    const res = G.catchUp(S);
    if (res) {
      const tip = S.autoAccept ? '' : '<p class="sub">Tip: hire a Sales Intern (🔬 Upgrades) so new jobs keep coming in while you are away.</p>';
      G.modal(`<h2>Welcome back!</h2><p>You were away <b>${G.dur(res.away)}</b> (${(res.away * G.TIME_SCALE / 3600).toFixed(1)} in-game hours).</p><p>Your data centre finished <b>${res.jobs}</b> jobs and your cash changed by <b class="${res.earned >= 0 ? 'good' : 'bad'}">${G.money(res.earned)}</b>.</p>${tip}<div class="row end"><button class="btn" data-act="welcome">Let's go!</button></div>`);
    }
  } else {
    G.modal(`<h2>Welcome to Pixel Data Centre!</h2><p>You've got a garage, $120 and one humble Mini PC.</p><p>📋 Accept jobs from companies to earn cash.<br>🛒 Buy parts and 🛠️ build more machines.<br>⭐ Move to bigger buildings to prestige.</p><p class="sub">Click a machine to open it, drag it to move it. The day/night cycle runs at 2 in-game days per real day.</p><div class="row end"><button class="btn" data-act="welcome">Start!</button></div>`);
  }

  if (S.offers.length < 3) { const M0 = G.mults(S); for (let i = 0; i < 4; i++) S.offers.push(G.makeOffer(S, M0, { c: 10, g: 26, m: 36, gb: 4, tb: 0.24 })); }

  // ---------------------------------------------------------------- tips
  const TIPS = [
    ['jobs', (s) => true, '📋 Accept a job in the <b>Jobs</b> tab. Your Mini PC will start crunching!'],
    ['firstcash', (s) => s.stats.jobsDone >= 1, '💰 First paycheque! Save up for a <b>Tower PC</b> (🛠️ Build), it has a GPU slot.'],
    ['gpu', (s) => s.machines.some((m) => m.type === 'tower'), '🎮 Towers need parts. Select it, then fit a CPU, GPU, RAM, storage, cooler and PSU from the 🛒 shop.'],
    ['intern', (s) => s.money >= 300 && !G.lv(s, 'autoaccept'), '🧑‍💼 You can afford a <b>Sales Intern</b> in 🔬 Upgrades: jobs get auto-accepted, even while you are away.'],
    ['oc', (s) => s.stats.jobsDone >= 15, '🔥 Try overclocking (OC +) in a machine\'s panel. More speed, but more heat and power. Watch the cooling bar!'],
    ['move', (s) => G.nextBuilding(s) && s.money >= G.nextBuilding(s).price * 0.5, '⭐ You are halfway to affording a bigger building. Moving gives permanent stars.'],
  ];
  function checkTips() {
    for (const [id, cond, text] of TIPS) {
      if (S.seenTips[id]) continue;
      if (cond(S)) { S.seenTips[id] = 1; G.toast(text, 'tip'); }
      break; // one tip at a time, in order
    }
  }

  // ---------------------------------------------------------------- input
  const ui = G.ui;
  const toArt = (e) => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) * cv.width) / r.width, y: ((e.clientY - r.top) * cv.height) / r.height }; };
  cv.addEventListener('contextmenu', (e) => { e.preventDefault(); ui.placing = null; ui.drag = null; });
  cv.addEventListener('pointermove', (e) => {
    const p = toArt(e);
    ui.hoverTile = G.render.toTile(p.x, p.y);
    if (ui.drag) {
      const d = ui.drag;
      if (Math.abs(p.x - d.sx) + Math.abs(p.y - d.sy) > 4) d.moved = true;
      d.tx = ui.hoverTile.x - d.ox; d.ty = ui.hoverTile.y - d.oy;
    }
    const m = G.render.machineAt(S, p.x, p.y);
    cv.style.cursor = ui.placing ? 'crosshair' : ui.drag && ui.drag.moved ? 'grabbing' : m ? 'pointer' : 'default';
  });
  cv.addEventListener('pointerleave', () => { ui.hoverTile = null; });
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const p = toArt(e);
    const t = G.render.toTile(p.x, p.y);
    if (ui.placing) {
      const m = G.buyMachine(S, ui.placing, t.x, t.y);
      if (m) { ui.selected = m.id; G.toast(`Placed a ${G.chassisById[m.type].name}. Now fit some parts!`); if (!e.shiftKey || S.money < G.chassisPrice(S, G.chassisById[m.type])) ui.placing = null; }
      else if (S.money < G.chassisPrice(S, G.chassisById[ui.placing])) { G.toast('Not enough cash', 'bad'); ui.placing = null; }
      else G.toast("Can't place there", 'bad');
      ui.dirty = ui.inspDirty = true;
      return;
    }
    const m = G.render.machineAt(S, p.x, p.y);
    if (m) {
      ui.drag = { m, sx: p.x, sy: p.y, ox: t.x - m.x, oy: t.y - m.y, tx: m.x, ty: m.y, moved: false };
      cv.setPointerCapture(e.pointerId);
    } else { ui.selected = null; ui.picker = null; ui.inspDirty = true; }
  });
  cv.addEventListener('pointerup', () => {
    const d = ui.drag;
    if (!d) return;
    ui.drag = null;
    if (d.moved) { if (!G.moveMachine(S, d.m, d.tx, d.ty)) G.toast("Can't move it there", 'bad'); }
    else { ui.selected = d.m.id; ui.picker = null; }
    ui.inspDirty = true; ui.dirty = true;
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { ui.placing = null; ui.drag = null; ui.selected = null; ui.picker = null; ui.inspDirty = true; document.getElementById('modal').classList.add('hidden'); }
  });

  // ---------------------------------------------------------------- loop
  const STEP = 0.1;
  let acc = 0, last = performance.now(), saveT = 0, tipT = 0;
  const window30 = []; // net cash per real second, for the income display
  let secAcc = 0, secNet = 0;
  function frame(now) {
    const dt = Math.min(1, (now - last) / 1000) * SPEED;
    last = now;
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 2000) {
      const res = G.tick(S, STEP);
      G._stats = res.stats;
      secNet += res.earned - res.bill;
      acc -= STEP; steps++;
    }
    if (!G._stats) G._stats = G.tick(S, 0).stats;
    secAcc += dt;
    if (secAcc >= 1) { window30.push(secNet / secAcc); if (window30.length > 30) window30.shift(); secAcc = 0; secNet = 0; }
    const income = window30.length ? window30.reduce((a, b) => a + b, 0) / window30.length : 0;
    S.stats.bestIncome = Math.max(S.stats.bestIncome || 0, income);

    // events from the simulation
    const byId = new Map(S.machines.map((m) => [m.id, m]));
    for (const ev of G.events.splice(0)) {
      if (ev.type === 'cash') { const m = byId.get(ev.machine); if (m) G.render.spawnFloater(m, '+' + G.money(ev.amount, 0), '#7dff9b'); }
      if (ev.type === 'fail') G.toast(`⏰ Missed a deadline for ${G.esc(G.companies[ev.job.company].name)} (−loyalty)`, 'bad');
      if (['contracts', 'build', 'stats'].includes(ui.tab)) ui.dirty = true;
      ui.inspDirty = true;
    }

    G.render.draw(S, ui, G._stats, now / 1000);
    G.ui.frame(now, income);

    saveT += dt / SPEED; tipT += dt / SPEED;
    if (saveT > 15) { saveT = 0; G.save(S); }
    if (tipT > 2) { tipT = 0; checkTips(); }
    requestAnimationFrame(frame);
  }
  window.addEventListener('beforeunload', () => { if (!G.wiping) G.save(S); });
  document.fonts && document.fonts.ready.then(() => (ui.dirty = true));
  requestAnimationFrame(frame);
})(window.G);

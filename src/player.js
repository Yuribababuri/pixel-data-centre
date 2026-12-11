// The player's character: keyboard movement, interacting with things, carrying machines and furniture,
// and the character creator.
(function (G) {
  const T = G.TILE;
  const P = (G.player = {});
  const keys = new Set();
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'); };
  let S = null;
  P.bind = function (s) { S = s; };

  window.addEventListener('keydown', (e) => {
    if (typing(e) || !S) return;
    if (!document.getElementById('modal').classList.contains('hidden')) return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat && (k === 'e' || k === 'enter')) P.interact(S);
    if (!e.repeat && (k === 'f' || k === ' ') && !G.mouse.move) P.carryToggle(S);
    if (!e.repeat && S.garden) {
      const tool = G.TOOLS.find((t) => t.key === k);
      if (tool) { S.garden.tool = tool.id; G.ui.dirty = true; G.audio && G.audio.sfx('click'); }
      if (k === 'q') { const own = G.CROPS.map((c) => c.id).filter((id) => S.garden.seeds[id]); if (own.length) { S.garden.seed = own[(own.indexOf(S.garden.seed) + 1) % own.length]; G.audio && G.audio.sfx('click'); } }
    }
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  const HW = 7; // half width of the feet hitbox
  function blocked(s, w, x, y) {
    return G.world.solidAt(s, w, x - HW, y - 6) || G.world.solidAt(s, w, x + HW, y - 6) || G.world.solidAt(s, w, x - HW, y - 1) || G.world.solidAt(s, w, x + HW, y - 1);
  }
  P.standTile = (p) => ({ x: Math.floor(p.x / T), y: Math.floor((p.y - 4) / T) });
  function frontTile(p) { const st = P.standTile(p), d = DIRS[p.dir]; return { x: st.x + d[0], y: st.y + d[1] }; }
  function carriedObj(s) {
    const c = s.player.carry;
    if (!c) return null;
    return c.t === 'm' ? s.machines.find((m) => m.id === c.id) : s.decor.find((d) => d.id === c.id);
  }
  const size = (t, o) => (t === 'm' ? G.chassisById[o.type] : G.DECOR[o.kind]);

  // place a stuck player on the nearest walkable spot (new buildings, old saves)
  P.unstick = (s) => G.world.view(s, () => unstick(s));
  function unstick(s) {
    const w = G.world.get(s), p = s.player;
    if (!blocked(s, w, p.x, p.y)) return;
    for (let r = 0; r < 30; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = (Math.floor(p.x / T) + dx) * T + T / 2, y = (Math.floor(p.y / T) + dy) * T + T - 4;
      if (!blocked(s, w, x, y)) { p.x = x; p.y = y; return; }
    }
  }


  P.keys = keys;
  P.update = (s, dt) => {
    if (G.town && G.town.active(s)) G.town.update(s, dt, keys); else G.world.view(s, () => update(s, dt));
    if (G.town) G.town.crumb(s);
  };
  // walking through a door between the garden and the inside of a cottage
  function doorways(s, w, p) {
    const E = w.cottage; if (!E || !p.moving || G.render.busy()) return;
    const st = P.standTile(p);
    const go = (where, x, y, dir) => G.render.transition(() => { p.where = where; p.x = x; p.y = y; p.dir = dir; G.ui.dirty = true; });
    if (w.mode === 'out') {
      if (p.dir === 'up' && st.x === E.door.x && st.y === E.door.y) go('in', (w.frontDoor.x + 0.5) * T, (w.H - 1) * T + 18, 'up');
      else if (E.back && p.dir === 'down' && st.x === E.back.x && st.y === E.back.y) go('in', (w.backDoor.x + 0.5) * T, T + 10, 'down');
      // out through the (open) front gate into the neighbourhood
      else if (w.gate && p.dir === 'down' && Math.abs(p.x - (w.gate.x + 0.5) * T) < 14 && p.y > w.gate.y * T - 6 && G.town && G.town.has(w) && !p.carry) G.town.leaveGarden(s);
    } else {
      if (p.dir === 'down' && w.frontDoor && st.x === w.frontDoor.x && st.y === w.H - 1 && p.y > (w.H - 1) * T + 22) go('out', (E.door.x + 0.5) * T, (E.y1 + 2) * T - 2, 'down');
      else if (E.back && p.dir === 'up' && st.x === w.backDoor.x && st.y === 0 && p.y < 16) go('out', (E.back.x + 0.5) * T, E.y0 * T - 4, 'up');
    }
  }
  function update(s, dt) {
    const p = s.player, w = G.world.get(s), ui = G.ui;
    if (G.render.busy && G.render.busy()) { p.moving = false; return; }
    let dx = 0, dy = 0;
    if (keys.has('w') || keys.has('arrowup')) dy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dy += 1;
    if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
    if (keys.has('d') || keys.has('arrowright')) dx += 1;
    p.moving = !!(dx || dy);
    // sprint: 1.5x speed for a few seconds, then you need a breather (the bar above your head)
    if (p.stamina == null) p.stamina = 1;
    if (p.stamina <= 0) p.tired = true;
    if (p.tired && p.stamina >= 0.35) p.tired = false;
    p.running = keys.has('shift') && p.moving && !p.tired;
    if (p.running) { p.stamina = Math.max(0, p.stamina - dt / 4); p.restT = 0; }
    else { p.restT = (p.restT || 0) + dt; if (p.restT > 0.6) p.stamina = Math.min(1, p.stamina + dt / (p.moving ? 6 : 3.5)); }
    if (p.moving) {
      if (Math.abs(dx) > Math.abs(dy) || (dx && dy && (p.dir === 'left' || p.dir === 'right'))) p.dir = dx > 0 ? 'right' : 'left';
      else p.dir = dy > 0 ? 'down' : 'up';
      if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
      let sp = (p.running ? 150 : 100) * dt;
      // pushing through a bush in the garden: half speed
      if (w.mode === 'out' && G.garden && G.garden.bushAt && G.garden.bushAt(w, P.standTile(p).x, P.standTile(p).y)) { sp *= 0.5; p.inBush = true; } else p.inBush = false;
      // wading through snow: the deeper it is the slower you go (trodden tracks are easier)
      const st0 = P.standTile(p), snowy = w.mode === 'out' && s.outdoor && s.outdoor.snowCm > 0.5 && G.world.inYard(w, st0.x, st0.y);
      p.snowCm = snowy ? G.garden.snowDepth(s, st0.x, st0.y) : 0;
      if (snowy) sp *= G.garden.snowSlow(p.snowCm);
      const ox = p.x, oy = p.y, nx = p.x + dx * sp, ny = p.y + dy * sp;
      if (!blocked(s, w, nx, p.y)) p.x = nx;
      else if (dx) { // slide around corners
        for (const nudge of [-6, 6]) if (!dy && !blocked(s, w, nx, p.y + nudge * dt * 8)) { p.y += nudge * dt * 8; break; }
      }
      if (!blocked(s, w, p.x, ny)) p.y = ny;
      else if (dy) { for (const nudge of [-6, 6]) if (!dx && !blocked(s, w, p.x + nudge * dt * 8, ny)) { p.x += nudge * dt * 8; break; } }
      p.walkD = ((p.walkD || 0) + Math.hypot(p.x - ox, p.y - oy)) % 1e6;
      if (snowy) G.garden.trample(s, st0.x, st0.y, Math.hypot(p.x - ox, p.y - oy));
    } else { const st1 = P.standTile(p); p.snowCm = w.mode === 'out' && s.outdoor && s.outdoor.snowCm > 0.5 && G.world.inYard(w, st1.x, st1.y) ? G.garden.snowDepth(s, st1.x, st1.y) : 0; }
    doorways(s, w, p);
    // what is in front of us
    const f = frontTile(p);
    // aim at what's just in front of your feet (objects can sit on half tiles)
    const dd = DIRS[p.dir], ax = p.x / T + dd[0] * 0.6, ay = (p.y - 4) / T + dd[1] * 0.6;
    ui.target = p.carry ? null : G.world.objectAt(s, ax - 0.25, ay - 0.25, null, 0.5, 0.5) || G.world.objectAt(s, f.x, f.y);
    ui.pettarget = !p.carry && !ui.target ? G.pets.at(s, p.x + dd[0] * 20, p.y - 6 + dd[1] * 16) : null;
    ui.bottarget = !p.carry && !ui.target && !ui.pettarget && G.bot ? G.bot.at(s, p.x + dd[0] * 20, p.y - 6 + dd[1] * 16) : null;
    ui.gtarget = !p.carry && !ui.target && !ui.pettarget && !ui.bottarget && G.garden ? G.garden.targetAt(s, f.x, f.y) : null;
    if (G.garden) G.garden.mowUnder(s);
    if (p.carry && p.carry.t === 'shed') {
      // placing a new shed: the door ends up facing you
      const sh = G.SHEDS.find((q) => q.id === p.carry.id);
      let x = f.x - (sh.w >> 1), y = f.y;
      if (p.dir === 'up') y = f.y - sh.h + 1;
      if (p.dir === 'left') { x = f.x - sh.w + 1; y = f.y - (sh.h >> 1); }
      if (p.dir === 'right') { x = f.x; y = f.y - (sh.h >> 1); }
      ui.ghost = { x, y, w: sh.w, h: sh.h, ok: G.garden.canPlaceShed(s, sh, x, y), shed: true };
    } else if (p.carry) {
      const o = carriedObj(s);
      if (!o) { p.carry = null; ui.ghost = null; return; }
      const z = size(p.carry.t, o);
      // placement snaps to a quarter-tile grid (G.SNAP steps per tile), just in front of your feet
      const sx = p.x / T, sy = (p.y - 4) / T, gap = 0.3, N = G.SNAP;
      const hr = (v) => Math.round(v * N) / N, hf = (v) => Math.floor(v * N + 1e-6) / N, hc = (v) => Math.ceil(v * N - 1e-6) / N;
      let x, y;
      if (p.dir === 'down') { x = hr(sx - z.w / 2); y = hc(sy + gap); }
      else if (p.dir === 'up') { x = hr(sx - z.w / 2); y = hf(sy - gap) - z.h; }
      else if (p.dir === 'right') { x = hc(sx + gap); y = hr(sy - z.h / 2); }
      else { x = hf(sx - gap) - z.w; y = hr(sy - z.h / 2); }
      const fx0 = (p.x - HW) / T, fx1 = (p.x + HW) / T, fy0 = (p.y - 6) / T, fy1 = (p.y - 1) / T;
      const hitsMe = fx0 < x + z.w && fx1 > x && fy0 < y + z.h && fy1 > y;
      ui.ghost = { x, y, w: z.w, h: z.h, ok: !hitsMe && G.world.canPlace(s, z.w, z.h, x, y, o), fine: true };
    } else if (!G.mouse.move) ui.ghost = null;
  }


  P.interact = function (s) {
    if (G.town && G.town.active(s)) { if (G.town.interact(s)) G.ui.dirty = true; return; }
    const t = G.ui.target;
    if (s.player.carry) { P.carryToggle(s); return; }
    if (!t && G.ui.pettarget) { G.pets.pet(s, G.ui.pettarget); G.ui.dirty = true; return; }
    if (!t && G.ui.bottarget) { G.bot.interact(s); G.ui.dirty = true; return; }
    if (!t) { if (G.ui.gtarget && G.ui.gtarget.act !== 'look') { G.garden.act(s, G.ui.gtarget); G.ui.dirty = true; } return; }
    if (t.t === 'd' && G.coolerById && G.coolerById[t.o.kind]) {
      const now = performance.now();
      if (t.o._arm && now - t.o._arm < 2500) { const v = G.heat.sellCooler(s, t.o); G.audio.sfx('cash'); G.toast(`Sold the ${G.DECOR[t.o.kind].name} for ${G.money(v)}.`); G.ui.dirty = true; return; }
      t.o._arm = now; G.render.say(s, 'Press E again to sell it.'); return;
    }
    if (t.t === 'd' && G.pets.useDecor(s, t.o)) { G.ui.dirty = true; return; }
    if (t.t === 'd' && G.garden && G.garden.useDecor(s, t.o)) { G.ui.dirty = true; return; }
    if (t.t === 'm') { G.ui.selected = t.o.id; G.ui.picker = null; G.ui.inspDirty = true; return; }
    const D = G.DECOR[t.o.kind];
    if (t.o.kind === 'wardrobe') { P.openCreator(s, false, 'top'); return; }
    G.render.say(s, D.say[Math.floor(Math.random() * D.say.length)]);
  };

  P.carryToggle = function (s) {
    if (G.town && G.town.active(s)) return;
    const p = s.player, ui = G.ui;
    if (p.carry && p.carry.t === 'shed') {
      const g = ui.ghost;
      if (!g || !g.ok || !G.garden.placeShed(s, g.x, g.y)) { G.audio.sfx('bad'); G.toast('A shed can go anywhere on the lawn, but not on a path, a vegetable bed, bins or garden furniture, or right by a door or gate.', 'bad'); return; }
      G.audio.sfx('unlock'); ui.ghost = null; ui.dirty = true; G.world.get(s).staticCanvas = null;
      G.toast('🛖 Shed built! Machines inside count towards your power circuit, and cold weather cools them for free.', 'good');
      return;
    }
    if (p.carry) {
      const g = ui.ghost, o = carriedObj(s);
      if (!g || !o) return;
      if (!g.ok) { G.audio.sfx('bad'); G.toast("Can't put it down there. Find a clear floor spot (not in a doorway).", 'bad'); return; }
      G.audio.sfx('place');
      o.x = g.x; o.y = g.y; o.carried = false; p.carry = null; ui.ghost = null;
      if (o.type) { ui.selected = o.id; ui.inspDirty = true; }
      ui.dirty = true;
      return;
    }
    const t = ui.target;
    if (!t) return;
    t.o.carried = true;
    G.audio.sfx('pickup');
    p.carry = { t: t.t, id: t.o.id, from: { x: t.o.x, y: t.o.y } };
    if (t.t === 'm' && ui.selected === t.o.id) { ui.selected = null; ui.inspDirty = true; }
    ui.dirty = true;
  };

  // ---------------------------------------------------------------- character creator
  let previewTimer = null, previewDir = 0;
  function drawPreview(s) {
    const c = document.getElementById('ccPreview');
    if (!c) { clearInterval(previewTimer); previewTimer = null; return; }
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = '#3b2f55'; x.fillRect(0, c.height - 26, c.width, 26);
    x.fillStyle = 'rgba(20,10,40,0.35)'; x.beginPath(); x.ellipse(c.width / 2, c.height - 22, 34, 9, 0, 0, Math.PI * 2); x.fill();
    const dir = ['down', 'right', 'up', 'left'][Math.floor(previewDir / 4) % 4];
    const sp = G.sprites.person(s.player.look, dir, 1 + (previewDir % 2));
    x.drawImage(sp.cv, c.width / 2 - sp.cv.width * 2.5, c.height - 22 - sp.cv.height * 5 + 5, sp.cv.width * 5, sp.cv.height * 5);
  }
  let ccTab = 'look', saved = null;
  const TABS = [['look', 'Body'], ['face', 'Face & hair'], ['top', 'Tops'], ['bottom', 'Bottoms'], ['shoe', 'Shoes'], ['hat', 'Hats'], ['acc', 'Extras']];
  const COLKEYS = { top: [['topCol', 'Main colour'], ['topCol2', 'Pattern & trim colour']], bottom: [['bottomCol', 'Colour']], shoe: [['shoes', 'Colour']], hat: [['hatCol', 'Colour']], acc: [['accCol', 'Colour']] };
  // the part of the character each clothing thumbnail shows
  function cropFor(slot, look) {
    const l = G.sprites.personLayout(look);
    const y0 = { top: l.tTop - 3, bottom: l.hipY - 3, shoe: 28, hat: Math.max(0, l.hTop - 9), acc: l.hTop + 3 }[slot];
    return { x: 1, y: Math.max(0, y0), w: 26, h: 18 };
  }
  function drawThumbs(s) {
    for (const cv of document.querySelectorAll('canvas.thumb')) {
      const slot = cv.dataset.slot, i = +cv.dataset.i;
      const look = Object.assign({}, s.player.look, { [slot]: i });
      const sp = G.sprites.person(look, 'down', 0), cr = cropFor(slot, look);
      const x = cv.getContext('2d');
      x.imageSmoothingEnabled = false;
      x.drawImage(sp.cv, cr.x, cr.y, cr.w, cr.h, 0, 0, cr.w * 2, cr.h * 2);
    }
  }
  function unowned(s) { return G.WEAR_SLOTS.filter((k) => !G.ownsWear(s, k, s.player.look[k])); }
  P.openCreator = function (s, first, tab) {
    s.player.look = G.fixLook(s.player.look);
    G.fixWardrobe(s);
    saved = Object.assign({}, s.player.look);
    ccTab = tab || 'look';
    render(s, first);
  };
  function render(s, first) {
    const box = document.querySelector('.ccopts'), scroll = box ? box.scrollTop : 0;
    const L = s.player.look, LK = G.LOOK;
    const sw = (k, label, arr) => `<div class="ccrow"><span>${label}</span><div class="sw">${(arr || LK.colors).map((c, i) => `<button class="swatch ${L[k] === i ? 'on' : ''}" style="background:${c}" data-act="cc" data-k="${k}" data-v="${i}"></button>`).join('')}</div></div>`;
    const cyc = (k, label) => `<div class="ccrow"><span>${label}</span><div class="sw">${LK[k].map((v, i) => `<button class="btn small ${L[k] === i ? 'on' : 'ghost'}" data-act="cc" data-k="${k}" data-v="${i}">${v}</button>`).join('')}</div></div>`;
    let body = '';
    if (ccTab === 'look') body = `<div class="ccrow"><span>Name</span><input id="ccName" maxlength="16" value="${G.esc(s.player.name || '')}" placeholder="Your name"></div>
      ${cyc('gender', 'Gender')}${cyc('body', 'Body shape')}${cyc('height', 'Height')}${sw('skin', 'Skin', LK.skin)}`;
    else if (ccTab === 'face') body = `${cyc('hairStyle', 'Hair style')}${sw('hair', 'Hair colour', LK.hair)}${cyc('eyeStyle', 'Eyes')}${sw('eyes', 'Eye colour', LK.eyes)}${cyc('face', 'Cheeks')}${cyc('facial', 'Facial hair')}`;
    else {
      const slot = ccTab, list = G.WEAR[slot];
      const owned = list.filter((w, i) => G.ownsWear(s, slot, i)).length;
      body = COLKEYS[slot].map(([k, label]) => sw(k, label)).join('') + `<div class="ccrow"><span>${G.WEAR_NAME[slot]}: ${owned} of ${list.length} owned. Click to try on.</span></div>`;
      const groups = [];
      list.forEach((w, i) => { let g = groups.find((x) => x.cut === w.cut); if (!g) groups.push((g = { cut: w.cut, items: [] })); g.items.push(i); });
      body += groups.map((g) => `<div class="ccrow"><span>${g.cut === 'none' ? 'None' : g.cut[0].toUpperCase() + g.cut.slice(1)}</span><div class="sw">${g.items.map((i) => {
        const w = list[i], own = G.ownsWear(s, slot, i);
        return `<button class="wear ${L[slot] === i ? 'on' : ''} ${own ? '' : 'locked'}" data-act="ccwear" data-k="${slot}" data-v="${i}" title="${G.esc((w.brand ? w.brand + ' · ' : '') + w.name)}${own ? '' : ' · ' + G.money(w.price, 0)}"><canvas class="thumb" data-slot="${slot}" data-i="${i}" width="52" height="36"></canvas><i>${own ? (L[slot] === i ? '✓ wearing' : 'owned') : G.money(w.price, 0)}</i></button>`;
      }).join('')}</div></div>`).join('');
    }
    // try-on bar: items you're wearing but haven't bought yet
    const tryOn = unowned(s);
    const cost = tryOn.reduce((a, k) => a + G.WEAR[k][L[k]].price, 0);
    const bar = tryOn.length ? `<div class="tryon">👗 Trying on: ${tryOn.map((k) => { const w = G.WEAR[k][L[k]]; return `<b>${G.esc(w.brand)} ${G.esc(w.name)}</b> ${G.money(w.price, 0)}`; }).join(', ')}
      <span class="dim">They come off when you press ${first ? "Let's go" : 'Done'} unless you buy them.</span>
      ${G.btnHtml('ccbuy', `Buy for ${G.money(cost, 0)}`, s.money >= cost ? '' : 'ghost')}</div>` : '';
    G.modal(`<h2>${first ? 'Create your character' : 'Wardrobe & clothes shop'} <span class="dim small">· cash ${G.money(s.money, 0)}</span></h2>
      <div class="row wrap">${TABS.map(([k, v]) => `<button class="btn small ${ccTab === k ? 'on' : 'ghost'}" data-act="cctab" data-k="${k}">${v}</button>`).join('')}</div>
      <div class="cc"><canvas id="ccPreview" width="150" height="260"></canvas><div class="ccopts">${body}</div></div>
      ${bar}
      <div class="row end">${G.btnHtml('ccrandom', '🎲 Random', 'ghost')}${G.btnHtml('ccdone', first ? "Let's go!" : 'Done')}</div>`);
    const m = document.getElementById('modal');
    m.dataset.first = first ? '1' : '';
    const nb = document.querySelector('.ccopts'); if (nb) nb.scrollTop = scroll;
    drawPreview(s);
    drawThumbs(s);
    if (!previewTimer) previewTimer = setInterval(() => { previewDir++; drawPreview(s); }, 180);
  }
  P.onCreator = function (s, d) {
    const nameEl = document.getElementById('ccName');
    if (nameEl) s.player.name = nameEl.value.trim().slice(0, 16);
    const first = document.getElementById('modal').dataset.first === '1';
    const L = s.player.look;
    if (d.act === 'cc' || d.act === 'ccwear') L[d.k] = +d.v;
    if (d.act === 'cctab') ccTab = d.k;
    if (d.act === 'ccbuy') {
      const tryOn = unowned(s), cost = tryOn.reduce((a, k) => a + G.WEAR[k][L[k]].price, 0);
      if (s.money < cost) G.toast(`You need ${G.money(cost - s.money, 0)} more for that.`, 'bad');
      else { for (const k of tryOn) G.buyWear(s, k, L[k]); G.toast(`🛍️ Bought ${tryOn.length} item${tryOn.length > 1 ? 's' : ''}! Looking sharp.`, 'good'); saved = Object.assign({}, L); }
    }
    if (d.act === 'ccrandom') {
      const R = (n) => Math.floor(Math.random() * n);
      const keep = { gender: L.gender, body: L.body, height: L.height };
      const nl = {};
      for (const k of Object.keys(G.defaultLook())) nl[k] = R(G.lookOptions(k).length);
      for (const k of G.WEAR_SLOTS) { const own = G.WEAR[k].map((w, i) => i).filter((i) => G.ownsWear(s, k, i)); nl[k] = own[R(own.length)]; }
      if (Math.random() < 0.5) nl.hat = 0;
      if (Math.random() < 0.6 || nl.gender === 0) nl.facial = 0;
      if (nl.skin >= 7 && Math.random() < 0.8) nl.skin = R(7);
      // on the Body tab, random rolls everything; elsewhere it keeps your body
      s.player.look = G.fixLook(Object.assign(nl, ccTab === 'look' ? {} : keep));
    }
    if (d.act === 'ccdone') {
      // take off anything not bought
      for (const k of unowned(s)) L[k] = G.ownsWear(s, k, saved[k]) ? saved[k] : G.defaultLook()[k];
      document.getElementById('modal').classList.add('hidden');
      G.save(s);
      if (first && G.onCreatorDone) G.onCreatorDone();
      return;
    }
    render(s, first);
  };
})(window.G);

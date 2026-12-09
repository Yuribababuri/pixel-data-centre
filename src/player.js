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
    if (typing(e)) return;
    if (!document.getElementById('modal').classList.contains('hidden')) return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat && (k === 'e' || k === 'enter')) P.interact(S);
    if (!e.repeat && (k === 'f' || k === ' ')) P.carryToggle(S);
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
  P.unstick = function (s) {
    const w = G.world.get(s), p = s.player;
    if (!blocked(s, w, p.x, p.y)) return;
    for (let r = 0; r < 30; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = (Math.floor(p.x / T) + dx) * T + T / 2, y = (Math.floor(p.y / T) + dy) * T + T - 4;
      if (!blocked(s, w, x, y)) { p.x = x; p.y = y; return; }
    }
  };

  P.update = function (s, dt) {
    const p = s.player, w = G.world.get(s), ui = G.ui;
    let dx = 0, dy = 0;
    if (keys.has('w') || keys.has('arrowup')) dy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dy += 1;
    if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
    if (keys.has('d') || keys.has('arrowright')) dx += 1;
    p.running = keys.has('shift');
    p.moving = !!(dx || dy);
    if (p.moving) {
      if (Math.abs(dx) > Math.abs(dy) || (dx && dy && (p.dir === 'left' || p.dir === 'right'))) p.dir = dx > 0 ? 'right' : 'left';
      else p.dir = dy > 0 ? 'down' : 'up';
      if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
      const sp = (p.running ? 165 : 100) * dt;
      p.stepT = (p.stepT || 0) + dt;
      if (p.stepT > (p.running ? 0.22 : 0.32)) { p.stepT = 0; G.audio.sfx('step', { vol: p.running ? 1.2 : 0.8 }); }
      const nx = p.x + dx * sp, ny = p.y + dy * sp;
      if (!blocked(s, w, nx, p.y)) p.x = nx;
      else if (dx) { // slide around corners
        for (const nudge of [-6, 6]) if (!dy && !blocked(s, w, nx, p.y + nudge * dt * 8)) { p.y += nudge * dt * 8; break; }
      }
      if (!blocked(s, w, p.x, ny)) p.y = ny;
      else if (dy) { for (const nudge of [-6, 6]) if (!dx && !blocked(s, w, p.x + nudge * dt * 8, ny)) { p.x += nudge * dt * 8; break; } }
    }
    // what is in front of us
    const f = frontTile(p);
    ui.target = p.carry ? null : G.world.objectAt(s, f.x, f.y);
    if (p.carry) {
      const o = carriedObj(s);
      if (!o) { p.carry = null; ui.ghost = null; return; }
      const z = size(p.carry.t, o);
      let x = f.x, y = f.y;
      if (p.dir === 'down' || p.dir === 'up') x -= Math.floor((z.w - 1) / 2);
      if (p.dir === 'up') y -= z.h - 1;
      if (p.dir === 'left') x -= z.w - 1;
      if (p.dir === 'left' || p.dir === 'right') y -= Math.floor((z.h - 1) / 2);
      const st = P.standTile(p);
      const hitsMe = st.x >= x && st.x < x + z.w && st.y >= y && st.y < y + z.h;
      ui.ghost = { x, y, w: z.w, h: z.h, ok: !hitsMe && G.world.canPlace(s, z.w, z.h, x, y, o) };
    } else ui.ghost = null;
  };

  P.interact = function (s) {
    const t = G.ui.target;
    if (s.player.carry) { P.carryToggle(s); return; }
    if (!t) return;
    if (t.t === 'm') { G.ui.selected = t.o.id; G.ui.picker = null; G.ui.inspDirty = true; return; }
    const D = G.DECOR[t.o.kind];
    G.render.say(s, D.say[Math.floor(Math.random() * D.say.length)]);
  };

  P.carryToggle = function (s) {
    const p = s.player, ui = G.ui;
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
    p.carry = { t: t.t, id: t.o.id };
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
  let ccTab = 'look';
  const LIM = { skin: 'skin', hair: 'hair', hairStyle: 'hairStyle', eyes: 'eyes', eyeStyle: 'eyeStyle', face: 'face', facial: 'facial', top: 'top', bottom: 'bottom', hat: 'hat', acc: 'acc' };
  const listFor = (k) => G.LOOK[LIM[k] || 'colors'];
  P.openCreator = function (s, first) {
    s.player.look = G.fixLook(s.player.look);
    const L = s.player.look, LK = G.LOOK;
    const sw = (k, label, arr) => `<div class="ccrow"><span>${label}</span><div class="sw">${(arr || LK.colors).map((c, i) => `<button class="swatch ${L[k] === i ? 'on' : ''}" style="background:${c}" data-act="cc" data-k="${k}" data-v="${i}"></button>`).join('')}</div></div>`;
    const cyc = (k, label) => `<div class="ccrow"><span>${label}</span><div class="sw">${LK[k].map((v, i) => `<button class="btn small ${L[k] === i ? 'on' : 'ghost'}" data-act="cc" data-k="${k}" data-v="${i}">${v}</button>`).join('')}</div></div>`;
    const tabs = { look: 'Look', clothes: 'Clothes', extras: 'Extras' };
    let body = '';
    if (ccTab === 'look') body = `<div class="ccrow"><span>Name</span><input id="ccName" maxlength="16" value="${G.esc(s.player.name || '')}" placeholder="Your name"></div>
      ${sw('skin', 'Skin', LK.skin)}${cyc('hairStyle', 'Hair style')}${sw('hair', 'Hair colour', LK.hair)}${cyc('eyeStyle', 'Eyes')}${sw('eyes', 'Eye colour', LK.eyes)}${cyc('face', 'Cheeks')}${cyc('facial', 'Facial hair')}`;
    if (ccTab === 'clothes') body = `${cyc('top', 'Top')}${sw('topCol', 'Top colour')}${sw('topCol2', 'Trim colour')}${cyc('bottom', 'Bottoms')}${sw('bottomCol', 'Bottoms colour')}${sw('shoes', 'Shoes')}`;
    if (ccTab === 'extras') body = `${cyc('hat', 'Hat')}${sw('hatCol', 'Hat colour')}${cyc('acc', 'Accessory')}${sw('accCol', 'Accessory colour')}`;
    G.modal(`<h2>${first ? 'Create your character' : 'Edit character'}</h2>
      <div class="row">${Object.entries(tabs).map(([k, v]) => `<button class="btn small ${ccTab === k ? 'on' : 'ghost'}" data-act="cctab" data-k="${k}">${v}</button>`).join('')}</div>
      <div class="cc"><canvas id="ccPreview" width="150" height="220"></canvas><div class="ccopts">${body}</div></div>
      <div class="row end">${G.btnHtml('ccrandom', '🎲 Random', 'ghost')}${G.btnHtml('ccdone', first ? "Let's go!" : 'Done')}</div>`);
    document.getElementById('modal').dataset.first = first ? '1' : '';
    drawPreview(s);
    if (!previewTimer) previewTimer = setInterval(() => { previewDir++; drawPreview(s); }, 180);
  };
  P.onCreator = function (s, d) {
    const nameEl = document.getElementById('ccName');
    if (nameEl) s.player.name = nameEl.value.trim().slice(0, 16);
    const first = document.getElementById('modal').dataset.first === '1';
    if (d.act === 'cc') s.player.look[d.k] = +d.v;
    if (d.act === 'cctab') ccTab = d.k;
    if (d.act === 'ccrandom') {
      const L = {};
      for (const k of Object.keys(G.defaultLook())) L[k] = Math.floor(Math.random() * listFor(k).length);
      // keep it wearable: fewer hats/facial hair, and readable trim
      if (Math.random() < 0.5) L.hat = 0;
      if (Math.random() < 0.6) L.facial = 0;
      if (L.skin === 6 && Math.random() < 0.8) L.skin = Math.floor(Math.random() * 6);
      s.player.look = G.fixLook(L);
    }
    if (d.act === 'ccdone') {
      document.getElementById('modal').classList.add('hidden');
      G.save(s);
      if (first && G.onCreatorDone) G.onCreatorDone();
      return;
    }
    P.openCreator(s, first);
  };
})(window.G);

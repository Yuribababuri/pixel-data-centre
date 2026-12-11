// Mouse controls in the world:
//  - left click a machine: open its panel (its parts). Left click a pet: pet it.
//  - right click anything: a small menu of what you can do with it (open, use, move, pet, play, feed...)
//  - drag a machine or piece of furniture, or pick "Move" from the menu: it follows the pointer on the
//    quarter-tile grid. Left click (or let go of the drag) to put it down, right click or Esc to cancel.
(function (G) {
  const M = (G.mouse = { move: null });
  const T = G.TILE;
  let S = null, cv = null, menu = null, down = null, lastPt = null;
  const size = (t, o) => (t === 'm' ? G.chassisById[o.type] : G.DECOR[o.kind]);

  function worldAt(e) { const p = G.render.toWorld(e.clientX, e.clientY); return { x: p.x / T, y: p.y / T, px: p.x, py: p.y }; }
  // what is under the pointer: a pet first (they are small and on top), then machines and furniture
  function hitAt(pt) {
    const town = G.town && G.town.active(S);
    const pet = G.pets && G.pets.at(S, pt.px, pt.py);
    if (pet) return { t: 'pet', o: pet };
    const bot = G.bot && G.bot.at(S, pt.px, pt.py);
    if (bot) return { t: 'bot', o: bot };
    if (town) return null;
    return G.world.view(S, () => G.world.objectAtPt(S, pt.x, pt.y));
  }

  // ---------------------------------------------------------------- moving with the mouse
  M.startMove = function (t, o) {
    if (S.player.carry || M.move) return;
    M.move = { t, o, ox: o.x, oy: o.y };
    o.carried = true;
    if (t === 'm' && G.ui.selected === o.id) { G.ui.selected = null; G.ui.inspDirty = true; }
    G.audio.sfx('pickup');
    if (lastPt) ghostAt(lastPt);
  };
  function ghostAt(pt) {
    const mv = M.move; if (!mv) return;
    const z = size(mv.t, mv.o), N = G.SNAP, p = S.player;
    const x = Math.round((pt.x - z.w / 2) * N) / N, y = Math.round((pt.y - z.h / 2) * N) / N;
    const fx0 = (p.x - 7) / T, fx1 = (p.x + 7) / T, fy0 = (p.y - 6) / T, fy1 = (p.y - 1) / T;
    const hitsMe = fx0 < x + z.w && fx1 > x && fy0 < y + z.h && fy1 > y;
    const ok = !hitsMe && G.world.view(S, () => G.world.canPlace(S, z.w, z.h, x, y, mv.o));
    G.ui.ghost = { x, y, w: z.w, h: z.h, ok, fine: true, mouse: true, t: mv.t, o: mv.o };
  }
  function place() {
    const mv = M.move, g = G.ui.ghost;
    if (!mv) return;
    if (!g || !g.ok) { G.audio.sfx('bad'); G.toast("Can't put it there. Find a clear floor spot (not in a doorway).", 'bad'); return false; }
    mv.o.x = g.x; mv.o.y = g.y; mv.o.carried = false;
    M.move = null; G.ui.ghost = null; G.ui.dirty = true;
    G.audio.sfx('place');
    return true;
  }
  M.cancel = function () {
    const mv = M.move; if (!mv) return false;
    mv.o.x = mv.ox; mv.o.y = mv.oy; mv.o.carried = false;
    M.move = null; G.ui.ghost = null;
    return true;
  };

  // ---------------------------------------------------------------- right-click menu
  function closeMenu() { if (menu) menu.classList.add('hidden'); }
  function openMenu(e, hit) {
    const opts = [];
    if (hit.t === 'm') {
      opts.push(['open', '🔍 See parts']);
      if (!S.player.carry) opts.push(['move', '✋ Move']);
    } else if (hit.t === 'd') {
      const D = G.DECOR[hit.o.kind];
      opts.push(['use', G.coolerById && G.coolerById[hit.o.kind] ? 'ℹ️ Info' : '👆 Use']);
      if (!S.player.carry) opts.push(['move', '✋ Move']);
      if (G.coolerById && G.coolerById[hit.o.kind]) opts.push(['sellcool', '💰 Sell']);
      opts.unshift(['', `<b>${G.esc(D.name)}</b>`]);
    } else if (hit.t === 'pet') {
      for (const [k, l] of G.pets.menu(S, hit.o)) opts.push([k, l]);
    } else if (hit.t === 'bot') {
      for (const [k, l] of G.bot.menu(S)) opts.push([k, l]);
    }
    if (hit.t === 'm') opts.unshift(['', `<b>${G.esc(G.chassisById[hit.o.type].name)}</b>`]);
    if (!opts.length) return;
    menu.innerHTML = opts.map(([k, l]) => (k ? `<button data-c="${k}">${l}</button>` : `<div class="cmtitle">${l}</div>`)).join('');
    menu._hit = hit;
    menu.classList.remove('hidden');
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.min(e.clientX, innerWidth - r.width - 6) + 'px';
    menu.style.top = Math.min(e.clientY, innerHeight - r.height - 6) + 'px';
  }
  function onMenu(e) {
    const b = e.target.closest('[data-c]'); if (!b) return;
    const hit = menu._hit, c = b.dataset.c;
    closeMenu();
    if (c === 'open') { G.ui.selected = hit.o.id; G.ui.picker = null; G.ui.inspDirty = true; }
    else if (c === 'move') M.startMove(hit.t, hit.o);
    else if (c === 'use') { const keep = G.ui.target; G.ui.target = hit; G.player.interact(S); G.ui.target = keep; }
    else if (c === 'sellcool') { const v = G.heat.sellCooler(S, hit.o); G.audio.sfx('cash'); G.toast(`Sold the ${G.DECOR[hit.o.kind].name} for ${G.money(v)}.`); }
    else if (hit.t === 'pet') G.pets.action(S, hit.o, c);
    else if (hit.t === 'bot') G.bot.action(S, c);
    G.ui.dirty = true;
  }

  // ---------------------------------------------------------------- wiring
  M.bind = function (s, canvas) {
    S = s; cv = canvas;
    menu = document.createElement('div'); menu.id = 'ctxmenu'; menu.className = 'hidden';
    document.body.appendChild(menu);
    menu.addEventListener('click', onMenu);
    menu.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerdown', (e) => { if (menu && !menu.contains(e.target)) closeMenu(); }, true);
    cv.addEventListener('contextmenu', (e) => e.preventDefault());

    cv.addEventListener('pointerdown', (e) => {
      const pt = worldAt(e); lastPt = pt;
      if (e.button === 2) {
        if (M.move) { M.cancel(); return; }
        if (S.player.carry) { G.ui.cancelCarry(); return; }
        const hit = hitAt(pt);
        if (hit) openMenu(e, hit);
        return;
      }
      if (e.button !== 0) return;
      if (M.move) { place(); return; }
      const hit = hitAt(pt);
      // out in the neighbourhood or the park: hold the left button to wind up a throw, let go to throw
      if (G.town && G.town.active(S)) {
        if (hit && hit.t === 'pet' && !G.town.hasBall()) { G.pets.action(S, hit.o, 'pet'); return; }
        if (G.town.chargeStart(S)) down = { town: true };
        return;
      }
      down = { x: e.clientX, y: e.clientY, hit, dragging: false };
      if (hit && hit.t === 'pet') { G.pets.action(S, hit.o, 'pet'); down = null; return; }
      if (hit && hit.t === 'bot') { G.bot.action(S, 'pat'); down = null; return; }
      if (hit && hit.t === 'm') { G.ui.selected = hit.o.id; G.ui.picker = null; }
      else { G.ui.selected = null; G.ui.picker = null; }
      G.ui.inspDirty = true;
    });
    window.addEventListener('pointermove', (e) => {
      if (!cv) return;
      const pt = worldAt(e); lastPt = pt;
      // press on something and drag: pick it up and carry it with the pointer
      if (down && !down.dragging && down.hit && (down.hit.t === 'm' || down.hit.t === 'd') && !S.player.carry && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) {
        down.dragging = true; M.startMove(down.hit.t, down.hit.o);
      }
      if (M.move) ghostAt(pt);
      // hover cursor
      if (e.target === cv) cv.style.cursor = M.move ? 'grabbing' : hitAt(pt) ? 'pointer' : '';
    });
    // a right click while the left button is still held (mid-drag) arrives as a mouse event, not a pointerdown
    cv.addEventListener('mousedown', (e) => { if (e.button === 2 && M.move && down && down.dragging) { M.cancel(); down = null; } });
    window.addEventListener('pointerup', (e) => {
      if (down && down.town) { const pt = worldAt(e); G.town.chargeEnd(S, pt.px, pt.py); down = null; return; }
      if (down && down.dragging && M.move) { if (!place()) M.cancel(); }
      down = null;
    });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (M.cancel()) e.stopImmediatePropagation(); closeMenu(); } }, true);
  };
  // the ghost is recomputed every frame so it stays right while the camera scrolls
  M.frame = function () { if (M.move && lastPt && cv) { const sp = M._client; if (sp) { const p = G.render.toWorld(sp.x, sp.y); lastPt = { x: p.x / T, y: p.y / T, px: p.x, py: p.y }; } ghostAt(lastPt); } };
  window.addEventListener('pointermove', (e) => { M._client = { x: e.clientX, y: e.clientY }; });
})(window.G);

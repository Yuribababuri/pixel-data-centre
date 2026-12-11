// The garden: a walkable yard around every building with farm plots, a lawn to mow, sheds you can build
// (for more PCs), and things to do that depend on the real weather (rain fills the water butt and waters
// the crops, wind blows leaves about, snow lets you build snowmen, frost hurts tender plants...).
(function (G) {
  const T = G.TILE;
  const GD = (G.garden = {});
  const key = (x, y) => x + ',' + y;

  // ---------------------------------------------------------------- data
  // time = real seconds to grow (watered, daytime, nothing special going on)
  G.CROPS = [
    { id: 'radish', name: 'Radish', icon: '🌱', seed: 5, time: 180, sell: 14, hardy: true, col: '#ff5d73', note: 'Quick and hardy, shrugs off frost' },
    { id: 'lettuce', name: 'Lettuce', icon: '🥬', seed: 8, time: 300, sell: 25, hardy: true, rainy: true, col: '#8fd65a', note: 'Loves rain' },
    { id: 'carrot', name: 'Carrot', icon: '🥕', seed: 12, time: 480, sell: 40, hardy: true, col: '#ff9f43', note: 'Hardy, fine in the cold' },
    { id: 'tomato', name: 'Tomato', icon: '🍅', seed: 20, time: 720, sell: 75, sunny: true, tall: true, col: '#ff4d4d', note: 'Loves sunshine, hates frost' },
    { id: 'strawberry', name: 'Strawberry', icon: '🍓', seed: 30, time: 720, sell: 95, regrow: true, col: '#e63946', note: 'Grows back after picking' },
    { id: 'chilli', name: 'Chilli', icon: '🌶️', seed: 40, time: 1080, sell: 150, sunny: true, hot: true, col: '#d62828', note: 'Grows fastest on hot days' },
    { id: 'sunflower', name: 'Sunflower', icon: '🌻', seed: 25, time: 1200, sell: 90, sunny: true, tall: true, col: '#ffd166', note: 'Tall and cheerful, loves sun' },
    { id: 'pumpkin', name: 'Pumpkin', icon: '🎃', seed: 60, time: 1800, sell: 260, rainy: true, col: '#f77f00', note: 'Slow, big payout, likes rain' },
  ];
  G.cropById = Object.fromEntries(G.CROPS.map((c) => [c.id, c]));
  G.SHEDS = [
    { id: 'small', name: 'Garden shed', w: 5, h: 4, slots: 6, price: 2500, icon: '🛖', desc: 'Room for a few PCs or a rack. Outside air keeps it cool on cold days.' },
    { id: 'big', name: 'Workshop shed', w: 7, h: 5, slots: 14, price: 60000, icon: '🏚️', desc: 'A proper outbuilding: lots of space for machines and storage.' },
  ];
  G.TOOLS = [
    { id: 'hands', name: 'Hands', icon: '✋', key: '1', desc: 'Plant, harvest, pull weeds, rake leaves, build snowmen' },
    { id: 'hoe', name: 'Hoe', icon: '⛏️', key: '2', desc: 'Dig the lawn to start a bed or make one bigger; dig a bit of bed to turn it back into lawn' },
    { id: 'can', name: 'Watering can', icon: '💧', key: '3', desc: 'Water crops. Refill at the water butt (free, filled by rain) or the tap' },
    { id: 'mower', name: 'Mower', icon: '🌀', key: '4', desc: 'Walk over long grass to mow it. A tidy lawn gives a small pay bonus' },
  ];
  const CAN_MAX = 12, MAX_PLOTS = 40, MAX_SHEDS = 4;
  GD.mult = (s) => Math.pow(6, s.maxTier || 0); // garden prices grow with your empire
  GD.shedPrice = (s, sh) => sh.price * Math.pow(8, s.maxTier || 0);

  // the row just in front of the house, and the house's back wall (a cottage sits in its own plot)
  const HF = (w) => (w.cottage ? w.cottage.y1 + 1 : w.H);
  const HB = (w) => (w.cottage ? w.cottage.y0 : 0);
  const inHouse = (w, x, y) => (w.cottage ? x >= w.cottage.x0 && x <= w.cottage.x1 && y >= w.cottage.y0 && y <= w.cottage.y1 : false) || (x >= 0 && y >= 0 && x < w.W && y < w.H);
  // ---------------------------------------------------------------- the yard layout (from the building seed)
  GD.yard = function (w) {
    if (w.yardSolid) return;
    const r = G.rng(w.seed ^ 0x7a5d);
    const S = w.site, L = -S.l, R = w.W + S.r - 1, Tp = -S.t, B = w.H + S.b - 1; // fence lines
    const fd = w.frontDoor || { x: w.W >> 1, y: w.H - 1 }, hf = HF(w), hb = HB(w);
    w.path = new Set();
    // the front path wanders a little on its way from the door to the gate (never more than a tile off)
    const pr = G.rng(w.seed ^ 0x9a7);
    w.pathStyle = S.garden ? G.pick(pr, ['stones', 'gravel', 'brick', 'flags', 'bark', 'cobble']) : 'paving';
    let px = fd.x;
    for (let y = hf; y < B; y++) {
      w.path.add(key(px, y));
      if (!S.garden || y < hf + 1 || y >= B - 2) { if (px !== fd.x) { px += Math.sign(fd.x - px); w.path.add(key(px, y)); } continue; }
      if (pr() < 0.35) { const nx = Math.max(fd.x - 1, Math.min(fd.x + 1, px + (pr() < 0.5 ? -1 : 1))); if (nx !== px && nx > L && nx < R) { px = nx; w.path.add(key(px, y)); } }
    }
    for (let x = fd.x - 1; x <= fd.x + 1; x++) if (x > L && x < R) w.path.add(key(x, hf)); // doorstep
    w.gate = { x: fd.x, y: B };
    w.backGate = null;
    // a cottage's back door is further forward than the big house's back wall: the path runs up to it
    const backTo = hb;
    if (w.backDoor) { for (let y = Tp + 1; y < backTo; y++) w.path.add(key(w.backDoor.x, y)); w.path.add(key(w.backDoor.x - 1, backTo - 1)); w.path.add(key(w.backDoor.x + 1, backTo - 1)); w.backGate = { x: w.backDoor.x, y: Tp }; }
    w.yardSolid = new Set();
    w.bushes = new Set(); // bushes count as taken for planting, but you can push through them (at half speed)
    w.yardTrees = [];
    const leafy = w.scene !== 'moon' && w.scene !== 'city' && w.scene !== 'arctic';
    const free = (x, y) => x > L && x < R && y > Tp && y < B && !inHouse(w, x, y) && !w.path.has(key(x, y)) && !w.yardSolid.has(key(x, y)) && !(w.out && w.out.plots && w.out.plots[key(x, y)]) && !G.world.shedAt(w, x, y) && !GD.shedApproach(w, x, y);
    // keep canopies clear of the paths: trees need a wider berth than bushes
    const nearPath = (x, y, kind) => { const big = kind === 'tree' || kind === 'pine'; for (let dy = big ? -3 : -1; dy <= 1; dy++) for (let dx = big ? -2 : -1; dx <= (big ? 2 : 1); dx++) if (w.path.has(key(x + dx, y + dy))) return true; return false; };
    const addTree = (x, y, kind, sz) => { if (!free(x, y) || nearPath(x, y, kind)) return false; w.yardTrees.push({ x, y, kind, s: sz || 0.85 + r() * 0.35, ph: r() * 6 }); w.yardSolid.add(key(x, y)); if (kind === 'bush') w.bushes.add(key(x, y)); return true; };
    const treeKind = () => (!leafy ? (w.scene === 'moon' ? 'rock' : w.scene === 'arctic' ? 'pine' : 'planter') : r() < 0.55 ? (w.scene === 'mountain' ? 'pine' : 'tree') : 'bush');
    if (S.garden) {
      // trees and bushes along the fences; the side by the woods gets a proper thicket
      const n = w.cottage ? (S.kind === 'street' ? Math.floor((R - L) / 3) : Math.floor((R - L + B - Tp) / 3.2)) : S.kind === 'street' ? Math.floor(w.W / 3) : Math.floor((w.W + w.H) / 2.2);
      for (let i = 0; i < n * 3 && w.yardTrees.length < n; i++) {
        const sides = S.kind === 'street' ? [0] : [0, 1, 2, 3];
        const side = G.pick(r, sides), d = 1 + Math.floor(r() * 2);
        let x, y;
        if (side === 0) { x = L + 1 + Math.floor(r() * (R - L - 1)); y = Tp + d; }
        else if (side === 1) { x = L + 1 + Math.floor(r() * (R - L - 1)); y = B - d; }
        else if (side === 2) { x = L + d; y = Tp + 1 + Math.floor(r() * (B - Tp - 1)); }
        else { x = R - d; y = Tp + 1 + Math.floor(r() * (B - Tp - 1)); }
        if (Math.abs(x - fd.x) <= 2 && y > hf - 1) continue;
        if (w.backDoor && Math.abs(x - w.backDoor.x) <= 1 && y < hb) continue;
        if (w.yardTrees.some((t) => Math.abs(t.x - x) < 2 && Math.abs(t.y - y) < 2)) continue;
        addTree(x, y, treeKind());
      }
      for (const f of S.forest || []) {
        for (let i = 0; i < 40; i++) {
          let x, y;
          if (f === 'l') { x = L + 1 + Math.floor(r() * 3); y = Tp + 1 + Math.floor(r() * (B - Tp - 1)); }
          else if (f === 'r') { x = R - 1 - Math.floor(r() * 3); y = Tp + 1 + Math.floor(r() * (B - Tp - 1)); }
          else { x = L + 1 + Math.floor(r() * (R - L - 1)); y = Tp + 1 + Math.floor(r() * 3); }
          if (Math.abs(x - fd.x) <= 2 && y > hf - 1) continue;
          if (w.backDoor && Math.abs(x - w.backDoor.x) <= 1 && y < hb) continue;
          if (w.yardTrees.some((t) => Math.abs(t.x - x) + Math.abs(t.y - y) < 2)) continue;
          addTree(x, y, r() < 0.3 ? 'bush' : w.scene === 'mountain' || r() < 0.35 ? 'pine' : 'tree', 0.95 + r() * 0.4);
        }
      }
    } else if (w.theme === 'office') {
      // trees in planters along the front, like a business park
      for (let x = L + 2; x < R - 1; x += 4) if (Math.abs(x - fd.x) > 2) addTree(x, B - 1, w.scene === 'arctic' ? 'pine' : 'pittree', 1);
    }
    // trees and bushes you had replanted (to make room for a shed)
    for (const t of (w.out && w.out.planted) || []) if (free(t.x, t.y)) { w.yardTrees.push(Object.assign({}, t)); w.yardSolid.add(key(t.x, t.y)); if (t.kind === 'bush') w.bushes.add(key(t.x, t.y)); }
    // flower borders along the front of a house
    w.flowers = [];
    const fx0 = w.cottage ? w.cottage.x0 : 0, fx1 = w.cottage ? w.cottage.x1 + 1 : w.W;
    if (S.garden && leafy) for (let x = fx0; x < fx1; x++) if (Math.abs(x - fd.x) > 1 && r() < 0.8) w.flowers.push({ x, y: hf, c: G.pick(r, ['#ff7b9c', '#ffd166', '#9b7bff', '#f4f4f8', '#ff9f43', '#6cc3ff']) });
    // things that belong outside this kind of building (bins, dumpsters, chillers...)
    if (G.EXT) G.EXT.yardProps(w, (x, y, kind) => {
      if (!free(x, y)) return false;
      if (w.yardTrees.some((t) => Math.abs(t.x - x) + Math.abs(t.y - y) < 2)) return false;
      w.yardTrees.push({ x, y, kind, s: 1, ph: 0, prop: true });
      w.yardSolid.add(key(x, y));
      return true;
    });
  };

  // where the vegetable beds go: either side of the garden path (front garden, or back garden on a street)
  function bedSpots(w) {
    const out = [];
    if (w.backDoor) { const bx = w.backDoor.x; for (const x0 of [bx - 5, bx + 3]) for (let y = HB(w) - 6; y < HB(w) - 4; y++) for (let x = x0; x < x0 + 3; x++) out.push([x, y]); }
    else { const fd = w.frontDoor || { x: w.W >> 1 }; for (const x0 of [fd.x - 5, fd.x + 3]) for (let y = HF(w) + 2; y < HF(w) + 4; y++) for (let x = x0; x < x0 + 3; x++) out.push([x, y]); }
    return out;
  }
  // a fresh garden for a building (and for older saves)
  GD.ensure = function (s) {
    if (G.world.get(s).cottage) G.world.clearDoorways(s);
    if (!s.garden) s.garden = { seeds: { radish: 6, lettuce: 3 }, basket: {}, can: CAN_MAX, tool: 'hands', seed: 'radish', compost: 0, leafBag: 0, harvested: 0 };
    if (s.outdoor) { migrate(s); GD.fixSite(s); return; }
    const w = G.world.get(s);
    s.outdoor = { plots: {}, sheds: [], lawnClock: 0.4, mowed: {}, leaves: [], leafN: {}, snow: 0, snowCm: 0, packed: {}, frost: 0, butt: 0.5, puddles: 0, sep: true };
    w.out = s.outdoor;
    GD.yard(w);
    const fd = w.frontDoor || { x: w.W >> 1, y: w.H - 1 };
    const back = w.backDoor;
    if (w.site.garden) for (const [x, y] of bedSpots(w)) if (G.world.tile(w, x, y) === G.TILES.GRASS && !w.path.has(key(x, y))) s.outdoor.plots[key(x, y)] = { crop: null, g: 0, water: 0.3, hp: 1, weeds: 0 };
    const put = (kind, x, y) => {
      const D = G.DECOR[kind];
      for (let r = 0; r < 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const o = { id: G.uid(), kind, x: x + dx, y: y + dy };
        if (G.world.canPlace(s, D.w, D.h, o.x, o.y, o)) { s.decor.push(o); return; }
      }
    };
    const B = w.H + w.site.b - 1;
    if (!w.site.garden) { put('lamppost', fd.x - 2, B - 2); return; }
    if (back) {
      const hb = HB(w);
      put('waterbutt', back.x + 2, hb - 1); put('tap', back.x - 2, hb - 1); put('compost', back.x - 6, hb - 8);
      put('bench', back.x + 4, hb - 8); put('mailbox', fd.x + 1, HF(w) + 1);
      if (w.scene !== 'moon') { put('birdbath', back.x + 6, hb - 3); put('gnome', back.x - 6, hb - 3); }
      return;
    }
    const hf = HF(w);
    put('waterbutt', fd.x + 2, hf);
    put('tap', fd.x - 2, hf);
    put('compost', fd.x - 6, hf + 5);
    put('lamppost', fd.x - 1, B - 2);
    put('mailbox', fd.x + 1, B - 1);
    if (w.scene !== 'moon') { put('bench', fd.x + 4, hf + 5); put('birdbath', fd.x + 7, hf + 2); put('gnome', fd.x - 7, hf + 2); }
  };

  // saves from before the garden became its own space: a house's garden used to wrap round the full-size
  // footprint. Move everything outside so the front garden stays in front of the cottage and the back
  // garden behind it (then fixSite tidies up anything that no longer fits).
  function migrate(s) {
    const o = s.outdoor; if (o.sep) return;
    o.sep = true;
    const w = G.world.get(s), E = w.cottage; if (!E) return;
    const dF = E.y0 - (w.H - E.h), dB = E.y0;
    const fp = (x, y) => x >= 0 && y >= 0 && x < w.W && y < w.H;
    const my = (y) => (y < 0 ? y + dB : y + dF);
    const rekey = (obj) => { const n = {}; for (const k in obj) { const [x, y] = k.split(',').map(Number); n[fp(x, y) ? k : key(x, my(y))] = obj[k]; } return n; };
    o.plots = rekey(o.plots); o.mowed = rekey(o.mowed || {});
    o.leaves = (o.leaves || []).map((k) => { const [x, y] = k.split(',').map(Number); return fp(x, y) ? k : key(x, my(y)); });
    for (const sh of o.sheds || []) sh.y = my(sh.y);
    for (const q of s.machines.concat(s.decor)) if (q.x != null && !fp(Math.floor(q.x), Math.floor(q.y))) q.y = my(Math.floor(q.y)) + (q.y - Math.floor(q.y));
    const p = s.player;
    if (p.where === 'out' || !fp(Math.floor(p.x / T), Math.floor((p.y - 4) / T))) { p.where = 'out'; p.x = (E.door.x + 0.5) * T; p.y = (E.y1 + 2) * T - 2; }
    w.yardSolid = null; GD.yard(w);
  }
  // older saves: the plot around the building may have changed shape. Move sheds, beds and garden things
  // that ended up outside it (or onto a path), and give back seeds for beds a non-house can't keep.
  GD.fixSite = function (s) {
    const w = G.world.get(s), o = s.outdoor;
    if (!o || w._fixed === o) return;
    w._fixed = o;
    const ok = (x, y) => G.world.tile(w, x, y) === G.TILES.GRASS && !w.path.has(key(x, y));
    // sheds first (machines inside move with them)
    for (const sh of o.sheds.slice()) {
      let bad = false;
      for (let yy = sh.y - 1; yy <= sh.y + sh.h && !bad; yy++) for (let xx = sh.x - 1; xx <= sh.x + sh.w && !bad; xx++) if (!G.world.inYard(w, xx, yy) || w.yardSolid.has(key(xx, yy)) || (w.path.has(key(xx, yy)) && xx >= sh.x && yy >= sh.y && xx < sh.x + sh.w && yy < sh.y + sh.h)) bad = true;
      if (!bad) continue;
      o.sheds.splice(o.sheds.indexOf(sh), 1);
      const inside = (q) => q.x != null && q.x >= sh.x && q.y >= sh.y && q.x < sh.x + sh.w && q.y < sh.y + sh.h;
      const movers = s.machines.filter((m) => !m.rack && inside(m)).concat(s.decor.filter(inside));
      let spot = null;
      const S = w.site;
      for (let y = -S.t + 1; y < w.H + S.b - 1 && !spot; y++) for (let x = -S.l + 1; x < w.W + S.r - 1 && !spot; x++) {
        let fine = true;
        for (let yy = y - 1; yy <= y + sh.h && fine; yy++) for (let xx = x - 1; xx <= x + sh.w && fine; xx++) {
          const inner = xx >= x && yy >= y && xx < x + sh.w && yy < y + sh.h;
          if (G.world.tile(w, xx, yy) !== G.TILES.GRASS) fine = false;
          else if (inner && (o.plots[key(xx, yy)] || w.path.has(key(xx, yy)) || G.world.objectAt(s, xx, yy, null))) fine = false;
        }
        if (fine) spot = { x, y };
      }
      if (spot) { const dx = spot.x - sh.x, dy = spot.y - sh.y; sh.x = spot.x; sh.y = spot.y; for (const q of movers) { q.x += dx; q.y += dy; } o.sheds.push(sh); }
      else { o.sheds.push(sh); } // nowhere better: leave it
    }
    // beds
    const lost = [];
    for (const k in o.plots) { const [x, y] = k.split(',').map(Number); if (!w.site.garden || !ok(x, y) || G.world.objectAt(s, x, y)) { lost.push(o.plots[k]); delete o.plots[k]; } }
    if (w.site.garden) { for (const [x, y] of bedSpots(w)) { if (!lost.length) break; if (ok(x, y) && !o.plots[key(x, y)] && !G.world.objectAt(s, x, y)) o.plots[key(x, y)] = lost.shift(); } }
    for (const p of lost) if (p.crop && !p.dead) s.garden.seeds[p.crop] = (s.garden.seeds[p.crop] || 0) + 1;
    o.leaves = o.leaves.filter((k) => { const [x, y] = k.split(',').map(Number); return w.site.garden && ok(x, y) && !w.path.has(k); });
    // furniture and garden things left outside the fence
    for (const d of s.decor) {
      if (d.x == null || (s.player.carry && s.player.carry.id === d.id)) continue;
      const D = G.DECOR[d.kind];
      if (G.world.canPlace(s, D.w, D.h, d.x, d.y, d)) continue;
      const t = G.world.tile(w, d.x, d.y);
      if (t === G.TILES.FLOOR) continue; // indoors and blocked by something else: leave it
      const fd = w.frontDoor || { x: w.W >> 1, y: w.H - 1 };
      let moved = false;
      for (let r = 1; r < 14 && !moved; r++) for (let dy = -r; dy <= r && !moved; dy++) for (let dx = -r; dx <= r && !moved; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = fd.x + dx, y = HF(w) + 1 + dy;
        if (G.world.canPlace(s, D.w, D.h, x, y, d)) { d.x = x; d.y = y; moved = true; }
      }
      if (!moved) { const f = G.world.findFree(s, D.w, D.h); if (f && !D.outdoor) { d.x = f.x; d.y = f.y; } }
    }
  };

  GD.blocksPlacing = (s, w, x, y) => !!(s.outdoor && s.outdoor.plots[key(x, y)]) || (w.path && w.path.has(key(x, y))) || !!(w.bushes && w.bushes.has(key(x, y)));
  GD.bushAt = (w, x, y) => !!(w.bushes && w.bushes.has(key(x, y)));
  GD.inShed = function (s, m) { const w = G.world.get(s); return G.world.shedAt(w, m.x, m.y); };
  // sheds are not insulated: outside air helps on cold days and hurts on hot ones
  GD.shedCool = function (s, m) {
    if (!s.outdoor || !s.outdoor.sheds.length || m.x == null) return 1;
    const w = G.world.get(s);
    if (!G.world.shedAt(w, m.x, m.y)) return 1;
    const t = G.weather && G.weather.now.temp != null ? G.weather.now.temp : 15;
    return G.clamp(1.25 - (t - 5) * 0.02, 0.7, 1.5);
  };
  GD.slots = (s) => (s.outdoor ? s.outdoor.sheds.reduce((a, sh) => a + sh.slots, 0) : 0);
  // how tidy the lawn is (0..1), worth up to +3% pay
  GD.tidy = 0;
  GD.lawnLen = (s, x, y) => { const o = s.outdoor; return G.clamp(o.lawnClock - (o.mowed[key(x, y)] ?? -1), 0, 1); };

  // ---------------------------------------------------------------- weather in the garden
  function wx(s) {
    const w = G.world.get(s);
    const n = G.weather ? G.weather.now : null;
    const off = !n || !n.updated || n.error;
    const hour = (s.gameTime / 3600) % 24, day = hour >= 6 && hour < 20;
    if (w.scene === 'moon') return { type: 'clear', I: 0, temp: -20, wind: 0, day, frost: false, wet: false, moon: true };
    const type = off ? 'clear' : n.type, I = off ? 0 : n.intensity || 0;
    const temp = off ? (w.scene === 'arctic' ? -6 : 15) : n.temp;
    const wet = ['rain', 'drizzle', 'storm'].includes(type);
    return { type, I, temp, wind: off ? 0.1 : n.wind || 0, day, wet, snow: type === 'snow' || w.scene === 'arctic', frost: temp <= 0 || type === 'snow' || !!(n && n.freezing), hail: !!(n && n.hail), sunny: type === 'clear' && day };
  }
  GD.wx = wx;

  // ---------------------------------------------------------------- what lies on the ground
  // These last as long as they would outside and only go when the weather changes them: snow builds up in
  // centimetres while it snows and below freezing, and melts by degrees (rain and sunshine speed it up); frost
  // forms on cold, still, clear nights and goes when the sun gets on it, it warms up or it rains; puddles
  // fill in the rain and take hours to dry; leaves pile up and rot down slowly unless you rake them.
  const LEAF_MAX = 6;
  const leafTotal = (o) => o.leaves.reduce((a, k) => a + ((o.leafN && o.leafN[k]) || 1), 0);
  GD.LEAF_MAX = LEAF_MAX;
  GD.leafAt = (o, k) => (o.leaves.includes(k) ? (o.leafN && o.leafN[k]) || 1 : 0);
  let rotT = 0;
  GD.ground = function (s, o, W, dt) {
    const h = dt / 3600, w = G.world.get(s);
    if (o.snowCm == null) o.snowCm = (o.snow || 0) * 4;
    if (!o.packed) o.packed = {};
    if (!o.leafN) o.leafN = {};
    if (o.frost == null) o.frost = 0;
    const t = W.temp, n = G.weather ? G.weather.now : {};
    if (W.moon) { o.snowCm = 0; o.snow = 0; o.frost = 0; o.puddles = 0; return; }
    // snow: real snowfall (cm an hour) while it's snowing; settles if it's cold enough
    if (W.type === 'snow' && t <= 2.5) {
      const add = Math.max(n.snowfall || 0, 0.4 + W.I * 2.6) * h * (t > 0.5 ? 0.5 : 1);
      o.snowCm += add;
      // fresh snow fills in the trodden tracks
      if (add > 0) for (const k in o.packed) { o.packed[k] *= Math.max(0, 1 - add / 2.5); if (o.packed[k] < 0.03) delete o.packed[k]; }
    } else if (t > 0.5) {
      // melting: faster the warmer it is, in rain, and in sunshine
      let melt = 0.12 * t + (W.wet ? 0.8 * (0.3 + W.I) : 0) + (W.sunny ? 0.25 : 0);
      o.snowCm = Math.max(0, o.snowCm - melt * h);
    } else if (W.sunny && t > -4) o.snowCm = Math.max(0, o.snowCm - 0.04 * h); // a little sublimes on bright cold days
    if (w.scene === 'arctic') o.snowCm = Math.max(o.snowCm, 18);
    o.snowCm = Math.min(o.snowCm, 60);
    if (o.snowCm < 0.05 && W.type !== 'snow') { o.snowCm = 0; o.packed = {}; }
    o.snow = G.clamp(o.snowCm / 4, 0, 1); // how covered the ground is (roofs, trees and snowmen use this)
    // frost: forms below about +1°C when it's still and not raining, mostly at night and under clear skies
    const still = (W.wind || 0) < 0.35, clearSky = W.type === 'clear' || (W.type === 'cloudy' && W.I < 0.5) || W.type === 'fog';
    if (!W.wet && t != null && t <= 1 && still && (!W.day || t <= -1)) o.frost = Math.min(1, o.frost + h * (clearSky ? 0.9 : 0.35) * (1 + Math.max(0, -t) * 0.15));
    else if (n.freezing) o.frost = Math.min(1, o.frost + h * 1.5); // freezing fog or drizzle glazes everything
    else if (W.wet) o.frost = Math.max(0, o.frost - h * 3);
    else if (t > 3 || (W.day && W.sunny && t > -1)) o.frost = Math.max(0, o.frost - h * (W.sunny ? 1.6 : 0.6) * (1 + Math.max(0, t) * 0.1));
    // puddles: rain fills them; they dry in a few hours (slowly when it's cold) and freeze below zero
    if (W.wet) o.puddles = Math.min(1, o.puddles + h * W.I * 0.9);
    else o.puddles = Math.max(0, o.puddles - h * (t != null && t < 0 ? 0.01 : W.sunny ? 0.35 : t != null && t < 6 ? 0.08 : 0.18));
    // leaves: soggy in the rain, and piles slowly rot down (one layer every 18 hours or so)
    rotT += dt;
    if (rotT > 18 * 3600) { rotT = 0; for (const k of o.leaves.slice()) { const c = (o.leafN[k] || 1) - 1; if (c <= 0) { o.leaves = o.leaves.filter((q) => q !== k); delete o.leafN[k]; } else o.leafN[k] = c; } }
    // a gale blows the tops off piles and scatters them across the lawn
    if ((W.wind || 0) > 0.6 && !W.wet && o.leaves.length && Math.random() < dt * 0.02 * W.wind) {
      const k = G.pick(Math.random, o.leaves), c = o.leafN[k] || 1;
      if (c > 1) { const [x, y] = k.split(',').map(Number), dir = (n.windDir || 1), k2 = key(x + dir, y);
        if (G.world.inYard(w, x + dir, y) && G.world.tile(w, x + dir, y) === G.TILES.GRASS && !w.path.has(k2) && !o.plots[k2] && !G.world.objectAt(s, x + dir, y)) { o.leafN[k] = c - 1; if (o.leaves.includes(k2)) o.leafN[k2] = Math.min(LEAF_MAX, (o.leafN[k2] || 1) + 1); else { o.leaves.push(k2); o.leafN[k2] = 1; } } }
    }
  };
  // how deep the snow is where you're standing (cm, after any trampling), and how much it slows you
  GD.snowDepth = (s, x, y) => { const o = s.outdoor; if (!o || !o.snowCm) return 0; return o.snowCm * (1 - 0.8 * ((o.packed && o.packed[key(x, y)]) || 0)); };
  GD.snowSlow = (cm) => (cm <= 0.5 ? 1 : Math.max(0.4, 1 / (1 + cm / 14)));
  // walking packs the snow down: the paths you use most turn into firm tracks
  GD.trample = function (s, x, y, dist) {
    const o = s.outdoor; if (!o || o.snowCm < 0.5) return;
    if (!o.packed) o.packed = {};
    const k = key(x, y); o.packed[k] = Math.min(1, (o.packed[k] || 0) + (dist / T) * 0.14);
  };

  let leafT = 0, tidyT = 0;
  GD.events = [];
  GD.tick = function (s, dt, offline) {
    if (!s.outdoor || dt <= 0) return;
    const o = s.outdoor, g = s.garden, W = wx(s);
    GD.ground(s, o, W, dt);
    // rain fills the butt
    if (W.wet) o.butt = Math.min(1, o.butt + dt * (0.002 + W.I * 0.01));
    if (o.snow < 0.05) {
      const before = s.decor.length;
      s.decor = s.decor.filter((d) => d.kind !== 'snowman' || (s.player.carry && s.player.carry.id === d.id));
      if (s.decor.length < before && !offline) GD.events.push('☀️ Your snowman melted. Bye, buddy!');
    }
    // the lawn grows (faster after rain, barely in the cold)
    o.lawnClock += (dt / 5400) * (W.wet ? 2 : 1) * (W.temp < 5 ? 0.2 : 1) * (W.moon ? 0 : 1);
    // wind blows leaves into piles on the lawn
    leafT -= dt;
    // (in autumn and early winter leaves come down whatever the wind, and there are more of them)
    const SE = G.FOL ? G.FOL.season() : { litter: 0, falling: 0 }, fallN = SE.litter * 0.6 + SE.falling * 0.6;
    if ((W.wind > 0.35 || fallN > 0.15) && !W.moon && !(o.snowCm > 2) && leafT <= 0 && leafTotal(o) < 14 + Math.round(fallN * 40) && G.world.get(s).site.garden) {
      leafT = 25 / Math.max(0.2, W.wind + fallN * 1.5);
      const w = G.world.get(s);
      // most of the time the wind adds to a pile that's already there (they drift against fences and walls
      // and grow), otherwise it starts a new one
      if (o.leaves.length && Math.random() < 0.65) { const k2 = G.pick(Math.random, o.leaves); if ((o.leafN[k2] || 1) < LEAF_MAX) { o.leafN[k2] = (o.leafN[k2] || 1) + 1; leafT *= 0.6; } }
      else
      for (let k = 0; k < 20; k++) {
        const S = w.site, x = -S.l + 2 + Math.floor(Math.random() * (w.W + S.l + S.r - 4)), y = -S.t + 2 + Math.floor(Math.random() * (w.H + S.t + S.b - 4));
        if (G.world.inYard(w, x, y) && G.world.tile(w, x, y) === G.TILES.GRASS && !w.path.has(key(x, y)) && !o.plots[key(x, y)] && !G.world.objectAt(s, x, y) && !o.leaves.includes(key(x, y))) { o.leaves.push(key(x, y)); break; }
      }
    }
    // crops
    const nightF = W.day ? 1 : 0.5;
    for (const k in o.plots) {
      const p = o.plots[k];
      if (W.wet) p.water = Math.min(1, p.water + dt * (0.02 + W.I * 0.08));
      else p.water = Math.max(0, p.water - (dt / 420) * (W.sunny ? 1.3 : 1) * (W.temp > 25 ? 1.5 : 1));
      if (!p.weeds && Math.random() < dt / (W.wet ? 700 : 1500)) p.weeds = 1;
      const c = p.crop && G.cropById[p.crop];
      if (!c || p.dead) continue;
      if (W.frost && !c.hardy) { p.hp -= dt / 150; if (p.hp <= 0) { p.dead = true; if (!offline) GD.events.push(`🥶 Frost killed a ${c.name.toLowerCase()} plant.`); continue; } }
      if (W.hail && p.g >= 1 && Math.random() < dt / 300) { p.hp -= 0.4; if (p.hp <= 0) { p.dead = true; continue; } }
      if (p.g >= 1) continue;
      let rate = 1 / c.time;
      if (p.water <= 0) rate = 0;
      if (W.frost) rate *= c.hardy ? 0.3 : 0;
      if (p.weeds) rate *= 0.5;
      if (p.compost) rate *= 1.5;
      if (c.sunny && W.sunny) rate *= 1.35;
      if (c.rainy && W.wet) rate *= 1.35;
      if (c.hot && W.temp > 24) rate *= 1.4;
      if (!c.hardy && W.temp < 8) rate *= 0.5;
      p.g = Math.min(1, p.g + rate * nightF * dt);
      if (p.g >= 1 && !offline) GD.ripeNow = true;
    }
    // compost bin slowly turns leaves into compost
    if (g.leafBag >= 3 && Math.random() < dt / 30) { g.leafBag -= 3; g.compost++; }
    tidyT -= dt;
    if (tidyT <= 0) {
      tidyT = 5;
      const w = G.world.get(s);
      let n = 0, tidy = 0;
      const S = w.site; if (S.garden) for (let y = -S.t + 1; y < w.H + S.b - 1; y += 2) for (let x = -S.l + 1; x < w.W + S.r - 1; x += 2) if (G.world.tile(w, x, y) === G.TILES.GRASS) { n++; if (GD.lawnLen(s, x, y) < 0.5) tidy++; }
      GD.tidy = W.moon || !n ? 0 : tidy / n;
    }
  };

  // ---------------------------------------------------------------- what pressing E does outside
  GD.targetAt = function (s, x, y) {
    const o = s.outdoor, g = s.garden, w = G.world.get(s);
    if (!o || !G.world.inYard(w, x, y)) return null;
    const t = G.world.tile(w, x, y);
    if (t !== G.TILES.GRASS) return null;
    const k = key(x, y), p = o.plots[k], W = wx(s);
    const c = p && p.crop && G.cropById[p.crop];
    const tool = w.site.garden ? g.tool : 'hands';
    if (!w.site.garden) {
      if (o.snow > 0.3 && !G.world.objectAt(s, x, y) && !w.path.has(k)) return { act: 'snowman', x, y, label: 'Build a snowman ☃️' };
      if (W.wet && o.puddles > 0.2) return { act: 'splash', x, y, label: 'Jump in a puddle' };
      return null;
    }
    if (tool === 'hoe') {
      if (p) return { act: 'untill', x, y, label: p.crop && !p.dead ? `Fill in the plot (the ${G.cropById[p.crop].name.toLowerCase()} goes back in your seed bag)` : 'Fill in the plot (back to lawn)' };
      if (!p && !w.path.has(k) && !G.world.objectAt(s, x, y)) return { act: 'till', x, y, label: Object.keys(o.plots).some((q) => { const [a, b] = q.split(',').map(Number); return Math.abs(a - x) + Math.abs(b - y) === 1; }) ? 'Dig here to make the bed bigger' : 'Dig a new bed' };
      return null;
    }
    if (tool === 'can') {
      if (p && c && !p.dead && p.water < 0.9) return { act: 'water', x, y, label: g.can > 0 ? `Water the ${c.name.toLowerCase()}` : 'Can is empty: refill at the water butt' };
      if (p && !c && p.water < 0.9) return { act: 'water', x, y, label: g.can > 0 ? 'Water the soil' : 'Can is empty: refill at the water butt' };
      return null;
    }
    if (tool === 'mower') return null;
    if (o.leaves.includes(k)) return { act: 'rake', x, y, label: 'Rake up the leaves' };
    if (p) {
      if (p.dead) return { act: 'clear', x, y, label: 'Clear the dead plant' };
      if (p.weeds) return { act: 'weed', x, y, label: 'Pull the weeds' };
      if (c && p.g >= 1) return { act: 'harvest', x, y, label: `Harvest the ${c.name.toLowerCase()}` };
      if (c && g.compost > 0 && !p.compost) return { act: 'compost', x, y, label: `Add compost (${g.compost})` };
      if (c) return { act: 'look', x, y, label: `${c.name}: ${Math.floor(p.g * 100)}% grown${p.water <= 0 ? ', thirsty!' : ''}` };
      const sd = g.seed && g.seeds[g.seed] ? G.cropById[g.seed] : null;
      return { act: 'plant', x, y, label: sd ? `Plant ${sd.name.toLowerCase()} (${g.seeds[g.seed]} seeds, Q to change)` : 'No seeds: buy some in the 🌱 Garden tab' };
    }
    if (o.snow > 0.3 && !G.world.objectAt(s, x, y) && !w.path.has(k)) return { act: 'snowman', x, y, label: 'Build a snowman ☃️' };
    if (W.wet && o.puddles > 0.2) return { act: 'splash', x, y, label: 'Jump in a puddle' };
    return null;
  };

  GD.act = function (s, a) {
    const o = s.outdoor, g = s.garden, k = key(a.x, a.y), p = o.plots[k];
    const say = (t) => G.render.say(s, t);
    const sfx = (n) => G.audio && G.audio.sfx(n);
    switch (a.act) {
      case 'till':
        if (Object.keys(o.plots).length >= MAX_PLOTS) { say(`That's plenty of plots (${MAX_PLOTS}) for one garden!`); return; }
        o.plots[k] = { crop: null, g: 0, water: 0, hp: 1, weeds: 0 }; delete o.mowed[k]; sfx('place'); return;
      case 'untill': if (p && p.crop && !p.dead) g.seeds[p.crop] = (g.seeds[p.crop] || 0) + 1; delete o.plots[k]; o.mowed[k] = o.lawnClock; sfx('place'); return;
      case 'water':
        if (g.can <= 0) { say('The can is empty. Fill it at the water butt or tap.'); sfx('bad'); return; }
        g.can--; p.water = 1; sfx('step'); say(['Glug glug.', 'Drink up!', 'Splish.'][Math.floor(Math.random() * 3)]); return;
      case 'rake': { const n = (o.leafN && o.leafN[k]) || 1, bags = Math.max(1, Math.round(n / 2)); o.leaves = o.leaves.filter((x) => x !== k); if (o.leafN) delete o.leafN[k]; g.leafBag += bags; sfx('pickup'); say(`Raked${n >= 4 ? ' a big pile' : ''}! ${g.leafBag} bag${g.leafBag > 1 ? 's' : ''} of leaves for the compost bin.`); return; }
      case 'clear': o.plots[k] = { crop: null, g: 0, water: p.water, hp: 1, weeds: 0 }; sfx('place'); return;
      case 'weed': p.weeds = 0; sfx('pickup'); say(['Got the roots!', 'Begone, weeds!', 'Much better.'][Math.floor(Math.random() * 3)]); return;
      case 'compost': g.compost--; p.compost = 1; sfx('place'); say('Compost added: it will grow 50% faster.'); return;
      case 'plant': {
        if (!g.seed || !g.seeds[g.seed]) { G.toast('No seeds of that kind. Buy some in the 🌱 Garden tab.', 'bad'); return; }
        g.seeds[g.seed]--; if (!g.seeds[g.seed]) delete g.seeds[g.seed];
        p.crop = g.seed; p.g = 0; p.hp = 1; p.dead = false; p.compost = 0; sfx('place');
        if (!g.seeds[g.seed]) { const next = Object.keys(g.seeds)[0]; if (next) g.seed = next; }
        return;
      }
      case 'harvest': {
        const c = G.cropById[p.crop];
        const n = 1 + (p.compost ? 1 : 0) + (Math.random() < 0.3 ? 1 : 0);
        g.basket[c.id] = (g.basket[c.id] || 0) + n; g.harvested = (g.harvested || 0) + n;
        if (c.regrow) { p.g = 0.5; } else { p.crop = null; p.g = 0; p.compost = 0; }
        s.fame += n * 2;
        sfx('coin'); say(`${c.icon} +${n} ${c.name.toLowerCase()}${n > 1 ? 's' : ''}!`); return;
      }
      case 'snowman': {
        const D = G.DECOR.snowman, sm = { id: G.uid(), kind: 'snowman', x: a.x, y: a.y };
        if (!G.world.canPlace(s, D.w, D.h, a.x, a.y, sm)) { say('Not enough room here.'); return; }
        if (s.decor.filter((d) => d.kind === 'snowman').length >= 3) { say('Three snowmen is a crowd.'); return; }
        s.decor.push(sm); o.snow = Math.max(0, o.snow - 0.05); sfx('unlock'); say('☃️ Meet your new friend!'); s.fame += 5; return;
      }
      case 'splash': sfx('step'); say(['SPLASH!', 'Your socks are soaked.', 'Wheee!'][Math.floor(Math.random() * 3)]); s.fame += 0.2; return;
    }
  };

  // E on garden furniture
  GD.useDecor = function (s, d) {
    const g = s.garden, o = s.outdoor, say = (t) => G.render.say(s, t);
    if (d.kind === 'waterbutt') {
      if (o.butt < 0.08) { say('The butt is empty. It fills up when it rains!'); return true; }
      const need = CAN_MAX - g.can; if (!need) { say('Your can is already full.'); return true; }
      const take = Math.min(need, Math.floor(o.butt * 30)); o.butt -= take / 30; g.can += take;
      G.audio && G.audio.sfx('slot'); say(`💧 Filled the can with rainwater (${g.can}/${CAN_MAX}).`); return true;
    }
    if (d.kind === 'tap') {
      const need = CAN_MAX - g.can; if (!need) { say('Your can is already full.'); return true; }
      const cost = need * 0.5 * GD.mult(s);
      if (s.money < cost) { say(`Mains water costs ${G.money(cost, 2)}. Use the water butt instead!`); return true; }
      s.money -= cost; g.can = CAN_MAX; G.audio && G.audio.sfx('slot'); say(`💧 Filled the can (${G.money(cost, 2)} water bill).`); return true;
    }
    if (d.kind === 'compost') {
      say(g.leafBag ? `${g.leafBag} bag${g.leafBag > 1 ? 's' : ''} of leaves rotting nicely. Compost ready: ${g.compost}.` : `Rake leaves on windy days to feed me. Compost ready: ${g.compost}.`); return true;
    }
    if (d.kind === 'snowman') { say(['He looks cold. That is the point.', 'Carrot nose: certified.'][Math.floor(Math.random() * 2)]); return true; }
    if (d.kind === 'birdbath') { say(o.butt > 0.3 ? 'A robin is having a bath!' : 'Dry. The birds are waiting for rain.'); return true; }
    if (d.kind === 'mailbox') { say(`📬 A letter: "Your garden has grown ${s.garden.harvested || 0} veggies so far. Lovely!"`); return true; }
    return false;
  };

  GD.mowUnder = function (s) {
    if (!s.outdoor || s.garden.tool !== 'mower' || !s.player.moving) return;
    const w = G.world.get(s), st = G.player.standTile(s.player);
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0]]) {
      const x = st.x + dx, y = st.y + dy;
      if (G.world.tile(w, x, y) !== G.TILES.GRASS || s.outdoor.plots[key(x, y)]) continue;
      if (GD.lawnLen(s, x, y) > 0.15) { s.outdoor.mowed[key(x, y)] = s.outdoor.lawnClock; GD.mowedNow = true; }
    }
  };

  // ---------------------------------------------------------------- sheds
  // A shed goes on any patch of lawn. Trees and bushes in the way are dug up and replanted round it;
  // man-made things (bins, bike, garden furniture, beds, paths, other sheds) still block it.
  const treeAt = (w, x, y) => (w.yardTrees || []).find((t) => t.x === x && t.y === y);
  // the lawn just outside a shed's door stays clear so you can always get in (no trees grow back there)
  GD.shedApproach = function (w, x, y, sheds) {
    for (const sh of sheds || (w.out && w.out.sheds) || []) { const dx = sh.x + (sh.w >> 1), dy = sh.y + sh.h; if (Math.abs(x - dx) <= 1 && y >= dy && y <= dy + 1) return true; }
    return false;
  };
  const shedFoot = (sh, x, y) => { const out = []; for (let yy = y; yy < y + sh.h; yy++) for (let xx = x; xx < x + sh.w; xx++) out.push([xx, yy]); out.push([x + (sh.w >> 1), y + sh.h]); return out; }; // plus the doorstep
  GD.canPlaceShed = function (s, sh, x, y) {
    const w = G.world.get(s);
    if ((s.outdoor.sheds || []).length >= MAX_SHEDS) return false;
    const fd = w.cottage ? w.cottage.door : w.frontDoor;
    for (const [xx, yy] of shedFoot(sh, x, y)) {
      if (!G.world.inYard(w, xx, yy) || G.world.shedAt(w, xx, yy)) return false;
      const tr = treeAt(w, xx, yy);
      if (tr ? tr.prop : G.world.tile(w, xx, yy) !== G.TILES.GRASS) return false;
      if (s.outdoor.plots[key(xx, yy)] || w.path.has(key(xx, yy)) || G.world.objectAt(s, xx, yy)) return false;
      for (const g of [fd, w.gate, w.backGate, w.cottage && w.cottage.back]) if (g && Math.abs(g.x - xx) <= 1 && Math.abs(g.y - yy) <= 1) return false; // keep doors and gates clear
    }
    return true;
  };
  // dig up the trees and bushes under a new shed and replant each one on the nearest free lawn round it
  function replant(s, w, sh, x, y) {
    const o = s.outdoor; o.planted = o.planted || [];
    const foot = new Set(shedFoot(sh, x, y).map(([a, b]) => key(a, b)));
    const here = [{ x, y, w: sh.w, h: sh.h }];
    const movers = w.yardTrees.filter((t) => !t.prop && (foot.has(key(t.x, t.y)) || GD.shedApproach(w, t.x, t.y, here)));
    for (const t of movers) {
      w.yardTrees = w.yardTrees.filter((q) => q !== t); w.yardSolid.delete(key(t.x, t.y)); if (w.bushes) w.bushes.delete(key(t.x, t.y));
      o.planted = o.planted.filter((q) => !(q.x === t.x && q.y === t.y));
      let spot = null;
      for (let r = 1; r < 8 && !spot; r++) for (let dy = -r; dy <= r && !spot; dy++) for (let dx = -r; dx <= r && !spot; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = t.x + dx, ny = t.y + dy, k = key(nx, ny);
        if (foot.has(k) || !G.world.inYard(w, nx, ny) || G.world.shedAt(w, nx, ny) || G.world.tile(w, nx, ny) !== G.TILES.GRASS) continue;
        if (o.plots[k] || w.path.has(k) || G.world.objectAt(s, nx, ny) || w.yardTrees.some((q) => Math.abs(q.x - nx) + Math.abs(q.y - ny) < 2)) continue;
        if (nx >= x - 1 && nx <= x + sh.w && ny >= y - 1 && ny <= y + sh.h + 1) continue; // leave a little room round the shed
        spot = { x: nx, y: ny };
      }
      if (!spot) continue; // nowhere to go: it's composted
      const nt = Object.assign({}, t, spot);
      w.yardTrees.push(nt); w.yardSolid.add(key(nt.x, nt.y)); if (nt.kind === 'bush' && w.bushes) w.bushes.add(key(nt.x, nt.y));
      o.planted.push({ x: nt.x, y: nt.y, kind: nt.kind, s: nt.s, ph: nt.ph });
    }
    w.staticCanvas = null;
  }
  GD.buyShed = function (s, id) {
    const sh = G.SHEDS.find((x) => x.id === id), price = GD.shedPrice(s, sh);
    if (!sh || s.money < price || s.player.carry) return false;
    if (s.outdoor.sheds.length >= MAX_SHEDS) return false;
    s.money -= price;
    s.player.carry = { t: 'shed', id: sh.id, refund: price };
    return true;
  };
  GD.placeShed = function (s, x, y) {
    const sh = G.SHEDS.find((q) => q.id === s.player.carry.id);
    if (!GD.canPlaceShed(s, sh, x, y)) return false;
    replant(s, G.world.get(s), sh, x, y);
    s.outdoor.sheds.push({ id: G.uid(), kind: sh.id, x, y, w: sh.w, h: sh.h, slots: sh.slots });
    for (let yy = y; yy < y + sh.h; yy++) for (let xx = x; xx < x + sh.w; xx++) s.outdoor.leaves = s.outdoor.leaves.filter((k) => k !== key(xx, yy));
    s.player.carry = null;
    const w = G.world.get(s);
    // a shelf for storage in the back corner
    const shelf = { id: G.uid(), kind: 'shedshelf', x: x + 1, y: y + 1 };
    if (G.world.canPlace(s, 1, 1, shelf.x, shelf.y, shelf)) s.decor.push(shelf);
    return true;
  };

  // basket
  GD.sellAll = function (s) {
    const g = s.garden, m = GD.mult(s);
    let total = 0, n = 0;
    for (const id in g.basket) { total += g.basket[id] * G.cropById[id].sell * m; n += g.basket[id]; }
    g.basket = {};
    s.money += total; s.lifetime += total;
    return { total, n };
  };
  GD.buySeeds = function (s, id, n) {
    const c = G.cropById[id], cost = c.seed * n * GD.mult(s);
    if (s.money < cost) return false;
    s.money -= cost;
    s.garden.seeds[id] = (s.garden.seeds[id] || 0) + n;
    s.garden.seed = id;
    return true;
  };
  GD.CAN_MAX = CAN_MAX;
  GD.MAX_SHEDS = MAX_SHEDS;
})(window.G);

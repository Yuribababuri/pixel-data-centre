// The neighbourhood outside your garden gate, and the park.
//
// When you walk out of your front gate the house and garden are put away and the street is laid out:
// rows of houses with gardens (their gates shut), pavements, roads with cars that drive on the left and turn
// at junctions, back alleys with bins (and the cats that rummage in them), and a park you go into like your
// home. The neighbours come out of their houses, potter in their gardens and walk about through the day.
//
// Nothing out here runs while you're at home. From the garden you only see the odd car or neighbour pass
// the end of the path, and they are still there when you step out. Walk a pet with you, and hold the left
// mouse button to throw a ball for them (hold longer to throw further).
(function (G) {
  const T = G.TILE;
  const TW = (G.town = {});
  // tile kinds
  const GRASS = 0, ROAD = 1, PAVE = 2, ALLEY = 3, LAWN = 4, HOUSE = 5, FENCE = 6, GATE = 7, PATH = 8, HEDGE = 9, PARK = 10, CROSS = 11, WATER = 12, PGATE = 13, EXIT = 14, BED = 15;
  const SOLID = new Set([HOUSE, FENCE, HEDGE, PARK, WATER, BED]);
  const hashN = (x, y, k) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const sh = (c, a) => G.sprites.shade(c, a);

  TW.active = (s) => !!s && (s.player.where === 'town' || s.player.where === 'park');
  TW.has = (w) => !!(w && w.cottage && w.site && w.site.road); // houses on a road get a neighbourhood

  // ---------------------------------------------------------------- the street plan
  // Bands of houses, all facing the road below them:
  //   alley (2) · back fence · back garden (3) · house (5) · front garden (3) · front fence · pavement · road (3) · pavement
  // Three vertical roads cut through, and one block is the park.
  const BAND = 20, SIDE = 5;
  function makeTown(w, seed) {
    const r = G.rng(seed ^ 0x70e1);
    const home = w.cottage, homeW = home.w;
    const blocks = [];
    // three bands, each split in two blocks of houses by the middle road
    const per = 4;
    const plots = [];
    const widths = () => { const a = []; for (let i = 0; i < per; i++) a.push(7 + Math.floor(r() * 3) * 2); return a; };
    const bandW = [];
    for (let b = 0; b < 3; b++) { const L = widths(), R = widths(); if (b === 1) L[1] = homeW; bandW.push([L, R]); }
    const blockW = Math.max(...bandW.flatMap(([L, R]) => [L, R].map((ws) => ws.reduce((a, x) => a + x + 3, 0) + 1)));
    const W = SIDE + blockW + SIDE + blockW + SIDE, H = 2 + 3 * BAND + 2;
    const tiles = new Uint8Array(W * H).fill(GRASS);
    const set = (x, y, k) => { if (x >= 0 && y >= 0 && x < W && y < H) tiles[y * W + x] = k; };
    const get = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? tiles[y * W + x] : HEDGE);
    const rect = (x0, y0, x1, y1, k) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, k); };
    const vx = [0, SIDE + blockW, SIDE + blockW + SIDE + blockW]; // left edge of each vertical road strip (pave, road×3, pave)
    const roadsY = [];
    const houses = [], trees = [], bins = [], lamps = [];
    let park = null, homeHouse = null;
    for (let b = 0; b < 3; b++) {
      const y0 = 2 + b * BAND; // top of the band (its back alley starts 2 rows above)
      const alley0 = y0 - 2, fenceB = y0, back0 = y0 + 1, house0 = y0 + 4, front0 = y0 + 9, fenceF = y0 + 12, pave0 = y0 + 13, road0 = y0 + 14, pave1 = y0 + 17;
      rect(0, alley0, W - 1, alley0 + 1, ALLEY);
      rect(0, pave0, W - 1, pave0, PAVE); rect(0, road0, W - 1, road0 + 2, ROAD); rect(0, pave1, W - 1, pave1, PAVE);
      roadsY.push(road0);
      for (let side = 0; side < 2; side++) {
        const bx0 = vx[side] + SIDE;
        if (b === 0 && side === 1) {
          // the park takes this block: railings round a lawn full of trees, its gate on the front pavement
          park = { x0: bx0, y0: alley0, x1: bx0 + blockW - 1, y1: fenceF, gx: bx0 + (blockW >> 1) };
          rect(park.x0, park.y0 + 2, park.x1, park.y1, PARK);
          set(park.gx, park.y1, PGATE); set(park.gx - 1, park.y1, PGATE);
          for (let i = 0; i < 26; i++) trees.push({ x: park.x0 + 1 + Math.floor(r() * (blockW - 2)), y: park.y0 + 3 + Math.floor(r() * (fenceF - y0 - 2)), kind: r() < 0.3 ? 'pine' : 'tree', s: 0.9 + r() * 0.4, ph: r() * 6, park: true });
          continue;
        }
        let x = bx0;
        const ws = bandW[b][side], spare = blockW - (ws.reduce((a, q) => a + q + 3, 0) + 1);
        for (let i = 0; i < ws.length; i++) {
          // plot from fence to fence (neighbours share a fence); the last one takes up any spare width
          const ew = ws[i], px0 = x, px1 = x + ew + 2 + (i === ws.length - 1 ? spare : 0);
          rect(px0, fenceB, px0, fenceF, FENCE); rect(px1 + 1, fenceB, px1 + 1, fenceF, FENCE);
          rect(px0 + 1, fenceB, px1, fenceB, FENCE); rect(px0 + 1, fenceF, px1, fenceF, FENCE);
          rect(px0 + 1, back0, px1, fenceF - 1, LAWN);
          const hx0 = px0 + 2, isHome = b === 1 && side === 0 && i === 1;
          const hh = isHome ? home.h : 5;
          rect(hx0, house0 + 5 - hh, hx0 + ew - 1, house0 + 4, HOUSE);
          const doorX = isHome ? hx0 + (home.door.x - home.x0) : hx0 + (ew >> 1);
          for (let y = front0; y < fenceF; y++) set(doorX, y, PATH);
          set(doorX, fenceF, GATE);
          const hr = G.rng(seed ^ (b * 97 + side * 13 + i * 7));
          const pick = (a) => a[Math.floor(hr() * a.length)];
          const style = isHome ? home.style : {
            wall: pick(['#f4e6c8', '#f7d9d6', '#d9ecf2', '#e3eed6', '#c96a4e', '#f2efe6', '#efd59a']),
            roof: pick([['#c0583a', '#e07a52'], ['#4e5b78', '#6d7c9c'], ['#7a5a3a', '#a07a4c'], ['#3f7a5a', '#5a9c74'], ['#8a3f5a', '#b25a7a'], ['#c9a35a', '#e0bf78']]),
            door: pick(['#e63946', '#3d6fb0', '#2a9d8f', '#ffd166', '#9b7bff', '#3d3d4a', '#ff7b9c']),
            trim: pick(['#ffffff', '#f4efe4', '#3d3d4a']),
            gable: hr() < 0.6, brick: hr() < 0.35, chimney: hr() < 0.5 ? 0 : 1, dormers: 1 + Math.floor(hr() * 2),
          };
          const hs = { id: houses.length, x0: hx0, y0: house0 + 5 - hh, w: ew, h: hh, door: { x: doorX, y: house0 + 4 }, gate: { x: doorX, y: fenceF }, plot: [px0 + 1, back0, px1, fenceF - 1], style, home: isHome, seed: seed ^ (houses.length * 7919) };
          // flower beds either side of the front path, a tree or two in the back garden
          hs.beds = [];
          for (const bx of [doorX - 3, doorX + 2]) if (bx > px0 + 1 && bx + 1 < px1 && !isHome) { hs.beds.push({ x: bx, y: front0 + 1 }); set(bx, front0 + 1, BED); set(bx + 1, front0 + 1, BED); }
          if (hr() < 0.8) trees.push({ x: px0 + 2 + Math.floor(hr() * (ew - 1)), y: back0 + Math.floor(hr() * 2), kind: hr() < 0.65 ? 'tree' : 'bush', s: 0.8 + hr() * 0.3, ph: hr() * 6 });
          houses.push(hs);
          if (isHome) homeHouse = hs;
          if (i % 2 === 0) bins.push({ x: px0 + 2 + Math.floor(hr() * 3), y: alley0, lid: 0, spill: 0 });
          x = px1 + 1;
        }
      }
    }
    // the vertical roads (with pavements) through the bands, and zebra crossings at the junctions
    const firstRoad = roadsY[0], lastRoad = roadsY[2];
    for (const x0 of vx) {
      rect(x0, 0, x0 + SIDE - 1, H - 1, PAVE);
      rect(x0 + 1, firstRoad, x0 + 3, lastRoad + 2, ROAD);
      for (const ry of roadsY) { for (let y = ry; y <= ry + 2; y++) { set(x0, y, CROSS); set(x0 + 4, y, CROSS); } }
    }
    for (let y = 0; y < H; y++) { if (get(0, y) === PAVE && y > lastRoad + 3) set(0, y, PAVE); }
    rect(0, H - 2, W - 1, H - 1, ALLEY);
    // street lamps along the pavements, a few street trees on the verges
    for (const ry of roadsY) for (let x = 3; x < W; x += 9) { if (get(x, ry - 1) === PAVE) lamps.push({ x: x + 0.5, y: ry - 1 }); }
    const m = { kind: 'town', W, H, tiles, get, houses, trees, bins, lamps, park, home: homeHouse, roadsY, vx, scene: w.scene, seed };
    m.homeGate = { x: homeHouse.gate.x, y: homeHouse.gate.y };
    m.parkGate = { x: park.gx, y: park.y1 };
    m.spawn = { x: (homeHouse.gate.x + 0.5) * T, y: (homeHouse.gate.y + 2) * T - 4 };
    return m;
  }

  // ---------------------------------------------------------------- the park (entered through its gate)
  function makePark(seed, scene) {
    const r = G.rng(seed ^ 0x9a7c);
    const W = 46, H = 34, tiles = new Uint8Array(W * H).fill(GRASS);
    const set = (x, y, k) => { if (x >= 0 && y >= 0 && x < W && y < H) tiles[y * W + x] = k; };
    const get = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? tiles[y * W + x] : HEDGE);
    for (let x = 0; x < W; x++) { set(x, 0, HEDGE); set(x, H - 1, HEDGE); }
    for (let y = 0; y < H; y++) { set(0, y, HEDGE); set(W - 1, y, HEDGE); }
    const gx = W >> 1;
    set(gx, H - 1, EXIT); set(gx - 1, H - 1, EXIT);
    // a ring path, a path up from the gate, a cross path
    const path = (x0, y0, x1, y1) => { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) set(x, y, PATH); };
    path(4, 5, W - 5, 6); path(4, H - 7, W - 5, H - 6); path(4, 5, 5, H - 6); path(W - 6, 5, W - 5, H - 6);
    path(gx - 1, H - 7, gx, H - 2); path(gx - 1, 5, gx, H - 7);
    // a pond with stepping edge, flower beds, trees and benches
    const pond = { cx: gx + 10, cy: 15, rx: 5.5, ry: 4 };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = ((x + 0.5 - pond.cx) / pond.rx) ** 2 + ((y + 0.5 - pond.cy) / pond.ry) ** 2; if (d < 1 && get(x, y) === GRASS) set(x, y, WATER); }
    const beds = [];
    for (const [bx, by] of [[gx - 4, H - 10], [gx + 3, H - 10], [8, 9], [W - 11, H - 11]]) { for (let k = 0; k < 2; k++) set(bx + k, by, BED); beds.push({ x: bx, y: by }); }
    const trees = [];
    for (let i = 0; i < 60 && trees.length < 34; i++) {
      const x = 1 + Math.floor(r() * (W - 2)), y = 1 + Math.floor(r() * (H - 3));
      if (get(x, y) !== GRASS || trees.some((t) => Math.abs(t.x - x) < 3 && Math.abs(t.y - y) < 3)) continue;
      let near = false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (get(x + dx, y + dy) === PATH || get(x + dx, y + dy) === WATER) near = true;
      if (near) continue;
      trees.push({ x, y, kind: r() < 0.25 ? 'pine' : r() < 0.3 ? 'bush' : 'tree', s: 0.9 + r() * 0.5, ph: r() * 6 });
    }
    const benches = [{ x: gx - 4, y: 4 }, { x: gx + 3, y: 4 }, { x: 7, y: H - 8 }, { x: W - 9, y: H - 8 }];
    const lamps = [{ x: gx - 2, y: H - 8 }, { x: gx + 2, y: H - 8 }, { x: 6.5, y: 7 }, { x: W - 6.5, y: 7 }, { x: gx + 0.5, y: 7 }];
    return { kind: 'park', W, H, tiles, get, houses: [], trees, bins: [], lamps, benches, beds, pond, scene, seed, spawn: { x: gx * T, y: (H - 2) * T - 4 }, gate: { x: gx, y: H - 1 } };
  }

  // ---------------------------------------------------------------- state (only while you're out)
  let M = null;        // the map you're on
  let town = null;     // the street plan (kept while you're in the park, so the street is still there)
  const npcs = [], cars = [], cats = [], dogs = [];
  let ball = null, charge = null, lastWhere = null, passers = [];
  const chunks = new Map();
  TW.map = () => M;

  const solid = (m, x, y) => {
    const k = m.get(Math.floor(x / T), Math.floor(y / T));
    if (SOLID.has(k)) return true;
    if (k === GATE) { const hs = m.houses.find((h) => h.gate.x === Math.floor(x / T) && h.gate.y === Math.floor(y / T)); return !(hs && hs.home); }
    return false;
  };
  const HW = 7;
  const blocked = (m, x, y) => solid(m, x - HW, y - 6) || solid(m, x + HW, y - 6) || solid(m, x - HW, y - 1) || solid(m, x + HW, y - 1);

  function ensureTown(s) {
    const w = G.world.get(s);
    if (!town || town.seed !== s.layout.seed) { town = makeTown(w, s.layout.seed); populate(s, town); }
    return town;
  }
  // load a map: the town (and everyone in it) or the park
  function load(s, where) {
    unloadChunks();
    if (where === 'park') { const t = ensureTown(s); M = makePark(t.seed, t.scene); populatePark(s, M); }
    else M = ensureTown(s);
    lastWhere = where; tpack.clear();
  }
  function unloadChunks() { chunks.clear(); for (const h of (M && M.houses) || []) h.fake = null; }
  // the house and garden are put away while you're out (they're rebuilt when you come home)
  function unloadHome(s) { const w = G.world.get(s); w.staticCanvas = null; w.outCanvas = null; if (w.cottage) { w.cottage.pic = null; w.cottage.pics = null; } }
  // snow out here: roads are cleared to slush, pavements gritted and trodden, gardens and the park deep;
  // where you walk a lot gets packed down (kept until you go home)
  const tpack = new Map();
  const snowF = (k) => (k === ROAD || k === CROSS ? 0.15 : k === PAVE || k === ALLEY || k === PATH || k === EXIT || k === PGATE ? 0.4 : 1);
  function snowAt(s, m, tx, ty) { const o = s.outdoor, cm = o ? o.snowCm || 0 : 0; if (cm < 0.5) return 0; return cm * snowF(m.get(tx, ty)) * (1 - 0.8 * (tpack.get(tx + ty * 4096) || 0)); }

  // ---------------------------------------------------------------- going out and coming home
  TW.leaveGarden = function (s, passersNow) {
    const p = s.player;
    G.render.transition(() => {
      p.where = 'town'; load(s, 'town');
      p.x = M.spawn.x; p.y = M.spawn.y; p.dir = 'down';
      unloadHome(s);
      // whoever was passing the end of your path is still there
      adoptPassers(s);
      walkPetsTo(s);
      G.ui.dirty = true;
    });
  };
  function goHome(s) {
    const p = s.player, w = G.world.get(s);
    G.render.transition(() => {
      p.where = 'out'; p.x = (w.gate.x + 0.5) * T; p.y = (w.gate.y) * T - 6; p.dir = 'up';
      unloadChunks(); M = null; ball = null; charge = null; town = null; npcs.length = cars.length = cats.length = dogs.length = 0;
      walkPetsTo(s);
      G.ui.dirty = true;
    });
  }
  function goPark(s) {
    const p = s.player;
    G.render.transition(() => { p.where = 'park'; load(s, 'park'); p.x = M.spawn.x; p.y = M.spawn.y; p.dir = 'up'; ball = null; walkPetsTo(s); G.ui.dirty = true; });
  }
  function leavePark(s) {
    const p = s.player;
    G.render.transition(() => { p.where = 'town'; load(s, 'town'); p.x = (M.parkGate.x) * T; p.y = (M.parkGate.y + 2) * T - 4; p.dir = 'down'; ball = null; walkPetsTo(s); G.ui.dirty = true; });
  }
  // the pets on a walk come through the gate with you
  function walkPetsTo(s) { let k = 0; for (const c of s.pets || []) if (c.walk) { c.x = s.player.x - 16 - k * 14; c.y = s.player.y + 2; c.trail = []; c.path = null; c.act = 'walk'; c.fetch = null; k++; } }

  // ---------------------------------------------------------------- people
  const SAYS = ['Lovely day!', 'Morning!', 'Hiya!', 'Nice weather for it.', 'Off to the shops.', 'Have you seen my cat?', 'Busy busy!', 'The roses are doing well.', 'Evening!', 'Hello neighbour!', 'Is that your server humming?', 'Cute pet!'];
  function npcLook(r) {
    const pick = (a) => Math.floor(r() * a.length);
    const free = (slot) => { const l = G.WEAR[slot].map((x, i) => [x, i]).filter(([x]) => r() < 0.25 || x.price === 0); return l.length ? l[Math.floor(r() * l.length)][1] : 0; };
    const gender = pick(G.LOOK.gender);
    return G.fixLook({ lv: 2, gender, body: pick(G.LOOK.body), height: pick(G.LOOK.height), skin: Math.floor(r() * 7), hair: pick(G.LOOK.hair), hairStyle: pick(G.LOOK.hairStyle), eyes: pick(G.LOOK.eyes), eyeStyle: pick(G.LOOK.eyeStyle), face: pick(G.LOOK.face), facial: gender === 1 && r() < 0.4 ? 1 + Math.floor(r() * 3) : 0,
      top: free('top'), topCol: pick(G.LOOK.colors), topCol2: pick(G.LOOK.colors), bottom: free('bottom'), bottomCol: pick(G.LOOK.colors), shoe: free('shoe'), shoes: pick(G.LOOK.colors), hat: r() < 0.65 ? 0 : free('hat'), hatCol: pick(G.LOOK.colors), acc: r() < 0.6 ? 0 : free('acc'), accCol: pick(G.LOOK.colors) });
  }
  function populate(s, m) {
    npcs.length = cars.length = cats.length = 0;
    const r = G.rng(m.seed ^ 0x9e0);
    for (const h of m.houses) {
      if (h.home) continue;
      const n = 1 + (r() < 0.45 ? 1 : 0);
      for (let k = 0; k < n; k++) npcs.push({ id: 'n' + npcs.length, look: npcLook(r), house: h, x: (h.door.x + 0.5) * T, y: (h.door.y + 1) * T + 6, dir: 'down', state: 'home', t: r() * 30, walkD: 0, path: null });
    }
    // where everyone is right now depends on the time of day
    const hr = (s.gameTime / 3600) % 24;
    for (const n of npcs) {
      const out = hr > 7 && hr < 21 ? r() : 1;
      if (out < 0.25) startGarden(m, n, r);
      else if (out < 0.5) { const dst = pavementSpot(m, r); n.x = (dst.x + 0.5) * T; n.y = (dst.y + 1) * T - 4; n.state = 'walk'; planWalk(m, n, homeDoorstep(n), 'enter'); }
    }
    // cats in the alleys, cars on the roads
    for (let i = 0; i < 4; i++) { const b = m.bins[Math.floor(r() * m.bins.length)]; cats.push(strayCat(r, (b.x + 2 + r() * 3) * T, (b.y + 1) * T + 4)); }
    for (let i = 0; i < 5; i++) cars.push(newCar(m, r));
  }
  function populatePark(s, m) {
    npcs.length = cars.length = cats.length = 0; dogs.length = 0;
    const r = G.rng((s.gameTime / 600) | 0);
    const hr = (s.gameTime / 3600) % 24, n = hr > 7 && hr < 20 ? 5 : 1;
    for (let i = 0; i < n; i++) {
      const p = parkPathSpot(m, r);
      const v = { id: 'p' + i, look: npcLook(r), x: (p.x + 0.5) * T, y: (p.y + 1) * T - 4, dir: 'down', state: 'stroll', t: 0, walkD: 0, path: null, visitor: true };
      npcs.push(v);
      if (r() < 0.6) { const d = strayDog(r, v); dogs.push(d); }
    }
  }
  const homeDoorstep = (n) => ({ x: n.house.door.x, y: n.house.door.y + 1 });
  function pavementSpot(m, r) { for (let i = 0; i < 200; i++) { const x = Math.floor(r() * m.W), y = Math.floor(r() * m.H), k = m.get(x, y); if (k === PAVE || (k === ALLEY && r() < 0.3)) return { x, y }; } return { x: 2, y: m.roadsY[0] - 1 }; }
  function parkPathSpot(m, r) { for (let i = 0; i < 400; i++) { const x = Math.floor(r() * m.W), y = Math.floor(r() * m.H); if (m.get(x, y) === PATH) return { x, y }; } return { x: m.W >> 1, y: m.H - 3 }; }
  function startGarden(m, n, r) {
    const h = n.house, front = r() < 0.7;
    const bed = h.beds.length && front ? h.beds[Math.floor(r() * h.beds.length)] : null;
    const x = bed ? bed.x + (r() < 0.5 ? 0 : 1) : h.plot[0] + 1 + Math.floor(r() * (h.plot[2] - h.plot[0] - 1));
    const y = bed ? bed.y + 1 : h.plot[1] + 1 + Math.floor(r() * 2);
    n.x = (x + 0.5) * T; n.y = (y + 1) * T - 4; n.state = 'garden'; n.chore = bed ? 'water' : G.pick(r, ['rake', 'water', 'sit']); n.t = 20 + r() * 30; n.dir = bed ? 'up' : 'down';
  }
  // NPCs walk on pavements, alleys and crossings (and through their own garden)
  function npcWalkable(m, n, x, y) {
    const k = m.get(x, y);
    if (k === PAVE || k === ALLEY || k === CROSS || k === GRASS || k === PATH) return k !== PATH || m.kind === 'park' || (n.house && x === n.house.door.x);
    if (k === GATE) return !!n.house && n.house.gate.x === x && n.house.gate.y === y;
    if (k === LAWN) return !!n.house && x >= n.house.plot[0] && x <= n.house.plot[2] && y >= n.house.plot[1] && y <= n.house.plot[3];
    if (k === PGATE || k === EXIT) return true;
    return false;
  }
  function bfs(m, n, sx, sy, ex, ey) {
    const W = m.W, H = m.H;
    if (sx < 0 || sy < 0 || ex < 0 || ey < 0 || sx >= W || ex >= W || sy >= H || ey >= H) return null;
    const prev = new Int32Array(W * H).fill(-1), q = [sy * W + sx]; prev[sy * W + sx] = sy * W + sx;
    for (let qi = 0; qi < q.length && qi < 20000; qi++) {
      const cur = q[qi], cx = cur % W, cy = (cur / W) | 0;
      if (cx === ex && cy === ey) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const id = ny * W + nx; if (prev[id] < 0 && ((nx === ex && ny === ey) || npcWalkable(m, n, nx, ny))) { prev[id] = cur; q.push(id); } }
    }
    if (prev[ey * W + ex] < 0) return null;
    const pts = [];
    for (let cur = ey * W + ex, k = 0; cur !== sy * W + sx && cur >= 0 && k < W * H; cur = prev[cur], k++) pts.unshift([(cur % W + 0.5) * T, ((cur / W) | 0) * T + T - 4]);
    return pts;
  }
  function planWalk(m, n, to, then) {
    const p = bfs(m, n, Math.floor(n.x / T), Math.floor((n.y - 4) / T), to.x, to.y);
    if (!p || !p.length) { n.state = 'idle'; n.t = 3; return false; }
    n.path = p; n.then = then; n.state = 'walk'; return true;
  }
  function updateNpc(s, m, n, dt) {
    const hr = (s.gameTime / 3600) % 24, r = Math.random;
    if (n.say > 0) n.say -= dt;
    if (n.state === 'walk' && n.path && n.path.length) {
      const [tx, ty] = n.path[0], dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy), sp = 44 * dt;
      if (d <= sp) { n.x = tx; n.y = ty; n.path.shift(); if (!n.path.length) arrive(s, m, n); }
      else { n.x += (dx / d) * sp; n.y += (dy / d) * sp; n.walkD += sp; n.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; }
      return;
    }
    n.t -= dt;
    if (n.t > 0) return;
    if (n.visitor) { const p = parkPathSpot(m, r); planWalk(m, n, p, 'stroll'); if (n.state !== 'walk') n.t = 2; return; }
    const night = hr < 7 || hr > 21;
    if (n.state === 'home') {
      if (night) { n.t = 60; return; }
      // out of the front door
      n.x = (n.house.door.x + 0.5) * T; n.y = (n.house.door.y + 1) * T + 6; n.dir = 'down'; n.opened = 1;
      const roll = r();
      if (roll < 0.4) { startGarden(m, n, r); return; }
      const dst = roll < 0.55 && m.park ? { x: m.park.gx + 1, y: m.park.y1 + 1 } : pavementSpot(m, r);
      if (!planWalk(m, n, dst, 'turn')) { n.state = 'home'; n.t = 20; }
      return;
    }
    if (n.state === 'garden' || n.state === 'idle' || n.state === 'turn') {
      if (n.state === 'turn' && r() < 0.5) { const dst = pavementSpot(m, r); if (planWalk(m, n, dst, 'turn')) return; }
      if (!planWalk(m, n, homeDoorstep(n), 'enter')) { n.state = 'home'; n.t = 30 + r() * 60; }
    }
  }
  function arrive(s, m, n) {
    if (n.then === 'enter') { n.state = 'home'; n.t = 25 + Math.random() * 80; n.opened = 1; return; }
    if (n.then === 'stroll') { n.state = 'stroll'; n.t = 3 + Math.random() * 8; return; }
    n.state = 'turn'; n.t = 2 + Math.random() * 6; n.dir = 'down';
  }

  // ---------------------------------------------------------------- cats and dogs
  const catBreeds = () => G.pets.BREEDS.filter((b) => !b.price || b.price < 400);
  function strayCat(r, x, y) {
    const br = G.pick(r, catBreeds());
    return { stray: true, species: 'cat', breed: br.id, coat: Math.floor(r() * br.coats.length), x, y, dir: 'right', act: 'sit', t: 2 + r() * 4, walkD: 0, sex: 'f', name: 'Stray cat' };
  }
  function strayDog(r, owner) {
    const br = G.pick(r, G.pets.DOGS);
    return { stray: true, species: 'dog', breed: br.id, coat: Math.floor(r() * br.coats.length), x: owner.x - 18, y: owner.y + 2, dir: 'right', act: 'sit', t: 0, walkD: 0, sex: 'm', owner, name: 'A dog' };
  }
  function updateCat(m, c, dt) {
    if (c.act === 'walk' && c.to) {
      const dx = c.to.x - c.x, dy = c.to.y - c.y, d = Math.hypot(dx, dy), sp = 40 * dt;
      if (d <= sp) { c.x = c.to.x; c.y = c.to.y; c.to = null; if (c.bin) { c.act = 'sniff'; c.t = 5 + Math.random() * 8; } else { c.act = 'sit'; c.t = 2 + Math.random() * 6; } }
      else { c.x += (dx / d) * sp; c.y += (dy / d) * sp; c.walkD += sp; if (Math.abs(dx) > 0.5) c.dir = dx > 0 ? 'right' : 'left'; }
      return;
    }
    if (c.act === 'sniff' && c.bin) { c.bin.lid = Math.max(c.bin.lid, 0.6); if (Math.random() < dt * 0.05) c.bin.spill = 1; }
    if ((c.t -= dt) > 0) return;
    if (c.bin) c.bin.lid = 0;
    c.bin = null;
    if (Math.random() < 0.55 && m.bins.length) { // off to rummage in a bin
      const near = m.bins.filter((b) => Math.abs(b.x * T - c.x) < 14 * T && Math.abs(b.y * T - c.y) < 4 * T);
      const b = near.length ? G.pick(Math.random, near) : null;
      if (b) { c.bin = b; c.to = { x: (b.x + 0.5) * T + 12, y: (b.y + 1) * T + 2 }; c.act = 'walk'; return; }
    }
    // pad along the alley
    const nx = c.x + (Math.random() - 0.5) * 6 * T;
    if (m.get(Math.floor(nx / T), Math.floor((c.y - 4) / T)) === ALLEY) { c.to = { x: nx, y: c.y }; c.act = 'walk'; }
    else { c.act = 'sit'; c.t = 2; }
  }
  function updateDog(m, d, dt) {
    const o = d.owner;
    const tx = o.x + (o.dir === 'left' ? 20 : -20), ty = o.y + 2, dx = tx - d.x, dy = ty - d.y, dist = Math.hypot(dx, dy);
    if (dist > 6) { const sp = Math.min(dist, 60 * dt); d.x += (dx / dist) * sp; d.y += (dy / dist) * sp; d.walkD += sp; d.act = 'walk'; if (Math.abs(dx) > 0.5) d.dir = dx > 0 ? 'right' : 'left'; }
    else d.act = 'sit';
  }

  // ---------------------------------------------------------------- cars
  // Cars drive on the left, round the grid of roads, and turn at the junctions.
  function newCar(m, r) {
    const ri = Math.floor(r() * m.roadsY.length), dir = r() < 0.5 ? 1 : -1;
    const col = G.pick(r, ['#e63946', '#3d6fb0', '#f4f4f8', '#2a9d8f', '#ffd166', '#3d3d4a', '#9b7bff', '#ff9f43']);
    const y = laneY(m, m.roadsY[ri], dir);
    const x = (m.vx[0] + 5 + r() * (m.vx[2] - m.vx[0] - 8)) * T;
    return { x, y, a: dir > 0 ? 0 : Math.PI, sp: 0, col, van: r() < 0.2, target: null, horn: 0 };
  }
  // the centre of the lane (UK: eastbound in the upper lane, westbound in the lower)
  const laneY = (m, ry, dir) => (ry + (dir > 0 ? 0.85 : 2.15)) * T;
  const laneX = (m, x0, dir) => (x0 + 1 + (dir > 0 ? 2.15 : 0.85)) * T; // southbound keeps to the east side
  // the next junction ahead and which way out of it
  function planCar(m, c) {
    const hx = Math.cos(c.a), hy = Math.sin(c.a);
    const horiz = Math.abs(hx) > Math.abs(hy);
    const cxs = m.vx.map((x0) => (x0 + 2.5) * T), cys = m.roadsY.map((ry) => (ry + 1.5) * T);
    let jx, jy;
    if (horiz) { const ahead = cxs.filter((x) => (x - c.x) * Math.sign(hx) > T * 1.5).sort((a, b) => Math.abs(a - c.x) - Math.abs(b - c.x)); jx = ahead[0]; jy = cys.reduce((best, y) => (Math.abs(y - c.y) < Math.abs(best - c.y) ? y : best), cys[0]); }
    else { const ahead = cys.filter((y) => (y - c.y) * Math.sign(hy) > T * 1.5).sort((a, b) => Math.abs(a - c.y) - Math.abs(b - c.y)); jy = ahead[0]; jx = cxs.reduce((best, x) => (Math.abs(x - c.x) < Math.abs(best - c.x) ? x : best), cxs[0]); }
    // at the edge of the grid there's no junction ahead: turn round at the last one
    const outs = [];
    const xi = cxs.indexOf(jx), yi = cys.indexOf(jy);
    if (jx == null || jy == null) { c.a += Math.PI; c.target = null; return; }
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => !(dx === -Math.sign(Math.round(hx)) && dy === -Math.sign(Math.round(hy))) || (horiz ? false : false));
    for (const [dx, dy] of dirs) {
      if (dx === -Math.round(hx) && dy === -Math.round(hy)) continue; // no U-turns
      if (dx && (xi + dx < 0 || xi + dx >= cxs.length)) continue;
      if (dy && (yi + dy < 0 || yi + dy >= cys.length)) continue;
      outs.push([dx, dy]);
    }
    const [ox, oy] = outs.length ? G.pick(Math.random, outs) : [-Math.round(hx), -Math.round(hy)];
    // into the junction in our lane, out of it in the new one
    const inLane = horiz ? [jx - Math.sign(hx) * 2 * T, laneY(m, m.roadsY[yi], Math.sign(hx))] : [laneX(m, m.vx[xi], Math.sign(hy)), jy - Math.sign(hy) * 2 * T];
    const outLane = ox ? [jx + ox * 2.2 * T, laneY(m, m.roadsY[yi], ox)] : [laneX(m, m.vx[xi], oy), jy + oy * 2.2 * T];
    c.target = [inLane, outLane];
  }
  function updateCar(s, m, c, dt, others) {
    if (!c.target || !c.target.length) planCar(m, c);
    if (!c.target || !c.target.length) return;
    const [tx, ty] = c.target[0], dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy);
    if (d < 6) { c.target.shift(); return; }
    // slow down for anyone in the road ahead
    const hx = Math.cos(c.a), hy = Math.sin(c.a);
    let block = false;
    const ahead = (x, y) => { const rx = x - c.x, ry = y - c.y, f = rx * hx + ry * hy, sd = Math.abs(-rx * hy + ry * hx); return f > 0 && f < 2.4 * T && sd < 0.9 * T; };
    if (ahead(s.player.x, s.player.y - 6)) { block = true; if (c.horn <= 0) { G.audio && G.audio.sfx('beep'); c.horn = 4; } }
    // queue behind cars going our way; a car crossing in front gets a moment, then we edge on (no gridlock)
    let byCar = false;
    for (const o of others) if (o !== c && ahead(o.x, o.y)) { const same = Math.cos(o.a) * hx + Math.sin(o.a) * hy > 0.5; if (same || (c.nudge || 0) <= 0) { block = true; byCar = byCar || !same; } }
    for (const n of npcs) if (n.state !== 'home' && ahead(n.x, n.y - 6)) block = true;
    c.wait = block ? (c.wait || 0) + dt : 0;
    if (byCar && c.wait > 2 + (c.x % 1.5)) { c.nudge = 2.5; c.wait = 0; }
    if (c.nudge > 0) c.nudge -= dt;
    // stuck behind someone stood in the road for a long while: give up on this lane and go round
    if (c.wait > 12) { c.a += Math.PI; c.target = null; c.wait = 0; c.sp = 0; }
    c.horn -= dt;
    const want = block ? 0 : 70;
    c.sp += G.clamp(want - c.sp, -140 * dt, 50 * dt);
    // steer towards the target (this makes the turns round)
    const ta = Math.atan2(dy, dx); let da = ta - c.a; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    c.a += G.clamp(da, -2.6 * dt * (c.sp / 70 + 0.2), 2.6 * dt * (c.sp / 70 + 0.2));
    c.x += Math.cos(c.a) * c.sp * dt; c.y += Math.sin(c.a) * c.sp * dt;
  }
  // a car seen from above, facing right; rotated to its heading when drawn (snapped to 16 steps)
  const carPics = new Map();
  function carPic(col, van) {
    const k = col + van; if (carPics.has(k)) return carPics.get(k);
    const len = van ? 64 : 50, cv = document.createElement('canvas'); cv.width = len + 2; cv.height = 28;
    const c = cv.getContext('2d'); G.EXT.car(c, 1, 1, col, van);
    // the car() helper draws a shadow too: keep it, it's soft
    carPics.set(k, cv); return cv;
  }

  // ---------------------------------------------------------------- the ball (hold the left button to throw further)
  TW.canThrow = (s) => TW.active(s) && !G.render.busy();
  TW.chargeStart = function (s) { if (!TW.canThrow(s) || (ball && ball.state !== 'held')) return false; if (!ball) ball = { state: 'held' }; charge = { t: 0 }; return true; };
  TW.chargeEnd = function (s, wx, wy) {
    if (!charge) return; const k = Math.min(1, 0.15 + charge.t / 1.2); charge = null;
    const p = s.player, dx = wx - p.x, dy = wy - (p.y - 14), d = Math.hypot(dx, dy) || 1, dist = (1.5 + 8.5 * k) * T;
    ball = { state: 'fly', x: p.x, y: p.y - 2, z: 18, vx: (dx / d) * dist / 0.9, vy: (dy / d) * dist / 0.9, vz: 60 + 80 * k, spin: 0 };
    p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    G.audio && G.audio.sfx('squeak');
  };
  function updateBall(s, m, dt) {
    const p = s.player;
    if (charge) charge.t += dt;
    if (!ball) return;
    if (ball.state === 'fly') {
      const nx = ball.x + ball.vx * dt, ny = ball.y + ball.vy * dt;
      if (solid(m, nx, ny)) { ball.vx *= -0.4; ball.vy *= -0.4; } else { ball.x = nx; ball.y = ny; }
      ball.vz -= 260 * dt; ball.z += ball.vz * dt;
      if (ball.z <= 0) { ball.z = 0; if (Math.abs(ball.vz) > 40) { ball.vz = -ball.vz * 0.45; ball.vx *= 0.7; ball.vy *= 0.7; } else { ball.vz = 0; ball.vx *= 1 - Math.min(1, dt * 2.5); ball.vy *= 1 - Math.min(1, dt * 2.5); if (Math.hypot(ball.vx, ball.vy) < 8) ball.state = 'rest'; } }
    }
    if (ball.state === 'rest') {
      // a pet on a walk fetches it; otherwise you pick it up by walking over it
      const pet = (s.pets || []).find((c) => c.walk && !c.fetch);
      if (pet) { pet.fetch = 'go'; }
      else if (Math.hypot(p.x - ball.x, p.y - ball.y) < 14) ball = { state: 'held' };
    }
  }
  TW.hasBall = () => !!ball && ball.state === 'held';

  // ---------------------------------------------------------------- pets on a walk
  // They trot along behind you (on the path you took), and run off after the ball.
  TW.followPet = function (s, c, dt, i) {
    const p = s.player;
    c.trail = c.trail || [];
    if (c.fetch && ball && TW.active(s)) {
      if (c.fetch === 'go' && (ball.state === 'rest' || ball.state === 'fly')) return runTo(c, ball.x, ball.y, 110, dt, () => { if (ball.state === 'rest') { ball.state = 'pet'; c.fetch = 'back'; } });
      if (c.fetch === 'back') { ball.x = c.x + (c.dir === 'left' ? -8 : 8); ball.y = c.y - 2; return runTo(c, p.x + 14, p.y + 2, 100, dt, () => { ball = { state: 'held' }; c.fetch = null; c.fx = { kind: 'heart', t: 1.6, n: 3 }; c.love = Math.min(1, (c.love || 0) + 0.08); c.fun = Math.min(1, (c.fun || 0) + 0.1); G.audio && G.audio.sfx(c.species === 'dog' ? 'woof' : 'purr'); }); }
      c.fetch = null;
    }
    // follow your footsteps (so they go round fences and hedges the way you did), a little way behind
    const gap = 20 + i * 16;
    let tx = p.x - 14, ty = p.y + 2, acc = 0;
    for (let k = crumbs.length - 1; k > 0; k--) { acc += Math.hypot(crumbs[k][0] - crumbs[k - 1][0], crumbs[k][1] - crumbs[k - 1][1]); if (acc >= gap) { tx = crumbs[k - 1][0]; ty = crumbs[k - 1][1]; break; } }
    if (acc < gap && acc > gap * 0.5) { tx = crumbs[0][0]; ty = crumbs[0][1]; }
    const d = Math.hypot(tx - c.x, ty - c.y);
    if (d > 80) { c.x = tx; c.y = ty; } // left behind (a door, a gate): catch up
    if (d > 6) runTo(c, tx, ty, Math.min(150, 50 + d * 2), dt); else if (!p.moving) c.act = 'sit';
  };
  // your footsteps, for the pets on a walk to follow
  const crumbs = [];
  TW.crumb = function (s) {
    const p = s.player, l = crumbs[crumbs.length - 1];
    if (l && (l.where !== p.where || Math.hypot(p.x - l[0], p.y - l[1]) > 60)) crumbs.length = 0; // went through a door or gate
    const last = crumbs[crumbs.length - 1];
    if (!last || Math.hypot(p.x - last[0], p.y - last[1]) > 6) { const c = [p.x, p.y]; c.where = p.where; crumbs.push(c); if (crumbs.length > 60) crumbs.shift(); }
  };
  function runTo(c, x, y, speed, dt, done) {
    const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy);
    if (d < 6) { if (done) done(); c.act = 'sit'; return; }
    const sp = Math.min(d, speed * dt); c.x += (dx / d) * sp; c.y += (dy / d) * sp; c.walkD = (c.walkD || 0) + sp; c.act = 'walk'; if (Math.abs(dx) > 0.5) c.dir = dx > 0 ? 'right' : 'left';
  }

  // ---------------------------------------------------------------- passers-by, seen from your garden
  // While you're at home only a car or a neighbour now and then goes by the end of the path. If you step out
  // while they're going past, they're still there.
  TW.passers = () => passers;
  TW.updatePassers = function (s, w, dt) {
    if (!TW.has(w)) { passers.length = 0; return; }
    const r = Math.random, B = w.gate.y, x0 = -w.site.l - 4, x1 = w.W + w.site.r + 4;
    if (r() < dt / 14 && passers.length < 2) {
      const dir = r() < 0.5 ? 1 : -1, kind = r() < 0.55 ? 'car' : 'npc';
      if (kind === 'car') passers.push({ kind, dir, x: (dir > 0 ? x0 : x1) * T, y: (B + 2 + (dir > 0 ? 0.85 : 2.15)) * T, col: G.pick(r, ['#e63946', '#3d6fb0', '#f4f4f8', '#2a9d8f', '#ffd166', '#3d3d4a', '#9b7bff']), van: r() < 0.2, sp: 70 });
      else passers.push({ kind, dir, x: (dir > 0 ? x0 : x1) * T, y: (B + (r() < 0.6 ? 2 : 6)) * T - 4, look: npcLook(r), walkD: 0, sp: 40 });
    }
    for (let i = passers.length - 1; i >= 0; i--) { const q = passers[i]; q.x += q.dir * q.sp * dt; if (q.walkD != null) q.walkD += q.sp * dt; if (q.x < (x0 - 2) * T || q.x > (x1 + 2) * T) passers.splice(i, 1); }
  };
  TW.drawPassers = function (ctx, cam, w, time) {
    for (const q of passers) {
      if (q.kind === 'car') drawCar(ctx, cam, { x: q.x, y: q.y, a: q.dir > 0 ? 0 : Math.PI, col: q.col, van: q.van });
      else drawPerson(ctx, cam, q.look, q.dir > 0 ? 'right' : 'left', 1 + Math.floor(q.walkD / 12) % 4, q.x, q.y);
    }
  };
  function adoptPassers(s) {
    const w = G.world.get(s), gx = w.gate.x, B = w.gate.y;
    for (const q of passers) {
      const ox = q.x / T - gx; // how far along from your gate
      const x = (M.homeGate.x + ox) * T, ry = M.homeGate.y + 2; // the road in front of your gate
      if (q.kind === 'car') cars.push({ x, y: (ry + (q.dir > 0 ? 0.85 : 2.15)) * T, a: q.dir > 0 ? 0 : Math.PI, sp: 70, col: q.col, van: q.van, target: null, horn: 0 });
      else { const n = { id: 'v' + npcs.length, look: q.look, x, y: (M.homeGate.y + (q.y / T > B + 4 ? 6 : 2)) * T - 4, dir: q.dir > 0 ? 'right' : 'left', state: 'walk', t: 0, walkD: 0, visitor: true }; n.path = [[x + q.dir * 14 * T, n.y]]; n.then = 'stroll'; npcs.push(n); }
    }
    passers.length = 0;
  }

  // ---------------------------------------------------------------- moving about (keys come from player.js)
  TW.update = function (s, dt, keys) {
    if (G.render.busy()) { s.player.moving = false; return; }
    if (!M || lastWhere !== s.player.where) load(s, s.player.where);
    const p = s.player, m = M;
    let dx = 0, dy = 0;
    if (keys.has('w') || keys.has('arrowup')) dy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dy += 1;
    if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
    if (keys.has('d') || keys.has('arrowright')) dx += 1;
    p.moving = !!(dx || dy);
    if (p.stamina == null) p.stamina = 1;
    if (p.stamina <= 0) p.tired = true;
    if (p.tired && p.stamina >= 0.35) p.tired = false;
    p.running = keys.has('shift') && p.moving && !p.tired;
    if (p.running) { p.stamina = Math.max(0, p.stamina - dt / 4); p.restT = 0; } else { p.restT = (p.restT || 0) + dt; if (p.restT > 0.6) p.stamina = Math.min(1, p.stamina + dt / (p.moving ? 6 : 3.5)); }
    if (p.moving) {
      if (Math.abs(dx) > Math.abs(dy) || (dx && dy && (p.dir === 'left' || p.dir === 'right'))) p.dir = dx > 0 ? 'right' : 'left'; else p.dir = dy > 0 ? 'down' : 'up';
      if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
      const st0x = Math.floor(p.x / T), st0y = Math.floor((p.y - 4) / T);
      p.snowCm = snowAt(s, m, st0x, st0y);
      const sp = (p.running ? 150 : 100) * dt * G.garden.snowSlow(p.snowCm), ox = p.x, oy = p.y;
      if (!blocked(m, p.x + dx * sp, p.y)) p.x += dx * sp;
      if (!blocked(m, p.x, p.y + dy * sp)) p.y += dy * sp;
      p.x = G.clamp(p.x, 10, m.W * T - 10); p.y = G.clamp(p.y, 12, m.H * T - 2);
      p.walkD = ((p.walkD || 0) + Math.hypot(p.x - ox, p.y - oy)) % 1e6;
      if (s.outdoor && s.outdoor.snowCm > 0.5) { const kk = st0x + st0y * 4096; tpack.set(kk, Math.min(1, (tpack.get(kk) || 0) + (Math.hypot(p.x - ox, p.y - oy) / T) * 0.14)); }
      // gates: yours (home), the park's, the way out of the park
      const tx = Math.floor(p.x / T), ty = Math.floor((p.y - 4) / T), above = m.get(tx, Math.floor((p.y - 12) / T)), below = m.get(tx, Math.floor((p.y + 4) / T));
      if (m.kind === 'town' && p.dir === 'up' && (above === GATE || m.get(tx, ty) === GATE) && Math.abs(tx - m.homeGate.x) === 0) goHome(s);
      else if (m.kind === 'town' && p.dir === 'up' && (above === PGATE || m.get(tx, ty) === PGATE)) goPark(s);
      else if (m.kind === 'park' && p.dir === 'down' && (below === EXIT || m.get(tx, ty) === EXIT)) leavePark(s);
    }
    // what's in front of you
    const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }, d = DIRS[p.dir];
    const fx = p.x + d[0] * 20, fy = p.y - 6 + d[1] * 16;
    G.ui.townTarget = nearest(fx, fy);
    G.ui.pettarget = G.ui.townTarget ? null : G.pets.at(s, fx, fy);
    // everyone else
    for (const n of npcs) updateNpc(s, m, n, dt);
    for (const c of cats) updateCat(m, c, dt);
    for (const d2 of dogs) updateDog(m, d2, dt);
    for (const c of cars) updateCar(s, m, c, dt, cars);
    for (const b of m.bins) { if (b.spill > 0) b.spill = Math.max(0, b.spill - dt / 40); }
    updateBall(s, m, dt);
  };
  function nearest(x, y) {
    let best = null, bd = 18;
    for (const n of npcs) if (n.state !== 'home') { const d = Math.hypot(n.x - x, n.y - 8 - y); if (d < bd) { bd = d; best = { t: 'npc', o: n }; } }
    for (const c of cats.concat(dogs)) { const d = Math.hypot(c.x - x, c.y - 6 - y); if (d < bd) { bd = d; best = { t: 'stray', o: c }; } }
    return best;
  }
  TW.interact = function (s) {
    const t = G.ui.townTarget;
    if (t && t.t === 'npc') { const n = t.o; n.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[s.player.dir]; if (n.state === 'walk') { n.t = 2; } G.render.sayAt(n.x, n.y - 46, G.pick(Math.random, SAYS)); return true; }
    if (t && t.t === 'stray') { const c = t.o; c.fx = { kind: 'heart', t: 1.6, n: 3 }; c.act = 'sit'; c.t = 3; G.audio.sfx(c.species === 'dog' ? 'woof' : 'purr'); return true; }
    if (G.ui.pettarget) { G.pets.pet(s, G.ui.pettarget); return true; }
    return false;
  };
  TW.where = (s) => (s.player.where === 'park' ? 'The park' : 'Neighbourhood');
  TW.prompt = function (s) {
    const t = G.ui.townTarget;
    if (t && t.t === 'npc') return '<b>E</b> Say hello';
    if (t && t.t === 'stray') return `${t.o.species === 'dog' ? 'A dog out for a walk' : 'A stray cat'} · <b>E</b> Stroke`;
    if (G.ui.pettarget) return `${G.esc(G.ui.pettarget.name)} · <b>E</b> Pet`;
    if (charge) return `Throwing: <b>${Math.round(Math.min(1, 0.15 + charge.t / 1.2) * 100)}%</b> · let go to throw`;
    if (TW.hasBall() || !ball) return (s.pets || []).some((c) => c.walk) ? 'Hold the <b>left mouse button</b> and let go to throw the ball' : 'Hold the <b>left mouse button</b> to throw a ball · take a pet for a walk from its right-click menu';
    if (ball && ball.state === 'rest') return 'Walk over the ball to pick it up';
    return '';
  };

  // ---------------------------------------------------------------- drawing
  function drawPerson(ctx, cam, look, dir, frame, x, y) {
    const sp = G.sprites.person(look, dir, frame);
    ctx.fillStyle = 'rgba(20,10,40,0.25)'; ctx.beginPath(); ctx.ellipse(Math.round(x - cam.x), Math.round(y - 1 - cam.y), 8, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(sp.cv, Math.round(x - 14 - cam.x), Math.round(y - 44 - cam.y));
  }
  function drawCar(ctx, cam, c) {
    const pic = carPic(c.col, c.van), a = Math.round(c.a / (Math.PI / 8)) * (Math.PI / 8);
    ctx.save(); ctx.translate(Math.round(c.x - cam.x), Math.round(c.y - cam.y)); ctx.rotate(a); ctx.drawImage(pic, -pic.width / 2, -14); ctx.restore();
  }
  // the ground, drawn in 16×16-tile pieces as they come into view (and forgotten when you leave)
  const CH = 16;
  function chunk(m, cx, cy) {
    const key = cx + ',' + cy; let cv = chunks.get(key); if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = cv.height = CH * T;
    const c = cv.getContext('2d');
    const F = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const snowy = m.scene === 'arctic';
    const g0 = snowy ? '#eef6ff' : '#7ec850', g1 = snowy ? '#dde9f6' : '#6fb944', g2 = snowy ? '#ffffff' : '#93d862';
    for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
      const tx = cx * CH + i, ty = cy * CH + j, X = i * T, Y = j * T, k = m.get(tx, ty), H = (a) => hashN(tx, ty, a);
      const lawn = (dark) => { F(X, Y, T, T, dark ? g1 : g0); for (let q = 0; q < 6; q++) F(X + Math.floor(H(q) * 30), Y + Math.floor(H(q + 9) * 30), 2, 2, q % 2 ? g2 : g1); };
      if (k === GRASS || k === LAWN || k === GATE || k === FENCE || k === PARK || k === PGATE || k === BED) {
        lawn(k === LAWN ? 0 : 1);
        if (k === BED) { F(X + 1, Y + 6, 30, 22, '#6b4428'); F(X + 1, Y + 6, 30, 2, '#8a5a35'); for (let q = 0; q < 5; q++) { const fx = X + 4 + q * 6, fy = Y + 10 + Math.floor(H(q) * 10); F(fx, fy, 2, 6, '#3f9b4f'); F(fx - 1, fy - 2, 4, 3, ['#ff7b9c', '#ffd166', '#f4f4f8', '#9b7bff', '#ff9f43'][Math.floor(H(q + 3) * 5)]); } }
        if (k === FENCE) {
          const L = m.get(tx - 1, ty) === FENCE || m.get(tx - 1, ty) === GATE, Rt = m.get(tx + 1, ty) === FENCE || m.get(tx + 1, ty) === GATE;
          const fc = '#f4ead8', fdk = '#c9b48f';
          if (L || Rt) { F(X, Y + 13, T, 3, fdk); F(X, Y + 22, T, 3, fdk); for (let q = 0; q < 4; q++) { F(X + 2 + q * 8, Y + 6, 5, 22, fc); F(X + 3 + q * 8, Y + 4, 3, 2, fc); F(X + 6 + q * 8, Y + 7, 1, 21, fdk); } F(X, Y + 28, T, 3, '#00000022'); }
          else { F(X + 12, Y, 8, T, fdk); F(X + 13, Y, 6, T, fc); F(X + 11, Y + 8, 10, 3, fdk); F(X + 11, Y + 22, 10, 3, fdk); }
        }
        if (k === PARK) { // iron railings round the edge of the park: along the top and bottom, and down the sides
          const inP = (x, y) => { const q = m.get(x, y); return q === PARK || q === PGATE; };
          const L = !inP(tx - 1, ty), Rr = !inP(tx + 1, ty), Up = !inP(tx, ty - 1), Dn = !inP(tx, ty + 1);
          const ink = '#2b2236', tip = '#ffd166';
          if (Up || Dn) { // a run across: two rails and upright bars
            const x0 = L ? 14 : 0, x1 = Rr ? 20 : T;
            F(X + x0, Y + 8, x1 - x0, 2, ink); F(X + x0, Y + 24, x1 - x0, 2, ink);
            for (let q = x0 + 1; q < x1; q += 5) { F(X + q, Y + 4, 2, 24, ink); F(X + q, Y + 2, 2, 2, tip); }
          }
          if (L || Rr) { // a run down the side, seen from above: one long rail with bar tops along it
            const y0 = Up ? 8 : 0, y1 = Dn ? 26 : T;
            F(X + 14, Y + y0, 4, y1 - y0, ink); F(X + 15, Y + y0, 1, y1 - y0, '#4a3d5c');
            for (let q = y0 + 2; q < y1 - 1; q += 5) { F(X + 12, Y + q, 8, 2, ink); F(X + 15, Y + q, 2, 2, tip); }
          }
        }
        if (k === PGATE) { F(X, Y, T, T, '#b9b4aa'); F(X + 2, Y + 4, 3, 26, '#2b2236'); F(X + 27, Y + 4, 3, 26, '#2b2236'); F(X + 1, Y + 1, 30, 3, '#2b2236'); }
        if (k === GATE) {
          const hs = m.houses.find((h) => h.gate.x === tx && h.gate.y === ty);
          F(X, Y, T, T, '#c8b89a');
          if (!(hs && hs.home)) { F(X + 2, Y + 4, 4, 24, '#c9b48f'); F(X + 26, Y + 4, 4, 24, '#c9b48f'); F(X + 6, Y + 12, 20, 3, '#f4ead8'); F(X + 6, Y + 22, 20, 3, '#f4ead8'); F(X + 15, Y + 12, 2, 13, '#f4ead8'); F(X + 2, Y + 1, 28, 4, '#f4ead8'); }
          else { F(X + 1, Y + 4, 4, 24, '#c9b48f'); F(X + 27, Y + 4, 4, 24, '#c9b48f'); F(X + 27, Y + 6, 3, 22, '#f4ead8'); F(X + 5, Y + 6, 3, 22, '#f4ead8'); } // swung open
        }
      } else if (k === ROAD) {
        F(X, Y, T, T, '#4f525b'); for (let q = 0; q < 5; q++) F(X + Math.floor(H(q) * 30), Y + Math.floor(H(q + 4) * 30), 2, 1, '#5b5e68');
        // lane markings: dashes down the middle of each road
        const ry = m.roadsY && m.roadsY.find((y) => ty >= y && ty <= y + 2);
        const vx = m.vx && m.vx.find((x) => tx >= x + 1 && tx <= x + 3);
        if (ry != null && vx == null && ty === ry + 1 && tx % 2 === 0) F(X + 6, Y + 15, 20, 3, '#f4efe4');
        if (vx != null && ry == null && tx === vx + 2 && ty % 2 === 0) F(X + 15, Y + 6, 3, 20, '#f4efe4');
        if (ry != null && ty === ry) F(X, Y, T, 3, '#8d887e');
        if (ry != null && ty === ry + 2) F(X, Y + 29, T, 3, '#8d887e');
      } else if (k === CROSS) { F(X, Y, T, T, '#4f525b'); for (let q = 0; q < 4; q++) F(X + 2, Y + 2 + q * 8, 28, 4, '#f4f4f8'); }
      else if (k === PAVE) { F(X, Y, T, T, '#b9b4aa'); F(X, Y, T, 1, '#d6d1c6'); F(X, Y, 1, T, '#d6d1c6'); F(X + 16, Y, 1, T, '#a8a399'); if (H(1) < 0.2) F(X + 4 + Math.floor(H(2) * 20), Y + 6 + Math.floor(H(3) * 18), 3, 2, '#9d988e'); }
      else if (k === ALLEY) { F(X, Y, T, T, '#7d7880'); for (let jj = 0; jj < 4; jj++) for (let ii = 0; ii < 4; ii++) { const v = H(ii + jj * 4 + 20); F(X + ii * 8 + (jj % 2 ? 4 : 0) - 2, Y + jj * 8 + 1, 7, 6, v < 0.3 ? '#8a8590' : v < 0.7 ? '#99949f' : '#a7a2ad'); } }
      else if (k === PATH) { lawn(0); F(X + 4, Y, 24, T, '#d9c7a1'); F(X + 4, Y, 2, T, '#c4b087'); F(X + 26, Y, 2, T, '#c4b087'); for (let q = 0; q < 4; q++) F(X + 7 + Math.floor(H(q) * 16), Y + Math.floor(H(q + 5) * 28), 3, 2, '#b89f74'); if (m.kind === 'park') { F(X, Y, T, T, '#d9c7a1'); for (let q = 0; q < 6; q++) F(X + Math.floor(H(q) * 29), Y + Math.floor(H(q + 5) * 29), 3, 2, '#c4b087'); } }
      else if (k === HOUSE) lawn(0);
      else if (k === HEDGE) { F(X, Y, T, T, '#2f6b4f'); for (let q = 0; q < 10; q++) F(X + Math.floor(H(q) * 28), Y + Math.floor(H(q + 11) * 28), 4, 3, q % 2 ? '#3f8f48' : '#58c063'); }
      else if (k === WATER) { F(X, Y, T, T, '#3d7fc4'); for (let q = 0; q < 3; q++) F(X + Math.floor(H(q) * 24), Y + Math.floor(H(q + 7) * 28), 6, 1, '#8fc6e8'); }
      else if (k === EXIT) { F(X, Y, T, T, '#d9c7a1'); F(X + 2, Y + 4, 3, 26, '#2b2236'); F(X + 27, Y + 4, 3, 26, '#2b2236'); }
      else lawn(1);
      // shoreline
      if (k === WATER) { if (m.get(tx, ty - 1) !== WATER) F(X, Y, T, 3, '#e9dcb8'); if (m.get(tx - 1, ty) !== WATER) F(X, Y, 3, T, '#e9dcb8'); if (m.get(tx + 1, ty) !== WATER) F(X + 29, Y, 3, T, '#e9dcb8'); if (m.get(tx, ty + 1) !== WATER) F(X, Y + 29, T, 3, '#e9dcb8'); }
    }
    chunks.set(key, cv); return cv;
  }
  function housePic(h, snowy) {
    if (!h.fake) h.fake = { seed: h.seed, cottage: { x0: 0, y0: 0, x1: h.w - 1, y1: h.h - 1, w: h.w, h: h.h, door: { x: h.door.x - h.x0, y: h.h - 1 }, back: null, style: h.style } };
    return G.EXT.cottage(h.fake, snowy);
  }
  function drawTree(K, tr, time) {
    const { ctx, cam } = K, FO = G.FOL, se = FO.season(), snowy = M.scene === 'arctic' || (G.state().outdoor && G.state().outdoor.snow > 0.3);
    const bx = Math.round((tr.x + 0.5) * T - cam.x), by = Math.round((tr.y + 1) * T - 6 - cam.y), sway = Math.sin(time * 1.4 + tr.ph) * 0.8;
    const vr = ((tr.x * 7 + tr.y * 13) % 6 + 6) % 6, sc = Math.max(7, Math.min(16, Math.round(tr.s * 10)));
    ctx.fillStyle = 'rgba(20,10,40,0.22)'; ctx.beginPath(); ctx.ellipse(bx, by + 2, 13 * tr.s, 5 * tr.s, 0, 0, 7); ctx.fill();
    if (tr.kind === 'bush') { const b = FO.bush(vr, sc, snowy, null, se); ctx.drawImage(b.cv, Math.round(bx - b.w / 2), by - b.h + 2); return; }
    if (tr.kind === 'pine') { const pn = FO.pine(vr, sc, snowy, se); ctx.drawImage(pn.cv, Math.round(bx - pn.w / 2), by - pn.base); return; }
    const t = FO.tree(vr, sc, snowy, se);
    ctx.drawImage(t.trunk, Math.round(bx - t.tw / 2), by - t.th + 1);
    ctx.drawImage(t.canopy, Math.round(bx - t.cw / 2 + sway), by - t.th - t.ch + Math.round(t.th * 0.55));
  }
  function drawBin(ctx, cam, b, time) {
    const X = Math.round(b.x * T + 4 - cam.x), Y = Math.round((b.y + 1) * T - 34 - cam.y), wob = b.lid ? Math.round(Math.sin(time * 18) * 1.5) : 0;
    const F = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(X + x, Y + y, w, h); };
    F(2, 30, 22, 3, 'rgba(20,10,40,0.25)');
    F(1, 8, 22, 24, '#1b1130'); F(2, 9, 20, 22, '#2f7a4f'); F(3, 9, 3, 22, '#3f9b62'); F(17, 10, 4, 20, '#256240');
    F(0, 4 - (b.lid ? 3 : 0) + wob, 24, 5, '#1b1130'); F(1, 5 - (b.lid ? 3 : 0) + wob, 22, 3, '#3f9b62');
    F(2, 28, 4, 4, '#1b1130'); F(18, 28, 4, 4, '#1b1130');
    if (b.spill > 0) { ctx.globalAlpha = Math.min(1, b.spill * 2); F(22, 28, 10, 3, '#c9c2b0'); F(26, 26, 4, 3, '#e8d4a0'); F(-6, 30, 6, 2, '#9fb8d0'); ctx.globalAlpha = 1; }
  }
  function drawLamp(ctx, cam, l) { const X = Math.round(l.x * T - cam.x), Y = Math.round((l.y + 1) * T - cam.y); ctx.fillStyle = '#3d3d4a'; ctx.fillRect(X - 1, Y - 44, 3, 42); ctx.fillRect(X - 5, Y - 48, 11, 5); ctx.fillStyle = '#ffe29a'; ctx.fillRect(X - 4, Y - 44, 9, 2); ctx.fillStyle = 'rgba(20,10,40,0.25)'; ctx.fillRect(X - 3, Y - 2, 8, 2); }
  function drawBench(ctx, cam, b) { const X = Math.round(b.x * T - cam.x), Y = Math.round(b.y * T - cam.y); const F = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(X + x, Y + y, w, h); }; F(2, 26, 60, 4, 'rgba(20,10,40,0.25)'); F(4, 8, 56, 5, '#8a5a35'); F(4, 15, 56, 6, '#a8794d'); F(4, 15, 56, 1, '#c99a6a'); F(6, 21, 3, 7, '#3d3d4a'); F(55, 21, 3, 7, '#3d3d4a'); F(6, 6, 3, 9, '#3d3d4a'); F(55, 6, 3, 9, '#3d3d4a'); }

  // snow, trodden tracks, frost and a frozen pond, over the ground
  function groundCover(s, m, ctx, cam, VW, VH) {
    const o = s.outdoor; if (!o) return;
    const cm = Math.max(o.snowCm || 0, m.scene === 'arctic' ? 18 : 0), snow = Math.max(o.snow || 0, m.scene === 'arctic' ? 0.5 : 0), fr = o.frost || 0;
    if (snow < 0.02 && fr < 0.04) return;
    const x0 = Math.floor(cam.x / T), y0 = Math.floor(cam.y / T), x1 = Math.ceil((cam.x + VW) / T), y1 = Math.ceil((cam.y + VH) / T);
    const F = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const k = m.get(tx, ty), X = tx * T - cam.x, Y = ty * T - cam.y, H = (a) => hashN(tx, ty, a);
      if (k === HOUSE || k === HEDGE) continue;
      if (k === WATER) { if (fr > 0.3 || cm > 0.5) { F(X, Y, T, T, `rgba(220,236,250,${Math.min(0.85, 0.3 + fr * 0.4 + snow * 0.4)})`); F(X + Math.floor(H(1) * 20), Y + Math.floor(H(2) * 28), 10, 1, '#ffffffaa'); } continue; }
      if (snow > 0.02) {
        const road = k === ROAD || k === CROSS, f = snowF(k);
        // fences, gates and railings stay visible with snow banked along their foot
        const pe = k === PARK && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => { const q = m.get(tx + a, ty + c); return q !== PARK && q !== PGATE; });
        if (k === FENCE || k === GATE || k === PGATE || pe) { F(X, Y, T, T, `rgba(250,252,255,${snow * 0.6})`); F(X, Y + 27, T, 5, `rgba(250,252,255,${Math.min(0.95, snow)})`); continue; }
        if (road) { F(X, Y, T, T, `rgba(214,220,232,${snow * 0.5})`); if (H(3) < 0.5) F(X, Y + 10 + Math.floor(H(4) * 12), T, 2, `rgba(120,126,140,${snow * 0.5})`); }
        else F(X, Y, T, T, `rgba(250,252,255,${Math.min(0.96, snow * (f < 1 ? 0.75 : 0.82 + Math.min(1, cm / 10) * 0.14))})`);
        if (!road && cm > 5 && f === 1 && H(5) < 0.4) { const dx = Math.floor(H(6) * 18), dy = Math.floor(H(7) * 24); F(X + dx, Y + dy + 3, 12, 1, 'rgba(170,188,220,0.55)'); F(X + dx + 2, Y + dy, 8, 2, '#ffffff'); }
        const pv = tpack.get(tx + ty * 4096) || 0;
        if (pv > 0.05 && !road) { F(X + 3, Y + 3, 26, 26, `rgba(150,166,198,${0.12 + pv * 0.33})`); for (let i = 0; i < 2 + Math.floor(pv * 4); i++) { const fx = X + 6 + Math.floor(H(i + 50) * 18), fy = Y + 4 + Math.floor(H(i + 51) * 22); F(fx, fy, 3, 4, 'rgba(110,126,165,0.55)'); F(fx + 5, fy + 3, 3, 4, 'rgba(110,126,165,0.45)'); } }
      } else if (fr > 0.04) {
        const grass = k === GRASS || k === LAWN || k === PARK || k === BED || k === FENCE || k === GATE;
        F(X, Y, T, T, `rgba(228,238,252,${fr * (grass ? 0.3 : 0.14)})`);
        ctx.fillStyle = '#f6faff'; for (let i = 0; i < Math.round(fr * (grass ? 16 : 5)); i++) ctx.fillRect(Math.round(X + H(i + 70) * 31), Math.round(Y + H(i + 90) * 31), i % 3 ? 1 : 2, 1);
      }
    }
  }
  TW.frame = function (s, ui, time, dt) {
    const K = G.render.kit(), { ctx, cv, cam } = K, p = s.player;
    if (!M || lastWhere !== p.where) load(s, p.where);
    const m = M, VW = cv.width, VH = cv.height, MW = m.W * T, MH = m.H * T;
    const tx = G.clamp(p.x - VW / 2, 0, Math.max(0, MW - VW)), ty = G.clamp(p.y - VH / 2, 0, Math.max(0, MH - VH));
    cam.x += (tx - cam.x) * Math.min(1, dt * 8); cam.y += (ty - cam.y) * Math.min(1, dt * 8);
    if (Math.abs(tx - cam.x) > 300 || Math.abs(ty - cam.y) > 300) { cam.x = tx; cam.y = ty; }
    cam.x = Math.round(cam.x); cam.y = Math.round(cam.y);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#2f6b4f'; ctx.fillRect(0, 0, VW, VH);
    // ground
    const c0 = Math.floor(cam.x / (CH * T)), c1 = Math.floor((cam.x + VW) / (CH * T)), r0 = Math.floor(cam.y / (CH * T)), r1 = Math.floor((cam.y + VH) / (CH * T));
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) ctx.drawImage(chunk(m, cx, cy), cx * CH * T - cam.x, cy * CH * T - cam.y);
    const pseudoW = { scene: m.scene, out: null };
    groundCover(s, m, ctx, cam, VW, VH);
    K.outsideWeather(pseudoW, time, VW, VH, 0, 0, false);
    const snowy = m.scene === 'arctic' || (s.outdoor && s.outdoor.snow > 0.3), frost = (s.outdoor && s.outdoor.frost) || 0;
    const vis = (x, y, pad) => x > cam.x - pad && x < cam.x + VW + pad && y > cam.y - pad && y < cam.y + VH + pad * 2;
    // y-sorted: houses, trees, people, cars, pets, bins, lamps
    const items = [];
    for (const h of m.houses) if (vis((h.x0 + h.w / 2) * T, (h.y0 + h.h) * T, h.w * T)) items.push({ by: (h.y0 + h.h) * T, f: () => { const pic = housePic(h, snowy), X = Math.round(h.x0 * T - 6 - cam.x), Y = Math.round(h.y0 * T - 18 - cam.y); ctx.drawImage(pic.cv, X, Y); G.render.frostPic(ctx, h.fake, pic, X, Y, snowy, frost); } });
    for (const tr of m.trees) if (vis((tr.x + 0.5) * T, (tr.y + 1) * T, 90)) items.push({ by: (tr.y + 1) * T - 6, f: () => drawTree(K, tr, time) });
    for (const b of m.bins) if (vis(b.x * T, b.y * T, 40)) items.push({ by: (b.y + 1) * T - 2, f: () => drawBin(ctx, cam, b, time) });
    for (const l of m.lamps) if (vis(l.x * T, l.y * T, 60)) items.push({ by: (l.y + 1) * T - 1, f: () => drawLamp(ctx, cam, l) });
    for (const b of m.benches || []) items.push({ by: (b.y + 1) * T - 4, f: () => drawBench(ctx, cam, b) });
    for (const n of npcs) if (n.state !== 'home' && vis(n.x, n.y, 60)) items.push({ by: n.y, f: () => { const moving = n.state === 'walk' && n.path && n.path.length; drawPerson(ctx, cam, n.look, n.dir, moving ? 1 + Math.floor(n.walkD / 12) % 4 : 0, n.x, n.y); if (n.state === 'garden' && n.chore === 'water') drawCan(ctx, cam, n, time); } });
    for (const c of cats.concat(dogs)) if (vis(c.x, c.y, 40)) items.push({ by: c.y, f: () => { const act = c.act === 'sniff' ? 'play' : c.act; const save = c.act; c.act = act; G.pets.draw(ctx, cam, c, time); c.act = save; } });
    for (const c of cars) if (vis(c.x, c.y, 80)) items.push({ by: c.y + 12, f: () => drawCar(ctx, cam, c) });
    for (const c of s.pets || []) if (c.walk) items.push({ by: c.y, f: () => G.pets.draw(ctx, cam, c, time) });
    items.push({ by: p.y + 1, f: () => K.drawPlayer(s, time, { yardTrees: [] }, snowy) });
    if (ball && ball.state !== 'held') items.push({ by: ball.y, f: () => drawBall(ctx, cam, ball) });
    items.sort((a, b) => a.by - b.by);
    for (const it of items) it.f();
    // the throw: a bar that fills while you hold the button
    if (charge) { const k = Math.min(1, 0.15 + charge.t / 1.2), X = Math.round(p.x - 14 - cam.x), Y = Math.round(p.y - 58 - cam.y); ctx.fillStyle = '#1b1130'; ctx.fillRect(X - 1, Y - 1, 30, 6); ctx.fillStyle = k < 0.5 ? '#7dff9b' : k < 0.85 ? '#ffd166' : '#ff7b5c'; ctx.fillRect(X, Y, Math.round(28 * k), 4); }
    if (TW.hasBall() && !charge) drawBall(ctx, cam, { x: p.x + (p.dir === 'left' ? -9 : 9), y: p.y - 14, z: 0, small: true });
    K.outsideWeather(pseudoW, time, VW, VH, 0, 0, true);
    const hour = (s.gameTime / 3600) % 24;
    K.weatherGrade(pseudoW, VW, VH, hour, time);
    // night: lit windows, street lamps, headlights
    const dark = G.render.darkness(hour);
    if (dark > 0) {
      const { light, lctx } = K;
      lctx.globalCompositeOperation = 'source-over'; lctx.clearRect(0, 0, VW, VH); lctx.fillStyle = `rgba(14,10,46,${dark})`; lctx.fillRect(0, 0, VW, VH);
      lctx.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, a) => { const g = lctx.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = g; lctx.fillRect(x - r, y - r, r * 2, r * 2); };
      const lit = [];
      for (const l of m.lamps) { const X = l.x * T - cam.x, Y = (l.y + 1) * T - 44 - cam.y; if (X > -90 && Y > -90 && X < VW + 90 && Y < VH + 120) { hole(X, Y + 30, 70, 0.8); lit.push([X, Y + 24, 60]); } }
      for (const h of m.houses) { const pic = h.fake && h.fake.cottage.pic; if (!pic) continue; const ox = h.x0 * T - cam.x, oy = h.y0 * T - cam.y; if (ox < -400 || oy < -300 || ox > VW + 100 || oy > VH + 100) continue; for (const [x, y, ww, hh] of pic.wins) { if (hashN(x + h.id, y, 5) > 0.75) continue; hole(ox + x + ww / 2, oy + y + hh / 2, Math.max(ww, hh) + 6, 0.85); } hole(ox + pic.lamp[0], oy + pic.lamp[1], 34, 0.7); }
      for (const c of cars) { const X = c.x - cam.x + Math.cos(c.a) * 40, Y = c.y - cam.y + Math.sin(c.a) * 40; hole(X, Y, 34, 0.7); }
      hole(p.x - cam.x, p.y - 14 - cam.y, 50, 0.55);
      ctx.drawImage(light, 0, 0);
      ctx.fillStyle = `rgba(255,205,120,${Math.min(0.85, dark * 1.3)})`;
      for (const h of m.houses) { const pic = h.fake && h.fake.cottage.pic; if (!pic) continue; const ox = h.x0 * T - cam.x, oy = h.y0 * T - cam.y; if (ox < -400 || oy < -300 || ox > VW + 100 || oy > VH + 100) continue; for (const [x, y, ww, hh] of pic.wins) if (hashN(x + h.id, y, 5) <= 0.75) ctx.fillRect(Math.round(ox + x), Math.round(oy + y), ww, hh); }
      ctx.globalCompositeOperation = 'lighter';
      for (const [x, y, r] of lit) { const g = ctx.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, '#ffd27a40'); g.addColorStop(1, '#ffd27a00'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
      ctx.globalCompositeOperation = 'source-over';
    }
    K.vignette(VW, VH);
    K.drawTransition(VW, VH, time, dt);
    if (G.render.gfx().retro) K.retroFilter(VW, VH);
  };
  function drawBall(ctx, cam, b) {
    const X = Math.round(b.x - cam.x), Y = Math.round(b.y - cam.y);
    if (!b.small) { ctx.fillStyle = 'rgba(20,10,40,0.3)'; ctx.beginPath(); ctx.ellipse(X, Y, 4, 1.6, 0, 0, 7); ctx.fill(); }
    const Z = Math.round(b.z || 0);
    ctx.fillStyle = '#1b1130'; ctx.fillRect(X - 3, Y - 6 - Z, 6, 6); ctx.fillStyle = '#c8f04a'; ctx.fillRect(X - 2, Y - 5 - Z, 4, 4); ctx.fillStyle = '#f4ffd0'; ctx.fillRect(X - 2, Y - 5 - Z, 1, 1);
  }
  function drawCan(ctx, cam, n, time) {
    const X = Math.round(n.x + 8 - cam.x), Y = Math.round(n.y - 20 - cam.y);
    ctx.fillStyle = '#1b1130'; ctx.fillRect(X - 1, Y - 1, 10, 8); ctx.fillStyle = '#6cc3ff'; ctx.fillRect(X, Y, 8, 6); ctx.fillRect(X + 8, Y - 2, 4, 2);
    ctx.fillStyle = '#bfe6ff'; for (let i = 0; i < 3; i++) { const ph = (time * 2 + i / 3) % 1; ctx.fillRect(X + 12 + i, Math.round(Y + ph * 14), 1, 2); }
  }

  // for tests and the minimap
  TW._debug = () => ({ M, town, npcs, cars, cats, dogs, ball, passers });
})(window.G);

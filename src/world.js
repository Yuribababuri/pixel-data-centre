// Random floor-plan generator and tile queries.
// A building is split into rooms (binary space partition), rooms are joined with doors, each room gets a
// type (living room, kitchen, server hall...) and some furniture. The plan is rebuilt from its seed on load;
// only furniture positions are saved because the player can move furniture around.
(function (G) {
  const T = (G.TILE = 32);
  G.SNAP = 4; // machines and furniture snap to quarter tiles
  const VOID = 0, WALL = 1, FLOOR = 2, DOOR = 3, GRASS = 4;
  G.TILES = { VOID, WALL, FLOOR, DOOR, GRASS };
  const YM = (G.YARD = 8); // the garden reaches this many tiles out from the building on every side (fence on the edge)

  // ---------------------------------------------------------------- room styles
  // floor pattern, two floor colours, wall face colour, wall trim, is it a big open room for machines
  G.ROOMS = {
    living: { name: 'Living Room', floor: 'wood', c: ['#c8935e', '#b9834f'], wall: '#f3d9b1', trim: '#e2bf8d', rug: true },
    bedroom: { name: 'Bedroom', floor: 'carpet', c: ['#a7c5eb', '#9bb9df'], wall: '#ffd6e0', trim: '#f0b8c6', rug: true },
    kitchen: { name: 'Kitchen', floor: 'checker', c: ['#f4f1ea', '#d9d4e8'], wall: '#c9f2c7', trim: '#a5dba2' },
    bathroom: { name: 'Bathroom', floor: 'tile', c: ['#dff3ff', '#c4e4f5'], wall: '#bde0fe', trim: '#94c6ee' },
    office: { name: 'Home Office', floor: 'wood', c: ['#b08968', '#a07a5a'], wall: '#e8e1d5', trim: '#cfc4b0', rug: true },
    garage: { name: 'Garage', floor: 'concrete', c: ['#a3a3a8', '#9a9aa0'], wall: '#d2d2d6', trim: '#b4b4bb' },
    hall: { name: 'Warehouse Floor', floor: 'concrete', c: ['#8d9096', '#868990'], wall: '#b0b6be', trim: '#949aa3', lines: true },
    storage: { name: 'Storage', floor: 'concrete', c: ['#9b958a', '#938d82'], wall: '#c2b8a3', trim: '#a89e88' },
    loading: { name: 'Loading Bay', floor: 'concrete', c: ['#8a8f99', '#848993'], wall: '#a5adb8', trim: '#8a929d', hazard: true },
    breakroom: { name: 'Break Room', floor: 'checker', c: ['#ffe8b8', '#f5d79c'], wall: '#ffcf99', trim: '#f0b577' },
    openoffice: { name: 'Open Office', floor: 'carpet', c: ['#6b7fa8', '#64779f'], wall: '#e3e7ef', trim: '#c5ccdb' },
    meeting: { name: 'Meeting Room', floor: 'carpet', c: ['#7c6b9e', '#746394'], wall: '#ece4f7', trim: '#d2c4e8', rug: true },
    lobby: { name: 'Lobby', floor: 'marble', c: ['#ece7de', '#ddd6ca'], wall: '#d8cbb8', trim: '#bfae96', rug: true },
    serverhall: { name: 'Server Hall', floor: 'raised', c: ['#b3bac6', '#a9b0bd'], wall: '#dfe6ee', trim: '#c2ccd8' },
    cooling: { name: 'Cooling Plant', floor: 'raised', c: ['#a3bccc', '#9ab3c3'], wall: '#cfe8f5', trim: '#a9cfe3' },
    noc: { name: 'Control Room', floor: 'carpet', c: ['#3f4a63', '#3a445c'], wall: '#5b6680', trim: '#4a546c' },
  };
  const THEMES = {
    house: { min: 4, maxArea: 42, hall: null, first: 'living', types: ['office', 'bedroom', 'kitchen', 'bathroom', 'garage', 'bedroom', 'office'] },
    warehouse: { min: 4, maxArea: 48, hall: 'hall', first: 'office', types: ['breakroom', 'storage', 'loading', 'bathroom', 'storage', 'office'] },
    office: { min: 4, maxArea: 55, hall: 'openoffice', first: 'lobby', types: ['meeting', 'breakroom', 'serverhall', 'bathroom', 'meeting', 'office'] },
    datacentre: { min: 5, maxArea: 70, hall: 'serverhall', first: 'lobby', types: ['serverhall', 'cooling', 'noc', 'breakroom', 'storage', 'serverhall'] },
  };

  // ---------------------------------------------------------------- furniture
  // w/h = footprint in tiles. light = glows at night. say = what you get when you press E on it.
  G.DECOR = {
    sofa: { w: 2, h: 1, name: 'Sofa', say: ['So comfy...', 'Found $1 in the cushions!'] },
    tv: { w: 2, h: 1, name: 'TV', say: ['Breaking news: local data centre is adorable.', 'A cooking show. Now you are hungry.'] },
    plant: { w: 1, h: 1, name: 'Plant', say: ['You water the plant. It looks happy.', 'Leafy!'] },
    lamp: { w: 1, h: 1, name: 'Lamp', light: '#ffd27a', say: ['Click.'] },
    bookshelf: { w: 2, h: 1, name: 'Bookshelf', say: ['"Cooling for Dummies". A classic.', '"The Art of Overclocking", vol. 3'] },
    bed: { w: 1, h: 2, name: 'Bed', say: ['Not now, the servers need you!', 'A quick nap... no, back to work.'] },
    wardrobe: { w: 1, h: 1, name: 'Wardrobe', say: ['So many hoodies.'] },
    fridge: { w: 1, h: 1, name: 'Fridge', say: ['Energy drinks. Lots of energy drinks.', 'Leftover pizza!'] },
    counter: { w: 2, h: 1, name: 'Counter', say: ['Crumbs everywhere.'] },
    stove: { w: 1, h: 1, name: 'Stove', say: ['Instant noodles: the fuel of sysadmins.'] },
    table: { w: 2, h: 1, name: 'Table', say: ['A nice table.'] },
    bath: { w: 2, h: 1, name: 'Bathtub', say: ['A rubber duck looks at you.'] },
    toilet: { w: 1, h: 1, name: 'Toilet', say: ['Occupied. By a spider.'] },
    desk: { w: 2, h: 1, name: 'Desk', light: '#8fd3ff', say: ['Someone left a sticky note: "password123".', '42 unread emails.'] },
    crate: { w: 1, h: 1, name: 'Crate', say: ['Packing peanuts!'] },
    pallet: { w: 2, h: 1, name: 'Pallet of boxes', say: ['Boxes of cables. Every cable ever.'] },
    shelf: { w: 2, h: 1, name: 'Racking', say: ['Spare screws, sorted by vibe.'] },
    forklift: { w: 2, h: 1, name: 'Forklift', say: ['Beep beep beep.'] },
    vending: { w: 1, h: 1, name: 'Vending machine', light: '#9fe8ff', say: ['Bought a snack. Crunch!', 'It ate your coin.'] },
    coffee: { w: 1, h: 1, name: 'Coffee machine', say: ['Fresh coffee! You feel turbo-charged.'] },
    crac: { w: 2, h: 1, name: 'Air conditioner', say: ['Whooosh. Nice and chilly.'] },
    chiller: { w: 2, h: 1, name: 'Chiller', say: ['The pipes hum happily.'] },
    extinguisher: { w: 1, h: 1, name: 'Fire extinguisher', say: ['Hopefully never needed.'] },
    reception: { w: 2, h: 1, name: 'Reception desk', say: ['"Please ring for service." *ding*'] },
    toolbox: { w: 1, h: 1, name: 'Toolbox', say: ['A screwdriver for every screw.'] },
    car: { w: 3, h: 2, name: 'Car', say: ['Your trusty little car.'] },
    // garden things (outdoor: they live on the lawn)
    waterbutt: { w: 1, h: 1, name: 'Water butt', outdoor: true, say: [] },
    tap: { w: 1, h: 1, name: 'Outdoor tap', outdoor: true, say: [] },
    compost: { w: 1, h: 1, name: 'Compost bin', outdoor: true, say: [] },
    bench: { w: 2, h: 1, name: 'Garden bench', outdoor: true, say: ['You sit for a moment and listen to the servers hum.', 'Lovely day for it.'] },
    mailbox: { w: 1, h: 1, name: 'Mailbox', outdoor: true, say: [] },
    lamppost: { w: 1, h: 1, name: 'Garden lamp', outdoor: true, light: '#ffd27a', say: ['It switches on at dusk.'] },
    birdbath: { w: 1, h: 1, name: 'Bird bath', outdoor: true, say: [] },
    gnome: { w: 1, h: 1, name: 'Garden gnome', outdoor: true, say: ['He has seen things.', 'The gnome approves of your server uptime.'] },
    snowman: { w: 1, h: 1, name: 'Snowman', outdoor: true, say: [] },
    shedshelf: { w: 1, h: 1, name: 'Storage shelf', say: ['Seed packets, spare fans and a very old router.'] },
  };
  const ROOM_DECOR = {
    living: ['sofa', 'tv', 'plant', 'lamp', 'bookshelf', 'plant'],
    bedroom: ['bed', 'wardrobe', 'lamp', 'plant'],
    kitchen: ['fridge', 'counter', 'stove', 'table'],
    bathroom: ['bath', 'toilet', 'plant'],
    office: ['desk', 'bookshelf', 'plant', 'lamp'],
    garage: ['car', 'toolbox', 'shelf', 'crate'],
    hall: ['crate', 'pallet', 'shelf', 'forklift', 'crate', 'pallet'],
    storage: ['shelf', 'crate', 'crate', 'pallet', 'shelf'],
    loading: ['pallet', 'crate', 'forklift', 'crate'],
    breakroom: ['vending', 'coffee', 'table', 'sofa', 'plant'],
    openoffice: ['desk', 'desk', 'plant', 'bookshelf', 'desk', 'plant'],
    meeting: ['table', 'plant', 'tv'],
    lobby: ['reception', 'plant', 'sofa', 'plant'],
    serverhall: ['crac', 'extinguisher', 'crac'],
    cooling: ['chiller', 'chiller', 'extinguisher', 'crac'],
    noc: ['desk', 'desk', 'tv', 'coffee'],
  };

  // ---------------------------------------------------------------- generator
  function generate(B, seed) {
    const b = B.id;
    const th = THEMES[B.theme];
    const r = G.rng(seed);
    const W = B.w, H = B.h;
    const tiles = new Uint8Array(W * H).fill(WALL);
    const roomOf = new Int16Array(W * H).fill(-1);
    const leaves = [];
    const MIN = th.min;

    function split(x0, y0, x1, y1, depth) {
      const iw = x1 - x0 - 1, ih = y1 - y0 - 1;
      const canV = iw >= MIN * 2 + 1, canH = ih >= MIN * 2 + 1;
      const big = iw * ih > th.maxArea * (0.7 + r() * 0.6);
      if ((!canV && !canH) || (!big && depth > 0)) { leaves.push({ x0, y0, x1, y1 }); return; }
      let vert = canV && (!canH || iw > ih * 1.2 || (ih <= iw * 1.2 && r() < 0.5));
      if (vert) { const k = x0 + MIN + 1 + Math.floor(r() * (iw - MIN * 2)); split(x0, y0, k, y1, depth + 1); split(k, y0, x1, y1, depth + 1); }
      else { const k = y0 + MIN + 1 + Math.floor(r() * (ih - MIN * 2)); split(x0, y0, x1, k, depth + 1); split(x0, k, x1, y1, depth + 1); }
    }
    if (th.hall) {
      // a big open hall takes ~55-65% of the building, the rest becomes smaller rooms
      const hw = Math.floor((W - 1) * (0.55 + r() * 0.1));
      const left = r() < 0.5;
      if (left) { leaves.push({ x0: 0, y0: 0, x1: hw, y1: H - 1, hall: true }); split(hw, 0, W - 1, H - 1, 0); }
      else { leaves.push({ x0: W - 1 - hw, y0: 0, x1: W - 1, y1: H - 1, hall: true }); split(0, 0, W - 1 - hw, H - 1, 0); }
    } else split(0, 0, W - 1, H - 1, 0);

    // assign room types
    const order = leaves.map((l, i) => i).sort((a, b2) => area(leaves[b2]) - area(leaves[a]));
    const pool = th.types.slice();
    const rooms = leaves.map((l, i) => ({ id: i, x0: l.x0, y0: l.y0, x1: l.x1, y1: l.y1, type: null }));
    let firstDone = false;
    for (const i of order) {
      const rm = rooms[i];
      if (leaves[i].hall) rm.type = th.hall;
      else if (!firstDone) { rm.type = th.first; firstDone = true; }
      else rm.type = pool.length ? pool.splice(Math.floor(r() * Math.min(3, pool.length)), 1)[0] : G.pick(r, th.types);
    }
    for (const rm of rooms) for (let y = rm.y0 + 1; y < rm.y1; y++) for (let x = rm.x0 + 1; x < rm.x1; x++) { tiles[y * W + x] = FLOOR; roomOf[y * W + x] = rm.id; }

    // doors: spanning tree over neighbouring rooms, plus a few extra loops
    const edges = [];
    for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
      const a = rooms[i], c = rooms[j];
      if (a.x1 === c.x0 || c.x1 === a.x0) {
        const x = a.x1 === c.x0 ? a.x1 : c.x1;
        const lo = Math.max(a.y0, c.y0) + 1, hi = Math.min(a.y1, c.y1) - 1;
        if (hi - lo >= 1) edges.push({ i, j, x, lo, hi, v: true });
      }
      if (a.y1 === c.y0 || c.y1 === a.y0) {
        const y = a.y1 === c.y0 ? a.y1 : c.y1;
        const lo = Math.max(a.x0, c.x0) + 1, hi = Math.min(a.x1, c.x1) - 1;
        if (hi - lo >= 1) edges.push({ i, j, y, lo, hi, v: false });
      }
    }
    for (let k = edges.length - 1; k > 0; k--) { const q = Math.floor(r() * (k + 1)); [edges[k], edges[q]] = [edges[q], edges[k]]; }
    const parent = rooms.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const doors = [];
    for (const e of edges) {
      const a = find(e.i), c = find(e.j);
      if (a !== c || r() < 0.2) {
        parent[a] = c;
        const wide = (leaves[e.i].hall || leaves[e.j].hall) && e.hi - e.lo >= 5;
        const mid = Math.floor((e.lo + e.hi) / 2);
        for (let d = 0; d < (wide ? 2 : 1); d++) {
          const p = e.v ? [e.x, mid + d] : [mid + d, e.y];
          tiles[p[1] * W + p[0]] = DOOR;
          doors.push({ x: p[0], y: p[1], v: e.v });
        }
      }
    }
    // windows along the outer top wall, front door on the bottom wall
    const windows = [];
    for (let x = 2; x < W - 2; x++) if (tiles[W + x] === FLOOR && tiles[W + x - 1] === FLOOR && tiles[W + x + 1] === FLOOR && x % 4 === 2) windows.push({ x, y: 0 });
    const spawnRoom = rooms.find((rm) => rm.type === th.first) || rooms[0];
    // rugs (decals)
    const rugs = [];
    for (const rm of rooms) if (G.ROOMS[rm.type].rug && rm.x1 - rm.x0 >= 6 && rm.y1 - rm.y0 >= 5 && r() < 0.8) {
      const rw = Math.min(4, rm.x1 - rm.x0 - 3), rh = Math.min(3, rm.y1 - rm.y0 - 3);
      rugs.push({ x: Math.floor((rm.x0 + rm.x1 - rw) / 2) + 1, y: Math.floor((rm.y0 + rm.y1 - rh) / 2) + 1, w: rw, h: rh, c: G.pick(r, ['#e76f51', '#2a9d8f', '#8e7dbe', '#f4a261', '#e9c46a']) });
    }
    // a front door out to the garden, in the widest room touching the bottom wall (no extra random numbers
    // are drawn here so older floor plans stay exactly the same)
    const bottomRooms = rooms.filter((rm) => rm.y1 === H - 1).sort((a, c) => (c.x1 - c.x0) - (a.x1 - a.x0));
    const fr = bottomRooms.includes(spawnRoom) ? spawnRoom : bottomRooms[0];
    const frontDoor = fr ? { x: Math.floor((fr.x0 + fr.x1) / 2), y: H - 1 } : null;
    if (frontDoor) tiles[frontDoor.y * W + frontDoor.x] = DOOR;
    // the plot around the building. Houses: a detached house with garden all round, a terraced house on a
    // street (small front garden, big back garden onto an alley, neighbours either side) or a house by the
    // woods. Other buildings get a hard-standing yard in an industrial estate, business park or campus.
    // (its own random stream, so floor plans stay the same)
    const sr = G.rng(seed ^ 0x3c1a5);
    let site;
    if (B.theme === 'house') {
      const kind = B.scene === 'moon' ? 'detached' : G.pick(sr, ['detached', 'street', 'street', 'woods']);
      site = kind === 'street' ? { kind, l: 2, r: 2, t: 9, b: 3 } : { kind, l: 8, r: 8, t: 8, b: 8 };
      site.forest = kind === 'woods' ? G.pick(sr, [['l'], ['r'], ['t'], ['l', 't'], ['r', 't']]) : sr() < 0.3 ? [G.pick(sr, ['l', 'r'])] : [];
      site.road = kind !== 'woods' || sr() < 0.5;
    } else site = { kind: B.theme, l: 6, r: 6, t: 5, b: 7, forest: [], road: true };
    site.garden = B.theme === 'house';
    // terraced houses also get a back door out to the back garden
    let backDoor = null;
    if (site.kind === 'street') {
      const topRooms = rooms.filter((rm) => rm.y0 === 0).sort((a, c) => (c.x1 - c.x0) - (a.x1 - a.x0));
      if (topRooms[0]) { const rm = topRooms[0]; let bx = Math.floor((rm.x0 + rm.x1) / 2); if (windows.some((q) => q.x === bx)) bx++; backDoor = { x: bx, y: 0 }; tiles[bx] = DOOR; const wi = windows.findIndex((q) => Math.abs(q.x - bx) <= 0); if (wi >= 0) windows.splice(wi, 1); }
    }
    return { b, seed, W, H, tiles, roomOf, rooms, doors, windows, frontDoor, backDoor, rugs, spawnRoom, theme: B.theme, scene: B.scene, r, site };
  }
  const area = (l) => (l.x1 - l.x0 - 1) * (l.y1 - l.y0 - 1);

  // furniture placed once for a new building; stored in the save so it can be moved
  function furnish(w) {
    const r = G.rng(w.seed ^ 0x9e3779b9);
    const decor = [];
    const blocked = new Set();
    const key = (x, y) => x + ',' + y;
    for (const d of w.doors) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) blocked.add(key(d.x + dx, d.y + dy));
    for (const d of [w.frontDoor, w.backDoor]) if (d) for (let dy = -2; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) blocked.add(key(d.x + dx, d.y + dy)); // a clear way in from outside
    const free = (x, y, fw, fh, rm) => {
      for (let yy = y; yy < y + fh; yy++) for (let xx = x; xx < x + fw; xx++) {
        if (xx <= rm.x0 || yy <= rm.y0 || xx >= rm.x1 || yy >= rm.y1) return false;
        if (blocked.has(key(xx, yy))) return false;
      }
      return true;
    };
    for (const rm of w.rooms) {
      const list = ROOM_DECOR[rm.type] || [];
      const isHall = rm.type === 'hall' || rm.type === 'serverhall' || rm.type === 'openoffice';
      const extra = isHall ? Math.floor(((rm.x1 - rm.x0) * (rm.y1 - rm.y0)) / 60) : 0;
      const wanted = list.concat(Array.from({ length: extra }, () => G.pick(r, list)));
      for (const kind of wanted) {
        const D = G.DECOR[kind];
        for (let tries = 0; tries < 40; tries++) {
          // prefer spots hugging the top wall (looks natural in 3/4 view), else any wall
          const top = r() < 0.65;
          const x = rm.x0 + 1 + Math.floor(r() * (rm.x1 - rm.x0 - D.w));
          const y = top ? rm.y0 + 1 : rm.y0 + 1 + Math.floor(r() * (rm.y1 - rm.y0 - D.h));
          const touches = y === rm.y0 + 1 || x === rm.x0 + 1 || x + D.w === rm.x1 || y + D.h === rm.y1;
          if (!touches || !free(x, y, D.w, D.h, rm)) continue;
          if (isHall && !(y === rm.y0 + 1 || y + D.h === rm.y1)) continue; // keep hall middles clear for machines
          decor.push({ id: G.uid(), kind, x, y });
          for (let yy = y - 1; yy <= y + D.h; yy++) for (let xx = x - 1; xx <= x + D.w; xx++) if (yy >= y && yy < y + D.h && xx >= x && xx < x + D.w) blocked.add(key(xx, yy));
          // leave a walkway in front
          for (let xx = x; xx < x + D.w; xx++) blocked.add(key(xx, y + D.h));
          break;
        }
      }
    }
    return decor;
  }

  // the little house seen from the garden: a few tiles wide, centred on the front door (and the back door)
  function makeCottage(w) {
    const r = G.rng(w.seed ^ 0xc0773), fd = w.frontDoor || { x: w.W >> 1, y: w.H - 1 };
    const xs = [fd.x].concat(w.backDoor ? [w.backDoor.x] : []);
    const lo = Math.min(...xs), hi = Math.max(...xs);
    let ew = Math.max(7 + Math.floor(r() * 3) * 2, hi - lo + 5); ew = Math.min(ew, w.W);
    const eh = Math.min(w.H - 1, 5);
    let x0 = Math.round((lo + hi) / 2 - ew / 2);
    x0 = Math.max(0, Math.min(w.W - ew, x0));
    if (x0 > lo - 1) x0 = Math.max(0, lo - 1); if (x0 + ew - 1 < hi + 1) x0 = Math.min(w.W - ew, hi + 1 - ew + 1);
    // the outside is its own little plot, laid out below the inside (the two never share tiles): a back
    // garden, the cottage, then a front garden down to the road. The garden is sized to the cottage.
    const S = w.site, street = S.kind === 'street';
    const side = street ? 5 : 4, back = street ? 8 : 6, front = street ? 4 : 6;
    const Tp = w.H + 2, y0 = Tp + 1 + back, y1 = y0 + eh - 1, B = y1 + front + 1;
    const L = x0 - side - 1, R = x0 + ew - 1 + side + 1;
    S.l = -L; S.r = R - w.W + 1; S.t = -Tp; S.b = B - w.H + 1;
    const pick = (a) => a[Math.floor(r() * a.length)];
    const style = {
      wall: pick(['#f4e6c8', '#f7d9d6', '#d9ecf2', '#e3eed6', '#c96a4e', '#f2efe6', '#efd59a']),
      roof: pick([['#c0583a', '#e07a52'], ['#4e5b78', '#6d7c9c'], ['#7a5a3a', '#a07a4c'], ['#3f7a5a', '#5a9c74'], ['#8a3f5a', '#b25a7a'], ['#c9a35a', '#e0bf78']]),
      door: pick(['#e63946', '#3d6fb0', '#2a9d8f', '#ffd166', '#9b7bff', '#3d3d4a', '#ff7b9c']),
      trim: pick(['#ffffff', '#f4efe4', '#3d3d4a']),
      gable: r() < 0.6, brick: r() < 0.35, chimney: r() < 0.5 ? 0 : 1, dormers: 1 + Math.floor(r() * 2),
    };
    return { x0, y0, x1: x0 + ew - 1, y1, w: ew, h: eh, door: { x: fd.x, y: y1 }, back: w.backDoor ? { x: w.backDoor.x, y: y0 } : null, style };
  }

  // ---------------------------------------------------------------- public API
  let cache = null;
  G.world = {
    get(s) {
      if (!cache || cache.seed !== s.layout.seed || cache.b !== G.bld(s).id) { cache = generate(G.bld(s), s.layout.seed); cache.staticCanvas = null; }
      cache.out = s.outdoor || null;
      if (G.EXT && !cache.winPlan) G.EXT.planWindows(cache);
      if (cache.cottage === undefined) cache.cottage = cache.site.garden ? makeCottage(cache) : null;
      if (!cache.yardSolid && G.garden) G.garden.yard(cache);
      return cache;
    },
    // Houses look small and cute from the garden, but inside they're full size: the garden is a separate
    // plot laid out below the inside, and the doors take you between them. view() runs fn with the rules of
    // wherever the player is ('out': only the garden can be walked; 'in': only the inside).
    view(s, fn) {
      const w = G.world.get(s), prev = w.mode;
      if (w.cottage) {
        if (s.player.where !== 'in' && s.player.where !== 'out' && s.player.where !== 'town' && s.player.where !== 'park') { const x = s.player.x / T, y = (s.player.y - 4) / T; s.player.where = x >= 0 && y >= 0 && x < w.W && y < w.H ? 'in' : 'out'; }
        w.mode = s.player.where;
      } else w.mode = undefined;
      try { return fn(w); } finally { w.mode = prev; }
    },
    // run fn with the plain rules (used while building the cached pictures)
    // move furniture that blocks the way in from the front or back door (older saves)
    clearDoorways(s) {
      const w = G.world.get(s);
      for (const dr of [w.frontDoor, w.backDoor]) {
        if (!dr) continue;
        const ty = dr.y === 0 ? 1 : dr.y - 1;
        for (const d of s.decor) {
          if (d.x == null || d.carried) continue;
          const D = G.DECOR[d.kind];
          if (!(d.x < dr.x + 2 && d.x + D.w > dr.x - 1 && d.y <= ty && d.y + D.h > ty)) continue;
          const keep = [d.x, d.y]; d.x = -999;
          const f = G.world.findFree(s, D.w, D.h);
          if (f) { d.x = f.x; d.y = f.y; } else { d.x = keep[0]; d.y = keep[1]; }
        }
      }
    },
    raw(w, fn) { const prev = w.mode; w.mode = undefined; try { return fn(); } finally { w.mode = prev; } },
    inFootprint: (w, x, y) => x >= 0 && y >= 0 && x < w.W && y < w.H,
    outside: (w) => w.mode === 'out' && !!w.cottage,
    newLayout(s) {
      const seed = (Math.random() * 2 ** 31) | 0;
      s.layout = { seed };
      const w = G.world.get(s);
      s.decor = furnish(w);
      const sr = w.spawnRoom;
      s.player = Object.assign(s.player || {}, { x: ((sr.x0 + sr.x1) / 2) * T + T / 2, y: ((sr.y0 + sr.y1) / 2) * T + T / 2, dir: 'down', carry: null, where: 'in' });
      return w;
    },
    tile(w, x, y) {
      x = Math.floor(x); y = Math.floor(y);
      if (x >= 0 && y >= 0 && x < w.W && y < w.H) return w.mode === 'out' && w.cottage ? VOID : w.tiles[y * w.W + x];
      const E = w.cottage;
      if (E && x >= E.x0 && x <= E.x1 && y >= E.y0 && y <= E.y1) return (x === E.door.x && y === E.door.y) || (E.back && x === E.back.x && y === E.back.y) ? DOOR : WALL;
      const S = w.site;
      if (x <= -S.l || y <= -S.t || x >= w.W + S.r - 1 || y >= w.H + S.b - 1) return x < -S.l || y < -S.t || x > w.W + S.r - 1 || y > w.H + S.b - 1 ? VOID : WALL; // fence
      const out = w.out;
      if (out) {
        for (const sh of out.sheds || []) {
          if (x < sh.x || y < sh.y || x >= sh.x + sh.w || y >= sh.y + sh.h) continue;
          if (x === sh.x + (sh.w >> 1) && y === sh.y + sh.h - 1) return DOOR;
          return x === sh.x || y === sh.y || x === sh.x + sh.w - 1 || y === sh.y + sh.h - 1 ? WALL : FLOOR;
        }
      }
      if (w.yardSolid && w.yardSolid.has(x + ',' + y) && !(w.bushes && w.bushes.has(x + ',' + y))) return WALL;
      return GRASS;
    },
    inYard: (w, x, y) => !(x >= 0 && y >= 0 && x < w.W && y < w.H) && !(w.cottage && x >= w.cottage.x0 && x <= w.cottage.x1 && y >= w.cottage.y0 && y <= w.cottage.y1) && x > -w.site.l && y > -w.site.t && x < w.W + w.site.r - 1 && y < w.H + w.site.b - 1,
    shedAt(w, x, y) { for (const sh of (w.out && w.out.sheds) || []) if (x >= sh.x && y >= sh.y && x < sh.x + sh.w && y < sh.y + sh.h) return sh; return null; },
    room(w, x, y) { x = Math.floor(x); y = Math.floor(y); return x < 0 || y < 0 || x >= w.W || y >= w.H ? null : w.rooms[w.roomOf[y * w.W + x]] || null; },
    // what object (machine or furniture) covers tile x,y
    // what object (machine or furniture) overlaps the box at x,y (a tile by default). Objects can sit on
    // half tiles, so one tile can touch two of them: the first one found wins.
    objectAt(s, x, y, ignore, bw = 1, bh = 1) {
      const wc = cache && cache.mode && cache.cottage ? cache : null; // outside: the house's contents are hidden; inside: the garden's are
      const hid = (o) => wc && (wc.mode === 'out') === (o.x >= 0 && o.y >= 0 && o.x < wc.W && o.y < wc.H);
      for (const m of s.machines) {
        if (m.carried || m === ignore || m.x == null || hid(m)) continue;
        const c = G.chassisById[m.type];
        if (x < m.x + c.w && x + bw > m.x && y < m.y + c.h && y + bh > m.y) return { t: 'm', o: m };
      }
      for (const d of s.decor) {
        if (d === ignore || d.carried || d.x == null || hid(d)) continue;
        const D = G.DECOR[d.kind];
        if (x < d.x + D.w && x + bw > d.x && y < d.y + D.h && y + bh > d.y) return { t: 'd', o: d };
      }
      return null;
    },
    // what object covers an exact point (in tiles, fractions allowed)
    objectAtPt(s, fx, fy) { return G.world.objectAt(s, fx, fy, null, 1e-6, 1e-6); },
    canPlace(s, fw, fh, x, y, ignore) {
      const w = G.world.get(s);
      const D = ignore && ignore.kind ? G.DECOR[ignore.kind] : null;
      if (G.world.objectAt(s, x, y, ignore, fw, fh)) return false;
      // every tile the footprint touches (positions can be on half tiles)
      for (let yy = Math.floor(y); yy < Math.ceil(y + fh - 1e-6); yy++) for (let xx = Math.floor(x); xx < Math.ceil(x + fw - 1e-6); xx++) {
        const t = G.world.tile(w, xx, yy);
        if (w.mode && w.cottage && (w.mode === 'out') === G.world.inFootprint(w, xx, yy)) return false;
        // machines go indoors (house or shed); furniture can also go out on the lawn; garden things stay outside
        if (D && D.outdoor ? t !== GRASS : D && !D.indoor ? t !== FLOOR && t !== GRASS : t !== FLOOR) return false;
        if (t === GRASS && G.garden && G.garden.blocksPlacing(s, w, xx, yy)) return false;
        // keep doorways clear
        for (const d of w.doors) if (Math.abs(d.x - xx) + Math.abs(d.y - yy) <= 1) return false;
        if (w.frontDoor && Math.abs(w.frontDoor.x - xx) <= 1 && Math.abs(w.frontDoor.y - yy) <= 1) return false;
        if (w.backDoor && Math.abs(w.backDoor.x - xx) <= 1 && Math.abs(w.backDoor.y - yy) <= 1) return false;
        for (const sh of (w.out && w.out.sheds) || []) { const dx = sh.x + (sh.w >> 1), dy = sh.y + sh.h - 1; if (Math.abs(dx - xx) + Math.abs(dy - yy) <= 1) return false; }
      }
      return true;
    },
    // first free spot, scanning big rooms first (used for new buildings and old saves)
    findFree(s, fw, fh) {
      const w = G.world.get(s);
      const rooms = [...w.rooms].sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));
      for (const rm of rooms) for (let y = rm.y0 + 2; y < rm.y1 - fh; y++) for (let x = rm.x0 + 2; x < rm.x1 - fw; x++) if (G.world.canPlace(s, fw, fh, x, y)) return { x, y };
      for (let y = 1; y < w.H - 1; y++) for (let x = 1; x < w.W - 1; x++) if (G.world.canPlace(s, fw, fh, x, y)) return { x, y };
      for (const sh of (w.out && w.out.sheds) || []) for (let y = sh.y + 1; y < sh.y + sh.h - 1; y++) for (let x = sh.x + 1; x < sh.x + sh.w - 1; x++) if (G.world.canPlace(s, fw, fh, x, y)) return { x, y };
      return null;
    },
    // nearest free spot to a tile (used for the starter machine)
    findNear(s, fw, fh, tx, ty) {
      for (let r = 1; r < 40; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (G.world.canPlace(s, fw, fh, tx + dx, ty + dy)) return { x: tx + dx, y: ty + dy };
      }
      return G.world.findFree(s, fw, fh);
    },
    solidAt(s, w, px, py) {
      const tx = Math.floor(px / T), ty = Math.floor(py / T);
      if (w.mode === 'in' && w.cottage && !G.world.inFootprint(w, tx, ty)) return true;
      const t = G.world.tile(w, tx, ty);
      if (t === WALL || t === VOID) return true;
      return !!G.world.objectAtPt(s, px / T, py / T);
    },
  };
})(window.G);

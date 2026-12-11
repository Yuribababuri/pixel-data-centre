// Game state, simulation and player actions. No DOM or canvas code lives here.
(function (G) {
  const SAVE_KEY = 'pixel-datacentre-save-v1';
  G.TIME_SCALE = 2; // 2 in-game seconds per real second => 2 full in-game days per real day
  const PAY = { c: 0.04, g: 0.018, m: 0.024 }; // $ per compute unit by job kind
  const POWER_PRICE = 0.0015; // $ per watt per real second (daytime)

  G.newState = function (building) {
    const s = {
      v: 4, money: 120, lifetime: 0, runEarned: 0, fame: 0, stars: 0, building: 0,
      machines: [], inventory: {}, research: {}, offers: [], queue: [], rep: {}, discovered: {},
      gameTime: 8 * 3600, lastSave: Date.now(), autoAccept: false, offerTimer: 0, unlockedFloor: 0,
      stats: { jobsDone: 0, jobsFailed: 0, playTime: 0, prestiges: 0, bestIncome: 0 },
      seenTips: {}, layout: null, decor: [], spareUnits: [], weatherCfg: { mode: 'off' },
      player: { x: 0, y: 0, dir: 'down', carry: null, name: '', look: G.defaultLook() },
      wardrobe: [], sites: [], siteRate: 0, moveEarned: 0, bOffers: null, maxTier: 0,
    };
    s.bdef = G.starterBuilding();
    s.siteId = s.bdef.id;
    s.building = 0;
    G.world.newLayout(s);
    if (G.garden) G.garden.ensure(s);
    giveStarterKit(s);
    return s;
  };

  function giveStarterKit(s) {
    const st = G.player.standTile(s.player);
    const spot = G.world.findNear(s, 1, 1, st.x + 1, st.y - 1);
    const m = makeMachine('mini', spot.x, spot.y);
    const pick = (cat, brand) => G.parts.find((p) => p.cat === cat && p.brand === brand && p.tier === 0).id;
    m.parts.cpu[0] = { pid: pick('cpu', 'Intol'), oc: 0 };
    m.parts.ram[0] = { pid: pick('ram', 'Crucible'), oc: 0 };
    m.parts.ssd[0] = { pid: pick('ssd', 'Crucible'), oc: 0 };
    m.parts.cool[0] = { pid: pick('cool', 'Coolah Master'), oc: 0 };
    m.parts.psu[0] = { pid: pick('psu', 'Thermaltaker'), oc: 0 };
    for (const c of G.CAT_ORDER) for (const i of m.parts[c]) if (i) s.discovered[i.pid] = 1;
    s.machines.push(m);
  }

  G._makeMachine = (type, x, y) => makeMachine(type, x, y);
  function makeMachine(type, x, y) {
    const ch = G.chassisById[type];
    const parts = {};
    for (const c of G.CAT_ORDER) parts[c] = new Array(ch.slots[c]).fill(null);
    return { id: G.uid(), type, x, y, parts, job: null };
  }

  // ---------------------------------------------------------------- derived values
  const lv = (s, id) => s.research[id] || 0;
  G.lv = lv;
  G.bld = (s) => s.bdef || (s.bdef = G.starterBuilding());
  G.slotCap = (s) => G.bld(s).slots + (G.garden ? G.garden.slots(s) : 0);
  G.mults = function (s) {
    const b = s.building;
    return {
      compute: 1 + lv(s, 'cable') * 0.04,
      gpu: 1 + lv(s, 'gpuopt') * 0.05,
      cool: (1 + lv(s, 'airflow') * 0.08) * (G.weather ? G.weather.coolMult() : 1),
      price: Math.pow(0.97, lv(s, 'bulk')),
      pay: (1 + lv(s, 'negotiate') * 0.05) * (1 + lv(s, 'sales') * 0.02) * (1 + s.stars * 0.1) * (1 + b * 0.25) * (G.bld(s).pay || 1) * (1 + 0.03 * (G.garden ? G.garden.tidy : 0)) * (1 + (G.pets ? G.pets.payBonus(s) : 0)),
      power: Math.pow(0.96, lv(s, 'green')),
      night: 0.6 * Math.pow(0.95, lv(s, 'nightshift')),
      ocHeat: 1 - lv(s, 'ocsafety') * 0.06,
      fame: 1 + lv(s, 'marketing') * 0.1,
      storage: Math.pow(0.97, lv(s, 'compress')),
      ram: 1 + lv(s, 'memtune') * 0.05,
      deadline: 1 + lv(s, 'deadline') * 0.1,
      sell: 0.5 + lv(s, 'refurb') * 0.03,
      mixed: 1 + lv(s, 'scheduler') * 0.03,
      offline: 0.5 + lv(s, 'offline') * 0.05,
    };
  };

  G.isFrame = (m) => !!G.chassisById[m.type].bays;
  // ---- rack bays: a 1U server unit takes one bay, a 2U GPU unit takes two, starting on an odd bay (1, 3, 5, 7...)
  G.FILL = '^'; // marks the second bay a 2U unit covers
  G.unitSize = (u) => G.chassisById[u.type].size || 1;
  G.bayFits = function (rack, bay, size) {
    if (bay < 0 || bay + size > rack.bays.length || (size === 2 && bay % 2)) return false;
    for (let k = 0; k < size; k++) if (rack.bays[bay + k]) return false;
    return true;
  };
  const setBays = (rack, u, v) => { for (let k = 0; k < G.unitSize(u); k++) if (u.bay + k < rack.bays.length) rack.bays[u.bay + k] = v && k ? G.FILL : v; };
  G.rackUnits = (s, rack, byId) => rack.bays.map((id) => id && id !== G.FILL && (byId ? byId.get(id) : s.machines.find((x) => x.id === id))).filter(Boolean);
  // ---- clusters: units in one rack with the same group (1-4) work as one machine. The unit in the
  // lowest bay leads the group: it holds the group's job and its place in a manager's team.
  G.MAX_GROUPS = 4;
  G.GROUP_NAMES = ['Solo', 'A', 'B', 'C', 'D'];
  G.GROUP_COLS = [null, '#5ee6c8', '#ffd166', '#ff7b9c', '#6cc3ff'];
  // up to 4 racks can be linked: their clusters A to D then reach across all of them
  G.MAX_LINK = 4;
  G.linkedRacks = function (s, r, byId) {
    if (!r || !r.link) return r ? [r] : [];
    return s.machines.filter((m) => m.link === r.link && G.chassisById[m.type].bays);
  };
  G.groupUnits = function (s, u, byId) {
    const r = u.grp && G.parentOf(s, u, byId);
    return r ? G.linkedRacks(s, r, byId).flatMap((rk) => G.rackUnits(s, rk, byId)).filter((x) => x.grp === u.grp) : [u];
  };
  // every clustered unit in these racks starts its job over (the clusters change shape)
  const reshape = (s, racks) => { for (const rk of racks) for (const x of G.rackUnits(s, rk)) if (x.grp) { unassign(s, x); delete x.mgr; } };
  G.linkRacks = function (s, a, b) {
    if (!a || !b || a === b || !G.chassisById[a.type].bays || !G.chassisById[b.type].bays) return 'bad';
    const A = G.linkedRacks(s, a), B = G.linkedRacks(s, b);
    if (A.includes(b)) return 'already';
    if (A.length + B.length > G.MAX_LINK) return 'full';
    reshape(s, A.concat(B));
    const id = a.link || b.link || 'L' + G.uid();
    for (const r of A.concat(B)) r.link = id;
    return 'ok';
  };
  G.unlinkRack = function (s, r) {
    if (!r || !r.link) return false;
    const all = G.linkedRacks(s, r);
    reshape(s, all);
    delete r.link;
    const rest = all.filter((x) => x !== r);
    if (rest.length === 1) delete rest[0].link;
    return true;
  };
  G.leadOf = (s, u, byId) => G.groupUnits(s, u, byId)[0] || u;
  G.setGroup = function (s, u, g) {
    g = Math.max(0, Math.min(G.MAX_GROUPS, g | 0));
    if (!u.rack || (u.grp || 0) === g) return false;
    // the old and new groups get a new shape (and maybe a new lead), so their jobs go back in the queue
    const touched = [...G.groupUnits(s, u)];
    if (g) { const r = G.parentOf(s, u); if (r) touched.push(...G.linkedRacks(s, r).flatMap((rk) => G.rackUnits(s, rk)).filter((x) => x.grp === g)); }
    for (const x of touched) { unassign(s, x); delete x.mgr; }
    if (g) { if (u.role === 'manager') G.setRole(s, u, 'worker'); u.grp = g; } else delete u.grp;
    return true;
  };
  G.parentOf = (s, m, byId) => (m.rack ? (byId ? byId.get(m.rack) : s.machines.find((x) => x.id === m.rack)) : null);
  G.machineCount = (s) => s.machines.filter((m) => !G.isFrame(m)).length;
  G.machineStats = function (s, m, M, byId) {
    M = M || G.mults(s);
    const ch = G.chassisById[m.type];
    if (ch.bays) return { cpu: 0, gpu: 0, ramB: 0, gb: 0, tb: 0, power: ch.base, heat: 0, cool: 0, watts: 0, count: {}, status: 'Rack frame', throttle: 1, cpuRate: 0, gpuRate: 0, mixRate: 0 };
    const st = { cpu: 0, gpu: 0, ramB: 0, gb: 0, tb: 0, power: ch.base, heat: 0, cool: 0, watts: 0, count: {}, cores: 0, threads: 0, shaders: 0, vram: 0, mbs: 0 };
    for (const c of G.CAT_ORDER) {
      st.count[c] = 0;
      for (const inst of m.parts[c]) {
        if (!inst) continue;
        const p = G.partsById[inst.pid];
        if (!p) continue;
        st.count[c]++;
        const oc = inst.oc || 0;
        const ocC = 1 + 0.15 * oc, ocP = 1 + 0.2 * oc, ocH = 1 + 0.3 * oc * M.ocHeat;
        if (c === 'cpu') { st.cpu += p.compute * ocC; st.cores += p.cores || 0; st.threads += p.threads || 0; st.power += p.power * ocP; st.heat += p.heat * ocH; }
        else if (c === 'gpu') { st.gpu += p.compute * ocC; st.shaders += p.shaders || 0; st.vram += p.vram || 0; st.power += p.power * ocP; st.heat += p.heat * ocH; }
        else if (c === 'ram') { st.ramB += p.bonus * (1 + 0.1 * oc) * M.ram; st.gb += p.gb; st.power += p.power * ocP; st.heat += p.heat * ocH; }
        else if (c === 'ssd') { st.tb += p.tb; st.mbs += p.mbs || 0; st.power += p.power; st.heat += p.heat; }
        else if (c === 'cool') { st.cool += p.cooling * M.cool; st.power += p.power; }
        else if (c === 'psu') { st.watts += p.watts; }
      }
    }
    const parent = G.parentOf(s, m, byId);
    // the room's temperature: hot rooms make every cooler less effective
    st.roomT = G.heat ? G.heat.machineTemp(s, m, byId) : 21;
    st.cool *= G.heat ? G.heat.factor(st.roomT) : 1;
    st.status = 'ok';
    if (m.carried || (parent && parent.carried)) st.status = 'Being carried';
    else if (ch.store) { if (!st.count.ssd) st.status = 'Needs storage'; else if (!st.count.psu) st.status = 'Needs a PSU'; else if (st.power > st.watts) st.status = 'PSU overloaded'; }
    else if (!st.count.cpu) st.status = 'Needs a CPU';
    else if (!st.count.ram) st.status = 'Needs RAM';
    else if (!st.count.ssd) st.status = 'Needs storage';
    else if (!st.count.psu) st.status = 'Needs a PSU';
    else if (st.power > st.watts) st.status = 'PSU overloaded';
    st.throttle = st.heat <= 0 ? 1 : st.cool <= 0 ? 0.2 : G.clamp(st.cool / st.heat, 0.2, 1);
    const ok = st.status === 'ok' ? 1 : 0;
    st.cpuRate = ok * st.cpu * (1 + st.ramB) * st.throttle * M.compute;
    // video memory: every doubling lets the GPUs work on bigger batches, +6% each
    st.vramB = st.vram > 0 ? 0.06 * Math.log2(1 + st.vram / 2) : 0;
    st.gpuRate = ok * st.gpu * (1 + st.vramB) * st.throttle * M.compute * M.gpu;
    // fast disks speed up jobs that read lots of data (the ones that need storage)
    st.diskB = st.mbs > 0 ? Math.min(0.6, 0.12 * Math.log2(1 + st.mbs / 500)) : 0;
    st.mixRate = ok * (st.cpuRate + st.gpuRate) * M.mixed;
    return st;
  };
  // A worker is whatever takes a job: a normal machine, a server unit on its own, or a whole rack of
  // units linked into a cluster (their speed, RAM and storage add up).
  G.workers = function (s, stats) {
    const out = [];
    const byId = new Map(s.machines.map((m) => [m.id, m]));
    for (const m of s.machines) {
      if (G.isFrame(m) || G.chassisById[m.type].store) continue; // storage units rent out space instead
      if (m.rack && m.grp) {
        const grp = G.groupUnits(s, m, byId);
        if (grp[0] !== m) continue; // only the lead unit stands for the group
        const units = grp.map((u) => stats.get(u.id)).filter((st) => st && st.status === 'ok');
        const st = { status: units.length ? 'ok' : 'No working units', cpuRate: 0, gpuRate: 0, mixRate: 0, gpu: 0, gb: 0, tb: 0, cores: 0, threads: 0, shaders: 0, vram: 0, mbs: 0, throttle: 1, units: grp.length };
        for (const u of units) { st.cpuRate += u.cpuRate; st.gpuRate += u.gpuRate; st.mixRate += u.mixRate; st.gpu += u.gpu; st.gb += u.gb; st.tb += u.tb; st.cores += u.cores; st.threads += u.threads; st.shaders += u.shaders; st.vram += u.vram; st.mbs += u.mbs; st.throttle = Math.min(st.throttle, u.throttle); }
        st.diskB = st.mbs > 0 ? Math.min(0.6, 0.12 * Math.log2(1 + st.mbs / 500)) : 0;
        const parent = byId.get(m.rack);
        if (parent && G.linkedRacks(s, parent, byId).some((rk) => rk.carried)) st.status = 'Being carried';
        st.racks = parent ? G.linkedRacks(s, parent, byId).length : 1;
        if (st.status !== 'ok') st.cpuRate = st.gpuRate = st.mixRate = 0;
        out.push({ id: m.id, obj: m, st, cluster: true });
        continue;
      }
      if (m.role === 'manager') continue; // managers run a team instead of taking jobs
      out.push({ id: m.id, obj: m, st: stats.get(m.id) });
    }
    return out;
  };
  G.rateFor = (st, kind) => (kind === 'c' ? st.cpuRate : kind === 'g' ? st.gpuRate : st.gpu > 0 ? st.mixRate : 0);
  G.qualifies = (st, job) => G.rateFor(st, job.kind) > 0 && st.gb >= job.minGb && st.tb >= job.minTb;

  G.tierUnlocked = function (s, t) {
    if (t >= G.bld(s).cap) return false;
    return t <= s.unlockedFloor || s.runEarned >= G.tierUnlockAt(t);
  };
  G.maxTier = function (s) { let t = 0; while (t + 1 < G.MAX_TIER && G.tierUnlocked(s, t + 1)) t++; return t; };
  G.isNight = (s) => { const h = (s.gameTime / 3600) % 24; return h < 6 || h >= 20; };
  G.powerPrice = (s, M) => POWER_PRICE * M.power * (G.isNight(s) ? M.night : 1) * (1 + s.building * 0.5);
  G.partPrice = (s, p, M) => p.price * (M || G.mults(s)).price;
  G.chassisPrice = (s, ch, M) => ch.price * (M || G.mults(s)).price;
  G.repMult = (s, cid) => 1 + Math.min(100, s.rep[cid] || 0) * 0.005;

  // ---------------------------------------------------------------- manager PCs
  // A manager PC doesn't crunch jobs itself. It runs a team of PCs (or linked racks): it picks up jobs
  // for them automatically (best paying first) and makes them a bit faster. More CPU and RAM let it manage
  // a bigger team and think faster; levels add team size, speed and pickier job choice.
  G.MGR_MAX = 10;
  G.managers = (s) => s.machines.filter((m) => m.role === 'manager' && !G.isFrame(m));
  G.mgrCap = (s, m, st) => { st = st || G.machineStats(s, m); return st.status !== 'ok' ? 0 : 2 + (m.mlv || 1) * 2 + Math.floor(st.gb / 16) + Math.floor(Math.log2(1 + st.cpu / 10)); };
  G.mgrBonus = (m) => 0.03 * (m.mlv || 1);
  G.mgrUpPrice = (s, m) => 400 * Math.pow(2.6, m.mlv || 1) * G.mults(s).price;
  G.team = (s, m) => s.machines.filter((x) => x.mgr === m.id);
  G.setRole = function (s, m, role) {
    if (G.isFrame(m) || (m.rack && m.grp && role === 'manager')) return false;
    if (role === 'manager') { m.role = 'manager'; m.mlv = m.mlv || 1; if (m.auto == null) m.auto = true; m.job = null; delete m.mgr; for (const x of s.machines) if (x.mgr === m.id && x === m) delete x.mgr; }
    else { delete m.role; for (const x of s.machines) if (x.mgr === m.id) delete x.mgr; }
    return true;
  };
  G.assignTo = function (s, worker, mgr) {
    if (!mgr) { delete worker.mgr; return true; }
    if (worker === mgr || worker.role === 'manager' || mgr.role !== 'manager') return false;
    if (G.team(s, mgr).length >= G.mgrCap(s, mgr)) return false;
    worker.mgr = mgr.id;
    return true;
  };
  G.upgradeManager = function (s, m) {
    if ((m.mlv || 1) >= G.MGR_MAX) return false;
    const price = G.mgrUpPrice(s, m);
    if (s.money < price) return false;
    s.money -= price; m.mlv = (m.mlv || 1) + 1;
    return true;
  };

  // ---------------------------------------------------------------- contracts
  let eligibleCache = { fame: -1, list: [] };
  function eligibleCompanies(s) {
    // Recompute only when fame crosses a size threshold
    const bucket = G.SIZES.filter((z) => s.fame >= z.fame).length;
    if (eligibleCache.fame !== bucket) eligibleCache = { fame: bucket, list: G.companies.filter((c) => s.fame >= G.SIZES[c.size].fame) };
    return eligibleCache.list;
  }

  function fleetBest(s, M) {
    const best = { c: 0, g: 0, m: 0, gb: 0, tb: 0 };
    const byId = new Map(s.machines.map((m) => [m.id, m]));
    const stats = new Map(s.machines.map((m) => [m.id, G.machineStats(s, m, M, byId)]));
    for (const w of G.workers(s, stats)) {
      const st = w.st;
      if (st.status !== 'ok') continue;
      best.c = Math.max(best.c, st.cpuRate); best.g = Math.max(best.g, st.gpuRate);
      best.m = Math.max(best.m, st.gpu > 0 ? st.mixRate : 0);
      best.gb = Math.max(best.gb, st.gb); best.tb = Math.max(best.tb, st.tb);
    }
    return best;
  }

  G.makeOffer = function (s, M, best) {
    const r = Math.random;
    const list = eligibleCompanies(s);
    const co = list[Math.floor(r() * list.length)];
    const indId = co.side >= 0 && r() < 0.3 ? co.side : co.industry;
    const ind = G.industries[indId];
    const task = ind.tasks[Math.floor(r() * ind.tasks.length)];
    const size = G.SIZES[co.size];
    let ref = best[task.kind];
    if (!ref) ref = task.kind === 'c' ? 10 : Math.max(26, best.c * 2.6); // a job you can't do yet still has a sensible size
    const dur = (30 + r() * 150) * size.job;
    const units = ref * dur;
    let pay = units * PAY[task.kind] * ind.pay * size.pay * M.pay * G.repMult(s, co.id) * (0.9 + r() * 0.2);
    let minGb = 0, minTb = 0;
    if (task.ram) { minGb = Math.max(2, Math.round((best.gb || 4) * (0.5 + r() * 0.8))); pay *= 1.3; }
    if (task.storage) { minTb = Math.max(0.05, Math.round((best.tb || 0.25) * (0.5 + r() * 0.8) * M.storage * 100) / 100); pay *= 1.3; }
    return {
      id: G.uid(), company: co.id, industry: indId, task: task.name, kind: task.kind, units, done: 0, reward: pay,
      minGb, minTb, est: dur, deadline: (dur * 3 + 60) * M.deadline, expires: 150, state: 'offer', machine: null,
    };
  };

  G.acceptOffer = function (s, id) {
    const i = s.offers.findIndex((o) => o.id === id);
    if (i < 0) return false;
    const [o] = s.offers.splice(i, 1);
    o.state = 'queued';
    s.queue.push(o);
    return true;
  };
  G.declineOffer = (s, id) => { s.offers = s.offers.filter((o) => o.id !== id); };

  // ---------------------------------------------------------------- simulation step
  G.events = [];
  G.tick = function (s, dt, offline) {
    const M = G.mults(s);
    const stats = new Map();
    const mById = new Map(s.machines.map((m) => [m.id, m]));
    for (const m of s.machines) stats.set(m.id, G.machineStats(s, m, M, mById));
    const workers = G.workers(s, stats);
    // teams: workers under a working manager (up to its capacity) get its speed bonus
    const mgrs = G.managers(s), mgrById = new Map(), teamOf = new Map();
    for (const m of mgrs) {
      const st = stats.get(m.id), cap = G.mgrCap(s, m, st);
      mgrById.set(m.id, { m, st, cap, team: [] });
    }
    for (const w of workers) {
      const mg = w.obj.mgr && mgrById.get(w.obj.mgr);
      if (!mg || mg.team.length >= mg.cap) continue;
      mg.team.push(w); teamOf.set(w.id, mg);
      const b = 1 + G.mgrBonus(mg.m);
      w.st = Object.assign({}, w.st, { cpuRate: w.st.cpuRate * b, gpuRate: w.st.gpuRate * b, mixRate: w.st.mixRate * b });
    }
    G._teams = mgrById;
    const wById = new Map(workers.map((w) => [w.id, w]));
    s.gameTime += dt * G.TIME_SCALE;
    s.stats.playTime += dt;

    // Offers appear faster the more workers you run
    const n = workers.length;
    const maxOffers = 5 + lv(s, 'sales') + Math.min(25, n);
    s.offerTimer -= dt;
    let best = null;
    while (s.offerTimer <= 0) {
      s.offerTimer += Math.max(0.4, 7 / (1 + n * 0.5));
      if (s.offers.length < maxOffers) { best = best || fleetBest(s, M); s.offers.push(G.makeOffer(s, M, best)); }
    }
    for (const o of s.offers) o.expires -= dt;
    s.offers = s.offers.filter((o) => o.expires > 0);

    // Auto-accept: take offers some worker can do, keeping the queue just ahead of the fleet
    if (s.autoAccept && lv(s, 'autoaccept')) {
      const waiting = s.queue.filter((j) => j.state === 'queued').length;
      const idle = workers.filter((w) => !w.obj.job && w.st.status === 'ok').length;
      let room = idle + 2 - waiting;
      for (let i = 0; i < s.offers.length && room > 0; i++) {
        const o = s.offers[i];
        if (workers.some((w) => G.qualifies(w.st, o))) { G.acceptOffer(s, o.id); i--; room--; }
      }
    }

    // Managers pick up jobs for their own team: best pay per second first, as fast as their CPU allows
    for (const mg of mgrById.values()) {
      const m = mg.m;
      if (!m.auto || !mg.team.length || !mg.st || mg.st.status !== 'ok') continue;
      m._cd = (m._cd || 0) - dt;
      if (m._cd > 0) continue;
      const waiting = s.queue.filter((j) => j.mgr === m.id && j.state === 'queued').length;
      const idle = mg.team.filter((w) => !w.obj.job && w.st.status === 'ok').length;
      if (idle + 1 - waiting <= 0) continue;
      const picky = (m.mlv || 1) >= 3;
      const cands = s.offers.filter((o) => mg.team.some((w) => G.qualifies(w.st, o)));
      if (!cands.length) continue;
      if (picky) cands.sort((a, b) => b.reward / b.est - a.reward / a.est);
      const o = cands[0];
      G.acceptOffer(s, o.id);
      o.mgr = m.id;
      m._cd = Math.max(0.3, 6 / (1 + mg.st.cpu / 20 + (m.mlv || 1) * 0.4));
    }
    // Clear jobs from things that are no longer workers (e.g. a unit that just joined a cluster)
    for (const m of s.machines) if (m.job && !wById.has(m.id)) m.job = null;
    for (const j of s.queue) {
      if (j.state === 'running') {
        const w = wById.get(j.machine);
        if (!w || !G.qualifies(w.st, j) || w.obj.job !== j.id) { if (w && w.obj.job === j.id) w.obj.job = null; j.state = 'queued'; j.machine = null; }
      }
    }
    for (const j of s.queue) if (j.mgr && !mgrById.has(j.mgr)) delete j.mgr;
    // long-running service contracts claim their workers first
    if (G.cloud) G.cloud.bind(s, workers, wById);
    // Assign queued jobs to idle workers (fastest suitable first)
    for (const j of s.queue) {
      if (j.state !== 'queued') continue;
      let bestW = null, bestR = 0;
      const jm = j.mgr && mgrById.get(j.mgr);
      for (const w of workers) {
        if (w.obj.job || !G.qualifies(w.st, j)) continue;
        if (jm && teamOf.get(w.id) !== jm) continue; // a manager's jobs go to its own team
        const rt = G.rateFor(w.st, j.kind);
        if (rt > bestR) { bestR = rt; bestW = w; }
      }
      if (bestW) { j.state = 'running'; j.machine = bestW.id; bestW.obj.job = j.id; }
    }

    // Work, deadlines and pay
    const payMult = offline ? M.offline : 1;
    let earned = 0;
    const keep = [];
    for (const j of s.queue) {
      j.deadline -= dt;
      if (j.state === 'running') {
        const w = wById.get(j.machine);
        j.done += G.rateFor(w.st, j.kind) * (j.minTb > 0 ? 1 + (w.st.diskB || 0) : 1) * dt;
        if (j.done >= j.units) {
          const cash = j.reward * payMult;
          w.obj.job = null;
          // the results upload back to the company, and it pays once they arrive (Cloud tab)
          if (G.cloud) G.cloud.finishJob(s, j, j.reward);
          else earned += cash;
          s.rep[j.company] = (s.rep[j.company] || 0) + 1;
          s.fame += (1 + G.companies[j.company].size * 0.5) * M.fame;
          s.stats.jobsDone++;
          if (!offline && !G.cloud) G.events.push({ type: 'cash', machine: w.id, amount: cash });
          continue;
        }
      }
      if (j.deadline <= 0) {
        if (j.machine) { const w = wById.get(j.machine); if (w && w.obj.job === j.id) w.obj.job = null; }
        s.rep[j.company] = (s.rep[j.company] || 0) - 2;
        s.fame = Math.max(0, s.fame - 0.5);
        s.stats.jobsFailed++;
        if (!offline) G.events.push({ type: 'fail', job: j });
        continue;
      }
      keep.push(j);
    }
    s.queue = keep;
    if (G.cloud) earned += G.cloud.tick(s, dt, { M, offline, payMult, stats, wById, best: () => fleetBest(s, M) });

    // Electricity: idle machines still sip 30% power
    let watts = 0;
    const busyOf = (m) => { const parent = m.rack ? mById.get(m.rack) : null; if (m.role === 'manager') { const mg = mgrById.get(m.id); return !!(mg && mg.team.some((w) => w.obj.job)); } return !!(m.job || (parent && m.grp && G.leadOf(s, m, mById).job)); };
    for (const m of s.machines) {
      const st = stats.get(m.id);
      watts += st.power * (busyOf(m) ? 1 : 0.3);
    }
    // room heat, and the electricity the coolers use
    if (G.heat) watts += G.heat.tick(s, dt, stats, mById, busyOf);
    const bill = watts * G.powerPrice(s, M) * dt;
    // your other buildings keep ticking over and pay a small share of what they used to make
    const passive = G.passiveRate(s) * dt;
    s.money = Math.max(0, s.money + earned + passive - bill);
    if (G.garden) G.garden.tick(s, dt, offline);
    s.lifetime += earned + passive; s.runEarned += earned; s.moveEarned = (s.moveEarned || 0) + earned;
    // a slow running average of what this building makes, frozen when you leave it
    if (dt > 0) s.siteRate += ((earned - bill) / dt - s.siteRate) * Math.min(1, dt / 300);
    G._lastWatts = watts;
    return { earned: earned + passive, bill, stats, workers, passive };
  };
  G.passiveRate = (s) => (s.sites || []).reduce((a, x) => a + Math.max(0, x.rate) * x.def.passive, 0);

  // ---------------------------------------------------------------- player actions
  // Buying a machine puts it straight into the player's hands; they walk it to a spot and put it down.
  G.buyMachine = function (s, type) {
    const ch = G.chassisById[type];
    const price = G.chassisPrice(s, ch);
    if (s.money < price || s.player.carry || ch.inRack || (!ch.bays && G.machineCount(s) >= G.slotCap(s))) return null;
    s.money -= price;
    const m = makeMachine(type, -1, -1);
    m.carried = true;
    if (ch.bays) m.bays = new Array(ch.bays).fill(null);
    s.machines.push(m);
    s.player.carry = { t: 'm', id: m.id, refund: price };
    return m;
  };
  // Cancel what's in your hands: something you picked up goes back where it was, something you just
  // bought is refunded in full, and anything else is put down on the nearest free spot.
  G.cancelCarry = function (s) {
    const p = s.player, c = p.carry;
    if (!c) return null;
    G.ui.ghost = null;
    if (c.t === 'shed') { s.money += c.refund || 0; p.carry = null; return 'refund'; }
    const list = c.t === 'm' ? s.machines : s.decor, o = list.find((q) => q.id === c.id);
    p.carry = null;
    if (!o) return 'gone';
    if (c.from) { o.x = c.from.x; o.y = c.from.y; o.carried = false; return 'back'; }
    if (c.refund != null) {
      if (c.t === 'm') { s.machines = s.machines.filter((q) => q !== o); } else s.decor = s.decor.filter((q) => q !== o);
      s.money += c.refund;
      return 'refund';
    }
    const z = c.t === 'm' ? G.chassisById[o.type] : G.DECOR[o.kind];
    const spot = G.world.view(s, () => G.world.findNear(s, z.w, z.h, Math.floor(p.x / G.TILE), Math.floor(p.y / G.TILE))) || G.world.findFree(s, z.w, z.h);
    if (spot) { o.x = spot.x; o.y = spot.y; o.carried = false; return 'near'; }
    p.carry = c; // nowhere at all: keep holding it
    return 'stuck';
  };
  G.sellMachine = function (s, m) {
    for (const x of s.machines) if (x.mgr === m.id) delete x.mgr;
    if (m.link) G.unlinkRack(s, m);
    if (m.bays) for (let i = 0; i < m.bays.length; i++) if (m.bays[i]) { const u = s.machines.find((x) => x.id === m.bays[i]); if (u) G.ejectUnit(s, u); }
    if (m.rack) { const r = G.parentOf(s, m); if (r) setBays(r, m, null); }
    for (const c of G.CAT_ORDER) m.parts[c].forEach((inst, i) => { if (inst) G.uninstall(s, m, c, i); });
    unassign(s, m);
    s.money += G.chassisPrice(s, G.chassisById[m.type]) * G.mults(s).sell;
    s.machines = s.machines.filter((x) => x !== m);
    if (s.player.carry && s.player.carry.id === m.id) s.player.carry = null;
  };
  G.unassignJob = (s, m) => unassign(s, m);
  // a friendly name for a machine: racks can be named by you; units go by their rack and bay or cluster
  G.machineLabel = function (s, m, byId) {
    if (!m) return '';
    const ch = G.chassisById[m.type];
    if (m.rack) { const r = G.parentOf(s, m, byId); return `${r ? G.machineLabel(s, r) : 'Rack'} · ${m.grp ? 'cluster ' + G.GROUP_NAMES[m.grp] : 'bay ' + ((m.bay || 0) + 1)}`; }
    if (ch.bays) return G.rackName(s, m);
    return m.name ? m.name : ch.name;
  };
  // racks without a name are numbered in the order you bought them
  G.rackName = (s, r) => r.name || `${G.chassisById[r.type].name} ${s.machines.filter((x) => G.chassisById[x.type].bays).indexOf(r) + 1}`;
  function unassign(s, m) {
    if (!m.job) return;
    const j = s.queue.find((q) => q.id === m.job);
    if (j) { j.state = 'queued'; j.machine = null; }
    m.job = null;
  }
  // ---------------------------------------------------------------- server units and racks
  G.buyUnit = function (s, rack, bay, type) {
    type = type || 'unit';
    const ch = G.chassisById[type];
    const price = G.chassisPrice(s, ch);
    if (!ch || !ch.inRack || s.money < price || !G.bayFits(rack, bay, ch.size || 1) || G.machineCount(s) >= G.slotCap(s)) return null;
    s.money -= price;
    const u = makeMachine(type, -1, -1);
    u.rack = rack.id; u.bay = bay;
    setBays(rack, u, u.id);
    s.machines.push(u);
    return u;
  };
  // Pull a unit out of its rack into the spare-units shelf (parts stay inside it)
  G.ejectUnit = function (s, u) {
    const r = G.parentOf(s, u);
    if (r) setBays(r, u, null);
    if (u.grp) for (const x of G.groupUnits(s, u)) unassign(s, x); // the group loses a member, so it starts its job over
    unassign(s, u);
    delete u.rack; delete u.bay; delete u.grp; delete u.mgr;
    s.machines = s.machines.filter((x) => x !== u);
    s.spareUnits.push(u);
  };
  G.insertUnit = function (s, rack, bay, uid) {
    const i = s.spareUnits.findIndex((u) => u.id === uid);
    if (i < 0 || !G.bayFits(rack, bay, G.unitSize(s.spareUnits[i])) || G.machineCount(s) >= G.slotCap(s)) return false;
    const [u] = s.spareUnits.splice(i, 1);
    u.rack = rack.id; u.bay = bay; u.job = null;
    setBays(rack, u, u.id);
    s.machines.push(u);
    return true;
  };
  G.sellSpareUnit = function (s, uid) {
    const i = s.spareUnits.findIndex((u) => u.id === uid);
    if (i < 0) return;
    const [u] = s.spareUnits.splice(i, 1);
    for (const c of G.CAT_ORDER) u.parts[c].forEach((inst) => { if (inst) s.inventory[inst.pid] = (s.inventory[inst.pid] || 0) + 1; });
    s.money += G.chassisPrice(s, G.chassisById[u.type] || G.chassisById.unit) * G.mults(s).sell;
  };

  G.buyPart = function (s, pid, qty) {
    const p = G.partsById[pid];
    qty = qty || 1;
    const cost = G.partPrice(s, p) * qty;
    if (s.money < cost || !G.tierUnlocked(s, p.tier)) return false;
    s.money -= cost;
    s.inventory[pid] = (s.inventory[pid] || 0) + qty;
    const isNew = !s.discovered[pid];
    s.discovered[pid] = 1;
    return isNew ? 'new' : true;
  };
  G.sellPart = function (s, pid) {
    if (!s.inventory[pid]) return false;
    s.inventory[pid]--;
    if (!s.inventory[pid]) delete s.inventory[pid];
    s.money += G.partPrice(s, G.partsById[pid]) * G.mults(s).sell;
    return true;
  };
  G.install = function (s, m, cat, slot, pid) {
    if (!s.inventory[pid] || G.partsById[pid].cat !== cat) return false;
    if (m.parts[cat][slot]) G.uninstall(s, m, cat, slot);
    s.inventory[pid]--;
    if (!s.inventory[pid]) delete s.inventory[pid];
    m.parts[cat][slot] = { pid, oc: 0 };
    return true;
  };
  G.uninstall = function (s, m, cat, slot) {
    const inst = m.parts[cat][slot];
    if (!inst) return;
    s.inventory[inst.pid] = (s.inventory[inst.pid] || 0) + 1;
    m.parts[cat][slot] = null;
  };
  G.setOC = function (m, cat, slot, delta) {
    const inst = m.parts[cat][slot];
    if (!inst || !G.CATS[cat].oc) return;
    inst.oc = G.clamp((inst.oc || 0) + delta, 0, 5);
  };
  // Fill empty slots (and upgrade weaker parts) from inventory with the best parts available.
  G.autoFill = function (s, m) {
    const score = (p) => p.compute || p.gb * (1 + p.bonus) || p.tb || p.cooling || p.watts || 0;
    let changed = 0;
    for (const c of G.CAT_ORDER) {
      for (let i = 0; i < m.parts[c].length; i++) {
        const owned = Object.keys(s.inventory).map((id) => G.partsById[id]).filter((p) => p && p.cat === c);
        if (!owned.length) break;
        owned.sort((a, b) => score(b) - score(a));
        const cur = m.parts[c][i] && G.partsById[m.parts[c][i].pid];
        if (!cur || score(owned[0]) > score(cur)) { G.install(s, m, c, i, owned[0].id); changed++; }
      }
    }
    return changed;
  };
  G.buyResearch = function (s, id) {
    const r = G.researchById[id];
    const l = lv(s, id);
    if (l >= r.max) return false;
    const cost = G.researchCost(r, l);
    if (s.money < cost) return false;
    s.money -= cost;
    s.research[id] = l + 1;
    if (id === 'autoaccept') s.autoAccept = true;
    return true;
  };

  // ---------------------------------------------------------------- prestige: buy another building
  // You keep everything: old buildings keep running in the background and pay a small passive share
  // (1-5%) of what they were making, forever. Most of your cash goes on running costs when you move.
  G.RUNNING_COST = 0.9;
  G.buildingOffers = function (s) {
    const t = (s.maxTier || 0) + 1;
    if (!s.bOffers || s.bOffers.tier !== t) {
      const r = G.rng(((s.layout && s.layout.seed) || 1) ^ (t * 7919));
      const themes = G.themesForTier(t);
      const list = [];
      for (let i = 0; i < 3; i++) list.push(G.genBuilding(t, r, themes[(i + Math.floor(r() * themes.length)) % themes.length]));
      list.sort((x, y) => x.price - y.price);
      s.bOffers = { tier: t, list };
    }
    return s.bOffers.list;
  };
  G.nextBuilding = (s) => G.buildingOffers(s)[0];
  // Stars scale with what you earned since your last move, against the cheapest next building
  G.starsFor = (s) => {
    const target = G.nextBuilding(s).price;
    return Math.floor(5 * ((s.maxTier || 0) + 1) * Math.pow(Math.max(0, s.moveEarned || 0) / target, 0.25));
  };
  function stash(s) {
    for (const j of s.queue) if (j.state === 'running') { j.state = 'queued'; j.machine = null; }
    for (const m of s.machines) m.job = null;
    return { id: s.siteId, def: G.bld(s), layout: s.layout, machines: s.machines, decor: s.decor, spareUnits: s.spareUnits, rate: Math.max(0, s.siteRate || 0), px: s.player.x, py: s.player.y, outdoor: s.outdoor, temps: s.temps };
  }
  function unstash(s, site) {
    s.siteId = site.id; s.bdef = site.def; s.building = site.def.tier;
    s.layout = site.layout; s.machines = site.machines; s.decor = site.decor; s.spareUnits = site.spareUnits || [];
    s.siteRate = site.rate || 0;
    s.outdoor = site.outdoor || null;
    s.temps = site.temps || {};
    if (G.garden) G.garden.ensure(s);
    s.player.x = site.px; s.player.y = site.py; s.player.carry = null; s.player.where = undefined;
  }
  G.moveCost = function (s, def) {
    const left = Math.max(0, s.money - def.price);
    const running = left * G.RUNNING_COST;
    const start = Math.max(left - running, Math.min(left, 120 * Math.pow(10, def.tier)));
    return { running: left - start, start };
  };
  G.prestige = function (s, id) {
    const def = G.buildingOffers(s).find((b) => b.id === id);
    if (!def || s.money < def.price || s.player.carry) return false;
    const gained = G.starsFor(s);
    const cost = G.moveCost(s, def);
    s.sites.push(stash(s));
    s.money = cost.start;
    s.bdef = def; s.siteId = def.id; s.building = def.tier;
    s.machines = []; s.spareUnits = []; s.siteRate = 0; s.outdoor = null;
    G.world.newLayout(s);
    if (G.garden) G.garden.ensure(s);
    giveStarterKit(s);
    s.stars += gained;
    s.moveEarned = 0;
    s.maxTier = Math.max(s.maxTier || 0, def.tier);
    s.unlockedFloor = Math.max(s.unlockedFloor || 0, Math.floor(def.cap / 2));
    s.stats.prestiges++;
    s.bOffers = null;
    return { gained, running: cost.running, start: cost.start };
  };
  // walk over to another building you own (the one you leave keeps paying its passive share)
  G.travel = function (s, id) {
    const i = s.sites.findIndex((x) => x.id === id);
    if (i < 0 || s.player.carry) return false;
    const target = s.sites[i];
    s.sites[i] = stash(s);
    unstash(s, target);
    return true;
  };

  // ---------------------------------------------------------------- save / load / offline
  // Save slots. The first game keeps the original save key (slot 'v1'), so old saves just appear as a slot.
  // An index lists every slot with a little summary for the start menu, and remembers the last one played.
  const SLOTS_KEY = 'pixel-datacentre-slots', PREFS_KEY = 'pixel-datacentre-prefs';
  const slotKey = (id) => (id === 'v1' ? SAVE_KEY : 'pixel-datacentre-save-' + id);
  const readIdx = () => { let x = null; try { x = JSON.parse(localStorage.getItem(SLOTS_KEY)); } catch (e) {} return x && x.slots ? x : { last: null, slots: {} }; };
  const writeIdx = (x) => { try { localStorage.setItem(SLOTS_KEY, JSON.stringify(x)); } catch (e) {} };
  function summary(s) {
    const b = s.bdef || {};
    return { name: s.player && s.player.name || '', look: s.player && s.player.look || null, building: b.name || 'Little house', money: s.money || 0,
      stars: s.stars || 0, day: Math.floor((s.gameTime || 0) / 86400) + 1, machines: (s.machines || []).filter((m) => !m.rack).length, updated: s.lastSave || Date.now() };
  }
  G.slots = {
    list() {
      const x = readIdx();
      // an old single save with no index yet: list it as the first slot
      if (!x.slots.v1 && localStorage.getItem(SAVE_KEY)) {
        try { x.slots.v1 = summary(JSON.parse(localStorage.getItem(SAVE_KEY))); x.last = x.last || 'v1'; writeIdx(x); } catch (e) {}
      }
      for (const id of Object.keys(x.slots)) if (!localStorage.getItem(slotKey(id))) { delete x.slots[id]; if (x.last === id) x.last = null; }
      // 0.3.3 could save the start menu's showcase world over a slot when an update was loaded from the menu:
      // hide those (they were never a real game) so Continue goes to the last game you actually played
      if (!x.demoChecked) {
        for (const id of Object.keys(x.slots)) { const raw = G.slots.raw(id); if (raw && raw.siteId === 'demo') x.slots[id].demo = true; }
        x.demoChecked = true; writeIdx(x);
      }
      if (x.slots[x.last] && x.slots[x.last].demo) x.last = null;
      return Object.entries(x.slots).filter(([, m]) => !m.demo).map(([id, m]) => Object.assign({ id }, m)).sort((a, b) => b.updated - a.updated);
    },
    last() { const l = G.slots.list(); const x = readIdx(); return l.find((e) => e.id === x.last) || l[0] || null; },
    raw(id) { try { return JSON.parse(localStorage.getItem(slotKey(id))); } catch (e) { return null; } },
    newId: () => 's' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36),
    remove(id) { localStorage.removeItem(slotKey(id)); const x = readIdx(); delete x.slots[id]; if (x.last === id) x.last = null; writeIdx(x); },
  };
  G.currentSlot = 'v1';
  // sound and graphics settings are shared by every save
  G.prefs = {
    get() { let p = null; try { p = JSON.parse(localStorage.getItem(PREFS_KEY)); } catch (e) {} return p || {}; },
    set(p) { try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch (e) {} },
    apply(s) { const p = G.prefs.get(); if (p.sound) s.sound = Object.assign({}, s.sound, p.sound); if (p.gfx) s.gfx = Object.assign({}, s.gfx, p.gfx); },
  };
  G.save = function (s) {
    if (!s || s.demo) return; // the start menu's showcase world is never saved over a real game
    s.lastSave = Date.now();
    try { localStorage.setItem(slotKey(G.currentSlot), JSON.stringify(s)); } catch (e) { console.warn('save failed', e); }
    const x = readIdx(); x.slots[G.currentSlot] = summary(s); x.last = G.currentSlot; writeIdx(x);
    if (s.sound || s.gfx) G.prefs.set({ sound: s.sound, gfx: s.gfx });
  };
  G.load = function (id) {
    if (id) G.currentSlot = id;
    try {
      const raw = localStorage.getItem(slotKey(G.currentSlot));
      if (!raw) return null;
      const s = Object.assign(G.newState(), JSON.parse(raw));
      // Drop anything referring to content that no longer exists
      for (const m of s.machines) for (const c of G.CAT_ORDER) m.parts[c] = (m.parts[c] || []).map((i) => (i && G.partsById[i.pid] ? i : null));
      for (const id of Object.keys(s.inventory)) if (!G.partsById[id]) delete s.inventory[id];
      const saved = JSON.parse(raw);
      if ((saved.v || 1) < 4) {
        // the old fixed building ladder: turn the current building into a site you own
        s.bdef = Object.assign(G.tierBase(saved.building || 0), { id: 'b' + (saved.building || 0), tier: saved.building || 0, passive: 0.03, pay: 1, perk: '' });
        s.siteId = s.bdef.id; s.sites = []; s.maxTier = saved.building || 0; s.moveEarned = saved.runEarned || 0; s.siteRate = 0; s.bOffers = null;
        s.v = 4;
      }
      if (!saved.layout || (saved.v || 1) < 2) {
        // save from before rooms existed: build a floor plan and find homes for the machines
        const machines = saved.machines || [];
        s.machines = [];
        G.world.newLayout(s);
        for (const m of machines) {
          const c = G.chassisById[m.type];
          const spot = G.world.findFree(s, c.w, c.h);
          if (spot) { m.x = spot.x; m.y = spot.y; m.carried = false; s.machines.push(m); }
        }
        s.player.look = s.player.look || G.defaultLook();
        s.needsCreator = true;
        s.v = Math.max(s.v, 2);
      }
      if (!s.spareUnits) s.spareUnits = [];
      if (G.pets) G.pets.ensure(s);
      if (G.cloud) G.cloud.ensure(s);
      if (!saved.outdoor) s.outdoor = null;
      if (!saved.garden) s.garden = null;
      if (G.garden) G.garden.ensure(s);
      if (!s.weatherCfg) s.weatherCfg = { mode: 'off' };
      s.player.look = G.fixLook(s.player.look);
      G.fixWardrobe(s);
      if ((saved.v || 1) < 3) {
        // racks used to be single machines; turn them into frames and move their parts into server units
        for (const m of [...s.machines]) {
          const ch = G.chassisById[m.type];
          if (!ch.bays || m.bays) continue;
          let cpus = 0;
          for (const c of G.CAT_ORDER) for (const inst of m.parts[c] || []) if (inst) { s.inventory[inst.pid] = (s.inventory[inst.pid] || 0) + 1; if (c === 'cpu') cpus++; }
          for (const c of G.CAT_ORDER) m.parts[c] = [];
          m.bays = new Array(ch.bays).fill(null);
          m.job = null;
          const n = Math.min(ch.bays, Math.max(1, Math.ceil(cpus / 2)));
          for (let i = 0; i < n; i++) {
            const u = makeMachine('unit', -1, -1);
            u.rack = m.id; u.bay = i; m.bays[i] = u.id;
            s.machines.push(u);
            G.autoFill(s, u);
          }
        }
        for (const j of s.queue) { j.state = 'queued'; j.machine = null; }
        for (const m of s.machines) m.job = null;
        s.v = Math.max(s.v, 3);
      }
      // racks used to link all their units into one cluster; that is now cluster A
      for (const m of s.machines) if (m.bays && m.cluster) {
        for (const u of G.rackUnits(s, m)) u.grp = 1;
        const lead = G.rackUnits(s, m)[0];
        if (lead && m.mgr) lead.mgr = m.mgr;
        delete m.cluster; delete m.mgr; m.job = null;
      }
      if (s.player.carry && s.player.carry.t !== 'shed' && !(s.player.carry.t === 'm' ? s.machines : s.decor).some((o) => o.id === s.player.carry.id)) s.player.carry = null;
      return s;
    } catch (e) { console.warn('load failed', e); return null; }
  };
  G.wipe = () => G.slots.remove(G.currentSlot);
  G.exportSave = (s) => btoa(unescape(encodeURIComponent(JSON.stringify(s))));
  // import into a slot (the current one by default); returns the slot id
  G.importSave = function (str, id) {
    const s = JSON.parse(decodeURIComponent(escape(atob(str.trim()))));
    if (!s || typeof s !== 'object' || !s.player) throw new Error('not a save');
    id = id || G.currentSlot;
    localStorage.setItem(slotKey(id), JSON.stringify(s));
    const x = readIdx(); x.slots[id] = summary(s); x.last = id; writeIdx(x);
    return id;
  };
  // Catch up on time spent away (capped at 24h). Runs the normal simulation in coarse steps at reduced pay.
  G.catchUp = function (s) {
    const away = Math.min(24 * 3600, (Date.now() - (s.lastSave || Date.now())) / 1000);
    if (away < 30) return null;
    const before = s.money, jobsBefore = s.stats.jobsDone;
    const step = away > 3600 ? 5 : 2;
    if (G.pets) G.pets.catchUp(s, away);
    let t = 0;
    while (t < away) { const d = Math.min(step, away - t); G.tick(s, d, true); t += d; }
    return { away, earned: s.money - before, jobs: s.stats.jobsDone - jobsBefore };
  };
})(window.G);

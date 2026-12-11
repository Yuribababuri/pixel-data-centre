// Cloud: storage units, storage rental contracts, long-running service contracts and the internet line.
//
// - Storage Units (2U) slot into racks like GPU units. Their SSDs add up to your cloud capacity.
// - Storage contracts rent some of that capacity to a company. They never expire: they pay every second
//   until the company's loyalty drops too low (failed jobs cost loyalty), or you end them.
// - Long-term contracts (Jobs tab): run a company's AI API, game servers, website and so on for as long as
//   you like. You pick them yourself (they're never auto-accepted). Each takes over one worker (or cluster)
//   that meets its specs and needs some internet bandwidth. They never run out, but if no machine can meet
//   the specs for two minutes the contract fails and ends. Storage customers offer better-paying ones.
// - The internet line (Cloud tab) sets your bandwidth. Services share it, and finished jobs now upload their
//   results back to the company before they pay, so a faster line also means faster pay.
(function (G) {
  const C = (G.cloud = {});
  const NET = [
    ['Home ADSL', 20, 0],
    ['Fibre 100', 100, 400],
    ['Fibre 1G', 1000, 2.5e4],
    ['Business 10G', 1e4, 1.5e6],
    ['Dark Fibre 100G', 1e5, 1e8],
    ['Backbone 1T', 1e6, 8e9],
    ['Undersea Cable 10T', 1e7, 7e11],
    ['Orbital Laser Mesh', 1e8, 6e13],
    ['Quantum Link', 1e9, 5e15],
  ].map(([name, mbps, price]) => ({ name, mbps, price }));
  C.NET = NET;
  const SERVICES = {
    g: ['AI chat API', 'Image generator API', 'Voice assistant backend', 'Recommendation API', 'Video upscaling service', 'Face blur service'],
    c: ['Website hosting', 'Game server hosting', 'Email service', 'Database hosting', 'Payment processing', 'Search API'],
    m: ['Video streaming CDN', 'Analytics pipeline', 'Live translation service', 'Smart home hub', 'Map tiles server', 'Fraud check API'],
  };
  const PAY = { c: 0.04, g: 0.018, m: 0.024 }; // same as one-off jobs, per unit of compute
  const LOYALTY_MIN = -3;
  C.FAIL_AFTER = 1200; // 20 minutes a contract can go without a machine that meets its specs (paused while the game is closed) // below this a company walks away from its storage and services
  const MAX_STORE = 12, MAX_SVC = 16;

  C.ensure = function (s) {
    const c = (s.cloud = s.cloud || {});
    c.net = c.net || 0; c.stores = c.stores || []; c.services = c.services || []; c.uploads = c.uploads || [];
    c.storeOffers = c.storeOffers || []; c.svcOffers = c.svcOffers || []; c.t = c.t || 0;
    c.paid = c.paid || 0;
    return c;
  };
  const lv = (s, id) => s.research[id] || 0;
  // every building comes with a basic line (bigger buildings, better line); you can pay for faster ones
  C.tier = (s) => Math.min(NET.length - 1, Math.max(C.ensure(s).net, Math.floor((s.building || 0) / 2)));
  C.line = (s) => NET[C.tier(s)];
  C.bandwidth = (s) => C.line(s).mbps * (1 + lv(s, 'netopt') * 0.1); // Mbps
  C.payMult = (s) => 1 + lv(s, 'peering') * 0.05;
  C.isStore = (m) => !!G.chassisById[m.type].store;
  C.netNext = (s) => NET[C.tier(s) + 1] || null;
  C.netPrice = (s, t) => t.price * G.mults(s).price;
  C.upgradeNet = function (s) {
    const n = C.netNext(s);
    if (!n || s.money < C.netPrice(s, n)) return false;
    s.money -= C.netPrice(s, n); s.cloud.net = C.tier(s) + 1;
    return true;
  };

  // total storage you can rent out: the SSDs in working storage units
  // storage units can be grouped into pools A to D; a deal kept in a pool only uses that pool's units
  C.POOLS = 4;
  C.capacity = function (s, stats, pool) {
    let tb = 0;
    for (const m of s.machines) if (C.isStore(m) && (pool == null || (m.pool || 0) === pool)) { const st = stats ? stats.get(m.id) : G.machineStats(s, m); if (st && st.status === 'ok') tb += st.tb; }
    return tb;
  };
  C.poolUsed = (s, pool) => C.ensure(s).stores.filter((x) => (x.pool || 0) === pool).reduce((a, x) => a + x.tb, 0);
  C.setPool = function (s, u, p) { if (!u || !C.isStore(u)) return false; p = Math.max(0, Math.min(C.POOLS, p | 0)); if (p) u.pool = p; else delete u.pool; return true; };
  C.storePool = function (s, id, p) { const x = C.ensure(s).stores.find((q) => q.id === id); if (!x) return false; p = Math.max(0, Math.min(C.POOLS, p | 0)); if (p) x.pool = p; else delete x.pool; return true; };
  // pin a contract to one machine (or cluster lead); null lets it run on any machine that fits
  C.pin = function (s, id, mid) {
    const sv = C.ensure(s).services.find((q) => q.id === id); if (!sv) return false;
    if (mid) sv.pin = mid; else delete sv.pin;
    return true;
  };
  C.used = (s) => C.ensure(s).stores.reduce((a, x) => a + x.tb, 0);

  // rent per TB per second, so an SSD of your current tier pays itself back in about 15 minutes
  function rentPerTb(s) {
    const t = G.maxTier(s);
    let best = Infinity;
    for (const p of G.parts) if (p.cat === 'ssd' && p.tier === t) best = Math.min(best, p.price / p.tb);
    if (!isFinite(best)) best = 60;
    return best / 900;
  }
  const loyal = (s, cid) => (s.rep[cid] || 0) >= 0;
  function pickCompany(s, filter) {
    const list = G.companies.filter((co) => s.fame >= G.SIZES[co.size].fame && filter(co));
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }

  C.makeStoreOffer = function (s) {
    const c = C.ensure(s);
    const taken = new Set([...c.stores.map((x) => x.company), ...c.storeOffers.map((x) => x.company)]);
    const co = pickCompany(s, (x) => !taken.has(x.id) && loyal(s, x.id));
    if (!co) return null;
    const cap = C.capacity(s);
    const base = cap > 0 ? cap * (0.12 + Math.random() * 0.35) : 0.5 + Math.random() * 1.5;
    const tb = Math.max(0.25, Math.round(base * G.SIZES[co.size].job * 0.6 * 4) / 4);
    const ind = G.industries[co.industry];
    const rate = tb * rentPerTb(s) * ind.pay * G.SIZES[co.size].pay * (0.85 + Math.random() * 0.3);
    return { id: G.uid(), company: co.id, tb, rate, expires: 240 };
  };
  // long-term contracts, sized to what your fleet can already run. Storage customers offer the better ones.
  C.makeSvcOffer = function (s, best) {
    const c = C.ensure(s);
    const busy = new Set([...c.svcOffers.map((o) => o.company), ...c.services.map((o) => o.company)]);
    const custs = c.stores.filter((x) => loyal(s, x.company) && !busy.has(x.company));
    let co = null, special = false;
    if (custs.length && Math.random() < 0.6) { co = G.companies[custs[Math.floor(Math.random() * custs.length)].company]; special = true; }
    else co = pickCompany(s, (x) => !busy.has(x.id) && loyal(s, x.id));
    if (!co) return null;
    const ind = G.industries[co.industry];
    let kinds = ['c', 'g', 'm'].filter((k) => best[k] > 0);
    if (!kinds.length) kinds = ['c'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const ref = best[kind] || 10;
    const need = ref * (0.25 + Math.random() * 0.6);
    const mbps = C.bandwidth(s) * (0.05 + Math.random() * 0.25);
    const names = SERVICES[kind];
    let minGb = 0, minTb = 0;
    if (Math.random() < 0.35 && best.gb) minGb = Math.max(2, Math.round(best.gb * (0.3 + Math.random() * 0.5)));
    if (Math.random() < 0.35 && best.tb) minTb = Math.max(0.05, Math.round(best.tb * (0.3 + Math.random() * 0.5) * 100) / 100);
    const rate = need * PAY[kind] * ind.pay * G.SIZES[co.size].pay * (special ? 1.4 : 1.1) * (1 + (minGb ? 0.15 : 0) + (minTb ? 0.15 : 0)) * G.repMult(s, co.id) * (0.9 + Math.random() * 0.2);
    return { id: G.uid(), company: co.id, name: names[Math.floor(Math.random() * names.length)], kind, need, minGb, minTb, mbps, rate, special, expires: 300 };
  };

  C.acceptStore = function (s, id, stats) {
    const c = C.ensure(s);
    const i = c.storeOffers.findIndex((o) => o.id === id);
    if (i < 0) return 'gone';
    const o = c.storeOffers[i];
    if (C.capacity(s, stats) - C.used(s) < o.tb - 1e-9) return 'space';
    if (c.stores.length >= MAX_STORE) return 'full';
    c.storeOffers.splice(i, 1);
    c.stores.push({ id: o.id, company: o.company, tb: o.tb, rate: o.rate, since: s.gameTime || 0, earned: 0, good: 0, bad: 0, ok: true });
    return 'ok';
  };
  C.acceptSvc = function (s, id) {
    const c = C.ensure(s);
    const i = c.svcOffers.findIndex((o) => o.id === id);
    if (i < 0 || c.services.length >= MAX_SVC) return false;
    const [o] = c.svcOffers.splice(i, 1);
    c.services.push(Object.assign({}, o, { machine: null, earned: 0, good: 0, bad: 0, state: 'waiting' }));
    return true;
  };
  C.declineOffer = function (s, id) { const c = C.ensure(s); c.storeOffers = c.storeOffers.filter((o) => o.id !== id); c.svcOffers = c.svcOffers.filter((o) => o.id !== id); };
  function release(s, sv, byId) {
    if (!sv.machine) return;
    const m = byId ? byId.get(sv.machine) : s.machines.find((x) => x.id === sv.machine);
    if (m && m.job === sv.id) m.job = null;
    sv.machine = null;
  }
  // ending a contract yourself costs a bit of loyalty
  C.endStore = function (s, id) {
    const c = C.ensure(s);
    const x = c.stores.find((q) => q.id === id);
    if (!x) return;
    c.stores = c.stores.filter((q) => q !== x);
    s.rep[x.company] = (s.rep[x.company] || 0) - 3;
    // a company that leaves takes its services with it
    for (const sv of c.services.filter((q) => q.company === x.company)) release(s, sv);
    c.services = c.services.filter((q) => q.company !== x.company);
  };
  C.endSvc = function (s, id) {
    const c = C.ensure(s);
    const sv = c.services.find((q) => q.id === id);
    if (!sv) return;
    release(s, sv);
    c.services = c.services.filter((q) => q !== sv);
    s.rep[sv.company] = (s.rep[sv.company] || 0) - 1;
  };
  C.serviceOf = (s, m) => m && m.job && C.ensure(s).services.find((x) => x.id === m.job);

  // uploads: a finished job's results go back to the company, and it pays once they arrive
  C.outGb = function (s, j) {
    const co = G.companies[j.company];
    const task = G.industries[j.industry].tasks.find((t) => t.name === j.task);
    return 0.02 * Math.pow(3, s.building || 0) * G.SIZES[co.size].job * (task && task.storage ? 3 : 1) * (0.6 + Math.random() * 0.8);
  };
  C.finishJob = function (s, j, cash) {
    const c = C.ensure(s);
    const gb = j.outGb || C.outGb(s, j);
    c.uploads.push({ id: j.id, company: j.company, task: j.task, gb, left: gb, cash, machine: j.machine });
  };

  // ---------------------------------------------------------------- every tick (from G.tick)
  // bind services to idle workers that are fast enough (the slowest one that fits, keeping big machines free)
  C.meets = (st, sv, slack) => st.status === 'ok' && G.rateFor(st, sv.kind) * (slack || 1) >= sv.need && st.gb >= (sv.minGb || 0) && st.tb >= (sv.minTb || 0);
  // Contracts grow: their users (and their pay) go up by about half every two hours of running, up to 4x,
  // and swing ±12% over the day (busiest in the evening). A machine can run up to OVERLOAD of its speed for
  // a while (paying less and costing loyalty); past that the contract looks for a faster machine.
  C.GROW = Math.log(1.5) / 7200; C.GROW_MAX = 4; C.OVERLOAD = 1.25;
  C.cycle = (s) => 1 + 0.12 * Math.sin((((s.gameTime || 0) / 3600 - 14) / 24) * Math.PI * 2);
  C.demand = function (s, sv, dt, offline) {
    if (sv.base == null) { sv.base = sv.need; sv.rate0 = sv.rate; sv.mbps0 = sv.mbps; sv.grow = 1; }
    if (dt && sv.machine && !offline) sv.grow = Math.min(C.GROW_MAX, sv.grow * Math.exp(C.GROW * dt));
    const k = sv.grow * C.cycle(s);
    sv.need = sv.base * k; sv.mbps = sv.mbps0 * k; sv.rate = sv.rate0 * sv.grow;
  };
  // how hard a contract works its machine: compute, RAM and disk as fractions (1 = flat out), and an
  // estimate of the seconds until its compute outgrows the machine at the evening peak
  C.util = function (s, sv, st) {
    if (!st) return null;
    const r = G.rateFor(st, sv.kind) || 1e-9;
    const cpu = sv.need / r, peak = (sv.base * sv.grow * 1.12) / r;
    const eta = peak >= 1 ? 0 : sv.base * C.GROW_MAX * 1.12 <= r ? Infinity : Math.log(1 / peak) / C.GROW;
    return { cpu, ram: sv.minGb ? sv.minGb / Math.max(1e-9, st.gb) : 0, disk: sv.minTb ? sv.minTb / Math.max(1e-9, st.tb) : 0, eta };
  };
  C.bind = function (s, workers, wById) {
    const c = C.ensure(s);
    const pinned = new Set(c.services.filter((q) => q.pin).map((q) => q.pin));
    for (const sv of [...c.services].sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0))) {
      if (sv.machine) {
        const w = wById.get(sv.machine);
        if (w && w.obj.job === sv.id && C.meets(w.st, sv, C.OVERLOAD) && (!sv.pin || sv.pin === sv.machine)) continue;
        if (w && w.obj.job === sv.id) w.obj.job = null;
        sv.machine = null;
      }
      if (sv.pin) {
        // pinned: only that machine. A short-term job on it goes back in the queue to make room.
        const w = wById.get(sv.pin);
        if (!w) { delete sv.pin; }
        else {
          const other = w.obj.job && c.services.some((q) => q.id === w.obj.job);
          if (!other && C.meets(w.st, sv)) { if (w.obj.job) G.unassignJob(s, w.obj); sv.machine = w.id; w.obj.job = sv.id; }
          continue;
        }
      }
      let pick = null, pr = Infinity;
      for (const w of workers) {
        if (w.obj.job || C.isStore(w.obj) || pinned.has(w.id) || !C.meets(w.st, sv)) continue;
        const r = G.rateFor(w.st, sv.kind);
        if (r < pr) { pr = r; pick = w; }
      }
      if (pick) { sv.machine = pick.id; pick.obj.job = sv.id; }
    }
  };
  C.tick = function (s, dt, ctx) {
    const c = C.ensure(s);
    const { M, offline, payMult, stats, wById } = ctx;
    const pm = payMult * C.payMult(s);
    let earned = 0;
    c.t += dt;
    // offers
    if (!offline) {
      c.storeOffers.forEach((o) => (o.expires -= dt));
      c.svcOffers.forEach((o) => (o.expires -= dt));
      c.storeOffers = c.storeOffers.filter((o) => o.expires > 0);
      c.svcOffers = c.svcOffers.filter((o) => o.expires > 0);
      c.nextStore = (c.nextStore == null ? 5 : c.nextStore) - dt;
      if (c.nextStore <= 0 && c.storeOffers.length < 3 && G.maxTier(s) >= 5) { const o = C.makeStoreOffer(s); if (o) c.storeOffers.push(o); c.nextStore = 40 + Math.random() * 40; }
      c.nextSvc = (c.nextSvc == null ? 20 : c.nextSvc) - dt;
      if (c.nextSvc <= 0 && c.svcOffers.length < 3) { const o = C.makeSvcOffer(s, ctx.best ? ctx.best() : { c: 10 }); if (o) c.svcOffers.push(o); c.nextSvc = 60 + Math.random() * 60; }
    }
    // storage: deals kept in a pool fill that pool first; the rest share whatever room is left anywhere.
    // Filled oldest first; whatever no longer fits doesn't pay and costs loyalty.
    const room = []; for (let p = 0; p <= C.POOLS; p++) room[p] = C.capacity(s, stats, p);
    for (const x of c.stores) x.ok = false;
    for (const x of c.stores) if (x.pool && room[x.pool] >= x.tb - 1e-9) { room[x.pool] -= x.tb; x.ok = true; }
    let shared = room.reduce((a, v) => a + v, 0);
    for (const x of c.stores) if (!x.ok && !x.pool && shared >= x.tb - 1e-9) { shared -= x.tb; x.ok = true; }
    for (const x of c.stores) {
      if (x.ok) { const cash = x.rate * pm * dt; earned += cash; x.earned += cash; x.good += dt; }
      else x.bad += dt;
    }
    // services: pay while running, slowed down when they ask for more bandwidth than you have
    for (const sv of c.services) {
      C.demand(s, sv, dt, offline);
      const w = sv.machine && wById && wById.get(sv.machine);
      sv.load = w ? sv.need / Math.max(1e-9, G.rateFor(w.st, sv.kind)) : 0;
    }
    const bw = C.bandwidth(s);
    const running = c.services.filter((sv) => sv.machine);
    const demand = running.reduce((a, sv) => a + sv.mbps, 0);
    const share = demand > bw ? bw / demand : 1;
    c.throttle = share;
    for (const sv of [...c.services]) {
      const over = sv.machine && sv.load > 1;
      sv.state = sv.machine ? (over ? 'over' : share < 1 ? 'slow' : 'running') : 'waiting';
      if (sv.machine) { const sp = share * (over ? 1 / sv.load : 1), cash = sv.rate * sp * pm * dt; earned += cash; sv.earned += cash; sv.down = 0; if (over && !offline) sv.bad += dt * 0.5; else if (share > 0.5) sv.good += dt; else sv.bad += dt * 0.5; }
      else if (offline) { /* the game was closed: nothing counts down until you're back */ }
      else {
        sv.bad += dt * 0.1; sv.down = (sv.down || 0) + dt; // a little loyalty lost while you fix it
        // nothing has met its specs for too long: the contract fails
        if (sv.down >= C.FAIL_AFTER) {
          c.services = c.services.filter((q) => q !== sv);
          s.rep[sv.company] = (s.rep[sv.company] || 0) - 3;
          s.stats.contractsFailed = (s.stats.contractsFailed || 0) + 1;
          if (!offline) G.events.push({ type: 'contractfail', name: sv.name, company: sv.company });
        }
      }
    }
    // uploads share what bandwidth the services leave (never less than a fifth of the line)
    const free = Math.max(bw * 0.2, bw - Math.min(bw, demand));
    c.upRate = free;
    if (c.uploads.length) {
      const each = free / 8 / 1000 / c.uploads.length; // GB per second each
      const keep = [];
      for (const u of c.uploads) {
        u.left -= each * dt;
        if (u.left <= 0) {
          earned += u.cash * payMult;
          if (!offline) G.events.push({ type: 'cash', machine: u.machine, amount: u.cash * payMult });
        } else keep.push(u);
      }
      c.uploads = keep;
    }
    // loyalty: steady service earns it slowly; downtime loses it
    for (const x of [...c.stores, ...c.services]) {
      while (x.good >= 300) { x.good -= 300; s.rep[x.company] = (s.rep[x.company] || 0) + 1; }
      while (x.bad >= 60) { x.bad -= 60; s.rep[x.company] = (s.rep[x.company] || 0) - 1; }
    }
    // companies whose loyalty fell too far walk away
    for (const x of [...c.stores]) if ((s.rep[x.company] || 0) < LOYALTY_MIN) {
      if (!offline) G.events.push({ type: 'cloudlost', company: x.company });
      c.stores = c.stores.filter((q) => q !== x);
      for (const sv of c.services.filter((q) => q.company === x.company)) release(s, sv);
      c.services = c.services.filter((q) => q.company !== x.company);
    }
    for (const sv of [...c.services]) if ((s.rep[sv.company] || 0) < LOYALTY_MIN) { release(s, sv); c.services = c.services.filter((q) => q !== sv); }
    c.paid += earned;
    return earned;
  };
})(window.G);

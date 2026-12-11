// Room heat. Every working machine dumps its heat (in watts) into the room it stands in. Rooms lose heat
// through their walls towards the indoor ambient temperature (sheds towards the real outdoor temperature),
// and coolers you place pull it out faster, using electricity. Hot rooms make machine cooling less
// effective, so machines throttle; cold rooms help a little.
(function (G) {
  const H = (G.heat = {});
  // coolers: capacity and price grow with the tier they're bought at (like parts)
  G.COOLERS = [
    { id: 'fan', name: 'Desk fan', icon: '🌀', cap: 400, cop: 10, price: 60, unlock: 0, desc: 'Moves air around. Cheap, small, quiet.' },
    { id: 'windowac', name: 'Window air con', icon: '❄️', cap: 1500, cop: 3, price: 700, unlock: 1, desc: 'A proper little air conditioner.' },
    { id: 'splitac', name: 'Split air con', icon: '🧊', cap: 5000, cop: 3.5, price: 4000, unlock: 3, desc: 'Wall unit with the noisy bit outside.' },
    { id: 'crac', name: 'CRAC unit', icon: '🏭', cap: 20000, cop: 4, price: 30000, unlock: 5, desc: 'Computer-room air conditioner for server halls.' },
    { id: 'crah', name: 'Chilled-water CRAH', icon: '🌊', cap: 70000, cop: 6, price: 250000, unlock: 9, desc: 'Huge, efficient, fed by rooftop chillers.' },
  ];
  G.coolerById = Object.fromEntries(G.COOLERS.map((c) => [c.id, c]));
  for (const c of G.COOLERS) G.DECOR[c.id] = { w: c.id === 'crah' ? 2 : 1, h: 1, name: c.name, indoor: true, cooler: true, say: ['Whirr. Lovely and cool.', 'Cold air, the best air.'] };
  const GROW = 1.22;
  H.coolerCap = (d) => G.coolerById[d.kind].cap * Math.pow(GROW, d.tier || 0);
  H.coolerPower = (d) => H.coolerCap(d) / G.coolerById[d.kind].cop;
  H.coolerPrice = (s, c, t) => c.price * Math.pow(1.3, t) * G.mults(s).price;

  const SET = 18; // coolers aim for this
  H.factor = (T) => G.clamp(1 + (24 - T) * 0.03, 0.25, 1.2);

  // which room a machine (or a rack's unit) is in: 'r<index>' or 's<shed id>'
  H.zoneAt = function (s, w, x, y) {
    if (x == null || x < -50) return null;
    const rm = G.world.room(w, x, y);
    if (rm) return 'r' + w.rooms.indexOf(rm);
    const sh = G.world.shedAt(w, x, y);
    return sh ? 's' + sh.id : null;
  };
  H.zoneOf = function (s, m, byId) {
    const p = m.rack ? (byId ? byId.get(m.rack) : s.machines.find((q) => q.id === m.rack)) : m;
    if (!p || p.carried) return null;
    return H.zoneAt(s, G.world.get(s), p.x, p.y);
  };
  H.zoneInfo = function (s, w, z) {
    if (z[0] === 'r') { const rm = w.rooms[+z.slice(1)]; if (!rm) return null; return { name: G.ROOMS[rm.type].name, area: (rm.x1 - rm.x0 - 1) * (rm.y1 - rm.y0 - 1), shed: false, rm }; }
    const sh = (s.outdoor && s.outdoor.sheds || []).find((q) => 's' + q.id === z);
    if (!sh) return null;
    return { name: G.SHEDS.find((q) => q.id === sh.kind).name, area: (sh.w - 2) * (sh.h - 2), shed: true, sh };
  };
  H.outsideTemp = (s) => { const n = G.weather && G.weather.now; const w = G.world.get(s); if (w.scene === 'moon') return -40; return n && n.updated && !n.error && n.temp != null ? n.temp : w.scene === 'arctic' ? -6 : 15; };
  H.ambient = (s, info) => { const out = H.outsideTemp(s); return info.shed ? out : 19 + 0.25 * (out - 15); };
  H.temp = (s, z) => (z && s.temps && s.temps[z] != null ? s.temps[z] : null);
  H.machineTemp = (s, m, byId) => { const z = H.zoneOf(s, m, byId); const t = H.temp(s, z); return t == null ? 21 : t; };

  // per tick: heat in from machines, heat out through walls and coolers
  H.warned = {};
  H.tick = function (s, dt, stats, mById, busyOf) {
    if (!s.temps) s.temps = {};
    const w = G.world.get(s);
    const zones = {};
    const Z = (z) => zones[z] || (zones[z] = { q: 0, cap: 0, pw: 0 });
    for (const m of s.machines) {
      if (G.isFrame(m)) continue;
      const z = H.zoneOf(s, m, mById);
      if (!z) continue;
      const st = stats.get(m.id);
      if (!st) continue;
      Z(z).q += st.heat * (busyOf(m) ? 1 : 0.3);
    }
    for (const d of s.decor) {
      if (!G.coolerById[d.kind] || d.carried || d.x == null) continue;
      const z = H.zoneAt(s, w, d.x, d.y);
      if (!z) continue;
      Z(z).cap += H.coolerCap(d); Z(z).pw += H.coolerPower(d);
    }
    // every room keeps a temperature, even an empty one (so it cools back down)
    for (let i = 0; i < w.rooms.length; i++) Z('r' + i);
    for (const sh of (s.outdoor && s.outdoor.sheds) || []) Z('s' + sh.id);
    let coolWatts = 0;
    for (const z in zones) {
      const info = H.zoneInfo(s, w, z);
      if (!info) continue;
      const zz = zones[z], amb = H.ambient(s, info);
      const k = 2 * info.area + (info.shed ? 50 : 15), C = k * 40, tau = C / k;
      let T = s.temps[z] != null ? s.temps[z] : amb;
      let steps = Math.min(40, Math.max(1, Math.ceil(dt / (tau * 0.4)))), h = Math.min(dt / steps, tau * 0.4);
      let used = 0;
      for (let i = 0; i < steps; i++) {
        const on = zz.cap ? G.clamp((T - SET) / 3, 0, 1) : 0;
        const qOut = k * (T - amb) + zz.cap * on;
        T = G.clamp(T + ((zz.q - qOut) / C) * h, -40, 95);
        used = on;
      }
      s.temps[z] = T;
      coolWatts += zz.pw * used;
      zz.T = T;
      if (T > 35 && !H.warned[z]) { H.warned[z] = true; G.events.push({ type: 'hot', zone: z, name: info.name, T }); }
      if (T < 31) H.warned[z] = false;
    }
    // forget rooms that no longer exist
    for (const z in s.temps) if (!zones[z]) delete s.temps[z];
    H.zones = zones;
    return coolWatts;
  };

  H.buyCooler = function (s, id) {
    const c = G.coolerById[id], t = G.maxTier(s), price = H.coolerPrice(s, c, t);
    if (!c || s.money < price || s.player.carry || t < c.unlock) return null;
    s.money -= price;
    const d = { id: G.uid(), kind: id, tier: t, x: -100, y: -100, carried: true };
    s.decor.push(d);
    s.player.carry = { t: 'd', id: d.id, refund: price };
    return d;
  };
  H.sellCooler = function (s, d) {
    const c = G.coolerById[d.kind];
    if (!c) return 0;
    const v = c.price * Math.pow(1.3, d.tier || 0) * G.mults(s).price * G.mults(s).sell;
    s.decor = s.decor.filter((q) => q !== d);
    if (s.player.carry && s.player.carry.id === d.id) s.player.carry = null;
    s.money += v;
    return v;
  };
})(window.G);

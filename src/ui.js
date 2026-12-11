// DOM user interface: top bar, side panel tabs, machine inspector, toasts and modals.
(function (G) {
  const $ = (sel) => document.querySelector(sel);
  const ui = (G.ui = {
    tab: 'contracts', selected: null, placing: null, hoverTile: null, drag: null,
    shopCat: 'cpu', shopBrand: '', coSearch: '', coInd: -1, coPage: 0, picker: null,
    dirty: true, inspDirty: true, pointerDown: false,
  });
  const TABS = [['build', '🛠️', 'Build'], ['shop', '🛒', 'Parts'], ['inv', '📦', 'Storage'], ['contracts', '📋', 'Jobs'], ['companies', '🏢', 'Clients'], ['research', '🔬', 'Upgrades'], ['cloud', '☁️', 'Cloud'], ['garden', '🌱', 'Garden'], ['pets', '🐱', 'Pets'], ['prestige', '⭐', 'Move'], ['stats', '⚙️', 'Stats']];
  const KIND = { c: ['CPU', 'k-cpu'], g: ['GPU', 'k-gpu'], m: ['MIX', 'k-mix'] };
  let S; // game state

  G.ui.init = function (state) {
    S = state;
    $('#tabs').innerHTML = TABS.map(([id, ic, name]) => `<button class="tab" data-tab="${id}" title="${name}"><span class="ti">${ic}</span><span>${name}</span></button>`).join('');
    $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { ui.tab = b.dataset.tab; ui.coPage = 0; ui.dirty = true; } });
    $('#panel').addEventListener('click', onAction);
    $('#inspector').addEventListener('click', onAction);
    $('#modal').addEventListener('click', onAction);
    $('#menuBtn').addEventListener('click', onAction);
    $('#panel').addEventListener('input', (e) => {
      if (e.target.id === 'coSearch') { ui.coSearch = e.target.value; ui.coPage = 0; renderCompanyList(); }
      if (e.target.id === 'coInd') { ui.coInd = +e.target.value; ui.coPage = 0; renderCompanyList(); }
      if (e.target.classList.contains('vol')) { G.audio.cfg(S)[e.target.dataset.k] = e.target.value / 100; e.target.nextElementSibling.textContent = e.target.value; G.audio.applyVolume(); }
      if (e.target.id === 'shopBrand') { ui.shopBrand = e.target.value; ui.dirty = true; }
      if (e.target.classList.contains('uicol')) { const t = uiTheme(); t.preset = 'custom'; t.c[e.target.dataset.k] = e.target.value; saveTheme(t); applyTheme(t); }
    });
    applyTheme(uiTheme());
    document.addEventListener('pointerdown', () => (ui.pointerDown = true));
    document.addEventListener('pointerup', () => setTimeout(() => (ui.pointerDown = false), 0));
  };
  // ---------------------------------------------------------------- interface colours
  // a few base colours; the rest (bars, shadows, borders) are mixed from them
  const THEMES = {
    grape: { name: 'Grape', bg: '#1b1530', panel: '#2b2240', line: '#4d3e6e', text: '#fff5e6', accent: '#ff7b9c', head: '#ffd166', button: '#5ee6c8' },
    midnight: { name: 'Midnight', bg: '#0f1424', panel: '#1a2238', line: '#33415f', text: '#e8eefc', accent: '#6cc3ff', head: '#9fd3ff', button: '#7dd8a8' },
    forest: { name: 'Forest', bg: '#14201a', panel: '#1f3027', line: '#3a5a44', text: '#f0f5e6', accent: '#e9c46a', head: '#b5e48c', button: '#8bd17c' },
    sunset: { name: 'Sunset', bg: '#2a1420', panel: '#3c1f2c', line: '#6b3646', text: '#fff0e0', accent: '#ff9f43', head: '#ffd166', button: '#ff7b9c' },
    ocean: { name: 'Ocean', bg: '#0c1e24', panel: '#123039', line: '#24556a', text: '#e6fbff', accent: '#5ee6c8', head: '#8fe3ff', button: '#ffd166' },
    mono: { name: 'Mono', bg: '#141414', panel: '#222222', line: '#444444', text: '#f2f2f2', accent: '#e0e0e0', head: '#ffffff', button: '#bdbdbd' },
    candy: { name: 'Candy', bg: '#2b1838', panel: '#41245a', line: '#7a4ca0', text: '#fff0fb', accent: '#ff8ad8', head: '#9effe6', button: '#ffd6f2' },
    paper: { name: 'Paper', bg: '#3d342c', panel: '#efe4cf', line: '#bba584', text: '#2e2620', accent: '#c4573c', head: '#7a4a1c', button: '#5d9c6a' },
  };
  const THEME_KEY = 'pixel-datacentre-ui-theme';
  function uiTheme() { let t = null; try { t = JSON.parse(localStorage.getItem(THEME_KEY)); } catch (e) {} if (!t || !t.c) t = { preset: 'grape', c: Object.assign({}, THEMES.grape) }; return t; }
  function saveTheme(t) { try { localStorage.setItem(THEME_KEY, JSON.stringify(t)); } catch (e) {} }
  function applyTheme(t) {
    const c = t.c, mix = G.sprites.mix, sh = G.sprites.shade, r = document.documentElement.style;
    const set = (k, v) => r.setProperty('--' + k, v);
    set('bg', c.bg); set('panel', c.panel); set('line', c.line); set('text', c.text);
    set('panel2', mix(c.panel, c.line, 0.3)); set('top', mix(c.panel, c.line, 0.45)); set('deep', sh(c.bg, -0.45)); set('deep2', mix(c.bg, c.panel, 0.4));
    set('well', mix(c.bg, c.panel, 0.25)); set('ghost', mix(c.panel, c.line, 0.65)); set('dim', mix(c.text, c.line, 0.42));
    set('pink', c.accent); set('yellow', c.head); set('mint', c.button);
  }
  G.ui.applyTheme = () => applyTheme(uiTheme());
  G.ui.THEMES = THEMES;
  G.ui.themePreset = () => uiTheme().preset;
  G.ui.setTheme = (id) => { const th = THEMES[id]; if (!th) return; const t = { preset: id, c: Object.assign({}, th) }; delete t.c.name; saveTheme(t); applyTheme(t); };
  function themeBox() {
    const t = uiTheme();
    let h = `<div class="row wrap">${Object.entries(THEMES).map(([id, th]) => `<button class="btn small ${t.preset === id ? 'on' : 'ghost'}" data-act="uitheme" data-id="${id}" title="${th.name}"><span class="chip" style="background:${th.bg};border:2px solid ${th.accent}"></span> ${th.name}</button>`).join('')}</div>`;
    const names = { bg: 'Background', panel: 'Panels', line: 'Borders', text: 'Text', accent: 'Accent', head: 'Headings', button: 'Buttons' };
    h += `<div class="grid2 small">${Object.entries(names).map(([k, n]) => `<span>${n}</span><input type="color" class="uicol" data-k="${k}" value="${t.c[k]}">`).join('')}</div>`;
    return h + `<div class="dim small">${t.preset === 'custom' ? 'Your own colours.' : 'Pick a preset, or change any colour to make your own.'} Saved on this computer.</div>`;
  }
  function gfxBox() {
    const g = G.render.gfx();
    const tg = (k, label, desc) => `<div class="row"><span class="grow">${label}<br><span class="dim small">${desc}</span></span>${btn('gfx', g[k] ? 'On' : 'Off', `data-id="${k}"`, g[k] ? 'small' : 'small ghost')}</div>`;
    return tg('retro', 'Retro pixel style', 'Crisp pixels, a rich palette and dithered shading instead of smooth gradients') +
      tg('depth', 'Depth layers', 'Dark leaves framing the view outside, hazy scenery in the distance') +
      tg('chunky', 'Big pixels', 'Twice as chunky, zoomed in closer');
  }
  // Updates: the version you're on and the Beta switch (same setting as the start menu's Settings)
  function updBox() {
    const U = G.update, why = U.betaBlocked();
    return `<div class="row"><span class="grow">This is version ${G.esc(G.VERSION)}${U.isBeta(G.VERSION) ? ' <b class="warn">(beta)</b>' : ''}</span></div>
      <div class="row"><span class="grow">Beta versions<br><span class="dim small">${why ? G.esc(why) : U.channel === 'beta' ? 'Gets test versions before everyone else. They may have bugs. New versions load next time you start' : 'Try new versions before they go out to everyone. They may have bugs'}</span></span>${why && window.desktop ? btn('updget', 'Get it', '', 'small ghost') : btn('beta', U.channel === 'beta' ? 'On' : 'Off', why || U.status === 'downloading' ? 'disabled' : '', U.channel === 'beta' ? 'small' : 'small ghost')}</div>`;
  }
  function soundBox() {
    const c = G.audio.cfg(S);
    const row = (k, label) => `<div class="volrow"><span>${label}</span><input type="range" class="vol" data-k="${k}" min="0" max="100" value="${Math.round(c[k] * 100)}"><b>${Math.round(c[k] * 100)}</b></div>`;
    return `<p class="sub">All sounds are made live by the game. Press <b>M</b> any time to mute.</p>
      ${row('master', 'Master')}${row('weather', 'Weather')}${row('machines', 'Computers')}${row('fx', 'Effects')}
      <div class="row">${btn('mute', c.muted ? '🔇 Unmute' : '🔊 Mute', '', c.muted ? '' : 'ghost')}</div>`;
  }
  // drop whatever is in your hands: back where it was, or refunded if you just bought it
  ui.cancelCarry = function () {
    const st = S || (G.state && G.state()); if (!st || !st.player.carry) return;
    const c = st.player.carry, r = G.cancelCarry(st);
    if (r === 'refund') G.toast(`↩️ Cancelled: ${G.money(c.refund || 0)} refunded.`);
    else if (r === 'back') G.toast('↩️ Put back where it was.');
    else if (r === 'near') G.toast('↩️ Put down on the nearest free spot.');
    else if (r === 'stuck') { G.toast('There is no free spot anywhere to put it down. Clear some space first.', 'bad'); return; }
    G.audio.sfx('place'); ui.dirty = true; ui.inspDirty = true;
  };
  G.ui.setState = (s) => { S = s; ui.selected = null; ui.placing = null; ui.dirty = true; ui.inspDirty = true; };

  // ---------------------------------------------------------------- toasts & modals
  G.toast = function (html, kind) {
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = html;
    $('#toasts').appendChild(el);
    setTimeout(() => el.classList.add('out'), 4200);
    setTimeout(() => el.remove(), 4800);
    while ($('#toasts').children.length > 5) $('#toasts').firstChild.remove();
  };
  G.modal = function (html) { $('#modal').innerHTML = `<div class="mbox">${html}</div>`; $('#modal').classList.remove('hidden'); };
  const closeModal = () => $('#modal').classList.add('hidden');

  // ---------------------------------------------------------------- formatting helpers
  const partStat = (p) => {
    switch (p.cat) {
      case 'cpu': return `${p.cores}C/${p.threads}T @ ${p.ghz} GHz · ${G.fmt(p.compute)} TF · ${G.fmt(p.power, 0)}W`;
      case 'gpu': return `${G.fmt(p.shaders, 0)} cores @ ${p.ghz} GHz · ${p.vram >= 1024 ? p.vram / 1024 + 'TB' : p.vram + 'GB'} VRAM · ${G.fmt(p.compute)} TF · ${G.fmt(p.power, 0)}W`;
      case 'ram': return `${p.gb >= 1024 ? p.gb / 1024 + 'TB' : p.gb + 'GB'} · +${Math.round(p.bonus * 100)}% CPU`;
      case 'ssd': return `${G.fmt(p.tb)} TB · ${G.fmt(p.mbs, 0)} MB/s`;
      case 'cool': return `${G.fmt(p.cooling, 0)} cooling`;
      case 'psu': return `${G.fmt(p.watts, 0)} W supply`;
    }
  };
  const tierBadge = (t) => `<span class="tier t${Math.min(9, Math.floor(t / 3))}">T${t + 1}</span>`;
  const selMachine = () => S.machines.find((m) => m.id === ui.selected) || null;
  const can = (cost) => (S.money >= cost ? '' : 'disabled');
  const btn = (act, label, attrs, cls) => `<button class="btn ${cls || ''}" data-act="${act}" ${attrs || ''}>${label}</button>`;
  G.btnHtml = (act, label, cls) => btn(act, label, '', cls);
  const costBtn = (act, cost, attrs, label) => `<button class="btn buy" data-act="${act}" data-cost="${cost}" ${attrs || ''} ${can(cost)}>${label || G.money(cost)}</button>`;

  // ---------------------------------------------------------------- panels
  function panelBuild() {
    const M = G.mults(S);
    const mt = G.maxTier(S);
    let h = `<h2>Build</h2><p class="sub">Buying a machine puts it in your hands. Walk to a clear floor spot and press <b>F</b> (or Space) to put it down. Press <b>E</b> next to a machine (or click it) to fit parts.</p>`;
    const slots = G.slotCap(S);
    const used = G.machineCount(S);
    h += `<div class="note small">⚡ Power circuit: <b>${used} / ${slots}</b> machines and server units in this building${used >= slots ? '. Full! Sell old machines or move to a bigger building.' : ''}</div>`;
    if (S.player.carry) h += `<div class="note small">✋ Your hands are full. Put it down with <b>F</b>, or ${btn('cancelcarry', '✕ Cancel', '', 'tiny')} to put it back (or get your money back if you just bought it).</div>`;
    for (const ch of G.CHASSIS) {
      const locked = ch.unlock > mt;
      const price = G.chassisPrice(S, ch, M);
      const slots = G.CAT_ORDER.filter((c) => ch.slots[c]).map((c) => `${ch.slots[c]}×${G.CATS[c].name}`).join(' ');
      if (ch.inRack) {
        h += `<div class="card ${locked ? 'locked' : ''}"><div class="row"><span class="chip" style="background:${ch.color}"></span><b>${ch.name}</b><span class="dim small">${G.money(price)}</span></div>
          <div class="dim small">${slots}. Slots into a rack bay: press <b>E</b> on a rack and buy units from its panel.</div>${locked ? `<div class="dim small">🔒 Unlocks with T${ch.unlock + 1} parts</div>` : ''}</div>`;
        continue;
      }
      h += `<div class="card ${locked ? 'locked' : ''}"><div class="row"><span class="chip" style="background:${ch.color}"></span><b>${ch.name}</b><span class="dim">${ch.w}×${ch.h} tiles</span></div>
        <div class="dim small">${ch.bays ? `Empty frame with ${ch.bays} bays for Server Units. Paint it, fill it, and link the units into a cluster.` : slots}</div>
        <div class="row end">${locked ? `<span class="dim small">🔒 Unlocks with T${ch.unlock + 1} parts</span>` : costBtn('place', price, `data-type="${ch.id}"`, 'Buy · ' + G.money(price))}</div></div>`;
    }
    // cooling
    {
      const w = G.world.get(S), zones = G.heat.zones || {};
      h += `<h3>Cooling</h3><p class="sub">Working machines heat up the room they're in. Above about 27°C their own coolers work less well and they slow down. Coolers pull the heat out (they use electricity). Bought coolers match your best tier (T${mt + 1}).</p>`;
      const rows = Object.keys(S.temps || {}).map((z) => ({ z, T: S.temps[z], info: G.heat.zoneInfo(S, w, z), zz: zones[z] || {} })).filter((r) => r.info && (r.zz.q > 1 || r.zz.cap)).sort((a, b) => b.T - a.T);
      if (rows.length) h += `<div class="grid2 small">${rows.map((r) => `<span>${G.esc(r.info.name)}</span><b class="${r.T > 32 ? 'bad' : r.T > 27 ? 'warn' : 'good'}">🌡 ${Math.round(r.T)}°C · ${G.fmt((r.zz.q || 0) / 1000, 1)} kW heat${r.zz.cap ? ` · ❄ ${G.fmt(r.zz.cap / 1000, 1)} kW` : ''}</b>`).join('')}</div>`;
      for (const c of G.COOLERS) {
        const locked = mt < c.unlock, price = G.heat.coolerPrice(S, c, mt), cap = c.cap * Math.pow(1.22, mt);
        h += `<div class="card ${locked ? 'locked' : ''}"><div class="row"><b>${c.icon} ${c.name}</b><span class="grow"></span><span class="dim small">${G.DECOR[c.id].w}×1 tile</span></div>
          <div class="dim small">${c.desc} Removes ${G.fmt(cap / 1000, 1)} kW of heat, uses ${G.fmt(cap / c.cop / 1000, 2)} kW.</div>
          <div class="row end">${locked ? `<span class="dim small">🔒 Unlocks with T${c.unlock + 1} parts</span>` : costBtn('buycooler', price, `data-id="${c.id}"`, 'Buy · ' + G.money(price))}</div></div>`;
      }
    }
    const floorM = S.machines.filter((m) => !m.rack);
    h += `<h3>Your machines (${floorM.length})</h3>`;
    const stats = G._stats || new Map();
    for (const m of floorM) {
      const st = stats.get(m.id);
      const ch = G.chassisById[m.type];
      const roleTag = m.role === 'manager' ? ' <span class="warn small">👑 Manager</span>' : m.mgr ? ' <span class="dim small">· team</span>' : '';
      const status = m.bays ? `<span class="dim small">${m.bays.filter(Boolean).length}/${m.bays.length} bays${G.rackUnits(S, m).some((u) => u.grp) ? ' · 🔗' : ''}</span>` : !st ? '' : st.status !== 'ok' ? `<span class="bad">${st.status}</span>` : m.job ? '<span class="good">Working</span>' : '<span class="warn">Idle</span>';
      const rm = m.carried ? null : G.world.room(G.world.get(S), m.x, m.y);
      h += `<div class="line click" data-act="select" data-id="${m.id}"><span class="chip" style="background:${ch.color}"></span>${ch.name}${roleTag} <span class="dim small">${m.carried ? 'in your hands' : rm ? G.ROOMS[rm.type].name : ''}</span><span class="grow"></span>${status}</div>`;
    }
    return h;
  }

  function panelShop() {
    const M = G.mults(S);
    const sel = selMachine();
    let h = `<h2>Parts shop</h2><div class="cats">${G.CAT_ORDER.map((c) => `<button class="btn small ${ui.shopCat === c ? 'on' : ''}" data-act="shopcat" data-cat="${c}">${G.CATS[c].icon} ${G.CATS[c].name}</button>`).join('')}</div>`;
    const brands = [...new Set(G.parts.filter((p) => p.cat === ui.shopCat).map((p) => p.brand))];
    h += `<select id="shopBrand"><option value="">All brands</option>${brands.map((b) => `<option ${ui.shopBrand === b ? 'selected' : ''}>${G.esc(b)}</option>`).join('')}</select>`;
    const mt = G.maxTier(S);
    const cap = G.bld(S).cap;
    const list = G.parts.filter((p) => p.cat === ui.shopCat && (!ui.shopBrand || p.brand === ui.shopBrand) && p.tier <= mt).sort((a, b) => b.tier - a.tier || b.q - a.q);
    if (mt + 1 < G.MAX_TIER) {
      h += mt + 1 >= cap
        ? `<div class="note">🏠 This building only fits parts up to T${cap}. Move to a bigger building (⭐ tab) for better tech.</div>`
        : `<div class="note">🔒 T${mt + 2} parts unlock after earning <b>${G.money(G.tierUnlockAt(mt + 1))}</b> in total (now ${G.money(S.runEarned)}).</div>`;
    }
    const canInstall = sel && G.chassisById[sel.type].slots[ui.shopCat] > 0;
    if (sel) h += `<div class="note small">Selected: <b>${G.chassisById[sel.type].name}</b>${canInstall ? ' · "Buy+fit" installs straight into it' : ' · it has no ' + G.CATS[ui.shopCat].name + ' slot'}</div>`;
    for (const p of list.slice(0, 80)) {
      const price = G.partPrice(S, p, M);
      const owned = S.inventory[p.id] || 0;
      h += `<div class="part"><div class="pn">${tierBadge(p.tier)} ${G.esc(p.name)} ${S.discovered[p.id] ? '' : '<span class="new">NEW</span>'}</div>
        <div class="row"><span class="dim small">${partStat(p)}${owned ? ` · owned ${owned}` : ''}</span><span class="grow"></span>
        ${costBtn('buypart', price, `data-pid="${p.id}"`)}${canInstall ? costBtn('buyfit', price, `data-pid="${p.id}"`, 'Buy+fit') : ''}</div></div>`;
    }
    if (list.length > 80) h += `<div class="dim small">…and ${list.length - 80} older models</div>`;
    return h;
  }

  function panelInv() {
    const sel = selMachine();
    const M = G.mults(S);
    const ids = Object.keys(S.inventory);
    let h = `<h2>Storage room</h2><p class="sub">Spare parts. Select a machine to fit them, or sell them for ${Math.round(M.sell * 100)}%.</p>`;
    if (S.spareUnits.length) {
      h += `<h3>🗄️ Spare server units (${S.spareUnits.length})</h3><p class="sub">Insert them from a rack's panel.</p>`;
      for (const u of S.spareUnits) {
        const st = G.machineStats(S, u);
        h += `<div class="part"><div class="row"><span class="chip" style="background:${u.color || G.chassisById[u.type].color}"></span>${G.esc(G.chassisById[u.type].name)} <span class="dim small">${G.fmt(st.cpu + st.gpu)} TF raw · ${G.fmt(st.gb, 0)}GB</span><span class="grow"></span>${btn('sellunit', 'Sell', `data-id="${u.id}"`, 'ghost')}</div></div>`;
      }
    }
    if (!ids.length) return h + `<div class="note">Empty! Buy parts in the 🛒 tab, or pull parts out of a machine.</div>`;
    for (const c of G.CAT_ORDER) {
      const ps = ids.map((id) => G.partsById[id]).filter((p) => p.cat === c).sort((a, b) => b.tier - a.tier);
      if (!ps.length) continue;
      h += `<h3>${G.CATS[c].icon} ${G.CATS[c].name}</h3>`;
      for (const p of ps) {
        const fit = sel && G.chassisById[sel.type].slots[c] > 0;
        h += `<div class="part"><div class="pn">${tierBadge(p.tier)} ${G.esc(p.name)} <b>×${S.inventory[p.id]}</b></div><div class="row"><span class="dim small">${partStat(p)}</span><span class="grow"></span>
          ${fit ? btn('fit', 'Fit', `data-pid="${p.id}"`) : ''}${btn('sellpart', 'Sell ' + G.money(G.partPrice(S, p, M) * M.sell), `data-pid="${p.id}"`, 'ghost')}</div></div>`;
      }
    }
    return h;
  }

  function jobLine(j, best) {
    const co = G.companies[j.company];
    const ind = G.industries[j.industry];
    const [kl, kc] = KIND[j.kind];
    const req = [j.minGb ? `RAM ≥${G.fmt(j.minGb, 0)}GB` : '', j.minTb ? `Disk ≥${G.fmt(j.minTb)}TB` : ''].filter(Boolean).join(' · ');
    const rate = best ? best[j.kind] : 0;
    const est = rate > 0 ? G.dur(j.units / rate) : '—';
    return { co, ind, kl, kc, req, est };
  }

  // ---------------------------------------------------------------- long-term contracts (Jobs tab)
  function contractsHtml(best) {
    const C = G.cloud, c = C.ensure(S), pm = C.payMult(S);
    const mbpsTxt2 = (v) => (v >= 1e6 ? G.fmt(v / 1e6) + ' Tbps' : v >= 1e3 ? G.fmt(v / 1e3) + ' Gbps' : G.fmt(v, 0) + ' Mbps');
    const perMin = (rate) => G.money(rate * 60 * pm) + '/min';
    const coName = (id) => G.esc(G.companies[id].name);
    const loyal = (id) => { const r = S.rep[id] || 0; return `<span class="${r < 0 ? 'bad' : 'dim'} small">loyalty ${r}</span>`; };
    const specs = (x) => [`${G.fmt(x.need)} TF/s`, x.minGb ? `RAM ≥${x.minGb}GB` : '', x.minTb ? `Disk ≥${G.fmt(x.minTb)}TB` : '', mbpsTxt2(x.mbps)].filter(Boolean).join(' · ');
    const workers = G._workers || [];
    const canRun = (x) => workers.some((w) => !C.isStore(w.obj) && C.meets(w.st, x));
    const byId = new Map(S.machines.map((m) => [m.id, m]));
    const wSt = new Map(workers.map((w) => [w.id, w.st]));
    // utilisation: how much of its machine a contract uses, so you can see when to upgrade
    const ubar = (label, f, txt) => { const pct = Math.round(f * 100), cls = f > 1 ? 'red' : f > 0.85 ? 'warn' : ''; return `<div class="ubar small"><span class="dim">${label}</span><div class="bar ${cls}"><i style="width:${Math.min(100, pct)}%"></i></div><span class="${f > 1 ? 'bad' : f > 0.85 ? 'warn' : 'dim'}">${pct}%</span></div>`; };
    const usage = (sv, m) => {
      const u = m && C.util(S, sv, wSt.get(m.id));
      if (!u) return '';
      const net = C.bandwidth(S) > 0 ? sv.mbps / C.bandwidth(S) : 0;
      let h2 = ubar(sv.kind === 'g' ? 'GPU load' : sv.kind === 'c' ? 'CPU load' : 'Load', u.cpu) + (u.ram ? ubar('RAM', u.ram) : '') + (u.disk ? ubar('Disk', u.disk) : '') + ubar('Internet', net);
      const grow = `<span class="dim">Users ×${G.fmt(sv.grow || 1)}${(sv.grow || 1) < C.GROW_MAX ? ' and growing' : ' (full size)'}</span>`;
      const when = u.eta === 0 ? '<span class="bad">Too slow at the evening peak: upgrade now</span>' : u.eta === Infinity ? '<span class="good">This machine can handle it at full size</span>' : `<span class="${u.eta < 3600 ? 'warn' : 'dim'}">Upgrade needed in about ${G.dur(u.eta)}</span>`;
      return h2 + `<div class="row small">${grow}<span class="grow"></span>${when}</div>`;
    };
    // choose which unit runs a contract (or let it pick any machine that fits)
    const pinRow = (sv) => {
      const taken = new Set(c.services.filter((q) => q !== sv).flatMap((q) => [q.pin, q.machine]).filter(Boolean));
      const opts = workers.filter((w) => !C.isStore(w.obj) && !taken.has(w.id) && (w.id === sv.pin || w.id === sv.machine || C.meets(w.st, sv)));
      const cur = sv.pin ? byId.get(sv.pin) : null;
      return `<div class="row small wrap"><span class="dim">Run on:</span>${btn('cpin', 'Any', `data-id="${sv.id}" data-m=""`, sv.pin ? 'tiny ghost' : 'tiny')}${opts.slice(0, 10).map((w) => btn('cpin', G.esc(G.machineLabel(S, w.obj, byId)), `data-id="${sv.id}" data-m="${w.id}"`, w.id === sv.pin ? 'tiny' : 'tiny ghost')).join('')}${cur && !opts.some((w) => w.id === sv.pin) ? `<span class="bad">📌 ${G.esc(G.machineLabel(S, cur, byId))} is too slow</span>` : ''}</div>`;
    };
    let h = `<h3>📜 Long-term contracts (${c.services.length})</h3><div class="dim small">You pick these yourself; the sales intern never does. Each one takes over a machine (or cluster) that meets its specs and pays every second, with no end date. Their users (and pay) grow over time and peak in the evening, so watch the load bars and upgrade before a contract outgrows its machine. If no machine meets the specs for ${Math.round(C.FAIL_AFTER / 60)} minutes, the contract fails (−loyalty). The timer pauses while the game is closed.</div>`;
    for (const sv of c.services) {
      const m = sv.machine && byId.get(sv.machine), where = m ? G.machineLabel(S, m, byId) : '';
      const left = Math.max(0, C.FAIL_AFTER - (sv.down || 0));
      h += `<div class="job"><div class="row">${kindTag(sv.kind)}<b>${G.esc(sv.name)}</b>${sv.special ? ' <span class="small">⭐</span>' : ''}<span class="grow"></span><span class="good">${perMin(sv.rate)}</span></div>
        <div class="row small"><span>${coName(sv.company)}</span><span class="grow"></span>${loyal(sv.company)}</div>
        <div class="small dim">Needs ${specs(sv)} · earned ${G.money(sv.earned, 0)}</div>
        ${usage(sv, m)}
        ${pinRow(sv)}
        <div class="row small">${sv.state === 'waiting' ? `<span class="bad">⚠ No free machine meets the specs: fails in ${G.dur(left)}</span>` : sv.state === 'over' ? `<span class="bad">● Overloading ${G.esc(where)}: paying less and losing loyalty. Upgrade it or end the contract.</span>` : sv.state === 'slow' ? `<span class="warn">● Running on ${G.esc(where)}, slowed by bandwidth</span>` : `<span class="good">● Running on ${G.esc(where)}</span>`}<span class="grow"></span>${btn('cendsvc', 'End', `data-id="${sv.id}"`, 'tiny ghost')}</div></div>`;
    }
    for (const o of c.svcOffers) {
      const ok = canRun(o);
      h += `<div class="job offer ${ok ? '' : 'cant'}"><div class="row">${kindTag(o.kind)}<b>${G.esc(o.name)}</b>${o.special ? ' <span class="small" title="Storage customer">⭐</span>' : ''}<span class="grow"></span><span class="good">${perMin(o.rate)}</span></div>
        <div class="row small"><span>${coName(o.company)} <span class="dim">· ${G.SIZES[G.companies[o.company].size].name}</span></span><span class="grow"></span>${loyal(o.company)}</div>
        <div class="row small"><span class="dim">No end date · ${specs(o)}${ok ? '' : ' · <span class="bad">no machine meets this</span>'}</span><span class="grow"></span>${btn('csvc', 'Accept', `data-id="${o.id}"`)}${btn('cdecl', '✕', `data-id="${o.id}"`, 'ghost')}</div></div>`;
    }
    if (!c.services.length && !c.svcOffers.length) h += `<div class="dim small">New contract offers turn up every minute or two.</div>`;
    return h;
  }

  function panelContracts() {
    const stats = G._stats || new Map();
    const M = G.mults(S);
    const best = { c: 0, g: 0, m: 0 };
    const workers = G._workers || [];
    const qual = (j) => workers.some((w) => G.qualifies(w.st, j));
    for (const w of workers) { const st = w.st; if (st.status !== 'ok') continue; best.c = Math.max(best.c, st.cpuRate); best.g = Math.max(best.g, st.gpuRate); best.m = Math.max(best.m, st.gpu ? st.mixRate : 0); }
    let h = `<h2>Jobs</h2>`;
    if (G.lv(S, 'autoaccept')) h += `<label class="toggle"><input type="checkbox" data-act="auto" ${S.autoAccept ? 'checked' : ''}> Sales intern auto-accepts jobs your machines can do</label>`;
    else h += `<div class="note small">Tip: hire a <b>Sales Intern</b> in 🔬 Upgrades to auto-accept jobs (and keep earning while you're away).</div>`;
    const active = S.queue;
    const ups = S.cloud ? S.cloud.uploads : [];
    if (ups.length) h += `<div class="note small">⬆️ ${ups.length} finished job${ups.length > 1 ? 's are' : ' is'} uploading results (${G.money(ups.reduce((a, u) => a + u.cash, 0), 0)} on the way). A faster internet line in the ☁️ Cloud tab speeds this up.</div>`;
    h += contractsHtml(best);
    h += `<h3>⏱️ Short-term jobs</h3><div class="dim small">One-off jobs with a deadline. Your sales intern and manager PCs can take these on by themselves.</div><h3>In progress (${active.length})</h3>`;
    if (!active.length) h += `<div class="dim small">No jobs yet. Accept an offer below!</div>`;
    for (const j of active) {
      const { co, ind, kl, kc } = jobLine(j, best);
      const pct = Math.min(100, (j.done / j.units) * 100);
      h += `<div class="job"><div class="row"><span class="kind ${kc}">${kl}</span><b>${G.esc(j.task)}</b><span class="grow"></span><span class="good">${G.money(j.reward)}</span></div>
        <div class="row small"><span class="dot" style="background:${ind.color}"></span>${G.esc(co.name)}<span class="grow"></span><span class="dim" data-live="dl" data-id="${j.id}">⏳ ${G.dur(j.deadline)}</span></div>
        <div class="bar"><i data-prog="${j.id}" style="width:${pct}%"></i></div>${j.state === 'queued' ? `<div class="small ${qual(j) ? 'dim' : 'bad'}">${qual(j) ? 'Waiting for a free machine' : '⚠ No machine meets the specs'}</div>` : ''}</div>`;
    }
    h += `<h3>Job offers (${S.offers.length})</h3>`;
    for (const o of S.offers) {
      const { co, ind, kl, kc, req, est } = jobLine(o, best);
      const ok = qual(o);
      h += `<div class="job offer ${ok ? '' : 'cant'}"><div class="row"><span class="kind ${kc}">${kl}</span><b>${G.esc(o.task)}</b><span class="grow"></span><span class="good">${G.money(o.reward)}</span></div>
        <div class="row small"><span class="dot" style="background:${ind.color}"></span>${G.esc(co.name)} <span class="dim">· ${G.SIZES[co.size].name} · ${ind.name}</span></div>
        <div class="row small"><span class="dim">~${est} · ${req || 'no special specs'}${ok ? '' : ' · <span class="bad">no machine qualifies</span>'}</span><span class="grow"></span>
        ${btn('accept', 'Accept', `data-id="${o.id}"`)}${btn('decline', '✕', `data-id="${o.id}"`, 'ghost')}</div></div>`;
    }
    return h;
  }

  function panelCompanies() {
    const nextSize = G.SIZES.find((z) => z.fame > S.fame);
    let h = `<h2>Clients</h2><p class="sub">${G.companies.length.toLocaleString()} companies across ${G.industries.length} industries. Finishing jobs earns fame, which opens bigger clients. Repeat work builds a client's loyalty (+0.5% pay each, up to +50%).</p>
      <div class="note small">Fame <b>${G.fmt(S.fame, 0)}</b>${nextSize ? ` · ${nextSize.name} clients at ${nextSize.fame}` : ' · every client size unlocked'}</div>
      <input id="coSearch" placeholder="Search companies…" value="${G.esc(ui.coSearch)}">
      <select id="coInd"><option value="-1">All industries</option>${G.industries.map((i) => `<option value="${i.id}" ${ui.coInd === i.id ? 'selected' : ''}>${i.name}</option>`).join('')}</select>
      <div id="coList"></div>`;
    return h;
  }
  function renderCompanyList() {
    const el = $('#coList'); if (!el) return;
    const q = ui.coSearch.toLowerCase();
    const list = G.companies.filter((c) => (ui.coInd < 0 || c.industry === ui.coInd || c.side === ui.coInd) && (!q || c.name.toLowerCase().includes(q)))
      .sort((a, b) => (S.rep[b.id] || 0) - (S.rep[a.id] || 0) || a.name.localeCompare(b.name));
    const per = 50, pages = Math.max(1, Math.ceil(list.length / per));
    ui.coPage = Math.min(ui.coPage, pages - 1);
    let h = `<div class="dim small">${list.length} match</div>`;
    for (const c of list.slice(ui.coPage * per, ui.coPage * per + per)) {
      const ind = G.industries[c.industry];
      const locked = S.fame < G.SIZES[c.size].fame;
      const rep = S.rep[c.id] || 0;
      h += `<div class="line ${locked ? 'locked' : ''}"><span class="dot" style="background:${ind.color}"></span><span><b>${G.esc(c.name)}</b><br><span class="dim small">${ind.name}${c.side >= 0 ? ' + ' + G.industries[c.side].name : ''} · ${G.SIZES[c.size].name}</span></span><span class="grow"></span>${locked ? '🔒' : `<span class="${rep < 0 ? 'bad' : 'good'} small">♥${rep}</span>`}</div>`;
    }
    h += `<div class="row">${btn('copage', '◀', `data-d="-1" ${ui.coPage ? '' : 'disabled'}`, 'small')}<span class="grow center small">Page ${ui.coPage + 1}/${pages}</span>${btn('copage', '▶', `data-d="1" ${ui.coPage < pages - 1 ? '' : 'disabled'}`, 'small')}</div>`;
    el.innerHTML = h;
  }

  // ---------------------------------------------------------------- cloud: storage, services and the internet line
  const mbpsTxt = (v) => (v >= 1e6 ? G.fmt(v / 1e6) + ' Tbps' : v >= 1e3 ? G.fmt(v / 1e3) + ' Gbps' : G.fmt(v, 0) + ' Mbps');
  const kindTag = (k) => `<span class="kind ${KIND[k][1]}">${KIND[k][0]}</span>`;
  function panelCloud() {
    const C = G.cloud, c = C.ensure(S), M = G.mults(S);
    const stats = G._stats || null;
    const cap = C.capacity(S, stats), used = C.used(S), bw = C.bandwidth(S), pm = C.payMult(S);
    const net = C.line(S), next = C.netNext(S);
    const coName = (id) => G.esc(G.companies[id].name);
    const loyal = (id) => { const r = S.rep[id] || 0; return `<span class="${r < 0 ? 'bad' : 'dim'} small">loyalty ${r}</span>`; };
    const perMin = (rate) => G.money(rate * 60 * pm) + '/min';
    const locked = G.maxTier(S) < 5;
    let h = `<h2>Cloud</h2><p class="sub">Rent out storage to companies, and upgrade the internet line that long-term contracts use and every finished job uploads its results through.</p>`;
    // internet line
    const svcUse = c.services.filter((x) => x.machine).reduce((a, x) => a + x.mbps, 0);
    h += `<div class="card"><div class="row"><b>🌐 ${net.name}</b><span class="grow"></span><b>${mbpsTxt(bw)}</b></div>
      <div class="grid2 small"><span>Contracts use</span><b>${mbpsTxt(Math.min(bw, svcUse))}${svcUse > bw ? ` <span class="bad">(want ${mbpsTxt(svcUse)}, slowed to ${Math.round((c.throttle || 1) * 100)}%)</span>` : ''}</b><span>Uploads get</span><b>${mbpsTxt(c.upRate || bw)}</b></div>
      <div class="dim small">Finished jobs upload their results to the company and pay when the upload is done. Long-term contracts need bandwidth too. Network Tuning and Peering Deals in 🔬 Upgrades help as well.</div>
      <div class="row end">${next ? costBtn('netup', C.netPrice(S, next), '', `Upgrade to ${next.name} (${mbpsTxt(next.mbps * (bw / net.mbps))}) · ${G.money(C.netPrice(S, next))}`) : '<span class="good small">Fastest line there is</span>'}</div></div>`;
    // uploads
    if (c.uploads.length) {
      h += `<h3>⬆️ Uploading results (${c.uploads.length})</h3>`;
      for (const u of c.uploads.slice(0, 6)) h += `<div class="part"><div class="row small"><span>${G.esc(u.task)} · ${coName(u.company)}</span><span class="grow"></span><span class="dim">${G.fmt(u.gb)} GB · ${G.money(u.cash, 0)}</span></div><div class="bar"><i data-up="${u.id}" style="width:${Math.min(100, (1 - u.left / u.gb) * 100)}%"></i></div></div>`;
      if (c.uploads.length > 6) h += `<div class="dim small">…and ${c.uploads.length - 6} more</div>`;
    }
    // storage
    h += `<h3>🗄️ Cloud storage</h3><div class="card"><div class="row"><b>${G.fmt(used)} / ${G.fmt(cap)} TB rented</b><span class="grow"></span><span class="good small">${perMin(c.stores.filter((x) => x.ok).reduce((a, x) => a + x.rate, 0))}</span></div>
      <div class="bar"><i style="width:${cap ? Math.min(100, (used / cap) * 100) : 0}%"></i></div>
      <div class="dim small">${locked ? '🔒 Opens up with Server Racks (T6 parts).' : cap ? 'Storage deals never run out. They pay every second until a company loses faith in you: failed jobs cost loyalty, and so does running out of room.' : 'Buy a <b>Storage Unit (2U)</b> from a rack\'s panel and fill it with SSDs to start renting space.'}</div></div>`;
    const pools = [1, 2, 3, 4].filter((p) => S.machines.some((u) => C.isStore(u) && u.pool === p));
    if (pools.length) {
      h += `<div class="card"><div class="row"><b>🗄️ Storage pools</b><span class="grow"></span><span class="dim small">group units from a rack's panel</span></div>`;
      for (const p of [0, ...pools]) { const pc = C.capacity(S, stats, p), pu = C.poolUsed(S, p); h += `<div class="ubar small"><span>${p ? 'Pool ' + G.GROUP_NAMES[p] : 'Shared'}</span><div class="bar ${pu > pc + 1e-9 ? 'red' : ''}"><i style="width:${pc ? Math.min(100, (pu / pc) * 100) : 0}%"></i></div><span class="dim">${G.fmt(pu)}/${G.fmt(pc)} TB</span></div>`; }
      h += `<div class="dim small">A deal kept in a pool only uses that pool's units. Deals in Shared use whatever room is left anywhere.</div></div>`;
    }
    for (const x of c.stores) h += `<div class="card"><div class="row"><b>${coName(x.company)}</b><span class="grow"></span>${loyal(x.company)}</div>
      ${pools.length ? `<div class="row small wrap"><span class="dim">Keep in:</span>${[0, ...pools].map((p) => btn('spool', p ? 'Pool ' + G.GROUP_NAMES[p] : 'Shared', `data-id="${x.id}" data-p="${p}"`, (x.pool || 0) === p ? 'tiny' : 'tiny ghost')).join('')}</div>` : ''}
      <div class="row small"><span>${G.fmt(x.tb)} TB · ${perMin(x.rate)}</span><span class="grow"></span>${x.ok ? '<span class="good">● Stored</span>' : '<span class="bad">⚠ Out of room, not paying</span>'}</div>
      <div class="row small"><span class="dim">Earned ${G.money(x.earned, 0)}</span><span class="grow"></span>${btn('cendstore', 'End deal', `data-id="${x.id}"`, 'tiny ghost')}</div></div>`;
    if (c.storeOffers.length) {
      h += `<div class="dim small">Companies asking for space:</div>`;
      for (const o of c.storeOffers) {
        const fits = cap - used >= o.tb - 1e-9;
        h += `<div class="card"><div class="row"><b>${coName(o.company)}</b><span class="dim small">${G.esc(G.industries[G.companies[o.company].industry].name)}</span><span class="grow"></span>${loyal(o.company)}</div>
          <div class="row small"><span>${G.fmt(o.tb)} TB · <b class="good">${perMin(o.rate)}</b> · no end date</span><span class="grow"></span>${fits ? btn('cstore', 'Accept', `data-id="${o.id}"`, 'tiny') : '<span class="dim">need more room</span>'}${btn('cdecl', '✕', `data-id="${o.id}"`, 'tiny ghost')}</div></div>`;
      }
    }
    h += `<div class="note small">📜 Long-term contracts (AI APIs, game servers, websites...) are in the 📋 Jobs tab. Storage customers offer the best-paying ones.</div>`;
    return h;
  }

  function panelResearch() {
    let h = `<h2>Upgrades</h2><p class="sub">Company-wide upgrades. They apply in every building you own and are kept when you move.</p>`;
    for (const r of G.research) {
      const l = G.lv(S, r.id);
      const max = l >= r.max;
      const cost = G.researchCost(r, l);
      h += `<div class="card"><div class="row"><b>${r.name}</b><span class="grow"></span><span class="dim small">Lv ${l}/${r.max}</span></div><div class="dim small">${r.desc}</div>
        <div class="row end">${max ? '<span class="good small">MAXED</span>' : costBtn('research', cost, `data-id="${r.id}"`)}</div></div>`;
    }
    return h;
  }

  const THEME_ICON = { house: '🏠', warehouse: '🏭', office: '🏢', datacentre: '🗄️' };
  const bInfo = (b) => `${b.w}×${b.h} tiles · ${b.slots} machines · parts up to T${b.cap} · ${Math.round(b.passive * 1000) / 10}% passive${b.pay > 1 ? ` · +${Math.round((b.pay - 1) * 100)}% pay` : ''}`;
  function panelPrestige() {
    const here = G.bld(S), passive = G.passiveRate(S);
    let h = `<h2>Your buildings</h2><p class="sub">You keep every building you buy. The ones you are not in keep running in the background and pay a passive share (1–5%) of what they were making when you left, forever. Walk between them any time.</p>`;
    h += `<div class="note">💤 Passive income from your other buildings: <b>${G.money(passive)}/s</b></div>`;
    const all = [{ id: S.siteId, def: here, rate: S.siteRate, here: true }, ...S.sites].sort((a, b) => a.def.tier - b.def.tier);
    for (const x of all) {
      const d = x.def;
      h += `<div class="card ${x.here ? 'here' : ''}"><div class="row"><b>${x.here ? '📍' : THEME_ICON[d.theme] || '🏢'} ${G.esc(d.name)}</b><span class="grow"></span><span class="dim small">Tier ${d.tier + 1}</span></div>
        <div class="dim small">${bInfo(d)}</div>
        <div class="row"><span class="small">${x.here ? `Making about <b>${G.money(Math.max(0, S.siteRate))}/s</b> here now` : `Was making ${G.money(x.rate)}/s · pays you <b class="good">${G.money(x.rate * d.passive)}/s</b>`}</span><span class="grow"></span>${x.here ? '<span class="good small">You are here</span>' : btn('travel', '🚶 Go there', `data-id="${x.id}"`, 'small')}</div></div>`;
    }
    const offers = G.buildingOffers(S);
    const gain = G.starsFor(S);
    h += `<h2>Buy a new building</h2><p class="sub">Pick one of these. When you move, the building's price is paid and <b>${Math.round(G.RUNNING_COST * 100)}% of the cash left over goes on running costs</b> for your empire. Everything else stays yours.</p>
      <div class="note">⭐ Stars: <b>${S.stars}</b> (+10% pay each) · moving now earns <b>+${gain}</b></div>`;
    for (const b of offers) {
      h += `<div class="card offerb"><div class="row"><b>${THEME_ICON[b.theme]} ${G.esc(b.name)}</b><span class="grow"></span><span class="dim small">Tier ${b.tier + 1} · ${b.scene}</span></div>
        <div class="dim small">${bInfo(b)}</div><div class="small">✨ ${b.perk}</div>
        <div class="row end">${costBtn('prestige', b.price, `data-id="${b.id}"`, `Buy · ${G.money(b.price)}`)}</div></div>`;
    }
    return h;
  }

  function panelGarden() {
    const g = S.garden, o = S.outdoor, GD = G.garden, m = GD.mult(S), W = GD.wx(S);
    const site = G.world.get(S).site;
    if (!site.garden) {
      let h = `<h2>Yard</h2><p class="sub">Only houses have gardens. Your vegetable beds, seeds and tools are waiting at your house: travel back from the ⭐ Move tab to tend them. Here you can still put up sheds in the yard for extra machines.</p>`;
      const items = Object.entries(g.basket), total = items.reduce((a, [id, n]) => a + n * G.cropById[id].sell * m, 0);
      if (items.length) h += `<h3>Harvest basket</h3><div class="row wrap">${items.map(([id, n]) => `<span class="cropchip">${G.cropById[id].icon} ${n}</span>`).join('')}</div><div class="row end">${btn('sellbasket', `Sell all at the market · ${G.money(total)}`)}</div>`;
      h += `<h3>Sheds</h3><p class="sub">Machines inside add to this building's power circuit, and the outside air cools them (great on cold days, worse on hot ones). ${o.sheds.length}/${GD.MAX_SHEDS} built.</p>`;
      for (const sh of G.SHEDS) { const price = GD.shedPrice(S, sh); h += `<div class="card"><div class="row"><b>${sh.icon} ${sh.name}</b><span class="grow"></span><span class="dim small">${sh.w}×${sh.h} · +${sh.slots} machines</span></div><div class="dim small">${sh.desc}</div><div class="row end">${o.sheds.length >= GD.MAX_SHEDS ? '<span class="dim small">No room for more</span>' : costBtn('buyshed', price, `data-id="${sh.id}"`)}</div></div>`; }
      return h;
    }
    let h = `<h2>Garden</h2><p class="sub">Walk out of the ${site.kind === 'street' ? 'back door to your back garden' : 'front door to your garden'}. Pick a tool with <b>1–4</b>, then press <b>E</b> on the ground in front of you.</p>`;
    h += `<div class="row wrap">${G.TOOLS.map((t) => btn('tool', `${t.icon} ${t.key} ${t.name}`, `data-id="${t.id}" title="${t.desc}"`, g.tool === t.id ? 'small' : 'small ghost')).join('')}</div>`;
    h += `<div class="dim small">${G.TOOLS.find((t) => t.id === g.tool).desc}</div>`;
    // what the weather is doing to the garden right now
    const notes = [];
    if (G.FOL && !W.moon) { const se = G.FOL.season(); const what = se.blossom > 0.4 ? 'trees in blossom and fresh green leaves' : se.lush > 0.6 ? 'everything lush and in flower' : se.falling > 0.4 ? 'leaves turning and falling: lots to rake' : se.bare > 0.7 ? 'bare branches, leaves on the ground and dull grass' : se.autumn > 0.2 ? 'the leaves are starting to turn' : 'leaves coming back'; notes.push(`${se.icon} <b>${se.name}</b> (today's real date${se.south ? ', southern hemisphere' : ''}): ${what}.`); }
    if (W.moon) notes.push('🌑 No weather on the Moon: crops only grow with watering.');
    if (W.wet) notes.push('🌧️ Rain is watering your plots and filling the water butt.');
    if (W.sunny) notes.push('☀️ Sunshine: tomatoes, chillies and sunflowers grow faster.');
    if (W.temp > 24) notes.push('🔥 Hot day: soil dries out quickly, chillies love it.');
    if (W.frost) notes.push('🥶 Frost! Tender crops are getting damaged. Hardy ones (radish, lettuce, carrot) are fine.');
    if (o.snow > 0.3) notes.push('☃️ There is snow on the ground: build a snowman with your hands.');
    if (W.wind > 0.35 && !W.moon) notes.push('🍂 Windy: leaves are piling up on the lawn. Rake them for compost.');
    if (!W.day) notes.push('🌙 Night: crops grow at half speed.');
    if (o.sheds.length && W.temp != null) notes.push(`🛖 Sheds aren't insulated: inside they sit near the outdoor temperature (${Math.round(G.heat.outsideTemp(S))}°C), plus the heat your machines make.`);
    if (notes.length) h += `<div class="note">${notes.join('<br>')}</div>`;
    h += `<div class="grid2"><span>Watering can</span><b>💧 ${g.can}/${GD.CAN_MAX}</b><span>Water butt</span><b>${Math.round(o.butt * 100)}%</b>
      <span>Compost</span><b>${g.compost} (+${g.leafBag} bags of leaves)</b><span>Tidy lawn</span><b>${Math.round(GD.tidy * 100)}% → +${(GD.tidy * 3).toFixed(1)}% pay</b>
      <span>Plots</span><b>${Object.keys(o.plots).length}</b></div>`;
    // basket
    const items = Object.entries(g.basket);
    const total = items.reduce((a, [id, n]) => a + n * G.cropById[id].sell * m, 0);
    h += `<h3>Harvest basket</h3>${items.length ? `<div class="row wrap">${items.map(([id, n]) => `<span class="cropchip">${G.cropById[id].icon} ${n}</span>`).join('')}</div><div class="row end">${btn('sellbasket', `Sell all at the market · ${G.money(total)}`)}</div>` : '<div class="dim small">Nothing picked yet.</div>'}`;
    // seeds
    h += `<h3>Seeds</h3><p class="sub">Press <b>Q</b> outside to switch which seed you plant.</p>`;
    for (const c of G.CROPS) {
      const own = g.seeds[c.id] || 0;
      h += `<div class="card ${g.seed === c.id ? 'here' : ''}"><div class="row"><b>${c.icon} ${c.name}</b><span class="grow"></span><span class="dim small">${own ? own + ' seeds' : ''}</span></div>
        <div class="dim small">${G.dur(c.time)} to grow · sells for ${G.money(c.sell * m)} · ${c.note}</div>
        <div class="row end">${costBtn('buyseed', c.seed * m, `data-id="${c.id}" data-n="1"`, `1 · ${G.money(c.seed * m)}`)}${costBtn('buyseed', c.seed * m * 10, `data-id="${c.id}" data-n="10"`, `10 · ${G.money(c.seed * m * 10)}`)}</div></div>`;
    }
    // sheds
    h += `<h3>Sheds</h3><p class="sub">Build a shed on the lawn. Machines inside add to this building's power circuit, and the outside air cools them (great on cold days, worse on hot ones). ${o.sheds.length}/${GD.MAX_SHEDS} built.</p>`;
    for (const sh of G.SHEDS) {
      const price = GD.shedPrice(S, sh);
      h += `<div class="card"><div class="row"><b>${sh.icon} ${sh.name}</b><span class="grow"></span><span class="dim small">${sh.w}×${sh.h} · +${sh.slots} machines</span></div><div class="dim small">${sh.desc}</div>
        <div class="row end">${o.sheds.length >= GD.MAX_SHEDS ? '<span class="dim small">No room for more</span>' : costBtn('buyshed', price, `data-id="${sh.id}"`)}</div></div>`;
    }
    return h;
  }

  function panelStats() {
    const parts = Object.keys(S.discovered).length;
    const res = G.research.reduce((a, r) => a + G.lv(S, r.id), 0);
    const day = Math.floor(S.gameTime / 86400) + 1;
    let h = `<h2>Stats</h2><div class="grid2">
      <span>Building</span><b>${G.bld(S).name}</b>
      <span>In-game day</span><b>${day}</b>
      <span>Played</span><b>${G.dur(S.stats.playTime)}</b>
      <span>Earned since last move</span><b>${G.money(S.moveEarned || 0)}</b>
      <span>Buildings owned</span><b>${S.sites.length + 1}</b>
      <span>Passive income</span><b>${G.money(G.passiveRate(S))}/s</b>
      <span>Earned all time</span><b>${G.money(S.lifetime)}</b>
      <span>Jobs done</span><b>${S.stats.jobsDone.toLocaleString()}</b>
      <span>Jobs missed</span><b>${S.stats.jobsFailed.toLocaleString()}</b>
      <span>Parts collected</span><b>${parts}/${G.parts.length}</b>
      <span>Upgrade levels</span><b>${res}/${G.TOTAL_RESEARCH_LEVELS}</b>
      <span>Moves (prestige)</span><b>${S.stats.prestiges}</b>
    </div>
    <div class="bar big"><i style="width:${(parts / G.parts.length) * 100}%"></i></div><div class="dim small center">Collection: ${parts + res} of ${G.TOTAL_UPGRADES.toLocaleString()} upgrades</div>
    <h3>Save</h3><p class="sub">The game saves itself every 15 seconds and when you close it. Time keeps ticking while you are away (up to 24h, at reduced pay).</p>
    <h3>Real weather</h3>${weatherBox()}
    <h3>Interface colours</h3>${themeBox()}
    <h3>Graphics</h3>${gfxBox()}
    <h3>Sound</h3>${soundBox()}
    <h3>Updates</h3>${updBox()}
    <h3>Character</h3><div class="row">${btn('editchar', '👗 Wardrobe & clothes shop')}</div>
    <div class="row wrap">${btn('save', 'Save now')}${btn('export', 'Export')}${btn('import', 'Import')}${btn('wipe', 'Reset game', '', 'danger')}${btn('pause', '☰ Main menu', '', 'ghost')}</div>
    <h3>Time</h3><p class="sub">1 real day = 2 in-game days. Electricity is cheaper at night (20:00–06:00).</p>`;
    return h;
  }

  function weatherBox() {
    const cfg = S.weatherCfg, now = G.weather.now;
    const k = G.weather.coolMult();
    let h = `<p class="sub">Show the weather where you are outside the building. Cold days give your machines free extra cooling, hot days make it harder.</p>
      <div class="row wrap">${btn('wxmode', 'Off', 'data-m="off"', cfg.mode === 'off' ? 'on' : 'ghost')}${btn('wxmode', '📍 Auto-detect', 'data-m="auto"', cfg.mode === 'auto' ? 'on' : 'ghost')}${btn('wxmode', '🏙️ My town', 'data-m="town"', cfg.mode === 'town' ? 'on' : 'ghost')}</div>`;
    if (cfg.mode === 'town') h += `<div class="row"><input id="wxTown" placeholder="Town or city" value="${G.esc(cfg.town || '')}">${btn('wxset', 'Set')}</div>`;
    if (cfg.mode === 'auto') h += `<p class="sub">Auto-detect finds your rough location from your internet connection (via get.geojs.io).</p>`;
    if (cfg.mode !== 'off') {
      if (now.error) h += `<div class="note small bad">Couldn't get the weather: ${G.esc(now.error)}. Will retry shortly.</div>`;
      else if (now.updated) h += `<div class="note small">${G.weather.ICON[now.type]} <b>${G.weather.label(now)}</b>, ${Math.round(now.temp)}°C in ${G.esc(now.place)}<br><span class="dim">Wind ${Math.round(now.windKmh || 0)} km/h (gusts ${Math.round(now.gusts || 0)}) · ${now.precip ? now.precip + ' mm/h · ' : ''}visibility ${now.visibility >= 10000 ? '10+ km' : (now.visibility / 1000).toFixed(1) + ' km'}</span>${k !== 1 ? `<br>Cooling ${k > 1 ? '+' : ''}${Math.round((k - 1) * 100)}% from the outside air` : ''}</div>`;
      else h += `<div class="note small">Checking the sky…</div>`;
    }
    return h;
  }

  // ---------------------------------------------------------------- inspector
  function renderInspector() {
    const el = $('#inspector');
    const m = selMachine();
    const wasHidden = el.classList.contains('hidden');
    if (!m) { el.classList.add('hidden'); if (!wasHidden) G.onResize(); return; }
    el.classList.remove('hidden');
    if (wasHidden) setTimeout(G.onResize, 0);
    const ch = G.chassisById[m.type];
    if (m.bays) { el.innerHTML = rackPanel(m); return; }
    const st = G.machineStats(S, m);
    const parent = m.rack ? G.parentOf(S, m) : null;
    const lead = parent && m.grp ? G.leadOf(S, m) : m;
    const job = lead.job && S.queue.find((j) => j.id === lead.job);
    const M = G.mults(S);
    const svc = G.cloud.serviceOf(S, lead);
    const statusTxt = st.status !== 'ok' ? `<span class="bad">⚠ ${st.status}</span>` : ch.store ? `<span class="good">☁️ Storage online</span>` : svc ? `<span class="good">☁️ Running ${G.esc(svc.name)}</span>` : job ? `<span class="good">● Working</span>` : `<span class="warn">● Idle</span>`;
    let h = `${parent ? `<div class="row">${btn('select', '◀ Back to rack', `data-id="${parent.id}"`, 'ghost small')}<span class="dim small">Bay ${m.bay + 1}${m.grp ? ` · 🔗 in cluster ${G.GROUP_NAMES[m.grp]}` : ''}</span></div>` : ''}
      <div class="row"><span class="chip" style="background:${m.color || ch.color}"></span><b>${ch.name}</b><span class="grow"></span>${btn('close', '✕', '', 'ghost small')}</div>
      ${paintRow(m)}
      <div class="small">${statusTxt}${st.throttle < 0.99 && st.status === 'ok' ? ` <span class="warn">🔥 throttled to ${Math.round(st.throttle * 100)}%</span>` : ''}</div>
      <div class="grid2 small">
        <span>CPU</span><b>${G.fmt(st.cpuRate)} TF/s${st.cores ? ` <span class="dim">· ${st.cores}C/${st.threads}T</span>` : ''}</b>
        <span>GPU</span><b>${G.fmt(st.gpuRate)} TF/s${st.shaders ? ` <span class="dim">· ${G.fmt(st.shaders, 0)} cores, ${st.vram}GB VRAM (+${Math.round((st.vramB || 0) * 100)}%)</span>` : ''}</b>
        <span>RAM</span><b>${G.fmt(st.gb, 0)} GB (+${Math.round(st.ramB * 100)}%)</b>
        <span>Disk</span><b>${G.fmt(st.tb)} TB${st.mbs ? ` <span class="dim">· ${G.fmt(st.mbs, 0)} MB/s (+${Math.round((st.diskB || 0) * 100)}% on data jobs)</span>` : ''}</b>
      </div>
      <div class="small">⚡ Power ${G.fmt(st.power, 0)} / ${G.fmt(st.watts, 0)} W</div><div class="bar ${st.power > st.watts ? 'red' : ''}"><i style="width:${Math.min(100, (st.power / Math.max(1, st.watts)) * 100)}%"></i></div>
      <div class="small">🌡 Heat ${G.fmt(st.heat, 0)} / cooling ${G.fmt(st.cool, 0)} · room ${Math.round(st.roomT)}°C${st.roomT > 27 ? ` <span class="warn">(cooling ${Math.round(G.heat.factor(st.roomT) * 100)}%)</span>` : ''}</div><div class="bar ${st.heat > st.cool ? 'red' : 'cool'}"><i style="width:${Math.min(100, (st.heat / Math.max(1, st.cool)) * 100)}%"></i></div>
      ${job ? `<div class="small">📋 ${G.esc(job.task)} · ${G.esc(G.companies[job.company].name)}</div><div class="bar"><i data-prog="${job.id}" style="width:${(job.done / job.units) * 100}%"></i></div>` : ''}
      ${roleCard(m, st)}
      <div class="slots">`;
    for (const c of G.CAT_ORDER) {
      m.parts[c].forEach((inst, i) => {
        const p = inst && G.partsById[inst.pid];
        if (p) {
          h += `<div class="slot"><span class="si">${G.CATS[c].icon}</span><span class="sn">${tierBadge(p.tier)} ${G.esc(p.name)}<br><span class="dim">${partStat(p)}</span></span>
            ${G.CATS[c].oc ? `<span class="oc">${btn('oc', '−', `data-cat="${c}" data-i="${i}" data-d="-1"`, 'tiny')}<b class="${inst.oc ? 'warn' : ''}">OC${inst.oc || 0}</b>${btn('oc', '+', `data-cat="${c}" data-i="${i}" data-d="1"`, 'tiny')}</span>` : ''}
            ${btn('pick', '⇄', `data-cat="${c}" data-i="${i}" title="Swap"`, 'tiny')}${btn('unfit', '⏏', `data-cat="${c}" data-i="${i}" title="Remove to storage"`, 'tiny ghost')}</div>`;
        } else {
          h += `<div class="slot empty" data-act="pick" data-cat="${c}" data-i="${i}"><span class="si">${G.CATS[c].icon}</span><span class="sn dim">Empty ${G.CATS[c].name} slot · click to fit</span></div>`;
        }
        if (ui.picker && ui.picker.cat === c && ui.picker.i === i) {
          const opts = Object.keys(S.inventory).map((id) => G.partsById[id]).filter((p2) => p2.cat === c).sort((a, b) => b.tier - a.tier);
          h += `<div class="picker">${opts.length ? opts.map((p2) => `<div class="line click" data-act="fitslot" data-pid="${p2.id}" data-cat="${c}" data-i="${i}">${tierBadge(p2.tier)} ${G.esc(p2.name)} ×${S.inventory[p2.id]}<span class="grow"></span><span class="dim small">${partStat(p2)}</span></div>`).join('') : `<div class="dim small">No spare ${G.CATS[c].name}s. ${btn('goshop', 'Shop', `data-cat="${c}"`, 'small')}</div>`}</div>`;
        }
      });
    }
    h += `</div><div class="row wrap">${btn('autofill', 'Auto-fit best')}${m.rack ? btn('eject', '⏏ To shelf', '', 'ghost') : ''}${btn('sellm', 'Sell ' + G.money(G.chassisPrice(S, ch, M) * M.sell), '', 'ghost')}</div>`;
    el.innerHTML = h;
  }

  // worker / manager role, the team, and which manager a worker reports to
  function roleCard(m, st) {
    const inCluster = m.rack && m.grp;
    if (inCluster) return '';
    const isM = m.role === 'manager';
    let h = `<div class="card"><div class="row"><b>${isM ? '👑 Manager PC' : '🧑‍💻 Worker PC'}</b><span class="grow"></span>${btn('role', 'Worker', 'data-r="worker"', isM ? 'small ghost' : 'small')}${btn('role', 'Manager', 'data-r="manager"', isM ? 'small' : 'small ghost')}</div>`;
    if (isM) {
      const cap = G.mgrCap(S, m, st), team = G.team(S, m), lvl = m.mlv || 1;
      h += `<div class="dim small">Doesn't take jobs itself. Picks up jobs for its team automatically${lvl >= 3 ? ', best pay first' : ''}, and makes them ${Math.round(G.mgrBonus(m) * 100)}% faster. More CPU and RAM = a bigger team and quicker decisions.</div>
        <div class="grid2 small"><span>Level</span><b>${lvl} / ${G.MGR_MAX}</b><span>Team</span><b>${team.length} / ${cap}${st.status !== 'ok' ? ' <span class="bad">(needs to be working)</span>' : ''}</b></div>
        <div class="row wrap">${btn('mgrauto', m.auto ? 'Auto-accept: on' : 'Auto-accept: off', '', m.auto ? 'small' : 'small ghost')}${lvl < G.MGR_MAX ? costBtn('mgrup', G.mgrUpPrice(S, m), '', `Level up · ${G.money(G.mgrUpPrice(S, m))}`) : '<span class="dim small">Max level</span>'}</div>`;
      if (team.length) h += `<div class="small">${team.map((x) => `<div class="line">${G.esc(G.chassisById[x.type].name)}${x.grp ? ` (cluster ${G.GROUP_NAMES[x.grp]})` : ''}<span class="grow"></span>${btn('unassign', '✕', `data-id="${x.id}" title="Remove from team"`, 'tiny ghost')}</div>`).join('')}</div>`;
      const free = (G._workers || []).map((w) => w.obj).filter((x) => !x.mgr && x.role !== 'manager' && x !== m);
      if (team.length < cap && free.length) h += `<div class="dim small">Add to team:</div><div class="row wrap">${free.slice(0, 12).map((x) => btn('assign', `+ ${G.esc(G.chassisById[x.type].name)}${x.grp ? ` cluster ${G.GROUP_NAMES[x.grp]}` : ''}`, `data-id="${x.id}" data-m="${m.id}"`, 'tiny')).join('')}${free.length > 1 ? btn('assignall', 'Add all', `data-m="${m.id}"`, 'tiny') : ''}</div>`;
    } else {
      const boss = m.mgr && S.machines.find((x) => x.id === m.mgr);
      const mgrs = G.managers(S);
      h += `<div class="dim small">${boss ? `Reports to a manager ${G.esc(G.chassisById[boss.type].name)}.` : mgrs.length ? 'Not in a team. Pick a manager:' : 'Takes jobs from the Jobs list. Make another PC a Manager to run a team.'}</div>`;
      if (mgrs.length) h += `<div class="row wrap">${mgrs.map((x, i) => btn('assign', `👑 ${i + 1}: ${G.esc(G.chassisById[x.type].name)} (${G.team(S, x).length}/${G.mgrCap(S, x)})`, `data-id="${m.id}" data-m="${x.id}"`, x.id === m.mgr ? 'tiny' : 'tiny ghost')).join('')}${boss ? btn('unassign', 'Leave team', `data-id="${m.id}"`, 'tiny ghost') : ''}</div>`;
    }
    return h + '</div>';
  }
  const paintRow = (m) => `<div class="paint">${G.PAINT.map((c) => `<button class="swatch small ${(m.color || G.chassisById[m.type].color) === c ? 'on' : ''}" style="background:${c}" data-act="paint" data-c="${c}" title="Paint"></button>`).join('')}</div>`;

  function rackPanel(m) {
    const ch = G.chassisById[m.type], M = G.mults(S);
    const stats = G._stats || new Map();
    const units = G.rackUnits(S, m);
    const computeUnits = units.filter((u) => !G.chassisById[u.type].store);
    const used = m.bays.filter(Boolean).length;
    const full = G.machineCount(S) >= G.slotCap(S);
    const uPrice = G.chassisPrice(S, G.chassisById.unit, M), gPrice = G.chassisPrice(S, G.chassisById.gpuunit, M), sPrice = G.chassisPrice(S, G.chassisById.storunit, M);
    const gpuLocked = G.chassisById.gpuunit.unlock > G.maxTier(S);
    const groups = [...new Set(computeUnits.map((u) => u.grp).filter(Boolean))].sort();
    let h = `<div class="row"><span class="chip" style="background:${m.color || ch.color}"></span><b>${G.esc(G.rackName(S, m))}</b>${m.name ? `<span class="dim small">${ch.name}</span>` : ''}${btn('rname', '✏️', `data-id="${m.id}" title="Name this rack"`, 'tiny ghost')}<span class="dim small">${used}/${m.bays.length} bays · ${units.length} unit${units.length === 1 ? '' : 's'}</span><span class="grow"></span>${btn('close', '✕', '', 'ghost small')}</div>
      <div class="dim small">Frame colour</div>${paintRow(m)}
      <div class="card"><div class="row"><b>🔗 Clusters</b><span class="dim small">${groups.length}/${G.MAX_GROUPS}</span></div>
      <div class="dim small">Put units in cluster A to D and each cluster works on one job together: speeds, RAM and storage add up. Solo units take their own jobs. A rack can hold up to ${G.MAX_GROUPS} clusters, so GPU and CPU units can each have their own.</div>`;
    {
      // link up to 4 racks: their clusters then reach across all of them
      const linked = G.linkedRacks(S, m), others = S.machines.filter((x) => x !== m && G.chassisById[x.type].bays && !x.carried && x.x != null);
      h += `<div class="card" style="margin-top:6px"><div class="row"><b>⛓️ Linked racks</b><span class="dim small">${linked.length}/${G.MAX_LINK}</span></div>
        <div class="dim small">Link up to ${G.MAX_LINK} racks and clusters A to D reach across all of them, so one cluster can use units from every linked rack.</div>`;
      if (!others.length) h += `<div class="dim small">Build another rack to link it.</div>`;
      else h += `<div class="row wrap small">${others.map((x) => { const on = linked.includes(x), room = G.linkedRacks(S, m).length + G.linkedRacks(S, x).length <= G.MAX_LINK; return on ? btn('runlink', `⛓️ ${G.esc(G.rackName(S, x))} ✕`, `data-id="${x.id}" title="Unlink this rack"`, 'tiny') : btn('rlink', `+ ${G.esc(G.rackName(S, x))}`, `data-id="${m.id}" data-o="${x.id}" ${room ? '' : 'disabled title="That would be more than ' + G.MAX_LINK + ' racks"'}`, 'tiny ghost'); }).join('')}</div>`;
      h += `</div>`;
    }
    for (const g of groups) {
      const lead0 = units.find((u) => u.grp === g), all = G.groupUnits(S, lead0), lead = all[0] || lead0, n = all.length, nr = new Set(all.map((u) => u.rack)).size;
      const w = (G._workers || []).find((x) => x.id === lead.id);
      const job = lead.job && S.queue.find((j) => j.id === lead.job);
      h += `<div class="card"><div class="row"><span class="chip" style="background:${G.GROUP_COLS[g]}"></span><b>Cluster ${G.GROUP_NAMES[g]}</b><span class="dim small">${n} unit${n > 1 ? 's' : ''}${nr > 1 ? ` across ${nr} racks` : ''}</span><span class="grow"></span>${job ? '<span class="good small">Working</span>' : w && w.st.status !== 'ok' ? `<span class="bad small">${w.st.status}</span>` : '<span class="warn small">Idle</span>'}</div>
        ${w ? `<div class="grid2 small"><span>CPU</span><b>${G.fmt(w.st.cpuRate)} TF/s</b><span>GPU</span><b>${G.fmt(w.st.gpuRate)} TF/s</b><span>RAM</span><b>${G.fmt(w.st.gb, 0)} GB</b><span>Disk</span><b>${G.fmt(w.st.tb)} TB</b></div>` : ''}
        ${job ? `<div class="small">📋 ${G.esc(job.task)} · ${G.esc(G.companies[job.company].name)}</div><div class="bar"><i data-prog="${job.id}" style="width:${(job.done / job.units) * 100}%"></i></div>` : ''}
        ${G.managers(S).length ? `<div class="dim small">Manager:</div><div class="row wrap">${G.managers(S).map((x, i) => btn('assign', `👑 ${i + 1}: ${G.esc(G.chassisById[x.type].name)}`, `data-id="${lead.id}" data-m="${x.id}"`, x.id === lead.mgr ? 'tiny' : 'tiny ghost')).join('')}${lead.mgr ? btn('unassign', 'Leave team', `data-id="${lead.id}"`, 'tiny ghost') : ''}</div>` : ''}</div>`;
    }
    h += `</div><div class="slots">`;
    m.bays.forEach((uid, i) => {
      if (uid === G.FILL) return;
      const u = uid && S.machines.find((x) => x.id === uid);
      if (u) {
        const uch = G.chassisById[u.type], size = G.unitSize(u);
        const st = stats.get(u.id) || G.machineStats(S, u);
        const lead = u.grp ? G.leadOf(S, u) : u;
        const uj = lead.job && S.queue.find((j) => j.id === lead.job);
        const svc = G.cloud.serviceOf(S, lead);
        const stTxt = st.status !== 'ok' ? `<span class="bad">${st.status}</span>` : uch.store ? `<span class="good">☁️ ${G.fmt(st.tb)} TB online</span>` : svc ? `<span class="good">☁️ ${G.esc(svc.name)}</span>` : uj ? `<span class="good">${u.grp ? 'Cluster job' : 'Working'}</span>` : '<span class="warn">Idle</span>';
        const grpBtns = uch.store ? '<span class="dim">Pool</span>' + [0, 1, 2, 3, 4].map((p) => btn('upool', p ? G.GROUP_NAMES[p] : 'Shared', `data-id="${u.id}" data-p="${p}"`, (u.pool || 0) === p ? 'tiny' : 'tiny ghost')).join('') : [0, 1, 2, 3, 4].map((g) => btn('grp', G.GROUP_NAMES[g], `data-id="${u.id}" data-g="${g}"`, (u.grp || 0) === g ? 'tiny' : 'tiny ghost')).join('');
        h += `<div class="slot"><span class="chip" style="background:${u.color || uch.color}"></span><span class="sn">${size > 1 ? `Bays ${i + 1}-${i + size}` : `Bay ${i + 1}`} · ${uch.store ? 'Storage 2U' : size > 1 ? 'GPU 2U' : 'Server 1U'} · ${stTxt}<br><span class="dim">${uch.store ? `${G.fmt(st.tb)} TB of SSDs` : `${G.fmt(st.cpuRate)} CPU · ${G.fmt(st.gpuRate)} GPU TF/s`}</span>${uj && !u.grp ? `<div class="bar"><i data-prog="${uj.id}" style="width:${(uj.done / uj.units) * 100}%"></i></div>` : ''}
          <div class="row wrap"><span class="dim">🔗</span>${grpBtns}</div></span>
          ${btn('select', 'Open', `data-id="${u.id}"`, 'tiny')}${btn('ejectbay', '⏏', `data-id="${u.id}" title="Pull out to the shelf"`, 'tiny ghost')}</div>`;
      } else {
        const fits2 = G.bayFits(m, i, 2);
        const spare = S.spareUnits.find((x) => G.bayFits(m, i, G.unitSize(x)));
        h += `<div class="slot empty"><span class="sn dim">Bay ${i + 1} · empty</span>${full ? '<span class="dim small">circuit full</span>' : costBtn('buyunit', uPrice, `data-i="${i}"`, '1U ' + G.money(uPrice)) + (fits2 && !gpuLocked ? costBtn('buyunit', gPrice, `data-i="${i}" data-type="gpuunit"`, 'GPU 2U ' + G.money(gPrice)) + costBtn('buyunit', sPrice, `data-i="${i}" data-type="storunit"`, 'Storage 2U ' + G.money(sPrice)) : '')}
          ${spare && !full ? btn('insert', `Insert spare (${S.spareUnits.length})`, `data-i="${i}" data-id="${spare.id}"`, 'tiny') : ''}</div>`;
      }
    });
    h += `</div><div class="dim small">GPU and Storage units are 2U: they fit on bays 1, 3, 5 and 7 (and 9, 11, 13, 15 on a Mega Rack) when the bay below is free.</div>
      <div class="row wrap">${m.bays.some((b) => !b) && !full ? btn('fillrack', 'Fill empty bays (1U)') : ''}${btn('sellm', 'Sell rack ' + G.money(G.chassisPrice(S, ch, M) * M.sell), '', 'ghost')}</div>
      <p class="sub">Selling a rack puts its units on the shelf (🗄️ Storage tab).</p>`;
    return h;
  }

  // ---------------------------------------------------------------- actions
  function onAction(e) {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const d = el.dataset;
    const m = selMachine();
    const money0 = S.money;
    const sound = { fit: 'slot', fitslot: 'slot', buyfit: 'slot', insert: 'slot', buyunit: 'slot', ejectbay: 'slot', eject: 'slot', research: 'unlock', doprestige: 'unlock' }[d.act];
    if (d.act !== 'vol') setTimeout(() => G.audio.sfx(sound && S.money <= money0 ? sound : S.money < money0 - 0.001 ? 'coin' : 'click'), 0);
    switch (d.act) {
      case 'mute': G.audio.toggleMute(); break;
      case 'beta': G.update.setChannel(G.update.channel === 'beta' ? 'stable' : 'beta').then(() => { ui.dirty = true; }); break;
      case 'updget': if (G.update.canDownload()) G.update.download(); else G.update.open(); break;
      case 'tool': S.garden.tool = d.id; break;
      case 'uitheme': { const th = THEMES[d.id]; if (th) { const t = { preset: d.id, c: Object.assign({}, th) }; delete t.c.name; saveTheme(t); applyTheme(t); } break; }
      case 'buycooler': if (G.heat.buyCooler(S, d.id)) { G.audio.sfx('pickup'); G.toast('❄️ Cooler in your hands. Put it down (F) in the room that needs it.', 'good'); } else G.audio.sfx('bad'); break;
      case 'role': { const m = selMachine(); if (m && G.setRole(S, m, d.r)) { G.audio.sfx('click'); if (d.r === 'manager') G.toast('👑 This PC is now a manager. Add PCs to its team from here, and it will find jobs for them.', 'good'); } break; }
      case 'mgrauto': { const m = selMachine(); if (m) m.auto = !m.auto; break; }
      case 'mgrup': { const m = selMachine(); if (m && G.upgradeManager(S, m)) { G.audio.sfx('unlock'); G.toast(`👑 Manager level ${m.mlv}!`, 'good'); } else G.audio.sfx('bad'); break; }
      case 'assign': { const x = S.machines.find((q) => q.id === d.id), mg = S.machines.find((q) => q.id === d.m); if (x && mg && G.assignTo(S, x, mg)) G.audio.sfx('slot'); else { G.audio.sfx('bad'); G.toast('That team is full. Level up the manager or give it more CPU and RAM.', 'bad'); } break; }
      case 'assignall': { const mg = S.machines.find((q) => q.id === d.m); if (mg) for (const w of G._workers || []) { const x = w.obj; if (!x.mgr && x.role !== 'manager' && x !== mg && !G.assignTo(S, x, mg)) break; } G.audio.sfx('slot'); break; }
      case 'unassign': { const x = S.machines.find((q) => q.id === d.id); if (x) G.assignTo(S, x, null); G.audio.sfx('click'); break; }
      case 'gfx': { const g = G.render.gfx(); g[d.id] = !g[d.id]; if (d.id === 'chunky') G.onResize(); G.save(S); break; }
      case 'buyseed': if (G.garden.buySeeds(S, d.id, +d.n)) G.toast(`${G.cropById[d.id].icon} Bought ${d.n} ${G.cropById[d.id].name.toLowerCase()} seed${+d.n > 1 ? 's' : ''}. Plant them with ✋ hands on an empty plot.`); break;
      case 'sellbasket': { const r = G.garden.sellAll(S); if (r.n) G.toast(`🧺 Sold ${r.n} veggies for ${G.money(r.total)}!`, 'good'); break; }
      case 'buyshed': {
        if (S.player.carry) { G.toast("Put down what you're carrying first (F).", 'bad'); break; }
        if (G.garden.buyShed(S, d.id)) G.toast('🛖 Shed kit bought! Walk out to the lawn and press F to build it.', 'good');
        break;
      }
      case 'place': {
        if (S.player.carry) { G.toast("Your hands are full. Put down what you're carrying first (F).", 'bad'); break; }
        if (!G.chassisById[d.type].bays && G.machineCount(S) >= G.slotCap(S)) { G.toast('The power circuit is full. Sell a machine or move to a bigger building.', 'bad'); break; }
        const nm = G.buyMachine(S, d.type);
        if (nm) G.toast(`📦 Bought a ${G.chassisById[nm.type].name}! Walk to a clear spot and press <b>F</b> to put it down.`, 'good');
        break;
      }
      case 'paint': if (m) m.color = d.c; break;
      case 'wxmode': S.weatherCfg.mode = d.m; if (d.m === 'auto') delete S.weatherCfg.lat; if (d.m !== 'town') G.weather.refresh(S, true); else if (S.weatherCfg.town) G.weather.refresh(S, true); break;
      case 'wxset': { const v = ($('#wxTown') || {}).value || ''; if (v.trim()) { S.weatherCfg.town = v.trim(); G.weather.now.updated = 0; G.weather.refresh(S, true); } break; }
      case 'grp': { const u = S.machines.find((x) => x.id === d.id); if (u && G.setGroup(S, u, +d.g)) G.toast(+d.g ? `🔗 Unit joined cluster ${G.GROUP_NAMES[+d.g]}.` : 'Unit now works solo.'); break; }
      case 'netup': if (G.cloud.upgradeNet(S)) { G.audio.sfx('unlock'); G.toast(`🌐 Upgraded to ${G.cloud.NET[S.cloud.net].name}!`); } break;
      case 'cstore': { const r = G.cloud.acceptStore(S, d.id, G._stats); if (r === 'ok') G.toast('☁️ Storage deal signed. It pays every second, with no end date.'); else G.toast(r === 'space' ? 'Not enough free storage. Add SSDs or Storage Units.' : 'That deal is gone.', 'bad'); break; }
      case 'csvc': if (G.cloud.acceptSvc(S, d.id)) G.toast('📜 Contract signed. It starts on the first free machine that meets its specs.'); break;
      case 'cdecl': G.cloud.declineOffer(S, d.id); break;
      case 'cendstore': G.cloud.endStore(S, d.id); G.toast('Storage deal ended (−loyalty).'); break;
      case 'rlink': { const a = S.machines.find((x) => x.id === d.id), b = S.machines.find((x) => x.id === d.o), r = G.linkRacks(S, a, b); G.toast(r === 'ok' ? `⛓️ Racks linked: clusters now reach across ${G.linkedRacks(S, a).length} racks.` : r === 'full' ? `You can link up to ${G.MAX_LINK} racks.` : 'Those racks are already linked.', r === 'ok' ? 'good' : 'bad'); break; }
      case 'runlink': { const r = S.machines.find((x) => x.id === d.id); if (G.unlinkRack(S, r)) G.toast('Rack unlinked. Its clusters only use its own units now.'); break; }
      case 'cancelcarry': ui.cancelCarry(); break;
      case 'cpin': G.cloud.pin(S, d.id, d.m || null); G.toast(d.m ? `📌 Contract pinned to ${G.esc(G.machineLabel(S, S.machines.find((x) => x.id === d.m)))}. A short-term job there goes back in the queue.` : 'Contract can run on any machine that fits.'); break;
      case 'upool': { const u = S.machines.find((x) => x.id === d.id); if (G.cloud.setPool(S, u, +d.p)) G.toast(+d.p ? `🗄️ Storage unit joined pool ${G.GROUP_NAMES[+d.p]}.` : 'Storage unit is back in the shared pool.'); break; }
      case 'spool': G.cloud.storePool(S, d.id, +d.p); break;
      case 'rname': { const r = S.machines.find((x) => x.id === d.id); if (r) G.modal(`<h2>Name this rack</h2><input id="rackName" maxlength="24" value="${G.esc(r.name || '')}" placeholder="${G.esc(G.chassisById[r.type].name)}"><div class="row end">${btn('mclose', 'Cancel', '', 'ghost')}${btn('rnameok', 'Save', `data-id="${r.id}"`)}</div>`); setTimeout(() => { const i = $('#rackName'); if (i) { i.focus(); i.select(); } }, 30); return; }
      case 'rnameok': { const r = S.machines.find((x) => x.id === d.id), v = (($('#rackName') || {}).value || '').trim().slice(0, 24); if (r) { if (v) r.name = v; else delete r.name; } $('#modal').classList.add('hidden'); break; }
      case 'cendsvc': G.cloud.endSvc(S, d.id); G.toast('Contract ended (−loyalty).'); break;
      case 'buyunit': if (m && G.buyUnit(S, m, +d.i, d.type)) G.toast(d.type === 'storunit' ? '☁️ Storage unit slotted in. Fill it with SSDs, then rent the space out in the ☁️ Cloud tab.' : d.type === 'gpuunit' ? '🎮 GPU unit slotted in across two bays. Open it to fit GPUs!' : '🗄️ Server unit slotted in. Open it to fit parts!'); else if (m) G.toast('Not enough cash, or that bay does not fit it', 'bad'); break;
      case 'fillrack': { if (!m) break; let n = 0; m.bays.forEach((b, i) => { if (!b && G.buyUnit(S, m, i)) n++; }); G.toast(n ? `Bought ${n} server unit${n > 1 ? 's' : ''}` : 'Not enough cash or circuit space', n ? '' : 'bad'); break; }
      case 'insert': if (m && S.spareUnits.length) G.insertUnit(S, m, +d.i, d.id || S.spareUnits[0].id); break;
      case 'ejectbay': { const u = S.machines.find((x) => x.id === d.id); if (u) G.ejectUnit(S, u); break; }
      case 'eject': if (m && m.rack) { const r = m.rack; G.ejectUnit(S, m); ui.selected = r; G.toast('Unit moved to the shelf (🗄️ Storage tab).'); } break;
      case 'sellunit': G.sellSpareUnit(S, d.id); break;
      case 'cc': case 'cctab': case 'ccwear': case 'ccbuy': case 'ccrandom': case 'ccdone': G.player.onCreator(S, d); return;
      case 'editchar': G.player.openCreator(S, false); return;
      case 'select': ui.selected = d.id; ui.picker = null; break;
      case 'shopcat': ui.shopCat = d.cat; ui.shopBrand = ''; break;
      case 'buypart': { const r = G.buyPart(S, d.pid); if (r === 'new') G.toast(`📦 New part collected: <b>${G.esc(G.partsById[d.pid].name)}</b>`, 'good'); break; }
      case 'buyfit': {
        if (!m) break;
        const p = G.partsById[d.pid];
        const r = G.buyPart(S, d.pid);
        if (!r) break;
        let slot = m.parts[p.cat].findIndex((x) => !x);
        if (slot < 0) { // replace the weakest part in that category
          const val = (x) => { const q = G.partsById[x.pid]; return q.compute || q.gb || q.tb || q.cooling || q.watts; };
          slot = 0; m.parts[p.cat].forEach((x, i) => { if (val(x) < val(m.parts[p.cat][slot])) slot = i; });
        }
        G.install(S, m, p.cat, slot, d.pid);
        break;
      }
      case 'fit': {
        if (!m) break;
        const p = G.partsById[d.pid];
        let slot = m.parts[p.cat].findIndex((x) => !x);
        if (slot < 0) slot = 0;
        G.install(S, m, p.cat, slot, d.pid);
        break;
      }
      case 'sellpart': G.sellPart(S, d.pid); break;
      case 'accept': G.acceptOffer(S, d.id); break;
      case 'decline': G.declineOffer(S, d.id); break;
      case 'auto': S.autoAccept = el.checked; break;
      case 'copage': ui.coPage += +d.d; renderCompanyList(); return;
      case 'research': if (G.buyResearch(S, d.id) && d.id === 'autoaccept') G.toast('🧑‍💼 Sales intern hired! Jobs are now auto-accepted.', 'good'); break;
      case 'prestige': {
        const b = G.buildingOffers(S).find((x) => x.id === d.id);
        if (!b) return;
        if (S.player.carry) { G.toast("Put down what you're carrying first (F).", 'bad'); return; }
        const c = G.moveCost(S, b);
        G.modal(`<h2>Buy ${G.esc(b.name)}?</h2><p>${bInfo(b)}</p>
          <div class="grid2"><span>Price</span><b>${G.money(b.price)}</b><span>Running costs (${Math.round(G.RUNNING_COST * 100)}% of what's left)</span><b class="bad">−${G.money(c.running)}</b><span>Cash you start with</span><b class="good">${G.money(c.start)}</b><span>Stars</span><b>+${G.starsFor(S)} ⭐</b></div>
          <p class="sub">${G.esc(G.bld(S).name)} keeps running and will pay you <b>${G.money(Math.max(0, S.siteRate) * G.bld(S).passive)}/s</b> (${Math.round(G.bld(S).passive * 1000) / 10}% of the ${G.money(Math.max(0, S.siteRate))}/s it makes now). Your machines, parts, upgrades and other buildings all stay yours.</p>
          <div class="row end">${btn('mclose', 'Not yet', '', 'ghost')}${btn('doprestige', 'Buy & move!', `data-id="${b.id}"`)}</div>`);
        return;
      }
      case 'doprestige': {
        const g = G.prestige(S, d.id);
        closeModal();
        if (g !== false) { G.render.resetCat(); G.render._camInit = false; G.player.unstick(S); ui.selected = null; G.toast(`🏢 Welcome to ${G.esc(G.bld(S).name)}! +${g.gained} ⭐ · ${G.money(g.running)} went on running costs`, 'good'); G.save(S); }
        break;
      }
      case 'travel': {
        if (G.travel(S, d.id)) { G.render.resetCat(); G.render._camInit = false; G.player.unstick(S); ui.selected = null; ui.picker = null; G.toast(`🚶 You walk over to ${G.esc(G.bld(S).name)}.`); G.save(S); }
        else G.toast("Put down what you're carrying first (F).", 'bad');
        break;
      }
      case 'mclose': closeModal(); return;
      case 'save': G.save(S); G.toast('Saved!'); return;
      case 'export': G.modal(`<h2>Export save</h2><p class="sub">Copy this text somewhere safe.</p><textarea readonly>${G.exportSave(S)}</textarea><div class="row end">${btn('mclose', 'Close')}</div>`); return;
      case 'import': G.modal(`<h2>Import save</h2><textarea id="impText" placeholder="Paste save text"></textarea><div class="row end">${btn('mclose', 'Cancel', '', 'ghost')}${btn('doimport', 'Load')}</div>`); return;
      case 'doimport': try { G.restart(G.importSave($('#impText').value)); } catch (err) { G.toast('That save text is not valid.', 'bad'); } return;
      case 'wipe': G.modal(`<h2>Reset everything?</h2><p>This deletes your save. There is no undo.</p><div class="row end">${btn('mclose', 'Cancel', '', 'ghost')}${btn('dowipe', 'Delete save', '', 'danger')}</div>`); return;
      case 'dowipe': G.wiping = true; G.wipe(); location.reload(); return;
      case 'pause': G.modal(`<h2>Menu</h2><p class="sub">Your game saves itself every 15 seconds, and when you leave.</p><div class="pausebtns">${btn('mclose', '▶ Resume')}${btn('save', '💾 Save now', '', 'ghost')}${btn('tomenu', '🏠 Main menu', '', 'ghost')}${btn('exitgame', '🚪 Exit game', '', 'ghost')}</div>`); return;
      case 'tomenu': G.toMenu(); return;
      case 'exitgame': G.save(S); G.wiping = true; G.menu.exit(); return;
      case 'welcome': closeModal(); return;
      // inspector
      case 'close': ui.selected = null; ui.picker = null; break;
      case 'oc': G.setOC(m, d.cat, +d.i, +d.d); break;
      case 'pick': ui.picker = ui.picker && ui.picker.cat === d.cat && ui.picker.i === +d.i ? null : { cat: d.cat, i: +d.i }; break;
      case 'fitslot': G.install(S, m, d.cat, +d.i, d.pid); ui.picker = null; break;
      case 'unfit': G.uninstall(S, m, d.cat, +d.i); break;
      case 'goshop': ui.tab = 'shop'; ui.shopCat = d.cat; ui.picker = null; break;
      case 'autofill': { const n = G.autoFill(S, m); G.toast(n ? `Fitted ${n} part${n > 1 ? 's' : ''} from storage` : 'Nothing better in storage'); break; }
      default: if (G.pets.onAct(S, ui, d)) break;
        if (G.bot && G.bot.onAct(S, ui, d)) break;
        break;
      case 'sellm': { const back = m.rack; G.sellMachine(S, m); ui.selected = back || null; G.toast(m.bays ? 'Rack sold. Its units went to the shelf.' : 'Sold. Its parts went to storage.'); break; }
    }
    ui.dirty = true; ui.inspDirty = true;
  }

  // ---------------------------------------------------------------- per-frame updates
  let lastPanel = 0;
  G.ui.frame = function (now, income) {
    const typingNow = document.activeElement && document.activeElement.tagName === 'INPUT' && $('#panel').contains(document.activeElement);
    if (!ui.pointerDown && !typingNow && (ui.dirty || (now - lastPanel > 3000 && ui.tab !== 'companies'))) {
      const scroll = $('#panel').scrollTop;
      const fn = { build: panelBuild, shop: panelShop, inv: panelInv, contracts: panelContracts, companies: panelCompanies, research: panelResearch, garden: panelGarden, pets: () => G.pets.panel(S, ui), cloud: panelCloud, prestige: panelPrestige, stats: panelStats }[ui.tab];
      $('#panel').innerHTML = fn();
      if (ui.tab === 'companies') renderCompanyList();
      $('#panel').scrollTop = scroll;
      document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === ui.tab));
      ui.dirty = false; lastPanel = now; ui.inspDirty = true;
    }
    if (ui.inspDirty && !ui.pointerDown) { renderInspector(); ui.inspDirty = false; }
    // live bits
    for (const el of document.querySelectorAll('[data-cost]')) el.disabled = S.money < +el.dataset.cost;
    const jobs = new Map(S.queue.map((j) => [j.id, j]));
    for (const el of document.querySelectorAll('[data-prog]')) { const j = jobs.get(el.dataset.prog); if (j) el.style.width = Math.min(100, (j.done / j.units) * 100) + '%'; }
    if (ui.tab === 'cloud' && S.cloud) { const ups = new Map(S.cloud.uploads.map((u) => [u.id, u])); for (const el of document.querySelectorAll('[data-up]')) { const u = ups.get(el.dataset.up); el.style.width = (u ? Math.min(100, (1 - u.left / u.gb) * 100) : 100) + '%'; } }
    for (const el of document.querySelectorAll('[data-live="dl"]')) { const j = jobs.get(el.dataset.id); if (j) el.textContent = '⏳ ' + G.dur(j.deadline); }
    // top bar
    const h = (S.gameTime / 3600) % 24, day = Math.floor(S.gameTime / 86400) + 1;
    const hh = String(Math.floor(h)).padStart(2, '0'), mm = String(Math.floor((h % 1) * 60)).padStart(2, '0');
    let compute = 0;
    if (G._stats) for (const st of G._stats.values()) compute += st.cpuRate + st.gpuRate;
    $('#tMoney').textContent = G.money(S.money);
    $('#tIncome').textContent = (income >= 0 ? '+' : '') + G.money(income) + '/s';
    $('#tIncome').className = income >= 0 ? 'good' : 'bad';
    $('#tCompute').textContent = G.fmt(compute) + ' TF/s';
    $('#tPower').textContent = G.fmt(G._lastWatts || 0, 0) + 'W';
    $('#tClock').textContent = `${G.isNight(S) ? '🌙' : '☀️'} Day ${day} ${hh}:${mm}`;
    $('#tStars').textContent = S.stars;
    $('#tFame').textContent = G.fmt(S.fame, 0);
    const wn = G.weather.now;
    $('#tWeatherBox').title = S.weatherCfg.mode === 'off' ? 'Real weather is off. Click to turn it on.' : wn.updated && !wn.error ? `${G.weather.label(wn)}, ${Math.round(wn.temp)}°C in ${wn.place}` : '';
    $('#tWeather').textContent = S.weatherCfg.mode === 'off' ? 'Off' : wn.updated && !wn.error ? `${G.weather.ICON[wn.type]} ${Math.round(wn.temp)}°C ${wn.intensity >= 0.65 && wn.type !== 'cloudy' && wn.type !== 'clear' ? '!' : ''}` : wn.error ? '⚠ offline' : '…';
    $('#tBuilding').textContent = G.bld(S).name;
  };
})(window.G);

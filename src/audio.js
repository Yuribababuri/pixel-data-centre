// Sound: everything is synthesised live with the Web Audio API (no audio files).
// Three buses (weather, machines, effects) feed a master volume. Settings live in s.sound.
(function (G) {
  const A = (G.audio = {});
  let ctx = null, master, bus = {}, noise, S = null;
  const L = {}; // continuous layers
  A.defaults = () => ({ master: 0.7, weather: 0.8, machines: 0.6, fx: 0.7, muted: false });
  A.cfg = (s) => (s.sound = Object.assign(A.defaults(), s.sound || {}));

  // ---------------------------------------------------------------- setup
  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    A.analyser = ctx.createAnalyser(); A.analyser.fftSize = 2048; comp.connect(A.analyser);
    for (const k of ['weather', 'machines', 'fx']) { bus[k] = ctx.createGain(); bus[k].connect(master); }
    // weather is heard through the walls: soften the top end a little
    const wall = ctx.createBiquadFilter(); wall.type = 'lowpass'; wall.frequency.value = 3800;
    bus.weather.disconnect(); bus.weather.connect(wall).connect(master);
    // 3 s of white noise, plus a brown-ish version for rumbles
    const n = ctx.sampleRate * 3;
    noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    A.brown = ctx.createBuffer(1, n, ctx.sampleRate);
    const b = A.brown.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
    buildLayers();
    applyVolume();
  }
  function src(buf) { const s = ctx.createBufferSource(); s.buffer = buf || noise; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * 2); return s; }
  function filt(type, f, q) { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q != null) x.Q.value = q; return x; }
  function gain(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
  function layer(name, nodes, out) {
    const g = gain(0);
    let prev = nodes[0];
    for (let i = 1; i < nodes.length; i++) prev = prev.connect(nodes[i]);
    prev.connect(g).connect(out);
    L[name] = { g, nodes };
  }
  function buildLayers() {
    // rain: a steady hiss and a lower "roof" wash
    layer('rain', [src(), filt('highpass', 500), filt('lowpass', 5000)], bus.weather);
    layer('roof', [src(), filt('bandpass', 900, 0.6)], bus.weather);
    // wind: band-passed noise whose pitch wanders
    layer('wind', [src(), filt('bandpass', 400, 1.6)], bus.weather);
    layer('windLow', [src(A.brown), filt('lowpass', 220)], bus.weather);
    // machines: a fan whoosh, an electrical hum and a drive whine, panned toward the machines
    const pan = ctx.createStereoPanner(); pan.connect(bus.machines); L.pan = pan;
    layer('fan', [src(), filt('bandpass', 260, 0.8), filt('lowpass', 1200)], pan);
    const hum = ctx.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 100; hum.start();
    layer('hum', [hum, filt('lowpass', 260)], pan);
    const whine = ctx.createOscillator(); whine.type = 'sine'; whine.frequency.value = 2400; whine.start();
    layer('whine', [whine], pan);
  }
  function applyVolume() {
    if (!ctx || !S) return;
    const c = A.cfg(S);
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(c.muted ? 0 : c.master, t, 0.05);
    for (const k of ['weather', 'machines', 'fx']) bus[k].gain.setTargetAtTime(c[k], t, 0.05);
  }
  A.applyVolume = applyVolume;
  const set = (name, v, tc) => L[name] && L[name].g.gain.setTargetAtTime(v, ctx.currentTime, tc || 0.4);

  A.start = function (s) {
    S = s; A.cfg(s);
    const go = () => { init(); if (ctx && ctx.state === 'suspended') ctx.resume(); applyVolume(); };
    ['pointerdown', 'keydown'].forEach((e) => window.addEventListener(e, go));
    go(); // works straight away in the desktop app
  };
  A.ctx = () => ctx;
  // loudness of the mix right now (0..1), used by the tests
  A.level = function () { if (!A.analyser) return 0; const d = new Float32Array(A.analyser.fftSize); A.analyser.getFloatTimeDomainData(d); let s = 0; for (const v of d) s += v * v; return Math.sqrt(s / d.length); };
  A.setState = (s) => { S = s; applyVolume(); };
  A.toggleMute = () => { const c = A.cfg(S); c.muted = !c.muted; applyVolume(); return c.muted; };

  // ---------------------------------------------------------------- one-shots
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(type, f0, f1, dur, vol, out, when, pan) {
    const t = ctx.currentTime + (when || 0);
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g, t, 0.005, vol, dur);
    let n = o.connect(g);
    if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; n = n.connect(p); }
    n.connect(out || bus.fx);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function burst(dur, vol, type, f, q, out, when, buf, f1) {
    const t = ctx.currentTime + (when || 0);
    const s = ctx.createBufferSource(); s.buffer = buf || noise;
    const x = filt(type, f, q);
    if (f1) x.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g, t, Math.min(0.01, dur / 4), vol, dur);
    s.connect(x).connect(g).connect(out || bus.fx);
    s.start(t, Math.random() * 2); s.stop(t + dur + 0.1);
  }
  const ok = () => ctx && ctx.state === 'running' && S && !A.cfg(S).muted;
  A.sfx = function (kind, opt) {
    if (!ok()) return;
    const v = (opt && opt.vol) || 1;
    switch (kind) {
      case 'coin': tone('square', 988, 988, 0.07, 0.08 * v); tone('square', 1319, 1319, 0.2, 0.08 * v, null, 0.07); break;
      case 'cash': tone('triangle', 1568, 1568, 0.06, 0.12 * v, null, 0, opt && opt.pan); tone('triangle', 2093, 2093, 0.14, 0.1 * v, null, 0.06, opt && opt.pan); break;
      case 'fail': tone('square', 220, 150, 0.35, 0.06); break;
      case 'pickup': tone('square', 330, 660, 0.09, 0.07); break;
      case 'place': tone('square', 520, 260, 0.09, 0.07); burst(0.08, 0.15, 'lowpass', 400, 1); break;
      case 'click': tone('square', 1200, 1200, 0.02, 0.025); break;
      case 'bad': tone('square', 180, 180, 0.12, 0.05); tone('square', 140, 140, 0.15, 0.05, null, 0.12); break;
      case 'step': burst(0.05, 0.05 * v, 'lowpass', 380, 1); break;
      case 'slot': burst(0.05, 0.25, 'bandpass', 2200, 3); tone('square', 700, 700, 0.04, 0.05, null, 0.05); break;
      case 'meow': tone('triangle', 620, 980, 0.14, 0.07 * v); tone('triangle', 980, 520, 0.28, 0.07 * v, null, 0.13); break;
      case 'woof': tone('square', 330, 210, 0.09, 0.07 * v); tone('square', 300, 190, 0.11, 0.07 * v, null, 0.17); burst(0.05, 0.05 * v, 'bandpass', 600, 2); break;
      case 'chuff': for (let i = 0; i < 3; i++) burst(0.07, 0.08 * v, 'bandpass', 320 + i * 40, 2, null, i * 0.11); break;
      case 'purr': for (let i = 0; i < 6; i++) burst(0.12, 0.09 * v, 'lowpass', 140, 1, null, i * 0.16); break;
      case 'beep': tone('sine', 880, 1320, 0.07, 0.05 * v); tone('sine', 1320, 1760, 0.08, 0.05 * v, null, 0.1); break;
      case 'crunch': for (let i = 0; i < 4; i++) burst(0.04, 0.07 * v, 'highpass', 1800 + i * 300, 1, null, i * 0.07); tone('sine', 660, 1320, 0.12, 0.04 * v, null, 0.32); break;
      case 'squeak': tone('square', 1800, 2400, 0.05, 0.04 * v); tone('square', 2200, 1700, 0.06, 0.04 * v, null, 0.09); break;
      case 'unlock': [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.12, 0.06, null, i * 0.08)); break;
    }
  };

  // ---------------------------------------------------------------- per-frame mix
  let lastFlash = false, windF = 400, windT = 0, nextDrop = 0, nextHail = 0, nextClick = 0, nextBlip = 0, nextBird = 0, nextCricket = 0;
  A.update = function (s, time, dt, stats) {
    if (!ctx || ctx.state !== 'running') return;
    S = s;
    const W = G.weather.now || { type: 'clear', intensity: 0, wind: 0 };
    const world = G.world.get(s);
    const space = world.scene === 'moon';
    const type = space ? 'clear' : W.type, I = W.intensity || 0, wind = space ? 0 : W.wind || 0;
    const wet = { drizzle: 0.35, rain: 1, storm: 1.2 }[type] || 0;
    const frozen = type === 'snow';
    // rain
    set('rain', wet * (0.05 + 0.22 * I));
    set('roof', wet * (0.03 + 0.12 * I));
    // wind: gusts wander in pitch and level
    windT -= dt;
    if (windT <= 0) { windT = 1 + Math.random() * 3; windF = 250 + Math.random() * 500 * (0.5 + wind); }
    L.wind.nodes[1].frequency.setTargetAtTime(windF, ctx.currentTime, 1.2);
    const gust = 0.7 + 0.3 * Math.sin(time * 0.7) * Math.sin(time * 0.23);
    set('wind', (Math.pow(wind, 1.4) * 0.35 + (frozen ? 0.05 + 0.08 * I : 0)) * gust, 0.8);
    set('windLow', Math.pow(wind, 1.6) * 0.5 * gust, 0.8);
    // droplets plinking on the windows
    if (wet && time > nextDrop) { nextDrop = time + (0.5 - 0.42 * I) * Math.random(); tone('sine', 1800 + Math.random() * 2200, 600 + Math.random() * 400, 0.04, 0.012 + 0.02 * I, bus.weather, 0, Math.random() * 1.6 - 0.8); }
    // hail clatter
    if ((W.hail || (type === 'storm' && I > 0.7)) && !space && time > nextHail) { nextHail = time + 0.02 + Math.random() * 0.12; burst(0.025, 0.1 + 0.1 * Math.random(), 'bandpass', 2500 + Math.random() * 2500, 4, bus.weather); }
    // thunder follows the lightning flash after a short delay; a bigger storm is louder and closer
    const flash = type === 'storm' && G.render.flashOn && G.render.flashOn(time, I);
    if (flash && !lastFlash) {
      const delay = 0.3 + (1 - I) * 2 * Math.random();
      burst(0.25, 0.6, 'lowpass', 1800, 0.7, bus.weather, delay, null, 300);
      burst(3.5 + 2 * I, 0.9 + 0.6 * I, 'lowpass', 300, 0.8, bus.weather, delay + 0.05, A.brown, 60);
      burst(2.5, 0.5 * I, 'lowpass', 140, 1.2, bus.weather, delay + 0.4, A.brown, 50);
    }
    lastFlash = flash;
    // calm weather: birds by day, crickets on warm nights
    const hour = (s.gameTime / 3600) % 24;
    const day = hour > 6 && hour < 20;
    const calm = !space && (type === 'clear' || type === 'cloudy') && wind < 0.4;
    if (calm && day && time > nextBird) {
      nextBird = time + 4 + Math.random() * 9;
      const f = 2500 + Math.random() * 1500, n = 2 + ((Math.random() * 4) | 0), p = Math.random() * 1.4 - 0.7;
      for (let k = 0; k < n; k++) tone('sine', f, f * (0.7 + Math.random() * 0.6), 0.07, 0.03, bus.weather, k * 0.11, p);
    }
    if (calm && !day && (W.temp == null || W.temp > 8) && time > nextCricket) {
      nextCricket = time + 1.5 + Math.random() * 4;
      for (let k = 0; k < 3; k++) tone('square', 4200, 4200, 0.03, 0.006, bus.weather, k * 0.06, 0.6);
    }

    // machines: loudness falls off with distance from the player, and pans left/right
    let near = 0, busyNear = 0, panSum = 0, heat = 0, total = 0;
    const px = s.player.x, py = s.player.y;
    if (stats) for (const m of s.machines) {
      if (m.carried || G.isFrame(m)) continue;
      const parent = m.rack ? (G._mById && G._mById.get(m.rack)) : null;
      const pos = parent || m;
      const D = G.chassisById[pos.type] || {};
      const cx = (pos.x + (D.w || 1) / 2) * 32, cy = (pos.y + (D.h || 1) / 2) * 32;
      const d = Math.hypot(cx - px, cy - py);
      const w = 1 / (1 + (d / 160) * (d / 160));
      const st = stats.get(m.id);
      const busy = m.job || (parent && m.grp && G.leadOf(s, m).job) ? 1 : 0;
      const size = m.rack ? 0.6 : { mini: 0.5, tower: 0.8, work: 1, pod: 1.4 }[m.type] || 1;
      near += w * size; busyNear += w * size * busy; panSum += w * size * Math.max(-1, Math.min(1, (cx - px) / 300));
      if (st && st.cool) heat += w * Math.min(2, st.heat / st.cool);
      total++;
    }
    // outside, the walls muffle the machines to a faint hum
    const mf = A.outside(s) ? 0.1 : 1;
    near *= mf; busyNear *= mf;
    const loud = 1 - Math.exp(-near * 0.6), busyL = 1 - Math.exp(-busyNear * 0.6);
    const hot = near ? heat / near : 0;
    A.mix = { loud, busyL, hot, near };
    L.pan.pan.setTargetAtTime(near ? Math.max(-0.8, Math.min(0.8, panSum / near)) : 0, ctx.currentTime, 0.3);
    // fans spin up when busy or hot
    L.fan.nodes[1].frequency.setTargetAtTime(220 + 260 * busyL + 200 * hot, ctx.currentTime, 0.8);
    set('fan', loud * (0.15 + 0.4 * busyL + 0.15 * hot), 0.6);
    L.hum.nodes[0].frequency.setTargetAtTime(total > 20 ? 60 : 100, ctx.currentTime, 1);
    set('hum', loud * 0.08);
    L.whine.nodes[0].frequency.setTargetAtTime(2200 + 900 * busyL, ctx.currentTime, 1);
    set('whine', busyL * 0.004);
    // drive seeks and little data blips while jobs run
    if (busyL > 0.02 && time > nextClick) {
      nextClick = time + 0.04 + Math.random() * (0.6 - 0.5 * busyL);
      const n = 1 + ((Math.random() * 3) | 0);
      for (let k = 0; k < n; k++) burst(0.012, 0.12 * busyL, 'bandpass', 3000 + Math.random() * 2000, 5, bus.machines, k * 0.03);
    }
    if (busyL > 0.02 && time > nextBlip) {
      nextBlip = time + 0.8 + Math.random() * (4 - 2.5 * busyL);
      const base = [880, 1175, 1319, 1568, 1760][(Math.random() * 5) | 0];
      for (let k = 0; k < 1 + ((Math.random() * 3) | 0); k++) tone('square', base * (k % 2 ? 1.5 : 1), base * (k % 2 ? 1.5 : 1), 0.03, 0.012 * busyL, bus.machines, k * 0.05, L.pan.pan.value);
    }
  };

  // how near a machine is, for job-complete chimes
  // is the player outside the building? (in the garden of a house, or in the yard round any other building)
  A.outside = function (s) {
    const w = G.world.get(s), p = s.player;
    if (w.cottage) return p.where === 'out';
    return !G.world.inFootprint(w, Math.floor(p.x / 32), Math.floor((p.y - 4) / 32));
  };
  A.near = function (s, m) {
    if (!m) return { vol: 0.3, pan: 0 };
    if (A.outside(s)) return { vol: 0.08, pan: 0 };
    const D = G.chassisById[m.type] || {};
    const dx = (m.x + (D.w || 1) / 2) * 32 - s.player.x, dy = (m.y + (D.h || 1) / 2) * 32 - s.player.y;
    const d = Math.hypot(dx, dy);
    return { vol: Math.max(0.15, 1 / (1 + d / 250)), pan: Math.max(-0.8, Math.min(0.8, dx / 300)) };
  };
})(window.G);

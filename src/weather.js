// Real-world weather. Opt-in: the player picks "auto" (approximate location from their IP address via
// get.geojs.io) or types a town (looked up with Open-Meteo's geocoding). Current conditions come from
// Open-Meteo, which is free and needs no API key. Refreshed every 15 minutes while the game runs.
(function (G) {
  const W = (G.weather = { now: { type: 'clear', intensity: 0, temp: null, wind: 0, fog: 0, clouds: 0, place: '', updated: 0, error: '' } });
  const REFRESH = 15 * 60 * 1000;

  // WMO weather codes -> type and base intensity (0..1)
  function typeFor(code) {
    const T = (type, intensity, extra) => Object.assign({ type, intensity }, extra || {});
    switch (code) {
      case 0: return T('clear', 0); case 1: return T('clear', 0.1); case 2: return T('cloudy', 0.4); case 3: return T('cloudy', 0.8);
      case 45: return T('fog', 0.6); case 48: return T('fog', 0.85, { freezing: true });
      case 51: return T('drizzle', 0.2); case 53: return T('drizzle', 0.35); case 55: return T('drizzle', 0.5);
      case 56: return T('drizzle', 0.3, { freezing: true }); case 57: return T('drizzle', 0.55, { freezing: true });
      case 61: return T('rain', 0.35); case 63: return T('rain', 0.6); case 65: return T('rain', 0.9);
      case 66: return T('rain', 0.5, { freezing: true }); case 67: return T('rain', 0.9, { freezing: true });
      case 71: return T('snow', 0.3); case 73: return T('snow', 0.6); case 75: return T('snow', 0.9); case 77: return T('snow', 0.3);
      case 80: return T('rain', 0.5); case 81: return T('rain', 0.75); case 82: return T('rain', 1);
      case 85: return T('snow', 0.6); case 86: return T('snow', 1);
      case 95: return T('storm', 0.75); case 96: return T('storm', 0.9, { hail: true }); case 99: return T('storm', 1, { hail: true });
    }
    return T('cloudy', 0.5);
  }
  // human label for how bad it is
  W.label = function (n) {
    const i = n.intensity || 0;
    const lvl = i < 0.3 ? 'Light' : i < 0.65 ? '' : i < 0.9 ? 'Heavy' : 'Extreme';
    let base = { clear: 'Clear', cloudy: i > 0.6 ? 'Overcast' : 'Partly cloudy', fog: i > 0.75 ? 'Thick fog' : 'Fog', drizzle: 'drizzle', rain: 'rain', snow: 'snow', storm: 'thunderstorm' }[n.type];
    if (['drizzle', 'rain', 'snow', 'storm'].includes(n.type)) base = ((lvl ? lvl + ' ' : '') + base).replace(/^./, (c) => c.toUpperCase());
    if (n.freezing && n.type !== 'clear') base = 'Freezing ' + base.toLowerCase();
    if (n.hail) base += ' + hail';
    if (n.wind > 0.75) base += ', gale'; else if (n.wind > 0.45) base += ', windy';
    return base;
  };
  W.ICON = { clear: '☀️', cloudy: '☁️', fog: '🌫️', drizzle: '🌦️', rain: '🌧️', snow: '❄️', storm: '⛈️' };
  W.NAME = { clear: 'Clear', cloudy: 'Cloudy', fog: 'Foggy', drizzle: 'Drizzle', rain: 'Rain', snow: 'Snow', storm: 'Thunderstorm' };

  async function getJSON(url) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 10000);
    try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }

  async function locate(cfg) {
    if (cfg.mode === 'town') {
      if (cfg.lat != null && cfg.placeFor === cfg.town) return cfg;
      const j = await getJSON('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(cfg.town));
      const r = j.results && j.results[0];
      if (!r) throw new Error(`Couldn't find "${cfg.town}"`);
      Object.assign(cfg, { lat: r.latitude, lon: r.longitude, place: [r.name, r.country].filter(Boolean).join(', '), placeFor: cfg.town });
      return cfg;
    }
    if (cfg.lat != null && cfg.placeFor === '*auto') return cfg;
    const j = await getJSON('https://get.geojs.io/v1/ip/geo.json');
    Object.assign(cfg, { lat: +j.latitude, lon: +j.longitude, place: [j.city, j.country].filter(Boolean).join(', ') || 'your area', placeFor: '*auto' });
    return cfg;
  }

  W.refresh = async function (s, force) {
    const cfg = s.weatherCfg;
    if (!cfg || cfg.mode === 'off') { W.now = { type: 'clear', intensity: 0, temp: null, wind: 0, fog: 0, clouds: 0, place: '', updated: 0, error: '' }; return; }
    if (!force && Date.now() - W.now.updated < REFRESH) return;
    try {
      await locate(cfg);
      const j = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${cfg.lat}&longitude=${cfg.lon}&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m,wind_direction_10m,precipitation,snowfall,visibility`);
      W.set(j.current, cfg.place);
    } catch (e) {
      W.now = Object.assign({}, W.now, { error: e.message || 'offline', updated: Date.now() - REFRESH + 60000 }); // retry in a minute
    }
    G.ui.dirty = true;
  };
  // turn an Open-Meteo "current" block into what the renderer needs
  W.set = function (c, place) {
    const t = typeFor(c.weather_code);
    const precip = c.precipitation || 0, snowfall = c.snowfall || 0;
    // real precipitation amounts can push intensity above what the code alone says
    if (t.type === 'rain' || t.type === 'drizzle' || t.type === 'storm') t.intensity = Math.max(t.intensity, Math.min(1, precip / 8));
    if (t.type === 'snow') t.intensity = Math.max(t.intensity, Math.min(1, snowfall / 3));
    const windKmh = Math.max(c.wind_speed_10m || 0, (c.wind_gusts_10m || 0) * 0.8);
    const vis = c.visibility == null ? 20000 : c.visibility;
    W.now = Object.assign(t, {
      temp: c.temperature_2m, windKmh: c.wind_speed_10m || 0, gusts: c.wind_gusts_10m || 0,
      wind: Math.min(1, windKmh / 70), windDir: (c.wind_direction_10m || 270) > 180 ? 1 : -1, // blowing east or west
      clouds: (c.cloud_cover || 0) / 100, fog: t.type === 'fog' ? Math.max(t.intensity, G.clamp(1 - vis / 2000, 0, 1)) : G.clamp(1 - vis / 5000, 0, 0.6),
      visibility: vis, precip, place, updated: Date.now(), error: '',
    });
  };
  W.start = function (s) { W.refresh(s, true); setInterval(() => W.refresh(s), 60000); };

  // Outside air helps (or hurts) cooling: free-air cooling on cold days, struggling AC on hot ones
  W.coolMult = function () {
    const t = W.now.temp;
    if (t == null) return 1;
    if (t < 5) return 1.15;
    if (t < 15) return 1.05;
    if (t > 30) return 0.85;
    if (t > 24) return 0.93;
    return 1;
  };
})(window.G);

// Real-world weather. Opt-in: the player picks "auto" (approximate location from their IP address via
// get.geojs.io) or types a town (looked up with Open-Meteo's geocoding). Current conditions come from
// Open-Meteo, which is free and needs no API key. Refreshed every 15 minutes while the game runs.
(function (G) {
  const W = (G.weather = { now: { type: 'clear', temp: null, wind: 0, place: '', updated: 0, error: '' } });
  const REFRESH = 15 * 60 * 1000;

  // WMO weather codes -> our weather types
  function typeFor(code) {
    if (code === 0 || code === 1) return 'clear';
    if (code === 2 || code === 3) return 'cloudy';
    if (code === 45 || code === 48) return 'fog';
    if (code >= 51 && code <= 57) return 'drizzle';
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
    if (code >= 95) return 'storm';
    return 'cloudy';
  }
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
    if (!cfg || cfg.mode === 'off') { W.now = { type: 'clear', temp: null, wind: 0, place: '', updated: 0, error: '' }; return; }
    if (!force && Date.now() - W.now.updated < REFRESH) return;
    try {
      await locate(cfg);
      const j = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${cfg.lat}&longitude=${cfg.lon}&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m`);
      const c = j.current;
      W.now = { type: typeFor(c.weather_code), temp: c.temperature_2m, wind: c.wind_speed_10m || 0, clouds: c.cloud_cover || 0, place: cfg.place, updated: Date.now(), error: '' };
    } catch (e) {
      W.now = Object.assign({}, W.now, { error: e.message || 'offline', updated: Date.now() - REFRESH + 60000 }); // retry in a minute
    }
    G.ui.dirty = true;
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

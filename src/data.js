// All game content is generated from compact tables with a fixed seed, so it is identical for everyone.
// Adding an industry, brand, product line or research family here automatically grows the game.
(function (G) {
  // ---------------------------------------------------------------- Industries & tasks
  // Task tags: c = CPU job, g = GPU job, m = mixed (CPU+GPU), r = needs lots of RAM, s = needs lots of storage.
  const INDUSTRIES = [
    ['Finance', '#f5c542', 1.35, ['Fraud detection sweep|c', 'Risk model backtest|c', 'Trading simulation|cr', 'Portfolio Monte Carlo|m', 'Ledger reconciliation|cs', 'Credit scoring model|g']],
    ['Healthcare', '#ff7b9c', 1.3, ['Protein folding batch|g', 'MRI scan denoise|g', 'Genome alignment|mr', 'Patient records index|cs', 'Drug interaction sim|m', 'Clinical trial stats|c']],
    ['Gaming', '#9b7bff', 1.0, ['Shader compile farm|c', 'Lightmap baking|g', 'Matchmaking servers|c', 'Replay transcoding|gs', 'Bot playtesting|m', 'Asset compression|cs']],
    ['Film & Animation', '#ff9f43', 1.15, ['Render frame batch|g', 'Video transcoding|gs', 'VFX particle sim|g', 'Colour grading pass|g', 'Subtitle sync|c', 'Archive backup|cs']],
    ['AI Research', '#5ee6c8', 1.5, ['Model fine-tune|gr', 'Image model training|g', 'Dataset deduplication|cs', 'Inference serving|g', 'Hyperparameter sweep|m', 'Embedding generation|gr']],
    ['Weather & Climate', '#6cc3ff', 1.1, ['Storm forecast|m', 'Ocean current model|cr', 'Satellite image stitch|gs', 'Climate ensemble run|mr', 'Pollen forecast|c', 'Snowfall prediction|c']],
    ['Retail', '#ff6b6b', 0.9, ['Holiday traffic surge|c', 'Recommendation engine|g', 'Inventory forecast|c', 'Price optimiser|c', 'Search indexing|cs', 'Cart analytics|cr']],
    ['Logistics', '#c9a66b', 0.95, ['Route optimisation|c', 'Warehouse robot sim|m', 'Fleet tracking|cs', 'Delivery ETA model|c', 'Port scheduling|c', 'Parcel sorting vision|g']],
    ['Aerospace', '#b8c4ff', 1.45, ['Orbit propagation|c', 'Telescope image stack|gs', 'Rocket airflow sim|mr', 'Satellite telemetry|cs', 'Exoplanet search|g', 'Mission planning|c']],
    ['Telecom', '#7bd389', 0.95, ['Network traffic analysis|cs', 'Signal tower sim|m', 'Call routing|c', 'Spam call filter|g', 'Bandwidth forecast|c', 'Log crunching|cs']],
    ['Energy', '#ffd166', 1.2, ['Grid load forecast|c', 'Wind farm sim|m', 'Solar panel layout|c', 'Geothermal survey|cs', 'Battery chemistry sim|mr', 'Smart meter analytics|cs']],
    ['Automotive', '#ef476f', 1.25, ['Self-driving sim|g', 'Crash test sim|mr', 'Engine tuning|c', 'Sensor fusion training|g', 'Parts supply chain|c', 'EV range model|c']],
    ['Education', '#a0e7a0', 0.75, ['Exam auto-grading|c', 'Lecture transcription|g', 'Plagiarism scan|cs', 'Student analytics|c', 'Language tutor bot|g', 'Library digitisation|gs']],
    ['Music & Audio', '#f78fb3', 0.85, ['Stem separation|g', 'Mastering batch|c', 'Lyric transcription|g', 'Playlist recommender|c', 'Podcast noise removal|g', 'Synth patch generator|c']],
    ['Social Media', '#48dbfb', 1.0, ['Feed ranking|g', 'Content moderation|g', 'Meme trend detection|c', 'Thumbnail generation|g', 'Spam bot hunt|c', 'Hashtag analytics|cs']],
    ['Cybersecurity', '#1dd1a1', 1.3, ['Malware sandboxing|c', 'Password audit|g', 'Intrusion detection|c', 'Log anomaly scan|cs', 'Certificate scan|c', 'Phishing classifier|g']],
    ['Agriculture', '#8bc34a', 0.8, ['Crop yield forecast|c', 'Drone field mapping|gs', 'Soil sensor analytics|c', 'Pest detection vision|g', 'Irrigation planning|c', 'Cow happiness index|c']],
    ['Biotech', '#e056fd', 1.4, ['CRISPR target search|cr', 'Enzyme design|g', 'Cell image segmentation|g', 'Lab notebook OCR|c', 'Vaccine sim|mr', 'Microbiome analysis|cs']],
    ['Crypto & Ledgers', '#f0932b', 1.05, ['Block validation|c', 'Smart contract audit|c', 'Zero-knowledge proofs|g', 'Wallet analytics|cs', 'Token airdrop calc|c', 'Pixel art minting|g']],
    ['Government', '#95afc0', 0.85, ['Census tabulation|cs', 'Tax form processing|c', 'Traffic light timing|c', 'Public records search|cs', 'Election audit|c', 'Disaster response sim|m']],
    ['Food & Drink', '#ffbe76', 0.8, ['Recipe recommender|c', 'Delivery demand forecast|c', 'Coffee bean grading|g', 'Menu translation|g', 'Freshness tracker|cs', 'Pizza route planner|c']],
    ['Real Estate', '#badc58', 0.95, ['Property valuation|c', '3D house tours|g', 'Mortgage risk model|c', 'Zoning map analysis|cs', 'Smart building control|c', 'Listing photo enhance|g']],
    ['Legal', '#c7ecee', 1.1, ['Contract review|c', 'Case law search|cs', 'e-Discovery index|cs', 'Patent similarity|g', 'Deposition transcript|g', 'Compliance check|c']],
    ['Travel', '#7ed6df', 0.9, ['Flight price predictor|c', 'Hotel booking surge|c', 'Review sentiment|g', 'Itinerary planner|c', 'Baggage tracking|cs', 'Loyalty analytics|c']],
    ['Robotics', '#dff9fb', 1.3, ['Robot arm training|g', 'SLAM mapping|m', 'Walking gait sim|m', 'Vision calibration|g', 'Swarm planning|c', 'Gripper physics sim|mr']],
    ['Science Labs', '#686de0', 1.4, ['Particle collision analysis|cs', 'Quantum chemistry sim|mr', 'Materials discovery|g', 'Seismic analysis|c', 'Fusion plasma sim|mr', 'Bird migration model|c']],
  ];
  G.industries = INDUSTRIES.map(([name, color, pay, tasks], i) => ({
    id: i, name, color, pay,
    tasks: tasks.map((t) => {
      const [label, tags] = t.split('|');
      return { name: label, kind: tags.includes('g') ? 'g' : tags.includes('m') ? 'm' : 'c', ram: tags.includes('r'), storage: tags.includes('s') };
    }),
  }));

  // ---------------------------------------------------------------- Companies (1000+)
  const A = ['Byte', 'Pixel', 'Quantum', 'Nimbus', 'Cloud', 'Bit', 'Hyper', 'Nova', 'Pine', 'Maple', 'Otter', 'Panda', 'Koala', 'Mochi', 'Sprocket', 'Comet', 'Lumen', 'Echo', 'Vector', 'Turbo', 'Zen', 'Cobalt', 'Ember', 'Frost', 'Honey', 'Ivy', 'Jade', 'Kiwi', 'Lemon', 'Mango', 'Neon', 'Orbit', 'Peach', 'Quartz', 'Rocket', 'Sunny', 'Tofu', 'Umbra', 'Velvet', 'Waffle', 'Yeti', 'Zephyr', 'Acorn', 'Bubble', 'Cactus', 'Dango', 'Fig', 'Gecko', 'Hazel', 'Iris', 'Jelly', 'Kelp', 'Llama', 'Marble', 'Noodle', 'Olive', 'Puffin', 'Quill', 'Radish', 'Sable', 'Tulip', 'Violet', 'Walnut', 'Yarn', 'Biscuit', 'Clover', 'Dumpling', 'Fennel', 'Ginger', 'Hopper', 'Muffin', 'Pebble', 'Pickle', 'Sprout', 'Truffle', 'Wombat'];
  const B = ['byte', 'soft', 'works', 'labs', 'ly', 'verse', 'forge', 'stack', 'net', 'wave', 'hub', 'loop', 'base', 'core', 'sync', 'logic', 'matic', 'nest', 'spark', 'path', 'field', 'grid', 'scope', 'point'];
  const SUF = ['Inc.', 'Co.', 'Ltd.', 'Labs', 'Group', 'Studios', 'Systems', 'Holdings', 'Collective', 'Partners', 'Industries', 'Analytics', 'Dynamics', 'Ventures', 'Corp.'];
  G.SIZES = [
    { name: 'Startup', pay: 1.0, job: 1.0, fame: 0 },
    { name: 'Small Biz', pay: 1.25, job: 1.4, fame: 15 },
    { name: 'Mid-size', pay: 1.6, job: 2.0, fame: 60 },
    { name: 'Enterprise', pay: 2.1, job: 3.0, fame: 200 },
    { name: 'Megacorp', pay: 3.0, job: 4.5, fame: 700 },
  ];
  G.companies = [];
  (function () {
    const r = G.rng(1337);
    const used = new Set();
    let guard = 0;
    while (G.companies.length < 1200 && guard++ < 100000) {
      const base = G.pick(r, A) + G.pick(r, B);
      const name = base + ' ' + G.pick(r, SUF);
      if (used.has(base)) continue;
      used.add(base);
      const ind = Math.floor(r() * G.industries.length);
      const sr = r();
      const size = sr < 0.34 ? 0 : sr < 0.62 ? 1 : sr < 0.82 ? 2 : sr < 0.95 ? 3 : 4;
      // ~35% of companies sometimes branch out into a second industry's tasks
      const side = r() < 0.35 ? (ind + 1 + Math.floor(r() * (G.industries.length - 1))) % G.industries.length : -1;
      G.companies.push({ id: G.companies.length, name, industry: ind, side, size });
    }
  })();

  // ---------------------------------------------------------------- Parts (parody brands, 1000+)
  // [brand, [line names], quality multipliers per line, efficiency (lower = less power), price multiplier]
  const BRANDS = {
    cpu: [
      ['Intol', ['Chore i3', 'Chore i7', 'Xenon Platinot'], [0.85, 1.05, 1.3], 1.05, 1.0],
      ['AMDee', ['Rizen', 'Threadreaper', 'Epik'], [0.9, 1.15, 1.35], 0.95, 0.95],
      ['Qualcomb', ['Snapdagger'], [0.8], 0.6, 0.8],
      ['Appel', ['M-Fruit'], [1.1], 0.55, 1.4],
      ['ARMadillo', ['Scaleback'], [0.95], 0.65, 0.9],
    ],
    gpu: [
      ['NoVidia', ['GeForks GTX', 'GeForks RTX', 'Teslo A'], [0.9, 1.1, 1.35], 1.1, 1.15],
      ['Radeyawn', ['RX Vegan', 'Instinkt MI'], [0.95, 1.25], 1.0, 0.95],
      ['Intol', ['Arcade A'], [0.85], 0.9, 0.85],
      ['3dFix', ['Voodoo Doodle'], [1.0], 1.2, 0.9],
    ],
    ram: [
      ['Corsheir', ['Vengeants', 'Dominoes'], [0.95, 1.2], 1.0, 1.0],
      ['Kingstonne', ['FuryRoad'], [1.0], 0.95, 0.95],
      ['G.Skilled', ['Trident Zzz'], [1.15], 1.05, 1.1],
      ['Crucible', ['Ballistix-ish'], [0.9], 0.9, 0.85],
    ],
    ssd: [
      ['Samsong', ['EVO-lution', 'PRO-crastinate'], [1.0, 1.2], 0.9, 1.05],
      ['Western Dijitull', ['Blu', 'Blak'], [0.9, 1.1], 1.0, 0.95],
      ['SeaGoat', ['BaraCuda', 'IronGoat NAS'], [0.85, 1.15], 1.1, 0.85],
      ['Crucible', ['P-Five'], [0.95], 0.95, 0.9],
    ],
    cool: [
      ['Nocturnal Owl', ['NH-Hoot'], [1.2], 1.0, 1.15],
      ['Coolah Master', ['Hyper-Chill'], [0.95], 1.0, 0.85],
      ['Be Quieet!', ['Shhh Rock'], [1.05], 0.9, 1.0],
      ['Arctic Snorkel', ['Freezer Burn'], [1.0], 1.0, 0.9],
      ['NZXTreme', ['Krakken AIO'], [1.3], 1.2, 1.3],
    ],
    psu: [
      ['SeaSoniq', ['Prime Thyme', 'Focus Pocus'], [1.2, 1.0], 1.0, 1.1],
      ['EVGAh', ['SuperNacho'], [1.05], 1.0, 0.95],
      ['Thermaltaker', ['Toughpower Nap'], [0.95], 1.0, 0.85],
      ['Be Quieet!', ['Dark Powder'], [1.1], 1.0, 1.05],
    ],
  };
  G.CATS = {
    cpu: { name: 'CPU', icon: '🧠', oc: true },
    gpu: { name: 'GPU', icon: '🎮', oc: true },
    ram: { name: 'RAM', icon: '🧩', oc: true },
    ssd: { name: 'Storage', icon: '💾', oc: false },
    cool: { name: 'Cooler', icon: '❄️', oc: false },
    psu: { name: 'PSU', icon: '⚡', oc: false },
  };
  G.CAT_ORDER = ['cpu', 'gpu', 'ram', 'ssd', 'cool', 'psu'];
  G.MAX_TIER = 30;
  G.parts = [];
  G.partsById = {};
  const MODEL_SUF = ['', 'X', 'K', 'Ti', ' Super', ' Pro', ' Max', ' Ultra', 'XT', 'S'];
  (function () {
    const r = G.rng(4242);
    for (const cat of G.CAT_ORDER) {
      for (const [brand, lines, quals, eff, pm] of BRANDS[cat]) {
        lines.forEach((line, li) => {
          const q = quals[li];
          for (let t = 0; t < G.MAX_TIER; t++) {
            const model = (t + 1) * 100 + 10 * Math.floor(r() * 9) + (cat === 'ram' ? 0 : 0);
            const id = (cat + '-' + brand + '-' + line + '-' + t).replace(/[^a-zA-Z0-9-]/g, '').toLowerCase();
            const p = { id, cat, brand, line, tier: t, q, name: '' };
            const g = Math.pow(1.5, t); // performance growth per tier
            const pw = Math.pow(1.22, t); // power growth per tier
            const price = Math.pow(1.85, t) * Math.pow(q, 1.6) * pm;
            const jitter = 0.95 + r() * 0.1;
            switch (cat) {
              case 'cpu': {
                // real-ish specs: compute = cores x clock x work per clock (newer generations do more per clock)
                p.name = `${brand} ${line}-${model}${G.pick(r, MODEL_SUF)}`;
                p.cores = Math.max(2, 2 * Math.round(Math.pow(1.32, t) * q * (0.9 + r() * 0.2)));
                p.threads = p.cores * (t >= 2 || q > 1.1 ? 2 : 1);
                p.ghz = Math.round(Math.min(6.4, (2.6 + 0.09 * t) * (0.9 + q * 0.12) * jitter) * 10) / 10;
                p.ipc = (10 * g * q * jitter) / (p.cores * p.ghz * (p.threads > p.cores ? 1.25 : 1));
                p.compute = p.cores * p.ghz * p.ipc * (p.threads > p.cores ? 1.25 : 1);
                p.power = 45 * pw * eff; p.heat = p.power; p.price = 30 * price; break;
              }
              case 'gpu': {
                // shader cores x boost clock, plus video memory that lets it chew through bigger batches
                p.name = `${brand} ${line} ${model}${G.pick(r, MODEL_SUF)}`;
                p.shaders = Math.max(128, 64 * Math.round(Math.pow(1.42, t) * 6 * q * (0.9 + r() * 0.2)));
                p.ghz = Math.round(Math.min(3.6, (1.1 + 0.06 * t) * (0.9 + q * 0.1)) * 100) / 100;
                p.vram = Math.pow(2, 1 + Math.floor(t / 3)) * (q > 1.1 ? 2 : 1);
                p.ipc = (26 * g * q * jitter) / (p.shaders * p.ghz);
                p.compute = p.shaders * p.ghz * p.ipc;
                p.power = 110 * pw * eff; p.heat = p.power; p.price = 90 * price; break;
              }
              case 'ram': {
                const gb = Math.pow(2, 2 + Math.floor(t / 2)) * (q > 1.1 ? 2 : 1);
                p.name = `${brand} ${line} ${gb >= 1024 ? gb / 1024 + 'TB' : gb + 'GB'} DDR${Math.min(9, 3 + Math.floor(t / 5))}-${3200 + t * 400}`;
                p.gb = gb; p.bonus = (0.06 + 0.012 * t) * q; p.power = 5 * Math.pow(1.1, t) * eff; p.heat = p.power; p.price = 15 * price; break;
              }
              case 'ssd': {
                const tb = Math.round(0.25 * Math.pow(1.6, t) * q * 100) / 100;
                p.name = `${brand} ${line} ${tb < 1 ? Math.round(tb * 1000) + 'GB' : G.fmt(tb, 1) + 'TB'}`;
                p.tb = tb; p.mbs = Math.round((500 + 260 * t) * q * jitter / 10) * 10; // read speed, MB/s
                p.power = 4 * Math.pow(1.12, t) * eff; p.heat = p.power * 0.5; p.price = 15 * price; break;
              }
              case 'cool':
                p.name = `${brand} ${line} ${model}${G.pick(r, ['', 'S', ' Plus', ' Turbo', ' Chromax', ' Silent'])}`;
                p.cooling = 150 * Math.pow(1.3, t) * q; p.power = 3 * Math.pow(1.12, t) * eff; p.heat = 0; p.price = 12 * price; break;
              case 'psu':
                p.watts = Math.round(300 * Math.pow(1.29, t) * q);
                p.name = `${brand} ${line} ${G.fmt(p.watts, 0)}W ${['Bronze', 'Silver', 'Gold', 'Platinum', 'Titanium', 'Unobtainium'][Math.min(5, Math.floor(t / 5))]}`;
                p.power = 0; p.heat = 0; p.price = 25 * price; break;
            }
            G.parts.push(p);
            G.partsById[id] = p;
          }
        });
      }
    }
  })();

  // ---------------------------------------------------------------- Chassis (things you place on the floor)
  G.CHASSIS = [
    { id: 'mini', name: 'Mini PC', w: 1, h: 1, price: 40, base: 10, slots: { cpu: 1, gpu: 0, ram: 1, ssd: 1, cool: 1, psu: 1 }, unlock: 0, color: '#f6e7c1' },
    { id: 'tower', name: 'Tower PC', w: 1, h: 1, price: 180, base: 20, slots: { cpu: 1, gpu: 1, ram: 2, ssd: 1, cool: 2, psu: 1 }, unlock: 0, color: '#c8d6ff' },
    { id: 'work', name: 'Workstation', w: 2, h: 1, price: 2500, base: 40, slots: { cpu: 2, gpu: 2, ram: 4, ssd: 2, cool: 3, psu: 2 }, unlock: 2, color: '#ffd1dc' },
    // Racks are empty frames with bays; Server Units are bought separately and slotted into the bays.
    { id: 'rack', name: 'Server Rack', w: 1, h: 1, price: 15000, base: 20, slots: { cpu: 0, gpu: 0, ram: 0, ssd: 0, cool: 0, psu: 0 }, bays: 8, unlock: 5, color: '#3a4152' },
    { id: 'pod', name: 'GPU Pod', w: 2, h: 1, price: 4e6, base: 200, slots: { cpu: 4, gpu: 10, ram: 12, ssd: 4, cool: 8, psu: 6 }, unlock: 9, color: '#e1c6ff' },
    { id: 'mega', name: 'Mega Rack', w: 2, h: 1, price: 3e7, base: 40, slots: { cpu: 0, gpu: 0, ram: 0, ssd: 0, cool: 0, psu: 0 }, bays: 16, unlock: 13, color: '#2c3242' },
    { id: 'unit', name: 'Server Unit (1U)', w: 0, h: 0, price: 6000, base: 15, slots: { cpu: 2, gpu: 1, ram: 4, ssd: 2, cool: 1, psu: 1 }, unlock: 5, color: '#ffd166', inRack: true },
    // a double-height GPU sled: takes two bays, starting on bay 1, 3, 5 or 7, so GPUs and CPUs share one rack
    { id: 'gpuunit', name: 'GPU Unit (2U)', w: 0, h: 0, price: 22000, base: 30, slots: { cpu: 1, gpu: 4, ram: 4, ssd: 1, cool: 3, psu: 2 }, unlock: 5, color: '#9b7bff', inRack: true, size: 2 },
    // cloud storage: no compute, just a shelf of SSDs you rent out to companies (Cloud tab)
    { id: 'storunit', name: 'Storage Unit (2U)', w: 0, h: 0, price: 18000, base: 20, slots: { cpu: 0, gpu: 0, ram: 1, ssd: 8, cool: 1, psu: 1 }, unlock: 5, color: '#5ee6c8', inRack: true, size: 2, store: true },
  ];
  G.chassisById = Object.fromEntries(G.CHASSIS.map((c) => [c.id, c]));
  // colours the player can paint machines, racks and server units
  G.PAINT = ['#ffd166', '#ff7b9c', '#5ee6c8', '#6cc3ff', '#9b7bff', '#ff9f43', '#7dd87d', '#f4f4f8', '#e63946', '#3a4152', '#2c3242', '#c8d6ff', '#f6e7c1', '#e1c6ff', '#b9f3e4'];

  // ---------------------------------------------------------------- Buildings (prestige ladder)
  // Each move (prestige) generates a fresh random floor plan in the next building style.
  G.BUILDINGS = [
    { name: 'Cozy Cottage', theme: 'house', w: 18, h: 13, slots: 24, cap: 6, price: 0, scene: 'suburb' },
    { name: 'Family House', theme: 'house', w: 23, h: 15, slots: 40, cap: 10, price: 2.5e5, scene: 'suburb' },
    { name: 'Small Warehouse', theme: 'warehouse', w: 26, h: 17, slots: 60, cap: 14, price: 5e7, scene: 'city' },
    { name: 'Big Warehouse', theme: 'warehouse', w: 31, h: 19, slots: 84, cap: 18, price: 1e10, scene: 'city' },
    { name: 'Tech Office', theme: 'office', w: 34, h: 20, slots: 112, cap: 22, price: 5e12, scene: 'park' },
    { name: 'Data Centre', theme: 'datacentre', w: 38, h: 22, slots: 128, cap: 25, price: 5e15, scene: 'mountain' },
    { name: 'Arctic Data Centre', theme: 'datacentre', w: 44, h: 24, slots: 162, cap: 28, price: 5e18, scene: 'arctic' },
    { name: 'Lunar Hyperscale Campus', theme: 'datacentre', w: 50, h: 26, slots: 200, cap: 30, price: 5e21, scene: 'moon' },
  ];
  // Prestige: each move offers a few randomly generated buildings of the next tier to choose from.
  G.tierBase = function (t) {
    if (t < G.BUILDINGS.length) return Object.assign({}, G.BUILDINGS[t]);
    const top = G.BUILDINGS[G.BUILDINGS.length - 1], k = t - G.BUILDINGS.length + 1;
    return Object.assign({}, top, { w: Math.min(64, top.w + 3 * k), h: Math.min(34, top.h + 2 * k), slots: top.slots + 24 * k, price: top.price * Math.pow(1000, k) });
  };
  const THEME_MOD = {
    house: { slots: 0.8, price: 0.6, passive: 0.01, pay: 1, perk: 'Cheap and cosy, extra passive income' },
    warehouse: { slots: 1.1, price: 1, passive: 0, pay: 1, perk: 'Roomy, more machine space', grow: 2 },
    office: { slots: 0.95, price: 1.2, passive: 0, pay: 1.15, perk: '+15% job pay here' },
    datacentre: { slots: 1.25, price: 1.5, passive: -0.005, pay: 1.05, perk: 'Most machine space, +1 tech tier', cap: 1 },
  };
  const SCENES = { house: ['suburb', 'park', 'arctic'], warehouse: ['city', 'suburb', 'mountain'], office: ['city', 'park'], datacentre: ['mountain', 'arctic', 'city'] };
  const PLACE = { suburb: ['Maple Lane', 'Willow Close', 'Acorn Road', 'Bramble Way', 'Hazel Grove'], city: ['Dockside', 'Canal Street', 'Ironworks', 'Railway Arches', 'Old Mill Yard'], park: ['Parkside', 'Greenway', 'Meadow View', 'Lakeside'], mountain: ['Ridgeback', 'Pine Valley', 'Granite Peak', 'Eagle Pass'], arctic: ['Fjordvik', 'Polar Point', 'Snowdrift', 'Aurora Bay'], moon: ['Tranquility Base', 'Crater Rim', 'Sea of Serenity', 'Dark Side'] };
  const NOUN = { house: [['Cottage', 'Bungalow', 'Little House'], ['Townhouse', 'Villa', 'Manor']], warehouse: [['Warehouse', 'Depot', 'Hangar', 'Mill']], office: [['Tech Office', 'Studio Loft', 'Office Tower']], datacentre: [['Data Centre', 'Server Farm', 'Compute Campus', 'Hyperscale Hall']] };
  G.themesForTier = (t) => ['house', 'warehouse', 'office', 'datacentre'].filter((th) => ({ house: t <= 4, warehouse: t >= 1 && t <= 7, office: t >= 3, datacentre: t >= 4 })[th]);
  G.genBuilding = function (t, r, theme) {
    const base = G.tierBase(t), mod = THEME_MOD[theme];
    const v = () => 0.85 + r() * 0.3;
    const scene = t >= 7 && r() < 0.3 ? 'moon' : G.pick(r, SCENES[theme]);
    const nouns = NOUN[theme][Math.min(NOUN[theme].length - 1, t >= 2 ? 1 : 0)];
    const slotsV = v();
    const passive = Math.round(G.clamp(0.01 + r() * 0.04 + mod.passive, 0.01, 0.05) * 1000) / 1000;
    const priceV = (0.75 + r() * 0.5) * (0.85 + (slotsV - 0.85) * 1.2) * (0.9 + passive * 4);
    const nice = (x) => { const m = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / m) * m; };
    return {
      id: G.uid(), tier: t, theme, scene, name: `${G.pick(r, PLACE[scene])} ${G.pick(r, nouns)}`,
      w: Math.max(16, Math.round(base.w * v()) + (mod.grow || 0)), h: Math.max(12, Math.round(base.h * v())),
      slots: Math.max(12, Math.round((base.slots * mod.slots * slotsV) / 2) * 2), cap: Math.min(G.MAX_TIER, base.cap + (mod.cap || 0)),
      price: t === 0 ? 0 : nice(base.price * mod.price * priceV), passive, pay: mod.pay, perk: mod.perk,
    };
  };
  G.starterBuilding = () => Object.assign(G.tierBase(0), { id: 'home', tier: 0, passive: 0.03, pay: 1, perk: 'Where it all began' });
  // Part tiers unlock as you earn within a run (and are capped by the building).
  G.tierUnlockAt = (t) => (t === 0 ? 0 : 120 * Math.pow(3.1, t));

  // ---------------------------------------------------------------- Research (global upgrades)
  // [id, name, description, max level, base cost, cost growth, effect per level]
  const RESEARCH = [
    ['cable', 'Cable Management', '+4% compute on every machine', 25, 150, 2.1, 0.04],
    ['airflow', 'Airflow Engineering', '+8% cooling capacity', 20, 200, 2.2, 0.08],
    ['bulk', 'Bulk Buying', '-3% part and chassis prices', 15, 400, 2.4, 0.03],
    ['sales', 'Sales Team', '+1 contract offer slot, +2% pay', 15, 250, 2.3, 0.02],
    ['negotiate', 'Negotiation Classes', '+5% pay on all contracts', 25, 500, 2.2, 0.05],
    ['green', 'Green Energy', '-4% electricity cost', 20, 300, 2.2, 0.04],
    ['nightshift', 'Night Shift Scheduler', '-5% electricity cost at night', 10, 600, 2.5, 0.05],
    ['ocsafety', 'Overclock Safety', '-6% heat from overclocking', 10, 800, 2.6, 0.06],
    ['marketing', 'Marketing', '+10% fame from finished jobs', 20, 350, 2.3, 0.1],
    ['autoaccept', 'Sales Intern', 'Unlocks auto-accepting contracts', 1, 300, 1, 1],
    ['compress', 'Data Compression', '-3% storage needed by jobs', 20, 450, 2.2, 0.03],
    ['memtune', 'Memory Tuning', '+5% RAM speed bonus', 20, 500, 2.3, 0.05],
    ['deadline', 'Deadline Extensions', '+10% time to finish contracts', 10, 400, 2.4, 0.1],
    ['refurb', 'Refurb Market', '+3% sell value of parts', 10, 300, 2.3, 0.03],
    ['gpuopt', 'CUDA-ish Kernels', '+5% GPU compute', 20, 1500, 2.3, 0.05],
    ['scheduler', 'Smart Scheduler', '+3% compute for mixed jobs', 15, 1200, 2.3, 0.03],
    ['offline', 'Night Watch Crew', '+5% offline earnings (base 50%)', 10, 1000, 2.5, 0.05],
    ['netopt', 'Network Tuning', '+10% internet bandwidth', 20, 2000, 2.3, 0.1],
    ['peering', 'Peering Deals', '+5% pay from cloud storage and services', 20, 3000, 2.3, 0.05],
  ];
  G.research = RESEARCH.map(([id, name, desc, max, cost, growth, eff]) => ({ id, name, desc, max, cost, growth, eff }));
  G.researchById = Object.fromEntries(G.research.map((r) => [r.id, r]));
  G.researchCost = (r, lv) => r.cost * Math.pow(r.growth, lv);
  G.TOTAL_RESEARCH_LEVELS = G.research.reduce((a, r) => a + r.max, 0);
  G.TOTAL_UPGRADES = G.parts.length + G.TOTAL_RESEARCH_LEVELS;
})(window.G);

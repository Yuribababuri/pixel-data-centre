// Pets: cats you can adopt from the shelter or buy from breeders (20 common breeds), feed, play with
// and pet. They wander round the building, eat from bowls, nap in beds and climb cat trees.
// Happy cats cheer everyone up: each one adds +2% to job pay (up to +10%).
(function (G) {
  const SP = G.sprites, make = SP._make, mix = SP.mix, shade = SP.shade, T = G.TILE;
  const P = (G.pets = {});
  const MAX = 8;

  // ---------------------------------------------------------------- the 20 breeds
  // coat: [name, base colour, pattern, second colour, eye colour]
  // patterns: solid, tabby, mackerel, point, bicolor, tuxedo, calico, tortie, spotted, ticked, mitted, smoke
  const B = (id, name, fur, price, ears, coats, note) => ({ id, name, fur, price, ears, coats, note });
  P.BREEDS = [
    B('dsh', 'Domestic Shorthair', 'short', 0, 'normal', [['Orange tabby', '#f0a04b', 'tabby', '#c46a1e', '#9be36b'], ['Black', '#2e2a33', 'solid', '#1b181f', '#f2c94c'], ['Tuxedo', '#2e2a33', 'tuxedo', '#f6f2ea', '#9be36b'], ['Grey tabby', '#9a9aa4', 'tabby', '#5f5f6c', '#f2c94c'], ['Calico', '#f6f2ea', 'calico', '#e8913a', '#9be36b'], ['Tortoiseshell', '#3a2b26', 'tortie', '#d9822b', '#f2c94c']], 'The everyday moggy. Every one is different.'),
    B('dlh', 'Domestic Longhair', 'long', 0, 'normal', [['Brown tabby', '#a07850', 'tabby', '#5e4029', '#9be36b'], ['White', '#f6f2ea', 'solid', '#e2ddd2', '#7ec8f2'], ['Smoke grey', '#7d7d88', 'smoke', '#e9e9ef', '#f2c94c'], ['Ginger & white', '#f0a04b', 'bicolor', '#f6f2ea', '#9be36b']], 'Fluffy and full of opinions.'),
    B('mainecoon', 'Maine Coon', 'long', 900, 'tufted', [['Brown tabby', '#9a6e45', 'mackerel', '#4f3520', '#e6b84a'], ['Red', '#d98a45', 'tabby', '#a5551f', '#e6b84a'], ['Black smoke', '#33303a', 'smoke', '#c9c6d0', '#e6b84a']], 'A gentle giant with lynx-tipped ears.'),
    B('ragdoll', 'Ragdoll', 'long', 1100, 'normal', [['Seal bicolour', '#efe6d6', 'point', '#5a4334', '#5aa8f0'], ['Blue mitted', '#eef0f4', 'mitted', '#7e8aa3', '#5aa8f0']], 'Goes floppy when you pick it up.'),
    B('british', 'British Shorthair', 'short', 1000, 'round', [['Blue', '#8b95a6', 'solid', '#6f788a', '#e89a3c'], ['Lilac', '#c3b4bd', 'solid', '#a497a0', '#e89a3c']], 'Round face, round eyes, round everything.'),
    B('persian', 'Persian', 'long', 1000, 'small', [['White', '#f7f4ee', 'solid', '#e4ded3', '#5aa8f0'], ['Cream', '#f1d9b0', 'solid', '#dcc08f', '#e89a3c'], ['Chinchilla', '#e9e9ef', 'smoke', '#8e8e98', '#4fbf7a']], 'A flat-faced cloud of fur.'),
    B('siamese', 'Siamese', 'short', 700, 'big', [['Seal point', '#efe1c8', 'point', '#4a3428', '#3f8ff0'], ['Blue point', '#eef0f4', 'point', '#6f7890', '#3f8ff0']], 'Very chatty. Will tell you about its day.'),
    B('bengal', 'Bengal', 'short', 1500, 'normal', [['Brown spotted', '#d9a35a', 'spotted', '#4a3020', '#7ed36b'], ['Snow', '#efe9df', 'spotted', '#8c7e70', '#3f8ff0']], 'A tiny leopard that loves water.'),
    B('sphynx', 'Sphynx', 'none', 1800, 'big', [['Pink', '#e9b8a8', 'solid', '#d39b8b', '#7ed36b'], ['Grey', '#b2a6a8', 'solid', '#95898b', '#f2c94c']], 'No fur, all cuddles. Likes warm laps.'),
    B('fold', 'Scottish Fold', 'short', 1200, 'fold', [['Silver tabby', '#c4c6cc', 'tabby', '#6e7078', '#e89a3c'], ['Cream', '#efd5ab', 'solid', '#d8b985', '#e89a3c']], 'Folded ears and an owl-like face.'),
    B('abyssinian', 'Abyssinian', 'short', 900, 'big', [['Ruddy', '#c9803f', 'ticked', '#7a4520', '#7ed36b'], ['Sorrel', '#d79a6a', 'ticked', '#9b5a33', '#e6b84a']], 'Busy, curious and always climbing.'),
    B('russianblue', 'Russian Blue', 'short', 800, 'normal', [['Blue', '#7f8ca0', 'solid', '#64708a', '#5fd07a']], 'Silvery-blue coat and bright green eyes.'),
    B('norwegian', 'Norwegian Forest Cat', 'long', 900, 'tufted', [['Brown tabby & white', '#9a7350', 'bicolor', '#f3eee4', '#7ed36b'], ['Silver', '#c9cbd2', 'mackerel', '#6b6e78', '#e6b84a']], 'Built for snowy forests. Big fluffy tail.'),
    B('birman', 'Birman', 'long', 900, 'normal', [['Seal point', '#efe3cc', 'mitted', '#5a4334', '#3f8ff0']], 'Colourpoint with neat white gloves.'),
    B('exotic', 'Exotic Shorthair', 'short', 1100, 'small', [['Cream', '#efd2a2', 'solid', '#d4b37f', '#e89a3c'], ['Red tabby', '#e19a55', 'tabby', '#b06327', '#e89a3c']], 'A Persian in pyjamas. Easy to brush.'),
    B('american', 'American Shorthair', 'short', 600, 'normal', [['Silver tabby', '#c7c9cf', 'mackerel', '#3e3f46', '#7ed36b'], ['Brown tabby', '#a8845a', 'tabby', '#4d3520', '#e6b84a']], 'Sturdy, easy-going and good with people.'),
    B('devonrex', 'Devon Rex', 'curly', 1100, 'huge', [['Cream', '#e6cfa6', 'solid', '#c9ad80', '#e6b84a'], ['Blue', '#99a2b2', 'solid', '#7b8496', '#e6b84a']], 'Wavy fur, pixie face and enormous ears.'),
    B('burmese', 'Burmese', 'short', 700, 'normal', [['Sable', '#6b4a33', 'solid', '#4f3524', '#e6b84a'], ['Champagne', '#c9a27a', 'solid', '#a8805a', '#e6b84a']], 'Glossy, heavy and a big softie.'),
    B('siberian', 'Siberian', 'long', 1200, 'tufted', [['Golden tabby', '#d6a462', 'tabby', '#8a5a2a', '#7ed36b'], ['Blue & white', '#8f98aa', 'bicolor', '#f3eee4', '#e6b84a']], 'Triple-coated and loves the cold.'),
    B('oriental', 'Oriental Shorthair', 'short', 800, 'huge', [['Ebony', '#2a262d', 'solid', '#17141a', '#5fd07a'], ['Chestnut', '#7a4a32', 'solid', '#5a3322', '#5fd07a']], 'Long and slender, with very big ears.'),
  ];
  P.breedById = Object.fromEntries(P.BREEDS.map((b) => [b.id, b]));
  const NAMES = ['Mochi', 'Pixel', 'Biscuit', 'Luna', 'Miso', 'Tofu', 'Pepper', 'Nimbus', 'Bean', 'Ziggy', 'Waffles', 'Juniper', 'Socks', 'Clover', 'Byte', 'Noodle', 'Pumpkin', 'Sprout', 'Mittens', 'Olive', 'Toast', 'Cosmo', 'Hazel', 'Ramen', 'Widget', 'Maple', 'Nugget', 'Smudge', 'Kiwi', 'Data'];

  // ---------------------------------------------------------------- shop
  P.FOOD = [
    { id: 'kibble', name: 'Crunchy kibble', icon: '🥣', pack: 10, price: 20, hunger: 0.45, desc: 'Everyday dry food. 10 meals.' },
    { id: 'wet', name: 'Wet food pouches', icon: '🥫', pack: 6, price: 24, hunger: 0.65, fun: 0.05, desc: 'Tasty gravy. 6 meals.' },
    { id: 'fish', name: 'Fresh fish', icon: '🐟', pack: 3, price: 30, hunger: 0.9, love: 0.15, desc: 'A real treat. 3 meals.' },
    { id: 'treat', name: 'Cat treats', icon: '🍪', pack: 12, price: 15, hunger: 0.1, love: 0.2, desc: 'Little snacks they adore. 12 treats.' },
  ];
  P.TOYS = [
    { id: 'mouse', name: 'Toy mouse', icon: '🐭', price: 10, fun: 0.35, desc: 'Squeaky, batted under every sofa.' },
    { id: 'yarn', name: 'Ball of yarn', icon: '🧶', price: 8, fun: 0.3, desc: 'Gets everywhere. They love it.' },
    { id: 'feather', name: 'Feather wand', icon: '🪶', price: 25, fun: 0.5, desc: 'Wave it about for big pounces.' },
    { id: 'laser', name: 'Laser pointer', icon: '🔴', price: 40, fun: 0.55, desc: 'The red dot must be caught.' },
  ];
  P.FURN = [
    { id: 'catbowl', name: 'Food bowl', icon: '🥣', price: 15, desc: 'Fill it and hungry cats eat by themselves, even while you are away.' },
    { id: 'catbed', name: 'Cat bed', icon: '🛏️', price: 45, desc: 'A cosy spot for naps. Sleeping cats get happier.' },
    { id: 'scratcher', name: 'Scratching post', icon: '🪵', price: 35, desc: 'Cats play here on their own.' },
    { id: 'cattree', name: 'Cat tree', icon: '🌳', price: 120, desc: 'Climb, perch and play. Lots of fun.' },
  ];
  const foodById = Object.fromEntries(P.FOOD.map((f) => [f.id, f]));
  const toyById = Object.fromEntries(P.TOYS.map((f) => [f.id, f]));
  G.DECOR.catbowl = { w: 1, h: 1, name: 'Food bowl', pet: true, say: ['The bowl.'] };
  G.DECOR.catbed = { w: 1, h: 1, name: 'Cat bed', pet: true, say: ['Covered in fur. Lovely.'] };
  G.DECOR.scratcher = { w: 1, h: 1, name: 'Scratching post', pet: true, say: ['Shredded to bits. Good.'] };
  G.DECOR.cattree = { w: 1, h: 1, name: 'Cat tree', pet: true, say: ['Three floors of cat luxury.'] };

  // ---------------------------------------------------------------- state
  P.ensure = function (s) {
    if (!s.pets) s.pets = [];
    if (!s.petStock) s.petStock = { food: {}, toys: {} };
    for (const c of s.pets) { c.hunger = c.hunger ?? 0.8; c.fun = c.fun ?? 0.7; c.love = c.love ?? 0.6; }
  };
  const mood = (c) => (c.hunger * 0.4 + c.fun * 0.3 + c.love * 0.3);
  P.mood = mood;
  P.happyCount = (s) => (s.pets || []).filter((c) => mood(c) >= 0.6).length;
  P.payBonus = (s) => Math.min(0.1, P.happyCount(s) * 0.02);
  const moodWord = (c) => { const m = mood(c); return m >= 0.8 ? 'Over the moon' : m >= 0.6 ? 'Happy' : m >= 0.4 ? 'Okay' : m >= 0.2 ? 'Grumpy' : 'Miserable'; };

  // today's shelter cats: mostly moggies, a few pedigrees that need a new home
  P.shelter = function (s) {
    const day = Math.floor((s.gameTime || 0) / 86400);
    const r = G.rng(5150 + day * 13);
    const taken = new Set(s.adopted || []);
    const out = [];
    for (let i = 0; i < 5; i++) {
      const pool = r() < 0.75 ? ['dsh', 'dsh', 'dlh'] : P.BREEDS.map((b) => b.id).filter((id) => id !== 'dsh' && id !== 'dlh');
      const breed = G.pick(r, pool), br = P.breedById[breed];
      const key = day + ':' + i;
      if (taken.has(key)) continue;
      out.push({ key, breed, coat: Math.floor(r() * br.coats.length), name: G.pick(r, NAMES), age: 1 + Math.floor(r() * 12), fee: 30 + Math.floor(r() * 6) * 10, trait: G.pick(r, ['Loves laps', 'Very playful', 'Shy at first', 'Food-motivated', 'Follows you around', 'Talks a lot', 'Sleepy', 'Brave explorer']) });
    }
    return out;
  };
  function newCat(s, breed, coat, name) {
    const p = s.player;
    const used = new Set(s.pets.map((x) => x.name)), free = NAMES.filter((n) => !used.has(n));
    const c = { id: G.uid(), name: name || (free.length ? free : NAMES)[Math.floor(Math.random() * (free.length || NAMES.length))], breed, coat, hunger: 0.7, fun: 0.6, love: 0.4, x: p.x, y: p.y, dir: 'right', act: 'sit', t: 1, site: s.siteId, born: s.gameTime };
    s.pets.push(c);
    return c;
  }
  P.adopt = function (s, key) {
    const a = P.shelter(s).find((x) => x.key === key);
    if (!a || s.pets.length >= MAX || s.money < a.fee) return null;
    s.money -= a.fee;
    (s.adopted = s.adopted || []).push(key);
    if (s.adopted.length > 40) s.adopted.shift();
    return newCat(s, a.breed, a.coat, a.name);
  };
  P.buy = function (s, breed, coat) {
    const br = P.breedById[breed];
    if (!br || s.pets.length >= MAX || s.money < br.price) return null;
    s.money -= br.price;
    return newCat(s, breed, coat);
  };
  P.buyFood = function (s, id) { const f = foodById[id]; if (!f || s.money < f.price) return false; s.money -= f.price; s.petStock.food[id] = (s.petStock.food[id] || 0) + f.pack; return true; };
  P.buyToy = function (s, id) { const t = toyById[id]; if (!t || s.money < t.price || s.petStock.toys[id]) return false; s.money -= t.price; s.petStock.toys[id] = 1; return true; };
  P.buyFurn = function (s, id) {
    const f = P.FURN.find((x) => x.id === id);
    if (!f || s.money < f.price || s.player.carry) return false;
    s.money -= f.price;
    const d = { id: G.uid(), kind: id, x: -100, y: -100, carried: true };
    if (id === 'catbowl') d.food = 0;
    s.decor.push(d);
    s.player.carry = { t: 'd', id: d.id };
    return true;
  };
  P.rehome = function (s, c) { s.pets = s.pets.filter((x) => x !== c); };

  // ---------------------------------------------------------------- caring
  const bubble = (c, text) => G.render.sayAt && G.render.sayAt(c.x, c.y - 26, text);
  function hearts(c, n) { c.fx = { kind: 'heart', t: 1.6, n: n || 3 }; }
  P.feed = function (s, c, id) {
    const f = foodById[id];
    if (!f || !(s.petStock.food[id] > 0)) { G.toast('No ' + (f ? f.name.toLowerCase() : 'food') + ' left. Buy more in the 🐱 Pets tab.', 'bad'); return false; }
    s.petStock.food[id]--;
    c.hunger = Math.min(1, c.hunger + f.hunger); c.love = Math.min(1, c.love + (f.love || 0)); c.fun = Math.min(1, c.fun + (f.fun || 0));
    c.act = 'eat'; c.t = 2.5; c.fx = { kind: 'food', t: 2.5, icon: f.icon };
    G.audio.sfx('meow');
    bubble(c, id === 'treat' ? 'Nom!' : 'Munch munch');
    return true;
  };
  P.play = function (s, c, id) {
    const t = toyById[id];
    if (!t || !s.petStock.toys[id]) return false;
    if (c.hunger < 0.15) { bubble(c, 'Too hungry to play...'); G.audio.sfx('meow'); return false; }
    c.fun = Math.min(1, c.fun + t.fun); c.love = Math.min(1, c.love + 0.08); c.hunger = Math.max(0, c.hunger - 0.04);
    c.act = 'play'; c.t = 3.5; c.toy = id; c.fx = { kind: 'toy', t: 3.5, icon: t.icon };
    G.audio.sfx('squeak');
    return true;
  };
  P.pet = function (s, c) {
    const now = performance.now();
    if (c.act === 'sleep') { c.act = 'sit'; c.t = 2; bubble(c, '*yawn*'); }
    c.love = Math.min(1, c.love + (now - (c.lastPet || 0) > 4000 ? 0.15 : 0.03)); c.lastPet = now;
    hearts(c, 3);
    G.audio.sfx('purr');
    if (c.act !== 'eat' && c.act !== 'play') { c.act = 'sit'; c.t = 2.5; }
  };
  P.menu = function (s, c) {
    const br = P.breedById[c.breed];
    const out = [['', `<b>${G.esc(c.name)}</b> <small>${br.name} · ${moodWord(c)}</small>`], ['pet', '🤚 Pet']];
    for (const t of P.TOYS) if (s.petStock.toys[t.id]) out.push(['play:' + t.id, `${t.icon} Play: ${t.name.toLowerCase()}`]);
    for (const f of P.FOOD) if (s.petStock.food[f.id] > 0) out.push(['feed:' + f.id, `${f.icon} Feed ${f.name.toLowerCase()} (${s.petStock.food[f.id]})`]);
    if (out.length === 2) out.push(['shop', '🛒 Buy food and toys']);
    out.push(['rename', '✏️ Rename']);
    return out;
  };
  P.action = function (s, c, a) {
    const [k, id] = a.split(':');
    if (k === 'pet') P.pet(s, c);
    else if (k === 'play') P.play(s, c, id);
    else if (k === 'feed') P.feed(s, c, id);
    else if (k === 'shop') { G.ui.tab = 'pets'; }
    else if (k === 'rename') renameModal(c);
    G.ui.dirty = true;
  };
  function renameModal(c) {
    G.modal(`<h2>Rename ${G.esc(c.name)}</h2><input id="petName" maxlength="16" value="${G.esc(c.name)}"><div class="row end"><button class="btn ghost" data-act="mclose">Cancel</button><button class="btn" data-act="petname" data-id="${c.id}">Save</button></div>`);
    setTimeout(() => { const i = document.getElementById('petName'); if (i) { i.focus(); i.select(); } }, 30);
  }

  // ---------------------------------------------------------------- behaviour
  const FLOOR = G.TILES.FLOOR;
  function walkable(s, w, px, py) {
    const tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (tx < 0 || ty < 0 || tx >= w.W || ty >= w.H) return false;
    const t = G.world.tile(w, tx, ty);
    if (t !== FLOOR && t !== G.TILES.DOOR) return false;
    if (t === G.TILES.DOOR && (ty === w.H - 1 || ty === 0 || tx === 0 || tx === w.W - 1)) return false; // stay indoors
    return !G.world.objectAtPt(s, px / T, py / T);
  }
  function lineOk(s, w, x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6); for (let i = 1; i <= n; i++) if (!walkable(s, w, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false; return true; }
  // tile path (breadth first) to a spot, then walk it point by point
  function pathTo(s, w, c, gx, gy) {
    const W = w.W, H = w.H, sx = Math.floor(c.x / T), sy = Math.floor((c.y - 3) / T), ex = Math.floor(gx / T), ey = Math.floor(gy / T);
    if (sx === ex && sy === ey) return [[gx, gy]];
    const prev = new Int32Array(W * H).fill(-1), q = [sy * W + sx];
    prev[sy * W + sx] = sy * W + sx;
    const ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && ((x === ex && y === ey) || walkable(s, w, x * T + T / 2, y * T + T / 2));
    for (let qi = 0; qi < q.length && qi < 4000; qi++) {
      const cur = q[qi], cx = cur % W, cy = (cur / W) | 0;
      if (cx === ex && cy === ey) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (ok(nx, ny) && prev[ny * W + nx] < 0) { prev[ny * W + nx] = cur; q.push(ny * W + nx); } }
    }
    if (prev[ey * W + ex] < 0) return null;
    const pts = [[gx, gy]];
    for (let cur = prev[ey * W + ex]; cur !== sy * W + sx; cur = prev[cur]) pts.unshift([(cur % W) * T + T / 2, ((cur / W) | 0) * T + T / 2 + 6]);
    return pts;
  }
  function nearestDecor(s, c, kind, filter) {
    let best = null, bd = 1e9;
    for (const d of s.decor) if (d.kind === kind && d.x != null && !d.carried && d.x >= 0 && (!filter || filter(d))) { const dd = Math.hypot(d.x * T - c.x, d.y * T - c.y); if (dd < bd) { bd = dd; best = d; } }
    return best;
  }
  function goTo(s, w, c, x, y, then, onIt) {
    const path = pathTo(s, w, c, x, y);
    if (!path) return false;
    c.path = path; c.then = then; c.onIt = !!onIt; c.act = 'walk';
    return true;
  }
  function decide(s, w, c) {
    c.target = null; c.onIt = false;
    const night = G.isNight(s), r = Math.random();
    if (c.hunger < 0.35) {
      const bowl = nearestDecor(s, c, 'catbowl', (d) => d.food > 0);
      if (bowl && goTo(s, w, c, (bowl.x + 0.5) * T, (bowl.y + 1) * T + 6, { act: 'eatbowl', id: bowl.id })) return;
      if (r < 0.3) { c.act = 'sit'; c.t = 3; bubble(c, 'Meow! (I\'m hungry)'); G.audio.sfx('meow'); return; }
    }
    if ((night ? r < 0.45 : r < 0.18)) {
      const bed = nearestDecor(s, c, 'catbed', (d) => !s.pets.some((o) => o !== c && o.on === d.id));
      if (bed && goTo(s, w, c, (bed.x + 0.5) * T, (bed.y + 0.75) * T, { act: 'sleep', id: bed.id }, true)) return;
      c.act = 'sleep'; c.t = 15 + Math.random() * 20; return;
    }
    if (r < 0.35) {
      const kind = Math.random() < 0.5 ? 'cattree' : 'scratcher';
      const d = nearestDecor(s, c, kind);
      if (d && goTo(s, w, c, (d.x + 0.5) * T, kind === 'cattree' ? (d.y + 0.7) * T : (d.y + 1) * T + 6, { act: kind === 'cattree' ? 'perch' : 'scratch', id: d.id }, kind === 'cattree')) return;
    }
    if (r < 0.55 && c.love > 0.5) { // come and say hello
      const p = s.player;
      if (goTo(s, w, c, p.x + (Math.random() < 0.5 ? -22 : 22), p.y, { act: 'sit' })) return;
    }
    if (r < 0.75) { c.act = 'sit'; c.t = 3 + Math.random() * 6; if (Math.random() < 0.3) c.groom = true; return; }
    for (let k = 0; k < 14; k++) {
      const nx = c.x + (Math.random() - 0.5) * 200, ny = c.y + (Math.random() - 0.5) * 150;
      if (walkable(s, w, nx, ny) && lineOk(s, w, c.x, c.y, nx, ny)) { c.path = [[nx, ny]]; c.then = { act: 'sit' }; c.act = 'walk'; return; }
    }
    c.act = 'sit'; c.t = 2;
  }
  function arrive(s, c) {
    const th = c.then || { act: 'sit' };
    c.on = th.id && c.onIt ? th.id : null;
    if (th.act === 'eatbowl') {
      const b = s.decor.find((d) => d.id === th.id);
      if (b && b.food > 0) { b.food--; c.hunger = Math.min(1, c.hunger + 0.5); c.act = 'eat'; c.t = 3; c.fx = { kind: 'food', t: 3, icon: '🥣' }; return; }
      c.act = 'sit'; c.t = 2; return;
    }
    if (th.act === 'sleep') { c.act = 'sleep'; c.t = 20 + Math.random() * 30; return; }
    if (th.act === 'perch') { c.act = 'sit'; c.t = 6 + Math.random() * 8; c.fun = Math.min(1, c.fun + 0.1); return; }
    if (th.act === 'scratch') { c.act = 'play'; c.t = 3; c.toy = null; c.fun = Math.min(1, c.fun + 0.12); c.fx = { kind: 'toy', t: 2.5, icon: '✨' }; return; }
    c.act = 'sit'; c.t = 2 + Math.random() * 4;
  }
  // wants drift down slowly: a full cat gets hungry in about 25 minutes of play
  function needs(c, dt, asleep) {
    c.hunger = Math.max(0, c.hunger - dt / 1500);
    c.fun = Math.max(0, c.fun - dt / (asleep ? 2400 : 1100));
    c.love = Math.max(0, c.love - dt / 2000);
    if (asleep) c.love = Math.min(1, c.love + dt / 900);
  }
  P.update = function (s, dt) {
    if (!s.pets || !s.pets.length) return;
    const w = G.world.get(s);
    G.world.raw(w, () => {
      for (const c of s.pets) {
        if (c.site !== s.siteId) { c.site = s.siteId; c.x = s.player.x; c.y = s.player.y; c.act = 'sit'; c.t = 1; c.path = null; }
        needs(c, dt, c.act === 'sleep');
        if (c.fx) { c.fx.t -= dt; if (c.fx.t <= 0) c.fx = null; }
        if (c.act === 'walk' && c.path && c.path.length) {
          const [tx, ty] = c.path[0], dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy), sp = (c.hunger < 0.35 ? 55 : 42) * dt;
          if (d <= sp) { c.x = tx; c.y = ty; c.path.shift(); if (!c.path.length) arrive(s, c); }
          else { c.x += (dx / d) * sp; c.y += (dy / d) * sp; if (Math.abs(dx) > 0.5) c.dir = dx > 0 ? 'right' : 'left'; c.walkD = (c.walkD || 0) + sp; }
          continue;
        }
        c.t -= dt;
        if (c.t <= 0) { c.groom = false; c.on = null; c.toy = null; decide(s, w, c); }
      }
    });
  };
  // time away: the bowls feed them, and they doze a lot
  P.catchUp = function (s, sec) {
    if (!s.pets) return;
    for (const c of s.pets) {
      needs(c, sec * 0.5, true);
      for (const b of s.decor) if (b.kind === 'catbowl' && b.food > 0 && c.hunger < 0.5) { b.food--; c.hunger = Math.min(1, c.hunger + 0.5); }
    }
  };
  P.at = function (s, px, py) {
    for (const c of s.pets || []) if (c.site === s.siteId && Math.abs(px - c.x) < 12 && py > c.y - 18 && py < c.y + 3) return c;
    return null;
  };

  // ---------------------------------------------------------------- sprites
  // coat colour at a pixel: x,y in the sprite, part of the body, the cat's coat
  const hash = (x, y, k) => { let h = (x * 374761393 + y * 668265263 + k * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function coatCol(coat, part, x, y, seed) {
    const [, base, pat, c2] = coat;
    const WHITE = '#f6f2ea';
    switch (pat) {
      case 'tabby': return (part === 'body' || part === 'tail') && (x + (y >> 1)) % 3 === 0 ? c2 : part === 'head' && y <= 3 && x % 2 === 0 ? c2 : base;
      case 'mackerel': return (part === 'body' || part === 'tail' || part === 'leg') && x % 3 === 0 ? c2 : part === 'head' && y <= 3 && x % 2 ? c2 : base;
      case 'spotted': return part === 'body' && hash(x >> 1, y >> 1, seed) < 0.3 ? c2 : part === 'tail' && x % 3 === 0 ? c2 : base;
      case 'ticked': return hash(x, y, seed) < 0.3 ? c2 : base;
      case 'point': return part === 'leg' || part === 'tail' || part === 'ear' || part === 'mask' ? c2 : base;
      case 'mitted': return part === 'paw' ? WHITE : part === 'leg' || part === 'tail' || part === 'ear' || part === 'mask' ? c2 : base;
      case 'bicolor': return part === 'belly' || part === 'paw' || part === 'chest' || part === 'mask' ? c2 : base;
      case 'tuxedo': return part === 'belly' || part === 'paw' || part === 'chest' ? c2 : base;
      case 'calico': { if (part === 'belly' || part === 'paw' || part === 'chest') return base; const h = hash(x >> 2, y >> 1, seed); return h < 0.33 ? c2 : h < 0.55 ? '#2e2a33' : base; }
      case 'tortie': return hash(x >> 1, y, seed) < 0.45 ? c2 : base;
      case 'smoke': return part === 'belly' || part === 'chest' ? c2 : base;
      default: return base;
    }
  }
  // poses on a 24x20 canvas, cat facing right. Every pixel is tagged with a body part.
  // Chibi proportions: a big round head with large shiny eyes, a small chubby body and stubby legs.
  function poseMap(pose, frame, br) {
    const W = 24, H = 20, m = new Array(W * H).fill(null);
    const set = (x, y, p) => { if (x >= 0 && y >= 0 && x < W && y < H) m[y * W + x] = p; };
    const rect = (x, y, w, h, p) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, p); };
    const blob = (x, y, w, h, p) => { rect(x + 1, y, w - 2, h, p); rect(x, y + 1, w, h - 2, p); };
    const fluffy = br.fur === 'long' ? 1 : 0;
    const ears = (hx, hy) => {
      const e = br.ears;
      if (e === 'fold') { rect(hx + 1, hy, 3, 1, 'ear'); rect(hx + 7, hy, 3, 1, 'ear'); set(hx + 1, hy + 1, 'ear'); set(hx + 9, hy + 1, 'ear'); return; }
      const h = e === 'small' || e === 'round' ? 2 : e === 'huge' ? 4 : e === 'big' ? 3 : 3;
      for (let k = 0; k < h; k++) {
        const w = Math.max(1, h - k + (e === 'huge' ? 1 : 0));
        rect(hx + 1, hy - k, w, 1, 'ear'); rect(hx + 10 - w, hy - k, w, 1, 'ear');
      }
      if (h >= 3) { set(hx + 2, hy, 'earIn'); set(hx + 8, hy, 'earIn'); if (h >= 4) { set(hx + 2, hy - 1, 'earIn'); set(hx + 8, hy - 1, 'earIn'); } }
      if (e === 'tufted') { set(hx + 1, hy - h, 'ear'); set(hx + 9, hy - h, 'ear'); }
    };
    // big round head (11x9), drawn three-quarter so both eyes show
    const head = (hx, hy, closed) => {
      ears(hx, hy);
      blob(hx, hy + 1, 11, 9, 'head');
      if (fluffy) { set(hx - 1, hy + 5, 'head'); set(hx - 1, hy + 6, 'head'); set(hx + 11, hy + 5, 'head'); set(hx + 11, hy + 6, 'head'); rect(hx + 2, hy + 10, 7, 1, 'chest'); }
      rect(hx + 3, hy + 6, 6, 3, 'mask');
      if (closed) { rect(hx + 2, hy + 5, 2, 1, 'lid'); rect(hx + 7, hy + 5, 2, 1, 'lid'); set(hx + 2, hy + 4, 'lid'); set(hx + 8, hy + 4, 'lid'); }
      else {
        // 2x3 eyes: a white sparkle on top, coloured iris, dark bottom
        for (const ex of [hx + 2, hx + 7]) { set(ex, hy + 4, 'shine'); set(ex + 1, hy + 4, 'pupil'); set(ex, hy + 5, 'eye'); set(ex + 1, hy + 5, 'pupil'); set(ex, hy + 6, 'pupil'); set(ex + 1, hy + 6, 'eye'); }
      }
      set(hx + 1, hy + 7, 'blush'); set(hx + 9, hy + 7, 'blush');
      set(hx + 5, hy + 6, 'nose'); set(hx + 4, hy + 7, 'mouth'); set(hx + 6, hy + 7, 'mouth');
    };
    const tail = (x, y, up) => { const tw = fluffy ? 2 : 1; for (let k = 0; k < 5; k++) rect(x - (k > 2 ? 1 : 0), y - k, tw + (k === 4 ? 1 : 0), 1, 'tail'); if (up) set(x, y - 5, 'tail'); };
    if (pose === 'walk' || pose === 'pounce') {
      const pounce = pose === 'pounce', bob = frame % 2 === 1 ? 1 : 0;
      const by = 12 - bob - (pounce ? 2 : 0);
      blob(3, by, 11, 5 + fluffy, 'body'); rect(6, by + 4 + fluffy, 6, 1, 'belly');
      const sw = [0, 1, 0, -1][frame % 4];
      const leg = (x, dx, front) => { const y0 = by + 4, len = Math.max(1, 19 - y0 - (pounce && front ? 2 : 0)); rect(x + dx, y0, 2, len, 'leg'); rect(x + dx, y0 + len - 1, 2, 1, 'paw'); };
      leg(4, -sw, false); leg(7, sw, false); leg(10, sw, true); leg(12, -sw, true);
      tail(3, by + 1, true);
      head(11, by - 9 - (pounce ? 1 : 0), false);
    } else if (pose === 'sit') {
      blob(6, 11, 10, 8, 'body'); rect(9, 12, 5, 6, 'chest'); rect(6, 18, 11, 1, 'body');
      rect(9, 17, 2, 2, 'paw'); rect(12, 17, 2, 2, 'paw');
      const tw = fluffy ? 2 : 1; rect(3, 18, 5, tw, 'tail'); rect(3, 15 + (frame % 2), 1, 3, 'tail');
      head(6, 2, false);
    } else if (pose === 'sleep') {
      blob(3, 12, 15, 7, 'body'); rect(5, 18, 11, 1, 'belly');
      rect(2, 16, 9, fluffy ? 2 : 1, 'tail'); rect(1, 14, 2, 3, 'tail');
      head(11, 6 + (frame % 2), true);
    } else if (pose === 'groom') {
      blob(6, 11, 10, 8, 'body'); rect(9, 12, 5, 6, 'chest'); rect(6, 18, 11, 1, 'body');
      rect(14, 8 + (frame % 2), 2, 5, 'leg'); rect(14, 7 + (frame % 2), 2, 1, 'paw'); rect(9, 17, 2, 2, 'paw');
      rect(3, 18, 5, 1, 'tail');
      head(6, 2 + (frame % 2), true);
    }
    return { W, H, m };
  }
  P.sprite = function (c, pose, frame) {
    const br = P.breedById[c.breed] || P.BREEDS[0], coat = br.coats[c.coat % br.coats.length];
    const seed = parseInt(String(c.id).slice(-4), 36) || 7;
    const key = `cat-${c.breed}-${c.coat}-${seed % 97}-${pose}-${frame}`;
    return make(key, 24, 20, (ctx) => {
      const { W, H, m } = poseMap(pose, frame, br);
      const eye = coat[4];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const part = m[y * W + x]; if (!part) continue;
        let col;
        if (part === 'eye') col = eye;
        else if (part === 'pupil') col = '#1b1525';
        else if (part === 'shine') col = '#ffffff';
        else if (part === 'blush') col = mix(coatCol(coat, 'head', x, y, seed), '#ff6f91', 0.55);
        else if (part === 'nose') col = br.fur === 'none' ? '#c97a7a' : '#e88a9a';
        else if (part === 'mouth') col = shade(coatCol(coat, 'mask', x, y, seed), -0.45);
        else if (part === 'lid') col = '#3a2433';
        else if (part === 'earIn') col = '#f2a7b5';
        else {
          col = coatCol(coat, part, x, y, seed);
          // light from above: top rows brighter, underside darker
          const up = m[(y - 1) * W + x], dn = m[(y + 1) * W + x];
          if (!up && y > 0) col = shade(col, 0.18);
          else if (!dn || y === H - 1) col = shade(col, -0.18);
          if (br.fur === 'curly' && (x + y) % 3 === 0 && part === 'body') col = shade(col, -0.12);
          if (br.fur === 'none' && part === 'body' && y % 3 === 0) col = shade(col, -0.08);
          if (br.fur === 'long' && part !== 'head' && hash(x, y, 3) < 0.18) col = shade(col, 0.1);
        }
        ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1);
      }
      // whiskers
    }, '#2a1d24');
  };
  // little icon for cards: sitting cat
  const thumb = {};
  P.thumb = function (breed, coat, id) {
    const k = breed + coat + (id || '');
    if (!thumb[k]) thumb[k] = P.sprite({ id: id || 'x', breed, coat }, 'sit', 0).cv.toDataURL();
    return thumb[k];
  };

  // draw one cat (called by the renderer inside its y-sorted pass)
  P.draw = function (ctx, cam, c, time) {
    let pose = 'sit', frame = Math.floor(time * 1.5) % 2;
    if (c.act === 'walk') { pose = 'walk'; frame = Math.floor((c.walkD || 0) / 5) % 4; }
    else if (c.act === 'sleep') { pose = 'sleep'; frame = Math.floor(time * 0.7) % 2; }
    else if (c.act === 'play') { pose = Math.floor(time * 4) % 2 ? 'pounce' : 'walk'; frame = Math.floor(time * 8) % 4; }
    else if (c.groom || c.act === 'eat') { pose = 'groom'; frame = Math.floor(time * 4) % 2; }
    const sp = P.sprite(c, pose, frame);
    const flip = c.dir === 'left';
    const lift = c.on && c.onIt !== false ? (s0(c) ? 10 : 2) : 0;
    const x = Math.round(c.x - 13 - cam.x), y = Math.round(c.y - 20 - cam.y - lift);
    ctx.fillStyle = 'rgba(20,10,40,0.25)'; ctx.beginPath(); ctx.ellipse(c.x - cam.x, c.y - 1 - cam.y, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
    if (flip) { ctx.save(); ctx.translate(x + sp.cv.width, y); ctx.scale(-1, 1); ctx.drawImage(sp.cv, 0, 0); ctx.restore(); }
    else ctx.drawImage(sp.cv, x, y);
    // the toy they are playing with
    if (c.act === 'play' && c.toy) {
      const bx = Math.round(c.x + (flip ? -16 : 12) - cam.x + Math.sin(time * 7) * 3), by = Math.round(c.y - 4 - cam.y - Math.abs(Math.sin(time * 6)) * 6);
      const col = { mouse: '#a8a8b8', yarn: '#ff7b9c', feather: '#ffd166', laser: '#ff2a2a' }[c.toy];
      ctx.fillStyle = col; ctx.fillRect(bx, by, c.toy === 'laser' ? 2 : 4, c.toy === 'laser' ? 2 : 3);
      if (c.toy === 'feather') { ctx.fillStyle = '#8a6a3a'; ctx.fillRect(bx + 4, by - 6, 1, 7); }
    }
    // hearts, zzz, food
    const fx = c.fx;
    if (fx && fx.kind === 'heart') for (let i = 0; i < fx.n; i++) { const ph = ((1.6 - fx.t) * 1.2 + i * 0.3) % 1.6; heart(ctx, Math.round(c.x - cam.x - 6 + i * 6), Math.round(c.y - 24 - cam.y - ph * 10)); }
    if (c.act === 'sleep') { ctx.fillStyle = '#ffffffcc'; ctx.font = '8px monospace'; const ph = (time * 0.6) % 1; ctx.fillText('z', Math.round(c.x + 6 - cam.x + ph * 4), Math.round(c.y - 18 - cam.y - ph * 8)); }
    if (fx && (fx.kind === 'food' || fx.kind === 'toy')) { ctx.font = '10px sans-serif'; ctx.fillText(fx.icon, Math.round(c.x - 5 - cam.x), Math.round(c.y - 22 - cam.y)); }
  };
  const s0 = (c) => { const st = G.state && G.state(); const d = st && st.decor.find((x) => x.id === c.on); return d && d.kind === 'cattree'; };
  function heart(ctx, x, y) { ctx.fillStyle = '#ff5c8a'; ctx.fillRect(x, y, 2, 2); ctx.fillRect(x + 3, y, 2, 2); ctx.fillRect(x, y + 1, 5, 2); ctx.fillRect(x + 1, y + 3, 3, 1); ctx.fillRect(x + 2, y + 4, 1, 1); }

  // pet furniture sprites
  const decor0 = SP.decor;
  SP.decor = function (kind) {
    const key = 'd-' + kind;
    switch (kind) {
      case 'catbowl': return make(key, 22, 14, (c, R) => { R(2, 6, 18, 6, '#5aa0e8'); R(1, 5, 20, 2, '#7cc0ff'); R(4, 11, 14, 2, '#3a76b8'); R(4, 4, 14, 2, '#c8874a'); R(6, 3, 3, 1, '#a86a33'); R(12, 3, 3, 1, '#a86a33'); R(8, 8, 6, 2, '#ffffff66'); });
      case 'catbed': return make(key, 30, 20, (c, R) => { R(1, 6, 28, 12, '#c96a8a'); R(0, 8, 30, 8, '#e08aa6'); R(4, 9, 22, 6, '#f6d2de'); R(6, 10, 18, 4, '#fbe7ee'); R(1, 17, 28, 2, '#9a4b67'); for (let x = 4; x < 27; x += 5) R(x, 7, 2, 1, '#f6b4c9'); });
      case 'scratcher': return make(key, 22, 40, (c, R) => { R(1, 34, 20, 5, '#b07a52'); R(1, 34, 20, 1, '#d09a6a'); R(7, 4, 8, 31, '#d8b98a'); for (let y = 6; y < 34; y += 2) R(7, y, 8, 1, '#b89a6a'); R(4, 1, 14, 4, '#b07a52'); R(4, 1, 14, 1, '#d09a6a'); R(16, 8, 1, 10, '#ff7b9c'); R(15, 18, 3, 3, '#ff7b9c'); });
      case 'cattree': return make(key, 30, 60, (c, R) => {
        R(2, 54, 26, 5, '#8a6a9a'); R(2, 54, 26, 1, '#a88abb');
        R(6, 14, 5, 41, '#d8b98a'); R(19, 30, 5, 25, '#d8b98a'); for (let y = 16; y < 54; y += 2) { R(6, y, 5, 1, '#b89a6a'); if (y > 30) R(19, y, 5, 1, '#b89a6a'); }
        R(13, 26, 16, 5, '#8a6a9a'); R(13, 26, 16, 1, '#a88abb');
        R(1, 8, 18, 7, '#8a6a9a'); R(1, 8, 18, 2, '#a88abb'); R(4, 4, 12, 5, '#a88abb'); R(5, 5, 10, 3, '#6c4f7c');
        R(24, 31, 1, 8, '#ffd166'); R(23, 39, 3, 3, '#ffd166');
      });
    }
    return decor0(kind);
  };

  // ---------------------------------------------------------------- the Pets tab
  const btn = (act, label, attrs, cls) => `<button class="btn ${cls || ''}" data-act="${act}" ${attrs || ''}>${label}</button>`;
  const buy = (s, act, cost, attrs, label) => `<button class="btn buy" data-act="${act}" ${attrs || ''} ${s.money < cost ? 'disabled' : ''}>${label || G.money(cost)}</button>`;
  const bar = (v, cls) => `<div class="bar ${cls}"><i style="width:${Math.round(v * 100)}%"></i></div>`;
  P.panel = function (s, ui) {
    P.ensure(s);
    const view = ui.petView || 'mine';
    const tabs = [['mine', `🐱 My cats (${s.pets.length})`], ['shop', '🛒 Supplies'], ['adopt', '🏠 Adopt'], ['breeders', '🏅 Breeders']];
    let h = `<h2>Pets</h2><div class="cats">${tabs.map(([id, l]) => btn('petview', l, `data-id="${id}"`, view === id ? 'small on' : 'small ghost')).join('')}</div>`;
    const bonus = P.payBonus(s);
    if (view === 'mine') {
      h += `<p class="sub">Happy cats cheer everyone up: <b>+2% job pay</b> each, up to +10%. ${bonus ? `Right now: <b class="good">+${Math.round(bonus * 100)}%</b>.` : ''} Right click a cat (or walk up and press <b>E</b>) to pet, feed or play.</p>`;
      if (!s.pets.length) h += `<div class="card"><p>No cats yet. Visit the 🏠 shelter to adopt one, or a 🏅 breeder for a pedigree.</p>${btn('petview', '🏠 Go to the shelter', 'data-id="adopt"')}</div>`;
      for (const c of s.pets) {
        const br = P.breedById[c.breed], coat = br.coats[c.coat % br.coats.length];
        const toys = P.TOYS.filter((t) => s.petStock.toys[t.id]), foods = P.FOOD.filter((f) => s.petStock.food[f.id] > 0);
        h += `<div class="card petcard"><div class="row"><img class="petimg" src="${P.thumb(c.breed, c.coat, c.id)}"><span class="grow"><b>${G.esc(c.name)}</b> <span class="dim small">${br.name} · ${coat[0]}</span><br><span class="small">${moodWord(c)}${c.act === 'sleep' ? ' · 💤 napping' : ''}</span></span></div>
          <div class="grid2 small petbars"><span>🍗 Food</span>${bar(c.hunger, c.hunger < 0.3 ? 'red' : '')}<span>🎾 Fun</span>${bar(c.fun, c.fun < 0.3 ? 'red' : 'cool')}<span>💗 Love</span>${bar(c.love, 'love')}</div>
          <div class="row wrap">${btn('petact', '🤚 Pet', `data-id="${c.id}" data-a="pet"`, 'small')}${foods.map((f) => btn('petact', `${f.icon} ${s.petStock.food[f.id]}`, `data-id="${c.id}" data-a="feed:${f.id}" title="Feed ${f.name.toLowerCase()}"`, 'small ghost')).join('')}${toys.map((t) => btn('petact', t.icon, `data-id="${c.id}" data-a="play:${t.id}" title="Play: ${t.name.toLowerCase()}"`, 'small ghost')).join('')}${btn('petact', '✏️', `data-id="${c.id}" data-a="rename" title="Rename"`, 'small ghost')}${btn('petcall', '📍 Call', `data-id="${c.id}" title="Call them over"`, 'small ghost')}</div></div>`;
      }
      if (s.pets.length) h += `<p class="dim small">You can have up to ${MAX} cats. They come with you when you move building.</p>`;
    } else if (view === 'shop') {
      const bowls = s.decor.filter((d) => d.kind === 'catbowl');
      h += `<h3>Food</h3>${P.FOOD.map((f) => `<div class="card"><div class="row"><b>${f.icon} ${f.name}</b><span class="grow"></span><span class="dim small">have ${s.petStock.food[f.id] || 0}</span></div><div class="row"><span class="grow dim small">${f.desc}</span>${buy(s, 'petfood', f.price, `data-id="${f.id}"`)}</div></div>`).join('')}`;
      if (bowls.length) h += `<div class="card"><div class="row"><span class="grow">🥣 Bowls: ${bowls.map((b) => `${b.food || 0}/6`).join(', ')} meals</span>${btn('fillbowls', 'Fill bowls', (s.petStock.food.kibble || 0) + (s.petStock.food.wet || 0) ? '' : 'disabled', 'small')}</div><p class="dim small">Uses kibble first, then wet food.</p></div>`;
      h += `<h3>Toys</h3>${P.TOYS.map((t) => `<div class="card"><div class="row"><b>${t.icon} ${t.name}</b><span class="grow"></span>${s.petStock.toys[t.id] ? '<span class="good small">Owned</span>' : buy(s, 'pettoy', t.price, `data-id="${t.id}"`)}</div><div class="dim small">${t.desc}</div></div>`).join('')}`;
      h += `<h3>Cat furniture</h3><p class="sub">Comes in your arms: put it down with <b>F</b> or drag it with the mouse.</p>${P.FURN.map((f) => `<div class="card"><div class="row"><b>${f.icon} ${f.name}</b><span class="grow"></span>${buy(s, 'petfurn', f.price, `data-id="${f.id}" ${s.player.carry ? 'disabled' : ''}`)}</div><div class="dim small">${f.desc}</div></div>`).join('')}`;
    } else if (view === 'adopt') {
      h += `<p class="sub">The Whiskers Rescue shelter has new cats every in-game day. Adoption fees are small and you give a cat a home.</p>`;
      if (s.pets.length >= MAX) h += `<p class="bad small">You already have ${MAX} cats, the most you can look after.</p>`;
      const list = P.shelter(s);
      if (!list.length) h += '<p class="dim">Everyone found a home today. Check back tomorrow!</p>';
      for (const a of list) {
        const br = P.breedById[a.breed], coat = br.coats[a.coat];
        h += `<div class="card petcard"><div class="row"><img class="petimg" src="${P.thumb(a.breed, a.coat, a.key)}"><span class="grow"><b>${G.esc(a.name)}</b> <span class="dim small">${a.age} yr</span><br><span class="small">${br.name} · ${coat[0]}</span><br><span class="dim small">${a.trait}</span></span>${buy(s, 'adopt', a.fee, `data-id="${a.key}" ${s.pets.length >= MAX ? 'disabled' : ''}`, 'Adopt ' + G.money(a.fee))}</div></div>`;
      }
    } else {
      h += `<p class="sub">Registered breeders for the 20 most common cats. Pick a coat, then bring your kitten home.</p>`;
      const sel = ui.petCoat || {};
      for (const br of P.BREEDS) {
        const ci = sel[br.id] || 0, price = br.price || 150;
        h += `<div class="card petcard"><div class="row"><img class="petimg" src="${P.thumb(br.id, ci, 'b' + br.id)}"><span class="grow"><b>${br.name}</b><br><span class="dim small">${br.note}</span></span>${buy(s, 'petbuy', price, `data-id="${br.id}" data-c="${ci}" ${s.pets.length >= MAX ? 'disabled' : ''}`)}</div>
          <div class="row wrap">${br.coats.map((co, i) => btn('petcoat', co[0], `data-id="${br.id}" data-c="${i}"`, i === ci ? 'tiny on' : 'tiny ghost')).join('')}</div></div>`;
      }
    }
    return h;
  };
  // actions from the tab (ui.js passes anything it does not know)
  P.onAct = function (s, ui, d) {
    const c = s.pets && s.pets.find((x) => x.id === d.id);
    switch (d.act) {
      case 'petview': ui.petView = d.id; return true;
      case 'petact': if (c) P.action(s, c, d.a); return true;
      case 'petcall': if (c) { const w = G.world.get(s); G.world.raw(w, () => { if (!goTo(s, w, c, s.player.x + 20, s.player.y, { act: 'sit' })) { c.x = s.player.x + 18; c.y = s.player.y; c.act = 'sit'; c.t = 3; } }); G.audio.sfx('meow'); } return true;
      case 'petfood': if (P.buyFood(s, d.id)) G.toast('Stocked up! 🐾'); return true;
      case 'pettoy': if (P.buyToy(s, d.id)) G.toast('New toy! Right click a cat to play.', 'good'); return true;
      case 'petfurn': if (P.buyFurn(s, d.id)) G.toast('It\'s in your arms. Put it down with F or drag it with the mouse.', 'good'); return true;
      case 'fillbowls': {
        let n = 0;
        for (const b of s.decor) if (b.kind === 'catbowl') while ((b.food || 0) < 6) { const id = s.petStock.food.kibble > 0 ? 'kibble' : s.petStock.food.wet > 0 ? 'wet' : null; if (!id) break; s.petStock.food[id]--; b.food = (b.food || 0) + 1; n++; }
        G.toast(n ? `Filled the bowls with ${n} meal${n > 1 ? 's' : ''}.` : 'The bowls are already full.');
        return true;
      }
      case 'adopt': { const k = P.adopt(s, d.id); if (k) { G.toast(`🐱 ${G.esc(k.name)} is home! Give them a pet and some food.`, 'good'); G.audio.sfx('meow'); ui.petView = 'mine'; } return true; }
      case 'petbuy': { const k = P.buy(s, d.id, +d.c); if (k) { G.toast(`🐱 Welcome home, ${G.esc(k.name)}!`, 'good'); G.audio.sfx('meow'); ui.petView = 'mine'; } return true; }
      case 'petcoat': ui.petCoat = Object.assign(ui.petCoat || {}, { [d.id]: +d.c }); return true;
      case 'petname': { const k = s.pets.find((x) => x.id === d.id), v = (document.getElementById('petName') || {}).value; if (k && v && v.trim()) k.name = v.trim().slice(0, 16); document.getElementById('modal').classList.add('hidden'); return true; }
    }
    return false;
  };
  // using a bowl in the world tops it up
  P.useDecor = function (s, d) {
    if (d.kind !== 'catbowl') return false;
    const id = s.petStock && (s.petStock.food.kibble > 0 ? 'kibble' : s.petStock.food.wet > 0 ? 'wet' : null);
    if (!id) { G.toast('No kibble or wet food to put in the bowl. Buy some in the 🐱 Pets tab.', 'bad'); return true; }
    let n = 0; while ((d.food || 0) < 6 && s.petStock.food[id] > 0) { s.petStock.food[id]--; d.food = (d.food || 0) + 1; n++; }
    G.render.say(s, n ? `Filled the bowl (${d.food}/6).` : 'The bowl is full.');
    return true;
  };
})(window.G);

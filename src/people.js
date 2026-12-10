// Characters: appearance options, the clothes catalogue (50+ items per clothing type, parody brands)
// and the soft, rounded 26x44 character sprite.
(function (G) {
  const SP = G.sprites, make = SP._make, L = SP.shade, MIX = SP.mix;

  // ---------------------------------------------------------------- appearance
  const CLOTH = ['#ff7b9c', '#5ee6c8', '#ffd166', '#6cc3ff', '#9b7bff', '#ff9f43', '#7dd87d', '#f4f4f8', '#3d3d4a', '#e63946', '#3b4a7a', '#7a5a3c', '#c8c8d0', '#2b2236', '#ffb8d9', '#b8f0e0', '#c9b8ff', '#8a6bd1', '#1f8a70', '#d4a373'];
  G.LOOK = {
    gender: ['Woman', 'Man', 'Non-binary'],
    body: ['Slim', 'Average', 'Curvy', 'Broad', 'Round', 'Athletic'],
    height: ['Short', 'Average', 'Tall'],
    skin: ['#ffe6d0', '#f7cfaa', '#e5ad83', '#c98b5c', '#9c6744', '#6e452d', '#4a2d1f', '#b6e3a1', '#bcd4ff'],
    hair: ['#2b2236', '#6b4128', '#c68642', '#f2d16b', '#e86a5a', '#ff8fc7', '#8f7bff', '#5ee6c8', '#f4f4f8', '#ff9f43', '#9aa0aa', '#3b4a7a'],
    hairStyle: ['short', 'long', 'bun', 'spiky', 'bob', 'ponytail', 'afro', 'mohawk', 'bald', 'pigtails', 'curly', 'side swept'],
    eyes: ['#2b1e2e', '#4a7bd1', '#3f9b4f', '#8b5a2b', '#9b7bff', '#e63946', '#5ec8e6'],
    eyeStyle: ['round', 'happy', 'sleepy', 'wink', 'sparkle'],
    face: ['plain', 'blush', 'freckles', 'both'],
    facial: ['none', 'moustache', 'beard', 'stubble'],
    colors: CLOTH,
  };

  // ---------------------------------------------------------------- clothes catalogue
  // Every item is a cut + a pattern, sold by a (clearly parody) brand. Colours are picked separately.
  const BRANDS = [
    ['Thriftly', 'Basix', 'H&Meh', 'Unicloth', 'Primarket'], // tier 0: high street
    ['Zarr-a', 'Abidaz', 'Nykee', 'Pooma', 'Leevy\'s', 'Conversation'], // tier 1: sports & denim
    ['Lulumelon', 'South Face', 'Patagoneh', 'Doc Mardens', 'Ray-Bam'], // tier 2: premium
    ['Guchi', 'Prado', 'Vercase', 'Bale-n-ciaga', 'Louie Vuitong'], // tier 3: designer
    ['Maison Pixelle', 'Haute Kilobyte', 'Atelier Quantum'], // tier 4: ultra luxury
  ];
  const CUTS = {
    top: [['t-shirt', 0], ['polo', 1], ['shirt & tie', 2], ['hoodie', 1], ['sweater', 1], ['cardigan', 2], ['jacket', 3], ['puffer coat', 3], ['lab coat', 2], ['tank top', 0], ['dress', 2], ['overalls', 1]],
    bottom: [['trousers', 0], ['jeans', 1], ['shorts', 0], ['skirt', 0], ['long skirt', 2], ['joggers', 1], ['cargo pants', 2], ['leggings', 1], ['pleated skirt', 3]],
    shoe: [['trainers', 0], ['high-tops', 1], ['boots', 2], ['wellies', 1], ['sandals', 0], ['loafers', 2], ['heels', 3], ['slippers', 0], ['platforms', 3]],
    hat: [['cap', 0], ['backwards cap', 1], ['beanie', 0], ['beret', 2], ['party hat', 0], ['crown', 5], ['bucket hat', 1], ['top hat', 4], ['cowboy hat', 3], ['wizard hat', 4], ['headband', 0], ['flower crown', 2], ['hard hat', 1], ['chef hat', 2], ['cat ears', 2], ['bunny ears', 2]],
    acc: [['glasses', 0], ['round glasses', 1], ['sunglasses', 1], ['star shades', 3], ['headphones', 2], ['bow', 0], ['hair flower', 1], ['scarf', 1], ['bandana', 0], ['necklace', 3], ['earrings', 2], ['backpack', 2], ['cape', 4], ['face mask', 0], ['watch', 3], ['eyepatch', 1]],
  };
  const PATS = {
    top: ['plain', 'striped', 'two-tone', 'spotty', 'checked', 'star'],
    bottom: ['plain', 'side stripe', 'tartan', 'patched', 'two-tone', 'spotty'],
    shoe: ['plain', 'two-tone', 'white sole', 'racing stripe', 'spotty', 'glitter'],
    hat: ['plain', 'striped', 'two-tone', 'badge'],
    acc: ['plain', 'striped', 'two-tone', 'sparkly'],
  };
  const FREE = { top: ['t-shirt', 'hoodie', 'sweater', 'dress'], bottom: ['trousers', 'jeans', 'shorts', 'skirt'], shoe: ['trainers', 'boots'], hat: ['cap'], acc: ['glasses'] };
  G.WEAR = {};
  G.WEAR_SLOTS = ['top', 'bottom', 'shoe', 'hat', 'acc'];
  G.WEAR_NAME = { top: 'Tops', bottom: 'Bottoms', shoe: 'Shoes', hat: 'Hats', acc: 'Accessories' };
  const rng = G.rng(77031);
  for (const slot of G.WEAR_SLOTS) {
    const list = (G.WEAR[slot] = []);
    if (slot === 'hat' || slot === 'acc') list.push({ id: slot + ':none', slot, cut: 'none', pat: 'plain', name: 'Nothing', brand: '', price: 0 });
    for (const [cut, ct] of CUTS[slot]) {
      PATS[slot].forEach((pat, pi) => {
        const bt = Math.min(4, Math.floor(rng() * 3) + Math.floor(ct / 2) + (pi >= 3 ? 1 : 0));
        const brand = G.pick(rng, BRANDS[bt]);
        const tier = ct + Math.floor(pi / 2) + bt * 2;
        const free = pi === 0 && FREE[slot].includes(cut);
        const raw = 30 * Math.pow(5, tier) * (0.8 + rng() * 0.4);
        const mag = Math.pow(10, Math.floor(Math.log10(raw)) - 1);
        list.push({ id: `${slot}:${cut}:${pat}`, slot, cut, pat, brand, price: free ? 0 : Math.round(raw / mag) * mag, name: `${pat === 'plain' ? '' : pat[0].toUpperCase() + pat.slice(1) + ' '}${pat === 'plain' ? cut[0].toUpperCase() + cut.slice(1) : cut}` });
      });
    }
  }
  G.WEAR_COUNT = G.WEAR_SLOTS.reduce((a, k) => a + G.WEAR[k].length, 0);
  const wearIdx = (slot, cut, pat) => Math.max(0, G.WEAR[slot].findIndex((w) => w.cut === cut && w.pat === (pat || 'plain')));
  G.ownsWear = (s, slot, i) => { const w = G.WEAR[slot][i]; return !!w && (w.price === 0 || (s.wardrobe || []).includes(w.id)); };
  G.buyWear = function (s, slot, i) {
    const w = G.WEAR[slot][i];
    if (!w || G.ownsWear(s, slot, i) || s.money < w.price) return false;
    s.money -= w.price;
    (s.wardrobe = s.wardrobe || []).push(w.id);
    return true;
  };

  G.defaultLook = () => ({ lv: 2, gender: 2, body: 1, height: 1, skin: 1, hair: 6, hairStyle: 0, eyes: 0, eyeStyle: 0, face: 1, facial: 0,
    top: wearIdx('top', 'hoodie'), topCol: 0, topCol2: 7, bottom: wearIdx('bottom', 'trousers'), bottomCol: 10, shoe: wearIdx('shoe', 'trainers'), shoes: 7,
    hat: 0, hatCol: 3, acc: wearIdx('acc', 'glasses'), accCol: 13 });
  const LIM = { gender: 'gender', body: 'body', height: 'height', skin: 'skin', hair: 'hair', hairStyle: 'hairStyle', eyes: 'eyes', eyeStyle: 'eyeStyle', face: 'face', facial: 'facial' };
  G.lookOptions = (k) => (LIM[k] ? G.LOOK[LIM[k]] : { top: 1, bottom: 1, shoe: 1, hat: 1, acc: 1 }[k] ? G.WEAR[k] : CLOTH);
  // fill in missing fields and upgrade characters from older versions
  G.fixLook = function (look) {
    const L0 = Object.assign({}, look || {});
    if ('shirt' in L0) { // very first version
      L0.topCol = L0.shirt; L0.top = 0;
      L0.bottomCol = [10, 13, 11, 6, 4, 12][L0.pants] ?? 10;
      L0.acc = [0, 1, 3, 4][L0.extra] ?? 0;
      if (L0.hairStyle === 5) { L0.hairStyle = 0; L0.hat = 1; L0.hatCol = L0.topCol; }
      delete L0.shirt; delete L0.pants; delete L0.extra;
    }
    if (L0.lv !== 2 && 'top' in L0) { // first wardrobe: small fixed lists
      L0.top = wearIdx('top', ['t-shirt', 'hoodie', 'jacket', 'sweater', 'dress', 'lab coat', 'overalls', 'tank top'][L0.top] || 't-shirt');
      L0.bottom = wearIdx('bottom', ['trousers', 'jeans', 'shorts', 'skirt'][L0.bottom] || 'trousers');
      L0.hat = L0.hat ? wearIdx('hat', ['none', 'cap', 'beanie', 'beret', 'party hat', 'crown', 'bucket hat'][L0.hat]) : 0;
      L0.acc = L0.acc ? wearIdx('acc', ['none', 'glasses', 'sunglasses', 'headphones', 'bow', 'scarf', 'earrings'][L0.acc]) : 0;
      if (L0.skin === 6) L0.skin = 7; // the green skin moved one along
    }
    L0.lv = 2;
    const d = G.defaultLook();
    for (const k of Object.keys(d)) {
      if (typeof L0[k] !== 'number') L0[k] = d[k];
      L0[k] = Math.max(0, Math.min(G.lookOptions(k).length - 1, L0[k] | 0));
    }
    L0.lv = 2;
    return L0;
  };
  // items a save starts with (plus whatever the character already wears)
  G.fixWardrobe = function (s) {
    s.wardrobe = s.wardrobe || [];
    const look = s.player.look;
    for (const slot of G.WEAR_SLOTS) { const w = G.WEAR[slot][look[slot]]; if (w && w.price && !s.wardrobe.includes(w.id)) s.wardrobe.push(w.id); }
  };

  // ---------------------------------------------------------------- sprite
  const SHAPES = [
    { s: 5, w: 4, h: 4 }, // slim
    { s: 6, w: 5, h: 5 }, // average
    { s: 5, w: 4, h: 6, chest: 1 }, // curvy
    { s: 7, w: 6, h: 6 }, // broad
    { s: 6, w: 7, h: 6, belly: 1 }, // round
    { s: 7, w: 5, h: 5 }, // athletic
  ];
  SP.personLayout = function (look) {
    const legLen = [5, 7, 9][look.height ?? 1];
    const hipY = 40 - legLen, tTop = hipY - 9, hTop = tTop - 15;
    return { legLen, hipY, tTop, hTop };
  };
  const INK = '#2b1e2e';

  // ---------------------------------------------------------------- shaded pixel-art finish
  // The body is drawn in flat colours, then this pass gives it the look of hand-shaded pixel art:
  // light from the top left, darker right and lower edges, a dark line where two big areas meet
  // (hair over forehead, shirt over trousers), strands in the hair and coloured outlines that are a
  // deep shade of whatever they wrap, instead of one flat ink colour.
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function stylize(cv, look) {
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    const img = ctx.getImageData(0, 0, W, H), d = img.data, src = new Uint8ClampedArray(d);
    const OUTC = rgb('#1b1130'), INKC = rgb(INK);
    const isOut = (i) => src[i + 3] >= 228 && src[i + 3] <= 242; // make() draws outlines at alpha 235
    const out = new Uint8Array(W * H), op = new Uint8Array(W * H), K = new Int32Array(W * H);
    for (let p = 0; p < W * H; p++) { const i = p * 4; if (isOut(i)) out[p] = 1; else if (src[i + 3] > 120) { op[p] = 1; K[p] = (src[i] << 16) | (src[i + 1] << 8) | src[i + 2]; } }
    const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && op[y * W + x];
    const count = new Map();
    for (let p = 0; p < W * H; p++) if (op[p]) count.set(K[p], (count.get(K[p]) || 0) + 1);
    const hairBase = G.LOOK.hair[look.hair], skinBase = G.LOOK.skin[look.skin];
    const keyOf = (h) => { const c = rgb(h); return (c[0] << 16) | (c[1] << 8) | c[2]; };
    const hairSet = new Set([hairBase, L(hairBase, -0.25), L(hairBase, 0.28)].map(keyOf));
    const skinKey = keyOf(skinBase);
    const inkKey = (INKC[0] << 16) | (INKC[1] << 8) | INKC[2];
    const dist = (a, b) => Math.abs((a >> 16) - (b >> 16)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255));
    const similar = (a, b) => a === b || dist(a, b) < 40;
    // horizontal and vertical runs of similar colour, so each area gets lit on its top-left and shaded bottom-right
    const runX = new Int16Array(W * H), lenX = new Int16Array(W * H), runY = new Int16Array(W * H), lenY = new Int16Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W;) {
      const p = y * W + x; if (!op[p]) { x++; continue; }
      let e = x; while (e + 1 < W && op[p + e + 1 - x] && similar(K[p + e + 1 - x], K[p])) e++;
      for (let k = x; k <= e; k++) { runX[y * W + k] = k - x; lenX[y * W + k] = e - x + 1; }
      x = e + 1;
    }
    for (let x = 0; x < W; x++) for (let y = 0; y < H;) {
      const p = y * W + x; if (!op[p]) { y++; continue; }
      let e = y; while (e + 1 < H && op[(e + 1) * W + x] && similar(K[(e + 1) * W + x], K[p])) e++;
      for (let k = y; k <= e; k++) { runY[k * W + x] = k - y; lenY[k * W + x] = e - y + 1; }
      y = e + 1;
    }
    const tone = (i, amt) => {
      if (amt > 0) { d[i] += (255 - d[i]) * amt; d[i + 1] += (250 - d[i + 1]) * amt; d[i + 2] += (225 - d[i + 2]) * amt; } // warm light
      else { const k = -amt; d[i] += (74 - d[i]) * k; d[i + 1] += (22 - d[i + 1]) * k; d[i + 2] += (44 - d[i + 2]) * k; } // warm maroon shade
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = y * W + x, i = p * 4;
      if (!op[p]) continue;
      const k = K[p];
      if (k === inkKey || (count.get(k) || 0) < 4) continue; // eyes, mouths and tiny details stay crisp
      const hairPx = hairSet.has(k), skinPx = k === skinKey;
      let amt = 0;
      const lx = lenX[p], rx = runX[p], ly = lenY[p], ry = runY[p];
      if (lx >= 4) { if (rx === 0) amt += 0.14; else if (rx === lx - 1) amt -= 0.32; else if (rx === lx - 2 && lx >= 7) amt -= 0.16; }
      if (ly >= 4) { if (ry === 0) amt += 0.1; else if (ry === ly - 1) amt -= 0.16; }
      // a dark seam under a different large area (hair over the forehead, a top over trousers)
      const up = solid(x, y - 1) ? K[p - W] : -1;
      if (up >= 0 && !similar(up, k) && dist(up, k) > 70 && (count.get(up) || 0) > 10 && (count.get(k) || 0) > 10 && up !== inkKey) amt -= skinPx ? 0.22 : 0.3;
      if (hairPx) {
        // clumps that curve outward from the parting, each with a dark gap and a light streak
        const cx = x - W / 2, lean = cx < 0 ? -1 : 1;
        const band = ((Math.round(x + lean * (y / 3)) % 4) + 4) % 4;
        if (ry > 1 && band === 0) amt -= 0.28;
        else if (band === 2 && ry >= 1 && ry < 4) amt += 0.22;
        if (ry === ly - 1 && ly > 2) amt -= 0.1; // tips sit in shadow
      }
      if (amt) tone(i, Math.max(-0.5, Math.min(0.32, amt)));
    }
    // coloured outline: a deep shade of whatever it wraps
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = y * W + x, i = p * 4;
      if (!out[p]) continue;
      let best = -1, bn = 0;
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) if (solid(x + dx, y + dy)) { const q = (y + dy) * W + x + dx; const n = count.get(K[q]) || 0; if (n > bn) { bn = n; best = q * 4; } }
      if (best < 0) continue;
      const f = 0.84;
      d[i] = src[best] * (1 - f) + 30 * f; d[i + 1] = src[best + 1] * (1 - f) + 12 * f; d[i + 2] = src[best + 2] * (1 - f) + 18 * f; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  SP.person = function (lookIn, dir, frame) {
    const sp = personRaw(lookIn, dir, frame);
    if (!sp._styled) { sp._styled = true; try { stylize(sp.cv, lookIn.lv === 2 ? lookIn : G.fixLook(lookIn)); } catch (e) { console.warn(e); } }
    return sp;
  };

  // 26x44 soft chibi. dir: down/up/left/right, frame: 0 idle, 1-4 a walk cycle
  // (1 and 3: feet planted wide apart, 2 and 4: passing, body up a pixel and the swinging foot lifted)
  const personRaw = function (lookIn, dir, frame) {
    const look = lookIn.lv === 2 ? lookIn : G.fixLook(lookIn);
    const key = `p2-${JSON.stringify(look)}-${dir}-${frame}`;
    return make(key, 26, 44, (c) => {
      if (dir === 'left') { c.translate(26, 0); c.scale(-1, 1); dir = 'right'; }
      const side = dir === 'right', back = dir === 'up', front = dir === 'down';
      const walk = frame >= 1 && frame <= 4, ph = walk ? ((frame - 1) / 4) * Math.PI * 2 : 0;
      const stride = walk ? Math.round(2 * Math.cos(ph)) : 0, swing = walk ? Math.round(Math.sin(ph) * 2) : 0; // +-2
      const bob = walk && (frame === 2 || frame === 4) ? 1 : 0;
      if (bob) c.translate(0, -bob); // the whole body rises; the planted foot is stretched back down to the floor
      const LK = G.LOOK, W = G.WEAR;
      const { hipY, tTop, hTop } = SP.personLayout(look);
      const sh = SHAPES[look.body] || SHAPES[1];
      const gender = look.gender;
      const skin = LK.skin[look.skin], skinD = L(skin, -0.14), skinL = L(skin, 0.18);
      const hair = LK.hair[look.hair], hairD = L(hair, -0.25), hairL = L(hair, 0.28);
      const eyeC = LK.eyes[look.eyes];
      const top = CLOTH[look.topCol], top2 = CLOTH[look.topCol2], bot = CLOTH[look.bottomCol], shoe = CLOTH[look.shoes];
      const hc = CLOTH[look.hatCol], ac = CLOTH[look.accCol];
      const T = W.top[look.top], B = W.bottom[look.bottom], S = W.shoe[look.shoe], HT = W.hat[look.hat], AC = W.acc[look.acc];
      const tc = T.cut, bc = B.cut, scut = S.cut, hat = HT.cut, acc = AC.cut;
      const hs = LK.hairStyle[look.hairStyle], es = LK.eyeStyle[look.eyeStyle], fc = LK.face[look.face], fh = LK.facial[look.facial];

      // SQ: the head, hair and hats are drawn one pixel narrower on each side, so heads sit in proportion
      // with the body (the old chibi heads were much wider than the shoulders)
      let SQ = false;
      const HK = 0.8; // heads are 80% as wide as they are drawn, so they read narrow and tall, not round
      const sq = (x) => (x <= 12 ? Math.round(12 - (12 - x) * HK) : Math.round(13 + (x - 13) * HK));
      const px = (x, y, col) => { if (!col) return; if (SQ) x = sq(x); c.fillStyle = col; c.fillRect(x, y, 1, 1); };
      const R = (x, y, w, h, col) => {
        if (!col || w <= 0 || h <= 0) return;
        if (SQ) { const a = sq(x), b = sq(x + w - 1); x = Math.min(a, b); w = Math.abs(b - a) + 1; }
        c.fillStyle = col; c.fillRect(x, y, w, h);
      };
      const span = (y, x0, x1, col) => { for (let x = x0; x <= x1; x++) px(x, y, typeof col === 'function' ? col(x, y) : col); };
      // rounded blob (superellipse); n < 2 is pointy, 2 is an ellipse, higher is squarer
      const blob = (cx, cy, rx, ry, col, n, y0, y1) => {
        n = n || 2.4;
        for (let y = Math.ceil(cy - ry); y < cy + ry; y++) {
          if (y0 != null && (y < y0 || y > y1)) continue;
          const t = Math.abs((y + 0.5 - cy) / ry);
          if (t >= 1) continue;
          const hw = rx * Math.pow(1 - Math.pow(t, n), 1 / n);
          const a = Math.round(cx - hw), b = Math.round(cx + hw) - 1;
          if (b >= a) span(y, a, b, col);
        }
      };
      const CX = 12.5; // centre line between columns 12 and 13

      // ---- fabric patterns
      const patTop = (base, alt, x, y) => {
        switch (T.pat) {
          case 'striped': return (y - tTop) % 3 === 1 ? alt : base;
          case 'two-tone': return y >= tTop + 5 ? alt : base;
          case 'spotty': return (x * 3 + y * 5) % 7 === 0 ? alt : base;
          case 'checked': return ((x >> 1) + (y >> 1)) & 1 ? MIX(base, alt, 0.55) : base;
        }
        return base;
      };
      const botAlt = B.pat === 'side stripe' ? '#f4f4f8' : B.pat === 'tartan' ? L(bot, 0.35) : B.pat === 'patched' ? MIX(bot, '#ffd166', 0.6) : L(bot, 0.32);
      const patBot = (x, y) => {
        switch (B.pat) {
          case 'side stripe': return x === 12 - legW || x === 13 + legW || (side && x === 12) ? botAlt : bot;
          case 'tartan': return (x % 3 === 0) !== ((y - hipY) % 3 === 0) ? botAlt : bot;
          case 'patched': return (y === hipY + 2 || y === hipY + 3) && (x === 9 || x === 10 || x === 16) ? botAlt : bot;
          case 'two-tone': return x < 13 ? bot : botAlt;
          case 'spotty': return (x * 3 + y * 5) % 7 === 0 ? botAlt : bot;
        }
        return bot;
      };

      // ---- torso half-widths row by row
      const hwAt = (i) => {
        let v = i === 0 ? sh.s - 1 : i < 4 ? sh.s : i < 6 ? (sh.s + sh.w) / 2 : i < 8 ? sh.w : sh.h;
        if (i === 7 && sh.h > sh.w) v = (sh.w + sh.h) / 2;
        if (sh.chest && i >= 2 && i <= 3) v += 0.5;
        if (sh.belly && i >= 4 && i <= 7) v = sh.w;
        return Math.round(v);
      };
      const legW = Math.max(3, Math.min(5, sh.h - 1));
      const dressy = tc === 'dress';
      const skirtCut = !dressy && tc !== 'overalls' && tc !== 'lab coat' ? bc : null;
      const isSkirt = skirtCut === 'skirt' || skirtCut === 'long skirt' || skirtCut === 'pleated skirt';

      // ---------------- things behind the body
      if (acc === 'cape' && !back) { R(13 - sh.s - 1, tTop + 1, sh.s * 2 + 2, hipY - tTop + 4, L(ac, -0.25)); }
      if (acc === 'backpack' && !back) { if (side) R(4, tTop + 1, 4, 7, ac); else { R(13 - sh.s - 1, tTop + 1, 1, 6, L(ac, -0.3)); R(12 + sh.s + 1, tTop + 1, 1, 6, L(ac, -0.3)); } }
      SQ = true;
      if (!back && (hs === 'long' || hs === 'curly')) blob(CX + (side ? -2 : 0), hTop + 12, side ? 7 : 9, 9, hairD, 2.2, hTop + 8, tTop + 6);
      if (hs === 'afro' && !back) blob(CX + (side ? -1 : 0), hTop + 7, 11, 8.5, hair, 2.1);
      if (hs === 'pigtails' && !back) { const pg = (x) => { blob(x, hTop + 11, 2.5, 4.5, hair, 2); px(Math.round(x) - 1, hTop + 8, hairL); }; if (side) pg(5); else { pg(3.5); pg(21.5); } R(side ? 4 : 2, hTop + 6, side ? 3 : 3, 1, top2); if (!side) R(21, hTop + 6, 3, 1, top2); }
      if (hs === 'ponytail' && side) { blob(4.5, hTop + 9, 2.5, 6, hair, 2); px(4, hTop + 4, '#ff7b9c'); px(5, hTop + 4, '#ff7b9c'); }

      SQ = false;

      // ---------------- legs & shoes
      const lift = (k) => (front || back ? Math.max(0, k * swing) : 0);
      const legCol = (x, y) => {
        if (tc === 'overalls') return y < hipY + 4 || (bc !== 'shorts') ? patTop(top, top2, x, y) : skin;
        if (isSkirt || dressy) return skin;
        if (bc === 'shorts' && y >= hipY + 3) return skin;
        if (bc === 'leggings') return L(patBot(x, y), -0.12);
        if (bc === 'joggers' && y === 39) return L(bot, -0.2);
        if (bc === 'jeans' && (x === 12 - legW + 1 || x === 13 + legW - 2) && !side) return MIX(patBot(x, y), '#ffffff', 0.25);
        if (bc === 'cargo pants' && (y === hipY + 3 || y === hipY + 4) && (x === 12 - legW || x === 13 + legW)) return L(bot, -0.22);
        return patBot(x, y);
      };
      const shoeTall = { boots: 2, wellies: 3, 'high-tops': 1, platforms: 0 }[scut] || 0;
      const drawShoe = (x0, w, y0, toeRight) => {
        const sAlt = S.pat === 'two-tone' ? L(shoe, 0.4) : S.pat === 'racing stripe' ? '#e63946' : S.pat === 'glitter' ? '#fff3c4' : '#f4f4f8';
        const shoeCol = (x, y) => {
          if (S.pat === 'two-tone' && (toeRight ? x >= x0 + w - 2 : x < x0 + 2 || x >= x0 + w - 1)) return sAlt;
          if (S.pat === 'racing stripe' && y === y0 + 1) return sAlt;
          if (S.pat === 'spotty' && (x + y) % 3 === 0) return L(shoe, 0.45);
          if (S.pat === 'glitter' && (x * 7 + y * 3) % 5 === 0) return sAlt;
          return shoe;
        };
        if (scut === 'sandals') { R(x0, y0 + 1, w, 2, skin); R(x0, y0 + 1, w, 1, shoe); R(x0, y0 + 3 - 1, w, 1, L(shoe, -0.25)); return; }
        const top = y0 - shoeTall;
        for (let y = top; y <= y0 + 2; y++) for (let x = x0; x < x0 + w; x++) {
          const corner = y === top && (x === x0 || x === x0 + w - 1) && scut !== 'wellies';
          if (!corner) px(x, y, shoeCol(x, y));
        }
        const sole = scut === 'platforms' ? 2 : 1;
        R(x0, y0 + 3 - sole, w, sole, S.pat === 'white sole' || scut === 'trainers' || scut === 'high-tops' ? '#f4f4f8' : L(shoe, -0.3));
        if (scut === 'slippers') { R(x0 - 1, y0 + 1, w + 2, 2, L(shoe, 0.3)); px(x0 + (w >> 1), y0, '#f4f4f8'); }
        if (scut === 'heels') { px(toeRight ? x0 : x0 + w - 1, y0 + 2, 'rgba(0,0,0,0)'); c.clearRect(toeRight ? x0 + 1 : x0 + w - 2, y0 + 2, 1, 1); }
        if (scut === 'wellies') R(x0, top + 1, w, 1, L(shoe, 0.35));
        if (scut === 'high-tops') px(toeRight ? x0 + w - 1 : x0 + 1, y0 + 1, '#f4f4f8');
        if (scut === 'loafers') px(x0 + (w >> 1), y0 + 1, '#ffd166');
        R(x0, top, w, 1, L(shoeCol(x0, top), 0.2));
      };
      if (side) {
        // far leg and near leg, opposite strides; the one swinging forward is lifted off the floor
        const sd = Math.sign(stride) * 3; // side-on the stride is wider so the feet clearly part
        const gp = sd < 0 ? 1 : 0; // toes point forward, so leave a gap when the near foot is behind
        const legs = [[10 - sd + gp, true, frame === 2 ? 2 : 0], [11 + sd - gp, false, frame === 4 ? 2 : 0]];
        for (const [lx, behind, up] of legs) {
          const bottom = 39 + bob - up;
          for (let y = hipY; y <= bottom; y++) {
            // a slight knee bend on the lifted leg
            const kx = up && y > hipY + 2 ? lx + (behind ? 1 : 1) : lx;
            for (let x = kx; x < kx + 4; x++) { const col = legCol(x, y); px(x, y, behind ? L(col, -0.12) : col); }
          }
          drawShoe(lx + (up ? 1 : 0), 6, 40 + bob - up, true);
        }
      } else {
        const l0 = 12 - legW, r0 = 14;
        for (const [x0, k] of [[l0, 1], [r0, -1]]) {
          const up = lift(k);
          for (let y = hipY; y <= 39 + bob - up; y++) for (let x = x0; x < x0 + legW; x++) px(x, y, up && y > 39 + bob - up - 2 ? L(legCol(x, y), -0.1) : legCol(x, y));
          drawShoe(x0 - (legW < 5 ? (k > 0 ? 1 : 0) : 0), legW + (legW < 5 ? 1 : 0), 40 + bob - up, false);
        }
      }

      // ---------------- skirts & long garments over the legs
      const flare = (col, rows, extra) => {
        for (let r = 0; r < rows; r++) {
          const y = hipY - 1 + r;
          if (y > 41) break;
          const hw = (side ? Math.max(4, Math.round(sh.h * 0.8)) : sh.h) + 1 + Math.min(extra, Math.floor(r / 2));
          span(y, Math.round(CX - hw), Math.round(CX + hw) - 1, (x) => (r === rows - 1 ? L(typeof col === 'function' ? col(x, y) : col, -0.25) : typeof col === 'function' ? col(x, y) : col));
        }
      };
      const torsoCol = (x, y) => patTop(top, top2, x, y);
      if (dressy) flare(torsoCol, Math.min(6, 41 - hipY - 3), 1);
      else if (isSkirt) {
        flare((x, y) => (skirtCut === 'pleated skirt' && x % 2 ? L(patBot(x, y), -0.15) : patBot(x, y)), skirtCut === 'long skirt' ? 40 - hipY : 5, skirtCut === 'long skirt' ? 1 : 1);
      }

      // ---------------- arms (drawn before the torso when seen from the side)
      const longSleeve = ['shirt & tie', 'hoodie', 'sweater', 'cardigan', 'jacket', 'puffer coat', 'lab coat'].includes(tc);
      const noSleeve = tc === 'tank top';
      const sleeveCol = tc === 'overalls' ? top2 : tc === 'lab coat' ? '#f4f4f8' : tc === 'cardigan' || tc === 'jacket' ? top : top;
      const arm = (x, y) => {
        for (let r = 0; r < 8; r++) {
          let col = r >= 6 ? skin : noSleeve ? skin : longSleeve || r < 3 ? (r === 5 && tc === 'sweater' ? L(sleeveCol, -0.25) : L(sleeveCol, -0.08)) : skin;
          if (tc === 'puffer coat' && r < 6 && r % 2 === 1) col = L(sleeveCol, -0.2);
          for (let k = 0; k < 3; k++) { if ((r === 0 || r === 7) && k !== 1 && r === 7) continue; px(x + k, y + r, r === 0 && k === 0 ? L(col, -0.1) : col); }
        }
        if (acc === 'watch') { R(x, y + 5, 3, 1, ac); }
      };
      if (side) arm(10 - Math.sign(stride) * 2, tTop + 1 + (stride ? 0 : -bob * 0));

      // ---------------- torso
      const coat = tc === 'lab coat' ? '#f4f4f8' : null;
      for (let i = 0; i < 9; i++) {
        const y = tTop + i;
        let hw = hwAt(i);
        if (tc === 'puffer coat') hw += 1;
        if (side) {
          const half = Math.max(3, Math.round(hw * 0.72));
          const front = Math.round(CX + half) - 1 + (sh.belly && i >= 4 && i <= 7 ? 1 : 0) + (sh.chest && i >= 2 && i <= 3 ? 1 : 0);
          span(y, Math.round(CX - half), front, (x) => {
            if (coat) return coat;
            if (tc === 'overalls') return i >= 4 ? top : top2;
            if (tc === 'tank top' && i === 0) return skin;
            let col = torsoCol(x, y);
            if (tc === 'puffer coat' && i % 2 === 1) col = L(col, -0.18);
            if (tc === 'sweater' && i === 8) col = L(col, -0.22);
            return x === Math.round(CX - half) ? L(col, -0.12) : col;
          });
        } else {
          const a = Math.round(CX - hw), b = Math.round(CX + hw) - 1;
          span(y, a, b, (x) => {
            let col = torsoCol(x, y);
            const mid = x === 12 || x === 13, inner = x >= 11 && x <= 14;
            if (coat) col = inner && !back ? torsoCol(x, y) : coat;
            if (tc === 'overalls') col = i >= 3 || (!back && (x === a + 1 || x === b - 1)) ? top : top2;
            if (tc === 'tank top' && i === 0 && !(x === a + 1 || x === b - 1)) col = skin;
            if (tc === 'puffer coat' && i % 2 === 1) col = L(col, -0.18);
            if ((tc === 'sweater' || tc === 'hoodie') && i === 8) col = L(col, -0.22);
            if (!back) {
              if (tc === 't-shirt' && i === 0 && mid) col = skin;
              if (tc === 'polo' && i <= 1 && (x === 11 || x === 14 || (i === 0 && mid))) col = top2;
              if (tc === 'shirt & tie' && mid) col = i === 0 ? top2 : i < 7 ? L(top2, -0.15) : col;
              if (tc === 'cardigan' && inner) col = x === 11 || x === 14 ? L(top, 0.25) : top2;
              if (tc === 'jacket' && inner) col = mid ? top2 : i < 4 ? L(top, 0.3) : L(top, -0.1);
              if (tc === 'hoodie' && i >= 5 && i <= 7 && x >= 10 && x <= 15) col = L(col, -0.15);
              if (tc === 'hoodie' && i >= 1 && i <= 3 && (x === 11 || x === 14)) col = top2;
            }
            if (x === a || x === b) col = L(col, -0.12);
            if (i === 0) col = L(col, 0.15);
            return col;
          });
          if (!back && tc === 'overalls') { px(a + 1, tTop + 3, '#ffd166'); px(b - 1, tTop + 3, '#ffd166'); }
          if (!back && T.pat === 'star' && !['cardigan', 'jacket', 'lab coat', 'overalls', 'shirt & tie'].includes(tc)) { const sx = 12, sy = tTop + 3; px(sx, sy, top2); px(sx + 1, sy, top2); px(sx, sy + 1, top2); px(sx + 1, sy + 1, top2); px(sx - 1, sy, top2); px(sx + 2, sy, top2); px(sx, sy - 1, top2); px(sx + 1, sy + 2, top2); }
          if (tc === 'shirt & tie' && !back) { px(12, tTop + 7, L(top2, -0.15)); px(13, tTop + 7, L(top2, -0.15)); }
        }
        // waistband of trousers / skirts peeking under short tops
        if (i === 8 && !dressy && !coat && tc !== 'overalls' && tc !== 'puffer coat' && !side) span(y, Math.round(CX - hwAt(8)), Math.round(CX + hwAt(8)) - 1, L(bot, -0.1));
      }
      if (coat) { // long coat tails
        const hw = (side ? 4 : sh.h) + 1;
        for (let r = 0; r < 4; r++) { const y = hipY + r; span(y, Math.round(CX - hw), Math.round(CX + hw) - 1, (x) => (!back && !side && x >= 12 && x <= 13 ? 'rgba(0,0,0,0)' : r === 3 ? '#d8d8e2' : '#f4f4f8')); }
        if (!side && !back) { c.clearRect(12, hipY, 2, 4); for (let y = hipY; y < hipY + 4; y++) { px(12, y, legCol(12, y)); px(13, y, legCol(13, y)); } }
      }
      if (tc === 'puffer coat') span(hipY, Math.round(CX - sh.h - 2), Math.round(CX + sh.h + 1), L(top, -0.2));
      if (tc === 'hoodie' && back) { blob(CX, tTop + 1, 5, 3, L(top, -0.15), 2); }
      if (tc === 'hoodie' && side) { blob(CX - 3, tTop + 1, 3, 2.5, L(top, -0.15), 2); }
      if (acc === 'backpack' && back) { R(Math.round(CX - 5), tTop + 1, 10, 8, ac); R(Math.round(CX - 5), tTop + 1, 10, 1, L(ac, 0.3)); R(Math.round(CX - 3), tTop + 5, 6, 3, L(ac, -0.2)); }
      if (acc === 'backpack' && side) { R(4, tTop + 1, 4, 8, ac); R(4, tTop + 1, 4, 1, L(ac, 0.3)); }
      if (acc === 'cape' && back) { for (let r = 0; r < hipY - tTop + 4; r++) span(tTop + 1 + r, Math.round(CX - sh.s - 1 - (r >> 2)), Math.round(CX + sh.s + (r >> 2)), r === hipY - tTop + 3 ? L(ac, -0.3) : ac); }
      if (acc === 'necklace' && !back) { if (side) px(15, tTop + 1, '#ffd166'); else { px(10, tTop + 1, '#ffd166'); px(15, tTop + 1, '#ffd166'); span(tTop + 2, 11, 14, '#ffd166'); px(12, tTop + 3, ac); px(13, tTop + 3, ac); } }

      // front arms
      if (!side) { const a = front || back ? Math.sign(swing) : 0; arm(Math.round(CX - hwAt(2)) - 3, tTop + 1 - a); arm(Math.round(CX + hwAt(2)), tTop + 1 + a); }

      // ---------------- head
      SQ = true;
      const jawN = gender === 1 ? 2.6 : gender === 0 ? 1.7 : 2.1;
      blob(CX, hTop + 8, 8, 8, skin, 3.4, hTop, hTop + 7);
      blob(CX, hTop + 7.5, 8, 8, skin, jawN, hTop + 8, hTop + 15);
      span(hTop + 15, 8, 17, skinD); // soft chin shadow
      if (side) { blob(CX, hTop + 8, 8, 8, skin, 2.9, hTop, hTop + 7); }
      // ears
      if (!back) { if (side) { px(9, hTop + 9, skinD); px(9, hTop + 10, skinD); } }

      // ---------------- hair
      const hatOn = hat !== 'none';
      const hatHides = hatOn && !['headband', 'flower crown', 'cat ears', 'bunny ears'].includes(hat);
      const cap = (rows, col) => blob(CX, hTop + 7.5, 8.8, 8.6, col || hair, 2.7, hTop - 1, hTop - 1 + rows);
      if (hs === 'bald') { if (!hatOn) { px(9, hTop + 2, skinL); px(10, hTop + 1, skinL); } }
      else if (back) {
        if (hs === 'afro') blob(CX, hTop + 7, 11, 8.5, hair, 2.1);
        else if (hs === 'mohawk') { cap(12, hairD); if (!hatHides) R(11, hTop - 4, 3, 9, hair); }
        else {
          blob(CX, hTop + 7.5, 8.8, 8.6, hair, 2.7, hTop - 1, hTop + 13);
          blob(CX, hTop + 4, 6, 4, hairL, 2.2, hTop, hTop + 1);
          if (hs === 'long' || hs === 'curly') blob(CX, hTop + 14, 8.5, 9, hair, 2.4, hTop + 12, tTop + 6);
          if (hs === 'bob') span(hTop + 13, 4, 21, hairD);
          if (hs === 'ponytail') { R(11, hTop + 10, 3, 10, hair); R(11, hTop + 9, 3, 1, '#ff7b9c'); }
          if (hs === 'pigtails') { blob(3.5, hTop + 11, 2.5, 4.5, hair, 2); blob(21.5, hTop + 11, 2.5, 4.5, hair, 2); }
          if (hs === 'bun' && !hatHides) blob(CX, hTop - 1, 3.5, 3, hair, 2);
          if (hs === 'spiky' && !hatHides) for (const x of [6, 10, 14, 18]) { R(x, hTop - 2, 2, 2, hair); px(x, hTop - 3, hair); }
        }
      } else if (hs === 'afro') {
        blob(CX, hTop + 3, 10, 5, hair, 2.2, hTop - 3, hTop + 5);
        blob(CX - 2, hTop + 1, 4, 2, hairL, 2, hTop - 2, hTop);
      } else if (hs === 'mohawk') {
        cap(4, hairD);
        if (!hatHides) { R(side ? 10 : 11, hTop - 4, side ? 6 : 3, 7, hair); R(side ? 10 : 11, hTop - 4, side ? 6 : 1, 1, hairL); }
      } else {
        // the hair cap and fringe
        cap(6);
        if (side) {
          blob(CX - 3.5, hTop + 7, 6, 7.5, hair, 2.6, hTop + 5, hTop + 12); // back of the head
          R(16, hTop + 5, 4, 2, hair); // fringe tip
        } else if (hs === 'side swept') {
          for (let k = 0; k < 4; k++) span(hTop + 5 + k, 5, 14 - k * 2, hair);
          R(18, hTop + 5, 3, 3, hair);
        } else {
          span(hTop + 5, 5, 20, hair);
          // pointed clumps hanging over the forehead
          R(5, hTop + 6, 4, 1, hair); R(10, hTop + 6, 3, 1, hair); R(15, hTop + 6, 3, 1, hair); R(19, hTop + 6, 2, 1, hair);
          px(6, hTop + 7, hair); px(11, hTop + 7, hair); px(16, hTop + 7, hair); px(20, hTop + 7, hair);
        }
        blob(CX - 2, hTop + 2, 4, 2, hairL, 2, hTop, hTop + 1); // shine
        const lock = (x, y0, y1, w) => { for (let y = y0; y <= y1; y++) span(y, x, x + w - 1, y === y1 ? hairD : hair); };
        if (!side) {
          if (hs === 'short' || hs === 'spiky' || hs === 'bun' || hs === 'ponytail' || hs === 'pigtails' || hs === 'side swept') { lock(4, hTop + 5, hTop + 10, 2); lock(20, hTop + 5, hTop + 10, 2); }
          if (hs === 'long') { lock(3, hTop + 5, tTop + 6, 3); lock(20, hTop + 5, tTop + 6, 3); }
          if (hs === 'curly') { for (let y = hTop + 5; y <= tTop + 4; y++) { span(y, 3 - (y & 1), 5, hair); span(y, 20, 22 + (y & 1), hair); } }
          if (hs === 'bob') { lock(3, hTop + 5, hTop + 13, 3); lock(20, hTop + 5, hTop + 13, 3); }
          if (hs === 'ponytail') { blob(22, hTop + 9, 2, 6, hair, 2); px(21, hTop + 4, '#ff7b9c'); px(22, hTop + 4, '#ff7b9c'); }
        } else {
          if (hs === 'long' || hs === 'curly') lock(6, hTop + 8, tTop + 6, 5);
          if (hs === 'bob') lock(6, hTop + 8, hTop + 13, 6);
          if (hs === 'pigtails') { /* drawn behind */ }
        }
        if (hs === 'bun' && !hatHides) { blob(CX + (side ? -3 : 0), hTop - 1, 3.5, 3, hair, 2); px(Math.round(CX + (side ? -4 : -1)), hTop - 3, hairL); }
        if (hs === 'spiky' && !hatHides) for (const x of side ? [6, 9, 12, 15] : [5, 9, 13, 17]) { R(x, hTop - 2, 3, 2, hair); px(x + 1, hTop - 3, hair); }
      }

      // ---------------- face
      if (!back) {
        const ey = hTop + 8;
        const brow = gender === 1 ? 3 : 2;
        // faces in a classic farm-sim pixel style: thick brows, two-pixel eyes (white and iris),
        // a shaded nose, a small mouth and ears at the sides
        const eyeD = L(eyeC, -0.45), lidC = MIX(INK, hairD, 0.35), noseC = L(skin, -0.2), mouthC = MIX(L(skin, -0.42), '#a0384e', 0.45);
        const eye = (xw, xi, style, lash) => { // xw: white column, xi: iris column
          if (style === 'happy') { px(xw, ey + 1, INK); px(xi, ey + 1, INK); px(Math.min(xw, xi) - 0, ey + 2, skinD); return; }
          if (style === 'sleepy') { px(xw, ey + 2, INK); px(xi, ey + 2, INK); px(xi, ey + 1, skinD); px(xw, ey + 1, skinD); return; }
          px(xw, ey + 1, lidC); px(xi, ey + 1, lidC);
          px(xw, ey + 2, '#ffffff'); px(xw, ey + 3, '#e8e4f0');
          px(xi, ey + 2, eyeD); px(xi, ey + 3, eyeC);
          if (style === 'sparkle') px(xw, ey + 2, '#fff7b0');
          if (lash) px(lash, ey + 1, INK);
        };
        const freckC = L(skin, -0.32);
        const freck = fc === 'freckles' || fc === 'both';
        const blushC = MIX(skin, '#ff7d96', 0.45), blush = fc === 'blush' || fc === 'both';
        if (side) {
          span(ey - 1, 16, 15 + brow, hairD);
          if (es === 'happy' || es === 'sleepy') { px(17, ey + 2, INK); px(18, ey + 2, INK); }
          else { px(17, ey + 1, lidC); px(18, ey + 1, lidC); px(18, ey + 2, '#ffffff'); px(18, ey + 3, '#e8e4f0'); px(17, ey + 2, eyeD); px(17, ey + 3, eyeC); if (gender === 0) px(19, ey + 1, INK); }
          px(20, ey + 4, noseC); // nose shadow
          px(10, ey + 1, skinD); px(10, ey + 2, skinD); px(11, ey + 2, L(skin, -0.3)); // ear
          if (blush) R(17, ey + 4, 2, 1, blushC);
          if (freck) { px(16, ey + 4, freckC); px(18, ey + 4, freckC); }
          if (fh === 'beard') { blob(16, hTop + 13, 5, 3.5, hair, 2.2); }
          if (fh === 'stubble') for (let k = 0; k < 4; k++) px(14 + k * 2, hTop + 13 + (k & 1), L(skin, -0.28));
          if (fh === 'moustache' || fh === 'beard') R(19, ey + 5, 3, 1, hairD); else px(19, ey + 6, mouthC);
        } else {
          // brows sit right on top of the eyes
          span(ey - 1, 6, 5 + brow, hairD); span(ey - 1, 20 - brow, 19, hairD);
          eye(7, 8, es === 'wink' ? 'round' : es, gender === 0 ? 6 : 0);
          eye(18, 17, es === 'wink' ? 'happy' : es, gender === 0 ? 19 : 0);
          // ears
          for (const ex of [3, 22]) { px(ex, ey + 1, skin); px(ex, ey + 2, skinD); px(ex, ey + 3, skinD); }
          // nose: a little shadow down the right side
          px(14, ey + 3, noseC); px(14, ey + 4, noseC); px(13, ey + 5, L(skin, -0.12));
          if (!blush) { px(6, ey + 5, MIX(skin, '#ff7d96', 0.22)); px(19, ey + 5, MIX(skin, '#ff7d96', 0.22)); }
          if (blush) { R(5, ey + 5, 2, 1, blushC); R(19, ey + 5, 2, 1, blushC); }
          if (freck) { px(6, ey + 4, freckC); px(8, ey + 4, freckC); px(17, ey + 4, freckC); px(19, ey + 4, freckC); }
          if (fh === 'beard') { blob(CX, hTop + 13.5, 6.5, 3, hair, 2.2); R(4, ey + 1, 2, 5, hair); R(20, ey + 1, 2, 5, hair); }
          if (fh === 'stubble') for (let k = 0; k < 6; k++) px(8 + k * 2, hTop + 13 + (k & 1), L(skin, -0.28));
          if (fh === 'moustache' || fh === 'beard') { R(9, ey + 5, 7, 1, hairD); px(9, ey + 6, hairD); px(15, ey + 6, hairD); }
          else R(10, ey + 6, 5, 1, mouthC);
        }
        // glasses & face accessories
        const fr = AC.pat === 'two-tone' ? L(ac, -0.3) : ac;
        if (acc === 'glasses' || acc === 'round glasses' || acc === 'sunglasses' || acc === 'star shades') {
          const lens = acc === 'sunglasses' ? '#2b2236' : acc === 'star shades' ? L(ac, 0.25) : null;
          if (side) { span(ey - 1, 14, 19, fr); if (lens) R(15, ey, 4, 2, lens); px(19, ey, fr); px(19, ey + 1, fr); }
          else {
            const ring = (x) => {
              if (acc === 'round glasses') { span(ey - 1, x + 1, x + 3, fr); span(ey + 3, x + 1, x + 3, fr); R(x, ey, 1, 3, fr); R(x + 4, ey, 1, 3, fr); }
              else if (acc === 'star shades') { R(x, ey - 1, 5, 4, fr); px(x, ey - 1, 'rgba(0,0,0,0)'); px(x + 2, ey - 2, fr); R(x + 1, ey, 3, 2, lens); }
              else { span(ey - 1, x, x + 4, fr); span(ey + 3, x, x + 4, fr); R(x, ey, 1, 3, fr); R(x + 4, ey, 1, 3, fr); if (lens) R(x + 1, ey, 3, 3, lens); if (lens) px(x + 1, ey, '#8fd3ff'); }
            };
            ring(6); ring(15); R(11, ey, 4, 1, fr);
            if (AC.pat === 'sparkly') { px(6, ey - 1, '#fff3c4'); px(19, ey - 1, '#fff3c4'); }
          }
        }
        if (acc === 'eyepatch') { if (side) { R(16, ey, 2, 3, ac); span(ey - 1, 9, 17, L(ac, -0.3)); } else { R(16, ey - 1, 4, 4, ac); span(ey - 2, 5, 20, L(ac, -0.3)); } }
        if (acc === 'face mask') { if (side) blob(17, ey + 5, 3.5, 2.5, ac, 2.6); else { blob(CX, ey + 5, 5.5, 2.5, ac, 2.6); span(ey + 3, 4, 7, L(ac, -0.2)); span(ey + 3, 18, 21, L(ac, -0.2)); } }
      }
      if (acc === 'earrings' && !back) { const g = AC.pat === 'two-tone' ? ac : '#ffd166'; if (side) { px(9, hTop + 11, g); px(9, hTop + 12, g); } else { px(4, hTop + 11, g); px(4, hTop + 12, g); px(21, hTop + 11, g); px(21, hTop + 12, g); } }
      SQ = false;
      if (acc === 'scarf' || acc === 'bandana') {
        const sc = (x, y) => (AC.pat === 'striped' && x % 3 === 0 ? L(ac, 0.4) : AC.pat === 'two-tone' && y > tTop ? L(ac, -0.25) : AC.pat === 'sparkly' && (x + y) % 4 === 0 ? '#fff3c4' : ac);
        const hw = hwAt(0) + 1;
        for (let y = tTop - 1; y <= tTop + (acc === 'scarf' ? 1 : 0); y++) span(y, Math.round(CX - hw), Math.round(CX + hw) - 1, (x) => sc(x, y));
        if (acc === 'scarf') { if (back) R(13, tTop + 1, 3, 6, ac); else if (side) R(9, tTop + 1, 3, 6, ac); else R(14, tTop + 2, 3, 6, ac); }
        else if (!back && !side) { R(11, tTop + 1, 4, 2, ac); px(12, tTop + 3, ac); px(13, tTop + 3, ac); }
      }

      // ---------------- hats
      SQ = true;
      const hD = L(hc, -0.25), hL = L(hc, 0.3);
      const hpat = (x, y) => (HT.pat === 'striped' && (y & 1) ? hL : HT.pat === 'two-tone' && y >= hTop + 1 ? hD : hc);
      const badge = (x, y) => { if (HT.pat === 'badge' && !back) { px(x, y, '#ffd166'); px(x + 1, y, '#ffd166'); px(x, y + 1, '#ffd166'); px(x + 1, y + 1, '#f4f4f8'); } };
      const dome = (y0, y1, rx) => blob(CX, hTop + 6, rx || 9, 7.6, hpat, 2.6, y0, y1);
      const hx = side ? 2 : 0; // brims stick out forward when seen from the side
      switch (hat) {
        case 'cap': dome(hTop - 2, hTop + 3); if (front) span(hTop + 4, 4, 21, hD); else if (side) R(16, hTop + 3, 7, 2, hD); px(12, hTop - 2, hD); badge(14, hTop); break;
        case 'backwards cap': dome(hTop - 2, hTop + 3); if (back) span(hTop + 4, 4, 21, hD); else if (side) R(3, hTop + 3, 6, 2, hD); if (front) { span(hTop + 3, 10, 15, hD); } badge(9, hTop); break;
        case 'beanie': dome(hTop - 2, hTop + 3); span(hTop + 4, 4, 21, hD); span(hTop + 5, 4, 21, hD); for (let x = 5; x < 21; x += 2) px(x, hTop + 4, hL); blob(CX, hTop - 3, 2, 1.6, '#f4f4f8', 2); badge(11, hTop + 1); break;
        case 'beret': blob(CX + (side ? 1 : 1), hTop + 1, 9.5, 3, hpat, 2.4); span(hTop + 3, 5, 20, hD); px(13, hTop - 3, hD); badge(16, hTop); break;
        case 'party hat': for (let r = 0; r < 7; r++) span(hTop - 7 + r, Math.round(CX - r), Math.round(CX + r) - 1, (x) => (r % 2 ? hc : HT.pat === 'two-tone' ? hD : '#ffd166')); blob(CX, hTop - 8, 1.6, 1.6, '#f4f4f8', 2); break;
        case 'crown': { const g = HT.pat === 'two-tone' ? hc : '#ffd166'; R(6, hTop - 1, 14, 4, g); R(6, hTop - 3, 2, 2, g); R(12, hTop - 4, 2, 3, g); R(18, hTop - 3, 2, 2, g); span(hTop + 2, 6, 19, L(g, -0.25)); px(9, hTop, '#e63946'); px(16, hTop, '#6cc3ff'); px(12, hTop, HT.pat === 'badge' ? '#7dd87d' : g); break; }
        case 'bucket hat': dome(hTop - 2, hTop + 2, 7.5); span(hTop + 3, 3, 22, hD); span(hTop + 4, 3, 22, hD); if (HT.pat === 'badge') badge(12, hTop); else span(hTop + 2, 6, 19, L(hc, 0.4)); break;
        case 'top hat': R(7, hTop - 7, 12, 8, HT.pat === 'two-tone' ? hD : hc); R(7, hTop - 7, 12, 1, hL); R(7, hTop - 2, 12, 2, HT.pat === 'striped' ? '#e63946' : L(hc, 0.45)); span(hTop + 1, 3, 22, hD); badge(9, hTop - 4); break;
        case 'cowboy hat': blob(CX, hTop - 1, 5.5, 4, hpat, 2.4, hTop - 4, hTop + 1); span(hTop + 1, 1, 24, hD); span(hTop + 2, 2, 23, hD); px(1, hTop, hD); px(24, hTop, hD); span(hTop, 8, 17, L(hc, -0.4)); badge(12, hTop - 2); break;
        case 'wizard hat': for (let r = 0; r < 9; r++) span(hTop - 8 + r, Math.round(CX - r * 0.8 - 1) + (r < 3 ? 1 : 0), Math.round(CX + r * 0.8 + 1) - 1 + (r < 3 ? 1 : 0), hpat); span(hTop + 1, 2, 23, hD); px(10, hTop - 3, '#ffd166'); px(14, hTop - 1, '#ffd166'); px(12, hTop - 5, '#fff3c4'); break;
        case 'headband': span(hTop + 1, 5, 20, hpat); span(hTop + 2, 4, 21, hD); badge(12, hTop + 1); break;
        case 'flower crown': for (let x = 5; x <= 19; x += 3) { const f = [hc, '#ffd166', '#ff7b9c', '#f4f4f8'][(x / 3) & 3]; px(x, hTop, f); px(x + 1, hTop, f); px(x, hTop + 1, f); px(x + 1, hTop + 1, L(f, -0.2)); px(x + 2, hTop + 1, '#7dd87d'); } break;
        case 'hard hat': { const y = HT.pat === 'two-tone' ? hc : HT.pat === 'plain' ? '#ffd166' : hc; blob(CX, hTop + 5, 9, 7, y, 2.6, hTop - 2, hTop + 3); span(hTop + 4, 3, 22, L(y, -0.25)); R(12, hTop - 2, 2, 5, L(y, 0.3)); if (HT.pat === 'striped') span(hTop + 1, 4, 21, '#f4f4f8'); break; }
        case 'chef hat': { const w = '#f4f4f8'; blob(CX, hTop - 3, 7, 4.5, w, 2.2); R(6, hTop - 1, 14, 4, w); span(hTop + 2, 6, 19, '#d8d8e2'); if (HT.pat !== 'plain') span(hTop + 1, 6, 19, hc); break; }
        case 'cat ears': for (const x of side ? [11] : [6, 17]) { R(x, hTop - 1, 4, 2, hc); R(x + 1, hTop - 3, 2, 2, hc); px(x + 1, hTop - 1, HT.pat === 'two-tone' ? '#ffb8d9' : hL); } span(hTop, 5, 20, HT.pat === 'striped' ? hL : hD); break;
        case 'bunny ears': for (const x of side ? [10] : [7, 15]) { R(x, hTop - 7, 3, 7, hc); R(x + 1, hTop - 6, 1, 5, HT.pat === 'two-tone' ? '#ffb8d9' : hL); } span(hTop, 5, 20, hD); break;
      }
      // hair accessories & headphones sit on top of everything
      if (acc === 'headphones') { span(hTop - 2, 6, 19, '#3d3d4a'); px(5, hTop - 1, '#3d3d4a'); px(20, hTop - 1, '#3d3d4a'); if (side) blob(10, hTop + 9, 2.5, 3, ac, 2.6); else { blob(4, hTop + 9, 2.5, 3.2, ac, 2.6); blob(21, hTop + 9, 2.5, 3.2, ac, 2.6); } }
      if (acc === 'bow') { const bx = side ? 7 : 16; R(bx, hTop - 1, 3, 4, ac); R(bx + 4, hTop - 1, 3, 4, ac); R(bx + 3, hTop, 1, 2, L(ac, -0.3)); if (AC.pat !== 'plain') { px(bx + 1, hTop, L(ac, 0.45)); px(bx + 5, hTop, L(ac, 0.45)); } }
      if (acc === 'hair flower') { const fx = side ? 8 : 17, fy = hTop + 1; px(fx, fy - 1, ac); px(fx - 1, fy, ac); px(fx + 1, fy, ac); px(fx, fy + 1, ac); px(fx, fy, '#ffd166'); }
    }, '#4a3560');
  };
})(window.G);

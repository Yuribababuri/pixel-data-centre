// 32-bit style sprites, drawn in code onto small cached canvases with an automatic dark outline.
// Animated bits (LEDs, fans, screens) are listed per sprite and drawn live by the renderer.
(function (G) {
  const SP = (G.sprites = {});
  const cache = new Map();
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const toHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  SP.mix = (a, b, t) => { const A = hex(a), B = hex(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); };
  SP.shade = (c, amt) => SP.mix(c, amt > 0 ? '#ffffff' : '#10081e', Math.abs(amt));
  const L = (c, a) => SP.shade(c, a);

  // outline every opaque pixel's empty neighbours
  function outline(cv, col) {
    const c = cv.getContext('2d');
    const img = c.getImageData(0, 0, cv.width, cv.height);
    const d = img.data, W = cv.width, H = cv.height;
    const a = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : d[(y * W + x) * 4 + 3]);
    const [r, g, b] = hex(col);
    const mark = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a(x, y) < 40 && (a(x - 1, y) > 120 || a(x + 1, y) > 120 || a(x, y - 1) > 120 || a(x, y + 1) > 120)) mark.push((y * W + x) * 4);
    for (const i of mark) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 235; }
    c.putImageData(img, 0, 0);
  }
  // make(key, w, h, draw) -> {cv, meta}; draw(ctx, R) returns meta with leds/fans/screens
  function make(key, w, h, draw, noOutline) {
    if (cache.has(key)) return cache.get(key);
    const cv = document.createElement('canvas');
    cv.width = w + 2; cv.height = h + 2; // room for outline
    const c = cv.getContext('2d');
    c.translate(1, 1);
    const R = (x, y, ww, hh, col) => { c.fillStyle = col; c.fillRect(x, y, ww, hh); };
    const meta = draw(c, R) || {};
    if (noOutline !== true) outline(cv, typeof noOutline === 'string' ? noOutline : '#1b1130');
    const out = { cv, w, h, leds: meta.leds || [], fans: meta.fans || [], screens: meta.screens || [], glow: meta.glow, bays: meta.bays || null };
    cache.set(key, out);
    return out;
  }
  SP.clear = () => cache.clear();
  SP._make = make;

  // a box seen from 3/4 above: lighter top face, front face, highlight & shadow lines
  function box(R, x, y, w, h, top, col) {
    R(x, y, w, top, L(col, 0.35));
    R(x, y, w, 1, L(col, 0.55));
    R(x, y + top, w, h - top, col);
    R(x, y + top, w, 1, L(col, -0.15));
    R(x, y + h - 2, w, 2, L(col, -0.3));
    R(x + w - 2, y + top, 2, h - top - 2, L(col, -0.15));
    R(x, y + top, 1, h - top - 2, L(col, 0.15));
  }
  function dither(R, x, y, w, h, c1, c2) { for (let yy = 0; yy < h; yy++) for (let xx = (yy % 2); xx < w; xx += 2) R(x + xx, y + yy, 1, 1, c2); }
  SP.box = box;

  // ---------------------------------------------------------------- machines
  SP.machine = function (type, color) {
    const ch = G.chassisById[type];
    const key = 'm-' + type + color;
    switch (type) {
      case 'mini': return make(key, 28, 24, (c, R) => {
        box(R, 0, 4, 28, 20, 7, color);
        R(3, 13, 14, 1, L(color, -0.35)); R(3, 16, 14, 1, L(color, -0.35)); R(3, 19, 14, 1, L(color, -0.35));
        R(20, 13, 5, 5, L(color, -0.45)); R(21, 14, 3, 3, '#2b2340');
        R(4, 6, 20, 2, L(color, 0.5));
        return { leds: [[22, 20], [24, 20]] };
      });
      case 'tower': return make(key, 24, 46, (c, R) => {
        box(R, 0, 0, 24, 46, 6, color);
        R(3, 9, 16, 22, '#241d38'); R(4, 10, 14, 20, '#2f2850'); // glass window
        R(4, 10, 2, 20, '#ffffff22'); R(6, 10, 1, 20, '#ffffff14');
        R(3, 34, 16, 2, L(color, -0.35)); R(3, 38, 16, 2, L(color, -0.35));
        R(20, 9, 2, 3, L(color, -0.4));
        return { fans: [[11, 15, 5], [11, 25, 5]], leds: [[20, 14], [20, 17], [20, 20]] };
      });
      case 'work': return make(key, 64, 52, (c, R) => {
        // desk
        R(0, 26, 64, 8, '#d8a06a'); R(0, 26, 64, 2, '#efc08f'); R(0, 34, 64, 4, '#a96f3e');
        R(2, 38, 4, 14, '#8c5a30'); R(58, 38, 4, 14, '#8c5a30'); R(6, 38, 52, 2, '#7a4c27');
        // monitor
        R(6, 2, 30, 22, '#2d2d3a'); R(8, 4, 26, 18, '#1b2b4b'); R(19, 24, 4, 3, '#2d2d3a'); R(14, 26, 14, 2, '#3c3c4c');
        R(8, 4, 26, 2, '#ffffff18');
        R(10, 29, 20, 3, '#e8e8f0'); for (let k = 0; k < 9; k++) R(11 + k * 2, 30, 1, 1, '#9a9ab0'); // keyboard
        R(33, 29, 4, 3, '#e8e8f0');
        // mini tower on desk
        box(R, 42, 0, 18, 28, 4, color);
        R(45, 7, 10, 12, '#2f2850');
        R(42, 26, 18, 2, L(color, -0.4));
        // mug
        R(38, 22, 4, 5, '#ff7b9c'); R(42, 23, 1, 2, '#ff7b9c');
        return { screens: [[8, 4, 26, 18]], fans: [[50, 13, 4]], leds: [[57, 21], [57, 23]] };
      });
      // racks are drawn as empty frames; the renderer paints each installed unit into its bay
      case 'rack': return make(key, 30, 68, (c, R) => {
        box(R, 0, 0, 30, 68, 6, color);
        R(3, 8, 24, 56, '#141722');
        const bays = [];
        for (let k = 0; k < 8; k++) { const y = 9 + k * 7; R(4, y, 22, 6, '#1e2230'); R(4, y + 5, 22, 1, '#0e1018'); R(3, y + 2, 1, 2, '#5a6070'); R(26, y + 2, 1, 2, '#5a6070'); bays.push([4, y, 22, 6]); }
        R(3, 8, 1, 56, '#ffffff18');
        return { bays };
      });
      case 'pod': return make(key, 64, 58, (c, R) => {
        box(R, 0, 0, 64, 58, 8, color);
        R(4, 12, 56, 32, L(color, -0.55));
        const fans = [];
        for (let k = 0; k < 6; k++) { const fx = 12 + (k % 3) * 20, fy = 20 + Math.floor(k / 3) * 15; R(fx - 7, fy - 7, 14, 14, L(color, -0.7)); fans.push([fx, fy, 6]); }
        R(4, 47, 56, 6, '#1e2230');
        const leds = []; for (let k = 0; k < 12; k++) leds.push([7 + k * 4, 50]);
        R(6, 3, 52, 2, L(color, 0.55));
        return { fans, leds, glow: '#b48cff' };
      });
      case 'mega': return make(key, 64, 68, (c, R) => {
        const bays = [];
        for (let rr = 0; rr < 2; rr++) {
          const x = rr * 32;
          box(R, x, 0, 31, 68, 6, color);
          R(x + 3, 8, 25, 56, '#141722');
          for (let k = 0; k < 8; k++) { const y = 9 + k * 7; R(x + 4, y, 23, 6, '#1e2230'); R(x + 4, y + 5, 23, 1, '#0e1018'); bays.push([x + 4, y, 23, 6]); }
          R(x + 3, 8, 1, 56, '#ffffff18');
        }
        R(29, 2, 6, 2, '#6cc3ff');
        return { bays };
      });
    }
    return make(key, ch.w * 32, 32, (c, R) => box(R, 0, 0, ch.w * 32, 32, 6, color));
  };

  // ---------------------------------------------------------------- furniture
  SP.decor = function (kind) {
    const key = 'd-' + kind;
    switch (kind) {
      // ---- coolers
      case 'fan': return make(key, 24, 40, (c, R) => { R(10, 22, 4, 14, '#9aa0aa'); R(5, 35, 14, 4, '#5b6372'); R(2, 2, 20, 20, '#d9dde3'); R(4, 4, 16, 16, '#6cc3ff'); for (let i = 4; i < 20; i += 3) R(4, i, 16, 1, '#c8d0db'); R(11, 11, 3, 3, '#3d4555'); R(6, 6, 4, 4, '#b8e2ff'); });
      case 'windowac': return make(key, 30, 34, (c, R) => { box(R, 0, 4, 30, 28, 6, '#e9ecf1'); R(3, 8, 24, 10, '#c5ccdb'); for (let y = 9; y < 18; y += 2) R(4, y, 22, 1, '#8a93a6'); R(3, 21, 10, 4, '#3d4555'); R(4, 22, 3, 2, '#3cff8a'); R(18, 21, 9, 3, '#9fd3f0'); R(2, 30, 26, 2, '#9aa0aa'); });
      case 'splitac': return make(key, 32, 40, (c, R) => { box(R, 0, 6, 32, 32, 6, '#f4f6f9'); R(3, 10, 26, 6, '#dfe3ea'); R(3, 26, 26, 4, '#5b6372'); for (let x = 4; x < 28; x += 3) R(x, 27, 2, 2, '#9aa0aa'); R(24, 12, 3, 2, '#3cff8a'); R(3, 18, 26, 6, '#e9ecf1'); R(14, 0, 4, 7, '#9aa0aa'); });
      case 'crac': return make(key, 30, 56, (c, R) => { box(R, 0, 2, 30, 52, 6, '#d6dbe2'); R(3, 6, 24, 16, '#5b6372'); for (let y = 7; y < 22; y += 2) R(4, y, 22, 1, '#8a93a6'); R(3, 26, 24, 10, '#2e3340'); R(5, 28, 8, 3, '#5ee6c8'); R(15, 28, 10, 2, '#3cff8a'); R(5, 32, 18, 1, '#5b6680'); R(3, 40, 24, 12, '#c5ccdb'); for (let x = 5; x < 26; x += 4) R(x, 42, 2, 8, '#8a93a6'); });
      case 'crah': return make(key, 62, 56, (c, R) => { box(R, 0, 2, 62, 52, 6, '#cfd6df'); for (const x0 of [3, 33]) { R(x0, 6, 26, 18, '#3d4555'); c.fillStyle = '#5b6372'; c.beginPath(); c.arc(x0 + 13, 15, 8, 0, 7); c.fill(); R(x0 + 12, 14, 3, 3, '#d9dde3'); } R(3, 28, 56, 8, '#2e3340'); R(6, 30, 12, 3, '#6cc3ff'); R(22, 30, 8, 2, '#3cff8a'); R(3, 40, 56, 12, '#b4bcc8'); for (let x = 5; x < 58; x += 4) R(x, 42, 2, 8, '#8a93a6'); R(0, 50, 62, 4, '#2a7ab0'); });
      // ---- garden things
      case 'waterbutt': return make(key, 24, 34, (c, R) => { R(2, 4, 20, 28, '#3f7d4f'); R(2, 4, 20, 3, '#5aa06a'); R(0, 2, 24, 4, '#2f5f3c'); R(4, 6, 16, 2, '#9fc4ff'); for (let y = 10; y < 30; y += 6) R(2, y, 20, 1, '#2f5f3c'); R(18, 22, 5, 3, '#c8c8d0'); R(21, 24, 2, 3, '#9aa0aa'); R(4, 8, 2, 20, '#6fb47f'); });
      case 'tap': return make(key, 18, 30, (c, R) => { R(6, 2, 6, 26, '#b4b0c0'); R(6, 2, 6, 2, '#d6d3e0'); R(4, 8, 12, 4, '#9aa0aa'); R(13, 10, 3, 6, '#9aa0aa'); R(2, 6, 6, 3, '#e63946'); R(4, 26, 10, 3, '#6f6a7c'); });
      case 'compost': return make(key, 28, 30, (c, R) => { box(R, 0, 4, 28, 26, 6, '#3d6b3a'); R(2, 4, 24, 6, '#2b4f2a'); for (let x = 3; x < 26; x += 5) R(x, 12, 2, 16, '#2b4f2a'); R(6, 6, 16, 2, '#7a5a3c'); R(10, 0, 8, 5, '#c0582f'); });
      case 'bench': return make(key, 60, 32, (c, R) => { R(2, 4, 56, 4, '#9c6537'); R(2, 4, 56, 1, '#c98d5a'); R(2, 10, 56, 4, '#9c6537'); R(0, 16, 60, 5, '#c98d5a'); R(0, 16, 60, 1, '#e3ad7d'); R(0, 21, 60, 2, '#7a4c27'); R(4, 21, 4, 10, '#3d3d4a'); R(52, 21, 4, 10, '#3d3d4a'); R(4, 2, 3, 14, '#3d3d4a'); R(53, 2, 3, 14, '#3d3d4a'); });
      case 'mailbox': return make(key, 20, 38, (c, R) => { R(8, 14, 4, 24, '#7a4c27'); box(R, 1, 2, 18, 14, 4, '#e63946'); R(1, 2, 18, 2, '#ff6b77'); R(15, 0, 2, 8, '#ffd166'); R(17, 0, 3, 3, '#ffd166'); R(4, 9, 8, 1, '#a12634'); });
      case 'lamppost': return make(key, 16, 60, (c, R) => { R(6, 12, 4, 46, '#3d3d4a'); R(7, 12, 1, 46, '#5b6680'); R(3, 56, 10, 4, '#2b2236'); R(2, 2, 12, 10, '#3d3d4a'); R(4, 4, 8, 7, '#ffe8a3'); R(5, 5, 2, 4, '#fff7e6'); R(1, 0, 14, 3, '#2b2236'); }, false);
      case 'birdbath': return make(key, 26, 30, (c, R) => { R(10, 10, 6, 16, '#c8c8d0'); R(6, 26, 14, 4, '#9aa0aa'); R(0, 4, 26, 7, '#d6d3e0'); R(2, 4, 22, 3, '#8fd3ff'); R(3, 4, 6, 1, '#c4ecff'); R(18, 0, 4, 4, '#e07a3f'); R(21, 1, 2, 1, '#ffd166'); });
      case 'gnome': return make(key, 16, 28, (c, R) => { R(4, 0, 2, 2, '#e63946'); R(3, 2, 5, 3, '#e63946'); R(2, 5, 9, 4, '#e63946'); R(3, 9, 8, 4, '#ffd6b0'); R(3, 12, 8, 6, '#f4f4f8'); R(2, 16, 10, 8, '#3b4a7a'); R(2, 24, 4, 3, '#7a4c27'); R(8, 24, 4, 3, '#7a4c27'); R(5, 10, 1, 1, '#2b1e2e'); R(8, 10, 1, 1, '#2b1e2e'); });
      case 'snowman': return make(key, 26, 40, (c, R) => {
        const E = (x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
        E(13, 31, 11, 8, '#f4f8ff'); E(13, 19, 8, 7, '#ffffff'); E(13, 9, 6, 6, '#ffffff'); E(9, 28, 3, 2, '#dfe8f2');
        R(4, 1, 18, 3, '#2b2236'); R(7, -2, 12, 4, '#2b2236'); R(5, 13, 16, 2, '#e63946'); R(17, 14, 3, 6, '#e63946');
        R(10, 8, 2, 2, '#2b1e2e'); R(15, 8, 2, 2, '#2b1e2e'); R(13, 10, 5, 2, '#ff9f43'); R(12, 18, 2, 2, '#2b1e2e'); R(12, 22, 2, 2, '#2b1e2e');
        R(0, 16, 6, 1, '#7a4c27'); R(20, 15, 6, 1, '#7a4c27');
      });
      case 'shedshelf': return make(key, 28, 50, (c, R) => { R(0, 0, 3, 50, '#7a4c27'); R(25, 0, 3, 50, '#7a4c27'); for (let y = 6; y < 50; y += 14) R(0, y, 28, 3, '#9c6537'); R(4, 0, 8, 6, '#c99a5b'); R(14, 1, 6, 5, '#6cc3ff'); R(4, 11, 6, 6, '#ff7b9c'); R(12, 13, 10, 4, '#7dd87d'); R(5, 25, 16, 6, '#3d3d4a'); R(6, 26, 6, 1, '#3cff8a'); R(4, 39, 9, 6, '#c99a5b'); R(15, 40, 7, 5, '#ffd166'); });
      case 'sofa': return make(key, 62, 34, (c, R) => {
        R(2, 4, 58, 16, '#e07a9a'); R(2, 4, 58, 3, '#f5a3bc'); R(0, 14, 62, 18, '#d4688a'); R(4, 16, 26, 10, '#e88aa6'); R(32, 16, 26, 10, '#e88aa6');
        R(4, 16, 26, 2, '#f8b3c8'); R(32, 16, 26, 2, '#f8b3c8'); R(0, 12, 6, 20, '#c75b7e'); R(56, 12, 6, 20, '#c75b7e'); R(2, 30, 3, 4, '#6b4a3a'); R(57, 30, 3, 4, '#6b4a3a');
        R(10, 8, 8, 7, '#ffe066'); R(44, 8, 8, 7, '#8fd3ff');
      });
      case 'tv': return make(key, 62, 46, (c, R) => {
        R(4, 28, 54, 16, '#8c5a3c'); R(4, 28, 54, 3, '#b07a55'); R(8, 34, 20, 7, '#6d4430'); R(34, 34, 20, 7, '#6d4430');
        R(8, 2, 46, 26, '#1d1d28'); R(10, 4, 42, 21, '#28406a'); R(29, 26, 4, 3, '#1d1d28');
        return { screens: [[10, 4, 42, 21]] };
      });
      case 'plant': return make(key, 22, 36, (c, R) => {
        R(5, 22, 12, 12, '#d9773f'); R(5, 22, 12, 3, '#f09a5f'); R(7, 32, 8, 2, '#b55e2c');
        const leaf = '#4caf6a', lite = '#7ddc8f';
        R(9, 4, 4, 18, leaf); R(3, 9, 7, 5, leaf); R(12, 6, 8, 5, leaf); R(2, 15, 8, 4, lite); R(12, 13, 8, 5, lite); R(8, 0, 6, 6, lite); R(10, 1, 2, 3, '#a8f0b6');
      });
      case 'lamp': return make(key, 18, 46, (c, R) => {
        R(7, 14, 3, 28, '#5b5b6b'); R(3, 40, 11, 5, '#4b4b5a'); R(1, 2, 16, 13, '#ffe6a8'); R(1, 2, 16, 3, '#fff3cf'); R(1, 12, 16, 3, '#f5c96a');
        return { glow: '#ffd27a' };
      });
      case 'bookshelf': return make(key, 62, 54, (c, R) => {
        box(R, 0, 0, 62, 54, 5, '#9b6a43'); R(4, 8, 54, 42, '#6b4529');
        const cols = ['#e76f51', '#2a9d8f', '#e9c46a', '#8e7dbe', '#5ec2e6', '#f4a261', '#ff7b9c'];
        for (let row = 0; row < 3; row++) { R(4, 21 + row * 14, 54, 2, '#9b6a43'); let x = 6; let k = row * 3; while (x < 54) { const w = 3 + ((k * 7) % 3); const h = 9 + ((k * 5) % 3); R(x, 21 + row * 14 - h, w, h, cols[k % cols.length]); x += w + 1; k++; } }
      });
      case 'bed': return make(key, 30, 66, (c, R) => {
        R(0, 0, 30, 14, '#8c5a3c'); R(0, 0, 30, 3, '#b07a55');
        R(1, 10, 28, 54, '#f8f4ff'); R(3, 12, 24, 10, '#ffffff'); R(3, 20, 24, 2, '#dcd6ee');
        R(1, 26, 28, 38, '#8fb8ff'); R(1, 26, 28, 3, '#b3cfff'); dither(R, 2, 30, 26, 30, '#8fb8ff', '#82a9ef');
        R(0, 60, 30, 6, '#8c5a3c');
      });
      case 'wardrobe': return make(key, 30, 56, (c, R) => { box(R, 0, 0, 30, 56, 5, '#b07a55'); R(14, 8, 2, 44, '#7a4c27'); R(10, 28, 2, 6, '#ffe066'); R(18, 28, 2, 6, '#ffe066'); });
      case 'fridge': return make(key, 28, 56, (c, R) => { box(R, 0, 0, 28, 56, 5, '#e6f0f7'); R(2, 22, 24, 2, '#b8c8d6'); R(21, 10, 2, 8, '#9aaab8'); R(21, 28, 2, 12, '#9aaab8'); R(6, 30, 5, 5, '#ff7b9c'); R(12, 34, 4, 4, '#ffd166'); });
      case 'counter': return make(key, 64, 40, (c, R) => { box(R, 0, 6, 64, 34, 8, '#f2efe8'); R(0, 6, 64, 8, '#c9c3d6'); R(6, 18, 24, 18, '#a8c6e0'); R(34, 18, 24, 18, '#a8c6e0'); R(16, 26, 4, 2, '#5d7894'); R(44, 26, 4, 2, '#5d7894'); R(40, 0, 10, 8, '#ff7b9c'); });
      case 'stove': return make(key, 30, 40, (c, R) => { box(R, 0, 6, 30, 34, 8, '#d9dde6'); R(3, 7, 9, 5, '#333'); R(17, 7, 9, 5, '#333'); R(4, 18, 22, 14, '#40404d'); R(6, 20, 18, 10, '#ff9f43'); R(8, 0, 12, 7, '#8a8a9a'); });
      case 'table': return make(key, 62, 34, (c, R) => { R(0, 4, 62, 14, '#c98d5a'); R(0, 4, 62, 3, '#e3ad7d'); R(0, 18, 62, 3, '#9c6537'); R(3, 21, 4, 13, '#8c5a30'); R(55, 21, 4, 13, '#8c5a30'); R(14, 0, 8, 6, '#ffffff'); R(16, 1, 4, 3, '#8fd3ff'); R(40, 0, 6, 6, '#ffe066'); });
      case 'bath': return make(key, 62, 34, (c, R) => { R(0, 6, 62, 26, '#f6fbff'); R(0, 6, 62, 3, '#ffffff'); R(4, 9, 54, 12, '#8fd8ff'); R(4, 9, 54, 2, '#c4ecff'); R(44, 10, 6, 5, '#ffe066'); R(49, 11, 2, 2, '#ff9f43'); R(4, 0, 4, 8, '#b8c8d6'); });
      case 'toilet': return make(key, 24, 36, (c, R) => { R(2, 0, 20, 14, '#f6fbff'); R(2, 0, 20, 3, '#ffffff'); R(0, 14, 24, 16, '#eef4fb'); R(3, 16, 18, 9, '#cfe6f7'); R(6, 30, 12, 6, '#dfe8f2'); });
      case 'desk': return make(key, 64, 46, (c, R) => {
        R(0, 20, 64, 10, '#d8a06a'); R(0, 20, 64, 2, '#efc08f'); R(0, 30, 64, 3, '#a96f3e'); R(2, 33, 4, 13, '#8c5a30'); R(58, 33, 4, 13, '#8c5a30');
        R(16, 0, 30, 20, '#2d2d3a'); R(18, 2, 26, 15, '#1b2b4b'); R(29, 18, 4, 3, '#2d2d3a');
        R(16, 23, 22, 4, '#e8e8f0'); R(42, 23, 5, 4, '#e8e8f0'); R(52, 14, 6, 7, '#ff7b9c'); R(4, 16, 8, 5, '#ffe066');
        return { screens: [[18, 2, 26, 15]] };
      });
      case 'crate': return make(key, 28, 30, (c, R) => { box(R, 0, 0, 28, 30, 8, '#c99a5b'); R(2, 10, 24, 2, '#9c7240'); R(2, 18, 24, 2, '#9c7240'); R(3, 9, 2, 19, '#9c7240'); R(23, 9, 2, 19, '#9c7240'); });
      case 'pallet': return make(key, 62, 42, (c, R) => { R(0, 36, 62, 6, '#a17a4c'); box(R, 2, 14, 28, 22, 6, '#d6b07a'); box(R, 32, 14, 28, 22, 6, '#c9a46c'); box(R, 14, 0, 30, 16, 6, '#e0bd88'); R(10, 22, 12, 3, '#ffffff88'); R(40, 22, 12, 3, '#ffffff88'); });
      case 'shelf': return make(key, 62, 60, (c, R) => {
        R(0, 0, 4, 60, '#3f6fb5'); R(58, 0, 4, 60, '#3f6fb5');
        for (let k = 0; k < 3; k++) { const y = 16 + k * 18; R(0, y, 62, 4, '#ff9f43'); box(R, 6 + k * 4, y - 12, 18, 12, 4, '#d6b07a'); box(R, 30 - k * 2, y - 10, 22, 10, 4, k === 1 ? '#8fb8ff' : '#c9a46c'); }
      });
      case 'forklift': return make(key, 62, 44, (c, R) => {
        R(2, 0, 4, 34, '#3d3d4a'); R(8, 0, 4, 34, '#3d3d4a'); R(0, 32, 22, 3, '#3d3d4a');
        box(R, 14, 14, 42, 24, 6, '#ffc233'); R(28, 2, 3, 14, '#3d3d4a'); R(50, 2, 3, 14, '#3d3d4a'); R(26, 0, 30, 4, '#3d3d4a');
        R(18, 36, 10, 8, '#22222c'); R(44, 36, 10, 8, '#22222c'); R(20, 38, 6, 4, '#555566'); R(46, 38, 6, 4, '#555566');
      });
      case 'vending': return make(key, 30, 60, (c, R) => {
        box(R, 0, 0, 30, 60, 5, '#e63946'); R(3, 8, 18, 40, '#cfefff');
        const cols = ['#ffd166', '#5ee6c8', '#ff7b9c', '#9b7bff'];
        for (let row = 0; row < 4; row++) for (let k = 0; k < 3; k++) R(5 + k * 6, 10 + row * 10, 4, 6, cols[(row + k) % 4]);
        R(23, 14, 4, 10, '#2b2340'); R(4, 50, 16, 5, '#2b2340');
        return { glow: '#9fe8ff' };
      });
      case 'coffee': return make(key, 26, 40, (c, R) => { R(0, 22, 26, 18, '#8c5a3c'); R(0, 22, 26, 3, '#b07a55'); box(R, 4, 0, 18, 24, 4, '#3d3d4a'); R(8, 8, 10, 4, '#ff7b9c'); R(9, 16, 8, 6, '#ffffff'); R(10, 17, 6, 2, '#7a4c27'); });
      case 'crac': return make(key, 62, 58, (c, R) => {
        box(R, 0, 0, 62, 58, 6, '#e8eef5'); R(4, 10, 54, 26, '#c4cfdb');
        for (let k = 0; k < 8; k++) R(6, 12 + k * 3, 50, 1, '#9fb0c2');
        R(6, 40, 20, 12, '#2b3140'); R(8, 42, 16, 4, '#3cff8a'); R(34, 42, 20, 3, '#9fb0c2'); R(34, 47, 20, 3, '#9fb0c2');
        return { leds: [[54, 42]] };
      });
      case 'chiller': return make(key, 62, 44, (c, R) => {
        box(R, 0, 8, 62, 36, 6, '#9fb8c8'); R(6, 0, 8, 12, '#5d87a8'); R(48, 0, 8, 12, '#5d87a8'); R(6, 0, 50, 4, '#5d87a8');
        R(8, 20, 46, 14, '#7f9cb0'); for (let k = 0; k < 5; k++) R(10 + k * 9, 22, 6, 10, '#6c889b');
        return { leds: [[54, 38]] };
      });
      case 'extinguisher': return make(key, 14, 30, (c, R) => { R(3, 6, 8, 22, '#e63946'); R(3, 6, 8, 2, '#ff6b77'); R(5, 0, 4, 6, '#3d3d4a'); R(9, 2, 5, 2, '#3d3d4a'); R(4, 14, 6, 5, '#ffffff'); });
      case 'reception': return make(key, 64, 40, (c, R) => { box(R, 0, 6, 64, 34, 8, '#f2e6d6'); R(0, 14, 64, 4, '#bfae96'); R(6, 20, 52, 14, '#e3d5c0'); R(8, 0, 22, 8, '#2d2d3a'); R(10, 1, 18, 5, '#28406a'); R(46, 2, 6, 5, '#ffd166'); return { screens: [[10, 1, 18, 5]] }; });
      case 'toolbox': return make(key, 26, 26, (c, R) => { box(R, 0, 6, 26, 20, 6, '#e63946'); R(8, 0, 10, 3, '#3d3d4a'); R(7, 0, 2, 7, '#3d3d4a'); R(17, 0, 2, 7, '#3d3d4a'); R(2, 16, 22, 2, '#a12634'); });
      case 'car': return make(key, 92, 60, (c, R) => {
        // a little hatchback seen from the front and above, like the rest of the furniture
        const B = '#4f9fe0', Bl = L(B, 0.25), Bd = L(B, -0.25), Bdd = L(B, -0.45), glass = '#2e4a6a', glassL = '#8fd3ff';
        R(10, 52, 18, 8, '#22222c'); R(64, 52, 18, 8, '#22222c'); R(12, 53, 14, 2, '#3d3d4a'); R(66, 53, 14, 2, '#3d3d4a'); // tyres
        R(4, 30, 84, 24, B); R(4, 30, 84, 3, Bl); R(4, 50, 84, 4, Bd); // body front
        R(2, 34, 2, 14, Bd); R(88, 34, 2, 14, Bd); // wheel arches / sides
        R(8, 22, 76, 10, Bl); R(8, 22, 76, 2, L(B, 0.4)); R(40, 24, 12, 1, L(B, 0.5)); // bonnet
        R(16, 4, 60, 4, Bl); R(14, 8, 64, 3, B); // roof
        R(14, 11, 64, 11, glass); R(16, 12, 12, 3, glassL); R(30, 12, 4, 3, '#c4ecff'); R(14, 21, 64, 1, Bdd); // windscreen
        R(10, 14, 4, 4, Bd); R(78, 14, 4, 4, Bd); // mirrors
        R(8, 36, 14, 6, '#fff3c4'); R(9, 37, 6, 2, '#ffffff'); R(70, 36, 14, 6, '#fff3c4'); R(77, 37, 6, 2, '#ffffff'); // headlights
        R(30, 38, 32, 8, Bdd); for (let k = 0; k < 4; k++) R(32, 39 + k * 2, 28, 1, '#1b1130'); // grille
        R(4, 46, 84, 5, '#b8bcc8'); R(4, 46, 84, 1, '#e4e6ee'); R(38, 47, 16, 4, '#f4f4f8'); R(40, 48, 12, 2, '#3d3d4a'); // bumper and plate
        R(6, 44, 6, 2, '#ff9f43'); R(80, 44, 6, 2, '#ff9f43'); // indicators
      });
    }
    const D = G.DECOR[kind] || { w: 1, h: 1 };
    return make(key, D.w * 32 - 4, D.h * 32 - 4, (c, R) => box(R, 0, 0, D.w * 32 - 4, D.h * 32 - 4, 6, '#aaaaaa'));
  };

  // garden crops by growth stage (0 sprout .. 3 ripe, -1 dead)
  SP.crop = function (id, stage, sad) {
    return make(`crop-${id}-${stage}-${sad ? 1 : 0}`, 22, 34, (c, R) => {
      const C = G.cropById[id] || { col: '#7dd87d' }, leaf = sad ? '#9ab04a' : '#4caf50', leafL = sad ? '#b8c860' : '#7dd87d', fruit = C.col;
      const E = (x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
      const B = 33;
      if (stage < 0) { R(10, B - 8, 2, 8, '#8a6a3c'); R(6, B - 6, 4, 1, '#8a6a3c'); R(12, B - 4, 4, 1, '#8a6a3c'); return; }
      if (stage === 0) { R(10, B - 5, 2, 5, leaf); R(7, B - 6, 3, 2, leafL); R(12, B - 7, 3, 2, leafL); return; }
      const tall = id === 'tomato' || id === 'sunflower';
      const h = tall ? [0, 14, 22, 30][stage] : [0, 8, 11, 12][stage];
      if (id === 'sunflower') {
        R(10, B - h, 2, h, '#3f8f48'); R(6, B - h * 0.5, 4, 3, leaf); R(12, B - h * 0.7, 4, 3, leaf);
        if (stage === 3) { E(11, B - h, 7, 7, '#ffd166'); E(11, B - h, 3.5, 3.5, '#7a4c27'); E(9, B - h - 3, 2, 2, '#fff3c4'); } else E(11, B - h, 3, 3, '#7dd87d');
        return;
      }
      if (id === 'tomato') {
        R(10, B - h, 2, h, '#3f8f48'); R(14, B - h, 1, h, '#c9a46c');
        for (let k = 0; k < stage + 1; k++) { E(7 + (k % 2) * 8, B - 4 - k * 6, 4, 3, leaf); }
        if (stage >= 2) for (let k = 0; k < 4; k++) E(7 + (k % 2) * 8, B - 6 - k * 6, 2.5, 2.5, stage === 3 ? fruit : '#9bd46a');
        return;
      }
      if (id === 'pumpkin') {
        R(3, B - 3, 16, 2, '#3f8f48'); E(6, B - 6, 4, 3, leaf); E(16, B - 7, 4, 3, leaf);
        if (stage >= 2) { const r = stage === 3 ? 7 : 4; E(11, B - r, r + 1, r, stage === 3 ? fruit : '#c7d66a'); R(10, B - r * 2 - 1, 2, 3, '#3f8f48'); if (stage === 3) { R(8, B - r * 2 + 2, 1, r * 2 - 3, '#c75f00'); R(13, B - r * 2 + 2, 1, r * 2 - 3, '#c75f00'); } }
        return;
      }
      // leafy rosette (radish, lettuce, carrot, strawberry, chilli)
      const spread = 3 + stage * 2;
      E(11, B - h * 0.5, spread, h * 0.5, leaf); E(9, B - h * 0.7, spread * 0.5, h * 0.35, leafL);
      if (id === 'lettuce') { E(11, B - h * 0.45, spread * 0.8, h * 0.45, stage === 3 ? '#a6e07a' : leafL); return; }
      if (stage === 3) {
        if (id === 'radish') { E(11, B - 2, 4, 3, fruit); R(10, B - 1, 2, 1, '#ffffff'); }
        else if (id === 'carrot') { R(9, B - 3, 4, 3, fruit); R(10, B - 4, 2, 1, '#ffb870'); }
        else for (let k = 0; k < 4; k++) E(6 + (k % 2) * 10 + (k >> 1) * 2, B - 3 - (k >> 1) * 5, 2, id === 'chilli' ? 3 : 2.5, fruit);
      }
    }, '#2b1e2e');
  };

  // Spark, the little helper bot (20x19): a warm cream shell, a terracotta face screen with two kind eyes,
  // little cat-bot ears and a twinkling spark on its antenna. frame: 0/1 walk, blink: eyes closed, happy: ^^ eyes
  SP.cat = function (dir, frame, blink, happy) {
    return make('bot-' + dir + frame + (blink ? 'b' : '') + (happy ? 'h' : ''), 20, 26, (c, R0) => {
      const R = (x, y, w, h, col) => R0(x, y + 6, w, h, col); // everything below the spark sits 6 rows down
      const f = dir === 'left', X = (x, w) => (f ? 20 - x - (w || 1) : x);
      const SHELL = '#f4ebdd', SHELL2 = '#e3d5c1', SHELL3 = '#cdb9a0', FACE = '#d97757', FACE2 = '#c4633f', SPARK = '#e8875f', GLOW = '#ffe0c6', EYE = '#fff6ea';
      // antenna and its spark
      R(9, 3, 2, 2, SHELL3);
      // a four-pointed spark
      R0(9, 0, 2, 8, SPARK); R0(6, 3, 8, 2, SPARK); R0(8, 2, 4, 4, SPARK); R0(9, 3, 2, 2, GLOW);
      // ears
      R(3, 4, 3, 2, SHELL); R(4, 3, 1, 1, SHELL); R(4, 4, 1, 1, FACE);
      R(14, 4, 3, 2, SHELL); R(15, 3, 1, 1, SHELL); R(15, 4, 1, 1, FACE);
      // round shell
      R(3, 5, 14, 10, SHELL); R(2, 6, 16, 8, SHELL); R(4, 15, 12, 1, SHELL2); R(2, 12, 16, 2, SHELL2); R(3, 14, 14, 1, SHELL2);
      // face screen, turned a little the way it's walking
      const o = f ? -1 : 1;
      R(5 + o, 6, 10, 6, FACE); R(4 + o, 7, 12, 4, FACE); R(5 + o, 11, 10, 1, FACE2);
      if (blink) { R(7 + o, 9, 2, 1, EYE); R(11 + o, 9, 2, 1, EYE); }
      else if (happy) { R(7 + o, 8, 2, 1, EYE); R(6 + o, 9, 1, 1, EYE); R(9 + o, 9, 1, 1, EYE); R(11 + o, 8, 2, 1, EYE); R(10 + o, 9, 1, 1, EYE); R(13 + o, 9, 1, 1, EYE); }
      else { R(7 + o, 8, 2, 3, EYE); R(11 + o, 8, 2, 3, EYE); R(8 + o, 8, 1, 1, '#ffffff'); R(12 + o, 8, 1, 1, '#ffffff'); }
      R(X(5 + (f ? 1 : 0), 1), 10, 1, 1, '#f2a08a'); R(X(14 - (f ? 1 : 0), 1), 10, 1, 1, '#f2a08a'); // blush
      // little arm on the side it faces, and feet
      R(X(17, 2), 10, 2, 2, SHELL2);
      R(5, 16, 3, frame ? 2 : 3, FACE2); R(12, 16, 3, frame ? 3 : 2, FACE2);
    });
  };
  // a snack for Spark: a tiny chip on a green board
  SP.chip = function () {
    return make('chipsnack', 10, 10, (c, R) => {
      R(1, 1, 8, 8, '#2f8f5b'); R(1, 1, 8, 1, '#4fb87d'); R(3, 3, 4, 4, '#2b2236'); R(4, 4, 2, 2, '#55505f');
      for (let i = 2; i < 8; i += 2) { R(i, 0, 1, 1, '#ffd166'); R(i, 9, 1, 1, '#ffd166'); R(0, i, 1, 1, '#ffd166'); R(9, i, 1, 1, '#ffd166'); }
    });
  };
})(window.G);

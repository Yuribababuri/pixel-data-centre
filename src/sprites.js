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
    if (!noOutline) outline(cv, '#1b1130');
    const out = { cv, w, h, leds: meta.leds || [], fans: meta.fans || [], screens: meta.screens || [], glow: meta.glow };
    cache.set(key, out);
    return out;
  }
  SP.clear = () => cache.clear();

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
      case 'rack': return make(key, 30, 68, (c, R) => {
        box(R, 0, 0, 30, 68, 6, '#3a4152');
        R(3, 8, 24, 56, '#1e2230');
        const leds = [];
        for (let k = 0; k < 9; k++) {
          const y = 9 + k * 6;
          R(4, y, 22, 5, k % 3 === 2 ? L(color, -0.1) : color); R(4, y, 22, 1, L(color, 0.4)); R(4, y + 4, 22, 1, L(color, -0.35));
          R(6, y + 2, 8, 1, L(color, -0.5)); R(16, y + 2, 1, 1, L(color, -0.5)); R(18, y + 2, 1, 1, L(color, -0.5));
          leds.push([23, y + 2], [21, y + 2]);
        }
        R(3, 8, 1, 56, '#ffffff20'); R(5, 8, 2, 20, '#ffffff10');
        return { leds };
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
      case 'mega': return make(key, 64, 80, (c, R) => {
        const leds = [];
        for (let rr = 0; rr < 2; rr++) {
          const x = rr * 32;
          box(R, x, 0, 31, 80, 6, '#2c3242');
          R(x + 3, 8, 25, 68, '#151925');
          for (let k = 0; k < 11; k++) {
            const y = 9 + k * 6;
            R(x + 4, y, 23, 5, color); R(x + 4, y, 23, 1, L(color, 0.45)); R(x + 4, y + 4, 23, 1, L(color, -0.4));
            R(x + 6, y + 2, 10, 1, L(color, -0.55));
            leds.push([x + 24, y + 2], [x + 21, y + 2], [x + 18, y + 2]);
          }
          R(x + 3, 8, 1, 68, '#ffffff22');
        }
        return { leds, glow: '#6cc3ff' };
      });
    }
    return make(key, ch.w * 32, 32, (c, R) => box(R, 0, 0, ch.w * 32, 32, 6, color));
  };

  // ---------------------------------------------------------------- furniture
  SP.decor = function (kind) {
    const key = 'd-' + kind;
    switch (kind) {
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
        R(4, 20, 84, 30, '#6cc3ff'); R(4, 20, 84, 4, '#a3dcff'); R(18, 4, 52, 20, '#5aaee8'); R(22, 7, 20, 13, '#d4f1ff'); R(46, 7, 20, 13, '#d4f1ff'); R(23, 8, 6, 4, '#ffffff');
        R(0, 30, 6, 8, '#ffd166'); R(86, 30, 6, 8, '#ff6b6b'); R(4, 38, 84, 4, '#4a90c8');
        R(12, 46, 16, 14, '#22222c'); R(64, 46, 16, 14, '#22222c'); R(16, 50, 8, 6, '#8a8a9a'); R(68, 50, 8, 6, '#8a8a9a');
      });
    }
    const D = G.DECOR[kind] || { w: 1, h: 1 };
    return make(key, D.w * 32 - 4, D.h * 32 - 4, (c, R) => box(R, 0, 0, D.w * 32 - 4, D.h * 32 - 4, 6, '#aaaaaa'));
  };

  // ---------------------------------------------------------------- characters
  G.LOOK = {
    skin: ['#ffe0c7', '#f5c9a3', '#e0a77a', '#c68654', '#9a6440', '#6b4128'],
    hair: ['#2b2236', '#6b4128', '#c68642', '#f2d16b', '#e86a5a', '#ff8fc7', '#8f7bff', '#5ee6c8', '#f4f4f8'],
    hairStyle: ['short', 'long', 'bun', 'spiky', 'bob', 'cap'],
    shirt: ['#ff7b9c', '#5ee6c8', '#ffd166', '#6cc3ff', '#9b7bff', '#ff9f43', '#7dd87d', '#f4f4f8', '#3d3d4a'],
    pants: ['#3b4a7a', '#2b2236', '#7a5a3c', '#5b8c5a', '#8e7dbe', '#c8c8d0'],
    extra: ['none', 'glasses', 'headphones', 'bow'],
  };
  G.defaultLook = () => ({ skin: 1, hair: 6, hairStyle: 0, shirt: 0, pants: 0, extra: 2 });

  // 24x34 chibi. dir: down/up/left/right, frame: 0 idle, 1 & 2 walking
  SP.person = function (look, dir, frame) {
    const key = `p-${JSON.stringify(look)}-${dir}-${frame}`;
    return make(key, 24, 34, (c, R) => {
      const skin = G.LOOK.skin[look.skin], hair = G.LOOK.hair[look.hair], shirt = G.LOOK.shirt[look.shirt], pants = G.LOOK.pants[look.pants];
      const hs = G.LOOK.hairStyle[look.hairStyle], ex = G.LOOK.extra[look.extra];
      const hairD = L(hair, -0.25), hairL = L(hair, 0.3), skinD = L(skin, -0.15), shirtD = L(shirt, -0.25), shirtL = L(shirt, 0.25), pantsD = L(pants, -0.3);
      const side = dir === 'left' || dir === 'right';
      const step = frame === 1 ? 1 : frame === 2 ? -1 : 0;
      // legs
      if (side) {
        R(9 + step, 27, 5, 5, pants); R(10 - step, 27, 5, 5, pantsD);
        R(8 + step * 2, 31, 6, 3, '#3d2b2b'); R(10 - step * 2, 31, 6, 3, '#2b1e1e');
      } else {
        R(7, 27 - Math.max(0, step), 4, 5, pants); R(13, 27 - Math.max(0, -step), 4, 5, pants);
        R(7, 27, 1, 4, pantsD); R(16, 27, 1, 4, pantsD);
        R(6, 31 - Math.max(0, step), 5, 3, '#3d2b2b'); R(13, 31 - Math.max(0, -step), 5, 3, '#3d2b2b');
      }
      // body
      R(6, 18, 12, 10, shirt); R(6, 18, 12, 2, shirtL); R(6, 26, 12, 2, shirtD);
      if (!side) { R(11, 19, 2, 3, shirtL); }
      // arms
      if (side) { R(10 - step * 2, 19, 4, 7, shirtD); R(10 - step * 2, 26, 4, 2, skin); }
      else { R(3, 19 + step, 3, 7, shirtD); R(18, 19 - step, 3, 7, shirtD); R(3, 26 + step, 3, 2, skin); R(18, 26 - step, 3, 2, skin); }
      // head
      R(4, 4, 16, 15, skin); R(5, 3, 14, 1, skin); R(4, 17, 16, 2, skinD);
      const flip = dir === 'left';
      const X = (x, w) => (flip ? 24 - x - w : x);
      // hair
      if (dir === 'up') {
        R(3, 2, 18, 15, hair); R(4, 1, 16, 2, hairL); R(5, 4, 4, 2, hairL);
        if (hs === 'long') R(3, 14, 18, 8, hair); if (hs === 'bun') { R(8, -1, 8, 5, hair); R(9, -1, 6, 1, hairL); }
        if (hs === 'bob') R(3, 14, 18, 4, hairD);
      } else {
        R(3, 1, 18, 6, hair); R(4, 0, 16, 2, hairL); R(3, 6, 3, 6, hair); R(18, 6, 3, 6, hair);
        if (side) R(X(12, 9), 2, 9, 12, hair);
        if (!side) { R(6, 6, 5, 2, hair); R(14, 6, 3, 2, hair); }
        if (hs === 'long') { R(2, 6, 4, 16, hair); R(18, 6, 4, 16, hair); R(2, 20, 4, 2, hairD); R(18, 20, 4, 2, hairD); }
        if (hs === 'bun') { R(8, -3, 8, 5, hair); R(9, -3, 6, 1, hairL); }
        if (hs === 'spiky') { R(4, -2, 3, 3, hair); R(9, -3, 3, 3, hair); R(14, -2, 3, 3, hair); R(18, 0, 3, 3, hair); }
        if (hs === 'bob') { R(2, 6, 4, 11, hair); R(18, 6, 4, 11, hair); R(2, 15, 20, 2, hairD); }
      }
      if (hs === 'cap') { const cap = shirtD; R(3, 0, 18, 5, cap); R(4, -1, 16, 2, L(cap, 0.3)); if (dir === 'down') R(3, 4, 18, 3, L(cap, -0.2)); else if (side) R(X(18, 6), 4, 6, 2, L(cap, -0.2)); }
      // face
      if (dir !== 'up') {
        const ey = 10;
        if (side) { R(X(15, 2), ey, 2, 4, '#2b1e2e'); R(X(15, 1), ey, 1, 1, '#ffffff'); R(X(16, 2), ey + 5, 2, 1, '#ff9aa8'); R(X(18, 1), ey + 3, 1, 1, skinD); }
        else {
          R(7, ey, 3, 4, '#2b1e2e'); R(14, ey, 3, 4, '#2b1e2e'); R(7, ey, 1, 1, '#ffffff'); R(14, ey, 1, 1, '#ffffff');
          R(5, ey + 4, 3, 1, '#ff9aa8'); R(16, ey + 4, 3, 1, '#ff9aa8'); R(11, ey + 5, 2, 1, '#b5525e');
        }
        if (ex === 'glasses') { if (side) R(X(13, 6), ey - 1, 6, 1, '#2b2236'); else { R(5, ey - 1, 6, 1, '#2b2236'); R(13, ey - 1, 6, 1, '#2b2236'); R(5, ey - 1, 1, 6, '#2b2236'); R(10, ey - 1, 1, 6, '#2b2236'); R(13, ey - 1, 1, 6, '#2b2236'); R(18, ey - 1, 1, 6, '#2b2236'); R(5, ey + 4, 6, 1, '#2b2236'); R(13, ey + 4, 6, 1, '#2b2236'); } }
      }
      if (ex === 'headphones') { R(2, 1, 20, 2, '#3d3d4a'); if (!side || dir) { R(1, 8, 4, 6, '#ff7b9c'); R(19, 8, 4, 6, '#ff7b9c'); } }
      if (ex === 'bow') { R(X(15, 7), 0, 3, 4, '#ff5d8f'); R(X(19, 3), 0, 3, 4, '#ff5d8f'); R(X(18, 2), 1, 2, 2, '#ffd1e0'); }
    });
  };

  // the office cat-bot mascot (16x14)
  SP.cat = function (dir, frame) {
    return make('cat-' + dir + frame, 18, 16, (c, R) => {
      const f = dir === 'left';
      const X = (x, w) => (f ? 18 - x - w : x);
      R(2, 5, 13, 8, '#f8f8ff'); R(2, 3, 3, 3, '#f8f8ff'); R(12, 3, 3, 3, '#f8f8ff'); R(3, 4, 1, 1, '#ffb3c6'); R(13, 4, 1, 1, '#ffb3c6');
      R(X(5, 2), 7, 2, 3, '#2b2236'); R(X(10, 2), 7, 2, 3, '#2b2236'); R(X(7, 3), 10, 3, 1, '#ff8fab');
      R(3, 13, 3, 2 + (frame ? 1 : 0), '#d0d0e0'); R(11, 13, 3, 3 - (frame ? 1 : 0), '#d0d0e0');
      R(X(15, 2), 7 - frame, 2, 4, '#f8f8ff');
      R(8, 0, 1, 3, '#9b7bff');
      R(2, 11, 13, 2, '#dedef0');
    });
  };
})(window.G);

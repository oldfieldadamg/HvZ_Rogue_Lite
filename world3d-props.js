'use strict';
// V28: our own scenery (3D view). Drawn after photos of the real things and built only from the shared basic shapes of
// world3d-env.js, so a map full of it costs no extra draw calls. Each entry is (o, s, f, len, wd) like OB there:
// f.a(shape, x, y, z, sx, sy, sz, colour, rx, rz, ry); the long side runs along x, the front faces +z.
// live(kind, x, y, z, size) marks a spot that moves: fire, smoke, steam (world3d-mood.js).
function World3DProps({ add, fr, lamp, hash, live, X9, env }) {
  const H = Math.PI / 2, BL = '#17181d', ST = '#aeb8c2', ST2 = '#7f8a95', DK = '#2c3038', W1 = '#b98c58', W2 = '#8a6236', W3 = '#6b4a28', CR = '#f1ead8', OR = '#ff7a1a', YE = '#ffc93c', RD = '#c8322b', BU = '#2b6fd8';
  const PM = [-1, 1], pick = (l, n) => l[Math.floor(hash(n) * l.length)];
  const wheel = (f, x, z, r, w, hub) => f.a('cyl', x, r, z, r, w, r, BL, H).a('cyl', x, r, z, r * 0.55, w + 1.2, r * 0.55, hub || '#c3cad2', H).a('cyl', x, r, z, r * 0.2, w + 2, r * 0.2, DK, H);
  const legs = (f, w, d, h, t, c, x0, z0) => { for (const a of PM) for (const b of PM) f.a('box', (x0 || 0) + a * (w / 2 - t / 2), h / 2, (z0 || 0) + b * (d / 2 - t / 2), t, h, t, c); };
  const dart = (f, x, y, z, c, r2, rz) => f.a('cyl', x, y, z, 1.7, 9, 1.7, c, 0, H + (rz || 0), r2 || 0);
  const stripes = (f, x, y, z, w, h, d, n, a, b) => { for (let i = 0; i < n; i++) f.a('box', x + ((i + 0.5) / n - 0.5) * w, y, z, w / n, h, d, i % 2 ? a : b); };
  const pallet = (f, x, y, z, w, d) => { for (let i = 0; i < 5; i++) f.a('box', x + (i / 4 - 0.5) * (w - 7), y + 6.2, z, 7.4, 1.8, d, i % 2 ? W1 : '#c79a66'); for (const b of [-1, 0, 1]) f.a('box', x, y + 3.2, z + b * (d / 2 - 3), w, 4.4, 5, W2); };
  const barrel = (f, x, z, r, h, c) => { f.a('cyl', x, h / 2, z, r, h, r, c); for (const y of [0.04, 0.34, 0.66, 0.96]) f.a('cyl', x, h * y, z, r * 1.07, 2.2, r * 1.07, y > 0.9 || y < 0.1 ? ST2 : c); f.a('cyl', x + r * 0.45, h + 1, z, r * 0.16, 2, r * 0.16, DK); };
  const cart = (f, x, y, z, k, tilt) => { const a = (q, X, Y, Z, w, h, d, c, rz) => f.a(q, x + X * k, y + Y * k, z + Z * k, w * k, h * k, d * k, c, 0, (rz || 0) + (tilt || 0)); a('box', 0, 12, 0, 22, 1.6, 14, ST2); for (const b of PM) { a('box', 0, 25, b * 8, 26, 1.8, 1.4, ST); a('box', 0, 18.5, b * 7.5, 24, 1.4, 1.2, ST); for (let i = 0; i < 5; i++) a('box', -10 + i * 5, 18.5, b * 7.6, 1.2, 13, 1, ST); a('box', -14, 28, b * 7, 9, 1.6, 1.4, RD, -0.5); for (const c of PM) a('ball', c * 9, 2.4, b * 6, 2.4, 2.4, 1.6, BL); a('box', -9, 7, b * 6, 1.4, 10, 1.4, ST2); } a('box', 12.6, 19, 0, 1.4, 13, 15, ST); a('box', -17.5, 30, 0, 2.6, 2.6, 16, RD); };
  const bench = (f, x, z, w, r2) => f.a('box', x, 11, z, w, 3, 10, W1, 0, 0, r2).a('box', x, 5, z, w * 0.7, 10, 4, W3, 0, 0, r2);

  const glyph = (f, g, x, y, z, k, c) => { const G = { P: '110101110100100' }[g]; for (let r = 0; r < 5; r++) for (let j = 0; j < 3; j++) if (G[r * 3 + j] === '1') f.a('box', x + (j - 1) * k, y + (2 - r) * k, z, k, k, 1.4, c); };

  return {
    // ---- backyard ----
    doghouse(o, s, f) {
      const c = pick(['#b5472f', '#3f6fa8', '#5d8a4a'], s); f.a('box', 0, 4, 0, 62, 5, 62, W3); f.a('box', 0, 24, 0, 52, 36, 52, c); for (let y = 12; y < 42; y += 6) f.a('box', 0, y, 0, 53, 1, 53, '#5a2a1e');
      for (const a of PM) for (const b of PM) f.a('box', a * 25, 24, b * 25, 4.6, 36, 4.6, CR);
      f.a('roof', 0, 41, 0, 52, 25, 52, c, 0, 0, H).a('roof', 0, 42, 0, 68, 29, 70, '#4a3a34', 0, 0, H).a('roof', 0, 38, 25.4, 3, 30, 66, CR, 0, 0, H).a('roof', 0, 38, 26.4, 3, 25, 55, c, 0, 0, H);
      f.a('cyl', 0, 26, 26.2, 15, 2.4, 15, CR, H).a('box', 0, 16, 26.2, 30, 20, 2.4, CR).a('cyl', 0, 26, 26.8, 12, 2.4, 12, '#150f0c', H).a('box', 0, 16, 26.8, 24, 20, 2.4, '#150f0c');
      f.a('box', 0, 50, 29, 15, 3.4, 2, '#ffffff'); for (const a of PM) for (const b of PM) f.a('ball', a * 7.6, 50 + b * 1.9, 29, 2.7, 2.5, 1.6, '#ffffff');   // the bone
      f.a('ball', -5, 22, 27, 2, 2, 1, '#ffe08a').a('ball', 5, 22, 27, 2, 2, 1, '#ffe08a').a('cyl', 25, 3, 37, 8, 6, 8, RD).a('cyl', 25, 6, 37, 6, 1.4, 6, '#7a4a20').a('ball', -24, 4, 38, 4, 4, 4, '#c8e04a');
    },
    woodpile(o, s, f, len, wd) {
      const L = len - 34, x0 = -15, r = 5.4, n = Math.floor(L / (r * 2)); for (const a of PM) for (const b of PM) f.a('box', x0 + a * (L / 2 + 2), b > 0 ? 25 : 30, b * (wd / 2 - 4), 5, b > 0 ? 50 : 60, 5, W3);
      for (let j = 0; j < 4; j++) for (let i = 0; i < n - (j % 2); i++) { const q = hash(s + i * 3 + j * 17), x = x0 - L / 2 + r + (i + (j % 2) / 2) * r * 2; f.a('cyl', x, 6 + j * 9.4, q * 3 - 1.5, r, wd - 12, r, q < 0.4 ? '#5e4129' : '#6f4e30', H).a('cyl', x, 6 + j * 9.4, q * 3 - 1.5, r * 0.8, wd - 10.6, r * 0.8, q < 0.5 ? '#d9b178' : '#c99a5e', H); }
      f.a('box', x0, 56, 0, L + 16, 3, wd + 10, '#5f6d63', 0.24).a('box', x0, 58.4, 0, L + 18, 1.4, 4, '#7d8d82', 0.24);
      const u = len / 2 - 15; f.a('cyl', u, 8, 2, 12, 16, 12, '#6f4e30').a('cyl', u, 16.4, 2, 10.4, 1.4, 10.4, '#dcb880').a('box', u - 4, 31, 2, 3, 32, 3, W1, 0, 0.4).a('box', u + 1.5, 19, 2, 11, 8, 3.4, '#c3cad2', 0, 0.4).a('box', u - 2.5, 20.6, 2, 5, 8.4, 4.4, RD, 0, 0.4);
    },
    cans(o, s, f) {
      for (const [x, z, k] of [[-15, 0, 1], [13, 3, 0.92]]) { const h = 38 * k, r = 13 * k; f.a('cyl', x, h / 2, z, r, h, r, '#8c98a4'); for (let i = 0; i < 10; i++) f.a('box', x + Math.cos(i * 0.628) * r, h / 2, z + Math.sin(i * 0.628) * r, 1.6, h - 4, 1.6, '#a7b2bd'); f.a('cyl', x, h, z, r * 1.12, 3, r * 1.12, '#a7b2bd'); if (x < 0) f.a('cone', x, h + 4, z, r * 1.1, 6, r * 1.1, '#8c98a4').a('box', x, h + 8, z, 8, 2.4, 2.4, DK); else f.a('ball', x, h, z, r * 0.95, 7, r * 0.95, '#2a2d33'); }
      f.a('ball', 29, 9, -9, 10, 10, 9, '#2a2d33').a('cone', 29, 20, -9, 3, 6, 3, '#2a2d33').a('cyl', 24, 2, 21, 14, 3, 14, '#a7b2bd', 0.12);
      const x = 13, y = 39, z = 3; f.a('ball', x, y + 6, z, 7, 7, 6.4, '#7e8288').a('ball', x, y + 16, z + 3, 6, 5.4, 5.4, '#8d9198').a('box', x, y + 16.6, z + 7.4, 10, 3, 2.4, '#1e1f24').a('ball', x, y + 14, z + 8.4, 2.4, 2, 2.4, '#e8e6e0').a('ball', x, y + 14.8, z + 10.6, 0.9, 0.9, 0.9, BL);   // a raccoon, of course
      for (const a of PM) f.a('ball', x + a * 4.6, y + 20.6, z + 2, 2, 2.4, 1.4, '#5a5e64').a('ball', x + a * 2.6, y + 16.8, z + 8.8, 1, 1, 0.6, '#ffffff').a('ball', x + a * 5, y + 3, z + 6, 2, 1.8, 2.4, '#1e1f24'); for (let i = 0; i < 4; i++) f.a('ball', x - 8 - i * 3, y + 2 + i * 1.4, z - 4, 2.8, 2.8, 2.8, i % 2 ? '#1e1f24' : '#8d9198');
    },
    // ---- frozen lake ----
    icehut(o, s) {
      const X = o.x + o.w / 2, Z = o.y + o.h / 2, w = o.w - 6, d = o.h - 10, f = fr(X, Z, 0), c = pick(['#2f62a8', '#d9a21b', '#b5372c', '#2f7a52'], s), c2 = { '#2f62a8': '#274f87', '#d9a21b': '#b98812', '#b5372c': '#93281f', '#2f7a52': '#246141' }[c];
      for (const b of PM) f.a('box', 0, 3, b * d * 0.34, w + 14, 4, 5, W3).a('box', w / 2 + 9, 6.4, b * d * 0.34, 12, 3.4, 5, W3, 0, 0.6);
      f.a('box', 0, 29, 0, w, 46, d, c); const n = Math.round(w / 8); for (let i = 0; i < n; i++) f.a('box', ((i + 0.5) / n - 0.5) * w, 29, 0, 2, 45, d + 1.4, c2); for (const a of PM) for (const b of PM) f.a('box', a * w / 2, 29, b * d / 2, 4.4, 47, 4.4, CR);
      f.a('box', 0, 54, 0, w + 14, 4, d + 16, '#59636e', 0.09).a('box', 0, 56, 0, w + 10, 2, d + 12, '#6f7a86', 0.09);
      f.a('box', w * 0.2, 25, d / 2 + 0.6, 24, 38, 3, W2).a('box', w * 0.2, 25, d / 2 + 1.6, 19, 33, 3, W1).a('lit', w * 0.2, 34, d / 2 + 2.4, 10, 9, 3, '#ffdf9a').a('ball', w * 0.2 + 7, 22, d / 2 + 3.6, 1.6, 1.6, 1.6, YE);
      f.a('box', -w * 0.24, 33, d / 2 + 0.6, 22, 18, 3, CR).a('lit', -w * 0.24, 33, d / 2 + 1.4, 18, 14, 3, '#ffdf9a').a('box', -w * 0.24, 33, d / 2 + 2.2, 1.8, 14, 3, CR).a('box', -w * 0.24, 33, d / 2 + 2.2, 18, 1.8, 3, CR);
      f.a('cyl', -w * 0.3, 68, -d * 0.2, 3.6, 28, 3.6, '#4a5058').a('cyl', -w * 0.3, 83, -d * 0.2, 5.6, 1.6, 5.6, '#30343a').a('cone', -w * 0.3, 87, -d * 0.2, 6, 5, 6, '#30343a');
      f.a('cyl', w * 0.42, 74, -d * 0.3, 1.1, 40, 1.1, ST).a('box', w * 0.42 - 9, 88, -d * 0.3, 17, 10, 1, OR).a('ball', w * 0.42, 95, -d * 0.3, 2, 2, 2, YE);
      const u = -w * 0.26, v = d / 2 + 19; f.a('disc', u, 1.4, v, 9, 1, 7, '#dff1fb').a('disc', u, 1.8, v, 6.6, 1, 5, '#123a5c').a('box', u, 6, v, 22, 1.8, 2.4, W1).a('cyl', u - 7, 11, v, 0.8, 14, 0.8, DK).a('box', u - 2.6, 17, v, 8, 5, 0.8, RD).a('cyl', w * 0.44, 6, v - 4, 6.4, 12, 6.4, '#e8edf2').a('cyl', w * 0.44, 12.2, v - 4, 5.6, 1, 5.6, '#4d86b0').a('ball', w * 0.44, 13, v - 4, 5, 2, 2.4, '#8fb4c8');
      lamp(X - w * 0.24, 0, Z + d / 2 + 22, '#ffd08a', 84, 0.7); live('smoke', X - w * 0.3, 112, Z - d * 0.1, 1);
    },
    rowboat(o, s, f, len, wd) {
      const c = pick(['#2f7a7a', '#b5372c', '#e0a93a'], s), L = len * 0.62, W = wd * 0.4; f.a('box', -6, 4, 0, L, 3, W * 1.5, W3);
      for (const b of PM) { f.a('box', -6, 11, b * W, L, 17, 3, c, b * 0.3).a('box', -6, 19.4, b * (W + 2.6), L + 2, 3, 4.4, CR); f.a('box', L / 2 + 3, 12, b * W * 0.56, 24, 17, 3, c, b * 0.2, 0, b * 0.74).a('box', L / 2 + 3, 20, b * W * 0.6, 27, 3, 4.4, CR, 0, 0, b * 0.74); }
      f.a('box', -6 - L / 2, 11, 0, 3, 17, W * 2, c).a('box', -6 - L / 2, 19.6, 0, 4, 3, W * 2.2, CR); for (const u of [-0.3, 0.12]) f.a('box', u * L - 4, 15, 0, 9, 2.4, W * 1.9, W1);
      for (const b of PM) f.a('cyl', -4, 22.6, b * W * 0.5, 1.3, len * 0.66, 1.3, W1, 0, H - 0.05, b * 0.12).a('box', -len * 0.4, 21, b * W * 0.5 + b * len * 0.04, 17, 1.6, 7, '#d8b27a', 0, 0, b * 0.12); f.a('tire', L * 0.3, 21, 0, 9, 7, 9, '#f2f2ee').a('box', L * 0.3, 21.4, 7, 5, 4.4, 5, RD).a('box', L * 0.3, 21.4, -7, 5, 4.4, 5, RD);
    },
    // ---- mud bowl (the lake map in the normal look) ----
    mudtruck(o, s, f, len, wd) {
      const c = pick(['#d9702a', '#4f7fb0', '#7fae3a'], s), M = '#5a4024', M2 = '#6e5030'; for (const a of [-0.31, 0.31]) for (const b of PM) { const x = a * len, z = b * (wd / 2 - 7); f.a('cyl', x, 16, z, 16, 13, 16, BL, H).a('cyl', x, 16, z, 8, 14, 8, '#d2d8de', H).a('cyl', x, 16, z, 3, 15, 3, RD, H); for (let i = 0; i < 10; i++) f.a('box', x + Math.cos(i * 0.628) * 15.6, 16 + Math.sin(i * 0.628) * 15.6, z, 5, 3, 14, i % 3 ? '#24252b' : M, 0, i * 0.628 + H); }
      for (const b of PM) f.a('box', 0, 25, b * 9, len - 16, 4, 4, DK); for (const a of PM) f.a('cyl', a * len * 0.31, 17, 0, 3, wd - 14, 3, DK, H).a('cyl', a * len * 0.24, 23, 9, 1.8, 16, 1.8, YE, 0, a * 0.5).a('cyl', a * len * 0.24, 23, -9, 1.8, 16, 1.8, YE, 0, a * 0.5);
      const W = wd - 20; f.a('box', 0, 34, 0, len - 8, 12, W, c).a('rbox', len * 0.32, 42, 0, len * 0.28, 7, W - 1, c).a('rbox', len * 0.06, 51, 0, len * 0.3, 22, W - 4, '#22384a').a('rbox', len * 0.06, 62, 0, len * 0.23, 3.6, W - 3, c).a('box', -len * 0.3, 41, 0, len * 0.34, 2, W - 5, '#25282d'); for (const b of PM) f.a('box', -len * 0.28, 43, b * (W / 2 - 1.6), len * 0.38, 8, 3, c).a('lit', len / 2 - 3.6, 36, b * (W / 2 - 5), 2, 6, 6, '#fff2c4');
      f.a('cyl', -len * 0.1, 58, 0, 1.8, W, 1.8, DK, H); for (const b of PM) f.a('cyl', -len * 0.1, 49, b * (W / 2 - 1), 1.8, 20, 1.8, DK); for (let i = 0; i < 4; i++) f.a('lit', -len * 0.1 + 2, 62, (i / 3 - 0.5) * (W - 7), 4, 5, 5, '#ffe9a0').a('box', len * 0.34, 46, 0, 8, 5, 9, ST2);
      for (let i = 0; i < 9; i++) f.a('ball', (hash(s + i) - 0.5) * len * 0.86, 29 + hash(s + i * 3) * 7, W / 2, 4 + hash(s + i * 5) * 6, 3 + hash(s + i) * 3, 1.4, i % 2 ? M : M2); for (const a of PM) for (const b of PM) f.a('ball', a * len * 0.31, 0, b * (wd / 2 - 5), 19, 5, 11, M);
    },
    haybales(o, s, f, len, wd) {
      const bale = (x, y, z, r) => { f.a('box', x, y + 9, z, 38, 17, 21, '#d9b04a', 0, 0, r).a('box', x, y + 9, z, 38.6, 13, 21.6, '#e6c264', 0, 0, r); for (const u of PM) f.a('box', x + u * 9 * Math.cos(r), y + 9, z - u * 9 * Math.sin(r), 1.6, 18, 22.6, '#9a4a2a', 0, 0, r); };
      const n = Math.max(2, Math.round(len / 42)); for (let i = 0; i < n; i++) bale(((i + 0.5) / n - 0.5) * (len - 4), 0, (hash(s + i) - 0.5) * 5, (hash(s + i * 3) - 0.5) * 0.12); for (let i = 0; i < n - 1; i++) bale(((i + 1) / n - 0.5) * (len - 4), 17.5, 0, (hash(s + i * 5) - 0.5) * 0.3);
      for (let i = 0; i < 12; i++) f.a('box', (hash(s + i) - 0.5) * len, 1, wd * 0.4 + hash(s + i * 3) * 13, 9, 1, 1.2, '#e6c264', 0, 0, i); f.a('cyl', -len * 0.2, 44, 0, 1.2, 20, 1.2, DK).a('box', -len * 0.2 + 9, 49, 0, 17, 11, 1, '#ffffff').a('box', -len * 0.2 + 5, 51.6, 0.6, 8.5, 5.5, 1, BL).a('box', -len * 0.2 + 13.4, 46.2, 0.6, 8.5, 5.5, 1, BL);
    },
    // ---- dart factory and warehouse ----
    dartpress(o, s, f, len, wd) {
      const d = wd - 8; f.a('box', 0, 11, 0, len - 6, 22, d, '#2d6a8c'); stripes(f, 0, 21, d / 2 + 0.6, len - 8, 4, 1.4, Math.round(len / 9), '#1a1a1c', '#e8b70a'); f.a('box', 0, 24, 0, len - 2, 3, d + 3, '#d5dbe0');
      f.a('box', -len * 0.36, 40, 0, 26, 30, d - 6, '#3b86ae').a('box', len * 0.1, 40, 0, 12, 34, d - 4, '#3b86ae'); for (const b of PM) for (const y of [31, 49]) f.a('cyl', -len * 0.12, y, b * (d / 2 - 9), 2.4, len * 0.42, 2.4, '#dfe5ea', 0, H);
      f.a('box', -len * 0.12, 40, 0, 13, 27, d - 12, '#8f9aa5').a('box', -len * 0.2, 40, 0, 9, 24, d - 14, '#717c87'); for (const y of [34, 40, 46]) for (const b of [-0.3, 0, 0.3]) dart(f, -len * 0.065, y, b * d, OR);
      f.a('cyl', len * 0.28, 39, 0, 9, len * 0.28, 9, '#c9d0d6', 0, H).a('cyl', len * 0.24, 39, 0, 10.4, 5, 10.4, RD, 0, H).a('cyl', len * 0.34, 39, 0, 10.4, 5, 10.4, RD, 0, H).a('box', len * 0.43, 39, 0, 14, 26, d - 10, '#2d6a8c');
      f.a('cyl', len * 0.24, 54, 0, 4, 12, 4, ST).a('cone', len * 0.24, 68, 0, 16, 20, 16, '#e3e8ec', Math.PI).a('cyl', len * 0.24, 79, 0, 16.6, 4, 16.6, ST).a('ball', len * 0.24, 80, 0, 14, 7, 14, OR);   // foam goes in the top
      f.a('box', -len * 0.39, 62, d / 2 - 4, 3, 18, 3, DK).a('box', -len * 0.39, 72, d / 2 - 3, 21, 15, 4, DK).a('lit', -len * 0.39, 72, d / 2 - 0.6, 17, 11, 1.2, '#7ff0c0').a('cyl', len * 0.1, 64, 0, 1.6, 16, 1.6, DK).a('lit', len * 0.1, 74, 0, 5, 6, 5, '#ffb020');
      f.a('box', -len * 0.12, 16, d / 2 + 3, 26, 4, 10, '#d5dbe0', 0.5); for (let i = 0; i < 9; i++) dart(f, -len * 0.12 + (hash(s + i) - 0.5) * 24, 15 + hash(s + i * 3) * 4, d / 2 + 3 + hash(s + i * 5) * 5, [OR, '#2b8fe0', '#d62828'][i % 3], hash(s + i * 7) * 3);
    },
    forklift(o, s, f, len, wd) {
      const k = wd / 46, Y = '#f0b41c', Y2 = '#c98f0e'; for (const b of PM) { wheel(f, 9, b * 15 * k, 9, 9, Y2); wheel(f, -26, b * 14 * k, 7, 8, Y2); }
      f.a('box', -9, 15, 0, 50, 12, 25 * k, DK).a('rbox', -26, 24, 0, 24, 24, 31 * k, Y).a('box', -4, 22, 0, 24, 9, 29 * k, Y).a('box', -38, 20, 0, 4, 16, 27 * k, DK).a('box', -17, 34, 0, 13, 5, 16 * k, BL).a('box', -24, 42, 0, 4, 15, 16 * k, BL).a('cyl', 3, 34, 0, 1.4, 16, 1.4, DK, 0, 0.5).a('tire', 0, 42, 0, 6, 5, 6, BL, 0, 0.5);
      for (const b of PM) f.a('box', 9, 44, b * 14 * k, 3, 46, 3, DK, 0, 0.14).a('box', -31, 48, b * 14 * k, 3, 38, 3, DK, 0, -0.1); for (let i = 0; i < 6; i++) f.a('box', -30 + i * 7.4, 67, 0, 2.6, 2.4, 30 * k, DK); for (const b of PM) f.a('box', -12, 67, b * 14 * k, 42, 3, 3, DK); f.a('lit', -30, 71, 0, 6, 6, 6, '#ff9a1a');
      for (const b of PM) f.a('box', 21, 40, b * 8 * k, 4, 76, 4, '#59636e').a('box', 34, 7, b * 7 * k, 28, 2, 5, '#9aa4ae'); for (const y of [20, 48, 77]) f.a('box', 21, y, 0, 4.4, 4, 20 * k, '#59636e'); f.a('box', 24, 15, 0, 2, 18, 24 * k, '#9aa4ae');
      f.a('box', 37, 19, 0, 22, 21, 27 * k, '#c49660').a('box', 37, 19.4, 0, 5, 21.4, 27.6 * k, '#e6d6ae').a('box', 37, 34, 2, 16, 10, 18 * k, '#b98a54', 0, 0, 0.2);
    },
    pallets(o, s, f, len, wd) {
      pallet(f, -len * 0.16, 0, 0, len * 0.62, wd - 6); const x0 = -len * 0.16, w = len * 0.19; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (let y = 0; y < (i === 2 ? 1 : 2); y++) f.a('box', x0 + (i - 1) * w, 16 + y * 17, (j - 0.5) * (wd - 10) / 2, w - 1.4, 16, (wd - 12) / 2, ['#c49660', '#b98a54', '#d0a672'][(i + j + y) % 3]).a('box', x0 + (i - 1) * w, 16 + y * 17, (j - 0.5) * (wd - 10) / 2, 3.4, 16.4, (wd - 11) / 2, '#ead9ae');
      f.a('box', x0 - w * 0.5, 41.4, 0, 3, 1, wd - 8, BU).a('box', x0 - w * 0.5, 25, wd / 2 - 5.4, 3, 34, 1, BU); barrel(f, len * 0.33, -wd * 0.2, 13, 38, '#2f6fb0'); barrel(f, len * 0.36, wd * 0.24, 12, 36, pick(['#c8322b', '#3f8a55'], s)); for (let i = 0; i < 4; i++) dart(f, x0 + w + (i - 1.5) * 5, 26 + (i % 2) * 2, (hash(s + i) - 0.5) * 14, i % 2 ? OR : '#2b8fe0', hash(s + i) * 3);
    },
    // ---- mall lot and garage ----
    car2(o, s, f0, len, wd) {
      const c = o.color || '#c8322b', q = hash(s) < 0.5 ? 1 : -1, v = o.v !== undefined ? o.v : Math.floor(hash(s + 4) * 3), f = fr(o.x + o.w / 2, o.y + o.h / 2, (o.w > o.h ? 0 : H) + (q < 0 ? Math.PI : 0)), W = wd - 5, G = '#22384a', G2 = '#3a5a72';
      for (const a of [-0.31, 0.31]) for (const b of PM) { f.a('cyl', a * len, 10, b * (W / 2 - 2.4), 10.4, 6, 10.4, '#0d0e11', H).a('cyl', a * len, 8.6, b * (W / 2 - 1.4), 8.6, 6.4, 8.6, BL, H).a('cyl', a * len, 8.6, b * (W / 2 - 1), 4.8, 6.6, 4.8, '#d2d8de', H); }
      f.a('box', 0, 8, 0, len - 8, 5, W - 6, BL).a('box', 0, 15, 0, len - 4, 11, W, c).a('box', 0, 10.4, 0, len - 1, 4.4, W - 2, '#3a3f47');
      const glass = (x, w, h, sl) => { f.a('rbox', x, 20 + h / 2, 0, w, h + 1, W - 7, G); f.a('rbox', x, 20 + h, 0, w * 0.74, 3.6, W - 6, c); for (const u of sl) f.a('box', x + u * w, 20 + h / 2, 0, 2.6, h, W - 6.2, c); f.a('box', x + w * 0.43, 20 + h * 0.45, 0, 1.6, h * 0.66, W - 12, G2, 0, 0.34); };
      if (v === 0) { f.a('rbox', len * 0.31, 21, 0, len * 0.32, 5, W - 3, c); glass(-len * 0.11, len * 0.56, 17, [-0.2, 0.12]); f.a('box', -len * 0.1, 41, 0, len * 0.3, 1.6, W - 14, DK); }                         // hatchback
      else if (v === 1) { f.a('rbox', len * 0.33, 22, 0, len * 0.28, 7, W - 2, c); glass(len * 0.06, len * 0.3, 19, [0]); for (const b of PM) f.a('box', -len * 0.29, 24, b * (W / 2 - 1.6), len * 0.38, 9, 3.2, c); f.a('box', -len * 0.47, 23, 0, 3, 10, W - 2, c).a('box', -len * 0.29, 21, 0, len * 0.36, 1.6, W - 7, '#25282d').a('box', -len * 0.36, 27, 3, 15, 11, 15, '#c49660', 0, 0, 0.3).a('tire', -len * 0.2, 25, -5, 9, 8, 9, BL); }   // pickup
      else { f.a('rbox', -len * 0.05, 29, 0, len * 0.82, 26, W - 2, c).a('box', len * 0.33, 32, 0, 6, 12, W - 7, G, 0, 0.42).a('box', len * 0.17, 33, 0, len * 0.16, 10, W - 1, G).a('box', -len * 0.2, 33, 0, len * 0.42, 10, W - 1, G).a('box', -len * 0.2, 33, 0, 3, 11, W - 0.6, c).a('box', 0, 19, 0, len * 0.84, 2.4, W + 0.6, '#eef2f5').a('rbox', len * 0.41, 21, 0, len * 0.14, 5, W - 3, c); for (const b of PM) f.a('box', -len * 0.08, 44, b * (W / 2 - 9), len * 0.5, 2, 2, DK); }   // van
      for (const b of PM) f.a('lit', len / 2 - 1.8, 17, b * (W / 2 - 6), 2.4, 4.6, 8, '#fff2c4').a('lit', -len / 2 + 1.8, 18, b * (W / 2 - 4.4), 2.4, 5.6, 6, '#e0261c').a('box', len * 0.2, 25, b * (W / 2 + 1), 4, 4, 4, c).a('box', len * 0.02, 17, b * (W / 2 + 0.2), 5, 1.4, 1, '#e4e8ec'); f.a('box', len / 2 - 0.8, 11.4, 0, 3, 5, W - 3, '#c3cad2').a('box', len / 2 - 1.6, 16.6, 0, 2.6, 3.4, W * 0.42, BL).a('box', -len / 2 + 0.8, 11.4, 0, 3, 5, W - 3, '#c3cad2').a('box', -len / 2 + 0.2, 16, 0, 2, 4.4, 10, '#f4f4ee');
    },
    cartreturn(o, s, f, len, wd) {
      const h = wd / 2 - 2; for (const b of PM) { for (const y of [12, 26]) f.a('cyl', 0, y, b * h, 1.8, len - 4, 1.8, '#c9d2da', 0, H); for (const a of [-1, 0, 1]) f.a('cyl', a * (len / 2 - 3), 13, b * h, 2, 27, 2, '#c9d2da'); f.a('cyl', -len / 2 + 3, 36, b * h, 2, 74, 2, '#c9d2da'); }
      f.a('cyl', -len / 2 + 3, 73, 0, 2, wd - 2, 2, '#c9d2da', H).a('box', -len / 2 + 3, 58, 0, 2.6, 24, wd - 7, '#1f6fc0'); for (const e of PM) { const x = -len / 2 + 3 + e * 1.7; f.a('box', x, 62, 1, 0.8, 7, 14, '#ffffff').a('box', x, 65, -8, 0.8, 2, 6, '#ffffff'); for (const b of [-3, 5]) f.a('ball', x, 55.4, b, 0.8, 2, 2, '#ffffff'); }
      for (let i = 0; i < 4; i++) cart(f, -len * 0.2 + i * 12, 0, 0, 1);
    },
    dumpster(o, s, f, len, wd) {
      const c = pick(['#2f6b4a', '#2f5f8f'], s), c2 = c === '#2f6b4a' ? '#245439' : '#254c73'; f.a('box', 0, 21, 0, len - 10, 32, wd - 8, c).a('box', 0, 36, 0, len - 5, 5, wd - 3, c2); for (let i = 0; i < 6; i++) f.a('box', ((i + 0.5) / 6 - 0.5) * (len - 14), 20, 0, 4, 30, wd - 5, c2);
      for (const a of PM) { f.a('box', a * (len / 2 - 3), 26, 0, 6, 7, wd * 0.62, c2); for (const b of PM) f.a('cyl', a * (len / 2 - 13), 3.4, b * (wd / 2 - 9), 3.6, 4, 3.6, BL, H); }
      f.a('box', -len * 0.24, 40, 0, len * 0.45, 3, wd - 2, '#3a3f47').a('box', len * 0.24, 50, -wd * 0.5, len * 0.45, 3, wd * 0.62, '#3a3f47', 1.2); f.a('ball', len * 0.14, 41, 2, 11, 9, 10, '#3a3d44').a('ball', len * 0.33, 40, -3, 10, 9, 10, '#23262b').a('box', len * 0.26, 45, 8, 17, 13, 9, '#c49660', 0.4, 0.2, 0.5).a('box', -len * 0.2, 22, wd / 2 - 2, 15, 13, 1, '#f2c21a').a('box', -len * 0.2, 22, wd / 2 - 1.4, 10, 2.4, 1, BL).a('box', -len * 0.2, 18, wd / 2 - 1.4, 10, 2.4, 1, BL);
      f.a('tire', len / 2 - 6, 9, wd / 2 + 3, 11, 9, 11, BL, 1.2); for (let i = 0; i < 3; i++) dart(f, len * 0.1 + i * 7, 27 - i * 4, wd / 2 + 1, OR, H);
    },
    booth(o, s, f, len, wd) {
      const x = -len / 2 + 24, d = wd - 10, YL = '#e8b70a'; f.a('box', x, 3, 0, 48, 6, wd, '#b9bab4').a('box', x, 18, 0, 40, 26, d, '#d8dde2').a('box', x, 27, 0, 41, 3, d + 1, YL).a('box', x, 43, 0, 37, 24, d - 3, '#2b4358').a('lit', x, 52, 0, 26, 2, d - 14, '#fff2c4'); for (const a of PM) for (const b of PM) f.a('box', x + a * 18.6, 40, b * (d / 2 - 1.4), 3.4, 32, 3.4, '#eef1f4');
      f.a('box', x, 57, 0, 50, 5, d + 10, '#59636e').a('box', x, 61, 0, 40, 3, d, '#6f7a86').a('box', x, 72, 0, 26, 20, 5, BU); glyph(f, 'P', x, 72, 3, 3.2, '#ffffff'); f.a('box', x + 4, 31, d / 2 + 3, 20, 2, 7, ST);
      const u = len / 2 - 14; f.a('box', u, 16, 0, 15, 32, 15, YL).a('box', u, 33, 0, 17, 3, 17, DK).a('lit', u, 37, 0, 5, 5, 5, '#ff5a1a'); for (let i = 0; i < 7; i++) f.a('box', u - 2 - i * 4.4, 30 + i * 9.4, 9.6, 4.4, 10.6, 2.6, i % 2 ? '#ffffff' : RD, 0, 0.44); f.a('ball', u, 28, 9.6, 5, 5, 3, DK);
    },
    // ---- forest ----
    hollowlog(o, s, f, len, wd) {
      const R = wd * 0.44, L = len - 12, B = '#5f4632', M = '#6d9a3a'; f.a('cyl', 0, R * 0.92, 0, R, L, R, B, 0, H); for (let i = 0; i < 7; i++) { const a = i * 0.9 - 0.4; f.a('box', 0, R * 0.92 + Math.sin(a) * R * 0.96, Math.cos(a) * R * 0.96, L - hash(s + i) * 16, 4, 4, i % 2 ? '#523b2a' : '#6f5540', a); }
      for (const e of PM) f.a('cyl', e * L / 2, R * 0.92, 0, R * 0.96, 3, R * 0.96, '#d2a56a', 0, H).a('cyl', e * (L / 2 + 0.6), R * 0.92, 0, R * 0.76, 3, R * 0.76, '#8a6238', 0, H).a('cyl', e * (L / 2 + 1.2), R * 0.92, 0, R * 0.62, 3, R * 0.62, '#120c08', 0, H);
      for (let i = 0; i < 6; i++) f.a('ball', ((i + 0.5) / 6 - 0.5) * L * 0.9, R * 1.76 + hash(s + i) * 2, (hash(s + i * 3) - 0.5) * R * 0.9, 13 + hash(s + i) * 6, 4.6, R * 0.5, i % 2 ? M : '#5b8431'); f.a('cyl', -L * 0.2, R * 2 + 6, -4, 4, 22, 4, B, -0.4, 0.4).a('cyl', -L * 0.2 - 4.6, R * 2 + 15.6, -8, 3, 2, 3, '#d2a56a', -0.4, 0.4);
      for (const [u, v, k] of [[0.18, 1, 1], [0.25, 1.12, 0.7], [-0.32, 1.06, 0.8]]) f.a('cyl', u * L, 5 * k, v * R + 3, 2.4 * k, 10 * k, 2.4 * k, '#f3ead6').a('ball', u * L, 10.6 * k, v * R + 3, 7 * k, 5 * k, 7 * k, '#d23a2c').a('ball', u * L + 2 * k, 14 * k, v * R + 5, 1.6 * k, 1.2 * k, 1.6 * k, '#ffffff').a('ball', u * L - 3 * k, 13 * k, v * R + 4, 1.4 * k, 1.1 * k, 1.4 * k, '#ffffff');
      for (let i = 0; i < 3; i++) f.a('cyl', -L * 0.05 + i * 9, R * (0.7 + i * 0.22), R * 0.93, 6 - i, 2, 5, i % 2 ? '#e8b15a' : '#d99a42'); for (let i = 0; i < 6; i++) f.a('cone', L * 0.42 + Math.cos(i) * 4, 7, R * 0.95 + Math.sin(i) * 4, 1.8, 17, 1.8, '#4f8a3c', Math.sin(i) * 0.7, -Math.cos(i) * 0.7);
    },
    camp(o, s, f, len, wd) {
      const c = pick(['#e07a2c', '#3f8a8a', '#c9a227'], s), x = -len * 0.2, D = wd * 0.78; f.a('box', x, 1, 0, 66, 2, D + 8, '#5d6b52').a('roof', x, 1, -3, D, 46, 60, c, 0, 0, H).a('roof', x, 1, D / 2 - 3.6, 2, 46.4, 61, '#f0e6cc', 0, 0, H).a('roof', x, 1, D / 2 - 2.8, 2, 38, 48, '#241c18', 0, 0, H).a('box', x - 10, 17, D / 2 - 0.6, 2, 38, 9, c, 0, -0.5).a('box', x, 47, -3, 3, 3, D + 4, '#f0e6cc');
      for (const a of PM) for (const b of PM) f.a('cyl', x + a * 34, 10, b * D * 0.44 - 3, 0.6, 24, 0.6, '#f0e6cc', 0, a * 0.9).a('box', x + a * 41, 3, b * D * 0.44 - 3, 2, 6, 2, YE);
      const u = len * 0.33, v = wd * 0.14; f.a('disc', u, 1.2, v, 17, 1, 17, '#2b2622'); for (let i = 0; i < 9; i++) f.a('rock', u + Math.cos(i * 0.7) * 15, 3.4, v + Math.sin(i * 0.7) * 15, 5, 4.4, 5, i % 2 ? '#8a94a0' : '#737d89', 0, 0, i); for (let i = 0; i < 4; i++) f.a('cyl', u + Math.cos(i * 1.57) * 4, 7, v + Math.sin(i * 1.57) * 4, 2.4, 18, 2.4, '#4d3524', Math.sin(i * 1.57) * -0.8, Math.cos(i * 1.57) * 0.8);
      f.a('lit', u, 7, v, 9, 5, 9, '#ff6a1a', 0.6, 0.6, 0.4); f.a('cyl', u, 5, v - 27, 5, 30, 5, '#6f4e30', 0, H).a('cyl', u, 5, v - 27, 4, 31, 4, '#d9b178', 0, H); lamp(...(f.p(u, v).slice(0, 1)), 4, f.p(u, v)[1], '#ffa040', 150, 1); live('fire', f.p(u, v)[0], 8, f.p(u, v)[1], 1);
    },
    // ---- park ----
    bandstand(o, s) {
      const R = o.r, X = o.x, Z = o.y, GR = '#2f5d4a', f = fr(X, Z, 0), P8 = (i, r) => [Math.cos(i * 0.7854 + 0.3927) * r, Math.sin(i * 0.7854 + 0.3927) * r]; f.a('oct', 0, 6, 0, R, 12, R, '#a6543c', 0, 0, 0.3927).a('oct', 0, 13, 0, R * 1.02, 3, R * 1.02, '#d9d2c2', 0, 0, 0.3927).a('oct', 0, 15, 0, R * 0.92, 2, R * 0.92, '#b98c58', 0, 0, 0.3927);
      for (let i = 0; i < 3; i++) f.a('box', 0, 2.4 + i * 4.4, R * 1.12 - i * 5, 34, 4.8, 9, '#d9d2c2');
      for (let i = 0; i < 8; i++) { const [a, b] = P8(i, R * 0.88), [a2, b2] = P8(i + 1, R * 0.88), m = [(a + a2) / 2, (b + b2) / 2], L = Math.hypot(a2 - a, b2 - b), ry = -Math.atan2(b2 - b, a2 - a); f.a('cyl', a, 46, b, 2.6, 64, 2.6, CR).a('box', a, 20, b, 7, 10, 7, GR).a('box', a, 76, b, 8, 4, 8, GR).a('box', m[0], 77, m[1], L, 5, 3, CR, 0, 0, ry);
        if (i !== 1) { f.a('box', m[0], 33, m[1], L, 2.6, 3, CR, 0, 0, ry).a('box', m[0], 20, m[1], L, 2, 2, CR, 0, 0, ry); for (let j = 1; j < 6; j++) f.a('box', a + (a2 - a) * j / 6, 26, b + (b2 - b) * j / 6, 1.4, 13, 1.4, GR); } for (let j = 0; j < 4; j++) f.a('cone', a + (a2 - a) * (j + 0.5) / 4, 71, b + (b2 - b) * (j + 0.5) / 4, 3.4, 8, 1.2, [RD, YE, BU, '#ffffff'][(i + j) % 4], Math.PI, 0, ry); }
      f.a('cone', 0, 88, 0, R * 1.14, 20, R * 1.14, GR, 0, 0, 0.3927).a('cone', 0, 101, 0, R * 0.8, 24, R * 0.8, '#3a705a', 0, 0, 0.3927).a('oct', 0, 113, 0, R * 0.26, 12, R * 0.26, CR, 0, 0, 0.3927).a('cone', 0, 125, 0, R * 0.36, 13, R * 0.36, GR, 0, 0, 0.3927).a('cyl', 0, 136, 0, 1, 12, 1, YE).a('ball', 0, 142, 0, 3, 3, 3, YE);
      f.a('cyl', 0, 27, -4, 1, 24, 1, DK).a('ball', 0, 40, -4, 2.6, 3.4, 2.6, BL).a('box', -20, 24, -14, 15, 18, 11, BL).a('cyl', -20, 26, -8, 5, 1.6, 5, '#59636e', H); lamp(X, 40, Z, '#ffd08a', R * 1.8, 0.6);
    },
    hotdogs(o, s, f, len, wd) {
      const w = len * 0.66; for (const b of PM) { f.a('tire', -w * 0.24, 11, b * (wd / 2 - 4), 11, 6, 11, BL, H); for (let i = 0; i < 4; i++) f.a('box', -w * 0.24, 11, b * (wd / 2 - 4), 1.6, 18, 1.6, RD, 0, i * 0.785); f.a('cyl', w * 0.36, 7, b * (wd / 2 - 9), 1.6, 14, 1.6, DK); }
      f.a('box', 0, 26, 0, w, 24, wd - 14, '#d23a2c').a('box', 0, 37, 0, w + 6, 3, wd - 6, '#dfe5ea').a('box', 0, 15, 0, w - 2, 3, wd - 13, YE).a('box', 0, 26, wd / 2 - 6.6, w * 0.62, 13, 1, CR); f.a('cyl', 0, 26, wd / 2 - 5.6, 3.2, 21, 3.2, '#a8452a', 0, H).a('cyl', 0, 25, wd / 2 - 6, 4.8, 17, 3, '#e8b15a', 0, H); for (let i = 0; i < 5; i++) f.a('box', -7 + i * 3.4, 28.6, wd / 2 - 3.4, 3.4, 1.2, 1, YE, 0, i % 2 ? 0.7 : -0.7);
      live('steam', ...f.p(w * 0.22, -2).slice(0, 1), 50, f.p(w * 0.22, -2)[1], 0.6); f.a('box', w * 0.22, 42, -2, w * 0.36, 8, wd - 22, ST).a('box', w * 0.22, 46.4, -2, w * 0.3, 1.4, wd - 27, '#59636e'); for (const [x, c] of [[-w * 0.38, RD], [-w * 0.28, YE], [-w * 0.18, '#ffffff']]) f.a('cyl', x, 43, 8, 2.6, 9, 2.6, c).a('cone', x, 50, 8, 2.2, 5, 2.2, c);
      f.a('box', -w / 2 - 8, 36, 0, 14, 2, 3, DK).a('box', -w / 2 - 14, 36, 0, 2.4, 2.4, wd - 18, BL); const y = 88, R = wd * 0.86; f.a('cyl', -w * 0.06, 64, -4, 1.5, 56, 1.5, '#dfe5ea').a('cone', -w * 0.06, y, -4, R, 17, R, YE); for (let i = 0; i < 4; i++) { const a = i * 1.5708, k = Math.atan2(17, R); for (let j = 0; j < 5; j++) { const t = (j + 0.5) / 5, r = R * t; f.a('box', -w * 0.06 + Math.cos(a) * r, y + 8.8 - 17 * t, -4 - Math.sin(a) * r, R / 5 + 1, 1.8, r * 0.74, RD, 0, -k, a); } } f.a('ball', -w * 0.06, y + 9, -4, 2.6, 2.6, 2.6, RD);
    },
    // ---- gym ----
    vault(o, s, f, len, wd) {
      const n = 5, L = len - 22; for (let i = 0; i < n; i++) { const w = L - i * 4.4, d = wd - 6 - i * 3.4, y = 5 + i * 8.6; f.a('box', -11, y, 0, w, 8, d, i % 2 ? '#d8a868' : '#cc9a58').a('box', -11, y + 4.2, 0, w - 2, 1, d - 2, '#8a5f30').a('box', -11, y, 0, 15, 3, d + 0.8, '#2a1c10').a('box', -11, y, 0, w + 0.8, 3, 9, '#2a1c10'); }
      const y = 5 + n * 8.6; f.a('rbox', -11, y + 1, 0, L - n * 4.4 + 4, 8, wd - 6 - n * 3.4 + 4, '#8c4a2c').a('box', -11, y - 2, 0, L - n * 4.4 + 5, 2, wd - 6 - n * 3.4 + 5, '#6e3820'); f.a('box', len / 2 - 12, 8, 0, 30, 3, wd - 10, '#2b6fd8', 0, -0.3).a('box', len / 2 - 12, 2, 0, 30, 3, wd - 10, '#cc9a58').a('box', len / 2 - 22, 7, 0, 3, 9, wd - 14, DK);
    },
    // ---- playground ----
    playtower(o, s, f, len, wd) {
      const x = -len / 2 + 27, d = wd - 8, P = '#2f8a5c'; for (const a of PM) for (const b of PM) f.a('cyl', x + a * 21, 45, b * (d / 2 - 3), 2.8, 90, 2.8, P).a('ball', x + a * 21, 90, b * (d / 2 - 3), 3.6, 3.6, 3.6, YE);
      f.a('box', x, 40, 0, 47, 4, d, '#59636e').a('roof', x, 80, 0, 56, 26, d + 12, BU, 0, 0, 0).a('roof', x, 77, 0, 53, 25, d + 9, '#1f55a8', 0, 0, 0); for (const b of PM) { f.a('box', x, 60, b * (d / 2 - 3), 42, 2.4, 2.4, YE); if (b < 0) for (let i = 0; i < 6; i++) f.a('box', x - 17 + i * 7, 51, b * (d / 2 - 3), 2, 19, 2, YE); }
      f.a('box', x, 51, d / 2 - 3, 32, 18, 2, '#f2efe6'); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) f.a('box', x + (i - 1) * 10, 47 + j * 8.4, d / 2 - 1.6, 7, 6.4, 1.4, [RD, BU, YE][(i + j) % 3]);
      const L = len - 56, h = 40, a = Math.atan2(h - 5, L - 12), S = Math.hypot(h - 5, L - 12), u = x + 23 + (L - 12) / 2; f.a('box', u, 5 + (h - 5) / 2, 0, S + 2, 3, 23, YE, 0, -a); for (const b of PM) f.a('box', u, 9.4 + (h - 5) / 2, b * 12, S + 4, 9, 3, '#ff9a2a', 0, -a); f.a('box', len / 2 - 8, 4.6, 0, 16, 3, 23, YE); for (const b of PM) f.a('box', len / 2 - 8, 7.4, b * 12, 16, 8, 3, '#ff9a2a').a('cyl', x + 26, 53, b * 12, 1.8, 24, 1.8, RD); f.a('cyl', x + 26, 65, 0, 1.8, 26, 1.8, RD, H);
      for (const b of PM) f.a('cyl', x - 25, 28, b * 9, 1.7, 60, 1.7, RD, 0, -0.1); for (let i = 0; i < 5; i++) f.a('cyl', x - 27.6 + i * 0.8, 8 + i * 8, 0, 1.5, 18, 1.5, RD, H); f.a('tire', x, 16, 0, 12, 10, 12, BL, H); for (const b of PM) f.a('cyl', x + b * 7, 32, 0, 0.7, 14, 0.7, ST);
    },
    roundabout(o, s, f0) {
      const R = o.r, f = fr(o.x, o.y, hash(s) * 3); f.a('cyl', 0, 4, 0, R * 0.3, 8, R * 0.3, DK); f.a('oct', 0, 9, 0, R, 4, R, '#2f7ab8').a('oct', 0, 11.4, 0, R * 0.9, 1.4, R * 0.9, '#4a96d2').a('oct', 0, 12.2, 0, R * 0.4, 1.2, R * 0.4, YE).a('cyl', 0, 25, 0, 3.4, 30, 3.4, RD).a('ball', 0, 41, 0, 5, 5, 5, YE);
      for (let i = 0; i < 4; i++) { const a = i * 1.5708, c = Math.cos(a), q = Math.sin(a); for (const b of PM) { const g = a + b * 0.42, X = Math.cos(g) * R * 0.88, Z = Math.sin(g) * R * 0.88; f.a('cyl', X, 23, Z, 2, 26, 2, [RD, YE][i % 2]).a('ball', X, 36, Z, 2.2, 2.2, 2.2, [RD, YE][i % 2]); } const m = R * 0.88 * Math.cos(0.42); f.a('cyl', c * m, 36, q * m, 2, R * 0.72, 2, [RD, YE][i % 2], H, 0, -a).a('cyl', c * m / 2, 36, q * m / 2, 1.6, m, 1.6, ST, 0, H, -a); }
    },
    // ---- campus and game day ----
    helpphone(o) {
      const X = o.x, Z = o.y, f = fr(X, Z, 0), B = '#1f4fa8'; f.a('cyl', 0, 2, 0, 17, 4, 17, '#b9bab4').a('oct', 0, 45, 0, 10, 84, 10, B, 0, 0, 0.3927).a('oct', 0, 88, 0, 12, 4, 12, DK, 0, 0, 0.3927).a('lit', 0, 95, 0, 11, 11, 11, '#5ab4ff', 0, 0, 0.3927).a('cone', 0, 104, 0, 12, 7, 12, DK, 0, 0, 0.3927);
      f.a('box', 0, 42, 9, 13, 24, 3, '#dfe5ea').a('cyl', 0, 36, 10.8, 3.6, 2, 3.6, RD, H).a('box', 0, 48, 10.8, 9, 5, 1, DK); 'HELP'.split('').forEach((c, i) => { const y = 78 - i * 6.4, G = { H: '101111101', E: '111110111', L: '100100111', P: '111111100' }[c]; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) if (G[r * 3 + q] === '1') f.a('box', (q - 1) * 1.8, y - r * 1.7, 9.4, 1.8, 1.7, 1, '#ffffff'); }); lamp(X, 90, Z, '#5ab4ff', 130, 0.9); lamp(X, 2, Z + 14, '#5ab4ff', 110, 0.6);
    },
    foodtruck(o, s, f, len, wd) {
      const c = pick(['#2fa3a0', '#e0703a'], s), W = wd - 6, bx = -len * 0.09, bl = len * 0.76; for (const a of [-0.28, 0.33]) for (const b of PM) wheel(f, a * len, b * (W / 2 - 3), 10, 7); f.a('box', 0, 13, 0, len - 6, 7, W - 6, DK).a('box', bx, 43, 0, bl, 56, W, c).a('box', bx, 24, 0, bl + 1, 5, W + 1, CR).a('box', bx, 71, 0, bl + 4, 4, W + 3, CR);
      f.a('rbox', len * 0.37, 32, 0, len * 0.22, 34, W - 2, c).a('box', len * 0.44, 40, 0, 9, 16, W - 7, '#22384a', 0, 0.3).a('box', len * 0.36, 40, 0, 13, 13, W - 0.6, '#22384a').a('box', len / 2 - 1.6, 14, 0, 4, 6, W, '#c3cad2'); for (const b of PM) f.a('lit', len / 2 - 1.6, 22, b * (W / 2 - 7), 3, 6, 6, '#fff2c4');
      const x = bx - 4, z = W / 2; f.a('box', x, 47, z + 0.4, 60, 26, 2, CR).a('lit', x, 47, z + 1, 55, 21, 2, '#ffdf9a').a('box', x, 34, z + 6, 64, 3, 12, ST); stripes(f, x, 65, z + 10, 64, 2, 24, 8, '#ffffff', RD, 0); for (let i = 0; i < 8; i++) f.a('box', x + ((i + 0.5) / 8 - 0.5) * 64, 62, z + 22, 8, 6, 1.6, i % 2 ? '#ffffff' : RD); for (const [u, k] of [[-20, RD], [-14, YE], [18, '#3f8a55']]) f.a('cyl', x + u, 39, z + 7, 2, 7, 2, k);
      f.a('box', bx + bl * 0.4, 44, z + 1, 15, 22, 1.6, DK); for (let i = 0; i < 4; i++) f.a('box', bx + bl * 0.4, 51 - i * 5, z + 2.2, 10 - (i % 2) * 3, 1.6, 0.8, i ? '#ffffff' : YE); f.a('box', bx - bl * 0.3, 77, -4, 15, 9, 15, ST);
      const g = bx + 8; f.a('box', g, 77, 0, 5, 9, 5, DK).a('tire', g, 97, 0, 21, 17, 21, '#d99a4a', H).a('tire', g, 97.4, 2.6, 20, 15, 20, '#ff8ab8', H); for (let i = 0; i < 12; i++) f.a('box', g + Math.cos(i * 0.5236) * 14.6, 97 + Math.sin(i * 0.5236) * 14.6, 7.4, 4, 1.4, 1.4, [YE, '#ffffff', BU][i % 3], 0, i * 1.7);   // the doughnut
      lamp(...[f.p(x, z + 24)[0], 2, f.p(x, z + 24)[1]], '#ffd08a', 130, 0.9); live('steam', f.p(x, 0)[0], 92, f.p(x, 0)[1], 1);
    },
    bikes(o, s, f, len, wd) {
      for (let i = 0; i < 3; i++) { const x = ((i + 0.5) / 3 - 0.5) * (len - 6); f.a('cyl', x - 7, 13, -5, 1.6, 27, 1.6, ST).a('cyl', x + 7, 13, -5, 1.6, 27, 1.6, ST).a('cyl', x, 26, -5, 1.6, 15, 1.6, ST, 0, H); }
      const C = [RD, '#2fa3a0', YE]; for (let i = 0; i < 3; i++) { if (i === 1 && hash(s) < 0.3) continue; const x = ((i + 0.5) / 3 - 0.5) * (len - 6) + 3, c = C[(i + s) % 3], b = (q, z, y, sx, sy, sz, k, rx) => f.a(q, x, y, z, sx, sy, sz, k, rx); for (const z of [-11, 15]) f.a('tire', x, 9.6, z, 9.6, 3.4, 9.6, BL, 0, H).a('cyl', x, 9.6, z, 1.6, 4, 1.6, ST, 0, H); b('box', 2, 22, 2.2, 2.2, 19, c); b('box', 6, 16, 2.2, 2.2, 19, c, 0.8); b('box', -5, 16, 2.2, 15, 2.2, c, 0.4); b('box', 13, 17, 2.2, 17, 2.2, c, -0.25); b('box', -9.6, 25, 2, 8, 2, DK, 0.4); b('box', -9, 28, 5, 2.4, 9, BL); f.a('box', x, 27, 10, 15, 2, 2, DK); }
      f.a('box', 0, 1, 0, len, 2, wd, '#b9bab4');
    },
    modtent(o, s, f, len, wd) {
      for (const a of PM) for (const b of PM) f.a('cyl', a * (len / 2 - 4), 31, b * (wd / 2 - 4), 1.9, 62, 1.9, '#dfe5ea').a('box', a * (len / 2 - 4), 3, b * (wd / 2 - 4), 10, 6, 10, DK); for (const b of PM) { f.a('box', 0, 62, b * (wd / 2 - 3), len, 9, 2, OR); for (let i = 0; i < 9; i++) f.a('cyl', ((i + 0.5) / 9 - 0.5) * len, 57.4, b * (wd / 2 - 3), len / 18, 2, 4, i % 2 ? '#ffffff' : OR, H); } for (const a of PM) f.a('box', a * (len / 2 - 3), 62, 0, 2, 9, wd - 4, OR);
      const N = 5; for (let i = 0; i < N; i++) f.a('box', 0, 67.5 + i * 5, 0, (len - 2) * (1 - i / (N + 0.6)), 5.6, (wd - 2) * (1 - i / (N + 0.6)), i % 2 ? '#ffffff' : OR); f.a('cyl', 0, 100, 0, 1, 20, 1, DK).a('box', 9, 105, 0, 17, 10, 1, '#6fe01a');
      const tl = len * 0.62; f.a('box', -6, 27, wd * 0.2, tl, 3, 24, '#eef1f4'); legs(f, tl, 22, 26, 2.4, DK, -6, wd * 0.2); for (const [u, c] of [[-0.34, BU], [0, RD]]) { f.a('box', -6 + u * tl, 33, wd * 0.2, 19, 9, 17, c); for (let i = 0; i < 5; i++) dart(f, -6 + u * tl + (i - 2) * 3, 38, wd * 0.2 + (i % 2 ? 3 : -3), [OR, '#2b8fe0', '#6fe01a'][i % 3], i); } f.a('box', -6 + tl * 0.34, 30, wd * 0.2, 11, 1.6, 15, W1).a('box', -6 + tl * 0.34, 31, wd * 0.2, 9, 1, 12, '#ffffff');
      f.a('box', 4, 36, -wd * 0.3, 46, 30, 2.4, '#ffffff').a('box', 4, 36, -wd * 0.31, 50, 34, 2, ST2); for (const a of PM) f.a('cyl', 4 + a * 21, 16, -wd * 0.31, 1.4, 34, 1.4, ST2); f.a('box', -4, 38, -wd * 0.3 + 1.8, 13, 9, 1, '#7fc08a').a('box', 14, 32, -wd * 0.3 + 1.8, 9, 13, 1, '#b58a6a').a('box', 4, 44, -wd * 0.3 + 2, 26, 1.4, 1, RD, 0, -0.3).a('ball', 17, 40, -wd * 0.3 + 2, 2.6, 2.6, 1, RD);
      f.a('box', len * 0.36, 9, wd * 0.12, 18, 17, 25, BU).a('box', len * 0.36, 19, wd * 0.12, 19, 4, 26, '#ffffff');
    },
    barricade(o, s, f, len, wd) {
      f.a('box', -len * 0.27, 11, 2, len * 0.42, 13, wd * 0.62, '#4f7a5a').a('box', -len * 0.27, 23, -wd * 0.22, len * 0.42, 27, 10, '#446b4e').a('box', -len * 0.27, 19, 5, len * 0.32, 5, wd * 0.46, '#5f8f6b'); for (const a of PM) f.a('rbox', -len * 0.27 + a * len * 0.19, 16, 2, 10, 23, wd * 0.62, '#446b4e');   // the couch
      f.a('box', len * 0.06, 27, -3, 3, 50, wd * 0.9, W1, 0, 0.2).a('box', len * 0.06 + 6, 40, -14, 18, 4, 4, W2, 0, 0.2).a('box', len * 0.06 + 3, 20, 10, 18, 4, 4, W2, 0, 0.2); for (let i = 0; i < 3; i++) f.a('tire', len * 0.24, 6 + i * 11, 3, 16, 11, 16, i % 2 ? '#24252b' : BL, 0, 0, i); cart(f, len * 0.42, 2, -2, 1.1, 0.35);
      f.a('box', -len * 0.02, 48, wd * 0.36, len * 0.72, 9, 3, '#c79a66', 0, 0.09).a('box', -len * 0.05, 32, wd * 0.4, len * 0.62, 8, 3, W1, 0, -0.12); const yx = -len * 0.16; f.a('box', yx, 40, wd * 0.46, 33, 18, 2, '#f2c21a', 0, 0.05); for (const [a, r] of [[0, 0.8], [0, -0.8]]) f.a('box', yx + a, 40, wd * 0.46 + 1.4, 17, 3, 1, BL, 0, r);
      f.a('cone', len * 0.47, 9, wd * 0.36, 7, 18, 7, OR).a('cyl', len * 0.47, 9, wd * 0.36, 4.6, 3.6, 4.6, '#ffffff').a('box', len * 0.47, 1.4, wd * 0.36, 16, 2.8, 16, OR); for (let i = 0; i < 4; i++) dart(f, -len * 0.3 + i * 11, 24 + (i % 2) * 9, wd * 0.34, i % 2 ? OR : '#2b8fe0', H);
    },
    airdrop(o, s, f, len, wd) {
      const w = Math.min(len, wd) * 0.72, G = '#5c6b3c'; pallet(f, 0, 0, 0, w + 8, w + 8); f.a('box', 0, 8 + w * 0.36, 0, w, w * 0.72, w, G); for (const a of PM) for (const b of PM) f.a('box', a * w / 2, 8 + w * 0.36, b * w / 2, 5, w * 0.74, 5, '#46532c'); for (const u of [-0.25, 0.25]) f.a('box', u * w, 8 + w * 0.36, 0, 4, w * 0.74, w + 1.4, '#e8dcb8').a('box', 0, 8 + w * 0.36, u * w, w + 1.4, w * 0.74, 4, '#e8dcb8');
      f.a('box', 0, 8 + w * 0.4, w / 2 + 0.8, 14, 14, 1.6, CR).a('box', 0, 8 + w * 0.4, w / 2 + 1.8, 3.6, 10, 1, OR).a('box', 0, 8 + w * 0.4, w / 2 + 1.8, 10, 3.6, 1, OR); const y = 8 + w * 0.72; for (let i = 0; i < 7; i++) f.a('ball', -w * 0.34 + i * 2, y + 1, (i / 6 - 0.5) * w * 1.24, w * 0.52, 7 + (i % 2) * 2.4, w * 0.14, i % 2 ? '#ffffff' : OR, 0, 0, 0.16);
      f.a('ball', -w * 0.72, 3, 0, w * 0.32, 5, w * 0.58, OR).a('ball', -w * 0.78, 3.6, 6, w * 0.24, 5, w * 0.2, '#ffffff'); f.a('cyl', w * 0.66, 4, w * 0.5, 2, 9, 2, RD, 0, 1.2).a('lit', w * 0.66 + 5, 6, w * 0.5, 3.4, 3.4, 3.4, '#ffd23a'); for (let i = 0; i < 4; i++) f.a('ball', w * 0.7 + i * 3, 14 + i * 13, w * 0.5 - i * 2, 5 + i * 2.6, 5 + i * 2.6, 5 + i * 2.6, ['#ff9a5a', '#ffb27a', '#ffc99c', '#ffe0c4'][i]);
      lamp(...[f.p(w * 0.7, w * 0.5)[0], 3, f.p(w * 0.7, w * 0.5)[1]], '#ff8a3a', 130, 0.9);
    },
  };
}

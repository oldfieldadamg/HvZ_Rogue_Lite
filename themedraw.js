'use strict';
// V19: 2D art for the normal (non-Christmas) version, see theme.js. render.js / stagedraw.js / vsdraw.js ask here first
// when Theme.xmas is false. Each function returns true if it drew the thing.

// ---- 10x10 icons that replace the Christmas ones (same keys as ICONS in vsdraw.js) ----
const ICONS_PLAIN = {
  aura: { pal: { h: '#6b6f7a', d: '#4a4d57', g: '#8fae3a', w: '#d8dade' }, rows: [
    '...hhhh...', '..hddddh..', '..hddddh..', '.hhhddhhh.', 'hhhhwwhhhh', 'hhghwwhghh', 'hhhhhhhhhh', 'dhhddddhhd', 'dhhddddhhd', '.hhhhhhhh.'] },
  sentry: { pal: { w: '#eef1f4', g: '#9aa3ad', o: '#ff7a1a', k: '#17171c', b: '#2b6fd8' }, rows: [
    '..oooo....', '..gwwg....', '.wwwwwwgoo', '.wbbwwwgoo', '.wbbwwww..', 'owwwwwwwwo', 'okkkkkkkko', 'kokkokkokk', '.kkkkkkkk.', '..........'] },
  sock: { pal: { r: '#8a94a3', w: '#e9edf2' }, rows: [
    '...wwww...', '...rrrr...', '...wwww...', '...wwww...', '...wwww...', '...wwww...', '..wwwwr...', '.rwwwrr...', '.rrwww....', '..........'] },
  cane: { pal: { b: '#2b8fe0', c: '#7cc4f0', k: '#22252e', o: '#ff8a00' }, rows: [
    '........bb', '.......bcb', '......bcb.', '.....bcb..', '....bcb...', '.o.bcb....', '.oocb.....', '..koo.....', '.kk.oo....', 'kk........'] },
  cocoa: { pal: { g: '#27c06a', k: '#14161c', s: '#c9d0d8', y: '#e8ff4a' }, rows: [
    '...ssss...', '..ssssss..', '..kkkkkk..', '..kkykkk..', '..kyykkk..', '..kkyygk..', '..kkkygk..', '..kgkkkk..', '..ssssss..', '...ssss...'] },
  mittens: { pal: { k: '#22252e', o: '#ff8a00', g: '#5a616e' }, rows: [
    '..k.k.k...', '..k.k.k.k.', '..kkkkk.k.', '..kgogk.k.', '.kkgogkkk.', '.kkkkkkk..', '..kkkkkk..', '..kkkkk...', '..ooooo...', '..........'] },
  boots: { pal: { b: '#2b6fd8', w: '#ffffff', o: '#ff8a00', k: '#22252e' }, rows: [
    '..........', '..bb......', '..bbb..b..', '..bbbbbb..', '..bwbwbbb.', '..bbwbwbbb', '.obbbbbbbb', '.wwwwwwwww', '..k.k.k.k.', '..........'] },
  sweater: { pal: { o: '#ff8a00', d: '#c96a10', w: '#ffe0b0' }, rows: [
    '..........', 'oooooooooo', '.owooowoo.', '.oooowooo.', '..owoooo..', '..oooowo..', '...oooo...', '...odoo...', '....oo....', '....d.....'] },
  tinsel: { pal: { p: '#ff5fb8', d: '#c73d8c' }, rows: [
    'p..p..p...', 'p..p..p...', 'p..p..p...', 'pppppppp..', '.dppppd...', '...pp.....', '...pd.....', '...pp.....', '...pd.....', '...pp.....'] },
  globe: { pal: { b: '#2b5fa8', d: '#1d4380', w: '#f4f4f4', y: '#ffd166' }, rows: [
    '..........', '.bbbbbbbb.', '.dbyyyybw.', '.dbbbbbbw.', '.dbbyybbw.', '.dbbyybbw.', '.dbbbbbbw.', '.dbbbbbbw.', '.ddwwwwww.', '..........'] },
  fps: { pal: { k: '#22252e', o: '#ff8a00', g: '#8a94a3', w: '#ffffff' }, rows: [
    '..........', '......w...', 'gkkkkk.w..', 'gkkkkkoow.', 'gkkkkkoowW', 'gkkkkkoow.', 'gkkkkk.w..', '......w...', '..........', '..........'] },
  hands: { pal: { k: '#22252e', o: '#ff8a00', r: '#d62828', g: '#2ecc40' }, rows: [
    '..rgrg....', '.kkkkkk...', '.kooook...', '.koooork..', '..koook.k.', '..kooook..', '...koook..', '...kooook.', '....kkkkk.', '..........'] },
  coin: { pal: { y: '#c9d0d8', o: '#7a828c', w: '#ffffff' }, rows: [
    '..........', '...oooo...', '..oyyyyo..', '.oywyyyyo.', '.oywyooyo.', '.oyyyooyo.', '.oyyyyyyo.', '..oyyyyo..', '...oooo...', '..........'] },
  magnet: { pal: { r: '#d62828', k: '#22252e', s: '#c0c8d8', o: '#ff8a00' }, rows: [
    '......kk..', '.....k..k.', '.rrr.k..k.', 'rrsrrk..k.', 'rsssrr..k.', 'rrsrrr..k.', 'rrrrrr..k.', '.kk.kk.kk.', '.......kkk', '..o.o.o...'] },
  freeze: { pal: { r: '#d62828', w: '#ffffff', d: '#8a1414' }, rows: [
    '...rrrr...', '..rrrrrr..', '.rrwwwwrr.', '.rrwwwwrr.', '.rwwwwwwr.', '.rrwwwwrr.', '.rrwwwwrr.', '..rrrrrr..', '...dddd...', '..........'] },
  miracle: { pal: { b: '#8a4a22', d: '#5c2e12', w: '#ffffff' }, rows: [
    '......bbb.', '....bbbbb.', '...bbwbbb.', '..bbbwwbb.', '..bbwwbb..', '.bbwwbbb..', '.bbbwbb...', '.bbbbb....', '.bbdd.....', '..........'] },
  chest: { pal: { r: '#8a5a2c', y: '#ffd166', k: '#5a3614', w: '#ffffff' }, rows: [
    '..........', '.rrrrrrrr.', 'rrrrrrrrrr', 'rrrrrrrrrr', 'kkkkyykkkk', 'rrrryyrrrr', 'rrrwyywrrr', 'rrrryyrrrr', 'rrrrrrrrrr', 'kkkkkkkkkk'] },
  tree: { pal: { g: '#3f7f3a', d: '#2c5f2a', b: '#6b4423' }, rows: [
    '...gggg...', '..gggggg..', '.gggdgggg.', '.ggggggdg.', '.gdgggggg.', '..gggggg..', '....bb....', '....bb....', '....bb....', '...bbbb...'] },
};
// the FPS Upgrade shares its key ('star') with the special-move star, so it gets its own picture by name
const passiveIcon = (id) => (!Theme.xmas && id === 'star' ? 'fps' : id);

// ---- ground ----
function plainGround(x, G, rng) {                      // grass and dirt, on a 256 px tile
  for (let i = 0; i < 26; i++) { x.fillStyle = i % 3 ? G.dark : G.light; x.globalAlpha = 0.16; x.beginPath(); x.ellipse(rng() * 256, rng() * 256, 14 + rng() * 30, 8 + rng() * 18, rng() * 3, 0, 6.3); x.fill(); }
  x.globalAlpha = 1;
  for (let i = 0; i < 230; i++) { const px = Math.floor(rng() * 254), py = Math.floor(rng() * 250); x.fillStyle = i % 2 ? G.dark : G.light; x.fillRect(px, py, 2, 4); if (i % 3 === 0) x.fillRect(px + 3, py + 2, 2, 3); }
  for (let i = 0; i < 12; i++) { x.fillStyle = ['#a8743a', '#b89a4a', '#8a5a34'][i % 3]; x.fillRect(rng() * 254, rng() * 254, 3, 2); }   // fallen leaves
}
function drawMud(ctx, z) {
  ctx.save(); ctx.beginPath(); ctx.ellipse(z.x, z.y, z.rx, z.ry, 0, 0, 6.3); ctx.fillStyle = '#54391f'; ctx.fill(); ctx.clip();
  const rng = mulberry32(Math.round(z.x + z.y));
  for (let i = 0; i < z.rx / 9; i++) {                  // wet patches and skid marks
    const sx = z.x + (rng() - 0.5) * z.rx * 1.9, sy = z.y + (rng() - 0.5) * z.ry * 1.9, r = rng();
    if (r < 0.5) { ctx.fillStyle = i % 2 ? 'rgba(30,18,8,0.35)' : 'rgba(125,92,56,0.35)'; ctx.beginPath(); ctx.ellipse(sx, sy, 16 + rng() * 40, 8 + rng() * 18, rng() * 0.6, 0, 6.3); ctx.fill(); }
    else { const l = 30 + rng() * 70, a = -0.4 + rng() * 0.8; ctx.strokeStyle = r < 0.8 ? 'rgba(28,16,6,0.55)' : 'rgba(190,160,120,0.35)'; ctx.lineWidth = 3; for (const o of [0, 9]) { ctx.beginPath(); ctx.moveTo(sx, sy + o); ctx.lineTo(sx + Math.cos(a) * l, sy + o + Math.sin(a) * l); ctx.stroke(); } }
  }
  ctx.restore();
  ctx.strokeStyle = '#3a2512'; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.rx, z.ry, 0, 0, 6.3); ctx.stroke();
  ctx.strokeStyle = 'rgba(150,120,80,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.rx + 5, z.ry + 5, 0, 0, 6.3); ctx.stroke();
}

// ---- obstacles ----
function plainCrate(ctx, x, y, w, h, c) {
  ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, h); ctx.fillStyle = c[1]; ctx.fillRect(x, y, w, Math.max(4, h * 0.16));
  ctx.strokeStyle = c[2]; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = 'rgba(235,215,170,0.8)'; ctx.fillRect(x + w / 2 - 3, y, 6, h);        // packing tape
}
function drawPlainObstacle(ctx, o, t) {
  const k = o.kind;
  if (k === 'tree' && o.cane) {                         // Dark Woods: a dead, bare tree
    shadow(ctx, o.x + 6, o.y + o.r * 0.5, o.r * 0.9, 1);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#3a2c20'; ctx.lineWidth = o.r * 0.42; ctx.beginPath(); ctx.moveTo(o.x, o.y + o.r * 0.5); ctx.lineTo(o.x + 2, o.y - o.r * 1.2); ctx.stroke();
    ctx.lineWidth = o.r * 0.18; for (const [a, b, c, d] of [[0, -0.7, -1, -1.8], [0.05, -1, 0.95, -2], [0, -1.2, 0.1, -2.5], [-0.5, -1.25, -0.6, -2.1], [0.5, -1.5, 1.2, -1.4]]) { ctx.beginPath(); ctx.moveTo(o.x + a * o.r, o.y + b * o.r); ctx.lineTo(o.x + c * o.r, o.y + d * o.r); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(150,130,100,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(o.x - o.r * 0.12, o.y + o.r * 0.4); ctx.lineTo(o.x - o.r * 0.08, o.y - o.r); ctx.stroke(); ctx.lineCap = 'butt';
    return true;
  }
  if (k === 'tree' && !o.pine) {                        // a round leafy tree
    shadow(ctx, o.x + o.r * 0.3, o.y + o.r * 0.55, o.r * 1.45, 1.1);
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(o.x - 6, o.y - o.r * 0.2, 12, o.r * 1.25); ctx.fillStyle = '#754e2b'; ctx.fillRect(o.x - 6, o.y - o.r * 0.2, 4, o.r * 1.25);
    const tone = ['#2f6b33', '#3c7f3d', '#4d9449'], v = Math.round(o.x + o.y) % 3, blob = (dx, dy, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(o.x + dx * o.r, o.y - o.r * 0.75 + dy * o.r, r * o.r, 0, 6.3); ctx.fill(); };
    const T = v === 0 ? ['#7a5a22', '#9a7328', '#b88d38'] : tone;                        // a few already turning
    blob(0, 0.3, 1.02, '#1d3b20'); blob(-0.55, 0.1, 0.72, T[0]); blob(0.58, 0.12, 0.7, T[0]); blob(0, -0.35, 0.86, T[1]); blob(-0.3, -0.5, 0.45, T[2]); blob(0.35, -0.1, 0.3, T[2]);
    return true;
  }
  if (k === 'snowman') {                                // scarecrow
    shadow(ctx, o.x, o.y + o.r * 0.5, o.r * 1.0, 1.1);
    ctx.fillStyle = '#6b4a26'; ctx.fillRect(o.x - 3, o.y - o.r * 0.9, 6, o.r * 1.6); ctx.fillRect(o.x - o.r * 1.5, o.y - o.r * 0.62, o.r * 3, 6);
    ctx.fillStyle = '#a33a2c'; ctx.fillRect(o.x - o.r * 0.6, o.y - o.r * 0.75, o.r * 1.2, o.r * 1.15); ctx.fillRect(o.x - o.r * 1.2, o.y - o.r * 0.78, o.r * 2.4, o.r * 0.42);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = -1; i <= 1; i++) ctx.fillRect(o.x + i * o.r * 0.38 - 1, o.y - o.r * 0.75, 3, o.r * 1.15); ctx.fillRect(o.x - o.r * 0.6, o.y - o.r * 0.2, o.r * 1.2, 3);
    ctx.fillStyle = '#e0bf5a'; for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) ctx.fillRect(o.x + sx * o.r * 1.3 - 3 + i * 3 * sx, o.y - o.r * 0.7 + i * 3, 3, 9);   // straw hands
    for (let i = -2; i <= 2; i++) ctx.fillRect(o.x + i * o.r * 0.24 - 1, o.y + o.r * 0.36, 3, 8);
    disc(ctx, o.x, o.y - o.r * 1.12, o.r * 0.5, '#d8b56a', '#8a6a30');
    ctx.fillStyle = '#7a5526'; ctx.fillRect(o.x - o.r * 0.8, o.y - o.r * 1.5, o.r * 1.6, 5); ctx.fillRect(o.x - o.r * 0.42, o.y - o.r * 1.95, o.r * 0.84, o.r * 0.5);
    ctx.fillStyle = '#22252e'; ctx.fillRect(o.x - 6, o.y - o.r * 1.2, 3, 3); ctx.fillRect(o.x + 3, o.y - o.r * 1.2, 3, 3); ctx.fillRect(o.x - 5, o.y - o.r * 0.92, 10, 2);
    return true;
  }
  if (k === 'gifts') {                                  // stacked cardboard boxes / supply crates
    ctx.fillStyle = 'rgba(10,15,10,0.3)'; ctx.fillRect(o.x + 7, o.y + 8, o.w, o.h);
    const nx = Math.max(1, Math.round(o.w / 42)), ny = Math.max(1, Math.round(o.h / 38)), w = o.w / nx, h = o.h / ny, C = [['#b98a54', '#d0a670', '#7a5528'], ['#a87a46', '#c29660', '#6b4a22'], ['#c49660', '#dab27e', '#84602f']];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) plainCrate(ctx, o.x + i * w, o.y + j * h, w, h, C[(i * 2 + j + Math.round(o.x)) % 3]);
    return true;
  }
  if (k === 'fence') {                                  // wooden picket fence
    const H = o.w > o.h, n = Math.round((H ? o.w : o.h) / 14), L = (H ? o.w : o.h) / n;
    ctx.fillStyle = 'rgba(10,15,10,0.28)'; ctx.fillRect(o.x + 5, o.y + 6, o.w, o.h);
    ctx.fillStyle = '#6e4d2a'; ctx.fillRect(o.x, o.y, o.w, o.h);
    for (let i = 0; i < n; i++) { ctx.fillStyle = i % 4 === 2 ? '#a57a48' : '#b98c58'; if (H) ctx.fillRect(o.x + i * L + 1, o.y - 5, L - 3, o.h + 3); else ctx.fillRect(o.x + 1, o.y + i * L + 1, o.w - 2, L - 3); ctx.fillStyle = 'rgba(255,240,210,0.25)'; if (H) ctx.fillRect(o.x + i * L + 1, o.y - 5, 2, o.h + 3); else ctx.fillRect(o.x + 1, o.y + i * L + 1, o.w - 2, 2); }
    return true;
  }
  if (k === 'pillar') {                                 // Dart Factory: a steel column with hazard bands
    shadow(ctx, o.x + 5, o.y + 4, o.r * 1.1, 1);
    ctx.fillStyle = '#7d8690'; ctx.fillRect(o.x - o.r, o.y - o.r * 2.6, o.r * 2, o.r * 3); ctx.fillStyle = '#a3abb4'; ctx.fillRect(o.x - o.r, o.y - o.r * 2.6, o.r * 0.55, o.r * 3);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#1a1a1a' : '#e8b70a'; ctx.fillRect(o.x - o.r + i * o.r * 0.5, o.y - o.r * 0.5, o.r * 0.5, o.r * 0.45); }
    disc(ctx, o.x, o.y - o.r * 2.6, o.r, '#8c959f', '#5a626c'); ctx.fillStyle = '#ffe9a0'; ctx.fillRect(o.x - 5, o.y - o.r * 2.9, 10, 8);
    return true;
  }
  if (k === 'toys') {                                   // bins of loose foam darts
    ctx.fillStyle = 'rgba(20,10,5,0.35)'; ctx.fillRect(o.x + 6, o.y + 8, o.w, o.h);
    ctx.fillStyle = '#2f5f9a'; ctx.fillRect(o.x, o.y, o.w, o.h); ctx.strokeStyle = '#1c3c66'; ctx.lineWidth = 4; ctx.strokeRect(o.x + 2, o.y + 2, o.w - 4, o.h - 4);
    const rng = mulberry32(Math.round(o.x + o.y * 3)), n = Math.round(o.w * o.h / 90);
    for (let i = 0; i < n; i++) { const x = o.x + 7 + rng() * (o.w - 22), y = o.y + 7 + rng() * (o.h - 18), H = rng() < 0.5; ctx.fillStyle = ['#ff7a1a', '#2b8fe0', '#d62828', '#3fae5a'][i % 4]; ctx.fillRect(x, y, H ? 9 : 3, H ? 3 : 9); ctx.fillStyle = '#ffd166'; ctx.fillRect(x, y, 3, 3); }
    return true;
  }
  if (k === 'snowbank') {                               // dirt pile
    ctx.fillStyle = 'rgba(10,15,10,0.3)'; rrect(ctx, o.x + 5, o.y + 7, o.w, o.h, 14); ctx.fill();
    ctx.fillStyle = '#5e4326'; rrect(ctx, o.x, o.y, o.w, o.h, 14); ctx.fill(); ctx.fillStyle = '#7d5c36'; rrect(ctx, o.x + 3, o.y + 2, o.w - 6, o.h * 0.6, 12); ctx.fill();
    const rng = mulberry32(Math.round(o.x * 3 + o.y)); for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? '#946f44' : '#473018'; ctx.fillRect(o.x + 6 + rng() * (o.w - 16), o.y + 5 + rng() * (o.h - 14), 5, 4); }
    return true;
  }
  return false;
}

// ---- scenery ----
function drawPlainDecor(ctx, d) {
  const k = d.kind;
  if (k === 'mound') {                                  // a bald patch of dirt with a few leaves
    ctx.fillStyle = 'rgba(92,68,38,0.4)'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 26 * d.s, 11 * d.s, d.a * 0.2, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#a8743a'; ctx.fillRect(d.x - 8 * d.s, d.y - 2, 4, 3); ctx.fillStyle = '#b89a4a'; ctx.fillRect(d.x + 6 * d.s, d.y + 2, 4, 3); return true;
  }
  if (k === 'bush') { shadow(ctx, d.x, d.y + 2, 11 * d.s, 0.9); for (let i = 0; i < 3; i++) disc(ctx, d.x + (i - 1) * 7 * d.s, d.y + (i % 2) * 3, 8 * d.s, i === 1 ? '#4d9449' : '#356f38'); return true; }
  if (k === 'stake') {                                  // little orange field flag
    ctx.fillStyle = '#c9d0d8'; ctx.fillRect(d.x - 1, d.y - 14, 2, 22); ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.moveTo(d.x + 1, d.y - 14); ctx.lineTo(d.x + 12, d.y - 10); ctx.lineTo(d.x + 1, d.y - 6); ctx.fill(); return true;
  }
  if (k === 'rock') { shadow(ctx, d.x, d.y, 9 * d.s, 0.8); ctx.fillStyle = '#7d8794'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 9 * d.s, 6 * d.s, d.a, 0, 6.3); ctx.fill(); ctx.fillStyle = '#98a1ad'; ctx.beginPath(); ctx.ellipse(d.x - 2, d.y - 2 * d.s, 5 * d.s, 3 * d.s, d.a, 0, 6.3); ctx.fill(); return true; }
  if (k === 'slush') { ctx.fillStyle = 'rgba(20,28,38,0.45)'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 18 * d.s, 8 * d.s, d.a, 0, 6.3); ctx.fill(); ctx.fillStyle = 'rgba(150,180,210,0.25)'; ctx.beginPath(); ctx.ellipse(d.x - 3, d.y - 2, 9 * d.s, 3 * d.s, d.a, 0, 6.3); ctx.fill(); return true; }
  if (k === 'crack') { ctx.strokeStyle = 'rgba(30,18,8,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + Math.cos(d.a) * 34 * d.s, d.y + Math.sin(d.a) * 20 * d.s); ctx.stroke(); return true; }
  if (k === 'block') { ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a); ctx.fillStyle = ['#ff7a1a', '#2b8fe0', '#d62828'][Math.floor(d.a) % 3]; ctx.fillRect(-6, -2, 12, 4); ctx.fillStyle = '#ffd166'; ctx.fillRect(5, -2, 3, 4); ctx.restore(); return true; }
  return false;
}
function drawPlainPresent(ctx, pr, y) {                // supply crate
  ctx.fillStyle = '#8a5f30'; ctx.fillRect(pr.x - 13, y - 10, 26, 20); ctx.fillStyle = '#a97a42'; ctx.fillRect(pr.x - 13, y - 10, 26, 6);
  ctx.strokeStyle = '#54381a'; ctx.lineWidth = 2; ctx.strokeRect(pr.x - 12, y - 9, 24, 18); ctx.fillStyle = '#ff8a00'; ctx.fillRect(pr.x - 4, y - 5, 8, 10); ctx.fillStyle = '#fff'; ctx.fillRect(pr.x - 1.5, y - 4, 3, 8); ctx.fillRect(pr.x - 3.5, y - 1.5, 7, 3);
}
function drawStreetLamp(ctx, l) {
  shadow(ctx, l.x, l.y + 2, 7);
  ctx.fillStyle = '#2f353e'; ctx.fillRect(l.x - 5, l.y - 3, 10, 5); ctx.fillStyle = '#4a525e'; ctx.fillRect(l.x - 2, l.y - 36, 4, 34); ctx.fillStyle = '#6a7480'; ctx.fillRect(l.x - 2, l.y - 36, 1, 34);
  const on = 0.75 + 0.25 * Math.sin(l.flick * 9) * (Math.sin(l.flick * 1.3) > 0.85 ? 1 : 0.1);
  ctx.fillStyle = 'rgba(255,233,160,' + on + ')'; ctx.fillRect(l.x - 4, l.y - 41, 8, 7); ctx.fillStyle = '#2f353e'; ctx.fillRect(l.x - 6, l.y - 44, 12, 4);
}

// ---- Terra-Scout: grey and white drone tank, black treads with orange-rimmed wheels, orange bumper, handle and muzzle ----
function drawScout(ctx, s) {
  if (s.life < 1.5 && Math.floor(s.life * 8) % 2) return;
  shadow(ctx, s.x, s.y + 4, 13);
  const k = 1.15 + s.pop, c = Math.cos(s.dir), sn = Math.sin(s.dir);
  ctx.save(); ctx.translate(s.x, s.y); ctx.scale(k, k * 0.86); ctx.rotate(s.dir);
  for (const sd of [-1, 1]) {
    ctx.fillStyle = '#17171c'; ctx.fillRect(-13, sd * 8 - 3.5, 26, 7);
    ctx.fillStyle = '#3a3d46'; for (let i = 0; i < 6; i++) ctx.fillRect(-13 + ((i * 4.4 + s.tread * 0.35) % 26), sd * 8 - 3.5, 1.6, 7);
    ctx.fillStyle = '#ff7a1a'; for (const wx of [-8, 0, 8]) ctx.fillRect(wx - 1.5, sd * 8 - 1.5, 3, 3);
  }
  ctx.fillStyle = '#ff7a1a'; ctx.fillRect(11, -7, 4, 14);
  ctx.restore();
  ctx.save(); ctx.translate(s.x, s.y - 7 * k); ctx.scale(k, k * 0.92);
  ctx.fillStyle = '#9aa3ad'; ctx.fillRect(-9, -2, 18, 8); ctx.fillStyle = '#eef1f4'; ctx.fillRect(-9, -7, 18, 8); ctx.fillStyle = '#c9d0d8'; ctx.fillRect(-9, 0, 18, 1.5);
  ctx.rotate(s.face);
  ctx.fillStyle = '#5a616e'; ctx.fillRect(2, -3, 13, 6); ctx.fillStyle = '#ff7a1a'; ctx.fillRect(14, -3.5, 5, 7); ctx.fillStyle = '#22252e'; ctx.fillRect(18, -1.5, 1.5, 3);
  ctx.rotate(-s.face);
  disc(ctx, -c * 3, -4 - sn * 2, 5, '#2b6fd8', '#ff7a1a');                                  // the round dart drum
  ctx.fillStyle = '#ff7a1a'; ctx.fillRect(-5, -11, 10, 2.5); ctx.restore();
}

// ---- CampuZ Zecurity's golf cart (drawn round him, victim in the back) ----
function drawGolfCart(ctx, k, t) {
  const f = Math.cos(k.face) < 0 ? -1 : 1, b = Math.sin(t * 22) * 0.8, back = k.act === 'carry';
  shadow(ctx, k.x, k.y + 6, k.r * 1.7, 1.2);
  const v = back && k.victim;                                                                                            // whoever he caught sits in the back
  if (v && CONFIG.visual.sprites) Sprites.human(ctx, Object.assign({}, v, { x: k.x - f * 27, y: k.y - 18 + b }), v.char || 'ally' + (v.look | 0), k.face + Math.PI, { band: null });
  ctx.save(); ctx.translate(k.x, k.y + b); ctx.scale(f, 1);
  ctx.fillStyle = '#c9c4b4'; ctx.fillRect(-40, -18, 30, 11); ctx.fillStyle = '#3a3d46'; ctx.fillRect(-38, -9, 72, 16);   // cargo bed and chassis
  ctx.fillStyle = '#4a525e'; for (const px of [-10, 22]) ctx.fillRect(px, -58, 3, 48);                                 // roof posts
  ctx.restore();
  if (CONFIG.visual.sprites) Sprites.boss(ctx, { boss: 'krampus', x: k.x + f * 4, y: k.y - 12 + b, r: k.r, lift: 0, moving: 0, wp: 0, lx: k.x + f * 4, ly: k.y - 12 + b }, k.face, false, 2);
  ctx.save(); ctx.translate(k.x, k.y + b); ctx.scale(f, 1);
  ctx.fillStyle = '#f2f3f0'; ctx.fillRect(12, -22, 26, 24); ctx.fillStyle = '#1d5fae'; ctx.fillRect(-10, -8, 48, 7); ctx.fillStyle = '#ffd166'; ctx.fillRect(-10, -1, 48, 2);     // front cowl, blue security stripe
  ctx.fillStyle = 'rgba(170,215,240,0.45)'; ctx.fillRect(22, -52, 4, 30); ctx.fillStyle = '#ffe9a0'; ctx.fillRect(35, -17, 4, 6);
  if (back) { ctx.fillStyle = '#3a3d46'; ctx.fillRect(-38, -18, 3, 14); }
  ctx.fillStyle = '#f2f3f0'; ctx.fillRect(-14, -64, 46, 7); ctx.fillStyle = '#c9ccc6'; ctx.fillRect(-14, -58, 46, 2);
  const on = Math.floor(t * 7) % 2; ctx.fillStyle = on ? '#ff3030' : '#6a1414'; ctx.fillRect(0, -70, 8, 6); ctx.fillStyle = on ? '#14306a' : '#3080ff'; ctx.fillRect(8, -70, 8, 6);   // light bar
  for (const wx of [-24, 26]) { disc(ctx, wx, 8, 9, '#17171c'); disc(ctx, wx, 8, 4, '#c9d0d8'); }
  ctx.restore();
}

// menus: foam darts drifting down instead of snow
function drawDartBackdrop(ctx) {
  const rng = mulberry32(99), tt = performance.now() / 1000;
  for (let i = 0; i < 34; i++) {
    const x = rng() * UI.w, sp = 10 + rng() * 22, y = (rng() * UI.h + tt * sp) % (UI.h + 30) - 15, a = rng() * 6.28 + tt * (rng() - 0.5) * 0.7, l = 12 + rng() * 9;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = 0.4; ctx.fillStyle = ['#ff7a1a', '#2b8fe0', '#d62828', '#3fae5a'][i % 4]; ctx.fillRect(-l / 2, -2.5, l, 5); ctx.fillStyle = '#ffd166'; ctx.fillRect(l / 2 - 1, -2.5, 4, 5); ctx.restore();
  }
}

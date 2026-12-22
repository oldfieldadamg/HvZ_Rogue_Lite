'use strict';
// Drawing for the survivors layer: pixel icons, lamps, pickups, chests, snowballs, nutcrackers,
// the ugly-sweater aura, the chest slot-machine overlay, level-up extras and the inventory HUD.

// ---- 10x10 pixel icons ('.' = clear) ----
const ICONS = {
  snowball: { pal: { w: '#ffffff', b: '#bfe0ff', s: '#7fa8d8' }, rows: [
    '...wwww...', '..wwwwww..', '.wwwwwwbb.', '.wwwwwwbb.', '.wwwwwbbb.', '.wwwwbbbb.', '.bwwbbbbs.', '..bbbbbs..', '...ssss...', '..........'] },
  aura: { pal: { r: '#c8102e', g: '#1e8f4e', w: '#ffffff', y: '#ffd166' }, rows: [
    '..r....r..', '.rrrrrrrr.', 'rrwrrrrwrr', 'rrrgwwgrrr', '.rgwyywgr.', '.rgwyywgr.', '.rrgwwgrr.', '.rwrrrrwr.', '.rrrrrrrr.', '.ggggggg..'] },
  sentry: { pal: { r: '#c8102e', k: '#1a1a2e', s: '#f2c79b', y: '#ffd166', w: '#ffffff', b: '#2b5fa8' }, rows: [
    '...kkkk...', '...kkkk...', '..yyyyyy..', '...ssss...', '...kssk...', '...swws...', '..rrrrrr..', '..ryrryr..', '..bbbbbb..', '..kk..kk..'] },
  sock: { pal: { r: '#c8102e', w: '#ffffff' }, rows: [
    '...wwww...', '...rrrr...', '...wwww...', '...rrrr...', '...wwww...', '...rrrr...', '..wwwwr...', '.rrrrrr...', '.wwwww....', '..........'] },
  cane: { pal: { r: '#c8102e', w: '#ffffff' }, rows: [
    '...wrrw...', '..rw..wr..', '..w....r..', '.......w..', '.......r..', '......rw..', '......w...', '.....rr...', '.....w....', '.....r....'] },
  blaster: { pal: { b: '#2b6fd8', o: '#ff8a00', k: '#1a1a2e', w: '#e8eef5' }, rows: [
    '..........', '..........', '.bbbbbbbo.', 'kwwwwwwbbo', '.bbbbbbbo.', '..bbk.....', '..bk......', '.bbk......', '..........', '..........'] },
  cocoa: { pal: { r: '#c8102e', w: '#ffffff', b: '#6b3b1f', s: '#e9e9f2' }, rows: [
    '..s..s....', '...s..s...', '..s..s....', '.wwwwwww..', '.wbbbbbwrr', '.rrrrrrr.r', '.wwwwwwwrr', '.rrrrrrr..', '..wwwww...', '..........'] },
  mittens: { pal: { r: '#c8102e', w: '#ffffff', g: '#1e8f4e' }, rows: [
    '..rrr.....', '.rrrrr....', '.rrrrr.rr.', '.rrrrrrrr.', '.rrrrrrr..', '.rwrwrw...', '.rrrrrr...', '.wwwwww...', '.gggggg...', '..........'] },
  boots: { pal: { g: '#1e8f4e', r: '#c8102e', y: '#ffd166', k: '#3a2210' }, rows: [
    '...y......', '...gg.....', '...ggg....', '...ggg....', '...ggg....', '...gggg...', '..rgggggg.', '.gggggggy.', '.kkkkkkkk.', '..........'] },
  sweater: { pal: { g: '#1e8f4e', r: '#c8102e', w: '#ffffff' }, rows: [
    '...gggg...', '.gggwwggg.', 'ggrrrrrrgg', 'gg.wrrw.gg', 'gg.rwwr.gg', 'gg.wrrw.gg', '...rrrr...', '...gwgg...', '...gggg...', '..........'] },
  tinsel: { pal: { y: '#ffd166', s: '#c0c8d8', w: '#ffffff' }, rows: [
    '..........', 'y.y.y.y.y.', '.y.y.y.y.y', 'ssssssssss', 'w.w.w.w.w.', '.w.w.w.w.w', 'yyyyyyyyyy', 'y.y.y.y.y.', '.s.s.s.s.s', '..........'] },
  globe: { pal: { b: '#9bd1ff', w: '#ffffff', g: '#1e8f4e', k: '#6b3b1f', y: '#ffd166' }, rows: [
    '...bbbb...', '..bwbbwb..', '.bbbbgbbb.', '.bwbgggbb.', '.bbggggbw.', '.bwbbkbbb.', '..bbbbbb..', '..yyyyyy..', '.kkkkkkkk.', '..........'] },
  star: { pal: { y: '#ffd166', w: '#fff3a0' }, rows: [
    '....y.....', '....y.....', '...yyy....', 'yyyywyyyy.', '.yyywwyy..', '..yywyy...', '..yy.yy...', '.yy...yy..', '.y.....y..', '..........'] },
  hands: { pal: { s: '#f2c79b', g: '#1e8f4e', r: '#c8102e' }, rows: [
    '..s.s.s...', '..s.s.s...', '..sssss.s.', '..ssssss..', '..sssss...', '...sss....', '..ggggg...', '..rrrrr...', '..ggggg...', '..........'] },
  coin: { pal: { y: '#ffd166', o: '#d18f00', w: '#fff3a0', r: '#c8102e' }, rows: [
    '..........', '...oooo...', '..oyyyyo..', '.oywrrwyo.', '.oyrwwryo.', '.oyrwwryo.', '.oywrrwyo.', '..oyyyyo..', '...oooo...', '..........'] },
  brain: { pal: { p: '#ff9ecb', d: '#d1608f', w: '#ffd6ea' }, rows: [
    '..........', '...pppp...', '.ppwpdpp..', 'pwppdpwpp.', 'ppdpdppdp.', 'pdppdpwpp.', 'ppwpdpdpp.', '.ppdpdpp..', '...pppp...', '..........'] },
  zcred: { pal: { y: '#b8742a', o: '#7a4a1a', w: '#ffd166', k: '#3a2410' }, rows: [
    '..........', '.oooooooo.', '.oyyyyyyo.', '.oywwwwyo.', '.oyyywyyo.', '.oyywyyyo.', '.oywwwwyo.', '.oyyyyyyo.', '.oooooooo.', '..........'] },
  magnet: { pal: { r: '#c8102e', w: '#ffffff', s: '#c0c8d8' }, rows: [
    '..........', '.rrr..rrr.', '.rrr..rrr.', '.rrr..rrr.', '.rrr..rrr.', '.rrrrrrrr.', '..rrrrrr..', '.ss....ss.', '.ww....ww.', '..........'] },
  freeze: { pal: { b: '#9bd1ff', w: '#ffffff', k: '#2b5fa8' }, rows: [
    '....w.....', '..w.w.w...', '...www....', 'wwwwbwwww.', '...www....', '..w.w.w...', '....w.....', '..........', '..........', '..........'] },
  miracle: { pal: { y: '#fff3a0', w: '#ffffff', o: '#ffd166' }, rows: [
    '....w.....', '.o..w..o..', '..o.w.o...', '...yyy....', 'wwwywyww..', '...yyy....', '..o.w.o...', '.o..w..o..', '....w.....', '..........'] },
  chest: { pal: { r: '#c8102e', y: '#ffd166', k: '#6b0a1a', w: '#ffffff' }, rows: [
    '...y..y...', '....yy....', 'rrrryyrrrr', 'rrrryyrrrr', 'kkkkyykkkk', 'rrrryyrrrr', 'rrrywwyrrr', 'rrrryyrrrr', 'rrrryyrrrr', 'kkkkkkkkkk'] },
};
ICONS.scavenger = { pal: { k: '#2b3442', o: '#ff7a1a', y: '#ffd166', g: '#39c46a', w: '#e9edf2' }, rows: [
  '.o.......', '..o..g...', '..yo..g..', '...yo.yg.', '.k..yo.y.', 'kk...y..k', 'kwkkkkkwk', 'kkwkkkwkk', '.kkkkkkk.', '..kkkkk..'].map((r) => r + '.') };
const _iconCache = {};
function resetIcons() { for (const k in _iconCache) delete _iconCache[k]; }   // the theme changed
function iconCanvas(id) {
  if (_iconCache[id]) return _iconCache[id];
  const I = (!Theme.xmas && ICONS_PLAIN[id]) || ICONS[id] || ICONS.star, c = document.createElement('canvas'); c.width = 10; c.height = 10;
  const x = c.getContext('2d');
  I.rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const col = I.pal[row[i]]; if (col) { x.fillStyle = col; x.fillRect(i, j, 1, 1); } } });
  return (_iconCache[id] = c);
}
function drawIcon(ctx, id, x, y, size) {     // centred
  const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(iconCanvas(id), Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  ctx.imageSmoothingEnabled = prev;
}
const PICKUP_ICON = { cocoa: 'cocoa', magnet: 'magnet', freeze: 'freeze', miracle: 'miracle', coins: 'coin', coin1: 'coin' };
const coinIcon = () => (UI.brains ? 'brain' : 'coin');   // a V10 run collects brains instead of candy coins

// ------------------------------------------------------------------ world ----
function drawVsGround(ctx, g, vis, t) {
  if (g.auraR && g.phase === 1) {                     // ugly sweater aura: zigzag ring
    const p = g.p, r = g.auraR, k = g.auraPulse || 0;
    ctx.globalAlpha = 0.16 + 0.18 * k; ctx.fillStyle = Theme.xmas ? (g.evo.aura ? '#ff4fa3' : '#2fae5e') : g.evo.aura ? '#b8c62a' : '#8fae3a';   // (normal theme: hoodie stink)
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.3); ctx.fill();
    ctx.globalAlpha = 0.55 + 0.3 * k; ctx.lineWidth = 3; ctx.strokeStyle = Theme.xmas ? '#c8102e' : '#6d8a22'; ctx.beginPath();
    const n = Math.max(28, Math.round(r / 3)) & ~1;
    for (let i = 0; i <= n; i++) { const a = i / n * 6.283 + t * 0.6, rr = r + (i % 2 ? 4 : -4); i ? ctx.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr) : ctx.moveTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  for (const l of g.lamps) if (vis(l.x, l.y, 40)) {     // candy-cane lamp post
    if (!Theme.xmas) { drawStreetLamp(ctx, l); continue; }
    shadow(ctx, l.x, l.y + 2, 7);
    for (let k = 0; k < 7; k++) { ctx.fillStyle = k % 2 ? '#c8102e' : '#ffffff'; ctx.fillRect(l.x - 2, l.y - 4 - k * 4, 4, 4); }
    ctx.fillStyle = '#2a2a3a'; ctx.fillRect(l.x - 5, l.y - 34, 10, 4);
    const on = 0.75 + 0.25 * Math.sin(l.flick * 9) * (Math.sin(l.flick * 1.3) > 0.85 ? 1 : 0.1);
    ctx.fillStyle = 'rgba(255,233,160,' + on + ')'; ctx.fillRect(l.x - 4, l.y - 42, 8, 8);
    ctx.fillStyle = '#2a2a3a'; ctx.fillRect(l.x - 5, l.y - 44, 10, 2);
  }
  for (const u of g.pickups) if (vis(u.x, u.y, 20)) {
    const by = Math.sin(u.bob) * 3, blink = u.life < 6 && Math.floor(u.life * 6) % 2;
    if (blink) continue;
    shadow(ctx, u.x, u.y + 6, u.kind === 'coin1' ? 4 : 8);
    const pid = PICKUP_ICON[u.kind] || 'star';
    drawIcon(ctx, pid === 'coin' ? coinIcon() : pid, u.x, u.y - 4 + by, u.kind === 'coin1' ? 12 : 22);
  }
  for (const c of g.chests) if (vis(c.x, c.y, 40)) {
    shadow(ctx, c.x, c.y + 10, 16);
    drawIcon(ctx, 'chest', c.x, c.y - 4 + Math.sin(c.bob) * 3, 34);
  }
  for (const s of g.sentries) if (vis(s.x, s.y, 30)) {   // nutcracker
    if (CONFIG.vs.weapons.sentry.follow) { drawScout(ctx, s); continue; }
    shadow(ctx, s.x, s.y + 6, 9);
    const k = 1 + s.pop * 1.5, blink = s.life < 1.5 && Math.floor(s.life * 8) % 2;
    if (!blink) drawIcon(ctx, 'sentry', s.x, s.y - 8, 26 * k);
    ctx.strokeStyle = '#2a2a3a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x, s.y - 6); ctx.lineTo(s.x + Math.cos(s.face) * 14, s.y - 6 + Math.sin(s.face) * 14); ctx.stroke();
  }
}
function drawVsAir(ctx, g, vis) {
  for (const s of g.snowballs) {
    shadow(ctx, s.x, s.y, s.big ? 6 : 4);
    disc(ctx, s.x, s.y - s.h, s.big ? 8 : 5, '#ffffff', '#9bc3e8');
  }
}
// called by drawZombie: elite glow, frozen tint, conga hat
function drawZombieExtra(ctx, z, t) {
  const ty = z.type;
  if (ty === 'demon' && z.state === 'active') {          // horns + a purple haze
    ctx.fillStyle = 'rgba(176,77,255,' + (0.18 + 0.1 * Math.sin(t * 7)) + ')'; ctx.beginPath(); ctx.arc(z.x, z.y - 6, z.r + 12, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#2a0a0a'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(z.x + sd * 4, z.y - z.r * 2.0); ctx.lineTo(z.x + sd * 10, z.y - z.r * 2.9); ctx.lineTo(z.x + sd * 9, z.y - z.r * 1.9); ctx.fill(); }
  }
  if (ty === 'sapper' && z.sapT > 0) {                   // tearing at the cover: a fill-up ring
    const k = clamp(z.sapT / CONFIG.zombies.types.sapper.sapSec, 0, 1);
    ctx.strokeStyle = '#e6d6a8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(z.x, z.y - z.r - 12, 7, -1.57, -1.57 + 6.283 * k); ctx.stroke();
  }
  if (ty === 'sapper' && z.state === 'active') { ctx.fillStyle = '#8a8a8a'; ctx.fillRect(z.x + 6, z.y - 10, 3, 14); ctx.fillStyle = '#c0c0c0'; ctx.fillRect(z.x + 3, z.y - 12, 9, 4); }   // crowbar
  if (ty === 'jack' && z.state === 'active') {
    ctx.fillStyle = '#7a2a2a'; ctx.fillRect(z.x - 10, z.y - z.r * 2.15, 20, 5);   // bandana-hat
    if (z.flags) z.flags.forEach((c, i) => {            // booty flags on his belt
      const fx = z.x - 12 + i * 8, fy = z.y - 2, wv = Math.sin(t * 6 + i) * 2;
      ctx.fillStyle = '#3a2a12'; ctx.fillRect(fx, fy - 2, 1.5, 12);
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(fx + 1.5, fy - 2); ctx.lineTo(fx + 8 + wv, fy + 1); ctx.lineTo(fx + 1.5, fy + 4); ctx.fill();
    });
    if (z.stun > 0 && z.flags && z.flags.length) { ctx.fillStyle = '#ffd166'; ctx.font = 'bold 11px system-ui, Arial'; ctx.textAlign = 'center'; ctx.fillText('GRAB A FLAG!', z.x, z.y + z.r + 14); }
  }
  if (z.swipeT > 0) {                                    // tank's after-stun swipe
    ctx.globalAlpha = 0.7; ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(z.x, z.y, z.r + 16, (z.face || 0) - 1.1, (z.face || 0) + 1.1); ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (z.elite) {
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 6); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r + 6, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1;
    drawIcon(ctx, 'chest', z.x, z.y - z.r - 18, 14);
  }
  if (z.frozen > 0) { ctx.globalAlpha = 0.45; disc(ctx, z.x, z.y, z.r + 2, '#bfe8ff'); ctx.globalAlpha = 1; }
  if (z.conga) {                                      // party hat
    ctx.fillStyle = ['#ff8cf0', '#ffd166', '#7bf0a0', '#9bd1ff'][z.ci % 4];
    ctx.beginPath(); ctx.moveTo(z.x - 6, z.y - z.r - 2); ctx.lineTo(z.x + 6, z.y - z.r - 2); ctx.lineTo(z.x, z.y - z.r - 16); ctx.fill();
  }
}
function vsLights(hole, glow, g, vis, t) {
  for (const l of g.lamps) if (vis(l.x, l.y, 140)) hole(l.x, l.y - 30, 140, 0.9);
  for (const c of g.chests) hole(c.x, c.y, 120, 0.95);
  for (const z of g.zombies) if (z.elite && vis(z.x, z.y, 80)) hole(z.x, z.y, 80, 0.8);
  if (glow) {
    for (const l of g.lamps) if (vis(l.x, l.y, 60)) glow('#ffe9a0', l.x, l.y - 38, 50, 0.35 + 0.1 * Math.sin(l.flick * 9));
    for (const c of g.chests) glow('#ffd166', c.x, c.y, 70, 0.4 + 0.15 * Math.sin(t * 5));
    for (const u of g.pickups) if (vis(u.x, u.y, 30)) glow(u.kind === 'freeze' ? '#9bd1ff' : '#ffd166', u.x, u.y, u.kind === 'coin1' ? 14 : 30, 0.35);
    for (const z of g.zombies) if (z.elite && vis(z.x, z.y, 60)) glow('#ffd166', z.x, z.y, 55, 0.3);
  }
}
function drawVsScreenFx(ctx, g) {
  if (g.frostT > 0) { ctx.globalAlpha = Math.min(0.35, g.frostT * 0.12); ctx.fillStyle = '#bfe8ff'; ctx.fillRect(0, 0, UI.w, UI.h); ctx.globalAlpha = 1; }
  if (g.flashT > 0) { ctx.globalAlpha = g.flashT; ctx.fillStyle = '#fff8d0'; ctx.fillRect(0, 0, UI.w, UI.h); ctx.globalAlpha = 1; }
}

// ------------------------------------------------------------------- HUD ----
function drawInventory(ctx, g, x, y) {
  const s = UI.s, sz = 22 * s, gap = 3 * s, items = [['blaster', g.p.blaster + 1, true]];
  if (g.p.sockLvl) items.push(['sock', g.p.sockLvl, g.evo.sock]);
  if (g.p.caneLvl) items.push(['cane', g.p.caneLvl, g.evo.cane]);
  for (const id in g.inv.w) items.push([id, g.inv.w[id], g.evo[id]]);
  const pas = Object.keys(g.inv.p).map((id) => [passiveIcon(id), g.inv.p[id], false]);
  const row = (list, yy) => list.forEach(([id, lv, evo], i) => {
    const xx = x + i * (sz + gap);
    ctx.fillStyle = evo ? 'rgba(255,209,102,0.35)' : 'rgba(10,25,40,0.6)'; ctx.fillRect(xx, yy, sz, sz);
    ctx.strokeStyle = evo ? '#ffd166' : 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1; ctx.strokeRect(xx + 0.5, yy + 0.5, sz - 1, sz - 1);
    const gun = id === 'blaster' && typeof BLASTERS !== 'undefined' && CONFIG.blasters[g.p.blaster] && CONFIG.blasters[g.p.blaster].id;
    if (gun && BLASTERS.has(gun)) BLASTERS.icon(ctx, gun, xx + sz / 2, yy + sz / 2, sz - 3, sz - 3);   // V18: the blaster you hold
    else drawIcon(ctx, id, xx + sz / 2, yy + sz / 2 - 1, sz * 0.8);
    if (id !== 'blaster') text(ctx, evo ? '★' : '' + lv, xx + sz - 3 * s, yy + sz - 5 * s, 9, evo ? '#ffd166' : '#fff', 'right');
  });
  row(items, y); if (pas.length) row(pas, y + sz + gap);
  // coins
  const cy = y + (pas.length ? 2 : 1) * (sz + gap) + 9 * s;
  drawIcon(ctx, coinIcon(), x + 8 * s, cy, 14 * s);
  text(ctx, '' + g.coins, x + 19 * s, cy, 12, UI.brains ? '#ff9ecb' : '#ffd166', 'left');
  return cy + 12 * s;
}
// arrows to off-screen chests (and the elite carrying one)
function drawChestArrows(ctx, g) {
  const targets = g.chests.map((c) => [c.x, c.y, '#ffd166']);
  for (const z of g.zombies) if (z.elite) targets.push([z.x, z.y, '#ffb36b']);
  if (g.krampus && g.krampus.act === 'carry') targets.push([g.krampus.x, g.krampus.y, '#ff3b3b', 'sock']);   // V17: chase him down
  for (const [x, y, col, icon] of targets) {
    const [sx, sy] = worldToScreen(x, y);
    if (sx > 0 && sy > 0 && sx < UI.w && sy < UI.h) continue;
    const cx = UI.w / 2, cy = UI.h / 2, a = Math.atan2(sy - cy, sx - cx), m = 30 * UI.s;
    const k = Math.min((UI.w / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (UI.h / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
    ctx.save(); ctx.translate(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
    drawIcon(ctx, icon || 'chest', 0, 0, 18 * UI.s); ctx.rotate(a);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(20 * UI.s, 0); ctx.lineTo(12 * UI.s, -6 * UI.s); ctx.lineTo(12 * UI.s, 6 * UI.s); ctx.fill(); ctx.restore();
  }
}

// --------------------------------------------------------------- overlays ----
function drawLevelUpExtras(ctx, g) {
  const s = UI.s, y = UI.h - 34 * s, w = Math.min(130 * s, (UI.w - 40) / 3 - 8), cx = UI.w / 2;
  button(ctx, 'reroll', 'Reroll (' + g.rerolls + ')', cx - w - 10, y, w, 38 * s, g.rerolls ? '#2b5fa8' : '#3a4656', 14);
  button(ctx, 'skip', 'Skip (' + g.skips + ')', cx, y, w, 38 * s, g.skips ? '#6b4b1a' : '#3a4656', 14);
  button(ctx, 'banish', g.banishMode ? 'Cancel' : 'Banish (' + g.banishes + ')', cx + w + 10, y, w, 38 * s, g.banishMode ? '#c8102e' : g.banishes ? '#5a2a6a' : '#3a4656', 14);
  if (g.banishMode) text(ctx, 'BANISH: tap a card to remove it from this run', cx, y - 34 * s, 15, '#ff8a8a', 'center');
}
function choiceIcon(id) {
  if (id.startsWith('sp:')) return 'star';
  if (id.startsWith('p:')) return passiveIcon(id.slice(2));
  if (id.startsWith('w:')) return id.slice(2);
  return { blaster: 'blaster', sock: 'sock', cane: 'cane', antidote: 'cocoa', armor: 'sweater', cloak: 'freeze', speed: 'boots', rapid: 'mittens', shield: 'star' }[id] || 'star';
}

// First-time explainer card for a special (paused until GOT IT).
function drawIntro(ctx, g) {
  const I = g.intro; if (!I) return;
  const s = UI.s, cx = UI.w / 2, t = I.t, tp = performance.now() / 1000;
  ctx.fillStyle = 'rgba(8,10,25,' + Math.min(0.8, t * 3) + ')'; ctx.fillRect(0, 0, UI.w, UI.h);
  const pw = Math.min(UI.w - 24, 520 * s), short = UI.h < 520, spriteH = (short ? 70 : 120) * s;
  const lineFs = Math.max(13, 16 * s), wrapW = pw - 40 * s;
  // measure wrapped lines so the panel fits its text
  const countLines = (ln) => {
    ctx.font = Math.round(lineFs) + 'px system-ui, Arial, sans-serif';
    let cur = '', n = 1;
    for (const w of ln.split(' ')) { const tst = cur ? cur + ' ' + w : w; if (ctx.measureText(tst).width > wrapW && cur) { n++; cur = w; } else cur = tst; }
    return n;
  };
  let nLines = 0; for (const ln of I.lines) nLines += countLines(ln);
  const ph = Math.min(UI.h - 16, 62 * s + spriteH + nLines * lineFs * 1.3 + I.lines.length * 8 * s + 80 * s);
  const isBoss = I.kind === 'krampus' || !!(CONFIG.bosses && CONFIG.bosses[I.kind] && I.kind !== 'schedule');
  const pop = Math.min(1, t * 6), py = UI.h / 2 - ph / 2 + (1 - pop) * 40 * s;
  ctx.globalAlpha = pop;
  ctx.fillStyle = '#0b2a45'; rrect(ctx, cx - pw / 2, py, pw, ph, 14 * s); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = I.kind === 'special' ? '#7bdc7b' : I.kind === 'zanta' || isBoss ? '#ff4d4d' : I.kind === 'ammo' ? '#9bd1ff' : '#ffb36b'; ctx.stroke();
  text(ctx, I.kind === 'special' ? 'NEW MOVE' : isBoss || I.kind === 'zanta' ? 'BOSS' : I.kind === 'ammo' ? 'HARDCORE RULES' : I.kind === 'zdtm' || I.kind === 'sweep' || I.kind === 'supersweep' ? 'HOW IT WORKS' : 'NEW SPECIAL', cx, py + 16 * s, 12, '#9fc4e8', 'center');
  text(ctx, I.title, cx, py + 38 * s, short ? 22 : 26, I.kind === 'zanta' || isBoss ? '#ff6b6b' : '#ffd166', 'center');
  // the real sprite, big
  const sy = py + 60 * s + spriteH / 2;
  ctx.save(); ctx.beginPath(); ctx.rect(cx - pw / 2, py + 52 * s, pw, spriteH + 12 * s); ctx.clip();
  if (I.kind === 'special') drawIcon(ctx, 'star', cx, sy, spriteH * 0.7);
  else if (I.kind === 'zdtm') {                       // red vs blue
    const k = spriteH / (120 * s) * s * 2.6; ctx.translate(cx, sy); ctx.scale(k, k);
    Sprites.human(ctx, { x: -14, y: 8, r: 10 }, 'ally0', 0, { band: 'red', scale: 2 }); Sprites.human(ctx, { x: 14, y: 8, r: 10 }, 'ally1', Math.PI, { band: 'blue', scale: 2 });
  } else if (I.kind === 'ammo' || I.kind === 'sweep' || I.kind === 'supersweep') {                       // a fan of darts
    const k = spriteH / (120 * s) * s * 4.2;
    ctx.translate(cx, sy); ctx.scale(k, k);
    for (let i = -3; i <= 3; i++) dartShape(ctx, i * 4.2, Math.abs(i) * 1.2, -Math.PI / 2 + i * 0.12);
  } else {
    if (!I.fake) {
      const mk = (type) => { const z = { x: 0, y: 0, face: 0.5, wa: 0, wt: 1, idle: false, ox: 0, oy: 0 }; initZombie(z, type); z.state = 'active'; z.wiggle = 0; z.swing = 0; return z; };
      if (isBoss) I.fake = [fakeBoss(I.kind)];
      else if (I.kind === 'zanta') I.fake = [{ zanta: true, x: 0, y: 0, r: CONFIG.zanta.radius, hp: 1, maxHp: 1, stun: 0, flash: 0 }];
      else if (I.kind === 'conga') I.fake = [-1, 0, 1].map((k) => { const z = mk('basic'); z.x = k * 30; z.conga = true; z.ci = k + 1; return z; });
      else if (I.kind === 'elite') { const z = mk('basic'); z.elite = true; z.r = Math.round(z.r * CONFIG.vs.elite.radiusMult); I.fake = [z]; }
      else I.fake = [mk(I.kind)];
    }
    const big = I.kind === 'bfz' ? 1.05 : isBoss ? 1.9 : I.kind === 'zanta' ? 1.3 : I.kind === 'conga' ? 1.6 : I.kind === 'tank' || I.kind === 'elite' ? 2.2 : 2.8, k = big * spriteH / (120 * s) * s;
    ctx.translate(cx, sy + 4 * s); ctx.scale(k, k);
    for (const z of I.fake) {
      z.face = I.kind === 'conga' ? 0 : 0.6 + Math.sin(tp * 1.5) * 0.5; z.wiggle = tp * 4; z.swing = tp * 5;
      if (z.boss) { z.face = Math.PI / 2 + Math.sin(tp * 1.5) * 0.4; z.y = z.r * 0.4; drawBoss(ctx, z, tp); }
      else if (z.zanta) drawZanta(ctx, z, tp); else drawZombie(ctx, z, tp);
    }
  }
  ctx.restore();
  let ly = py + 70 * s + spriteH;
  for (const ln of I.lines) { wrapText(ctx, ln, cx, ly, wrapW, lineFs, '#eaf4ff'); ly += countLines(ln) * lineFs * 1.3 + 8 * s; }
  ctx.globalAlpha = 1;
  if (t > 0.7) button(ctx, 'introok', 'GOT IT', cx, py + ph - 30 * s, 180, 44, CONFIG.theme.green, 18);
  else button(ctx, 'none', '...', cx, py + ph - 30 * s, 180, 44, '#3a4656', 18);
}

function drawChestOverlay(ctx, g) {
  const C = g.chestOpen; if (!C) return;
  const s = UI.s, cx = UI.w / 2, t = C.t;
  ctx.fillStyle = 'rgba(8,10,25,' + Math.min(0.85, t * 2) + ')'; ctx.fillRect(0, 0, UI.w, UI.h);
  // god rays
  ctx.save(); ctx.translate(cx, UI.h * 0.28); ctx.rotate(t * 0.6);
  for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.fillStyle = i % 2 ? 'rgba(255,209,102,0.10)' : 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(UI.w, -60 * s); ctx.lineTo(UI.w, 60 * s); ctx.fill(); }
  ctx.restore();
  const bounce = t < 0.6 ? Math.abs(Math.sin(t * 18)) * 10 * s * (0.6 - t) : 0;
  drawIcon(ctx, 'chest', cx, UI.h * 0.28 - bounce, 90 * s);
  text(ctx, C.n === 5 ? 'JACKPOT!!' : C.n === 3 ? 'TRIPLE TREAT!' : 'TREASURE!', cx, UI.h * 0.13, 32, '#ffd166', 'center');
  const portrait = UI.w < UI.h, n = C.items.length;
  const cw = portrait ? Math.min(UI.w - 40, 360 * s) : Math.min(180 * s, (UI.w - 40) / n - 10), ch = portrait ? Math.min(56 * s, UI.h * 0.45 / n - 6) : 120 * s;
  C.items.forEach((it, i) => {
    const reveal = 0.55 + i * 0.35, shown = t > reveal;
    const x = portrait ? cx : cx + (i - (n - 1) / 2) * (cw + 10), y = portrait ? UI.h * 0.45 + i * (ch + 6) : UI.h * 0.6;
    ctx.fillStyle = it.evo ? '#a8740a' : '#0b3a5e'; rrect(ctx, x - cw / 2, y - ch / 2, cw, ch, 10 * s); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = it.evo ? '#ffd166' : '#fff'; ctx.stroke();
    if (!shown) {                                      // spinning slot reel
      const ids = Object.keys(ICONS), id = ids[Math.floor(t * 20 + i * 3) % ids.length];
      drawIcon(ctx, id, x, y, Math.min(cw, ch) * 0.6);
      return;
    }
    const titleY = portrait ? y - 8 * s : y + 8 * s;
    if (!portrait) drawIcon(ctx, it.evo ? 'star' : 'coin', x, y - ch * 0.25, 28 * s);
    text(ctx, (it.evo ? 'EVOLVED: ' : '') + it.title, x, titleY, it.evo ? 15 : 14, it.evo ? '#fff3a0' : '#fff', 'center');
    text(ctx, it.desc, x, titleY + 18 * s, 11, '#cfe6ff', 'center', false);
  });
  const done = t > 0.55 + n * 0.35;
  text(ctx, '+' + C.coins + (UI.brains ? ' brains' : ' candy coins'), cx, UI.h * 0.86, 16, UI.brains ? '#ff9ecb' : '#ffd166', 'center');
  if (done) {
    text(ctx, 'Tap or press any key to continue', cx, UI.h * 0.92, 14, 'rgba(255,255,255,' + (0.6 + 0.4 * Math.sin(t * 5)) + ')', 'center', false);
    UI.buttons.push({ id: 'chestok', x: 0, y: 0, w: UI.w, h: UI.h });
  }
}

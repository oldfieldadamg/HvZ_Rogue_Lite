'use strict';
// V10 drawing: run HUD (objective, items, Z Creds, brains), scenario markers in the world, the dart sweep,
// the bag of darts, the shop, the ZDTM team / class pick, the run's end tally and the cutscene letterbox.

const ITEM_ICON = { antidote: 'hands', cloak: 'freeze', decoy: 'star', barricade: 'chest', rapid: 'star', socks: 'sock', magnet: 'magnet', riot: 'chest', reroll: 'miracle', martyr: 'star' };
const ITEM_COLOR = { cloak: '#4dd2ff', decoy: '#ffd166', barricade: '#b8742a', rapid: '#ff8a3c', magnet: '#9bd1ff', martyr: '#ff6b6b' };

// ------------------------------------------------------------- in world ----
function drawRunGround(ctx, g, vis, t) {
  // hidden brown treasure chests (1 Z Cred each)
  if (g.credChests) for (const c of g.credChests) if (!c.got && vis(c.x, c.y, 30)) {
    const by = Math.sin(t * 3 + c.bob) * 2;
    shadow(ctx, c.x, c.y + 8, 12);
    ctx.fillStyle = '#7a4a1a'; ctx.fillRect(c.x - 13, c.y - 8 + by, 26, 18); ctx.fillStyle = '#9a6234'; ctx.fillRect(c.x - 13, c.y - 12 + by, 26, 7);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(c.x - 3, c.y - 6 + by, 6, 7); ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2; ctx.strokeRect(c.x - 13, c.y - 12 + by, 26, 22);
  }
  const S = g.scn;
  if (S && !g.scnDone) {
    if (S.id === 'supply') {
      ring(ctx, S.home.x, S.home.y, S.home.r, '#7bf0a0', t, 'BASE  ' + S.got + '/' + CONFIG.scenarios.supply.crates);
      for (const c of S.crates) if (c.state !== 'carried' && vis(c.x, c.y, 30)) crate(ctx, c.x, c.y, c.state === 'ground' && Math.sin(t * 6) > 0);
    } else if (S.id === 'rescue') {
      const h = S.mate, k = S.breakT / CONFIG.scenarios.rescue.breakSec;
      if (k > 0) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(h.x, h.y, 80, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); ctx.stroke(); }
      ring(ctx, h.x, h.y, 120, '#ffd166', t, 'BREAK IT OPEN');
    } else if (S.id === 'escort') {
      ring(ctx, S.goal.x, S.goal.y, 90, '#7bf0a0', t, 'SAFE ZONE');
      ctx.globalAlpha = 0.25; ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.arc(S.vip.x, S.vip.y, CONFIG.scenarios.escort.followR, 0, 6.3); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    } else if (S.id === 'hold') {
      ctx.fillStyle = S.inside ? 'rgba(123,240,160,0.12)' : 'rgba(255,209,102,0.08)'; ctx.beginPath(); ctx.arc(S.ring.x, S.ring.y, S.ring.r, 0, 6.3); ctx.fill();
      ring(ctx, S.ring.x, S.ring.y, S.ring.r, S.inside ? '#7bf0a0' : '#ffd166', t, 'HOLD THE LINE');
    } else if (S.id === 'extract') {
      const v = S.van; shadow(ctx, v.x + 6, v.y + 10, 60, 0.6);
      ctx.fillStyle = '#e8e8ea'; rrect(ctx, v.x - 60, v.y - 28, 120, 56, 10); ctx.fill(); ctx.fillStyle = '#1d2a38'; ctx.fillRect(v.x + 30, v.y - 22, 22, 44);
      ctx.fillStyle = '#c8102e'; ctx.fillRect(v.x - 56, v.y - 4, 84, 8); ctx.fillStyle = Math.floor(t * 4) % 2 ? '#ffd166' : '#ff7a1a'; ctx.fillRect(v.x + 52, v.y - 26, 6, 10);
      ring(ctx, v.x, v.y, 95, '#7bf0a0', t, 'THE VAN');
    } else if (S.id === 'fires') {
      for (const f of S.flares) if (vis(f.x, f.y, 70)) {
        ctx.fillStyle = f.lit ? '#ff3b3b' : '#6a6a72'; ctx.fillRect(f.x - 4, f.y - 16, 8, 20); ctx.fillStyle = f.lit ? '#ffd166' : '#9a9aa2'; ctx.fillRect(f.x - 4, f.y - 20, 8, 5);
        if (f.lit) for (let i = 0; i < 3; i++) { ctx.globalAlpha = 0.5; disc(ctx, f.x + Math.sin(t * 9 + i) * 4, f.y - 24 - i * 6 - (t * 30 % 6), 5 - i, ['#ffd166', '#ff8a3c', '#ff3b3b'][i]); ctx.globalAlpha = 1; }
        else { ring(ctx, f.x, f.y, 55, '#ff8a3c', t, f.t > 0 ? Math.ceil(CONFIG.scenarios.fires.holdSec - f.t) + 's' : 'FLARE');
          if (f.t > 0) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(f.x, f.y, 44, -Math.PI / 2, -Math.PI / 2 + 6.283 * f.t / CONFIG.scenarios.fires.holdSec); ctx.stroke(); } }
      }
    }
  }
  if (g.decoy) {                                        // a cardboard cut-out of you, with a sign
    const d = g.decoy; shadow(ctx, d.x, d.y, 10);
    if (CONFIG.visual.sprites) Sprites.human(ctx, d, g.run.char, d.face || Math.PI / 2, { band: g.zdtm ? g.p.team : null });
    ctx.fillStyle = '#f4e6c8'; ctx.fillRect(d.x - 16, d.y - 44, 32, 12); ctx.fillStyle = '#c8102e'; ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center'; ctx.fillText('DECOY', d.x, d.y - 35);
  }
  for (const b of g.bosses || []) {                     // The Mod's rule check: a shrinking whistle ring
    if (b.boss === 'mod' && b.act === 'warn') { const k = b.actT / CONFIG.bosses.mod.warnSec; ctx.strokeStyle = 'rgba(255,255,255,' + (0.4 + 0.4 * Math.sin(t * 30)) + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(b.x, b.y, 60 + 600 * k, 0, 6.3); ctx.stroke(); }
    if (b.boss === 'mallsanta') { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 10, b.face - b.shieldArc, b.face + b.shieldArc); ctx.stroke(); }
  }
  for (const o of g.obstacles) if (o.temp) { o.temp -= UI.dt; }   // temporary barricades crumble
  if (g.obstacles.some((o) => o.temp !== undefined && o.temp <= 0)) { g.obstacles = g.obstacles.filter((o) => !(o.temp !== undefined && o.temp <= 0)); g.nav = buildNav(g.obstacles); g.fields.clear(); }
}
function ring(ctx, x, y, r, col, t, label) {
  ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  if (label) { ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.fillText(label, x, y - r - 8); }
}
function crate(ctx, x, y, glint) {
  shadow(ctx, x, y + 8, 14);
  ctx.fillStyle = '#9a6a3a'; ctx.fillRect(x - 14, y - 12, 28, 24); ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 2; ctx.strokeRect(x - 14, y - 12, 28, 24);
  ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x + 14, y); ctx.stroke(); ctx.fillStyle = '#c8102e'; ctx.fillRect(x - 3, y - 12, 6, 24);
  if (glint) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x - 12, y - 10, 5, 3); }
}

// ------------------------------------------------------------------ HUD ----
function drawRunTop(ctx, g) {
  const s = UI.s, cx = UI.w / 2, narrow = UI.w < 560;
  if (g.zdtm) {
    const M = g.zdtm, R = g.zr || {}, left = Math.max(0, CONFIG.zdtm.roundSec - (g.zdT || 0));
    text(ctx, fmtTime(left), cx, 24 * s, 30, left < 30 ? '#ff6b6b' : '#fff', 'center');
    const r = zdCount(g, 'red'), b = zdCount(g, 'blue');
    text(ctx, 'RED ' + M.wins.red, cx - 60 * s, 52 * s, 16, TEAM.red.color, 'right');
    text(ctx, (g.awfuls ? 'AWFULS' : 'ROUND ' + M.round), cx, 52 * s, 12, '#ffd166', 'center');
    text(ctx, M.wins.blue + ' BLUE', cx + 60 * s, 52 * s, 16, TEAM.blue.color, 'left');
    text(ctx, r + ' left', cx - 60 * s, 70 * s, 11, '#ffc0c0', 'right', false); text(ctx, b + ' left', cx + 60 * s, 70 * s, 11, '#c0d4ff', 'left', false);
    if (R.phase === 'pre') text(ctx, '' + Math.ceil(R.t), cx, UI.h * 0.42, 80, '#ffd166', 'center');
    return;
  }
  const st = g.stage, S = Run.s;
  text(ctx, 'STAGE ' + ((g.storyIdx || 0) + 1) + (narrow ? '' : ': ' + st.name.toUpperCase()), cx, 22 * s, narrow ? 16 : 20, '#ffd166', 'center');
  const goal = typeof scnGoal === 'function' ? scnGoal(g) : '';
  text(ctx, goal, cx, 46 * s, narrow ? 12 : 15, g.scnDone ? '#ff9a9a' : '#cfe6ff', 'center');
  if (S) text(ctx, 'Score ' + S.score, cx, 66 * s, 11, 'rgba(255,209,102,0.85)', 'center', false);
}

function drawRunHUD(ctx, g) {
  const s = UI.s, p = g.p, S = Run.s;
  // Z Creds + brains (top right, under the minimap)
  const A = CONFIG.arena, mw = 140 * s, mh = mw * A.height / A.width, rx = UI.w - 12, ry = 10 + mh + (UI.w < 560 ? 54 * s : 16 * s);
  if (S) {
    drawIcon(ctx, 'zcred', rx - 70 * s, ry, 16 * s); text(ctx, '' + S.creds + (g.credFound ? '+' + g.credFound : ''), rx - 60 * s, ry, 13, '#ffd166', 'left');
    drawIcon(ctx, 'brain', rx - 26 * s, ry, 16 * s); text(ctx, '' + (S.brains + (g.coins || 0)), rx - 16 * s, ry, 13, '#ff9ecb', 'left');
  }
  // objective arrow at the screen edge when it's off-screen
  const tg = g.story && typeof scnTarget === 'function' ? scnTarget(g) : null;
  if (tg && g.phase === 1 && !g.cut) {
    const [sx, sy] = worldToScreen(tg.x, tg.y);
    if (sx < 0 || sy < 0 || sx > UI.w || sy > UI.h) {
      const a = Math.atan2(sy - UI.h / 2, sx - UI.w / 2), m = 46 * s;
      const ex = clamp(UI.w / 2 + Math.cos(a) * UI.w, m, UI.w - m), ey = clamp(UI.h / 2 + Math.sin(a) * UI.h, m + 40 * s, UI.h - m);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(a); ctx.fillStyle = '#ffd166'; ctx.globalAlpha = 0.75 + 0.25 * Math.sin(performance.now() / 160);
      ctx.beginPath(); ctx.moveTo(16 * s, 0); ctx.lineTo(-8 * s, -10 * s); ctx.lineTo(-8 * s, 10 * s); ctx.fill(); ctx.restore();
      text(ctx, tg.label, ex - Math.cos(a) * 26 * s, ey - Math.sin(a) * 22 * s, 11, '#ffd166', 'center');
    }
  }
  // shop items you carry: tap, or keys 1-5
  if (g.phase === 1 && typeof activeItems === 'function') {
    const items = activeItems(g), sz = 40 * s, y = UI.h - (Input.isTouch ? 190 : 150) * s;
    items.forEach((id, i) => {
      const x = 12 + i * (sz + 8 * s), it = shopItem(id);
      ctx.fillStyle = 'rgba(10,25,40,0.7)'; rrect(ctx, x, y, sz, sz, 8 * s); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = ITEM_COLOR[id] || '#fff'; ctx.stroke();
      drawIcon(ctx, ITEM_ICON[id] || 'star', x + sz / 2, y + sz / 2 - 3 * s, sz * 0.55);
      text(ctx, Input.isTouch ? it.name.split(' ')[0] : (i + 1) + ' ' + it.name.split(' ')[0], x + sz / 2, y + sz - 6 * s, 8, '#fff', 'center', false);
      UI.buttons.push({ id: 'item:' + i, x, y, w: sz, h: sz });
      (Input.noJoyRects = Input.noJoyRects || []).push({ x, y, w: sz, h: sz });
    });
    const pas = (p.items || []).filter((id) => shopItem(id) && shopItem(id).passive);
    if (p.antidote) pas.push('antidote');
    if (pas.length) text(ctx, pas.map((id) => shopItem(id).name).join('  '), 12, y - 10 * s, 10, '#cfe6ff', 'left', false);
  }
  // dart sweep: big timer
  if (g.sweep) {
    text(ctx, 'DART SWEEP!', UI.w / 2, UI.h * 0.2, 40, '#ffd166', 'center');
    text(ctx, Math.ceil(g.sweep.t) + '', UI.w / 2, UI.h * 0.2 + 56 * s, 64, g.sweep.t < 3 ? '#ff6b6b' : '#fff', 'center');
    text(ctx, g.sweep.got + ' darts', UI.w / 2, UI.h * 0.2 + 104 * s, 22, '#9bd1ff', 'center');
  }
  if (g.oneOfUsT !== undefined) text(ctx, 'ONE OF US!', UI.w / 2, UI.h * 0.42, 54, '#9be37b', 'center');
  // cutscene letterbox
  if (g.cut) {
    const k = typeof cutZoomK === 'function' ? cutZoomK(g.cut) : 1, bh = UI.h * 0.12 * k;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, UI.w, bh); ctx.fillRect(0, UI.h - bh, UI.w, bh);
    if (k > 0.6) { text(ctx, g.cut.caption, UI.w / 2, UI.h - bh / 2 - 8 * s, 30, g.cut.kind === 'krampus' ? '#ff4d4d' : '#ffb36b', 'center'); text(ctx, g.cut.sub || '', UI.w / 2, UI.h - bh / 2 + 18 * s, 14, '#fff', 'center', false); }
  }
}

// --------------------------------------------------------- full screens ----
function drawBag(ctx, g) {
  const b = g.bag, s = UI.s, cx = UI.w / 2, cy = UI.h * 0.45, t = b.t;
  ctx.fillStyle = 'rgba(8,20,35,0.88)'; ctx.fillRect(0, 0, UI.w, UI.h);
  text(ctx, 'EMPTY THE BAG!', cx, UI.h * 0.12, 34, '#ffd166', 'center');
  // the bin
  ctx.fillStyle = '#2b5fa8'; ctx.fillRect(cx - 70 * s, cy + 20 * s, 140 * s, 100 * s); ctx.fillStyle = '#1d4380'; ctx.fillRect(cx - 76 * s, cy + 14 * s, 152 * s, 12 * s);
  // the quart zip-lock bag tips over and pours
  const tip = clamp(t / 0.8, 0, 1), bx = cx - 40 * s, by = cy - 70 * s;
  ctx.save(); ctx.translate(bx, by); ctx.rotate(tip * 2.1);
  ctx.fillStyle = 'rgba(220,235,255,0.55)'; ctx.fillRect(-34 * s, -40 * s, 68 * s, 80 * s); ctx.fillStyle = '#3b7be0'; ctx.fillRect(-34 * s, -44 * s, 68 * s, 6 * s);
  const left = Math.max(0, 1 - clamp((t - 0.8) / 1.6, 0, 1));
  for (let i = 0; i < 26 * left; i++) { ctx.fillStyle = i % 2 ? '#c8102e' : '#3ddc84'; ctx.fillRect((-28 + (i * 13) % 56) * s, (30 - Math.floor(i / 5) * 12) * s, 10 * s, 3 * s); }
  ctx.restore();
  if (t > 0.8 && t < 2.6) for (let i = 0; i < 12; i++) { const k = ((t * 3 + i / 12) % 1); ctx.fillStyle = i % 2 ? '#c8102e' : '#3ddc84'; ctx.fillRect(cx - 10 * s + Math.sin(i) * 14 * s, by + 30 * s + k * 110 * s, 3 * s, 10 * s); }
  const n = Math.round(b.darts * clamp((t - 0.8) / 1.6, 0, 1));
  text(ctx, n + ' darts', cx, cy + 150 * s, 26, '#9bd1ff', 'center');
  if (t > 2.6) {
    text(ctx, '+' + b.creds + ' Z CRED' + (b.creds === 1 ? '' : 'S') + (b.chests ? '   +' + b.chests + ' from chests' : ''), cx, cy + 190 * s, 26, '#ffd166', 'center');
    drawIcon(ctx, 'zcred', cx - 130 * s, cy + 190 * s, 26 * s);
  }
}

function drawShop(ctx, g) {
  const sh = g.shop, s = UI.s, cx = UI.w / 2, S = Run.s, C = CONFIG.shop;
  ctx.fillStyle = 'rgba(8,20,35,0.92)'; ctx.fillRect(0, 0, UI.w, UI.h);
  text(ctx, 'THE SHOP', cx, 34 * s, 34, '#ffd166', 'center');
  text(ctx, C.motto, cx, 62 * s, 13, '#cfe6ff', 'center', false);
  const price = shopPrice(sh.bought);
  drawIcon(ctx, 'zcred', cx - 92 * s, 88 * s, 20 * s);
  text(ctx, S.creds + ' Z Creds     next item costs ' + price, cx - 78 * s, 88 * s, 15, '#ffd166', 'left');
  const portrait = UI.w < UI.h, cols = portrait ? 2 : 3, n = sh.offer.length, rowsN = Math.ceil(n / cols);
  const cw = Math.min(240 * s, (UI.w - 30) / cols - 10), chh = Math.min(120 * s, (UI.h - 230 * s) / rowsN - 10);
  sh.offer.forEach((id, i) => {
    const it = shopItem(id), col = i % cols, row = Math.floor(i / cols);
    const x = cx + (col - (cols - 1) / 2) * (cw + 10) - cw / 2, y = 110 * s + row * (chh + 10);
    const owned = id !== 'reroll' && holds(g, id), afford = S.creds >= price;
    ctx.fillStyle = owned ? '#2a3a2a' : afford ? '#a30f27' : '#3a3a48'; rrect(ctx, x, y, cw, chh, 12 * s); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = owned ? '#7bf0a0' : '#fff'; ctx.stroke();
    drawIcon(ctx, ITEM_ICON[id] || 'star', x + 26 * s, y + 26 * s, 30 * s);
    text(ctx, it.name, x + 48 * s, y + 22 * s, 15, '#fff', 'left');
    text(ctx, it.passive ? 'passive' : 'use once', x + 48 * s, y + 38 * s, 10, '#ffd166', 'left', false);
    wrapText(ctx, it.desc, x + cw / 2, y + 60 * s, cw - 18 * s, 11 * s, '#e8f1fa');
    if (owned) text(ctx, 'OWNED', x + cw - 10 * s, y + 16 * s, 11, '#7bf0a0', 'right');
    UI.buttons.push({ id: 'shop:' + id, x, y, w: cw, h: chh });
  });
  if (sh.msg) text(ctx, sh.msg, cx, UI.h - 86 * s, 15, '#ffd166', 'center');
  button(ctx, 'shopdone', 'NEXT STAGE  >', cx, UI.h - 44 * s, 260, 52, CONFIG.theme.green);
}

function drawZPick(ctx, g) {
  const s = UI.s, cx = UI.w / 2, z = g.zpick;
  ctx.fillStyle = 'rgba(8,20,35,0.92)'; ctx.fillRect(0, 0, UI.w, UI.h);
  text(ctx, 'ZDTM', cx, 40 * s, 44, '#ff4d4d', 'center');
  text(ctx, 'Zombie Team Death Match: Red vs Blue, 10 v 10. Shot by the other team = you turn.', cx, 74 * s, 13, '#cfe6ff', 'center', false);
  text(ctx, 'PICK YOUR TEAM', cx, 110 * s, 18, '#ffd166', 'center');
  ['red', 'blue'].forEach((t, i) => {
    const x = cx + (i ? 1 : -1) * 90 * s, y = 150 * s, on = z.team === t;
    ctx.fillStyle = TEAM[t].color; ctx.globalAlpha = on ? 1 : 0.45; rrect(ctx, x - 80 * s, y - 26 * s, 160 * s, 52 * s, 10 * s); ctx.fill(); ctx.globalAlpha = 1;
    ctx.lineWidth = on ? 4 : 2; ctx.strokeStyle = '#fff'; ctx.stroke(); text(ctx, TEAM[t].name, x, y, 20, '#fff', 'center');
    UI.buttons.push({ id: 'zteam:' + t, x: x - 80 * s, y: y - 26 * s, w: 160 * s, h: 52 * s });
  });
  text(ctx, 'PICK YOUR BLASTER', cx, 210 * s, 18, '#ffd166', 'center');
  const cw = Math.min(260 * s, UI.w / 2 - 20);
  ZD_CLASSES.forEach((c, i) => {
    const x = cx + (i ? 1 : -1) * (cw / 2 + 8 * s), y = 290 * s, on = z.cls === c.id, B = CONFIG.blasters[c.blaster];
    ctx.fillStyle = on ? '#33506b' : '#1e2c3a'; rrect(ctx, x - cw / 2, y - 66 * s, cw, 132 * s, 12 * s); ctx.fill(); ctx.lineWidth = on ? 4 : 2; ctx.strokeStyle = on ? '#ffd166' : '#fff'; ctx.stroke();
    if (typeof BLASTERS !== 'undefined') BLASTERS.draw(ctx, c.id, x - 10 * s, y - 34 * s, 0, 3 * s, 0, false);
    text(ctx, c.name, x, y + 4 * s, 17, '#fff', 'center');
    wrapText(ctx, c.blurb, x, y + 28 * s, cw - 20 * s, 12 * s, '#cfe6ff');
    text(ctx, B.mag + ' darts, ' + B.reload + 's reload', x, y + 54 * s, 11, '#ffd166', 'center', false);
    UI.buttons.push({ id: 'zcls:' + c.id, x: x - cw / 2, y: y - 66 * s, w: cw, h: 132 * s });
  });
  button(ctx, 'zgo', 'FIGHT!', cx, UI.h - 50 * s, 240, 56, CONFIG.theme.red);
}

// the end of a run: a tally of where the score came from
function drawRunEnd(ctx, g) {
  const r = g.result, s = UI.s, cx = UI.w / 2, st = r.story, zd = r.zdtm;
  ctx.fillStyle = 'rgba(8,20,35,0.9)'; ctx.fillRect(0, 0, UI.w, UI.h);
  let y = UI.h * 0.1;
  text(ctx, r.win ? (zd ? 'MATCH WON!' : 'YOU SURVIVED THE NIGHT!') : (zd ? 'MATCH OVER' : 'RUN OVER'), cx, y, 44, r.win ? CONFIG.theme.gold : '#8fd14f', 'center'); y += 40 * s;
  text(ctx, r.reason, cx, y, 15, '#cfe6ff', 'center', false); y += 40 * s;
  const rows = [];
  if (st) {
    rows.push(['Reached', 'Stage ' + st.reached + ' - ' + st.stageName]);
    rows.push(['ZDTM rounds won', st.zdtmWins + '  x ' + CONFIG.story.score.zdtmRound]);
    rows.push(['ZDTM tags', st.zdtmTags + '  x ' + CONFIG.story.score.zdtmTag]);
    rows.push(['Stages cleared', st.stages + '  x ' + CONFIG.story.score.stage]);
    rows.push(['Bosses beaten', st.bosses + '  x ' + CONFIG.story.score.boss]);
    rows.push(['Brains', st.brains + '  x ' + CONFIG.story.score.brain]);
    rows.push(['Time as a human', fmtTime(r.humanSec)]);
  } else if (zd) {
    rows.push(['Final score', TEAM.red.name + ' ' + zd.wins.red + ' - ' + zd.wins.blue + ' ' + TEAM.blue.name]);
    rows.push(['Your team', TEAM[zd.team].name]);
    rows.push(['Your tags', '' + zd.tags]);
  }
  const lw = Math.min(420 * s, UI.w - 40);
  for (const [k, v] of rows) { text(ctx, k, cx - lw / 2, y, 16, '#cfe6ff', 'left', false); text(ctx, v, cx + lw / 2, y, 16, '#fff', 'right'); y += 26 * s; }
  y += 10 * s;
  text(ctx, 'SCORE  ' + (r.score || 0), cx, y, 34, '#ffd166', 'center'); y += 40 * s;
  if (r.brains) { text(ctx, '+' + r.brains.earned + ' Brains banked   (total ' + r.brains.total + ')', cx, y, 18, '#ff9ecb', 'center'); y += 28 * s; }
  text(ctx, 'Saved to the RUN leaderboard' + (Store.hasRemote() && r.score > 0 ? ' (shared)' : ' (this device)'), cx, y, 12, CONFIG.theme.gold, 'center', false); y += 30 * s;
  button(ctx, 'again', 'PLAY AGAIN', cx, Math.min(y + 20 * s, UI.h - 120 * s), 240, 50, CONFIG.theme.red);
  button(ctx, 'board', 'LEADERBOARD', cx, Math.min(y + 80 * s, UI.h - 64 * s), 240, 44, CONFIG.theme.green);
  button(ctx, 'title', 'MAIN MENU', cx, Math.min(y + 134 * s, UI.h - 18 * s), 240, 40, '#33506b');
}

// standalone ZDTM: how long a match?
function drawZSetup(ctx) {
  backdrop(ctx);
  const s = UI.s, cx = UI.w / 2;
  text(ctx, 'ZDTM', cx, UI.h * 0.16, 54, '#ff4d4d', 'center');
  text(ctx, 'Zombie Team Death Match', cx, UI.h * 0.16 + 40 * s, 18, '#fff', 'center');
  text(ctx, 'Red vs Blue, 10 v 10. Shot by the other team = you turn. Zombies tag anyone.', cx, UI.h * 0.16 + 66 * s, 13, '#cfe6ff', 'center', false);
  [3, 5, 7].forEach((n, i) => button(ctx, 'zbo:' + n, 'BEST OF ' + n, cx, UI.h * 0.42 + i * 64 * s, 240, 52, i === 0 ? CONFIG.theme.red : '#5a1a6a'));
  text(ctx, 'Maps: ' + CONFIG.zdtm.maps.map((m) => stageById(m).name).join(', '), cx, UI.h * 0.42 + 190 * s, 12, '#9fc4e8', 'center', false);
  button(ctx, 'title', 'BACK', cx, UI.h - 50 * s, 200, 46, '#33506b');
}

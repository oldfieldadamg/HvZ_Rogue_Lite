'use strict';
// Drawing for the mid-run bosses, their health bars, and the screen-space label layer
// (squad names, speech bubbles, boss names). Labels are drawn AFTER the pixel-art pass and the
// night lighting, at full screen resolution, so names stay sharp and readable on phones.

function drawBoss(ctx, b, t) {
  const B = CONFIG.bosses[b.boss];
  if (b.boss === 'zena' && b.act === 'wind') {         // charge telegraph: a red lane
    const L = b.speed * B.chargeMult * B.chargeSec + b.r, k = 1 - b.actT / B.chargeWind;
    ctx.globalAlpha = 0.25 + 0.35 * k; ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = b.r * 1.6; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + b.cx * L, b.y + b.cy * L); ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (b.boss === 'bfz' && b.act === 'pound') {          // stomp telegraph: a ring that fills up
    const k = 1 - b.actT / B.poundWind;
    ctx.fillStyle = 'rgba(255,40,40,' + (0.12 + 0.2 * k) + ')'; ctx.beginPath(); ctx.arc(b.x, b.y, B.poundRange * k, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.arc(b.x, b.y, B.poundRange, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
  }
  if (b.boss === 'krampus' && (b.act === 'crouch' || b.act === 'leap')) {   // landing marker
    const pulse = 0.5 + 0.5 * Math.sin(t * 20);
    ctx.strokeStyle = 'rgba(255,60,60,' + (0.5 + 0.4 * pulse) + ')'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(b.tx, b.ty, B.landR, 0, 6.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(b.tx - 10, b.ty); ctx.lineTo(b.tx + 10, b.ty); ctx.moveTo(b.tx, b.ty - 10); ctx.lineTo(b.tx, b.ty + 10); ctx.stroke();
  }
  ctx.globalAlpha = b.hidden ? 0.1 + 0.06 * Math.sin(t * 9) : b.stun > 0 ? 0.65 : 1;
  shadow(ctx, b.x, b.y, b.r * (b.lift ? 0.8 : 1), 1.2);
  const ang = b.act === 'wind' || b.act === 'crouch' ? b.face : (b.fa !== undefined ? b.fa : b.face);
  if (CONFIG.visual.sprites) Sprites.boss(ctx, b, ang, b.flash > 0);
  else { disc(ctx, b.x, b.y - (b.lift || 0), b.r, b.flash > 0 ? '#fff' : '#5e8a4a', '#1f3a18'); }
  if (b.act === 'wind' || b.act === 'crouch') {         // shaking with effort
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 40); ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 6, 0, 6.3); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (b.stun > 0) { ctx.strokeStyle = CONFIG.theme.gold; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y - b.r - 14, 10, t * 8, t * 8 + 4.5); ctx.stroke(); }
}

// Fake boss for the explainer card.
function fakeBoss(id) { const B = CONFIG.bosses[id]; return { big: true, boss: id, name: B.name, x: 0, y: 0, r: B.radius, hp: 1, maxHp: 1, stun: 0, flash: 0, face: Math.PI / 2, lift: 0 }; }

// Top-of-screen health bars: Zanta and every boss on the field.
function drawBossBars(ctx, g) {
  const s = UI.s, list = [];
  if (g.zanta) list.push(g.zanta);
  if (g.bosses) for (const b of g.bosses) list.push(b);
  list.forEach((b, i) => {
    const bw = Math.min(420 * s, UI.w * 0.7), x = UI.w / 2 - bw / 2, y = 74 * s + i * 20 * s, h = 14 * s;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y, bw, h);
    ctx.fillStyle = b.zanta ? '#c8102e' : '#e0561b'; ctx.fillRect(x, y, bw * clamp(b.hp / b.maxHp, 0, 1), h);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x, y, bw, h);
    const tag = b.stun > 0 ? ' (stunned)' : b.hidden ? " (can't see him!)" : '';
    text(ctx, b.name.toUpperCase() + tag, UI.w / 2, y + h / 2, 11, '#fff', 'center');
  });
}

// ---- screen-space labels ----
function worldToScreen(x, y) { return [(x - UI.camX) * UI.z, (y - UI.camY) * UI.z]; }
function pillLabel(ctx, str, x, y, size, color, bg) {
  ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
  const w = ctx.measureText(str).width + size * 0.9, h = size * 1.45;
  ctx.fillStyle = bg || 'rgba(8,16,28,0.78)'; rrect(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color; ctx.fillText(str, x, y + 0.5);
  ctx.textBaseline = 'alphabetic';
}
function drawLabels(ctx, g) {
  const z = UI.z, k = clamp(z, 0.85, 1.4), W = UI.w, H = UI.h;
  const on = (sx, sy) => sx > -80 && sx < W + 80 && sy > -40 && sy < H + 40;
  // squad names: under each ally, in a dark pill so they read over snow and at night
  const nameSize = Math.round((Input.isTouch ? 12 : 12) * k);
  for (const h of g.humans) {
    if (!h.name || h.state !== 'active') continue;
    const [sx, sy] = worldToScreen(h.x, h.y + h.r + 10);
    if (!on(sx, sy)) continue;
    const st = h.stunT > 0 ? ' (stunned)' : h.reloadT > 0 ? ' (reload)' : '';
    const col = h.stunT > 0 ? '#ffb36b' : h.reloadT > 0 ? '#ffd166' : h.rogue ? '#ffc58a' : '#eaf4ff';
    pillLabel(ctx, h.name + st, sx, sy + nameSize * 0.6, nameSize, col);
  }
  // boss names + a small bar over their heads
  const bigs = (g.bosses || []).slice(); if (g.zanta) bigs.push(g.zanta);
  for (const b of bigs) {
    if (b.hidden) continue;
    const [sx, sy] = worldToScreen(b.x, b.y - b.r * 2.2 - (b.lift || 0) - 8);
    if (!on(sx, sy)) continue;
    const bw = 64 * k;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(sx - bw / 2, sy + 9 * k, bw, 5 * k);
    ctx.fillStyle = b.zanta ? '#ff3b3b' : '#ff7a2a'; ctx.fillRect(sx - bw / 2, sy + 9 * k, bw * clamp(b.hp / b.maxHp, 0, 1), 5 * k);
    pillLabel(ctx, b.name, sx, sy, Math.round(13 * k), '#ff9a9a', 'rgba(40,6,10,0.8)');
  }
  // zombie "!" (spotted you) and "?" (lost you)
  for (const m of g.marks || []) {
    const e = m.e, kk = 1 - m.t / 0.9, [sx, sy] = worldToScreen(e.x, e.y - e.r - 16 - Math.min(1, kk * 5) * 6);
    if (!on(sx, sy)) continue;
    ctx.globalAlpha = Math.min(1, m.t * 3); ctx.font = 'bold ' + Math.round(18 * k) + 'px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#102030';
    ctx.strokeText(m.ch, sx, sy); ctx.fillStyle = m.color; ctx.fillText(m.ch, sx, sy); ctx.globalAlpha = 1;
  }
  // speech and pop-up text
  const fs = Math.round(15 * k);
  for (const f of g.floaters) {
    const [sx, sy] = worldToScreen(f.x, f.y);
    if (!on(sx, sy)) continue;
    ctx.globalAlpha = Math.min(1, f.t * 2); ctx.font = 'bold ' + fs + 'px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b1622';
    ctx.strokeText(f.text, sx, sy); ctx.fillStyle = f.color; ctx.fillText(f.text, sx, sy); ctx.globalAlpha = 1;
  }
}

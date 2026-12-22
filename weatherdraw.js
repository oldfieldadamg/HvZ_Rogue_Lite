'use strict';
// V20: how the weather looks. The ground and air parts are for the 2D view; drawWeatherScreen lies over both views.
function wxNight(g) { return g && g.wx ? g.wx.light : 1; }                 // 0 = full daylight, 1 = night
function boltPath(b) { const r = mulberry32(b.seed), P = [[b.x, b.y]]; for (let i = 1; i <= 9; i++) P.push([b.x + (r() - 0.5) * 70 * Math.min(1, i / 3), b.y - i * 62]); return P; }
function drawWeatherGround(ctx, g, vis, t) {
  const W = g.wx; if (!W) return;
  if (W.now === 'snow') { ctx.fillStyle = 'rgba(236,243,250,0.5)'; ctx.fillRect(0, 0, CONFIG.arena.width, CONFIG.arena.height); }
  for (const c of W.chars) if (vis(c.x, c.y, c.r * 2)) { const gr = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, c.r); gr.addColorStop(0, 'rgba(12,9,8,.85)'); gr.addColorStop(0.55, 'rgba(24,17,12,.6)'); gr.addColorStop(1, 'rgba(30,20,12,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 6.3); ctx.fill(); ctx.strokeStyle = 'rgba(8,6,5,.6)'; ctx.lineWidth = 3; for (let i = 0; i < 7; i++) { const a = c.a + i * 0.9; ctx.beginPath(); ctx.moveTo(c.x + Math.cos(a) * c.r * 0.4, c.y + Math.sin(a) * c.r * 0.4); ctx.lineTo(c.x + Math.cos(a + 0.12) * c.r * 1.15, c.y + Math.sin(a + 0.12) * c.r * 1.15); ctx.stroke(); } }
  ctx.fillStyle = '#7cc8ee'; for (const s of W.sweat) if (vis(s.x, s.y, 5)) { ctx.globalAlpha = Math.min(0.75, s.t / 3); ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * 1.4, s.r, 0, 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1;
}
function drawWeatherAir(ctx, g, vis, t) {                                  // drawn after the night, so warnings and bolts are bright
  const W = g.wx; if (!W) return;
  for (const s of W.strikes) if (vis(s.x, s.y, s.r)) { const on = Math.floor(t * 8) % 2; ctx.fillStyle = 'rgba(255,230,80,' + (0.1 + 0.12 * on) + ')'; ctx.strokeStyle = on ? '#fff3a0' : '#ffb800'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(1, s.r * s.t / CONFIG.weather.lightning.warnSec), 0, 6.3); ctx.stroke(); }
  for (const q of W.tor) if (vis(q.x, q.y, 260)) {
    const k = Math.min(1, q.t, CONFIG.weather.tornado.sec - q.t + 0.2);
    for (let i = 0; i < 15; i++) { const u = i / 14, r = 22 + 84 * u * u + 6 * Math.sin(t * 6 + i), x = q.x + Math.sin(t * 3 + i * 0.5) * 10 * u, y = q.y - u * 210; ctx.globalAlpha = k * (0.42 - 0.17 * u); ctx.fillStyle = i % 2 ? '#8d8371' : '#a89c86'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.34, 0, 0, 6.3); ctx.fill(); ctx.globalAlpha = k * 0.6; ctx.strokeStyle = '#e2d8c2'; ctx.lineWidth = 2.5; const a = t * 11 + i; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.34, 0, a, a + 1.7); ctx.stroke(); }
    ctx.fillStyle = '#5a4a34'; for (let i = 0; i < 16; i++) { const a = t * (5 + i % 3) + i * 1.3, r = 30 + (i * 17) % 60; ctx.fillRect(q.x + Math.cos(a) * r, q.y - (i * 13) % 190 + Math.sin(a) * r * 0.3, 5, 4); } ctx.globalAlpha = 1;
  }
  for (const b of W.bolts) { const P = boltPath(b); ctx.lineJoin = 'round'; for (const [c, w] of [['rgba(150,190,255,.55)', 20], ['#ffffff', 6]]) { ctx.strokeStyle = c; ctx.lineWidth = w * b.t / 0.45 + 1; ctx.beginPath(); P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); } }
}
let wxDrops = null;
function drawWeatherScreen(ctx, g, t) {
  const W = g.wx; if (!W) return; const w = UI.w, h = UI.h, k = W.now, low = CONFIG.visual.low, wet = Weather.wet(g), p = g.p;
  ctx.save(); ctx.setTransform(UI.dpr, 0, 0, UI.dpr, UI.dox, UI.doy);
  if (!wxDrops) { const r = mulberry32(9); wxDrops = Array.from({ length: 170 }, () => [r(), r(), 0.6 + r() * 0.8]); }
  const n = Math.round((low ? 60 : 170) * Math.min(1, w * h / 5e5 + 0.4)), wrap = (v, m) => ((v % m) + m) % m;
  if (wet) { ctx.fillStyle = 'rgba(20,34,58,' + (0.1 + 0.1 * (1 - W.light)) + ')'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = 'rgba(190,215,245,.5)'; ctx.lineWidth = 1.3; ctx.beginPath(); for (let i = 0; i < n && i < 170; i++) { const [a, b, s] = wxDrops[i], y = wrap(b * h + t * 900 * s, h + 30) - 15, x = wrap(a * w - t * 180 * s, w); ctx.moveTo(x, y); ctx.lineTo(x - 4 * s, y + 20 * s); } ctx.stroke(); }
  if (Weather.windy(g)) { const c = Math.cos(W.dir), s2 = Math.sin(W.dir); ctx.strokeStyle = 'rgba(235,240,245,.34)'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 26; i++) { const [a, b, s] = wxDrops[i], L = (30 + 60 * s) * W.gust, x = wrap(a * w + c * t * 620 * s, w + 120) - 60, y = wrap(b * h + s2 * t * 620 * s, h + 120) - 60; ctx.moveTo(x, y); ctx.lineTo(x - c * L, y - s2 * L); } ctx.stroke(); }
  if (k === 'snow') { ctx.fillStyle = '#fff'; for (let i = 0; i < n && i < 170; i++) { const [a, b, s] = wxDrops[i]; ctx.globalAlpha = 0.5 + s * 0.3; ctx.fillRect(wrap(a * w + t * 16 + Math.sin(t + i) * 20, w), wrap(b * h + t * 55 * s, h), s * 3.2, s * 3.2); } ctx.globalAlpha = 1; }
  if (k === 'fog') {
    let x = (p.x - UI.camX) * (UI.zw || UI.z), y = (p.y - UI.camY) * (UI.zw || UI.z); if (UI.p3) [x, y] = World3D.project(p.x, p.y, 10);
    const R = Math.min(w, h) * 0.5, c = Math.round(96 + 112 * (1 - W.light)), rgb = c + ',' + (c + 6) + ',' + (c + 12), gr = ctx.createRadialGradient(x, y, R * 0.42, x, y, R * 1.25); gr.addColorStop(0, 'rgba(' + rgb + ',0.06)'); gr.addColorStop(0.55, 'rgba(' + rgb + ',0.66)'); gr.addColorStop(1, 'rgba(' + rgb + ',0.95)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
  }
  if (k === 'heat') { ctx.fillStyle = 'rgba(255,176,60,' + (0.13 + 0.03 * Math.sin(t * 1.3)) + ')'; ctx.fillRect(0, 0, w, h); const gr = ctx.createRadialGradient(w * 0.8, -30, 10, w * 0.8, -30, Math.max(w, h) * 0.7); gr.addColorStop(0, 'rgba(255,246,200,.5)'); gr.addColorStop(1, 'rgba(255,220,120,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h); }
  if (W.flash > 0) { ctx.fillStyle = 'rgba(235,242,255,' + 0.7 * W.flash * W.flash + ')'; ctx.fillRect(0, 0, w, h); }
  ctx.restore();
}
function drawWeatherChip(ctx, g) {                                         // HUD: what it is, and which way the wind takes your darts
  const W = g.wx; if (!W || W.now === 'none' || g.cut) return; const s = UI.s, y = UI.h * 0.36, x = UI.w - 12 * s;
  text(ctx, CONFIG.weather.names[W.now], x, y, 12, '#9fd8ff', 'right');
  if (Weather.windy(g)) { ctx.save(); ctx.translate(x - 16 * s, y + 20 * s); ctx.rotate(W.dir); ctx.scale(s * (0.6 + 0.6 * W.gust), s); ctx.fillStyle = '#eaf4ff'; ctx.strokeStyle = '#102030'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(2, -8); ctx.lineTo(2, -3); ctx.lineTo(-13, -3); ctx.lineTo(-13, 3); ctx.lineTo(2, 3); ctx.lineTo(2, 8); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore(); }
}

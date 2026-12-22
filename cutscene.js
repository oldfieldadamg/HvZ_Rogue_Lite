'use strict';
// Cinematics (pure logic; the camera zoom and letterbox are drawn by rundraw.js). Each kind plays only the
// FIRST time it happens in a run. While one plays the world freezes: only the actors move, everyone else
// turns to watch. Nothing in a cutscene can hurt you.
//   krampus - the first Krampus: freeze + zoom, he walks up to his victim and stuffs them in the sack.
//             (Skipped when you're down to your last squad-mate.)
//   final   - the first NPC FINAL STAND: a cut-off squad-mate spins and shoots - and generally still gets tagged.

function cutSeen(g, kind) {
  const seen = (typeof Run !== 'undefined' && Run.s) ? Run.s.seen : (g.seenCut = g.seenCut || {});
  if (seen[kind]) return true;
  seen[kind] = true; return false;
}

function cutKrampus(g, k, v) {
  if (g.phase !== 1 || activeHumans(g) <= 1 || cutSeen(g, 'krampus')) return false;
  const a = Math.atan2(k.y - v.y, k.x - v.x), A = CONFIG.arena;
  k.x = clamp(v.x + Math.cos(a) * 340, 30, A.width - 30); k.y = clamp(v.y + Math.sin(a) * 340, 30, A.height - 30);
  g.cut = { kind: 'krampus', t: 0, dur: 7, k, v, fx: v.x, fy: v.y, zoom: 1.7, caption: CONFIG.words.krampus, sub: 'is coming for ' + (v.name || 'someone') + '...' };
  sfx(g, 'zanta'); shake(g, 0);
  return true;
}
function cutFinalStand(g, h) {
  if (cutSeen(g, 'final')) return false;
  g.cut = { kind: 'final', t: 0, dur: 2.8, h, fx: h.x, fy: h.y, zoom: 1.9, caption: 'FINAL STAND!!', sub: h.name };
  say(g, h.x, h.y - 30, h.name + ': FINAL STAND!!', '#ffb36b'); sfx(g, 'announce');
  return true;
}

function updateCut(g, dt) {
  const c = g.cut; c.t += dt;
  if (g.banner) { g.banner.t -= dt; if (g.banner.t <= 0) g.banner = null; }
  for (const f of g.floaters) { f.t -= dt * 0.7; f.y -= 20 * dt; }
  g.floaters = g.floaters.filter((f) => f.t > 0);
  const watch = (x, y) => {                          // everyone else stops and turns to look
    for (const h of g.humans) if (h !== c.v && h !== c.h && !h.dead && h.state === 'active') h.face = turnTo(h.face || 0, Math.atan2(y - h.y, x - h.x), dt * 6);
    for (const z of g.zombies) if (z.state === 'active') z.face = Math.atan2(y - z.y, x - z.x);
    const p = g.p; p.aim = Math.atan2(y - p.y, x - p.x); p.aimT = 0.3;
  };
  if (c.kind === 'krampus') {
    const k = g.krampus;
    if (!k) { g.cut = null; return; }
    updateKrampus(g, dt);
    if (!c.said && c.t > 0.6) { c.said = true; say(g, k.x, k.y - k.r - 26, nameLine(pick(CONFIG.krampus.taunt), (c.v && c.v.name) || 'you'), '#ff4d4d'); }
    if (k.act === 'carry' && !c.grabAt) { c.grabAt = c.t; c.sub = (c.v.name || 'They') + CONFIG.words.krIn; }
    const tx = (k.x + c.v.x) / 2, ty = (k.y + c.v.y) / 2, q = Math.min(1, dt * 3);
    c.fx += (tx - c.fx) * q; c.fy += (ty - c.fy) * q;
    watch(k.x, k.y);
    if ((c.grabAt && c.t - c.grabAt > 1.8) || c.t > c.dur) { g.cut = null; banner(g, CONFIG.words.krampus + ' took ' + (c.v.name || 'a squad-mate') + '! Stay out of his way.', '#ff8a8a', 3); }
  } else if (c.kind === 'final') {
    const h = c.h;
    h.face = (h.face || 0) + dt * (c.t < 1.1 ? 14 : 3);   // the spin
    if (!c.fired && c.t > 1.0) { c.fired = true; finalStandFire(g, h); shake(g, 4); }
    if (c.fired) { updateBullets(g, dt); updateFx(g, dt); }
    watch(h.x, h.y);
    if (c.t > c.dur) g.cut = null;
  } else g.cut = null;
}
// 0..1 how far the camera has zoomed in (eases in and out)
function cutZoomK(c) { return c ? Math.min(1, c.t / 0.5, Math.max(0, (c.dur - c.t) / 0.4) + (c.grabAt && c.t - c.grabAt > 1.4 ? 0 : 0)) : 0; }

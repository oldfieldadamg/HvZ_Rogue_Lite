'use strict';
// What the later missions share: a place to do something at (a "spot"), squads that share the spots out, a horde that waits
// round the corner of them, the bar at the top and the rings on the ground. night, power, rescue and final build on this.
// The squads, the horde's groups, the respawn clock and the tricks stay in mod.js.
const Jobs = (() => {
  const K = { fans: 0.35, nose: 0.7, every: 20, wake: 60, crew: [0, 0.5, 0.75, 0.9, 1, 1.08, 1.15], offerSec: 13, early: 0.22 };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), live = (h) => !h.dead && h.state === 'active', one = (l) => l[Math.floor(Math.random() * l.length)], A = CONFIG.arena;
  const left = (g) => Invite.headcount(g), lost = (g) => 1 - left(g) / g.invite.start;
  const up = (z) => !z.dead && (z.state === 'active' || z.state === 'planted') && !(z.stun > 0);

  // who stands in the ring of a spot: s.n humans, s.zs zombies, s.me / s.mine = you are one of them
  function count(g, s, r) {
    const p = g.p; r = r || s.r; s.n = s.zs = 0; for (const h of g.humans) if (live(h) && dist(h, s) < r) s.n++; for (const z of g.zombies) if (up(z) && dist(z, s) < r) s.zs++;
    s.me = g.phase === 1 && dist(p, s) < r; if (s.me) s.n++; s.mine = g.phase === 2 && !p.needBase && dist(p, s) < r + 6; if (s.mine) s.zs++; return s;
  }
  // something solid stands there (half sizes): walk round it, people and zombies alike
  function shove(g, x, y, w, h) {
    const f = (e) => { const dx = e.x - x, dy = e.y - y, ox = w + e.r - Math.abs(dx), oy = h + e.r - Math.abs(dy); if (ox <= 0 || oy <= 0) return; if (ox < oy) e.x += dx < 0 ? -ox : ox; else e.y += dy < 0 ? -oy : oy; };
    f(g.p); for (const o of g.humans) if (live(o)) f(o); for (const z of g.zombies) if (!z.dead && z.state === 'active') f(z);
  }
  const crew = (n) => K.crew[Math.min(n, K.crew.length - 1)];

  // ------------------------------------------------------------- the squads ----
  function choose(g, I, q, L) {
    let b = null, bs = 1e9;
    for (const s of L) { const pals = I.squads.filter((o) => o !== q && o.n && o.spot === s).length, v = dist(s, q.a) + (pals === 1 ? -150 : pals * 380) + Invite.nearZ(g, s.x, s.y, 300) * 70 / q.bold + rand(0, 350); if (v < bs) { bs = v; b = s; } }
    return b;
  }
  function goal(g, I, q, dt) {
    const L = I.ms.open(g); q.jobT = (q.jobT || 0) - dt; q.near = 24;
    if (!L.length) return q.a;
    if (!L.includes(q.spot) || q.jobT <= 0) { const was = q.spot; q.jobT = rand(22, 40); q.spot = choose(g, I, q, L); if (q.spot !== was || !q.at) stand(g, q); else if (Math.random() < 0.6) stand(g, q); }
    return q.at;
  }
  function stand(g, q) { const s = q.spot, a = q.i * 1.257 + rand(-0.5, 0.5), r = s.r * 0.5; q.at = freeSpot(g, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 0, 20, 14); if (dist(q.at, s) > s.r * 0.8) q.at = { x: s.x, y: s.y }; }

  // --------------------------------------------------------------- the horde ----
  const calm = (I) => I.hold > 0 || I.mercy;
  // a place to wait near a point: round a corner, so nobody sees them coming
  function hide(g, I, w, d, G) { let b = null, bs = 1e9; for (const n of I.nooks) { const e = dist(n, w); if (e < 150 || e > d + 260) continue; const s = Math.abs(e - d) + (segClear(g, n.x, n.y, w.x, w.y, 2) ? 260 : 0) + dist(n, G) * 0.15 + rand(0, 90); if (s < bs) { bs = s; b = n; } } return b || w; }
  function backOff(g, I, G) {      // called back: the quietest corner that is not too far
    if (!G.far || !(I.t - (G.farT === undefined ? -99 : G.farT) < 6)) { G.farT = I.t; let bs = -1e9; const L = g.humans.filter(live); if (g.phase === 1) L.push(g.p); for (const n of I.nooks) { let m = 750; for (const h of L) m = Math.min(m, dist(h, n)); const v = m - dist(n, G) * 0.3; if (v > bs) { bs = v; G.far = n; } } }
    G.spotT = -99; return G.far;
  }
  function guards(g, I, G, alive) {      // wait at the spot people are heading for, and go when they get there
    const L = I.ms.watch ? I.ms.watch(g) : I.ms.open(g); if (calm(I) || !L.length) { const n = backOff(g, I, G); G.x = n.x; G.y = n.y; G.s = null; G.focus = alive[0]; return; }
    const near = (s) => alive.slice().sort((a, b) => dist(a.a, s) - dist(b.a, s))[0]; G.cd2 = (G.cd2 || 0) - 0.4;
    if (G.cd2 <= 0 || !L.includes(G.s)) { G.cd2 = 10; let b = null, bs = 1e9; for (const s of L) { const v = Math.abs(dist(near(s).a, s) - 300) + dist(s, G) * 0.25; if (v < bs) { bs = v; b = s; } } if (b !== G.s || !G.n) { G.s = b; G.n = hide(g, I, b, 280, G); } }
    G.x = G.n.x; G.y = G.n.y; G.focus = near(G.s); if (dist(G.focus.a, G.s) < G.s.r + K.wake) G.attack = Math.max(G.attack, 2);
  }
  function wait(g, I, G) {               // trailers and flankers: out of sight near the squad they picked
    if (calm(I)) return backOff(g, I, G);
    if (!(I.t - (G.spotT === undefined ? -99 : G.spotT) < 14)) { G.spotT = I.t; G.w = hide(g, I, G.focus.a, 430, G); } return G.w;
  }
  function wait0(g, I, G, w) { if (!(I.t - (G.spotT === undefined ? -99 : G.spotT) < 12)) { G.spotT = I.t; G.w = hide(g, I, w, 380, G); } return G.w; }      // the same, near a fixed point, and never called back
  const gather = (g, I, G) => { let n = 0, o = 0; for (const z of g.zombies) if (!z.dead) { n++; if (z.state === 'out') o++; } return o < n * 0.4 || I.t - (G.last || 0) > 34; };      // together, not one by one
  function pushDue(g, I) { const L = I.ms.pushAt; if (I.pushN >= L.length || I.t < L[I.pushN]) return false; if (left(g) >= Invite.wantLeft(I) - 1) return true; I.pushN++; return false; }
  function magnet(g, z) { let b = null, bd = 800; for (const s of g.invite.ms.open(g)) if (s.n > 0) { const d = dist(s, z); if (d < bd) { bd = d; b = s; } } return b; }
  function zbase(g, I, L) { if (!g.base) return; const off = (q) => Math.min(...L.map((s) => dist(s, q))), n = I.nooks.filter((q) => q.x > 200 && q.y > 200 && q.x < A.width - 200 && q.y < A.height - 200).sort((a, b) => off(b) - off(a))[0]; if (n) { g.base.x = n.x; g.base.y = n.y; } }      // the zombies' own base: far from everything
  function add(g, I, w, n, type) {       // more of them, out of sight near w (debug = on top of the fixed count, the game's own word for it)
    const h = I.nooks.slice().sort((a, b) => dist(a, w) - dist(b, w)), at = h.find((s) => g.humans.every((o) => !live(o) || dist(o, s) > 430) && (g.phase === 2 || dist(g.p, s) > 480)) || h[0], out = [];
    for (let k = 0; k < n; k++) { const z = zombieObj(0, 0); initZombie(z, type || rollType(g, null)); const f = freeSpot(g, at.x, at.y, 0, 110, z.r); z.x = f.x; z.y = f.y; z.debug = true; g.zombies.push(z); out.push(z); } return out;
  }

  // too easy? The Dean has an idea: at most once a mission, and it is always up to you
  function offer(g, kind) { const S = g.scn; if (S.asked) return; S.asked = true; if (g.phase === 1) { S.offer = { t: K.offerSec, kind }; sfx(g, 'announce'); } else if (Math.random() < 0.6) g.invite.ms.yes(g, kind); }
  function answer(g, yes) { const S = g.scn, I = g.invite, o = S && S.offer; if (!o || I.over) return; S.offer = null; S.answered = yes ? 'yes' : 'no'; if (yes) I.ms.yes(g, o.kind); }
  function tick(g, dt) { const o = g.scn.offer; if (o) { o.t -= dt; if ((g.phase !== 1 && !o.z) || o.t <= 0) g.invite.ms.answer(g, false); } }      // o.z: a question for the zombies (test missions)

  // ------------------------------------------------------------- what you see ----
  function panel(ctx, g, t, col, right, k, fill, marks) {
    const I = g.invite; if (I.over || g.cut) return; const s = UI.s, slim = UI.w < 560, y = slim ? UI.h * 0.19 - 46 : 64 * s, sx = y < 106 ? 56 : 12, w = slim ? Math.min(UI.w - sx - 86, 340) : 330 * s, x = slim ? sx : (UI.w - w) / 2, h = slim ? 38 : 42 * s, px = slim ? 13 / s : 13, top = slim ? 14 : 15 * s;
    ctx.fillStyle = 'rgba(10,25,40,0.72)'; rrect(ctx, x, y, w, h, 8); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke(); text(ctx, t, x + 10, y + top, px, col, 'left'); text(ctx, right, x + w - 10, y + top, px, '#fff', 'right');
    const bx = x + 10, bw = w - 20, by = y + h - (slim ? 10 : 12 * s); ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(bx, by, bw, 5); ctx.fillStyle = fill; ctx.fillRect(bx, by, bw * clamp(k, 0, 1), 5); ctx.fillStyle = 'rgba(255,255,255,0.75)'; for (const m of marks || []) ctx.fillRect(bx + bw * m - 1, by - 2, 2, 9);
  }
  function mini(ctx, mx, my, kx, ky, g) { ctx.save(); for (const l of g.invite.ms.labels(g)) { ctx.fillStyle = l.col; ctx.beginPath(); ctx.arc(mx + l.x * kx, my + l.y * ky, 4, 0, 6.3); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke(); } ctx.restore(); }
  function rings2d(ctx, g, t, ring) { for (const l of g.invite.ms.labels(g)) { ring(ctx, l.x, l.y, l.r, l.col, t, l.text); if (l.k > 0) { ctx.strokeStyle = l.col; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(l.x, l.y, l.r * 0.8, -Math.PI / 2, -Math.PI / 2 + 6.283 * clamp(l.k, 0, 1)); ctx.stroke(); } } }
  // a little box builder for things that stand about: b(x, y, z, sx, sy, sz, colour) around a place, turned by a
  const at3 = (W, x0, y0, a, k) => { const c = Math.cos(a || 0) * (k || 1), s = Math.sin(a || 0) * (k || 1), z1 = k || 1; return (x, y, z, sx, sy, sz, cl, li) => W.put(W.P.box, x0 + x * c - z * s, y * z1, y0 + x * s + z * c, sx * z1, sy * z1, sz * z1, -(a || 0), W.col(cl), li); };

  // a mission = this, plus its own open(), begin(), update(), labels(), words
  const make = (m) => Object.assign({ K, goal, guards, wait, gather, pushDue, magnet, answer, mini, trolls() {}, pushAt: [], people: 25, day: 1, frac: () => 0, home: (g) => ({ x: g.p.x, y: g.p.y, r: 120 }), draw2d(ctx, S, t, ring, g) { rings2d(ctx, g, t, ring); }, lv: m.LEVELS.medium }, m);
  return { K, make, dist, live, one, left, lost, count, shove, crew, choose, stand, goal, guards, hide, wait0, zbase, add, offer, tick, panel, rings2d, at3 };
})();

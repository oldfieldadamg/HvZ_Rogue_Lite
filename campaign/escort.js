'use strict';
// Mission 2, the escort: a cart with a professor and a pot of soup, pushed across campus (private test only). Loads after mod.js.
// Everything the two missions share (squads, mods, respawn clock, tricks) stays in mod.js; this file only says what the job is.
const Escort = (() => {
  const K = {
    crew: [0, 0.62, 0.8, 0.9, 1, 1.06, 1.12], near: 150, block: 150,     // how much of the cart's speed 1, 2, 3 ... people get out of it; one ring: people in it push, a zombie in it stops it
    stairs: 0.5, ring: 120, lateAt: 48, boomAt: 95, shieldAt: 40, fastAt: 30,      // half speed on steps; when the late squad turns up; when the first shield can come
    ambush: 460, wake: 170, pushAt: [0.2, 0.45, 0.72], fans: 0.4, trollCd: 15, every: 20, nose: 0.6,
    offerAt: 560, offerSec: 13, aheadBy: 0.115, lost: 0.22,                          // scenic route: offered this far before the fork, if the cart is this much ahead of the clock and at most this share is tagged
  };
  const LEVELS = {
    easy: { zombies: 14, shields: 2, saved: 1, plan: 16, you: 120, floor: 0.7, cool: 2.8, speed: 24 },
    medium: { zombies: 17, shields: 3, plan: 14, you: 200, floor: 0.7, cool: 2.9, speed: 23 },
    hard: { zombies: 23, shields: 5, plan: 10, you: 220, floor: 0.5, cool: 3.2, speed: 22, breakAt: [230, 380] },
  };
  // the way: corner points of real paths (map data: OpenStreetMap contributors)
  const WAY = [[250, 1700], [252, 1349], [304, 1200], [328, 1096], [338, 982], [404, 996], [399, 563], [436, 551], [458, 520], [461, 501], [1127, 503], [1173, 503], [1978, 507]];
  const DIRECT = [[1974, 1101], [2004, 1187], [2051, 1251], [2112, 1297], [2186, 1327], [2290, 1426], [2348, 1521], [2368, 1579], [2960, 1572]];
  const SCENIC = [[2415, 507], [2414, 636], [2578, 813], [2606, 825], [2650, 834], [3110, 837], [3112, 1092], [3027, 1092], [2934, 1080], [2675, 1079], [2675, 1574], [2960, 1572]];
  const STEPS = [[1127, 503], [1173, 503]];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function route(pts) { const d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, d, len: d[d.length - 1] }; }
  function at(R, s) { s = clamp(s, 0, R.len); let i = 1; while (i < R.d.length - 1 && R.d[i] < s) i++; const a = R.pts[i - 1], b = R.pts[i], l = R.d[i] - R.d[i - 1] || 1, k = (s - R.d[i - 1]) / l; return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l }; }
  const FORK = route(WAY).len, FULL = route(WAY.concat(DIRECT)), STAIR = [route(WAY.slice(0, WAY.findIndex((q) => q[0] === STEPS[0][0]) + 1)).len, 0]; STAIR[1] = STAIR[0] + 46;

  // ------------------------------------------------------------------ start ----
  function place(g) { g.p.x = 300; g.p.y = 1590; }
  function begin(g, I, home) {
    const troll = Invite.troll || 1 + Math.floor(Math.random() * 4), lv = Escort.lv; I.troll = troll;
    models(typeof MODELS3D === 'undefined' ? null : MODELS3D); CONFIG.zombies.types.shield.max = lv.shields; Invite.C.hour = 2;
    g.typesAt = { basic: 0, fast: K.fastAt, shield: K.shieldAt, boomer: Invite.RULES.boomAt };
    // the zombies' own base goes wherever is farthest from every way the cart can take
    if (g.base) { const L = [WAY.concat(DIRECT), SCENIC], off = (q) => { let m = 1e9; for (const P of L) for (let i = 1; i < P.length; i++) m = Math.min(m, pointSegDist(q.x, q.y, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1])); return m; }; const n = I.nooks.filter((q) => q.x > 200 && q.y > 200 && q.x < CONFIG.arena.width - 200 && q.y < CONFIG.arena.height - 200).sort((a, b) => off(b) - off(a))[0]; if (n) { g.base.x = n.x; g.base.y = n.y; } }
    I.groups.push({ i: 3, name: 'Trolls', x: 0, y: 0, attack: 0, cd: 0, slow: 0, troll: true });
    const c = at(FULL, 0); return { id: 'cart', t: 0, got: 0, home, R: FULL, s: 0, cart: { x: c.x, y: c.y, a: Math.atan2(c.dy, c.dx), roll: 0, by: 0, why: 'nobody', stop: 0 }, scenic: false, offer: null, asked: false, line: 6 };
  }
  const home = () => { const q = at(FULL, FULL.len); return { x: q.x, y: q.y, r: K.ring }; };
  const frac = (g) => g.scn.s / g.scn.R.len;

  // ------------------------------------------------------------- the squads ----
  // The head mod only says "stay with the cart". Who pushes, who scouts ahead and who wanders off is up to the squads.
  function pick(g, I, q) {
    const S = g.scn, r = Math.random(), others = I.squads.filter((o) => o !== q && !o.me && o.n && o.job === 'push').length, me = g.phase === 1 && dist(g.p, S.cart) < K.near;
    q.jobT = rand(11, 20); q.side = Math.random() < 0.5 ? 1 : -1;
    if (!others && (!me || r < 0.7)) { q.job = 'push'; return; }
    if (r < 0.17) { q.job = 'roam'; q.jobT = rand(5, 9); const a = rand(0, 6.283); q.spot = freeSpot(g, S.cart.x + Math.cos(a) * 330, S.cart.y + Math.sin(a) * 330, 0, 90, 14); return; }
    const f = Math.random() < q.help * 0.5 && I.squads.find((o) => o !== q && o.n && dist(o.a, q.a) < 700 && Invite.nearZ(g, o.a.x, o.a.y, 240) >= 3); if (f) { q.job = 'help'; q.of = f; q.jobT = rand(6, 11); return; }
    const w = [['push', others ? 0.3 : 1], ['front', 0.9 * q.bold * q.bold], ['rear', 0.9 / q.bold], ['side', 0.8]]; let k = Math.random() * w.reduce((s, o) => s + o[1], 0); for (const [n, v] of w) if ((k -= v) <= 0) { q.job = n; break; }
  }
  function goal(g, I, q, dt) {
    const S = g.scn, c = S.cart; q.jobT = (q.jobT || 0) - dt; if (!q.job || q.jobT <= 0) pick(g, I, q);
    if (c.why === 'nobody' && c.stop > 2.5 && q.job !== 'push' && I.squads.filter((o) => o.n && !o.me).every((o) => o === q || dist(o.a, c) >= dist(q.a, c)) && Math.random() < dt * 0.9) { q.job = 'push'; q.jobT = rand(12, 20); if (Math.random() < 0.5) say(g, q.a.x, q.a.y - 30, pickOne(['We got the cart!', 'Who left the professor?', 'Cart! Cart!']), q.color); }
    q.near = 26; if (q.job === 'help') return q.of.n ? q.of.a : c; if (q.job === 'roam') return q.spot;
    const w = q.job === 'front' ? at(S.R, S.s + 330) : q.job === 'rear' ? at(S.R, S.s - 270) : at(S.R, S.s + 12); let x = w.x, y = w.y;
    if (q.job === 'push') { x -= w.dx * 45 - w.dy * q.side * 62; y -= w.dy * 45 + w.dx * q.side * 62; } else if (q.job === 'side') { x -= w.dy * q.side * 250; y += w.dx * q.side * 250; if (pointBlocked(g, x, y)) { x = w.x; y = w.y; } }
    return { x: clamp(x, 40, CONFIG.arena.width - 40), y: clamp(y, 40, CONFIG.arena.height - 40) };
  }
  const pickOne = (l) => l[Math.floor(Math.random() * l.length)];

  // --------------------------------------------------------------- the horde ----
  const crew = (g, alive) => alive.slice().sort((a, b) => dist(a.a, g.scn.cart) - dist(b.a, g.scn.cart))[0];
  // a place to wait near a point of the way: around a corner, so nobody sees them coming
  function hide(g, I, w, d, G) { let b = null, bs = 1e9; for (const n of I.nooks) { const e = dist(n, w); if (e < 150 || e > d + 260) continue; const s = Math.abs(e - d) + (segClear(g, n.x, n.y, w.x, w.y, 2) ? 260 : 0) + dist(n, G) * 0.15 + rand(0, 90); if (s < bs) { bs = s; b = n; } } return b || w; }
  const calm = (I) => I.hold > 0 || I.mercy;
  function backOff(g, G, k) { const S = g.scn, w = at(S.R, S.s - 620), v = at(S.R, S.s), l = dist(w, v); G.x = l > 200 ? w.x : v.x + 520; G.y = clamp(w.y + k, 60, CONFIG.arena.height - 60); G.s = undefined; G.spotT = -99; }
  function guards(g, I, G, alive) {                            // wait round a corner further down the path, let it come close, then go all at once
    const S = g.scn; G.focus = crew(g, alive); if (calm(I)) return backOff(g, G, 60);
    if (G.s === undefined || S.s > G.s + 40 || G.R !== S.R) { G.s = Math.min(S.R.len - 200, S.s + K.ambush); G.R = S.R; const n = hide(g, I, at(S.R, G.s), 260, G); G.x = n.x; G.y = n.y; }
    if (G.s - S.s < K.wake) G.attack = Math.max(G.attack, 2);
  }
  // trailers and flankers: the whole crowd walks with the cart, so wait well out of dart range, out of sight, a bit ahead or behind
  function wait(g, I, G) {
    const S = g.scn; if (I.hold > 0 || I.mercy) { const o = { x: G.x, y: G.y }; backOff(g, o, G.i * 40); return o; }
    if (!(I.t - (G.spotT === undefined ? -99 : G.spotT) < 14)) { G.spotT = I.t; G.w = hide(g, I, at(S.R, S.s + (G.i === 1 ? -120 : 200)), 470, G); } return G.w;
  }
  // go together: not while half the horde is still sitting out (or they come one by one and get picked off)
  const gather = (g, I, G) => { let n = 0, o = 0; for (const z of g.zombies) if (!z.dead) { n++; if (z.state === 'out') o++; } return o < n * 0.4 || I.t - (G.last || 0) > 34; };
  function trolls(g, I, alive) {
    const S = g.scn, G = I.groups[3], q = I.squads[I.troll];
    if (!I.revealed) {
      if (I.t < K.lateAt) return; I.revealed = I.t;            // here they are at last, with the bandana in the wrong place
      const w = at(S.R, S.s + 620), n = I.nooks.slice().sort((a, b) => dist(a, w) - dist(b, w)), h = n.find((s) => g.humans.every((o) => dist(o, s) > 480) && dist(g.p, s) > 480) || n[0], N = typeof Names !== 'undefined' ? Names : null, used = new Set();
      for (let k = 0; k < Invite.C.perSquad; k++) { const z = zombieObj(0, 0); initZombie(z, 'basic'); const f = freeSpot(g, h.x, h.y, 0, 90, z.r); z.x = f.x; z.y = f.y; z.troll = q; z.body = 'troll' + ((k * 3 + I.troll) % 8); z.name = N ? N.person(used) : q.name; z.speed = TROLL; z.ord = G; z.brk = 260; z.sx = rand(-60, 60); z.sy = rand(-60, 60); g.zombies.push(z); }
      G.x = h.x; G.y = h.y; G.last = I.t - 6; banner(g, g.phase === 1 ? q.name.toUpperCase() + ' ARE HERE. AS ZOMBIES!' : q.name.toUpperCase() + ' ARE WITH US TODAY!', '#ff8a3c', 3.5); sfx(g, 'announce'); return;
    }
    G.focus = crew(g, alive); const mine = g.zombies.filter((z) => z.troll && !z.dead && z.state === 'active');
    for (const z of mine) { if (!z.ord) z.ord = G; if (Math.random() < 0.012) say(g, z.x, z.y - 28, pickOne(['Surprise!', 'We switched!', 'It is just for today!', 'Tag! I mean brains!', 'You said we could be late!']), q.color); }
    if (G.attack > 0) return; if (calm(I)) return backOff(g, G, -60);
    const w = at(S.R, S.s + 90); if (!(I.t - (G.spotT === undefined ? -99 : G.spotT) < 20)) { G.spotT = I.t; const n = hide(g, I, w, 470, G); G.x = n.x; G.y = n.y; }
    const here = mine.filter((z) => dist(z, G) < 190).length;
    if (!I.hold && !I.mercy && G.cd <= 0 && mine.length && ((here >= mine.length * 0.6 && gather(g, I, G)) || I.t - G.last > 30)) { G.attack = Invite.C.charge; G.cd = Invite.C.charge + K.trollCd; G.last = I.t; const z = mine[0]; say(g, z.x, z.y - 30, q.name + ', go!', q.color); }
  }
  const TROLL = 116;
  { const ba = becomeActive; becomeActive = (g, z) => { ba(g, z); if (z.troll) { initZombie(z, 'basic'); z.speed = TROLL; } }; }      // a troll stays a troll until dinner

  // Some of a charging group go for the cart itself (shields always do): standing next to it is what stops it.
  { const br = zombieBrain; zombieBrain = (g, z, def, dt, scale) => {
    const I = g.invite, G = z.ord; if (!I || !I.ms || !I.mod || !G || !G.attack || z.lw > 0 || z.lt > 0 || z.type === 'boomer') return br(g, z, def, dt, scale);
    const c = I.ms.magnet(g, z); if (!c) return br(g, z, def, dt, scale); const d = dist(z, c); if (z.fan === undefined) z.fan = Math.random() < I.ms.K.fans; if (!(z.fan || z.shield) || d > 800) return br(g, z, def, dt, scale);
    if (nearestPrey(g, z.x, z.y, z.shield ? 60 : 95)) return br(g, z, def, dt, scale);
    z.lurk = null; z.target = null; z.mode = 'order'; const want = Math.atan2(c.y - z.y, c.x - z.x); if (d < 52) return { vx: 0, vy: 0, want: z.face + Math.sin(g.t * 1.3 + z.sx) * 0.4 };
    const q = d > 120 ? steerDir(g, z, { x: c.x, y: c.y, spot: 1 }) : { x: (c.x - z.x) / d, y: (c.y - z.y) / d }, sp = z.speed * scale * Invite.C.rush; return { vx: q.x * sp, vy: q.y * sp, want };
  }; }

  // ----------------------------------------------------------------- update ----
  function update(g, I, dt) {
    const S = g.scn, c = S.cart, p = g.p, live = (h) => !h.dead && h.state === 'active'; S.t += dt;
    let n = 0, zs = 0; for (const h of g.humans) if (live(h) && dist(h, c) < K.near) n++; c.me = g.phase === 1 && dist(p, c) < K.near; if (c.me) n++;
    for (const z of g.zombies) if (!z.dead && (z.state === 'active' || z.state === 'planted') && !(z.stun > 0) && dist(z, c) < K.block) zs++; c.mine = g.phase === 2 && !p.needBase && dist(p, c) < K.block + 6; if (c.mine) zs++;
    c.by = n; c.zs = zs; const step = S.s > STAIR[0] && S.s < STAIR[1]; c.step = step;
    c.why = zs ? 'zombie' : !n ? 'nobody' : ''; const v = c.why ? 0 : Escort.lv.speed * K.crew[Math.min(n, K.crew.length - 1)] * (step ? K.stairs : 1) * (Escort.pace || 1); c.v = (c.v || 0) + (v - (c.v || 0)) * Math.min(1, dt * (v ? 1.2 : 7)); if (!v && c.v < 1) c.v = 0;
    c.stop = c.why ? c.stop + dt : 0; I.stat = I.stat || { roll: 0, nobody: 0, zombie: 0 }; I.stat[c.why || 'roll'] += dt;
    S.s = Math.min(S.R.len, S.s + c.v * dt); c.roll += c.v * dt; const q = at(S.R, S.s), a = Math.atan2(q.dy, q.dx); c.x = q.x; c.y = q.y; c.a += angDiff(a, c.a) * Math.min(1, dt * 3);
    const shove = (e, r) => { const dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy) || 1; if (d < r) { e.x += dx / d * (r - d); e.y += dy / d * (r - d); } }; shove(p, 40 + p.r); for (const h of g.humans) if (live(h)) shove(h, 42 + h.r); for (const z of g.zombies) if (z.state === 'active') shove(z, 34 + z.r);
    S.line -= dt; if (S.line <= 0 && dist(p, c) < 420) { S.line = rand(13, 22); say(g, c.x, c.y - 74, pickOne(c.why === 'nobody' ? ['Hello? I am still here.', 'Is it lunch?', 'I can not walk. Greg pushed me on the stairs.'] : c.why ? ['Shoo! Office hours are Tuesday!', 'That one was in my class!', 'It is touching the cart!'] : step ? ['Ow. Ow. Ow.', 'Stairs. Of course.'] : ['Mind the pot!', 'The lid moved. That is normal.', 'Do NOT open the pot.', 'Left a bit. No, the other left.', 'I give this ride a C plus.', 'It is only soup. Mostly.']), '#cfe6ff'); }
    // too easy? the Dean has an idea
    if (!S.asked && S.s > FORK - K.offerAt) { S.asked = true; const lost = 1 - (g.humans.filter((h) => !h.dead).length + (g.phase === 1 ? 1 : 0)) / I.start; S.lead = S.s / FULL.len - I.t / Invite.C.limit; if (Escort.force || (S.lead > K.aheadBy && lost <= K.lost)) { if (g.phase === 1) { S.offer = { t: K.offerSec }; sfx(g, 'announce'); } else if (Math.random() < 0.6) answer(g, true); } }
    if (S.offer) { S.offer.t -= dt; if (g.phase !== 1 || S.offer.t <= 0 || S.s > FORK - 30) answer(g, false); }
    if (S.scenic && !S.sent && S.s > FORK + 120) { S.sent = true; I.more = true; }                       // of course he told the horde
    return S.s >= S.R.len - 2;
  }
  function answer(g, yes) { const S = g.scn, I = g.invite; if (!S || S.id !== 'cart' || S.answered || S.s > FORK - 1) return; S.offer = null; S.answered = yes ? 'yes' : 'no'; if (yes) { S.scenic = true; S.R = route(WAY.concat(SCENIC)); if (g.phase === 1) banner(g, 'THE SCENIC ROUTE!', '#ffd166', 3); } }
  const pushDue = (g, I) => { if (I.pushN >= K.pushAt.length || frac(g) < K.pushAt[I.pushN]) return false; if (Invite.headcount(g) >= Invite.wantLeft(I) - 1) return true; I.pushN++; return false; };      // no big push on top of a bad patch
  function target(g) { const S = g.scn; if (!S || g.invite.over) return null; return { x: S.cart.x, y: S.cart.y, label: 'CART' }; }

  // ------------------------------------------------------------- what you see ----
  const pct = (g) => Math.floor(frac(g) * 100);
  function status(g) {
    const S = g.scn, c = S.cart, z = g.phase === 2;
    if (c.why === 'zombie') return z ? [c.mine ? 'STOPPED: you are holding it!' : 'STOPPED: the horde is on it', '#9be37b'] : ['STOPPED: zombie at the cart', '#ff9a7a'];
    if (c.why === 'nobody') return z ? ['STOPPED: nobody is pushing', '#9be37b'] : ['STOPPED: nobody near the cart', '#ffd166'];
    return [(c.step ? 'Stairs, slow: ' : 'Rolling: ') + c.by + (z ? ' pushing. Get to it!' : ' pushing'), z ? '#ff9a7a' : '#7bf0a0'];
  }
  function hud(ctx, g) {
    const S = g.scn, I = g.invite; if (I.over || g.cut) return; const s = UI.s, slim = UI.w < 560, y = slim ? UI.h * 0.19 - 46 : 64 * s, sx = y < 106 ? 56 : 12, w = slim ? Math.min(UI.w - sx - 86, 340) : 330 * s, x = slim ? sx : (UI.w - w) / 2, [t, col] = status(g), h = slim ? 38 : 42 * s, top = slim ? 14 : 15 * s;
    ctx.fillStyle = 'rgba(10,25,40,0.72)'; rrect(ctx, x, y, w, h, 8); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = S.cart.why ? col : 'rgba(255,255,255,0.35)'; ctx.stroke();
    const px = slim ? 13 / s : 13; text(ctx, t, x + 10, y + top, px, col, 'left'); text(ctx, pct(g) + '%', x + w - 10, y + top, px, '#fff', 'right');
    const bx = x + 10, bw = w - 20, by = y + h - (slim ? 10 : 12 * s), bh = 5; ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(bx, by, bw, bh); ctx.fillStyle = S.scenic ? '#ffd166' : '#7bf0a0'; ctx.fillRect(bx, by, bw * frac(g), bh);
    for (const m of [STAIR[0], FORK]) { ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(bx + bw * m / S.R.len - 1, by - 2, 2, bh + 4); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx + bw * frac(g), by + bh / 2, 5, 0, 6.3); ctx.fill();
  }
  function line(ctx, R, from, f) { const a = at(R, from); ctx.beginPath(); ctx.moveTo(...f(a.x, a.y)); R.pts.forEach((q, i) => { if (R.d[i] > from) ctx.lineTo(...f(q[0], q[1])); }); ctx.stroke(); }
  function mini(ctx, mx, my, kx, ky, g) {
    const S = g.scn, f = (x, y) => [mx + x * kx, my + y * ky]; ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = 2; ctx.strokeStyle = S.scenic ? '#ffd166' : '#ffffff'; line(ctx, S.R, S.s, f);
    if (S.offer) { ctx.setLineDash([3, 3]); ctx.strokeStyle = '#ffd166'; line(ctx, route(WAY.concat(SCENIC)), FORK - 20, f); ctx.setLineDash([]); }
    ctx.fillStyle = '#7bf0a0'; ctx.beginPath(); ctx.arc(...f(S.home.x, S.home.y), 4, 0, 6.3); ctx.fill(); const [x, y] = f(S.cart.x, S.cart.y); ctx.fillStyle = '#ff8a3c'; ctx.fillRect(x - 4, y - 3, 8, 6); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(x - 4, y - 3, 8, 6); ctx.restore();
  }
  // flat view
  function draw2d(ctx, S, t, ring) {
    ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.setLineDash([4, 22]); ctx.lineDashOffset = -t * 20; ctx.strokeStyle = 'rgba(255,209,102,0.75)'; line(ctx, S.R, S.s, (x, y) => [x, y]); ctx.setLineDash([]); ctx.restore();
    ring(ctx, S.home.x, S.home.y, S.home.r, '#7bf0a0', t, 'THE LAB'); const c = S.cart;
    ctx.save(); ctx.translate(c.x, c.y); ctx.lineWidth = 2; ctx.globalAlpha = 0.35; ctx.strokeStyle = c.why ? '#ff8a6a' : '#ffd166'; ctx.beginPath(); ctx.arc(0, 0, K.near, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; ctx.rotate(c.a);
    ctx.fillStyle = '#23272e'; for (const a of [-20, 20]) for (const b of [-19, 19]) ctx.fillRect(a - 6, b - 3, 12, 6); ctx.fillStyle = '#c9a26b'; ctx.fillRect(-30, -18, 60, 36); ctx.strokeStyle = '#6e4a22'; ctx.lineWidth = 3; ctx.strokeRect(-30, -18, 60, 36);
    ctx.fillStyle = '#9aa3ad'; ctx.beginPath(); ctx.arc(13, 0, 13, 0, 6.3); ctx.fill(); ctx.strokeStyle = '#4b535c'; ctx.stroke(); ctx.fillStyle = '#7bd13a'; ctx.beginPath(); ctx.arc(13, 0, 8, 0, 6.3); ctx.fill(); ctx.fillStyle = '#f4f6f8'; ctx.beginPath(); ctx.arc(-14, 0, 10, 0, 6.3); ctx.fill(); ctx.restore();
  }
  // people the game has no figure for: the professor, and trolls (a human body, zombie arms, the bandana on the head)
  function models(M) { if (!M || M.c.troll0) return; const c = M.c; for (let i = 0; i < 8; i++) c['troll' + i] = { p: Object.assign({}, c['ally' + i].p, { band: c.basic0.p.band, aband: undefined }), a: c.basic0.a }; }
  // 3D: called from world3d with its own drawing tools
  function draw3d(W, S, t) {
    models(typeof MODELS3D === 'undefined' ? null : MODELS3D); const { put, stick, P, col, ring, glow, zone, person } = W, c = S.cart, Z = 1.35, cs = Math.cos(c.a) * Z, sn = Math.sin(c.a) * Z, b = (x, y, z, sx, sy, sz, k) => put(P.box, c.x + x * cs - z * sn, y * Z, c.y + x * sn + z * cs, sx * Z, sy * Z, sz * Z, -c.a, col(k));
    zone(S.home.x, S.home.y, S.home.r, '#7bf0a0'); const rc = c.why ? '#ff6a4a' : '#ffd166'; ring(rc, c.x, c.y, K.near, 0.55); ring(rc, c.x, c.y, K.near - 5, 0.4);
    for (let d = Math.ceil(S.s / 44) * 44 + 88, k = 0; d < S.R.len - 60 && k < 24; d += 44, k++) { const q = at(S.R, d); put(P.box, q.x, 0.9, q.y, 17, 0.5, 5, -Math.atan2(q.dy, q.dx), col(S.scenic ? '#ffb02e' : '#ffd166'), 0.75 + 0.35 * Math.sin(t * 4 - k * 0.7)); }
    const u = c.v > 1 ? Math.abs(Math.sin(c.roll * (c.step ? 0.35 : 0.12))) * (c.step ? 5 : 0.8) : 0, lid = Math.max(0, Math.sin(t * 2.1) * Math.sin(t * 13)) * 2.4, up = (x, z, y0, y1, r, k) => { const X = c.x + x * cs - z * sn, Y = c.y + x * sn + z * cs; stick(P.stick, X, y0 * Z, Y, X, y1 * Z, Y, r * Z, col(k)); };
    for (const x of [-21, 21]) for (const z of [-17, 17]) { const X = c.x + x * cs - z * sn, Y = c.y + x * sn + z * cs; stick(P.stick, X + sn * 2.6, 7 * Z, Y - cs * 2.6, X - sn * 2.6, 7 * Z, Y + cs * 2.6, 9 * Z, col('#1b1d22')); stick(P.stick, X + sn * 3, 7 * Z, Y - cs * 3, X - sn * 3, 7 * Z, Y + cs * 3, 3.6 * Z, col('#c9ccd2')); }
    b(0, 13 + u, 0, 62, 5, 34, '#b9824a'); b(0, 17 + u, 16, 62, 5, 2.5, '#e0453a'); b(0, 17 + u, -16, 62, 5, 2.5, '#e0453a'); b(30, 17 + u, 0, 2.5, 5, 34, '#e0453a'); for (const z of [-14, 14]) b(-33, 25 + u, z, 3, 24, 3, '#c9ccd2'); b(-34, 37 + u, 0, 3.5, 3.5, 33, '#c9ccd2');
    up(14, 0, 15 + u, 35 + u, 12, '#aeb6bf'); up(14, 0, 33 + u, 35.6 + u, 12.6, '#7be04a'); up(14, 0, 35.8 + u + lid, 38.5 + u + lid, 13.5, '#d9dee4'); up(14, 0, 38 + u + lid, 42 + u + lid, 2.6, '#2a2d33'); glow('#8bff3a', c.x + 14 * cs, c.y + 14 * sn, 60, 0.35 + lid * 0.15);
    b(-12, 20 + u, 0, 18, 9, 22, '#7a4a28'); person('ally4', c.x - 12 * cs, c.y - 12 * sn, c.a + Math.sin(t * 0.6) * 0.5, 1.02, 0, t, { arms: c.why === 'zombie' ? 'up' : 'down', lift: (15 + u) * Z, band: true, bare: true });
  }

  // ------------------------------------------------------------------- words ----
  function story(g, I, once, radio) {
    const S = g.scn, f = frac(g), T = I.squads[I.troll].name, MOD = 'Head mod', DEAN = 'The Dean', shield = g.zombies.some((z) => z.shield && z.state === 'active' && dist(z, g.p) < 620);
    if (g.phase === 1) {
      if (I.revealed && once('troll', () => radio(MOD, 'Good news, ' + T + ' showed up. Bad news, look at their heads.'))) return;
      if (S.offer && once('offer', () => radio(DEAN, 'You are early! Take the scenic route. Very pretty. Very quiet. Very chewy.'))) return;
      if (S.answered === 'no' && once('no', () => radio(DEAN, 'No? I had balloons.'))) return;
      if (S.scenic && S.sent && once('sent', () => radio(DEAN, 'Did I say quiet? I meant popular.'))) return;
      if (shield && once('shield', () => radio(MOD, 'So that is where the trash can lids went.'))) return;
      if (S.cart.step && once('step', () => radio(MOD, 'Stairs. Greg, not a word.'))) return;
      if (S.cart.why === 'nobody' && S.cart.stop > 5 && once('alone', () => radio(MOD, 'The professor is texting me that they are alone.'))) return;
      if (g.zombies.some((z) => z.state === 'planted') && once('boom', () => radio(MOD, 'Bub is back. Nobody missed Bub.'))) return;
      if (f > 0.5 && once('half', () => radio(MOD, 'Halfway! The pot is humming. Do not hum back.'))) return;
      if (f > 0.85 && once('near', () => radio(MOD, 'I can see you from the lab. I can also see them.'))) return;
      const q = I.squads.find((s, i) => i && !s.troll && !s.n && s.gone && !s.joined); if (q && once('q' + q.i, () => radio(MOD, q.name + ' stopped answering. Now they groan.'))) return;
      if (I.t > 240) once('late', () => radio(MOD, 'One minute! The lab closes at five. The soup does not.'));
    } else {
      if (I.revealed && I.t - I.revealed < 12 && once('ztroll', () => radio(DEAN, 'Please welcome ' + T + '. Do not chew the guests.'))) return;
      if (S.scenic && once('zscenic', () => radio(DEAN, 'They took the scenic route! Humans will believe anything with a view.'))) return;
      if (S.cart.mine && once('zhold', () => radio(DEAN, 'You are holding the cart! Look at you. A doorstop with dreams.'))) return;
      if (shield && once('zshield', () => radio(DEAN, 'Lids up! Walk behind a lid. It is basically a hallway.'))) return;
      if (g.tally > 0 && once('ztag', () => radio(DEAN, 'A tag! I will put it next to your other drawing.'))) return;
      if (f > 0.8 && once('znear', () => radio(DEAN, 'They are almost at the lab. Somebody lie down in front of it.'))) return;
      if (I.t > 240) once('zlate', () => radio(DEAN, 'One minute. Then it is officially cold soup.'));
    }
  }
  function ending(g, o) {
    const S = g.scn, sc = S.scenic; if (g.phase === 2) return o.won ? ['The cart got through', 'The soup is in the lab. The Dean says it was his plan all along. He is crying into the plan.'] : !o.left ? ['Nobody left to push', 'The professor walked over and asked to join. So did the soup.'] : ['Soup saved!', 'The cart never made it. Tonight the horde eats out. Of the pot.'];
    return o.won ? sc ? ['Delivered, with a view!', 'You took the scenic route and lived. The professor bought a postcard. You get a star.'] : ['Soup delivered!', 'The professor lifted the lid, looked in, and put it back very slowly. "Good," they said.'] : !o.left ? ['Everyone turned', 'The cart is still there. The professor is teaching the horde about salt.'] : ['Out of time', 'The lab locked up at five. The professor is giving a lecture to a bush.'];
  }
  const magnet = (g) => g.scn.cart, label = (g) => (g.phase === 1 ? 'Cart to the lab' : 'Stop the cart!  Tagged ' + g.tally), orders = (g, charge) => (charge ? 'into the ring - CHARGE!' : 'stop the cart. Go in together');
  const summary = (g, o) => (o.won ? 'Cart delivered in ' : 'Cart got ' + pct(g) + '% of the way in ') + fmtSec(Math.min(o.t, Invite.C.limit)) + '. ' + o.left + ' of ' + o.start + ' humans made it.' + (o.won && g.scn.scenic && g.phase === 1 ? '<br><b class="star">&#9733; Scenic route</b>' : '');
  function facts(side, lv, g) {
    if (side === 'humans') return { t: 'Push the professor', facts: [['1', 'cart, 1 professor, 1 pot. Keep the lid on'], ['5', 'minutes to reach the lab'], [String(lv.zombies), 'zombies, and one squad is running late']], sq: 'You are with Club Z13' };
    const h = g ? g.humans.filter((o) => !o.dead).length : 19, I = g && g.invite; return { t: 'Stop the soup', facts: [[g ? 100 - pct(g) + '%' : '100%', 'of the way still to go'], [g ? fmtSec(Math.max(0, Invite.C.limit - I.t)) : '5', g ? 'left to hold the cart up' : 'minutes to hold the cart up'], [String(h), 'humans, lightly salted']], sq: 'You are on cart duty' };
  }
  // for the Test menu
  function skip(g) { const S = g.scn; S.s = Math.min(S.R.len - 150, S.s + S.R.len * 0.15); update(g, g.invite, 0); return S.cart; }
  function ask(g) { const S = g.scn; if (S.answered || g.phase !== 1 || S.s > FORK - 60) return; S.asked = true; S.offer = { t: K.offerSec }; }
  return { late: true, people: 20, day: 1, skipText: 'Cart ahead', skip, ask, magnet, label, orders, banner: 'SATURDAY AFTERNOON: push the cart to the lab', zstart: 'Follow the arrow to the cart. Then stand there. You were born for this.',
    offer: { t: 'Scenic route?', s: 'Longer, more zombies. Finish it for a star.', y: 'Scenic, please', n: 'No thanks' }, K, LEVELS, lv: LEVELS.medium, force: false, pace: 1, crates: 0, place, home, begin, goal, wait, gather, guards, trolls, pushDue, update, answer, target, frac, status, hud, mini, draw2d, draw3d, story, ending, summary, facts, FORK, route, WAY, DIRECT, SCENIC };
})();
Invite.missions.escort = Escort;

'use strict';
// Test mission: the Dean's parade float. Mission 2 turned round: the ZOMBIES push, the humans have to stop it before it gets to the lab.
// It rolls by itself (it runs on a very old lawn mower), faster with zombies pushing. Humans in the ring slow it down,
// enough of them hold it, and every zombie in there cancels one human.
const Float = (() => {
  const { dist, live, one, count, make, panel, crew } = Jobs, { at } = Twists, MOD = 'Head mod', DEAN = 'The Dean', RING = 140, LAB = { x: 2960, y: 1572, r: 130 };
  const ROAD = [[1173, 503], [1978, 507]].concat(Escort.DIRECT), CANDY = [0.36, 0.7];
  const LEVELS = {
    easy: { zombies: 18, shields: 2, saved: 1, plan: 17, you: 120, floor: 0.62, cool: 2.4, speed: 26, rest: 7, need: 3 },
    medium: { zombies: 22, shields: 3, plan: 14, you: 180, floor: 0.5, cool: 2.6, speed: 30, rest: 11, need: 4 },
    hard: { zombies: 27, shields: 5, plan: 10, you: 220, floor: 0.4, cool: 2.8, speed: 31, rest: 14, need: 5, breakAt: [230, 380] },
  };
  function begin(g, I, home) {
    Invite.C.hour = 4; CONFIG.zombies.types.shield.max = api.lv.shields; g.typesAt = { basic: 0, fast: 20, shield: 45, boomer: 80 }; const R = Escort.route(ROAD), c = at(R, 0);
    Jobs.zbase(g, I, [0.2, 0.4, 0.6, 0.8, 1].map((k) => at(R, R.len * k)));
    return { id: 'float', job: true, t: 0, got: 0, home, bases: [], R, s: 0, best: 0, cart: { x: c.x, y: c.y, r: RING, a: Math.atan2(c.dy, c.dx), n: 0, zs: 0, v: 0, roll: 0, why: '', stop: 0 }, hatT: 0, line: 5, open: 0 };
  }
  const frac = (g) => g.scn.s / g.scn.R.len, floorAt = (S) => (S.got ? S.R.len * CANDY[S.got - 1] : 0);
  function update(g, I, dt) {
    const S = g.scn, c = S.cart; S.t += dt; Jobs.tick(g, dt); count(g, c); if (S.dean && !(S.hatT > 0)) c.zs++;      // he counts as one, he says
    const past = Twists.past('raid'), k = (past === 'humans' ? 0.9 : past === 'zombies' ? 1.1 : 1) * (S.dean ? 1.22 : 1); let v = 0;
    if (S.hatT > 0) { S.hatT -= dt; c.why = 'hat'; }
    else { const n = c.n + (c.me ? 1 : 0) - c.zs, need = api.lv.need; c.why = n >= need ? 'held' : n > 0 ? 'slow' : 'roll'; if (c.why !== 'held') v = api.lv.speed * k * (n > 0 ? 0.7 * (1 - n / need) + 0.12 : 0.75 + 0.1 * Math.min(4, -n)); }      // you count for two
    c.v += (v - c.v) * Math.min(1, dt * (v ? 1.6 : 6)); if (!v && Math.abs(c.v) < 1) c.v = 0; c.stop = c.why !== 'held' ? 0 : c.stop + dt; I.stat = I.stat || {}; I.stat[c.why] = (I.stat[c.why] || 0) + dt;
    S.s = clamp(S.s + c.v * dt, floorAt(S), S.R.len); S.best = Math.max(S.best, S.s); c.roll += c.v * dt; const q = at(S.R, S.s); c.x = q.x; c.y = q.y; c.a += angDiff(Math.atan2(q.dy, q.dx), c.a) * Math.min(1, dt * 3);
    const shove = (e, r) => { const dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy) || 1; if (d < r) { e.x += dx / d * (r - d); e.y += dy / d * (r - d); } }; shove(g.p, 56 + g.p.r); for (const h of g.humans) if (live(h)) shove(h, 56 + h.r); for (const z of g.zombies) if (z.state === 'active') shove(z, 54 + z.r);
    // a candy stop: more of them come out to look
    if (S.got < CANDY.length && S.s >= S.R.len * CANDY[S.got]) {
      S.got++; const w = at(S.R, S.s + 420), z = Jobs.add(g, I, w, S.got === 1 ? 2 : 1, S.got === 1 ? 'shield' : 'boomer'); Jobs.add(g, I, w, 2); for (const o of z) o.free = 0;
      confetti(g, c.x, c.y, 50, 300, 0.9, undefined, 0, ['#ff8cf0', '#ffd166', '#7bf0a0', '#9bd1ff']); sfx(g, 'coin'); banner(g, S.got === 1 ? 'CANDY STOP! Two lids joined the parade' : 'CANDY STOP! Bub joined the parade', '#ff8cf0', 3);
    }
    // a sock anywhere near the ring knocks the Dean's hat off. He will not go on without it
    if (S.dean && !(S.hatT > 0) && I.t > S.hatSafe) { const b = g.blasts.find((o) => !o.fart && !o.fire && dist(o, c) < 130); if (b) { S.hatT = 9; S.hatSafe = I.t + 17; S.hats = (S.hats || 0) + 1; say(g, c.x, c.y - 130, 'MY HAT!', '#ffd166'); sfx(g, 'coin'); puff(g, c.x, c.y, '#2a2d33', 16, 160, 0.6); if (g.phase === 1) banner(g, 'HIS HAT CAME OFF! The float waits', '#7bf0a0', 2.5); } }
    S.line -= dt; if (S.line <= 0 && dist(g.p, c) < 460) { S.line = rand(12, 20); say(g, c.x, c.y - 118, S.dean ? one(['Wave, everybody! Not that arm. That one is loose.', 'I would like to thank my knees.', 'Smile! With what you have.', 'Is this thing safe? I built it.']) : c.why === 'held' ? one(['Excuse me, this is a parade route!', 'Honk honk! That was me. It has no horn.', 'Have you got a permit for standing there?']) : one(['Oom-pah! Oom-pah!', 'Free candy! It is mostly buttons.', 'One, two, one, two, one, one, one.', 'Mind the giant burger!']), '#ffd0f4'); }
    if (!S.asked && frac(g) > 0.3 && frac(g) < 0.75 && I.t > 60 && Jobs.lost(g) <= 0.3 && frac(g) < I.t / Invite.C.limit + 0.12) Jobs.offer(g, 'dean');
    if (S.s >= S.R.len - 2) { S.there = true; return 'lost'; } if (I.t >= Invite.C.limit - 0.05) { if (S.dean) S.bonus = true; return true; } return false;
  }
  function yes(g) { const S = g.scn, I = g.invite; S.dean = true; S.hatSafe = 0; if (g.phase === 1) banner(g, 'THE DEAN IS RIDING THE FLOAT!', '#c6f07a', 3); sfx(g, 'announce'); I.more = true; }
  // the squads take turns: one of them holds the float for a bit, then loses its nerve. The others keep their distance and shoot.
  // So there are gaps, and the gaps are yours
  function goal(g, I, q, dt) {
    const S = g.scn, c = S.cart, T = S.turn || (S.turn = { q: null, t: 9 }); if (S.turnT !== I.t) { S.turnT = I.t; T.t -= dt; }
    if (T.t <= 0 || (T.q && !T.q.n)) {
      if (T.q) { if (T.q.n) say(g, T.q.a.x, T.q.a.y - 30, one(['Somebody else hold it!', 'My arms! Next!', 'Your turn!']), T.q.color); T.q = null; T.t = api.lv.rest; }
      else { T.q = I.squads.filter((o) => o.n && !o.me && !(o.back > 0)).sort((x, y) => dist(x.a, c) - dist(y.a, c) + ((x === T.was) - (y === T.was)) * 400)[0] || null; T.was = T.q; T.t = T.q ? rand(13, 18) + dist(T.q.a, c) / 90 : 3; }
    }
    q.near = 26; const w = at(S.R, S.s), hold = T.q === q, k = hold ? 78 : 290 + (q.i % 2) * 40, u = (q.i * 1.9 + Math.floor(I.t / 25) * 0.8) % 6.283; let x = c.x + Math.cos(u) * k, y = c.y + Math.sin(u) * k;
    if (hold) { x = c.x - w.dy * 78 * (q.i % 2 ? 1 : -1); y = c.y + w.dx * 78 * (q.i % 2 ? 1 : -1); } else if (pointBlocked(g, x, y)) { const v = at(S.R, S.s + (q.i % 2 ? 300 : -280)); x = v.x; y = v.y; }
    return { x: clamp(x, 40, CONFIG.arena.width - 40), y: clamp(y, 40, CONFIG.arena.height - 40) };
  }
  // the first group never leaves the float: it IS the parade
  function guards(g, I, G, alive) {
    const S = g.scn, c = S.cart; G.focus = alive.slice().sort((a, b) => dist(a.a, c) - dist(b.a, c))[0]; if (I.mercy) { Escort.guards(g, I, G, alive); return; }
    G.x = c.x; G.y = c.y; ring(g, G);
  }
  function ring(g, G) { for (const z of g.zombies) if (z.ord === G && z.sx !== undefined) { const d = Math.hypot(z.sx, z.sy); if (d > 125 || d < 75) { const k = rand(80, 120) / (d || 1); z.sx = (z.sx || 1) * k; z.sy *= k; } } }
  const wait = (g, I, G) => { const c = g.scn.cart; if (G.i !== 1 || I.hold > 0 || I.mercy) return Escort.wait(g, I, G); ring(g, G); return { x: c.x, y: c.y }; };      // the second group pushes as well, until it is its turn to charge
  const pushDue = (g, I) => { const L = api.pushAt; if (I.pushN >= L.length || I.t < L[I.pushN]) return false; if (Jobs.left(g) >= Invite.wantLeft(I) - 1) return true; I.pushN++; return false; };
  const target = (g) => (g.invite.over ? null : { x: g.scn.cart.x, y: g.scn.cart.y, label: 'THE FLOAT' });
  function status(g) {
    const S = g.scn, c = S.cart, z = g.phase === 2, bad = '#ff9a7a', good = '#7bf0a0';
    if (c.why === 'hat') return [z ? 'His hat! Wait for the hat' : 'He dropped his hat. It waits', z ? bad : good];
    if (c.why === 'roll') return [z ? (c.zs ? 'Rolling: ' + c.zs + ' pushing' : 'Rolling. Push to go faster!') : c.n ? 'Too many zombies in the ring!' : 'It is rolling! Get in the ring', z ? good : bad];
    if (c.why === 'slow') return [z ? 'Humans are slowing it down!' : c.me ? 'It slows down. More people!' : 'Not enough people in the ring!', '#ffd166'];
    return [z ? 'HELD: clear the ring!' : c.me ? 'You are holding it. Stay in!' : 'They are holding it', z ? bad : good];
  }
  function hud(ctx, g) { const [t, col] = status(g), k = frac(g); panel(ctx, g, t, col, Math.floor(k * 100) + '%', k, '#ff8cf0', CANDY); }
  const labels = (g) => { const S = g.scn, c = S.cart; return [{ x: LAB.x, y: LAB.y, r: LAB.r, text: 'THE LAB', col: '#7bf0a0', k: 0 }, { x: c.x, y: c.y, r: c.r, text: 'THE FLOAT', col: c.why === 'roll' ? '#ff8a6a' : '#ffd166', k: 0 }]; };
  function draw2d(ctx, S, t, ring, g) {
    Jobs.rings2d(ctx, g, t, ring); const c = S.cart; ctx.save(); ctx.lineWidth = 5; ctx.setLineDash([4, 22]); ctx.strokeStyle = 'rgba(255,140,240,.75)'; ctx.beginPath(); ctx.moveTo(c.x, c.y); S.R.pts.forEach((q, i) => { if (S.R.d[i] > S.s) ctx.lineTo(q[0], q[1]); }); ctx.stroke(); ctx.setLineDash([]);
    ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.fillStyle = '#ff8cf0'; ctx.fillRect(-56, -34, 112, 68); ctx.fillStyle = '#fff'; for (let i = 0; i < 7; i++) ctx.fillRect(-56 + i * 16, -34, 8, 68); ctx.fillStyle = '#c9854a'; ctx.beginPath(); ctx.arc(-12, 0, 27, 0, 6.3); ctx.fill(); ctx.fillStyle = '#7be04a'; ctx.beginPath(); ctx.arc(-12, 0, 18, 0, 6.3); ctx.fill(); ctx.fillStyle = S.dean ? '#8fb85a' : '#ffd166'; ctx.beginPath(); ctx.arc(34, 0, 13, 0, 6.3); ctx.fill(); ctx.restore();
  }
  function draw3d(W, S, t, g) {
    const c = S.cart, { P, col, put, ring, zone, person, glow } = W, Z = 1.25, b = Jobs.at3(W, c.x, c.y, c.a, Z), cs = Math.cos(c.a) * Z, sn = Math.sin(c.a) * Z, X = (x, z) => [c.x + x * cs - z * sn, c.y + x * sn + z * cs], bob = Math.abs(c.v) > 1 ? Math.abs(Math.sin(c.roll * 0.12)) * 1.2 : 0;
    zone(LAB.x, LAB.y, LAB.r, '#7bf0a0'); const rc = c.why === 'roll' ? '#ff6a4a' : c.why === 'slow' ? '#ffd166' : '#7bf0a0'; ring(rc, c.x, c.y, c.r, 0.55); ring(rc, c.x, c.y, c.r - 5, 0.4);
    for (let d = Math.ceil(S.s / 44) * 44 + 88, k = 0; d < S.R.len - 60 && k < 24; d += 44, k++) { const q = at(S.R, d); put(P.box, q.x, 0.9, q.y, 17, 0.5, 5, -Math.atan2(q.dy, q.dx), col('#ff8cf0'), 0.75 + 0.35 * Math.sin(t * 4 - k * 0.7)); }
    b(0, 8, 0, 92, 7, 50, '#23272e'); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b(-44 + i * 11, 10 + bob + (i % 2) * 1.5, s * 28, 10.6, 17, 2.5, i % 2 ? '#ffffff' : '#ff5ac0'); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b(s * 48, 10 + bob, -22 + i * 11, 2.5, 17, 10.6, i % 2 ? '#ffffff' : '#ff5ac0');
    b(0, 20 + bob, 0, 98, 4, 58, '#ffd166');
    // the giant paper burger: nobody asks what is in it
    { const [x, y] = X(-20, 0), h = (22 + bob) * Z; put(P.ball, x, h + 6 * Z, y, 25 * Z, 9 * Z, 25 * Z, 0, col('#d9954f')); put(P.ball, x, h + 14 * Z, y, 28 * Z, 5 * Z, 28 * Z, 0, col('#7be04a')); put(P.ball, x, h + 20 * Z, y, 26 * Z, 7 * Z, 26 * Z, 0, col('#6e3f22')); put(P.ball, x, h + 26 * Z, y, 27 * Z, 3.4 * Z, 27 * Z, 0, col('#ffcf3a')); put(P.ball, x, h + 36 * Z, y, 26 * Z, 15 * Z, 26 * Z, 0, col('#e0a25c')); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 5 + (i % 3) * 6; put(P.ball, x + Math.cos(a) * r * Z, h + (50 - r * r * 0.026) * Z, y + Math.sin(a) * r * Z, 2.2, 1.6, 2.2, 0, col('#fff3d0')); } for (const s of [-1, 1]) { const [ex, ey] = X(3, s * 9); put(P.ball, ex, h + 37 * Z, ey, 4, 5, 4, 0, col('#ffffff')); const [px, py] = X(6, s * 9); put(P.ball, px, h + 37 * Z, py, 2, 2.6, 2, 0, col('#1d1512')); } }
    // the seat at the front: the Dean, or a cardboard one
    if (S.dean) { const [x, y] = X(31, 0); person('dean', x, y, c.a + Math.sin(t * 0.9) * 0.7, 1.05, 0, t, { arms: S.hatT > 0 ? 'up' : 'cheer', lift: (22 + bob) * Z, bare: true }); if (!(S.hatT > 0)) { put(P.box, x, (22 + bob) * Z + 52, y, 13, 11, 13, t * 0.4, col('#1d1f26')); put(P.box, x, (22 + bob) * Z + 47, y, 21, 2, 21, t * 0.4, col('#1d1f26')); put(P.box, x, (22 + bob) * Z + 49, y, 13.6, 2.4, 13.6, t * 0.4, col('#c8102e')); } else { put(P.box, c.x + sn * 1.2 + 70, 7, c.y + 74, 13, 11, 13, 0.6, col('#1d1f26')); put(P.box, c.x + sn * 1.2 + 70, 2, c.y + 74, 21, 2, 21, 0.6, col('#1d1f26')); } glow('#a8e05a', x, y, 80, 0.6); }
    else { b(30, 34 + bob, 0, 2.5, 24, 17, '#e8d8b0'); b(30, 50 + bob, 0, 2.5, 13, 13, '#a8c878'); b(31.6, 52 + bob, -3, 0.8, 2.4, 2.4, '#1d1512'); b(31.6, 52 + bob, 3, 0.8, 2.4, 2.4, '#1d1512'); b(31.6, 47 + bob, 0, 0.8, 1.6, 6, '#8c1d10'); }
    for (const [x, z, k] of [[-44, -24, 0], [-44, 24, 1], [44, -24, 2], [44, 24, 3]]) { const [bx, by] = X(x, z), u = 74 + Math.sin(t * 1.6 + k) * 4; put(P.box, bx, 50, by, 0.8, 46, 0.8, 0, col('#ffffff')); put(P.ball, bx, u + 8, by, 9, 11, 9, 0, col(['#ff4a8c', '#36b6ff', '#ffd166', '#7bf0a0'][k]), 1.1); }
  }
  function story(g, I, once, radio) {
    const S = g.scn, c = S.cart, f = frac(g);
    if (g.phase === 1) {
      if (I.t > 7 && once('a', () => radio(MOD, 'It is a parade. The parade wants to go through the lab. Please be rude to the parade.'))) return;
      if (S.offer && once('offer', () => radio(DEAN, 'It looks lonely up there. May I ride along? I have a hat.'))) return;
      if (S.dean && once('d', () => radio(MOD, 'He is on it. If you have a sock, aim for the hat. Not the head. The hat.'))) return;
      if (S.answered === 'no' && once('no', () => radio(DEAN, 'Then I will walk behind it. Sadly. With my hat.'))) return;
      if (S.hats && once('hat', () => radio(DEAN, 'Nobody moves until I have my hat!'))) return;
      if (c.me && c.why !== 'roll' && once('held', () => radio(MOD, 'You stopped a parade with your body. My mother will be so proud.'))) return;
      if (S.got === 1 && once('one', () => radio(MOD, 'They threw candy. Do not pick it up. Greg. GREG.'))) return;
      if (S.got === 2 && once('two', () => radio(MOD, 'That is Bub with a drum. It was bad enough without the drum.'))) return;
      if (f > 0.85 && once('near', () => radio(MOD, 'I can see the burger from the lab window. The burger can see me.'))) return;
      if (I.t > Invite.C.limit - 60) once('late', () => radio(MOD, 'One minute! Parades have to be home before dark. It is a real rule.'));
    } else {
      if (once('za', () => radio(DEAN, 'Everybody push. Humans in the ring hold it back. Every one of us in there cancels one of them. That is all the math I have.'))) return;
      if (S.dean && once('zd', () => radio(DEAN, 'I am on the float! If something hits my hat we all stop and look for my hat.'))) return;
      if (S.hats && once('zhat', () => radio(DEAN, 'It is a very good hat. It is worth the wait.'))) return;
      if (c.why === 'held' && c.stop > 6 && once('zheld', () => radio(DEAN, 'They are standing in front of it! The marching band is confused. Both of them.'))) return;
      if (S.got === 1 && once('zone', () => radio(DEAN, 'Candy stop! Save the blue ones. The blue ones are buttons.'))) return;
      if (g.tally > 0 && once('ztag', () => radio(DEAN, 'You tagged a spectator! Now they are in the parade. That is how you get a big parade.'))) return;
      if (f > 0.8 && once('znear', () => radio(DEAN, 'I see the lab! Straighten the burger!'))) return;
      if (I.t > Invite.C.limit - 60) once('zlate', () => radio(DEAN, 'One minute, and then we need a different permit.'));
    }
  }
  function ending(g, o) {
    if (g.phase === 2) return g.scn.there ? ['The parade arrives!', 'Straight through the lab doors, burger first. The Dean cuts a ribbon. It was a cable.'] : !o.left ? ['Everybody joined in', 'There is no audience left. It is ALL parade now.'] : ['Rained off', 'The burger is stuck by the path. The Dean says it is modern art.'];
    return o.won ? ['Parade cancelled!', g.scn.bonus ? 'You stopped the float with the Dean on it. He is still waving. Nobody has told him.' : 'The float is out of time and out of candy. You may keep the burger. You may not eat the burger.'] : !o.left ? ['Everyone joined the parade', 'You are holding a balloon. You do not know why. You are happy.'] : ['It went through the lab', 'Doors, walls, the good microscope. The professor is now a spectator.'];
  }
  const summary = (g, o) => 'The float got ' + Math.floor(frac(g) * 100) + '% of the way in ' + fmtSec(Math.min(o.t, Invite.C.limit)) + '. ' + o.left + ' of ' + o.start + ' humans made it.' + (g.scn.bonus && g.phase === 1 ? '<br><b class="star">&#9733; With the Dean on board</b>' : '');
  function facts(side, lv, g) {
    if (side === 'humans') return { t: 'Stop the parade', facts: [['1', 'giant paper burger on wheels'], ['4', 'minutes: do not let it reach the lab'], [String(lv.zombies), 'zombies pushing, waving, or both']], sq: 'You are with Club Z13' };
    return { t: 'Push the float', facts: [['2', 'candy stops, then the lab'], [g ? fmtSec(Math.max(0, Invite.C.limit - g.invite.t)) : '4', g ? 'left to get there' : 'minutes to get there'], [String(g ? g.humans.filter((h) => !h.dead).length : 24), 'humans who hate parades']], sq: 'You are in the marching band' };
  }
  const api = make({
    LEVELS, day: 1, limit: 240, holdLoss: 6, pushAt: [60, 140], K: Object.assign({}, Jobs.K, { fans: 0.55 }), banner: 'TEST MISSION: stop the parade float', zstart: 'Everybody push! In the ring, all of you. And wave.', jobText: 'The float never got to the lab', stars: { easy: 18, medium: 15, hard: 11 },
    place(g) { const q = freeSpot(g, 1985, 760, 0, 50, 14); g.p.x = q.x; g.p.y = q.y; }, home: () => ({ x: LAB.x, y: LAB.y, r: 0 }), begin, update, yes, goal, guards, wait, gather: Escort.gather, pushDue, hud, labels, draw2d, draw3d, story, ending, summary, facts, target,
    open: (g) => [g.scn.cart], frac: (g) => clamp(g.invite.t / 240, 0, 1), magnet: (g) => g.scn.cart,
    offer: { t: 'May the Dean ride along?', s: 'The float gets faster, but a sock knocks his hat off and stops it. Win for a star.', y: 'Hop on, Dean', n: 'Walk, please' },
    label: (g) => (g.phase === 1 ? 'Stop the float' : 'Push the float!  Tagged ' + g.tally), orders: (g, c) => (c ? 'clear the ring - CHARGE!' : 'push the float, tag whoever stands in the way'),
    skipText: 'Float ahead', skip(g) { const S = g.scn; S.s = Math.min(S.R.len - 150, S.s + S.R.len * 0.15); const q = at(S.R, S.s); return q; }, ask(g) { Jobs.offer(g, 'dean'); },
  });
  return Twists.wrap(api, { id: 'float' });
})();
Invite.missions.float = Float;

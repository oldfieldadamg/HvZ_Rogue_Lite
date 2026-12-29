'use strict';
// Test mission: the deer has the napkin. The Dean writes his plans on napkins, and a deer has one stuck on its antlers. Nobody can carry a
// deer, so both sides HERD it: it walks away from whoever comes close. Humans want it at the library steps, zombies at the dining hall.
const Deer = (() => {
  const { dist, live, one, make, panel } = Jobs, MOD = 'Head mod', DEAN = 'The Dean', STEPS = { x: 1265, y: 1370, r: 165 }, HALL = { x: 2190, y: 480, r: 165 };
  const WALK = 74, BOLT = 205, SHY = 178, LOUD = 300;
  const LEVELS = {
    easy: { zombies: 16, shields: 1, saved: 1, plan: 18, you: 110, floor: 0.66, cool: 2.4, eat: 12, eatZ: 17 },
    medium: { zombies: 20, shields: 2, plan: 15, you: 170, floor: 0.56, cool: 2.6, eat: 14, eatZ: 15 },
    hard: { zombies: 25, shields: 4, plan: 11, you: 210, floor: 0.42, cool: 2.8, eat: 16, eatZ: 13, breakAt: [230, 380] },
  };
  const beast = (x, y, napkin) => ({ x, y, r: 13, napkin, face: rand(0, 6.28), wp: 0, v: 0, bolt: 0, bx: 0, by: 0, stand: 0, hop: 0, stuck: 0, h: 0, z: 0, by0: '', wx: 1, wy: 0, wt: 0 });
  function begin(g, I, home) {
    Invite.C.hour = 6; CONFIG.zombies.types.shield.max = api.lv.shields; g.typesAt = { basic: 0, fast: 25, shield: 45, boomer: 100 }; Jobs.zbase(g, I, [STEPS, HALL, { x: 1985, y: 1085 }]);
    const q = freeSpot(g, 2050, 1230, 0, 90, 30); return { id: 'deer', job: true, t: 0, got: 0, home, bases: [], deer: [beast(q.x, q.y, true)], line: 6 };
  }
  const D = (g) => g.scn.deer[0];
  // away from everybody who is close: near ones count more, runners scare it from further away
  function step(g, I, d, dt) {
    const S = g.scn, p = g.p, calm = Twists.past('seat'), shy = SHY * (calm === 'humans' ? 0.9 : calm === 'zombies' ? 1.12 : 1), P = S.pp || (S.pp = { x: p.x, y: p.y, v: 0 }); let fx = 0, fy = 0, near = 1e9, hu = 0, zo = 0;
    const eat = d.eat = d.napkin && (dist(d, STEPS) < STEPS.r ? 'h' : dist(d, HALL) < HALL.r ? 'z' : ''), k = eat ? 0.62 : 1;
    const fear = (o, r, zed) => { const e = dist(o, d); if (e > r || e < 0.1) return; const w = (1 - e / r) ** 1.3; fx += (d.x - o.x) / e * w; fy += (d.y - o.y) / e * w; near = Math.min(near, e); if (zed) zo += w; else hu += w; };
    for (const h of g.humans) if (live(h)) fear(h, shy * k, false); for (const z of g.zombies) if (!z.dead && z.state === 'active' && !(z.stun > 0)) fear(z, shy * k, true); if (g.phase === 1) fear(p, (P.v > 128 ? LOUD : shy) * k, false); else if (!p.needBase) fear(p, (P.v > 150 ? LOUD : shy) * k, true);
    d.by0 = hu > zo ? 'h' : zo ? 'z' : '';
    // a dart or a sock close by: off it goes
    if (!(d.bolt > 0) && !(d.hop > 0)) { let s = null; for (const b of g.bullets) if (!b.dead && b.owner === 'p' && dist(b, d) < 46) s = b; for (const b of g.blasts) if (dist(b, d) < 190) s = b; if (s) { const e = dist(s, d) || 1; d.bolt = 1.5; d.bx = (d.x - s.x) / e; d.by = (d.y - s.y) / e; say(g, d.x, d.y - 60, '!', '#ffd166'); if (s.owner) S.scared = (S.scared || 0) + 1; } else if (near < (eat ? 24 : 32)) { const l = Math.hypot(fx, fy) || 1; d.bolt = 0.8; d.bx = fx / l; d.by = fy / l; say(g, d.x, d.y - 60, '!', '#ffd166'); } }
    if (d.hop > 0) { d.hop -= dt; const u = 1 - Math.max(0, d.hop) / 0.6; d.x = d.hx + (d.tx - d.hx) * u; d.y = d.hy + (d.ty - d.hy) * u; d.v = 0; return; }
    const m = Math.hypot(fx, fy); let sp, ax, ay;
    if (d.bolt > 0) { d.bolt -= dt; sp = BOLT * 0.8; ax = d.bx + (m ? fx / m * 0.5 : 0); ay = d.by + (m ? fy / m * 0.5 : 0); } else if (m > 0.02) { sp = WALK * (0.45 + 0.75 * Math.min(1, m * 1.3)) * (eat ? 0.6 : 1); ax = fx / m; ay = fy / m; d.stand = 0; const to = eat === 'h' ? STEPS : eat === 'z' ? HALL : hu > zo ? STEPS : HALL, u = steerDir(g, d, { x: to.x, y: to.y, spot: 1 }), c = ax * u.x + ay * u.y; if (d.napkin && c > -0.35) { ax += u.x * (eat ? 0.9 : 1.1); ay += u.y * (eat ? 0.9 : 1.1); } }      // it knows its way about: pushed roughly the right way, it takes the path
    else { d.wt -= dt; if (d.wt <= 0) { d.wt = rand(1.5, 4); d.stand = Math.random() < (eat ? 0.9 : 0.55) ? 1 : 0; const a = rand(0, 6.283); d.wx = Math.cos(a); d.wy = Math.sin(a); } sp = d.stand ? 0 : 22; ax = d.wx; ay = d.wy; }
    const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l;
    // round walls: the best of a few ways that is not blocked
    let bx = 0, by = 0, bs = -1e9; if (sp) for (let i = 0; i < 16; i++) { const a = i * 0.3927, x = Math.cos(a), y = Math.sin(a); let v = x * ax + y * ay + 0.25 * (x * Math.cos(d.face) + y * Math.sin(d.face)); for (const [e, w] of [[34, 2.5], [80, 0.9]]) { const X = d.x + x * e, Yy = d.y + y * e; if (X < 60 || Yy < 60 || X > CONFIG.arena.width - 60 || Yy > CONFIG.arena.height - 60 || pointBlocked(g, X, Yy)) v -= w; } if (v > bs) { bs = v; bx = x; by = y; } }
    const x0 = d.x, y0 = d.y; d.x += bx * sp * dt; d.y += by * sp * dt; resolve(g, d); d.v = Math.hypot(d.x - x0, d.y - y0) / dt; if (sp) d.face += angDiff(Math.atan2(by, bx), d.face) * Math.min(1, dt * 7); d.wp += d.v * dt * 0.045;
    // cornered: over their heads and away
    d.stuck = m > 0.25 && d.v < 26 && !eat ? d.stuck + dt : Math.max(0, d.stuck - dt); if (d.stuck > 1.6 || (near < 20 && m > 2.4)) { d.stuck = 0; let b = null, q = -1e9; for (let i = 0; i < 14; i++) { const f = freeSpot(g, d.x, d.y, 150, 290, 26); let c = 400; for (const h of g.humans) if (live(h)) c = Math.min(c, dist(h, f)); for (const z of g.zombies) if (z.state === 'active') c = Math.min(c, dist(z, f)); c = Math.min(c, dist(p, f)); if (c > q) { q = c; b = f; } } d.hop = 0.6; d.hx = d.x; d.hy = d.y; d.tx = b.x; d.ty = b.y; d.face = Math.atan2(b.y - d.y, b.x - d.x); say(g, d.x, d.y - 60, 'BOING', '#ffd166'); S.hops = (S.hops || 0) + 1; }
  }
  function update(g, I, dt) {
    const S = g.scn, p = g.p; S.t += dt; Jobs.tick(g, dt); const P = S.pp || (S.pp = { x: p.x, y: p.y, v: 0 }); P.v += ((dt ? dist(P, p) / dt : 0) - P.v) * Math.min(1, dt * 8); P.x = p.x; P.y = p.y;
    for (const d of S.deer) step(g, I, d, dt); const d = D(g), lv = api.lv;
    // it stops to eat: grass at the steps, dinner rolls at the dining hall. What is eaten stays eaten
    const calm = !(d.bolt > 0) && !(d.hop > 0), hungry = I.t < 45 ? 0.35 : 1;      // it had a big breakfast: nobody wins in half a minute
    if (d.eat === 'h' && calm) d.h = Math.min(1, d.h + dt * hungry / lv.eat); if (d.eat === 'z' && calm) d.z = Math.min(1, d.z + dt * hungry / lv.eatZ);
    if (d.eat && d.eat !== d.was) { if (d.eat === 'h' && !I.mercy) for (const G of I.groups) G.attack = Math.max(G.attack, 9); banner(g, d.eat === 'h' ? 'IT IS EATING GRASS AT THE STEPS! Keep it there' : 'IT FOUND THE DINNER ROLLS! ' + (g.phase === 1 ? 'Get it out of there' : 'Keep it there'), (d.eat === 'h') === (g.phase === 1) ? '#7bf0a0' : '#ff9a7a', 2.6); } d.was = d.eat || (calm ? '' : d.was);
    if (!S.asked && I.t > 45 && I.t < 140 && Jobs.lost(g) <= 0.25) Jobs.offer(g, 'two');
    if (d.h >= 1) { S.got = 1; if (S.deer[1]) S.bonus = true; return true; } if (d.z >= 1) { S.horde = true; return 'lost'; } return false;
  }
  function yes(g) { const S = g.scn, d = D(g); if (S.deer[1]) return; const q = freeSpot(g, d.x, d.y, 60, 150, 26); S.deer.push(beast(q.x, q.y, false)); banner(g, 'NOW THERE ARE TWO. One has the napkin', '#ffd166', 3); sfx(g, 'announce'); d.bolt = 0.8; const a = rand(0, 6.28); d.bx = Math.cos(a); d.by = Math.sin(a); }
  // behind it, seen from where it should go
  function behind(g, to, r, turn) { const d = D(g), u = steerDir(g, d, { x: to.x, y: to.y, spot: 1 }), a = Math.atan2(-u.y, -u.x) + (turn || 0), x = d.x + Math.cos(a) * r, y = d.y + Math.sin(a) * r; return pointBlocked(g, x, y) ? freeSpot(g, x, y, 0, 60, 14) : { x: clamp(x, 40, CONFIG.arena.width - 40), y: clamp(y, 40, CONFIG.arena.height - 40) }; }
  function goal(g, I, q) {
    const d = D(g); q.near = 18; const L = I.squads.filter((o) => o.n && !o.me), k = L.indexOf(q); if (d.eat === 'h') { const a = k * 1.571 + 0.4; return { x: STEPS.x + Math.cos(a) * 265, y: STEPS.y + Math.abs(Math.sin(a)) * 235 }; }      // leave it alone while it eats
    if (k < 3) return behind(g, STEPS, 205, [0, 0.75, -0.75][k]); return behind(g, HALL, 330, 3.14);
  }
  function guards(g, I, G, alive) {
    const d = D(g); G.focus = alive.slice().sort((a, b) => dist(a.a, d) - dist(b.a, d))[0]; if (I.mercy) { const n = Jobs.wait0(g, I, G, HALL); G.x = n.x; G.y = n.y; return; }
    const w = d.eat === 'z' ? { x: HALL.x + 150, y: HALL.y + 250 } : behind(g, HALL, 215); G.x = w.x; G.y = w.y; for (const z of g.zombies) if (z.ord === G && z.sx !== undefined && Math.hypot(z.sx, z.sy) > 80) { z.sx *= 0.45; z.sy *= 0.45; } if (d.eat === 'h') G.attack = Math.max(G.attack, 1.2);
  }
  const wait = (g, I, G) => Jobs.wait0(g, I, G, G.focus && G.focus.n ? G.focus.a : D(g));
  function target(g) { const S = g.scn, d = D(g); if (g.invite.over) return null; const z = g.phase === 2; if (dist(g.p, d) > 420) return { x: d.x, y: d.y, label: 'THE DEER' }; if (d.eat === (z ? 'z' : 'h')) { const a = Math.atan2(g.p.y - d.y, g.p.x - d.x); return { x: d.x + Math.cos(a) * 250, y: d.y + Math.sin(a) * 250, label: 'STAY BACK' }; } if (d.eat) return { x: d.x, y: d.y, label: 'SCARE IT' }; const b = behind(g, z ? HALL : STEPS, 120); return { x: b.x, y: b.y, label: 'GET BEHIND IT' }; }
  function hud(ctx, g) {
    const d = D(g), z = g.phase === 2, bad = '#ff9a7a', good = '#7bf0a0'; let t = z ? 'Herd it to the dining hall' : 'Herd it to the library steps', c = '#ffd166';
    if (d.bolt > 0 || d.hop > 0) t = 'Too close! It ran off'; else if (d.eat === 'h') { t = z ? 'It is at the steps. Scare it off!' : 'It is eating. Keep it calm!'; c = z ? bad : good; } else if (d.eat === 'z') { t = z ? 'It is eating. Keep it calm!' : 'It is at the dining hall! Scare it'; c = z ? good : bad; }
    const mine = z ? d.z : d.h, any = d.eat ? (d.eat === 'h' ? d.h : d.z) : mine, k = d.eat ? any : 1 - clamp((dist(d, z ? HALL : STEPS) - 165) / 1100, 0, 1); panel(ctx, g, t, c, d.eat ? Math.floor(any * 100) + '%' : Math.max(0, Math.round((dist(d, z ? HALL : STEPS) - 165) / 14)) + ' m', k, d.eat ? c : '#ffd166');
  }
  const labels = (g) => { const S = g.scn, d = D(g), z = g.phase === 2, L = [{ x: STEPS.x, y: STEPS.y, r: STEPS.r, text: 'LIBRARY STEPS', col: z ? '#ff8a6a' : '#7bf0a0', k: d.h }, { x: HALL.x, y: HALL.y, r: HALL.r, text: 'DINING HALL', col: z ? '#7bf0a0' : '#ff8a6a', k: d.z }]; for (const o of S.deer) L.push({ x: o.x, y: o.y, r: o.napkin ? 34 : 24, text: o.napkin ? 'THE NAPKIN' : 'JUST A DEER', col: o.napkin ? '#ffffff' : '#c9a26b', k: 0 }); return L; };
  function draw2d(ctx, S, t, ring, g) { Jobs.rings2d(ctx, g, t, ring); for (const d of S.deer) { const y = d.hop > 0 ? Math.sin((1 - d.hop / 0.6) * Math.PI) * 60 : 0; ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(d.x, d.y + 4, 18, 9, 0, 0, 6.3); ctx.fill(); ctx.translate(d.x, d.y - y); ctx.rotate(d.face); ctx.fillStyle = '#cf8748'; ctx.beginPath(); ctx.ellipse(-4, 0, 20, 11, 0, 0, 6.3); ctx.fill(); ctx.beginPath(); ctx.arc(17, 0, 11, 0, 6.3); ctx.fill(); ctx.fillStyle = '#fff0d6'; ctx.beginPath(); ctx.arc(-23, 0, 5, 0, 6.3); ctx.fill(); ctx.strokeStyle = '#ecd2a0'; ctx.lineWidth = 3; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(14, s * 6); ctx.lineTo(8, s * 17); ctx.lineTo(18, s * 21); ctx.stroke(); } if (d.napkin) { ctx.fillStyle = '#fff'; ctx.fillRect(4, -23, 14, 12); } ctx.restore(); } }
  function draw3d(W, S, t) {
    const { zone, ring, glow, halo } = W; zone(STEPS.x, STEPS.y, STEPS.r, '#7bf0a0'); zone(HALL.x, HALL.y, HALL.r, '#ff8a6a');
    { const b = Jobs.at3(W, HALL.x, HALL.y - 60, 0); b(0, 10, 0, 40, 20, 22, '#a8703a'); for (let i = 0; i < 6; i++) W.put(W.P.ball, HALL.x - 13 + (i % 3) * 13, 23 + (i > 2 ? 4 : 0), HALL.y - 65 + (i > 2 ? 8 : 0), 6, 4.6, 6, 0, W.col('#e0a25c')); } for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 40 + (i % 3) * 34; Jobs.at3(W, STEPS.x + Math.cos(a) * r, STEPS.y + Math.sin(a) * r, a)(0, 5, 0, 2, 12, 5, i % 2 ? '#8fe05a' : '#6fc040', 1.1); }
    for (const d of S.deer) { figure(W, d, t); if (d.napkin) { const y = d.hop > 0 ? 40 : 0; ring('#ffffff', d.x, d.y, 30, 0.9); glow('#ffffff', d.x, d.y, 70, 0.55); halo('#ffffff', d.x, 74 + y, d.y, 26, 0.4); } }
  }
  function figure(W, d, t) {
    const { P, col, put } = W, k = 1.38, cs = Math.cos(d.face) * k, sn = Math.sin(d.face) * k, up = d.hop > 0 ? Math.sin((1 - d.hop / 0.6) * Math.PI) * 62 : Math.abs(Math.sin(d.wp * 3.14)) * Math.min(1, d.v / 60) * 4, coat = '#cf8748', deep = '#a96534', cream = '#fff0d6', horn = '#ecd2a0', w = Math.min(1, d.v / 50), low = d.v < 8 && d.eat && !(d.hop > 0) ? 0.5 + 0.5 * Math.sin(t * 1.4) : 0;
    const B = (f, x, y, z, sx, sy, sz, c, li) => put(f, d.x + x * cs - z * sn, y * k + up, d.y + x * sn + z * cs, sx * k, sy * k, sz * k, -d.face, col(c), li), O = P.ball, X = P.box; if (P.blob) put(P.blob, d.x, 0.5, d.y, 24, 1, 16, 0, [1, 1, 1], 1);
    [[9, 6, 0], [9, -6, 1], [-10, 6, 1], [-10, -6, 0]].forEach(([x, z, q]) => { const s = Math.sin(d.wp * 6.28 + q * 3.14) * 5 * w; B(X, x + s * 0.5, 9, z, 5, 14, 5, deep); B(X, x + s, 2, z, 5.6, 4, 5.6, '#4a2f28'); });
    B(O, -1, 21, 0, 18, 11, 10.5, coat); B(O, -1, 17.5, 0, 15.5, 8, 9.4, cream); for (const [x, z] of [[-8, 5], [-2, 6], [4, 5], [-6, -5], [0, -6], [6, -5]]) B(O, x, 28.5 - Math.abs(z) * 0.35, z, 1.8, 1.2, 1.6, cream); B(O, -18.5, 25, 0, 4, 5, 4, cream);
    const hx = 15 + low * 7, hy = 37 - low * 21; B(O, 12 + low * 3, 28 - low * 6, 0, 7, 9, 6.5, coat); B(O, hx, hy, 0, 13, 12, 12, coat); B(O, hx + 9, hy - 4, 0, 6.5, 5, 6.5, cream); B(O, hx + 15, hy - 2, 0, 2.2, 2, 2.8, '#33211f');
    for (const s of [-1, 1]) { B(O, hx + 9.5, hy + 2.5, s * 6.6, 2.6, 3.8, 2.8, '#1d1512'); B(O, hx + 11.4, hy + 4, s * 6.4, 1, 1.3, 1, '#ffffff', 1.3); B(O, hx - 3, hy + 9, s * 12, 3.2, 4, 7, coat); B(O, hx - 1.6, hy + 9, s * 12, 2.2, 2.6, 4.8, '#f0a08c'); B(X, hx - 2, hy + 16, s * 5.5, 2.6, 11, 2.6, horn); B(X, hx - 1, hy + 21, s * 8.5, 2.4, 2.6, 8, horn); B(X, hx - 1, hy + 26, s * 12, 2.4, 10, 2.4, horn); B(X, hx + 4, hy + 24, s * 6, 8, 2.2, 2.2, horn); }
    if (d.napkin) { const f = Math.sin(t * 5) * 1.2; B(X, hx - 1.5, hy + 26 + f * 0.4, -12, 2, 17, 17, '#ffffff', 1.25); B(X, hx - 0.2, hy + 28 + f * 0.4, -12, 0.6, 1.6, 11, '#8c5a2a'); B(X, hx - 0.2, hy + 24 + f * 0.4, -12, 0.6, 1.6, 9, '#8c5a2a'); }
  }
  function story(g, I, once, radio) {
    const S = g.scn, d = D(g);
    if (g.phase === 1) {
      if (I.t > 6 && once('a', () => radio(MOD, 'It walks away from you. So get on the far side and be slightly annoying. No running. No darts near its ears.'))) return;
      if (S.offer && once('offer', () => radio(DEAN, 'I have another deer in the car. Do not ask. Shall I open the door?'))) return;
      if (S.answered === 'no' && once('no', () => radio(DEAN, 'It is eating the seat belt. Never mind.'))) return;
      if (S.deer[1] && once('two', () => radio(MOD, 'Why did you say yes? Look for the one with the napkin. The other one is just nice.'))) return;
      if (S.scared && once('dart', () => radio(MOD, 'Who shot at the deer? It has been through enough. It lives HERE.'))) return;
      if (S.hops && once('hop', () => radio(MOD, 'It can jump. Of course it can jump. Give it a way out, or it takes one.'))) return;
      if (d.eat === 'h' && once('eat', () => radio(MOD, 'Shh. It is eating. Everybody take one step back. Greg. BACK.'))) return;
      if (d.eat === 'z' && once('zeat', () => radio(MOD, 'It is at the dining hall! Now you may run. Now you may shout.'))) return;
      if (I.t > Invite.C.limit - 60) once('late', () => radio(MOD, 'One minute, and then it has a class. I am told it has a class.'));
    } else {
      if (once('za', () => radio(DEAN, 'My napkin! With my PLANS on it! Get behind that deer and walk it to the dining hall. Slowly. Like you mean it.'))) return;
      if (S.deer[1] && once('ztwo', () => radio(DEAN, 'I let another one out. It seemed like a good idea and now it does not.'))) return;
      if (S.hops && once('zhop', () => radio(DEAN, 'It jumped over Doris! Doris is fine. Doris is thrilled.'))) return;
      if (d.eat === 'z' && once('zz', () => radio(DEAN, 'It likes the rolls. Finally, somebody likes the rolls. Do not breathe on it.'))) return;
      if (d.eat === 'h' && once('zh', () => radio(DEAN, 'It is with THEM. Run at it! Wave something! Wave Kevin!'))) return;
      if (g.tally > 0 && once('ztag', () => radio(DEAN, 'A tag. Lovely. But was it a deer? No. Focus.'))) return;
      if (I.t > Invite.C.limit - 60) once('zlate', () => radio(DEAN, 'One minute. If they read that napkin they will know what is for dinner. They are.'));
    }
  }
  function ending(g, o) {
    const S = g.scn; if (g.phase === 2) return o.won ? ['They read the napkin', 'Step one: soup. Step two: everybody. Step three is a drawing of a duck. They are very worried about the duck.'] : S.horde ? ['The napkin is back!', 'The Dean kissed the deer on the nose. The deer has filed a complaint.'] : !o.left ? ['No humans, one deer', 'You all sat down in the grass. It ate your bandana.'] : ['The deer kept it', 'It walked off with everybody\'s plans on its head. It has never looked so clever.'];
    return o.won ? ['You have the napkin!', (S.bonus ? 'There were two deer and you picked the right one. ' : '') + '"Step one: soup. Step two: everybody." The rest is gravy. No, really, it is gravy.'] : S.horde ? ['The Dean has his napkin', 'It ate nine dinner rolls. You could hear it from here. The Dean gave it a job.'] : !o.left ? ['Everyone turned', 'The deer is the only one on campus who still knows what day it is.'] : ['The deer went home', 'It had a class. The napkin was homework, in the end.'];
  }
  const summary = (g, o) => (o.won ? 'The deer had its lunch at the steps after ' : g.scn.horde ? 'The deer had its lunch at the dining hall after ' : 'Nobody got the napkin in ') + fmtSec(Math.min(o.t, Invite.C.limit)) + (g.scn.hops ? ', with ' + g.scn.hops + ' jump' + (g.scn.hops > 1 ? 's' : '') : '') + '. ' + o.left + ' of ' + o.start + ' humans made it.' + (g.scn.bonus && g.phase === 1 ? '<br><b class="star">&#9733; Picked the right deer</b>' : '');
  function facts(side, lv, g) {
    if (side === 'humans') return { t: 'Herd the deer', facts: [['1', 'deer. It walks away from people'], ['4', 'minutes to get it to the library steps'], [String(lv.zombies), 'zombies pushing it the other way']], sq: 'You are with Club Z13' };
    return { t: 'Get the napkin back', facts: [['1', 'deer. Walk it to the dining hall'], [g ? fmtSec(Math.max(0, Invite.C.limit - g.invite.t)) : '4', g ? 'left' : 'minutes'], [String(g ? g.humans.filter((h) => !h.dead).length : 24), 'humans pushing it the other way']], sq: 'You are on deer duty' };
  }
  const api = make({
    LEVELS, day: 1, limit: 240, pushAt: [80, 160], K: Object.assign({}, Jobs.K, { nose: 0.55, every: 24 }), banner: 'TEST MISSION: herd the deer to the library steps', zstart: 'Get behind the deer and walk it to the dining hall. No running.', jobText: 'The napkin is yours', stars: { easy: 19, medium: 16, hard: 11 },
    place(g) { const q = freeSpot(g, 2300, 1420, 0, 50, 14); g.p.x = q.x; g.p.y = q.y; }, home: () => ({ x: STEPS.x, y: STEPS.y, r: 0 }), begin, update, yes, goal, guards, wait, hud, labels, draw2d, draw3d, story, ending, summary, facts, target, magnet: () => null, open: (g) => [D(g)],
    frac: (g) => { const d = D(g); return clamp((1 - dist(d, STEPS) / 1300) * 0.6 + d.h * 0.4, 0, 1) * clamp(g.invite.t / 120, 0.3, 1); },
    offer: { t: 'A second deer?', s: 'The Dean has a spare one. Only one of them has the napkin. Win anyway for a star.', y: 'Open the door', n: 'Please do not' },
    label: (g) => (g.phase === 1 ? 'Deer to the library steps' : 'Deer to the dining hall!  Tagged ' + g.tally), orders: (g, c) => (c ? 'keep the humans busy - CHARGE!' : 'get behind the deer and walk it to the dining hall'),
    skipText: 'Deer to steps', skip(g) { const d = D(g), z = g.phase === 2; d.x = z ? HALL.x + 200 : STEPS.x + 260; d.y = z ? HALL.y + 180 : STEPS.y + 60; const q = freeSpot(g, d.x, d.y, 0, 40, 14); d.x = q.x; d.y = q.y; return { x: d.x + (z ? 150 : 220), y: d.y + 120 }; }, ask(g) { Jobs.offer(g, 'two'); },
  });
  return Twists.wrap(api, { id: 'deer', napkin: false });
})();
Invite.missions.deer = Deer;

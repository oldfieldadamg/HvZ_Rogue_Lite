'use strict';
// Test mission: walk Kevin. He is a zombie, he is a patient, and the professor out west has a tent and a spoon. Kevin shuffles after
// whoever is NEAREST: a human leads him on, a zombie leads him back. Stay close, not too close: he is still a zombie.
const WalkKevin = (() => {
  const { dist, live, one, make, panel } = Jobs, { at } = Twists, MOD = 'Head mod', DEAN = 'The Dean', PROF = 'The professor', KEV = 'Kevin';
  const SEE = 340, TOUCH = 27, ARM = 84, BORED = 26, FORGET = 13, TENT = { x: 250, y: 1690, r: 135 }, PUDDING = { x: 2190, y: 470, r: 120 };
  const WEST = Escort.WAY.slice().reverse(), OUT = Escort.DIRECT.slice().reverse(), PATH = OUT.concat(WEST), DETOUR = OUT.concat([[1978, 507], [2190, 475], [1978, 507]], WEST.slice(1));
  const LEVELS = {
    easy: { zombies: 15, shields: 1, saved: 1, plan: 18, you: 110, floor: 0.68, cool: 2.4, speed: 58, patience: 34 },
    medium: { zombies: 19, shields: 3, plan: 15, you: 170, floor: 0.56, cool: 2.6, speed: 55, patience: 27 },
    hard: { zombies: 24, shields: 5, plan: 11, you: 210, floor: 0.42, cool: 2.8, speed: 52, patience: 21, breakAt: [230, 380] },
  };
  function begin(g, I, home) {
    Invite.C.hour = 11; CONFIG.zombies.types.shield.max = api.lv.shields; g.typesAt = { basic: 0, fast: 25, shield: 40, boomer: 95 }; const R = Escort.route(PATH), c = at(R, 90); Jobs.zbase(g, I, [0, 0.25, 0.5, 0.75, 1].map((k) => at(R, R.len * k)));
    return { id: 'kevin', job: true, t: 0, got: 0, home, R, s: 90, best: 90, cart: { x: c.x, y: c.y, r: 13, face: 3.1, wp: 0, v: 0, why: 'nobody', who: null, sq: null, sit: 0, noSit: 0, bite: 9, nose: 0, bored: new Map(), fun: 0, stuck: 0 }, line: 4 };
  }
  const frac = (g) => g.scn.s / g.scn.R.len, bored = (S, q) => !!q && (S.cart.bored.get(q) || 0) > S.t;
  // how far along the way he is: the nearest point of the route, looking only a bit back and a bit ahead
  function track(S) { const c = S.cart; let b = S.s, bd = 1e9; for (let s = Math.max(0, S.s - 190); s <= Math.min(S.R.len, S.s + 190); s += 12) { const q = at(S.R, s), d = dist(q, c) + Math.abs(s - S.s) * 0.02; if (d < bd) { bd = d; b = s; } } S.s = b; S.best = Math.max(S.best, b); }
  function sit(g, why) { const c = g.scn.cart; if (c.noSit > 0) return; c.sit = 8; c.noSit = 22; c.v = 0; say(g, c.x, c.y - 44, why, '#9be37b'); sfx(g, 'stun'); puff(g, c.x, c.y, '#9be37b', 12, 120, 0.5); }
  function update(g, I, dt) {
    const S = g.scn, c = S.cart, p = g.p; S.t += dt; Jobs.tick(g, dt); c.noSit = Math.max(0, c.noSit - dt); c.bite = Math.max(0, c.bite - dt);
    // a dart makes him sit down and think about it
    for (const b of g.bullets) if (!b.dead && b.owner === 'p' && dist(b, c) < c.r + 6) { b.dead = true; if (c.sit <= 0 && !c.noSit) S.shot = (S.shot || 0) + 1; sit(g, one(['Ow. Kevin sit.', 'Rude.', 'Kevin was HELPING.'])); }
    // who is nearest?
    let h = null, hd = SEE, z = null, zd = 175; for (const o of g.humans) if (live(o) && !bored(S, o.sq)) { const d = dist(o, c); if (d < hd) { hd = d; h = o; } } if (g.phase === 1 && !bored(S, I.squads[0])) { const d = dist(p, c); if (d < hd) { hd = d; h = p; } }
    for (const o of g.zombies) if (!o.dead && o.state === 'active' && !(o.stun > 0)) { const d = dist(o, c); if (d < zd) { zd = d; z = o; } } if (g.phase === 2 && !p.needBase) { const d = dist(p, c); if (d < 260 && d - 60 < zd) { zd = Math.min(zd, d); z = p; } }
    c.who = null; c.mine = false; let to = null, k = 1;
    if (c.sit > 0) { c.sit -= dt; c.why = 'sit'; if (c.sit <= 0) say(g, c.x, c.y - 44, 'Kevin up.', '#9be37b'); }
    else if (z && (!h || zd < hd)) { c.why = 'zombie'; c.mine = z === p; k = 0.62; to = z === p && zd > 60 ? p : at(S.R, Math.max(0, S.s - 90)); }
    else if (h) { c.why = ''; c.who = h; to = h; const q = h === p ? I.squads[0] : h.sq; if (q !== c.sq) { c.sq = q; c.fun = 0; } c.fun += dt; if (c.fun > api.lv.patience) { c.bored.set(q, S.t + FORGET); c.fun = 0; c.sq = null; S.boredN = (S.boredN || 0) + 1; S.boredOf = q; say(g, c.x, c.y - 44, q.me && g.phase === 1 ? 'Kevin bored of you.' : 'Kevin bored.', '#ffd166'); if (q.me && g.phase === 1) sfx(g, 'announce'); } }
    else { c.why = 'nobody'; c.fun = Math.max(0, c.fun - dt); }
    // walk
    if (to) { const d = dist(to, c), close = c.why === '' && d < 16, sp = close ? 0 : api.lv.speed * k * (Twists.past('kevin') === 'humans' ? 1.05 : 1); const dir = d > 4 ? steerDir(g, c, { x: to.x, y: to.y, spot: 1 }) : { x: 0, y: 0 }, x = c.x, y = c.y; c.x += dir.x * sp * dt; c.y += dir.y * sp * dt; resolve(g, c); c.v = Math.hypot(c.x - x, c.y - y) / dt; if (sp) c.face += angDiff(Math.atan2(dir.y, dir.x), c.face) * Math.min(1, dt * 6); c.stuck = sp && c.v < sp * 0.25 ? c.stuck + dt : 0; if (c.stuck > 2.5) { const q = freeSpot(g, c.x + dir.x * 40, c.y + dir.y * 40, 0, 50, 14); c.x = q.x; c.y = q.y; c.stuck = 0; } }
    else c.v = 0; c.wp += c.v * dt * 0.05; track(S);
    // the squads keep him at arm's length. You have to do that yourself
    for (const o of g.humans) if (live(o)) { const d = dist(o, c) || 1; if (d < ARM && o !== p) { const m = Math.min(ARM - d, 150 * dt) / d; o.x += (o.x - c.x) * m; o.y += (o.y - c.y) * m; resolve(g, o); } if (d < TOUCH && c.sit <= 0 && c.bite <= 0) { c.bite = 5; S.bites = (S.bites || 0) + 1; say(g, c.x, c.y - 44, 'Sorry. Habit.', '#9be37b'); tagHuman(g, o, false); } }
    // he sniffs first: a good second to step back
    const near = g.phase === 1 && dist(p, c) < TOUCH + 8 && c.sit <= 0 && c.bite <= 0 && p.invuln <= 0; if (near && c.nose <= 0) { say(g, c.x, c.y - 44, one(['Mmm. Lunch?', 'Sniff sniff.', 'You smell like snack.']), '#ff8a6a'); sfx(g, 'announce'); } c.nose = near ? c.nose + dt : Math.max(0, c.nose - dt * 0.8);
    if (near && c.nose > 1.2) { c.nose = 0; c.bite = 5; S.bites = (S.bites || 0) + 1; say(g, c.x, c.y - 44, 'Sorry. Habit.', '#9be37b'); g.tagBy = 'basic'; g.scn.tagName = 'Kevin'; tagPlayer(g, false); if (g.phase === 1) g.scn.tagName = null; }
    S.line -= dt; if (S.line <= 0 && dist(p, c) < 460) { S.line = rand(9, 15); say(g, c.x, c.y - 44, c.why === 'sit' ? one(['Kevin thinking.', 'Grass nice.', '...']) : c.why === 'zombie' ? one(['Hi Marge.', 'Kevin go home?', 'Is it soup day?']) : c.why ? one(['Hello?', 'Kevin alone.', 'Where people?']) : one(['Are we there?', 'Kevin like walk.', 'Snack?', 'Kevin see a bird.', 'You smell like lunch.', 'Kevin good at this.']), '#d6f5b0'); }
    // the Dean's twist: pudding
    if (!S.asked && S.s > 700 && S.s < DET - 200 && I.t < 110 && Jobs.lost(g) <= 0.25) Jobs.offer(g, 'pudding');
    if (S.detour && !S.pudding && dist(c, PUDDING) < PUDDING.r) { S.pudding = true; S.R = Escort.route(PATH); S.s = DET; track(S); c.sit = 4; confetti(g, c.x, c.y, 40, 240, 0.8, undefined, 0, ['#ffe9a8', '#c98a4a', '#ffffff']); sfx(g, 'coin'); banner(g, 'KEVIN HAS PUDDING. KEVIN IS HAPPY', '#ffd166', 3); }
    if (dist(c, S.home) < S.home.r) { S.got = 1; if (S.pudding) S.bonus = true; return true; } return false;
  }
  const DET = Escort.route(OUT.concat([[1978, 507]])).len;
  function yes(g) { const S = g.scn; S.detour = true; S.R = Escort.route(DETOUR); if (g.phase === 1) banner(g, 'KEVIN SMELLS PUDDING! To the dining hall', '#ffd166', 3); g.invite.more = true; }
  // one squad walks in front of him, the others go round him. When he is bored, the next one takes over
  function goal(g, I, q, dt) {
    const S = g.scn, c = S.cart, L = I.squads.filter((o) => o.n && !o.me && !bored(S, o)); if (!L.includes(S.lure)) S.lure = L.sort((a, b) => dist(a.a, c) - dist(b.a, c))[0] || null;
    q.near = 24; if (S.lure === q) { const d = dist(q.a, c); return at(S.R, S.s + (d > 200 ? 70 : 125)); }
    const u = q.i * 1.571 + Math.floor(I.t / 22) * 0.6, k = bored(S, q) ? 300 : 235; let x, y; if (q.i % 2) { const w = at(S.R, S.s + 330); x = w.x + Math.cos(u) * 60; y = w.y + Math.sin(u) * 60; } else { x = c.x + Math.cos(u) * k; y = c.y + Math.sin(u) * k; } if (pointBlocked(g, x, y)) { const w = at(S.R, S.s + 240); x = w.x; y = w.y; }
    return { x: clamp(x, 40, CONFIG.arena.width - 40), y: clamp(y, 40, CONFIG.arena.height - 40) };
  }
  const pushDue = (g, I) => { const L = api.pushAt; if (I.pushN >= L.length || (I.t < L[I.pushN] && frac(g) < [0.3, 0.65][I.pushN])) return false; if (Jobs.left(g) >= Invite.wantLeft(I) - 1) return true; I.pushN++; return false; };
  function target(g) {
    const S = g.scn, c = S.cart; if (g.invite.over) return null; if (g.phase === 2) return { x: c.x, y: c.y, label: 'KEVIN' }; const d = dist(g.p, c);
    if (d > 235 || c.why === 'zombie' || c.why === 'nobody') return { x: c.x, y: c.y, label: 'KEVIN' }; if (dist(c, S.home) < 420) return { x: S.home.x, y: S.home.y, label: 'THE TENT' }; const w = at(S.R, S.s + 230); return { x: w.x, y: w.y, label: 'THIS WAY' };
  }
  function status(g) {
    const S = g.scn, c = S.cart, z = g.phase === 2, bad = '#ff9a7a', good = '#7bf0a0', y = '#ffd166', me = g.invite.squads[0];
    if (c.why === 'sit') return ['Kevin is sitting down', y]; if (c.why === 'zombie') return [z ? (c.mine ? 'Kevin follows YOU. Lead him away!' : 'The horde is leading him home') : 'A zombie is leading him away!', z ? good : bad];
    if (!z && bored(S, me) && c.why === 'nobody') return ['Bored of you! Get another squad', bad]; if (c.why === 'nobody') return [z ? 'Kevin is alone. Go and get him' : 'Kevin is lost. Get closer', z ? good : y];
    if (c.who === g.p) return [c.fun > api.lv.patience - 6 ? 'Kevin is getting bored of you' : 'Kevin follows you', c.fun > api.lv.patience - 6 ? y : good]; return [z ? 'He follows a human. Get closer!' : 'Kevin follows ' + (c.sq ? c.sq.name : 'somebody'), z ? bad : good];
  }
  function hud(ctx, g) { const S = g.scn, [t, col] = status(g); panel(ctx, g, t, col, Math.floor(frac(g) * 100) + '%', frac(g), '#9be37b', [DET / S.R.len]); }
  const labels = (g) => { const S = g.scn, c = S.cart, L = [{ x: S.home.x, y: S.home.y, r: S.home.r, text: 'THE TENT', col: '#7bf0a0', k: 0 }, { x: c.x, y: c.y, r: 34, text: c.why === 'sit' ? 'KEVIN (SITTING)' : 'KEVIN', col: c.why === 'zombie' ? '#ff8a6a' : c.why ? '#ffd166' : '#9be37b', k: 0 }]; if (S.detour && !S.pudding) L.push({ x: PUDDING.x, y: PUDDING.y, r: PUDDING.r, text: 'PUDDING', col: '#ffd166', k: 0 }); return L; };
  function draw2d(ctx, S, t, ring, g) {
    ctx.save(); ctx.lineWidth = 5; ctx.setLineDash([4, 22]); ctx.lineDashOffset = -t * 20; ctx.strokeStyle = 'rgba(155,227,123,.75)'; const q = at(S.R, S.s); ctx.beginPath(); ctx.moveTo(q.x, q.y); S.R.pts.forEach((w, i) => { if (S.R.d[i] > S.s) ctx.lineTo(w[0], w[1]); }); ctx.stroke(); ctx.restore(); Jobs.rings2d(ctx, g, t, ring);
    const c = S.cart; ctx.save(); ctx.translate(c.x, c.y); ctx.fillStyle = '#7fae4a'; ctx.strokeStyle = '#2f4a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 14, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ff8cf0'; ctx.fillRect(-14, -12, 28, 6); ctx.restore();
  }
  function draw3d(W, S, t, g) {
    const c = S.cart, { P, col, put, ring, zone, person, halo, glow } = W; zone(S.home.x, S.home.y, S.home.r, '#7bf0a0');
    { const b = Jobs.at3(W, S.home.x, S.home.y - 40, 0); for (const [x, z] of [[-46, -30], [46, -30], [-46, 30], [46, 30]]) b(x, 30, z, 3, 60, 3, '#c9ccd2'); for (let k = 0; k < 6; k++) b(-41 + k * 16.4, 62 + (k % 2) * 0.6, 0, 16, 4, 72, k % 2 ? '#ffffff' : '#36b6ff'); for (let k = 0; k < 6; k++) b(-41 + k * 16.4, 55, 37, 16, 11, 1.5, k % 2 ? '#ffffff' : '#36b6ff'); b(0, 12, -8, 60, 4, 22, '#a8703a'); b(-24, 6, -8, 3, 12, 18, '#6a7480'); b(24, 6, -8, 3, 12, 18, '#6a7480'); b(8, 20, -8, 14, 13, 14, '#aeb6bf'); person('ally4', S.home.x - 18, S.home.y - 66, 1.57, 1, 0, t, { arms: c.why === '' ? 'up' : 'down', band: true, bare: true }); }
    if (S.detour && !S.pudding) { zone(PUDDING.x, PUDDING.y, PUDDING.r, '#ffd166'); const y = 20 + Math.sin(t * 3) * 3; put(P.ball, PUDDING.x, y, PUDDING.y, 15, 11, 15, 0, col('#c98a4a')); put(P.ball, PUDDING.x, y + 8, PUDDING.y, 12, 6, 12, 0, col('#ffe9a8')); halo('#ffd166', PUDDING.x, y, PUDDING.y, 34, 0.5); }
    for (let d = Math.ceil(S.s / 44) * 44 + 88, k = 0; d < S.R.len - 60 && k < 22; d += 44, k++) { const q = at(S.R, d); put(P.box, q.x, 0.9, q.y, 17, 0.5, 5, -Math.atan2(q.dy, q.dx), col('#9be37b'), 0.7 + 0.35 * Math.sin(t * 4 - k * 0.7)); }
    const s = c.why === 'sit', rc = c.why === 'zombie' ? '#ff6a4a' : c.why ? '#ffd166' : '#9be37b'; ring(rc, c.x, c.y, 30, 0.9); glow(rc, c.x, c.y, 60, 0.5);
    person('basic0', c.x, c.y, c.face, 1.18, Math.min(1, c.v / 45), c.wp * 2.2, { arms: s ? 'down' : c.why === '' ? 'pose' : 'down', dazed: s, bare: false, wob: Math.sin(t * 2) * 0.15, tilt: s ? 0.2 : 0, lean: 0.1, party: '#ff8cf0' });
    if (S.pudding) put(P.ball, c.x + Math.cos(c.face) * 15, 27, c.y + Math.sin(c.face) * 15, 5, 4, 5, 0, col('#c98a4a'));
    if (c.why === '' && c.who) { const u = (t * 1.2) % 1; halo('#ff8cf0', c.x, 62 + u * 16, c.y, 7 * (1 - u) + 2, 0.7 * (1 - u)); }
  }
  function story(g, I, once, radio) {
    const S = g.scn, c = S.cart, f = frac(g);
    if (g.phase === 1) {
      if (I.t > 6 && once('a', () => radio(MOD, 'He follows whoever is nearest. Walk in front of him. If he can smell your shampoo, you are too close.'))) return;
      if (S.offer && once('offer', () => radio(KEV, 'Kevin smell pudding. Pudding that way. Please.'))) return;
      if (S.answered === 'no' && once('no', () => radio(KEV, 'Okay. Kevin will remember. No Kevin will not.'))) return;
      if (S.pudding && once('pud', () => radio(PROF, 'Did you feed the patient? You fed the patient. Fine. It was chocolate, I hope.'))) return;
      if (S.shot && once('shot', () => radio(MOD, 'Please do not shoot Kevin. He sits down and he takes it personally.'))) return;
      if (S.bites && once('bite', () => radio(MOD, 'He tagged somebody! He says it was an accident. He is smiling.'))) return;
      if (S.boredN && S.boredOf && S.boredOf.me && once('bored', () => radio(MOD, 'He is bored of you. It is not personal. Let another squad walk ahead for a bit.'))) return;
      if (c.why === 'zombie' && once('back', () => radio(MOD, 'A zombie is nearer than you are, so he is going home with it. Get in between!'))) return;
      if (f > 0.5 && once('half', () => radio(PROF, 'I can hear him singing. Is he singing? Do not join in.'))) return;
      if (f > 0.88 && once('near', () => radio(PROF, 'I see you! Straight into the tent. Wipe his feet. Both, if he has both.'))) return;
      if (I.t > 240) once('late', () => radio(MOD, 'One minute! Look delicious. Walk faster.'));
    } else {
      if (once('za', () => radio(DEAN, 'They are stealing Kevin. Our Kevin! Stand next to him and he will follow you home.'))) return;
      if (c.mine && once('zlead', () => radio(DEAN, 'He is following you! Do not look back. Do not run. Hum something.'))) return;
      if (S.detour && !S.pudding && once('zp', () => radio(DEAN, 'They are taking him for pudding. OUR pudding. The cheek.'))) return;
      if (c.why === 'sit' && once('zsit', () => radio(DEAN, 'Somebody shot Kevin! He is sitting down. He is fine. He was like that before.'))) return;
      if (g.tally > 0 && once('ztag', () => radio(DEAN, 'A tag! Kevin clapped. He missed, but he clapped.'))) return;
      if (f > 0.8 && once('znear', () => radio(DEAN, 'He is nearly at the tent. If they cure him, who sits in his chair?'))) return;
      if (I.t > 240) once('zlate', () => radio(DEAN, 'One minute. I have made him a "welcome home" sign. It says KEVN.'));
    }
  }
  function ending(g, o) {
    const S = g.scn; if (g.phase === 2) return o.won ? ['They cured Kevin', 'He has a job interview on Monday. The Dean is keeping his chair warm. It is a sad, warm chair.'] : !o.left ? ['Kevin brought friends', 'Nobody is left to walk him, so he is walking everybody else.'] : ['Kevin came home!', 'He has no idea where he was. He brought you a leaf.'];
    return o.won ? ['Kevin made it!', S.bonus ? 'Kevin is in the tent with a spoon in his mouth and pudding on his ears. Best patient ever, says the professor.' : 'The professor gave him a spoonful. He said "Thank you, Doctor." Everybody cried. Then he bit the spoon.'] : !o.left ? ['Everyone turned', 'Kevin is the most human person here. He is as surprised as you are.'] : ['Kevin sat down', 'The professor has gone to lunch. Kevin has found a very good puddle.'];
  }
  const summary = (g, o) => (o.won ? 'Kevin got there in ' : 'Kevin got ' + Math.floor(frac(g) * 100) + '% of the way in ') + fmtSec(Math.min(o.t, Invite.C.limit)) + (g.scn.bites ? ' and tagged ' + g.scn.bites + ' on the way' : '') + '. ' + o.left + ' of ' + o.start + ' humans made it.' + (g.scn.bonus && g.phase === 1 ? '<br><b class="star">&#9733; Stopped for pudding</b>' : '');
  function facts(side, lv, g) {
    if (side === 'humans') return { t: 'Walk Kevin', facts: [['1', 'Kevin. Follows whoever is nearest'], ['5', 'minutes to the tent out west'], [String(lv.zombies), 'zombies who want him back']], sq: 'You are with Club Z13' };
    return { t: 'Bring Kevin home', facts: [['1', 'Kevin, stolen. Stand next to him'], [g ? fmtSec(Math.max(0, Invite.C.limit - g.invite.t)) : '5', g ? 'left to keep him' : 'minutes to keep him'], [String(g ? g.humans.filter((h) => !h.dead).length : 24), 'humans who smell like lunch']], sq: 'You are Kevin\'s best friend' };
  }
  const api = make({
    LEVELS, day: 1, pushAt: [100, 190], K: Object.assign({}, Jobs.K, { fans: 0.45 }), banner: 'TEST MISSION: walk Kevin to the tent', zstart: 'Go and stand next to Kevin. He follows whoever is nearest.', jobText: 'Patient in the tent', stars: { easy: 18, medium: 15, hard: 10 },
    place(g) { const q = freeSpot(g, 2770, 1500, 0, 30, 14); g.p.x = q.x; g.p.y = q.y; }, home: () => Object.assign({}, TENT), begin, update, yes, goal, pushDue, guards: Escort.guards, wait: Escort.wait, gather: Escort.gather, hud, labels, draw2d, draw3d, story, ending, summary, facts, target,
    open: (g) => [g.scn.cart], frac: (g) => clamp(frac(g), 0, 1), magnet: (g) => g.scn.cart,
    offer: { t: 'Kevin smells pudding', s: 'A detour to the dining hall, past his friends. Get him to the tent afterwards for a star.', y: 'Pudding it is', n: 'No pudding' },
    label: (g) => (g.phase === 1 ? 'Walk Kevin to the tent' : 'Bring Kevin home!  Tagged ' + g.tally), orders: (g, c) => (c ? 'get between them and Kevin - CHARGE!' : 'stand next to Kevin and lead him home'),
    skipText: 'Kevin ahead', skip(g) { const S = g.scn; S.s = Math.min(S.R.len - 200, S.s + S.R.len * 0.15); const q = at(S.R, S.s); S.cart.x = q.x; S.cart.y = q.y; track(S); return at(S.R, S.s + 120); }, ask(g) { if (g.scn.s < DET - 60) Jobs.offer(g, 'pudding'); },
  });
  return Twists.wrap(api, { id: 'kevin' });
})();
Invite.missions.kevin = WalkKevin;

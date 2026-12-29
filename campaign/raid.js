'use strict';
// Test mission: raid the kitchen. Everybody is hungry and the food is behind a fence, with the horde inside. Ram the front gate open or go
// round to the back door, grab three trays (they come out of the oven one at a time) and carry them home. Whoever carries a tray is slow and very easy to follow.
const Raid = (() => {
  const { dist, live, one, count, make, panel, crew } = Jobs, MOD = 'Head mod', DEAN = 'The Dean', COOK = 'The cook';
  const Y = { x0: 2486, x1: 2698, y0: 92, y1: 430 }, CAMP = { x: 1985, y: 1085, r: 130 }, GATE = { x: 2600, y: 505, r: 125 }, BACK = { x: 2620, y: 60, r: 70 }, MID = { x: 2592, y: 262 };
  const TRAYS = [{ x: 2532, y: 170, name: 'the pizza', col: '#ffb02e' }, { x: 2655, y: 235, name: 'the nuggets', col: '#d9954f' }, { x: 2545, y: 330, name: 'the pudding', col: '#c98a4a' }], LUNCH = { x: 2652, y: 372, name: "the Dean's lunchbox", col: '#ff4a8c' };
  const LEVELS = {
    easy: { zombies: 17, shields: 1, saved: 1, plan: 17, you: 110, floor: 0.64, cool: 2.3, need: 42, bake: 36, sit: 6 },
    medium: { zombies: 23, shields: 3, plan: 14, you: 170, floor: 0.54, cool: 2.5, need: 52, bake: 48, sit: 5 },
    hard: { zombies: 28, shields: 5, plan: 10, you: 210, floor: 0.42, cool: 2.7, need: 60, bake: 52, sit: 4, breakAt: [230, 380] },
  };
  const wall = (x, y, w, h, more) => Object.assign({ kind: 'fence', shape: 'rect', x, y, w, h, bx: x, by: y, bw: w, bh: h }, more);
  function fences(g, shut) {      // the yard: gaps for the back door (always open) and the gate (shut until it is rammed)
    const W = 14, L = [wall(Y.x0, Y.y0, W, Y.y1 - Y.y0), wall(Y.x1 - W, Y.y0, W, 206), wall(Y.x0, Y.y0, 98, W), wall(2656, Y.y0, Y.x1 - 2656, W), wall(Y.x0, Y.y1 - W, 60, W), wall(2654, Y.y1 - W, Y.x1 - 2654, W)]; if (shut) L.push(wall(2546, Y.y1 - W, 108, W, { gate: true }));
    const inn = (o) => !o.poly && !o.yard && o.bx < Y.x1 + 30 && o.bx + o.bw > Y.x0 - 60 && o.by < Y.y1 + 60 && o.by + o.bh > 20;      // no trees and benches in the way
    g.obstacles = g.obstacles.filter((o) => !o.yard && !inn(o)).concat(L.map((o) => Object.assign(o, { yard: true }))); g.nav = buildNav(g.obstacles); g.fields.clear(); g.blds = g.rest = null;
  }
  const tray = (q, i) => Object.assign({ i, r: 90, state: i && i < 3 ? 'oven' : 'loose', who: null, hx: q.x, hy: q.y, back: 0, n: 0, zs: 0 }, q);
  function begin(g, I, home) {
    fences(g, true); I.nooks = I.nooks.filter((s) => !(s.x > Y.x0 - 30 && s.x < Y.x1 + 30 && s.y < Y.y1 + 30)); Invite.C.hour = 8; CONFIG.zombies.types.shield.max = api.lv.shields; g.typesAt = { basic: 0, fast: 20, shield: 30, boomer: 80 };
    Jobs.zbase(g, I, [CAMP, GATE, { x: 2300, y: 800 }]); const S = { id: 'raid', job: true, t: 0, got: 0, home, gate: Object.assign({ t: 0, open: false, n: 0, zs: 0 }, GATE), trays: TRAYS.map(tray), seenBack: false };
    const w = Twists.past('kevin'); if (w === 'zombies') { S.cook = true; } return S;
  }
  const sq = (g, k) => (k.who === g.p ? g.invite.squads[0] : k.who && k.who.sq), inYard = (e) => e.x > Y.x0 && e.x < Y.x1 && e.y > Y.y0 && e.y < Y.y1, home = (g) => g.scn.home;
  function carry(g, k, who) { k.state = 'moving'; k.who = who; k.back = 0; say(g, k.x, k.y - 28, 'Got ' + k.name + '!', '#ffd166'); if (who === g.p) sfx(g, 'coin'); }
  function update(g, I, dt) {
    const S = g.scn, p = g.p, G = S.gate; S.t += dt; Jobs.tick(g, dt);
    // the kitchen staff: a few zombies start inside, so nobody walks in on the first second
    if (!S.staff) { S.staff = true; const n = Twists.past('kevin') === 'humans' ? 3 : 5; g.zombies.filter((z) => !z.dead).slice(0, n).forEach((z) => { const q = freeSpot(g, MID.x, MID.y, 0, 90, z.r); z.x = q.x; z.y = q.y; }); if (S.cook) { const z = Jobs.add(g, I, MID, 1, 'basic')[0], q = freeSpot(g, 2600, 300, 0, 50, 14); z.x = q.x; z.y = q.y; z.cook = true; z.name = 'Kevin'; z.hat = '#ff8cf0'; z.hp = z.maxHp = 3; S.kev = z; } }
    if (!G.open) {
      count(g, G); G.why = G.zs ? 'zombie' : G.n ? '' : 'nobody'; const was = Math.floor(G.t * 8); if (!G.why) G.t += dt / api.lv.need * crew(G.n); else if (G.why === 'nobody') G.t = Math.max(0, G.t - dt / 90);
      if (Math.floor(G.t * 8) > was) { sfx(g, 'sock'); shake(g, dist(p, G) < 260 ? 4 : 1); puff(g, 2600, Y.y1, '#c9854a', 10, 140, 0.5); say(g, G.x, G.y - 60, one(['BONK', 'THUD', 'BANG', 'Again!']), '#ffd166'); }
      if (G.t >= 1) { G.open = true; G.at = I.t; fences(g, false); shake(g, 8); sfx(g, 'evolve'); puff(g, 2600, Y.y1, '#c9854a', 40, 260, 0.9); banner(g, g.phase === 1 ? 'THE GATE IS DOWN! Three trays, back to camp' : 'THEY BROKE THE GATE! Guard the trays', '#ffd166', 3); I.more = true; for (const q of I.squads) q.spot = null; }
    }
    // one oven: the next tray is ready some time after the last one
    if (G.open) for (const k of S.trays) if (k.state === 'oven' && I.t - G.at > api.lv.bake * k.i) { k.state = 'loose'; sfx(g, 'coin'); puff(g, k.x, k.y, '#ffffff', 14, 120, 0.7); banner(g, 'DING! ' + k.name.toUpperCase() + (/s$/.test(k.name) ? ' ARE' : ' IS') + ' READY', k.col, 2.5); if (I.t - (I.lastPush || 0) > 20) I.more = true; }
    for (const k of S.trays) {
      if (k.state === 'home' || k.state === 'oven') continue;
      if (k.state === 'moving') {
        const w = k.who; if (w === p ? g.phase !== 1 : !live(w)) { k.state = 'loose'; k.who = null; k.back = 0; say(g, k.x, k.y - 24, k.name + ' is on the ground!', '#ff9a7a'); continue; }
        // heavy: the carrier walks slower (the squads' own people get a small shove back)
        if (w !== p) { const x = k.x, y = k.y; w.x += (x - w.x) * Math.min(1, dt * 14); w.y += (y - w.y) * Math.min(1, dt * 14); } k.x = w.x; k.y = w.y;
        if (dist(k, S.home) < S.home.r) { k.state = 'home'; const q = sq(g, k); if (q) q.got++; k.who = null; if (k.extra) S.bonus = true; S.got = S.trays.filter((o) => o.state === 'home' && !o.extra).length; sfx(g, 'coin'); confetti(g, k.x, k.y, 30, 220, 0.6, undefined, 0, [k.col, '#ffffff', '#ffd166']); banner(g, k.name.toUpperCase() + ' IS AT CAMP!', '#7bf0a0', 2.5); }
        continue;
      }
      count(g, k, 60); let who = g.phase === 1 && dist(p, k) < 40 && !mineOf(g, p) ? p : null; if (!who) who = g.humans.find((h) => live(h) && dist(h, k) < 34 && !mineOf(g, h)) || null; if (who) { carry(g, k, who); continue; }
      // left lying about: a zombie standing on it takes it back in
      if ((k.x !== k.hx || k.y !== k.hy) && k.zs) { k.back += dt; if (k.back > api.lv.sit) { puff(g, k.x, k.y, '#9be37b', 14, 140, 0.5); k.x = k.hx; k.y = k.hy; k.back = 0; S.returned = (S.returned || 0) + 1; if (g.phase === 2) banner(g, k.name.toUpperCase() + ' IS BACK IN THE KITCHEN!', '#9be37b', 2.5); else say(g, p.x, p.y - 40, 'They took ' + k.name + ' back!', '#ff9a7a'); } } else k.back = Math.max(0, k.back - dt);
    }
    if (!S.asked && S.got >= 1 && I.t < 170 && Jobs.lost(g) <= 0.3) Jobs.offer(g, 'lunch');
    const x = S.trays[3]; return S.got >= 3 && (!x || x.state === 'home' || I.t >= Invite.C.limit - 0.05);
  }
  const nextUp = (S) => S.trays.find((k) => k.state === 'oven'), ready = (g, k) => Math.max(0, Math.ceil(api.lv.bake * k.i - (g.invite.t - (g.scn.gate.at || 0))));
  const mate = (g) => g.scn.trays.find((k) => k.state === 'moving' && k.who && k.who !== g.p && k.who.sq === g.invite.squads[0]);
  const mineOf = (g, w) => g.scn.trays.find((k) => k.who === w && k.state === 'moving');
  { const up = updateHumanPlayer; updateHumanPlayer = (g, dt, inp, ...a) => { const S = g.scn; if (g.invite && S && S.id === 'raid' && g.phase === 1 && mineOf(g, g.p)) { inp = Object.assign({}, inp, { mx: inp.mx * 0.8, my: inp.my * 0.8, sprint: false }); } return up(g, dt, inp, ...a); }; }
  function yes(g) { const S = g.scn; if (S.trays[3]) return; const k = tray(LUNCH, 3); k.extra = true; S.trays.push(k); if (g.phase === 1) banner(g, "THE DEAN'S LUNCHBOX IS IN THERE TOO!", '#ff4a8c', 3); g.invite.more = true; }
  // who does what: carriers go home with their squad, two squads ram, the bold ones go round the back
  function goal(g, I, q, dt) {
    const S = g.scn, G = S.gate; q.near = 26; if (S.trays.some((k) => k.state === 'moving' && sq(g, k) === q)) { q.spot = null; q.near = 30; return S.home; }
    const loose = S.trays.filter((k) => k.state === 'loose'), out = loose.filter((k) => !inYard(k));
    if (out.length) { const k = out.sort((a, b) => dist(a, q.a) - dist(b, q.a))[0]; if (dist(k, q.a) < 700) { q.near = 12; return k; } }
    if (!G.open) { if (q.i === 1 && I.t > 25 && !(q.lastLoss && g.t - q.lastLoss < 14)) { q.near = 12; const k = loose[0]; return k || G; } q.near = 22; const a = 0.55 + q.i * 0.62; return { x: G.x + Math.cos(a) * 62, y: G.y + Math.abs(Math.sin(a)) * 48 }; }
    if (loose.length) { q.jobT = (q.jobT || 0) - dt; if (!loose.includes(q.spot) || q.jobT <= 0) { q.jobT = rand(18, 30); q.spot = loose.slice().sort((a, b) => I.squads.filter((o) => o !== q && o.spot === a && o.n).length * 260 + dist(a, q.a) - I.squads.filter((o) => o !== q && o.spot === b && o.n).length * 260 - dist(b, q.a))[0]; } q.near = 12; return q.spot; }
    const k = S.trays.filter((o) => o.state === 'moving').sort((a, b) => dist(a, q.a) - dist(b, q.a))[0], e = nextUp(S); if (e && (!k || q.i % 2)) { q.near = 60; return e; } q.near = 110; return k || S.home;
  }
  // the first group cooks: they stay in the yard. The others look for trays on the move
  function guards(g, I, G, alive) {
    const S = g.scn, inside = S.trays.some((k) => k.state !== 'home' && inYard(k)); G.focus = alive.slice().sort((a, b) => dist(a.a, MID) - dist(b.a, MID))[0]; if (I.mercy || !inside) { Jobs.guards(g, I, G, alive); return; }
    G.x = MID.x; G.y = MID.y; for (const z of g.zombies) if (z.ord === G && z.sx !== undefined && (Math.abs(z.sx) > 74 || Math.abs(z.sy) > 130)) { z.sx = rand(-74, 74); z.sy = rand(-130, 130); } if (alive.some((q) => inYard(q.a))) G.attack = Math.max(G.attack, 1.2);
  }
  const watch = (g) => { const S = g.scn, m = S.trays.filter((k) => k.state === 'moving' && !inYard(k)); return m.length ? [S.way || (S.way = { x: 2200, y: 760, r: 200 })] : [S.gate]; };
  const near = (g, L) => L.slice().sort((a, b) => dist(a, g.p) - dist(b, g.p))[0];
  function target(g) {
    const S = g.scn, p = g.p; if (g.invite.over) return null; const mv = S.trays.filter((k) => k.state === 'moving'), ls = S.trays.filter((k) => k.state === 'loose');
    if (g.phase === 2) { const m = near(g, mv); if (m) return { x: m.x, y: m.y, label: m.name.toUpperCase() }; const l = near(g, ls.filter((k) => k.x !== k.hx || k.y !== k.hy)); if (l) return { x: l.x, y: l.y, label: 'TAKE IT BACK' }; return { x: MID.x, y: MID.y, label: 'THE KITCHEN' }; }
    if (mineOf(g, p) || mate(g)) return { x: S.home.x, y: S.home.y, label: 'CAMP' }; const o = near(g, ls.filter((k) => !inYard(k))); if (o) return { x: o.x, y: o.y, label: o.name.toUpperCase() };
    if (!S.gate.open && !inYard(p)) return { x: S.gate.x, y: S.gate.y, label: 'THE GATE' }; const k = near(g, ls) || nextUp(S) || near(g, mv); return k ? { x: k.x, y: k.y, label: k.name.toUpperCase() } : { x: S.home.x, y: S.home.y, label: 'CAMP' };
  }
  const total = (g) => { const S = g.scn; return (S.gate.open ? 0.25 : S.gate.t * 0.25) + 0.75 * S.trays.slice(0, 3).reduce((s, k) => s + (k.state === 'home' ? 1 : k.state === 'moving' ? 0.4 : inYard(k) ? 0 : 0.3), 0) / 3; };
  function hud(ctx, g) {
    const S = g.scn, G = S.gate, z = g.phase === 2, m = !z && mineOf(g, g.p), bad = '#ff9a7a', good = '#7bf0a0', back = S.trays.find((k) => k.back > 0.3); let t, col = '#ffd166';
    if (m) { t = 'You have ' + m.name + '. To camp!'; col = good; } else if (back) { t = z ? 'Taking ' + back.name + ' back in ...' : 'They are taking ' + back.name + ' back!'; col = z ? good : bad; } else if (!G.open) { t = G.why === 'zombie' && G.n ? (z ? 'You are holding the gate!' : 'Zombie at the gate!') : G.n ? (z ? 'They are ramming the gate!' : 'Ramming: ' + Math.floor(G.t * 100) + '%') : z ? 'Guard the kitchen' : 'Ram the gate, or go round the back'; col = G.why === 'zombie' ? (z ? good : bad) : col; } else { const k = S.trays.filter((o) => o.state === 'moving').length; const e = nextUp(S); t = k ? k + (k > 1 ? ' trays are' : ' tray is') + ' on the way' : S.trays.some((o) => o.state === 'loose') ? (z ? 'Guard the tray!' : 'Get the tray!') : e ? 'Next tray in ' + ready(g, e) + 's' : 'To camp!'; }
    panel(ctx, g, t, col, S.got + '/3 home', total(g), '#ffd166', [0.25]);
  }
  const labels = (g) => {
    const S = g.scn, G = S.gate, L = [{ x: S.home.x, y: S.home.y, r: S.home.r, text: 'CAMP  ' + S.got + '/3', col: '#7bf0a0', k: 0 }]; if (!G.open) { L.push({ x: G.x, y: G.y, r: G.r, text: 'RAM THE GATE', col: G.why === 'zombie' ? '#ff8a6a' : '#ffd166', k: G.t }); L.push({ x: BACK.x, y: BACK.y, r: 34, text: 'BACK DOOR', col: '#9bd1ff', k: 0 }); }
    for (const k of S.trays) if (k.state !== 'home' && k.state !== 'oven' && (G.open || k.state === 'moving' || dist(g.p, k) < 330)) L.push({ x: k.x, y: k.y, r: 26, text: k.name.replace(/^the /, '').toUpperCase(), col: k.col, k: k.back / api.lv.sit }); if (S.kev && !S.kev.dead && S.kev.state === 'active') L.push({ x: S.kev.x, y: S.kev.y, r: 24, text: 'CHEF KEVIN', col: '#ff8cf0', k: 0 }); return L;
  };
  function draw2d(ctx, S, t, ring, g) { ctx.save(); ctx.fillStyle = 'rgba(120,90,60,.35)'; ctx.fillRect(Y.x0, Y.y0, Y.x1 - Y.x0, Y.y1 - Y.y0); ctx.restore(); Jobs.rings2d(ctx, g, t, ring); for (const k of S.trays) if (k.state !== 'home' && k.state !== 'oven') { ctx.fillStyle = '#dfe4e9'; ctx.fillRect(k.x - 13, k.y - 9, 26, 18); ctx.fillStyle = k.col; ctx.beginPath(); ctx.arc(k.x, k.y, 7, 0, 6.3); ctx.fill(); } }
  function draw3d(W, S, t, g) {
    const { P, col, put, ring, zone, glow, halo, person } = W, G = S.gate; zone(S.home.x, S.home.y, S.home.r, '#7bf0a0');
    { const b = Jobs.at3(W, S.home.x, S.home.y - 30, 0); b(0, 14, 0, 74, 4, 26, '#b9824a'); for (const x of [-30, 30]) b(x, 6, 0, 4, 14, 22, '#6a7480'); S.trays.filter((k) => k.state === 'home').forEach((k, i) => food(W, k, S.home.x - 24 + i * 24, 19, S.home.y - 30, 0.9)); person('ofd', S.home.x - 4, S.home.y - 60, 1.57, 1, 0, t, { arms: S.got ? 'cheer' : 'down', band: true }); }
    // the yard: a warm light, two ovens, steam, and the gate
    for (const [x, y] of [[2540, 125], [2676, 330]]) glow('#ffb060', x, y, 170, 0.6); { const b = Jobs.at3(W, 2516, 250, 0); b(0, 18, -28, 34, 36, 44, '#c9ccd2'); b(17.5, 16, -28, 1, 18, 30, '#1d1f26'); b(18, 16, -28, 1, 12, 22, '#ff8a3c', 1.5); b(0, 18, 28, 34, 36, 44, '#aeb6bf'); b(0, 38, 28, 26, 5, 26, '#2a2d33'); for (let k = 0; k < 4; k++) { const u = (t * 0.5 + k / 4) % 1; W.put(P.puff, 2516, 46 + u * 46, 278, 7 + u * 10, 7 + u * 10, 7 + u * 10, 0, col('#e8eef2'), 0.35 * (1 - u)); } }
    if (!G.open) { zone(G.x, G.y, G.r, G.why === 'zombie' ? '#ff6a4a' : '#ffd166'); const s = G.why === '' ? Math.abs(Math.sin(t * 5)) : 0, b = Jobs.at3(W, 2600, Y.y1 + 24 + 30 * s, 1.57); b(0, 20, 0, 84, 13, 13, '#8a5a2c'); b(-42, 20, 0, 8, 17, 17, '#6a7480'); b(20, 20, 0, 3, 15, 15, '#5a3c1e'); b(-10, 20, 0, 3, 15, 15, '#5a3c1e'); const d = Jobs.at3(W, 2600, Y.y1 - 6, 0); d(0, 30, 0, 104, 8, 6, '#6a7480'); d(0, 30, 5, 40, 14, 2, '#b3261e', 1.1); ring('#9bd1ff', BACK.x, BACK.y, 34, 0.7); halo('#9bd1ff', BACK.x, 40, BACK.y, 20, 0.35); }
    else { const b = Jobs.at3(W, 2575, Y.y1 + 24, 0.35); b(0, 3, 0, 52, 4, 40, '#8a5a2c'); b(0, 5.4, 0, 50, 1.5, 5, '#5a3c1e'); }
    for (const k of S.trays) if (k.state !== 'home' && k.state !== 'oven') { const up = k.state === 'moving' ? 66 + Math.sin(t * 6) * 1.5 : 11; food(W, k, k.x, up, k.y, 1.15); ring(k.col, k.x, k.y, 24, 0.8); glow(k.col, k.x, k.y, 60, 0.7); halo(k.col, k.x, up + 4, k.y, 26, 0.45); }
  }
  function food(W, k, x, y, z, s) {
    const { P, col, put } = W, b = Jobs.at3(W, x, z, 0, s), Yy = y / s; b(0, Yy, 0, 25, 2, 18, '#c9ccd2'); b(0, Yy + 1, 0, 22, 1.2, 15, '#eef1f4'); const B = (dx, dy, dz, r, h, c) => put(P.ball, x + dx * s, y + dy * s, z + dz * s, r * s, h * s, r * s, 0, col(c));
    if (k.i === 0) { B(0, 3, 0, 9, 1.8, '#e0a25c'); B(0, 4, 0, 7.6, 1.5, '#ffcf3a'); for (const [a, c] of [[-3, -2], [3, 1], [-1, 4]]) B(a, 5, c, 1.9, 1, '#c8321e'); } else if (k.i === 1) for (const [a, c, u] of [[-6, -3, 0], [0, -4, 0], [6, -2, 0], [-4, 3, 0], [3, 3, 0], [-1, 0, 3]]) B(a, 4 + u, c, 3.4, 2.8, '#d9954f'); else if (k.i === 2) { B(0, 5, 0, 7.5, 5, '#c98a4a'); B(0, 9, 0, 5, 2.4, '#8a5224'); B(0, 11.5, 0, 1.8, 1.8, '#e0263a'); } else { b(0, Yy + 7, 0, 19, 11, 11, '#ff4a8c'); b(0, Yy + 14, 0, 8, 2, 2, '#2a2d33'); b(0, Yy + 7, 5.8, 7, 5, 0.6, '#fff6b8', 1.2); }
  }
  function story(g, I, once, radio) {
    const S = g.scn, G = S.gate;
    if (g.phase === 1) {
      if (I.t > 6 && once('a', () => radio(MOD, 'We are out of granola bars. They have a whole kitchen. You see where this is going. It is going to the kitchen.'))) return;
      if (S.offer && once('offer', () => radio(DEAN, 'Not my lunchbox. Anything but the pink one. I mean, there is no pink one.'))) return;
      if (S.answered === 'no' && once('no', () => radio(DEAN, 'Good. Because it does not exist. Please do not look on the left.'))) return;
      if (S.trays[3] && once('box', () => radio(DEAN, 'My sandwich is in there! It is the only thing on this campus that is not me!'))) return;
      if (!G.open && G.why === 'zombie' && G.n && once('gz', () => radio(MOD, 'You can not ram a gate with a zombie on your ram. Well. You can. It is slow.'))) return;
      if (S.trays.some((k) => k.who === g.p) && once('me', () => radio(MOD, 'You have a tray. You can not run with a tray. Everybody knows that. Walk like a waiter.'))) return;
      if (S.trays.some((k) => k.state === 'loose' && !inYard(k)) && once('drop', () => radio(MOD, 'Tray on the ground! Pick it up before one of them sits on it.'))) return;
      if (S.returned && once('ret', () => radio(COOK, 'Order up! Again.'))) return;
      if (S.got === 1 && once('one', () => radio(MOD, 'First tray! There is a queue already. Greg, there is a QUEUE.'))) return;
      if (S.got === 2 && once('two', () => radio(MOD, 'Two trays. One more and I will stop looking at the plants like that.'))) return;
      if (I.t > 240) once('late', () => radio(MOD, 'One minute! The kitchen closes. It is on the door. The door you broke.'));
    } else {
      if (once('za', () => radio(DEAN, 'They are hungry. How does THAT feel? Stay in the yard and guard the trays.'))) return;
      if (G.open && once('zgate', () => radio(DEAN, 'They broke my gate! I had just painted it. With gravy.'))) return;
      if (S.trays.some((k) => k.state === 'moving') && once('zmove', () => radio(DEAN, 'Somebody is walking off with a tray. It floats over their head. Tag them and stand on it.'))) return;
      if (S.returned && once('zret', () => radio(COOK, 'Thank you! Leave it on the counter. Do not lick it. I saw that.'))) return;
      if (S.trays[3] && once('zbox', () => radio(DEAN, 'They found my lunchbox. This is now personal.'))) return;
      if (g.tally > 0 && once('ztag', () => radio(DEAN, 'A tag! One more for dinner. As a guest, or as dinner. We will see.'))) return;
      if (I.t > 240) once('zlate', () => radio(DEAN, 'One minute to closing. Start putting the chairs on the tables. Marge, get off the chair first.'));
    }
  }
  function ending(g, o) {
    const S = g.scn; if (g.phase === 2) return o.won ? ['They ate everything', 'The kitchen is empty. The Dean is having a napkin for dinner.'] : !o.left ? ['Table for twenty-five', 'They all came to dinner in the end. Nobody brought a tray.'] : ['Kitchen closed', 'Nothing left the yard. The Dean gives you a hairnet. It is an honour. It is also somebody\'s.'];
    return o.won ? ['Dinner is served!', S.bonus ? 'Pizza, nuggets, pudding, and one very sad sandwich with "MINE" on it. It tastes of victory and pickles.' : 'Pizza, nuggets and pudding for everybody. It is cold. It is the best meal of your life.'] : !o.left ? ['Everyone turned', 'The good news: you are not hungry for pizza any more.'] : ['The kitchen closed', S.got + ' of 3 trays made it. Dinner is a granola bar. One. Shared.'];
  }
  const summary = (g, o) => g.scn.got + ' of 3 trays at camp after ' + fmtSec(Math.min(o.t, Invite.C.limit)) + '. ' + o.left + ' of ' + o.start + ' humans made it.' + (g.scn.bonus && g.phase === 1 ? '<br><b class="star">&#9733; The Dean\'s lunchbox</b>' : '');
  function facts(side, lv, g) {
    if (side === 'humans') return { t: 'Raid the kitchen', facts: [['3', 'trays, one oven, one fence'], ['5', 'minutes to get them back to camp'], [String(lv.zombies), 'zombies, some in aprons']], sq: 'You are with Club Z13' };
    return { t: 'Guard the kitchen', facts: [[g ? String(3 - g.scn.got) : '3', 'trays that must not reach their camp'], [g ? fmtSec(Math.max(0, Invite.C.limit - g.invite.t)) : '5', g ? 'left until closing time' : 'minutes until closing time'], [String(g ? g.humans.filter((h) => !h.dead).length : 24), 'humans, very hungry']], sq: 'You are kitchen staff' };
  }
  const api = make({
    LEVELS, day: 0, pushAt: [75, 160], banner: 'TEST MISSION: raid the kitchen', zstart: 'Stay near the trays. If one walks off, follow it, tag it, stand on it.', jobText: 'Three trays at camp', stars: { easy: 18, medium: 14, hard: 9 },
    place(g) { const q = freeSpot(g, CAMP.x, CAMP.y, 0, 50, 14); g.p.x = q.x; g.p.y = q.y; }, home: () => Object.assign({}, CAMP), begin, update, yes, goal, guards, watch, open: (g) => [g.scn.gate], hud, labels, draw2d, draw3d, story, ending, summary, facts, frac: total, target,
    magnet: (g, z) => { const S = g.scn; let b = null, bd = 800; for (const k of S.trays) if (k.state === 'moving' || (k.state === 'loose' && !inYard(k))) { const d = dist(k, z); if (d < bd) { bd = d; b = k; } } return b || (!S.gate.open && S.gate.n ? S.gate : null); },
    offer: { t: "Take the Dean's lunchbox?", s: 'A fourth thing to carry, and he will notice. Get it to camp for a star.', y: 'The pink one!', n: 'Leave it' },
    label: (g) => (g.phase === 1 ? 'Trays at camp  ' + g.scn.got + '/3' : 'Guard the trays!  Tagged ' + g.tally), orders: (g, c) => (c ? 'at the carriers - CHARGE!' : 'guard the yard, follow whoever carries a tray'),
    skipText: 'Break the gate', skip(g) { const S = g.scn; if (!S.gate.open) { S.gate.t = 0.99; return S.gate; } const e = nextUp(S); if (e) S.gate.at -= ready(g, e); const k = S.trays.find((o) => o.state === 'loose'); return k || S.home; }, ask(g) { Jobs.offer(g, 'lunch'); },
  });
  return Twists.wrap(api, { id: 'raid' });
})();
Invite.missions.raid = Raid;

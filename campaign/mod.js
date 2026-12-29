'use strict';
// The campaign's missions: five named human squads on a supply run, and a zombie mod who runs the horde.
// The mod picks WHERE a group goes and WHEN it charges. How they get there, who they chase and where they hide stays the
// zombies' own business (about 60% free will): anyone who comes close enough gets chased, order or no order.
const Invite = (() => {
  const C = {
    zombies: 20, crates: 15, areas: 3, limit: 300, perSquad: 5,
    share: [0.4, 0.35, 0.25],                    // guards, trailers, flankers
    trail: 380, trailHeld: 540, guardWake: 330, flankOff: 420, breakAt: [170, 300], chase: [3.5, 7], load: 10, cool: 2.1, rush: 1.35, together: 0.6,
    charge: 9, regroup: 0.6, slowFor: 5, holdLoss: 4, holdWin: 40, holdSec: 20, floor: 0.7, pushAt: [135, 235], pushSec: 13,
    walk: 112, sprint: 1.4, drain: 34, regen: 12,  // the human player: walking speed, sprint (times walking), stamina used and regained per second (game: 190, 1.55, 32, 22)
    pace: 0.85, you: 200,                         // how fast the other squads go about it (1 = the first version); how much the mods like to pick your squad
    hour: 10,                                     // the clock of the story: the mission starts at 10 (the escort at 2)
    every: 10, window: 4, zSpeed: 130,            // respawn on the 10s; how long that minute lasts (s); a zombie player's walking speed
    apart: 1.35,                                  // how far apart two characters stay, in body widths
    late: 16,                                     // live balancing: how many extra zombies may turn up in one mission when it is too easy
    plan: 17, finish: 250,                        // live balancing: people the mods want left at the end, and when the last crate should come home
  };
  // Rule changes approved by the user on 2026-12-27 (all off = the mission as it was before).
  // base: zombies cannot enter the base ring. cast: only basic, fast and one Boomer. bub: a tagged player gets back in at a booming Boomer
  // live: the mods compare people and progress with the plan all the time and speed the horde up or slow it down. On since the user's
  // play notes of 2026-12-29 ("active moderating I don't think was working too well")
  // clock, dart1, moves: the horde's own rules, asked for by the user on 2026-12-27
  const RULES = { clock: true, dart1: true, moves: true, live: true, base: true, cast: true, bub: true, boomAt: 95 };
  const SQUADS = [
    { name: 'Club Z13', color: '#ffd166', bold: 1.0, help: 0.6 },
    { name: 'Dart Side', color: '#ff7a7a', bold: 1.4, help: 0.3, who: ['Waffles', 'Pogo', 'Static', 'Rook', 'Nacho', 'Bolt'] },
    { name: 'Sock Drawer', color: '#c79bff', bold: 0.9, help: 0.8, who: ['Biscuit', 'Clover', 'Yarn', 'Moss', 'Argyle', 'Lint'] },
    { name: 'Night Owls', color: '#6fd0ff', bold: 0.7, help: 0.5, who: ['Juno', 'Echo', 'Comet', 'Cricket', 'Dusk', 'Hoot'] },
    { name: 'Library Fines', color: '#8fe388', bold: 1.1, help: 0.4, who: ['Dewey', 'Index', 'Fern', 'Domino', 'Marble', 'Shush'] },
  ];
  const ROLE = ['Guards', 'Trailers', 'Flankers'], dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), live = (h) => !h.dead && h.state === 'active';
  let modOn = true;

  // ------------------------------------------------------------------ start ----
  function setup(g) {
    Object.assign(CONFIG.player, { speed: C.walk }); Object.assign(CONFIG.player.stamina, { sprintMult: C.sprint, drain: C.drain, regen: C.regen });   // the user, 2026-12-27: humans are too fast for an invite
    if (RULES.dart1) { CONFIG.player.zombieHp = 1; CONFIG.player.zombieSpeed = C.zSpeed; }
    CONFIG.humans.shootCooldown = missions[api.mission] ? missions[api.mission].lv.cool : C.cool;                    // a crowd of ordinary players, not ten sharpshooters
    const p = g.p, A = CONFIG.arena; C.hour = 10;
    const ms = missions[api.mission] || null; C.limit = (ms && ms.limit) || 300; C.holdLoss = (ms && ms.holdLoss) || 4; if (ms) ms.place(g); const from = { x: p.x, y: p.y };      // ms: the mission's own rules (escort.js); none = the supply run
    const I = g.invite = { ms, t: 0, mod: modOn, squads: [], groups: ROLE.map((name, i) => ({ i, name, x: 0, y: 0, attack: 0, cd: 6 + i * 4, slow: 0 })), lost: [], hold: 0, push: 0, pushN: 0, think: 0, note: '', over: null, start: 0 };
    const home = ms ? ms.home(g) : { x: p.x, y: p.y, r: 120 }; CONFIG.scenarios.supply.crates = C.crates;
    const f = buildField(g.nav, home.x, home.y), ok = (q) => f[navCell(g.nav, q.x, q.y)] < 60000, crates = [];
    const areas = [], edge = (q) => q.x > 260 && q.y > 260 && q.x < A.width - 260 && q.y < A.height - 260;
    for (let gap = 1300; !ms && areas.length < C.areas && gap > 400; gap -= 80) for (let k = 0; k < 80 && areas.length < C.areas; k++) { const q = freeSpot(g, rand(260, A.width - 260), rand(260, A.height - 260), 0, 60, 60); if (ok(q) && edge(q) && dist(q, home) > 750 && areas.every((c) => dist(c, q) > gap)) areas.push(q); }
    const per = Math.ceil(C.crates / areas.length);
    areas.forEach((r, i) => { r.i = i; for (let k = 0, t = 0; k < per && crates.length < C.crates && t < 200; t++) { const q = freeSpot(g, r.x, r.y, 30, 190 + t, 26); if (ok(q) && crates.every((c) => dist(c, q) > 80)) { crates.push({ x: q.x, y: q.y, state: 'ground', area: r }); k++; } } });
    I.areas = areas; I.nooks = []; for (let x = 120; x < A.width; x += 150) for (let y = 120; y < A.height; y += 150) { const s = { x, y }; if (!pointBlocked(g, x, y) && ok(s) && !g.nav.blocked[navCell(g.nav, x, y)]) I.nooks.push(s); } if (!ms) C.crates = CONFIG.scenarios.supply.crates = crates.length;
    g.scn = ms ? ms.begin(g, I, home) : { id: 'supply', t: 0, home, crates, got: 0 };
    if (RULES.cast && !ms) g.typesAt = { basic: 0, fast: 45, boomer: RULES.boomAt };
    g.humans = [];
    const N = typeof Names !== 'undefined' ? Names : null, usedS = new Set(), usedP = new Set();
    SQUADS.forEach((S, i) => {
      const a = i / SQUADS.length * 6.283, at = i ? freeSpot(g, from.x + Math.cos(a) * 170, from.y + Math.sin(a) * 170, 0, 60, 14) : p;
      const q = { i, name: i && Invite.names ? Invite.names[i - 1] : i && N ? N.squad(usedS) : S.name, color: S.color, bold: S.bold, help: S.help, me: i === 0, a: i ? { x: at.x, y: at.y, r: 12 } : p, goal: null, crate: null, mo: { x: 0, y: 0, hx: 1, hy: 0, t: 0, n: 0, go: false }, wait: rand(0, 3), trail: [], slow: 0, back: 0, got: 0, size: C.perSquad, seen: 0 };
      if (ms && ms.late && i === I.troll) { q.troll = true; q.n = 0; I.squads.push(q); return; }      // they are running late ...
      for (let k = i ? 0 : 1; k < C.perSquad; k++) { const h = makeHuman(g, 0, 0), w = freeSpot(g, at.x, at.y, 20, 110, 12); h.x = w.x; h.y = w.y; h.sq = q; if (!i && Invite.mates) [h.body, h.wantName] = Invite.mates[k - 1]; if (S.who) h.wantName = N ? N.person(usedP) : S.who[k]; g.humans.push(h); initAlly(g, h); }
      I.squads.push(q);
    });
    I.start = g.humans.length + 1;
    for (const z of g.zombies) { for (let k = 0; k < 40; k++) { const q = freeSpot(g, rand(100, A.width - 100), rand(100, A.height - 100), 0, 60, z.r); if (ok(q) && dist(q, from) > (ms ? ms.far || 700 : 1000) && (!ms || k > 25 || dist(q, from) < 1700)) { z.x = q.x; z.y = q.y; break; } } }
    return I;
  }
  const members = (g, q) => g.humans.filter((h) => h.sq === q && live(h));

  // ----------------------------------------------------------------- humans ----
  // Every squad has a leader's spot that walks the mission; the squad-mates keep their normal behaviour around it.
  const old = { updateHumans, zombieBrain, humanGroup, scnTarget };
  updateHumans = (g, dt) => {
    const I = g.invite; if (!I) return old.updateHumans(g, dt);
    const P = g.p, ph = g.phase, keep = [g.runoffT, g.callT, g.rallyT], all = g.humans, out = [], lose = [];
    const ghost = ph === 2 && !P.needBase ? { type: 'basic', state: 'active', x: P.x, y: P.y, r: P.r, stun: 0, reach: -(P.r + CONFIG.humans.radius), dead: false } : null;
    for (const q of I.squads) {
      const mine = all.filter((h) => h.sq === q); if (!mine.length) continue;
      if (q.a === P && ph === 2) { const m = mine.find(live) || mine[0]; q.a = { x: m.x, y: m.y, r: 12 }; q.goal = null; }
      const own = q.a === P; g.humans = mine; I.now = q;
      if (!own) { g.p = { x: q.a.x, y: q.a.y, r: 12, dx: 1, dy: 0, stunT: 0, sm: 1, blaster: P.blaster, mo: q.mo, needBase: false, invuln: 0, eff: { speed: 0, rapid: 0, shield: 0, cloak: 0 } }; g.phase = 1; g.runoffT = 99; g.callT = 99; g.rallyT = 0; if (ghost) g.zombies.push(ghost); }
      const n0 = mine.filter(live).length;
      try { old.updateHumans(g, dt); } finally { if (!own) { if (ghost) g.zombies.splice(g.zombies.indexOf(ghost), 1); g.p = P; g.phase = ph; } else { keep[0] = g.runoffT; keep[1] = g.callT; keep[2] = g.rallyT; } g.runoffT = keep[0]; g.callT = keep[1]; g.rallyT = keep[2]; }
      const n1 = mine.filter(live).length; for (let k = n1; k < n0; k++) lose.push(q);
      for (const h of g.humans) out.push(h);
    }
    g.humans = out; I.now = null; for (const q of lose) { I.lost.push(g.t); q.lastLoss = g.t; (q.hits = q.hits || []).push(g.t); }
  };

  const conv = convertHuman; convertHuman = (g, h) => { conv(g, h); const z = g.zombies[g.zombies.length - 1]; if (g.invite && typeof Names !== 'undefined' && z && z.turned && z.name === h.name) z.name = Names.turned(h.name); };      // turned: you lose your squad and gain a title
  const nearZ = (g, x, y, r) => { let n = 0; for (const z of g.zombies) if (!z.dead && z.state === 'active' && !(z.stun > 0) && (z.x - x) ** 2 + (z.y - y) ** 2 < r * r) n++; if (g.phase === 2 && !g.p.needBase && (g.p.x - x) ** 2 + (g.p.y - y) ** 2 < r * r) n++; return n; };
  function choose(g, I, q) {                                  // what now? the human mod only says "crates to base": the squad decides which, and whether to help out
    const S = g.scn, a = q.a; q.crate = null; q.age = 0;
    if (Math.random() < q.help * 0.5) { const f = I.squads.find((o) => o !== q && members(g, o).length && dist(o.a, a) < 750 && nearZ(g, o.a.x, o.a.y, 260) >= 3); if (f) { q.goal = { k: 'help', of: f }; return; } }
    let best = null, bs = Infinity;
    for (const c of S.crates) if (c.state === 'ground') { const taken = I.squads.some((o) => o !== q && o.crate === c), pals = I.squads.filter((o) => o !== q && o.n && o.crate && o.crate.area === c.area).length, s = dist(c, a) + (taken ? 700 : 0) - (pals === 1 ? 420 : pals > 2 ? -500 : 0) + nearZ(g, c.x, c.y, 300) * 90 / q.bold + rand(0, 260); if (s < bs) { bs = s; best = c; } }
    if (best) { q.goal = { k: 'crate' }; q.crate = best; return; }
    const f = I.squads.filter((o) => o !== q && o.crate && o.crate.state === 'moving' && members(g, o).length).sort((x, y) => dist(x.a, a) - dist(y.a, a))[0];
    q.goal = f ? { k: 'help', of: f } : { k: 'home' };
  }
  function walk(g, q, to, dt, pace) {
    const a = q.a, spot = { x: to.x, y: to.y, spot: 1 }, d = dist(a, to); if (d < 12) return true;
    const dir = steerDir(g, a, spot), sp = CONFIG.humans.speed * pace; a.x += dir.x * sp * dt; a.y += dir.y * sp * dt; resolve(g, a); q.dx = dir.x; q.dy = dir.y; return false;
  }
  function squads(g, I, dt) {
    const S = g.scn, P = g.p;
    for (const q of I.squads) {
      if (q.troll) continue;
      const M = members(g, q), me = q.a === P; q.n = M.length + (me && g.phase === 1 ? 1 : 0);
      if (!q.n) { if (q.crate && q.crate.by === q) { q.crate.state = 'ground'; q.crate.by = q.crate.who = null; q.crate.up = 0; } q.crate = null; q.gone = q.gone || g.t; continue; }
      if (!me && q.n === 1) {                                 // the last one of a squad joins the nearest other squad
        const o = I.squads.filter((s) => s !== q && s.n > 1).sort((x, y) => dist(x.a, q.a) - dist(y.a, q.a))[0];
        if (o) { if (q.crate && q.crate.by === q) { q.crate.state = 'ground'; q.crate.by = q.crate.who = null; q.crate.up = 0; } M[0].sq = o; q.n = 0; q.gone = g.t; q.joined = o.name; say(g, M[0].x, M[0].y - 26, "I'm with " + o.name + ' now!', o.color); continue; }
      }
      // how fast are they going? (the mod watches this too)
      q.seen -= dt; if (q.seen <= 0) { q.seen = 0.5; const l = q.trail[q.trail.length - 1]; q.v = l ? dist(l, q.a) * 2 : 99; q.trail.push({ x: q.a.x, y: q.a.y }); if (q.trail.length > 60) q.trail.shift(); q.slow = q.v < 45 ? q.slow + 0.5 : 0; }
      if (me) { const c = S.carrying; if (I.ms) { q.to = I.ms.target(g); continue; } q.to = c ? S.home : old.scnTarget(g); continue; }
      const a = q.a, near = nearZ(g, a.x, a.y, 230), cx = M.reduce((s, h) => s + h.x, 0) / M.length, cy = M.reduce((s, h) => s + h.y, 0) / M.length;
      if (I.ms) q.to = I.ms.goal(g, I, q, dt); else if (!q.goal) choose(g, I, q);
      q.age = (q.age || 0) + dt;
      const c = q.crate, carry = c && c.by === q;
      if (carry) {                                            // somebody of the squad has it on their head (the leader's spot is nobody: the crate seemed to walk by itself)
        if (!c.who || !live(c.who) || c.who.sq !== q || dist(c.who, a) > 260) c.who = M.slice().sort((x, y) => dist(x, c) - dist(y, c))[0];
        const k = Math.min(1, dt * 7); c.x += (c.who.x - c.x) * k; c.y += (c.who.y - c.y) * k; c.up = (c.up || 0) + (1 - (c.up || 0)) * k;
      } else if (c && c.up) { c.up = 0; c.who = null; }
      if (!I.ms) q.to = carry ? S.home : q.goal.k === 'crate' ? c : q.goal.k === 'help' ? q.goal.of.a : S.home;
      if (q.back > 0) { q.back -= dt; const e = q.from; if (e) { const l = dist(a, e) || 1, w = { x: clamp(a.x + (a.x - e.x) / l * 150, 40, CONFIG.arena.width - 40), y: clamp(a.y + (a.y - e.y) / l * 150, 40, CONFIG.arena.height - 40) }; walk(g, q, w, dt, 0.9); } continue; }
      if (near > q.n * 0.7 * q.bold && Math.random() < dt * 1.5) { q.back = rand(1.5, 3); let zx = 0, zy = 0, n = 0; for (const z of g.zombies) if (z.state === 'active' && dist(z, a) < 260) { zx += z.x; zy += z.y; n++; } q.from = n ? { x: zx / n, y: zy / n } : null; if (Math.random() < 0.4) say(g, M[0].x, M[0].y - 24, 'Fall back!', q.color); continue; }
      if (Math.hypot(cx - a.x, cy - a.y) > 210) continue;     // wait for the rest
      if (q.wait > 0) { q.wait -= dt; continue; }
      if (Math.random() < dt / 38) { q.wait = rand(2, 5); continue; }                                     // free will: look around, chat, pick up darts
      const pace = (carry ? 0.8 : 1.05) * (near ? 0.75 : 1) * C.pace;
      if (I.ms) { if (dist(a, q.to) > (q.near || 26)) walk(g, q, q.to, dt, pace); continue; }
      if (q.goal.k === 'crate') {
        if (carry) { walk(g, q, S.home, dt, pace); if (dist(a, S.home) < S.home.r) { c.state = 'home'; c.by = c.who = null; c.up = 0; c.x = S.home.x + rand(-60, 60); c.y = S.home.y + rand(-60, 60); S.got++; q.got++; q.goal = null; q.wait = rand(1, 4); say(g, a.x, a.y - 30, q.name + ': crate ' + S.got + '/' + C.crates, q.color); } }
        else if (c.state !== 'ground') { q.goal = null; q.load = 0; }
        else { walk(g, q, c, dt, pace); if (dist(a, c) < 40) { q.load = (q.load || 0) + dt; if (q.load > C.load) { q.load = 0; c.state = 'moving'; c.by = q; say(g, a.x, a.y - 30, q.name + ': got one!', q.color); } } else if (q.age > 70) q.goal = null; }
      } else if (q.goal.k === 'help') { const o = q.goal.of; if (!o.n || q.age > 14) q.goal = null; else if (dist(a, o.a) > 150) walk(g, q, o.a, dt, pace * 1.1); }
      else { if (dist(a, S.home) > 160) walk(g, q, S.home, dt, pace); if (S.crates.some((k) => k.state === 'ground') || q.age > 8) q.goal = null; }
    }
  }

  // -------------------------------------------------------------- zombie mod ----
  const usable = (z) => !z.dead && z.state === 'active' && !z.conga && !z.col && !z.escort;
  const bearing = (q) => { const t = q.to || q.a, d = dist(q.a, t); return d > 60 ? { x: (t.x - q.a.x) / d, y: (t.y - q.a.y) / d } : null; };
  function behind(q, D) { let d = 0, l = q.a; for (let i = q.trail.length - 1; i >= 0; i--) { const t = q.trail[i]; d += dist(l, t); l = t; if (d >= D) return t; } return l === q.a ? { x: q.a.x, y: q.a.y } : l; }
  function sideSpot(g, q, G) {                                 // off to one side of their way, never in front of them
    const b = bearing(q) || { x: q.dx || 1, y: q.dy || 0 }; let best = null, bs = -1e9;
    for (const s of [-1, 1]) for (const back of [0.05, 0.5]) { const x = q.a.x - b.y * s * C.flankOff - b.x * back * C.flankOff, y = q.a.y + b.x * s * C.flankOff - b.y * back * C.flankOff; if (x < 60 || y < 60 || x > CONFIG.arena.width - 60 || y > CONFIG.arena.height - 60) continue; const v = (pointBlocked(g, x, y) ? -500 : 0) - Math.hypot(x - G.x, y - G.y) * 0.5 - (s === G.side ? 0 : 60); if (v > bs) { bs = v; best = { x, y, s }; } }
    if (best) { G.side = best.s; return freeSpot(g, best.x, best.y, 0, 50, 16); } return { x: G.x, y: G.y };
  }
  function sendBack(g, I, dt) {
    I.nk = (I.nk || 0) - dt; if (I.nk <= 0) { I.nk = 0.8; const L = g.humans.filter(live); if (g.phase === 1) L.push(g.p); I.hid = I.nooks.filter((s) => !L.some((h) => (h.x - s.x) ** 2 + (h.y - s.y) ** 2 < 300 * 300 || ((h.x - s.x) ** 2 + (h.y - s.y) ** 2 < CONFIG.zombies.sightRange ** 2 && segClear(g, s.x, s.y, h.x, h.y, 2)))); }
    for (const z of g.zombies) { if (z.dead || z.state !== 'out' || z.rest) { z.nook = null; continue; }
      if (!z.nook || !I.hid.includes(z.nook)) { let b = null, bd = 1e9; for (const s of I.hid) { const d = Math.hypot(s.x - z.x, s.y - z.y) + (z.ord ? 0.25 * Math.hypot(s.x - z.ord.x, s.y - z.ord.y) : 0); if (d < bd) { bd = d; b = s; } } z.nook = b; }
      if (z.nook && dist(z, z.nook) > 30) { const d = steerDir(g, z, { x: z.nook.x, y: z.nook.y, spot: 1 }); z.ox = d.x; z.oy = d.y; } }
  }
  // Live balancing. I.e: -1 = the humans are in trouble, +1 = this is too easy. The mods only use what real ones use:
  // how long the stunned stay out, how many are on the field, how often and how long a group charges, and who gets left alone.
  function live2(g, I, left) {
    const t = I.t, k = I.k = far(g, I), wantL = I.start - (I.start - C.plan) * k, wantC = C.crates * k;
    I.want = wantL; const raw = clamp((left - wantL) / 4 * 0.7 + clamp(((I.ms ? I.ms.frac(g) * C.crates : g.scn.got) - wantC) / 4 * 0.3, -0.25, 0.25), -1, 1); I.e = I.e === undefined ? 0 : I.e + (raw - I.e) * (raw < I.e ? 0.2 : 0.04);      // quick to help, slow to push
    const e = I.e; I.wait = e > 0 ? 1 - 0.35 * e : 1 - 1.6 * e; I.cap = Math.round(C.zombies + 2 + 5 * e); I.pace = e > 0 ? 7 - 5 * e : 7 - 20 * e; I.len = 1 + 0.35 * e; I.reach = 1 + (e > 0 ? 0.25 : 0.4) * e;
    let on = 0; for (const z of g.zombies) if (!z.dead && z.state !== 'out') on++;
    if (on >= I.cap) for (const z of g.zombies) if (z.state === 'out' && !z.rest && z.outT < 0.7) z.outT = 0.7;      // enough on the field: the others wait their turn
    for (const q of I.squads) { q.hits = (q.hits || []).filter((s) => g.t - s < 15); const last = q.hits[q.hits.length - 1]; if (last && last !== q.told) { q.told = last; q.safe = g.t + (q.hits.length > 1 ? 16 : 8); I.push = I.big === q ? 0 : I.push; for (const G of I.groups) if (G.focus === q) { G.attack = 0; G.stay = 0; G.cd = Math.max(G.cd, 8); } for (const z of g.zombies) if (z.free > 0 && dist(z, q.a) < 420) z.free = 0; } }
    // still too easy: a few more of them come back from lunch, out of sight, close to where the humans have to go
    if (e > 0.4 && t > 45 && !I.hold && !(I.ms && I.ms.every) && t - (I.lateAt || 0) > 14 - 6 * e && (I.lateN = I.lateN || 0) < C.late && left > wantL + 2) { I.lateAt = t; const n = e > 0.75 ? 4 : 2, q = I.squads.filter((o) => o.n).sort((a, b) => b.n - a.n)[0]; if (q) { Jobs.add(g, I, (I.ms && I.ms.target && I.ms.target(g)) || q.a, n); I.lateN += n; } }
    if (e > 0.5 && t > 70 && t > (I.lastPush || 25) + 45 && !I.hold) I.more = true;
  }
  { const go = goOut; goOut = (g, z) => { go(g, z); if (g.invite && RULES.live && !RULES.clock && g.invite.wait) z.outT *= g.invite.wait; }; }
  const shout = (g, G, text) => { const z = g.zombies.find((o) => o.ord === G && usable(o)); if (z) say(g, z.x, z.y - 30, text, '#ff9a3c'); };
  function mod(g, I, dt) {
    I.hold = Math.max(0, I.hold - dt); if (I.push > 0) I.push -= dt; for (const G of I.groups) { G.attack = Math.max(0, G.attack - dt); G.cd -= dt; }
    sendBack(g, I, dt); if (RULES.live && I.squads.some((q) => q.hits && q.hits.length && q.hits[q.hits.length - 1] !== q.told)) I.think = 0; I.think -= dt; if (I.think > 0) return; I.think = 0.4;
    // who is in which group: fill up whichever is shortest of people
    const Z = g.zombies.filter((z) => usable(z)), cnt = [0, 0, 0, 0]; for (const z of g.zombies) if (!z.dead && z.ord) cnt[z.ord.i]++;
    const tot = Math.max(1, g.zombies.filter((z) => !z.dead).length);
    for (const z of Z) if (!z.ord) { let k = 0, w = -1e9; C.share.forEach((s, i) => { const v = s * tot - cnt[i]; if (v > w) { w = v; k = i; } }); z.ord = I.groups[k]; cnt[k]++; z.brk = rand(C.breakAt[0], C.breakAt[1]); roam(z, Z); }
    const alive = I.squads.filter((q) => q.n > 0); if (!alive.length) return;
    // going too fast for them? the two mods agree to hold a group back for a bit
    I.lost = I.lost.filter((t) => g.t - t < C.holdWin); if (!I.hold && I.lost.length >= C.holdLoss) { I.hold = C.holdSec; I.lost = []; I.groups[1].attack = I.groups[2].attack = 0; I.note = 'Holding the horde back: losing people too fast'; }
    const left = g.humans.filter((h) => !h.dead).length + (g.phase === 1 ? 1 : 0); if (RULES.live) live2(g, I, left); I.mercy = RULES.live ? left <= I.want - (I.mercy ? 1.5 : 2.5) || left <= C.plan * 0.8 : left <= I.start * C.floor; if (I.mercy) { I.hold = Math.max(I.hold, 3); I.push = 0; I.note = 'The mods are holding the horde back: enough people lost'; for (const G of I.groups) G.attack = 0; }
    const [GU, TR, FL] = I.groups, S = g.scn;
    // the big push, only at set moments
    if (((I.ms ? I.ms.pushDue(g, I) : I.pushN < C.pushAt.length && g.t > C.pushAt[I.pushN]) || I.more) && !I.hold && !(RULES.live && I.e < -0.15)) { if (!I.more) I.pushN++; I.more = false; I.lastPush = I.t; I.push = C.pushSec; I.big = alive.slice().sort((a, b) => (b.crate && b.crate.by === b ? 1 : 0) - (a.crate && a.crate.by === a ? 1 : 0) || b.n - a.n)[0]; banner(g, 'THE WHOLE HORDE IS MOVING!', '#ff8a3c', 3); }
    // guards: the crate people want most, on the far side of it
    GU.cd2 = (GU.cd2 || 0) - 0.4;
    if (I.ms) { I.ms.guards(g, I, GU, alive); I.ms.trolls(g, I, alive); }
    else if (GU.cd2 <= 0 || !GU.crate || GU.crate.state !== 'ground') { GU.cd2 = 9; let b = null, bs = 1e9; for (const c of S.crates) if (c.state === 'ground') { let s = 1e9; for (const q of alive) s = Math.min(s, dist(q.a, c) * (q.crate === c || q.me ? 0.6 : 1)); s = Math.abs(s - 420) + dist(c, GU) * 0.3; if (s < bs) { bs = s; b = c; } } GU.crate = b; }
    if (I.ms) { /* set above */ } else if (GU.crate) { const c = GU.crate, q = alive.slice().sort((x, y) => dist(x.a, c) - dist(y.a, c))[0], d = dist(q.a, c) || 1, t = { x: c.x + (c.x - q.a.x) / d * 110, y: c.y + (c.y - q.a.y) / d * 110 }; if (Math.hypot(t.x - GU.x, t.y - GU.y) > 150) { const f = freeSpot(g, clamp(t.x, 60, CONFIG.arena.width - 60), clamp(t.y, 60, CONFIG.arena.height - 60), 0, 60, 16); GU.x = f.x; GU.y = f.y; } GU.focus = q; if (d < C.guardWake && !I.mercy) GU.attack = Math.max(GU.attack, 2); }
    else { const b = behind(TR.focus && TR.focus.n ? TR.focus : alive[0], 260); GU.x = b.x; GU.y = b.y; GU.focus = TR.focus; }
    // trailers and flankers: pick a squad, stay with it for a while. Everyone gets a turn, whoever is doing well a bit sooner
    for (const G of [TR, FL]) {
      G.stay = (G.stay || 0) - 0.4;
      if (G.stay <= 0 || !G.focus || !G.focus.n) { const other = G === TR ? FL : TR; if (G === FL) I.both = Math.random() < C.together; G.focus = alive.slice().sort((a, b) => score(a) - score(b))[0]; G.focus.turn = g.t; G.stay = rand(28, 42); G.fresh = true;
        function score(q) { return (q.turn || -30) * 6 + (other.focus === q ? (G === FL && I.both ? -900 : 300) : 0) + dist(q.a, G) * 0.12 - q.n * 10 - (q.crate && q.crate.by === q ? 60 : 0) - (q.me ? C.you : 0) + (RULES.live && q.safe > g.t ? 2000 : 0); } }
      const q = G.focus, mine = Z.filter((z) => z.ord === G), here = mine.filter((z) => dist(z, G) < 270).length, ready = mine.length > 0 && here >= mine.length * C.regroup && (!I.ms || I.ms.gather(g, I, G));
      if (G === TR) { const D = I.hold ? C.trailHeld : q.slow > C.slowFor && !I.ms ? 150 : C.trail, t = I.ms ? I.ms.wait(g, I, G) : behind(q, D); G.x = t.x; G.y = t.y; if (!I.hold && G.cd <= 0 && ready && ((q.slow > C.slowFor && !I.ms) || I.t - (G.last || 0) > (I.ms ? I.ms.K.every : 24))) { charge(G, 'Trailers, push them!'); } }
      else { const t = I.ms ? I.ms.wait(g, I, G) : sideSpot(g, q, G); if (Math.hypot(t.x - G.x, t.y - G.y) > 90) { G.x = t.x; G.y = t.y; } const split = members(g, q).some((h) => dist(h, q.a) > 300); if (!I.hold && G.cd <= 0 && ready && ((I.ms ? I.t - (G.last || 0) > I.ms.K.every : q.slow > C.slowFor - 1) || split || (TR.focus === q && TR.attack > 0 && TR.attack < C.charge - 1.5))) charge(G, 'Flankers, go!'); }
      function charge(o, text) { o.attack = C.charge * (RULES.live ? I.len : 1); o.cd = C.charge + (RULES.live ? 5 + I.pace : 12); o.last = I.t; shout(g, o, text); }
    }
    // enough people lost: the horde is called back to the quietest corner until things have calmed down
    if (RULES.live && I.mercy) { I.farT = (I.farT || 0) - 0.4; if (I.farT <= 0 || !I.far) { I.farT = 6; let bs = -1; for (const s of I.nooks) { let m = 1e9; for (const h of g.humans) if (live(h)) m = Math.min(m, dist(h, s)); if (g.phase === 1) m = Math.min(m, dist(g.p, s)); s.quiet = Math.min(m, 900) - dist(s, I.groups[1]) * 0.25; if (s.quiet > bs) { bs = s.quiet; I.far = s; } }
      I.fars = [I.far]; for (const s of I.nooks.slice().sort((a, b) => b.quiet - a.quiet)) if (I.fars.length < I.groups.length && I.fars.every((o) => dist(o, s) > 420)) I.fars.push(s); }      // each group its own corner, not all of them in one
      I.groups.forEach((G, i) => { const s = I.fars[i] || I.far; G.x = s.x; G.y = s.y; G.attack = 0; }); } else I.far = null;
    if (I.push > 0 && I.big && I.big.n) for (const G of I.groups) { G.attack = Math.max(G.attack, 0.8); G.focus = I.big; }
    else if (I.hold <= 0) I.note = (I.ms ? 'Ambush ahead' : 'Guards at a crate') + '. Trailers behind ' + TR.focus.name + (TR.attack ? ' (charging)' : '') + '. Flankers beside ' + FL.focus.name + (FL.attack ? ' (charging)' : '');
    if (I.push > 0) I.note = 'Full horde on ' + I.big.name + '!';
  }
  // while they wait, a group strolls about its corner: everybody goes for a spot of their own, away from the others
  function roam(z, Z) { let bs = -1; for (let k = 0; k < 5; k++) { const a = rand(0, 6.283), r = 40 + 150 * Math.sqrt(Math.random()), x = Math.cos(a) * r, y = Math.sin(a) * r; let m = 200; for (const o of Z) if (o !== z && o.ord === z.ord && o.sx !== undefined) m = Math.min(m, Math.hypot(o.sx - x, o.sy - y)); if (m > bs) { bs = m; z.sx = x; z.sy = y; } } }
  // the order, seen from one zombie
  zombieBrain = (g, z, def, dt, scale) => {
    const I = g.invite, G = z.ord; if (!I || !I.mod || !G || z.hunter) return old.zombieBrain(g, z, def, dt, scale);
    if (G.attack > 0) return old.zombieBrain(g, z, def, dt, scale * (def.immortal ? 1 : C.rush));
    if (z.lw > 0 || z.lt > 0) return old.zombieBrain(g, z, def, dt, scale);
    z.see = (z.see || 0) - dt;
    if (z.free > 0) z.free -= dt * (I.mercy ? 3 : 1);
    else if (z.see <= 0) { z.see = rand(0.15, 0.3); const n = nearestPrey(g, z.x, z.y, I.mercy ? 70 : z.brk * (I.ms ? I.ms.K.nose : 1) * (RULES.live ? I.reach || 1 : 1)); if (n && segClear(g, z.x, z.y, n.x, n.y, 2)) z.free = I.mercy ? 1.5 : rand(C.chase[0], C.chase[1]); }   // own idea: that one is mine
    if (z.free > 0) return old.zombieBrain(g, z, def, dt, scale);
    z.lurk = null; z.target = null; z.mode = 'order'; z.last = z.last || { x: z.x, y: z.y };
    let sx = G.x + z.sx, sy = G.y + z.sy; if (pointBlocked(g, sx, sy)) { roam(z, g.zombies); sx = G.x + z.sx; sy = G.y + z.sy; }
    const d = Math.hypot(sx - z.x, sy - z.y), q = G.focus, look = q && q.n ? Math.atan2(q.a.y - z.y, q.a.x - z.x) : z.face;
    z.sT = (z.sT || rand(3, 7)) - dt; if (d < 26 || z.sT <= 0) { if (z.sT > 1.2 && d < 26) z.sT = rand(0.2, 1.2); if (z.sT <= 0) { z.sT = rand(4, 8); roam(z, g.zombies); } if (d < 26) return { vx: 0, vy: 0, want: look }; }      // there: a short look round, then on to the next spot
    const far = Math.hypot(G.x - z.x, G.y - z.y) > 280, dir = d > 60 ? steerDir(g, z, far ? { x: G.x, y: G.y, spot: 1 } : { x: sx, y: sy, spot: 1 }) : { x: (sx - z.x) / d, y: (sy - z.y) / d }, sp = z.speed * scale * (far ? 1.05 : 0.6);
    return { vx: dir.x * sp, vy: dir.y * sp, want: Math.atan2(dir.y, dir.x) };
  };
  humanGroup = (g, z) => {                                     // charging with nobody in sight: head for the squad the mod pointed at
    const I = g.invite; if (!I || !I.mod || !z.ord || !z.ord.attack || !z.ord.focus || !z.ord.focus.n) return old.humanGroup(g, z);
    const q = z.ord.focus, M = members(g, q); let b = q.a === g.p && g.phase === 1 && !(g.p.eff.cloak > 0) ? g.p : null, bd = b ? dist(b, z) : 1e9; for (const h of M) { const d = dist(h, z); if (d < bd) { bd = d; b = h; } } return b || old.humanGroup(g, z);
  };
  scnTarget = (g) => { const I = g.invite; if (I && I.ms) return I.ms.target(g); if (!I || g.phase === 1) return old.scnTarget(g); const G = I.groups[1]; return I.mod && G.focus && G.focus.n ? { x: G.focus.a.x, y: G.focus.a.y, label: 'TRAIL ' + G.focus.name.toUpperCase() } : null; };

  // ------------------------------------------------------------------ rules ----
  const bases = (g) => { const S = g.scn; return !S ? [] : S.bases || (S.home ? [S.home] : []); };      // most missions have one safe ring; a mission may have several, or none
  const inBase = (g, e, m) => bases(g).some((H) => (e.x - H.x) ** 2 + (e.y - H.y) ** 2 < (H.r + (m || 0)) ** 2);
  { const np = nearestPrey; nearestPrey = (g, x, y, maxR) => {                    // nobody hunts people who stand on the base
    if (!g.invite || !(RULES.base || RULES.live)) return np(g, x, y, maxR);
    const all = g.humans, p = g.p, cl = p.eff.cloak; g.humans = all.filter((h) => !(RULES.base && inBase(g, h)) && !(RULES.live && h.sq && h.sq.safe > g.t && (h.x - x) ** 2 + (h.y - y) ** 2 > 2500));      // live: a squad that just lost somebody gets room to breathe
    if (RULES.base && inBase(g, p)) p.eff.cloak = 1;
    try { return np(g, x, y, maxR); } finally { g.humans = all; p.eff.cloak = cl; } }; }
  { const ba = becomeActive; becomeActive = (g, z) => { if (g.invite && RULES.cast && !z.troll && !g.invite.bub && g.t > RULES.boomAt) { g.invite.bub = true; initZombie(z, 'boomer'); return; } ba(g, z); }; }      // the one from the slide does turn up
  function rules(g, I) {
    const p = g.p;
    for (const H of RULES.base ? bases(g) : []) { const out = (e) => { const d = dist(e, H), R = H.r + e.r; if (d < R) { const a = d < 1 ? rand(0, 6.283) : Math.atan2(e.y - H.y, e.x - H.x); e.x = H.x + Math.cos(a) * R; e.y = H.y + Math.sin(a) * R; return true; } }; for (const z of g.zombies) if (!z.dead && z.state !== 'out') out(z); if (g.phase === 2 && out(p) && I.t - (I.baseSay || -9) > 5) { I.baseSay = I.t; say(g, p.x, p.y - 30, 'Safe zone! Drool from outside.', '#9be37b'); } }
    if (RULES.bub && g.phase === 2 && p.needBase && g.zombies.some((z) => z.state === 'planted' && dist(z, p) < CONFIG.zombies.types.boomer.ringR + 25)) { p.needBase = false; p.baseT = 0; p.hideT = 0; p.hp = CONFIG.player.zombieHp; p.invuln = Math.max(p.invuln, 1); I.bubbed = (I.bubbed || 0) + 1; say(g, p.x, p.y - 24, 'Thanks, Bub!', '#9be37b'); sfx(g, 'pickup'); }
  }


  // ------------------------------------------------- the horde's own rules ----
  // From the user, 2026-12-27: one dart and you are out; respawns happen on the clock (on the 10s: 10:10, 10:20 ...); the mods
  // make that shorter or longer with attrition; a zombie player has a trick (lunge or sprint, later a noodle, then noodle and shield).
  // Three real hours are the five minutes of the mission. Miss the minute, or stand in plain sight, and you wait for the next one.
  const STEPS = [5, 10, 15, 20], perMin = () => C.limit / 180;
  const clock = (t) => { const m = Math.floor(t / perMin() + 1e-6), h = C.hour + Math.floor(m / 60); return ((h - 1) % 12 + 1) + ':' + String(m % 60).padStart(2, '0'); };
  const nextOn = (t, every) => { const s = every * perMin(); let n = Math.ceil((t + 0.5) / s) * s; return n; };
  const far = (g, I) => Math.max(clamp((I.t - 20) / (C.finish - 20), 0, 1), RULES.live && I.ms ? clamp(I.ms.frac(g), 0, 1) : 0);      // how far along: the clock, or the mission if that is further
  const wantLeft = (I) => I.start - (I.start - C.plan) * (I.k === undefined ? clamp((I.t - 20) / (C.finish - 20), 0, 1) : I.k);
  const waiting = (z) => !z.dead && z.state === 'out' && !z.rest;
  const headcount = (g) => g.humans.filter((h) => !h.dead).length + (g.phase === 1 ? 1 : 0);
  function horde(g, I, dt) {
    if (!RULES.clock) return;
    if (!I.every) { I.every = (I.ms && I.ms.every) || C.every; I.next = nextOn(0, I.every); I.open = 0; }
    if (I.t >= I.next) {
      I.open = I.t + C.window; I.tick = (I.tick || 0) + 1; I.tickAt = I.next;
      // attrition: too many lost = longer, hardly anybody lost = shorter. One step at a time, and both sides hear about it.
      // (never past the 15s while the player is a zombie: that would be a third of the mission on the bench)
      const d = headcount(g) - wantLeft(I), k = STEPS.indexOf(I.every), was = I.every;
      if (I.tick > 1 && I.t - (I.moved || 0) > 24 && !(I.ms && I.ms.every)) { if (d < -2 && k < STEPS.length - (g.phase === 2 ? 2 : 1)) I.every = STEPS[k + 1]; else if (d > 2 && k > 0) I.every = STEPS[k - 1]; }
      if (I.every !== was) { I.moved = I.t; I.news = { every: I.every, longer: I.every > was, at: I.t }; }
      I.next = nextOn(I.t, I.every);
    }
    const open = I.t < I.open;
    for (const z of g.zombies) if (waiting(z)) { if (open) { if (z.outT > 50) z.outT = 0; } else if (z.outT <= 50) z.outT = 99; }
  }
  { const go = goOut; goOut = (g, z) => { go(g, z); if (g.invite && RULES.clock) z.outT = 99; }; }
  { const conv = convertHuman; convertHuman = (g, h) => { conv(g, h); const z = g.zombies[g.zombies.length - 1]; if (g.invite && RULES.clock && z && z.turned && z.state === 'active') goOut(g, z); }; }      // freshly tagged: in with the next respawn, not on the spot
  // the zombie player: the clock, and the trick
  { const up = updateZombiePlayer; updateZombiePlayer = (g, dt, inp) => {
    const I = g.invite, p = g.p; if (!I) return up(g, dt, inp);
    if (p.needBase && p.baseT > 0 && inp.reload) { p.baseT = 0; inp.reload = false; return; }      // pressed again: stay out here after all
    if (RULES.clock && p.needBase) {
      p.respT = 9; p.hideT = 0; up(g, dt, inp); if (!p.needBase) return;
      p.lookT = (p.lookT || 0) - dt; if (p.lookT <= 0) { p.lookT = 0.1; p.atBase = dist(p, g.base) < CONFIG.player.baseRadius; p.seen = !p.atBase && seenByHumans(g, p); p.farOk = p.atBase || nearestHumanDist(g, p) >= CONFIG.player.respawnBodies * p.r * 2; }
      if (I.t < I.open && !p.seen && p.farOk && !(p.baseT > 0)) { p.needBase = false; p.hp = CONFIG.player.zombieHp; p.invuln = Math.max(p.invuln, 1); p.mvCd = 0; banner(g, clock(I.tickAt) + '. BACK IN!', '#7bdc7b', 2); buzz(g, 60); puff(g, p.x, p.y, '#6edc5a', 14, 140, 0.5); }
      return;
    }
    if (!RULES.moves || p.needBase) return up(g, dt, inp);
    const M = MOVES[I.move] || MOVES.lunge, m = Math.hypot(inp.mx, inp.my); p.mvCd = Math.max(0, (p.mvCd || 0) - dt); p.trip = Math.max(0, (p.trip || 0) - dt);
    if (p.mvT > 0) {
      p.mvT -= dt; const k = M.speed / CONFIG.player.zombieSpeed, t0 = g.tally;
      inp = Object.assign({}, inp, I.move === 'sprint' ? { mx: inp.mx * k, my: inp.my * k } : { mx: p.lungeX * k, my: p.lungeY * k }); up(g, dt, inp);
      if (p.mvT <= 0 && I.move !== 'sprint' && g.tally === p.mvTally) p.trip = 0.45;      // a lunge that hits nobody: you stumble
      return;
    }
    if ((inp.special || (I.move === 'sprint' && inp.sprint)) && !p.mvCd && (m > 0.1 || I.move !== 'sprint')) {
      p.mvT = M.sec; p.mvCd = M.cd; p.mvTally = g.tally; sfx(g, 'lunge'); buzz(g, 25);
      let x = m > 0.1 ? inp.mx / m : p.dx, y = m > 0.1 ? inp.my / m : p.dy, b = null, bd = 210;      // it helps you aim, but only at somebody you are already facing
      for (const h of g.humans) if (!h.dead && h.state === 'active') { const d = dist(h, p); if (d < bd && d > 1 && ((h.x - p.x) * x + (h.y - p.y) * y) / d > 0.75) { bd = d; b = h; } }
      if (b) { x = (b.x - p.x) / bd; y = (b.y - p.y) / bd; } p.lungeX = x; p.lungeY = y; say(g, p.x, p.y - 26, M.shout, '#9be37b');
    }
    const s = p.trip > 0 ? 0.35 : 1; up(g, dt, s === 1 ? inp : Object.assign({}, inp, { mx: inp.mx * s, my: inp.my * s }));
  }; }
  const MOVES = { lunge: { name: 'LUNGE', shout: 'RAAH!', speed: 520, sec: 0.3, cd: 4 }, sprint: { name: 'SPRINT', shout: 'BRAAAINS!', speed: 215, sec: 2.2, cd: 7 } };
  function outText(g) {
    const I = g.invite, p = g.p; if (!I || !RULES.clock || !I.every) return '';
    const s = Math.max(0, Math.ceil(I.next - I.t)), when = 'Next respawn ' + clock(I.next) + ' (' + s + 's)';
    return p.baseT > 0 ? 'Back to base in ' + p.baseT.toFixed(1) + 's' : p.seen ? when + '. A human can see you: hide' : !p.farOk ? when + '. Too close to a human' : when + '. Good spot, wait here';
  }
  function hud(ctx, g) {                                       // the trick's button (touch), or its key
    if (g.invite.ms) g.invite.ms.hud(ctx, g); const I = g.invite, p = g.p, B = Input.specialBtn; if (g.phase !== 2 || !RULES.moves || I.over) return;
    const M = MOVES[I.move] || MOVES.lunge, s = UI.s, r = (Input.isTouch ? 44 : 34) * s, x = UI.w - r - 26, y = UI.h - r - 34, off = p.needBase, on = !off && p.mvT > 0, rdy = !off && !p.mvCd;      // out: the button stays where it is, so a late tap does nothing
    if (Input.isTouch) { B.x = x; B.y = y; B.r = r; }
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fillStyle = on ? 'rgba(123,240,160,0.85)' : rdy ? 'rgba(46,120,50,0.85)' : 'rgba(40,52,46,0.7)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    if (!rdy && !on && !off) { ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - p.mvCd / M.cd)); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill(); }
    text(ctx, off ? 'OUT' : M.name, x, Input.isTouch || off ? y : y - 6 * s, 13, off ? '#9fb0a4' : '#fff', 'center'); if (!Input.isTouch && !off) text(ctx, Pad.active ? 'special' : 'E', x, y + 11 * s, 12, '#eaffea', 'center', false);
  }

  // ----------------------------------------------------------------- update ----
  function update(g, dt, inp) {
    const I = g.invite; if (!I || I.over || g.mode !== 'playing') return; I.t += dt;
    g.congaT = 99; g.eliteT = 99; g.spawnT = Math.max(g.spawnT, -1); if (g.krampusT !== undefined) g.krampusT = 999;      // no surprise guests in this trial
    const S = g.scn, g0 = S.got; let done = false; if (I.ms) done = I.ms.update(g, I, dt); else if (g.phase === 1) { scnUpdate(g, dt, inp); I.squads[0].got += S.got - g0; } else if (S.carrying) { S.carrying.state = 'ground'; S.carrying = null; }
    rules(g, I); horde(g, I, dt); squads(g, I, dt); if (I.mod) mod(g, I, dt); else I.note = 'No mod: every zombie does its own thing';
    const left = g.humans.filter((h) => !h.dead).length + (g.phase === 1 ? 1 : 0);
    if (!I.ms) done = S.got >= C.crates;
    if (done || I.t >= C.limit || !left) I.over = { won: done === true, left, start: I.start, got: S.got, t: I.t };
  }
  // nobody stands inside anybody else: people, zombies on their way out and the ones at the base too. A human and a zombie may touch, that is a tag.
  function apart(g) {
    const L = [], p = g.p; if (g.mode === 'playing' && !(p.wxUp > 0)) L.push(p);
    for (const h of g.humans) if (!h.dead && (h.state === 'active' || h.state === 'tagged') && !(h.wxUp > 0)) L.push(h);
    for (const z of g.zombies) if (!z.dead && z.state !== 'circling' && !(z.wxUp > 0)) L.push(z);
    L.sort((a, b) => a.x - b.x); const n = L.length, moved = new Set(), side = (e) => (e === p ? g.phase === 2 : !!e.type), fixed = (e) => (e === p ? 0.25 : e.state === 'planted' ? 0 : 1);
    for (let k = 0; k < 4; k++) { let hit = false; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = L[i], b = L[j], min = (a.r + b.r) * C.apart; let dx = b.x - a.x, dy = b.y - a.y; if (dx > min + 40) break; if (dx >= min || dx <= -min || dy >= min || dy <= -min || side(a) !== side(b)) continue;
      let d = Math.hypot(dx, dy); if (d >= min) continue; if (d < 0.01) { const t = (i * 7 + j) * 2.4; dx = Math.cos(t); dy = Math.sin(t); d = 1; }
      const fa = fixed(a), fb = fixed(b), w = fa + fb; if (!w) continue; const m = Math.min(min - d, 6) / d / w; a.x -= dx * m * fa; a.y -= dy * m * fa; b.x += dx * m * fb; b.y += dy * m * fb; moved.add(a); moved.add(b); hit = true;
    } if (!hit) break; }
    for (const e of moved) resolve(g, e);
  }
  const missions = {}, api = { apart, missions, mission: 'supply', troll: 0, nearZ, headcount, wantLeft, hud, outText, clock, MOVES, C, RULES, SQUADS, names: null, mates: null, setup, update, members, get mod() { return modOn; }, set mod(v) { modOn = v; } };
  return api;
})();
{ const u = updateGame; updateGame = (g, dt, inp) => { const r = u(g, dt, inp); Invite.update(g, dt, inp); if (g.invite) Invite.apart(g); return r; }; }

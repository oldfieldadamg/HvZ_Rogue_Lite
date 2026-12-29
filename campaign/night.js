'use strict';
// Mission 0, Friday night: hold the line. The humans are meant to lose this one: three lines, a horde that only grows, and
// nobody holds it back. Tomorrow everybody is human again. Whoever is still standing at midnight has done something silly.
const Night = (() => {
  const { dist, one, count, make, panel } = Jobs, MOD = 'Head mod', V = 'A voice in the dark';
  const LINES = [{ x: 2190, y: 455, r: 170, name: 'the dining hall' }, { x: 1985, y: 1085, r: 170, name: 'the crossroads' }, { x: 1265, y: 1335, r: 170, name: 'the library steps' }], DOOR = { x: 2150, y: 150 };
  const LEVELS = {
    easy: { zombies: 9, saved: 1, plan: 1, you: 60, floor: 0, cool: 2.4, grow: 9, hold: 21, cap: 32 },
    medium: { zombies: 12, plan: 1, you: 120, floor: 0, cool: 2.6, grow: 8, hold: 17, cap: 40 },
    hard: { zombies: 15, plan: 1, you: 160, floor: 0, cool: 2.8, grow: 6, hold: 14, cap: 48 },
  };
  function begin(g, I) {
    Invite.C.hour = 9; g.typesAt = { basic: 0, fast: 50 }; Jobs.zbase(g, I, LINES); I.bub = true;      // no Boomer yet: he is on tomorrow's slides
    return { id: 'night', job: true, t: 0, got: 0, li: 0, lines: LINES.map((l) => Object.assign({ str: 1, n: 0, zs: 0 }, l)), growT: 14, asked: true };
  }
  const now = (g) => g.scn.lines[Math.min(g.scn.li, 2)];
  function update(g, I, dt) {
    const S = g.scn, L = count(g, now(g)), lv = api.lv; S.t += dt; S.moveT = Math.max(0, (S.moveT || 0) - dt);
    // the line: it gives way while there are too many zombies in it for the people who hold it, or nobody at all
    const bad = L.zs > L.n * 0.4 || !L.n; L.bad = bad && S.t > 16 && !S.moveT; if (L.bad) L.str -= dt / lv.hold * clamp(0.6 + L.zs / (L.n + 1), 0.6, 2.4); else if (L.n) L.str = Math.min(1, L.str + dt / 90);
    if (L.str <= 0) {
      S.li++; if (S.li > 2) return 'lost'; S.moveT = 16; sfx(g, 'announce'); banner(g, g.phase === 1 ? 'THE LINE BROKE! Fall back to ' + now(g).name : 'THE LINE BROKE! After them!', '#ff8a3c', 3.5);
      for (const q of I.squads) { q.spot = null; q.back = 0; q.wait = 0; } for (const G of I.groups) { G.attack = 0; G.cd2 = 0; G.s = null; }
    }
    // the dining hall keeps letting out
    S.growT -= dt; if (S.growT <= 0) { S.growT = lv.grow; if (g.zombies.filter((z) => !z.dead).length < lv.cap) for (const z of Jobs.add(g, I, S.li ? now(g) : DOOR, 1 + Math.floor(S.t / 70))) if (S.t > 60) { z.free = 9; } }
    return I.t >= Invite.C.limit - 0.05;
  }
  const open = (g) => [now(g)], total = (g) => { const S = g.scn; return clamp((S.li + 1 - Math.max(0, now(g).str)) / 3, 0, 1); };
  function hud(ctx, g) {
    const S = g.scn, L = now(g), z = g.phase === 2, n = 'Line ' + Math.min(3, S.li + 1) + ' of 3', t = S.moveT > 0 ? (z ? 'They are running!' : 'Fall back to ' + L.name + '!') : L.bad ? (z ? n + ' is giving way' : L.n ? n + ': too many zombies!' : n + ': nobody is on it!') : z ? n + ' is holding' : n + ': ' + L.n + ' holding';
    panel(ctx, g, t, L.bad === !z ? '#ff9a7a' : '#7bf0a0', Math.max(0, Math.round(L.str * 100)) + '%', L.str, L.str < 0.35 ? '#ff6a4a' : '#7bf0a0');
  }
  const labels = (g) => { const L = now(g); return [{ x: L.x, y: L.y, r: L.r, text: 'HOLD THE LINE', col: L.bad ? '#ff8a6a' : '#ffd166', k: 0 }]; };
  // cones and tape: somebody from orientation had them
  function draw3d(W, S, t, g) {
    const L = now(g); W.zone(L.x, L.y, L.r, L.bad ? '#ff6a4a' : '#ffd166');
    S.lines.forEach((l, i) => { for (let k = 0; k < 12; k++) { const a = k * 0.5236, x = l.x + Math.cos(a) * l.r, y = l.y + Math.sin(a) * l.r, fell = i < S.li, b = Jobs.at3(W, x, y, a); if (fell) { b(0, 4, 0, 20, 7, 7, '#ff7a1a'); continue; } b(0, 1.5, 0, 15, 3, 15, '#ff7a1a'); b(0, 9, 0, 9, 12, 9, '#ff7a1a'); b(0, 15, 0, 7, 4, 7, '#ffffff'); b(0, 20, 0, 4, 8, 4, '#ff7a1a'); } });
  }
  function story(g, I, once, radio) {
    const S = g.scn, late = S.lines[2].str < 0.5;
    if (g.phase === 1) {
      if (I.t > 6 && once('a', () => radio(MOD, 'Stand on the line. That is the whole plan. I had ten minutes.'))) return;
      if (I.lost.length && once('b', () => radio(MOD, 'Somebody just changed teams. That is allowed. It is not GOOD.'))) return;
      if (S.li === 1 && once('c', () => radio(MOD, 'New line! It is like the old line, but further away from the food.'))) return;
      if (S.li === 2 && once('d', () => radio(MOD, 'Last line! After this it is just called a jog.'))) return;
      if (I.t > 120 && once('e', () => radio(MOD, 'Has anybody seen the Dean? He went back for seconds.'))) return;
      if (late && once('f', () => radio(MOD, 'If this goes badly: breakfast is at nine. Not in the dining hall.'))) return;
      if (I.t > Invite.C.limit - 45) once('g', () => radio(MOD, 'Nearly midnight! How are you all still here?'));
    } else {
      if (once('za', () => radio(V, 'Follow the arrow. Hug everybody.'))) return;
      if (g.tally > 0 && once('zb', () => radio(V, 'Lovely hug. They will feel better in the morning.'))) return;
      if (S.li === 2 && once('zc', () => radio(V, 'Last line. Form a queue. No, a WORSE queue.'))) return;
      if (I.t > Invite.C.limit - 45) once('zd', () => radio(V, 'Nearly midnight. I turn back into an administrator.'));
    }
  }
  function ending(g, o) {
    if (o.won) return g.phase === 2 ? ['Midnight', 'Some of them are still human. Rude. There is always breakfast.'] : ['You held until midnight?', 'Nobody planned for this. The head mod had already written "we lost" on the slide.'];
    return ['Lost, as planned', o.left ? 'The third line gave way and orientation is over. Everybody left is hiding in the laundry room.' : 'The whole campus is one big horde. On the bright side, the queue for dinner is gone.'];
  }
  const summary = (g, o) => 'The lines held for ' + fmtSec(o.t) + '. ' + o.left + ' of ' + o.start + ' humans made it to bed.';
  function facts(side, lv, g) {
    if (side === 'humans') return { t: 'Hold the line', facts: [['3', 'lines. When one breaks, run to the next'], ['4', 'minutes until midnight'], [lv.zombies + '+', 'zombies, and dinner is not over']], sq: 'You are with Club Z13' };
    const n = g ? g.humans.filter((h) => !h.dead).length : 24; return { t: 'Break the line', facts: [[g ? String(3 - g.scn.li) : '3', 'lines still in the way'], [g ? fmtSec(Math.max(0, Invite.C.limit - g.invite.t)) : '4', g ? 'left until midnight' : 'minutes until midnight'], [String(n), 'humans, very fresh']], sq: 'You are with whoever this is' };
  }
  const api = make({
    LEVELS, limit: 240, holdLoss: 99, every: 5, far: 480, day: 0, tonight: true, banner: 'FRIDAY NIGHT: hold the line', zstart: 'Follow the arrow. Hug everybody.', jobText: 'Still there at midnight', stars: { easy: 1, medium: 1, hard: 1 },
    place(g) { const q = freeSpot(g, LINES[0].x, LINES[0].y, 20, 70, 14); g.p.x = q.x; g.p.y = q.y; }, home: () => ({ x: LINES[0].x, y: LINES[0].y, r: 0 }),
    begin, open, update, hud, labels, draw3d, story, ending, summary, facts, frac: total, pushDue: () => false,
    guards(g, I, G, alive) { const L = now(g); G.x = L.x; G.y = L.y; G.focus = alive[0]; if (I.t > 5) G.attack = 2; },
    wait(g, I, G) { const L = now(g); if (I.t > 25 && Math.random() < 0.12) G.attack = 7; return Jobs.wait0(g, I, G, L); },
    target: (g) => (g.invite.over ? null : { x: now(g).x, y: now(g).y, label: 'THE LINE' }), label: (g) => (g.phase === 1 ? 'Hold the line until midnight' : 'Break the line!  Tagged ' + g.tally), orders: (g, c) => (c ? 'onto the line - CHARGE!' : 'break the line'),
    skipText: 'Break line', skip(g) { now(g).str = 0.01; return now(g); },
  });
  return api;
})();
Invite.missions.night = Night;

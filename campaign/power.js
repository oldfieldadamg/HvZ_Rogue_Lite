'use strict';
// Mission 3, Saturday night: light it up. The power is off all over campus and the lab needs it to cook the cure. Three
// generators: people in the ring crank one, a zombie in the ring stops it, and one that runs is a pool of light no zombie enters.
const Power = (() => {
  const { dist, count, make, panel, crew } = Jobs, MOD = 'Head mod', DEAN = 'The Dean', PROF = 'The professor', LAB = { x: 2960, y: 1572, r: 120 };
  const GENS = [{ x: 2190, y: 1760, name: 'Big lawn' }, { x: 1985, y: 515, name: 'Dining hall' }, { x: 860, y: 1335, name: 'Student center' }];
  const LEVELS = {
    easy: { zombies: 18, shields: 2, saved: 1, plan: 17, you: 120, floor: 0.7, cool: 2.4, need: 62 },
    medium: { zombies: 22, shields: 3, plan: 15, you: 180, floor: 0.62, cool: 2.6, need: 72 },
    hard: { zombies: 27, shields: 5, plan: 11, you: 220, floor: 0.48, cool: 2.8, need: 80, breakAt: [230, 380] },
  };
  function begin(g, I, home) {
    Invite.C.hour = 9; CONFIG.zombies.types.shield.max = api.lv.shields; g.typesAt = { basic: 0, fast: 25, shield: 30, boomer: 80 }; Jobs.zbase(g, I, GENS.concat(LAB));
    const gens = GENS.map((q, i) => Object.assign({ i, r: 140, t: 0, lit: false, n: 0, zs: 0 }, q)); return { id: 'power', job: true, t: 0, got: 0, home, gens, bases: [home] };
  }
  const open = (g) => g.scn.gens.filter((q) => !q.lit);
  function light(g, q) {
    const S = g.scn; q.lit = true; q.t = 1; S.got = S.gens.filter((k) => k.lit).length; S.bases = [S.home].concat(S.gens.filter((k) => k.lit)); sfx(g, 'alarm'); shake(g, 5); confetti(g, q.x, q.y, 40, 260, 0.9, undefined, 0, ['#fff3b0', '#ffd166', '#ffffff']);
    if (S.got < 3) { banner(g, 'GENERATOR ' + S.got + ' OF 3 IS RUNNING!', '#ffd166', 3); g.invite.more = true; }      // the whole campus hears it
  }
  function update(g, I, dt) {
    const S = g.scn; S.t += dt; Jobs.tick(g, dt);
    for (const q of S.gens) { count(g, q); Jobs.shove(g, q.x, q.y, 40, 24); if (q.lit) continue; q.why = q.zs ? 'zombie' : q.n ? '' : 'nobody'; if (!q.why) q.t += dt / api.lv.need * crew(q.n); else if (q.why === 'nobody') q.t = Math.max(0, q.t - dt / 240); if (q.t >= 1) light(g, q); }
    if (!S.asked && S.got === 2 && I.t < 150 && Jobs.lost(g) <= Jobs.K.early) Jobs.offer(g, 'trip');
    if (S.trip && S.trip.lit) S.bonus = true;
    return S.got >= 3;
  }
  function yes(g) { const S = g.scn, q = S.gens.filter((k) => k.lit).sort((a, b) => dist(b, g.p) - dist(a, g.p))[0]; if (!q) return; q.lit = false; q.t = 0.35; S.trip = q; S.got = S.gens.filter((k) => k.lit).length; S.bases = [S.home].concat(S.gens.filter((k) => k.lit)); if (g.phase === 1) banner(g, 'THE ' + q.name.toUpperCase() + ' GENERATOR TRIPPED!', '#ffd166', 3); sfx(g, 'announce'); }
  // the one you are at, or the nearest one that is off
  function mine(g) { const L = open(g), p = g.p; return L.find((q) => q.me || q.mine) || L.slice().sort((a, b) => dist(a, p) - dist(b, p))[0] || g.scn.gens[0]; }
  const total = (g) => g.scn.gens.reduce((s, q) => s + q.t, 0) / 3;
  function hud(ctx, g) {
    const S = g.scn, q = mine(g), z = g.phase === 2, by = q.name + ': ', t = z ? (q.mine ? by + 'you are blocking it!' : q.why ? by + 'off' : by + q.n + ' cranking. Stop them!') : q.me ? (q.zs ? by + 'zombie in the ring!' : by + q.n + ' cranking') : by + (q.n ? q.n + ' cranking' : 'nobody there');
    panel(ctx, g, t, (q.why === 'zombie') === z ? '#7bf0a0' : z ? '#ff9a7a' : q.why ? '#ff9a7a' : '#7bf0a0', S.got + '/3 lit', total(g), '#ffd166', [1 / 3, 2 / 3]);
  }
  const labels = (g) => [{ x: LAB.x, y: LAB.y, r: LAB.r, text: 'THE LAB', col: '#7bf0a0' }].concat(g.scn.gens.map((q) => ({ x: q.x, y: q.y, r: q.r, text: q.lit ? 'LIGHT: SAFE' : q.t > 0 ? Math.floor(q.t * 100) + '%' : 'GENERATOR', col: q.lit ? '#fff3b0' : q.why === 'zombie' ? '#ff8a6a' : '#ffd166', k: q.lit ? 0 : q.t })));
  function draw3d(W, S, t, g) {
    W.zone(S.home.x, S.home.y, S.home.r, '#7bf0a0');
    for (const q of S.gens) {
      const on = q.lit, run = on || (!q.why && q.n), sh = run ? Math.sin(t * 40) * 0.7 : 0, b = Jobs.at3(W, q.x, q.y, 0.35, 1.35); W.zone(q.x, q.y, q.r, on ? '#fff3b0' : q.why === 'zombie' ? '#ff6a4a' : '#ffd166', on ? 0.9 : 0.25);
      b(0, 5, 0, 58, 5, 30, '#23272e'); for (const x of [-24, 24]) for (const z of [-15, 15]) b(x, 4, z, 6, 9, 4, '#111318'); b(-4, 19 + sh, 0, 44, 23, 26, '#e0a21a'); b(-4, 31 + sh, 0, 46, 3, 28, '#23272e'); for (let k = -2; k < 3; k++) b(-6 + k * 7, 19 + sh, 13.4, 3, 14, 1, '#23272e'); b(23, 17 + sh, 0, 10, 16, 20, '#3a424e'); b(28.5, 20 + sh, 0, 1.5, 8, 12, on ? '#9bff7a' : '#ff5a3a', 1.6);
      b(-20, 38, 8, 4, 14, 4, '#4b535c'); for (const z of [-1, 1]) { b(6, 52, z * 14, 3, 46, 3, '#c9ccd2'); b(6, 76, z * 14, 7, 15, 20, '#23272e'); b(10, 76, z * 14, 2, 12, 17, on ? '#fffbe0' : '#5a5f66', on ? 2.2 : 1); }
      if (run) for (let k = 0; k < 4; k++) { const u = (t * 0.9 + k / 4) % 1, r = 5 + u * 9; W.put(W.P.puff, q.x - 27 + u * 8, 62 + u * 50, q.y + 4, r, r, r, 0, W.col('#c9ccd2'), 0.3 * (1 - u)); }
      if (on) { W.glow('#fff0b0', q.x, q.y, q.r * 2.1, 1); W.halo('#fff6d0', q.x + 12, 102, q.y, 70, 0.9); }
    }
  }
  function story(g, I, once, radio) {
    const S = g.scn;
    if (g.phase === 1) {
      if (I.t > 6 && once('a', () => radio(MOD, 'Three generators. Stand in the ring and turn the handle. Any handle.'))) return;
      if (S.offer && once('offer', () => radio(DEAN, 'One of yours is making a funny noise. Shall I kick it? For science.'))) return;
      if (S.answered === 'no' && once('no', () => radio(DEAN, 'Fine. I will kick something else.'))) return;
      if (S.trip && once('trip', () => radio(DEAN, 'I kicked it. It was not science. It was a kick.'))) return;
      if (S.got === 1 && once('one', () => radio(MOD, 'One is running! Zombies hate the light. So do I, it is Saturday.'))) return;
      if (S.got === 2 && once('two', () => radio(PROF, 'Two! The soup is warming up. It says hello.'))) return;
      if (S.gens.some((q) => q.why === 'zombie' && q.t > 0.2) && once('block', () => radio(MOD, 'A zombie is standing on the cable. They can not even spell cable.'))) return;
      if (g.zombies.some((z) => z.state === 'planted') && once('boom', () => radio(MOD, 'That was Bub. The generators go hum. Bub goes boom.'))) return;
      const q = I.squads.find((s, i) => i && !s.n && s.gone && !s.joined); if (q && once('q' + q.i, () => radio(MOD, q.name + ' went to look for a light switch.'))) return;
      if (I.t > 240) once('late', () => radio(MOD, 'One minute! The soup is getting cold and a bit rude.'));
    } else {
      if (once('za', () => radio(DEAN, 'Stand in the ring and it will not start. You are a human off switch. Zombie off switch.'))) return;
      if (S.trip && once('ztrip', () => radio(DEAN, 'I kicked one of their generators. My foot fell off. Worth it.'))) return;
      if (S.gens.some((q) => q.mine) && once('zhold', () => radio(DEAN, 'Look at you, blocking progress. You could be in management.'))) return;
      if (S.got === 1 && once('zone', () => radio(DEAN, 'One is on. Do not look at it. Do not go in it. Marge, NO.'))) return;
      if (g.tally > 0 && once('ztag', () => radio(DEAN, 'A tag in the dark! We do not even know who it was.'))) return;
      if (I.t > 240) once('zlate', () => radio(DEAN, 'One minute, then it is bedtime. We do not sleep. We just lie there.'));
    }
  }
  function ending(g, o) {
    if (g.phase === 2) return o.won ? ['And there was light', 'All three are running. The Dean has put on sunglasses. They fell through his face.'] : !o.left ? ['Lights out', 'Nobody left to change the bulb.'] : ['Still dark', 'The lab stays cold and so does the soup. Best Saturday in years.'];
    return o.won ? ['Lights on!', 'The whole campus is glowing. The professor lights the stove, and the soup asks for a blanket.'] : !o.left ? ['Everyone turned', 'It is dark and the generators are quiet. Somebody is still turning a handle. It is not attached to anything.'] : ['Out of time', g.scn.got + ' of 3 generators. The lab has half a lamp and a very cold professor.'];
  }
  const summary = (g, o) => g.scn.got + ' of 3 generators running after ' + fmtSec(Math.min(o.t, Invite.C.limit)) + '. ' + o.left + ' of ' + o.start + ' humans made it.' + (g.scn.bonus && g.phase === 1 ? '<br><b class="star">&#9733; Started one twice</b>' : '');
  function facts(side, lv, g) {
    if (side === 'humans') return { t: 'Lights on', facts: [['3', 'generators to crank. Stand in the ring'], ['5', 'minutes in the dark'], [String(lv.zombies), 'zombies who love the dark']], sq: 'You are with Club Z13' };
    return { t: 'Lights out', facts: [[g ? String(3 - g.scn.got) : '3', 'generators to keep off'], [g ? fmtSec(Math.max(0, Invite.C.limit - g.invite.t)) : '5', g ? 'left to hold out' : 'minutes to hold out'], [String(g ? g.humans.filter((h) => !h.dead).length : 24), 'humans with torches']], sq: 'You are on off-switch duty' };
  }
  const api = make({
    LEVELS, day: 0, pushAt: [120, 210], banner: 'SATURDAY NIGHT: start three generators', zstart: 'Stand in the ring and it will not start. You are a zombie off switch.', jobText: 'Three generators running', stars: { easy: 16, medium: 12, hard: 7 },
    place(g) { const q = freeSpot(g, LAB.x, LAB.y, 0, 50, 14); g.p.x = q.x; g.p.y = q.y; }, home: () => Object.assign({}, LAB), begin, open, update, yes, hud, labels, draw3d, story, ending, summary, facts, frac: total,
    offer: { t: 'Kick a generator?', s: 'One trips and has to be started again. Do it for a star.', y: 'Kick it', n: 'Hands off' },
    target(g) { if (g.invite.over) return null; const q = mine(g); return { x: q.x, y: q.y, label: 'GENERATOR' }; }, label: (g) => (g.phase === 1 ? 'Generators running  ' + g.scn.got + '/3' : 'Keep them off!  Tagged ' + g.tally), orders: (g, c) => (c ? 'into the ring - CHARGE!' : 'keep the generators off. Go in together'),
    skipText: 'Light one', skip(g) { const q = open(g)[0]; if (q) q.t = 0.97; return q; }, ask(g) { const S = g.scn; if (!S.asked && S.got) Jobs.offer(g, 'trip'); },
  });
  return api;
})();
Invite.missions.power = Power;

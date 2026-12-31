'use strict';
// Mission 5, Sunday noon: the final stand. First the extraction: wake the bus driver, then cross campus to the last bus. Then the last
// stand: the bus does not start, so everybody holds the ring round it until it does.
const Final = (() => {
  const { dist, live, count, make, panel, crew } = Jobs, MOD = 'Head mod', DEAN = 'The Dean', DRIVER = 'Bus driver', LAB = { x: 2960, y: 1572, r: 120 }, STOP = { x: 250, y: 1540, r: 175 }, NAP = { x: 2190, y: 455, r: 150 }, WRONG = { x: 1500, y: 330, r: 165 };
  const GATES = [{ x: 1510, y: 515, r: 180 }, { x: 820, y: 515, r: 180 }, { x: 420, y: 1000, r: 180 }];
  const LEVELS = {
    easy: { zombies: 19, shields: 3, saved: 1, plan: 11.7, top: 10, you: 120, floor: 0.36, cool: 2.3, need: 90, wake: 7, more: 2 },
    medium: { zombies: 23, shields: 5, plan: 6.3, top: 5, you: 180, floor: 0.24, cool: 2.5, need: 110, wake: 9, more: 3 },
    hard: { zombies: 28, shields: 7, plan: 4.2, top: 3, you: 220, floor: 0.16, cool: 2.7, need: 82, wake: 11, more: 4, breakAt: [230, 380] },
  };
  function begin(g, I) {
    Invite.C.hour = 12; CONFIG.zombies.types.shield.max = api.lv.shields; g.typesAt = { basic: 0, fast: 10, shield: 10, boomer: 40 }; Jobs.zbase(g, I, GATES.concat(STOP, LAB, WRONG, NAP));
    return { id: 'final', job: true, t: 0, got: 0, bases: [], step: 'nap', nap: Object.assign({ n: 0, zs: 0, t: 0 }, NAP), e: 0, bus: Object.assign({ n: 0, zs: 0, a: 0 }, STOP), gate: 0, waveT: 12 };
  }
  const open = (g) => [g.scn.step === 'nap' ? g.scn.nap : g.scn.bus];
  // where the horde waits: the next crossing nobody has passed yet, then the bus itself
  function watch(g) { const S = g.scn; if (S.step === 'nap') return [S.nap]; if (S.step === 'hold' || S.moved) return [S.bus]; while (S.gate < GATES.length && g.invite.squads.some((q) => q.n && (dist(q.a, GATES[S.gate]) < 150 || q.a.x < GATES[S.gate].x - 60))) S.gate++; return [GATES[S.gate] || S.bus]; }
  function update(g, I, dt) {
    const S = g.scn, b = count(g, S.bus), lv = api.lv; S.t += dt; S.cool = S.cool || CONFIG.humans.shootCooldown; { const x = Jobs.left(g) - (S.step === 'hold' ? lv.top : Invite.wantLeft(I) + 2); CONFIG.humans.shootCooldown = S.cool * (1 + clamp(x * (g.phase === 1 ? 0.13 : 0.05), 0, 1.6)); S.low = S.step === 'hold' && x > 3; }      // the last darts of the weekend: the more people are left, the longer they look for one
    Jobs.tick(g, dt); Jobs.shove(g, b.x, b.y, 88, 34);
    if (S.step === 'nap') {
      const n = count(g, S.nap); n.why = n.zs ? 'zombie' : n.n ? '' : 'nobody'; if (!n.why) n.t += dt / lv.wake * crew(n.n);
      if (n.t >= 1) { S.step = 'run'; for (const q of I.squads) q.spot = null; banner(g, g.phase === 1 ? 'THE DRIVER IS AWAKE! Run to the bus, far out west' : 'THE DRIVER WOKE UP! Do not let them reach the bus', '#ffd166', 3.5); sfx(g, 'coin'); I.more = true; }
      return false;
    }
    if (S.step === 'run') {
      if ((S.runT = (S.runT || 12) - dt) <= 0) { S.runT = 12; const x = Jobs.left(g) - Invite.wantLeft(I); if (x > 3 && !I.mercy && g.zombies.filter((z) => !z.dead).length < lv.zombies + 22) Jobs.add(g, I, open(g)[0], Math.min(6, Math.floor(x / 1.5))); }      // still nearly everybody: the way over gets harder
      if (b.n >= Math.max(1, Math.ceil(Jobs.left(g) * 0.35))) { S.step = 'hold'; S.at = I.t; S.waveT = 10; banner(g, g.phase === 1 ? 'THE BUS WILL NOT START! Hold the ring' : 'THE BUS IS STUCK! Now or never', '#ff8a3c', 4); sfx(g, 'announce'); for (const G of I.groups) { G.cd2 = 0; G.s = null; }
        if (!S.asked && I.t < 125 && Jobs.lost(g) <= Jobs.K.early) Jobs.offer(g, 'wrong'); }
      return false;
    }
    const over = Jobs.left(g) - lv.top > 0 && I.t < Invite.C.limit - (lv.crawl ? 30 : 45);      // more people left than a last stand should have: the engine takes longer and more zombies turn up
    b.why = b.zs > b.n * 0.5 ? 'zombie' : b.n ? '' : 'nobody'; if (!b.why) S.e = Math.min(1, S.e + dt / lv.need * Math.max(0.8, crew(b.n)) * (over && S.e > 0.4 ? (Jobs.left(g) > lv.top + 3 ? lv.crawl || 0.15 : 0.5) : over ? 1 : lv.crawl ? 1.3 : S.e > 0.4 ? 1.9 : 1.3));      // half as many zombies as people in the ring: the driver hides under the wheel
    S.waveT -= dt; if (S.waveT <= 0) { S.waveT = over ? 9 : 14; if (!I.mercy && (over || !(I.e < -0.3)) && g.zombies.filter((z) => !z.dead).length < lv.zombies + (over ? 28 : 22)) Jobs.add(g, I, b, lv.more + (over ? Math.min(5, Math.ceil(Jobs.left(g) - lv.top)) : 0)); if (!I.mercy) for (const G of I.groups) G.attack = Math.max(G.attack, 8); }
    if (!S.asked && S.e > 0.45 && Jobs.lost(g) <= 0.4) Jobs.offer(g, 'dean');
    if (S.e >= 1) { if (S.moved || S.dean) S.bonus = true; return true; } return false;
  }
  function yes(g, kind) {
    const S = g.scn, I = g.invite;
    if (kind === 'wrong') { Object.assign(S.bus, WRONG); S.moved = true; S.step = 'run'; for (const q of I.squads) q.spot = null; if (g.phase === 1) banner(g, 'WRONG STOP! The bus is by Gear Hall', '#ffd166', 3); return; }
    const z = Jobs.add(g, I, S.bus, 1, 'basic')[0]; z.troll = { name: 'The Dean', color: '#c6f07a' }; z.dean = true; z.body = 'dean'; z.name = 'The Dean'; dress(z); z.free = 60; S.dean = z; I.more = true; banner(g, 'THE DEAN IS JOINING IN!', '#c6f07a', 3.5); sfx(g, 'announce');
  }
  const dress = (z) => { z.hp = z.maxHp = 6; z.speed = 96; z.r = 15; };
  { const ba = becomeActive; becomeActive = (g, z) => { ba(g, z); if (z.dean) dress(z); }; }
  function hud(ctx, g) {
    const S = g.scn, b = S.bus, z = g.phase === 2, run = S.step === 'run', need = Math.max(1, Math.ceil(Jobs.left(g) * 0.35));
    if (S.step === 'nap') { const n = S.nap; panel(ctx, g, z ? (n.mine ? 'Shh. Let the driver sleep!' : 'They want to wake the driver!') : n.why === 'zombie' && n.n ? 'Zombie in the ring!' : n.me ? 'Waking the driver up' : 'Wake the bus driver up!', n.why === 'zombie' ? (z ? '#7bf0a0' : '#ff9a7a') : '#ffd166', fmtSec(Invite.C.limit - g.invite.t), n.t, '#ffd166'); return; }
    const t = run ? (z ? 'They are running for the bus!' : b.me ? 'Wait for the others: ' + b.n + ' of ' + need : 'Get to the bus!') : b.why === 'zombie' ? (z ? 'The driver is hiding. Stay in!' : 'Too many zombies at the bus!') : b.why === 'nobody' ? (z ? 'Nobody is at the bus!' : 'Get back to the bus!') : z ? 'It is starting. Get in the ring!' : 'Starting it: ' + b.n + ' holding';
    panel(ctx, g, t, run ? '#ffd166' : !!b.why === z ? '#7bf0a0' : '#ff9a7a', run ? fmtSec(Invite.C.limit - g.invite.t) : Math.floor(S.e * 100) + '%', run ? clamp(1 - dist(lead(g), b) / 2750, 0, 1) : S.e, run ? '#ffd166' : '#7bf0a0');
  }
  const lead = (g) => { let l = g.phase === 1 ? g.p : { x: LAB.x, y: LAB.y }; const b = g.scn.bus; for (const q of g.invite.squads) if (q.n && dist(q.a, b) < dist(l, b)) l = q.a; return l; };
  const labels = (g) => { const S = g.scn, b = S.bus; if (S.step === 'nap') return [{ x: S.nap.x, y: S.nap.y, r: S.nap.r, text: 'WAKE THE DRIVER', col: S.nap.why === 'zombie' ? '#ff8a6a' : '#ffd166', k: S.nap.t }, { x: b.x, y: b.y, r: b.r, text: 'THE LAST BUS', col: '#7bf0a0', k: 0 }]; const L = [{ x: b.x, y: b.y, r: b.r, text: S.step === 'run' ? 'THE LAST BUS' : 'HOLD THE BUS', col: S.step === 'hold' && b.why ? '#ff8a6a' : '#7bf0a0', k: S.step === 'hold' ? S.e : 0 }], d = S.dean; if (d && !d.dead && d.state === 'active') L.push({ x: d.x, y: d.y, r: 30, text: 'THE DEAN', col: '#c6f07a', k: 0 }); return L; };
  function draw2d(ctx, S, t, ring, g) {
    Jobs.rings2d(ctx, g, t, ring); const b = S.bus; ctx.save(); ctx.translate(b.x, b.y); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-70, -26, 148, 62); ctx.fillStyle = '#f0a21a'; rrect(ctx, -74, -30, 148, 60, 9); ctx.fill(); ctx.fillStyle = '#1d2a38'; ctx.fillRect(56, -24, 12, 48); ctx.fillStyle = '#fff3d0'; ctx.fillRect(-60, -20, 104, 40); ctx.fillStyle = '#23272e'; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('LAST BUS', -8, 0); ctx.restore();
  }
  function draw3d(W, S, t, g) {
    if (S.step === 'nap') { const n = S.nap, c = Jobs.at3(W, n.x, n.y, 0); W.zone(n.x, n.y, n.r, n.why === 'zombie' ? '#ff6a4a' : '#ffd166'); c(0, 9, 0, 62, 4, 20, '#a8703a'); c(0, 18, -11, 62, 16, 3, '#a8703a'); for (const x of [-26, 26]) c(x, 4, 0, 4, 9, 18, '#3a424e'); W.person('engineer', n.x - 6, n.y + 2, 1.57, 1, 0, 0, { arms: n.n ? 'up' : 'down', band: true, lift: 9, tilt: n.n ? 0 : 0.5 }); for (let k = 0; k < 3; k++) { const u = (t * 0.5 + k / 3) % 1; if (!n.n) W.halo('#cfe6ff', n.x + 8 + u * 16, 58 + u * 34, n.y, 6 + u * 6, 0.8 * (1 - u)); } }
    const s = S.bus, bad = S.step === 'hold' && s.why, on = S.step === 'hold' && !s.why, sh = on ? Math.sin(t * 34) * 0.8 : 0, b = Jobs.at3(W, s.x, s.y, 0, 1.15); W.zone(s.x, s.y, s.r, bad ? '#ff6a4a' : '#7bf0a0', 0.4);
    b(0, 12, 0, 150, 8, 54, '#17181d'); b(0, 36 + sh, 0, 152, 42, 56, '#f0a21a'); b(0, 61 + sh, 0, 146, 8, 52, '#ffcf6a'); b(0, 26 + sh, 0, 153, 4, 57, '#23272e'); b(76, 44 + sh, 0, 1.5, 22, 46, '#1d2a38'); for (let k = -3; k < 3; k++) for (const z of [-1, 1]) b(k * 21 + 6, 46 + sh, z * 28.3, 16, 15, 1, '#24384c'); b(60, 34 + sh, 28.4, 15, 34, 1, '#1d2a38'); b(77, 60 + sh, 0, 2, 8, 34, '#10131a'); b(78.4, 60 + sh, 0, 0.6, 3.5, 24, Math.floor(t * 2) % 2 ? '#ffb02e' : '#5a3a08', 1.8);
    for (const x of [-46, 46]) for (const z of [-26, 26]) W.put(W.P.ball, s.x + x * 1.15, 12, s.y + z * 1.15, 13, 13, 6, 0, W.col('#101014')); for (const z of [-20, 20]) b(77, 24 + sh, z, 2, 6, 8, '#fff3b0', 1.6); W.glow('#ffe2a0', s.x + 130, s.y, 80, 0.6);
    if (S.step === 'hold') for (let k = 0; k < 5; k++) { const u = (t * (on ? 1.3 : 0.4) + k / 5) % 1, r = 6 + u * 14; W.put(W.P.puff, s.x - 92 - u * 26, 14 + u * 34, s.y + 14, r, r, r, 0, W.col(on ? '#8a8f98' : '#4b5057'), 0.4 * (1 - u)); }
    const d = S.dean; if (d && !d.dead && d.state === 'active') W.glow('#a8e05a', d.x, d.y, 80, 0.8);
  }
  function story(g, I, once, radio) {
    const S = g.scn, k = S.offer && S.offer.kind;
    if (g.phase === 1) {
      if (I.t > 6 && once('a', () => radio(MOD, 'The cure is in the jar. The jar is in the bag. The bag is on Greg. Nobody look at Greg.'))) return;
      if (S.step === 'run' && once('awake', () => radio(DRIVER, 'I was not asleep. I was checking the bench. The bus is out west, by the deck.'))) return;
      if (k === 'wrong' && once('w', () => radio(DRIVER, 'Hello? I am at Gear Hall. Was that wrong? There is another bus here. It looks old.'))) return;
      if (S.moved && once('w2', () => radio(MOD, 'So THAT bus was a decoration. Everybody run to the other one!'))) return;
      if (k === 'dean' && once('d', () => radio(DEAN, 'May I join in? I brought a whistle and very bad knees.'))) return;
      if (S.dean && once('d2', () => radio(DEAN, 'Here I come! At a walk. Do not rush me.'))) return;
      if (S.answered === 'no' && once('no', () => radio(DEAN, 'Fine. I will clap from here.'))) return;
      if (S.step === 'hold' && once('hold', () => radio(DRIVER, 'It does this when it is scared. Talk to it nicely and keep them OFF me.'))) return;
      if (S.low && I.t > S.at + 15 && once('darts', () => radio(MOD, 'We are nearly out of darts. Make them count. Or throw your shoes.'))) return;
      if (S.step === 'hold' && S.bus.why === 'zombie' && once('hide', () => radio(DRIVER, 'I am under the wheel. This is a normal place to be.'))) return;
      if (S.e > 0.5 && once('half', () => radio(DRIVER, 'It coughed! That is half of a start.'))) return;
      if (S.e > 0.85 && once('near', () => radio(MOD, 'Nearly! If you are holding a sock, this is the moment for the sock.'))) return;
      if (S.step === 'run' && I.t > 110 && once('slow', () => radio(MOD, 'The bus leaves with or without us. Mostly it does not leave.'))) return;
      if (I.t > 250) once('late', () => radio(MOD, 'Last minute of the weekend! Make it silly.'));
    } else {
      if (once('za', () => radio(DEAN, 'They want to leave. With my soup. Go and say goodbye with your hands.'))) return;
      if (S.step === 'run' && once('zrun', () => radio(DEAN, 'They woke the driver! Cut them off. Politely. No, not politely.'))) return;
      if (S.moved && once('zw', () => radio(DEAN, 'Wrong bus! I parked that one there. I am a genius on Sundays.'))) return;
      if (S.dean && once('zd', () => radio(DEAN, 'I am coming in myself. Somebody hold my briefcase.'))) return;
      if (S.step === 'hold' && once('zhold', () => radio(DEAN, 'It will not start! Everybody into the ring. EVERYBODY. Yes, Doris, with the lid.'))) return;
      if (S.bus.mine && S.step === 'hold' && once('zmine', () => radio(DEAN, 'The driver is under the wheel. You did that. I am proud and a bit worried.'))) return;
      if (g.tally > 0 && once('ztag', () => radio(DEAN, 'One less for the bus. More legroom for nobody.'))) return;
      if (S.e > 0.7 && once('znear', () => radio(DEAN, 'It is coughing! Cough back!'))) return;
    }
  }
  function ending(g, o) {
    if (g.phase === 2) return o.won ? ['The bus got away', 'It rolls off with the cure on board. The Dean waves. His hand goes with it. See you next semester.'] : !o.left ? ['The campus is yours', 'Every last one of them. The Dean cancels Monday. The horde does not know what to do with itself.'] : ['The bus never left', 'The cure is soup again. The Dean hands out diplomas. They are napkins. You graduated!'];
    return o.won ? ['You made the last bus!', 'The cure, the soup, the professor and Greg are all aboard. Then the driver turns round and smiles. He is a bit green. To be continued.'] : !o.left ? ['Everyone turned', 'So close. The cure works, by the way. Nobody is left to try it. Classes start Monday.'] : ['The bus gave up', g.scn.step !== 'hold' ? 'Nobody got it going before the weekend was over. The driver walked home.' : 'It coughed one last time. You are all invited to the zombie picnic instead.'];
  }
  const summary = (g, o) => (o.won ? 'The bus left after ' : g.scn.step !== 'hold' && !g.scn.e ? 'Nobody held the bus. ' : 'The bus got ' + Math.floor(g.scn.e * 100) + '% started in ') + (o.won || g.scn.step === 'hold' || g.scn.e ? fmtSec(Math.min(o.t, Invite.C.limit)) + '. ' : '') + o.left + ' of ' + o.start + ' humans made it.' + (g.scn.bonus && g.phase === 1 ? '<br><b class="star">&#9733; ' + (g.scn.moved ? 'Found the right bus' : 'Said goodbye to the Dean') + '</b>' : '');
  function facts(side, lv, g) {
    if (side === 'humans') return { t: 'Catch the last bus', facts: [['1', 'driver to wake, 1 bus out west'], ['5', 'minutes: get there, then hold it'], [lv.zombies + '+', 'zombies. All of them, really']], sq: 'You are with Club Z13' };
    return { t: 'Miss the bus', facts: [['1', 'bus that must not leave'], [g ? fmtSec(Math.max(0, Invite.C.limit - g.invite.t)) : '5', g ? 'left of the weekend' : 'minutes left of the weekend'], [String(g ? g.humans.filter((h) => !h.dead).length : 24), 'humans with packed bags']], sq: 'You are the farewell committee' };
  }
  const api = make({
    LEVELS, day: 1, holdLoss: 6, pushAt: [45, 85], banner: 'SUNDAY NOON: catch the last bus', zstart: 'They want to leave. Say goodbye with your hands.', jobText: 'The bus got away', stars: { easy: 8, medium: 4, hard: 2 },
    place(g) { const q = freeSpot(g, LAB.x, LAB.y, 0, 50, 14); g.p.x = q.x; g.p.y = q.y; }, home: () => ({ x: STOP.x, y: STOP.y, r: 0 }), begin, open, watch, update, yes, hud, labels, draw2d, draw3d, story, ending, summary, facts,
    frac: (g) => (g.scn.step === 'hold' ? 0.4 + 0.6 * g.scn.e : 0.2), target: (g) => { const o = open(g)[0]; return g.invite.over ? null : { x: o.x, y: o.y, label: g.scn.step === 'nap' ? 'THE DRIVER' : 'THE BUS' }; },
    magnet: (g, z) => (g.scn.step === 'hold' && dist(z, g.scn.bus) < 900 ? near(g, z) : null),
    offer: { wrong: { t: 'Wrong bus stop?', s: 'The driver is by Gear Hall. Run there and hold it for a star.', y: 'Run for it', n: 'He comes to us' }, dean: { t: 'Let the Dean join in?', s: 'He is slow and very hard to stop. Win anyway for a star.', y: 'Bring him on', n: 'No, thank you' } },
    label: (g) => (g.phase === 1 ? (g.scn.step === 'nap' ? 'Wake the bus driver' : g.scn.step === 'run' ? 'Get to the last bus' : 'Hold the bus until it starts') : 'Stop the bus!  Tagged ' + g.tally), orders: (g, c) => (c ? 'into the ring - CHARGE!' : 'the bus must not leave. Go in together'),
    skipText: 'To the bus', skip(g) { const S = g.scn; if (S.step === 'nap') { S.nap.t = 1; return S.nap; } if (S.step === 'hold') S.e = Math.min(0.97, S.e + 0.3); return S.bus; }, ask(g) { Jobs.offer(g, g.scn.e > 0.2 || g.scn.step !== 'hold' ? 'dean' : 'wrong'); },
  });
  // a place in the ring, not the bus itself (it is solid enough to stand against)
  function near(g, z) { const b = g.scn.bus; if (z.ba === undefined) z.ba = rand(0, 6.283); return { x: b.x + Math.cos(z.ba) * 105, y: b.y + Math.sin(z.ba) * 105 }; }
  return api;
})();
Invite.missions.final = Final;

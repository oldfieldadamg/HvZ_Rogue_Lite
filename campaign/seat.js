'use strict';
// Test mission: save a seat. The end of mission 5 with one question added: the bus starts, two squads are still on their way, and YOU
// decide when it drives off. Everybody in the ring is on board. Everybody else is not. Built on top of final.js, which stays as it is.
const Seat = (() => {
  const { dist, live, count, panel, left } = Jobs, MOD = 'Head mod', DEAN = 'The Dean', DRIVER = 'Bus driver', LAB = { x: 2960, y: 1572, r: 165 }, DOOR = { dx: 128, dy: 0, r: 40, sec: 1.6 }, WAIT = 55;
  const LEVELS = {
    easy: { zombies: 15, shields: 2, saved: 1, plan: 13, top: 16, you: 100, floor: 0.45, cool: 2.1, need: 74, wake: 9, more: 1, go: 0.93, crawl: 0.5 },
    medium: { zombies: 17, shields: 3, plan: 10, top: 11, you: 150, floor: 0.38, cool: 2.3, need: 78, wake: 9, more: 2, go: 0.93, crawl: 0.5 },
    hard: { zombies: 21, shields: 4, plan: 7, top: 7, you: 200, floor: 0.2, cool: 2.45, need: 74, wake: 9, more: 2, go: 0.93, crawl: 0.5, breakAt: [230, 380] },
  };
  const isLate = (q) => q.i > 2, late = (g) => g.invite.squads.filter(isLate), ppl = (g, f) => g.humans.filter((h) => live(h) && f(h)), inBus = (g, e) => dist(e, g.scn.bus) < g.scn.bus.r + (e.sq && !e.late ? 150 : 30);      // the ones who held the ring jump on from a bit further away
  const coming = (g) => ppl(g, (h) => h.late && !inBus(g, h)).length, door = (S) => ({ x: S.bus.x + DOOR.dx, y: S.bus.y + DOOR.dy, r: DOOR.r });
  function begin(g, I, home) {
    const S = Final.begin(g, I, home), past = Twists.past('float'); S.step = 'hold'; S.at = 0; S.waveT = 16; S.bases = [Object.assign({}, LAB)]; S.go = api.lv.go - (past === 'humans' ? 0.12 : 0); S.extra = past === 'zombies' ? 2 : 0; return S;
  }
  function settle(g, I) {      // the two late squads start out at the lab, a long way east
    const S = g.scn; S.set = true; for (const q of late(g)) { const a = freeSpot(g, LAB.x, LAB.y, 0, 60, 14); q.a.x = a.x; q.a.y = a.y; q.trail = []; for (const h of g.humans) if (h.sq === q) { const w = freeSpot(g, LAB.x, LAB.y, 0, 90, 12); h.x = w.x; h.y = w.y; h.late = true; } }
    if (S.extra) Jobs.add(g, I, S.bus, S.extra, 'shield');
  }
  function update(g, I, dt) {
    const S = g.scn, b = S.bus, p = g.p; if (!S.set) settle(g, I);
    if (!S.out && S.e >= S.go) { S.out = true; S.bases = []; const L = late(g).filter((q) => q.n), n = ppl(g, (h) => h.late).length; if (n) banner(g, g.phase === 1 ? n + ' MORE ARE ON THEIR WAY!' : n + ' MORE HUMANS ARE COMING FROM THE EAST', '#9bd1ff', 3); sfx(g, 'announce'); for (const q of L) { q.wait = 0; q.spot = null; } }
    if (S.out) for (const q of late(g)) if (q.n && !(q.back > 0) && dist(q.a, b) > 120 && !Invite.nearZ(g, q.a.x, q.a.y, 170)) { const m = ppl(g, (h) => h.sq === q), d = m.length ? Math.max(...m.map((h) => dist(h, q.a))) : 0; if (d < 190) { const u = steerDir(g, q.a, { x: b.x, y: b.y, spot: 1 }); q.a.x += u.x * 48 * dt; q.a.y += u.y * 48 * dt; resolve(g, q.a); } }      // they are in a hurry
    if (!S.ready) { const r = Final.update(g, I, dt); if (r !== true) { if (b.why === 'zombie' && S.e < 1) S.e += dt / api.lv.need * (S.out ? 1 : 0.3); return r; } S.ready = true; S.readyT = 0; S.doorT = 0; banner(g, g.phase === 1 ? 'IT STARTED! Wait for the others, or go?' : 'THE BUS IS RUNNING! Last chance', '#7bf0a0', 3.5); sfx(g, 'evolve'); }
    // the engine runs. Now it is your call
    S.t += dt; S.readyT += dt; S.e = 1; count(g, b); b.why = ''; Jobs.shove(g, b.x, b.y, 88, 34); S.waveT -= dt; if (S.waveT <= 0) { S.waveT = 11; if (!I.mercy && g.zombies.filter((z) => !z.dead).length < api.lv.zombies + 24) Jobs.add(g, I, b, api.lv.more + 1); for (const G of I.groups) G.attack = Math.max(G.attack, 7); }
    for (const h of g.humans) if (live(h) && !(h.sq && h.sq.me && g.phase === 1)) { const e = dist(h, b); if (e > 125 && e < 420) { const u = steerDir(g, h, { x: b.x, y: b.y, spot: 1 }); h.x += u.x * 40 * dt; h.y += u.y * 40 * dt; resolve(g, h); } }      // everybody closes in on the doors
    const d = door(S), me = g.phase === 1 && dist(p, d) < d.r; S.doorT = me ? S.doorT + dt : Math.max(0, S.doorT - dt * 2); const all = !coming(g);
    const empty = !ppl(g, (h) => inBus(g, h)).length && !(g.phase === 1 && inBus(g, p));      // it never leaves without a single passenger
    S.fullT = empty ? 0 : (S.fullT || 0) + dt; if (S.doorT < DOOR.sec && (S.fullT < 5 || (S.readyT < WAIT && !(g.phase === 2 && (all || S.readyT > 42))))) return false;
    // off it goes: who is in the ring is on board
    S.gone = true; S.missed = ppl(g, (h) => !inBus(g, h)).length; if (g.phase === 1 && !inBus(g, p)) S.leftYou = true; for (const h of g.humans) if (!h.dead && !inBus(g, h)) h.dead = true; S.aboard = left(g); S.got = S.aboard; if (!S.missed && ppl(g, (h) => h.late).length > 0) S.allIn = true; if (S.dean) S.bonus = true; sfx(g, 'evolve'); return S.leftYou ? 'lost' : true;
  }
  function goal(g, I, q, dt) { const S = g.scn; if (!isLate(q) && !S.ready) return Final.goal(g, I, q, dt); q.near = S.out ? 24 : 70; if (!S.out) return LAB; const a = q.i * 2.2; return { x: S.bus.x + Math.cos(a) * 100, y: S.bus.y + Math.sin(a) * 100 }; }
  function target(g) { const S = g.scn; if (g.invite.over) return null; if (S.ready && g.phase === 1 && (!coming(g) || S.readyT > 26)) { const d = door(S); return { x: d.x, y: d.y, label: 'DRIVE OFF' }; } return { x: S.bus.x, y: S.bus.y, label: 'THE BUS' }; }
  function hud(ctx, g) {
    const S = g.scn, z = g.phase === 2; if (!S.ready) return Final.hud(ctx, g); const n = coming(g), on = ppl(g, (h) => inBus(g, h)).length + (z ? 0 : inBus(g, g.p) ? 1 : 0), left = Math.max(0, Math.ceil(WAIT - S.readyT));
    panel(ctx, g, z ? 'It leaves soon. Get in there!' : !inBus(g, g.p) ? 'You are not on the bus!' : n ? n + ' still coming. Wait or go?' : 'Everybody is here. Drive off!', !z && !inBus(g, g.p) ? '#ff9a7a' : n ? '#ffd166' : '#7bf0a0', on + ' aboard', left / WAIT, '#ffd166');
  }
  function labels(g) {
    const S = g.scn, L = Final.labels(g); if (S.ready) { L[0].text = 'THE LAST BUS'; L[0].col = '#7bf0a0'; L[0].k = 0; if (g.phase === 1) { const d = door(S); L.push({ x: d.x, y: d.y, r: d.r, text: 'DRIVE OFF', col: '#ffd166', k: S.doorT / DOOR.sec }); } }
    for (const q of late(g)) if (q.n && dist(q.a, S.bus) > S.bus.r) L.push({ x: q.a.x, y: q.a.y, r: 40, text: S.out ? q.n + ' ON THE WAY' : 'LATE: ' + q.n, col: '#9bd1ff', k: 0 }); return L;
  }
  function draw3d(W, S, t, g) { Final.draw3d(W, S, t, g); if (!S.out) W.zone(LAB.x, LAB.y, LAB.r, '#9bd1ff'); if (S.ready && g.phase === 1) { const d = door(S); W.zone(d.x, d.y, d.r, '#ffd166'); W.halo('#ffd166', d.x, 40 + Math.sin(t * 4) * 3, d.y, 26, 0.6); } if (S.ready) W.glow('#fff3b0', S.bus.x + 170, S.bus.y, 150, 0.8); }
  function story(g, I, once, radio) {
    const S = g.scn, L = late(g).filter((q) => q.n), who = L.length ? L[0].name : 'The others';
    if (g.phase === 1) {
      if (I.t > 6 && once('a', () => radio(DRIVER, 'It is thinking about starting. Keep them off me while it thinks.'))) return;
      if (S.offer && once('offer', () => radio(DEAN, 'One ticket, please. I am a senior. I have been a senior since Friday.'))) return;
      if (S.dean && once('d', () => radio(DRIVER, 'He has a valid ticket. I have to let him try. It is the law.'))) return;
      if (S.answered === 'no' && once('no', () => radio(DEAN, 'No? Then I would like to speak to the manager. I AM the manager.'))) return;
      if (S.out && !S.ready && once('out', () => radio(who, 'We are coming! Save us a seat! Two seats! Ten!'))) return;
      if (S.ready && coming(g) && once('ready', () => radio(DRIVER, 'It runs! Stand at the front when you want to go. I am not telling you when. I just drive.'))) return;
      if (S.ready && S.readyT > 18 && coming(g) && once('wait', () => radio(who, 'We can SEE you! Do NOT touch that horn!'))) return;
      if (S.ready && S.readyT > 32 && once('last', () => radio(DRIVER, 'I have to leave soon. I left the oven on. In March.'))) return;
      if (S.ready && !coming(g) && once('all', () => radio(MOD, 'That is everybody. Front of the bus. Go, go!'))) return;
    } else {
      if (once('za', () => radio(DEAN, 'They have a bus and no manners. Get in the ring before it starts.'))) return;
      if (S.out && !S.ready && once('zout', () => radio(DEAN, 'More of them are walking over from the east. Slowly. In a line. Like a buffet.'))) return;
      if (S.ready && once('zready', () => radio(DEAN, 'It is running! They are waiting for their friends. How sweet. Bite the friends.'))) return;
      if (S.dean && once('zd', () => radio(DEAN, 'I have a ticket. I am going in through the front like a gentleman.'))) return;
      if (g.tally > 0 && once('ztag', () => radio(DEAN, 'That is one free seat. You are welcome, humans.'))) return;
    }
  }
  function ending(g, o) {
    const S = g.scn, n = S.aboard || 0; if (g.phase === 2) return S.gone ? n < 8 ? ['The bus was nearly empty', n + (n === 1 ? ' human' : ' humans') + ' got away. The Dean waves with somebody else\'s hand.'] : ['The bus got away', n + ' humans on board, singing. The Dean hates singing.'] : !o.left ? ['Nobody needed a seat', 'Lots of room on that bus now. The horde is sitting in it. It still does not go anywhere.'] : ['The bus stayed', 'It coughed, they cried, you clapped.'];
    if (S.leftYou) return ['You missed your own bus', 'You stood right next to it. The driver waved. He thought you were waving.']; if (!S.gone) return !o.left ? ['Everyone turned', 'The bus started, in the end. Nobody was there to hear it.'] : ['It never started', 'Seats: 40. Wheels: 4. Engine: no.'];
    return S.allIn ? ['Everybody got a seat!', 'All of you. Greg has two. The driver is crying, or that is the soup.'] : S.missed ? ['You drove off', S.missed + (S.missed === 1 ? ' person is' : ' people are') + ' still standing at the stop. They took a photo of you leaving. It is a good photo.'] : ['The bus is rolling', 'Everybody who could still walk is on it. Nobody talks for a while. Then somebody asks if there is a toilet.'];
  }
  const summary = (g, o) => { const S = g.scn; return S.gone ? '<b>' + S.aboard + '</b> on board' + (S.missed ? ', ' + S.missed + ' left behind' : '') + ' after ' + fmtSec(Math.min(o.t, Invite.C.limit)) + '.' + (S.bonus && g.phase === 1 ? '<br><b class="star">&#9733; Kept the Dean off the bus</b>' : '') : 'The bus got ' + Math.floor(S.e * 100) + '% started. ' + o.left + ' of ' + o.start + ' humans made it.'; };
  function facts(side, lv, g) {
    if (side === 'humans') return { t: 'Save a seat', facts: [['1', 'bus to hold until it starts'], ['10', 'friends still on their way'], ['1', 'question: wait for them, or go?']], sq: 'You are with Club Z13' };
    return { t: 'Empty seats', facts: [['1', 'bus that is about to start'], ['10', 'humans walking right past you'], [String(g ? g.humans.filter((h) => !h.dead).length : 24), 'seats to keep empty']], sq: 'You are at the bus stop' };
  }
  const api = Object.assign({}, Final, {
    LEVELS, holdLoss: 7, pushAt: [35, 80], banner: 'TEST MISSION: hold the bus, save a seat', zstart: 'Into the ring, all of you. More of them are coming from the east.', jobText: 'You left on the bus', stars: { easy: 9, medium: 6, hard: 4 },
    place(g) { const q = freeSpot(g, Final.home().x, Final.home().y, 90, 130, 14); g.p.x = q.x; g.p.y = q.y; }, begin, update, goal, target, hud, labels, draw3d, story, ending, summary, facts, frac: (g) => clamp(g.scn.e * 0.8 + (g.scn.ready ? 0.2 : 0), 0, 1),
    offer: { dean: { t: 'The Dean has a ticket', s: 'Let him try to board? He is slow and hard to stop. Leave anyway for a star.', y: 'Ticket, please', n: 'Bus is full' } },
    label: (g) => (g.phase === 1 ? (g.scn.ready ? 'Wait, or drive off?' : 'Hold the bus until it starts') : 'Empty that bus!  Tagged ' + g.tally), orders: (g, c) => (c ? 'into the ring - CHARGE!' : g.scn.out ? 'stop the late ones, or get in the ring' : 'get in the ring together'),
    skipText: 'Start the bus', skip(g) { const S = g.scn; S.e = Math.min(0.97, S.e + 0.3); return S.bus; }, ask(g) { if (!g.scn.ready) Jobs.offer(g, 'dean'); },
  });
  Object.defineProperty(api, 'lv', { get: () => Final.lv, set: (v) => { Final.lv = v; }, enumerable: true, configurable: true });      // final.js reads its own numbers: lend it ours
  api.lv = LEVELS.medium;
  return Twists.wrap(api, { id: 'seat' });
})();
Final.lv = Final.LEVELS.medium;
Invite.missions.seat = Seat;

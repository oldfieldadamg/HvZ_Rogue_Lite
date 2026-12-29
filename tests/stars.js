// Stars and cards of the campaign: node tests/stars.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); };
const [SI, SN] = (process.env.SHARD || '0/1').split('/').map(Number); let partN = 0;
const safe = (name, fn) => { if (partN++ % SN !== SI) return; try { fn(); } catch (e) { check(name + ' (no exception)', false, e.stack.split('\n').slice(0, 4).join(' | ')); } };
const V25 = read('tests/v25.js'), cut = (a, b) => { const i = V25.indexOf(a), j = V25.indexOf(b, i); if (i < 0 || j < 0) throw new Error('v25.js changed: ' + a); return V25.slice(i, j); };
const { world } = new Function('read', 'vm', 'globalThis', cut('const FILES = ', 'const cover = ') + cut('  const world = () => {', '\n  };\n') + '\n  };\nreturn { app, world };')(read, vm, globalThis);
const camp = () => { const W = world(); for (const f of ['campus-data', 'campus', 'names', 'mod', 'escort', 'jobs', 'night', 'power', 'rescue', 'final', 'stars']) W.run(read('campaign/' + f + '.js').replace(/^'use strict';/, '')); W.K = W.run('Weekend'); W.K.reset(); return W; };
const start = (W, m, side) => { W.run("Invite.mission = '" + m + "'"); const r = W.run('defaultRun()'); r.stage = 'campus'; const g = W.run('newGame')(r); W.run('Invite').setup(g); g.mode = 'playing'; if (side === 'zombies') { W.run('becomeZombie')(g, false); g.p.needBase = false; g.p.invuln = 0; g.invite.move = 'lunge'; } W.K.apply(g, side || 'humans'); return g; };
const still = { mx: 0, my: 0, firing: false, aim: null, aimDown: false, special: false, sprint: false };
const over = (o) => Object.assign({ won: true, left: 20, start: 25, got: 15, t: 200 }, o);
// finish a mission and take the cards you ask for, if they are on the table (they are put there)
const play = (W, m, o, take, phase, tally) => { W.run("Invite.mission = '" + m + "'"); const g = { phase: phase || 1, tally: tally || 0, scn: {}, invite: { ms: W.run('Invite').missions[m] || null, start: 25 } }, r = W.K.finish(g, over(o), 'medium'), e = W.K.entry(r.n); for (const id of take || []) { if (!e.hand.includes(id)) e.hand[0] = id; if (!W.K.pick(r.n, id, 'medium')) throw new Error('could not take ' + id); } return Object.assign({ e }, r); };

safe('the weekend goes in order', () => {
  const W = camp(), K = W.K, M = ['night', 'supply', 'escort', 'power', 'rescue', 'final'], seen = [K.next()]; let r = null;
  for (const m of M) { r = play(W, m, {}, []); if (m !== 'final') while (K.entry(r.n).owe) K.pick(r.n, K.entry(r.n).hand[0], 'medium'); seen.push(K.next()); }
  check('one mission after the other, then the weekend is over', JSON.stringify(seen) === '[0,1,2,3,4,5,null]' && K.complete(), JSON.stringify(seen));
  check('no cards after the last mission, only the total', r.last && r.e.owe === 0 && !r.e.hand.length && r.e.stars === 3 && K.total() === 15 && K.most === 15 && K.owed() === null);
  const o = JSON.parse(W.run('localStorage').getItem('hvz-campaign-v1')); o.done[5].owe = 3; o.done[5].hand = ['shoes']; W.run('localStorage').setItem('hvz-campaign-v1', JSON.stringify(o)); K.reload(); check('cards an older version still owed for it are gone too', K.owed() === null && !K.entry(5).hand.length);
  K.reset(); play(W, 'rescue', {}, []); r = play(W, 'final', {}, [], 2, 6); check('turning in the last mission deals nothing either', r.free === 0 && r.e.owe === 0); K.reset(); check('a new weekend starts on Friday', K.next() === 0 && !K.complete());
});

safe('stars', () => {
  const W = camp(), K = W.K, g = (phase, tally, scn, ms) => ({ phase, tally, scn: scn || {}, invite: { ms: ms || null, start: 25 } }), n = (l) => l.filter((s) => s.ok).length; W.run("Invite.mission = 'supply'");
  check('mission 1: three stars for 12 crates, 15 people and staying human', n(K.rate(g(1, 0), over({ won: false, got: 12, left: 15 }), 'medium')) === 3);
  check('one short of each line is one star', n(K.rate(g(1, 0), over({ won: false, got: 11, left: 14 }), 'medium')) === 1);
  check('the people line moves with the difficulty', n(K.rate(g(1, 0), over({ left: 11 }), 'hard')) === 3 && n(K.rate(g(1, 0), over({ left: 17 }), 'easy')) === 2);
  check('a zombie: 2 tags, 5 tags, fewer people than the line', n(K.rate(g(2, 1), over({ left: 15 }), 'medium')) === 0 && n(K.rate(g(2, 2), over({ left: 15 }), 'medium')) === 1 && n(K.rate(g(2, 5), over({ left: 14 }), 'medium')) === 3);
  W.run("Invite.mission = 'escort'"); const E = W.run('Escort');
  check('mission 2: the cart is the job', n(K.rate(g(1, 0, {}, E), over({ won: false, left: 11 }), 'medium')) === 2);
  check('the scenic route replaces one missed star, never a fourth', n(K.rate(g(1, 0, { scenic: true }, E), over({ left: 3 }), 'medium')) === 3 && K.rate(g(1, 0, { scenic: true }, E), over({}), 'medium').length === 3);
});
safe('cards', () => {
  const W = camp(), K = W.K; let r = play(W, 'supply', {}); check('three stars, three cards, five to choose from', r.e.owe === 3 && r.e.hand.length === 5 && new Set(r.e.hand).size === 5);
  check('Extendos are not offered with the one-dart Jolt', !K.pool(1, 'medium').some((c) => c.id === 'ext')); check('Easy never offers armor or an antidote', !K.pool(1, 'easy').some((c) => c.save));
  check('you can not take a card that is not on the table', !K.pick(1, 'noodle', 'medium') && r.e.owe === 3);
  r = play(W, 'supply', {}, ['blaster', 'armor', 'shoes']); check('armor or an antidote, not both', r.e.owe === 0 && !K.pool(1, 'medium').some((c) => c.save) && K.pool(1, 'medium').some((c) => c.id === 'ext'));
  check('the cards count from the next mission on', !Object.keys(K.gear(1)).length && K.gear(2).blaster === 1 && K.gear(2).armor === 1);
  play(W, 'escort', { left: 12 }, ['blaster', 'ext', 'bcar']); check('they last all weekend, armor for one mission', K.gear(3).blaster === 2 && K.gear(3).shoes === 1 && !K.gear(3).armor); check('two is the most of a kind', !K.pool(2, 'medium').some((c) => c.id === 'blaster'));
  play(W, 'supply', { won: false, got: 3, left: 4 }, ['drills']); check('playing a mission again (Test menu) replaces its cards', K.gear(2).drills === 1 && !K.gear(2).blaster && Object.keys(K.gear(2)).length === 1);
  const s = JSON.stringify(K.gear(3)); K.reload(); check('it is all there after closing the page', JSON.stringify(K.gear(3)) === s, s);
  K.reset(); play(W, 'supply', {}); K.reload(); check('cards still on the table are remembered', K.owed() === 1 && K.entry(1).hand.length === 5);
  W.run("localStorage.setItem('hvz-campaign-v1', '{\"v\":1,\"done\":{\"1\":{\"side\":\"x\"},\"9\":{},\"2\":{\"side\":\"humans\",\"stars\":99,\"owe\":99,\"hand\":[\"nope\"],\"picks\":7}}}')"); K.reload(); check('a damaged save does no harm', K.entry(1) === null && K.entry(2).stars === 3 && !K.entry(2).picks.length);
});
safe('sides', () => {
  const W = camp(), K = W.K; play(W, 'supply', {}, ['shoes', 'bcar', 'breath']); let r = play(W, 'escort', { left: 15 }, ['quick'], 2, 1);
  check('tagged: no stars, but one free zombie card', r.free === 1 && r.e.stars === 0 && r.e.owe === 0); check('a zombie for the rest of the weekend, human cards gone', K.side(3) === 'zombies' && K.side(5) === 'zombies' && JSON.stringify(K.gear(3)) === '{"quick":1}'); check('but still human in mission 2', K.side(2) === 'humans');
  check('the lid needs the noodle first', !K.pool(2, 'medium').some((c) => c.id === 'lid')); play(W, 'power', { left: 5 }, ['noodle', 'lid', 'bub'], 2, 6); check('and comes after it, with no second free card', K.gear(4).noodle && K.gear(4).lid && K.gear(4).bub && K.gear(4).quick && K.entry(3).owe === 0); check('Friend of Bub is for one mission', K.gear(4).bub === 1 && (play(W, 'rescue', { left: 20 }, [], 2, 0), !K.gear(5).bub));
  K.reset(); r = play(W, 'night', { won: false, left: 0 }, [], 2, 3); check('Friday: no stars, one free human card, everybody human on Saturday', r.list.length === 0 && r.e.side === 'humans' && r.e.owe === 1 && K.side(1) === 'humans' && K.CARDS.humans.some((c) => c.id === r.e.hand[0]));
});
safe('effects', () => {
  const W = camp(), K = W.K, C = W.run('CONFIG'), up = W.run('updateGame'); let g = start(W, 'supply'); const w0 = g.mods.speed, st0 = g.p.stam;
  check('no cards: the Jolt and the normal pace', g.p.blaster === 0 && g.p.ammo === 1 && w0 === 1 && !g.p.armor);
  g.xp = 1e6; W.run('addXp')(g, 5); W.run('reward')(g, Object.assign({}, g.zombies[0], { type: 'basic' }), true); check('no level-ups, no gems, no gold star gifts', g.mode === 'playing' && g.level === 1 && !g.gems.length && g.spDropT > 1e8);
  play(W, 'supply', {}, ['blaster', 'shoes', 'breath']); play(W, 'escort', {}, ['blaster', 'ext', 'antidote']); g = start(W, 'supply'); check('replaying mission 1 is played without its own cards', g.p.blaster === 0);
  W.run("Invite.mission = 'power'"); const none = W.run('Invite').missions.power; if (none) delete W.run('Invite').missions.power; g = start(W, 'power');
  check('Stryfe with Extendos: 18 darts', g.p.blaster === 2 && g.p.ammo === 18, g.p.ammo); check('6% faster, 25% more sprint, an antidote', Math.abs(g.mods.speed - 1.06) < 1e-9 && Math.abs(g.p.stam / st0 - 1.25) < 1e-9 && g.p.antidote && !g.p.armor);
  W.run('syncAllyGuns')(g); check('nobody else gets your blaster', g.humans.every((h) => !h.baseGun || h.gun === h.baseGun) && g.humans.some((h) => h.gun === 'jolt'), g.humans.map((h) => h.gun).filter((k) => k === 'jolt').length);
  for (let i = 0; i < 300; i++) { g.p.invuln = 5; up(g, 1 / 60, still); } check('the mission runs with cards', g.t > 4 && g.mode === 'playing');
});
safe('drills', () => {
  const W = world(); for (const f of ['campus-data', 'campus', 'names', 'mod', 'escort']) W.run(read('campaign/' + f + '.js').replace(/^'use strict';/, '')); W.run('updateHumans = (g) => { for (const h of g.humans) h.shootT = h.fires ? 2 : h.shootT; }'); W.run(read('campaign/stars.js').replace(/^'use strict';/, ''));
  const mine = { sq: { me: true }, shootT: 0, fires: true }, idle = { sq: { me: true }, shootT: 1 }, other = { sq: { me: false }, shootT: 0, fires: true }, g = { invite: {}, phase: 1, cards: { drills: 2 }, humans: [mine, idle, other] }; W.run('updateHumans')(g, 1 / 60);
  check('squad drills shorten the wait between shots, for your squad only', Math.abs(mine.shootT - 1.62) < 1e-9 && idle.shootT === 1 && other.shootT === 2);
});
safe('zombie effects', () => {
  const W = camp(), K = W.K, C = W.run('CONFIG'), I = W.run('Invite'), up = W.run('updateZombiePlayer'); let g = start(W, 'supply', 'zombies'); const base = { sec: I.MOVES.lunge.sec, cd: I.MOVES.lunge.cd, r: C.player.zombieReach };
  const own = (o) => { K.reset(); const ids = []; for (const k in o) for (let i = 0; i < o[k]; i++) ids.push(k); W.run('localStorage').setItem('hvz-campaign-v1', JSON.stringify({ v: 1, done: { 1: { side: 'zombies', stars: 3, owe: 0, hand: [], picks: ids } } })); K.reload(); g = start(W, 'escort', 'zombies'); };
  own({ arms: 2, quick: 1, noodle: 1, lid: 1, bub: 1 }); check('longer trick, sooner back, longer reach', Math.abs(I.MOVES.lunge.sec / base.sec - 1.3) < 1e-9 && Math.abs(I.MOVES.lunge.cd / base.cd - 0.85) < 1e-9 && C.player.zombieReach > base.r);
  const dart = (from) => { g.humans.length = 0; g.zombies.length = 0; g.p.dx = 1; g.p.dy = 0; g.p.invuln = 0; g.p.needBase = false; g.bullets = [{ x: g.p.x + from * 8, y: g.p.y, vx: -from * 60, vy: 0, life: 1, dmg: 1, pierce: 0, owner: 'h', hit: [], color: '#fff' }]; W.run('updateBullets')(g, 1 / 60); };
  dart(1); check('the lid stops a dart from the front', !g.p.needBase && g.p.bub === true); dart(-1); check('Friend of Bub takes the first dart from behind', !g.p.needBase && g.p.bub === false); dart(-1); check('the second one counts', g.p.needBase === true);
  own({ both: 1 }); g.humans.forEach((h) => { h.x = 50; h.y = 50; }); const go = (o, n) => { for (let i = 0; i < n; i++) up(g, 1 / 60, Object.assign({}, still, { mx: 1 }, o)); };
  go({ special: true }, 1); check('both tricks: the button lunges', g.invite.move === 'lunge' && g.p.mvT > 0); go({}, 30); go({ sprint: true }, 1); check('and sprinting still sprints while the lunge recovers', g.invite.move === 'sprint' && g.p.mvT > 0); go({}, 150); go({ special: true }, 1); check('each has its own clock', g.invite.move === 'lunge' && !(g.p.mvT > 0) && g.p.mvCd > 0.5, g.p.mvCd.toFixed(1));
  own({}); check('without cards everything is back to normal', I.MOVES.lunge.sec === base.sec && I.MOVES.lunge.cd === base.cd && C.player.zombieReach === base.r && !g.p.lid && !g.p.noodle);
});
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);

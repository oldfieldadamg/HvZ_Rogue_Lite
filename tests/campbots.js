// Robot players for the campaign missions: node tests/campbots.js <mission> <level> <games> [human|zombie|hang] [yes|no] [live] [ace]   (ace = a player who is never tagged, in squads that shoot faster; not part of all.js)
// The robot sprints now and then, can be tagged, and goes where the arrow points. Prints one line a game and the averages.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const V25 = read('tests/v25.js'), cut = (a, b) => { const i = V25.indexOf(a), j = V25.indexOf(b, i); return V25.slice(i, j); };
const { world } = new Function('read', 'vm', 'globalThis', cut('const FILES = ', 'const cover = ') + cut('  const world = () => {', '\n  };\n') + '\n  };\nreturn { app, world };')(read, vm, globalThis);
const [M, LV, N, WHO] = [process.argv[2] || 'power', process.argv[3] || 'medium', +process.argv[4] || 4, process.argv[5] || 'human'], sum = { won: 0, left: 0, t: 0, tagged: 0, tally: 0 }, extra = process.argv[6];
const SEED = Math.floor(Math.random() * 400);      // the world rolls the same dice every time: start each game somewhere else in the row
for (let n = 0; n < N; n++) {
  const W = world(); for (let k = 0; k < SEED + n * 37; k++) W.run('Math.random()'); for (const f of ['campus-data', 'campus', 'names', 'mod', 'escort', 'jobs', 'night', 'power', 'rescue', 'final', 'twists', 'float', 'kevin', 'raid', 'deer', 'seat'].filter((f) => fs.existsSync(path.join(__dirname, '..', 'campaign', f + '.js')))) W.run(read('campaign/' + f + '.js').replace(/^'use strict';/, ''));
  const I0 = W.run('Invite'), C = W.run('CONFIG'), ms = I0.missions[M] || null, lv = (ms ? ms.LEVELS : { easy: { zombies: 17, saved: 1, plan: 21, you: 140 }, medium: { zombies: 20, plan: 17, you: 200 }, hard: { zombies: 24, breakAt: [230, 380], plan: 13, you: 240 } })[LV]; I0.mission = M; if (ms) ms.lv = lv;      // supply: the numbers in start.js
  Object.assign(I0.RULES, { tags: true, levels: true, live: process.argv[7] === 'live' }); I0.troll = 1 + Math.floor(Math.random() * 4);
  Object.assign(I0.C, { plan: lv.plan, you: lv.you, zombies: lv.zombies, floor: lv.floor === undefined ? 0.7 : lv.floor }); if (lv.breakAt) I0.C.breakAt = lv.breakAt; C.zombies.count = lv.zombies;
  const r = W.run('defaultRun()'); r.stage = 'campus'; const g = W.run('newGame')(r); W.run('levelUp = () => {}'); I0.setup(g); const ace = process.argv[8] === 'ace'; if (ace) C.humans.shootCooldown *= 0.75; g.mode = 'playing'; if (lv.saved) g.p.armor = true;
  const up = W.run('updateGame'), steer = W.run('steerDir'), target = W.run('scnTarget'); let tag = null, off = 0;
  if (WHO === 'zombie') { const z = g.zombies[0]; g.p.x = z.x; g.p.y = z.y; W.run('becomeZombie')(g, false); g.p.needBase = false; g.invite.move = 'lunge'; }
  for (let i = 0; i < 330 * 30 && !g.invite.over; i++) {
    const p = g.p; if (ace) p.invuln = 5; let to = target(g) || p; if (g.scn.offer) ms.answer(g, extra === 'yes');
    if (g.phase === 2) { if (tag === null && WHO !== 'zombie') tag = g.invite.t; let b = null, bd = 420; for (const h of g.humans) if (!h.dead && h.state === 'active') { const d = Math.hypot(h.x - p.x, h.y - p.y); if (d < bd) { bd = d; b = h; } } if (p.needBase) to = g.base; else if (b) to = b; }
    else { let zx = 0, zy = 0, c = 0; for (const z of g.zombies) if (z.state === 'active' && Math.hypot(z.x - p.x, z.y - p.y) < 120) { zx += z.x; zy += z.y; c++; } if (c) to = { x: p.x * 2 - zx / c, y: p.y * 2 - zy / c }; else if (WHO === 'hang') { to = p; } }
    const d = Math.hypot(to.x - p.x, to.y - p.y), s = d < (g.phase === 1 ? 60 : 8) ? { x: 0, y: 0 } : steer(g, p, { x: Math.max(30, Math.min(3170, to.x)), y: Math.max(30, Math.min(1970, to.y)), spot: 1 });
    up(g, 1 / 30, { mx: s.x, my: s.y, firing: true, aim: null, aimDown: false, special: g.phase === 2 && d < 170, sock: Math.random() < 0.01, reload: false, sprint: g.phase === 1 && (d < 200 || Math.random() < 0.5) });
    if (g.sfx) g.sfx.length = 0; g.fx.length = 0; if (g.mode !== 'playing') g.mode = 'playing'; if (![p.x, p.y].every(Number.isFinite)) throw new Error('NaN');
  }
  const o = g.invite.over || { won: 'none', left: -1, t: g.invite.t }; sum.won += o.won === true ? 1 : 0; sum.left += o.left; sum.t += o.t; if (tag !== null) sum.tagged++; sum.tally += g.tally;
  console.log(M, LV, 'won', o.won, 'left', o.left + '/' + o.start, 't', Math.round(o.t), 'tagged', tag === null ? '-' : Math.round(tag), 'tally', g.tally, 'zeds', g.zombies.filter((z) => !z.dead).length, JSON.stringify({ stat: g.invite.stat && Object.keys(g.invite.stat).map((k) => k + Math.round(g.invite.stat[k])).join(' '), s: g.scn.R && +(g.scn.s / g.scn.R.len).toFixed(2), naps: g.scn.tw && g.scn.tw.napN, nem: g.scn.tw && g.scn.tw.made, beat: g.scn.tw && g.scn.tw.beat, got: g.scn.got, li: g.scn.li, e: g.scn.e && +g.scn.e.toFixed(2), at: g.scn.at && Math.round(g.scn.at), gens: g.scn.gens && g.scn.gens.map((q) => +q.t.toFixed(2)), seat: g.scn.set && [g.scn.aboard, g.scn.missed, Math.round(g.scn.readyT || 0), !!g.scn.allIn], deer: g.scn.deer && [Math.round(g.scn.deer[0].x), Math.round(g.scn.deer[0].y), +g.scn.deer[0].h.toFixed(1), +g.scn.deer[0].z.toFixed(1), g.scn.hops], horde: g.scn.horde, trays: g.scn.trays && g.scn.trays.map((k) => k.state).join(), gate: g.scn.gate && Math.round(g.scn.gate.at || 0), ret: g.scn.returned, sites: g.scn.sites && g.scn.sites.map((k) => k.state), asked: g.scn.asked, ans: g.scn.answered, bonus: g.scn.bonus }));
}
console.log('== ' + [M, LV, WHO].join(' ') + ': won ' + sum.won + '/' + N + ', left ' + (sum.left / N).toFixed(1) + ', time ' + Math.round(sum.t / N) + ', tagged ' + sum.tagged + ', tally ' + (sum.tally / N).toFixed(1));

// Classic's own rules (CONFIG.classic) and that no other mode sees them: node tests/classic.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { console, Math, performance: { now: () => 0 } }; vm.createContext(ctx);
vm.runInContext(['config.js', 'game.js', 'ai.js', 'stages.js', 'vs.js', 'bosses.js', 'run.js', 'scenarios.js', 'cutscene.js', 'zdtm.js'].map((f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n;\n'), ctx);
const run = (c) => vm.runInContext(c, ctx), C = run('CONFIG'), make = (o) => { ctx.__o = Object.assign(run('defaultRun()'), o); return run('newGame(__o)'); };
let pass = 0, fail = 0; const check = (n, ok, x) => { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + n + (x === undefined ? '' : '  [' + x + ']')); };
const horde = (g, t) => { g.t = t; return run('classicHorde')(g); }, scale = (g, t) => { g.t = t; return run('zombieSpeedScale')(g); };

const g = make({});
check('horde: 34, then 61 at 8:00, then 88', [0, 150, 480, 525, 600].map((t) => horde(g, t)).join() === '34,34,61,88,88', [0, 150, 480, 525, 600].map((t) => horde(g, t)).join());
check('no Workshop: speed and XP as in V31', Math.abs(scale(g, 300) - 1.3) < 1e-9 && g.xpMult === 1);
const s = make({ shop: 1 }); check('full Workshop: horde +30%, speed +25%, XP x4', horde(s, 0) === 44 && Math.abs(scale(s, 300) - 1.625) < 1e-9 && s.xpMult === 4);
check('three different mini bosses', g.bossPlan.length === 3 && new Set(g.bossPlan.map((b) => b.id)).size === 3, g.bossPlan.map((b) => b.at + b.id).join());
run('spawnZanta')(g); check('the last boss: stage 4 health, plain name', g.zanta.maxHp === 1180 && g.zanta.name === C.zanta.name && g.zanta.tier === 2);
g.t = 479; for (let i = 0; i < 300; i++) { g.p.invuln = 9; g.mode = 'playing'; run('updateGame')(g, 1 / 30, { mx: 0, my: 0 }); } check('the map really fills up', g.zombies.filter((z) => !z.dead && !z.debug).length > 60, g.zombies.length);

const story = { idx: 1, squad: 12, tOff: 0, zcount: 18, types: { basic: 0 }, scenarios: ['supply'], bosses: ['zena'] };
for (const [n, q] of [['the campus (campaign, test missions)', { t: 0, stage: { id: 'campus' }, run: { shop: 1 } }], ['a Z13 Run stage', make({ shop: 1, stage: 'park', story })]])
  check(n + ' keeps its own rules', run('classicRules')(q) === null && Math.abs(scale(q, 300) - 1.3) < 1e-9 && horde(q, 600) === 34 && (!q.story || q.xpMult === C.story.xpMult));
check('ZTDM keeps its own rules', run('classicRules')({ zdtm: {}, stage: { id: 'quad' } }) === null);
C.classic.on = 0; const v = make({ shop: 1 }); check('switched off: V31', horde(v, 600) === 34 && v.bossPlan.length === 1 && v.bossPlan[0].tier === undefined && v.xpMult === 1);
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);

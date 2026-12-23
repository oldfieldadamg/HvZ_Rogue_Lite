// V21 checks: node tests/v21.js  (Boomer, Tank, Jack's rum, back-in rule, manual blasters, ZTDM wall, critters)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const files = ['config.js', 'theme.js', 'game.js', 'ai.js', 'stages.js', 'vs.js', 'bosses.js', 'run.js', 'scenarios.js', 'cutscene.js', 'zdtm.js', 'weather.js'];
const ctx = { console, Math, performance: { now: () => Date.now() } };
vm.createContext(ctx);
vm.runInContext(files.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n;\n'), ctx);
const run = (code) => vm.runInContext(code, ctx);
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); }
const [SI, SN] = (process.env.SHARD || '0/1').split('/').map(Number); let partN = 0;
const safe = (name, fn) => { if (partN++ % SN !== SI) return; try { fn(); } catch (e) { check(name + ' (no exception)', false, e.stack.split('\n').slice(0, 4).join(' | ')); } };
const C = run('CONFIG'), Theme = run('Theme'), idle = { mx: 0, my: 0, firing: false, aim: null, aimDown: false, special: false, sprint: false };
const settle = (g) => { if (g.mode === 'levelup') run('chooseUpgrade')(g, 0); else if (g.mode === 'chest') { g.chestOpen.t = 2; run('closeChest')(g); } else if (g.mode === 'intro') { g.intro.t = 2; run('closeIntro')(g); } else if (g.mode === 'brief') { g.brief.t = 1; run('closeBrief')(g); } };
const step = (g, sec, f) => { for (let i = 0; i < sec * 60 && g.mode !== 'end'; i++) { run('updateGame')(g, 1 / 60, idle); settle(g); if (f) f(g); } };
const game = (quiet) => { const r = run('defaultRun()'); r.mode = 'upgrades'; const g = run('newGame')(r); g.krampusAt = Infinity; g.p.invuln = 1e9; if (quiet) { g.zombies.length = 0; g.bossPlan = []; g.zantaSpawned = true; g.eliteT = Infinity; g.congaT = Infinity; g.sandbox = true; } return g; };

const W = run('Weather'), CW = C.weather;
const wx = (kind, day) => { W.force = { kind, day: day === undefined ? false : day }; const g = game(true); W.force = { kind: null, day: null }; return g; };
const story = (idx) => { const r = run('defaultRun()'); r.stage = C.story.stages[idx].stage; r.story = Object.assign({}, C.story.stages[idx], { idx, squad: 6 }); return run('newGame')(r); };

const put = (g, x, y, type) => { const z = run('zombieObj')(x, y); run('initZombie')(z, type); z.debug = true; g.zombies.push(z); return z; };


const none = () => { const g = wx('none'); g.humans.length = 0; g.obstacles = []; return g; };
safe('boomer', () => {
  const g = none(), p = g.p, T = C.zombies.types.boomer; p.invuln = 0; const z = put(g, p.x + 10, p.y, 'boomer'); let boom = 0;
  C.zombies.count = 0; step(g, 2, () => { p.reloadT = 9; z.x = p.x + 12; z.y = p.y; boom += g.floaters.filter((f) => /BOOM/.test(f.text || f.s || '')).length; });
  check('a Boomer cannot tag', g.phase === 1); check('it does not shout BOOM while marching', boom === 0, boom);
  z.x = p.x + 300; run('damageEnemy')(g, z, 99, true); check('shot: it stops and shouts BOOM', z.state === 'planted' && g.floaters.some((f) => JSON.stringify(f).includes('BOOM!')));
  run('updateZombies')(g, 0.02); const f0 = z.face; run('updateZombies')(g, 0.2); check('the whole body spins', Math.abs(z.face - f0) > 1);
  const o = put(g, z.x + T.ringR + 10, z.y, 'basic'); run('goOut')(g, o); let a0 = null, a1 = null, sling = 0;
  for (let i = 0; i < 300 && !sling; i++) { run('updateZombies')(g, 1 / 60); if (o.state === 'circling') { if (a0 === null) a0 = o.orbA; a1 = o.orbA; } else if (a0 !== null && o.state === 'active') sling = o.slingT; }
  check('an out zombie swings half a lap and is flung back in', sling > 0 && Math.abs(a1 - a0 - Math.PI) < 0.35, (a1 - a0).toFixed(2));
});
safe('one boomer', () => {
  const g = none(); g.t = 2000; put(g, 100, 100, 'boomer'); let n = 0; for (let i = 0; i < 3000; i++) if (run('rollType')(g, null) === 'boomer') n++; check('classic: never a second Boomer', n === 0, n);
  const s = story(3); s.t = 2000; s.zombies.length = 0; s.zombies.push(Object.assign({}, g.zombies[0])); n = 0; for (let i = 0; i < 3000; i++) if (run('rollType')(s, null) === 'boomer') n++; check('stage 4 may have more', !!s.story.sink === n > 0 && s.story.sink, n);
  const r = run('defaultRun()'); r.zdtm = run('newZdtmMatch')({ bestOf: 3 }); const q = run('newGame')(r); run('zdtmPick')(q, 'red', 'meowser'); const a = run('zdJoin')(q, 'boomer', 100, false), b = run('zdJoin')(q, 'boomer', 100, true); check('ZTDM: the last-stand Boomer is the same one', a === b && b.hunter);
});
safe('back in', () => {
  const g = none(), p = g.p; C.zombies.count = 0; let near = 1e9, back = 0; const z = put(g, p.x + 40, p.y, 'basic');
  for (let k = 0; k < 6; k++) { z.x = p.x + 40; z.y = p.y + 20; z.state = 'active'; run('goOut')(g, z); g.obstacles = [{ shape: 'rect', x: p.x + 60, y: p.y - 400, w: 10, h: 800, bx: p.x + 60, by: p.y - 400, bw: 10, bh: 800 }];
    for (let i = 0; i < 60 * 40 && z.state === 'out'; i++) run('updateZombies')(g, 1 / 60); if (z.state === 'active') { back++; near = Math.min(near, Math.hypot(z.x - p.x, z.y - p.y) / (z.r * 2)); } }
  check('zombies come back in, but ten body lengths away', back === 6 && near >= 9.5, back + ' back, nearest ' + near.toFixed(1));
});
safe('tank', () => {
  const g = none(), p = g.p; C.zombies.count = 0; g.tap = 0; const z = put(g, p.x + 200, p.y, 'tank'); const said = () => g.floaters.filter((f) => JSON.stringify(f).includes('TANK!')).length;
  for (let i = 0; i < 120; i++) run('updateZombies')(g, 1 / 60); check('a Tank walks quietly', said() === 0); run('damageEnemy')(g, z, 1, true); check('stunned for 3 s', Math.abs(z.stun - 3) < 0.01); for (let i = 0; i < 170; i++) run('updateZombies')(g, 1 / 60); check('quiet while stunned', said() === 0); for (let i = 0; i < 20; i++) run('updateZombies')(g, 1 / 60); check('shouts TANK when the stun ends', said() === 1);
});
safe('jack', () => {
  const g = none(), p = g.p; C.zombies.count = 0; const j = put(g, p.x + 900, p.y, 'jack'); run('updateRum')(g, 0.1); check('a bottle of rum turns up with Jack', !!g.rum && !g.rum.held && Math.hypot(g.rum.x - p.x, g.rum.y - p.y) > 200);
  p.x = g.rum.x; p.y = g.rum.y; run('updateRum')(g, 0.1); check('walk over it to pick it up', g.rum.held); j.x = p.x + 70; j.y = p.y; const c = g.chests.length; run('updateRum')(g, 0.1);
  check('Jack gets it: a chest, 100 Brains', g.chests.length === c + 1 && g.bootyBrains === 100); check('and he leaves for good', j.state === 'out' && g.rum === null && g.jackDone); check('no flags left', j.flags === undefined && !C.zombies.types.jack.flags);
  const h = none(); C.zombies.count = 0; const k = put(h, h.p.x + 600, h.p.y, 'jack'); let turn = 0, a = null; for (let i = 0; i < 600; i++) { run('updateZombies')(h, 1 / 60); if (i % 30 === 0) { if (a !== null && Math.abs(run('angDiff')(k.face, a)) > 0.3) turn++; a = k.face; } } check('he never walks straight for long', turn >= 8, turn + '/19');
});
safe('manual blasters', () => {
  const g = none(), p = g.p, id = (n) => C.blasters.findIndex((b) => b.id === n), on = Object.assign({}, idle, { firing: true }); C.zombies.count = 0;
  put(g, p.x + 200, p.y, 'tank'); for (const n of ['proton', 'moab']) { p.blaster = id(n); p.ammo = C.blasters[p.blaster].mag; p.reloadT = 0; const a = p.ammo; for (let i = 0; i < 30; i++) run('updateWeapons')(g, 1 / 60, idle); const b = p.ammo; for (let i = 0; i < 30; i++) run('updateWeapons')(g, 1 / 60, on); check(n + ' waits for the FIRE button', b === a && p.ammo < a, a + ' > ' + p.ammo); }
  check('the MOAB holds 500', C.blasters[id('moab')].mag === 500); p.blaster = id('stryfe'); run('updateWeapons')(g, 1 / 60, idle); p.blaster = id('moab'); p.ammo = 3; p.jamT = 0; for (let i = 0; i < 60; i++) run('updateWeapons')(g, 1 / 60, on); check('empty: back to the blaster before it, loaded', p.blaster === id('stryfe') && p.ammo > 0, C.blasters[p.blaster].id + ' ' + p.ammo);
});
safe('sock ninja', () => {
  const r = run('defaultRun()'), n = C.meta.characters.find((c) => c.id === 'ninja'); r.char = 'ninja'; const g = game(true); g.char = n; g.p.socks = 10; put(g, g.p.x + 120, g.p.y, 'tank');
  for (let i = 0; i < 120; i++) run('updateNinja')(g, 1 / 60, idle); check('the Sock Ninja does not throw by himself', g.p.socks === 10); run('updateNinja')(g, 1 / 60, Object.assign({}, idle, { sock: true })); check('SOCK throws one', g.p.socks === 9 && g.grenades.length === 1);
});
safe('ztdm wall', () => {
  const r = run('defaultRun()'); r.zdtm = run('newZdtmMatch')({ bestOf: 3, map: 'garage' }); r.stage = 'garage'; const g = run('newGame')(r); run('zdtmPick')(g, 'red', 'meowser'); g.p.invuln = 1e9; step(g, 4);
  for (const h of g.humans) if (h.team === 'blue') h.dead = true; g.zombies.length = 0; let tot = 0, still = 0; const last = new Map();
  step(g, 25, () => { if (Math.floor(g.t * 60) % 60) return; for (const h of g.humans) { const q = last.get(h); if (q && !h.tgt) { tot++; if (Math.hypot(h.x - q[0], h.y - q[1]) < 14) still++; } last.set(h, [h.x, h.y]); } });
  check('one team left: nobody runs on the spot at a wall', tot > 30 && still / tot < 0.08, still + '/' + tot);
});
safe('critters', () => {
  const g = wx('florida'); step(g, 1); const n = (k) => g.wx.pets.filter((c) => c.kind === k).length; check('Florida has frogs and gators', n('frog') > 2 && n('gator') > 1, n('frog') + ' ' + n('gator')); g.p.invuln = 0; g.wx.pets[8].x = g.p.x + 10; g.wx.pets[8].y = g.p.y; step(g, 0.5); check('gators only snap', g.phase === 1 && g.p.stunT <= 0 && g.wx.pets[8].say > 0);
  const k = wx('kansas'); step(k, 0.1); run('Critters').dog(k, k.p.x + 60, k.p.y); const d = k.wx.pets[0], x = d.x; step(k, 3); check('the tornado dog barks and runs off', Math.hypot(d.x - x, 0) > 40 || Math.abs(d.y - k.p.y) > 40); step(k, 8); check('and is gone', !k.wx.pets.includes(d));
});
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);

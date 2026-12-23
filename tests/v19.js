// V19 checks: node tests/v19.js  (normal / Christmas theme, Terra-Scout, Scavenger, lipo fire, Boomer in ZTDM, finding the group)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const files = ['config.js', 'theme.js', 'game.js', 'ai.js', 'stages.js', 'vs.js', 'bosses.js', 'run.js', 'scenarios.js', 'cutscene.js', 'zdtm.js'];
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

safe('theme', () => {
  const snap = () => JSON.stringify([C, run('STAGES')]), a = snap();
  Theme.set(false, false); const b = snap();
  check('normal mode changes the tables', a !== b);
  check('normal mode has no Christmas words on its maps', !/snow|christmas|santa|candy/i.test(run('STAGES').map((s) => s.name).join(' ')), run('STAGES').map((s) => s.name).join(', '));
  check('Terra-Scout by name', /terra/i.test(C.vs.weapons.sentry.name), C.vs.weapons.sentry.name);
  check('Snowball Flinger is off', Object.values(C.vs.weapons).some((w) => w.off));
  Theme.set(true, false); check('Christmas mode puts every value back', snap() === a);
  Theme.set(false, false); Theme.set(false, false); Theme.set(true, false); check('switching twice does no harm', snap() === a);
});
safe('themes play', () => {
  for (const x of [false, true]) { Theme.set(x, false); const g = game(); step(g, 12); check((x ? 'Christmas' : 'normal') + ': 12 s of classic runs', g.t > 6, g.t.toFixed(1)); }
});
safe('scout', () => {
  Theme.set(false, false); const g = game(true); g.inv.w.sentry = 1; let up = 0, runs = 0, was = false, far = 0; const lens = []; let t0 = 0;
  step(g, 50, () => { const s = g.sentries[0], on = !!s; if (on) { up++; far = Math.max(far, Math.hypot(s.x - g.p.x, s.y - g.p.y)); } if (on && !was) { runs++; t0 = g.t; } if (!on && was) lens.push(g.t - t0); was = on; g.p.x += 0.6; });
  check('Terra-Scout comes back after its cooldown', runs >= 2, runs); check('it stays 6-10 s', lens.length && lens.every((l) => l > 5.8 && l < 10.4), lens.map((l) => l.toFixed(1)).join(' ')); check('it keeps up with you', far < 260, Math.round(far));
  g.evo.sentry = true; g.sentries.length = 0; g.sentryT = 0; let most = 0; step(g, 4, () => { most = Math.max(most, g.sentries.length); }); check('the battalion is three', most === 3, most);
  Theme.set(true, false);
});
safe('scavenger', () => {
  const g = game(true), b = C.blasters[g.p.blaster]; g.p.ammo = 0; g.p.reloadT = 0;
  const put = () => { for (let i = 0; i < 6; i++) g.darts.push({ x: g.p.x + 20, y: g.p.y, a: 0, ball: !!b.ball, t: 0 }); };
  put(); run('scavenge')(g); const none = g.p.ammo; g.inv.p.scavenger = 1; g.p.ammo = 0; put(); for (let i = 0; i < 10; i++) run('scavenge')(g);
  check('without Scavenger darts stay on the ground', none === 0, none); check('Scavenger puts them in the magazine', g.p.ammo > 0, g.p.ammo + '/' + b.mag); check('five levels', C.vs.passives.scavenger.max === 5);
});
safe('lipo', () => {
  const g = game(true); g.p.blaster = C.blasters.findIndex((b) => b.id === 'stryfe'); g.p.ammo = 5; const hp = g.p.hp, z = run('spawnZombie')(g, g.p.x + 150, g.p.y, 'basic');
  run('lipoFire')(g); check('the battery flies and you reload', g.lipos.length === 1 && g.p.reloadT > 0, g.p.reloadT); step(g, 5); check('it burns out and hurts nobody', g.lipos.length === 0 && g.p.hp === hp);
  let first = 0, later = 0; for (let i = 0; i < 60; i++) { const q = game(true); q.story = true; q.storyIdx = i % 2 ? 1 : 0; q.lipoAt = undefined; run('updateLipo')(q, 0.016); if (q.lipoAt < 1e6) { if (i % 2) later++; else first++; } }
  check('never on the first stage, sometimes later', first === 0 && later > 1 && later < 20, first + ' / ' + later + ' of 30');
});
safe('boomer', () => {
  let n = 0; for (let k = 0; k < 6 && !n; k++) { const r = run('defaultRun()'); r.zdtm = run('newZdtmMatch')({ bestOf: 3 }); const g = run('newGame')(r); if (g.zpick) run('zdtmPick')(g, 'red', 'meowser'); g.p.invuln = 1e9; g.zr.t = 0; step(g, 6); g.zdT = Math.max(g.zdT, C.zdtm.tankAt - 1);      /* V25: straight to 3:30, where one always joins */ step(g, 30, () => { if (g.zombies.some((z) => z.type === 'boomer')) n++; }); }
  check('a Boomer shows up in ZTDM', n > 0, n);
});
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);

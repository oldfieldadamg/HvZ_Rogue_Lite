// Headless checks: node tests/sim.js
// Loads the pure-logic files into one VM context and runs the game without a browser.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const files = ['config.js', 'game.js', 'ai.js', 'stages.js', 'vs.js'].filter((f) => fs.existsSync(path.join(root, f)));
const ctx = { console, Math, performance: { now: () => Date.now() } };
vm.createContext(ctx);
vm.runInContext(files.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n;\n') + '\n;this.__x = { CONFIG, newGame, updateGame };', ctx);
const run = (code) => vm.runInContext(code, ctx);

let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); }
const idle = { mx: 0, my: 0, firing: false, aim: null, aimDown: false, special: false, sprint: false };
function step(g, sec, inp) { const n = Math.round(sec / (1 / 60)); for (let i = 0; i < n && g.mode !== 'end'; i++) { run('updateGame')(g, 1 / 60, inp || idle); if (g.mode === 'levelup') run('chooseUpgrade')(g, Math.floor(Math.random() * g.choices.length)); else if (g.mode === 'chest' && g.chestOpen.t > 1) run('closeChest')(g); else if (g.mode === 'intro' && g.intro.t > 1) run('closeIntro')(g); } }
ctx.step = step;

console.log('files:', files.join(', '));

// ---- smoke: a full 10 minute run without errors ----
{
  const g = run('newGame()');
  let err = null;
  try {
    for (let t = 0; t < 660 && g.mode !== 'end'; t += 1) {
      const a = t * 0.7;
      step(g, 1, { ...idle, mx: Math.cos(a), my: Math.sin(a), sprint: t % 5 === 0 });
    }
  } catch (e) { err = e; }
  check('11-minute run has no exceptions', !err, err && err.stack.split('\n').slice(0, 3).join(' | '));
  check('run reached late game or ended', g.t > 300 || g.mode === 'end', 't=' + Math.round(g.t) + ' mode=' + g.mode + ' phase=' + g.phase);
  check('explainer cards came up during the run', g.introSeen && Object.keys(g.introSeen).length >= 1, g.introSeen && Object.keys(g.introSeen).join(','));
}
run('CONFIG').intros.on = 0;   // the remaining checks drive updateGame directly, without dismissing cards

// ---- stamina ----
{
  const g = run('newGame()'); g.zombies.length = 0; run('CONFIG').zombies.count = 0;
  const S = run('CONFIG.player.stamina');
  const p = g.p; g.obstacles.length = 0; p.x = 1600; p.y = 1000;
  step(g, 0.5, { ...idle, mx: 1 });
  const x0 = p.x; step(g, 1, { ...idle, mx: 1 }); const walk = p.x - x0;
  const x1 = p.x; step(g, 1, { ...idle, mx: -1, sprint: true }); const run1 = x1 - p.x;
  check('sprint is faster than walking', run1 > walk * 1.4, (run1 / walk).toFixed(2));
  check('sprinting drains stamina', p.stam < S.max - 20, Math.round(p.stam));
  step(g, 4, { ...idle, mx: 0.3, sprint: true });
  check('running dry makes you winded', p.exh === true);
  const x2 = p.x; step(g, 0.5, { ...idle, mx: 1 }); const wind = (p.x - x2) * 2;
  check('winded is slower than walking', wind < walk * 0.95, (wind / walk).toFixed(2));
  step(g, 5, idle);
  check('stamina recovers when resting', p.stam > S.recoverAt && !p.exh, Math.round(p.stam));
  run('CONFIG').zombies.count = 120;
}

// ---- zombie brains ----
{
  const g = run('newGame()'); g.obstacles.length = 0; g.fields.clear(); g.nav = run('buildNav')([]); g.humans.length = 0;
  run('CONFIG').zombies.count = 1;
  g.zombies.length = 0;
  const z = run('spawnZombie')(g, 300, 300, 'basic'); z.x = g.p.x + 300; z.y = g.p.y;
  g.zombies.length = 0; g.zombies.push(z);
  const noFire = () => { g.p.jamT = 999; g.p.jamTotal = 999; };   // keep auto-fire from tagging the test zombie
  const stepNF = (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) { noFire(); step(g, 1 / 60, idle); } };
  stepNF(0.5);
  check('zombie in sight goes into hunt mode', z.mode === 'hunt', z.mode);
  // lunge happens when close
  let lunged = false;
  for (let i = 0; i < 240 && !lunged; i++) { stepNF(1 / 60); if (z.lw > 0 || z.lt > 0) lunged = true; }
  check('zombie lunges when close', lunged);
  // lose sight -> search
  g.p.x = 200; g.p.y = 200; z.x = 3000; z.y = 1800; z.mode = 'hunt'; z.target = g.p;
  z.state = 'active'; g.p.eff.cloak = 5; stepNF(0.5);
  check('cloaked player: zombie stops hunting', z.mode !== 'hunt', z.mode);
  g.p.eff.cloak = 0;
  // noise draws zombies
  z.mode = 'wander'; z.target = null; z.x = 1600; z.y = 1000; g.p.x = 1600 + 380; g.p.y = 1000;
  run('CONFIG').zombies.aggroRange_saved = run('CONFIG').zombies.aggroRange; run('CONFIG').zombies.aggroRange = 100;
  z.state = 'active'; z.lw = z.lt = z.ls = 0;
  run('emitNoise')(g, g.p.x, g.p.y, 500);
  stepNF(0.4);
  check('zombie investigates blaster noise', z.mode === 'investigate', z.mode);
  run('CONFIG').zombies.aggroRange = run('CONFIG').zombies.aggroRange_saved;
  run('CONFIG').zombies.count = 120;
}

// ---- allies ----
{
  const g = run('newGame()');
  step(g, 1, idle);
  const a = g.humans.filter((h) => h.state === 'active');
  check('allies get names and personalities', a.length > 0 && a.every((h) => h.name && h.pers), a.map((h) => h.name + '/' + h.pers).join(','));
  check('ally names are unique', new Set(a.map((h) => h.name)).size === a.length);
  // ally reloads after emptying its mag
  const h = a[0]; h.ammo = 1; h.shootT = 0; g.zombies.forEach((z) => { z.x = -9999; });
  const zz = g.zombies[0]; zz.state = 'active'; zz.x = h.x + 150; zz.y = h.y; g.obstacles.length = 0;
  step(g, 0.6, idle);   // allies turn to face a target before they fire
  check('ally reloads when its mag runs dry', h.reloadT > 0 || h.ammo === h.mag, 'ammo=' + h.ammo + ' reloadT=' + (h.reloadT || 0).toFixed(2));
}

// ---- survivors layer ----
{
  const g = run('newGame()');
  check('lamps are placed', g.lamps.length >= 8, g.lamps.length);
  // passives change mods
  const f0 = g.mods.fire; run('vsApply')(g, 'p:mittens');
  check('Wool Mittens raises fire rate', g.mods.fire > f0, (g.mods.fire / f0).toFixed(2));
  check('run.mods is not mutated by passives', g.run.mods.fire === f0);
  // level-up pool offers vs items; banish / reroll / skip
  g.xp = 999; g.mode = 'playing'; run('levelUp')(g);
  check('level-up shows 3 choices', g.mode === 'levelup' && g.choices.length === 3, g.choices.map((c) => c.id).join(','));
  const r0 = g.rerolls; run('rerollChoices')(g); check('reroll uses a reroll', g.rerolls === r0 - 1 && g.choices.length === 3);
  run('toggleBanish')(g); const banId = g.choices[0].id; run('chooseUpgrade')(g, 0);
  check('banish removes that choice for the run', g.banished[banId] && g.mode === 'levelup' && !g.choices.some((c) => c.id === banId), banId);
  const c0 = g.coins; run('skipLevel')(g); check('skip gives coins and resumes', g.mode === 'playing' && g.coins > c0);
  // a pool of 200 picks never offers a banished id
  let bad = 0; for (let i = 0; i < 200; i++) if (run('pickChoices')(g).some((c) => c.id === banId)) bad++;
  check('banished id never offered again', bad === 0, bad);
  // elite -> chest -> evolution
  g.p.sockLvl = run('CONFIG.sock.maxLevel'); run('addPassive')(g, 'tinsel');
  run('spawnElite')(g); const el = g.zombies.find((z) => z.elite);
  check('elite spawns with lots of HP', el && el.maxHp >= 10, el && el.maxHp);
  run('damageEnemy')(g, el, 999, true);
  check('elite drops a chest', g.chests.length === 1);
  g.p.x = g.chests[0].x; g.p.y = g.chests[0].y; g.p.invuln = 99; step(g, 1 / 60);
  check('touching the chest opens it', g.mode === 'chest' && g.chestOpen.items.length >= 1, g.chestOpen && g.chestOpen.items.map((i) => i.title).join(','));
  check('maxed sock + tinsel evolves into Stocking Stuffer', g.evo.sock === true);
  step(g, 1.2); check('chest closes and the game resumes', g.mode === 'playing' || g.mode === 'levelup', g.mode);
  // evolved sock throws minis
  const before = g.grenades.length; run('sockEvolved')(g, { x: 100, y: 100 });
  check('Stocking Stuffer spawns 3 mini socks', g.grenades.length === before + 3);
  // lamps drop pickups
  const l = g.lamps[0], pk = g.pickups.length + g.gems.length; run('breakLamp')(g, l);
  check('broken lamp drops something', g.pickups.length + g.gems.length > pk);
  // pickups
  g.zombies.forEach((z) => { if (z.state === 'active') { z.x = g.p.x + 100; z.y = g.p.y; } });
  run('applyPickup')(g, 'freeze'); check('snow globe freezes zombies', g.zombies.filter((z) => z.state === 'active' && !z.elite).every((z) => z.stun > 0));
  run('applyPickup')(g, 'miracle'); check('Christmas miracle clears nearby zombies', g.zombies.filter((z) => z.state === 'active' && !z.debug && Math.hypot(z.x - g.p.x, z.y - g.p.y) < 300 && !run('CONFIG').zombies.types[z.type].immortal).length === 0);
}
{
  // conga line passes and leaves
  const g = run('newGame()'); g.t = 200; run('startConga')(g);
  const n = g.zombies.filter((z) => z.conga).length;
  check('conga line spawns', n >= 18, n);
  g.p.invuln = 999; g.p.eff.cloak = 999;
  step(g, 48);
  check('conga line leaves the arena', g.zombies.filter((z) => z.conga).length === 0, g.zombies.filter((z) => z.conga).length);
}
{
  // extra weapons do damage
  const g = run('newGame()'); g.humans.length = 0;
  for (const w of ['snowball', 'aura', 'sentry']) { g.inv.w[w] = 3; }
  g.sentryT = 0; g.snowT = 0;
  const z = g.zombies.find((z) => z.state === 'active'); g.zombies.length = 0; g.zombies.push(z); run('CONFIG').zombies.count = 1;
  z.type = 'basic'; z.hp = z.maxHp = 99; z.x = g.p.x + 60; z.y = g.p.y; g.p.jamT = 999; g.p.invuln = 999;
  for (let i = 0; i < 120; i++) { g.p.jamT = 999; z.x = g.p.x + 60; z.y = g.p.y; z.stun = 1; step(g, 1 / 60); }
  check('snowball / aura / sentry hurt zombies', z.hp < 99, (99 - z.hp).toFixed(1) + ' dmg');
  check('nutcracker deployed', g.sentries.length > 0);
  run('CONFIG').zombies.count = 120;
}

// ---- stages ----
for (const st of run('STAGES')) {
  const r = run('defaultRun()'); r.stage = st.id;
  const g = run('newGame')(r);
  let err = null;
  try { for (let t = 0; t < 90; t++) step(g, 1, { ...idle, mx: Math.cos(t), my: Math.sin(t * 0.7) }); } catch (e) { err = e; }
  check('stage ' + st.id + ': ' + g.obstacles.length + ' obstacles, ' + g.zones.length + ' zones, runs 90s', !err && g.obstacles.length > 20, err && err.message);
  // player start spot is free
  const g2 = run('newGame')(r);
  check('stage ' + st.id + ': start spot is clear', !run('pointBlocked')(g2, g2.p.x, g2.p.y));
}
{
  const r = run('defaultRun()'); r.stage = 'lake';
  const g = run('newGame')(r); g.zombies.length = 0; run('CONFIG').zombies.count = 0; g.humans.length = 0;
  const p = g.p; p.x = 1600; p.y = 1000;
  step(g, 1, { ...idle, mx: 1 }); step(g, 0.3, idle);
  check('ice: you keep sliding after letting go', p.svx > 40, Math.round(p.svx));
  r.stage = 'shop'; const g2 = run('newGame')(r); g2.zombies.length = 0; g2.humans.length = 0;
  const belt = g2.zones[0]; g2.p.x = belt.x + belt.w / 2; g2.p.y = belt.y + belt.h / 2; const x0 = g2.p.x, y0 = g2.p.y;
  step(g2, 0.5, idle);
  check('workshop: a conveyor belt carries you', Math.hypot(g2.p.x - x0, g2.p.y - y0) > 30, Math.round(Math.hypot(g2.p.x - x0, g2.p.y - y0)));
  r.stage = 'lot'; const g3 = run('newGame')(r);
  const car = g3.obstacles.find((o) => o.kind === 'car');
  run('stageDartHit')(g3, car.x + car.w / 2, car.y + car.h / 2);
  check('parking lot: hitting a car sets off its alarm + noise', car.alarmT > 0 && g3.noises.some((n) => n.r >= 900));
  run('CONFIG').zombies.count = 120;
}
{
  const best = {};
  check('only the backyard is open at first', run('STAGES').filter((s) => run('stageUnlocked')(s.id, best)).length === 1);
  best.yard = 200; check('surviving 3:00 in the yard opens the lake', run('stageUnlocked')('lake', best));
}

// ---- special explainer cards ----
{
  run('CONFIG').intros.on = 1;
  const g = run('newGame()'); g.t = run('CONFIG').zombies.types.fast.fromSec - 0.01;
  step(g, 0.05);
  run('updateGame')(g, 1 / 60, idle);
  const seen = [];
  for (let i = 0; i < 5 && g.mode === 'intro' && g.intro.id !== 'fast'; i++) { seen.push(g.intro.id); g.intro.t = 1; run('closeIntro')(g); run('updateGame')(g, 1 / 60, idle); }
  check('a new special pauses the game on its card', g.mode === 'intro' && g.intro.id === 'fast', g.mode + ' after ' + seen.join(','));
  g.intro.t = 1;
  const t0 = g.t; run('updateGame')(g, 1, idle);
  check('the game clock is frozen while the card is up', g.t === t0);
  run('closeIntro')(g);
  check('GOT IT resumes the game', g.mode === 'playing');
  run('introduce')(g, 'fast');
  check('a card is only shown once', !(g.introQ && g.introQ.length));
  run('CONFIG').intros.on = 0;
}

// ---- allies don't move as one ring ----
{
  const g = run('newGame()'); g.zombies.length = 0; run('CONFIG').zombies.count = 0;
  step(g, 12);
  const faces = g.humans.filter((h) => h.state === 'active').map((h) => h.face);
  const spread = faces.length > 1 ? Math.max(...faces.map((a) => Math.abs(Math.atan2(Math.sin(a - faces[0]), Math.cos(a - faces[0]))))) : 0;
  check('idle allies look in different directions', faces.length < 2 || spread > 0.6, spread.toFixed(2));
  const xs = g.humans.map((h) => [h.x, h.y]); step(g, 6);
  const moved = g.humans.filter((h, i) => xs[i] && Math.hypot(h.x - xs[i][0], h.y - xs[i][1]) > 4).length;
  check('idle allies mill about instead of standing on a ring', moved >= 1, moved + '/' + g.humans.length);
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

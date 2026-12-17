// Headless checks: node tests/sim.js
// Loads the pure-logic files into one VM context and runs the game without a browser.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const files = ['config.js', 'game.js', 'ai.js', 'stages.js', 'vs.js', 'bosses.js'].filter((f) => fs.existsSync(path.join(root, f)));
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
run('CONFIG').ammo.hardcore = 0;   // turned back on for the hardcore checks below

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

// ================================ V7 ================================
const ZCOUNT = 34; run('CONFIG').zombies.count = ZCOUNT;
// ---- a god-mode run to the end: bosses, sneaky zombies, Zanta, no errors ----
{
  run('DEBUG').god = true;
  const g = run('newGame()'); let err = null, sawBoss = {}, sawTucked = false, sawBurst = false, sawHype = false;
  try {
    for (let t = 0; t < 640 && g.mode !== 'end'; t += 0.5) {
      const a = t * 0.4; step(g, 0.5, { ...idle, mx: Math.cos(a) * 0.6, my: Math.sin(a) * 0.6 });
      for (const b of g.bosses) sawBoss[b.boss] = true;
      if (g.zombies.some((z) => z.tucked)) sawTucked = true;
      if (g.zombies.some((z) => z.burstT > 0)) sawBurst = true;
      if (g.formation && g.formation.state === 'form' && g.floaters.length) sawHype = true;
    }
  } catch (e) { err = e; }
  run('DEBUG').god = false; run('CONFIG').zombies.count = ZCOUNT;
  check('god-mode run to the end has no exceptions', !err, err && err.stack.split('\n').slice(0, 3).join(' | '));
  check('two mid-run bosses showed up', Object.keys(sawBoss).length >= 2, Object.keys(sawBoss).join(','));
  check('late-game zombies duck behind cover', sawTucked);
  check('hunting zombies put on bursts of speed', sawBurst);
}
// ---- one hit ----
{
  const g = run('newGame()'); g.humans.length = 0;
  const z = g.zombies.find((q) => q.state === 'active' && !q.elite); z.type = 'basic'; run('initZombie')(z, 'basic');
  run('damageEnemy')(g, z, run('CONFIG').blasters[0].damage, true);
  check('a standard zombie goes down to one dart', z.state === 'out');
  run('initZombie')(z, 'fast'); run('damageEnemy')(g, z, run('CONFIG').humans.bulletDamage, false);
  check("an ally's single dart tags out a fast zombie", z.state === 'out');
  let mutter = 0; for (let i = 0; i < 60; i++) { g.grumbleAt = -9; run('initZombie')(z, 'basic'); z.x = g.p.x + 50; z.y = g.p.y; const n = g.floaters.length; run('damageEnemy')(g, z, 5, true); if (g.floaters.length > n) mutter++; }
  check('tagged-out zombies mutter some of the time', mutter > 5 && mutter < 60, mutter + '/60');
}
// ---- bosses ----
{
  const g = run('newGame()'); g.humans.length = 0; g.p.invuln = 999;
  const zena = run('spawnBoss')(g, 'zena'); zena.x = g.p.x + 300; zena.y = g.p.y; g.obstacles.length = 0; g.fields.clear(); g.nav = run('buildNav')([]);
  check('a boss has a health bar (hp / maxHp)', zena.maxHp > 50 && zena.hp === zena.maxHp, zena.maxHp);
  zena.cd = 0; step(g, 0.1);
  check("John Zena: YOU CAN'T SEE ME makes him untargetable", zena.hidden && !run('isTarget')(zena));
  const hp0 = zena.hp; run('damageEnemy')(g, zena, 10, true); check('darts pass through a hidden boss', zena.hp === hp0);
  let charged = false; for (let i = 0; i < 300 && !charged; i++) { step(g, 1 / 60); if (zena.act === 'charge') charged = true; }
  check('then he winds up and charges', charged);
  run('damageEnemy')(g, zena, 9999, true); step(g, 1 / 60);
  check('a downed boss drops a treasure chest and counts', g.chests.length >= 1 && g.bossKills === 1 && !g.bosses.includes(zena));
  // BFZ stomp stuns you
  g.p.invuln = 0; g.p.eff.shield = 0; const bfz = run('spawnBoss')(g, 'bfz'); bfz.x = g.p.x + 60; bfz.y = g.p.y; bfz.cd = 0; bfz.cd2 = 99;
  for (let i = 0; i < 120 && !(g.p.stunT > 0); i++) { bfz.x = g.p.x + 60; bfz.y = g.p.y; g.p.invuln = 0; run('updateBosses')(g, 1 / 60); }
  check('The BFZ stomp stuns you', g.p.stunT > 0, g.p.stunT);
  bfz.cd2 = 0; const nz = g.zombies.length; run('updateBosses')(g, 1 / 60);
  check('The BFZ calls in backup', g.zombies.length >= nz + 3, g.zombies.length - nz);
  // Krampus pounces onto the spot
  g.bosses.length = 0; const kr = run('spawnBoss')(g, 'krampus'); kr.x = g.p.x + 250; kr.y = g.p.y; kr.cd = 0;
  let landed = false; for (let i = 0; i < 200 && !landed; i++) { run('updateBosses')(g, 1 / 60); if (kr.act === 'land') landed = true; }
  check('Krampus pounces and lands where you were', landed && Math.hypot(kr.x - g.p.x, kr.y - g.p.y) < 60, Math.round(Math.hypot(kr.x - g.p.x, kr.y - g.p.y)));
}
// ---- hardcore: limited darts ----
{
  run('CONFIG').ammo.hardcore = 1;
  const C = run('CONFIG'), r = run('defaultRun()'); r.mode = 'hardcore';
  const g = run('newGame')(r); g.humans.length = 0; g.p.invuln = 999;
  check('hardcore starts you with 50 darts total', g.ammoLim && g.p.ammo + g.p.darts === C.ammo.start, g.p.ammo + '+' + g.p.darts);
  const r2 = run('defaultRun()'); r2.mode = 'upgrades'; check('upgrades mode has unlimited darts', !run('newGame')(r2).ammoLim);
  // keep a zombie in front of you and fire until dry
  const z = g.zombies.find((q) => q.state === 'active'); g.zombies.length = 0; g.zombies.push(z); C.zombies.count = 1;
  g.obstacles.length = 0; g.p.x = 1600; g.p.y = 1000; g.p.blaster = 2; g.p.ammo = 0; g.p.darts = 20; run('loadFromPool')(g, 14);
  for (let i = 0; i < 60 * 30; i++) { z.state = 'active'; z.hp = 99; z.x = g.p.x + 120; z.y = g.p.y; z.stun = 1; g.p.jamT = 0; step(g, 1 / 60); g.p.x = 1600; g.p.y = 1000; if (g.p.ammo + g.p.darts === 0) break; }
  check('you can run out of darts', g.p.ammo === 0 && g.p.darts === 0, g.p.ammo + '+' + g.p.darts);
  const mine = g.darts.filter((d) => d.mine).length;
  check('fired darts stay on the ground as yours', mine >= 15, mine);
  z.x = -9999; z.state = 'out';
  for (const d of g.darts) if (d.mine) { g.p.x = d.x; g.p.y = d.y; step(g, 1 / 60); }
  check('walking over spent darts picks them up', g.p.darts + g.p.ammo >= 15, g.p.darts + '+' + g.p.ammo);
  g.p.darts = 0; g.p.ammo = 0; run('applyPowerup')(g, 'ammo');
  check('a resupply gift box gives darts', g.p.darts >= C.ammo.resupply.darts, g.p.darts);
  g.p.darts = 9999; run('addAmmo')(g, 'darts', 1); g.p.darts = 0; run('addAmmo')(g, 'darts', 9999);
  check('you can carry at most 500 darts', g.p.darts + g.p.ammo <= C.ammo.maxDarts, g.p.darts + g.p.ammo);
  g.p.blaster = 3; g.p.ammo = 0; g.p.darts = 50; g.mode = 'levelup'; g.choices = [{ id: 'blaster' }]; run('chooseUpgrade')(g, 0);
  check('the Proton Pack comes with its own 200 balls', run('CONFIG').blasters[g.p.blaster].ball && g.p.balls + g.p.ammo === C.ammo.maxBalls && g.p.darts === 50, g.p.balls + '+' + g.p.ammo + ' darts ' + g.p.darts);
  g.mode = 'levelup'; g.choices = [{ id: 'blaster' }]; run('chooseUpgrade')(g, 0);
  check('MOAB loads from your darts, not the balls', g.p.ammo === 50 && g.p.balls === C.ammo.maxBalls, g.p.ammo + ' loaded, ' + g.p.balls + ' balls');
  C.zombies.count = 120;
}
// ---- the squad: club names, wandering off, chatter ----
{
  const C = run('CONFIG'), g = run('newGame()'); step(g, 1);
  check('allies use the club names', g.humans.every((h) => C.humans.names.includes(h.name)), g.humans.map((h) => h.name).join(','));
  g.zombies.length = 0; C.zombies.count = 0; g.runoffT = 0;
  let said = [];
  for (let i = 0; i < 60 * 12; i++) { step(g, 1 / 60); for (const f of g.floaters) said.push(f.text); }
  const runner = g.humans.find((h) => h.rogue || h.awaySaid);
  check('a squad-mate wanders off on their own', said.some((t) => C.chatter.runoffSelf.includes(t)), [...new Set(said)].slice(0, 6).join(' / '));
  check('the squad yells at them by name', g.humans.some((h) => said.some((t) => t.includes(h.name) || t.startsWith('What are you doing'))), [...new Set(said)].filter((t) => /back|dead|going|rogue|grab|NO/.test(t)).join(' / '));
  C.zombies.count = 120;
}
// ---- the horde hypes itself up before a column rush ----
{
  const g = run('newGame()'); g.t = 400; g.humans.length = 0; g.p.invuln = 999; g.p.eff.cloak = 0;
  for (let i = 0; i < 600 && !g.formation; i++) { g.colT = 0; run('updateTactics')(g, 1 / 60); }
  const before = g.floaters.length; let hype = 0;
  for (let i = 0; i < 180 && g.formation && g.formation.state === 'form'; i++) { const n = g.floaters.length; run('updateTactics')(g, 1 / 60); if (g.floaters.length > n) hype++; }
  check('zombies forming up hype each other up', hype >= 2, hype);
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

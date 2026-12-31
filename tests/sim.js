// Headless checks: node tests/sim.js
// Loads the pure-logic files into one VM context and runs the game without a browser.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const files = ['config.js', 'game.js', 'ai.js', 'stages.js', 'vs.js', 'bosses.js', 'run.js', 'scenarios.js', 'cutscene.js', 'zdtm.js'].filter((f) => fs.existsSync(path.join(root, f)));
const ctx = { console, Math, performance: { now: () => Date.now() } };
vm.createContext(ctx);
vm.runInContext(files.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n;\n') + '\n;this.__x = { CONFIG, newGame, updateGame };', ctx);
const run = (code) => vm.runInContext(code, ctx);

let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); }
const idle = { mx: 0, my: 0, firing: false, aim: null, aimDown: false, special: false, sprint: false };
function step(g, sec, inp) { const n = Math.round(sec / (1 / 60)); for (let i = 0; i < n && g.mode !== 'end'; i++) { run('updateGame')(g, 1 / 60, inp || idle); if (g.mode === 'levelup') run('chooseUpgrade')(g, Math.floor(Math.random() * g.choices.length)); else if (g.mode === 'chest' && g.chestOpen.t > 1) run('closeChest')(g); else if (g.mode === 'intro' && g.intro.t > 1) run('closeIntro')(g); } }
ctx.step = step;
function mkZ(g, x, y, type) { const z = run('spawnZombie')(g, 0, 0, type); z.x = x; z.y = y; z.debug = true; z.state = 'active'; return z; }

const [SI, SN] = (process.env.SHARD || '0/1').split('/').map(Number); let partN = 0; const part = () => partN++ % SN === SI;   // tests/all.js runs a suite in parallel parts
console.log('files:', files.join(', '));
run('CONFIG').ammo.hardcore = 0;   // turned back on for the hardcore checks below

// ---- smoke: a full 10 minute run without errors ----
if (part()) {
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
}
run('CONFIG').intros.on = 0;   // the remaining checks drive updateGame directly, without dismissing cards

// ---- stamina ----
if (part()) {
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
if (part()) {
  const g = run('newGame()'); g.obstacles.length = 0; g.fields.clear(); g.nav = run('buildNav')([]); g.humans.length = 0;
  run('CONFIG').zombies.count = 1;
  g.zombies.length = 0;
  const z = mkZ(g, 300, 300, 'basic'); z.x = g.p.x + 300; z.y = g.p.y;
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
if (part()) {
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
if (part()) {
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
if (part()) {
  // conga line passes and leaves
  const g = run('newGame()'); g.t = 200; run('startConga')(g);
  const n = g.zombies.filter((z) => z.conga).length;
  check('conga line spawns', n >= 18, n);
  g.p.invuln = 999; g.p.eff.cloak = 999;
  step(g, 75);
  check('conga line leaves the arena', g.zombies.filter((z) => z.conga).length === 0, g.zombies.filter((z) => z.conga).length);
}
if (part()) {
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
  if (!part()) continue;
  const r = run('defaultRun()'); r.stage = st.id;
  const g = run('newGame')(r);
  let err = null;
  try { for (let t = 0; t < 90; t++) step(g, 1, { ...idle, mx: Math.cos(t), my: Math.sin(t * 0.7) }); } catch (e) { err = e; }
  check('stage ' + st.id + ': ' + g.obstacles.length + ' obstacles, ' + g.zones.length + ' zones, runs 90s', !err && g.obstacles.length > 20, err && err.message);
  // player start spot is free
  const g2 = run('newGame')(r);
  check('stage ' + st.id + ': start spot is clear', !run('pointBlocked')(g2, g2.p.x, g2.p.y));
}
if (part()) {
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
if (part()) {
  const best = {};
  check('only the backyard is open at first', run('STAGES').filter((s) => run('stageUnlocked')(s.id, best)).length === 1);
  best.yard = 200; check('surviving 3:00 in the yard opens the lake', run('stageUnlocked')('lake', best));
}

// ---- level-up cards are worth two levels, jams need rain ----
if (part()) {
  const g = run('newGame()'), C = run('CONFIG'), take = (id) => { g.mode = 'levelup'; g.banishMode = false; g.choices = [{ id }]; g.xp = 0; run('chooseUpgrade')(g, 0); };
  take('p:boots'); check('a card is two levels', g.inv.p.boots === 2); take('p:boots'); take('p:boots'); check('and stops at the top', g.inv.p.boots === C.vs.passives.boots.max, g.inv.p.boots);
  take('w:sentry'); take('bcar'); take('bcar'); take('ext'); check('weapons and mods too', g.inv.w.sentry === 2 && g.p.bcar === 3 && g.p.ext === 2);
  const s0 = g.p.sockLvl; take('sock'); check('socks too', g.p.sockLvl === s0 + 2); const b0 = g.p.blaster; take('blaster'); check('a blaster is one step', g.p.blaster === b0 + 1);
  run('vsApply')(g, 'p:globe'); check('a chest still gives one level', g.inv.p.globe === 1);
  let temp = 0, card = null; for (let i = 0; i < 200; i++) for (const c of run('pickChoices')(g)) { if (['cloak', 'speed', 'rapid', 'shield'].includes(c.id)) temp++; if (c.id === 'p:mittens') card = c; }
  check('no cards that last a few seconds', temp === 0, temp); check('the card says what you get', card && card.desc.startsWith('+16% fire rate'), card && card.desc);
  g.banished = {}; for (const c of ['blaster', 'sock', 'cane', 'antidote', 'armor', 'bcar', 'dtap', 'ext']) g.banished[c] = true; for (const k in C.vs.weapons) g.banished['w:' + k] = true; for (const k in C.vs.passives) g.banished['p:' + k] = true;
  check('there are always three cards', run('pickChoices')(g).length === 3);
}

// ---- special explainer cards ----
if (part()) {
  run('CONFIG').intros.on = 1;
  const g = run('newGame()'), C = run('CONFIG'); g.t = C.zombies.types.fast.fromSec - 0.01; g.p.invuln = 99;
  step(g, 0.1); check('a new zombie: one line, and the game goes on', g.mode === 'playing' && g.banner && g.banner.text === C.intros.fast, g.mode + ' ' + (g.banner && g.banner.text));
  const t0 = g.t; run('introduce')(g, 'elite'); run('introduce')(g, 'conga'); run('introduce')(g, 'elite'); step(g, 0.1);
  check('a tip never stops the clock', g.t > t0 && g.mode === 'playing' && g.banner.text === C.intros.elite && g.introQ.length === 1);
  step(g, 4); check('the next tip waits its turn', g.banner && g.banner.text === C.intros.conga, g.banner && g.banner.text);
  run('introduce')(g, 'elite'); check('a tip comes once', !g.introQ.length);
  const T = run('typeof Theme === "undefined" ? null : Theme'), all = Object.entries(C.intros).filter(([k]) => k !== 'on'); check('tips fit on one line', all.length > 20 && all.every(([, v]) => typeof v === 'string' && v.length < 50));
  run('CONFIG').intros.on = 0;
}

// ---- allies don't move as one ring ----
if (part()) {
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
if (part()) {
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
  check('the mid-run boss showed up', Object.keys(sawBoss).length >= 1, Object.keys(sawBoss).join(','));
  check('late-game zombies duck behind cover', sawTucked);
  check('hunting zombies put on bursts of speed', sawBurst);
}
// ---- one hit ----
if (part()) {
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
if (part()) {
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
  // BFZ: two noodles, staggered by hits; staggered tags only stun
  g.p.invuln = 0; g.p.eff.shield = 0; const bfz = run('spawnBoss')(g, 'bfz'); bfz.x = g.p.x + 300; bfz.y = g.p.y; bfz.cd2 = 99;
  run('stunEnemy')(bfz, 3, 3); check('The BFZ cannot be stunned', !(bfz.stun > 0));
  run('damageEnemy')(g, bfz, 1, true); check('a hit staggers The BFZ', bfz.stag > 0);
  for (let i = 0; i < 4 && !(g.p.stunT > 0); i++) { bfz.x = g.p.x + bfz.r + 20; bfz.y = g.p.y; g.p.invuln = 0; step(g, 1 / 60); }
  check("a staggered BFZ's noodle stuns you instead of tagging you", g.phase === 1 && g.p.stunT > 0, 'phase ' + g.phase + ' stun ' + g.p.stunT);
  g.p.stunT = 0; g.p.invuln = 999; bfz.x = g.p.x + 600;
  for (let i = 0; i < 60 * 3.2; i++) run('updateBosses')(g, 1 / 60);
  check('the stagger wears off after 3s without a hit', !(bfz.stag > 0), bfz.stag);
  check('The BFZ has long noodle reach', bfz.reach >= 40, bfz.reach);
  bfz.cd2 = 0; const nz = g.zombies.length; run('updateBosses')(g, 1 / 60);
  check('The BFZ calls in backup', g.zombies.length >= nz + 3, g.zombies.length - nz);
}
// ---- hardcore: limited darts ----
if (part()) {
  run('CONFIG').ammo.hardcore = 1;
  const C = run('CONFIG'), r = run('defaultRun()'); r.mode = 'hardcore';
  const g = run('newGame')(r); g.humans.length = 0; g.p.invuln = 999;
  check('hardcore starts you with 50 darts total', g.ammoLim && g.p.ammo + g.p.darts === C.ammo.start, g.p.ammo + '+' + g.p.darts);
  const r2 = run('defaultRun()'); r2.mode = 'upgrades'; check('upgrades mode has unlimited darts', !run('newGame')(r2).ammoLim);
  // keep a zombie in front of you and fire until dry
  const z = g.zombies.find((q) => q.state === 'active'); g.zombies.length = 0; g.zombies.push(z); C.zombies.count = 1;
  g.obstacles.length = 0; g.p.x = 1600; g.p.y = 1000; g.p.blaster = 2; g.p.ammo = 0; g.p.darts = 20; run('loadFromPool')(g, 14);
  for (let i = 0; i < 60 * 30; i++) { z.state = 'active'; z.hp = 99; z.x = g.p.x + 260; z.y = g.p.y; z.stun = 1; g.p.jamT = 0; step(g, 1 / 60); g.p.x = 1600; g.p.y = 1000; if (g.p.ammo + g.p.darts === 0) break; }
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
if (part()) {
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
if (part()) {
  const g = run('newGame()'); g.t = 400; g.humans.length = 0; g.p.invuln = 999; g.p.eff.cloak = 0;
  for (let i = 0; i < 600 && !g.formation; i++) { g.colT = 0; run('updateTactics')(g, 1 / 60); }
  const before = g.floaters.length; let hype = 0;
  for (let i = 0; i < 180 && g.formation && g.formation.state === 'form'; i++) { const n = g.floaters.length; run('updateTactics')(g, 1 / 60); if (g.floaters.length > n) hype++; }
  check('zombies forming up hype each other up', hype >= 2, hype);
}

// ---- V8 ----
if (part()) {
  const C = run('CONFIG');
  check('zombie speed bursts are mild and late', C.ai.sneak.burstMult <= 1.2 && C.ai.sneak.burstFromSec >= 420, C.ai.sneak.burstMult + ' @' + C.ai.sneak.burstFromSec);
  const B = C.blasters, pr = B.find((b) => b.id === 'proton'), mo = B.find((b) => b.id === 'moab'), st = B.find((b) => b.id === 'stryfe');
  check('the Proton Pack is slow to reload, the MOAB is one magazine', pr.reload >= 5 && mo.oneMag && st.reload < pr.reload, pr.reload);
  // squad never shares the player's name
  let clash = 0;
  for (let i = 0; i < 25; i++) { const g = run('newGame()'); g.playerName = 'tim'; step(g, 0.1); if (g.humans.some((h) => (h.name || '').toLowerCase() === 'tim')) clash++; }
  check("no squad-mate gets the player's own name", clash === 0, clash);
  // specials: none at the start, found as gold star gifts
  C.intros.on = 1; const g = run('newGame()'); g.humans.length = 0; g.p.invuln = 999; C.zombies.count = 0; g.zombies.length = 0;
  check('no special move at the start', !g.special);
  let star = null; for (let i = 0; i < 60 * 45 && !star; i++) { step(g, 1 / 60); star = g.presents.find((q) => q.kind === 'special'); }
  check('a gold star gift shows up', !!star && g.t < 45, Math.round(g.t));
  check('...with a tip', g.introSeen && g.introSeen.special);
  for (let i = 0; i < 200 && !g.special; i++) { g.p.x = star.x; g.p.y = star.y; step(g, 1 / 30); }
  check('picking it up unlocks your signature special', g.special && g.special.id === g.run.special.id && g.spLvl === 1, g.special && g.special.id);
  C.intros.on = 0; const cd1 = run('specialCd')(g);
  run('grantSpecial')(g);
  check('a later star offers level-up or swap', g.mode === 'levelup' && g.spChoice && g.choices.some((c) => c.id === 'sp:up') && g.choices.some((c) => c.id !== 'sp:up'), g.choices.map((c) => c.id).join(','));
  run('chooseUpgrade')(g, g.choices.findIndex((c) => c.id === 'sp:up'));
  check('levelling the special shortens its cooldown', g.spLvl === 2 && run('specialCd')(g) < cd1 && g.mode === 'playing', g.spLvl + ' ' + run('specialCd')(g));
  // socks: everyone carries 3 and has to pick them back up
  const g2 = run('newGame()'); g2.humans.length = 0; g2.p.invuln = 999; g2.zombies.length = 0;
  check('everyone starts with 3 socks', g2.p.socks === 3 && g2.p.sockLvl >= 1, g2.p.socks + ' Lv' + g2.p.sockLvl);
  const z = mkZ(g2, g2.p.x + 150, g2.p.y, 'basic');
  for (let i = 0; i < 60 * 20 && g2.p.socks > 0; i++) { z.state = 'active'; z.hp = 99; z.dead = false; z.x = g2.p.x + 150; z.y = g2.p.y; z.stun = 9; if (!g2.zombies.includes(z)) g2.zombies.push(z); g2.p.x = 1600; g2.p.y = 1000; step(g2, 1 / 60, { ...idle, sock: i % 30 === 0 }); }
  step(g2, 2); z.x = -9999; z.state = 'out';
  check('thrown socks run out and land on the ground', g2.p.socks === 0 && g2.sockDrops.length === 3, g2.p.socks + ' / ' + g2.sockDrops.length);
  for (const sd of g2.sockDrops.slice()) { g2.p.x = sd.x; g2.p.y = sd.y; step(g2, 0.1); }
  check('walking near them picks them back up', g2.p.socks === 3, g2.p.socks);
  // manual reload
  g2.p.blaster = B.findIndex((b) => b.id === 'stryfe'); g2.p.ammo = 2; g2.p.reloadT = 0; g2.p.jamT = 0;
  step(g2, 1 / 60, { ...idle, reload: true });
  check('R reloads the Stryfe early', g2.p.reloadT > 0);
  g2.p.blaster = 0; g2.p.ammo = 1; g2.p.reloadT = 0; step(g2, 1 / 60, { ...idle, reload: true });
  check('the Jolt cannot be reloaded by hand', !(g2.p.reloadT > 0));
  // hardcore: spent darts are pulled in from the pickup range
  C.ammo.hardcore = 1; const r = run('defaultRun()'); r.mode = 'hardcore'; const g3 = run('newGame')(r); g3.humans.length = 0; g3.zombies.length = 0; g3.p.invuln = 999;
  g3.p.darts = 0; g3.darts.push({ x: g3.p.x + 85, y: g3.p.y, vx: 0, vy: 0, a: 0, mine: true, life: 99, t: 0 });
  const have = g3.p.darts + g3.p.ammo; step(g3, 1.2);
  check('hardcore darts fly to you from pickup range', g3.p.darts + g3.p.ammo > have, have + ' -> ' + (g3.p.darts + g3.p.ammo));
  C.ammo.hardcore = 0; C.zombies.count = 120;
}
// ---- special infected from the club list + Krampus ----
if (part()) {
  const C = run('CONFIG'), g = run('newGame()'); g.p.invuln = 999; g.zombies.length = 0; C.zombies.count = 0; g.t = 500;
  g.krampusAt = Infinity; g.cut = null;   // no surprise Krampus visit (and its cutscene) during these checks
  // tank: one step and a swipe after every stun
  const tk = mkZ(g, g.p.x + 300, g.p.y, 'tank'); tk.state = 'active'; tk.stun = 0.02; step(g, 2 / 60);
  check('a Tank always gets a swipe when its stun ends', tk.swipeT > 0, [tk.swipeT, tk.state, tk.stun, g.mode, !!g.cut, !!g.story, g.phase, typeof Run !== 'undefined' && !!Run.s].join(' '));
  g.zombies.length = 0;
  // sapper: darts do nothing, it cannot tag, it removes a piece of cover
  const sp = mkZ(g, g.p.x + 200, g.p.y, 'sapper'); sp.state = 'active'; sp.mode = 'hunt';
  run('damageEnemy')(g, sp, 99, true); run('stunEnemy')(sp, 3, 3);
  check('a Sapper ignores darts', !sp.dead && sp.state === 'active' && !(sp.stun > 0));
  check('a Sapper cannot tag', !run('canTag')(sp));
  const nObs = g.obstacles.length; g.p.invuln = 999;
  for (let i = 0; i < 60 * 40 && g.obstacles.length === nObs; i++) step(g, 1 / 60);
  check('a Sapper tears down a piece of cover', g.obstacles.length === nObs - 1 && sp.state !== 'active', nObs + ' -> ' + g.obstacles.length);
  g.zombies.length = 0;
  // the demon: possession, mercy shot
  step(g, 0.1); const ally = g.humans.find((h) => h.state === 'active');
  const dm = mkZ(g, ally.x + 10, ally.y, 'demon'); dm.state = 'active';
  run('damageEnemy')(g, dm, 99, true); check('The Demon ignores darts', dm.state === 'active' && !dm.dead);
  dm.x = ally.x + 5; dm.y = ally.y; step(g, 1 / 60);
  check("The Demon's tag possesses a squad-mate", !!ally.possessed && ally.state === 'active');
  g.bullets.push({ x: ally.x, y: ally.y, vx: 0, vy: 0, life: 0.5, dmg: 1, pierce: 0, owner: 'p', hit: [] }); run('updateGame')(g, 1 / 60, idle);
  check('a mercy shot takes the possessed human out', !ally.possessed && ally.state !== 'active', ally.state);
  g.zombies.length = 0;
  // Jack Sparrow: his rum quest is in v21.js; stunning still works
  const jk = mkZ(g, g.p.x + 300, g.p.y, 'jack'); jk.state = 'active'; run('damageEnemy')(g, jk, 1, true);
  check('darts stun Jack Sparrow for 3.5 s', Math.abs(jk.stun - 3.5) < 0.01, jk.stun);
  g.zombies.length = 0; g.p.invuln = 999;
  // Krampus snatches a squad-mate (never you), unstoppable
  step(g, 0.1); const k = run('summonKrampus')(g);
  check('Krampus comes for a squad-mate', k && k.victim && k.victim !== g.p);
  check('darts cannot touch Krampus', !run('enemies')(g).includes(k));
  const v = k.victim; let said = new Set(), carried = false;
  for (let i = 0; i < 60 * 30 && g.krampus; i++) { step(g, 1 / 60); if (v.state === 'snatched') carried = true; for (const f of g.floaters) said.add(f.text); }
  check('Krampus grabs them and carries them off', carried && !g.krampus && v.state !== 'active', [v.state, carried, !!g.krampus, g.krampus && g.krampus.act, g.mode, !!g.cut].join(' '));
  check('...yelling about the naughty list, and they yell back', [...said].some((t) => /NAUGHTY|HORDE|SACK|NAUGHTY LIST|PRESENTS|HO HO/.test(t)) && [...said].some((t) => C.krampus.victim.includes(t)), [...said].filter((t) => /[A-Z]{4}/.test(t)).slice(0, 5).join(' / '));
  check('you are never the one taken', g.phase === 1);
  C.zombies.count = 120;
}

// ---- V9 ----
if (part()) {
  const C = run('CONFIG');
  // turned squad-mates keep their names and taunt you by yours
  const g = run('newGame()'); g.playerName = 'Adam'; step(g, 0.2); g.zombies.length = 0; C.zombies.count = 0; g.p.invuln = 999;
  const h = g.humans.find((q) => q.name); h.x = g.p.x + 120; h.y = g.p.y; run('convertHuman')(g, h);
  const tz = g.zombies[g.zombies.length - 1];
  check('a turned squad-mate keeps their name', tz.name === h.name && tz.turned, tz.name);
  const said = []; tz.state = 'active'; tz.tauntT = 0;
  for (let i = 0; i < 60 * 3; i++) { tz.x = g.p.x + 150; tz.y = g.p.y; tz.stun = 1; run('updateTurned')(g, 1 / 60); for (const f of g.floaters) said.push(f.text); }
  check('...and calls you out by your name', said.some((t) => t.includes('Adam') || C.chatter.turned.some((l) => !l.includes('{n}') && t === l)), [...new Set(said)].join(' / '));
  check('the horde never culls a named squad-mate', (() => { for (let i = 0; i < 60; i++) step(g, 1 / 60); return g.zombies.includes(tz); })());
  // socks only fly when you press SOCK
  const g2 = run('newGame()'); g2.humans.length = 0; g2.zombies.length = 0; g2.p.invuln = 999;
  const z = mkZ(g2, g2.p.x + 150, g2.p.y, 'basic');
  for (let i = 0; i < 60 * 6; i++) { z.state = 'active'; z.hp = 99; z.x = g2.p.x + 150; z.y = g2.p.y; z.stun = 9; step(g2, 1 / 60); }
  check('socks are never thrown on their own', g2.p.socks === 3, g2.p.socks);
  step(g2, 1 / 60, { ...idle, sock: true });
  check('pressing SOCK throws one', g2.p.socks === 2 && g2.grenades.length >= 1, g2.p.socks);
  // the Zombie Base is near an edge or corner
  let edge = 0; const A = C.arena;
  for (let i = 0; i < 20; i++) { const b = run('newGame()').base; if (Math.min(b.x, b.y, A.width - b.x, A.height - b.y) < 420) edge++; }
  check('the Zombie Base sits near an edge or corner', edge === 20, edge + '/20');
  // turned: respawn only out of sight AND 10 body lengths away; or call it in at the base
  const g3 = run('newGame()'); g3.zombies.length = 0; g3.obstacles.length = 0; g3.fields.clear(); g3.nav = run('buildNav')([]); step(g3, 0.2);
  run('becomeZombie')(g3, false); g3.p.downed = 0;
  const h3 = g3.humans.filter((q) => q.state === 'active'); for (const q of h3.slice(1)) q.dead = true;
  const near = h3[0]; near.stunT = 99;
  // a wall between you and the human, but you're close
  g3.p.x = 1600; g3.p.y = 1000; near.x = 1600 + 150; near.y = 1000;
  g3.obstacles.push({ kind: 'fence', shape: 'rect', x: 1660, y: 900, w: 20, h: 200, bx: 1660, by: 900, bw: 20, bh: 200 });
  for (let i = 0; i < 40; i++) { g3.p.x = 1600; g3.p.y = 1000; near.x = 1750; near.y = 1000; step(g3, 1 / 60); }
  check('hiding close to a human does not respawn you', g3.p.needBase === true);
  for (let i = 0; i < 140; i++) { g3.p.x = 1100; g3.p.y = 1000; near.x = 1750; near.y = 1000; step(g3, 1 / 60); }
  check('out of sight and 10+ body lengths away: respawned', g3.p.needBase === false);
  g3.p.needBase = true; g3.p.x = 1700; g3.p.y = 1000; near.x = 1750; near.y = 1000; g3.obstacles.length = 0;
  step(g3, 1 / 60, { ...idle, reload: true });
  for (let i = 0; i < 60 * 2.2 && g3.p.needBase; i++) { near.x = g3.p.x + 50; near.y = g3.p.y; step(g3, 1 / 60); }
  check('RESPAWN AT BASE takes you to the base after the countdown', !g3.p.needBase && Math.hypot(g3.p.x - g3.base.x, g3.p.y - g3.base.y) < C.player.baseRadius, Math.round(Math.hypot(g3.p.x - g3.base.x, g3.p.y - g3.base.y)));
  // anonymous run stats
  const g4 = run('newGame()'); g4.playerName = 'Adam'; g4.tagBy = 'fast'; run('becomeZombie')(g4, false); run('endRun')(g4, false, 'test');
  const st = run('runStats')(g4);
  check('run stats record what turned you, and no name', st.turnedBy === 'fast' && !JSON.stringify(st).includes('Adam') && st.stage && st.mode, JSON.stringify(st).slice(0, 120));
  C.zombies.count = 120;
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;   // (not process.exit: that can cut off the output)

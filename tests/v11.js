// V11 checks: node tests/v11.js  (boss timing, objectives a bot can finish, continue as zombie, super sweep, ZTDM rules, specials)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const files = ['config.js', 'game.js', 'ai.js', 'stages.js', 'vs.js', 'bosses.js', 'run.js', 'scenarios.js', 'cutscene.js', 'zdtm.js'];
const ctx = { console, Math, performance: { now: () => Date.now() } };
vm.createContext(ctx);
vm.runInContext(files.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n;\n'), ctx);
const run = (code) => vm.runInContext(code, ctx);
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); }
const idle = { mx: 0, my: 0, firing: false, aim: null, aimDown: false, special: false, sprint: false };
function step(g, sec, inp, keep) {
  const n = Math.round(sec * 60);
  for (let i = 0; i < n && g.mode !== 'end'; i++) {
    const f = typeof inp === 'function' ? inp(i) : inp || idle;
    run('updateGame')(g, 1 / 60, f);
    if (g.mode === 'levelup') run('chooseUpgrade')(g, Math.floor(Math.random() * g.choices.length));
    else if (g.mode === 'chest' && g.chestOpen.t > 1) run('closeChest')(g);
    else if (g.mode === 'intro') { g.intro.t = 2; run('closeIntro')(g); }
    else if (g.mode === 'brief') { g.brief.t = 1; run('closeBrief')(g); }
    else if (g.mode === 'clear' && g.clear.t > 0.9) run('closeClear')(g);
    else if (g.mode === 'turnpick' && g.turnpick.t > 0.3) run('turnChoice')(g, !!step.keepZombie);
    if (keep && keep(g)) break;
  }
}
const wander = (i) => ({ ...idle, mx: Math.cos(i / 90), my: Math.sin(i / 70), sprint: i % 300 < 60 });
const C = run('CONFIG');
const base = (char, mode) => { const r = run('defaultRun()'); r.mode = mode || 'normal'; r.char = char || 'survivor'; const ch = C.meta.characters.find((c) => c.id === r.char); r.special = ch.special; r.mods = Object.assign({}, r.mods, ch.mods || {}); r.start = Object.assign({}, r.start, ch.start || {}); return r; };
const [SI, SN] = (process.env.SHARD || '0/1').split('/').map(Number); let partN = 0; const part = () => partN++ % SN === SI;   // tests/all.js runs a suite in parallel parts
const safe = (name, fn) => { if (!part()) return; try { fn(); } catch (e) { check(name + ' (no exception)', false, e.stack.split('\n').slice(0, 4).join(' | ')); } };


// a bot that walks to the objective marker and stands there
const bot = (g) => () => {
  const t = run('scnTarget')(g); if (!t) return idle;
  const S = g.scn; let tx = t.x, ty = t.y;
  if (S.id === 'escort') { tx = S.vip.x; ty = S.vip.y; }
  const d = Math.hypot(tx - g.p.x, ty - g.p.y), stop = S.id === 'escort' ? 50 : S.id === 'rescue' ? 40 : 12;
  if (d < stop) return idle;
  const v = run('steerDir')(g, g.p, { x: tx, y: ty });          // walks around walls like a player would
  return { ...idle, mx: v.x, my: v.y, sprint: !S.carrying };
};
const stageGame = (idx, scn, char) => {
  run('Run').start(base(char || 'survivor')); run('Run').s.idx = idx;
  const d = C.story.stages[idx], old = d.scenarios; if (scn) d.scenarios = [scn];
  const g = run('Run').makeGame(); d.scenarios = old; g.krampusAt = Infinity; g.cut = null; return g;
};

// ---- every objective on stages 2-4 can be finished ----
for (const [idx, ids] of [[1, ['supply', 'rescue']], [2, ['escort', 'hold']], [3, ['extract', 'fires']]]) for (const id of ids) safe('complete ' + id, () => {
  const g = stageGame(idx, id); g.p.invuln = 1e9;
  check(id + ': starts on the briefing card', g.mode === 'brief');
  step(g, 0.1, idle);
  check(id + ': LET\'S GO -> playing', g.mode === 'playing' || g.mode === 'intro', g.mode);
  const b = bot(g);
  for (let i = 0; i < 300 * 6 && !g.scnDone && g.mode !== 'end'; i++) {
    g.zombies.length = 0; g.p.invuln = 1e9;
    if (g.mode === 'levelup') run('chooseUpgrade')(g, 0);           // cards that pop up mid-objective would freeze the bot
    if (g.mode === 'intro') { g.intro.t = 2; run('closeIntro')(g); }
    step(g, 1 / 6, b);
  }
  check(id + ': a bot finishes the objective', g.scnDone, (run('scnGoal')(g)) + ' t=' + Math.round(g.t));
  check(id + ': the boss waits for minute 4', !g.stageBossOn || g.t >= C.story.bossMinSec - 0.1, Math.round(g.t));
  check(id + ': objective bar shows a countdown', /Survive until the boss|BEAT THE BOSS/.test(run('scnGoal')(g)), run('scnGoal')(g));
  for (let i = 0; i < 300 && !g.stageBossOn; i++) { g.p.invuln = 1e9; step(g, 1, idle); }
  check(id + ': then the boss comes', g.stageBossOn, Math.round(g.t));
});

// ---- boss timing ----
safe('boss timing', () => {
  const g = stageGame(1, 'supply'); step(g, 0.1, idle); g.p.invuln = 1e9;
  g.t = 30; run('objectiveDone')(g);
  check('objective at 0:30 -> boss at 4:00', g.bossAt === C.story.bossMinSec, g.bossAt);
  step(g, 5, idle);
  check('no boss at 0:35', !g.stageBossOn);
  g.t = 300; run('objectiveDone')(g);
  check('objective at 5:00 -> boss right after', g.bossAt > 300 && g.bossAt < 304, g.bossAt);
});

// ---- tagged in a run ----
safe('continue as zombie', () => {
  const g = stageGame(1, 'supply'); step(g, 0.1, idle);
  const s0 = run('Run').s.score;
  run('becomeZombie')(g, false);
  check('tagged -> CONTINUE AS ZOMBIE / RAGE QUIT', g.mode === 'turnpick' && g.phase === 2);
  run('turnChoice')(g, true);
  check('continue: playing as a zombie, OUT and free to move', g.mode === 'playing' && g.p.needBase && !(g.p.downed > 0));
  const x0 = g.p.x; step(g, 0.5, () => ({ ...idle, mx: 1, my: 0 }));
  check('OUT: you can move right away', Math.abs(g.p.x - x0) > 5, Math.round(g.p.x - x0));
  const h = g.humans.find((m) => !m.dead && m.state === 'active' && m.name);
  run('tagHuman')(g, h, true);
  check('a human you tag: +' + C.story.score.zombieTag, run('Run').s.score === s0 + C.story.score.zombieTag && run('Run').s.zTags === 1, run('Run').s.score - s0);
});
safe('rage quit', () => {
  const g = stageGame(1, 'supply'); step(g, 0.1, idle);
  run('becomeZombie')(g, false); run('turnChoice')(g, false);
  check('rage quit -> SUPER DART SWEEP first', g.sweep && g.sweep.super && g.mode === 'playing');
  for (let i = 0; i < 40; i++) { if (!g.sweep && g.mode === 'end') break; if (g.mode === 'intro') { g.intro.t = 2; run('closeIntro')(g); } run('updateGame')(g, 0.3, idle); }
  check('then the run ends with a super sweep score', g.mode === 'end' && g.result.story && !!g.result.story.superSweep, g.mode);
});

// ---- super sweep bonus ----
safe('super sweep', () => {
  const g = stageGame(1, 'supply'); step(g, 0.1, idle);
  run('Run').s.score = 1000;
  run('storyOver')(g, true, 'test');
  const W = g.sweep;
  check('super sweep: 10s with the wide pull', W.super && Math.abs(W.t - C.story.superSweep.sec) < 0.01);
  W.total = 100; W.got = 60; W.t = 0;            // 60% of the darts
  run('updateSweep')(g, 0.01);
  const ss = run('Run').s.superSweep || (g.result && g.result.story.superSweep);
  check('bonus capped at +' + C.story.superSweep.capPct + '%', ss && ss.bonusPct === C.story.superSweep.capPct && ss.pts === 150, JSON.stringify(ss));
  const g2 = stageGame(1, 'supply'); step(g2, 0.1, idle); run('Run').s.score = 1000;
  run('storyOver')(g2, true, 'test'); g2.sweep.total = 100; g2.sweep.got = 8; g2.sweep.t = 0; run('updateSweep')(g2, 0.01);
  check('8% of darts -> +8%', run('Run').s.superSweep.pts === 80, run('Run').s.superSweep.pts);
});

// ---- sweeps: nobody fires ----
safe('sweep no firing', () => {
  const g = stageGame(1, 'supply'); step(g, 0.1, idle);
  for (let i = 0; i < 40; i++) run('spawnZombie')(g, g.p.x + 100 + i, g.p.y, 'basic');
  g.humans[0].stunT = 3;
  run('startSweep')(g);
  check('sweep: nobody stays stunned', g.humans.every((h) => !(h.stunT > 0)));
  const n0 = g.darts.length; let shot = 0;
  for (let i = 0; i < 120; i++) { run('updateGame')(g, 1 / 60, { ...idle, firing: true, aim: { x: g.p.x + 50, y: g.p.y } }); shot += g.bullets.length; }
  check('sweep: no blaster fires (you or the squad)', shot === 0, shot);
});

// ---- zombie OUT state: hide to get back in ----
safe('out state', () => {
  const g = stageGame(1, 'supply'); step(g, 0.1, idle);
  run('becomeZombie')(g, false); run('turnChoice')(g, true);
  for (const h of g.humans) h.dead = true; g.humans.push(Object.assign({}, g.humans[0], { dead: false, state: 'active', x: g.p.x + 4000, y: g.p.y }));
  g.humans.length = 1; g.humans[0] = Object.assign(g.humans[0], { dead: false, state: 'active', x: 50, y: 50 });
  g.p.x = C.arena.width - 60; g.p.y = C.arena.height - 60;
  step(g, 3, idle, (gg) => !gg.p.needBase);
  check('OUT -> hidden for a moment -> BACK IN', !g.p.needBase, 'hideT ' + g.p.hideT + ' seen ' + g.p.seen + ' far ' + g.p.farOk);
});

// ---- ZTDM: last human standing ----
safe('zdtm rules', () => {
  const r = base('survivor'); const maps = C.zdtm.maps;
  r.zdtm = run('newZdtmMatch')({ bestOf: 3, map: maps[0], maps }); r.stage = maps[0];
  const g = run('newGame')(r); run('zdtmPick')(g, 'red', 'meowser'); g.zr.phase = 'live';
  for (const h of g.humans) if (h.team === 'blue') h.state = 'tagged';
  step(g, 1, idle);
  check('ZTDM: blue all turned -> round goes on', g.zr.phase === 'live' && g.zdtm.rounds.length === 0, g.zr.phase);
  for (const h of g.humans) if (h.team === 'red') h.state = 'tagged';
  g.p.invuln = 0; run('becomeZombie')(g, false);
  step(g, 0.2, idle);
  check('ZTDM: everyone turned -> the last team standing (red) wins', g.zdtm.rounds.length === 1 && g.zdtm.rounds[0].winner === 'red', JSON.stringify(g.zdtm.rounds[0]));
  check('ZTDM: the turned player keeps playing (no end)', g.mode !== 'end');
});

// ---- exclusive specials ----
safe('exclusive', () => {
  let leaked = 0;
  for (let k = 0; k < 60; k++) {
    const g = stageGame(1, 'supply', 'survivor'); g.spLvl = 1;
    run('grantSpecial')(g);
    for (const c of g.choices || []) if (/sp:(rally|butter|dual)/.test(c.id)) leaked++;
  }
  check('Rally / Paula Zean / OFDeez Nuts never offered to others', leaked === 0, leaked);
  const g = stageGame(1, 'supply', 'invictus'); step(g, 0.1, idle);
  for (const h of g.humans) if (!h.dead && !h.trapped) { h.x = g.p.x + 600; h.y = g.p.y; }
  run('useSpecial')(g, { ...idle, special: true });
  step(g, 1.2, idle);
  const near = g.humans.filter((h) => !h.dead && h.state === 'active' && h.rallySlot !== undefined && Math.hypot(h.x - g.p.x, h.y - g.p.y) < (g.rallyR || 54) + 30).length;
  check('FORM VOLTRON pulls the squad into a ring', g.rallyT > 0 && near >= 2, near);
});

console.log(pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;   // (not process.exit: that can cut off the output)

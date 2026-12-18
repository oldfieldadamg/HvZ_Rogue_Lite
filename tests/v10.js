// V10 checks: node tests/v10.js  (story run, scenarios, sweep, shop, ZDTM, new bosses, characters)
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
    else if (g.mode === 'intro' && g.intro.t > 1) run('closeIntro')(g);
    else if (g.mode === 'brief') { g.brief.t = 1; run('closeBrief')(g); }
    else if (g.mode === 'clear' && g.clear.t > 0.9) run('closeClear')(g);
    else if (g.mode === 'turnpick' && g.turnpick.t > 0.3) run('turnChoice')(g, !!step.keepZombie);
    if (keep && keep(g)) break;
  }
}
const wander = (i) => ({ ...idle, mx: Math.cos(i / 90), my: Math.sin(i / 70), sprint: i % 300 < 60 });
const C = run('CONFIG');
const base = (char, mode) => { const r = run('defaultRun()'); r.mode = mode || 'normal'; r.char = char || 'survivor'; const ch = C.meta.characters.find((c) => c.id === r.char); r.special = ch.special; r.mods = Object.assign({}, r.mods, ch.mods || {}); r.start = Object.assign({}, r.start, ch.start || {}); return r; };
const safe = (name, fn) => { try { fn(); } catch (e) { check(name + ' (no exception)', false, e.stack.split('\n').slice(0, 4).join(' | ')); } };

// ---- Z Creds from the sweep ----
safe('creds', () => {
  const f = run('credsFor');
  check('sweep: few darts = 0 creds', f(5, false) === 0);
  check('sweep: 15 darts = 1 cred', f(15, false) === 1);
  check('sweep: 90+ darts = 3 creds (the cap)', f(90, false) === 3 && f(400, false) === 3);
  check('sweep: hardcore gives at most 1', f(400, true) === 1 && f(10, true) === 0);
});

// ---- the whole run ----
safe('story run', () => {
  let g = run('Run').start(base('survivor'));
  check('stage 1 is ZDTM with a team pick', !!g.zdtm && g.mode === 'zpick');
  run('zdtmPick')(g, 'red', 'meowser');
  check('ZDTM: 10 v 10 with you', g.humans.filter((h) => h.team === 'red').length === 9 && g.humans.filter((h) => h.team === 'blue').length === 10);
  check('ZDTM: you have the Meowser', C.blasters[g.p.blaster].id === 'meowser');
  step(g, 40, wander);
  check('ZDTM: a round runs without errors', g.mode !== 'end', g.mode);
  // force round wins for red
  let rounds = 0;
  for (const h of g.humans) if (h.team === 'blue') h.dead = true;
  step(g, 0.5, idle);
  check('ZDTM: one team out does NOT end the round (last human standing)', g.zr.phase === 'live' && g.zdtm.rounds.length === 0, g.zr.phase);
  while (!g.zdtm.over && rounds < 6) {
    for (const h of g.humans) if (h.team === 'blue') h.dead = true;
    if (g.zr.phase === 'live') g.zdT = C.zdtm.roundSec;      // time-up: more humans left wins
    step(g, 0.2, idle); step(g, 5, idle);
    if (g.mode === 'znext') { g = run('zdtmNext')(g); g.mode = 'playing'; g.zr.phase = 'live'; }
    rounds++;
  }
  check('ZDTM story match: red wins 2-0 in 2 rounds', g.zdtm.over && g.zdtm.wins.red === 2 && g.zdtm.rounds.length === 2, JSON.stringify(g.zdtm.wins));
  check('ZDTM points go to the run score', run('Run').s.score >= 2 * C.story.score.zdtmRound, run('Run').s.score);
  step(g, 3.5, idle);
  check('then: DART SWEEP', !!g.sweep);
  step(g, 11, wander);
  check('sweep ends in the bag animation', g.mode === 'bag', g.mode);
  step(g, 4, idle);
  check('then the shop', g.mode === 'shop' && g.shop.offer.length === C.shop.offer);
  run('Run').s.creds = 6;
  const ids = g.shop.offer.filter((id) => id !== 'reroll');
  run('buyItem')(g, ids[0]); run('buyItem')(g, ids[1]); run('buyItem')(g, ids[2]);
  check('shop: 3 items cost 1+2+3 = 6', run('Run').s.creds === 0 && g.shop.bought === 3, run('Run').s.creds);
  check("shop: can't afford a 4th", !run('buyItem')(g, ids[3]));
  run('leaveShop')(g);
  check('leaving the shop -> next', g.mode === 'next');
  // stage 2: Park War
  g = run('Run').advance(g);
  check('stage 2 is Park War with a scenario', g.stage.id === 'park' && !!g.scn && ['supply', 'rescue'].includes(g.scn.id), g.scn && g.scn.id);
  check('stage 2 squad is 12', g.humans.filter((h) => !h.vip && !h.trapped).length === 12, g.humans.length);
  check('shop items carried into stage 2', g.p.items.length + (g.p.antidote ? 1 : 0) + (g.p.bonusSocks ? 1 : 0) >= 2, g.p.items.join(','));
  check('special ready from the start', !!g.special);
  check('no Zanta and no scheduled bosses', g.bossPlan.length === 0);
  g.p.invuln = 1e9; step(g, 60, wander);
  check('stage 2 runs a minute', g.mode !== 'end' || run('Run').s === null, g.mode + ' ' + (g.result && g.result.reason));
  C.player.baseTags; // noop
  // force the scenario done
  g.scnDone = true; g.bossAt = g.t + 0.01; g.p.invuln = 999;
  step(g, 0.2, idle);
  check('scenario done -> a stage boss', g.stageBossOn && (g.bosses.some((b) => b.stageBoss) || !!g.zanta), g.stageBossId);
  for (let k = 0; k < 10; k++) { for (const b of g.bosses.slice()) if (!b.dead) { b.hp = 0.1; run('damageEnemy')(g, b, 5, true); } step(g, 0.2, idle); }
  check('boss beaten -> STAGE CLEAR', g.stageDone, g.bosses.map((b) => b.name + ':' + b.dead).join(','));
  step(g, 3, idle);
  check('stage clear -> sweep', !!g.sweep);
});

// ---- scenarios ----
for (const [stage, ids] of [[1, ['supply', 'rescue']], [2, ['escort', 'hold']], [3, ['extract', 'fires']]]) {
  for (const id of ids) safe('scenario ' + id, () => {
    run('Run').start(base('survivor'));
    run('Run').s.idx = stage;
    const d = C.story.stages[stage], old = d.scenarios; d.scenarios = [id];
    const g = run('Run').makeGame(); d.scenarios = old;
    check(id + ': started', g.scn && g.scn.id === id);
    g.p.invuln = 1e9;
    step(g, 45, wander);
    check(id + ': 45s without errors', true, g.mode);
    const t = run('scnTarget')(g);
    check(id + ': has an objective marker', !!t || g.scnDone, t && t.label);
  });
}
// supply run: carry all crates
safe('supply', () => {
  run('Run').start(base('survivor')); run('Run').s.idx = 1;
  const d = C.story.stages[1], old = d.scenarios; d.scenarios = ['supply'];
  const g = run('Run').makeGame(); d.scenarios = old; g.zombies.length = 0; g.p.invuln = 1e9;
  for (const c of g.scn.crates) { g.p.x = c.x; g.p.y = c.y; step(g, 0.1, idle); check('crate picked up', g.p.carrying === c); g.p.x = g.scn.home.x; g.p.y = g.scn.home.y; step(g, 0.1, idle); }
  check('supply run: all crates home -> objective done', g.scnDone, g.scn.got);
});
// escort: VIP tagged -> One of Us -> run over
safe('escort fail', () => {
  run('Run').start(base('survivor')); run('Run').s.idx = 2;
  const d = C.story.stages[2], old = d.scenarios; d.scenarios = ['escort'];
  const g = run('Run').makeGame(); d.scenarios = old; g.p.invuln = 1e9;
  run('tagHuman')(g, g.scn.vip, false);
  step(g, 30, idle);
  check('VIP tagged -> ONE OF US -> run ends', g.mode === 'end' && /VIP/.test(g.result.reason), g.result && g.result.reason);
  check('run result has a story score block', g.result.story && g.result.story.reached === 3);
});

// ---- rules ----
safe('demon', () => {
  run('Run').start(base('survivor')); run('Run').s.idx = 3;
  const g = run('Run').makeGame();
  g.demonDone = true; let any = false;
  for (let i = 0; i < 400; i++) if (run('rollType')(g, null) === 'demon') any = true;
  check('no demon after its one possession', !any);
  g.demonDone = false; g.t = 400; for (const h of g.humans) h.dead = true; g.humans.length = 1; g.humans[0].dead = false;
  any = false; for (let i = 0; i < 400; i++) if (run('rollType')(g, null) === 'demon') any = true;
  check('no demon with fewer than 2 humans', !any);
});
safe('gingerbread', () => {
  run('Run').start(base('survivor')); run('Run').s.idx = 1;
  const g = run('Run').makeGame(); g.zombies.length = 0;
  const b = run('spawnBoss')(g, 'gingerbread', { stageBoss: true });
  b.hp = 0.1; run('damageEnemy')(g, b, 5, true);
  const kids = g.bosses.filter((x) => !x.dead && x.gen === 1);
  check('gingerbread splits into 3', kids.length === 3, kids.length);
  for (const k of kids) { k.hp = 0.1; run('damageEnemy')(g, k, 50, true); }
  check('each kid splits again (9 crumbs)', g.bosses.filter((x) => !x.dead && x.gen === 2).length === 9);
  for (const k of g.bosses.filter((x) => !x.dead)) { k.hp = 0.1; run('damageEnemy')(g, k, 50, true); }
  check('crumbs die for good', g.bosses.filter((x) => !x.dead).length === 0);
});
safe('oz', () => {
  run('Run').start(base('survivor')); run('Run').s.idx = 2;
  const g = run('Run').makeGame(); step(g, 0.1, idle);
  const n = g.humans.filter((h) => !h.dead).length, b = run('spawnOZ')(g, { stageBoss: true });
  check('the OZ is one of your squad', /\(OZ\)/.test(b.name) && g.humans.filter((h) => !h.dead).length === n - 1, b.name);
});
safe('items', () => {
  run('Run').start(base('survivor')); run('Run').s.idx = 1;
  const g = run('Run').makeGame(); g.zombies.length = 0; const p = g.p;
  p.items = ['riot', 'martyr']; p.antidote = true; p.armor = false;
  g.tagBy = 'tank'; run('tagPlayer')(g, false);
  check('riot armor blocks a tank tag first', !p.items.includes('riot') && p.antidote && g.phase === 1);
  p.invuln = 0; g.tagBy = 'basic'; run('tagPlayer')(g, false);
  check('then the antidote', !p.antidote && g.phase === 1);
  p.invuln = 0; run('tagPlayer')(g, false);
  check('then MARTYR', p.martyrT > 0 && g.phase === 1);
  step(g, C.shop.martyrSec + 0.5, idle);
  check('martyr ends in turning (and the run)', g.phase === 2 || g.mode === 'end' || g.superDone);
});
safe('characters', () => {
  for (const ch of C.meta.characters) {
    run('Run').start(base(ch.id)); run('Run').s.idx = 1;
    const g = run('Run').makeGame(); g.p.invuln = 1e9;
    step(g, 25, (i) => ({ ...wander(i), special: i % 200 === 0, sock: i % 90 === 0 }));
    check(ch.id + ': plays 25s with specials and socks', g.mode !== 'end' || /before you got there/.test(g.result.reason), g.result && g.result.reason);
    if (ch.id === 'ninja') check('ninja carries 10 socks and has no blaster upgrades', run('sockCarry')(g) >= 10 && !run('pickChoices')(g).some((c) => c.id === 'blaster'));
  }
});
safe('krampus cutscene', () => {
  run('Run').start(base('survivor')); run('Run').s.idx = 1;
  const g = run('Run').makeGame(); g.p.invuln = 1e9; step(g, 0.2, idle);
  run('summonKrampus')(g);
  check('first Krampus plays a cutscene', g.cut && g.cut.kind === 'krampus');
  step(g, 9, idle);
  check('cutscene ends', !g.cut);
  g.krampus = null; run('summonKrampus')(g);
  check('second Krampus: no cutscene', !g.cut);
});
safe('long', () => {
  for (const idx of [1, 2, 3]) {
    run('Run').start(base('survivor')); run('Run').s.idx = idx;
    const g = run('Run').makeGame();
    step(g, 200, wander);
    check('stage ' + (idx + 1) + ': 200s random play without errors', true, g.mode + ' t=' + Math.round(g.t));
  }
  const g = run('newGame()'); step(g, 120, wander);
  check('classic still runs', true);
});
safe('zdtm standalone', () => {
  const r = base('survivor'); r.zdtm = run('newZdtmMatch')({ bestOf: 3, map: 'garage', maps: ['garage', 'gym', 'quad'], team: 'blue', cls: 'seagull' }); r.stage = 'garage';
  let g = run('newGame')(r);
  check('standalone ZDTM skips the pick when chosen', g.mode === 'playing' && g.p.team === 'blue');
  step(g, 120, wander);
  check('standalone ZDTM round plays 2 min', true, g.mode + ' red ' + g.humans.filter((h) => h.team === 'red').length + ' blue ' + g.humans.filter((h) => h.team === 'blue').length + ' z ' + g.zombies.length);
});
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

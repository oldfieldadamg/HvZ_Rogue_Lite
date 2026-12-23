// V23 checks: node tests/v23.js  (a saved run continues exactly like the original, in every mode)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); };
const [SI, SN] = (process.env.SHARD || '0/1').split('/').map(Number); let partN = 0;
const safe = (name, fn) => { if (partN++ % SN !== SI) return; try { fn(); } catch (e) { check(name + ' (no exception)', false, e.stack.split('\n').slice(0, 4).join(' | ')); } };
const box = {};
const ctx = { console, performance: { now: () => 0 }, localStorage: { getItem: (k) => (k in box ? box[k] : null), setItem: (k, v) => { box[k] = String(v); }, removeItem: (k) => { delete box[k]; } }, location: { hostname: 'localhost', search: '' }, navigator: {} };
vm.createContext(ctx);
vm.runInContext(['config.js', 'theme.js', 'storage.js', 'meta.js', 'game.js', 'ai.js', 'stages.js', 'vs.js', 'bosses.js', 'run.js', 'scenarios.js', 'cutscene.js', 'zdtm.js', 'weather.js', 'resume.js'].map(read).join('\n;\n'), ctx);
const run = (c) => vm.runInContext(c, ctx), Re = run('Resume'), Run = run('Run'), Seed = run('Seed'), Theme = run('Theme');
run(/function fmtTime[^]*?\n}/.exec(read('render.js'))[0]);
run("CONFIG.intros.on = 0; Meta.p = Meta.blank(); Meta.name = ''; var seedRnd = (n) => { const r = mulberry32(n); Math.random = r; }");
const settle = (g) => { if (g.mode === 'levelup') run('chooseUpgrade')(g, 0); else if (g.mode === 'chest') { g.chestOpen.t = 2; run('closeChest')(g); } else if (g.mode === 'intro') { g.intro.t = 2; run('closeIntro')(g); } else if (g.mode === 'brief') { g.brief.t = 1; run('closeBrief')(g); } else if (g.mode === 'zpick') run('zdtmPick')(g, 'red', 'meowser'); };
const play = (g, sec, from) => { for (let i = 0; i < sec * 60 && !['end', 'shop', 'next', 'znext'].includes(g.mode); i++) { const a = (from + i) / 90; run('updateGame')(g, 1 / 60, { mx: Math.cos(a), my: Math.sin(a), firing: true, aim: null, aimDown: false, special: i % 600 === 5, sock: i % 400 === 9, sprint: i % 300 < 60 }); settle(g); g.sfx && (g.sfx.length = 0); } return g; };
// the same run twice: once straight on, once through a save, with the same dice afterwards
const twins = (name, make, before, after) => safe(name, () => {
  run('seedRnd')(7); const g = play(make(), before, 0), S = Run.s, text = Re.pack({ g, run: S });
  const c = Re.unpack(text), again = Re.pack(c); check(name + ': nothing is lost in the save', again === text, Math.round(text.length / 1024) + ' kB, ' + g.mode + ' at ' + Math.round(g.t) + 's, ' + g.zombies.length + ' zombies');
  run('seedRnd')(99); play(g, after, 1); const A = Re.pack({ g, run: Run.s });
  Run.s = c.run; run('seedRnd')(99); play(c.g, after, 1); const B = Re.pack({ g: c.g, run: Run.s });
  check(name + ': plays on exactly the same', A === B, c.g.mode + ' at ' + Math.round(c.g.t) + 's, phase ' + c.g.phase); Run.s = null;
});
const story = (idx) => () => { Seed.set('SNOWDAY'); let g = Run.start(Seed.runConfig()); for (let i = 0; i < idx; i++) g = Run.advance(g); g.p.invuln = 45; return g; };
const classic = (tough) => () => { const g = run('newGame')(run('defaultRun')()); if (tough) g.p.invuln = tough; return g; };
twins('classic', classic(1e9), 100, 40);
twins('classic, turned into a zombie', () => { const g = classic(0)(); g.p.invuln = 0; return g; }, 240, 30);
twins('ZTDM', story(0), 40, 40);
for (const i of [1, 2, 3]) twins('campaign stage ' + (i + 1), story(i), 8, 60);
// ---- the save slot
safe('slot', () => {
  run('seedRnd')(5); const g = story(2)(); play(g, 6, 0); Run.s.score = 1234; const f = g.fields;
  check('a run is saved', Re.save(g, 'story', 3, 'Talon 7') && g.fields === f, Math.round(box['hvz-run-v1'].length / 1024) + ' kB, ' + Re.info.label);
  const was = JSON.stringify([g.p.x, g.t, g.zombies.length, g.humans.map((h) => h.name)]);
  Run.s = null; Seed.set('OTHER'); Theme.set(!Theme.xmas, false); const other = Theme.xmas; Re.info = undefined;          // a fresh page, other theme
  const r = Re.load(); check('and comes back: run, campaign, seed, theme and name', r && was === JSON.stringify([r.g.p.x, r.g.t, r.g.zombies.length, r.g.humans.map((h) => h.name)]) && Run.s.score === 1234 && Seed.code === 'SNOWDAY' && Theme.xmas !== other && r.name === 'Talon 7' && r.kind === 'story');
  check('its map and characters are the real ones', r.g.stage === run('STAGES').find((s) => s.id === r.g.stage.id) && run('CONFIG').meta.characters.includes(r.g.char));
  play(r.g, 10, 0); check('and it plays on', r.g.t > g.t + 3 || r.g.mode !== 'playing', r.g.mode);
  let n = 0; Re.key = ''; const w = (m, ph, p) => Re.watch({ mode: m, phase: ph }, p, () => n++);
  w('playing', 1, false); w('playing', 1, false); check('saved at the start, not every frame', n === 1); w('levelup', 1, false); w('playing', 1, false); check('saved at a level-up', n === 2, n); w('playing', 2, false); check('saved when you are turned', n === 3, n); w('playing', 2, true); check('saved when paused', n === 4, n);
  w('end', 2, false); check('gone once the run ends', !box['hvz-run-v1'] && Re.peek() === null);
  g.mode = 'end'; check('a finished run is never saved', !Re.save(g, 'story', 3, '') && !box['hvz-run-v1']); g.mode = 'playing';
  Re.save(g, 'story', 3, ''); box['hvz-run-v1'] = box['hvz-run-v1'].replace(/"v":"V\d+"/, '"v":"V1"'); Re.info = undefined; check('a run of another version is not opened, and says so', Re.peek() === null && /V1 /.test(Re.note) && !box['hvz-run-v1'], Re.note);
  Re.save(g, 'story', 3, ''); box['hvz-run-v1'] = box['hvz-run-v1'].slice(0, -500); Re.info = undefined; check('a damaged save does no harm', Re.load() === null && !box['hvz-run-v1']);
});
safe('storage full', () => { const g = classic(0)(), set = ctx.localStorage.setItem; ctx.localStorage.setItem = () => { throw new Error('full'); }; const f = g.fields; check('a full phone does not stop the game', Re.save(g, 'classic', 3, '') === false && g.fields === f); ctx.localStorage.setItem = set; });
safe('both themes', () => { for (const x of [true, false]) { Theme.set(x, false); run('seedRnd')(3); const g = play(classic(1e9)(), 20, 0); Re.save(g, 'classic', 3, ''); Re.info = undefined; const r = Re.load(); check('classic in the ' + (x ? 'Christmas' : 'normal') + ' theme', r && r.g.stage === g.stage && Run.s === null); } });
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;

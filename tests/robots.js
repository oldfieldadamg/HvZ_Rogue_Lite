// Robot players: node tests/robots.js <first> <last> [seconds]   (not part of all.js: a bug hunt, minutes long)
// Every number is one complete run with its own mode, map, character, mission, boss, weather, theme and habits.
// The same number always plays the same run, so a problem can be replayed: node tests/robots.js 123 123
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const box = {};
const ctx = { console, performance: { now: () => 0 }, localStorage: { getItem: (k) => (k in box ? box[k] : null), setItem: (k, v) => { box[k] = String(v); }, removeItem: (k) => { delete box[k]; } }, location: { hostname: 'localhost', search: '' }, navigator: {}, setTimeout: () => 0, clearTimeout: () => 0 };
vm.createContext(ctx);
vm.runInContext(['config.js', 'theme.js', 'storage.js', 'meta.js', 'game.js', 'ai.js', 'stages.js', 'vs.js', 'bosses.js', 'run.js', 'scenarios.js', 'cutscene.js', 'zdtm.js', 'weather.js', 'resume.js'].map(read).join('\n;\n') + '\n;' + /function fmtTime[^]*?\n}/.exec(read('render.js'))[0], ctx);
const run = (c) => vm.runInContext(c, ctx), Re = run('Resume'), Run = run('Run'), Seed = run('Seed'), Theme = run('Theme'), Weather = run('Weather'), C = run('CONFIG'), Meta = run('Meta'), STAGES = run('STAGES');
C.leaderboard.remoteUrl = ''; Meta.p = Meta.blank(); run('var seedRnd = (n) => { Math.random = mulberry32(n); }; Meta.allChars = 1'); C.meta.allChars = 1;
const [A, B, SEC] = [+process.argv[2] || 1, +process.argv[3] || +process.argv[2] || 20, +process.argv[4] || 1e9], t0 = Date.now();
const BOSS = Object.keys(C.bosses).filter((k) => k !== 'schedule').concat('zanta'), SCN = Object.keys(C.scenarios), found = {}, stats = {};
const F = {}; for (const f of ['updateGame', 'newGame', 'chooseUpgrade', 'closeChest', 'closeIntro', 'closeBrief', 'closeClear', 'leaveShop', 'buyItem', 'turnChoice', 'zdtmPick', 'zdtmNext', 'scnTarget', 'steerDir', 'newZdtmMatch', 'useItem', 'rerollChoices', 'skipLevel']) F[f] = run(f);

function play(n) {
  const R = run('mulberry32')(n * 7919 + 13), pick = (l) => l[Math.floor(R() * l.length)], chance = (p) => R() < p;
  run('seedRnd')(n); for (const k in box) delete box[k];
  const mode = pick(['campaign', 'campaign', 'campaign', 'classic', 'ztdm']), god = chance(0.6), W = Weather.KINDS;
  Theme.set(chance(0.5), false); C.intros.on = chance(0.3) ? 1 : 0; Meta.p = Meta.blank(); Meta.p.sel = pick(C.meta.characters).id; Meta.mode = chance(0.25) ? 'hardcore' : 'upgrades'; Meta.p.stage = pick(STAGES).id; Meta.p.best = {};
  if (chance(0.4)) for (const u of C.meta.upgrades) Meta.p.up[u.id] = Math.floor(R() * (u.max + 1));
  Weather.force = { kind: chance(0.7) ? pick(W) : null, day: chance(0.5) ? chance(0.5) : null }; Run.s = null;
  let g, start = 0; const saves = chance(0.4), plan = [0, 1, 2].map(() => ({ scn: pick(SCN), boss: pick(BOSS) }));
  if (mode === 'campaign') { Seed.set('ROBOT' + n); Seed.plan.stages = plan; g = Run.start(Seed.runConfig()); start = pick([0, 1, 2, 3]); for (let i = 0; i < start; i++) g = Run.advance(g); }
  else if (mode === 'ztdm') { const maps = C.zdtm.maps.slice(), r = Meta.runConfig(); r.zdtm = F.newZdtmMatch({ bestOf: pick([3, 5]), map: maps[0], maps }); r.stage = maps[0]; g = F.newGame(r); }
  else { const r = Meta.runConfig(); r.stage = Meta.p.stage; g = F.newGame(r); }
  const what = () => ['#' + n, mode, g.stage.id, Theme.xmas ? 'xmas' : 'normal', Meta.p.sel, Meta.mode, god ? 'god' : '', g.story ? 'stage' + (g.storyIdx + 1) + ' ' + (g.scn && g.scn.id) + ' vs ' + plan[g.storyIdx - 1].boss : '', g.wx && g.wx.kind, 't=' + Math.round(g.t), 'phase' + g.phase, g.mode].join(' ');
  const bug = (kind, more) => { const k = kind.replace(/[\d.]+/g, 'N').slice(0, 110); (found[k] = found[k] || []).push(what() + (more ? ' | ' + more : '')); };
  let total = 0, wander = { x: 0, y: 0, t: 0 }, still = 0, lastP = null, idleT = 0, lastMode = '', objT = 0; const spots = new Map();
  const D = 1 / 30, limit = 2400;
  for (let i = 0; i < limit / D; i++) {
    total += D;
    if (g.mode !== lastMode) { idleT = 0; lastMode = g.mode; } else if (g.mode !== 'playing') { idleT += D; if (idleT > 12) { bug('stuck on card: ' + g.mode); return; } }
    const p = g.p;
    if (g.mode === 'end') break;
    if (g.mode === 'levelup') { if (chance(0.05)) F.rerollChoices(g); if (g.mode === 'levelup') { if (chance(0.03)) F.skipLevel(g); else F.chooseUpgrade(g, Math.floor(R() * 3)); if (g.mode === 'levelup' && !(g.choices && g.choices.length)) bug('level-up without choices'); if (g.mode === 'levelup') F.chooseUpgrade(g, 0); } }
    else if (g.mode === 'chest') { F.updateGame(g, D, {}); if (g.chestOpen && g.chestOpen.t > 2) F.closeChest(g); }
    else if (g.mode === 'intro') { F.updateGame(g, D, {}); if (g.intro && g.intro.t > 1) F.closeIntro(g); }
    else if (g.mode === 'brief') { F.updateGame(g, D, {}); F.closeBrief(g); }
    else if (g.mode === 'clear') { F.updateGame(g, D, {}); F.closeClear(g); }
    else if (g.mode === 'shop') { for (let k = 0; k < 3; k++) F.buyItem(g, pick(C.shop.items).id); F.leaveShop(g); }
    else if (g.mode === 'turnpick') { F.updateGame(g, D, {}); F.turnChoice(g, chance(0.7)); }
    else if (g.mode === 'zpick') F.zdtmPick(g, pick(['red', 'blue']), pick(['meowser', 'seagull']));
    else if (g.mode === 'next') { const x = Run.advance(g); if (!x) { bug('campaign ended in the shop'); return; } g = x; objT = 0; spots.clear(); continue; }
    else if (g.mode === 'znext') { g = F.zdtmNext(g); spots.clear(); continue; }
    else {
      if (god && g.phase === 1) { p.invuln = 5; p.stunT = 0; }
      // where to: the mission, the boss's side, a pickup, or a stroll
      let to = g.story && g.phase === 1 ? F.scnTarget(g) : null; const boss = (g.bosses || []).find((b) => !b.dead);
      if (!to && boss && g.phase === 1) { const a = Math.atan2(p.y - boss.y, p.x - boss.x) + 0.25; to = { x: boss.x + Math.cos(a) * 170, y: boss.y + Math.sin(a) * 170 }; if (to.x < 60 || to.y < 60 || to.x > C.arena.width - 60 || to.y > C.arena.height - 60) to = { x: C.arena.width / 2, y: C.arena.height / 2 }; }
      if (g.phase !== 1) { const h = g.humans.find((o) => !o.dead && o.state === 'active'); if (h) to = h; }
      if (!to) { if (total > wander.t) wander = { x: C.arena.width * (0.1 + 0.8 * R()), y: C.arena.height * (0.1 + 0.8 * R()), t: total + 6 }; to = wander; }
      const d = Math.hypot(to.x - p.x, to.y - p.y), v = d < 12 ? { x: 0, y: 0 } : F.steerDir(g, p, { x: Math.max(20, Math.min(C.arena.width - 20, to.x)), y: Math.max(20, Math.min(C.arena.height - 20, to.y)), spot: true });
      F.updateGame(g, D, { mx: v.x, my: v.y, firing: true, aim: null, aimDown: false, special: chance(0.004), sock: chance(0.01), reload: chance(0.002), sprint: chance(0.4) });
      if (chance(0.001)) F.useItem(g, 0);
      if (g.sfx) g.sfx.length = 0;
      if (i % 30 === 0 && g.mode === 'playing') {                                    // once a second: is everything where it should be?
        const bad = (o) => !Number.isFinite(o.x) || !Number.isFinite(o.y), out = (o, m) => o.x < -m || o.y < -m || o.x > C.arena.width + m || o.y > C.arena.height + m;
        for (const [nm, list] of [['player', [p]], ['zombie', g.zombies], ['human', g.humans], ['boss', g.bosses || []], ['dart', g.darts], ['bullet', g.bullets]]) for (const o of list) { if (bad(o)) { bug('NaN position: ' + nm + ' ' + (o.type || o.boss || '')); return; } if (!out(o, nm === 'bullet' ? 600 : 80)) o.robOut = 0; else if (!o.dead && (o.robOut = (o.robOut || 0) + 1) > 15) { bug('outside the map: ' + nm + ' ' + (o.type || o.boss || '') + ' ' + (o.state || ''), Math.round(o.x) + ',' + Math.round(o.y)); o.dead = true; } }
        if (!Number.isFinite(p.ammo) || p.ammo < 0) { bug('bad ammo ' + p.ammo); return; }
        for (const [nm, k] of [['zombies', 420], ['floaters', 300], ['confetti', 4000], ['bullets', 900], ['darts', 4000], ['fx', 3000], ['prints', 4000]]) if (g[nm] && g[nm].length > k) { bug('list keeps growing: ' + nm, g[nm].length); return; }
        // somebody who wants to move and does not get anywhere for 25 s
        for (const o of g.zombies.concat((g.bosses || []).filter((b) => !b.dead))) {
          const free = (o.state === 'active' || o.boss) && !(o.stunT > 0) && !o.planted && !o.hidden && !(o.hideT > 0), s = spots.get(o);
          if (!free || !s || Math.hypot(o.x - s.x, o.y - s.y) > 24) spots.set(o, { x: o.x, y: o.y, t: g.t }); else if (g.t - s.t > 25 && Math.hypot(o.x - p.x, o.y - p.y) > 120) { bug('stands still 25 s: ' + (o.boss || 'zombie ' + o.type) + (o.target ? ' (has a target)' : ''), Math.round(o.x) + ',' + Math.round(o.y)); s.t = Infinity; }
        }
        if (lastP && Math.hypot(p.x - lastP.x, p.y - lastP.y) < 4 && d > 60 && to.label !== 'TRAPPED' && !(p.stunT > 0) && !g.cut && !(g.zr && g.zr.phase === 'pre')) { if (++still === 12) bug('player cannot get to: ' + (to.label || 'spot'), Math.round(p.x) + ',' + Math.round(p.y) + ' -> ' + Math.round(to.x) + ',' + Math.round(to.y)); } else still = 0; lastP = { x: p.x, y: p.y };
        if (god && g.story && g.phase === 1 && g.t > 1000) { bug('stage not finished after 1000 s: ' + (g.scnDone ? 'boss ' + (boss ? boss.boss : 'missing') : g.scn.id)); return; }
      }
      if (saves && chance(0.0012) && !Re.over(g)) {
        const before = Re.pack({ g, run: Run.s }); if (Re.pack(Re.unpack(before)) !== before) bug('save is not complete');
        if (!Re.save(g, mode, 3, 'Robot')) { bug('run could not be saved'); } else { Re.info = undefined; const f = g.fields, r = Re.load(); if (!r) { bug('run could not be opened: ' + Re.note); return; } g = r.g; if (mode === 'campaign') Seed.plan.stages = plan; spots.clear(); stats.saves = (stats.saves || 0) + 1; }
      }
    }
  }
  if (g.mode !== 'end') bug('run never ends'); else { const k = mode + (g.result && g.result.win ? ' won' : ' lost'); stats[k] = (stats[k] || 0) + 1; if (!g.result) bug('ended without a result'); else for (const f of ['humanSec', 'tally']) if (!Number.isFinite(g.result[f])) bug('result ' + f + ' is ' + g.result[f]); try { const w = Meta.award(g); if (!Number.isFinite(w.earned) || w.earned < 0) bug('Brains earned: ' + w.earned); } catch (e) { bug('award: ' + e.message); } }
  stats.minutes = Math.round((stats.minutes || 0) + total / 60);
}
let done = 0, at = A;
for (; at <= B && (Date.now() - t0) / 1000 < SEC; at++) { try { play(at); done++; } catch (e) { const k = 'CRASH ' + e.message + ' @ ' + (e.stack.split('\n').find((l) => /at (\w+)/.test(l)) || '').trim().split(' (')[0]; (found[k] = found[k] || []).push('#' + at + ' ' + e.stack.split('\n').slice(1, 4).map((l) => l.trim().split(' (')[0]).join(' < ')); } }
console.log(JSON.stringify({ first: A, next: at, done, stats, found }));

// V26 checks: node tests/v26.js  (ZTDM timing and humans, touch stick, easier stage 2)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); };
const [SI, SN] = (process.env.SHARD || '0/1').split('/').map(Number); let partN = 0;
const safe = async (name, fn) => { if (partN++ % SN !== SI) return; try { await fn(); } catch (e) { check(name + ' (no exception)', false, e.stack.split('\n').slice(0, 4).join(' | ')); } };
// the pretend phone and the hand-played world are the ones from tests/v25.js
const V25 = read('tests/v25.js').replace(/\r\n/g, '\n'), cut = (a, b) => { const i = V25.indexOf(a), j = V25.indexOf(b, i); if (i < 0 || j < 0) throw new Error('v25.js changed: ' + a); return V25.slice(i, j); };
const { app, world } = new Function('read', 'vm', 'globalThis', cut('const FILES = ', 'const cover = ') + cut('  const world = () => {', '\n  };\n') + '\n  };\nreturn { app, world };')(read, vm, globalThis);

(async () => {
  // ---- part 1: timing, credit, antidote
  const match = (W, mode) => { W.Meta.mode = mode || 'upgrades'; W.Seed.set('TESTER'); const g = W.Run.start(W.Seed.runConfig()); W.run('zdtmPick')(g, 'red', 'meowser'); return g; };
  const live = (W, g) => { for (let i = 0; i < 400 && g.zr.phase !== 'live'; i++) W.one(g); };
  await safe('ZTDM clock', () => {
    const W = world(), Z = W.C.zdtm, g = match(W); live(W, g); g.p.invuln = 1e9; const n = (t) => g.zombies.filter((z) => z.type === t && !z.dead).length;
    check('rounds are 3 minutes, heavies at 2:00, noodles and shields from 1:15', Z.roundSec === 180 && Z.tankAt === 120 && Z.extrasFromSec === 75);
    g.zdT = 119.5; W.one(g); check('no tank before 2:00', n('tank') === 0); g.zdT = 120; W.one(g); check('two tanks and one boomer at 2:00', n('tank') === 2 && n('boomer') === 1, n('tank') + ' ' + n('boomer'));
    g.zdT = 179.99; W.one(g); W.one(g); check('the round is over at 3:00', g.zr.phase === 'post' && g.zdtm.rounds.length === 1);
    const M = W.run('newZdtmMatch')({ story: true, team: 'red' }), over = (l) => { const m = Object.assign({}, M, { rounds: [], wins: { red: 0, blue: 0 }, over: false, winner: null }); g.zdtm = m; m.team = 'red'; for (const w of l) W.run('zdRoundOver')(g, w, 1, 0); return m; };
    check('two in a row end the match, 1-1 goes to a third', over(['red', 'red']).over && !over(['red', 'blue']).over && over(['red', 'blue', 'blue']).winner === 'blue');
  });
  await safe('win credit', () => {
    const W = world(), pay = (winner, o) => { o = o || {}; const g = match(W, o.mode); live(W, g); g.zdtm.winner = winner; if (o.zombie) g.p.needBase = false; W.Run.s.creds = 0; if (o.alone) { g.zdtm.story = false; } g.sweep = { t: 0.001, got: o.darts || 0 }; g.credFound = 0; g.darts.length = 0; g.mode = 'playing'; W.run('updateSweep')(g, 0.01); return W.Run.s.creds; };
    check('a won match pays 1 credit even with an empty sweep', pay('red') === 1, pay('red')); check('on top of the darts', pay('red', { darts: 50 }) === 3); check('a loss or a draw pays nothing extra', pay('blue', { darts: 50 }) === 2 && pay('draw') === 0);
    check('hardcore gets it too', pay('red', { mode: 'hardcore', darts: 30 }) === 2, pay('red', { mode: 'hardcore', darts: 30 })); check('a separate ZTDM match has no credit', pay('red', { alone: 1 }) === 0);
    // the whole way: win while you are a zombie, sweep, bag, shop
    const g = match(W); live(W, g); g.phase = 2; g.zdtm.rounds.push({ winner: 'red' }); g.zdtm.wins.red = 1; W.run('zdRoundOver')(g, 'red', 3, 0); W.Run.s.creds = 0; W.step(g, 30, () => g.mode !== 'shop'); check('won as a zombie: still paid, and the shop opens', g.mode === 'shop' && g.bag.win === 1 && W.Run.s.creds >= 1, g.mode + ' ' + W.Run.s.creds);
  });
  await safe('antidote', () => {
    const W = world(), g = match(W), shop = (h) => { W.run('openShop')(h); return h.shop.offer; }; let all = 0, six = 0; const seen = new Set();
    for (let i = 0; i < 40; i++) { const o = shop(g); if (o.includes('antidote')) all++; if (new Set(o).size === 6) six++; o.forEach((x) => seen.add(x)); }
    check('the antidote is always for sale after ZTDM, with five others', all === 40 && six === 40, all + ' ' + six); check('the other slots stay random', seen.size === W.C.shop.items.length, seen.size);
    const h = W.camp('supply', 'zena', 1); let n = 0; for (let i = 0; i < 60; i++) if (shop(h).includes('antidote')) n++; check('later shops are random', n > 15 && n < 55, n); check('it still costs a credit', (() => { W.run('openShop')(g); W.Run.s.creds = 0; return !W.run('buyItem')(g, 'antidote') && !g.p.antidote; })());
  });
  // ---- part 2: the humans
  await safe('paintball', () => {
    const W = world(), Z = W.C.zdtm; let far = 0, tot = 0, most = 0, bad = 0, hid = 0, shots = 0; const roles = {};
    for (let k = 0; k < 3; k++) {
      W.run('__r')(k + 11); const g = match(W); if (!k) for (const h of g.humans) if (h.team === 'blue') roles[h.role] = (roles[h.role] || 0) + 1; live(W, g); g.p.invuln = 1e9; const at = new Map(g.humans.map((h) => [h, h.x]));
      W.step(g, 4); for (const h of g.humans) if (h.state === 'active') { tot++; if (Math.abs(h.x - at.get(h)) > 300) far++; }
      { const q = W.run('freeSpot')(g, W.C.arena.width / 2, W.C.arena.height / 2, 0, 200, 12); g.p.x = q.x; g.p.y = q.y; }      // in the middle of it
      W.step(g, 50, () => { if (g.zr.phase !== 'live') return false; const on = g.humans.filter((h) => !h.dead && h.state === 'active' && h.team !== g.p.team && h.tgt === g.p).length; if (g.phase === 1) most = Math.max(most, on); for (const h of g.humans) { if (!Number.isFinite(h.x + h.y + h.face)) bad++; if (h.state === 'active' && h.cv && h.mem && h.tgt === h.mem) hid++; } shots = Math.max(shots, g.bullets.length); });
    }
    check('three back, three flank, four front', roles.back === 3 && roles.flank === 3 && roles.front === 4, JSON.stringify(roles)); check('GO: most of them run far up the field in 4 seconds', far / tot > 0.6, far + '/' + tot);
    check('never more than two enemies after you', most <= Z.npcOnPlayer && most > 0, most); check('they use cover, and shoot', hid > 100 && shots > 3, hid + ' ' + shots); check('nobody ends up nowhere', bad === 0, bad);
  });
  await safe('duel range', () => {
    const W = world(), g = match(W); live(W, g); g.obstacles.length = 0; g.nav = W.run('buildNav')(g.obstacles); g.fields.clear(); W.quiet(g); g.p.x = 200; g.p.y = 1900; g.p.team = 'red'; const a = g.humans.find((h) => h.team === 'red'), b = g.humans.find((h) => h.team === 'blue' && h.blaster === 6); g.humans = [a, b]; for (const h of g.humans) { delete h.role; delete h.pushT; delete h.edge; h.rushTo = null; } a.x = 1400; b.x = 1720; a.y = b.y = 900; a.stunT = 99;
    let shot = false; g.p.eff.cloak = 99; W.step(g, 6, () => { if (g.bullets.some((q) => q.src === b)) shot = true; return !shot; }); check('no cover, an old save without roles: closes in and shoots', shot, Math.round(Math.hypot(a.x - b.x, a.y - b.y)));
  });
  // ---- part 3: the stick
  await safe('stick', () => {
    const a = app(812, 375); a.play(); const I = a.run('Input'), g = a.g; let hits = 0; a.win.__bz = (ms) => { if (ms === 15) hits++; }; a.run('var bz0 = buzz; buzz = function (g, ms) { __bz(ms); return bz0(g, ms); }');
    const at = (d, up) => { a.move(1, 300 + (up ? 0 : d), 200 - (up ? d : 0)); a.frame(2); return [Math.hypot(I.move().x, I.move().y), !!I.joySprint]; };
    a.down(1, 300, 200); a.frame(1); let r = at(25); check('halfway: half speed', Math.abs(r[0] - 0.5) < 0.02 && !r[1], r[0]); r = at(50); check('50: full speed, no sprint', r[0] > 0.99 && !r[1]); r = at(95); check('95: still no sprint', r[0] > 0.99 && !r[1]);
    r = at(101); check('101: sprint', r[1]); r = at(90); check('90: still sprinting', r[1]); r = at(84); check('84: back to full speed without sprint', !r[1] && r[0] > 0.99, r[0]); check('one buzz where sprint starts', hits === 1, hits); a.up(1, 300, 200); a.frame(2);
    a.down(2, 40, 200); a.frame(1); a.move(2, 3, 200); a.frame(2); check('thumb down near the edge: the edge is sprint', !!I.joySprint && Math.hypot(I.move().x, I.move().y) > 0.99); a.up(2, 3, 200); a.frame(2); check('letting go stops it', !I.joySprint);
    a.down(3, 40, 200); a.frame(1); a.move(3, 120, 200); a.frame(2); check('the other way it is the normal distance', !I.joySprint); a.up(3, 120, 200); check('no errors', !a.errors.length, a.errors[0]);
  });
  // ---- part 4: stage 2
  await safe('stage 2', () => {
    const W = world(), S = W.C.story.stages, H = W.run('hordeSize'); check('the horde builds up from 12 to 18 by 4:00', H(S[1], 0) === 12 && H(S[1], 120) === 15 && H(S[1], 240) === 18 && H(S[1], 280) === 18);
    check('stages 3 and 4 are as they were', H(S[2], 0) === 30 && H(S[3], 0) === 38 && !S[2].ramp && !S[3].ramp); check('fast 1:30, noodles 2:30, spitters 3:20', S[1].types.fast === 90 && S[1].types.noodle === 150 && S[1].types.spitter === 200);
    check('level-ups cost the same in every stage (V27)', W.camp('supply', 'zena', 1).xpMult === 2.4 && W.camp('hold', 'mod', 2).xpMult === 2.4 && W.camp('fires', 'bfz', 3).xpMult === 2.4);
    const g = W.camp('supply', 'zena', 1), n = () => g.zombies.filter((z) => !z.dead && !z.debug).length; const n0 = n(); check('that is what is on the map', n0 <= 12 && n0 > 7, n0);
    const d = []; for (let k = 0; k < 12; k++) { W.run('__r')(k + 1); const q = W.camp('rescue', 'zena', 1), m = q.scn.mate; d.push(Math.hypot(m.x - q.p.x, m.y - q.p.y)); } const av = d.reduce((x, y) => x + y, 0) / d.length; check('the trapped squad-mate is about a third closer', av > 700 && av < 1150, Math.round(av)); check('and out in 4 seconds', W.C.scenarios.rescue.breakSec === 4);
  });
  await safe('tip and stats', () => {
    const W = world(), T = W.C.tips, end = (by, o) => { const g = W.camp('supply', 'zena', 1); if (by) { g.tagBy = by; W.run('becomeZombie')(g, by === 'zanta'); } W.run('finishStory')(g, !!(o && o.win), 'x'); return g; };
    const can = Object.keys(W.C.zombies.types).filter((t) => t !== 'sapper').concat(Object.keys(W.C.bosses).filter((b) => b !== 'schedule'), ['zanta', 'squad-mate', 'possessed', 'martyr', 'conga', 'elite']), none = can.filter((by) => !end(by).result.tip);
    check('there is a tip for everything that can tag you', !none.length, none.join()); check('the right one', end('noodle').result.tip === T.noodle && end('bfz').result.tip === T.boss); check('mission failed: a mission tip', end(null).result.tip === T.fail); check('no tip after a win, or for something unknown', !end(null, { win: 1 }).result.tip && end('toString').result.tip === '');
    const g = W.beaten('rescue'); W.step(g, 1, () => g.mode !== 'clear'); check('missions you passed are in the stats', JSON.stringify(W.run('runStats')(g).run.passed) === '["rescue"]', JSON.stringify(W.run('runStats')(g).run.passed));
  });
  for (const [w, h] of [[812, 375], [568, 320], [375, 667]]) await safe('screens ' + w, () => {
    const a = app(w, h); a.act('story'); if (a.btn('seedgo')) a.act('seedgo'); const g = a.g; g.mode = 'bag'; g.bag = { t: 3, darts: 95, creds: 3, chests: 2, win: 1 }; a.frame(2); check(w + 'x' + h + ': the sweep screen with a win draws', !a.errors.length, a.errors[0]);
    g.mode = 'end'; g.result = { win: false, reason: 'A noodle zombie tagged you', humanSec: 300, score: 1234, saved: true, tip: a.run('CONFIG.tips.tank'), brains: { earned: 5, total: 10 }, story: { score: 1, zdtmWins: 2, zdtmTags: 3, stages: 0, bosses: 0, brains: 4, creds: 1, zTags: 2, reached: 2, stageName: 'The Park' } }; a.frame(2); check(w + 'x' + h + ': the end screen with a tip draws', !a.errors.length, a.errors[0]);
  });
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();

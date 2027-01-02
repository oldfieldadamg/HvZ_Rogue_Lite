// V27 checks: node tests/v27.js  (harder: blasters by stage, sweeps, boss versions, squad, ZTDM; DEV tag)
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
  const titles = (W, g, n) => { const s = new Set(); for (let i = 0; i < n; i++) for (const c of W.run('pickChoices')(g)) s.add(c.id + '|' + c.title); return [...s]; };
  const at = (W, idx, gun) => { const g = W.camp(['', 'supply', 'hold', 'fires'][idx], 'zena', idx); g.level = 20; g.p.blaster = gun; return g; };
  await safe('blasters', () => {
    const W = world(), has = (g, t) => titles(W, g, 150).some((x) => x.startsWith('blaster|' + t));
    check('no Proton Pack in stage 2', !has(at(W, 1, 3), 'Proton')); check('the Stryfe and FDL-3 still are', has(at(W, 1, 1), 'Stryfe') && has(at(W, 1, 2), 'FDL-3'));
    const g = at(W, 2, 3); let every = true; for (let i = 0; i < 60; i++) if (!W.run('pickChoices')(g).some((c) => c.id === 'blaster')) every = false;
    check('stage 3: always a Proton Pack card until you have it', every); check('no MOAB in stage 3', !has(at(W, 2, 4), 'MOAB')); check('MOAB in stage 4', has(at(W, 3, 4), 'MOAB'));
    g.banished = { blaster: true }; check('unless you banished it', !has(g, 'Proton')); W.Meta.mode = 'upgrades'; const c = W.run('newGame')(W.Meta.runConfig()); c.level = 20; c.p.blaster = 3; check('classic: no stage lock', has(c, 'Proton'));
    check('both stay manual fire', W.C.blasters.filter((b) => b.manual).map((b) => b.id).join() === 'proton,moab');
  });
  await safe('sweeps', () => {
    for (const sup of [false, true]) {
      const W = world(), g = W.camp('supply', 'zena', 1); W.step(g, 1); W.quiet(g); for (let i = 0; i < 80; i++) g.gems.push({ x: g.p.x + i, y: g.p.y, xp: 5 }); W.run('startSweep')(g, sup); const l = g.level, x = g.xp; W.step(g, 4);
      check((sup ? 'super sweep' : 'dart sweep') + ': darts, no XP', g.gems.length === 0 && g.level === l && g.xp === x && g.sweep.got > 0, g.sweep.got);
    }
  });
  await safe('stage 2 weather', () => {
    const W = world(), Seed = W.Seed, kinds = [new Set(), new Set()], days = new Set();
    for (let i = 0; i < 40; i++) for (const k of [1, 2]) { W.Meta.mode = 'upgrades'; Seed.set('WX' + i); let g = W.Run.start(Seed.runConfig()); for (let j = 0; j < k; j++) g = W.Run.advance(g); kinds[k - 1].add(g.wx.kind); if (k === 1) days.add(g.wx.day); }
    check('stage 2: never any weather', [...kinds[0]].join() === 'none', [...kinds[0]].join()); check('but day and night', days.size === 2); check('stage 3 still has weather', kinds[1].size > 3, kinds[1].size);
  });
  await safe('boss versions', () => {
    const W = world(), T = W.C.bossTiers, boss = (id, idx) => { const g = W.camp(['', 'supply', 'hold', 'fires'][idx], id, idx); W.quiet(g); g.scnDone = true; g.bossAt = 0; W.step(g, 0.2); return [g, g.zanta || g.bosses[0]]; };
    const hp = [1, 2, 3].map((i) => boss('zena', i)[1]); check('John Zena gets tougher every stage', hp[0].maxHp === T.hp.zena[0] && hp[1].maxHp === T.hp.zena[1] && hp[2].maxHp === T.hp.zena[2] && hp[0].maxHp < hp[1].maxHp && hp[1].maxHp < hp[2].maxHp, hp.map((b) => b.name + ' ' + b.maxHp).join(', '));
    check('health goes up for every boss', Object.keys(T.hp).every((k) => T.hp[k][0] <= T.hp[k][1] && T.hp[k][1] < T.hp[k][2])); check('Zanta has his stage 4 health', boss('zanta', 3)[1].maxHp === T.hp.zanta[2]);
    check('stage 2 bosses have no shield', hp[0].ward === undefined); const [g, b] = boss('mod', 2); g.p.invuln = 1e9; b.wardT = 0; W.one(g); const h0 = b.hp; W.run('damageEnemy')(g, b, 50, true); check('shield up: nothing gets through', b.ward > 0 && b.hp === h0);
    g.obstacles.length = 0; g.p.socks = 2; b.x = g.p.x + 120; b.y = g.p.y; b.ward = 9; W.run('throwSock')(g, b); W.step(g, 1.5, () => b.ward > 0); check('a thrown sock breaks it, and hurts him', !(b.ward > 0) && b.hp < h0, b.hp + ' of ' + h0); b.stun = 0; b.wardT = 0; W.one(g); const up = b.ward > 0; W.step(g, 2.2, () => b.ward > 0); check('comes back later: it ran again', up); check('and it runs out by itself', !(b.ward > 0));
    W.run('Theme').set(true, false); const [k, c] = boss('gingerbread', 3);      // he only comes in Christmas mode, which the calendar ends on January 2
    W.run('damageEnemy')(k, c, 1e5, true); const kids = k.bosses.filter((o) => !o.dead && o.gen === 1); check('his kids grow with him, without shields', kids.length === 3 && kids[0].maxHp > 100 && kids[0].ward === undefined, kids[0] && kids[0].maxHp);
    const z = W.run('spawnBoss')(W.run('newGame')(W.Meta.runConfig()), 'zena', {}); check('classic bosses are unchanged', z.maxHp === W.C.bosses.zena.hp && z.tier === undefined);
    const S = W.C.story.stages; check('any mini boss in stages 2 to 4, Zanta only in 4', S.slice(1).every((d) => d.bosses.includes('zena') && d.bosses.includes('bfz')) && !S[1].bosses.includes('zanta') && !S[2].bosses.includes('zanta') && S[3].bosses.includes('zanta'));
  });
  await safe('squad', () => {
    const W = world(), g = W.camp('supply', 'zena', 1); W.step(g, 2); W.quiet(g); g.obstacles.length = 0; g.nav = W.run('buildNav')(g.obstacles); g.fields.clear(); g.p.x = 200; g.p.y = 900; for (const h of g.humans) { h.x = 180; h.y = 900 + Math.random() * 60; h.rogue = null; } g.runoffT = 99;
    W.step(g, 8, () => { g.zombies.length = 0; g.p.invuln = 9; }, { mx: 1, my: 0, firing: false, aim: null, aimDown: false }); const d = g.humans.filter((h) => !h.dead && h.state === 'active').map((h) => Math.hypot(h.x - g.p.x, h.y - g.p.y)); check('walk 8 seconds: the squad is still with you', d.length > 0 && Math.max(...d) < 300, d.map(Math.round).join());
  });
  await safe('turning', () => {
    let seen = 0, late = 0, n = 0;
    for (let k = 0; k < 2; k++) { const W = world(); W.run('__r')(k + 3); W.Meta.mode = 'upgrades'; W.Seed.set('TESTER'); const g = W.Run.start(W.Seed.runConfig()); W.run('zdtmPick')(g, 'red', 'meowser'); for (let i = 0; i < 400 && g.zr.phase !== 'live'; i++) W.one(g); const was = new Set();
      W.step(g, 90, () => { g.p.invuln = 9; if (g.zr.phase !== 'live') return false; for (const h of g.humans) if (h.state === 'tagged' && !h.dead) was.add(h); for (const h of [...was]) if (h.dead) { was.delete(h); n++; if (h.turnT >= W.C.zdtm.turnMaxSec) late++; else if (W.run('seenByHumans')(g, h)) seen++; } }); }
    check('tagged players turn where nobody sees them', n > 8 && seen <= n * 0.1, seen + ' seen, ' + late + ' out of time, of ' + n); check('hardly anybody runs out of time', late <= n * 0.25, late + '/' + n);
  });
  await safe('two tanks', () => {
    const W = world(); W.Meta.mode = 'upgrades'; W.Seed.set('TESTER'); const g = W.Run.start(W.Seed.runConfig()); W.run('zdtmPick')(g, 'red', 'meowser'); for (let i = 0; i < 400 && g.zr.phase !== 'live'; i++) W.one(g); g.p.invuln = 1e9;
    for (let i = 0; i < 6; i++) W.run('zdJoin')(g, 'tank', 120, i > 2); const t = g.zombies.filter((z) => z.type === 'tank' && !z.dead); check('ZTDM never has more than two tanks, and both hunt', t.length === 2 && t.every((z) => z.hunter), t.length);
  });
  await safe('chest levels', () => {
    const W = world(), g = W.camp('supply', 'zena', 1); W.step(g, 1); g.inv.w = { sentry: 1 }; g.inv.p = {}; g.p.sockLvl = W.C.sock.maxLevel; g.p.caneLvl = 0; const it = W.run('chestItem')(g); check('a chest says which level', it.desc === 'Lv 1 \u2192 2', it.desc);
    g.mode = 'playing'; g.choices = [{ id: 'w:sentry', title: 'old card' }]; g.mode = 'chest'; g.chestOpen = { t: 5, items: [] }; W.run('closeChest')(g); check('cards that were waiting are dealt again', g.choices.length === 3 && !g.choices.some((c) => c.title === 'old card'));
  });
  await safe('dev tag', () => {
    const a = app(812, 375), S = a.run('Store'), M = a.run('CONFIG').leaderboard.maxEntries, add = (name, score, dev) => S.addScore({ name, sec: 60, score, kind: 'run', mode: 'upgrades', dev }); S.hasRemote = () => false;
    add('Ann', 500); add('Ann', 900, true); add('Bob', 700); let e = S.board('run').entries; check('a dev run is listed and does not hide the real score', e.map((x) => x.name + (x.dev ? '*' : '')).join() === 'Ann*,Bob,Ann', e.map((x) => x.name + (x.dev ? '*' : '')).join());
    for (let i = 0; i < M + 3; i++) { add('P' + i, 1000 + i); add('D' + i, 2000 + i, true); } e = S.board('run').entries; check('dev runs take no place on the board', e.filter((x) => !x.dev).length === M && e.filter((x) => x.dev).length === 3);
  });
  await safe('bug report message', () => {
    const a = app(812, 375), S = a.run('Store'), B = a.run('Bug'); B.state = 'queued'; S.bugState = 'held'; check('refused: says so', /NOT sent/.test(B.status())); S.bugState = 'sent'; check('sent: says so', /^Sent/.test(B.status())); S.bugState = ''; check('still going: says so', /^Sending/.test(B.status()));
  });
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();

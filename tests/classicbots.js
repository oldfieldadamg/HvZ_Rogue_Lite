// Robot players for Classic: node tests/classicbots.js [runs] [skill 0..1] [root folder] ['{"path.in.CONFIG": value}']
// They dodge, collect, throw socks and pick upgrades like a person with a reaction time. Use them to compare versions, not to
// predict a person's score. Skill 0 = new player, 1 = good player. Not part of all.js.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const N = +process.argv[2] || 20, SK = process.argv[3] === undefined ? 1 : +process.argv[3], root = process.argv[4] || path.join(__dirname, '..'), patch = JSON.parse(process.argv[5] || '{}');
const box = {}, ctx = { console, performance: { now: () => 0 }, localStorage: { getItem: (k) => (k in box ? box[k] : null), setItem: (k, v) => { box[k] = String(v); }, removeItem: (k) => { delete box[k]; } }, location: { hostname: 'localhost', search: '' }, navigator: {}, setTimeout: () => 0, clearTimeout: () => 0, fetch: () => Promise.reject(new Error('offline')) };
vm.createContext(ctx);
vm.runInContext(['config.js', 'theme.js', 'storage.js', 'meta.js', 'game.js', 'ai.js', 'stages.js', 'vs.js', 'bosses.js', 'run.js', 'scenarios.js', 'cutscene.js', 'zdtm.js', 'weather.js'].map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n;\n'), ctx);
const run = (c) => vm.runInContext(c, ctx), C = run('CONFIG'), Meta = run('Meta');
C.leaderboard.remoteUrl = ''; C.visual.low = 1; Meta.p = Meta.blank(); run('Theme').set(false, false);
for (const k in patch) { const ks = k.split('.'), last = ks.pop(); ks.reduce((o, x) => o[x], C)[last] = patch[k]; }
const F = {}; for (const f of ['updateGame', 'newGame', 'chooseUpgrade', 'closeChest', 'pointBlocked', 'canTag', 'enemies', 'zombieSpeedScale', 'closeIntro', 'mulberry32', 'activeHumans']) F[f] = run('typeof ' + f + ' === "function" ? ' + f + ' : null');
const SKILL = [{ react: 0.34, look: 210, sock: 0.25, sprint: 130, greed: 1.5 }, { react: 0.2, look: 300, sock: 0.6, sprint: 120, greed: 1 }][SK];
const STG = (process.env.STAGES || 'yard,lake,lot,forest').split(',');

function play(n) {
  const R = F.mulberry32(n * 7919 + 13); ctx.__r = F.mulberry32(n * 31 + 7); run('Math.random = __r');
  Meta.p = Meta.blank(); Meta.p.sel = 'survivor'; Meta.mode = 'upgrades';
  if (process.env.SHOP) for (const u of C.meta.upgrades) Meta.p.up[u.id] = Math.round(u.max * +process.env.SHOP);
  const r = Meta.runConfig(); r.stage = STG[n % STG.length];
  const g = F.newGame(r), D = 1 / 30, A = C.arena; let inp = { mx: 0, my: 0 }, think = 0, tags = 0, had = 0, cards = 0; const mark = {};
  for (let i = 0; i < 1100 / D && g.mode !== 'end' && g.phase === 1; i++) {
    const p = g.p;
    if (g.mode === 'levelup') { const c = g.choices || []; cards++; let k = c.findIndex((x) => x.id === 'blaster'); if (k < 0) k = c.findIndex((x) => x.id === 'antidote' || x.id === 'armor'); if (k < 0 || R() < 0.25) k = Math.floor(R() * Math.max(1, c.length)); F.chooseUpgrade(g, k); if (!c.length) g.mode = 'playing'; continue; }
    if (g.mode === 'chest') { F.updateGame(g, D, {}); if (g.chestOpen && g.chestOpen.t > 1) F.closeChest(g); continue; }
    if (g.mode === 'intro') { F.updateGame(g, D, {}); if (g.intro) g.intro.t = 9; F.closeIntro(g); continue; }
    if (g.mode !== 'playing') { F.updateGame(g, D, {}); continue; }
    const now = (p.antidote ? 1 : 0) + (p.armor ? 1 : 0); if (now < had) tags++; had = now;
    for (const m of [120, 300, 480]) if (g.t >= m && !mark[m]) mark[m] = { al: F.activeHumans(g), bl: p.blaster, z: g.zombies.filter((z) => z.state === 'active').length };
    if ((think -= D) <= 0) {
      think = SKILL.react * (0.7 + R() * 0.6);
      const sc = F.zombieSpeedScale(g), T = [];
      for (const z of F.enemies(g)) { const tank = z.type && C.zombies.types[z.type].immortal; if (!F.canTag(z) && !(SK && tank && z.stun > 0)) continue; const d = Math.hypot(z.x - p.x, z.y - p.y); if (d < SKILL.look) T.push({ x: z.x, y: z.y, r: z.r + (z.reach || 0) + (SK && tank ? 45 : 0), s: z.speed * (z.big ? 1 : sc), big: z.zanta ? 2 : 1, d }); }
      let goal = null, gv = 0; const want = (o, v) => { const d = Math.hypot(o.x - p.x, o.y - p.y); const q = v / (80 + d); if (d < 700 && q > gv) { gv = q; goal = o; } };
      for (const o of g.gems) want(o, o.xp); for (const o of g.presents) want(o, o.kind === 'antidote' || o.kind === 'armor' ? 12 : 6); for (const o of g.chests) want(o, 14); for (const o of g.pickups) want(o, o.kind === 'coin1' ? 1 : 4); for (const o of g.sockDrops || []) want(o, 5);
      if (!goal) goal = { x: A.width / 2, y: A.height / 2 };
      const gd = Math.hypot(goal.x - p.x, goal.y - p.y) || 1, near = T.reduce((m, z) => Math.min(m, z.d - z.r), 999), spd = C.player.speed * (g.mods.speed || 1);
      const sprint = near < SKILL.sprint && p.stam > 8; let best = -1e9, bx = 0, by = 0;
      for (let k = 0; k <= 16; k++) {
        const a = k / 16 * 6.283, dx = k < 16 ? Math.cos(a) : 0, dy = k < 16 ? Math.sin(a) : 0; let v = (dx * (goal.x - p.x) + dy * (goal.y - p.y)) / gd * 6 * SKILL.greed;
        for (const tt of [0.25, 0.55, 0.95]) {
          const x = p.x + dx * spd * (sprint ? 1.5 : 1) * tt, y = p.y + dy * spd * (sprint ? 1.5 : 1) * tt;
          if (x < 40 || y < 40 || x > A.width - 40 || y > A.height - 40 || F.pointBlocked(g, x, y)) v -= 26;
          v -= Math.max(0, 260 - x) / 30 + Math.max(0, 260 - y) / 30 + Math.max(0, x - A.width + 260) / 30 + Math.max(0, y - A.height + 260) / 30;
          for (const z of T) { const zd = Math.hypot(x - z.x, y - z.y), gap = zd - z.r - 12 - z.s * tt * 0.8; if (gap < 0) v -= 30 * z.big * (1.2 - tt); else if (gap < 110) v -= (110 - gap) / 11 * z.big; }
        }
        v += (R() - 0.5) * (SK ? 4 : 8); if (v > best) { best = v; bx = dx; by = dy; }
      }
      const c150 = T.filter((z) => z.d < 170).length;
      inp = { mx: bx, my: by, firing: true, aim: null, aimDown: false, sprint, sock: c150 >= 3 && R() < SKILL.sock, special: c150 >= 3 && R() < SKILL.sock, reload: near > 260 && p.ammo < 4 && R() < 0.3 };
    }
    F.updateGame(g, D, inp); inp.sock = inp.special = inp.reload = false; if (g.sfx) g.sfx.length = 0;
  }
  const win = !!(g.result && g.result.win); return { win, t: g.t, by: win ? '' : g.turnedBy || '?', saves: tags, cards, kills: g.kills, mark, boss: g.bossKills || 0, zanta: !!g.zantaDead, blaster: C.blasters[g.p.blaster].id, al: F.activeHumans(g) };
}
const L = []; const t0 = Date.now(), off = +process.env.FROM || 1; for (let n = off; n < off + N; n++) L.push(play(n));
const avg = (f, l = L) => (l.length ? l.reduce((a, b) => a + f(b), 0) / l.length : 0).toFixed(1), by = {}; for (const r of L) if (!r.win) by[r.by] = (by[r.by] || 0) + 1;
const S = L.map((r) => r.t).sort((a, b) => a - b), q = (f) => Math.round(S[Math.floor((S.length - 1) * f)]), at = (m) => { const l = L.filter((r) => r.mark[m]); return l.length + ' alive, ' + avg((r) => r.mark[m].al, l) + ' squad, blaster ' + avg((r) => r.mark[m].bl, l) + ', ' + avg((r) => r.mark[m].z, l) + ' zombies up'; };
console.log(JSON.stringify({ runs: N, skill: SK, wins: L.filter((r) => r.win).length, sec: [q(0.1), q(0.5), q(0.9)], saves: avg((r) => r.saves), cards: avg((r) => r.cards), kills: avg((r) => r.kills), zantaDown: L.filter((r) => r.zanta).length, at2: at(120), at5: at(300), at8: at(480), by, ms: Math.round((Date.now() - t0) / N) }));

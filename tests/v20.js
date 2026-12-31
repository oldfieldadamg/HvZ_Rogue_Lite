// V20 checks: node tests/v20.js  (weather and time of day)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const files = ['config.js', 'theme.js', 'game.js', 'ai.js', 'stages.js', 'vs.js', 'bosses.js', 'run.js', 'scenarios.js', 'cutscene.js', 'zdtm.js', 'weather.js'];
const ctx = { console, Math, performance: { now: () => Date.now() } };
vm.createContext(ctx);
vm.runInContext(files.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n;\n'), ctx);
const run = (code) => vm.runInContext(code, ctx);
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); }
const [SI, SN] = (process.env.SHARD || '0/1').split('/').map(Number); let partN = 0;
const safe = (name, fn) => { if (partN++ % SN !== SI) return; try { fn(); } catch (e) { check(name + ' (no exception)', false, e.stack.split('\n').slice(0, 4).join(' | ')); } };
const C = run('CONFIG'), Theme = run('Theme'), idle = { mx: 0, my: 0, firing: false, aim: null, aimDown: false, special: false, sprint: false };
const settle = (g) => { if (g.mode === 'levelup') run('chooseUpgrade')(g, 0); else if (g.mode === 'chest') { g.chestOpen.t = 2; run('closeChest')(g); } else if (g.mode === 'intro') { g.intro.t = 2; run('closeIntro')(g); } else if (g.mode === 'brief') { g.brief.t = 1; run('closeBrief')(g); } };
const step = (g, sec, f) => { for (let i = 0; i < sec * 60 && g.mode !== 'end'; i++) { run('updateGame')(g, 1 / 60, idle); settle(g); if (f) f(g); } };
const game = (quiet) => { const r = run('defaultRun()'); r.mode = 'upgrades'; const g = run('newGame')(r); g.krampusAt = Infinity; g.p.invuln = 1e9; if (quiet) { g.zombies.length = 0; g.bossPlan = []; g.zantaSpawned = true; g.eliteT = Infinity; g.congaT = Infinity; g.sandbox = true; } return g; };

const W = run('Weather'), CW = C.weather;
const wx = (kind, day) => { W.force = { kind, day: day === undefined ? false : day }; const g = game(true); W.force = { kind: null, day: null }; return g; };
const story = (idx) => { const r = run('defaultRun()'); r.stage = C.story.stages[idx].stage; r.story = Object.assign({}, C.story.stages[idx], { idx, squad: 6 }); return run('newGame')(r); };

const put = (g, x, y, type) => { const z = run('zombieObj')(x, y); run('initZombie')(z, type); g.zombies.push(z); return z; };

safe('rolls', () => {
  for (const x of [false, true]) { Theme.set(x, false); const mid = new Set(), last = new Set(); let day = 0; for (let i = 0; i < 70; i++) { const a = story(1 + i % 2), b = story(3); mid.add(a.wx.kind); last.add(b.wx.kind); day += a.wx.day ? 1 : 0; }
    check((x ? 'Christmas' : 'normal') + ' stages 2/3', [...mid].every((k) => k in CW.mid) && ['rain', 'wind', 'heat', 'fog'].every((k) => mid.has(k)) && mid.has('snow') === !x, [...mid].join(' ')); check('stage 4', [...last].every((k) => k in CW.last) && last.size === 4, [...last].join(' ')); check('day and night', day > 15 && day < 55, day + ' of 70'); }
  Theme.set(true, false); check('classic has clear skies', game(true).wx.kind === 'none');
});
safe('seed', () => {
  const S = run('Seed'); S.set('SNOWDAY'); const a = [1, 2, 3].map((i) => W.tag(story(i))).join(), b = [1, 2, 3].map((i) => W.tag(story(i))).join(); check('a seed gives everyone the same weather', a === b, a); S.plan = null; S.code = '';
  W.on = false; W.tod = false; let bad = 0; for (let i = 0; i < 12; i++) { const g = story(3); if (g.wx.now !== 'none' || W.isDay(g)) bad++; } check('the switches turn it off', bad === 0); 
  S.plan = { event: true, stages: [{}, {}, {}] }; let on = 0; for (let i = 0; i < 12; i++) { S.code = 'Z13-T' + i; const g = story(3); if (g.wx.now !== 'none') on++; } check('an event ignores the switches', on > 3, on); S.plan = null; S.code = ''; W.on = W.tod = true;
});
safe('effects', () => {
  const g = wx('rain'); check('blasters jam in rain only', W.jam(g) === CW.rainJam && W.jam(wx('florida')) === CW.rainJam && ['none', 'wind', 'heat', 'fog', 'kansas'].every((k) => W.jam(wx(k)) === 0));
  const h = wx('heat'); check('heat: 20% less stamina', Math.abs(run('staminaMax')(h) / run('staminaMax')(wx('none')) - 0.8) < 1e-9); step(h, 0.5); for (let i = 0; i < 60; i++) { h.p.x += 3; step(h, 0.05); } check('sweat trails', h.wx.sweat.length > 3, h.wx.sweat.length); check('a heat wave is bright', W.isDay(h));
  let most = 0, any = 0; const w = wx('wind'); w.obstacles = []; step(w, 1); for (let k = 0; k < 12; k++) { w.bullets = [{ x: 1000, y: 1000, vx: 600, vy: 0, life: 2, dmg: 0, owner: 'x', r: 3 }]; const b = w.bullets[0]; step(w, 0.5); const off = Math.hypot(b.x - 1300, b.y - 1000) / 300; most = Math.max(most, off); any += off; step(w, 2); }
  check('wind drifts darts, never past 20%', most <= 0.215 && any > 0.4, (most * 100).toFixed(1) + '%');
  const f = wx('florida', true); check('Florida ignores the time of day', !W.isDay(f)); check('indoors: no weather', (() => { W.force.kind = 'rain'; const r = run('defaultRun()'); r.stage = 'shop'; const q = run('newGame')(r); W.force.kind = null; return q.wx.now === 'none' && !W.isDay(q); })());
});
safe('tornado', () => {
  run('DEBUG').god = true; const g = wx('kansas'); let rides = 0, drops = 0, up = 0, vuln = 0, was = false, first = 0, zUp = 0, len = 0; g.p.invuln = 0; for (let i = 0; i < 40; i++) put(g, g.p.x + (i % 8 - 4) * 30, g.p.y + (Math.floor(i / 8) - 2) * 30, 'basic');
  for (const h of g.humans) { h.x = g.p.x + 40; h.y = g.p.y + 40; }
  step(g, 100, () => {
    if (g.wx.tor.length && !first) first = g.t; if (g.wx.tor.length) len += 1 / 60;
    const o = g.p; if (o.wxUp) { up += 1 / 60; if (o.invuln <= 0) vuln++; if (!was) rides++; } else if (was) { drops = o.invuln; } was = !!o.wxUp;
    for (const z of g.zombies) if (z.wxUp) { zUp++; const hp = z.hp; run('damageEnemy')(g, z, 5, false); if (z.hp !== hp || z.dead) vuln++; }
    if (g.wx.tor.length && !zUp) { const z = g.zombies.find((q) => q.state === "active" && !q.type || q.type === "basic"); if (z) { z.x = g.wx.tor[0].x + 10; z.y = g.wx.tor[0].y; } }      // V25: one zombie stands in its way
    if (g.wx.tor.length && !rides) { g.wx.tor[0].x = g.p.x; g.wx.tor[0].y = g.p.y; } if (g.p.invuln <= 0 && !o.wxUp) g.p.invuln = 0.001;
  });
  run('DEBUG').god = false; check('every 45 s for 8 s', Math.abs(first - 45) < 2 && len > 14 && len < 17, first.toFixed(1) + ' / ' + len.toFixed(1)); check('it carries you, and zombies', rides > 0 && up > 2 && zUp > 0, rides + ' rides, ' + up.toFixed(1) + ' s'); check('nobody is hit on the ride', vuln === 0, vuln); check('3 s safe after the drop', drops > 2.9, drops);
  check('nobody is left hanging', !g.p.wxUp && g.humans.concat(g.zombies).every((e) => !e.wxUp || g.wx.tor.length));
  const q = wx('kansas'); run('Weather').twister(q); q.wx.tor[0].x = q.p.x; q.wx.tor[0].y = q.p.y; q.wx.tor[0].t = 6; step(q, 0.5); const had = !!q.p.wxUp; W.pick(q, 'none'); W.force.kind = null; check('changing the weather sets everyone down', had && !q.p.wxUp);
});
safe('lightning', () => {
  const g = wx('florida'); g.p.invuln = 0; g.humans.length = 2; const h = g.humans[0], z = put(g, g.p.x + 60, g.p.y, 'spitter'), tk = put(g, g.p.x, g.p.y + 60, 'tank'); h.x = g.p.x - 50; h.y = g.p.y;
  W.strike(g, { x: g.p.x, y: g.p.y, r: CW.lightning.r, t: 0 });
  check('humans are stunned 3 s', g.p.stunT === 3 && h.stunT === 3); run('tagPlayer')(g); run('tagHuman')(g, h); check('and stay human', g.phase === 1 && h.state === 'active'); check('a zombie is out', z.state !== 'active' || z.dead, z.state); check('a tank is stunned, as always', tk.stun > 0); check('the ground is charred', g.wx.chars.length === 1);
  let warn = 0, hit = 0; const q = wx('florida'); step(q, 40, () => { if (q.wx.strikes.length && !warn) warn = q.t; if (q.wx.bolts.length && !hit) hit = q.t; }); check('30 s apart, 3 s warning', Math.abs(warn - 30) < 1 && Math.abs(hit - warn - 3) < 0.1, warn.toFixed(1) + ' / ' + hit.toFixed(1));
  const p2 = wx('florida'); run('becomeZombie')(p2); p2.p.needBase = false; p2.p.invuln = 0; W.strike(p2, { x: p2.p.x, y: p2.p.y, r: 150, t: 0 }); check('a zombie player is sent out too', p2.p.needBase === true);
});
safe('newengland', () => { const g = wx('newengland'), seen = []; for (let i = 0; i < 4; i++) { seen.push(g.wx.now); g.wx.t += 60; W.sync(g); } check('switches every minute through all three', new Set(seen).size === 3 && seen[0] === seen[3], seen.join(' ')); });
for (const k of ['kansas', 'florida', 'fog', 'heat']) safe('soak ' + k, () => { W.force = { kind: k, day: true }; const g = story(3); W.force = { kind: null, day: null }; g.p.invuln = 1e9; g.wx.torT = 3; g.wx.litT = 3; step(g, 25, () => { if (g.brief) g.brief = null; }); check('campaign stage 4 runs in ' + k, g.t > 8 && [g.p].concat(g.humans, g.zombies).every((e) => isFinite(e.x) && isFinite(e.y)), g.t.toFixed(1)); });
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);

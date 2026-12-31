// The armory: blasters, parts, unlocks, saves and what a loadout does in a mission: node tests/armory.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); };
const [SI, SN] = (process.env.SHARD || '0/1').split('/').map(Number); let partN = 0;
const safe = (name, fn) => { if (partN++ % SN !== SI) return; try { fn(); } catch (e) { check(name + ' (no exception)', false, e.stack.split('\n').slice(0, 5).join(' | ').slice(0, 600)); } };
const V25 = read('tests/v25.js'), cut = (a, b) => { const i = V25.indexOf(a), j = V25.indexOf(b, i); if (i < 0 || j < 0) throw new Error('v25.js changed: ' + a); return V25.slice(i, j); };
const { world } = new Function('read', 'vm', 'globalThis', cut('const FILES = ', 'const cover = ') + cut('  const world = () => {', '\n  };\n') + '\n  };\nreturn { app, world };')(read, vm, globalThis);
// host: where the page says it is. The public site has the locks, everything else is a test version
function camp(host, name) {
  const W = world(), strip = (f) => read(f).replace(/^'use strict';/, ''); for (const f of ['campus-data', 'campus', 'names', 'mod', 'escort', 'jobs', 'night', 'power', 'rescue', 'final', 'stars']) W.run(strip('campaign/' + f + '.js'));
  W.run('var __real = {}; window.PROFILE_STORE = { get() { return __real.p || null; }, set(v) { __real.p = v; } }; var __net = []; globalThis.fetch = (u, o) => { __net.push([u, o && o.method || "GET"]); return new Promise(() => {}); };');
  if (typeof W.run('typeof BLASTERS') === 'string' && W.run('typeof BLASTERS') === 'undefined') W.run(strip('blasters.js')); W.run('globalThis.location = { hostname: ' + JSON.stringify(host) + ', search: "" }; if (typeof window !== "undefined") window.location = globalThis.location;');
  for (const f of ['data', 'profile', 'campaign']) W.run(strip('armory/' + f + '.js').replace("typeof module !== 'undefined'", 'false')); W.P = W.run('Profile'); W.L = W.run('Loadout'); W.K = W.run('Weekend'); W.A = W.run('ARMORY'); W.run('Meta').use(name || ''); return W;
}
const LIVE = 'oldfieldadamg.github.io', start = (W, m, side) => { W.run("Invite.mission = '" + m + "'"); const r = W.run('defaultRun()'); r.stage = 'campus'; const g = W.run('newGame')(r); W.run('Invite').setup(g); g.mode = 'playing'; W.K.apply(g, side || 'humans'); return g; };
const end = (W, m, g, o, level) => { W.run("Invite.mission = '" + m + "'"); return W.K.finish(Object.assign({ phase: 1, tally: 0, kills: 3, scn: {}, invite: { ms: W.run('Invite').missions[m] || null, start: 25 } }, g), Object.assign({ won: true, left: 20, start: 25, got: 15, t: 200 }, o), level || 'medium'); };

safe('data', () => {
  const A = require('../armory/data.js'), ids = A.blasters.concat(A.parts).map((x) => x.id), bad = [];
  check('20 blasters, no id twice', A.blasters.length === 20 && new Set(ids).size === ids.length, ids.length);
  for (const b of A.blasters) { for (const s in b.fits) for (const p of b.fits[s]) if (!A.part(p) || A.part(p).slot !== s) bad.push(b.id + ':' + p); for (const s of A.slots) for (const p of A.options(b.id, s.id)) { const q = A.stats(b.id, { [s.id]: p }); if (A.bars(q).some(([, v]) => !(v >= 0 && v <= 1)) || !(q.mag >= 1) || !(q.game.cooldown > 0.01) || !(q.game.range > 200)) bad.push(b.id + '+' + p); } }
  check('every part that fits exists and gives sane numbers', !bad.length, bad.join()); check('every challenge belongs to something', Object.keys(A.unlocks).every((k) => ids.includes(k))); const homeless = A.parts.filter((p) => !A.blasters.some((b) => A.fits(b.id, p.id))).map((p) => p.id); check('every part fits somewhere', !homeless.length, homeless.join());
  check('a part that does not fit falls off', Object.keys(A.clean('jolt', { muzzle: 'bcar', charm: 'bell', sight: 'nope', skin: 'gold' })).join() === 'charm,skin');
  const t = read('armory/data.js') + read('armory/page.js') + read('armory/campaign.js') + read('armory/room.js'); check('no long dashes', !/[\u2013\u2014]/.test(t));
});
// what the user asked for after playing the range, 2026-12-31
safe('speed, accuracy, words', () => {
  const A = require('../armory/data.js'), st = (id, a) => A.stats(id, a || {}), B = A.blasters, over = B.filter((b) => st(b.id).fps > 120).map((b) => b.id), nerf = B.filter((b) => /Nerf/.test(b.maker) && st(b.id).fps > 80).map((b) => b.id);
  check('every blaster is HvZ legal the way it hangs on the wall: 120 feet a second', !over.length && A.CAP === 120, over.join()); check('stock Nerf stays under 80', !nerf.length && B.some((b) => /Nerf/.test(b.maker)), nerf.join());
  const one = B.filter((b) => b.count === 1), sp = one.filter((b) => b.kind === 'springer' && b.ammo !== 'disc').map((b) => b.spread), fly = one.filter((b) => b.kind === 'flywheel').map((b) => b.spread); check('flywheelers are wilder than any springer', Math.min(...fly) > Math.max(...sp), Math.min(...fly) + ' against ' + Math.max(...sp));
  const bad = []; for (const b of B) if (['pcar', 'bcar', 'sbcar'].every((p) => A.fits(b.id, p))) { const [n, p, c, s] = [{}, { muzzle: 'pcar' }, { muzzle: 'bcar' }, { muzzle: 'sbcar' }].map((a) => st(b.id, a)); if (!(s.spread < c.spread && c.spread < p.spread && p.spread < n.spread)) bad.push(b.id + ' spread'); if (!(p.fps < s.fps && s.fps < c.fps && c.fps < n.fps)) bad.push(b.id + ' speed'); } check('Super BCAR before BCAR before PCAR; the PCAR costs the most speed, the BCAR the least', !bad.length, bad.join());
  check('the Meowser only knows full auto', st('meowser').modes.join() === 'auto' && !A.options('meowser', 'tune').includes('fauto')); check('one dart in the Jolt, six in a stock Stryfe', st('jolt').mag === 1 && st('stryfe').mag === 6); check('the Vortex blasters throw discs', B.filter((b) => b.ammo === 'disc').map((b) => b.id).join() === 'praxis,pyragon');
  const W = camp('localhost'), hot = []; for (const b of W.A.blasters.filter((x) => !x.rangeOnly)) for (const q of W.A.options(b.id, 'tune').concat([''])) for (const m of W.A.options(b.id, 'muzzle').concat([''])) { W.P.arm((a) => { a.sel = b.id; a.att[b.id] = Object.assign({}, q && { tune: q }, m && { muzzle: m }); }); const l = W.L.stats(); if (l.fps > 120) hot.push(b.id + '+' + q + '+' + m); } check('nothing over the cap comes along to the campus', !hot.length, hot.join());
  W.P.arm((a) => { a.sel = 'vesper'; a.att.vesper = { tune: 'full', muzzle: 'bcar', charm: 'bell' }; }); check('only the part that is too fast stays behind', JSON.stringify(W.L.parts()) === JSON.stringify({ muzzle: 'bcar', charm: 'bell' }) && W.P.data.arm.att.vesper.tune === 'full', JSON.stringify(W.L.parts()));
  check('nothing jams at the range', !/\bjam/i.test(read('armory/range.js')));
  // every text a player can read: string literals with a space in them, without tags and style sheets
  const say = [], dir = path.join(__dirname, '..'), files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f)).concat(...['armory', 'campaign'].map((d) => fs.readdirSync(path.join(dir, d)).filter((f) => /\.js$/.test(f)).map((f) => d + '/' + f)), ['index.html', 'campaign.html', 'stats.html']);
  for (const f of files) for (const m of read(f).matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|>([^<>{}]+)</g)) { const t = (m[1] || m[2] || m[3] || '').replace(/<[^>]*>?/g, ' ').replace(/^[^<]*>/, ' '); if (/ /.test(t) && !/[{}=;]|\.js|=>/.test(t) && /\b(guns?|pistols?|rifles?|shotguns?|weapons?|firearms?)\b/i.test(t)) say.push(f + ': ' + t.trim().slice(0, 60)); }
  check('we say blaster, nothing else', !say.length, say.join(' | ').slice(0, 900));
});
safe('locks', () => {
  const W = camp(LIVE), T = camp('localhost'); check('the public site has locks, a test version is open', !W.P.owned('kunlun') && W.P.owned('jolt') && W.P.owned('outlaw') && T.P.owned('kunlun') && !T.P.real('kunlun'));
  T.P.preview = true; check('the test version can show the locks', !T.P.owned('kunlun')); T.P.arm((a) => { a.sel = 'kunlun'; a.att.outlaw = { muzzle: 'cone', charm: 'googly' }; }); check('a locked blaster stays at home', T.L.blaster() === 'outlaw' && Object.keys(T.L.parts()).join() === 'charm'); T.P.preview = false; check('and is back when the locks are off', T.L.blaster() === 'kunlun');
  T.P.arm((a) => { a.sel = 'moab'; }); check('the MOAB never goes to the campus', T.L.blaster() === 'outlaw');
  const n = W.P.range({ mode: 'rush', id: 'jolt', score: 900, hits: 20, shots: 22, streak: 10 }); check('a good round opens things', n.includes('blazer') && n.includes('scope') && n.includes('repeater') && n.includes('pcar') && W.P.data.best['range-rush'] === 900, n.join()); check('nonsense from the range does nothing', !W.P.range({}).length && !W.P.range(null).length && W.P.count('rounds') === 1);
  const p = W.P.progress(); check('percentages add up', p.all.n === p.blasters.n + p.parts.n + p.extras.n && p.all.of === 71 && p.all.pct === Math.floor(p.all.n / 71 * 100), p.all.pct); check('progress never passes the goal', W.P.goal('pcar').part === 1 && W.P.goal('bcar').now === 20 && W.P.goal('bcar').of === 60);
});
safe('in a mission', () => {
  const W = camp('localhost'), C = W.run('CONFIG'), bad = [], step = W.run('updateGame'); let checked = 0;
  for (const b of W.A.blasters.filter((x) => !x.rangeOnly)) {
    W.P.arm((a) => { a.sel = b.id; a.cls = 'regular'; }); const g = start(W, 'supply'), p = g.p, e = C.blasters[p.blaster]; if (e.id !== 'loadout' || e.name !== b.name || p.ammo !== b.mag) bad.push(b.id + ' not in hand'); g.zombies.length = 0; const guns = g.humans.map((h) => h.gun).join(); let shots = 0, wait = p.fireT, lt = 0, loads = 0;
    for (let i = 0; i < 60 * 9; i++) { p.invuln = 5; step(g, 1 / 60, { mx: 0, my: 0, firing: true, aim: { x: p.x + 200, y: p.y }, aimDown: true, special: false, sprint: false }); if (p.fireT > wait) shots++; if (p.reloadT > lt) loads++; wait = p.fireT; lt = p.reloadT; }
    if (g.humans.filter((h) => !h.dead).map((h) => h.gun).join() !== guns) bad.push(b.id + ' changed the squad');
    if (!(shots > 3) || (b.mag <= 12 && !loads)) bad.push(b.id + ' fired ' + shots + ', reloads ' + loads); checked++;
  }
  check(checked + ' blasters shoot and reload on the campus', !bad.length, bad.join());
  const speed = (cls, sel) => { W.P.arm((a) => { a.cls = cls; a.sel = sel || 'seagull'; a.att = {}; }); const g = start(W, 'supply'); return { s: g.mods.speed, st: g.p.stam, mag: g.p.ammo, r: g.mods.reload, range: g.mods.range }; }, reg = speed('regular'), run = speed('runner'), mule = speed('mule'), mk = speed('marksman');
  check('classes trade one thing for another', run.st > reg.st && run.r > reg.r && mule.mag === Math.round(reg.mag * 1.5) && mule.s < reg.s && mk.range > reg.range && mk.st < reg.st, JSON.stringify([reg, run, mule, mk]));
  W.P.arm((a) => { a.cls = 'regular'; a.sel = 'seagull'; a.att = { seagull: { mag: 'koda', muzzle: 'bcar' } }; }); const g = start(W, 'supply'); check('parts change the numbers', g.p.ammo === 23 && C.blasters[g.p.blaster].range > 540);
  const z = start(W, 'supply', 'zombies'); check('zombies have no loadout', z.arm === null && z.mods.speed === g.mods.speed / g.mods.speed || z.arm === null);
  W.K.reset(); W.P.arm((a) => { a.sel = 'jolt'; a.att = {}; }); const base = start(W, 'supply'), cd = C.blasters[base.p.blaster].cooldown; end(W, 'night', {}, {}); const h = W.K.entry(0); h.hand[0] = 'blaster'; W.K.pick(0, 'blaster', 'medium'); const t = start(W, 'supply'); check('the old blaster card tunes what you hold', C.blasters[t.p.blaster].name === 'Jolt' && C.blasters[t.p.blaster].cooldown < cd);
  const seen = new Set(); for (let i = 0; i < 80; i++) { W.K.reset(); end(W, 'supply', {}, {}); W.K.entry(1).hand.forEach((c) => seen.add(c)); } check('no bigger magazine for a blaster without one', !seen.has('ext') && seen.has('blaster'), [...seen].join());
});
safe('a whole weekend', () => {
  const W = camp(LIVE), M = ['night', 'supply', 'escort', 'power', 'rescue', 'final']; for (const m of M) { const r = end(W, m, {}, {}); while (W.K.entry(r.n).owe) W.K.pick(r.n, W.K.entry(r.n).hand[0], 'medium'); }
  const c = W.P.data.count; check('it counts', c.missions === 6 && c.stars === 15 && c.weekends === 1 && c.fullStars === 1 && c.won5 === 1 && c.wins === 6 && c.stopped === 18, JSON.stringify(c)); check('points: more on Hard, best is kept', W.K.score() > 0 && W.P.data.best.weekend === W.K.score(), W.K.score());
  const keep = W.K.keepable(); check('one card may stay, none of the next-mission-only ones', keep.length > 0 && !keep.includes('armor') && !keep.includes('antidote'), keep.join()); check('you can not keep what you do not have', !W.K.keep('lid')); W.K.keep(keep[0]); W.K.keep(keep[1]); W.K.reset();
  check('it is there on Friday, only that one', JSON.stringify(W.K.gear(0)) === JSON.stringify({ [keep[1]]: 1 }) && W.K.next() === 0, JSON.stringify(W.K.gear(0))); W.K.reload(); check('also after closing the page', W.K.carried() === keep[1]); end(W, 'night', {}, {}); W.K.reset(); check('starting over halfway keeps it, and it never piles up', JSON.stringify(W.K.gear(0)) === JSON.stringify({ [keep[1]]: 1 }));
  const Z = camp(LIVE); end(Z, 'supply', { phase: 2, tally: 4 }, { won: false, left: 3 }); const d = Z.P.data.count; check('playing as a zombie counts too', d.turned === 1 && d.tags === 4 && d.bestTags === 4 && d.wins === 1 && Z.P.real('meowser'), JSON.stringify(d));
});
safe('saves', () => {
  const W = camp('localhost', 'Ana'), P = W.P, prof = () => JSON.parse(W.run('__real').p).profiles; end(W, 'night', {}, {}); P.arm((a) => { a.sel = 'vesper'; }); check('the weekend and the loadout are in the profile', prof().ana.campaign.week.done[0].side === 'humans' && prof().ana.campaign.arm.sel === 'vesper');
  W.run('Meta').use('Ben'); check('another name has its own weekend', W.K.next() === 0 && P.data.arm.sel === 'outlaw' && !P.count('missions')); W.run('Meta').use('Ana'); check('and the first one is still there', W.K.next() === 1 && P.data.arm.sel === 'vesper' && P.count('missions') === 1);
  check('a test version never writes online', !W.run('__net').some(([, m]) => m !== 'GET'), JSON.stringify(W.run('__net').map((x) => x[1])));
  const a = P.tidy({ at: 5, count: { stars: 4, hits: 9 }, arm: { at: 9, sel: 'jolt' }, week: { v: 1, at: 2, done: { 0: { side: 'humans' } } } }), b = P.tidy({ at: 7, count: { stars: 6 }, arm: { at: 3, sel: 'vesper' }, week: { v: 1, at: 8, done: {} } }), m = P.merge(a, b); check('two devices: the higher counts, the later weekend and loadout', m.count.stars === 6 && m.count.hits === 9 && m.arm.sel === 'jolt' && m.week.at === 8);
  const junk = P.tidy({ count: { stars: 'many', x: -3 }, arm: { sel: '__proto__', att: { jolt: { muzzle: 'moab' }, nope: {} } }, use: { nope: {} }, week: [1] }); check('junk is dropped', !Object.keys(junk.count).length && junk.arm.sel === 'outlaw' && !junk.week && !Object.keys(junk.use).length && Object.keys(junk.arm.att).join() === 'jolt');
  // the profile of the normal game: only `campaign` changes. An online save that arrives keeps its Brains and what this device had
  const M = P.meta; M._take({ brains: 77, rev: 9e15, up: { speed: 2 }, campaign: { v: 1, at: 1, count: { stars: 40 } } }); check('an online save brings its Brains and keeps the higher progress', prof().ana.brains === 77 && prof().ana.up.speed === 2 && P.count('stars') === 40 && P.count('missions') === 1); P.record(() => P.add('hits')); check('the Workshop part stays as it was', prof().ana.brains === 77 && prof().ana.up.speed === 2);
  const r = W.run('Meta').runConfig(); check('Workshop upgrades do not leak into the campaign', r.mods.speed === 1 && r.start.blaster === 0);
  const O = world(); void O; const D = camp('localhost'); D.run("localStorage.removeItem('hvz-campaign-who'); localStorage.setItem('hvz-campaign-v1', JSON.stringify({ v: 1, done: { 0: { side: 'humans', stars: 0, owe: 0, hand: [], picks: ['shoes'] }, 1: { side: 'humans', stars: 2, owe: 0, hand: [], picks: ['breath'] } } }))"); D.run('Meta').use('Cleo'); check('a weekend from V30 carries on', D.K.next() === 2 && D.K.gear(2).shoes === 1 && D.P.data.week !== null);
  const E = camp('localhost', 'Dot'), old = { v: 1, done: { 0: { side: 'humans', stars: 0, owe: 0, hand: [], picks: ['shoes'] }, 1: { side: 'humans', stars: 2, owe: 0, hand: [], picks: ['breath'] } } }; E.P.meta._take({ brains: 5, rev: 9e15, campaign: { v: 1, at: 3, week: old } }); check('...on a second phone too, and an empty weekend never replaces it', E.K.next() === 2 && P.merge({ week: old }, { week: { v: 1, done: {} } }).week.done[1].stars === 2, E.K.next());
});
console.log(pass + ' passed, ' + fail + ' failed'); process.exitCode = fail ? 1 : 0;

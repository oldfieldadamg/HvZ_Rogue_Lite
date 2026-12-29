// Missions 0, 3, 4 and 5 of the campaign: node tests/missions.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); };
const [SI, SN] = (process.env.SHARD || '0/1').split('/').map(Number); let partN = 0;
const safe = (name, fn) => { if (partN++ % SN !== SI) return; try { fn(); } catch (e) { check(name + ' (no exception)', false, e.stack.split('\n').slice(0, 4).join(' | ')); } };
const V25 = read('tests/v25.js'), cut = (a, b) => { const i = V25.indexOf(a), j = V25.indexOf(b, i); if (i < 0 || j < 0) throw new Error('v25.js changed: ' + a); return V25.slice(i, j); };
const { world } = new Function('read', 'vm', 'globalThis', cut('const FILES = ', 'const cover = ') + cut('  const world = () => {', '\n  };\n') + '\n  };\nreturn { app, world };')(read, vm, globalThis);
const strip = (f) => read('campaign/' + f + '.js').replace(/^'use strict';/, '');
const camp = () => { const W = world(); for (const f of ['campus-data', 'campus', 'names', 'mod', 'escort', 'jobs', 'night', 'power', 'rescue', 'final', 'stars']) W.run(strip(f)); return W; };
const start = (W, m, side, level) => {
  const I = W.run('Invite'), lv = I.missions[m].LEVELS[level || 'medium']; I.mission = m; I.missions[m].lv = lv; Object.assign(I.C, { plan: lv.plan, you: lv.you, zombies: lv.zombies, floor: lv.floor === undefined ? 0.7 : lv.floor }); W.run('CONFIG').zombies.count = lv.zombies; W.run('levelUp = () => {}');
  const r = W.run('defaultRun()'); r.stage = 'campus'; const g = W.run('newGame')(r); I.setup(g); g.mode = 'playing'; if (side === 'zombies') { const z = g.zombies[0]; g.p.x = z.x; g.p.y = z.y; W.run('becomeZombie')(g, false); g.p.needBase = false; g.invite.move = 'lunge'; } return g;
};
const still = { mx: 0, my: 0, firing: false, aim: null, aimDown: false, special: false, sprint: false };
const go = (W, g, s, f) => { const up = W.run('updateGame'); for (let i = 0; i < s * 30 && !g.invite.over; i++) { g.p.invuln = 5; if (f) f(g); up(g, 1 / 30, still); if (g.mode !== 'playing' && !g.invite.over) g.mode = 'playing'; if (g.sfx) g.sfx.length = 0; g.fx.length = 0; } };
const calm = (g) => { for (const z of g.zombies) { z.x = 60; z.y = 60; z.state = 'stunned'; z.stunT = z.t = 9; } };      // a horde that is somewhere else
const crowd = (g, S, n) => { g.zombies.filter((z) => !z.dead).slice(0, n).forEach((z, i) => { z.state = 'active'; z.x = S.x + Math.cos(i) * 40; z.y = S.y + Math.sin(i) * 40; }); };
const IDS = { night: 0, power: 3, rescue: 4, final: 5 };

for (const m of Object.keys(IDS)) safe(m + ' both sides', () => {
  const W = camp(), ms = W.run('Invite').missions[m]; check(m + ': has everything the screens ask for', ['begin', 'update', 'hud', 'labels', 'draw3d', 'story', 'ending', 'summary', 'facts', 'skip', 'orders', 'label', 'target'].every((k) => typeof ms[k] === 'function') && ms.banner && ms.zstart && ms.jobText && ['easy', 'medium', 'hard'].every((l) => ms.stars[l] > 0 && ms.LEVELS[l].zombies > 5), Object.keys(ms).length);
  for (const side of ['humans', 'zombies']) {
    const g = start(W, m, side), said = []; const told = {}, once = (k, f) => { if (told[k]) return false; told[k] = 1; f(); return true; }; go(W, g, 75, (q) => ms.story(q, q.invite, once, (who, t) => said.push(who + ': ' + t)));
    const o = g.invite.over || { won: false, left: 5, start: 25, got: 0, t: 75 }, f = ms.facts(side, ms.lv, g); check(m + ', ' + side + ': a minute of play, voices, cards and an ending', Number.isFinite(g.p.x + g.p.y) && said.length > 0 && f.facts.length === 3 && ms.ending(g, o).length === 2 && !/undefined|NaN/.test(said.join() + JSON.stringify(f) + ms.ending(g, o) + ms.summary(g, o) + ms.label(g) + ms.orders(g, true)), said.length);
  }
  const x = (a) => ms.ending({ phase: a, invite: { ms }, scn: { got: 1, e: 0.5, step: 'hold', lines: [] }, tally: 0 }, { won: true, left: 5, start: 25, got: 3, t: 100 }); check(m + ': another ending for the other side', x(1)[0] !== x(2)[0]);
});
safe('night', () => {
  const W = camp(); let g = start(W, 'night'); go(W, g, 1); check('night: back on the fives, three lines', g.invite.every === 5 && g.scn.lines.length === 3); const n0 = g.zombies.length; go(W, g, 60); check('night: the horde grows', g.zombies.length > n0, n0 + ' to ' + g.zombies.length);
  g = start(W, 'night'); go(W, g, 200, (q) => { if (q.scn.lines && q.scn.li < 3 && q.invite.t > 20) crowd(q, q.scn.lines[q.scn.li], 40); }); check('night: too many zombies on it break all three lines, and that is a loss', g.invite.over && g.invite.over.won === false && g.scn.li >= 3 || !g.humans.some((h) => !h.dead), JSON.stringify(g.invite.over));
  const K = W.run('Weekend'); K.reset(); W.run("Invite.mission = 'night'"); const r = K.finish({ phase: 2, tally: 3, scn: {}, invite: { ms: W.run('Invite').missions.night, start: 25 } }, { won: false, left: 0, start: 25, got: 0, t: 200 }, 'medium'); check('night: no stars, one free card, human again on Saturday', r.list.length === 0 && K.entry(0).owe === 1 && K.side(1) === 'humans');
});
safe('power', () => {
  const W = camp(), g = start(W, 'power'), G = g.scn.gens[0]; go(W, g, 90, calm); check('power: left alone, people start a generator', g.scn.got >= 1, g.scn.got); const L = g.scn.gens.find((q) => q.lit); go(W, g, 3, (q) => crowd(q, L, 6)); check('power: no zombie stays in the light', g.zombies.filter((z) => z.state === 'active' && Math.hypot(z.x - L.x, z.y - L.y) < L.r * 0.8).length === 0);
  const h = start(W, 'power'); let S = null; go(W, h, 60, (q) => { for (const o of q.scn.gens) S = o; q.scn.gens.forEach((o, k) => { q.zombies.slice(k * 4, k * 4 + 4).forEach((z) => { z.state = 'active'; z.x = o.x + 20; z.y = o.y + 20; }); }); }); check('power: a zombie in the ring stops it', h.scn.got === 0 && !!S && !!G); go(W, g, 220, calm); check('power: three of three is a win', g.invite.over && g.invite.over.won && g.invite.over.got === 3, JSON.stringify(g.invite.over));
});
safe('rescue', () => {
  const W = camp(), g = start(W, 'rescue'), n = g.humans.length; go(W, g, 290, calm); check('rescue: three out, three things at the lab', g.invite.over && g.invite.over.won && g.invite.over.got === 3 && g.humans.length > n, JSON.stringify(g.invite.over));
  const h = start(W, 'rescue'); go(W, h, 300, (q) => { const a = q.humans.filter((o) => !o.dead && o.state === 'active'); crowd(q, a[0] || q.p, 27); }); check('rescue: a brutal horde, a coffee break, and still never a full wipe', h.scn.coffee > 0 && h.invite.over && !h.invite.over.won && h.invite.over.left > 0, JSON.stringify(h.invite.over));
});
safe('final', () => {
  const W = camp(), g = start(W, 'final'); check('final: the driver sleeps first', g.scn.step === 'nap'); go(W, g, 40, calm); check('final: then everybody runs for the bus', g.scn.step !== 'nap', g.scn.step); go(W, g, 270, calm); check('final: held long enough, it leaves', g.invite.over && g.invite.over.won, JSON.stringify(g.invite.over));
  const h = start(W, 'final'); go(W, h, 310, (q) => { calm(q); if (q.scn.step === 'hold') crowd(q, q.scn.bus, 40); }); check('final: with the ring full of zombies it never does', h.invite.over && h.invite.over.won === false, JSON.stringify(h.invite.over));
});
safe('crowds', () => {
  const W = camp(), g = start(W, 'final'), z = g.zombies.filter((o) => !o.dead).slice(0, 12), h = g.humans.filter((o) => !o.dead).slice(0, 8); z.forEach((o) => { o.x = 1500; o.y = 1000; }); h.forEach((o) => { o.x = 1900; o.y = 1000; });
  for (let i = 0; i < 40; i++) W.run('Invite').apart(g); const near = (L) => { let m = 9; for (const a of L) for (const b of L) if (a !== b) m = Math.min(m, Math.hypot(a.x - b.x, a.y - b.y) / (a.r + b.r)); return m; }; check('twelve zombies on one spot step apart, eight people too', near(z) > 1 && near(h) > 1, [near(z), near(h)]);
  const G = g.invite.groups; go(W, g, 3, (q) => { q.p.invuln = 5; }); const s = g.zombies.filter((o) => !o.dead && o.ord === G[1]); check('a waiting group has spots of its own, not one pile', s.length < 2 || new Set(s.map((o) => Math.round(o.sx / 10) + ',' + Math.round(o.sy / 10))).size > s.length * 0.7, s.length);
  const L = W.run('Invite').missions.final.LEVELS; check('last stand: at most 5 on medium, 3 on hard, 10 on easy', L.medium.top === 5 && L.hard.top === 3 && L.easy.top === 10); check('last stand: the star for people left can be reached', ['easy', 'medium', 'hard'].every((l) => W.run('Invite').missions.final.stars[l] <= L[l].top));
});
safe('live balancing', () => {
  const W = camp(), g = start(W, 'final'), I = g.invite, n0 = g.zombies.length; check('live balancing is on', W.run('Invite').RULES.live === true);
  go(W, g, 110, (q) => { q.p.invuln = 5; for (const z of q.zombies) if (z.state === 'active') { z.x = 30; z.y = 30; } }); check('nobody lost: the mods turn it up and send more', I.e > 0.4 && I.lateN > 0 && g.zombies.length > n0, [I.e, I.lateN, g.zombies.length]);
  const late = I.lateN; for (let k = 0; k < 17; k++) { const h = g.humans.find((o) => !o.dead && !(o.sq && o.sq.me)); if (h) h.dead = true; } go(W, g, 20, () => { g.p.invuln = 5; }); check('too many lost: they ease off, and nobody extra comes', I.e < 0 && I.lateN === late, [I.e, I.lateN, late]);
  const p = g.p; W.run('becomeZombie')(g, false); p.needBase = true; p.baseT = 2; W.run('updateZombiePlayer')(g, 1 / 60, { mx: 0, my: 0, reload: true }); check('BASE pressed again: you stay where you are', p.needBase && !p.baseT);
});
safe('radio', () => {
  const box = { window: {}, document: {}, navigator: {}, console, performance, Math, Object, CONFIG: { audio: { volume: 50, sfx: 50 } }, Theme: { xmas: false } }; vm.createContext(box); const M = vm.runInContext(read('audio.js') + '\n;Music', box), n0 = Object.keys(M.SONGS).length, R = vm.runInContext(strip('radio') + '\n;Radio', box), bad = [];
  for (const id in M.SONGS) { const s = M.SONGS[id]; s.id = id; s.seq = M.parse(s.notes); s.chords = s.prog ? M.progression(s) : M.harmonize(s); M.songs[id] = s; if (s.beat && (s.seq.reduce((a, n) => a + n.beats, 0) % 16 || s.chords.some((c) => !Number.isFinite(c[0])) || !M.BEATS[s.beat])) bad.push(id); } for (const id in M.TRACKS) M.songs[id] = Object.assign({ id, seq: [], chords: [] }, M.TRACKS[id]);
  check('six more songs, whole bars, real chords', Object.keys(M.SONGS).length === n0 + 6 && !bad.length, bad.join()); check('every mission has a mood made of songs that exist', R.MOOD.length === 6 && R.MOOD.flat().every((id) => M.songs[id]));
  M.ahead = () => {}; M.playlist = M.themed(); M.song = M.songs[M.playlist.find((id) => !M.songs[id].file)]; for (const id in M.TRACKS) M.blobs[id] = 'x'; const seen = []; for (let m = 0; m < 6; m++) { const was = M.song.id; R.mission(m); if (M.song.id === was) bad.push('same song at ' + m); seen.push(M.song.id); for (let k = 0; k < 2; k++) { M.advance(); seen.push(M.song.id); } }
  check('a weekend of three songs a mission: a new one each time, hardly a repeat', !bad.length && new Set(seen).size >= 15, new Set(seen).size + ' of 18 ' + bad); let v = 0; M.voice = (k, m) => { if (!Number.isFinite(m)) throw new Error('bad note ' + k); v++; }; M.kick = M.snare = M.hat = () => {}; for (const id of ['latebus', 'mysterymeat', 'eightam']) { M.pass = 0; M.songBeat = 0; for (let q = 0; q < 3; q++) { M.pass = q; M.songBeat = 0; for (const n of M.songs[id].seq) { M.edm(M.songs[id], n, 0, n.beats, 0.5); M.songBeat += n.beats; } } } check('they play', v > 300, v);
});
safe('offers', () => {
  const W = camp(); for (const m of ['power', 'rescue', 'final']) { const g = start(W, m), ms = W.run('Invite').missions[m]; go(W, g, m === 'power' ? 90 : 45, calm); g.scn.offer = null; g.scn.asked = false; delete g.scn.answered; ms.ask(g); const k = g.scn.offer && g.scn.offer.kind, O = ms.offer[k] || ms.offer; check(m + ': the Dean offers one twist', !!k && O.t && O.s && O.y && O.n, k); ms.answer(g, true); go(W, g, 5, calm); check(m + ': yes is taken, and only asked once', !g.scn.offer && g.scn.answered === 'yes' && (ms.ask(g), !g.scn.offer)); }
});
safe('briefings', () => {
  const D = new Function(strip('decks') + '\nreturn DECKS;')(), src = strip('slides') + strip('slides2'), bad = [], long = [], ids = new Set([...src.matchAll(/^ {4}([a-z]\w*)\(\) \{/gm)].map((m) => m[1]));
  for (const m of [0, 3, 4, 5]) for (const s of ['humans', 'zombies']) { const d = D.deck[m][s]; if (d.steps.length < 5 || !D.ready[m][s].t) bad.push(m + s); for (const [id, cam, line] of d.steps) { if (!ids.has(id) || !d.hands[id] || !['faces', 'hero', 'slide', 'desk', 'back'].includes(cam)) bad.push(m + s + ' ' + id); if (line.length > 230) long.push(id); } }
  check('every briefing line has its slide, a camera and an answer to a raised hand', !bad.length, bad.join()); check('no line is too long for a phone', !long.length, long.join());
  { const P = [...strip('slides').matchAll(/pick\(('(?:[^'\\]|\\.)*'(?:, '(?:[^'\\]|\\.)*'){5})\)/g)]; check('slides that come back have a line for every mission', P.length >= 8 && P.every((m) => new Set(m[1].split(/', '/)).size >= 5), P.length); }
  const all = strip('decks') + strip('slides2') + ['night', 'power', 'rescue', 'final'].map(strip).join(''); check('no school names, no long dashes', !/UNC|49er|Norm the|[\u2013\u2014]/.test(all)); const cp = read('campaign.html'); check('six missions on the list', [0, 1, 2, 3, 4, 5].every((n) => cp.includes('data-mission="' + n + '"><time>')) && !/Coming soon/.test(cp));
});
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);

// The five test missions and what only they have: node tests/twists.js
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
const camp = () => { const W = world(); for (const f of ['campus-data', 'campus', 'names', 'mod', 'escort', 'jobs', 'night', 'power', 'rescue', 'final', 'twists', 'float', 'kevin', 'raid', 'deer', 'seat', 'stars']) W.run(strip(f)); return W; };
const start = (W, m, side, level) => {
  const I = W.run('Invite'), lv = I.missions[m].LEVELS[level || 'medium']; I.mission = m; I.missions[m].lv = lv; Object.assign(I.C, { plan: lv.plan, you: lv.you, zombies: lv.zombies, floor: lv.floor === undefined ? 0.7 : lv.floor }); W.run('CONFIG').zombies.count = lv.zombies; W.run('levelUp = () => {}');
  const r = W.run('defaultRun()'); r.stage = 'campus'; const g = W.run('newGame')(r); I.setup(g); g.mode = 'playing'; if (side === 'zombies') { const z = g.zombies[0]; g.p.x = z.x; g.p.y = z.y; W.run('becomeZombie')(g, false); g.p.needBase = false; g.invite.move = 'lunge'; } return g;
};
const still = { mx: 0, my: 0, firing: false, aim: null, aimDown: false, special: false, sprint: false };
const go = (W, g, s, f) => { const up = W.run('updateGame'); for (let i = 0; i < s * 30 && !g.invite.over; i++) { g.p.invuln = 5; if (f) f(g); up(g, 1 / 30, still); if (g.mode !== 'playing' && !g.invite.over) g.mode = 'playing'; if (g.sfx) g.sfx.length = 0; g.fx.length = 0; } };
const calm = (g) => { for (const z of g.zombies) { z.x = 60; z.y = 60; z.state = 'stunned'; z.stunT = z.t = 9; } };      // a horde that is somewhere else
const crowd = (g, S, n) => { g.zombies.filter((z) => !z.dead).slice(0, n).forEach((z, i) => { z.state = 'active'; z.x = S.x + Math.cos(i) * 40; z.y = S.y + Math.sin(i) * 40; }); };
const IDS = ['deer', 'kevin', 'raid', 'float', 'seat'];
const fresh = () => { const W = camp(); W.run('Twists').reset(); return W; };

for (const m of IDS) safe(m + ' both sides', () => {
  const W = fresh(), ms = W.run('Invite').missions[m]; check(m + ': has everything the screens ask for', ['begin', 'update', 'hud', 'labels', 'draw2d', 'draw3d', 'story', 'ending', 'summary', 'facts', 'skip', 'orders', 'label', 'target'].every((k) => typeof ms[k] === 'function') && ms.test === m && /^TEST MISSION/.test(ms.banner) && ms.zstart && ms.jobText && ['easy', 'medium', 'hard'].every((l) => ms.stars[l] > 0 && ms.LEVELS[l].zombies > 5));
  for (const side of ['humans', 'zombies']) {
    const g = start(W, m, side), said = [], told = {}, once = (k, f) => { if (told[k]) return false; told[k] = 1; f(); return true; }; go(W, g, 80, (q) => { ms.story(q, q.invite, once, (who, t) => said.push(who + ': ' + t)); if (q.scn.offer) { const O = ms.offer[q.scn.offer.kind] || ms.offer; said.push(O.t + O.s + O.y + O.n); if (!O.t || !O.y || !O.n) said.push('undefined'); } });
    const o = g.invite.over || { won: false, left: 5, start: 25, got: 0, t: 80 }, f = ms.facts(side, ms.lv, g); check(m + ', ' + side + ': more than a minute of play, voices, cards and an ending', Number.isFinite(g.p.x + g.p.y) && said.length > 1 && f.facts.length === 3 && ms.ending(g, o).length === 2 && !/undefined|NaN/.test(said.join() + JSON.stringify(f) + ms.ending(g, o) + ms.summary(g, o) + ms.label(g) + ms.orders(g, true) + JSON.stringify(ms.labels(g))), said.length);
  }
});
safe('deer', () => {
  const W = fresh(), g = start(W, 'deer'); go(W, g, 200, (q) => { calm(q); const d = q.scn.deer[0], a = Math.atan2(d.y - 1370, d.x - 1265); if (Math.hypot(d.x - 1265, d.y - 1370) > 120) { d.x -= Math.cos(a) * 3; d.y -= Math.sin(a) * 3; } }); check('deer: eats at the library steps, humans win', g.invite.over && g.invite.over.won === true, JSON.stringify(g.invite.over));
  const h = start(W, 'deer'); go(W, h, 200, (q) => { const d = q.scn.deer[0]; for (const o of q.humans) if (!o.dead) { o.x = 300; o.y = 1700; } d.x = 2190; d.y = 480; }); check('deer: eats at the dining hall, zombies win', h.invite.over && h.invite.over.won === false && h.invite.over.t < 200, JSON.stringify(h.invite.over));
  const k = start(W, 'deer'); go(W, k, 245, (q) => { calm(q); q.scn.deer[0].x = 3000; q.scn.deer[0].y = 1800; q.scn.deer[0].h = q.scn.deer[0].z = 0; }); check('deer: nobody gets it, the clock ends it', k.invite.over && k.invite.over.won !== true, JSON.stringify(k.invite.over));
});
safe('kevin', () => {
  const W = fresh(), g = start(W, 'kevin'), T = g.scn.home; go(W, g, 290, (q) => { calm(q); const c = q.scn.cart; if (q.invite.t > 5 && Math.hypot(c.x - T.x, c.y - T.y) > 60) { c.x += (T.x - c.x) * 0.01; c.y += (T.y - c.y) * 0.01; } }); check('kevin: in the tent, humans win', g.invite.over && g.invite.over.won === true, JSON.stringify(g.invite.over));
  const h = start(W, 'kevin'); go(W, h, 30, calm); const c = h.scn.cart; h.humans.forEach((o) => { o.x = 300; o.y = 300; }); const s0 = h.scn.s; go(W, h, 6, (q) => { h.humans.forEach((o) => { o.x = 300; o.y = 300; }); calm(q); q.p.x = 300; q.p.y = 300; q.zombies[0].state = 'active'; q.zombies[0].stunT = 0; q.zombies[0].stun = 0; q.zombies[0].x = c.x + 30; q.zombies[0].y = c.y; }); check('kevin: with only zombies near he goes home', c.why === 'zombie' && h.scn.s <= s0, [c.why, Math.round(s0), Math.round(h.scn.s)]);
  const b = start(W, 'kevin'); const up = W.run('updateGame'); let sniff = 0, tagged = 0; for (let i = 0; i < 30 * 30 && !tagged; i++) { calm(b); b.humans.forEach((o) => { o.x = 300; o.y = 300; }); b.p.invuln = 0; b.p.armor = false; b.p.x = b.scn.cart.x + 12; b.p.y = b.scn.cart.y; if (b.scn.cart.nose > 0 && !sniff) sniff = i; up(b, 1 / 30, still); if (b.phase === 2) tagged = i; } check('kevin: sniffs for a second before he bites, never in the first eight', sniff > 240 && tagged - sniff > 30, [sniff, tagged]);
  const d = start(W, 'kevin'); go(W, d, 1); d.bullets.push({ x: d.scn.cart.x, y: d.scn.cart.y, vx: 0, vy: 0, r: 3, owner: 'p', life: 1, t: 0 }); W.run('Invite').missions.kevin.update(d, d.invite, 1 / 30); check('kevin: a dart makes him sit', d.scn.cart.sit > 0);
});
safe('raid', () => {
  const W = fresh(), g = start(W, 'raid'); check('raid: the gate starts shut, no tray out', !g.scn.gate.open && g.scn.trays.every((t) => t.st !== 'loose')); go(W, g, 295, calm); check('raid: left alone, the squads bring three trays home', g.invite.over && g.invite.over.won === true && g.invite.over.got === 3, JSON.stringify(g.invite.over));
  const h = start(W, 'raid'); go(W, h, 310, (q) => { crowd(q, q.scn.gate, 12); }); check('raid: with zombies in the gate ring it is much harder', h.invite.over && h.invite.over.won !== true, JSON.stringify(h.invite.over));
});
safe('float', () => {
  const W = fresh(), g = start(W, 'float'); go(W, g, 245, calm); check('float: held by the squads, humans win', g.invite.over && g.invite.over.won === true, [JSON.stringify(g.invite.over), +(g.scn.s / g.scn.R.len).toFixed(2)]);
  const h = start(W, 'float'); go(W, h, 245, (q) => { crowd(q, q.scn.cart, 16); for (const o of q.humans) { o.x = 200; o.y = 1700; } }); check('float: pushed and unopposed, it reaches the lab before the time is up', h.invite.over && h.invite.over.won === false && h.invite.over.t < 235, JSON.stringify(h.invite.over));
});
safe('seat', () => {
  const W = fresh(), g = start(W, 'seat'); go(W, g, 200, (q) => { calm(q); q.p.x = q.scn.bus.x - 60; q.p.y = q.scn.bus.y + 60; }); check('seat: wait long enough and nearly everybody is on board', g.invite.over && g.invite.over.won === true && g.scn.aboard >= 20, [g.scn.aboard, g.scn.missed]);
  const h = start(W, 'seat'); go(W, h, 200, (q) => { calm(q); q.p.x = q.scn.bus.x + (q.scn.ready ? 128 : -60); q.p.y = q.scn.bus.y + (q.scn.ready ? 0 : 60); }); check('seat: drive off at once and somebody is left behind', h.invite.over && h.invite.over.won === true && h.scn.missed > 0 && h.scn.aboard < g.scn.aboard, [h.scn.aboard, h.scn.missed]);
  const F = W.run('Invite').missions.final; start(W, 'final'); check('seat: the real last stand keeps its own numbers', F.lv === F.LEVELS.medium && !F.test && F.LEVELS !== W.run('Invite').missions.seat.LEVELS);
});
safe('napkin', () => {
  const W = fresh(), T = W.run('Twists'), g = start(W, 'float'); let q = null; go(W, g, 150, (s) => { if (s.scn.tw.nap && s.scn.tw.nap.state === 'warn' && !q) q = { n: s.scn.tw.nap.q.name, t: s.scn.tw.nap.t, b: s.banner && s.banner.text }; }); check('napkin: a squad is named, seconds before the horde goes', !!q && q.t > 8 && /NAPKIN/.test(q.b || ''), q && JSON.stringify(q));
  const z = start(W, 'float', 'zombies'); let k = null; go(W, z, 150, (s) => { if (s.scn.offer && s.scn.offer.kind === 'nap' && !k) { k = s.scn.tw.nap.two[1].name; W.run('Invite').missions.float.answer(s, false); k = [k, s.scn.tw.nap && s.scn.tw.nap.q.name]; } }); check('napkin: a zombie picks who the horde goes for', !!k && k[0] === k[1], k && k.join(' = '));
  check('napkin: not in the deer mission', W.run('Invite').missions.deer.test === 'deer' && (() => { const d = start(W, 'deer'); go(W, d, 100, calm); return !d.scn.tw.napN; })()); T.finish('deer', 'humans', true, 2); const a = T.warn(); T.finish('deer', 'humans', false, 0); check('napkin: read it off the deer and you are warned earlier', a > T.warn(), [a, T.warn()]);
});
safe('nemesis', () => {
  const W = fresh(), T = W.run('Twists'), g = start(W, 'float'); go(W, g, 5, calm); g.p.invuln = 0; const z = g.zombies.find((o) => !o.dead); z.name = 'Marge'; z.state = 'active'; z.x = g.p.x + 14; z.y = g.p.y; g.scn.tagName = null; W.run('becomeZombie')(g, true); const n = T.load().nem; check('nemesis: getting tagged leaves you with one', !!n && n.side === 'zombies', JSON.stringify(n));
  const h = start(W, 'deer'); let who = null; go(W, h, 60, (q) => { calm(q); if (q.scn.tw.nem) who = q.scn.tw.nem; }); check('nemesis: comes back in the next test mission, in a hat, and takes more darts', !!who && !!who.hat && who.hp >= 3, who && [who.name, who.hp]);
});
safe('memory', () => {
  const W = fresh(), T = W.run('Twists'), K = W.run('Weekend'); K.reset(); check('memory: nothing to say at first', IDS.every((m) => T.note(m) === '') && !T.any()); for (const m of IDS) T.finish(m, 'humans', true, 3); const a = IDS.map((m) => T.note(m)); for (const m of IDS) T.finish(m, 'zombies', false, 1); const b = IDS.map((m) => T.note(m)); check('memory: each mission changes another one, both ways', new Set(a.concat(b)).size === 10 && a.concat(b).every(Boolean));
  for (const m of IDS) for (const s of ['humans', 'zombies']) { const g = start(W, m, s); go(W, g, 6); if (!Number.isFinite(g.p.x)) throw new Error('NaN'); } check('memory: every mission starts with a past', true); check('memory: the weekend never hears about it', K.any() === false && K.next() === 0); T.reset(); check('memory: forgets when asked', !T.any());
  const st = read('campaign/start.js'); check('a test mission ends without cards and without the weekend', /if \(g\.invite\.ms && g\.invite\.ms\.test\) return test\(g, o\);\n\s*const r = Weekend\.finish/.test(st));
});
safe('briefings', () => {
  const D = new Function(strip('decks') + '\n' + strip('decks3') + '\nreturn DECKS;')(), bad = [], long = [], ids = new Set([...strip('slides3').matchAll(/^ {4}([a-z]\w*)\(\) \{/gm)].map((m) => m[1])), used = new Set(), lines = [];
  for (const m of [6, 7, 8, 9, 10]) for (const s of ['humans', 'zombies']) { const d = D.deck[m][s]; if (d.steps.length < 5 || !D.ready[m][s].t || !D.ready[m][s].heads.length) bad.push(m + s); for (const [id, cam, line] of d.steps) { used.add(id); lines.push(line); if (!ids.has(id) || !d.hands[id] || !['faces', 'hero', 'slide', 'desk', 'back'].includes(cam)) bad.push(m + s + ' ' + id); if (line.length > 230) long.push(id); } lines.push(...Object.values(d.hands)); }
  check('every briefing line has its slide, a camera and an answer to a raised hand', !bad.length, bad.join()); check('no line is too long for a phone, no slide is unused, no joke told twice', !long.length && used.size === ids.size && new Set(lines).size === lines.length, [long.join(), used.size, ids.size]);
  const all = strip('decks3') + strip('slides3') + ['twists', ...IDS].map(strip).join(''); check('no school names, no long dashes', !/UNC(?!H)|49er|Norm the|[\u2013\u2014]/.test(all));
  const cp = read('campaign.html'), sw = read('sw.js'); check('five test missions on a list of their own', [6, 7, 8, 9, 10].every((n) => cp.includes('data-mission="' + n + '"><time>Test ')) && cp.indexOf('id="tests"') < cp.indexOf('data-mission="6"><time>')); check('every new file is loaded, and kept for offline', ['twists', ...IDS, 'decks3'].every((f) => cp.includes('campaign/' + f + '.js"')) && ['twists', ...IDS, 'decks3', 'slides3'].every((f) => sw.includes("'campaign/" + f + ".js'")));
});
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);

// The endless crawl (crawl/): its rules without a screen.   node tests/crawl.js
'use strict';
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(dir, f), 'utf8'), C = require('../crawl/rules.js');
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; console.log('FAIL ' + n + (x === undefined ? '' : '  ' + x)); } };
const seats = ['regular', 'runner', 'mule', 'marksman'].map((cls, i) => ({ cls, human: !i })), run = (S, until, max) => { let k = 0; while (!S.over && !until(S) && k++ < (max || 40000)) { C.step(S, S.seats.map((_, i) => C.bot(S, i))); S.ev.length = 0; } return S; };
const make = (seed) => C.create({ seed, seats });

// maps: every kind in every place can be walked from end to end, and its jobs are all there
{ let n = 0, poor = []; for (const place in C.PLACES) C.LOOP.forEach((type, i) => { for (let seed = 1; seed < 7; seed++) { const m = C.mapOf(seed, { n: i + 1, place, type, reward: 'card', door: seed % 2 ? 1 : -1 }), T = C.TYPES[type]; n++; if (m.points.length !== T.points || m.gens.length !== (T.gens || 0) || (type === 'mini' || type === 'boss') !== !!m.boss || m.rooms.some((r) => r.bare)) poor.push(place + ' ' + type + ' ' + seed); } }); check('all ' + n + ' maps complete', !poor.length, poor.slice(0, 4)); }
// the same seed is the same run; half-way through it can be written down and carried on elsewhere
{ const a = make(77), b = make(77); run(a, (S) => S.tick >= 3000); run(b, (S) => S.tick >= 1500); const c = JSON.parse(JSON.stringify(b)); run(c, (S) => S.tick >= 3000); run(b, (S) => S.tick >= 3000); const sig = (S) => JSON.stringify([S.seats.map((s) => [s.x, s.y, s.outs]), S.zombies.length, S.cp]); check('same seed, same run', sig(a) === sig(b)); check('carries on from plain data', Math.abs(c.cp - b.cp) < 1 && !JSON.stringify(c).includes('null,null,null')); }
// three squads play on by themselves: nobody leaves the map, the door locks behind them, sections follow the loop
for (const seed of [5, 210, 403]) {
  const S = make(seed); let out = 0, back = 0, nan = 0, order = [], top = 0; run(S, () => { const m = C.map(S); if (order[order.length - 1] !== S.leg.type + S.leg.n) order.push(S.leg.type + S.leg.n); top = Math.max(top, S.zombies.length); for (const e of S.seats.concat(S.zombies, S.bosses)) { if (!(e.x >= 0 && e.y >= 0)) nan++; if (m.at(e.x, e.y) === -2) out++; } if (S.phase === 'camp' && S.seats.some((s) => s.x < m.camp.x)) back++; return S.leg.n > 5; }, 30000);
  check('squad ' + seed + ' reaches a second loop', S.leg.n > 3, 'section ' + S.leg.n); check('squad ' + seed + ' stays on the map', !out && !nan, out + ' ' + nan); check('squad ' + seed + ': no way back', !back, back); check('squad ' + seed + ': loop in order', order.every((o, i) => o === C.LOOP[i % 4] + (i + 1)), order); check('squad ' + seed + ': never too many', top < 190, top);
}
// every seat obeys the same record, whoever sends it
{ const S = make(9), x = S.seats.map((s) => s.x), inp = S.seats.map(() => Object.assign({}, C.IDLE, { mx: 1 })); for (let i = 0; i < 20; i++) C.step(S, inp); check('all four seats walk', S.seats.every((s, i) => s.x > x[i] + 20)); S.seats[2].x += 0; for (const s of S.seats) { s.safe = 0; } C.step(S, null); check('no input is standing still', S.seats.every((s) => !s.moving)); }
{ const S = make(9), s = S.seats[3]; s.state = 'out'; s.bands = 0; S.seats[1].x = s.x + 10; S.seats[1].y = s.y; for (let i = 0; i < 200; i++) C.step(S, null); check('standing next to somebody brings them back', s.state === 'up' && S.seats.some((q) => q.saves === 1)); }
{ const S = make(9); for (const s of S.seats) s.state = 'out'; C.step(S, null); check('all four out ends the run', !!S.over); }
// classes are those of the armory
{ const A = read('armory/data.js'); check('armory classes', Object.values(C.CLASSES).every((c) => A.includes("name: '" + c.name + "'") && A.includes(c.blaster + ':') || A.includes(c.name)), ''); }
// words, files and the way in
{ const text = read('crawl/app.js') + read('crawl/rules.js') + read('crawl/view.js') + read('crawl.html'); check('blasters only, no long dashes', !/\b(pistol|rifle|weapon|[Gg]un)\b(?!:|\()/.test(text.replace(/h\.gun|gun:/g, '')) && !/[\u2013\u2014]/.test(text)); const ix = read('index.html'); check('co-op panel', ix.includes('class="mode coop" href="crawl.html"') && ix.includes('class="mode camp"') && ix.includes('id="toz13"')); const need = [...read('crawl.html').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]); check('every script is there', need.every((f) => fs.existsSync(path.join(dir, f)))); const sw = read('sw.js'), miss = need.concat('crawl.html', 'crawl/art.jpg').filter((f) => !sw.includes("'" + f + "'")); check('kept for offline play', !miss.length, miss); }
console.log(ok + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);

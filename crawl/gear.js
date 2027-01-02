'use strict';
// What you can carry in Late for Class: the blasters of the armory with numbers of their own, and what each part does here.
// The idea: an unlock is another way to play, not more power. Every blaster gets about the same damage out in the long run
// (tests/crawl.js checks power()), and every part that helps somewhere costs something somewhere else.
// A build is a plain list: ['diana', 'bcar', 'dot']. No list: the blaster of your class.
const CrawlGear = (() => {
  const A = typeof ARMORY !== 'undefined' ? ARMORY : require('../armory/data.js');
  // cd: seconds between darts, range and speed in px, dmg per dart, jit: how crooked, pierce: zombies a dart goes through, count and fan: darts at once, walk: how fast you are with it
  const B = {
    stryfe:  { name: 'Stryfe', cd: 0.24, mag: 14, reload: 1.4, range: 420, speed: 620, dmg: 1, jit: 0.05 },
    outlaw:  { name: 'Dart Zone Outlaw', cd: 0.34, mag: 6, reload: 0.9, range: 400, speed: 620, dmg: 1.7, jit: 0.03 },
    meowser: { name: 'OFD Meowser', cd: 0.14, mag: 22, reload: 2.0, range: 340, speed: 600, dmg: 0.65, jit: 0.1 },
    seagull: { name: 'Worker Seagull', cd: 0.5, mag: 10, reload: 1.6, range: 480, speed: 760, dmg: 2.2, jit: 0.012, pierce: 1 },
    // V33: the rest of the armory
    jolt:        { name: 'Jolt', cd: 0.1, mag: 1, reload: 0.62, range: 380, speed: 620, dmg: 2, jit: 0.01, pierce: 1, walk: 1.05, tip: 'One dart, goes through two' },
    hamster:     { name: 'Hamster', cd: 0.1, mag: 1, reload: 0.5, range: 420, speed: 680, dmg: 1.7, jit: 0.015, walk: 1.06, tip: 'One dart, quick hands, quick feet' },
    blazer:      { name: 'Retro-Shot Blazer', cd: 0.28, mag: 6, reload: 1.0, range: 370, speed: 580, dmg: 1.5, jit: 0.035, walk: 1.02, tip: 'Six quick ones' },
    nightingale: { name: 'Nightingale 2.0', cd: 0.16, mag: 16, reload: 1.3, range: 375, speed: 620, dmg: 0.8, jit: 0.085, tip: 'A stream of small darts' },
    diana:       { name: 'Diana', cd: 0.18, mag: 11, reload: 1.0, range: 395, speed: 640, dmg: 0.9, jit: 0.05, walk: 1.02, tip: 'Quick, and quick to reload' },
    repeater:    { name: 'Nitroshot+ Repeater', cd: 0.4, mag: 12, reload: 2.4, range: 465, speed: 700, dmg: 1.9, jit: 0.02, tip: 'Twelve hard ones, then a long reload' },
    nexusx:      { name: 'Nexus Pro X', cd: 0.32, mag: 12, reload: 1.6, range: 445, speed: 700, dmg: 1.45, jit: 0.03, tip: 'A bit of everything' },
    harrier:     { name: 'Harrier', cd: 0.45, mag: 5, reload: 1.2, range: 510, speed: 760, dmg: 2.2, jit: 0.01, pierce: 1, walk: 0.98, tip: 'Far and straight, five at a time' },
    kunlun:      { name: 'Kunlun', cd: 0.85, mag: 6, reload: 1.8, range: 560, speed: 860, dmg: 3.6, jit: 0, pierce: 2, walk: 0.95, tip: 'One dart, a whole row of zombies' },
    breacher:    { name: 'Breacher', cd: 0.6, mag: 5, reload: 1.9, range: 310, speed: 620, dmg: 1.12, jit: 0.03, count: 3, fan: 0.15, tip: 'Three darts at once, up close' },
    vesper:      { name: 'Vesper', cd: 0.15, mag: 16, reload: 1.6, range: 410, speed: 660, dmg: 0.8, jit: 0.06, walk: 0.98, tip: 'Fast and fairly straight' },
    fdl3:        { name: 'FDL-3', cd: 0.16, mag: 22, reload: 2.2, range: 400, speed: 650, dmg: 0.82, jit: 0.06, walk: 0.97, tip: 'Keeps going and going' },
    praxis:      { name: 'Vortex Praxis', cd: 0.42, mag: 10, reload: 1.6, range: 440, speed: 500, dmg: 1.5, jit: 0.03, pierce: 1, tip: 'Slow discs that go through two' },
    pyragon:     { name: 'Vortex Pyragon', cd: 0.3, mag: 40, reload: 3.4, range: 400, speed: 520, dmg: 1.15, jit: 0.055, walk: 0.97, tip: 'Forty discs, and then a break' },
  };
  // parts: good and bad in words, e: what it multiplies (stam: how long you can sprint). Magazines work out by themselves: more darts, longer reload
  const P = {
    pcar: ['Twice as straight', '5% softer darts', { jit: 0.5, dmg: 0.95 }], bcar: ['Much straighter, 5% further', '6% slower to fire', { jit: 0.4, range: 1.05, cd: 1.06 }], sbcar: ['Straightest of all, 8% further', '12% longer reload', { jit: 0.34, range: 1.08, reload: 1.12 }],
    long: ['12% further', 'Walk 3% slower', { range: 1.12, walk: 0.97 }], shroud: ['Looks the part', '', {}], horn: ['A party', '', {}], cone: ['Very orange', '', {}],
    iron: ['A bit straighter', '', { jit: 0.95 }], dot: ['Straighter', '4% less sprint', { jit: 0.82, stam: 0.96 }], scope: ['8% further', 'Walk 3% slower', { range: 1.08, walk: 0.97 }], tube: ['4% further', '5% less sprint', { range: 1.04, stam: 0.95 }], duck: ['A duck', '', {}],
    vert: ['Straighter', '5% less sprint', { jit: 0.82, stam: 0.95 }], angled: ['8% quicker reload', 'A bit more crooked', { reload: 0.92, jit: 1.15 }], stub: ['6% more sprint', 'A bit more crooked', { stam: 1.06, jit: 1.15 }], bipod: ['Twice as straight, 5% further', 'Walk 4% slower', { jit: 0.5, range: 1.05, walk: 0.96 }], chicken: ['A chicken', '', {}],
    aframe: ['Straighter', '4% longer reload', { jit: 0.82, reload: 1.04 }], premium: ['Much straighter', 'Walk 2% slower', { jit: 0.7, walk: 0.98 }], light: ['Straighter', '3% softer darts', { jit: 0.8, dmg: 0.97 }], cheeks: ['12% quicker reload', 'Walk 3% slower', { reload: 0.88, walk: 0.97 }], maresleg: ['Walk 4% faster', 'Much more crooked', { walk: 1.04, jit: 1.6 }], noodle: ['8% more sprint', 'A bit more crooked', { stam: 1.08, jit: 1.2 }],
    slug: ['One hard dart, 35% further', 'No more three at once', { range: 1.35 }],
    soft: ['Fire 20% faster', '16% softer darts, 8% shorter', { cd: 1 / 1.2, dmg: 0.84, range: 0.92 }], hot: ['20% harder darts, 6% further', 'Fire 20% slower', { dmg: 1.2, range: 1.06, cd: 1.22 }], full: ['Fire 12% faster', '5% softer, more crooked, 8% longer reload', { cd: 1 / 1.12, jit: 1.3, reload: 1.08, dmg: 0.95 }], kit: ['10% further, faster darts', '8% longer reload', { range: 1.1, speed: 1.12, reload: 1.08 }], fauto: ['Fire 60% faster', '36% softer, more crooked', { cd: 1 / 1.6, dmg: 0.64, jit: 1.5 }],
    s3: ['Fire 25% faster', '19% softer, a bit more crooked', { cd: 1 / 1.25, dmg: 0.81, jit: 1.1 }], s4: ['Fire 50% faster', '32% softer, more crooked', { cd: 1 / 1.5, dmg: 0.68, jit: 1.3 }], low: ['Walk 5% faster, quicker reload', '20% shorter', { walk: 1.05, reload: 0.9, range: 0.8 }],
  };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), made = new Map();
  // only what exists and fits: from a save, or from somebody else's phone
  function clean(g, cls) {
    if (!Array.isArray(g) || !has(B, g[0])) return cls === undefined ? null : [cls]; const o = {}; for (const id of g.slice(1, 9)) { const p = typeof id === 'string' && A.part(id); if (p && A.fits(g[0], id)) o[p.slot] = id; } return [g[0]].concat(A.slots.map((s) => o[s.id]).filter(Boolean));
  }
  const magOf = (id, part) => Math.max(1, Math.round(B[id].mag * Math.min(2, A.part(part).e.mag / A.get(id).mag)));
  // the numbers of a blaster with its parts on
  function stats(g) {
    const k = g.join('.'); let s = made.get(k); if (s) return s; s = Object.assign({ pierce: 0, count: 1, fan: 0, walk: 1, stam: 1 }, B[g[0]]);
    for (const id of g.slice(1)) { const p = A.part(id); if (p.slot === 'mag' && p.e.mag) { const n = magOf(g[0], id); s.reload *= n / s.mag; s.mag = n; } if (id === 'slug') { s.dmg *= s.count * 0.88; s.count = 1; s.fan = 0; s.pierce++; } const e = has(P, id) && P[id][2]; for (const q in e) s[q] *= e[q]; }
    made.set(k, s); if (made.size > 300) made.delete(made.keys().next().value); return s;
  }
  // good and bad of a part, in words
  function words(id, g) { const p = A.part(id); if (p.slot === 'mag' && p.e.mag) { const n = magOf(g, id), b = B[g], d = Math.round((n / b.mag - 1) * 100); return d > 0 ? [n + ' darts', d + '% longer reload'] : d < 0 ? [-d + '% quicker reload', 'Only ' + n + ' darts'] : ['Looks different', '']; } return p.slot === 'charm' || p.slot === 'skin' ? [p.slot === 'skin' ? 'A new coat of paint' : 'Nonsense', ''] : P[id].slice(0, 2); }
  const power = (s) => s.mag * s.dmg * s.count / ((s.mag - 1) * s.cd + Math.max(s.cd, s.reload));      // damage a second, reloads included
  return { BLASTER: B, PART: P, clean, stats, words, power, slots: A.slots, part: A.part, options: (g, slot) => A.options(g, slot).filter((id) => slot === 'charm' || slot === 'skin' || slot === 'mag' || has(P, id)) };
})();
if (typeof module !== 'undefined') module.exports = CrawlGear;

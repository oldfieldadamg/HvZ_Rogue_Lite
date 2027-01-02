'use strict';
// The endless crawl: all its rules, no screen. Four equal seats (S.seats), each driven by one input record a step, whoever fills it
// in: a person, a bot (Crawl.bot) or later somebody online. Nothing in here knows which seat is "you"; only view.js and app.js do.
//   S = Crawl.create({ seed, seats: [{ cls, name, human }] x 4 })
//   Crawl.step(S, inputs)      one fixed step of Crawl.DT. inputs[i] = { mx, my, ax, ay, fire, sprint, sock, reload, pick }
//                              ax/ay: where to aim, seen from the seat (null: aims by itself), pick: id of the level-up card
// S is plain data, so JSON.stringify(S) is the whole run: another phone can carry on from it. The map is not in S: it is made
// again from the seed and the section (Crawl.map(S)). Things have ids that stay (S.id counts up). What happened (sounds, words,
// hits) lands in S.ev until whoever shows the game empties it.
const Crawl = (() => {
  const DT = 1 / 60, COLS = 7, ROWS = 3, CW = 800, CH = 720, WALL = 40, GAP = 200, W = COLS * CW, H = ROWS * CH, TAU = Math.PI * 2, R = 12;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // ------------------------------------------------------------ numbers ----
  // the order of the section types. Change this line to change the loop; every type is described in TYPES
  const LOOP = ['horde', 'mini', 'power', 'boss'];
  const TYPES = {
    horde: { name: 'Horde', goal: 'Shut down every respawn point', cells: 5, points: 4, crowd: 1, ambient: 1 },
    mini:  { name: 'Hunt', goal: 'Find the mini boss and take it out', cells: 5, points: 2, crowd: 0.9, ambient: 0.9 },
    power: { name: 'Squeeze', goal: 'Start the generators: stand next to them', cells: 5, points: 2, gens: 3, crowd: 0.9, ambient: 0.9 },
    boss:  { name: 'Boss', goal: 'Beat the boss', cells: 3, points: 1, crowd: 0.8, ambient: 0.6 },
  };
  // the places. stage: whose floor and light the 3D view borrows; B big, R round, L low, O odd cover: [kind, w, h] or [kind, r]
  const PLACES = {
    quad:      { name: 'The Quad', stage: 'quad', B: ['planter', 130, 62], R: ['tree', 30], L: ['pbench', 90, 26], O: ['statue', 44], wall: '#8a4a3a', roof: '#6d3a2e', trim: '#efe9dc', cap: '#a39a8a', h: 74 },
    garage:    { name: 'Parking Deck', stage: 'garage', B: ['car', 92, 46], R: ['tires', 26], L: ['barrier', 130, 22], O: ['cpillar', 40, 40], wall: '#777b80', roof: '#3a3d42', trim: '#e8b70a', cap: '#5b6066', h: 66 },
    gym:       { name: 'The Gym', stage: 'gym', B: ['bleacher', 230, 70], R: ['mat', 90, 64], L: ['ballcart', 46, 34], O: ['mat', 110, 80], wall: '#b9a182', roof: '#4a3423', trim: '#c8102e', cap: '#7d5a3c', h: 66 },
    warehouse: { name: 'Loading Dock', stage: 'warehouse', B: ['crate', 124, 66], R: ['tires', 28], L: ['pallets', 100, 60], O: ['forklift', 104, 50], wall: '#5d6a74', roof: '#2b3238', trim: '#ff7a1a', cap: '#3c454c', h: 66 },
    dining:    { name: 'Dining Hall', stage: 'gym', B: ['picnic', 110, 50], R: ['picnic', 110, 50], L: ['planter', 90, 40], O: ['foodtruck', 160, 62], wall: '#9a5b3c', roof: '#3d2519', trim: '#ffd166', cap: '#6b4630', h: 66 },
    trail:     { name: 'Nature Trail', stage: 'forest', B: ['hollowlog', 140, 46], R: ['pine', 30], L: ['rock', 24], O: ['camp', 150, 84], wall: '#2f5a34', roof: '#1f4327', trim: '#3f7a40', h: 46, hedge: true },
  };
  // the four classes of the armory (armory/data.js): same multipliers, each with the blaster it brings
  const CLASSES = {
    regular:  { name: 'Regular', blaster: 'stryfe', look: 'survivor', good: 'No weak spots', bad: 'No strong ones either', m: {} },
    runner:   { name: 'Runner', blaster: 'outlaw', look: 'ofd', good: '25% more sprint', bad: 'Reloads 20% slower', m: { stamina: 1.25, reload: 1.2 } },
    mule:     { name: 'Pack Mule', blaster: 'meowser', look: 'engineer', good: '50% bigger magazines', bad: 'Walks 8% slower', m: { mag: 1.5, speed: 0.92 } },
    marksman: { name: 'Marksman', blaster: 'seagull', look: 'sniper', good: '20% more range', bad: '20% less sprint', m: { range: 1.2, stamina: 0.8 } },
  };
  const BLASTER = {
    stryfe:  { name: 'Stryfe', cd: 0.24, mag: 14, reload: 1.4, range: 420, speed: 620, dmg: 1, jit: 0.05 },
    outlaw:  { name: 'Dart Zone Outlaw', cd: 0.34, mag: 6, reload: 0.9, range: 400, speed: 620, dmg: 1.7, jit: 0.03 },
    meowser: { name: 'OFD Meowser', cd: 0.14, mag: 22, reload: 2.0, range: 340, speed: 600, dmg: 0.65, jit: 0.1 },
    seagull: { name: 'Worker Seagull', cd: 0.5, mag: 10, reload: 1.6, range: 480, speed: 760, dmg: 2.2, jit: 0.012, pierce: 1 },
  };
  const K = { speed: 178, sprint: 1.5, stam: 100, drain: 30, regen: 22, bands: 4, safe: 1.6, revive: 3, reviveR: 62, socks: 3, sockR: 100, sockStun: 2.6, cap: 44, capMax: 70, tent: 36, tentUp: 9, room: 18, roomUp: 0.5, roomMax: 24, wake: 520, wakeR: 240, pop: 0.72, popUp: 0.018, popMin: 0.4, popNear: 13, pack: 4, zhp: 0.12, zhp2: 0.016, gateWait: 6, pickWait: 20, genSec: 11, genR: 120 };
  const ZOMBIE = {
    basic:   { hp: 1, speed: 92, r: 12 }, fast: { hp: 0.8, speed: 142, r: 10 }, noodle: { hp: 1.2, speed: 92, r: 12, reach: 32 },
    shield:  { hp: 2, speed: 74, r: 14 }, spitter: { hp: 1.2, speed: 82, r: 12 },
  };
  const FROM = { basic: [1, 5], fast: [2, 2], noodle: [3, 1.5], shield: [4, 1.2], spitter: [5, 1] };      // from which section, and how often
  // mini bosses test one thing each, bosses test the squad. how: what they do (see boss())
  const BOSS = {
    zena: { name: 'John Zena', hp: 150, speed: 100, r: 20, how: ['charge'], hide: true, tip: 'You can\'t see him until he charges' },
    oz:   { name: 'The OZ', hp: 125, speed: 158, r: 14, how: ['lunge'], dodge: 0.4, tip: 'Fast, and dodges darts. Socks stop him' },
    bfz:  { name: 'The BFZ', hp: 210, speed: 62, r: 32, how: ['slam'], tip: 'Two pool noodles. Get out of the ring' },
    mod:  { name: 'The Mod', hp: 330, speed: 84, r: 18, how: ['check', 'charge'], tip: 'RULE CHECK: stand still or get stunned' },
    dean: { name: 'The Dean', hp: 360, speed: 78, r: 26, how: ['slam', 'charge'], ward: true, tip: 'A sock breaks his shield' },
  };
  const MINIS = ['zena', 'oz', 'bfz'], BOSSES = ['mod', 'dean'];
  const CARDS = {
    dmg:    { name: 'Heavier darts', text: 'Darts hit 20% harder', max: 9 }, fire: { name: 'Stronger motor', text: 'Fire 15% faster', max: 6 },
    mag:    { name: 'Extendo mag', text: '40% more darts per magazine', max: 5 }, reload: { name: 'Quick hands', text: 'Reload 18% faster', max: 5 },
    speed:  { name: 'New sneakers', text: 'Move 7% faster', max: 4 }, range: { name: 'Longer barrel', text: 'Shoot 15% further', max: 4 },
    band:   { name: 'Spare bandana', text: 'Survive one more tag', max: 3 }, medic: { name: 'Team player', text: 'Bring squad-mates back twice as fast', max: 1 },
    sock:   { name: 'Laundry day', text: 'Carry one more sock bomb', max: 3 }, pierce: { name: 'Hard tips', text: 'Darts go through one more zombie', max: 2 },
    stam:   { name: 'Leg day', text: '30% more sprint', max: 3 },
  };
  // what a door promises; you get it when you reach the next checkpoint
  const REWARDS = { card: 'An extra card for everyone', heal: 'All bandanas back', socks: 'One more sock for everyone', darts: '8% harder darts for everyone' };

  // ---------------------------------------------------------------- dice ----
  function mulberry(a) { return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const mix = (...n) => { let h = 2166136261; for (const v of n) h = Math.imul(h ^ (v | 0), 16777619) ^ (h >>> 13); return h >>> 0; };
  function rnd(S) { S.r = (S.r + 0x6D2B79F5) | 0; let t = Math.imul(S.r ^ (S.r >>> 15), 1 | S.r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const rr = (S, a, b) => a + rnd(S) * (b - a), pick = (r, l) => l[Math.floor(r() * l.length)];

  // ----------------------------------------------------------------- map ----
  // handmade rooms: [cover, x, y] with x and y from -1 to 1. key = where a respawn point, generator or boss stands
  const ROOMS = [
    { key: [0, 0], p: [['B', -0.5, -0.5], ['B', 0.5, 0.5], ['R', 0.5, -0.55], ['R', -0.5, 0.55], ['L', 0, -0.62], ['L', 0, 0.62]] },
    { key: [0.1, -0.45], p: [['O', 0, 0.1], ['R', -0.6, -0.6], ['R', 0.65, -0.6], ['B', -0.45, 0.6], ['B', 0.5, 0.6], ['L', -0.35, -0.2], ['L', 0.5, -0.15]] },
    { key: [0, 0.45], p: [['B', -0.55, -0.35], ['B', 0, -0.35], ['B', 0.55, -0.35], ['R', -0.7, 0.6], ['R', 0.7, 0.6], ['L', -0.35, 0.25], ['L', 0.35, 0.25]] },
    { key: [0.05, 0.05], p: [['R', -0.35, -0.35], ['R', 0.35, -0.35], ['R', -0.35, 0.35], ['R', 0.35, 0.35], ['B', -0.75, 0.68], ['B', 0.75, -0.68], ['L', 0, -0.72]] },
    { key: [0.5, 0.45], p: [['B', -0.2, -0.62], ['B', -0.2, -0.3], ['O', -0.5, 0.5], ['R', 0.25, 0.15], ['R', 0.7, -0.5], ['L', 0.1, 0.65]] },
    { key: [-0.4, -0.45], p: [['O', 0.5, 0.45], ['O', -0.45, 0.5], ['L', 0.1, -0.3], ['R', 0.45, -0.5], ['L', 0.05, 0.25], ['R', -0.72, 0.05]] },
    { key: [0, 0], p: [['L', -0.45, -0.3], ['L', 0.45, -0.3], ['L', -0.45, 0.3], ['L', 0.45, 0.3], ['R', -0.72, -0.68], ['R', 0.72, 0.68], ['R', 0.72, -0.68], ['R', -0.72, 0.68]] },
    { key: [0.45, -0.4], p: [['B', -0.4, 0], ['B', 0.15, 0.15], ['R', -0.1, -0.6], ['R', 0.65, 0.3], ['B', -0.5, 0.68], ['L', -0.6, -0.45], ['L', 0.3, 0.62]] },
  ];
  const ARENA = { key: [0.25, 0], p: [['R', -0.62, -0.62], ['R', 0.7, -0.66], ['R', -0.62, 0.62], ['R', 0.7, 0.66]] };
  const DOORY = 175;      // the two doors at the far side of a checkpoint sit this far above and below the middle
  const rect = (kind, x, y, w, h, o) => Object.assign({ kind, shape: 'rect', x, y, w, h, bx: x, by: y, bw: w, bh: h }, o), round = (kind, x, y, r, o) => Object.assign({ kind, shape: 'circle', x, y, r, bx: x - r, by: y - r, bw: 2 * r, bh: 2 * r }, o);

  const made = new Map();      // maps are rebuilt from the seed whenever they are needed; the last few are kept
  function map(S) { return mapOf(S.seed, S.leg); }
  function mapOf(seed, leg) {
    const id = [seed, leg.n, leg.place, leg.type, leg.door].join(); let m = made.get(id); if (m) return m;
    m = build(mulberry(mix(seed, leg.n, leg.place.length * 31 + leg.place.charCodeAt(0), LOOP.indexOf(leg.type))), leg); m.id = id; made.set(id, m); if (made.size > 3) made.delete(made.keys().next().value); return m;
  }
  function build(r, leg) {
    const T = TYPES[leg.type], P = PLACES[leg.place], used = new Map(), key = (c, q) => c + ',' + q, path = [];
    // the way: mostly to the right, now and then up or down, a checkpoint at both ends
    let c = 0, q = 1, turns = T.cells > 4 ? 2 : 1; path.push([c, q]); c++; path.push([c, q]); let side = true;
    while (path.length < T.cells + 1) {
      const up = [-1, 1].filter((d) => q + d >= 0 && q + d < ROWS && !path.some(([a, b]) => a === c && b === q + d));
      if (!side && turns > 0 && up.length && r() < 0.6) { q += pick(r, up); turns--; side = true; } else { c++; side = false; }
      path.push([c, q]);
    }
    c++; path.push([c, q]); path.forEach((p, i) => used.set(key(p[0], p[1]), i));
    const last = path.length - 1, open = new Set(), link = (a, b) => { const s = [a, b].sort((u, v) => u[0] - v[0] || u[1] - v[1]); return s[0].join() + '|' + s[1].join(); };
    for (let i = 0; i < last; i++) open.add(link(path[i], path[i + 1]));
    // one or two dead ends with something in them
    const nooks = []; for (let t = 0; t < 12 && nooks.length < (T.cells > 4 ? 2 : 0); t++) { const i = 1 + Math.floor(r() * (last - 1)), [a, b] = path[i], d = r() < 0.5 ? -1 : 1, n = [a, b + d]; if (n[1] < 0 || n[1] >= ROWS || used.has(key(n[0], n[1]))) continue; used.set(key(n[0], n[1]), -1); nooks.push(n); open.add(link(path[i], n)); }
    const ob = [], mid = (a) => [(a[0] + 0.5) * CW, (a[1] + 0.5) * CH], wall = (x, y, w, h) => ob.push(rect('cwall', x, y, w, h)), T2 = WALL / 2;
    for (let a = 0; a < COLS; a++) for (let b = 0; b < ROWS; b++) if (!used.has(key(a, b))) ob.push(rect('croof', a * CW + T2, b * CH + T2, CW - WALL, CH - WALL));
    const vGap = (x, y0, gaps) => { let y = y0 - T2; for (const g of gaps) { wall(x - T2, y, WALL, g - GAP / 2 - y); y = g + GAP / 2; } wall(x - T2, y, WALL, y0 + CH + T2 - y); };
    for (let b = 0; b < ROWS; b++) for (let a = 0; a <= COLS; a++) {      // walls that run up and down
      const A = used.get(key(a - 1, b)), B = used.get(key(a, b)); if (A === undefined && B === undefined) continue; const x = a * CW, y = b * CH, m = y + CH / 2;
      if (A === last) { vGap(x, y, [m - DOORY, m + DOORY]); for (const d of [-1, 1]) ob.push(rect('cgate', x - 10, m + d * DOORY - GAP / 2, 20, GAP, { door: d })); } else if (A === 0) { vGap(x, y, [m - DOORY, m + DOORY]); ob.push(rect('cgate', x - 10, m - leg.door * DOORY - GAP / 2, 20, GAP)); }
      else if (B === 0) { vGap(x, y, [m]); ob.push(rect('cgate', x - 10, m - GAP / 2, 20, GAP)); } else if (A !== undefined && B !== undefined && open.has(link([a - 1, b], [a, b]))) vGap(x, y, [m]); else wall(x - T2, y - T2, WALL, CH + WALL);
    }
    for (let a = 0; a < COLS; a++) for (let b = 0; b <= ROWS; b++) {      // walls that run across
      const A = used.get(key(a, b - 1)), B = used.get(key(a, b)); if (A === undefined && B === undefined) continue; const x = a * CW, y = b * CH, m = x + CW / 2;
      if (A !== undefined && B !== undefined && open.has(link([a, b - 1], [a, b]))) { wall(x - T2, y - T2, CW / 2 - GAP / 2 + T2, WALL); wall(m + GAP / 2, y - T2, CW / 2 - GAP / 2 + T2, WALL); } else wall(x - T2, y - T2, CW + WALL, WALL);
    }
    // what stands in the rooms
    const base = ob.length, rooms = [], bag = []; let prevRoom = -1;
    const place = (cell, tpl, isNook) => {
      const [X, Y] = mid(cell), fx = r() < 0.5 ? -1 : 1, fy = r() < 0.5 ? -1 : 1, hx = CW / 2 - 90, hy = CH / 2 - 85, k = { x: X + tpl.key[0] * fx * hx, y: Y + tpl.key[1] * fy * hy }, mine = [];
      for (const [s, u, v] of tpl.p) {
        const D = P[s]; let x = X + (u * fx + (r() - 0.5) * 0.1) * hx, y = Y + (v * fy + (r() - 0.5) * 0.1) * hy, o;
        if (D.length === 2) { const q2 = D[1] * (0.88 + r() * 0.24); o = round(D[0] === 'pine' ? 'tree' : D[0], x, y, q2, D[0] === 'pine' ? { pine: true } : {}); } else { const turn = r() < 0.35 && D[1] > D[2] * 1.3, w = turn ? D[2] : D[1], h = turn ? D[1] : D[2]; o = rect(D[0], x - w / 2, y - h / 2, w, h); if (D[0] === 'car') o.color = pick(r, ['#c8102e', '#2b5fa8', '#e8e8ea', '#2a2a30', '#6a7480', '#0b6e4f', '#d9a21b']); }
        // ways in and out stay clear, and so does the key spot
        const cx = clamp(k.x, o.bx, o.bx + o.bw), cy = clamp(k.y, o.by, o.by + o.bh), near = (px, py, d) => Math.hypot(px - clamp(px, o.bx, o.bx + o.bw), py - clamp(py, o.by, o.by + o.bh)) < d;
        if (Math.hypot(cx - k.x, cy - k.y) < 78 || [[X - CW / 2, Y], [X + CW / 2, Y], [X, Y - CH / 2], [X, Y + CH / 2], [X - CW / 2, Y - DOORY], [X - CW / 2, Y + DOORY]].some(([a, b]) => near(a, b, 130)) || mine.some((e) => o.bx < e.bx + e.bw + 50 && o.bx + o.bw + 50 > e.bx && o.by < e.by + e.bh + 50 && o.by + o.bh + 50 > e.by)) continue;
        if (o.bx < X - CW / 2 + 30 || o.bx + o.bw > X + CW / 2 - 30 || o.by < Y - CH / 2 + 30 || o.by + o.bh > Y + CH / 2 - 30) continue;
        mine.push(o);
      }
      ob.push(...mine); rooms.push({ cell, x: X, y: Y, key: k, nook: !!isNook }); return k;
    };
    for (let i = 1; i < last; i++) { if (leg.type === 'boss' && i === last - 1) { place(path[i], ARENA); continue; } if (!bag.length) { bag.push(...ROOMS.keys()); } let j; do j = Math.floor(r() * bag.length); while (bag.length > 1 && bag[j] === prevRoom); prevRoom = bag.splice(j, 1)[0]; place(path[i], ROOMS[prevRoom]); }
    for (const n of nooks) place(n, pick(r, ROOMS), true);
    const m = { W, H, leg, place: P, ob, path, rooms, last, start: { x: CW / 2, y: path[0][1] * CH + CH / 2 }, camp: { x: path[last][0] * CW, y: path[last][1] * CH, cx: (path[last][0] + 0.5) * CW, cy: (path[last][1] + 0.5) * CH } };
    m.gate = rect('cgate', m.camp.x - 10, m.camp.cy - GAP / 2, 20, GAP);      // the way into the checkpoint: shut until the job is done, and again behind you
    const cellAt = (x, y) => used.get(key(Math.floor(x / CW), Math.floor(y / CH))); m.at = (x, y) => { const v = cellAt(x, y); return v === undefined ? -2 : v; };
    // buckets, so that only what is near gets looked at
    m.grid = Array.from({ length: COLS * ROWS * 4 }, () => []); const GX = CW / 2, GY = CH / 2; m.near = (x, y) => m.grid[clamp(Math.floor(x / GX), 0, COLS * 2 - 1) + clamp(Math.floor(y / GY), 0, ROWS * 2 - 1) * COLS * 2];
    const fill = () => { for (const l of m.grid) l.length = 0; for (const o of ob) for (let a = Math.max(0, Math.floor((o.bx - 50) / GX)); a <= Math.min(COLS * 2 - 1, Math.floor((o.bx + o.bw + 50) / GX)); a++) for (let b = Math.max(0, Math.floor((o.by - 50) / GY)); b <= Math.min(ROWS * 2 - 1, Math.floor((o.by + o.bh + 50) / GY)); b++) m.grid[a + b * COLS * 2].push(o); };
    fill(); m.nav = nav(m);
    // never a room you can't cross: if cover blocks the way, it goes
    { const reach = flood(m, [[m.start.x, m.start.y]], false), bad = rooms.filter((o) => at(reach, o.key.x, o.key.y) === 65535), endBad = at(reach, m.camp.cx, m.camp.cy) === 65535; if (bad.length || endBad) { ob.length = base; for (const o of rooms) o.bare = true; fill(); m.nav = nav(m); } }
    // the things to do, in rooms along the way
    const main = rooms.filter((o) => !o.nook), take = (n, from) => { const l = from.slice(), out = []; while (out.length < n && l.length) out.push(l.splice(Math.floor(r() * l.length), 1)[0]); return out.sort((a, b) => main.indexOf(a) - main.indexOf(b)); };
    m.gens = T.gens ? take(T.gens, main.slice(0)).map((o) => ({ x: o.key.x, y: o.key.y })) : [];
    const free = main.filter((o) => !m.gens.some((g) => g.x === o.key.x && g.y === o.key.y)), ends = leg.type === 'mini' || leg.type === 'boss'; m.boss = ends ? { x: main[main.length - 1].key.x, y: main[main.length - 1].key.y } : null;
    m.points = take(T.points, free.filter((o) => !ends || o !== main[main.length - 1])).map((o) => ({ x: o.key.x, y: o.key.y })); m.loot = rooms.filter((o) => o.nook).map((o) => ({ x: o.key.x, y: o.key.y }));
    return m;
  }

  // ---------------------------------------------------------- finding a way ----
  const NC = 40, NW = W / NC, NH = H / NC, DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], cellOf = (x, y) => clamp(Math.floor(y / NC), 0, NH - 1) * NW + clamp(Math.floor(x / NC), 0, NW - 1), at = (f, x, y) => f[cellOf(x, y)];
  function nav(m) { const b = new Uint8Array(NW * NH); for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) { const x = (i + 0.5) * NC, y = (j + 0.5) * NC, c = m.at(x, y); if (c === -2) { b[j * NW + i] = 1; continue; } for (const o of m.near(x, y)) if (touch(o, x, y, 20)) { b[j * NW + i] = 1; break; } if (!b[j * NW + i] && (c === 0 || c === m.last)) b[j * NW + i] = 2; } return b; }      // 1: nobody, 2: a checkpoint, no zombies
  function touch(o, x, y, r) { if (o.shape === 'circle') return (x - o.x) ** 2 + (y - o.y) ** 2 < (o.r + r) ** 2; const dx = x - clamp(x, o.x, o.x + o.w), dy = y - clamp(y, o.y, o.y + o.h); return dx * dx + dy * dy < r * r; }
  // somebody pressed against a wall stands in a blocked cell: the open cells next to it, on this side of the wall only
  function around(m, x, y) { const o = [], cx = Math.floor(x / NC), cy = Math.floor(y / NC); for (const [a, b] of DIRS) { const X = cx + a, Y = cy + b; if (X < 0 || Y < 0 || X >= NW || Y >= NH || m.nav[Y * NW + X] === 1) continue; let ok = true; for (let k = 1; k < 5 && ok; k++) { const u = x + ((X + 0.5) * NC - x) * k / 5, v = y + ((Y + 0.5) * NC - y) * k / 5; if (m.near(u, v).some((w) => touch(w, u, v, 1))) ok = false; } if (ok) o.push(Y * NW + X); } return o; }
  function flood(m, from, zombies) {      // how far every spot is from the nearest of `from`, on foot
    const d = new Uint16Array(NW * NH).fill(65535), q = new Int32Array(NW * NH), b = m.nav, no = (c) => b[c] === 1 || (zombies && b[c] === 2); let h = 0, t = 0;
    for (const [x, y] of from) { const c = cellOf(x, y), put = (i) => { if (d[i]) { d[i] = 0; q[t++] = i; } }; if (b[c] !== 1) put(c); else for (const i of around(m, x, y)) put(i); }
    while (h < t) { const c = q[h++], cx = c % NW, cy = (c / NW) | 0, n = d[c] + 1; for (let k = 0; k < 8; k++) { const x = cx + DIRS[k][0], y = cy + DIRS[k][1]; if (x < 0 || y < 0 || x >= NW || y >= NH) continue; const i = y * NW + x; if (d[i] <= n || no(i) || (k > 3 && (b[cy * NW + x] === 1 || b[y * NW + cx] === 1))) continue; d[i] = n; q[t++] = i; } }
    return d;
  }
  function downhill(m, f, e) {
    if (m.nav[cellOf(e.x, e.y)] === 1) { let i = -1; for (const k of around(m, e.x, e.y)) if (f[k] < 65535 && (i < 0 || f[k] < f[i])) i = k; if (i < 0) return null; const X = (i % NW + 0.5) * NC - e.x, Y = (((i / NW) | 0) + 0.5) * NC - e.y, l = Math.hypot(X, Y) || 1; return [X / l, Y / l]; }
    const c = cellOf(e.x, e.y), cx = c % NW, cy = (c / NW) | 0; let best = f[c], X = 0, Y = 0; for (const [a, b] of DIRS) { const x = cx + a, y = cy + b; if (x < 0 || y < 0 || x >= NW || y >= NH) continue; const v = f[y * NW + x]; if (v === 65535 || (a && b && (f[cy * NW + x] === 65535 || f[y * NW + cx] === 65535))) continue; if (v < best) { best = v; X = (x + 0.5) * NC - e.x; Y = (y + 0.5) * NC - e.y; } } const l = Math.hypot(X, Y); return l ? [X / l, Y / l] : null; }
  const shutNow = (S) => !S.open || S.phase === 'camp';
  function hits(S, m, x, y, r) { for (const o of m.near(x, y)) if (touch(o, x, y, r)) return o; return shutNow(S) && touch(m.gate, x, y, r) ? m.gate : null; }
  function clear(S, m, a, b, r) {      // nothing between two points
    const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(L / 14); for (let i = 1; i < n; i++) if (hits(S, m, a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, r)) return false; return true;
  }
  function push(e, o, r) {
    if (o.shape === 'circle') { const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy) || 0.01, k = o.r + r - d; if (k > 0) { e.x += dx / d * k; e.y += dy / d * k; } return; }
    const cx = clamp(e.x, o.x, o.x + o.w), cy = clamp(e.y, o.y, o.y + o.h), dx = e.x - cx, dy = e.y - cy, d = Math.hypot(dx, dy); if (d >= r) return;
    if (d) { e.x += dx / d * (r - d); e.y += dy / d * (r - d); return; } const l = e.x - o.x, q = o.x + o.w - e.x, t = e.y - o.y, b = o.y + o.h - e.y, n = Math.min(l, q, t, b); if (n === l) e.x = o.x - r; else if (n === q) e.x = o.x + o.w + r; else if (n === t) e.y = o.y - r; else e.y = o.y + o.h + r;
  }
  function settle(S, m, e, r) { for (const o of m.near(e.x, e.y)) push(e, o, r); if (shutNow(S)) push(e, m.gate, r); e.x = clamp(e.x, r, W - r); e.y = clamp(e.y, r, H - r);
    if (m.at(e.x, e.y) === -2 || hits(S, m, e.x, e.y, 1)) { if (e.gx !== undefined) { e.x = e.gx; e.y = e.gy; } } else { e.gx = e.x; e.gy = e.y; } }      // squeezed into a wall: back to the last good spot, never through it

  // what is worked out again from S and never saved: who can be reached how
  const memo = new WeakMap(); function brain(S) { let b = memo.get(S); if (!b || b.leg !== S.leg.n) { b = { leg: S.leg.n, f: {} }; memo.set(S, b); } return b; }
  function field(S, name, every, from, z) { const b = brain(S), o = b.f[name]; if (o && S.tick - o.t < every && S.tick >= o.t) return o.d; const l = from(); if (!l.length) return o ? o.d : null; const d = flood(map(S), l, z); b.f[name] = { t: S.tick, d }; return d; }

  // --------------------------------------------------------------- start ----
  function create(o) {
    const S = { v: 1, seed: (o.seed === undefined ? Math.floor(Math.random() * 2 ** 31) : o.seed) >>> 0, tick: 0, t: 0, id: 1, r: 0, phase: 'run', cp: 0, seats: [], leg: null, open: false, goal: null, zombies: [], shots: [], socks: [], balls: [], points: [], gens: [], loot: [], bosses: [], slams: [], camp: null, gateT: 0, legT: 0, spawnT: 4, stress: 0, calm: 0, stall: 0, far: 1, ev: [], over: null };
    S.r = mix(S.seed, 77);
    for (let i = 0; i < 4; i++) { const q = (o.seats || [])[i] || {}, cls = CLASSES[q.cls] ? q.cls : Object.keys(CLASSES)[i]; S.seats.push({ i, cls, name: q.name || CLASSES[cls].name, human: !!q.human, x: 0, y: 0, face: 0, aim: 0, state: 'up', cards: null, own: [], bands: 0, ammo: 0, reloadT: 0, fireT: 0, stam: 0, tired: false, kick: 0, safe: 0, stunT: 0, back: 0, socks: 0, sockT: 0, moving: 0, bonus: { dmg: 1, socks: 0 }, outs: 0, saves: 0, tags: 0 }); }
    enter(S, o.leg || { n: 1, place: 'quad', type: LOOP[0], reward: 'card', door: rnd(S) < 0.5 ? -1 : 1 }); S.cp = o.cp || 0;
    S.seats.forEach((s, i) => { const q = (o.seats || [])[i] || {}; if (q.own) s.own = q.own.slice(); if (q.bonus) Object.assign(s.bonus, q.bonus); }); for (const s of S.seats) { s.bands = stat(s, 'bands'); s.ammo = stat(s, 'mag'); s.stam = stat(s, 'stam'); s.socks = stat(s, 'socks'); } return S;
  }
  const have = (s, id) => { let n = 0; for (const c of s.own) if (c === id) n++; return n; };
  function stat(s, k) {
    const b = BLASTER[CLASSES[s.cls].blaster], m = CLASSES[s.cls].m, h = (id) => have(s, id);
    switch (k) { case 'speed': return K.speed * (m.speed || 1) * (1 + 0.07 * h('speed')); case 'stam': return K.stam * (m.stamina || 1) * (1 + 0.3 * h('stam')); case 'mag': return Math.round(b.mag * (m.mag || 1) * (1 + 0.4 * h('mag'))); case 'reload': return b.reload * (m.reload || 1) * Math.pow(0.82, h('reload'));
      case 'range': return b.range * (m.range || 1) * (1 + 0.15 * h('range')); case 'cd': return b.cd / (1 + 0.15 * h('fire')); case 'dmg': return b.dmg * (1 + 0.2 * h('dmg')) * s.bonus.dmg; case 'pierce': return (b.pierce || 0) + h('pierce'); case 'bands': return K.bands + h('band'); case 'socks': return K.socks + h('sock') + s.bonus.socks; default: return 0; }
  }
  const say = (S, k, o) => { if (S.ev.length < 400) S.ev.push(Object.assign({ id: S.id++, k }, o)); };
  function enter(S, leg) {
    const old = S.leg && map(S).camp; S.leg = leg; const m = map(S), T = TYPES[leg.type], n = leg.n;
    S.seats.forEach((s, i) => { if (old) { s.x += m.start.x - old.cx; s.y += m.start.y - old.cy; s.gx = s.x; s.gy = s.y; } else { s.x = m.start.x - 40 - (i >> 1) * 60; s.y = m.start.y + (i % 2 ? 45 : -45); } });
    S.phase = 'run'; S.open = false; S.camp = null; S.gateT = 0; S.legT = 0; S.stall = 0; S.far = 1; S.spawnT = 5; S.stress = 0; S.calm = 0; S.zombies = []; S.shots = []; S.socks = []; S.balls = []; S.slams = []; S.bosses = [];
    S.points = m.points.map((p) => { const hp = K.tent + K.tentUp * n + n * n; return { id: S.id++, x: p.x, y: p.y, hp, max: hp, t: 1, hit: 0 }; }); S.gens = m.gens.map((p) => ({ id: S.id++, x: p.x, y: p.y, k: 0, on: false, t: 0, busy: 0 })); S.loot = m.loot.map((p) => ({ id: S.id++, x: p.x, y: p.y, kind: rnd(S) < 0.5 ? 'band' : 'sock' }));
    if (m.boss) {      // the same mini bosses take turns; from the third loop on they come in pairs
      const loop = Math.ceil(n / LOOP.length), big = leg.type === 'boss', L = big ? BOSSES : MINIS, kinds = [L[(loop - 1 + (big ? 0 : S.seed % L.length)) % L.length]]; if (!big && loop > 2) kinds.push(L[(loop + (S.seed % L.length)) % L.length]);
      kinds.forEach((kind, i) => { const D = BOSS[kind], hp = Math.round(D.hp * (big ? 1 + 0.2 * (n - 4) + 0.03 * (n - 4) ** 2 : 1 + 0.2 * (n - 2) + 0.03 * (n - 2) ** 2) * (kinds.length > 1 ? 0.7 : 1)); S.bosses.push({ id: S.id++, kind, x: m.boss.x, y: m.boss.y + (kinds.length > 1 ? (i - 0.5) * 90 : 0), hp, max: hp, r: D.r, face: Math.PI, awake: false, act: 'walk', how: '', actT: 2.5, cx: 0, cy: 0, flash: 0, stun: 0, calls: 0, moves: i, hidden: false, ward: 0, wardT: 5, hideT: 3 }); });
    }
    for (const o of m.rooms) { if (leg.type === 'boss' && o === m.rooms[m.rooms.length - 1]) continue; const k = Math.round(Math.min(K.roomMax, K.room + K.roomUp * (n - 1)) * T.crowd * (o === m.rooms[0] ? 0.6 : 1)); for (let i = 0; i < k; i++) { const x = o.x + rr(S, -0.38, 0.38) * CW, y = o.y + rr(S, -0.38, 0.38) * CH; if (!hits(S, m, x, y, 18) && !S.points.some((p) => dist(p, { x, y }) < 60)) spawn(S, roll(S), x, y).idle = true; } }      // zombies hanging about in every room: they wake when they see you
    say(S, 'leg', { n, text: T.goal });
  }

  // ---------------------------------------------------------------- step ----
  const IDLE = { mx: 0, my: 0, ax: null, ay: null, fire: false, sprint: false, sock: false, reload: false, pick: null };
  const ups = (S) => S.seats.filter((s) => s.state === 'up');
  function nearest(list, e, max) { let b = null, d = max === undefined ? 1e9 : max; for (const o of list) { const q = dist(o, e); if (q < d) { d = q; b = o; } } return b; }
  function step(S, inputs) {
    if (S.over) return; S.tick++; S.t += DT; S.legT += DT; const m = map(S);
    for (let i = 0; i < 4; i++) seat(S, m, S.seats[i], (inputs && inputs[i]) || IDLE);
    shots(S, m); socks(S, m); zombies(S, m); balls(S, m); for (const b of S.bosses) boss(S, m, b); slams(S); if (S.phase === 'run') { points(S, m); gens(S); director(S, m); goal(S, m); } else camp(S, m, inputs || []);
    if (!ups(S).length) { S.over = { cp: S.cp, n: S.leg.n, place: PLACES[S.leg.place].name, t: S.t }; say(S, 'over'); }
  }
  // only the walking: a phone that plays along online does this for its own seat at once, and the host's answer corrects it
  function walk(S, m, s, inp) {
    const l = Math.hypot(inp.mx, inp.my), mv = Math.min(1, l), run = inp.sprint && !s.tired && mv > 0.2 && s.stunT <= 0; let v = stat(s, 'speed') * mv; if (s.stunT > 0) v = 0;
    if (run) { v *= K.sprint; s.stam -= K.drain * DT; if (s.stam <= 0) { s.stam = 0; s.tired = true; } } else { const M = stat(s, 'stam'); s.stam = Math.min(M, s.stam + K.regen * DT); if (s.stam > M * 0.35) s.tired = false; }
    if (v > 1) { s.x += inp.mx / l * v * DT; s.y += inp.my / l * v * DT; s.face = Math.atan2(inp.my, inp.mx); } s.moving = v > 1 ? 1 : 0;
    for (const o of S.seats) if (o !== s && o.state === 'up' && !s.human) { const d = dist(o, s) || 0.1, k = 26 - d; if (k > 0) { s.x += (s.x - o.x) / d * k * 0.3 + (d < 1 ? 0.3 * (s.i - 1.5) : 0); s.y += (s.y - o.y) / d * k * 0.3; } }      // bots step aside, people are never pushed
    for (const p of S.points) { const d = dist(p, s), k = 34 - d; if (k > 0) { s.x += (s.x - p.x) / (d || 1) * k; s.y += (s.y - p.y) / (d || 1) * k; } } for (const p of S.gens) push(s, { shape: 'circle', x: p.x, y: p.y, r: 26 }, R);
    settle(S, m, s, R);
  }
  // the one thing every seat does, whoever steers it
  function seat(S, m, s, inp) {
    s.kick = Math.max(0, s.kick - DT * 7); s.safe = Math.max(0, s.safe - DT); s.stunT = Math.max(0, s.stunT - DT); s.fireT = Math.max(0, s.fireT - DT); s.sockT = Math.max(0, s.sockT - DT);
    if (inp.pick && s.cards && s.cards.includes(inp.pick)) take(S, s, inp.pick);
    if (s.state !== 'up') {      // tagged out: a squad-mate next to you brings you back
      const pal = nearest(ups(S), s, K.reviveR); if (pal) { s.back += DT / (K.revive / (have(pal, 'medic') ? 2 : 1)); if (s.back >= 1) { revive(S, s, 1); pal.saves++; say(S, 'back', { i: s.i, x: s.x, y: s.y }); } } else s.back = Math.max(0, s.back - DT * 0.3); return;
    }
    walk(S, m, s, inp);
    for (let i = S.loot.length - 1; i >= 0; i--) if (dist(S.loot[i], s) < 34) { const q = S.loot.splice(i, 1)[0]; for (const o of S.seats) if (q.kind === 'sock') o.socks = Math.min(stat(o, 'socks') + 1, o.socks + 1); else if (o.state === 'up') o.bands = Math.min(stat(o, 'bands'), o.bands + 1); say(S, 'loot', { x: q.x, y: q.y, kind: q.kind }); }
    // darts
    if (s.reloadT > 0) { s.reloadT -= DT; if (s.reloadT <= 0) { s.reloadT = 0; s.ammo = stat(s, 'mag'); } } else if (s.ammo <= 0 || (inp.reload && s.ammo < stat(s, 'mag'))) { s.reloadT = stat(s, 'reload'); say(S, 'reload', { i: s.i, x: s.x, y: s.y }); }
    if (s.stunT > 0 || S.phase === 'camp') { s.aim = s.face; return; }
    const B = brain(S); let T = (B.aim || (B.aim = {}))[s.i]; if (S.tick % 5 === s.i || (T && T.hp <= 0)) T = B.aim[s.i] = target(S, m, s);
    const own = inp.fire && inp.ax !== null && inp.ax !== undefined && (inp.ax || inp.ay); let a = null; if (own) a = Math.atan2(inp.ay, inp.ax); else if (T && T.hp > 0) a = Math.atan2(T.y - s.y, T.x - s.x); else if (inp.fire) a = s.face;
    s.aim = a === null ? s.face : a;
    if (a !== null && s.fireT <= 0 && s.reloadT <= 0 && s.ammo > 0) {
      const b = BLASTER[CLASSES[s.cls].blaster], an = a + (rnd(S) - 0.5) * 2 * b.jit; s.ammo--; s.fireT = stat(s, 'cd'); s.kick = 1; const x = s.x + Math.cos(a) * 16, y = s.y + Math.sin(a) * 16;
      if (S.shots.length < 160) S.shots.push({ id: S.id++, i: s.i, x, y, vx: Math.cos(an) * b.speed, vy: Math.sin(an) * b.speed, left: stat(s, 'range'), dmg: stat(s, 'dmg'), pierce: stat(s, 'pierce'), hit: [] }); say(S, 'dart', { i: s.i, x: s.x, y: s.y });
    }
    if (inp.sock && s.socks > 0 && s.sockT <= 0) { const far = Math.hypot(inp.ax, inp.ay), g = own ? { x: s.x + Math.cos(a) * (far > 2 ? far : 230), y: s.y + Math.sin(a) * (far > 2 ? far : 230) } : crowd(S, s) || { x: s.x + Math.cos(s.aim) * 200, y: s.y + Math.sin(s.aim) * 200 }, d = dist(g, s), k = Math.min(1, 320 / (d || 1)); s.socks--; s.sockT = 0.8; S.socks.push({ id: S.id++, i: s.i, x: s.x, y: s.y, x0: s.x, y0: s.y, tx: s.x + (g.x - s.x) * k, ty: s.y + (g.y - s.y) * k, t: 0 }); say(S, 'throw', { i: s.i, x: s.x, y: s.y }); }
  }
  const foes = (S) => S.zombies.concat(S.bosses.filter((b) => b.awake && !b.hidden)).filter((z) => z.hp > 0);
  function blocked(z, x, y) { return z.type === 'shield' && !(z.stun > 0) && Math.abs(Math.atan2(Math.sin(Math.atan2(y - z.y, x - z.x) - z.face), Math.cos(Math.atan2(y - z.y, x - z.x) - z.face))) < 0.95; }
  function target(S, m, s) {
    const far = stat(s, 'range'), L = []; for (const z of foes(S)) { const d = dist(z, s) - z.r; if (d < far) L.push([d + (blocked(z, s.x, s.y) ? 260 : 0) + (z.stun > 0 ? 90 : 0), z]); } for (const p of S.points) { const d = dist(p, s) - 22; if (d < far) L.push([d + 130, p]); }
    L.sort((a, b) => a[0] - b[0]); for (let i = 0; i < L.length && i < 7; i++) if (clear(S, m, s, L[i][1], 3)) return L[i][1]; return null;
  }
  function crowd(S, s) { let best = null, n = 1; for (const z of S.zombies) { if (z.hp <= 0 || dist(z, s) > 330) continue; let c = 0; for (const q of S.zombies) if (q.hp > 0 && !(q.stun > 0) && dist(q, z) < K.sockR) c++; if (c > n) { n = c; best = z; } } return best && { x: best.x, y: best.y, n }; }
  function revive(S, s, bands) { s.state = 'up'; s.back = 0; s.bands = Math.max(1, bands); s.safe = 2.5; s.reloadT = 0; s.ammo = stat(s, 'mag'); s.stunT = 0; }
  function tag(S, s, z) {
    if (s.safe > 0 || s.state !== 'up' || S.phase === 'camp') return false; s.bands--; s.tags++; s.safe = K.safe; S.stress = Math.min(2, S.stress + 0.3); for (const o of S.zombies) { const d = dist(o, s); if (d < 90 && o.hp > 0) o.stun = Math.max(o.stun, 0.7); }
    if (s.bands <= 0) { s.state = 'out'; s.back = 0; s.socks = Math.min(s.socks, stat(s, 'socks')); S.stress = Math.min(2, S.stress + 0.5); say(S, 'out', { i: s.i, x: s.x, y: s.y }); } else say(S, 'tag', { i: s.i, x: s.x, y: s.y, left: s.bands }); return true;
  }
  function hurt(S, z, d, i) {
    if (z.ward > 0) { say(S, 'clank', { x: z.x, y: z.y }); return; } if (z.kind && BOSS[z.kind].dodge && d < 9 && !(z.stun > 0) && z.act === 'walk' && rnd(S) < BOSS[z.kind].dodge) { const a = z.face + (rnd(S) < 0.5 ? 1.57 : -1.57); z.x += Math.cos(a) * 14; z.y += Math.sin(a) * 14; return; }
    z.hp -= d; z.flash = 0.1; if (z.hp > 0) return; z.hp = 0; if (i !== undefined) S.seats[i].outs++;
    if (z.kind) { z.gone = 2; say(S, 'bossout', { x: z.x, y: z.y, kind: z.kind, name: BOSS[z.kind].name }); if (S.bosses.every((b) => b.hp <= 0)) { S.slams = []; for (const q of S.zombies) if (q.hp > 0) { q.hp = 0; q.gone = 1.4; } S.stress = 0; S.calm = 8; } } else { z.gone = 1.4; say(S, 'zout', { x: z.x, y: z.y, i }); }
  }
  function shots(S, m) {
    for (const b of S.shots) {
      const d = Math.hypot(b.vx, b.vy) * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.left -= d; if (b.left <= 0 || hits(S, m, b.x, b.y, 1)) { b.left = 0; continue; }
      for (const z of foes(S)) { if (b.hit.includes(z.id) || (z.x - b.x) ** 2 + (z.y - b.y) ** 2 > (z.r + 6) ** 2) continue; if (blocked(z, b.x - b.vx * 0.05, b.y - b.vy * 0.05)) { b.left = 0; say(S, 'clank', { x: b.x, y: b.y }); break; } b.hit.push(z.id); hurt(S, z, b.dmg, b.i); say(S, 'hit', { x: b.x, y: b.y }); if (b.pierce-- <= 0) { b.left = 0; break; } }
      if (b.left > 0) for (const p of S.points) if (p.hp > 0 && Math.abs(p.x - b.x) < 28 && Math.abs(p.y - b.y) < 28) { p.hp -= b.dmg; p.hit = 0.1; b.left = 0; say(S, 'hit', { x: b.x, y: b.y }); if (p.hp <= 0) { say(S, 'shut', { x: p.x, y: p.y }); for (const z of S.zombies) if (z.hp > 0 && dist(z, p) < 170) hurt(S, z, 99, b.i); } break; }
    }
    S.shots = S.shots.filter((b) => b.left > 0); if (S.points.some((p) => p.hp <= 0)) S.points = S.points.filter((p) => p.hp > 0);
  }
  function socks(S) {
    for (const q of S.socks) { q.t += DT / 0.5; const k = Math.min(1, q.t); q.x = q.x0 + (q.tx - q.x0) * k; q.y = q.y0 + (q.ty - q.y0) * k; if (q.t < 1) continue; say(S, 'sock', { x: q.x, y: q.y, r: K.sockR }); for (const z of foes(S)) if (dist(z, q) < K.sockR + z.r) { if (z.ward > 0) { z.ward = 0; z.wardT = 9; z.stun = 2; say(S, 'ward', { x: z.x, y: z.y, off: true }); continue; } z.stun = Math.max(z.stun || 0, z.kind ? 1.1 : K.sockStun); hurt(S, z, z.kind ? 12 + S.leg.n : 1.5 + 0.25 * S.leg.n, q.i); } for (const p of S.points) if (dist(p, q) < K.sockR) p.hp -= 10; }
    S.socks = S.socks.filter((q) => q.t < 1);
  }
  const awake = (S) => { let n = 0; for (const z of S.zombies) if (!z.idle && z.hp > 0) n++; return n; };
  const cap = (S) => Math.min(K.capMax, (K.cap + 3 * S.leg.n)) * TYPES[S.leg.type].crowd;
  function spawn(S, type, x, y) { const D = ZOMBIE[type], hp = D.hp * (1 + K.zhp * (S.leg.n - 1) + K.zhp2 * (S.leg.n - 1) ** 2); const z = { id: S.id++, type, x, y, r: D.r, hp, max: hp, speed: D.speed * Math.min(1.5, 1 + 0.03 * (S.leg.n - 1)) * rr(S, 0.92, 1.08), face: rr(S, 0, TAU), stun: 0, flash: 0, gone: 0, hold: 0, wind: 0, spit: rr(S, 1, 3), los: 0, idle: false, look: Math.floor(rnd(S) * 3) }; S.zombies.push(z); return z; }
  function roll(S) { let t = 0; const n = S.leg.n; for (const k in FROM) if (n >= FROM[k][0]) t += FROM[k][1]; let q = rnd(S) * t; for (const k in FROM) if (n >= FROM[k][0]) { q -= FROM[k][1]; if (q <= 0) return k; } return 'basic'; }
  function zombies(S, m) {
    const U = ups(S), Z = S.zombies; if (S.phase === 'camp') { for (const z of Z) if (z.hp > 0) { z.hp = 0; z.gone = 1; } } const f = U.length && S.phase === 'run' ? field(S, 'z', 18, () => U.map((s) => [s.x, s.y]), true) : null;
    for (const z of Z) {
      z.flash = Math.max(0, z.flash - DT); if (z.hp <= 0) { z.gone -= DT; const a = z.face + Math.PI; z.x += Math.cos(a) * 46 * DT; z.y += Math.sin(a) * 46 * DT; settle(S, m, z, 8); continue; } if (z.stun > 0) { z.stun -= DT; continue; } z.hold = Math.max(0, z.hold - DT);
      const s = nearest(U, z); if (!s) continue; const d = dist(z, s); if (z.idle) { if ((S.tick + z.id) % 10) continue; if (z.hp < z.max || (d < K.wake && clear(S, m, z, s, 9))) { z.idle = false; for (const o of Z) if (o.idle && dist(o, z) < K.wakeR) o.idle = false; } else continue; } if ((S.tick + z.id) % 8 === 0) z.los = d < 560 && clear(S, m, z, s, 9) ? 1 : 0;
      if (z.type === 'spitter' && z.los && d < 380) { z.face = turn(z.face, Math.atan2(s.y - z.y, s.x - z.x), 6 * DT); z.spit -= DT; if (z.spit < 0.6) z.wind = Math.max(0, z.spit); if (z.spit <= 0) { z.spit = 4; z.wind = 0; const a = Math.atan2(s.y - z.y, s.x - z.x); S.balls.push({ id: S.id++, x: z.x, y: z.y, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, life: 2, d }); say(S, 'spit', { x: z.x, y: z.y }); } if (d > 190) continue; }
      let v = null; if (z.los || d < 40) v = [(s.x - z.x) / (d || 1), (s.y - z.y) / (d || 1)]; else if (f) v = downhill(m, f, z); if (!v) v = [(s.x - z.x) / (d || 1), (s.y - z.y) / (d || 1)]; z.face = turn(z.face, Math.atan2(v[1], v[0]), (z.type === 'shield' ? 1.6 : 9) * DT); const k = z.hold > 0 ? 0.25 : z.type === 'spitter' && d < 190 ? -0.8 : 1; z.x += v[0] * z.speed * k * DT; z.y += v[1] * z.speed * k * DT;
      if (d < z.r + R + 3 + (ZOMBIE[z.type].reach || 0) && z.hold <= 0 && z.los | (d < 30) && tag(S, s, z)) z.hold = 1;
    }
    for (let i = 0; i < Z.length; i++) { const a = Z[i]; if (a.hp <= 0 || a.idle) continue; for (let j = 0; j < Z.length; j++) { const b = Z[j]; if (j <= i && !b.idle) continue; const dx = b.x - a.x, dy = b.y - a.y, w = a.r + b.r; if (b.hp <= 0 || dx > w || dx < -w || dy > w || dy < -w) continue; const d = Math.hypot(dx, dy) || 0.1, k = (w - d) * 0.25; if (k > 0) { a.x -= dx / d * k; a.y -= dy / d * k; b.x += dx / d * k; b.y += dy / d * k; } } settle(S, m, a, a.r); const c = m.at(a.x, a.y); if (c === 0) a.x = Math.max(a.x, CW + 24); else if (c === m.last) a.x = Math.min(a.x, m.camp.x - 24); }
    S.zombies = Z.filter((z) => z.hp > 0 || z.gone > 0);
  }
  const turn = (a, b, k) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + clamp(d, -k, k); };
  function balls(S, m) { for (const b of S.balls) { b.x += b.vx * DT; b.y += b.vy * DT; b.life -= DT; if (hits(S, m, b.x, b.y, 4)) b.life = 0; for (const s of ups(S)) if (b.life > 0 && dist(s, b) < 20 && s.safe <= 0) { s.stunT = 1.2; b.life = 0; say(S, 'splat', { i: s.i, x: s.x, y: s.y }); } } S.balls = S.balls.filter((b) => b.life > 0); }
  // mini bosses and bosses: they show what they are about to do (wind), do it (go), then catch their breath (rest)
  function boss(S, m, b) {
    const U = ups(S), D = BOSS[b.kind]; b.flash = Math.max(0, b.flash - DT); if (b.hp <= 0) { b.gone -= DT; return; } if (S.phase !== 'run') return; const s = nearest(U, b); if (!s) return; const d = dist(b, s), part = b.hp / b.max;
    if (!b.awake) { if ((d < 440 && clear(S, m, b, s, 2)) || b.hp < b.max || S.bosses.some((o) => o.awake)) { b.awake = true; say(S, 'boss', { kind: b.kind, name: D.name, tip: D.tip, x: b.x, y: b.y }); } return; }
    if (b.stun > 0) { b.stun -= DT; b.hidden = false; return; } b.actT -= DT; b.hideT -= DT;
    if (D.ward) { if (b.ward > 0) b.ward -= DT; else if ((b.wardT -= DT) <= 0) { b.ward = 8; b.wardT = 9; say(S, 'ward', { x: b.x, y: b.y }); } if (b.ward > 0 && S.seats.every((o) => o.socks < 1) && S.loot.length < 2 && S.tick % 120 === 0) S.loot.push({ id: S.id++, x: b.x - Math.cos(b.face) * 70, y: b.y - Math.sin(b.face) * 70, kind: 'sock' }); }      // nobody has a sock left: one falls out of his pocket
    if (S.leg.type === 'boss' && b.calls < 3 && part < [0.8, 0.5, 0.25][b.calls]) { b.calls++; say(S, 'call', { x: b.x, y: b.y }); for (let i = 0; i < 5 + S.leg.n / 2; i++) { const a = rr(S, 0, TAU), q = { x: b.x + Math.cos(a) * 130, y: b.y + Math.sin(a) * 130 }; if (m.at(q.x, q.y) === m.at(b.x, b.y) && !hits(S, m, q.x, q.y, 14)) spawn(S, roll(S), q.x, q.y); } }
    if (b.act === 'walk') {
      if (D.hide) { if (b.hideT <= 0) { b.hidden = !b.hidden; b.hideT = b.hidden ? 2.6 : 3.4; say(S, b.hidden ? 'hide' : 'show', { x: b.x, y: b.y }); } }
      b.face = turn(b.face, Math.atan2(s.y - b.y, s.x - b.x), 5 * DT); const f = field(S, 'z', 18, () => U.map((o) => [o.x, o.y]), true), v = clear(S, m, b, s, b.r - 6) ? [(s.x - b.x) / (d || 1), (s.y - b.y) / (d || 1)] : (f && downhill(m, f, b)) || [0, 0]; b.x += v[0] * D.speed * DT; b.y += v[1] * D.speed * DT; if (d < b.r + R + 4) tag(S, s, b);
      if (b.actT <= 0 && d < 420) {
        b.how = D.how[b.moves++ % D.how.length]; b.hidden = false; b.act = 'wind'; b.actT = { slam: 1, charge: 0.85, lunge: 0.45, check: 1.3 }[b.how]; b.cx = (s.x - b.x) / (d || 1); b.cy = (s.y - b.y) / (d || 1);
        if (b.how === 'slam') { S.slams.push({ id: S.id++, x: b.x, y: b.y, r: 165, t: 1, max: 1 }); if (S.leg.n > LOOP.length) for (const o of U) if (o !== s) S.slams.push({ id: S.id++, x: o.x, y: o.y, r: 80, t: 1.2, max: 1.2 }); } say(S, b.how === 'check' ? 'check' : 'wind', { x: b.x, y: b.y });
      }
    } else if (b.act === 'wind') { if (b.how !== 'check') b.face = Math.atan2(b.cy, b.cx); if (b.actT <= 0) { b.act = b.how === 'slam' ? 'rest' : 'go'; b.actT = { slam: 1.1, charge: 0.7, lunge: 0.45, check: 1.5 }[b.how]; if (b.how === 'check') say(S, 'freeze', { x: b.x, y: b.y }); } }
    else if (b.act === 'go' && b.how === 'check') { for (const o of U) if (o.moving && o.stunT <= 0 && b.actT < 1.25) { o.stunT = 1.5; say(S, 'caught', { i: o.i, x: o.x, y: o.y }); } if (b.actT <= 0) { b.act = 'walk'; b.actT = 2.4; } }
    else if (b.act === 'go') { const v = D.speed * (b.how === 'lunge' ? 2.7 : 4.6); b.x += b.cx * v * DT; b.y += b.cy * v * DT; for (const o of U) if (dist(o, b) < b.r + R + 6) tag(S, o, b); const wall = hits(S, m, b.x + b.cx * 8, b.y + b.cy * 8, b.r - 4); if (b.actT <= 0 || wall) { if (wall) say(S, 'bonk', { x: b.x, y: b.y }); b.act = 'rest'; b.actT = wall ? 1.9 : 0.8; } }
    else if (b.actT <= 0) { b.act = 'walk'; b.actT = rr(S, 1.6, 3) * (part < 0.4 ? 0.7 : 1) * (b.how === 'lunge' ? 0.7 : 1); }
    settle(S, m, b, b.r - 4); if (m.at(b.x, b.y) === m.last) b.x = Math.min(b.x, m.camp.x - 40);
  }
  function slams(S) { for (const q of S.slams) { q.t -= DT; if (q.t <= 0) { say(S, 'slam', { x: q.x, y: q.y, r: q.r }); for (const o of ups(S)) if (dist(o, q) < q.r + 4) tag(S, o); } } S.slams = S.slams.filter((q) => q.t > 0); }
  // Gauntlet's trick: they keep coming until you break what they come out of
  function points(S, m) {
    for (const p of S.points) { p.hit = Math.max(0, p.hit - DT); const s = nearest(ups(S), p); if (!s || dist(s, p) > 820) continue; p.t -= DT; if (p.t > 0) continue; p.t = Math.max(K.popMin, K.pop - K.popUp * S.leg.n) * (S.calm > 0 ? 1.8 : 1); let n = 0; for (const z of S.zombies) if (z.hp > 0 && dist(z, p) < 420) n++; if (n < K.popNear + S.leg.n * 0.7 && awake(S) < cap(S)) { const a = Math.atan2(s.y - p.y, s.x - p.x) + rr(S, -0.9, 0.9); spawn(S, roll(S), p.x + Math.cos(a) * 42, p.y + Math.sin(a) * 42); say(S, 'pop', { x: p.x, y: p.y }); } }
  }
  function gens(S) {
    for (const g of S.gens) { if (g.on) continue; const n = ups(S).filter((s) => dist(s, g) < K.genR).length; g.busy = n; if (!n) { g.k = Math.max(0, g.k - DT * 0.01); continue; } if (!g.k) say(S, 'genstart', { x: g.x, y: g.y }); g.k += DT / K.genSec * (0.7 + 0.3 * Math.min(4, n)); g.t -= DT; if (g.t <= 0) { g.t = Math.max(1.3, 2.6 - 0.1 * S.leg.n); ambush(S, K.pack + Math.floor(S.leg.n / 4)); } if (g.k >= 1) { g.k = 1; g.on = true; say(S, 'genon', { x: g.x, y: g.y }); } }
  }
  // a few zombies out of sight but not far, in front or behind
  function ambush(S, n) {
    const m = map(S), U = ups(S); if (!U.length) return; const at0 = m.at(U[0].x, U[0].y);
    for (let t = 0; t < 14; t++) { const o = m.rooms[Math.floor(rnd(S) * m.rooms.length)], i = m.at(o.x, o.y); if (at0 > 0 && i > 0 && Math.abs(i - at0) > 2) continue; const x = o.x + rr(S, -0.4, 0.4) * CW, y = o.y + rr(S, -0.38, 0.38) * CH, s = nearest(U, { x, y }); if (dist(s, { x, y }) < 560 || dist(s, { x, y }) > 1300 || hits(S, m, x, y, 24)) continue; for (let k = 0; k < n && awake(S) < cap(S); k++) { const a = rr(S, 0, TAU), X = x + Math.cos(a) * 30 * (k ? 1 : 0), Y = y + Math.sin(a) * 30 * (k ? 1 : 0); if (!hits(S, m, X, Y, 14)) spawn(S, roll(S), X, Y); } return; }
  }
  // Left 4 Dead's trick: it eases off when the squad is hurting and sends company when nothing happens
  function director(S, m) {
    S.stress = Math.max(0, S.stress - DT * 0.045); if (S.calm > 0) S.calm -= DT; else if (S.stress > 1) { S.calm = 9; S.stress = 0.4; }
    let far = 0; for (const s of ups(S)) far = Math.max(far, m.at(s.x, s.y)); if (far > S.far) { S.far = far; S.stall = 0; } else S.stall += DT; if (!far && !S.zombies.length && S.legT < 20) return;
    S.spawnT -= DT * TYPES[S.leg.type].ambient; if (S.spawnT > 0 || S.calm > 0 || S.open && S.gateT > 0) return; S.spawnT = Math.max(1.6, 6 - 0.4 * S.leg.n) * rr(S, 0.8, 1.2); ambush(S, K.pack + Math.floor(S.leg.n / 3) + (S.stall > 50 ? 3 : 0));
  }
  // what is left to do: [done, of]
  function progress(S) { const t = S.leg.type; if (t === 'horde') { const n = map(S).points.length; return [n - S.points.length, n]; } if (t === 'power') return [S.gens.filter((g) => g.on).length, S.gens.length]; return [S.bosses.filter((b) => b.hp <= 0).length, S.bosses.length]; }
  function goal(S, m) {
    const [a, b] = progress(S); if (!S.open) { if (a >= b) { S.open = true; say(S, 'open', { x: m.gate.x, y: m.camp.cy }); } return; }
    const U = ups(S), H2 = U.filter((s) => s.human), L = H2.length ? H2 : U, inside = (s) => s.x > m.camp.x + 34 && m.at(s.x, s.y) === m.last, n = L.filter(inside).length; if (!n) { S.gateT = 0; return; } S.gateT += DT;
    if (U.every(inside) || S.gateT > K.gateWait) arrive(S, m);      // everybody in, or the rest is fetched
  }
  function arrive(S, m) {
    S.cp++; S.phase = 'camp'; const rw = S.leg.reward; S.seats.forEach((s, i) => {
      if (s.state !== 'up' || m.at(s.x, s.y) !== m.last || s.x < m.camp.x + 34) { s.gx = s.x = m.camp.x + 110 + (i % 2) * 50; s.gy = s.y = m.camp.cy - 75 + i * 50; }
      if (s.state !== 'up') revive(S, s, 2); else s.bands = Math.min(stat(s, 'bands'), s.bands + 1); if (rw === 'heal') s.bands = stat(s, 'bands'); if (rw === 'socks') s.bonus.socks++; if (rw === 'darts') s.bonus.dmg *= 1.08; s.socks = Math.max(s.socks, stat(s, 'socks')); s.ammo = stat(s, 'mag'); s.reloadT = 0; s.stunT = 0; s.stam = stat(s, 'stam'); s.picks = rw === 'card' ? 2 : 1; deal(S, s); });
    const n = S.leg.n + 1, type = LOOP[(n - 1) % LOOP.length], r = mulberry(mix(S.seed, n, 5)), P = Object.keys(PLACES).filter((p) => p !== S.leg.place), W2 = Object.keys(REWARDS), a = P.splice(Math.floor(r() * P.length), 1)[0], b = pick(r, P), ra = W2.splice(Math.floor(r() * W2.length), 1)[0], rb = pick(r, W2);
    S.camp = { t: 0, n, type, doors: [{ door: -1, place: a, reward: ra }, { door: 1, place: b, reward: rb }], at: 0, hold: 0 }; say(S, 'camp', { cp: S.cp, reward: rw });
  }
  function deal(S, s) { if (!s.picks) { s.cards = null; return; } const L = Object.keys(CARDS).filter((k) => have(s, k) < CARDS[k].max), out = []; while (out.length < 3 && L.length) out.push(L.splice(Math.floor(rnd(S) * L.length), 1)[0]); s.cards = out.length ? out : null; if (!out.length) s.picks = 0; }
  function take(S, s, id) { const b0 = stat(s, 'bands'), s0 = stat(s, 'socks'); s.own.push(id); s.picks--; s.bands += stat(s, 'bands') - b0; s.socks += stat(s, 'socks') - s0; s.ammo = stat(s, 'mag'); s.stam = stat(s, 'stam'); say(S, 'card', { i: s.i, id }); deal(S, s); }
  const padOf = (m, d) => ({ x: m.camp.x + CW - 75, y: m.camp.cy + d * DOORY, r: 64 });
  function camp(S, m) {
    const C = S.camp, U = ups(S), H2 = U.filter((s) => s.human), L = H2.length ? H2 : U.slice(0, 1); C.t += DT;
    if (C.t > K.pickWait && H2.length > 1) for (const s of S.seats) if (s.cards) take(S, s, s.cards[0]);      // alone you may take your time
    let at0 = 0; for (const q of C.doors) { const p = padOf(m, q.door); if (L.filter((s) => dist(s, p) < p.r).length * 2 > L.length) at0 = q.door; }
    C.wait = L.some((s) => s.cards) ? 1 : 0; if (!at0 || at0 !== C.at || C.wait) { C.at = at0; C.hold = 0; return; } C.hold += DT; if (C.hold < 1.1) return;
    for (const s of S.seats) while (s.cards) take(S, s, s.cards[0]); const q = C.doors.find((o) => o.door === at0); enter(S, { n: C.n, place: q.place, type: C.type, reward: q.reward, door: q.door });
  }

  // ---------------------------------------------------------------- bots ----
  // fills in the same input record a person does, from nothing but S. o.auto: nobody to follow, so it finds its own way
  const lead = (S) => S.seats.find((s) => s.human && s.state === 'up') || S.seats.find((s) => s.state === 'up');
  function bot(S, i) {
    const s = S.seats[i], inp = Object.assign({}, IDLE), m = map(S), L = lead(S); if (s.cards) inp.pick = choose(S, s); if (s.state !== 'up' || !L) return inp;
    let to = null, name = '', stop = 30, hurry = false; const boss1 = L === s; let near = 0, close = null, cd = 1e9, rx = 0, ry = 0; for (const z of foes(S)) { if (z.stun > 0) continue; const d = dist(z, s) - z.r; if (d < 260) near++; if (d < cd) { cd = d; close = z; } const safe = z.kind ? 210 : 120; if (d < safe) { const k = (safe - d) / safe / (dist(z, s) || 1) * (z.kind ? 2.4 : 1.4); rx += (s.x - z.x) * k; ry += (s.y - z.y) * k; } }
    for (const q of S.slams) { const d = dist(q, s); if (d < q.r + 30) { rx += (s.x - q.x) / (d || 1) * 4; ry += (s.y - q.y) / (d || 1) * 4; hurry = true; } } for (const B of S.bosses) if (B.hp > 0 && B.act === 'wind' && (B.how === 'charge' || B.how === 'lunge')) { const u = (s.x - B.x) * B.cx + (s.y - B.y) * B.cy, w = (s.x - B.x) * -B.cy + (s.y - B.y) * B.cx; if (u > 0 && u < 420 && Math.abs(w) < 70) { const g = w < 0 ? -1 : 1; rx += -B.cy * g * 4; ry += B.cx * g * 4; hurry = true; } }
    if (S.phase === 'camp') { if (boss1) { to = S.camp.t > 2 ? padOf(m, S.camp.doors[0].door) : null; name = 'door'; } else { to = { x: L.x - 50 - 25 * (i % 2), y: L.y + (i - 1.5) * 42 }; name = 'L'; } stop = boss1 ? 20 : 46; }
    else {
      const out = nearest(S.seats.filter((o) => o.state !== 'up'), s, 900), first = out && nearest(S.seats.filter((o) => o.state === 'up' && !o.human), out); const gen = nearest(S.gens.filter((g) => !g.on), L, K.genR);
      if (out && first === s) { to = out; name = 'out' + out.i; stop = 24; hurry = cd > 160; rx *= 0.55; ry *= 0.55; }
      else if (boss1) { to = aimFor(S, m, s); name = 'goal'; stop = to && to.stop !== undefined ? to.stop : 40; if (near > 3 && !S.open && dist(s, to || s) > 60) { rx *= 1.3; ry *= 1.3; if (near > 6) to = null; } if (S.open) hurry = true; }
      else if (gen && !boss1) { const a = i * 1.57 + 0.6; to = { x: gen.x + Math.cos(a) * 75, y: gen.y + Math.sin(a) * 75 }; name = 'L'; stop = 24; }
      else { const a = L.face + Math.PI + [0, -0.9, 0.9, 0][i] * 1.2, q = { x: L.x + Math.cos(a) * 78, y: L.y + Math.sin(a) * 78 }; to = clear(S, m, L, q, 12) ? q : L; name = 'L'; stop = 34; const d = dist(s, L); hurry = d > 260; if (d > 380) { rx *= 0.4; ry *= 0.4; } }
    }
    let x = 0, y = 0; if (to) { const d = dist(to, s); if (d > stop) { let v = [(to.x - s.x) / d, (to.y - s.y) / d]; if (!clear(S, m, s, to, R + 1)) { const tgt = name === 'L' ? L : to, f = field(S, name, 20, () => [[tgt.x, tgt.y]], false); v = (f && downhill(m, f, s)) || v; } x = v[0]; y = v[1]; } }
    x += rx; y += ry; const l = Math.hypot(x, y); if (l > 0.25) { inp.mx = x / Math.max(1, l); inp.my = y / Math.max(1, l); } inp.sprint = (hurry || cd < 46) && s.stam > 12;
    if (s.socks > 0 && S.tick % 20 === i) { const c = crowd(S, s); if (c && c.n >= 5) inp.sock = true; }
    for (const B of S.bosses) { if (B.hp > 0 && B.ward > 0 && B.ward < 6.5 && dist(B, s) < 300 && s.socks > 0 && !S.socks.length && S.tick % 30 === i) { inp.sock = inp.fire = true; inp.ax = B.x - s.x; inp.ay = B.y - s.y; } if (B.hp > 0 && B.how === 'check' && (B.act === 'go' || (B.act === 'wind' && B.actT < 0.3))) { inp.mx = inp.my = 0; inp.sprint = false; } }
    return inp;
  }
  function aimFor(S, m, s) {      // where the job is
    if (S.open) return { x: m.camp.cx, y: m.camp.cy, stop: 20 }; const t = S.leg.type; let q = null; if (t === 'horde') q = S.points[0] && nearPath(S, m, s, S.points); else if (t === 'power') q = nearPath(S, m, s, S.gens.filter((g) => !g.on)); else q = S.points.length && m.at(s.x, s.y) < m.last - 2 ? nearPath(S, m, s, S.points) : S.bosses.find((b) => b.hp > 0) || null;
    return q ? { x: q.x, y: q.y, stop: t === 'power' || !clear(S, m, s, q, 3) ? 60 : q.kind ? 260 : 210, id: q.id } : null;
  }
  const nearPath = (S, m, s, l) => { const f = field(S, 'me' + s.i, 30, () => [[s.x, s.y]], false); let b = null, d = 1e9; for (const o of l) { const v = f ? at(f, o.x, o.y) : 0, k = v === 65535 ? 60000 : v; if (k < d) { d = k; b = o; } } return b; };
  // the spot an arrow should point to for somebody at seat i
  const guide = (S, i) => {      // dx, dy: which way to walk, around the walls
    if (S.phase === 'camp' || S.over) return null; const m = map(S), s = S.seats[i], q = aimFor(S, m, s); if (!q) return null; const d = dist(q, s) || 1; let v = null;
    if (!clear(S, m, s, q, R)) { const f = field(S, 'to' + i, 30, () => [[q.x, q.y]], false); v = f && downhill(m, f, s); } v = v || [(q.x - s.x) / d, (q.y - s.y) / d]; return { x: q.x, y: q.y, id: q.id, d, dx: v[0], dy: v[1] };
  };
  function choose(S, s) { const like = { regular: ['dmg', 'fire', 'band'], runner: ['medic', 'dmg', 'band'], mule: ['dmg', 'fire', 'pierce'], marksman: ['dmg', 'pierce', 'fire'] }[s.cls]; return like.find((c) => s.cards.includes(c)) || s.cards[0]; }

  return { DT, W, H, CW, CH, GAP, DOORY, LOOP, TYPES, PLACES, CLASSES, BLASTER, K, BOSS, CARDS, REWARDS, ZOMBIE, create, step, walk, bot, map, mapOf, stat, have, progress, guide, padOf, clear, hits, lead, IDLE };
})();
if (typeof module !== 'undefined') module.exports = Crawl;

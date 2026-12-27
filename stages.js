'use strict';
// Stages (pure logic). Each stage has its own palette, obstacles, ground zones, gimmick and music.
//   yard   - Snowy Backyard: the original map
//   lake   - Frozen Lake: a huge sheet of slippery ice with ice-fishing huts
//   shop   - North Pole Workshop: conveyor belts shove everyone around
//   lot    - Mall Parking Lot: hit a parked car and its alarm draws the horde
//   forest - Candy Cane Forest: dense, dark, and full of spitters
// Unlock: survive `unlock.sec` on the `unlock.stage` stage (or turn on Settings > Unlock all stages).

const STAGES = [
  { id: 'yard', name: 'Snowy Backyard', blurb: 'Where it all began. Trees, snowmen and a LOT of presents.',
    seed: 1225, obstacleCount: 55, mix: { tree: 40, snowman: 15, gifts: 25, fence: 20 },
    ground: { kind: 'snow', base: '#eef5fb', dark: '#d3e2ef', light: '#ffffff' }, outside: '#1b2a3a', dark: 1,
    music: ['jingle', 'wish', 'deck', 'silent'], icon: 'star' },
  { id: 'lake', name: 'Frozen Lake', blurb: 'The middle is solid ice. Everyone slides - zombies too.',
    seed: 1888, obstacleCount: 46, mix: { pine: 26, hut: 18, reeds: 22, rock: 18, snowman: 6 },
    ground: { kind: 'snow', base: '#e6eef8', dark: '#c6d6ea', light: '#ffffff' }, outside: '#14223a', dark: 1.05,
    zones: 'lake', music: ['carol', 'silent', 'firstnoel'], icon: 'freeze',
    unlock: { stage: 'yard', sec: 180 } },
  { id: 'shop', name: "North Pole Workshop", blurb: 'Conveyor belts carry you (and the horde) around the toy factory.',
    seed: 1224, obstacleCount: 44, mix: { bench: 30, toys: 24, pillar: 22, gifts: 16 },
    ground: { kind: 'planks', base: '#8a5a34', dark: '#6e4426', light: '#a56d40' }, outside: '#2a1408', dark: 0.7,
    zones: 'belts', indoor: true, music: ['housetop', 'jolly', 'deck'], icon: 'sentry',
    unlock: { stage: 'lake', sec: 180 } },
  { id: 'lot', name: 'Mall Parking Lot', blurb: 'Detroit, Christmas Eve. Darts that hit a car set off its alarm - and the horde hears it.',
    seed: 313, obstacleCount: 48, mix: { car: 52, snowbank: 18, cartcorral: 10, tree: 8 },
    ground: { kind: 'asphalt', base: '#3d4249', dark: '#30353b', light: '#4b525a' }, outside: '#101418', dark: 1.1,
    lamps: 26, music: ['wenceslas', 'tannenbaum', 'jingle'], icon: 'coin',
    unlock: { stage: 'shop', sec: 240 } },
  { id: 'forest', name: 'Candy Cane Forest', blurb: 'Dense, dark woods. Spitters love it here.',
    seed: 2512, obstacleCount: 95, mix: { pine: 55, canetree: 25, rock: 12, reeds: 8 },
    ground: { kind: 'snow', base: '#dde8f0', dark: '#bccbd8', light: '#f4f8fb' }, outside: '#0b1512', dark: 1.22,
    typeMult: { spitter: 2.2, noodle: 1.4 }, music: ['godrest', 'carol', 'silent'], icon: 'cane',
    unlock: { stage: 'lot', sec: 240 } },
];
// Maps used only by a run (Park War) and by ZTDM matches. Not in the Classic stage picker.
const EXTRA_STAGES = [
  { id: 'park', name: 'Park War', blurb: 'A city park after dark: the gazebo, the playground and a lot of picnic tables.',
    seed: 1987, obstacleCount: 60, mix: { tree: 26, picnic: 22, gazebo: 4, slide: 6, swing: 6, pbench: 8, snowman: 6 },
    ground: { kind: 'snow', base: '#e9f1f7', dark: '#cddcea', light: '#ffffff' }, outside: '#16243a', dark: 1.08,
    lamps: 14, music: ['jingle', 'deck', 'housetop'], icon: 'star', story: true },
  { id: 'warehouse', name: 'The Warehouse', blurb: 'Crates, stacks of old tires and a couple of dead cars.', zdtm: true,
    seed: 4401, obstacleCount: 62, mix: { crate: 40, tires: 22, oldcar: 8, cpillar: 14 },
    ground: { kind: 'concrete', base: '#6b6f74', dark: '#5a5e63', light: '#7d8187' }, outside: '#15171a', dark: 0.95, indoor: true, music: ['doom'], icon: 'sentry' },
  { id: 'garage', name: 'Parking Garage', blurb: 'Concrete pillars in rows and whatever cars got left overnight.', zdtm: true,
    seed: 4402, obstacleCount: 64, mix: { cpillar: 44, car: 30, barrier: 14 },
    ground: { kind: 'concrete', base: '#56595e', dark: '#474a4f', light: '#686c71' }, outside: '#0f1013', dark: 1.1, indoor: true, music: ['doom'], icon: 'sentry' },
  { id: 'gym', name: 'School Gym', blurb: 'Bleachers, crash mats and ball carts on the hardwood.', zdtm: true,
    seed: 4403, obstacleCount: 40, mix: { bleacher: 16, mat: 26, ballcart: 18 },
    ground: { kind: 'planks', base: '#b98a50', dark: '#a0753f', light: '#cc9d62' }, outside: '#2a1a0e', dark: 0.6, indoor: true, music: ['doom'], icon: 'sentry' },
  { id: 'playground', name: 'Park Playground', blurb: 'Slides, swings and a climbing frame. Cover everywhere, none of it great.', zdtm: true,
    seed: 4404, obstacleCount: 58, mix: { slide: 18, swing: 16, climber: 10, tree: 14, pbench: 8 },
    ground: { kind: 'snow', base: '#e6eef6', dark: '#cbd9e6', light: '#ffffff' }, outside: '#16243a', dark: 1, lamps: 12, music: ['doom'], icon: 'star' },
  { id: 'quad', name: 'Campus Quad', blurb: 'Classic HvZ ground: open lawns, trees, planters and benches.', zdtm: true,
    seed: 4405, obstacleCount: 54, mix: { tree: 36, planter: 18, pbench: 18, statue: 4 },
    ground: { kind: 'snow', base: '#e3ecf3', dark: '#c8d6e3', light: '#fbfdff' }, outside: '#141f30', dark: 1.05, lamps: 18, music: ['doom'], icon: 'star' },
];
const stageById = (id) => STAGES.find((s) => s.id === id) || EXTRA_STAGES.find((s) => s.id === id) || STAGES[0];

function stageUnlocked(id, best) {
  const st = stageById(id);
  if (!st.unlock || (CONFIG.stages && CONFIG.stages.unlockAll)) return true;
  return ((best || {})[st.unlock.stage] || 0) >= st.unlock.sec;
}

// obstacle shapes by kind
const OB_KINDS = {
  tree:      (r) => ({ shape: 'circle', r: 26 + r() * 16 }),
  pine:      (r) => ({ shape: 'circle', r: 22 + r() * 18, kind: 'tree', pine: true }),
  canetree:  (r) => ({ shape: 'circle', r: 24 + r() * 10, kind: 'tree', cane: true }),
  snowman:   (r) => ({ shape: 'circle', r: 22 + r() * 8 }),
  rock:      (r) => ({ shape: 'circle', r: 16 + r() * 16 }),
  reeds:     (r) => ({ shape: 'circle', r: 14 + r() * 8 }),
  pillar:    (r) => ({ shape: 'circle', r: 16 + r() * 6 }),
  gifts:     (r) => ({ shape: 'rect', w: 60 + r() * 80, h: 50 + r() * 60 }),
  fence:     (r) => { const h = r() < 0.5, len = 160 + r() * 160; return { shape: 'rect', w: h ? len : 18, h: h ? 18 : len }; },
  hut:       (r) => ({ shape: 'rect', w: 70 + r() * 30, h: 60 + r() * 20 }),
  bench:     (r) => { const h = r() < 0.6; return { shape: 'rect', w: h ? 150 + r() * 80 : 56, h: h ? 56 : 150 + r() * 80 }; },
  toys:      (r) => ({ shape: 'rect', w: 60 + r() * 50, h: 50 + r() * 40 }),
  car:       (r) => { const h = r() < 0.5; return { shape: 'rect', w: h ? 92 : 46, h: h ? 46 : 92, color: ['#c8102e', '#2b5fa8', '#e8e8ea', '#2a2a30', '#6a7480', '#0b6e4f', '#d9a21b'][Math.floor(r() * 7)] }; },
  snowbank:  (r) => { const h = r() < 0.5, len = 120 + r() * 120; return { shape: 'rect', w: h ? len : 40, h: h ? 40 : len }; },
  cartcorral:(r) => { const h = r() < 0.5; return { shape: 'rect', w: h ? 110 : 30, h: h ? 30 : 110 }; },
  // V10: park and ZTDM maps
  picnic:    (r) => { const h = r() < 0.6; return { shape: 'rect', w: h ? 110 : 50, h: h ? 50 : 110 }; },
  gazebo:    (r) => ({ shape: 'circle', r: 62 + r() * 12 }),
  slide:     (r) => { const h = r() < 0.5; return { shape: 'rect', w: h ? 120 : 36, h: h ? 36 : 120 }; },
  swing:     (r) => { const h = r() < 0.5; return { shape: 'rect', w: h ? 150 : 22, h: h ? 22 : 150 }; },
  climber:   (r) => ({ shape: 'rect', w: 90 + r() * 40, h: 90 + r() * 40 }),
  crate:     (r) => { const k = r() < 0.5 ? 1 : 2, w = 56 + r() * 20; return { shape: 'rect', w: w * k, h: 56 + r() * 30 }; },
  tires:     (r) => ({ shape: 'circle', r: 24 + r() * 14 }),
  oldcar:    (r) => { const h = r() < 0.5; return { shape: 'rect', w: h ? 96 : 48, h: h ? 48 : 96, kind: 'car', color: ['#7a4a2a', '#4d5b4a', '#6b6f7a', '#8a6a2a'][Math.floor(r() * 4)], old: true }; },
  barrier:   (r) => { const h = r() < 0.5, len = 100 + r() * 80; return { shape: 'rect', w: h ? len : 22, h: h ? 22 : len }; },
  bleacher:  (r) => { const h = r() < 0.7, len = 220 + r() * 140; return { shape: 'rect', w: h ? len : 70, h: h ? 70 : len }; },
  mat:       (r) => ({ shape: 'rect', w: 70 + r() * 50, h: 60 + r() * 40 }),
  ballcart:  (r) => ({ shape: 'rect', w: 46, h: 34 }),
  planter:   (r) => ({ shape: 'rect', w: 70 + r() * 60, h: 50 + r() * 20 }),
  statue:    (r) => ({ shape: 'circle', r: 40 + r() * 10 }),
  pbench:    (r) => { const h = r() < 0.5; return { shape: 'rect', w: h ? 90 : 26, h: h ? 26 : 90 }; },
  cpillar:   (r) => ({ shape: 'rect', w: 40, h: 40 }),
};

function buildZones(st, rng) {
  const A = CONFIG.arena, out = [];
  if (st.zones === 'lake') {
    out.push({ kind: 'ice', shape: 'ellipse', x: A.width / 2, y: A.height / 2, rx: 1050, ry: 620 });
    for (let i = 0; i < 4; i++) out.push({ kind: 'ice', shape: 'ellipse', x: 250 + rng() * (A.width - 500), y: i % 2 ? 200 + rng() * 150 : A.height - 200 - rng() * 150, rx: 140 + rng() * 120, ry: 90 + rng() * 60 });
  } else if (st.zones === 'belts') {
    for (let i = 0, tries = 0; i < 9 && tries < 300; tries++) {
      const horiz = rng() < 0.6, len = 320 + rng() * 260, w = horiz ? len : 64, h = horiz ? 64 : len;
      const x = 120 + rng() * (A.width - 240 - w), y = 120 + rng() * (A.height - 240 - h);
      if (Math.hypot(x + w / 2 - A.width / 2, y + h / 2 - A.height / 2) < 220) continue;
      if (out.some((b) => x < b.x + b.w + 60 && x + w + 60 > b.x && y < b.y + b.h + 60 && y + h + 60 > b.y)) continue;
      const dir = rng() < 0.5 ? 1 : -1;
      out.push({ kind: 'belt', shape: 'rect', x, y, w, h, dx: horiz ? dir : 0, dy: horiz ? 0 : dir, speed: 120 });
      i++;
    }
  }
  return out;
}

function inZone(z, x, y) {
  if (z.shape === 'ellipse') return ((x - z.x) / z.rx) ** 2 + ((y - z.y) / z.ry) ** 2 < 1;
  return x > z.x && x < z.x + z.w && y > z.y && y < z.y + z.h;
}
function zoneAt(g, x, y) { if (g.zones) for (const z of g.zones) if (inZone(z, x, y)) return z; return null; }

// Ice: velocity changes slowly (you slide). Belts: add the belt's speed. Returns [vx, vy].
function groundMove(g, e, vx, vy, dt) {
  const z = g.zones && g.zones.length ? zoneAt(g, e.x, e.y) : null;
  if (z && z.kind === 'ice') {
    if (e.svx === undefined) { e.svx = vx; e.svy = vy; }
    const k = Math.min(1, dt * 2.2);
    e.svx += (vx - e.svx) * k; e.svy += (vy - e.svy) * k;
    e.onIce = true;
    return [e.svx, e.svy];
  }
  e.svx = vx; e.svy = vy; e.onIce = false;
  if (z && z.kind === 'belt') return [vx + z.dx * z.speed, vy + z.dy * z.speed];
  return [vx, vy];
}

// V28: some pieces of cover become one of the new props. They take the place of a piece that was already there (same
// spot, about the same size), so routes and difficulty stay what they were. [kind, how many, w, h (or r), instead of, 1 = may stand upright]
const PROPS = {
  yard: [['doghouse', 3, 74, 66, ['gifts']], ['woodpile', 4, 130, 44, ['gifts', 'fence'], 1], ['cans', 4, 62, 44, ['gifts', 'snowman']]],
  lake: [['lakeA', 4, 100, 70, ['hut']], ['lakeB', 6, 130, 48, ['reeds', 'rock', 'pine', 'tree'], 1]],
  shop: [['press', 5, 170, 60, ['bench'], 1], ['pallets', 5, 100, 60, ['toys', 'gifts'], 1]],
  lot: [['dumpster', 4, 88, 48, ['snowbank'], 1], ['hotdogs', 2, 96, 52, ['snowbank', 'tree']]],
  forest: [['hollowlog', 7, 140, 46, ['tree', 'rock', 'reeds'], 1], ['camp', 4, 150, 84, ['tree', 'rock']]],
  park: [['gazebo', 1, 64, 0, ['tree', 'picnic', 'swing']], ['hotdogs', 3, 96, 52, ['picnic']], ['playtower', 2, 140, 60, ['slide']], ['roundabout', 2, 42, 0, ['swing', 'snowman']]],
  warehouse: [['forklift', 4, 104, 50, ['crate'], 1], ['pallets', 8, 100, 60, ['crate'], 1]],
  garage: [['booth', 3, 110, 56, ['car', 'barrier']], ['dumpster', 3, 88, 48, ['car', 'barrier'], 1]],
  gym: [['vault', 5, 88, 44, ['mat'], 1]],
  playground: [['playtower', 4, 140, 60, ['slide', 'climber']], ['roundabout', 4, 42, 0, ['climber', 'swing']]],
  quad: [['helpphone', 3, 18, 0, ['tree', 'pbench']], ['foodtruck', 2, 160, 62, ['planter', 'tree']], ['bikes', 4, 104, 40, ['pbench', 'planter'], 1], ['modtent', 1, 120, 92, ['tree', 'planter']], ['barricade', 3, 150, 46, ['pbench', 'tree', 'planter'], 1], ['airdrop', 2, 62, 62, ['tree', 'planter']]],
};
function placeProps(st, obs, zones) {
  const A = CONFIG.arena, rng = mulberry32((st.seed || 1) + 28), cx = A.width / 2, cy = A.height / 2, gap = st.id === 'forest' ? 34 : 44;
  for (const [kind, count, w0, h0, from, turn] of PROPS[st.id] || []) {
    const pool = obs.map((o, i) => [rng(), i]).filter(([, i]) => from.includes(obs[i].kind) && !obs[i].prop).sort((a, b) => a[0] - b[0]);
    for (let n = 0, k = 0; k < pool.length && n < count; k++) {
      const i = pool[k][1], old = obs[i], up = turn && rng() < 0.4, w = h0 ? (up ? h0 : w0) : w0 * 2, h = h0 ? (up ? w0 : h0) : w0 * 2, x = Math.round(old.bx + old.bw / 2 - w / 2), y = Math.round(old.by + old.bh / 2 - h / 2);
      if (x < 70 || y < 70 || x + w > A.width - 70 || y + h > A.height - 70) continue;
      const mx = x + w / 2, my = y + h / 2; if (!st.zdtm && Math.hypot(mx - cx, my - cy) < 290) continue;
      if (st.zdtm && (mx < 350 || mx > A.width - 350) && Math.abs(my - cy) < 290) continue;
      if (old.kind !== 'hut' && zones.some((z) => [0, 0.5, 1].some((a) => [0, 0.5, 1].some((b) => inZone(z, x + w * a, y + h * b))))) continue;
      if (obs.some((q, j) => j !== i && x < q.bx + q.bw + gap && x + w + gap > q.bx && y < q.by + q.bh + gap && y + h + gap > q.by)) continue;
      obs[i] = Object.assign({ kind, prop: 1, bx: x, by: y, bw: w, bh: h }, h0 ? { shape: 'rect', x, y, w, h } : { shape: 'circle', x: mx, y: my, r: w0 }); n++;
    }
  }
  return obs;
}

function buildStageObstacles(st) {
  const A = CONFIG.arena, rng = mulberry32(st.seed), obs = [];
  const zones = buildZones(st, rng);
  const kinds = Object.keys(st.mix);
  const cx = A.width / 2, cy = A.height / 2;
  let tries = 0;
  while (obs.length < st.obstacleCount && tries++ < 6000) {
    let roll = rng() * kinds.reduce((s, k) => s + st.mix[k], 0), kind = kinds[0];
    for (const k of kinds) { roll -= st.mix[k]; if (roll <= 0) { kind = k; break; } }
    const o = Object.assign({ kind, x: 0, y: 0 }, OB_KINDS[kind](rng));
    if (st.id === 'lot' && kind === 'car') o.alarmT = 0;
    const bw = o.shape === 'circle' ? o.r * 2 : o.w, bh = o.shape === 'circle' ? o.r * 2 : o.h;
    let px = 90 + rng() * (A.width - 180 - bw), py = 90 + rng() * (A.height - 180 - bh);
    if (st.id === 'lot' && o.kind === 'car') { px = Math.round(px / 50) * 50; py = Math.round(py / 50) * 50; }   // cars line up in rows
    if (o.shape === 'circle') { o.x = px + o.r; o.y = py + o.r; } else { o.x = px; o.y = py; }
    const ox = px + bw / 2, oy = py + bh / 2;
    if (!st.zdtm && Math.hypot(ox - cx, oy - cy) < 260) continue;   // keep the start clear
    if (st.zdtm && (ox < 330 || ox > A.width - 330) && Math.abs(oy - cy) < 260) continue;   // ZTDM: keep both team spawns clear
    // keep ice clear except huts (ice fishing!) and keep belts clear entirely
    const onZone = zones.some((z) => inZone(z, ox, oy) || inZone(z, px, py) || inZone(z, px + bw, py + bh) || inZone(z, px + bw, py) || inZone(z, px, py + bh));
    if (onZone && !(o.kind === 'hut')) continue;
    const m = st.id === 'forest' ? 36 : st.id === 'lot' && o.kind === 'car' ? 18 : 70; let ok = true;
    for (const q of obs) if (px < q.bx + q.bw + m && px + bw + m > q.bx && py < q.by + q.bh + m && py + bh + m > q.by) { ok = false; break; }
    if (!ok) continue;
    o.bx = px; o.by = py; o.bw = bw; o.bh = bh;
    obs.push(o);
  }
  return { obs: placeProps(st, obs, zones), zones };
}

function obstacleAt(g, x, y) {
  for (const o of g.obstacles) {
    if (x < o.bx || x > o.bx + o.bw || y < o.by || y > o.by + o.bh) continue;
    if (o.shape === 'circle' ? (x - o.x) ** 2 + (y - o.y) ** 2 < o.r * o.r : true) return o;
  }
  return null;
}

// a dart hit something solid at (x, y)
function stageDartHit(g, x, y) {
  if (g.stage.id !== 'lot') return;
  const o = obstacleAt(g, x + 0.01, y + 0.01) || obstacleAt(g, x, y);
  if (!o || o.kind !== 'car') return;
  if ((o.alarmT || 0) > 0) { o.alarmT = Math.max(o.alarmT, 4); return; }
  o.alarmT = 6; sfx(g, 'alarm');
  emitNoise(g, o.x + o.w / 2, o.y + o.h / 2, 950);
  say(g, o.x + o.w / 2, o.y - 10, 'WEE-OO WEE-OO!', '#ff6b6b');
  if (g.phase === 1 && Math.random() < 0.5) say(g, g.p.x, g.p.y - 34, pick(['Oops.', 'Not the car!', "That's gonna draw a crowd...", 'My bad!']), '#cfe6ff');
}

function updateStage(g, dt) {
  if (g.stage.id === 'lot') {
    for (const o of g.obstacles) if (o.alarmT > 0) {
      o.alarmT -= dt;
      o.honkT = (o.honkT || 0) - dt;
      if (o.honkT <= 0) { o.honkT = 1; emitNoise(g, o.x + o.w / 2, o.y + o.h / 2, 700); if (Math.random() < 0.4) say(g, o.x + o.w / 2, o.y - 8, 'WEE-OO!', '#ff6b6b'); }
    }
  }
  if (g.zones && g.zones.length) {                 // belts carry gems, darts on the ground and presents too
    for (const z of g.zones) {
      if (z.kind !== 'belt') continue;
      const mv = (o) => { if (inZone(z, o.x, o.y)) { o.x += z.dx * z.speed * dt; o.y += z.dy * z.speed * dt; } };
      for (const gem of g.gems) mv(gem);
      for (const d of g.darts) mv(d);
      for (const pr of g.presents) mv(pr);
    }
  }
}

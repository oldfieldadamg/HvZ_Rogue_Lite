'use strict';
// Pure game logic (no DOM). Entry points: newGame(), updateGame(g, dt, inp),
// chooseUpgrade(g, i), skipTime(g, sec), debugLevelUp(g).
// inp = { mx, my, firing, aim: {x,y}|null }  (mx,my in [-1,1]; aim in world coords)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- arena ----
function buildObstacles() {
  const A = CONFIG.arena, rng = mulberry32(A.seed), obs = [];
  const cx = A.width / 2, cy = A.height / 2;
  let tries = 0;
  while (obs.length < A.obstacleCount && tries++ < 4000) {
    const roll = rng();
    let o;
    if (roll < 0.40) { const r = 26 + rng() * 16; o = { kind: 'tree', shape: 'circle', x: 0, y: 0, r }; }
    else if (roll < 0.55) { const r = 22 + rng() * 8; o = { kind: 'snowman', shape: 'circle', x: 0, y: 0, r }; }
    else if (roll < 0.80) { o = { kind: 'gifts', shape: 'rect', x: 0, y: 0, w: 60 + rng() * 80, h: 50 + rng() * 60 }; }
    else {
      const horiz = rng() < 0.5, len = 160 + rng() * 160;
      o = { kind: 'fence', shape: 'rect', x: 0, y: 0, w: horiz ? len : 18, h: horiz ? 18 : len };
    }
    const bw = o.shape === 'circle' ? o.r * 2 : o.w, bh = o.shape === 'circle' ? o.r * 2 : o.h;
    const px = 90 + rng() * (A.width - 180 - bw), py = 90 + rng() * (A.height - 180 - bh);
    if (o.shape === 'circle') { o.x = px + o.r; o.y = py + o.r; } else { o.x = px; o.y = py; }
    const ox = px + bw / 2, oy = py + bh / 2;
    if (Math.hypot(ox - cx, oy - cy) < 260) continue; // keep the start clear
    const m = 70; let ok = true;
    for (const q of obs) {
      if (px < q.bx + q.bw + m && px + bw + m > q.bx && py < q.by + q.bh + m && py + bh + m > q.by) { ok = false; break; }
    }
    if (!ok) continue;
    o.bx = px; o.by = py; o.bw = bw; o.bh = bh;
    obs.push(o);
  }
  return obs;
}

function pushOut(e, o) {
  if (o.shape === 'circle') {
    const dx = e.x - o.x, dy = e.y - o.y, min = e.r + o.r, d2 = dx * dx + dy * dy;
    if (d2 >= min * min) return;
    const d = Math.sqrt(d2) || 0.001, k = (min - d) / d;
    e.x += dx * k; e.y += dy * k;
  } else {
    const cx = clamp(e.x, o.x, o.x + o.w), cy = clamp(e.y, o.y, o.y + o.h);
    const dx = e.x - cx, dy = e.y - cy, d2 = dx * dx + dy * dy;
    if (d2 >= e.r * e.r) return;
    if (d2 === 0) {
      const l = e.x - o.x, r = o.x + o.w - e.x, t = e.y - o.y, b = o.y + o.h - e.y, m = Math.min(l, r, t, b);
      if (m === l) e.x = o.x - e.r; else if (m === r) e.x = o.x + o.w + e.r;
      else if (m === t) e.y = o.y - e.r; else e.y = o.y + o.h + e.r;
      return;
    }
    const d = Math.sqrt(d2), k = (e.r - d) / d;
    e.x += dx * k; e.y += dy * k;
  }
}
function resolve(g, e) {
  for (const o of g.obstacles) {
    if (e.x + e.r < o.bx - 2 || e.x - e.r > o.bx + o.bw + 2 || e.y + e.r < o.by - 2 || e.y - e.r > o.by + o.bh + 2) continue;
    pushOut(e, o);
  }
  if (e.conga) return;                      // conga lines enter and leave from outside the arena
  e.x = clamp(e.x, e.r, CONFIG.arena.width - e.r);
  e.y = clamp(e.y, e.r, CONFIG.arena.height - e.r);
}
function pointBlocked(g, x, y) {
  for (const o of g.obstacles) {
    if (o.shape === 'circle') { if ((x - o.x) ** 2 + (y - o.y) ** 2 < o.r * o.r) return true; }
    else if (x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h) return true;
  }
  return false;
}
function freeSpot(g, fromX, fromY, minD, maxD, r) {
  const A = CONFIG.arena;
  let x = A.width / 2, y = A.height / 2;
  for (let i = 0; i < 30; i++) {
    const a = rand(0, Math.PI * 2), d = rand(minD, maxD);
    x = clamp(fromX + Math.cos(a) * d, r + 5, A.width - r - 5);
    y = clamp(fromY + Math.sin(a) * d, r + 5, A.height - r - 5);
    if (minD > 100 && (x - fromX) ** 2 + (y - fromY) ** 2 < minD * minD * 0.5) continue;   // squeezed against the map edge: too close
    const probe = { x, y, r: r + 6 };
    let bad = false;
    for (const o of g.obstacles) {
      if (o.shape === 'circle' ? (x - o.x) ** 2 + (y - o.y) ** 2 < (o.r + probe.r) ** 2
        : (x > o.x - probe.r && x < o.x + o.w + probe.r && y > o.y - probe.r && y < o.y + o.h + probe.r)) { bad = true; break; }
    }
    if (!bad) return { x, y };
  }
  return { x, y };
}

// ---------------------------------------------------------------- state ----
function defaultRun() {
  return { mode: 'hardcore', char: 'survivor', stage: 'yard', special: CONFIG.meta.characters[0].special,
    mods: { dmg: 1, range: 1, fire: 1, speed: 1, mag: 1, reload: 1, jam: 1, xp: 1, magnet: 1 }, start: { blaster: 0, antidote: false, armor: false, sock: 0, allies: 0 } };
}
const magOf = (g, b) => Math.max(1, Math.round(b.mag * g.mods.mag * (1 + 0.3 * ((g.p && g.p.ext) || 0))));   // Extendos: +30% a level

function newGame(run) {
  const A = CONFIG.arena, P = CONFIG.player;
  run = run || (typeof Meta !== 'undefined' && Meta.p ? Meta.runConfig() : defaultRun());
  const g = {
    run, mods: run.mods, sfx: [], noises: [], marks: [], power: 0, shake: 0, balls: [], beams: [], spitT: 0, chatT: 0,
    obstacles: [], zones: [], stage: null, nav: null,
    t: 0, phase: 1, mode: 'playing', // mode: playing | levelup | end
    p: {
      x: run.stage === 'campus' ? CAMPUS.start[0] : A.width / 2, y: run.stage === 'campus' ? CAMPUS.start[1] : A.height / 2, r: P.radius, dx: 1, dy: 0,
      antidote: false, armor: false, invuln: 0,
      eff: { speed: 0, rapid: 0, shield: 0, cloak: 0 },
      fireT: 0.3, blaster: 0, ammo: CONFIG.blasters[0].mag, reloadT: 0, jamT: 0, jamTotal: 3, reloadTotal: 1, kick: 0, aim: 0, aimT: 0, sockLvl: 0, sockT: 2, caneLvl: 0, caneA: 0,
      hp: P.zombieHp, downed: 0,
    },
    level: 1, xp: 0, choices: null,
    zombies: [], spawnT: 0, darts: [], announced: {}, converts: 0, fx: [], prints: [], fields: new Map(), navBudget: 0, decor: [],
    humans: [],
    bullets: [], grenades: [], blasts: [], gems: [], presents: [],
    presentT: CONFIG.presents.firstSpawnSec,
    zanta: null, zantaSpawned: false, zantaDead: false,
    floaters: [], banner: null,
    kills: 0, tally: 0, humanSec: null, result: null, time: 0,
  };
  // stage: map, ground zones and gimmicks
  g.stage = typeof stageById === 'function' ? stageById(run.stage || 'yard') : { id: 'yard', name: 'Snowy Backyard' };
  if (g.stage.id !== 'yard' && typeof buildStageObstacles === 'function') { const b = buildStageObstacles(g.stage); g.obstacles = b.obs; g.zones = b.zones; }
  else { g.obstacles = buildObstacles(); if (typeof placeProps === 'function') placeProps(g.stage, g.obstacles, []); }
  const st = run.start, S = run.story || null, ZD = run.zdtm || null;
  g.story = S; g.zdtm = ZD; g.tOff = S ? S.tOff || 0 : 0; g.xpMult = S ? S.xpMult || CONFIG.story.xpMult : classicRules(g) ? 1 + CONFIG.classic.workshop.xp * (run.shop || 0) : 1;
  g.char = (typeof Meta !== 'undefined' && Meta.charDef) ? Meta.charDef(run.char) : (CONFIG.meta.characters.find((c) => c.id === run.char) || CONFIG.meta.characters[0]);
  g.p.blaster = st.blaster; g.p.ammo = magOf(g, CONFIG.blasters[st.blaster]); g.p.antidote = !!st.antidote; g.p.armor = !!st.armor; g.p.sockLvl = Math.max(1, (st.sock || 0) + (st.sock ? 1 : 0));
  g.p.socks = sockCarry(g); g.sockDrops = [];   // everyone carries 3 recoverable socks (the Sock Ninja: 10)
  g.p.spT = 0; g.p.stunT = 0; g.p.dashT = 0; g.p.items = []; g.p.bonusSocks = 0;
  g.special = null; g.spLvl = 0; g.spDropT = CONFIG.specials.firstSec;   // special moves: found, not given
  if (S || ZD) { g.special = run.special; g.spLvl = 1; g.spDropT = CONFIG.specials.everySec[0]; }   // a run: your special is ready from the start
  g.nav = buildNav(g.obstacles);
  g.decor = buildDecor(g);
  {                                                  // the Zombie Base sits in a corner or along an edge
    const A = CONFIG.arena, m = 190, spots = [[m, m], [A.width - m, m], [m, A.height - m], [A.width - m, A.height - m], [A.width / 2, m], [A.width / 2, A.height - m], [m, A.height / 2], [A.width - m, A.height / 2]];
    const sp = spots[Math.floor(Math.random() * spots.length)];
    g.base = freeSpot(g, sp[0], sp[1], 0, 160, 70);
  }
  g.colT = CONFIG.zombies.tactics.columnEverySec; g.formation = null;
  const zc = ZD ? 0 : S ? hordeSize(S, 0) : CONFIG.zombies.count;
  for (let i = 0; i < zc; i++) spawnZombie(g);
  const nh = ZD ? 0 : S ? S.squad : CONFIG.humans.count + (st.allies || 0);
  for (let i = 0; i < nh; i++) g.humans.push(makeHuman(g, CONFIG.humans.startMinDist, CONFIG.humans.startMaxDist));   // you start with allies
  if (typeof vsInit === 'function') vsInit(g);
  if (typeof bossesInit === 'function') { bossesInit(g); krampusInit(g); } else g.bosses = [];
  ammoInit(g);
  if (S && typeof storyInit === 'function') storyInit(g);
  if (ZD && typeof zdtmInit === 'function') zdtmInit(g);
  if (typeof Weather !== 'undefined') Weather.begin(g);
  return g;
}
const isNinja = (g) => !!(g.char && g.char.ninja);
function sockCarry(g) { return isNinja(g) ? 10 + 2 * ((g.sk && g.sk.carry) || 0) : CONFIG.sock.carry; }
// how far into the night it is: a run stage starts later on the clock (tOff) so the horde is meaner
function ageOf(g) { return g.t + (g.tOff || 0); }
function xpNeed(g) { return Math.round(CONFIG.xp.levelNeeded(g.level) * (g.xpMult || 1)); }

function puff(g, x, y, color, n, speed, life) {
  if (CONFIG.visual.low) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) g.fx.push({ x, y, vx: rand(-1, 1) * speed, vy: rand(-1, 1) * speed, life: life * rand(0.6, 1), max: life, r: rand(1.5, 3.5), color });
  if (g.fx.length > CONFIG.juice.maxParticles) g.fx.splice(0, g.fx.length - CONFIG.juice.maxParticles);
}
function updateFx(g, dt) {
  const damp = Math.pow(0.04, dt);
  for (const f of g.fx) { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= damp; f.vy *= damp; f.life -= dt; }
  g.fx = g.fx.filter((f) => f.life > 0);
}

// Footprints in the snow (player, allies and active zombies).
function trackPrints(g) {
  const add = (e) => {
    if (e.px === undefined) { e.px = e.x; e.py = e.y; e.pside = 1; return; }
    const dx = e.x - e.px, dy = e.y - e.py;
    if (dx * dx + dy * dy > (e.r * 2.6) ** 2) {
      e.pside = -e.pside; const a = Math.atan2(dy, dx);
      g.prints.push({ x: e.x - Math.sin(a) * e.pside * e.r * 0.4, y: e.y + Math.cos(a) * e.pside * e.r * 0.4, a, r: e.r, t: g.t });
      e.px = e.x; e.py = e.y;
    }
  };
  add(g.p);
  for (const h of g.humans) if (h.state === 'active') add(h);
  for (const z of g.zombies) if (!z.dead && z.state === 'active') add(z);
  if (g.prints.length > 320) g.prints.splice(0, g.prints.length - 320);
}

function tagsLeft(g) { return CONFIG.player.baseTags + (g.p.antidote ? 1 : 0) + (g.p.armor ? 1 : 0); }
function sfx(g, name) { if (g.sfx && g.sfx.length < 40) g.sfx.push(name); }
function buzz(g, ms) { g.buzz = Math.max(g.buzz || 0, ms); }   // phone vibration, sent by main.js
function say(g, x, y, text, color) { g.floaters.push({ x, y, text, color: color || '#fff', t: 1.3 }); }
function banner(g, text, color, sec) { g.banner = { text, color: color || '#fff', t: sec || 3 }; }

// The first time you meet something, one line says what to do about it (CONFIG.intros). The game goes on; tips wait for each other.
// Remembered per browser, so each tip comes once. (Until V30 this was a card that stopped the game.)
function introduce(g, id) {
  const I = CONFIG.intros, St = typeof Store !== 'undefined' ? Store : null;
  if (!I || !I.on || !I[id] || g.phase !== 1) return;
  g.introSeen = g.introSeen || {};
  if (g.introSeen[id] || (St && St.seenIntro(id))) return;
  g.introSeen[id] = true; (g.introQ = g.introQ || []).push(id);
}
function showTip(g) {
  if (g.phase !== 1) { g.introQ = []; return; }
  if (g.sweep) return;      // it would cover the countdown
  const b = g.banner, id = g.introQ[0]; if (b && b.t > 0.3 && (b.tip || id === 'zdtm')) return;      // ZTDM: first the banner that says which team you are on
  g.introQ.shift(); banner(g, CONFIG.intros[id], '#ffd166', 4); g.banner.tip = true;
  if (typeof Store !== 'undefined') Store.markIntro(id);
}

function pickWeighted(weights) {
  let total = 0; for (const k in weights) total += weights[k];
  let r = Math.random() * total;
  for (const k in weights) { r -= weights[k]; if (r <= 0) return k; }
  return Object.keys(weights)[0];
}

// ---------------------------------------------------------- navigation ----
// Zombies walk straight at their prey when the way is clear; otherwise they follow a
// flow field (BFS over a grid with the obstacles inflated), so they route around trees,
// gifts and fences instead of getting stuck.
const NAV_CELL = 40, NAV_INFLATE = 26;
const NAV_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

function buildNav(obstacles) {
  const A = CONFIG.arena, w = Math.ceil(A.width / NAV_CELL), h = Math.ceil(A.height / NAV_CELL), blocked = new Uint8Array(w * h);
  for (let cy = 0; cy < h; cy++) for (let cx = 0; cx < w; cx++) {
    const x = (cx + 0.5) * NAV_CELL, y = (cy + 0.5) * NAV_CELL;
    for (const o of obstacles) {
      const hit = o.shape === 'circle' ? (x - o.x) ** 2 + (y - o.y) ** 2 < (o.r + NAV_INFLATE) ** 2
        : (x > o.x - NAV_INFLATE && x < o.x + o.w + NAV_INFLATE && y > o.y - NAV_INFLATE && y < o.y + o.h + NAV_INFLATE);
      if (hit) { blocked[cy * w + cx] = 1; break; }
    }
  }
  return { w, h, blocked };
}
function navCell(nav, x, y) { return clamp(Math.floor(y / NAV_CELL), 0, nav.h - 1) * nav.w + clamp(Math.floor(x / NAV_CELL), 0, nav.w - 1); }

function buildField(nav, x, y) {
  const n = nav.w * nav.h, dist = new Uint16Array(n).fill(65535), q = new Int32Array(n);
  const s = navCell(nav, x, y); dist[s] = 0; let qh = 0, qt = 0; q[qt++] = s;
  while (qh < qt) {
    const c = q[qh++], cx = c % nav.w, cy = (c / nav.w) | 0, d = dist[c] + 1;
    for (let k = 0; k < 8; k++) {
      const nx = cx + NAV_DIRS[k][0], ny = cy + NAV_DIRS[k][1];
      if (nx < 0 || ny < 0 || nx >= nav.w || ny >= nav.h) continue;
      const ni = ny * nav.w + nx;
      if (dist[ni] <= d || nav.blocked[ni]) continue;
      if (k >= 4 && (nav.blocked[cy * nav.w + nx] || nav.blocked[ny * nav.w + cx])) continue;   // no corner cutting
      dist[ni] = d; q[qt++] = ni;
    }
  }
  return dist;
}

function getField(g, target) {
  const cell = navCell(g.nav, target.x, target.y), key = target.spot ? cell : target;   // V17: a made-up spot is shared by map cell, not rebuilt every frame
  let f = g.fields.get(key);
  if ((!f || (f.cell !== cell && g.t - f.t > 0.35) || g.t - f.t > 1.2) && g.navBudget > 0) {
    g.navBudget--; f = { dist: buildField(g.nav, target.x, target.y), cell, t: g.t, used: g.t }; g.fields.set(key, f);
  }
  if (f) f.used = g.t;
  return f || null;
}

function segHitsRect(x1, y1, x2, y2, minx, miny, maxx, maxy) {
  let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1, p = [-dx, dx, -dy, dy], q = [x1 - minx, maxx - x1, y1 - miny, maxy - y1];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return false; }
    else { const t = q[i] / p[i]; if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } }
  }
  return true;
}
// Is the straight line between two points free of obstacles (for something of radius r)?
function segClear(g, x1, y1, x2, y2, r) {
  const lx = Math.min(x1, x2) - r, hx = Math.max(x1, x2) + r, ly = Math.min(y1, y2) - r, hy = Math.max(y1, y2) + r;
  for (const o of g.obstacles) {
    if (o.bx > hx || o.bx + o.bw < lx || o.by > hy || o.by + o.bh < ly) continue;
    if (o.shape === 'circle') { if (pointSegDist(o.x, o.y, x1, y1, x2, y2) < o.r + r) return false; }
    else if (segHitsRect(x1, y1, x2, y2, o.x - r, o.y - r, o.x + o.w + r, o.y + o.h + r)) return false;
  }
  return true;
}

// Direction (unit vector) for entity z to move toward target, going around obstacles.
function steerDir(g, z, target) {
  const dx = target.x - z.x, dy = target.y - z.y, d = Math.hypot(dx, dy) || 1, direct = { x: dx / d, y: dy / d };
  if (d < 70 || segClear(g, z.x, z.y, target.x, target.y, z.r + 2)) return direct;
  const f = getField(g, target);
  if (!f) return direct;
  const nav = g.nav, c = navCell(nav, z.x, z.y), cx = c % nav.w, cy = (c / nav.w) | 0;
  let bi = -1, bv = f.dist[c]; const tightSpot = nav.blocked[c];
  for (let k = 0; k < 8; k++) {
    const nx = cx + NAV_DIRS[k][0], ny = cy + NAV_DIRS[k][1];
    if (nx < 0 || ny < 0 || nx >= nav.w || ny >= nav.h) continue;
    const v = f.dist[ny * nav.w + nx];
    if (v >= bv) continue;
    if (k >= 4 && (nav.blocked[cy * nav.w + nx] || nav.blocked[ny * nav.w + cx])) continue;
    if (tightSpot && !segClear(g, z.x, z.y, (nx + 0.5) * NAV_CELL, (ny + 0.5) * NAV_CELL, 1)) continue;      // V25: pressed against a thin fence: not through it
    bv = v; bi = k;
  }
  if (bi < 0) return direct;
  const tx = (cx + NAV_DIRS[bi][0] + 0.5) * NAV_CELL - z.x, ty = (cy + NAV_DIRS[bi][1] + 0.5) * NAV_CELL - z.y, l = Math.hypot(tx, ty) || 1;
  return { x: tx / l, y: ty / l };
}

// Static scenery (snow mounds, bushes, candy-cane stakes): purely visual.
const DECOR_MIX = {
  yard: [['mound', 0.55], ['bush', 0.25], ['stake', 0.12], ['rock', 0.08]],
  lake: [['mound', 0.45], ['crack', 0.3], ['rock', 0.15], ['bush', 0.1]],
  shop: [['sawdust', 0.45], ['bolt', 0.3], ['block', 0.25]],
  lot: [['slush', 0.45], ['oil', 0.25], ['cart', 0.12], ['mound', 0.18]],
  forest: [['mound', 0.35], ['bush', 0.35], ['mushroom', 0.15], ['stake', 0.15]],
  warehouse: [['oil', 0.4], ['bolt', 0.4], ['sawdust', 0.2]], garage: [['oil', 0.5], ['slush', 0.3], ['bolt', 0.2]], gym: [['scuff', 0.85], ['bolt', 0.15]],   // V18: no snow indoors
};
function buildDecor(g) {
  const A = CONFIG.arena, sid = (g.stage && g.stage.id) || 'yard', rng = mulberry32(((g.stage && g.stage.seed) || A.seed) + 7), out = [];
  const mix = DECOR_MIX[sid] || DECOR_MIX.yard;
  for (let i = 0, tries = 0; i < 150 && tries < 1000; tries++) {
    const x = 40 + rng() * (A.width - 80), y = 40 + rng() * (A.height - 80), roll = rng();
    let bad = false;
    for (const o of g.obstacles) {
      if (o.shape === 'circle' ? (x - o.x) ** 2 + (y - o.y) ** 2 < (o.r + 30) ** 2 : (x > o.x - 30 && x < o.x + o.w + 30 && y > o.y - 30 && y < o.y + o.h + 30)) { bad = true; break; }
    }
    if (bad) continue;
    let kind = mix[mix.length - 1][0], acc = 0;
    for (const [k, w] of mix) { acc += w; if (roll < acc) { kind = k; break; } }
    const onIce = g.zones.some((z) => z.kind === 'ice' && inZone(z, x, y)), onBelt = g.zones.some((z) => z.kind === 'belt' && inZone(z, x, y));
    if (onBelt || (onIce && kind !== 'crack') || (sid === 'lake' && kind === 'crack' && !onIce)) continue;
    out.push({ x, y, kind, s: 0.7 + rng() * 0.9, a: rng() * 6.28 });
    i++;
  }
  return out;
}

// -------------------------------------------------------------- zombies ----
// Zombie states: active (chasing, hittable) | out (bandana off, walking away) |
// circling (respawning around a planted boomer) | planted (a shot boomer).
function angDiff(a, b) { const d = a - b; return Math.atan2(Math.sin(d), Math.cos(d)); }
// 'big' = Zanta and the mid-run bosses (no zombie type, a health bar). A hidden or airborne boss can't be hit.
const isTarget = (e) => !e.dead && (e.big ? !e.hidden && !e.air : e.state === 'active');
const canTag = (e) => !e.wxUp && !e.dead && e.stun <= 0 && !e.noTag && !(e.gagT > 0) && (e.big ? !e.air : e.state === 'active' || e.state === 'planted');
// a stunned zombie is no threat: nobody aims at it or crowds it (squads used to pin one down and keep re-stunning it)
const isThreat = (e) => !e.dead && (e.big || ((e.state === 'active' || e.state === 'planted') && !(e.stun > 0)));

// Is this zombie type out yet? Classic: CONFIG fromSec. A run stage (or ZTDM) has its own list: seconds into the stage.
function typeOk(g, k) {
  const m = g.typesAt || (g.story && g.story.types);
  if (m) return m[k] !== undefined && g.t >= m[k];
  return g.t >= CONFIG.zombies.types[k].fromSec;
}
function activeHumans(g) { let n = 0; for (const h of g.humans) if (!h.dead && h.state === 'active') n++; return n; }
// V21: one Boomer at a time, everywhere, until the kitchen-sink stage (4)
const boomerCap = (g) => (g.story && g.story.sink ? CONFIG.zombies.types.boomer.max : 1);
function rollType(g, self) {
  const types = CONFIG.zombies.types, counts = {}, w = {};
  for (const z of g.zombies) if (z !== self && !z.dead) counts[z.type] = (counts[z.type] || 0) + 1;
  const K = classicRules(g), sink = g.story && g.story.sink ? 1 + g.t / 150 : K ? 1 + Math.max(0, g.t - K.specials.fromSec) / K.specials.perSec : 1;   // stage 4: the kitchen sink, piling on as it goes
  for (const k in types) {
    const d = types[k];
    const tm = (g.stage && g.stage.typeMult && g.stage.typeMult[k]) || 1;
    if (k === 'demon' && (g.demonDone || activeHumans(g) < 2)) continue;   // the Demon: one possession and gone; never with < 2 humans
    if (k === 'jack' && g.jackDone) continue;                              // he got his rum and sailed off
    if (typeOk(g, k) && d.weight > 0 && (d.max == null || (counts[k] || 0) < (d.plants ? boomerCap(g) : d.max * Math.max(1, tm) * (K && d.max >= 3 && g.t >= K.finale.atSec ? K.finale.caps : 1)))) w[k] = d.weight * tm * (k === 'basic' ? 1 : sink);
  }
  if (!Object.keys(w).length) w.basic = 1;
  return pickWeighted(w);
}

// V17: every zombie is born with every field it will ever use, in the same order. Browsers run code over same-shaped
// objects several times faster; adding fields later (in a different order per zombie) was the big late-game slowdown.
// New per-zombie field? Add it here too, as undefined.
function zombieObj(x, y) {
  return { x, y, wxSafe: 0, wxUp: 0, face: rand(0, 6.28), wa: rand(0, 6.28), wt: rand(0.5, 2), idle: false, ox: 0, oy: 0, type: undefined, r: undefined, hp: undefined, maxHp: undefined, speed: undefined, reach: undefined, shield: undefined, state: undefined, rest: undefined, gone: undefined, stun: undefined, stunImmune: undefined, flash: undefined, caneT: undefined, dead: undefined, plantT: undefined, outT: undefined, swing: undefined, boomT: undefined, wiggle: undefined, spitCd: undefined, wind: undefined, lurk: undefined, tucked: undefined, burstT: undefined, swipeT: undefined, sapO: undefined, sapT: undefined, noTag: undefined, slingT: 0, sk: Math.floor(rand(0, 3)), lx: undefined, ly: undefined, wp: 0, moving: 0, fa: undefined, escN: undefined, pers: undefined, last: undefined, brainT: undefined, lcd: undefined, px: undefined, py: undefined, pside: undefined, mode: undefined, modeT: undefined, target: undefined, lurkCd: undefined, escort: undefined, escIdx: undefined, slot: undefined, gagT: undefined, hidden: undefined, seenT: undefined, boomer: undefined, circleT: undefined, orbA: undefined, bcd: undefined, lw: undefined, lgx: undefined, lgy: undefined, lt: undefined, ls: undefined, col: undefined, side: undefined, shoutT: undefined, tauntAt: undefined, stag: undefined, flagAt: undefined, debug: undefined, name: undefined, turned: undefined, tauntT: undefined, frozen: undefined, slowT: undefined, zchk: undefined, team: undefined, hunter: undefined, elite: undefined, conga: undefined, route: undefined, ct: undefined, cs: undefined, ci: undefined, t0: undefined, bobbing: undefined, lx: undefined, ly: undefined, wp: undefined, lx0: undefined, ly0: undefined, fa: undefined, moving: undefined };
}
function initZombie(z, type) {
  const def = CONFIG.zombies.types[type];
  z.type = type; z.r = def.radius; z.hp = def.hp; z.maxHp = def.hp; z.speed = def.speed;
  z.reach = def.reach || 0; z.shield = !!def.shield; z.state = 'active';
  z.wxSafe = 0; z.wxUp = 0; z.rest = false; z.gone = false; z.stun = 0; z.stunImmune = 0; z.flash = 0; z.caneT = 0; z.dead = false; z.plantT = 0; z.outT = 0;
  z.swing = rand(0, 6.28); z.boomT = rand(1, 3); z.wiggle = rand(0, 6.28); z.spitCd = rand(1.5, 3.5); z.wind = 0;
  z.lurk = null; z.tucked = false; z.burstT = 0; z.swipeT = 0; z.sapO = null; z.sapT = 0;
  z.noTag = !!(def.sapper || def.plants); z.slingT = 0;
  z.gagT = 0; z.slowT = 0; z.frozen = 0; z.stag = 0; z.lw = 0; z.lt = 0; z.ls = 0;
}

function spawnZombie(g, minD, maxD, type) {
  const Z = CONFIG.zombies;
  const z = zombieObj(0, 0);
  initZombie(z, type || rollType(g, null));
  const pos = freeSpot(g, g.p.x, g.p.y, minD == null ? Z.spawnMinDist : minD, maxD == null ? Z.spawnMaxDist : maxD, z.r);
  z.x = pos.x; z.y = pos.y;
  g.zombies.push(z);
  return z;
}

// Nearest thing a zombie wants to tag: the player (while a human and not cloaked) or an active AI human.
function nearestPrey(g, x, y, maxR) {
  const p = g.p; let best = null, bd = maxR * maxR;
  if (g.decoy && g.decoy.t > 0) {                    // shop Decoy: a cardboard cutout every zombie nearby goes for
    const d = (g.decoy.x - x) ** 2 + (g.decoy.y - y) ** 2; if (d < 900 * 900) return g.decoy;
  }
  if (g.phase === 1 && p.eff.cloak <= 0) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = p; } }
  for (const h of g.humans) {
    if (h.dead || h.state !== 'active' || h.trapped) continue;
    const d = (h.x - x) ** 2 * (h.vip ? 0.35 : 1) + (h.y - y) ** 2 * (h.vip ? 0.35 : 1);   // Escort: the VIP is the favourite target
    if (d < bd) { bd = d; best = h; }
  }
  return best;
}

function zombieSpeedScale(g) { const K = classicRules(g); return (1 + CONFIG.zombies.speedScalePerMin * ageOf(g) / 60) * (K ? 1 + K.workshop.speed * (g.run.shop || 0) : 1); }

function enemies(g) {
  const b = g.bosses && g.bosses.length;
  if (g.zdtm) return zdtmEnemies(g);
  if (!g.zanta && !b) return g.zombies;
  const out = g.zombies.slice(); if (g.zanta) out.push(g.zanta); if (b) for (const x of g.bosses) out.push(x);
  return out;
}
// ZTDM: from your side, the enemy is the horde AND the other team
function zdtmEnemies(g) {
  const out = g.zombies.slice(), team = g.p.team;
  for (const h of g.humans) if (!h.dead && h.state === 'active' && h.team !== team) out.push(h);
  if (g.bosses) for (const x of g.bosses) out.push(x);
  return out;
}

function nearestEnemy(g, x, y, maxR) {
  let best = null, bd = maxR * maxR;
  for (const z of g.zdtm ? zdtmEnemies(g) : g.zombies) {
    if (!isTarget(z)) continue;
    const def = z.type && CONFIG.zombies.types[z.type]; if (def && (def.sapper || def.demon || (def.immortal && z.stun > 0))) continue;   // darts are wasted on these
    const d = (z.x - x) ** 2 + (z.y - y) ** 2;
    if (d < bd) { bd = d; best = z; }
  }
  const zt = g.zanta;
  if (zt) { const d = (zt.x - x) ** 2 + (zt.y - y) ** 2; if (d < bd) { bd = d; best = zt; } }
  if (g.bosses) for (const b of g.bosses) { if (!isTarget(b)) continue; const d = (b.x - x) ** 2 + (b.y - y) ** 2; if (d < bd) { bd = d; best = b; } }
  return best;
}

// Does a shield zombie's shield stop something coming from (x, y)?
function shieldBlocks(z, x, y) {
  if (!z.shield) return false;
  return Math.abs(angDiff(Math.atan2(y - z.y, x - z.x), z.face)) < (z.shieldArc || CONFIG.zombies.types[z.type].shieldArc);
}

function reward(g, z, byPlayer) {
  if (!byPlayer || g.phase !== 1) return;
  g.kills++;
  const xp = CONFIG.zombies.types[z.type].xp;
  if (xp > 0) { g.gems.push({ x: z.x, y: z.y, xp }); if (g.gems.length > CONFIG.xp.maxGems) g.gems.shift(); }
  if (Math.random() < CONFIG.presents.zombieDropChance) spawnPresent(g, z.x, z.y);
  else if (g.ammoLim && !isNinja(g) && Math.random() < CONFIG.ammo.dropChance) spawnPresent(g, z.x, z.y, 'ammo');
  if (typeof vsReward === 'function') vsReward(g, z);
}

function goOut(g, z) {
  z.state = 'out'; z.outT = CONFIG.zombies.outSec; z.stun = 0; z.shield = false; z.hidden = false; z.seenT = 0; z.lurk = null; z.tucked = false;
  let dx = z.x - g.p.x, dy = z.y - g.p.y;
  if (g.phase !== 1 || (!dx && !dy)) { const a = rand(0, 6.28); dx = Math.cos(a); dy = Math.sin(a); }
  const a = Math.atan2(dy, dx) + rand(-0.6, 0.6);
  z.ox = Math.cos(a); z.oy = Math.sin(a);
}
function nearestHumanDist(g, e) {
  let d = Infinity;
  for (const h of g.humans) if (!h.dead && h.state === 'active') d = Math.min(d, Math.hypot(h.x - e.x, h.y - e.y));
  return d;
}
// V21: zombies come back in by the same rule as you do: out of sight AND ten body lengths from every human
function backInOk(g, z) {
  const D = CONFIG.player.respawnBodies * z.r * 2, p = g.p;
  let near = null, nd = D * D;
  const look = (e) => { const d = (e.x - z.x) ** 2 + (e.y - z.y) ** 2; if (d < nd) { nd = d; near = e; } };
  if (g.phase === 1) look(p);
  for (const h of g.humans) if (!h.dead && h.state === 'active') look(h);
  if (near) {                                        // too close: keep walking away from them
    const a = Math.atan2(z.y - near.y, z.x - near.x), x = z.ox + Math.cos(a) * 0.5, y = z.oy + Math.sin(a) * 0.5, l = Math.hypot(x, y) || 1;
    if (!blockedAt(g, z.x + x / l * (z.r + 20), z.y + y / l * (z.r + 20))) { z.ox = x / l; z.oy = y / l; }
    return false;
  }
  return !seenByHumans(g, z);
}
function seenByHumans(g, z) {
  const R2 = CONFIG.zombies.sightRange ** 2;
  const see = (e) => (e.x - z.x) ** 2 + (e.y - z.y) ** 2 < R2 && segClear(g, z.x, z.y, e.x, e.y, 2);
  if (g.phase === 1 && see(g.p)) return true;
  for (const h of g.humans) if (!h.dead && h.state === 'active' && see(h)) return true;
  return false;
}
// ---- late-game tactics: tank escorts and column rushes ----
function updateTactics(g, dt) {
  const K = classicRules(g), T = K ? Object.assign({}, CONFIG.zombies.tactics, { columnSize: K.column.size, columnEverySec: K.column.everySec }) : CONFIG.zombies.tactics;
  if (ageOf(g) < T.fromSec || g.zdtm) return;
  const zs = g.zombies, F = g.formation;
  const ok = (z) => z && !z.dead && !z.conga && z.state === 'active';
  const tanks = [];
  const odd = (d) => d.sapper || d.demon || d.jack;   // special infected keep to their own plans
  for (const z of zs) { z.escN = 0; if (ok(z) && CONFIG.zombies.types[z.type].immortal && !CONFIG.zombies.types[z.type].jack) tanks.push(z); }
  for (const z of zs) {
    if (z.col && !ok(z)) z.col = null;
    if (z.escort) { if (ok(z.escort)) z.escort.escN++; else z.escort = null; }
    if (!ok(z)) z.escort = null;
  }
  // escorts: shelter behind a tank
  if (tanks.length) for (const z of zs) {
    if (!ok(z) || z.col || z.escort) continue;
    const d = CONFIG.zombies.types[z.type];
    if (d.immortal || d.plants || odd(d)) continue;
    let best = null, bd = T.escortRange * T.escortRange;
    for (const k of tanks) { const q = (k.x - z.x) ** 2 + (k.y - z.y) ** 2; if (q < bd && k.escN < T.escortsPerTank) { bd = q; best = k; } }
    if (best) { z.escort = best; z.escIdx = best.escN++; z.slot = z.slot || { x: z.x, y: z.y }; }
  }
  // column rush
  if (F) {
    F.t += dt;
    const live = F.members.filter((z) => z.col && ok(z));
    if (F.state === 'form') {
      F.hypeT = (F.hypeT === undefined ? 0.4 : F.hypeT) - dt;
      if (F.hypeT <= 0 && live.length && CONFIG.chatter.hype) {          // the column hypes itself up
        F.hypeT = rand(0.55, 1.1);
        const z = pick(live), hs = g.humans.filter((h) => h.state === 'active' && h.name);
        say(g, z.x, z.y - z.r - 14, nameLine(pick(CONFIG.chatter.hype), hs.length ? pick(hs).name : 'the human'), '#ffb36b');
      }
      const ready = live.every((z) => Math.hypot(z.col.x - z.x, z.col.y - z.y) < 40);
      if (live.length < 3 || (!ready && F.t < T.formSec)) { if (live.length < 3) endColumn(g, T); }
      else if (ready || F.t >= T.formSec) {
        F.state = 'rush'; F.t = 0;
        for (const z of live) say(g, z.x, z.y - z.r - 10, 'RUSH!', '#ff8a3c');
        if (g.phase === 1) banner(g, 'COLUMN RUSH!', '#ff8a3c', 2);
      }
    } else if (F.t >= T.rushSec || live.length < 2) endColumn(g, T);
    return;
  }
  g.colT -= dt;
  if (g.colT > 0) return;
  g.colT = 6;
  const pts = [];
  if (g.phase === 1 && g.p.eff.cloak <= 0) pts.push(g.p);
  for (const h of g.humans) if (!h.dead && h.state === 'active') pts.push(h);
  if (!pts.length) return;
  let cx = 0, cy = 0; for (const q of pts) { cx += q.x; cy += q.y; } cx /= pts.length; cy /= pts.length;
  const A = CONFIG.arena;
  for (let tr = 0; tr < 8; tr++) {
    const a = rand(0, 6.283), ux = Math.cos(a), uy = Math.sin(a);
    const sx = cx + ux * T.stagingDist, sy = cy + uy * T.stagingDist;
    if (sx < 100 || sy < 100 || sx > A.width - 100 || sy > A.height - 100) continue;
    const last = { x: sx + ux * T.columnSpacing * (T.columnSize - 1), y: sy + uy * T.columnSpacing * (T.columnSize - 1) };
    if (last.x < 40 || last.y < 40 || last.x > A.width - 40 || last.y > A.height - 40) continue;
    if (!segClear(g, last.x, last.y, cx, cy, 14)) continue;
    const cand = zs.filter((z) => ok(z) && !z.col && !z.escort && !CONFIG.zombies.types[z.type].immortal && !CONFIG.zombies.types[z.type].plants && !odd(CONFIG.zombies.types[z.type]) && (z.x - sx) ** 2 + (z.y - sy) ** 2 < 1500 * 1500)
      .sort((p1, p2) => (p1.x - sx) ** 2 + (p1.y - sy) ** 2 - (p2.x - sx) ** 2 - (p2.y - sy) ** 2).slice(0, T.columnSize);
    if (cand.length < 4) return;
    const members = [];
    cand.forEach((z, i) => { z.col = { x: sx + ux * T.columnSpacing * i, y: sy + uy * T.columnSpacing * i }; members.push(z); });
    g.formation = { state: 'form', t: 0, members, tx: cx, ty: cy, sx, sy, ex: last.x, ey: last.y, target: { x: cx, y: cy } };
    if (g.phase === 1) banner(g, 'The horde is lining up a column rush!', '#ff8a3c', 3);
    say(g, sx, sy - 20, 'Form up!', '#ff8a3c');
    return;
  }
}
function endColumn(g, T) {
  if (g.formation) for (const z of g.formation.members) z.col = null;
  g.formation = null; g.colT = T.columnEverySec;
}

function becomeActive(g, z) { initZombie(z, rollType(g, z)); }

function plantBoomer(g, z, byPlayer) {
  // never plant on top of an objective: slide out to a safe distance first
  const pts = typeof scnPoints === 'function' ? scnPoints(g) : [], keep = CONFIG.zombies.types.boomer.objClear || 320;
  for (const o of pts) {
    const d = Math.hypot(z.x - o.x, z.y - o.y);
    if (d < keep) { const a = d > 1 ? Math.atan2(z.y - o.y, z.x - o.x) : Math.random() * 6.283, q = freeSpot(g, o.x + Math.cos(a) * keep, o.y + Math.sin(a) * keep, 0, 160, z.r); z.x = q.x; z.y = q.y; }
  }
  z.state = 'planted'; z.plantT = CONFIG.zombies.types.boomer.plantSec; z.stun = 0;
  reward(g, z, byPlayer);
  z.boomT = 1.2; sfx(g, 'boom'); say(g, z.x, z.y - 34, 'BOOM!', '#ff9a3c');
}

function damageEnemy(g, e, dmg, byPlayer) {
  if (e.dead || e.wxSafe > g.t) return;              // (V20: up in a tornado, or just dropped)
  if (e.team && !e.type && !e.big) { if (typeof zdtmTagHuman === 'function') zdtmTagHuman(g, e, byPlayer ? g.p : null); return; }   // ZTDM: an enemy human
  if (g.zdtm && !e.big) { zdtmZombieHit(g, e, byPlayer); return; }
  if (e.big) {
    if (e.hidden || e.air) return;
    if (e.ward > 0) { if (byPlayer && g.t - (e.wardSay || -9) > 0.7) { e.wardSay = g.t; say(g, e.x, e.y - e.r - 8, 'BLOCKED', '#9bd1ff'); sfx(g, 'hit'); } return; }      // V27
    e.hp -= dmg; e.flash = 0.1; if (byPlayer) sfx(g, 'hit');
    if (e.boss === 'bfz') e.stag = CONFIG.bosses.bfz.staggerSec;   // staggered until 3s without a hit
    if (e.hp > 0) return;
    e.dead = true;
    if (!e.zanta) { if (typeof bossDown === 'function') bossDown(g, e, byPlayer); return; }
    g.zanta = null; g.zantaDead = true;
    banner(g, CONFIG.zanta.name.toUpperCase() + ' IS DOWN!', '#ffd166', 4);
    for (let i = 0; i < 12; i++) g.gems.push({ x: e.x + rand(-30, 30), y: e.y + rand(-30, 30), xp: 5 });
    return;
  }
  if (e.state !== 'active') return;
  const def = CONFIG.zombies.types[e.type];
  e.flash = 0.1; puff(g, e.x, e.y, '#c8f2a0', 3, 70, 0.3); if (byPlayer) sfx(g, 'hit');
  if ((g.J || 0) > 0.05) confetti(g, e.x, e.y, 2 + Math.floor(g.J * 12), 150 + g.J * 150, 0.4 + g.J * 0.4);
  if (def.sapper || def.demon) {                    // can't be stunned: darts don't stop them
    if (g.t - (e.tauntAt || -9) > 2.5) { e.tauntAt = g.t; say(g, e.x, e.y - e.r - 14, pick(CONFIG.chatter[def.sapper ? 'sapper' : 'demon']), def.demon ? '#d98aff' : '#e6d6a8'); }
    return;
  }
  if (def.immortal) { stunEnemy(e, def.stunSec, def.stunSec); return; }   // tanks can only be stunned
  e.hp -= dmg;
  if (e.hp > 0) return;
  if (e.elite) { reward(g, e, byPlayer); eliteDown(g, e); }
  else if (e.conga) { reward(g, e, byPlayer); e.dead = true; confetti(g, e.x, e.y, 8, 160, 0.5, undefined, 0, ['#ff8cf0', '#ffd166', '#7bf0a0']); }
  else if (def.plants) plantBoomer(g, e, byPlayer);
  else { reward(g, e, byPlayer); goOut(g, e); if (byPlayer) sfx(g, 'out'); grumble(g, e); }
}
// tagged-out zombies complain about it (some of the time, and not all at once)
function grumble(g, z) {
  const C = CONFIG.chatter;
  if (!C.hit || g.t - (g.grumbleAt || -9) < 0.45 || Math.random() > (C.hitChance || 0.4)) return;
  if (g.phase === 1 && (z.x - g.p.x) ** 2 + (z.y - g.p.y) ** 2 > 700 * 700) return;
  g.grumbleAt = g.t;
  say(g, z.x, z.y - z.r - 12, pick(C.hit), '#c9d6c0');
}
// fill in {n} with a human's name
function nameLine(line, n) { return line.split('{n}').join(n || 'them'); }

function stunEnemy(e, sec, bossSec) {
  if (e.zanta) { if (CONFIG.zanta.stunnedBySocks) e.stun = Math.max(e.stun, bossSec); return; }
  if (e.big) { if (e.air || e.boss === 'bfz' || (e.stunImm || 0) > 0) return; e.stun = Math.max(e.stun, bossSec * 0.7); e.stunImm = e.stun + 2; return; }
  if (e.state !== 'active' || !e.type) return;      // (ZTDM humans are tagged, not stunned)
  const def = CONFIG.zombies.types[e.type];
  if (def.sapper || def.demon) return;
  if (def.immortal) { if (e.stun <= 0 && e.stunImmune <= 0) e.stun = def.stunSec; return; }
  e.stun = Math.max(e.stun, sec);
}

// Classic's own rules (CONFIG.classic), or null: a run stage, ZTDM and the campaign keep theirs
const classicRules = (g) => (CONFIG.classic && CONFIG.classic.on && !g.story && !g.zdtm && !g.invite && !(g.stage && g.stage.id === 'campus') ? CONFIG.classic : null);
function classicHorde(g) {
  const K = classicRules(g), n = CONFIG.zombies.count; if (!K) return n;
  const shop = 1 + K.workshop.horde * (g.run.shop || 0), H = K.horde, E = K.finale, up = (a, b) => clamp((g.t - a) / (b - a), 0, 1);
  return Math.round(n * shop * (1 + (H.mult - 1) * up(H.fromSec, H.toSec) + (E.mult - H.mult) * up(E.atSec, E.atSec + E.growSec)));
}
// V26: how many zombies a campaign stage keeps on the map; stage 2 starts smaller and builds up
const hordeSize = (S, t) => (S.ramp ? Math.round(S.ramp.from + (S.zcount - S.ramp.from) * clamp(t / S.ramp.sec, 0, 1)) : S.zcount);
function updateZombies(g, dt) {
  const Z = CONFIG.zombies, p = g.p, scale = zombieSpeedScale(g), bdef = Z.types.boomer;
  // keep the population at the fixed count
  let alive = 0; for (const z of g.zombies) if (!z.dead && !z.debug) alive++;
  g.spawnT -= dt;
  const want = g.sandbox ? 0 : (g.zdtm ? 2 : g.story ? hordeSize(g.story, g.t) : classicHorde(g)) + g.converts;   // dev sandbox: no horde   // converted humans join the horde permanently
  if (alive < want && g.spawnT <= 0) { if (g.t > 5 && classicRules(g)) spawnZombie(g, 900, 1700); else spawnZombie(g); g.spawnT = 0.12; }   // Classic: reinforcements come from off screen
  else if (alive > want) {
    let victim = null, vs = -1;
    for (const z of g.zombies) {
      if (z.dead || z.debug || z.turned || z.state === 'planted' || z.state === 'circling' || CONFIG.zombies.types[z.type].immortal) continue;
      const sc = (z.state === 'out' ? 1e9 : 0) + (z.x - p.x) ** 2 + (z.y - p.y) ** 2;
      if (sc > vs) { vs = sc; victim = z; }
    }
    if (victim) victim.dead = true;
  }

  g.navBudget = 4;                                    // at most 4 flow-field rebuilds per frame
  if (g.fields.size > 14 || Math.floor(g.t) % 4 === 0) for (const [k, f] of g.fields) if (g.t - f.used > 3) g.fields.delete(k);
  updateTactics(g, dt);
  const planted = [];
  for (const z of g.zombies) if (!z.dead && z.state === 'planted') planted.push(z);

  for (const z of g.zombies) {
    if (z.dead) continue;
    z.flash = Math.max(0, z.flash - dt); z.wiggle += dt * 9;
    const def = Z.types[z.type];

    if (z.state === 'planted') {                      // boomer: stays put swinging its staff
      z.plantT -= dt; z.swing += dt * 7; z.face = z.swing; z.boomT -= dt;   // (V21: the whole body spins)
      if (z.boomT <= 0) { z.boomT = rand(1.5, 2.5); say(g, z.x, z.y - 36, 'BOOM!', '#ff9a3c'); }
      if (z.plantT <= 0) { goOut(g, z); z.outT = bdef.restSec || 30; z.rest = true; say(g, z.x, z.y - 36, '*tired boomer noises*', '#ff9a3c'); }   // done booming: wanders off, gone for 30 s
      continue;
    }
    if (z.state === 'circling') {                     // respawning around a boomer
      const b = z.boomer;
      if (!b || b.dead || b.state !== 'planted') { z.state = 'out'; z.outT = 0.5; z.ox = Math.cos(z.orbA); z.oy = Math.sin(z.orbA); continue; }
      const w = Math.PI / bdef.circleSec; z.orbA += dt * w; z.circleT -= dt;   // V21: half a lap, like a spacecraft round a planet
      const tx = b.x + Math.cos(z.orbA) * bdef.ringR, ty = b.y + Math.sin(z.orbA) * bdef.ringR, k = Math.min(1, dt * 8);
      z.x += (tx - z.x) * k; z.y += (ty - z.y) * k; z.face = z.orbA + 1.57;
      if (z.circleT <= 0) { const a = z.orbA + 1.57; becomeActive(g, z); z.face = a; z.ox = Math.cos(a); z.oy = Math.sin(a); z.slingT = bdef.slingSec; say(g, z.x, z.y - 20, 'Back in!', '#ffb36b'); }
      continue;
    }
    if (z.state === 'out') {                          // bandana off, walking away (or hurrying to a boomer)
      z.outT -= dt;
      if (z.rest && z.outT < (bdef.restSec || 30) - 4) z.gone = true;   // a spent boomer leaves the map for a while
      const sp = z.speed * scale * 0.8;
      let b = null;
      if (bdef) { let bd = bdef.range * bdef.range; for (const pb of planted) { const d2 = (pb.x - z.x) ** 2 + (pb.y - z.y) ** 2; if (d2 < bd) { bd = d2; b = pb; } } }
      let vx, vy;
      if (b) {
        const dx = b.x - z.x, dy = b.y - z.y, d = Math.hypot(dx, dy) || 1;
        if (d < bdef.ringR + 25) { z.state = 'circling'; z.boomer = b; z.circleT = bdef.circleSec; z.orbA = Math.atan2(z.y - b.y, z.x - b.x); continue; }
        vx = dx / d * sp * 1.6; vy = dy / d * sp * 1.6;
      } else {
        if (z.outT <= 0) {                           // ready to respawn, but only out of sight and far enough away
          z.seenT = (z.seenT || 0) - dt;
          if (z.seenT <= 0) { z.seenT = 0.2; z.hidden = backInOk(g, z); }
          if (z.hidden) { becomeActive(g, z); continue; }
        }
        // turn away from obstacles / arena edges instead of pushing into them
        const ax = z.x + z.ox * (z.r + 20), ay = z.y + z.oy * (z.r + 20), A = CONFIG.arena;
        if (pointBlocked(g, ax, ay) || ax < 10 || ay < 10 || ax > A.width - 10 || ay > A.height - 10) {
          if (!z.side) z.side = Math.random() < 0.5 ? 1 : -1;
          const na = Math.atan2(z.oy, z.ox) + z.side * 0.9; z.ox = Math.cos(na); z.oy = Math.sin(na);
        }
        vx = z.ox * sp; vy = z.oy * sp;
      }
      z.x += vx * dt; z.y += vy * dt; z.face = Math.atan2(vy, vx);
      continue;
    }

    // ---- active ----
    if (z.frozen > 0) z.frozen -= dt;
    if (z.conga) { if (z.stun > 0) z.stun -= dt; else updateConga(g, z, dt); continue; }
    if (z.stun > 0) {
      z.stun -= dt;
      if (z.stun <= 0 && def.immortal) { z.stunImmune = def.stunImmuneSec; if (def.swipeSec) z.swipeT = def.swipeSec;
        if (def.shout && (z.x - p.x) ** 2 + (z.y - p.y) ** 2 < 900 * 900) say(g, z.x, z.y - z.r - 14, def.shout, '#ff5a5a'); }   // a tank ALWAYS gets one step and a swipe
      continue;
    }
    if (z.stunImmune > 0) z.stunImmune -= dt;
    if (z.slingT > 0) {                                // flung out of the Boomer's orbit
      z.slingT -= dt; z.x += z.ox * z.speed * bdef.slingMult * dt; z.y += z.oy * z.speed * bdef.slingMult * dt; continue;
    }
    if (z.gagT > 0) {                                  // the Survivor's fart: gagging, walking away
      z.gagT -= dt; const a = Math.atan2(z.y - p.y, z.x - p.x) + Math.sin(z.wiggle * 0.3) * 0.3;
      z.face = a; z.x += Math.cos(a) * z.speed * 0.7 * dt; z.y += Math.sin(a) * z.speed * 0.7 * dt;
      continue;
    }
    if (z.swipeT > 0) {
      z.swipeT -= dt; z.reach = (def.reach || 0) + def.swipeReach;
      const pr = nearestPrey(g, z.x, z.y, 400);
      if (pr) { const a = Math.atan2(pr.y - z.y, pr.x - z.x); z.face = a; z.x += Math.cos(a) * z.speed * (def.lungeMult || 1.8) * dt; z.y += Math.sin(a) * z.speed * (def.lungeMult || 1.8) * dt; }
      if (z.swipeT <= 0) z.reach = def.reach || 0;
      continue;
    }
    const prey = nearestPrey(g, z.x, z.y, z.hunter ? 1e6 : Z.aggroRange);
    const tx = prey ? prey.x : null, ty = prey ? prey.y : null;
    let vx = 0, vy = 0, want = z.face, handled = false;
    const TT = Z.tactics, FF = g.formation;
    if (z.col && FF && !def.immortal) {
      handled = true;
      if (FF.state === 'form') {
        const d = Math.hypot(z.col.x - z.x, z.col.y - z.y);
        if (d > 10) { const sd = steerDir(g, z, z.col); vx = sd.x * z.speed * scale * 1.2; vy = sd.y * z.speed * scale * 1.2; want = Math.atan2(sd.y, sd.x); }
        else want = Math.atan2(FF.ty - z.y, FF.tx - z.x);
      } else {
        const sd = steerDir(g, z, prey || FF.target), m = z.speed * scale * TT.rushSpeedMult;
        vx = sd.x * m; vy = sd.y * m; want = Math.atan2(sd.y, sd.x);
      }
    } else if (z.escort && !def.immortal) {
      const tk = z.escort, tp = nearestPrey(g, tk.x, tk.y, 1400);
      if (!tp || Math.hypot(tk.x - tp.x, tk.y - tp.y) < TT.breakDist) z.escort = null;   // close enough: break cover and charge
      else {
        const dd = Math.hypot(tk.x - tp.x, tk.y - tp.y) || 1, ux = (tk.x - tp.x) / dd, uy = (tk.y - tp.y) / dd, row = Math.floor(z.escIdx / 3), lat = ((z.escIdx % 3) - 1) * z.r * 2.1;
        z.slot.x = tk.x + ux * (tk.r + z.r + 6 + row * z.r * 2.2) - uy * lat; z.slot.y = tk.y + uy * (tk.r + z.r + 6 + row * z.r * 2.2) + ux * lat;
        const sx = z.slot.x - z.x, sy = z.slot.y - z.y, d = Math.hypot(sx, sy);
        if (segClear(g, z.x, z.y, z.slot.x, z.slot.y, z.r)) {
          handled = true;
          const sp = Math.min(z.speed * scale * 1.25, d * 6 + tk.speed * scale);
          if (d > 3) { vx = sx / d * sp; vy = sy / d * sp; }
          want = Math.atan2(tp.y - z.y, tp.x - z.x);
        }
      }
    }
    if (!handled && def.spit && prey && g.phase === 1) {                       // spitter: hold at range and lob dodgeballs
      const SP = def.spit, dd = Math.hypot(prey.x - z.x, prey.y - z.y);
      if (dd <= SP.range && dd >= SP.minRange && segClear(g, z.x, z.y, prey.x, prey.y, 7)) {
        handled = true; want = Math.atan2(prey.y - z.y, prey.x - z.x);
        z.spitCd -= dt;
        if (z.spitCd <= 0 && z.wind <= 0) { z.wind = 0.6; if ((z.x - p.x) ** 2 + (z.y - p.y) ** 2 < 600 * 600) sfx(g, 'spit'); say(g, z.x, z.y - z.r - 14, 'DODGEBALL!', '#ffb36b'); }
        if (z.wind > 0) {
          z.wind -= dt;
          if (z.wind <= 0) {
            const a = Math.atan2(prey.y - z.y, prey.x - z.x);
            g.balls.push({ x: z.x, y: z.y, vx: Math.cos(a) * SP.ballSpeed, vy: Math.sin(a) * SP.ballSpeed, life: 2.2, spin: 0, dist: Math.hypot(prey.x - z.x, prey.y - z.y) });
            z.spitCd = SP.cooldownSec * rand(0.8, 1.2);
          }
        }
      }
    }
    if (!handled && (def.sapper || def.demon || def.jack)) {
      const m = def.sapper ? sapperBrain(g, z, def, dt, scale) : def.demon ? demonBrain(g, z, def, dt, scale) : jackBrain(g, z, def, dt, scale);
      if (!m) continue;                                   // (a sapper that just finished walks off)
      handled = true; vx = m.vx; vy = m.vy; want = m.want;
    }
    if (handled) { /* movement chosen by tactics / spitter / special above */ }
    else { const m = zombieBrain(g, z, def, dt, scale); vx = m.vx; vy = m.vy; want = m.want; if (def.plants && prey && (prey.x - z.x) ** 2 + (prey.y - z.y) ** 2 < bdef.keepOff ** 2) vx = vy = 0; }   // the Boomer cannot tag: it marches up and waits to be shot
    if (def.shield) { const turn = def.turnRate * dt; z.face += clamp(angDiff(want, z.face), -turn, turn); }
    else z.face = want;
    if (z.slowT > 0) { z.slowT -= dt; vx *= 0.5; vy *= 0.5; }
    if (g.zones.length) [vx, vy] = groundMove(g, z, vx, vy, dt);
    z.x += vx * dt; z.y += vy * dt;
  }
  // separation so the horde doesn't collapse into one dot
  // V17: worked out on plain number arrays, then written back (same result, much cheaper with a big horde)
  const L = []; for (const z of g.zombies) if (!z.dead && z.state !== 'out' && z.state !== 'circling') L.push(z);
  const n = L.length, X = new Float64Array(n), Y = new Float64Array(n), R = new Float64Array(n), PL = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const z = L[i]; X[i] = z.x; Y[i] = z.y; R[i] = z.r; PL[i] = z.state === 'planted' ? 1 : 0; }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const dx = X[j] - X[i], dy = Y[j] - Y[i], min = (R[i] + R[j]) * 0.9;
    if (dx > min || dx < -min || dy > min || dy < -min) continue;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 === 0) continue;
    const d = Math.sqrt(d2), push = (min - d) * 0.5 / d;
    if (PL[i]) { X[j] += dx * push * 2; Y[j] += dy * push * 2; }
    else if (PL[j]) { X[i] -= dx * push * 2; Y[i] -= dy * push * 2; }
    else { X[i] -= dx * push; Y[i] -= dy * push; X[j] += dx * push; Y[j] += dy * push; }
  }
  for (let i = 0; i < n; i++) { L[i].x = X[i]; L[i].y = Y[i]; }
  for (const z of g.zombies) if (!z.dead) resolve(g, z);
}

function spawnZanta(g) {
  const Zc = CONFIG.zanta;
  g.zantaSpawned = true; sfx(g, 'zanta');
  const A = CONFIG.arena, p = g.p;
  // start in the corner farthest from the player
  const cx = p.x < A.width / 2 ? A.width - 160 : 160, cy = p.y < A.height / 2 ? A.height - 160 : 160;
  const pos = freeSpot(g, cx, cy, 0, 120, Zc.radius);
  g.zanta = { zanta: true, big: true, stunImm: 0, name: CONFIG.zanta.name, x: pos.x, y: pos.y, r: Zc.radius, hp: Zc.hp, maxHp: Zc.hp, speed: Zc.speed, stun: 0, flash: 0, wa: 0, wt: 1, idle: false };
  if (g.story) bossTier(g.zanta, 'zanta', g.story.idx - 1); else if (classicRules(g)) { bossTier(g.zanta, 'zanta', CONFIG.classic.zantaTier); g.zanta.name = CONFIG.zanta.name; }
  banner(g, CONFIG.words.zantaIn, '#ff4d4d', 4); introduce(g, 'zanta');
  return g.zanta;
}
function updateZanta(g, dt) {
  const Zc = CONFIG.zanta;
  if (!g.zantaSpawned && !g.story && !g.zdtm && g.t >= CONFIG.run.zantaSpawnSec) spawnZanta(g);
  const z = g.zanta; if (!z) return;
  z.flash = Math.max(0, z.flash - dt); bossWard(g, z, dt);
  if (z.stun > 0) { z.stun -= dt; return; }
  if (Zc.taunt && (z.sayT = (z.sayT === undefined ? 1.2 : z.sayT) - dt) <= 0) {   // The Dean has things to say
    z.sayT = rand(Zc.sayEvery[0], Zc.sayEvery[1]);
    if (Math.hypot(z.x - g.p.x, z.y - g.p.y) < 750) say(g, z.x, z.y - z.r * 2.4 - 26, pick(Zc.taunt), '#ff6b6b');
  }
  const prey = nearestPrey(g, z.x, z.y, 1e5);
  const tx = prey ? prey.x : null, ty = prey ? prey.y : null;
  let vx = 0, vy = 0;
  if (prey) {
    const sd = steerDir(g, z, prey);
    vx = sd.x * z.speed; vy = sd.y * z.speed;
  } else {
    z.wt -= dt;
    if (z.wt <= 0) { z.wa = rand(0, 6.28); z.wt = rand(1.5, 3.5); }
    vx = Math.cos(z.wa) * z.speed * 0.4; vy = Math.sin(z.wa) * z.speed * 0.4;
  }
  z.x += vx * dt; z.y += vy * dt;
  resolve(g, z);
}

// ----------------------------------------------------------- power-ups ----
function applyPowerup(g, kind) {
  const p = g.p, PU = CONFIG.powerups;
  if (kind === 'special') { grantSpecial(g); return; }
  if (kind === 'ammo') {                              // hardcore resupply box
    const R = CONFIG.ammo.resupply, d = addAmmo(g, 'darts', R.darts), b = g.gotBalls ? addAmmo(g, 'balls', R.balls) : 0;
    say(g, p.x, p.y - 20, d || b ? 'RESUPPLY! +' + d + ' darts' + (b ? ' +' + b + ' balls' : '') : 'Pockets full!', '#9bd1ff'); sfx(g, 'pickup');
    return;
  }
  if (kind === 'antidote' || kind === 'armor') {
    if (tagsLeft(g) >= CONFIG.player.maxTags || p[kind]) { kind = 'shield'; }
    else { p[kind] = true; say(g, p.x, p.y - 20, kind === 'antidote' ? 'Antidote! +1 tag' : 'Body armor! +1 tag', '#7bdcb5'); return; }
  }
  p.eff[kind] = Math.max(p.eff[kind], PU[kind].sec);
  const label = { speed: 'Speed boost!', rapid: 'Rapid fire!', shield: 'Shield!', cloak: 'Cloaked! Fire manually to reveal' }[kind];
  say(g, p.x, p.y - 20, label, kind === 'cloak' ? '#4dd2ff' : '#ffd166');
}

function spawnPresent(g, x, y, kind) {
  if (g.presents.length >= CONFIG.presents.maxOnMap + (kind ? 2 : 0)) return;
  const W = Object.assign({}, CONFIG.presents.weights), K = classicRules(g); if (K) W.antidote = W.armor = K.layers.weight;
  if (tagsLeft(g) >= CONFIG.player.maxTags) { delete W.antidote; delete W.armor; }
  if (g.ammoLim && !isNinja(g)) W.ammo = CONFIG.ammo.presentWeight;          // hardcore: gift boxes can be dart resupplies
  g.presents.push({ x, y, kind: kind || pickWeighted(W), life: CONFIG.presents.lifetimeSec, bob: rand(0, 6) });
}

function updatePresents(g, dt) {
  const P = CONFIG.presents, p = g.p;
  g.presentT -= dt;
  if (g.presentT <= 0) {
    g.presentT = rand(P.spawnEverySec[0], P.spawnEverySec[1]);
    const pos = freeSpot(g, p.x, p.y, 250, 1100, 14);
    spawnPresent(g, pos.x, pos.y);
  }
  if (g.phase === 1 && !g.presents.some((q) => q.kind === 'special') && (g.spDropT -= dt) <= 0) {   // gold star gift: special move
    g.spDropT = rand(CONFIG.specials.everySec[0], CONFIG.specials.everySec[1]);
    const pos = freeSpot(g, p.x, p.y, 220, 520, 14);
    g.presents.push({ x: pos.x, y: pos.y, kind: 'special', life: CONFIG.specials.lifeSec, bob: 0 });
    banner(g, CONFIG.words.star + (g.special ? ' - level up your special!' : ' - grab it for a SPECIAL MOVE!'), '#ffd166', 3);
    if (!g.special) introduce(g, 'special');
  }
  for (let i = g.presents.length - 1; i >= 0; i--) {
    const pr = g.presents[i];
    pr.life -= dt; pr.bob += dt * 3;
    if (pr.life <= 0) { g.presents.splice(i, 1); continue; }
    if (g.mode === 'playing' && (pr.x - p.x) ** 2 + (pr.y - p.y) ** 2 < (p.r + 16) ** 2) { applyPowerup(g, pr.kind); g.presents.splice(i, 1); }
  }
}

// ------------------------------------------------------------- weapons ----
function shoot(g, tx, ty) {
  const p = g.p, b = CONFIG.blasters[p.blaster];
  const base = Math.atan2(ty - p.y, tx - p.x);
  const bc = p.bcar || 0, acc = 1 - 0.22 * bc, rng = 1 + 0.18 * bc;   // Super BCAR: tighter and further
  if (p.dtap && b.id !== 'jolt' && !p.tapping) { p.tapQ = { x: tx, y: ty }; p.tapT = Math.min(0.07, 0.5 * b.cooldown * (p.eff.rapid > 0 ? CONFIG.powerups.rapid.mult : 1) / g.mods.fire); }   // Double Tap: a second shot right behind
  const shots = g.ammoLim ? Math.min(b.count, Math.max(1, Math.floor(p.ammo))) : b.count;      // V25: hardcore: the last single ball does not become two
  for (let i = 0; i < shots; i++) {
    const a = base + (i - (shots - 1) / 2) * b.spread * acc + rand(-b.jitter, b.jitter) * acc;
    g.bullets.push({ x: p.x, y: p.y, vx: Math.cos(a) * b.speed, vy: Math.sin(a) * b.speed,
      life: b.range * g.mods.range * rng / b.speed, dmg: b.damage * g.mods.dmg, pierce: b.pierce, owner: 'p', hit: [], color: b.color, ball: !!b.ball, long: b.id === 'moab' || undefined, mine: true, team: g.zdtm ? p.team : undefined });
  }
  const rapid = p.eff.rapid > 0 ? CONFIG.powerups.rapid.mult : 1;
  p.fireT += b.cooldown * rapid / g.mods.fire;   // accumulates, so very fast blasters (MOAB) can fire several times per frame
  p.aim = base; p.aimT = 0.7; p.kick = 1;
  puff(g, p.x + Math.cos(base) * 16, p.y + Math.sin(base) * 16, b.ball ? '#fff3a0' : '#ffd37a', 3, 70, 0.14);
  sfx(g, b.ball ? 'ball' : 'dart');
  if (g.t - (g.noiseAt || -9) > 0.35) { g.noiseAt = g.t; emitNoise(g, p.x, p.y, b.loud ? 700 : 460); }
  const J = g.J || 0;
  if (J > 0.05 && Math.random() < 0.25 + J) confetti(g, p.x + Math.cos(base) * 18, p.y + Math.sin(base) * 18, 1 + Math.floor(J * 7), 120 + J * 260, 0.3 + J * 0.5, base, 0.5 + J * 0.6);
  if (J > 0.6) shake(g, (J - 0.5) * 4);
  p.ammo = Math.max(0, p.ammo - b.count);
  if (p.ammo <= 0) {                                 // empty: reload (hardcore: only if you have darts left)
    if (!g.ammoLim || p[poolOf(b)] > 0) { p.reloadTotal = Math.max(0.05, b.reload * rapid * g.mods.reload); p.reloadT = p.reloadTotal; sfx(g, 'reload'); }
    else outOfDarts(g);
  }
  if (b.jam && Math.random() < b.jam * b.count * CONFIG.player.jamScale * g.mods.jam * (typeof Weather !== 'undefined' ? Weather.jam(g) : 1)) {                              // jam!
    p.jamT = p.jamTotal = CONFIG.player.jamFixSec; p.reloadT = 0;
    sfx(g, 'jam'); say(g, p.x, p.y - 34, 'Dart jam!', '#ff6b6b'); say(g, p.x, p.y - 56, 'Aww jam it!', '#ffb36b');
  }
}

function pointSegDist(px, py, ax, ay, bx, by) {
  const abx = bx - ax, aby = by - ay, l2 = abx * abx + aby * aby;
  const t = l2 ? clamp(((px - ax) * abx + (py - ay) * aby) / l2, 0, 1) : 0;
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

function updateWeapons(g, dt, inp) {
  const p = g.p, S = CONFIG.sock, C = CONFIG.cane;
  p.fireT = Math.max(p.fireT - dt, -0.06); p.kick = Math.max(0, p.kick - dt * 7); p.aimT -= dt;
  if (p.tapQ && (p.tapT -= dt) <= 0) {               // Double Tap: the burst's second dart (doesn't slow your fire rate)
    const q = p.tapQ, ft = p.fireT; p.tapQ = null;
    if (p.ammo > 0 && p.reloadT <= 0 && p.jamT <= 0 && !(p.stunT > 0)) { const e = nearestEnemy(g, p.x, p.y, 99999); p.tapping = true; shoot(g, e && !CONFIG.blasters[p.blaster].manual ? e.x : q.x, e && !CONFIG.blasters[p.blaster].manual ? e.y : q.y); p.tapping = false; p.fireT = ft; }
  }
  const cloaked = p.eff.cloak > 0;
  if (!CONFIG.blasters[p.blaster].oneMag) p.prevBl = p.blaster;
  else if (p.ammo <= 0) {                            // V21: the MOAB is one magazine, then it is back to the blaster you had
    p.blaster = p.prevBl === undefined ? p.blaster - 1 : p.prevBl; p.reloadT = 0; p.jamT = 0; p.fireT = 0.3; p.tapQ = null; const old = CONFIG.blasters[p.blaster];
    p.ammo = 0; if (g.ammoLim) loadFromPool(g, magOf(g, old)); else p.ammo = magOf(g, old);
    banner(g, 'MOAB EMPTY!  Back to the ' + old.name, '#ffd166', 2); sfx(g, 'reload');
  }
  const b = CONFIG.blasters[p.blaster];
  if (p.jamT > 0) {                                  // clearing a jam, then the blaster has to reload
    p.jamT -= dt;
    if (p.jamT <= 0 && b.oneMag) { p.jamT = 0; say(g, p.x, p.y - 34, 'Cleared!', '#9be37b'); }
    else if (p.jamT <= 0) { p.jamT = 0; p.reloadTotal = Math.max(0.05, b.reload * g.mods.reload * (p.eff.rapid > 0 ? CONFIG.powerups.rapid.mult : 1)); p.reloadT = p.reloadTotal; say(g, p.x, p.y - 34, 'Cleared!', '#9be37b'); }
  }
  if (p.reloadT > 0) { p.reloadT -= dt; if (p.reloadT <= 0) { p.reloadT = 0; if (g.ammoLim) loadFromPool(g, magOf(g, b)); else p.ammo = magOf(g, b); } }   // reloading: cannot fire
  if (inp.reload && b.id !== 'jolt' && !b.oneMag && p.reloadT <= 0 && p.jamT <= 0 && p.stunT <= 0 && p.ammo < magOf(g, b) && (!g.ammoLim || p[poolOf(b)] > 0)) {
    p.reloadTotal = Math.max(0.05, b.reload * g.mods.reload * (p.eff.rapid > 0 ? CONFIG.powerups.rapid.mult : 1)); p.reloadT = p.reloadTotal;   // manual reload (R / RELOAD)
    sfx(g, 'reload'); say(g, p.x, p.y - 34, 'Reloading!', '#ffd166');
  }
  if (g.ammoLim && p.ammo <= 0 && p.reloadT <= 0 && p.jamT <= 0 && p[poolOf(b)] > 0) {   // picked darts back up: reload
    p.reloadTotal = Math.max(0.05, b.reload * g.mods.reload); p.reloadT = p.reloadTotal; sfx(g, 'reload');
  }

  if (p.dualT > 0) {                                 // OFD: two high-rate blasters, unlimited ammo
    p.dualT -= dt; p.dualFire -= dt;
    while (p.dualFire <= 0) {
      p.dualFire += 0.055;
      const e = nearestEnemy(g, p.x, p.y, 520), side = (p.dualSide = -(p.dualSide || 1));
      const a = e ? Math.atan2(e.y - p.y, e.x - p.x) : Math.atan2(p.dy, p.dx), ox = -Math.sin(a) * 7 * side, oy = Math.cos(a) * 7 * side;
      const sp = 640, aa = a + rand(-0.09, 0.09);
      g.bullets.push({ x: p.x + ox, y: p.y + oy, vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, life: 500 / sp, dmg: 1.5 * g.mods.dmg, pierce: 0, owner: 'p', hit: [], color: '#ff7a1a', team: g.zdtm ? p.team : undefined });
      p.aim = a; p.aimT = 0.4; p.kick = 1;
    }
    if (Math.random() < dt * 20) sfx(g, 'dart');
  }
  if (isNinja(g)) { updateNinja(g, dt, inp); return; }   // the Sock Ninja: socks only, no blasters
  // Fire: manual (always allowed; reveals a cloaked player) or automatic at the nearest enemy.
  if (b.manual && inp.aim) { p.aim = Math.atan2(inp.aim.y - p.y, inp.aim.x - p.x); p.aimT = 0.4; }   // big guns follow the cursor
  for (let shots = 0; shots < 6 && p.stunT <= 0 && p.fireT <= 0 && p.reloadT <= 0 && p.jamT <= 0 && p.ammo > 0; shots++) {
    if (inp.firing) {
      let tx, ty;
      if (inp.aim && (b.manual || inp.aimDown)) { tx = inp.aim.x; ty = inp.aim.y; }
      else if (b.manual) {                            // no cursor (touch): FIRE shoots at the nearest one in range, else straight ahead
        const e = nearestEnemy(g, p.x, p.y, b.range * g.mods.range); tx = e ? e.x : p.x + p.dx * 100; ty = e ? e.y : p.y + p.dy * 100;
      }
      else {
        const e = nearestEnemy(g, p.x, p.y, 99999);
        if (e) { tx = e.x; ty = e.y; } else { tx = p.x + p.dx * 100; ty = p.y + p.dy * 100; }
      }
      shoot(g, tx, ty);
      if (cloaked) { p.eff.cloak = 0; say(g, p.x, p.y - 20, 'Revealed!', '#ff8888'); }
    } else if (!cloaked && !b.manual) {
      const e = nearestEnemy(g, p.x, p.y, b.range * g.mods.range);
      if (!e) break;
      shoot(g, e.x, e.y);
    } else break;
  }
  if (p.stunT > 0) return;
  if (cloaked) { if (inp.sock && p.socks > 0) { p.eff.cloak = 0; say(g, p.x, p.y - 20, 'Revealed!', '#ff8888'); } else return; }   // auto weapons are off while cloaked; a sock breaks it

  // socks are precious: thrown only when you press SOCK (Q), at the nearest zombie (or straight ahead)
  if (p.sockT > 0) p.sockT -= dt;
  if (inp.sock && p.sockT <= 0 && p.stunT <= 0) {
    if (p.socks > 0) {
      throwSock(g, nearestEnemy(g, p.x, p.y, S.range)); p.sockT = 0.35;
    } else { say(g, p.x, p.y - 30, 'No socks! Pick them up', '#ffd166'); p.sockT = 0.6; }
  }
  if (p.caneLvl > 0) {
    const evo = g.evo && g.evo.cane, nC = evo ? 4 : 2;
    p.caneA += C.spinSpeed * dt * (evo ? 1.8 : 1);
    const len = C.length + C.lengthPerLevel * (p.caneLvl - 1), dmg = (C.damage + C.damagePerLevel * (p.caneLvl - 1)) * g.mods.dmg * (evo ? 1.5 : 1);
    for (const e of enemies(g)) {
      if (!isTarget(e) || (e.caneT || 0) > g.t) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > len + e.r + 8) continue;
      for (let k = 0; k < nC; k++) {
        const a = p.caneA + k * 6.2832 / nC;
        if (pointSegDist(e.x, e.y, p.x, p.y, p.x + Math.cos(a) * len, p.y + Math.sin(a) * len) < e.r + 7) {
          e.caneT = g.t + C.hitCooldown;
          if (shieldBlocks(e, p.x, p.y)) { say(g, e.x, e.y - e.r - 8, 'CLANG', '#cfd8e3'); break; }
          damageEnemy(g, e, dmg, true);
          if (!e.big && d > 0 && !CONFIG.zombies.types[e.type].immortal) { e.x += (e.x - p.x) / d * C.knockback; e.y += (e.y - p.y) / d * C.knockback; }
          break;
        }
      }
    }
  }
}

// Throw one of your socks (bonus Sock Bundle socks go first and don't come back). Butter for DDW.
function throwSock(g, e) {
  const p = g.p, fa = Math.atan2(p.dy || 0, p.dx || 1);
  let tx = e ? e.x : p.x + Math.cos(fa) * 200, ty = e ? e.y : p.y + Math.sin(fa) * 200;
  // zombies close around you: the sock lands right in among them, not out at the farthest target
  let cx = 0, cy = 0, n = 0;
  for (const z of g.zombies) if (isThreat(z) && (z.x - p.x) ** 2 + (z.y - p.y) ** 2 < 170 * 170) { cx += z.x; cy += z.y; n++; }
  if (n >= 2) { cx /= n; cy /= n; const d = Math.hypot(cx - p.x, cy - p.y) || 1, k = Math.min(d, 70) / d; tx = p.x + (cx - p.x) * k; ty = p.y + (cy - p.y) * k; }
  const bonus = p.bonusSocks > 0; if (bonus) p.bonusSocks--; else p.socks--;
  const sk = g.sk || {};
  g.grenades.push({ x: p.x, y: p.y, tx, ty, life: 1.6, mine: !bonus, butter: !!(g.char && g.char.butter), bounce: sk.bounce ? 1 : 0, back: !!sk.back, team: g.zdtm ? p.team : undefined });
  sfx(g, 'sock'); buzz(g, 15);
}
// The Sock Ninja: no blaster. Throws socks by himself at the nearest zombie in range.
function updateNinja(g, dt, inp) {
  const p = g.p, S = CONFIG.sock, sk = g.sk || {};
  if (p.stunT > 0) return;
  if (p.eff.cloak > 0) { if (inp.sock && p.socks > 0) { p.eff.cloak = 0; say(g, p.x, p.y - 20, 'Revealed!', '#ff8888'); } else return; }
  p.sockT -= dt;
  const rate = 0.6 * Math.pow(0.82, sk.throw || 0) * (p.eff.rapid > 0 ? 0.5 : 1);
  const e = nearestEnemy(g, p.x, p.y, S.range * (1 + 0.1 * (sk.radius || 0)));
  if (inp.sock) p.sockBuf = 0.35; else p.sockBuf = Math.max(0, (p.sockBuf || 0) - dt);   // V21: he throws when you say so (a press just before he is ready still counts)
  if (p.sockT <= 0 && (p.socks > 0 || p.bonusSocks > 0) && p.sockBuf > 0) {
    p.sockBuf = 0; throwSock(g, e); p.sockT = rate; p.aim = e ? Math.atan2(e.y - p.y, e.x - p.x) : p.aim; p.aimT = 0.4;
  } else if (inp.sock && p.socks <= 0 && !(p.bonusSocks > 0) && p.sockT <= 0) { say(g, p.x, p.y - 30, 'Out of socks! Go get them', '#ffd166'); p.sockT = 0.6; }
}

function updateGrenades(g, dt) {
  const S = CONFIG.sock, p = g.p;
  if (g.butterAgain > 0 && (g.butterAgain -= dt) <= 0) {   // Paula Zean's second blast
    const pw = 1 + CONFIG.specials.powerPerLevel * ((g.spLvl || 1) - 1), n = 6;
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + 0.5 + Math.random() * 0.4; g.grenades.push({ x: p.x, y: p.y, tx: p.x + Math.cos(a) * 95, ty: p.y + Math.sin(a) * 95, life: 0.8, butter: true, big: 1.6 * Math.sqrt(pw) }); }
    say(g, p.x, p.y - 34, 'MORE BUTTER!', '#ffe680'); sfx(g, 'throw');
  }
  for (let i = g.grenades.length - 1; i >= 0; i--) {
    const gr = g.grenades[i];
    gr.life -= dt;
    const dx = gr.tx - gr.x, dy = gr.ty - gr.y, d = Math.hypot(dx, dy);
    const step = S.speed * dt;
    if (d > step) { gr.x += dx / d * step; gr.y += dy / d * step; }
    if (d <= step || gr.life <= 0) {
      const lvl = Math.max(1, p.sockLvl), sk = g.sk || {};
      const r = (S.radius + S.radiusPerLevel * (lvl - 1)) * (gr.mini ? 0.65 : 1) * (gr.big || 1) * (1 + 0.15 * (sk.radius || 0)), dmg = (S.damage + S.damagePerLevel * (lvl - 1)) * g.mods.dmg;
      const stunSec = S.stunSec * (1 + 0.25 * (sk.stun || 0));
      if (!gr.ally && typeof krampusSockHit === 'function') krampusSockHit(g, gr.x, gr.y, r);   // your sock bomb can make KrampuZ drop his sack
      if (g.zdtm && typeof zdtmSockBlast === 'function' && (gr.team || !gr.ally)) {   // ZTDM: socks turn the other team, stun zombies
        zdtmSockBlast(g, gr, r);
        if (gr.mine && g.sockDrops) g.sockDrops.push({ x: clamp(gr.x, 10, CONFIG.arena.width - 10), y: clamp(gr.y, 10, CONFIG.arena.height - 10), t: 0, butter: gr.butter });
        g.grenades.splice(i, 1); continue;
      }
      if (g.lamps) { hitLamps(g, gr.x, gr.y, r * 0.6); sockEvolved(g, gr); }
      g.blasts.push({ x: gr.x, y: gr.y, r, t: 0.45, max: 0.45 }); emitNoise(g, gr.x, gr.y, 520);
      let bounced = false;
      if (gr.bounce > 0) {                            // Ninja upgrade: the sock bounces on to a second zombie
        const n2 = nearestEnemy(g, gr.x + rand(-1, 1), gr.y, 260);
        if (n2 && Math.hypot(n2.x - gr.x, n2.y - gr.y) > 20) { g.grenades.push(Object.assign({}, gr, { tx: n2.x, ty: n2.y, life: 1.2, bounce: gr.bounce - 1 })); bounced = true; }
      }
      if (gr.back && gr.mine && !bounced) { if (p.socks < sockCarry(g)) { p.socks++; } }   // Sockbreaker: it flies right back to your hand
      else if (gr.mine && g.sockDrops && !bounced) {   // your sock lands where it went off: go get it
        const sp = pointBlocked(g, gr.x, gr.y) ? freeSpot(g, gr.x, gr.y, 0, 60, 8) : { x: gr.x, y: gr.y };
        g.sockDrops.push({ x: clamp(sp.x, 10, CONFIG.arena.width - 10), y: clamp(sp.y, 10, CONFIG.arena.height - 10), t: 0, butter: gr.butter });
      }
      puff(g, gr.x, gr.y, '#ffffff', 22, 260, 0.55); if (!gr.ally || Math.hypot(gr.x - p.x, gr.y - p.y) < 500) sfx(g, 'sock');
      confetti(g, gr.x, gr.y, 10 + Math.floor((g.J || 0) * 50), 300, 0.7, undefined, 0, ['#ffffff', '#c8102e', '#ffd166', '#9bd1ff']); shake(g, 3 + (g.J || 0) * 5);
      for (const e of enemies(g)) {
        if (!isTarget(e)) continue;
        if (Math.hypot(e.x - gr.x, e.y - gr.y) < r + e.r) {
          if (e.shield && !e.big) { e.shield = false; say(g, e.x, e.y - e.r - 8, 'SHIELD BUSTED!', '#ffd166'); }
          if (e.ward > 0) breakWard(g, e);
          stunEnemy(e, stunSec, S.bossStunSec); damageEnemy(g, e, dmg, !gr.ally);
        }
      }
      g.grenades.splice(i, 1);
    }
  }
  for (let i = g.blasts.length - 1; i >= 0; i--) { g.blasts[i].t -= dt; if (g.blasts[i].t <= 0) g.blasts.splice(i, 1); }
}

function updateBullets(g, dt) {
  const A = CONFIG.arena, H = CONFIG.humans, p = g.p, es = enemies(g), wx = g.wx, drift = wx && wx.gust > 0 ? CONFIG.weather.windDrift * wx.gust : 0, wdx = drift && Math.cos(wx.dir), wdy = drift && Math.sin(wx.dir);   // V20: wind carries darts off
  for (const b of g.bullets) {
    if (b.dead) continue;
    b.life -= dt;
    if (b.owner === 'p' && (g.J || 0) > 0.35 && Math.random() < g.J * 0.5) confetti(g, b.x, b.y, 1, 25, 0.4);
    const n = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) * dt / 7));   // sub-steps of <= 7px so fast darts never skip a zombie
    for (let k = 0; k < n && !b.dead; k++) {
      b.lx = b.x; b.ly = b.y;
      b.x += b.vx * dt / n; b.y += b.vy * dt / n;
      if (drift) { const m = Math.hypot(b.vx, b.vy) * drift * dt / n; b.x += wdx * m; b.y += wdy * m; }
      if (blockedAt(g, b.x, b.y)) { b.dead = true; b.cause = 'wall'; puff(g, b.lx, b.ly, '#ffffff', 3, 60, 0.3); if (typeof stageDartHit === 'function') stageDartHit(g, b.x, b.y); break; }
      if (b.owner === 'p' && g.lamps && g.lamps.length && hitLamps(g, b.x, b.y, 2)) { b.dead = true; break; }
      if (b.deflected) continue;
      if (g.zdtm && b.team) { if (typeof zdtmBulletStep === 'function') zdtmBulletStep(g, b); continue; }   // ZTDM: team darts
      if (b.owner === 'c') {                          // a possessed human's cursed dart: tags humans
        const src = b.src;
        for (const o of g.humans) {
          if (o === src || o.dead || o.state !== 'active' || (o.x - b.x) ** 2 + (o.y - b.y) ** 2 > (o.r + 4) ** 2) continue;
          b.dead = true; tagHuman(g, o, false); freePossessed(g, src); break;
        }
        if (!b.dead && g.phase === 1 && p.invuln <= 0 && (p.x - b.x) ** 2 + (p.y - b.y) ** 2 < (p.r + 4) ** 2) { b.dead = true; freePossessed(g, src); g.tagBy = 'possessed'; tagPlayer(g, false); }
        continue;
      }
      if (b.owner === 'p') {
        for (const h of g.humans) {                   // a mercy shot on a possessed squad-mate
          if (!h.possessed || h.state !== 'active' || (h.x - b.x) ** 2 + (h.y - b.y) ** 2 > (h.r + 4) ** 2) continue;
          b.dead = true; h.possessed = null; say(g, h.x, h.y - 24, pick(CONFIG.chatter.mercy), '#d98aff'); tagHuman(g, h, false); break;
        }
        if (b.dead) break;
        for (const e of es) {
          if (!isTarget(e) || b.hit.includes(e)) continue;
          if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < (e.r + 4) ** 2) {
            b.hit.push(e);
            if (shieldBlocks(e, b.x, b.y)) { deflect(g, b, e); break; }
            damageEnemy(g, e, b.dmg, true); stagger(e, b);
            if (b.pierce-- <= 0) { b.dead = true; break; }
          }
        }
      } else {
        for (const e of es) {
          if (!isTarget(e)) continue;
          if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < (e.r + 4) ** 2) {
            if (shieldBlocks(e, b.x, b.y)) { deflect(g, b, e); break; }
            damageEnemy(g, e, b.dmg, false); stagger(e, b);
            if (b.src && e.state === 'out' && Math.random() < 0.3) say(g, b.src.x, b.src.y - 22, pick(['Got one!', 'Tagged!', 'Bandana off!', 'Ha!']), '#cfe6ff');
            b.dead = true; break;
          }
        }
        if (p.lid && !b.dead && !b.deflected && g.phase === 2 && !p.needBase && (p.x - b.x) ** 2 + (p.y - b.y) ** 2 < (p.r + 4) ** 2 && shieldBlocks({ shield: true, type: 'shield', x: p.x, y: p.y, face: Math.atan2(p.dy, p.dx) }, b.x, b.y)) deflect(g, b, p);      // campaign card: the lid
        if (!b.dead && !b.deflected && g.phase === 2 && !p.needBase && p.invuln <= 0 && (p.x - b.x) ** 2 + (p.y - b.y) ** 2 < (p.r + 4) ** 2) {
          b.dead = true; p.hp -= H.bulletDamage;
          if (p.hp <= 0) zombieOut(g, 'Shot!');
        }
      }
    }
    if (b.life <= 0 && !b.dead) { b.dead = true; b.cause = 'range'; }
  }
  // spent darts bounce, settle and stay on the ground
  const D = CONFIG.darts;
  for (const b of g.bullets) if (b.dead) landDart(g, b);
  if (g.darts.length > D.maxOnGround && g.ammoLim) {   // hardcore: your own darts stay; other darts vanish first
    let extra = g.darts.length - D.maxOnGround; g.darts = g.darts.filter((d) => d.mine || extra-- <= 0);
  }
  if (g.darts.length > D.maxOnGround) g.darts.splice(0, g.darts.length - D.maxOnGround);
  g.bullets = g.bullets.filter((b) => !b.dead);
}

const blockedAt = (g, x, y) => x < 0 || y < 0 || x > CONFIG.arena.width || y > CONFIG.arena.height || pointBlocked(g, x, y);

// A spent dart/ball lands on the ground with some velocity, bounces off obstacles and settles.
function landDart(g, b) {
  let x = b.x, y = b.y, vx, vy;
  if (b.cause === 'wall') {
    x = b.lx; y = b.ly;
    const sx = Math.sign(b.vx) * 5, sy = Math.sign(b.vy) * 5, bx = blockedAt(g, x + sx, y), by = blockedAt(g, x, y + sy);
    vx = (bx || !by ? -b.vx : b.vx) * 0.3; vy = (by || !bx ? -b.vy : b.vy) * 0.3;
  } else if (b.cause === 'range') { vx = b.vx * 0.3; vy = b.vy * 0.3; }
  else { vx = -b.vx * 0.2 + rand(-70, 70); vy = -b.vy * 0.2 + rand(-70, 70); }   // hit something: drops/bounces off
  if (b.ball) { vx *= 1.6; vy *= 1.6; }
  g.darts.push({ x: clamp(x, 0, CONFIG.arena.width), y: clamp(y, 0, CONFIG.arena.height), a: Math.atan2(b.vy, b.vx) + (b.deflected ? rand(-1.2, 1.2) : 0),
    ball: !!b.ball, color: b.color, vx, vy, spin: rand(-14, 14), mine: !!b.mine });
}

function updateDarts(g, dt) {
  for (const d of g.darts) {
    if (!d.vx && !d.vy) continue;
    if (d.vx * d.vx + d.vy * d.vy < 64) { d.vx = d.vy = 0; continue; }
    const nx = d.x + d.vx * dt, ny = d.y + d.vy * dt;
    if (!blockedAt(g, nx, ny)) { d.x = nx; d.y = ny; }
    else {
      const bx = blockedAt(g, nx, d.y), by = blockedAt(g, d.x, ny), e = d.ball ? 0.75 : 0.5;
      if (bx || !by) d.vx = -d.vx * e;
      if (by || !bx) d.vy = -d.vy * e;
    }
    const f = Math.pow(d.ball ? 0.22 : 0.03, dt);
    d.vx *= f; d.vy *= f; d.a += d.spin * dt; d.spin *= f;
  }
}

function stagger(e, b) {           // a dart that doesn't take a zombie out still knocks it back a bit
  if (e.big || e.state !== 'active' || !e.type || CONFIG.zombies.types[e.type].immortal) return;
  const v = Math.hypot(b.vx, b.vy) || 1; e.x += b.vx / v * 4; e.y += b.vy / v * 4; e.stag = 0.16;
}

function deflect(g, b, e) {
  b.deflected = true;
  b.vx = -b.vx * 0.35 + rand(-70, 70); b.vy = -b.vy * 0.35 + rand(-70, 70);
  b.life = Math.min(b.life, 0.22);
  puff(g, b.x, b.y, '#ffe9a0', 5, 120, 0.25);
  say(g, e.x, e.y - e.r - 8, 'CLANG', '#cfd8e3');
  const C = CONFIG.chatter;
  if (C.shieldHit && Math.random() < 0.18 && g.t - (g.grumbleAt || -9) > 0.8) { g.grumbleAt = g.t; say(g, e.x, e.y - e.r - 28, pick(C.shieldHit), '#c9d6c0'); }
}

// -------------------------------------------------- player: phase 1 (human)
function tagPlayer(g, byZanta) {
  if (g.p.wxUp) return;
  const p = g.p, P = CONFIG.player;
  if (DEBUG.god || p.invuln > 0 || p.eff.shield > 0 || p.eff.cloak > 0 || p.martyrT > 0 || g.sweep) return;
  const martyr = () => {                             // shop Martyr: go out in a blaze of glory instead
    if (!hasItem(g, 'martyr')) return false;
    useItemId(g, 'martyr'); p.martyrT = CONFIG.shop.martyrSec; p.invuln = 0;
    banner(g, 'MARTYR!!!  ' + CONFIG.shop.martyrSec + ' seconds - take as many with you as you can!', '#ff6b6b', 3); sfx(g, 'evolve'); buzz(g, 200); shake(g, 8);
    say(g, p.x, p.y - 40, 'MARTYR!!!', '#ff6b6b'); confetti(g, p.x, p.y, 60, 320, 0.9, undefined, 0, ['#ff3b3b', '#ffd166', '#ffffff']);
    return true;
  };
  if (byZanta && CONFIG.zanta.ignoresArmor) { if (!martyr()) becomeZombie(g, true); return; }
  sfx(g, 'armor'); buzz(g, 90);
  const special = ['tank', 'boomer', 'noodle', 'bfz', 'jack'].includes(g.tagBy);
  if (special && hasItem(g, 'riot')) { useItemId(g, 'riot'); say(g, p.x, p.y - 20, 'Riot armor took the hit!', '#9bb7ff'); }
  else if (p.antidote) { p.antidote = false; say(g, p.x, p.y - 20, 'Antidote used!', '#ff9ecb'); }
  else if (p.armor) { p.armor = false; p.armorT = 0; say(g, p.x, p.y - 20, 'Body armor broke!', '#9bb7ff'); }
  else { if (!martyr()) becomeZombie(g, false); return; }
  p.invuln = P.invulnAfterTagSec; p.ghostT = P.invulnAfterTagSec; p.stunT = 0;   // blinking: no stuns, walk through anything, get out of the mob
  for (const z of g.zombies) {
    const d = Math.hypot(z.x - p.x, z.y - p.y);
    if (d < 170 && d > 0) { z.stun = Math.max(z.stun, 1); z.x += (z.x - p.x) / d * 80; z.y += (z.y - p.y) / d * 80; }
  }
}

// The zombie player is OUT (just turned, or shot): free to move, greyed out, can't tag, until they respawn
function zombieOut(g, why) {
  const p = g.p; p.needBase = true; p.hideT = 0; p.respT = 0; p.baseT = 0; p.hp = CONFIG.player.zombieHp; p.downed = 0;
  say(g, p.x, p.y - 20, why + ' OUT - hide to respawn', '#ff8888'); sfx(g, 'stun');
}
function becomeZombie(g, byZanta) {
  const p = g.p, P = CONFIG.player;
  g.phase = 2; g.humanSec = g.t; g.turnedBy = byZanta ? 'zanta' : g.tagBy || 'unknown';
  p.antidote = false; p.armor = false;
  for (const k in p.eff) p.eff[k] = 0;
  p.hp = P.zombieHp; p.downed = 0; p.invuln = 0; p.needBase = true; p.hideT = 0; p.respT = 0; p.stunT = 0; p.carrying = null; sfx(g, 'tag'); buzz(g, 350);
  g.gems = []; g.presents = []; g.grenades = []; g.bullets = []; g.sentries = []; g.snowballs = []; g.butterAgain = 0;
  if (g.story) {                                     // a run: keep going as a zombie for points, or rage quit
    g.storyEndWhy = (byZanta ? CONFIG.zanta.name : nameTag(g.turnedBy)) + ' tagged you';
    if (g.scn && g.scn.carrying) { g.scn.carrying.state = 'ground'; g.scn.carrying = null; }
    g.mode = 'turnpick'; g.turnpick = { t: 0 };
    return;
  }
  banner(g, (byZanta ? CONFIG.zanta.name.toUpperCase() + ' TAGGED YOU! ' : 'TAGGED! ') + 'Get out of sight and far away, or hit RESPAWN AT BASE.', '#7bdc7b', 4);
  if (!g.zdtm && g.t >= CONFIG.run.durationSec) endRun(g, false, byZanta ? CONFIG.zanta.name + ' got you in overtime.' : 'Tagged in overtime.');
}
// a boss's name on screen (the theme may put someone else in for a Christmas boss)
function bossName(id, stageIdx) { if (typeof Theme !== 'undefined') id = Theme.bossFor(id, stageIdx); return id === 'zanta' ? CONFIG.zanta.name : (CONFIG.bosses[id] && CONFIG.bosses[id].name) || id; }
function nameTag(id) { const B = CONFIG.bosses[id]; return B ? B.name : id === 'squad-mate' ? 'A turned squad-mate' : id ? 'A ' + id + (CONFIG.zombies.types[id] ? ' zombie' : '') : 'A zombie'; }
// ---- shop items you carry (one of each) ----
function hasItem(g, id) { return !!(g.p.items && g.p.items.includes(id)); }
function useItemId(g, id) { const i = g.p.items ? g.p.items.indexOf(id) : -1; if (i >= 0) g.p.items.splice(i, 1); }

function makeHuman(g, minD, maxD) {
  const H = CONFIG.humans;
  const pos = freeSpot(g, g.p.x, g.p.y, minD, maxD, H.radius);
  return { x: pos.x, y: pos.y, r: H.radius, dead: false, state: 'active', outT: 0, ox: 0, oy: 0,
    look: Math.floor(Math.random() * 4), shootT: rand(0.3, 1), wa: rand(0, 6.28), wt: rand(1, 3), side: Math.random() < 0.5 ? 1 : -1 };
}

// ---- hardcore: limited darts ----
// p.darts / p.balls = darts and Proton balls in your pouch (not counting the ones loaded in the blaster).
const poolOf = (b) => (b.ball ? 'balls' : 'darts');
function ammoInit(g) {
  const A = CONFIG.ammo, p = g.p;
  g.ammoLim = !!(A && A.hardcore && g.run && g.run.mode === 'hardcore');
  if (!g.ammoLim) return;
  const b = CONFIG.blasters[p.blaster];
  p.darts = A.start; p.balls = b.ball ? A.maxBalls : 0; g.gotBalls = !!b.ball;
  p.ammo = 0; loadFromPool(g, magOf(g, b));
}
function carried(g, pool) { const p = g.p; return p[pool] + (poolOf(CONFIG.blasters[p.blaster]) === pool ? p.ammo : 0); }
function loadFromPool(g, want) {
  const p = g.p, pool = poolOf(CONFIG.blasters[p.blaster]), take = Math.max(0, Math.min(want - p.ammo, p[pool]));
  p[pool] -= take; p.ammo += take;
}
function addAmmo(g, pool, n) {                       // returns how many actually fit
  const p = g.p, cap = pool === 'balls' ? CONFIG.ammo.maxBalls : CONFIG.ammo.maxDarts, k = Math.max(0, Math.min(n, cap - carried(g, pool)));
  p[pool] += k; return k;
}
function outOfDarts(g) {
  const p = g.p;
  if (g.t - (g.dryAt || -9) < 2.5) return;
  g.dryAt = g.t; sfx(g, 'empty');
  say(g, p.x, p.y - 34, CONFIG.blasters[p.blaster].ball ? 'OUT OF BALLS!' : 'OUT OF DARTS!', '#ff6b6b');
  say(g, p.x, p.y - 56, 'Pick them back up!', '#ffb36b');
}
// your spent darts get pulled in from your pickup range, like XP gems
function pickUpDarts(g, dt) {
  const p = g.p, R = CONFIG.ammo.pickupRadius, M = CONFIG.player.magnetRadius * (g.mods.magnet || 1) * 1.15, M2 = M * M, step = CONFIG.xp.gemMagnetSpeed * 1.2 * (dt || 0);
  let got = 0;
  for (let i = g.darts.length - 1; i >= 0; i--) {
    const d = g.darts[i];
    if (!d.mine) continue;
    const dx = p.x - d.x, dy = p.y - d.y, q = dx * dx + dy * dy;
    if (q > M2) continue;
    const dd = Math.sqrt(q) || 1;
    if (dd > R) { d.x += dx / dd * Math.min(step, dd); d.y += dy / dd * Math.min(step, dd); d.vx = d.vy = 0; d.a = Math.atan2(dy, dx); continue; }
    if (addAmmo(g, d.ball ? 'balls' : 'darts', 1)) { g.darts.splice(i, 1); got++; }
  }
  if (got) { g.pickN = (g.pickN || 0) + got; if (g.t - (g.pickSfxAt || -9) > 0.1) { g.pickSfxAt = g.t; sfx(g, 'dartpick'); } }
  if (g.pickN && g.t - (g.pickSayAt || -9) > 0.8) { say(g, p.x, p.y - 30, '+' + g.pickN, '#9bd1ff'); g.pickN = 0; g.pickSayAt = g.t; }
}

// V19 Scavenger: any dart on the ground (yours or not) goes straight into the magazine. While reloading, each one saves some time.
function scavenge(g) {
  const S = CONFIG.vs.passives.scavenger, lv = g.inv && g.inv.p.scavenger, p = g.p; if (!lv || isNinja(g) || g.sweep || CONFIG.blasters[p.blaster].oneMag) return;
  const b = CONFIG.blasters[p.blaster], mag = magOf(g, b), R = p.r + S.reach + S.reachPerLevel * (lv - 1), R2 = R * R;
  const top = mag + Math.max(lv, Math.round(mag * S.overPerLevel * lv)), pool = poolOf(b), cap = pool === 'balls' ? CONFIG.ammo.maxBalls : CONFIG.ammo.maxDarts;
  let got = 0;
  for (let i = g.darts.length - 1; i >= 0; i--) {
    const d = g.darts[i];
    if (!!d.ball !== !!b.ball || (d.x - p.x) ** 2 + (d.y - p.y) ** 2 > R2 || (d.vx || 0) ** 2 + (d.vy || 0) ** 2 > 3600) continue;
    if (g.ammoLim && carried(g, pool) >= cap) break;
    if (p.reloadT > 0) { p.reloadT = Math.max(0.01, p.reloadT - p.reloadTotal * (S.reloadCut + S.cutPerLevel * (lv - 1))); if (g.ammoLim) p[pool]++; }   // it still counts towards your darts in hardcore
    else if (p.ammo < top) p.ammo++;
    else if (g.ammoLim) p[pool]++;
    else break;                                       // full: leave the rest for later
    g.darts.splice(i, 1); got++;
  }
  if (!got) return;
  g.pickN = (g.pickN || 0) + got; if (g.t - (g.pickSfxAt || -9) > 0.1) { g.pickSfxAt = g.t; sfx(g, 'dartpick'); }
  if (!g.ammoLim && g.t - (g.pickSayAt || -9) > 0.8) { say(g, p.x, p.y - 30, '+' + g.pickN, '#9bd1ff'); g.pickN = 0; g.pickSayAt = g.t; }
}

// V19 lipo fire: the battery starts burning, you throw it as far as you can and put in a fresh one (= a normal reload)
function lipoFire(g) {
  const L = CONFIG.lipo, p = g.p, b = CONFIG.blasters[p.blaster];
  const e = nearestEnemy(g, p.x, p.y, 500), a = e ? Math.atan2(e.y - p.y, e.x - p.x) : Math.atan2(p.dy || 0, p.dx || 1);
  let d = L.range; while (d > 40 && blockedAt(g, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d)) d -= 15;   // not into a wall
  (g.lipos = g.lipos || []).push({ x: p.x, y: p.y, x0: p.x, y0: p.y, tx: p.x + Math.cos(a) * d, ty: p.y + Math.sin(a) * d, z: 0, t: 0 });
  p.reloadTotal = Math.max(0.05, b.reload * g.mods.reload); p.reloadT = p.reloadTotal; p.jamT = 0;
  say(g, p.x, p.y - 36, pick(L.shout), '#ff8a3c'); banner(g, 'LIPO FIRE!', '#ff8a3c', 1.8); sfx(g, 'fire'); buzz(g, 60); g.lipoN = (g.lipoN || 0) + 1;
}
function updateLipo(g, dt) {
  const L = CONFIG.lipo, p = g.p;
  if (g.lipoAt === undefined) g.lipoAt = g.story && g.storyIdx >= 1 && !isNinja(g) && Math.random() < L.chance ? g.t + rand(L.atSec[0], L.atSec[1]) : Infinity;
  if (g.phase === 1 && g.t >= g.lipoAt && !g.sweep && L.guns.includes(CONFIG.blasters[p.blaster].id) && p.reloadT <= 0 && p.jamT <= 0 && !(p.stunT > 0) && !(p.dualT > 0)) { g.lipoAt = Infinity; lipoFire(g); }
  if (!g.lipos || !g.lipos.length) return;
  for (const q of g.lipos) {
    q.t += dt; const k = Math.min(1, q.t / L.throwSec);
    q.x = q.x0 + (q.tx - q.x0) * k; q.y = q.y0 + (q.ty - q.y0) * k; q.z = Math.sin(k * Math.PI) * 46;
    if (Math.random() < dt * 40) puff(g, q.x + rand(-4, 4), q.y - q.z - 6, pick(['#ff8a3c', '#ffd166', '#ff4d2a', '#8a8a8a']), 1, 50, 0.5);
    if (q.t < L.throwSec + L.burnSec) continue;
    q.dead = true; sfx(g, 'boom'); shake(g, 7); buzz(g, 80);
    puff(g, q.x, q.y, '#ff8a3c', 22, 260, 0.6); puff(g, q.x, q.y, '#ffd166', 14, 180, 0.5); puff(g, q.x, q.y, '#6a6a6a', 14, 110, 1.1);
    g.blasts.push({ x: q.x, y: q.y, r: 74, t: 0.4, max: 0.4, fire: true });
    // a couple of people nearby have opinions
    const near = (o) => (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < 520 * 520, hs = g.humans.filter((h) => h.state === 'active' && !h.dead && near(h)), zs = g.zombies.filter((z) => z.state === 'active' && !z.dead && near(z));
    if (hs.length) { const h = pick(hs); say(g, h.x, h.y - h.r - 14, pick(L.human), '#cfe6ff'); }
    if (zs.length) { const z = pick(zs); say(g, z.x, z.y - z.r - 14, pick(L.zombie), '#bfe9a6'); }
  }
  g.lipos = g.lipos.filter((q) => !q.dead);
}

function pickUpSocks(g, dt) {                      // thrown socks fly back to you from pickup range
  const p = g.p, M = CONFIG.player.magnetRadius * (g.mods.magnet || 1) * 1.15, step = CONFIG.xp.gemMagnetSpeed * (dt || 0);
  if (!g.sockDrops) return;
  for (let i = g.sockDrops.length - 1; i >= 0; i--) {
    const s = g.sockDrops[i]; s.t += dt || 0;
    if (p.socks >= sockCarry(g)) continue;
    const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1;
    if (d < p.r + 10) { g.sockDrops.splice(i, 1); p.socks++; sfx(g, 'pickup'); say(g, p.x, p.y - 30, (s.butter ? 'Butter ' : 'Sock ') + p.socks + '/' + sockCarry(g), '#ffffff'); }
    else if (d < M) { s.x += dx / d * Math.min(step, d); s.y += dy / d * Math.min(step, d); }
  }
}

// ---- juice: the more powered-up you are, the more the screen erupts ----
const CANDY = ['#ff3b3b', '#ffd166', '#3dd9a0', '#3b9bff', '#ff8cf0', '#ffffff', '#ff8a3c'];
function juiceLevel(g) {
  const p = g.p;
  const pw = p.blaster + p.sockLvl * 0.8 + p.caneLvl * 0.8 + (g.level - 1) * 0.3 + (p.eff.rapid > 0 ? 1 : 0) + (p.eff.speed > 0 ? 0.5 : 0) + (p.eff.shield > 0 ? 0.5 : 0);
  g.power = pw; return clamp(pw / 9, 0, 1) * ((typeof UI !== 'undefined' && UI.fps && UI.fps < 35) ? 0.4 : 1);
}
function confetti(g, x, y, n, speed, life, a0, spread, palette) {
  const cap = CONFIG.juice.maxParticles * (CONFIG.visual.low ? 0.35 : 1);
  if (g.fx.length > cap) return;
  if (CONFIG.visual.low) n = Math.ceil(n / 3);
  const pal = palette || CANDY;
  for (let i = 0; i < n; i++) {
    const a = a0 === undefined ? rand(0, 6.283) : a0 + rand(-spread, spread), sp = speed * rand(0.4, 1);
    g.fx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: life * rand(0.6, 1), max: life, r: rand(1, 2.4), color: pal[Math.floor(Math.random() * pal.length)], sq: true });
  }
}
function shake(g, k) { if (CONFIG.juice.shake) g.shake = Math.max(g.shake, k); }

// ---- character special moves ----
function useSpecial(g, inp) {
  const p = g.p, sp = g.special, SP = CONFIG.specials;
  if (!sp || p.spT > 0 || p.stunT > 0 || g.phase !== 1 || (g.zdtm && g.zdtm.awfuls)) return;
  const pw = 1 + SP.powerPerLevel * (g.spLvl - 1);
  p.spT = specialCd(g); sfx(g, 'special'); buzz(g, 40);
  if (p.eff.cloak > 0) { p.eff.cloak = 0; say(g, p.x, p.y - 20, 'Revealed!', '#ff8888'); }   // a special breaks the cloak
  const e = nearestEnemy(g, p.x, p.y, 99999);
  let ax = p.dx, ay = p.dy;
  if (inp.aim) { const d = Math.hypot(inp.aim.x - p.x, inp.aim.y - p.y) || 1; ax = (inp.aim.x - p.x) / d; ay = (inp.aim.y - p.y) / d; }
  else if (e && sp.id === 'snipe') { const d = Math.hypot(e.x - p.x, e.y - p.y) || 1; ax = (e.x - p.x) / d; ay = (e.y - p.y) / d; }
  say(g, p.x, p.y - 40, sp.shout || sp.name.toUpperCase() + '!', '#ffd166');   // the shout, every time
  g.shoutT = 1.6; g.shout = sp.shout || sp.name.toUpperCase() + '!';
  if (sp.id === 'secondwind') {                      // the Survivor's fart: wind back, zombies gag and walk off
    p.stam = typeof Weather !== 'undefined' ? staminaMax(g) : CONFIG.player.stamina.max * (g.mods.stamina || 1); p.exh = false;
    const R = 160 * pw;
    for (const z of g.zombies) {
      const d = Math.hypot(z.x - p.x, z.y - p.y);
      if (z.state !== 'active' || d > R) continue;
      const def = CONFIG.zombies.types[z.type];
      if (def.immortal) { stunEnemy(z, 2, 2); continue; }
      z.stun = Math.max(z.stun, 0.9); z.gagT = 3.2;
      if (Math.random() < 0.45) say(g, z.x, z.y - z.r - 12, pick(CONFIG.chatter.fart), '#c9e07a');
    }
    for (const b of g.bosses || []) if (Math.hypot(b.x - p.x, b.y - p.y) < R) stunEnemy(b, 1.5, 1.5);
    g.blasts.push({ x: p.x, y: p.y, r: R, t: 0.6, max: 0.6, fart: true }); sfx(g, 'fart');
    confetti(g, p.x, p.y, 34, 160, 0.9, undefined, 0, ['#b7d46a', '#8aa63a', '#d9e99a']); shake(g, 3);
  }
  else if (sp.id === 'butter') {                     // DDW PAULA ZEAN: two big butter blasts close around you, a second apart
    const wave = () => { const n = 6; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * 0.4; g.grenades.push({ x: g.p.x, y: g.p.y, tx: g.p.x + Math.cos(a) * 95, ty: g.p.y + Math.sin(a) * 95, life: 0.8, butter: true, big: 1.6 * Math.sqrt(pw) }); } };
    wave(); g.butterAgain = 1;
    confetti(g, p.x, p.y, 30, 240, 0.6, undefined, 0, ['#ffe680', '#fff4c0', '#f2c230']);
  } else if (sp.id === 'sockstorm') {
    const n = 8 + 2 * (g.spLvl - 1);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283; g.grenades.push({ x: p.x, y: p.y, tx: p.x + Math.cos(a) * 190 * Math.sqrt(pw), ty: p.y + Math.sin(a) * 190 * Math.sqrt(pw), life: 1.2, butter: sp.id === 'butter' || !!(g.char && g.char.butter) }); }
    confetti(g, p.x, p.y, 30, 240, 0.6, undefined, 0, sp.id === 'butter' ? ['#ffe680', '#fff4c0', '#f2c230'] : ['#ffffff', '#c8102e', '#9bd1ff']);
  } else if (sp.id === 'rally') {                    // Invictus: the squad forms up on you and lights them up
    g.rallyT = 6 * Math.sqrt(pw); g.rallyMax = g.rallyT;   // FORM VOLTRON: the squad is pulled into a tight ring on you
    const ring = g.humans.filter((h) => !h.dead && h.state === 'active' && !h.trapped && !h.vip);
    ring.forEach((h, i) => { h.rallySlot = i / Math.max(1, ring.length) * 6.283; });
    g.rallyR = Math.max(54, ring.length * 34 / 6.283);   // shoulder to shoulder, however many there are
    for (const h of g.humans) if (!h.dead && h.state === 'active' && h.name && Math.random() < 0.5) say(g, h.x, h.y - 22, pick(CONFIG.chatter.rally), '#cfe6ff');
    confetti(g, p.x, p.y, 40, 260, 0.8, undefined, 0, ['#ffd166', '#3b9bff', '#ff3b3b', '#3dd9a0', '#ffffff']); shake(g, 4);
  } else if (sp.id === 'dual') {                     // OFD: two high-rate blasters, unlimited ammo
    p.dualT = 6 * Math.sqrt(pw); p.dualFire = 0;
    confetti(g, p.x, p.y, 30, 240, 0.6, undefined, 0, ['#ff7a1a', '#ffd166', '#ffffff']);
  } else if (sp.id === 'snipe') {
    const x2 = p.x + ax * 950, y2 = p.y + ay * 950;
    for (const z of enemies(g)) {
      if (!isTarget(z) || pointSegDist(z.x, z.y, p.x, p.y, x2, y2) > z.r + 10) continue;
      if (z.shield && !z.big) { z.shield = false; say(g, z.x, z.y - z.r - 8, 'SHIELD BUSTED!', '#ffd166'); }
      stunEnemy(z, 2, 1); damageEnemy(g, z, 6 * pw * g.mods.dmg, true);
    }
    g.beams.push({ x1: p.x, y1: p.y, x2, y2, t: 0.35, max: 0.35 });
    confetti(g, p.x + ax * 20, p.y + ay * 20, 24, 320, 0.5, Math.atan2(ay, ax), 0.3); shake(g, 6);
  } else if (sp.id === 'barricade') {
    const horiz = Math.abs(ax) > Math.abs(ay), w = horiz ? 28 : 160, h = horiz ? 160 : 28;
    const cx = p.x + ax * (p.r + 70), cy = p.y + ay * (p.r + 70);
    const o = { kind: 'gifts', shape: 'rect', x: cx - w / 2, y: cy - h / 2, w, h, temp: 12 * pw, tempMax: 12 * pw };
    o.bx = o.x; o.by = o.y; o.bw = w; o.bh = h; g.obstacles.push(o);
    confetti(g, cx, cy, 26, 200, 0.6);
  }
}

function freePossessed(g, h) {
  if (!h || !h.possessed) return;
  h.possessed = null; say(g, h.x, h.y - 24, pick(CONFIG.chatter.freed), '#cfe6ff');
}
// staggered BFZ noodle: stuns instead of turning you
function stunByNoodle(g, h) {
  if (h === g.p) {
    const p = g.p; if (DEBUG.god || p.invuln > 0 || p.eff.shield > 0 || p.stunT > 0) return;
    p.stunT = CONFIG.bosses.bfz.stunHumanSec; p.invuln = 0.3; sfx(g, 'stun'); buzz(g, 120); say(g, p.x, p.y - 30, 'NOODLED! (stunned)', '#ffb36b');
  } else if (!(h.stunT > 0)) { h.stunT = CONFIG.bosses.bfz.stunHumanSec; say(g, h.x, h.y - 22, 'Noodled!', '#ffb36b'); }
}
// V21: when Jack Sparrow turns up, a bottle of rum lies about somewhere. Bring it to him: he leaves you a chest and
// 100 Brains, and he is gone for good.   g.rum = { x, y, held, bob }
function updateRum(g, dt) {
  const p = g.p; let jack = null;
  for (const z of g.zombies) if (z.type === 'jack' && !z.dead && z.state === 'active') jack = z;
  if (!jack || g.jackDone) { g.rum = null; return; }
  if (!g.rum) { const q = freeSpot(g, p.x, p.y, 420, 950, 16); g.rum = { x: q.x, y: q.y, held: false, bob: 0 }; return; }
  const R = g.rum; R.bob += dt * 3;
  if (g.phase !== 1) { R.held = false; return; }
  if (!R.held) { if ((R.x - p.x) ** 2 + (R.y - p.y) ** 2 < (p.r + 18) ** 2) { R.held = true; banner(g, 'YOU FOUND THE RUM!  Bring it to Jack', '#ffd166', 3); sfx(g, 'coin'); } return; }
  R.x = p.x; R.y = p.y;                              // (tagged: it stays where you were)
  if ((jack.x - p.x) ** 2 + (jack.y - p.y) ** 2 < (jack.r + p.r + CONFIG.zombies.types.jack.rumReach) ** 2) giveRum(g, jack);
}
function giveRum(g, z) {
  const def = CONFIG.zombies.types.jack, x = z.x, y = z.y;
  g.rum = null; g.jackDone = true; g.bootyBrains = (g.bootyBrains || 0) + def.rumBrains;
  goOut(g, z); z.noTag = true; z.rest = true; z.outT = CONFIG.zombies.types.boomer.restSec || 30;      // wanders off the map
  if (g.chests) g.chests.push({ x, y, bob: 0 });
  banner(g, 'JACK HAS HIS RUM!  A chest and +' + def.rumBrains + ' Brains', '#ffd166', 3.5); sfx(g, 'chest'); confetti(g, x, y, 24, 180, 0.7, undefined, 0, ['#ffd166', '#c8813a', '#ffffff']);
  say(g, x, y - z.r - 30, pick(['The rum! Savvy!', 'Drinks all around!', 'You are without doubt the best human I have ever met']), '#ffd9a0');
}

// ---- the special-move slot: found as gold star gifts, then levelled up or swapped ----
function specialCd(g) { return g.special ? g.special.cd * Math.pow(CONFIG.specials.cdPerLevel, g.spLvl - 1) : 0; }
const allSpecials = () => CONFIG.meta.characters.map((c) => c.special);
function grantSpecial(g) {
  const SP = CONFIG.specials, p = g.p;
  if (!g.special) {                                  // first star: your character's signature move
    g.special = g.run.special || allSpecials()[0]; g.spLvl = 1; p.spT = 0;
    banner(g, 'SPECIAL UNLOCKED: ' + g.special.name.toUpperCase() + (typeof Pad !== 'undefined' && Pad.active ? '!' : '!  (E / SPECIAL)'), '#ffd166', 3.5); sfx(g, 'evolve');
    return;
  }
  const choices = [];
  if (g.spLvl < SP.maxLevel) choices.push({ id: 'sp:up', title: g.special.name + ' Lv ' + (g.spLvl + 1), desc: 'Recharges ' + Math.round((1 - SP.cdPerLevel) * 100) + '% faster and hits ' + Math.round(SP.powerPerLevel * 100) + '% harder' });
  const others = allSpecials().filter((s) => s.id !== g.special.id && !CONFIG.specials.exclusive.includes(s.id)).sort(() => Math.random() - 0.5).slice(0, 3 - choices.length);
  for (const o of others) choices.push({ id: 'sp:' + o.id, title: 'Swap: ' + o.name, desc: o.desc + ' (keeps your level)' });
  if (!choices.length) { g.coins = (g.coins || 0) + 15; say(g, p.x, p.y - 30, 'Special maxed! +15 coins', '#ffd166'); return; }
  g.choices = choices; g.spChoice = true; g.mode = 'levelup'; sfx(g, 'level');
}
function chooseSpecial(g, id) {
  if (id === 'sp:up') { g.spLvl++; say(g, g.p.x, g.p.y - 30, g.special.name + ' Lv ' + g.spLvl + '!', '#ffd166'); }
  else { const n = allSpecials().find((s) => 'sp:' + s.id === id); if (n) { g.special = n; g.p.spT = 0; } }
  g.spChoice = false;
}

// ---- dodgeballs thrown by spitters ----
function updateBalls(g, dt) {
  const S = CONFIG.zombies.types.spitter.spit, p = g.p;
  for (let i = g.balls.length - 1; i >= 0; i--) {
    const b = g.balls[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; b.spin += dt * 12;
    let gone = b.life <= 0 || blockedAt(g, b.x, b.y);
    if (!gone && g.phase === 1 && p.invuln <= 0 && p.eff.cloak <= 0 && (p.x - b.x) ** 2 + (p.y - b.y) ** 2 < (p.r + 6) ** 2) {
      gone = true;
      if (p.eff.shield > 0) say(g, p.x, p.y - 24, 'Blocked!', '#7fe7ff');
      else if (DEBUG.god) { /* god mode ignores stun */ }
      else { p.stunT = S.stunSec; sfx(g, 'stun'); say(g, p.x, p.y - 30, 'STUNNED!', '#ffb36b'); confetti(g, p.x, p.y, 14, 120, 0.5, undefined, 0, ['#ff4d4d', '#ffffff']); shake(g, 4); }
    }
    if (!gone) for (const h of g.humans) {
      if (h.dead || h.state !== 'active' || h.stunT > 0) continue;
      if ((h.x - b.x) ** 2 + (h.y - b.y) ** 2 < (h.r + 6) ** 2) { h.stunT = S.stunSec; say(g, h.x, h.y - 22, 'Stunned!', '#ffb36b'); gone = true; break; }
    }
    if (gone) { puff(g, b.x, b.y, '#ff4d4d', 4, 80, 0.3); g.balls.splice(i, 1); }
  }
}

// ---- zombie chatter ----
function updateChatter(g, dt) {
  const C = CONFIG.chatter; g.chatT -= dt;
  if (g.chatT > 0) return;
  g.chatT = C.everySec * rand(0.8, 1.4);
  const p = g.p, near = [];
  for (const z of g.zombies) if (!z.dead && (z.state === 'active' || z.state === 'out') && (z.x - p.x) ** 2 + (z.y - p.y) ** 2 < C.range * C.range) near.push(z);
  if (Math.random() < 0.22) {                         // a human says something instead
    const hs = g.humans.filter((h) => h.state === 'active' && (h.x - p.x) ** 2 + (h.y - p.y) ** 2 < C.range * C.range);
    if (hs.length) { const h = hs[Math.floor(Math.random() * hs.length)]; say(g, h.x, h.y - h.r - 12, C.human[Math.floor(Math.random() * C.human.length)], '#cfe6ff'); return; }
  }
  if (!near.length) return;
  const z = near[Math.floor(Math.random() * near.length)];
  let list = C.chase, col = '#bfe9a6';
  if (z.state === 'out') list = (g.t > 420 && Math.random() < 0.5) ? C.late : C.out;
  else if (z.type === 'spitter' && Math.random() < 0.5) list = C.spit;
  say(g, z.x, z.y - z.r - 14, list[Math.floor(Math.random() * list.length)], col);
  if (z.state === 'active') sfx(g, 'groan');
}

// Stamina: hold Shift (or push the touch stick all the way) to sprint. Running dry leaves you winded
// (slower) until you recover. Returns the speed multiplier for this frame.
function staminaStep(g, p, dt, inp, canMove) {
  const S = CONFIG.player.stamina, moving = Math.hypot(inp.mx, inp.my) > 0.2 && canMove;
  if (p.stam === undefined) { p.stam = S.max; p.exh = false; p.stamIdle = 0; }
  const max = typeof Weather !== 'undefined' ? staminaMax(g) : S.max * (g.mods.stamina || 1); if (p.stam > max) p.stam = max;
  if (p.dashT > 0) { p.sprinting = moving; return moving ? S.sprintMult * 1.15 : 1; }   // Second Wind: free sprint
  const want = inp.sprint && moving && !p.exh && p.stam > 0 && !p.carrying;   // (no sprinting with a supply crate)
  if (want && !p.sprinting && g.char && g.char.sprintShout && g.t - (p.shoutAt || -9) > 4) { p.shoutAt = g.t; say(g, p.x, p.y - 34, g.char.sprintShout, '#ffd166'); }
  p.sprinting = want;
  if (want) {
    p.stam = Math.max(0, p.stam - S.drain * dt); p.stamIdle = 0;
    if (p.stam <= 0) { p.exh = true; say(g, p.x, p.y - 30, 'Out of breath!', '#ffb36b'); }
    return S.sprintMult * (g.mods.sprint || 1);
  }
  p.stamIdle += dt;
  if (p.stamIdle > S.delay) p.stam = Math.min(max, p.stam + S.regen * (g.mods.stamRegen || 1) * dt * (moving ? 0.7 : 1));
  if (p.exh && p.stam >= S.recoverAt) p.exh = false;
  return p.exh ? S.exhaustedMult : 1;
}

function updateHumanPlayer(g, dt, inp) {
  const p = g.p, P = CONFIG.player;
  for (const k in p.eff) p.eff[k] = Math.max(0, p.eff[k] - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  const m = Math.hypot(inp.mx, inp.my);
  if (m > 0.05) { p.dx = inp.mx / m; p.dy = inp.my / m; }
  p.spT = Math.max(0, p.spT - dt); p.dashT = Math.max(0, p.dashT - dt);
  if (p.ghostT > 0) { p.ghostT -= dt; if (p.invuln > 0) p.stunT = 0; else p.ghostT = 0; }  // saved from a tag: can't be stun-locked
  const stunned = p.stunT > 0; if (stunned) p.stunT = Math.max(0, p.stunT - dt);
  const sm = staminaStep(g, p, dt, inp, !stunned);
  p.sm = p.sm === undefined ? sm : p.sm + (sm - p.sm) * Math.min(1, dt * 12);   // ease speed changes (sprint on/off) instead of jumping
  const sprintMult = p.sm;
  if (p.sprinting && Math.random() < dt * 14) puff(g, p.x - p.dx * 8 + rand(-4, 4), p.y + p.r * 0.7, '#e8f2ff', 1, 30, 0.35);
  const sp = P.speed * g.mods.speed * (p.eff.speed > 0 ? CONFIG.powerups.speed.mult : 1) * sprintMult * (p.carrying ? CONFIG.scenarios.supply.slow : 1) * (p.martyrT > 0 ? 1.25 : 1);
  const [mvx, mvy] = groundMove(g, p, stunned ? 0 : inp.mx * sp, stunned ? 0 : inp.my * sp, dt);
  p.x += mvx * dt; p.y += mvy * dt;
  resolve(g, p);
  if (inp.special && !stunned && !g.sweep) useSpecial(g, inp);
  if (g.char && g.char.armorRegen && !p.armor) {      // Invictus: the body armor grows back every minute
    p.armorT = (p.armorT || 0) + dt;
    if (p.armorT >= g.char.armorRegen) { p.armorT = 0; p.armor = true; say(g, p.x, p.y - 30, 'Armor back up!', '#9bb7ff'); sfx(g, 'pickup'); }
  }
  if (p.martyrT > 0) {                                // MARTYR: untaggable rampage, tagging zombies by touch, then you turn
    p.martyrT -= dt;
    for (const z of g.zombies) if (z.state === 'active' && !CONFIG.zombies.types[z.type].immortal && (z.x - p.x) ** 2 + (z.y - p.y) ** 2 < (z.r + p.r + 10) ** 2) { damageEnemy(g, z, 99, true); confetti(g, z.x, z.y, 10, 200, 0.5, undefined, 0, ['#ff3b3b', '#ffd166']); }
    if (p.martyrT <= 0) { p.martyrT = 0; if (!g.sweep && g.mode === 'playing') { g.tagBy = 'martyr'; becomeZombie(g, false); if (g.story) g.storyEndWhy = 'Went out a MARTYR'; return; } }
  }

  // XP gems
  for (let i = g.gems.length - 1; i >= 0; i--) {
    const gem = g.gems[i], dx = p.x - gem.x, dy = p.y - gem.y, d = Math.hypot(dx, dy);
    if (gem.vac || d < P.magnetRadius * g.mods.magnet) { const s = CONFIG.xp.gemMagnetSpeed * dt * (gem.vac ? 2.6 : 1); gem.x += dx / (d || 1) * s; gem.y += dy / (d || 1) * s; }
    if (d < p.r + 8) { g.gems.splice(i, 1); addXp(g, gem.xp); sfx(g, 'gem'); }
  }
  if (!g.sweep) scavenge(g);
  if (g.ammoLim) pickUpDarts(g, dt);
  pickUpSocks(g, dt);
  updatePresents(g, dt);
  if (!g.sweep) updateWeapons(g, dt, inp);

  // contact with zombies / Zanta
  if (g.phase === 1) {
    for (const z of g.zombies) {
      if (!canTag(z)) continue;
      if ((z.x - p.x) ** 2 + (z.y - p.y) ** 2 < (z.r + p.r - 2 + z.reach) ** 2) { g.tagBy = z.elite ? 'elite' : z.conga ? 'conga' : z.turned ? 'squad-mate' : z.type; tagPlayer(g, false); if (g.phase !== 1) break; }
    }
    const zt = g.zanta;
    if (g.phase === 1 && zt && !(zt.stun > 0) && (zt.x - p.x) ** 2 + (zt.y - p.y) ** 2 < (zt.r + p.r - 2) ** 2) { g.tagBy = 'zanta'; tagPlayer(g, true); }
    if (g.bosses) for (const b of g.bosses) if (g.phase === 1 && canTag(b) && (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < (b.r + p.r - 2 + (b.reach || 0)) ** 2) {
      if (b.stag > 0) stunByNoodle(g, p); else { g.tagBy = b.boss; tagPlayer(g, false); }   // a staggered BFZ only stuns
    }
  }
}

// ------------------------------------------------- player: phase 2 (zombie)
function updateZombiePlayer(g, dt, inp) {
  const p = g.p, P = CONFIG.player;
  p.invuln = Math.max(0, p.invuln - dt); p.downed = 0;
  const m = Math.hypot(inp.mx, inp.my);
  if (m > 0.05) { p.dx = inp.mx / m; p.dy = inp.my / m; }
  const [mvx, mvy] = groundMove(g, p, inp.mx * P.zombieSpeed, inp.my * P.zombieSpeed, dt);
  p.x += mvx * dt; p.y += mvy * dt;
  resolve(g, p);
  if (p.needBase) {                                  // freshly turned: get clear of the humans (or call it in at the base) before tagging
    if (inp.reload && !(p.baseT > 0)) { p.baseT = P.baseCallSec; say(g, p.x, p.y - 24, 'Heading to base...', '#9be37b'); }
    if (p.baseT > 0) {
      p.baseT -= dt;
      if (p.baseT <= 0) { p.x = g.base.x; p.y = g.base.y; resolve(g, p); puff(g, p.x, p.y, '#6edc5a', 18, 160, 0.5); }
    }
    p.respT -= dt;
    if (p.respT <= 0) {                              // OUT: hidden + far enough for a short countdown, or at the base
      p.respT = 0.1;
      p.seen = seenByHumans(g, p); p.farOk = nearestHumanDist(g, p) >= P.respawnBodies * p.r * 2;
      const atBase = Math.hypot(p.x - g.base.x, p.y - g.base.y) < P.baseRadius;
      p.hideT = atBase || (!p.seen && p.farOk) ? (p.hideT || 0) + 0.1 : 0;
      if (p.hideT >= (atBase ? 0.1 : P.respawnHideSec || 1.5)) {
        p.needBase = false; p.baseT = 0; p.hideT = 0; p.hp = P.zombieHp; p.invuln = Math.max(p.invuln, 1);
        say(g, p.x, p.y - 24, 'BACK IN!', '#9be37b'); banner(g, 'BACK IN!  Hunt the humans.', '#7bdc7b', 2); buzz(g, 60); puff(g, p.x, p.y, '#6edc5a', 14, 140, 0.5);
      }
    }
    if (p.needBase) return;
  }
  if (g.sweep) return;
  for (const h of g.humans) {
    if (h.dead || h.state !== 'active') continue;
    if ((h.x - p.x) ** 2 + (h.y - p.y) ** 2 < (h.r + p.r + P.zombieReach) ** 2) tagHuman(g, h, true);
  }
}

// A tagged human walks away, then comes back as a zombie.
function tagHuman(g, h, byPlayer) {
  if (h.wxSafe > g.t) return;                        // V20: just out of a tornado, or struck by lightning: can't be turned
  h.state = 'tagged'; h.outT = CONFIG.humans.convertSec;
  const a = rand(0, 6.28); h.ox = Math.cos(a); h.oy = Math.sin(a);
  if (byPlayer) {
    g.tally++;
    if (g.story && typeof Run !== 'undefined' && Run.s) { const pts = CONFIG.story.score.zombieTag; Run.s.zTags = (Run.s.zTags || 0) + 1; Run.s.score += pts; say(g, h.x, h.y - 16, 'TAGGED! +' + pts, '#7bdc7b'); }
    else say(g, h.x, h.y - 16, 'TAGGED! +1', '#7bdc7b');
  }
  else say(g, h.x, h.y - 16, (h.name ? h.name + ': ' : '') + pick(['NOOO!', 'Avenge me!', 'Tell my mom I tried!', 'I had one dart left!', 'Ugh, fine.', 'Brainsss... wait, no']), '#ff9a9a');
}

function convertHuman(g, h) {
  h.dead = true;
  const z = zombieObj(h.x, h.y);
  initZombie(z, rollType(g, null));
  g.zombies.push(z); g.converts++;
  if (h.name) {                                      // a squad-mate keeps their name as a zombie, and holds a grudge
    z.name = h.name; z.turned = true; z.tauntT = rand(2, 4);
    say(g, h.x, h.y - 16, h.name + ': ' + nameLine(pick(CONFIG.chatter.turned), playerName(g)), '#9be37b');
  } else say(g, h.x, h.y - 16, 'Now a zombie!', '#9be37b');
}
function playerName(g) { const n = String(g.playerName || '').trim(); return n && n.toLowerCase() !== 'anonymous' ? n : 'human'; }
// turned squad-mates taunt you by name (or cheer you on once you're one of them)
function updateTurned(g, dt) {
  const p = g.p, C = CONFIG.chatter;
  for (const z of g.zombies) {
    if (!z.turned || z.dead || z.state !== 'active') continue;
    z.tauntT -= dt;
    if (z.tauntT > 0) continue;
    z.tauntT = rand(6, 11);
    if ((z.x - p.x) ** 2 + (z.y - p.y) ** 2 > 560 * 560) continue;
    say(g, z.x, z.y - z.r - 14, nameLine(pick(g.phase === 1 ? C.turned : C.turnedTeam), playerName(g)), '#9be37b');
  }
}

// ------------------------------------------------------------- XP / level --
function addXp(g, n) {
  g.xp += n * g.mods.xp;
  if (g.mode === 'playing' && g.xp >= xpNeed(g)) levelUp(g);
}

function levelUp(g) {
  if (g.phase !== 1) return;
  g.xp -= xpNeed(g);
  g.level++;
  confetti(g, g.p.x, g.p.y, 60, 320, 0.9); g.shake = 0; sfx(g, 'level');
  g.choices = pickChoices(g);
  g.mode = 'levelup';
}

// A level-up card is worth CONFIG.xp.perPick levels (fewer when only one is left), and says so
const upTo = (lv, max) => Math.min(max, lv + (CONFIG.xp.perPick || 1));
const perLevel = (desc, n) => desc.replace(/\d+/, (x) => x * n);

function pickChoices(g) {
  const U = CONFIG.upgrades, p = g.p, pool = [];
  const add = (id, title, desc, w) => { if (!g.banished || !g.banished[id]) pool.push({ id, title: title || U[id].title, desc: desc || U[id].desc, weight: w || U[id].weight }); };
  const nb0 = CONFIG.blasters[p.blaster + 1];
  if (isNinja(g)) ninjaChoices(g, add);                // the Sock Ninja is never offered a blaster
  else if (nb0 && !nb0.zdtm && !(g.story && nb0.fromStage > g.story.idx + 1)) {      // V27: Proton Pack from stage 3, MOAB from stage 4
    const nb = nb0;
    if (!nb.minLevel || g.level >= nb.minLevel) add('blaster', nb.name, nb.id === 'moab' ? 'The Mother Of All Blasters: ONE magazine of ' + nb.mag + ', ' + Math.round(1 / nb.cooldown) + ' darts a second. Then it is back to your ' + CONFIG.blasters[p.blaster].name + '. Hold FIRE' : 'Blaster upgrade: ' + nb.mag + ' rounds per magazine' + (nb.manual ? '. Hold FIRE to shoot' : ''));
  }
  if (p.sockLvl < CONFIG.sock.maxLevel) add('sock', p.sockLvl ? 'Sock Grenade Lv ' + upTo(p.sockLvl, CONFIG.sock.maxLevel) : 'Sock Grenade', p.sockLvl ? 'Bigger blast, more damage' : U.sock.desc);
  if (!isNinja(g) && p.caneLvl < CONFIG.cane.maxLevel) add('cane', p.caneLvl ? CONFIG.words.cane + ' Lv ' + upTo(p.caneLvl, CONFIG.cane.maxLevel) : CONFIG.words.cane, p.caneLvl ? 'Longer reach, more damage' : U.cane.desc);
  if (tagsLeft(g) < CONFIG.player.maxTags) { if (!p.antidote) add('antidote'); if (!p.armor) add('armor'); }
  if (!isNinja(g)) {                                  // V14 blaster mods
    if ((p.bcar || 0) < 3) add('bcar', p.bcar ? 'Super BCAR Lv ' + upTo(p.bcar, 3) : null, p.bcar ? 'Even tighter shots, even more range' : null);
    if (!p.dtap && CONFIG.blasters[p.blaster].id !== 'jolt' && CONFIG.blasters[p.blaster].mag > 1) add('dtap');
    if ((p.ext || 0) < 3 && CONFIG.blasters[p.blaster].mag > 1) add('ext', p.ext ? 'Extendos! Lv ' + upTo(p.ext, 3) : null, perLevel(p.ext ? 'Even BIGGER mags (+30%)' : U.ext.desc, upTo(p.ext || 0, 3) - (p.ext || 0)));
  }
  if (typeof vsChoices === 'function') vsChoices(g, add);
  if (g.inv) {                                   // limited weapon slots: sock / cane only while there's room
    const full = weaponCount(g) >= CONFIG.vs.maxWeapons;
    for (let i = pool.length - 1; i >= 0; i--) if (full && ((pool[i].id === 'sock' && !p.sockLvl) || (pool[i].id === 'cane' && !p.caneLvl))) pool.splice(i, 1);
  }
  if (pool.length < 3) for (const id of ['cloak', 'speed', 'rapid', 'shield']) add(id);      // a few seconds of something is no reward for a level: only when nothing better is left
  const out = [];
  if (g.story && g.story.idx >= 2 && nb0 && !nb0.oneMag) { const i = pool.findIndex((c) => c.id === 'blaster'); if (i >= 0) out.push(pool.splice(i, 1)[0]); }      // V27: from stage 3 on there is always a blaster card until you hold a Proton Pack
  while (out.length < 3 && pool.length) {
    let total = 0; for (const c of pool) total += c.weight;
    let r = Math.random() * total, idx = 0;
    for (; idx < pool.length - 1; idx++) { r -= pool[idx].weight; if (r <= 0) break; }
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

// Sock Ninja upgrades: more socks, bigger blast, longer stun, faster throw, bounce, and Sockbreaker
const NINJA_UP = {
  carry:  { title: 'Sock Drawer', desc: '+2 socks to carry', max: 5 },
  radius: { title: 'Big Socks', desc: '+15% blast radius and reach', max: 4 },
  stun:   { title: 'Stinky Socks', desc: '+25% stun time', max: 4 },
  throw:  { title: 'Quick Hands', desc: 'Throw socks 18% faster', max: 4 },
  bounce: { title: 'Ricochet', desc: 'Each sock bounces on to a second zombie', max: 1 },
  back:   { title: 'Sockbreaker', desc: 'Like a certain hammer: every sock flies straight back to your hand', max: 1 },
};
function ninjaChoices(g, add) {
  const sk = g.sk || {};
  for (const k in NINJA_UP) {
    const u = NINJA_UP[k], lv = sk[k] === true ? 1 : (sk[k] || 0);
    if (lv < u.max) add('sk:' + k, u.title + (u.max > 1 && lv ? ' Lv ' + upTo(lv, u.max) : ''), perLevel(u.desc, upTo(lv, u.max) - lv), k === 'back' ? 0.6 : 1.6);
  }
}

function chooseUpgrade(g, i) {
  if (g.mode !== 'levelup' || !g.choices || !g.choices[i]) return;
  if (g.banishMode) { banishChoice(g, i); return; }
  const id = g.choices[i].id, p = g.p;
  (g.picks = g.picks || []).push(id);
  if (id === 'bcar') p.bcar = upTo(p.bcar || 0, 3);
  else if (id === 'dtap') p.dtap = true;
  else if (id === 'ext') { p.ext = upTo(p.ext || 0, 3); if (!g.ammoLim && !CONFIG.blasters[p.blaster].oneMag) p.ammo = magOf(g, CONFIG.blasters[p.blaster]); }
  else if (id.startsWith('sp:')) chooseSpecial(g, id);
  else if (typeof vsApply === 'function' && vsApply(g, id, CONFIG.xp.perPick)) { /* passive or extra weapon */ }
  else if (id === 'blaster') {                       // new blaster comes loaded
    if (g.ammoLim) {                                  // hardcore: unload into your pouch, then load the new one from it
      p[poolOf(CONFIG.blasters[p.blaster])] += p.ammo; p.ammo = 0; p.blaster++;
      const nb = CONFIG.blasters[p.blaster];
      if (nb.ball && !g.gotBalls) { g.gotBalls = true; p.balls = CONFIG.ammo.maxBalls; }   // the Proton Pack comes with a full hopper
      loadFromPool(g, magOf(g, nb));
    } else { p.blaster++; p.ammo = magOf(g, CONFIG.blasters[p.blaster]); }
    p.reloadT = 0; p.jamT = 0; const mb = CONFIG.blasters[p.blaster]; if (mb.manual) banner(g, mb.name.toUpperCase() + ': hold ' + (typeof Input !== 'undefined' && Input.isTouch ? 'FIRE' : 'CLICK or SPACE') + ' to shoot', '#ffd166', 3);
  }
  else if (id === 'sock') { p.sockLvl = upTo(p.sockLvl, CONFIG.sock.maxLevel); p.sockT = 0.5; }
  else if (id.startsWith('sk:')) { const k = id.slice(3); g.sk = g.sk || {}; const was = g.sk[k] || 0; g.sk[k] = upTo(was, NINJA_UP[k].max); if (k === 'carry') { p.socks += 2 * (g.sk[k] - was); } if (k === 'back') g.sk.back = true; if (k === 'bounce') g.sk.bounce = 1; }
  else if (id === 'cane') p.caneLvl = upTo(p.caneLvl, CONFIG.cane.maxLevel);
  else applyPowerup(g, id);
  g.choices = null; g.mode = 'playing';
  if (g.xp >= xpNeed(g)) levelUp(g);
}

// ------------------------------------------------------------------ end ----
function endRun(g, win, reason) {
  sfx(g, win ? 'win' : 'lose');
  if (g.mode === 'end') return;
  g.mode = 'end';
  const dur = CONFIG.run.durationSec;
  g.result = { win, reason, tally: g.tally, humanSec: win ? Math.max(g.t, dur) : (g.humanSec == null ? g.t : g.humanSec), saved: false };
}

// Anonymous numbers for balancing (no name): sent to the shared server's /runs when a run ends.
function runStats(g) {
  const r = g.result || {};
  return {
    v: CONFIG.version || '', date: Date.now(), stage: g.stage && g.stage.id, mode: g.run && g.run.mode, char: g.run && g.run.char,
    sec: Math.round(r.humanSec || 0), win: !!r.win, level: g.level, kills: g.kills, tagged: g.tally,
    turnedBy: g.phase === 2 || !r.win ? (g.turnedBy || 'unknown') : null, bosses: g.bossKills || 0,
    blaster: CONFIG.blasters[g.p.blaster].id, special: g.special ? g.special.id + ':' + g.spLvl : null,
    picks: (g.picks || []).slice(0, 40), allies: g.humans.filter((h) => h.state === 'active').length,
    run: g.story || g.zdtm ? { stage: g.storyIdx, score: g.result && g.result.score, kind: g.zdtm ? 'zdtm' : 'story', scn: g.scn && g.scn.id, passed: (typeof Run !== 'undefined' && Run.s && Run.s.passed || []).slice() } : null,
  };
}

// ---------------------------------------------------------------- update ---
function updateGame(g, dt, inp) {
  if (g.mode === 'chest' && g.chestOpen) { g.chestOpen.t += dt; return; }
  if (g.mode === 'playing' && g.choices && g.phase === 1 && !g.sweep) g.mode = 'levelup';      // V25: a chest or a stage card came up on top of the level-up cards: show them now
  if (g.mode !== 'playing') { if (typeof storyIdle === 'function') storyIdle(g, dt); return; }   // sweep bag, shop, ZTDM pick screen
  if (g.cut && typeof updateCut === 'function') { updateCut(g, dt); return; }                      // cutscene: the world freezes
  if (g.introQ && g.introQ.length) showTip(g);
  if (!g.spIntro && g.t > 0.6) { g.spIntro = true; if (g.ammoLim) introduce(g, 'ammo'); }
  g.t += dt;
  if (g.banner) { g.banner.t -= dt; if (g.banner.t <= 0) g.banner = null; }
  for (const f of g.floaters) { f.t -= dt; f.y -= 28 * dt; }
  g.floaters = g.floaters.filter((f) => f.t > 0);

  for (const k in CONFIG.zombies.types) {
    const d = CONFIG.zombies.types[k];
    if (d.announce && !g.announced[k] && !g.zdtm && typeOk(g, k) && !(k === 'demon' && (g.demonDone || activeHumans(g) < 2))) { g.announced[k] = true; if (g.phase === 1) { const I = CONFIG.intros; banner(g, I && I.on && I[k] ? I[k] : 'NEW: ' + d.announce, '#ffb36b', 4); sfx(g, 'announce'); } }
  }
  if (g.zdtm && g.zr && g.zr.phase === 'pre') inp = Object.assign({}, inp, { mx: 0, my: 0, firing: false, special: false, sock: false, sprint: false });   // ZTDM: nobody moves before GO
  if (g.phase === 1) updateHumanPlayer(g, dt, inp); else updateZombiePlayer(g, dt, inp);
  if (g.mode === 'end') return;
  if (g.story && typeof storyUpdate === 'function') { storyUpdate(g, dt, inp); if (g.mode !== 'playing' || g.cut) return; }
  if (g.zdtm && typeof zdtmUpdate === 'function') { zdtmUpdate(g, dt, inp); if (g.mode !== 'playing') return; }
  if (g.sweep) {                                     // dart sweep: blasters away, no fighting, just the scramble
    updateZombies(g, dt); updateChatter(g, dt); updateFx(g, dt); if (g.wx) Weather.calm(g);
    g.shake = Math.max(0, g.shake - dt * 22); g.zombies = g.zombies.filter((z) => !z.dead);
    return;
  }
  updateZombies(g, dt);
  updateZanta(g, dt);
  updateTurned(g, dt);
  if (typeof updateBosses === 'function') { updateBosses(g, dt); if (!g.zdtm && (g.phase === 1 || g.krampus)) updateKrampus(g, dt); }   // V17: once he is here he finishes the job, even if you turned
  if (g.zdtm && typeof zdtmUpdateHumans === 'function') zdtmUpdateHumans(g, dt); else updateHumans(g, dt);
  updateNoises(g, dt);
  if (typeof updateStage === 'function') updateStage(g, dt);
  updateGrenades(g, dt); updateLipo(g, dt); updateRum(g, dt);
  updateBalls(g, dt);
  updateBullets(g, dt);
  if (typeof vsUpdate === 'function') vsUpdate(g, dt);
  updateChatter(g, dt);
  g.shake = Math.max(0, g.shake - dt * 22);
  for (const b of g.beams) b.t -= dt;
  g.beams = g.beams.filter((b) => b.t > 0);
  if (g.obstacles.some((o) => o.temp)) { for (const o of g.obstacles) if (o.temp) o.temp -= dt; const n0 = g.obstacles.length; g.obstacles = g.obstacles.filter((o) => !o.temp || o.temp > 0); if (g.obstacles.length < n0) { g.nav = buildNav(g.obstacles); g.fields.clear(); } }
  if (g.wx) Weather.update(g, dt);
  g.J = juiceLevel(g);
  updateDarts(g, dt);
  updateFx(g, dt);
  if (CONFIG.visual.footprints && !CONFIG.visual.low) trackPrints(g);
  g.zombies = g.zombies.filter((z) => !z.dead);

  const dur = CONFIG.run.durationSec;
  if (g.story || g.zdtm) { /* a run's stages end on their own terms (run.js / zdtm.js) */ }
  else if (g.phase === 1 && g.t >= dur && (!g.zantaSpawned || g.zantaDead)) {
    endRun(g, true, g.zantaSpawned ? 'You survived the full 10 minutes and took down ' + CONFIG.zanta.name + '.' : 'You survived the full 10 minutes.');
  } else if (g.phase === 2 && g.t >= dur) {
    endRun(g, false, 'Time ran out while you were a zombie.');
  } else if (g.phase === 2 && g.humans.length === 0) {
    if (g.chantT === undefined) {                    // the horde celebrates before the run ends
      g.chantT = 3.2; g.chantSay = 0;
      banner(g, 'ALL OF US, ALL OF US!', '#9be37b', 3.2);
    }
    g.chantT -= dt; g.chantSay -= dt;
    if (g.chantSay <= 0) {
      g.chantSay = 0.9;
      const near = g.zombies.filter((z) => z.state === 'active' || z.state === 'planted').sort((a, b) => (a.x - g.p.x) ** 2 + (a.y - g.p.y) ** 2 - (b.x - g.p.x) ** 2 - (b.y - g.p.y) ** 2).slice(0, 9);
      for (const z of near) say(g, z.x, z.y - z.r - 14, Math.random() < 0.5 ? 'All of Us!' : 'ALL OF US, ALL OF US!', '#9be37b');
      say(g, g.p.x, g.p.y - 30, 'All of Us, All of Us!', '#c9ffb0');
    }
    if (g.chantT <= 0) endRun(g, false, 'Every human was tagged. The horde wins early.');
  }
}

// ------------------------------------------------------------------ debug --
function skipTime(g, sec) {
  if (g.mode === 'end') return;
  g.t += sec;
  banner(g, 'DEBUG: +' + sec + 's', '#ffffff', 1.2);
}
function debugLevelUp(g) {
  if (g.mode === 'playing' && g.phase === 1) { g.xp = xpNeed(g); addXp(g, 0); }
}

function debugSpawn(g, type) {
  if (g.mode !== 'playing' || !CONFIG.zombies.types[type]) return;
  const z = spawnZombie(g, 220, 320, type); z.debug = true;   // debug zombies don't count toward the fixed population
  say(g, z.x, z.y - 20, 'spawned ' + type, '#fff');
}

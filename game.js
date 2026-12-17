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
function newGame() {
  const A = CONFIG.arena, P = CONFIG.player;
  const g = {
    obstacles: buildObstacles(),
    t: 0, phase: 1, mode: 'playing', // mode: playing | levelup | end
    p: {
      x: A.width / 2, y: A.height / 2, r: P.radius, dx: 1, dy: 0,
      antidote: false, armor: false, invuln: 0,
      eff: { speed: 0, rapid: 0, shield: 0, cloak: 0 },
      fireT: 0.3, blaster: 0, sockLvl: 0, sockT: 2, caneLvl: 0, caneA: 0,
      hp: P.zombieHp, downed: 0,
    },
    level: 1, xp: 0, choices: null,
    zombies: [], respawns: [], spawnT: 0,
    humans: [], humanRespawns: [],
    bullets: [], grenades: [], blasts: [], gems: [], presents: [],
    presentT: CONFIG.presents.firstSpawnSec,
    zanta: null, zantaSpawned: false, zantaDead: false,
    floaters: [], banner: null,
    kills: 0, tally: 0, humanSec: null, result: null, time: 0,
  };
  for (let i = 0; i < CONFIG.zombies.baseCount; i++) spawnZombie(g);
  return g;
}

function tagsLeft(g) { return CONFIG.player.baseTags + (g.p.antidote ? 1 : 0) + (g.p.armor ? 1 : 0); }
function say(g, x, y, text, color) { g.floaters.push({ x, y, text, color: color || '#fff', t: 1.3 }); }
function banner(g, text, color, sec) { g.banner = { text, color: color || '#fff', t: sec || 3 }; }

function pickWeighted(weights) {
  let total = 0; for (const k in weights) total += weights[k];
  let r = Math.random() * total;
  for (const k in weights) { r -= weights[k]; if (r <= 0) return k; }
  return Object.keys(weights)[0];
}

// -------------------------------------------------------------- zombies ----
function spawnZombie(g) {
  const Z = CONFIG.zombies;
  let w = Z.waves[0]; for (const s of Z.waves) if (g.t >= s.from) w = s;
  const type = pickWeighted(w.weights), def = Z.types[type];
  const pos = freeSpot(g, g.p.x, g.p.y, Z.spawnMinDist, Z.spawnMaxDist, def.radius);
  g.zombies.push({ type, x: pos.x, y: pos.y, r: def.radius, hp: def.hp, maxHp: def.hp, speed: def.speed,
    stun: 0, flash: 0, wa: rand(0, 6.28), wt: rand(0.5, 2), idle: false, caneT: 0, dead: false });
}

function zombieSpeedScale(g) { return 1 + CONFIG.zombies.speedScalePerMin * g.t / 60; }

function enemies(g) { return g.zanta ? g.zombies.concat([g.zanta]) : g.zombies; }

function nearestEnemy(g, x, y, maxR) {
  let best = null, bd = maxR * maxR;
  for (const z of g.zombies) {
    if (z.dead) continue;
    const d = (z.x - x) ** 2 + (z.y - y) ** 2;
    if (d < bd) { bd = d; best = z; }
  }
  const zt = g.zanta;
  if (zt) { const d = (zt.x - x) ** 2 + (zt.y - y) ** 2; if (d < bd) best = zt; }
  return best;
}

function damageEnemy(g, e, dmg, byPlayer) {
  if (e.dead) return;
  e.hp -= dmg; e.flash = 0.1;
  if (e.hp > 0) return;
  if (e.zanta) {
    e.dead = true; g.zanta = null; g.zantaDead = true;
    banner(g, 'ZANTA IS DOWN!', '#ffd166', 4);
    for (let i = 0; i < 12; i++) g.gems.push({ x: e.x + rand(-30, 30), y: e.y + rand(-30, 30), xp: 5 });
    return;
  }
  e.dead = true;
  g.respawns.push(g.t + CONFIG.zombies.respawnSec);
  if (byPlayer && g.phase === 1) {
    g.kills++;
    g.gems.push({ x: e.x, y: e.y, xp: CONFIG.zombies.types[e.type].xp });
    if (g.gems.length > CONFIG.xp.maxGems) g.gems.shift();
    if (Math.random() < CONFIG.presents.zombieDropChance) spawnPresent(g, e.x, e.y);
  }
}

function stunEnemy(e, sec, bossSec) {
  if (e.zanta) { if (CONFIG.zanta.stunnedBySocks) e.stun = Math.max(e.stun, bossSec); }
  else e.stun = Math.max(e.stun, sec);
}

function updateZombies(g, dt) {
  const Z = CONFIG.zombies, p = g.p, scale = zombieSpeedScale(g);
  // director: keep alive + pending at the growing target count
  const target = Math.min(Z.maxCount, Z.baseCount + Z.perMinute * g.t / 60);
  for (let i = g.respawns.length - 1; i >= 0; i--) if (g.respawns[i] <= g.t) g.respawns.splice(i, 1);
  g.spawnT -= dt;
  if (g.spawnT <= 0 && g.zombies.length + g.respawns.length < target) { spawnZombie(g); g.spawnT = 0.25; }

  for (const z of g.zombies) {
    if (z.dead) continue;
    z.flash = Math.max(0, z.flash - dt);
    if (z.stun > 0) { z.stun -= dt; continue; }
    let tx = null, ty = null;
    if (g.phase === 1) {
      if (p.eff.cloak <= 0) {
        const d2 = (p.x - z.x) ** 2 + (p.y - z.y) ** 2;
        if (d2 < Z.aggroRange * Z.aggroRange) { tx = p.x; ty = p.y; }
      }
    } else {
      let bd = Z.aggroRange * Z.aggroRange;
      for (const h of g.humans) {
        if (h.dead) continue;
        const d2 = (h.x - z.x) ** 2 + (h.y - z.y) ** 2;
        if (d2 < bd) { bd = d2; tx = h.x; ty = h.y; }
      }
    }
    let vx, vy;
    if (tx !== null) {
      const dx = tx - z.x, dy = ty - z.y, d = Math.hypot(dx, dy) || 1;
      vx = dx / d * z.speed * scale; vy = dy / d * z.speed * scale;
    } else {
      z.wt -= dt;
      if (z.wt <= 0) { z.wa = rand(0, 6.28); z.wt = rand(1, 3); z.idle = Math.random() < 0.4; }
      const s = z.idle ? 0 : z.speed * 0.35;
      vx = Math.cos(z.wa) * s; vy = Math.sin(z.wa) * s;
    }
    z.x += vx * dt; z.y += vy * dt;
  }
  // separation so the horde doesn't collapse into one dot
  const zs = g.zombies, n = zs.length;
  for (let i = 0; i < n; i++) {
    const a = zs[i]; if (a.dead) continue;
    for (let j = i + 1; j < n; j++) {
      const b = zs[j]; if (b.dead) continue;
      const dx = b.x - a.x, dy = b.y - a.y, min = (a.r + b.r) * 0.9;
      if (dx > min || dx < -min || dy > min || dy < -min) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (min - d) * 0.5 / d;
      a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push;
    }
  }
  for (const z of g.zombies) if (!z.dead) resolve(g, z);
}

function updateZanta(g, dt) {
  const Zc = CONFIG.zanta;
  if (!g.zantaSpawned && g.t >= CONFIG.run.zantaSpawnSec) {
    g.zantaSpawned = true;
    const A = CONFIG.arena, p = g.p;
    // start in the corner farthest from the player
    const cx = p.x < A.width / 2 ? A.width - 160 : 160, cy = p.y < A.height / 2 ? A.height - 160 : 160;
    const pos = freeSpot(g, cx, cy, 0, 120, Zc.radius);
    g.zanta = { zanta: true, x: pos.x, y: pos.y, r: Zc.radius, hp: Zc.hp, maxHp: Zc.hp, speed: Zc.speed, stun: 0, flash: 0, wa: 0, wt: 1, idle: false };
    banner(g, 'ZANTA APPROACHES! Take him down.', '#ff4d4d', 4);
  }
  const z = g.zanta; if (!z) return;
  z.flash = Math.max(0, z.flash - dt);
  if (z.stun > 0) { z.stun -= dt; return; }
  const p = g.p;
  let tx = null, ty = null;
  if (g.phase === 1) {
    if (p.eff.cloak <= 0) { tx = p.x; ty = p.y; }
  } else {
    let bd = Infinity;
    for (const h of g.humans) { if (h.dead) continue; const d2 = (h.x - z.x) ** 2 + (h.y - z.y) ** 2; if (d2 < bd) { bd = d2; tx = h.x; ty = h.y; } }
  }
  let vx = 0, vy = 0;
  if (tx !== null) {
    const dx = tx - z.x, dy = ty - z.y, d = Math.hypot(dx, dy) || 1;
    vx = dx / d * z.speed; vy = dy / d * z.speed;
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
  if (kind === 'antidote' || kind === 'armor') {
    if (tagsLeft(g) >= CONFIG.player.maxTags || p[kind]) { kind = 'shield'; }
    else { p[kind] = true; say(g, p.x, p.y - 20, kind === 'antidote' ? 'Antidote! +1 tag' : 'Body armor! +1 tag', '#7bdcb5'); return; }
  }
  p.eff[kind] = PU[kind].sec;
  const label = { speed: 'Speed boost!', rapid: 'Rapid fire!', shield: 'Shield!', cloak: 'Cloaked! Fire manually to reveal' }[kind];
  say(g, p.x, p.y - 20, label, kind === 'cloak' ? '#4dd2ff' : '#ffd166');
}

function spawnPresent(g, x, y) {
  if (g.presents.length >= CONFIG.presents.maxOnMap) return;
  const W = Object.assign({}, CONFIG.presents.weights);
  if (tagsLeft(g) >= CONFIG.player.maxTags) { delete W.antidote; delete W.armor; }
  g.presents.push({ x, y, kind: pickWeighted(W), life: CONFIG.presents.lifetimeSec, bob: rand(0, 6) });
}

function updatePresents(g, dt) {
  const P = CONFIG.presents, p = g.p;
  g.presentT -= dt;
  if (g.presentT <= 0) {
    g.presentT = rand(P.spawnEverySec[0], P.spawnEverySec[1]);
    const pos = freeSpot(g, p.x, p.y, 250, 1100, 14);
    spawnPresent(g, pos.x, pos.y);
  }
  for (let i = g.presents.length - 1; i >= 0; i--) {
    const pr = g.presents[i];
    pr.life -= dt; pr.bob += dt * 3;
    if (pr.life <= 0) { g.presents.splice(i, 1); continue; }
    if ((pr.x - p.x) ** 2 + (pr.y - p.y) ** 2 < (p.r + 16) ** 2) { applyPowerup(g, pr.kind); g.presents.splice(i, 1); }
  }
}

// ------------------------------------------------------------- weapons ----
function shoot(g, tx, ty) {
  const p = g.p, b = CONFIG.blasters[p.blaster];
  const base = Math.atan2(ty - p.y, tx - p.x);
  for (let i = 0; i < b.count; i++) {
    const a = base + (i - (b.count - 1) / 2) * b.spread + rand(-b.jitter, b.jitter);
    g.bullets.push({ x: p.x, y: p.y, vx: Math.cos(a) * b.speed, vy: Math.sin(a) * b.speed,
      life: b.range / b.speed, dmg: b.damage, pierce: b.pierce, owner: 'p', hit: [], color: b.color });
  }
  p.fireT = b.cooldown * (p.eff.rapid > 0 ? CONFIG.powerups.rapid.mult : 1);
}

function pointSegDist(px, py, ax, ay, bx, by) {
  const abx = bx - ax, aby = by - ay, l2 = abx * abx + aby * aby;
  const t = l2 ? clamp(((px - ax) * abx + (py - ay) * aby) / l2, 0, 1) : 0;
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

function updateWeapons(g, dt, inp) {
  const p = g.p, S = CONFIG.sock, C = CONFIG.cane;
  p.fireT -= dt;
  const cloaked = p.eff.cloak > 0;
  const b = CONFIG.blasters[p.blaster];

  // manual fire (works always; reveals a cloaked player)
  if (inp.firing && p.fireT <= 0) {
    let tx, ty;
    if (inp.aim) { tx = inp.aim.x; ty = inp.aim.y; }
    else {
      const e = nearestEnemy(g, p.x, p.y, 99999);
      if (e) { tx = e.x; ty = e.y; } else { tx = p.x + p.dx * 100; ty = p.y + p.dy * 100; }
    }
    shoot(g, tx, ty);
    if (cloaked) { p.eff.cloak = 0; say(g, p.x, p.y - 20, 'Revealed!', '#ff8888'); }
  } else if (!cloaked && p.fireT <= 0) {
    const e = nearestEnemy(g, p.x, p.y, b.range);
    if (e) shoot(g, e.x, e.y);
  }
  if (cloaked) return; // all auto weapons are off while cloaked

  if (p.sockLvl > 0) {
    p.sockT -= dt;
    if (p.sockT <= 0) {
      const e = nearestEnemy(g, p.x, p.y, S.range);
      if (e) {
        p.sockT = Math.max(1, S.cooldown + S.cooldownPerLevel * (p.sockLvl - 1));
        g.grenades.push({ x: p.x, y: p.y, tx: e.x, ty: e.y, life: 1.6 });
      } else p.sockT = 0.3;
    }
  }
  if (p.caneLvl > 0) {
    p.caneA += C.spinSpeed * dt;
    const len = C.length + C.lengthPerLevel * (p.caneLvl - 1), dmg = C.damage + C.damagePerLevel * (p.caneLvl - 1);
    for (const e of enemies(g)) {
      if (e.dead || (e.caneT || 0) > g.t) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > len + e.r + 8) continue;
      for (let k = 0; k < 2; k++) {
        const a = p.caneA + k * Math.PI;
        if (pointSegDist(e.x, e.y, p.x, p.y, p.x + Math.cos(a) * len, p.y + Math.sin(a) * len) < e.r + 7) {
          e.caneT = g.t + C.hitCooldown;
          damageEnemy(g, e, dmg, true);
          if (!e.zanta && d > 0) { e.x += (e.x - p.x) / d * C.knockback; e.y += (e.y - p.y) / d * C.knockback; }
          break;
        }
      }
    }
  }
}

function updateGrenades(g, dt) {
  const S = CONFIG.sock, p = g.p;
  for (let i = g.grenades.length - 1; i >= 0; i--) {
    const gr = g.grenades[i];
    gr.life -= dt;
    const dx = gr.tx - gr.x, dy = gr.ty - gr.y, d = Math.hypot(dx, dy);
    const step = S.speed * dt;
    if (d > step) { gr.x += dx / d * step; gr.y += dy / d * step; }
    if (d <= step || gr.life <= 0) {
      const lvl = Math.max(1, p.sockLvl);
      const r = S.radius + S.radiusPerLevel * (lvl - 1), dmg = S.damage + S.damagePerLevel * (lvl - 1);
      g.blasts.push({ x: gr.x, y: gr.y, r, t: 0.45, max: 0.45 });
      for (const e of enemies(g)) {
        if (e.dead) continue;
        if (Math.hypot(e.x - gr.x, e.y - gr.y) < r + e.r) { stunEnemy(e, S.stunSec, S.bossStunSec); damageEnemy(g, e, dmg, true); }
      }
      g.grenades.splice(i, 1);
    }
  }
  for (let i = g.blasts.length - 1; i >= 0; i--) { g.blasts[i].t -= dt; if (g.blasts[i].t <= 0) g.blasts.splice(i, 1); }
}

function updateBullets(g, dt) {
  const A = CONFIG.arena, H = CONFIG.humans, p = g.p, es = enemies(g);
  for (const b of g.bullets) {
    if (b.dead) continue;
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0 || b.x < 0 || b.y < 0 || b.x > A.width || b.y > A.height || pointBlocked(g, b.x, b.y)) { b.dead = true; continue; }
    if (b.owner === 'p') {
      for (const e of es) {
        if (e.dead || b.hit.includes(e)) continue;
        if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < (e.r + 4) ** 2) {
          b.hit.push(e); damageEnemy(g, e, b.dmg, true);
          if (b.pierce-- <= 0) { b.dead = true; break; }
        }
      }
    } else {
      for (const e of es) {
        if (e.dead) continue;
        if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < (e.r + 4) ** 2) { damageEnemy(g, e, b.dmg, false); b.dead = true; break; }
      }
      if (!b.dead && g.phase === 2 && p.downed <= 0 && p.invuln <= 0 && (p.x - b.x) ** 2 + (p.y - b.y) ** 2 < (p.r + 4) ** 2) {
        b.dead = true; p.hp -= H.bulletDamage;
        if (p.hp <= 0) { p.downed = CONFIG.player.zombieDownedSec; say(g, p.x, p.y - 20, 'Shot down! Back in ' + p.downed + 's', '#ff8888'); }
      }
    }
  }
  g.bullets = g.bullets.filter((b) => !b.dead);
}

// -------------------------------------------------- player: phase 1 (human)
function tagPlayer(g, byZanta) {
  const p = g.p, P = CONFIG.player;
  if (p.invuln > 0 || p.eff.shield > 0 || p.eff.cloak > 0) return;
  if (byZanta && CONFIG.zanta.ignoresArmor) { becomeZombie(g, true); return; }
  if (p.antidote) { p.antidote = false; say(g, p.x, p.y - 20, 'Antidote used!', '#ff9ecb'); }
  else if (p.armor) { p.armor = false; say(g, p.x, p.y - 20, 'Body armor broke!', '#9bb7ff'); }
  else { becomeZombie(g, false); return; }
  p.invuln = P.invulnAfterTagSec;
  for (const z of g.zombies) {
    const d = Math.hypot(z.x - p.x, z.y - p.y);
    if (d < 140 && d > 0) { z.stun = Math.max(z.stun, 1); z.x += (z.x - p.x) / d * 60; z.y += (z.y - p.y) / d * 60; }
  }
}

function becomeZombie(g, byZanta) {
  const p = g.p, P = CONFIG.player;
  g.phase = 2; g.humanSec = g.t;
  p.antidote = false; p.armor = false;
  for (const k in p.eff) p.eff[k] = 0;
  p.hp = P.zombieHp; p.downed = 1.5; p.invuln = 3;
  g.gems = []; g.presents = []; g.grenades = []; g.bullets = [];
  for (let i = 0; i < CONFIG.humans.count; i++) g.humans.push(makeHuman(g));
  banner(g, byZanta ? 'ZANTA TAGGED YOU! You are a zombie now.' : 'TAGGED! You are a zombie now. Hunt the humans!', '#7bdc7b', 3);
  if (g.t >= CONFIG.run.durationSec) endRun(g, false, byZanta ? 'Zanta got you in overtime.' : 'Tagged in overtime.');
}

function makeHuman(g) {
  const pos = freeSpot(g, g.p.x, g.p.y, 600, 1500, CONFIG.humans.radius);
  return { x: pos.x, y: pos.y, r: CONFIG.humans.radius, dead: false, shootT: rand(0.3, 1), wa: rand(0, 6.28), wt: rand(1, 3), side: Math.random() < 0.5 ? 1 : -1 };
}

function updateHumanPlayer(g, dt, inp) {
  const p = g.p, P = CONFIG.player;
  for (const k in p.eff) p.eff[k] = Math.max(0, p.eff[k] - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  const m = Math.hypot(inp.mx, inp.my);
  if (m > 0.05) { p.dx = inp.mx / m; p.dy = inp.my / m; }
  const sp = P.speed * (p.eff.speed > 0 ? CONFIG.powerups.speed.mult : 1);
  p.x += inp.mx * sp * dt; p.y += inp.my * sp * dt;
  resolve(g, p);

  // XP gems
  for (let i = g.gems.length - 1; i >= 0; i--) {
    const gem = g.gems[i], dx = p.x - gem.x, dy = p.y - gem.y, d = Math.hypot(dx, dy);
    if (d < P.magnetRadius) { const s = CONFIG.xp.gemMagnetSpeed * dt; gem.x += dx / (d || 1) * s; gem.y += dy / (d || 1) * s; }
    if (d < p.r + 8) { g.gems.splice(i, 1); addXp(g, gem.xp); }
  }
  updatePresents(g, dt);
  updateWeapons(g, dt, inp);

  // contact with zombies / Zanta
  if (g.phase === 1) {
    for (const z of g.zombies) {
      if (z.dead || z.stun > 0) continue;
      if ((z.x - p.x) ** 2 + (z.y - p.y) ** 2 < (z.r + p.r - 2) ** 2) { tagPlayer(g, false); if (g.phase !== 1) break; }
    }
    const zt = g.zanta;
    if (g.phase === 1 && zt && (zt.x - p.x) ** 2 + (zt.y - p.y) ** 2 < (zt.r + p.r - 2) ** 2) tagPlayer(g, true);
  }
}

// ------------------------------------------------- player: phase 2 (zombie)
function updateZombiePlayer(g, dt, inp) {
  const p = g.p, P = CONFIG.player;
  p.invuln = Math.max(0, p.invuln - dt);
  if (p.downed > 0) {
    p.downed -= dt;
    if (p.downed <= 0) {
      if (p.hp <= 0) { const pos = freeSpot(g, p.x, p.y, 500, 1400, p.r); p.x = pos.x; p.y = pos.y; p.hp = P.zombieHp; p.invuln = P.zombieInvulnSec; }
    }
    return;
  }
  const m = Math.hypot(inp.mx, inp.my);
  if (m > 0.05) { p.dx = inp.mx / m; p.dy = inp.my / m; }
  p.x += inp.mx * P.zombieSpeed * dt; p.y += inp.my * P.zombieSpeed * dt;
  resolve(g, p);
  for (const h of g.humans) {
    if (h.dead) continue;
    if ((h.x - p.x) ** 2 + (h.y - p.y) ** 2 < (h.r + p.r) ** 2) tagHuman(g, h, true);
  }
}

function tagHuman(g, h, byPlayer) {
  h.dead = true;
  g.humanRespawns.push(g.t + CONFIG.humans.respawnSec);
  if (byPlayer) { g.tally++; say(g, h.x, h.y - 16, 'TAGGED! +1', '#7bdc7b'); }
}

function updateHumans(g, dt) {
  const H = CONFIG.humans, p = g.p;
  for (let i = g.humanRespawns.length - 1; i >= 0; i--) {
    if (g.humanRespawns[i] <= g.t) { g.humanRespawns.splice(i, 1); g.humans.push(makeHuman(g)); }
  }
  for (const h of g.humans) {
    if (h.dead) continue;
    h.shootT -= dt;
    let best = null, bd = Infinity;
    for (const z of enemies(g)) {
      if (z.dead) continue;
      const d2 = (z.x - h.x) ** 2 + (z.y - h.y) ** 2;
      if (d2 < bd) { bd = d2; best = z; }
    }
    if (p.downed <= 0) {
      const d2 = (p.x - h.x) ** 2 + (p.y - h.y) ** 2;
      if (d2 < bd) { bd = d2; best = p; }
    }
    const d = Math.sqrt(bd);
    let vx = 0, vy = 0;
    if (best && d < H.fleeRange) {
      const dx = (h.x - best.x) / (d || 1), dy = (h.y - best.y) / (d || 1);
      vx = (dx - dy * h.side * 0.6) * H.speed; vy = (dy + dx * h.side * 0.6) * H.speed;
    } else {
      h.wt -= dt;
      if (h.wt <= 0) { h.wa = rand(0, 6.28); h.wt = rand(1, 3); }
      vx = Math.cos(h.wa) * H.speed * 0.4; vy = Math.sin(h.wa) * H.speed * 0.4;
    }
    if (best && d < H.shootRange && h.shootT <= 0) {
      const a = Math.atan2(best.y - h.y, best.x - h.x);
      g.bullets.push({ x: h.x, y: h.y, vx: Math.cos(a) * H.bulletSpeed, vy: Math.sin(a) * H.bulletSpeed, life: 0.9, dmg: H.bulletDamage, pierce: 0, owner: 'h', hit: [], color: '#9bd1ff' });
      h.shootT = H.shootCooldown + rand(0, 0.3);
    }
    const prevX = h.x, prevY = h.y;
    h.x += vx * dt; h.y += vy * dt;
    resolve(g, h);
    if (Math.abs(h.x - prevX - vx * dt) + Math.abs(h.y - prevY - vy * dt) > 0.5) h.side = -h.side; // bumped into something: try the other way round
  }
  // zombies (and Zanta) tag humans
  for (const h of g.humans) {
    if (h.dead) continue;
    for (const z of enemies(g)) {
      if (z.dead || z.stun > 0) continue;
      if ((z.x - h.x) ** 2 + (z.y - h.y) ** 2 < (z.r + h.r) ** 2) { tagHuman(g, h, false); break; }
    }
  }
  g.humans = g.humans.filter((h) => !h.dead);
}

// ------------------------------------------------------------- XP / level --
function addXp(g, n) {
  g.xp += n;
  if (g.mode === 'playing' && g.xp >= CONFIG.xp.levelNeeded(g.level)) levelUp(g);
}

function levelUp(g) {
  g.xp -= CONFIG.xp.levelNeeded(g.level);
  g.level++;
  g.choices = pickChoices(g);
  g.mode = 'levelup';
}

function pickChoices(g) {
  const U = CONFIG.upgrades, p = g.p, pool = [];
  const add = (id, title, desc) => pool.push({ id, title: title || U[id].title, desc: desc || U[id].desc, weight: U[id].weight });
  if (p.blaster < CONFIG.blasters.length - 1) { const nb = CONFIG.blasters[p.blaster + 1]; add('blaster', nb.name, 'Blaster upgrade: faster, harder-hitting'); }
  if (p.sockLvl < CONFIG.sock.maxLevel) add('sock', p.sockLvl ? 'Sock Grenade Lv ' + (p.sockLvl + 1) : 'Sock Grenade', p.sockLvl ? 'Bigger blast, more damage, faster' : U.sock.desc);
  if (p.caneLvl < CONFIG.cane.maxLevel) add('cane', p.caneLvl ? 'Candy Cane Lv ' + (p.caneLvl + 1) : 'Candy Cane', p.caneLvl ? 'Longer reach, more damage' : U.cane.desc);
  if (tagsLeft(g) < CONFIG.player.maxTags) { if (!p.antidote) add('antidote'); if (!p.armor) add('armor'); }
  add('cloak'); add('speed'); add('rapid'); add('shield');
  const out = [];
  while (out.length < 3 && pool.length) {
    let total = 0; for (const c of pool) total += c.weight;
    let r = Math.random() * total, idx = 0;
    for (; idx < pool.length - 1; idx++) { r -= pool[idx].weight; if (r <= 0) break; }
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

function chooseUpgrade(g, i) {
  if (g.mode !== 'levelup' || !g.choices || !g.choices[i]) return;
  const id = g.choices[i].id, p = g.p;
  if (id === 'blaster') p.blaster++;
  else if (id === 'sock') { p.sockLvl++; p.sockT = 0.5; }
  else if (id === 'cane') p.caneLvl++;
  else applyPowerup(g, id);
  g.choices = null; g.mode = 'playing';
  if (g.xp >= CONFIG.xp.levelNeeded(g.level)) levelUp(g);
}

// ------------------------------------------------------------------ end ----
function endRun(g, win, reason) {
  if (g.mode === 'end') return;
  g.mode = 'end';
  const dur = CONFIG.run.durationSec;
  g.result = { win, reason, tally: g.tally, humanSec: win ? Math.max(g.t, dur) : (g.humanSec == null ? g.t : g.humanSec), saved: false };
}

// ---------------------------------------------------------------- update ---
function updateGame(g, dt, inp) {
  if (g.mode !== 'playing') return;
  g.t += dt;
  if (g.banner) { g.banner.t -= dt; if (g.banner.t <= 0) g.banner = null; }
  for (const f of g.floaters) { f.t -= dt; f.y -= 28 * dt; }
  g.floaters = g.floaters.filter((f) => f.t > 0);

  if (g.phase === 1) updateHumanPlayer(g, dt, inp); else updateZombiePlayer(g, dt, inp);
  if (g.mode === 'end') return;
  updateZombies(g, dt);
  updateZanta(g, dt);
  if (g.phase === 2) updateHumans(g, dt);
  updateGrenades(g, dt);
  updateBullets(g, dt);
  g.zombies = g.zombies.filter((z) => !z.dead);

  const dur = CONFIG.run.durationSec;
  if (g.phase === 1 && g.t >= dur && (!g.zantaSpawned || g.zantaDead)) {
    endRun(g, true, g.zantaSpawned ? 'You survived the full 10 minutes and took down Zanta.' : 'You survived the full 10 minutes.');
  } else if (g.phase === 2 && g.t >= dur) {
    endRun(g, false, 'Time ran out while you were a zombie.');
  }
}

// ------------------------------------------------------------------ debug --
function skipTime(g, sec) {
  if (g.mode === 'end') return;
  g.t += sec;
  banner(g, 'DEBUG: +' + sec + 's', '#ffffff', 1.2);
}
function debugLevelUp(g) {
  if (g.mode === 'playing' && g.phase === 1) { g.xp = CONFIG.xp.levelNeeded(g.level); addXp(g, 0); }
}

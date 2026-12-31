'use strict';
// Survivors-style layer (pure logic, no DOM):
//  - passive items and extra auto-weapons in limited slots, offered on level-up
//  - evolutions: a maxed weapon + its partner passive evolves when you open a chest
//  - elite zombies carry treasure chests (slot-machine reveal of 1 / 3 / 5 items)
//  - breakable candy-cane lamp posts drop pickups (cocoa, magnet, snow globe freeze, Christmas miracle, coins)
//  - candy coins (bonus Brains), a conga-line swarm event, gem merging, reroll / skip / banish

function vsInit(g) {
  const V = CONFIG.vs;
  g.mods = Object.assign({ stamina: 1, stamRegen: 1 }, g.mods);   // own copy: passives change it during the run
  g.inv = { w: {}, p: {} };            // extra weapon levels / passive levels by id
  g.evo = {};                          // evolved weapon ids
  g.banished = {};
  g.rerolls = V.rerolls; g.skips = V.skips; g.banishes = V.banishes; g.banishMode = false;
  g.coins = 0; g.chests = []; g.pickups = []; g.snowballs = []; g.sentries = []; g.lamps = [];
  g.eliteT = V.elite.firstSec; g.congaT = V.conga.firstSec; g.auraT = 0; g.snowT = 1.5; g.sentryT = 3;
  for (let i = 0; i < ((g.stage && g.stage.lamps) || V.lamps.count); i++) spawnLamp(g);
}

const isWeaponMax = (g, id) => id === 'sock' ? g.p.sockLvl >= CONFIG.sock.maxLevel : id === 'cane' ? g.p.caneLvl >= CONFIG.cane.maxLevel : (g.inv.w[id] || 0) >= CONFIG.vs.weapons[id].max;
const hasWeapon = (g, id) => id === 'sock' ? g.p.sockLvl > 0 : id === 'cane' ? g.p.caneLvl > 0 : (g.inv.w[id] || 0) > 0;
function weaponCount(g) { let n = 1; for (const id of ['sock', 'cane', ...Object.keys(CONFIG.vs.weapons)]) if (hasWeapon(g, id)) n++; return n; }
function passiveCount(g) { return Object.keys(g.inv.p).length; }

// ---------------------------------------------------------------- level-up ----
// Extra choices for the level-up pool. `add(id, title, desc, weight)`.
function vsChoices(g, add) {
  const V = CONFIG.vs, wFull = weaponCount(g) >= V.maxWeapons, pFull = passiveCount(g) >= V.maxPassives;
  for (const id in V.weapons) {
    const W = V.weapons[id], lv = g.inv.w[id] || 0;
    if (W.off) continue;                              // not in this theme
    if (lv >= W.max || (lv === 0 && wFull)) continue;
    add('w:' + id, lv ? W.name + ' Lv ' + upTo(lv, W.max) : 'NEW: ' + W.name, lv ? W.up : W.desc, 1.1);
  }
  for (const id in V.passives) {
    const P = V.passives[id], lv = g.inv.p[id] || 0;
    if (P.noNinja && g.char && g.char.ninja) continue;   // no blaster, nothing to load
    if (lv >= P.max || (lv === 0 && pFull)) continue;
    add('p:' + id, lv ? P.name + ' Lv ' + upTo(lv, P.max) : P.name, perLevel(P.desc, upTo(lv, P.max) - lv) + evoHint(g, id), 1);
  }
}
// Only hint at an evolution once you actually own the weapon: "(evolves Snowball Flinger)" on a
// Snow Globe card read like a snowball power-up to players who didn't have the flinger yet.
function evoHint(g, pid) {
  const e = CONFIG.vs.evolutions.find((x) => x.passive === pid);
  return e && hasWeapon(g, e.weapon) ? ' Max both to evolve your ' + weaponName(e.weapon) + '.' : '';
}
function weaponName(id) { return id === 'sock' ? 'Sock Grenade' : id === 'cane' ? CONFIG.words.cane : CONFIG.vs.weapons[id].name; }

// returns true if it handled the id
function vsApply(g, id, n) {      // n = how many levels: one, unless it is a level-up card
  if (id.startsWith('w:')) { const k = id.slice(2); g.inv.w[k] = Math.min(CONFIG.vs.weapons[k].max, (g.inv.w[k] || 0) + (n || 1)); return true; }
  if (id.startsWith('p:')) { const k = id.slice(2); for (let i = 0; i < (n || 1) && (!i || g.inv.p[k] < CONFIG.vs.passives[k].max); i++) addPassive(g, k); return true; }
  return false;
}
function addPassive(g, id) {
  const P = CONFIG.vs.passives[id];
  g.inv.p[id] = (g.inv.p[id] || 0) + 1;
  for (const k in P.mods) {
    const v = P.mods[k];
    if (k === 'reload') g.mods.reload *= 1 - v; else g.mods[k] = (g.mods[k] || 1) * (1 + v);
  }
}

function rerollChoices(g) { if (g.mode !== 'levelup' || g.rerolls <= 0 || g.spChoice) return; g.rerolls--; g.choices = pickChoices(g); g.banishMode = false; }
function skipLevel(g) {
  if (g.mode !== 'levelup' || g.skips <= 0 || g.spChoice) return;
  g.skips--; g.coins += CONFIG.vs.coins.skipCoins; g.choices = null; g.mode = 'playing'; g.banishMode = false;
  say(g, g.p.x, g.p.y - 30, '+' + CONFIG.vs.coins.skipCoins + ' ' + CONFIG.words.coins, '#ffd166');
}
function toggleBanish(g) { if (g.mode === 'levelup' && g.banishes > 0 && !g.spChoice) g.banishMode = !g.banishMode; }
function banishChoice(g, i) {
  const c = g.choices && g.choices[i]; if (!c || g.banishes <= 0) return;
  g.banishes--; g.banished[c.id] = true; g.banishMode = false;
  g.choices = pickChoices(g);
}

// ----------------------------------------------------------------- elites ----
function spawnElite(g) {
  const V = CONFIG.vs.elite, types = ['basic', 'fast', 'noodle', 'shield'].filter((t) => g.t >= CONFIG.zombies.types[t].fromSec);
  const z = spawnZombie(g, 500, 900, pick(types));
  z.elite = true; z.hp = z.maxHp = Math.ceil(z.maxHp * V.hpMult + g.t / 60 * V.hpPerMin); z.r = Math.round(z.r * V.radiusMult); z.speed *= V.speedMult;
  z.debug = true;                  // not part of the fixed population count
  banner(g, 'An ELITE zombie appeared - it carries a treasure chest!', '#ffd166', 3.5); sfx(g, 'announce'); introduce(g, 'elite');
}

function eliteDown(g, z) {
  z.dead = true;
  g.chests.push({ x: z.x, y: z.y, bob: 0 });
  confetti(g, z.x, z.y, 40, 280, 0.9, undefined, 0, ['#ffd166', '#fff3a0', '#ffffff']); shake(g, 5);
  say(g, z.x, z.y - 30, 'TREASURE CHEST!', '#ffd166');
  for (let i = 0; i < 6; i++) g.gems.push({ x: z.x + rand(-30, 30), y: z.y + rand(-30, 30), xp: 3 });
}

function openChest(g) {
  const V = CONFIG.vs, roll = Math.random(), n = roll < V.chest.five ? 5 : roll < V.chest.five + V.chest.three ? 3 : 1;
  const items = [];
  for (let i = 0; i < n; i++) items.push(chestItem(g));
  const coins = V.chest.coins * n + Math.floor(rand(0, 10));
  g.coins += coins;
  g.chestOpen = { items, coins, t: 0, n }; sfx(g, items.some((it) => it.evo) ? 'evolve' : 'chest');
  g.mode = 'chest';
}
function chestItem(g) {
  // 1. evolution if one is ready
  for (const e of CONFIG.vs.evolutions) {
    if (!g.evo[e.weapon] && isWeaponMax(g, e.weapon) && g.inv.p[e.passive]) {
      g.evo[e.weapon] = true;
      return { title: e.name, desc: e.desc, evo: true };
    }
  }
  // 2. level up something you own
  const opts = [];
  if (!isWeaponMax(g, 'sock') && hasWeapon(g, 'sock')) opts.push(['sock', 'Sock Grenade']);
  if (!isWeaponMax(g, 'cane') && hasWeapon(g, 'cane')) opts.push(['cane', CONFIG.words.cane]);
  for (const id in g.inv.w) if (!isWeaponMax(g, id)) opts.push(['w:' + id, CONFIG.vs.weapons[id].name]);
  for (const id in g.inv.p) if (g.inv.p[id] < CONFIG.vs.passives[id].max) opts.push(['p:' + id, CONFIG.vs.passives[id].name]);
  if (opts.length) {
    const [id, name] = pick(opts);
    const lv = () => (id === 'sock' ? g.p.sockLvl : id === 'cane' ? g.p.caneLvl : id[0] === 'w' ? g.inv.w[id.slice(2)] : g.inv.p[id.slice(2)]) || 0, was = lv();
    if (id === 'sock') g.p.sockLvl++; else if (id === 'cane') g.p.caneLvl++; else vsApply(g, id);
    return { title: name, desc: 'Lv ' + was + ' \u2192 ' + lv() };       // V27: so the next card's level is no surprise
  }
  g.coins += 25;
  return { title: CONFIG.words.coinTitle, desc: '+25 ' + CONFIG.words.coins };
}
function closeChest(g) { if (g.mode === 'chest' && g.chestOpen && g.chestOpen.t > 0.8) { g.chestOpen = null; g.mode = 'playing'; if (g.choices && !g.spChoice) g.choices = pickChoices(g); } }      // V27: cards that were waiting still showed the old levels

// ------------------------------------------------------- lamps & pickups ----
function spawnLamp(g) {
  const A = CONFIG.arena;
  for (let k = 0; k < 30; k++) {
    const x = rand(80, A.width - 80), y = rand(80, A.height - 80);
    if (pointBlocked(g, x, y) || Math.hypot(x - g.p.x, y - g.p.y) < 220) continue;
    if (g.lamps.some((l) => Math.hypot(l.x - x, l.y - y) < 220)) continue;
    g.lamps.push({ x, y, hp: CONFIG.vs.lamps.hp, flick: rand(0, 6) });
    return;
  }
}
function breakLamp(g, l) {
  l.dead = true;
  confetti(g, l.x, l.y - 18, 18, 200, 0.6, undefined, 0, ['#ffffff', '#c8102e', '#fff3a0']);
  say(g, l.x, l.y - 34, 'CRASH!', '#fff3a0'); sfx(g, 'crash');
  if (!g.zdtm) dropPickup(g, l.x, l.y, pickWeighted(CONFIG.vs.lamps.drops));      // ZTDM: light only, no power-ups
  g.lampRespawn = (g.lampRespawn || 0) + 1;
}
function dropPickup(g, x, y, kind) {
  if (kind === 'gem') { g.gems.push({ x, y, xp: 5 }); return; }
  g.pickups.push({ x, y, kind, life: 40, bob: rand(0, 6) });
}
function hitLamps(g, x, y, r) {             // darts / socks / canes break lamps
  for (const l of g.lamps) if (!l.dead && (l.x - x) ** 2 + (l.y - 8 - y) ** 2 < (r + 9) ** 2) { if (--l.hp <= 0) breakLamp(g, l); return true; }
  return false;
}
function applyPickup(g, kind) {
  const p = g.p, V = CONFIG.vs.pickups;
  sfx(g, { freeze: 'freeze', miracle: 'miracle', coin1: 'coin', coins: 'coin' }[kind] || 'pickup');
  if (kind === 'cocoa') { p.stam = CONFIG.player.stamina.max * g.mods.stamina; p.exh = false; p.eff.speed = Math.max(p.eff.speed, V.cocoaSpeedSec); say(g, p.x, p.y - 28, CONFIG.words.cocoa, '#ffb36b'); }
  else if (kind === 'magnet') { g.vacuum = 1.5; say(g, p.x, p.y - 28, CONFIG.words.magnet, '#7bdcb5'); }
  else if (kind === 'freeze') {
    for (const z of g.zombies) if (z.state === 'active') { z.stun = Math.max(z.stun, V.freezeSec); z.frozen = V.freezeSec; }
    if (g.zanta) g.zanta.stun = Math.max(g.zanta.stun, V.freezeSec * 0.5);
    for (const b of g.bosses || []) if (!b.air) b.stun = Math.max(b.stun, V.freezeSec * 0.4);
    banner(g, CONFIG.words.freeze, '#bfe8ff', 2); g.frostT = V.freezeSec; shake(g, 3);
  } else if (kind === 'miracle') {
    let n = 0;
    for (const z of g.zombies) {
      if (z.state !== 'active' || CONFIG.zombies.types[z.type].immortal) continue;
      if ((z.x - p.x) ** 2 + (z.y - p.y) ** 2 > V.miracleRadius ** 2) continue;
      if (z.elite) { damageEnemy(g, z, z.hp, true); continue; }
      z.hp = 0; reward(g, z, true); if (z.conga) z.dead = true; else goOut(g, z); n++;
    }
    banner(g, CONFIG.words.miracle + ' ' + n + ' bandanas off!', '#fff3a0', 2.5); g.flashT = 0.6; shake(g, 8);
    confetti(g, p.x, p.y, 120, 520, 1.2);
  } else if (kind === 'coin1') { g.coins++; }
  else if (kind === 'coins') { g.coins += V.coinBag; say(g, p.x, p.y - 28, '+' + V.coinBag + ' ' + CONFIG.words.coins, '#ffd166'); }
}

// ------------------------------------------------------------------ conga ----
// V17: one real line. It comes in past you, snakes once round the map, and dances off again.
// The route is worked out up front (pushed clear of trees and gifts); each dancer follows it a step behind the last.
function congaRoute(g) {
  const A = CONFIG.arena, C = CONFIG.vs.conga, p = g.p, cx = A.width / 2, cy = A.height / 2, rx = cx - 330, ry = cy - 330, dir = Math.random() < 0.5 ? 1 : -1;
  const px = clamp(p.x + rand(-60, 60), 60, A.width - 60), py = clamp(p.y + rand(-60, 60), 60, A.height - 60);
  const edge = (x, y) => { const e = [[x, -120, y], [x, A.height + 120, A.height - y], [-120, y, x], [A.width + 120, y, A.width - x]].sort((a, b) => a[2] - b[2])[0]; return { x: e[0], y: e[1] }; };
  const a0 = Math.atan2((py - cy) / ry, (px - cx) / rx), k0 = Math.min(1, Math.hypot((px - cx) / rx, (py - cy) / ry));
  let pts = [edge(px, py), { x: px, y: py }];
  for (let i = 1; i <= 40; i++) { const u = i / 40, k = k0 + (1 - k0) * Math.min(1, u / 0.15), a = a0 + dir * u * 6.283; pts.push({ x: cx + Math.cos(a) * rx * k, y: cy + Math.sin(a) * ry * k }); }
  pts.push(edge(pts[41].x, pts[41].y));
  const even = (src, gap) => {                           // same route, evenly spaced points
    const out = [src[0]]; let need = gap;
    for (let i = 1; i < src.length; i++) {
      let a = src[i - 1]; const b = src[i]; let d = Math.hypot(b.x - a.x, b.y - a.y);
      while (d >= need) { const t = need / d; a = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; out.push(a); d -= need; need = gap; }
      need -= d;
    }
    return out;
  };
  const smooth = (src, n) => { for (; n > 0; n--) src = src.map((q, i) => (i && i < src.length - 1 ? { x: (src[i - 1].x + q.x * 2 + src[i + 1].x) / 4, y: (src[i - 1].y + q.y * 2 + src[i + 1].y) / 4 } : q)); return src; };
  pts = smooth(even(pts, 12), 40);
  pts = pts.map((q, i) => {                              // the snaking
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = Math.sin(i * 12 / C.snakeLen * 6.283) * C.snake * Math.min(1, i / 30, (pts.length - 1 - i) / 30);
    return { x: q.x - (b.y - a.y) / d * w, y: q.y + (b.x - a.x) / d * w };
  });
  for (let n = 0; n < 6; n++) {                          // round the trees, then smooth out the corners
    for (const q of pts) { q.r = 20; for (const o of g.obstacles) if (!(q.x + 20 < o.bx - 2 || q.x - 20 > o.bx + o.bw + 2 || q.y + 20 < o.by - 2 || q.y - 20 > o.by + o.bh + 2)) pushOut(q, o); }
    if (n < 5) pts = smooth(pts, 3);
  }
  return even(pts, 10);
}
function startConga(g) {
  const C = CONFIG.vs.conga, route = congaRoute(g), n = C.length + Math.floor(g.t / 120) * 2;
  for (let i = 0; i < n; i++) {
    const z = spawnZombie(g, 0, 0, g.t > 200 && i % 4 === 0 ? 'fast' : 'basic');
    z.conga = true; z.debug = true; z.state = 'active'; z.ci = i; z.route = route; z.ct = 0; z.cs = -i * C.gap;
    congaPlace(g, z, 0);
  }
  banner(g, 'CONGA LINE INCOMING!', '#ff8cf0', 3); sfx(g, 'conga'); introduce(g, 'conga');
  for (const z of g.zombies) if (z.conga && z.ci === 0) say(g, z.x, z.y, 'da da da da da da DA!', '#ff8cf0');
}
function congaPlace(g, z) {
  const R = z.route, f = z.cs / 10, i = clamp(Math.floor(f), 0, R.length - 2), a = R[i], b = R[i + 1], u = f - i, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
  const w = Math.sin(g.t * 8 + z.ci) * 5;                // shimmy
  z.x = a.x + dx * u - dy / d * w; z.y = a.y + dy * u + dx / d * w;
  z.face = Math.atan2(dy, dx) + Math.sin(g.t * 10 + z.ci) * 0.4;
}
// Stunned dancers drop back, then hurry to catch up with their place in the line
function updateConga(g, z, dt) {
  const C = CONFIG.vs.conga; if (!z.route) { z.dead = true; return; }
  z.ct += dt;
  if (z.t0 === undefined) z.t0 = g.t;
  z.cs = Math.min((g.t - z.t0) * C.speed - z.ci * C.gap, z.cs + C.speed * 1.6 * dt);
  if (z.cs >= (z.route.length - 1) * 10) { z.dead = true; return; }
  congaPlace(g, z); resolve(g, z);
}

// ---------------------------------------------------------------- weapons ----
function updateVsWeapons(g, dt) {
  const p = g.p, V = CONFIG.vs.weapons;
  if (g.phase !== 1 || p.eff.cloak > 0 || p.stunT > 0) return;
  // Snowball Flinger
  const sl = g.inv.w.snowball || 0;
  if (sl) {
    g.snowT -= dt;
    if (g.snowT <= 0) {
      const S = V.snowball, evo = g.evo.snowball, cands = [];
      for (const z of enemies(g)) if (isTarget(z) && (z.x - p.x) ** 2 + (z.y - p.y) ** 2 < S.range * S.range) cands.push(z);
      if (cands.length) {
        const n = S.count + Math.floor(sl / 2) + (evo ? 2 : 0);
        for (let i = 0; i < n; i++) {
          const t = cands[Math.floor(Math.random() * cands.length)];
          const tx = t.x + rand(-20, 20), ty = t.y + rand(-20, 20), d = Math.hypot(tx - p.x, ty - p.y);
          g.snowballs.push({ x: p.x, y: p.y, sx: p.x, sy: p.y, tx, ty, t: 0, dur: Math.max(0.25, d / S.speed), big: evo });
        }
        g.snowT = Math.max(0.6, S.cooldown - S.cdPerLevel * (sl - 1)) / g.mods.fire;
      } else g.snowT = 0.3;
    }
  }
  for (const s of g.snowballs) {
    s.t += dt; const k = Math.min(1, s.t / s.dur);
    s.x = s.sx + (s.tx - s.sx) * k; s.y = s.sy + (s.ty - s.sy) * k; s.h = Math.sin(k * Math.PI) * 40;
    if (k >= 1) {
      s.done = true;
      const S = V.snowball, r = s.big ? S.splash * 1.8 : S.splash, dmg = (S.damage + S.dmgPerLevel * (sl - 1)) * g.mods.dmg;
      puff(g, s.x, s.y, '#ffffff', s.big ? 14 : 7, 120, 0.4);
      hitLamps(g, s.x, s.y, r * 0.5);
      for (const e of enemies(g)) {
        if (!isTarget(e) || (e.x - s.x) ** 2 + (e.y - s.y) ** 2 > (r + e.r) ** 2) continue;
        e.slowT = S.slowSec; if (s.big) { e.stun = Math.max(e.stun || 0, S.freezeSec); e.frozen = S.freezeSec; }
        damageEnemy(g, e, dmg, true);
      }
    }
  }
  g.snowballs = g.snowballs.filter((s) => !s.done);

  // Ugly Sweater Aura
  const al = g.inv.w.aura || 0;
  if (al) {
    const S = V.aura, evo = g.evo.aura, r = (S.radius + S.rPerLevel * (al - 1)) * (evo ? 1.5 : 1);
    g.auraR = r; g.auraT -= dt;
    if (g.auraT <= 0) {
      g.auraT = S.tick; g.auraPulse = 1;
      const dmg = (S.damage + S.dmgPerLevel * (al - 1)) * (evo ? 2 : 1) * g.mods.dmg;
      for (const e of enemies(g)) {
        if (!isTarget(e)) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
        if (d > r + e.r || d === 0) continue;
        damageEnemy(g, e, dmg, true);
        if (!e.big && e.state === 'active' && !CONFIG.zombies.types[e.type].immortal) { e.x += dx / d * S.knock; e.y += dy / d * S.knock; if (evo) e.stun = Math.max(e.stun, 0.35); }
      }
    }
  } else g.auraR = 0;
  if (g.auraPulse) g.auraPulse = Math.max(0, g.auraPulse - dt * 3);

  // Nutcracker Sentry (stands guard) / Terra-Scout (V19, normal theme: S.follow - a little tank that drives along with you)
  const nl = g.inv.w.sentry || 0;
  if (nl) {
    const S = V.sentry;
    g.sentryT -= dt;
    if (S.follow && g.sentries.length) g.sentryT = Math.max(g.sentryT, 3);   // the old one leaves before the next one comes
    if (g.sentryT <= 0) {
      g.sentryT = Math.max(5, S.cooldown - S.cdPerLevel * (nl - 1));
      const n = g.evo.sentry ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283 + rand(0, 1), d = n > 1 ? 60 : 0;
        const pos = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
        g.sentries.push({ x: pos.x, y: pos.y, life: S.life + S.lifePerLevel * (nl - 1), t: 0, face: 0, pop: 0.3, slot: i, n, dir: 0, r: 9, tread: 0 });
      }
      say(g, p.x, p.y - 30, CONFIG.words.sentry, '#ffd166');
    }
  }
  for (const s of g.sentries) {
    s.life -= dt; s.t -= dt; s.pop = Math.max(0, s.pop - dt);
    if (V.sentry.follow) {                              // roll to your side (three of them: one each side, one behind)
      const base = Math.atan2(p.dy, p.dx) + Math.PI, off = s.n > 1 ? (s.slot - 1) * 1.25 : 0.5, tx = p.x + Math.cos(base + off) * 46, ty = p.y + Math.sin(base + off) * 46;
      const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
      if (d > 6) {
        const v = Math.min(d / dt, d > 260 ? 520 : 90 + d * 3.2), want = Math.atan2(dy, dx);
        s.dir += angDiff(want, s.dir) * Math.min(1, dt * 9); s.x += dx / d * v * dt; s.y += dy / d * v * dt; s.tread += v * dt; resolve(g, s);
      }
    }
    if (s.t > 0) continue;
    const e = nearestEnemy(g, s.x, s.y, V.sentry.range);
    if (!e) { s.t = 0.2; continue; }
    const a = Math.atan2(e.y - s.y, e.x - s.x); s.face = a; s.t = V.sentry.fireSec / (g.evo.sentry ? 1.5 : 1);
    g.bullets.push({ x: s.x, y: s.y - 6, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, life: V.sentry.range / 640, dmg: (V.sentry.damage + 0.25 * (nl - 1)) * g.mods.dmg, pierce: 0, owner: 'p', hit: [], color: '#ff4040' });
  }
  g.sentries = g.sentries.filter((s) => s.life > 0);
}

// Stocking Stuffer: each sock blast throws three more
function sockEvolved(g, gr) {
  if (!g.evo.sock || gr.mini) return;
  for (let i = 0; i < 3; i++) { const a = rand(0, 6.283), d = rand(60, 110); g.grenades.push({ x: gr.x, y: gr.y, tx: gr.x + Math.cos(a) * d, ty: gr.y + Math.sin(a) * d, life: 0.5, mini: true, ally: gr.ally }); }
}

// ------------------------------------------------------------------ update ----
function vsUpdate(g, dt) {
  const V = CONFIG.vs, p = g.p;
  if (g.phase === 1) {
    g.eliteT -= dt;
    if (g.eliteT <= 0) { g.eliteT = rand(V.elite.everySec[0], V.elite.everySec[1]); spawnElite(g); }
    g.congaT -= dt;
    if (g.congaT <= 0) { g.congaT = rand(V.conga.everySec[0], V.conga.everySec[1]); startConga(g); }
  }
  updateVsWeapons(g, dt);
  if (g.frostT) g.frostT = Math.max(0, g.frostT - dt);
  if (g.flashT) g.flashT = Math.max(0, g.flashT - dt);
  if (g.vacuum > 0) { g.vacuum -= dt; for (const gem of g.gems) gem.vac = true; }

  if (g.phase === 1) {
    // pick up chests and pickups by touch; kick lamps over by walking into them
    for (let i = g.chests.length - 1; i >= 0; i--) {
      const c = g.chests[i]; c.bob += dt * 3;
      if ((c.x - p.x) ** 2 + (c.y - p.y) ** 2 < (p.r + 18) ** 2) { g.chests.splice(i, 1); openChest(g); return; }
    }
    for (let i = g.pickups.length - 1; i >= 0; i--) {
      const u = g.pickups[i]; u.life -= dt; u.bob += dt * 3;
      if (u.kind === 'coin1') {                     // coins fly to you like gems
        const dx = p.x - u.x, dy = p.y - u.y, d = Math.hypot(dx, dy);
        if (d < CONFIG.player.magnetRadius * g.mods.magnet * 1.2) { const s = CONFIG.xp.gemMagnetSpeed * dt; u.x += dx / (d || 1) * s; u.y += dy / (d || 1) * s; }
      }
      if (u.life <= 0) { g.pickups.splice(i, 1); continue; }
      if ((u.x - p.x) ** 2 + (u.y - p.y) ** 2 < (p.r + 16) ** 2) { g.pickups.splice(i, 1); applyPickup(g, u.kind); }
    }
    for (const l of g.lamps) if (!l.dead && (l.x - p.x) ** 2 + (l.y - p.y) ** 2 < (p.r + 10) ** 2) breakLamp(g, l);
  }
  for (const l of g.lamps) l.flick += dt;
  if (g.lamps.some((l) => l.dead)) g.lamps = g.lamps.filter((l) => !l.dead);
  if (g.lampRespawn > 0) { g.lampT = (g.lampT || V.lamps.respawnSec) - dt; if (g.lampT <= 0) { g.lampT = V.lamps.respawnSec; g.lampRespawn--; spawnLamp(g); } }
}

// zombie dropped a coin? merge gems if there are too many
function vsReward(g, z) {
  if (Math.random() < CONFIG.vs.coins.dropChance) dropPickup(g, z.x + rand(-8, 8), z.y + rand(-8, 8), 'coin1');
  const M = CONFIG.vs.gemMergeAt;
  if (g.gems.length > M) {                          // merge the oldest gems into one big red gem
    let xp = 0; const old = g.gems.splice(0, 40);
    for (const o of old) xp += o.xp;
    g.gems.push({ x: old[0].x, y: old[0].y, xp, big: true });
  }
}

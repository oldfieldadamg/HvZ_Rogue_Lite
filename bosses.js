'use strict';
// Mid-run bosses. Zanta is still the finale (game.js); these show up earlier, one from each pool in
// CONFIG.bosses.schedule. Every boss is a 'big' entity: no zombie type, a health bar, its own moves,
// and a treasure chest when it goes down.
//   John Zena - "YOU CAN'T SEE ME!": turns invisible, then winds up and charges in a straight line.
//               Charging into a tree or wall knocks him silly.
//   The BFZ   - huge, two full-length pool noodles (long reach). Can't be stunned, but every hit staggers
//               him until he goes 3s without one; staggered, his tags only stun. Yells for backup.
// Krampus (late game) is not a boss: an unstoppable snatcher that carries off a squad-mate (updateKrampus).

function bossesInit(g) {
  g.bosses = []; g.bossKills = 0;
  g.bossPlan = (g.story || g.zdtm ? [] : (CONFIG.bosses && CONFIG.bosses.schedule) || []).map((s) => ({ at: s.at, id: pick(s.pool), done: false }));
  const K = classicRules(g);
  if (K && g.bossPlan.length) { const pool = CONFIG.bosses.schedule[0].pool.slice().sort(() => Math.random() - 0.5); g.bossPlan = K.bosses.map((b, i) => ({ at: b.at, id: pool[i % pool.length], tier: b.tier, done: false })); }   // never the same one twice
}

// V27: the version of a boss for stage 2, 3 or 4 (tier 0, 1, 2)
function bossTier(b, id, tier) {
  const T = CONFIG.bossTiers, base = b.maxHp; if (!T.hp[id]) return;
  b.tier = clamp(tier, 0, 2); b.hp = b.maxHp = T.hp[id][b.tier]; b.hpK = b.hp / base; b.speed *= T.speed[b.tier]; b.quick = T.quick[b.tier]; b.name += T.mark[b.tier];
  const W = T.ward[b.tier]; if (W) { b.ward = 0; b.wardT = W.every[0] * 0.6; }
}
function bossWard(g, b, dt) {
  const W = b.tier && CONFIG.bossTiers.ward[b.tier]; if (!W || b.gen) return;
  if (b.ward > 0) { b.ward -= dt; return; }
  if ((b.wardT -= dt) > 0 || b.hidden || b.stun > 0) return;
  b.ward = W.sec; b.wardT = rand(W.every[0], W.every[1]); sfx(g, 'announce');
  say(g, b.x, b.y - b.r - 22, 'SHIELD UP!', '#9bd1ff'); if (!g.wardTold && g.phase === 1) { g.wardTold = true; banner(g, 'His shield blocks everything. A sock breaks it!', '#9bd1ff', 3); }
}
function breakWard(g, b) { if (!(b.ward > 0)) return; b.ward = 0; say(g, b.x, b.y - b.r - 22, 'SHIELD BROKEN!', '#ffd166'); sfx(g, 'crash'); puff(g, b.x, b.y, '#9bd1ff', 16, 200, 0.5); }

function spawnBoss(g, id, opts) {
  const B = CONFIG.bosses[id], p = g.p; opts = opts || {};
  const pos = opts.at || freeSpot(g, p.x, p.y, 650, 1100, B.radius);        // arrives from out of sight
  const b = { big: true, boss: id, name: B.name, x: pos.x, y: pos.y, r: B.radius, hp: B.hp, maxHp: B.hp, speed: B.speed,
    stun: 0, stunImm: 0, flash: 0, face: Math.PI / 2, act: null, actT: 0, cd: rand(2.5, 4), cd2: B.summonEvery || 0, wa: 0, wt: 1, lift: 0, stageBoss: !!opts.stageBoss };
  if (id === 'mallsanta') { b.shield = true; b.shieldArc = B.arc; b.cd2 = rand(B.bellEvery[0], B.bellEvery[1]); }
  if (id === 'mod') { b.cd = rand(B.checkEvery[0], B.checkEvery[1]); b.cd2 = rand(B.callEvery[0], B.callEvery[1]); }
  if (id === 'gingerbread') b.gen = 0;
  if (opts.tier !== undefined) bossTier(b, id, opts.tier);
  g.bosses.push(b);
  if (g.phase === 1 && !opts.quiet) { banner(g, B.announce, '#ff4d4d', 4); introduce(g, id); }
  if (!opts.quiet) sfx(g, 'zanta');
  return b;
}
// The OZ: one of your real squad-mates flips their bandana from the arm to the head.
function spawnOZ(g, opts) {
  const mates = g.humans.filter((h) => !h.dead && h.state === 'active' && h.name && !h.vip && !h.trapped);
  const h = mates.length ? mates.reduce((a, o) => ((o.x - g.p.x) ** 2 + (o.y - g.p.y) ** 2 < (a.x - g.p.x) ** 2 + (a.y - g.p.y) ** 2 ? o : a)) : null;
  const b = spawnBoss(g, 'oz', Object.assign({}, opts, h ? { at: { x: h.x, y: h.y } } : {}));
  if (h) { h.dead = true; b.name = h.name + ' (OZ)'; b.look = h.look; say(g, h.x, h.y - 30, h.name + ': Surprise!', '#9be37b'); }
  else b.name = 'The OZ';
  b.dodgeT = 0;
  return b;
}

function bossDown(g, b, byPlayer) {
  const B = CONFIG.bosses[b.boss];
  if (b.boss === 'gingerbread' && b.gen < 2) {         // crumbles into 3 fast minis; each splits once more
    const k = b.gen;   // 0 -> kids, 1 -> crumbs
    for (let i = 0; i < B.split; i++) {
      const a = i / B.split * 6.283 + rand(-0.3, 0.3), pos = freeSpot(g, b.x + Math.cos(a) * 30, b.y + Math.sin(a) * 30, 0, 50, B.kidR[k]);
      const c = spawnBoss(g, 'gingerbread', { at: pos, quiet: true, stageBoss: b.stageBoss });
      c.gen = k + 1; c.tier = b.tier; c.hpK = b.hpK; c.hp = c.maxHp = Math.round(B.kidHp[k] * (b.hpK || 1)); c.r = B.kidR[k]; c.speed = B.kidSpeed[k]; c.name = k === 0 ? 'Gingerbread Kid' : 'Crumb';
    }
    confetti(g, b.x, b.y, 30, 240, 0.7, undefined, 0, ['#b8742a', '#ffffff', '#ff3b3b']); sfx(g, 'out');
    say(g, b.x, b.y - b.r - 20, k === 0 ? "You can't catch ALL of me!" : 'Crumbs!', '#ffd9a0');
    if (byPlayer) g.kills++;
    return;
  }
  if (b.boss === 'gingerbread' && g.bosses.some((o) => o !== b && !o.dead && o.boss === 'gingerbread')) { confetti(g, b.x, b.y, 16, 200, 0.5); if (byPlayer) g.kills++; return; }
  g.bossKills = (g.bossKills || 0) + 1; b.hidden = false; b.air = false;
  if (b.boss !== 'gingerbread') banner(g, b.name.toUpperCase() + ' IS DOWN!', '#ffd166', 3.5);
  sfx(g, 'out'); buzz(g, 60);
  confetti(g, b.x, b.y, 60, 320, 1.0); shake(g, 6);
  for (let i = 0; i < 8; i++) g.gems.push({ x: b.x + rand(-40, 40), y: b.y + rand(-40, 40), xp: Math.max(1, Math.round(B.xp / 8)) });
  if (g.chests) { g.chests.push({ x: b.x, y: b.y, bob: 0 }); say(g, b.x, b.y - b.r - 20, 'TREASURE CHEST!', '#ffd166'); }
  if (byPlayer) g.kills++;
}

function bossSay(g, b, text, color) { say(g, b.x, b.y - b.r - 22, text, color || '#ff8a8a'); }

function updateBosses(g, dt) {
  if (!g.bosses) return;
  if (g.bossPlan) for (const s of g.bossPlan) if (!s.done && g.t >= s.at) { s.done = true; spawnBoss(g, s.id, { tier: s.tier }); }
  for (const b of g.bosses) {
    if (b.dead) continue;
    const B = CONFIG.bosses[b.boss];
    b.flash = Math.max(0, b.flash - dt); b.stunImm = Math.max(0, b.stunImm - dt);
    bossWard(g, b, dt);
    if (b.stun > 0) { b.stun -= dt; b.act = null; b.hidden = false; b.air = false; b.lift = 0; continue; }
    const prey = nearestPrey(g, b.x, b.y, 1e5);
    let vx = 0, vy = 0, d = 1e9;
    if (prey) d = Math.hypot(prey.x - b.x, prey.y - b.y);
    b.cd -= dt * (b.quick || 1); if (b.quick) b.cd2 -= dt * (b.quick - 1);      // cd2 also counts down below
    const chase = (mult) => { if (!prey) return; const sd = steerDir(g, b, prey); vx = sd.x * b.speed * mult; vy = sd.y * b.speed * mult; b.face = Math.atan2(sd.y, sd.x); };

    if (b.boss === 'zena') {
      if (b.act === 'hide') {                          // "you can't see me"
        b.actT -= dt; chase(1.15);
        if (b.actT <= 0) {
          b.hidden = false;
          if (prey && d < B.chargeRange && segClear(g, b.x, b.y, prey.x, prey.y, b.r * 0.6)) {
            b.act = 'wind'; b.actT = B.chargeWind; b.cx = (prey.x - b.x) / (d || 1); b.cy = (prey.y - b.y) / (d || 1); b.face = Math.atan2(b.cy, b.cx);
            bossSay(g, b, pick(['HERE I COME!', 'ATTITUDE ADJUSTMENT!', 'HUSTLE!']));
          } else b.act = null;
        }
      } else if (b.act === 'wind') {                   // telegraph: stands and stomps, then charges
        b.actT -= dt;
        if (b.actT <= 0) { b.act = 'charge'; b.actT = B.chargeSec; }
      } else if (b.act === 'charge') {
        b.actT -= dt;
        const m = b.speed * B.chargeMult, nx = b.x + b.cx * m * dt, ny = b.y + b.cy * m * dt;
        if (blockedAt(g, nx + b.cx * b.r * 0.8, ny + b.cy * b.r * 0.8)) {   // ran into something: knocked silly
          b.act = null; b.stun = B.wallStunSec; b.stunImm = b.stun + 1.5; shake(g, 6); sfx(g, 'sock');
          puff(g, b.x + b.cx * b.r, b.y + b.cy * b.r, '#ffffff', 14, 160, 0.5); bossSay(g, b, 'OOF!', '#ffd166');
        } else { vx = b.cx * m; vy = b.cy * m; }
        if (b.actT <= 0) b.act = null;
      } else {
        chase(1);
        if (prey && b.cd <= 0 && d < 650) {
          b.act = 'hide'; b.actT = B.hideSec; b.hidden = true; b.cd = rand(B.hideEvery[0], B.hideEvery[1]);
          bossSay(g, b, "YOU CAN'T SEE ME!", '#ffd166'); sfx(g, 'announce');
        }
      }
      b.reach = b.act === 'charge' ? 8 : 0;
    } else if (b.boss === 'gingerbread') {             // runs at you; the little ones are quicker
      chase(1);
      if (prey && b.gen === 0 && Math.random() < dt * 0.25) bossSay(g, b, pick(CONFIG.chatter.gingerbread), '#ffd9a0');
    } else if (b.boss === 'mod') {                     // the referee: RULE CHECK! and "That's a tag!"
      b.cd2 -= dt;
      if (b.act === 'warn') {
        b.actT -= dt;
        if (b.actT <= 0) {                               // whistle: everyone in his sight freezes
          b.act = null; sfx(g, 'whistle'); shake(g, 3); b.cd = rand(B.checkEvery[0], B.checkEvery[1]);
          const near = (h) => Math.hypot(h.x - b.x, h.y - b.y) < 720 && segClear(g, b.x, b.y, h.x, h.y, 2);
          if (g.phase === 1 && near(g.p) && !DEBUG.god) { g.p.stunT = Math.max(g.p.stunT, B.freezeSec); say(g, g.p.x, g.p.y - 30, 'FROZEN! (rule check)', '#9bd1ff'); }
          else if (g.phase === 1) say(g, g.p.x, g.p.y - 30, 'Safe behind cover!', '#9be37b');
          for (const h of g.humans) if (!h.dead && h.state === 'active' && near(h)) h.stunT = Math.max(h.stunT || 0, B.freezeSec);
        }
      } else {
        chase(0.9);
        if (b.cd <= 0 && prey && d < 800) { b.act = 'warn'; b.actT = B.warnSec; bossSay(g, b, 'RULE CHECK!', '#ffffff'); sfx(g, 'alarm'); }
        if (b.cd2 <= 0) {                                // "That's a tag!" on a squad-mate near him
          b.cd2 = rand(B.callEvery[0], B.callEvery[1]);
          const v = g.humans.filter((h) => !h.dead && h.state === 'active' && !h.vip && !h.trapped && Math.hypot(h.x - b.x, h.y - b.y) < B.callRange && segClear(g, b.x, b.y, h.x, h.y, 2));
          if (v.length) { const h = pick(v); bossSay(g, b, "That's a tag" + (h.name ? ', ' + h.name : '') + '!', '#ffffff'); tagHuman(g, h, false); }
        }
      }
    } else if (b.boss === 'oz') {                      // fast, and dodges darts
      b.dodgeT -= dt;
      if (b.dodgeT <= 0) for (const bl of g.bullets) {
        if (bl.dead || bl.owner === 'c') continue;
        const dx = b.x - bl.x, dy = b.y - bl.y, dd = Math.hypot(dx, dy);
        if (dd > 90 || dx * bl.vx + dy * bl.vy <= 0) continue;   // only darts coming at him
        b.dodgeT = B.dodgeCd;
        if (Math.random() < B.dodgeChance) {
          const v = Math.hypot(bl.vx, bl.vy) || 1, side = Math.random() < 0.5 ? 1 : -1;
          b.x += -bl.vy / v * side * 38; b.y += bl.vx / v * side * 38; resolve(g, b);
          if (Math.random() < 0.3) bossSay(g, b, pick(['Missed!', 'Too slow!', 'Nope!']), '#9be37b');
        }
        break;
      }
      chase(1);
      if (Math.random() < dt * 0.15) bossSay(g, b, pick(CONFIG.chatter.oz), '#9be37b');
    } else if (b.boss === 'mallsanta') {               // the belly blocks darts from the front; the bell calls waves
      b.cd2 -= dt;
      if (b.cd2 <= 0) {
        b.cd2 = rand(B.bellEvery[0], B.bellEvery[1]); sfx(g, 'bell');
        for (let i = 0; i < B.bellN; i++) { const z = spawnZombie(g, 0, 0); const pos = freeSpot(g, b.x, b.y, 80, 220, z.r); z.x = pos.x; z.y = pos.y; z.debug = true; z.mode = 'hunt'; z.target = prey || null; }
        bossSay(g, b, '*RING RING* ' + pick(CONFIG.chatter.mallsanta), '#ffd166');
      }
      chase(1);
      if (Math.random() < dt * 0.12) bossSay(g, b, pick(CONFIG.chatter.mallsanta), '#ffd166');
    } else if (b.boss === 'bfz') {
      b.cd2 -= dt;
      if (b.cd2 <= 0) {                                // calls for backup
        b.cd2 = B.summonEvery;
        for (let i = 0; i < B.summonN; i++) {
          const z = spawnZombie(g, 0, 0, 'basic'), a = i / B.summonN * 6.283 + rand(-0.3, 0.3);
          const pos = freeSpot(g, b.x + Math.cos(a) * (b.r + 30), b.y + Math.sin(a) * (b.r + 30), 0, 60, z.r);
          z.x = pos.x; z.y = pos.y; z.debug = true; z.mode = 'hunt'; z.target = prey || null;
        }
        bossSay(g, b, pick(["GET 'EM, BOYS!", 'BACKUP!', 'HORDE, TO ME!']));
      }
      // two full-length noodles: long reach. Every hit staggers him (slow, and his tags only stun) until
      // he goes staggerSec without being hit.
      if (b.stag > 0) { b.stag -= dt; if (b.stag <= 0) bossSay(g, b, pick(['NOW I AM MAD', 'MY TURN', 'NOODLE TIME'])); }
      b.swing = (b.swing || 0) + dt * (b.stag > 0 ? 3 : 6);
      chase(b.stag > 0 ? B.staggerSlow : 1);
      b.reach = B.noodleReach;
    }
    if (!prey && !b.act) {                              // nothing to chase: wander
      b.wt -= dt; if (b.wt <= 0) { b.wa = rand(0, 6.28); b.wt = rand(1.5, 3.5); }
      vx = Math.cos(b.wa) * b.speed * 0.4; vy = Math.sin(b.wa) * b.speed * 0.4;
    }
    if (vx || vy) { b.x += vx * dt; b.y += vy * dt; }
    resolve(g, b);
  }
  g.bosses = g.bosses.filter((b) => !b.dead);
}

// ---- Krampus: the unstoppable snatcher (late game) ----
// Walks in from off-screen, grabs a squad-mate (never you), and carries them off into the dark - they come
// back as a zombie. Nothing stops him; darts pass through. Stand in his way and he flattens (stuns) you.
function krampusInit(g) { const K = CONFIG.krampus; g.krampus = null; g.krampusN = 0; g.krampusAt = !K || g.zdtm ? Infinity : g.story ? rand(55, 100) : rand(K.at[0], K.at[1]); }
function summonKrampus(g) {
  const K = CONFIG.krampus, p = g.p;
  const victims = g.humans.filter((h) => !h.dead && h.state === 'active' && !h.vip && !h.trapped);   // V17: never the one your mission depends on
  if (!victims.length) return null;
  const v = victims.reduce((a, h) => (Math.hypot(h.x - p.x, h.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? h : a));
  const a = rand(0, 6.283), A = CONFIG.arena;
  const k = { big: true, boss: 'krampus', name: CONFIG.words.krampus, x: clamp(v.x + Math.cos(a) * 900, 30, A.width - 30), y: clamp(v.y + Math.sin(a) * 900, 30, A.height - 30),
    r: K.radius, hp: 1, maxHp: 1, stun: 0, flash: 0, face: 0, lift: 0, act: 'hunt', victim: v, sayT: 0 };
  g.krampus = k; v.krampused = true; g.krampusN = (g.krampusN || 0) + 1;
  if (typeof cutKrampus === 'function' && cutKrampus(g, k, v)) { k.noSave = true; return k; }   // the first one in a run gets a cutscene (and can't be stopped)
  if (g.phase === 1) { banner(g, CONFIG.words.krampus + ' IS COMING FOR ' + (v.name || 'SOMEONE').toUpperCase() + '!', '#ff3b3b', 4); introduce(g, 'krampus'); }
  sfx(g, 'zanta'); shake(g, 4);
  return k;
}
// Chase KrampuZ down and land a sock bomb on him: he drops his sack (not the first, cutscene one)
function krampusSockHit(g, x, y, r) {
  const k = g.krampus;
  if (!k || k.act !== 'carry' || k.noSave || !k.victim || Math.hypot(k.x - x, k.y - y) > r + k.r) return false;
  const v = k.victim, K = CONFIG.krampus;
  v.state = 'active'; v.krampused = false; v.x = k.x + 20; v.y = k.y + 10; v.stunT = 0;
  k.act = 'leave'; k.victim = null; k.face = Math.atan2(k.y - g.p.y, k.x - g.p.x);
  say(g, k.x, k.y - k.r - 30, CONFIG.words.krDrop, '#ff4d4d');
  say(g, v.x, v.y - 30, (v.name ? v.name + ': ' : '') + pick(K.saved), '#7bf0a0');
  banner(g, 'YOU SAVED ' + (v.name || 'YOUR SQUAD-MATE').toUpperCase() + ' FROM ' + CONFIG.words.krampus + '!', '#7bf0a0', 3);
  sfx(g, 'evolve'); shake(g, 6); confetti(g, k.x, k.y, 40, 260, 0.8);
  return true;
}
// V17: his way out is always past the edge of the map (it used to be a point 1400 away, often INSIDE the map, where he froze).
// Pick a heading away from you with a walk long enough to give you a fair chance to save them.
function krampusExit(g, k) {
  const A = CONFIG.arena, p = g.p, away = Math.atan2(k.y - p.y, k.x - p.x), M = 90; let best = Infinity;
  for (let i = 0; i < 24; i++) {
    const a = away + i / 24 * 6.283, c = Math.cos(a), s = Math.sin(a);
    const d = Math.min(c > 1e-6 ? (A.width + M - k.x) / c : c < -1e-6 ? (-M - k.x) / c : Infinity, s > 1e-6 ? (A.height + M - k.y) / s : s < -1e-6 ? (-M - k.y) / s : Infinity);
    const cost = Math.abs(d - 1300) / 1300 + (d < 800 ? 2 : 0) + (1 - Math.cos(a - away)) * 0.4;
    if (cost < best) { best = cost; k.ex = k.x + c * d; k.ey = k.y + s * d; }
  }
}
// The round is over while he is carrying someone: they get out of the sack
function freeKrampusVictim(g) {
  for (const h of g.humans) if (h.state === 'snatched' || h.krampused) { if (h.state === 'snatched') h.state = 'active'; h.krampused = false; h.x = clamp(h.x, 40, CONFIG.arena.width - 40); h.y = clamp(h.y, 40, CONFIG.arena.height - 40); resolve(g, h); }
  g.krampus = null;
}
function updateKrampus(g, dt) {
  if (g.krampus === undefined) krampusInit(g);
  const K = CONFIG.krampus; if (!K) return;
  if (!g.krampus) {
    if (g.t >= g.krampusAt && !(g.story && (g.krampusN >= CONFIG.story.krampusPerStage || g.sweep || g.stageDone))) { g.krampusAt = g.t + (g.story ? rand(110, 160) : rand(150, 220)); summonKrampus(g); }
    return;
  }
  const k = g.krampus, v = k.victim, p = g.p;
  k.sayT -= dt;
  if (k.act === 'hunt') {
    if (!v || v.dead || v.state !== 'active') {           // lost his target: pick another or leave
      if (v) v.krampused = false;
      const others = g.humans.filter((h) => !h.dead && h.state === 'active' && !h.vip && !h.trapped);
      if (others.length) { k.victim = others[Math.floor(Math.random() * others.length)]; k.victim.krampused = true; } else k.act = 'leave';
      return;
    }
    const dx = v.x - k.x, dy = v.y - k.y, d = Math.hypot(dx, dy) || 1;
    k.face = Math.atan2(dy, dx);
    if (k.sayT <= 0 && d < 520) { k.sayT = rand(2.2, 3.4); say(g, k.x, k.y - k.r - 26, nameLine(pick(K.taunt), v.name || 'you'), '#ff4d4d'); }
    if (d < k.r + v.r + 4) {                              // GRABBED
      k.act = 'carry'; v.state = 'snatched'; v.possessed = null;
      krampusExit(g, k);
      say(g, k.x, k.y - k.r - 26, pick(K.taunt.slice(0, 2)), '#ff4d4d'); sfx(g, 'tag'); shake(g, 5);
      if (g.phase === 1) banner(g, (v.name || 'A squad-mate') + ' got snatched by ' + CONFIG.words.krampusName + '!', '#ff8a8a', 3);
    } else { k.x += dx / d * K.speed * dt; k.y += dy / d * K.speed * dt; }
  } else {                                                // carrying the victim off (or just leaving)
    const tx = k.act === 'carry' ? k.ex : k.x + Math.cos(k.face) * 100, ty = k.act === 'carry' ? k.ey : k.y + Math.sin(k.face) * 100;
    const dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy) || 1;
    k.face = Math.atan2(dy, dx); k.x += dx / d * K.carrySpeed * dt; k.y += dy / d * K.carrySpeed * dt;
    if (k.act === 'carry' && v) {
      v.x = k.x - Math.cos(k.face) * 6; v.y = k.y - 18; v.face = k.face + Math.PI;
      if (k.sayT <= 0) { k.sayT = rand(1.4, 2.2); say(g, v.x, v.y - 30, pick(K.victim), '#cfe6ff'); }
    }
    const A = CONFIG.arena, gone = k.x < -60 || k.y < -60 || k.x > A.width + 60 || k.y > A.height + 60 || Math.hypot(k.x - p.x, k.y - p.y) > 1500;
    if (gone) {
      if (k.act === 'carry' && v) {                     // he comes back... as one of THEM
        v.state = 'active'; v.krampused = false; v.x = clamp(k.x, 40, A.width - 40); v.y = clamp(k.y, 40, A.height - 40);
        tagHuman(g, v, false); say(g, p.x, p.y - 40, (v.name || 'They') + ' joined the horde...', '#ff8a8a');
      }
      g.krampus = null; return;
    }
  }
  // he walks THROUGH obstacles and over anyone in his way (stun, not a tag)
  if (g.phase === 1 && !g.cut && !DEBUG.god && p.invuln <= 0 && !(p.stunT > 0) && (p.x - k.x) ** 2 + (p.y - k.y) ** 2 < (k.r + p.r) ** 2) {
    p.stunT = 1.2; p.invuln = 1.6; sfx(g, 'stun'); buzz(g, 150); shake(g, 5); say(g, p.x, p.y - 30, 'FLATTENED!', '#ffb36b');
    const d = Math.hypot(p.x - k.x, p.y - k.y) || 1; p.x += (p.x - k.x) / d * 60; p.y += (p.y - k.y) / d * 60; resolve(g, p);
  }
}

function debugBoss(g, id) { if (g.mode === 'playing' && CONFIG.bosses[id]) { const b = spawnBoss(g, id); const pos = freeSpot(g, g.p.x, g.p.y, 320, 420, b.r); b.x = pos.x; b.y = pos.y; } }

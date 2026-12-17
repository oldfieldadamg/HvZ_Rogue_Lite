'use strict';
// Mid-run bosses. Zanta is still the finale (game.js); these show up earlier, one from each pool in
// CONFIG.bosses.schedule. Every boss is a 'big' entity: no zombie type, a health bar, its own moves,
// and a treasure chest when it goes down.
//   John Zena - "YOU CAN'T SEE ME!": turns invisible, then winds up and charges in a straight line.
//               Charging into a tree or wall knocks him silly.
//   The BFZ   - the Big Frosty Zombie: huge and slow. A growing red ring telegraphs a stomp that stuns
//               everyone inside it, and he yells for backup now and then.
//   Krampus   - crouches, then pounces onto the spot you were standing. Helpless for a moment after.

function bossesInit(g) {
  g.bosses = []; g.bossKills = 0;
  g.bossPlan = ((CONFIG.bosses && CONFIG.bosses.schedule) || []).map((s) => ({ at: s.at, id: pick(s.pool), done: false }));
}

function spawnBoss(g, id) {
  const B = CONFIG.bosses[id], p = g.p;
  const pos = freeSpot(g, p.x, p.y, 650, 1100, B.radius);        // arrives from out of sight
  const b = { big: true, boss: id, name: B.name, x: pos.x, y: pos.y, r: B.radius, hp: B.hp, maxHp: B.hp, speed: B.speed,
    stun: 0, stunImm: 0, flash: 0, face: Math.PI / 2, act: null, actT: 0, cd: rand(2.5, 4), cd2: B.summonEvery || 0, wa: 0, wt: 1, lift: 0 };
  g.bosses.push(b);
  if (g.phase === 1) { banner(g, B.announce, '#ff4d4d', 4); introduce(g, id); }
  sfx(g, 'zanta');
  return b;
}

function bossDown(g, b, byPlayer) {
  const B = CONFIG.bosses[b.boss];
  g.bossKills = (g.bossKills || 0) + 1; b.hidden = false; b.air = false;
  banner(g, B.name.toUpperCase() + ' IS DOWN!', '#ffd166', 3.5); sfx(g, 'out');
  confetti(g, b.x, b.y, 60, 320, 1.0); shake(g, 6);
  for (let i = 0; i < 8; i++) g.gems.push({ x: b.x + rand(-40, 40), y: b.y + rand(-40, 40), xp: Math.max(1, Math.round(B.xp / 8)) });
  if (g.chests) { g.chests.push({ x: b.x, y: b.y, bob: 0 }); say(g, b.x, b.y - b.r - 20, 'TREASURE CHEST!', '#ffd166'); }
  if (byPlayer) g.kills++;
}

function bossSay(g, b, text, color) { say(g, b.x, b.y - b.r - 22, text, color || '#ff8a8a'); }

function updateBosses(g, dt) {
  if (!g.bosses) return;
  if (g.bossPlan) for (const s of g.bossPlan) if (!s.done && g.t >= s.at) { s.done = true; spawnBoss(g, s.id); }
  for (const b of g.bosses) {
    if (b.dead) continue;
    const B = CONFIG.bosses[b.boss];
    b.flash = Math.max(0, b.flash - dt); b.stunImm = Math.max(0, b.stunImm - dt);
    if (b.stun > 0) { b.stun -= dt; b.act = null; b.hidden = false; b.air = false; b.lift = 0; continue; }
    const prey = nearestPrey(g, b.x, b.y, 1e5);
    let vx = 0, vy = 0, d = 1e9;
    if (prey) d = Math.hypot(prey.x - b.x, prey.y - b.y);
    b.cd -= dt;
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
      if (b.act === 'pound') {
        b.actT -= dt;
        if (b.actT <= 0) { b.act = null; bfzStomp(g, b, B); }
      } else {
        chase(1);
        if (prey && b.cd <= 0 && d < B.poundRange * 0.85) { b.act = 'pound'; b.actT = B.poundWind; b.cd = rand(B.poundEvery[0], B.poundEvery[1]); bossSay(g, b, 'BFZ SMASH!'); }
      }
    } else if (b.boss === 'krampus') {
      if (b.act === 'crouch') {
        b.actT -= dt;
        if (b.actT <= 0) { b.act = 'leap'; b.actT = B.pounceSec; b.air = true; b.sx = b.x; b.sy = b.y; }
      } else if (b.act === 'leap') {
        b.actT -= dt;
        const k = clamp(1 - b.actT / B.pounceSec, 0, 1);
        b.x = b.sx + (b.tx - b.sx) * k; b.y = b.sy + (b.ty - b.sy) * k; b.lift = Math.sin(k * Math.PI) * 46;
        if (b.actT <= 0) { b.air = false; b.lift = 0; b.act = 'land'; b.actT = 0.9; krampusLand(g, b, B); }
      } else if (b.act === 'land') {                  // helpless for a moment after landing
        b.actT -= dt; if (b.actT <= 0) b.act = null;
      } else {
        chase(1);
        if (prey && b.cd <= 0 && d > B.pounceMin && d < B.pounceMax && segClear(g, b.x, b.y, prey.x, prey.y, 6)) {
          b.act = 'crouch'; b.actT = B.pounceWind; b.cd = rand(B.pounceEvery[0], B.pounceEvery[1]);
          const pos = freeSpot(g, prey.x, prey.y, 0, 40, b.r); b.tx = pos.x; b.ty = pos.y; b.face = Math.atan2(b.ty - b.y, b.tx - b.x);
          if (Math.random() < 0.5) bossSay(g, b, pick(['NAUGHTY!', 'Into the sack!', '*rattles chains*']));
        }
      }
    }
    if (b.act === 'leap') continue;
    if (!prey && !b.act) {                              // nothing to chase: wander
      b.wt -= dt; if (b.wt <= 0) { b.wa = rand(0, 6.28); b.wt = rand(1.5, 3.5); }
      vx = Math.cos(b.wa) * b.speed * 0.4; vy = Math.sin(b.wa) * b.speed * 0.4;
    }
    if (vx || vy) { b.x += vx * dt; b.y += vy * dt; }
    resolve(g, b);
  }
  g.bosses = g.bosses.filter((b) => !b.dead);
}

// stun (and shove) every human inside the ring
function bfzStomp(g, b, B) {
  const p = g.p, R = B.poundRange;
  g.blasts.push({ x: b.x, y: b.y, r: R, t: 0.45, max: 0.45 }); shake(g, 8); sfx(g, 'stomp');
  puff(g, b.x, b.y, '#ffffff', 26, 280, 0.6);
  if (g.phase === 1 && !DEBUG.god && p.invuln <= 0 && p.eff.shield <= 0 && p.eff.cloak <= 0) {
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < R + p.r) {
      p.stunT = Math.max(p.stunT || 0, B.poundStunSec); sfx(g, 'stun'); say(g, p.x, p.y - 30, 'STOMPED!', '#ffb36b');
      if (d > 0) { p.x += (p.x - b.x) / d * 50; p.y += (p.y - b.y) / d * 50; resolve(g, p); }
    }
  }
  for (const h of g.humans) {
    if (h.dead || h.state !== 'active') continue;
    const d = Math.hypot(h.x - b.x, h.y - b.y);
    if (d < R + h.r) { h.stunT = Math.max(h.stunT || 0, B.poundStunSec); if (d > 0) { h.x += (h.x - b.x) / d * 50; h.y += (h.y - b.y) / d * 50; resolve(g, h); } }
  }
}

function krampusLand(g, b, B) {
  shake(g, 5); puff(g, b.x, b.y, '#ffffff', 18, 200, 0.5); sfx(g, 'stomp');
  g.blasts.push({ x: b.x, y: b.y, r: B.landR, t: 0.3, max: 0.3 });
  const p = g.p;
  if (g.phase === 1 && (p.x - b.x) ** 2 + (p.y - b.y) ** 2 < (B.landR + p.r) ** 2) tagPlayer(g, false);
  for (const h of g.humans) if (!h.dead && h.state === 'active' && (h.x - b.x) ** 2 + (h.y - b.y) ** 2 < (B.landR + h.r) ** 2) tagHuman(g, h, false);
}

function debugBoss(g, id) { if (g.mode === 'playing' && CONFIG.bosses[id]) { const b = spawnBoss(g, id); const pos = freeSpot(g, g.p.x, g.p.y, 320, 420, b.r); b.x = pos.x; b.y = pos.y; } }

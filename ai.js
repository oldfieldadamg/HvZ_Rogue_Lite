'use strict';
// Living AI.
// Zombies: each has a personality (shamble sway, lurching gait, preferred flank side). They perceive
// humans by sight (line of sight) or hearing (close, or blaster noise), hunt, lose you and search where
// they last saw you, investigate gunfire, lunge with a telegraphed wind-up, stagger when hit, and shuffle
// around in loose herds when they have nothing to chase.
// Allies: named squad-mates with personalities who hold a formation around you, kite zombies, sprint
// (with stamina), run dry and reload, throw socks, cure stunned humans and shout call-outs.

const allyNames = () => (CONFIG.humans.names && CONFIG.humans.names.length ? CONFIG.humans.names : ['Ally']);
const ALLY_PERS = {
  brave:    { flee: 0.55, shoot: 0.8, speed: 1.0, slotR: 125, label: 'brave' },
  cautious: { flee: 1.35, shoot: 1.1, speed: 1.0, slotR: 85, label: 'cautious' },
  scout:    { flee: 1.0, shoot: 1.0, speed: 1.15, slotR: 165, label: 'scout' },
  socker:   { flee: 1.0, shoot: 1.0, speed: 1.0, slotR: 110, label: 'sock thrower' },
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];
// ally blasters: magazine, fire-rate multiplier, reload seconds
const ALLY_GUN = { jolt: { mag: 1, rate: 1.5, reload: 0.9 }, outlaw: { mag: 5, rate: 1, reload: 1.1 }, stryfe: { mag: 14, rate: 0.75, reload: 1.6 }, fdl3: { mag: 22, rate: 0.6, reload: 2.1 } };
const ALLY_GUNS = { brave: ['stryfe', 'fdl3', 'stryfe'], cautious: ['outlaw', 'jolt', 'stryfe'], scout: ['outlaw', 'jolt'], socker: ['outlaw', 'stryfe'] };

function emitNoise(g, x, y, r) { g.noises.push({ x, y, r, t: 0.45 }); }
function mark(g, e, ch, color) { if (g.marks.length < 40) g.marks.push({ e, ch, color, t: 0.9 }); }
function updateNoises(g, dt) {
  for (const n of g.noises) n.t -= dt;
  g.noises = g.noises.filter((n) => n.t > 0);
  for (const m of g.marks) m.t -= dt;
  g.marks = g.marks.filter((m) => m.t > 0 && !m.e.dead);
}

// V19: where the humans are. Zombies with nobody in sight walk this way (and only charge once they see someone).
// It is the nearest human, but people in company count as closer than a straggler, so the horde heads for the GROUP.
function humanGroup(g, z) {
  if (g.sweep) return null;
  if (g.hgAt === undefined || g.t - g.hgAt > 0.7 || g.t < g.hgAt) {
    const L = g.humans.filter((h) => !h.dead && h.state === 'active' && !h.trapped); if (g.phase === 1 && !(g.p.eff.cloak > 0)) L.push(g.p);
    g.hgAt = g.t; g.hg = L.map((h) => { let n = 0; for (const o of L) if (o !== h && (o.x - h.x) ** 2 + (o.y - h.y) ** 2 < 320 * 320) n++; return { h, n: Math.min(n, 5) }; });
  }
  let best = null, bs = Infinity;
  for (const q of g.hg) {
    if (q.h.dead || (q.h.state && q.h.state !== 'active') || (q.h === g.p && (g.phase !== 1 || g.p.eff.cloak > 0))) continue;
    const s = Math.hypot(q.h.x - z.x, q.h.y - z.y) - q.n * 160; if (s < bs) { bs = s; best = q.h; }
  }
  return best;
}
// the person a lost survivor heads for once you have turned: whoever has the most company (everyone picks the same one)
function rallyHuman(g, act) {
  if (g.rhAt !== undefined && g.t - g.rhAt < 1.2 && g.rh && !g.rh.dead && g.rh.state === 'active') return g.rh;
  let best = null, bn = -1; g.rhAt = g.t;
  for (const h of act) { let n = h === g.rh ? 0.5 : 0; for (const o of act) if (o !== h && (o.x - h.x) ** 2 + (o.y - h.y) ** 2 < 340 * 340) n++; if (n > bn) { bn = n; best = h; } }
  return (g.rh = best);
}

// ------------------------------------------------------------------ zombies ----
// Decides how an active zombie moves this frame. Returns { vx, vy, want } (want = facing angle).
function zombieBrain(g, z, def, dt, scale) {
  const Z = CONFIG.zombies, AI = CONFIG.ai;
  const P = z.pers || (z.pers = { swayF: rand(0.35, 0.7), sway: rand(0.1, 0.32), lurchF: rand(0.7, 1.4), ph: rand(0, 6.28), sj: rand(0.9, 1.12), flank: rand(-1, 1) });
  if (!z.last) z.last = { x: z.x, y: z.y };

  // ---- perception (a few times a second, not every frame) ----
  z.brainT = (z.brainT || 0) - dt;
  if (z.target && (z.target.dead || (z.target.state && z.target.state !== 'active') || (z.target === g.p && (g.phase !== 1 || g.p.eff.cloak > 0)))) { z.target = null; z.mode = 'search'; z.modeT = rand(2, 4); }
  if (z.brainT <= 0) {
    z.brainT = rand(0.12, 0.28);
    const prey = nearestPrey(g, z.x, z.y, z.hunter ? 1e6 : Z.aggroRange);   // hunters (ZTDM last-stand drops) always know where you are
    let sees = false;
    if (prey) {
      const d = Math.hypot(prey.x - z.x, prey.y - z.y);
      sees = z.hunter || d < AI.hearDist || segClear(g, z.x, z.y, prey.x, prey.y, 2);
    }
    if (sees) {
      if (z.mode !== 'hunt' && Math.random() < 0.55) mark(g, z, '!', '#ff5050');
      z.mode = 'hunt'; z.target = prey; z.last.x = prey.x; z.last.y = prey.y;
    } else if (z.mode === 'hunt' && !z.lurk) {        // (a zombie hiding behind cover knows where you are)
      z.mode = 'search'; z.modeT = rand(3, 6); z.target = null;
      if (Math.random() < 0.5) mark(g, z, '?', '#ffd166');
    } else if (z.mode !== 'investigate') {
      for (const n of g.noises) {
        if ((n.x - z.x) ** 2 + (n.y - z.y) ** 2 < n.r * n.r) {
          z.mode = 'investigate'; z.modeT = rand(4, 7); z.last.x = n.x + rand(-70, 70); z.last.y = n.y + rand(-70, 70);
          if (Math.random() < 0.25) mark(g, z, '?', '#ffd166');
          break;
        }
      }
    }
  }

  let sp = z.speed * scale * P.sj, want = z.face, dir = null;

  // ---- lunge: wind-up (telegraph), dash, stumble ----
  z.lcd = (z.lcd === undefined ? rand(0.3, 1.6) : z.lcd) - dt;
  if (z.lw > 0) {
    z.lw -= dt; if (z.lw <= 0) z.lt = AI.lungeSec;
    return { vx: 0, vy: 0, want: Math.atan2(z.lgy, z.lgx) };
  }
  if (z.lt > 0) {
    z.lt -= dt; if (z.lt <= 0) z.ls = AI.stumbleSec;
    const m = sp * AI.lungeSpeed;
    return { vx: z.lgx * m, vy: z.lgy * m, want: Math.atan2(z.lgy, z.lgx) };
  }
  if (z.ls > 0) { z.ls -= dt; sp *= 0.3; }
  if (z.stag > 0) { z.stag -= dt; sp *= 0.35; }

  if (z.lurk) {                                       // hiding behind cover, peeking out, waiting to spring
    const m = lurk(g, z, def, dt, sp);
    if (m) return m;
  }
  if (z.mode === 'hunt' && z.target) {
    const t = z.target, dx = t.x - z.x, dy = t.y - z.y, d = Math.hypot(dx, dy) || 1;
    z.last.x = t.x; z.last.y = t.y;
    const SN = AI.sneak;
    if (SN && ageOf(g) >= SN.burstFromSec && d < 340 && !def.immortal && !def.shield) {   // short little bursts of speed as they close in
      z.bcd = (z.bcd === undefined ? rand(0.5, 2) : z.bcd) - dt;
      if (z.bcd <= 0) { z.burstT = SN.burstSec * rand(0.8, 1.2); z.bcd = rand(SN.burstCd[0], SN.burstCd[1]); }
    }
    if (z.burstT > 0) { z.burstT -= dt; sp *= SN ? SN.burstMult : 1.3; }
    if (SN && ageOf(g) >= SN.fromSec && d > 260 && d < 650 && !z.elite && !def.immortal && !def.plants && !def.spit) {
      z.lurkCd = (z.lurkCd === undefined ? rand(1, 4) : z.lurkCd) - dt;
      if (z.lurkCd <= 0) { z.lurkCd = rand(3, 6); if (Math.random() < SN.chance && lurkers(g) < SN.maxHiders) findCover(g, z, t); }
    }
    const canLunge = AI.lunge && !def.immortal && !def.shield && !def.plants && !def.spit;
    if (canLunge && d < AI.lungeRange * (def.speed > 120 ? 1.25 : 1) && d > 30 && z.lcd <= 0 && !(z.ls > 0) && segClear(g, z.x, z.y, t.x, t.y, z.r)) {
      z.lw = AI.lungeWind; z.lcd = rand(2.4, 4.4) * (def.speed > 120 ? 0.7 : 1); z.lgx = dx / d; z.lgy = dy / d;
      if (t === g.p) sfx(g, 'lunge');
      return { vx: 0, vy: 0, want: Math.atan2(dy, dx) };
    }
    dir = steerDir(g, z, t);
    if (d > 70 && d < 340) {                          // approach from a slight angle so the pack surrounds you
      const k = P.flank * 0.6 * clamp((d - 70) / 220, 0, 1), c = Math.cos(k), s = Math.sin(k);
      const fx = dir.x * c - dir.y * s, fy = dir.x * s + dir.y * c;
      if (!pointBlocked(g, z.x + fx * (z.r + 14), z.y + fy * (z.r + 14))) dir = { x: fx, y: fy };
    }
    want = def.shield ? Math.atan2(dy, dx) : Math.atan2(dir.y, dir.x);
  } else if (z.mode === 'search' || z.mode === 'investigate') {
    z.modeT -= dt;
    const d = Math.hypot(z.last.x - z.x, z.last.y - z.y);
    if (d < 30 || z.modeT <= 0) { z.mode = 'wander'; z.wt = rand(0.8, 2); z.idle = true; }
    else { dir = steerDir(g, z, z.last); sp *= z.mode === 'investigate' ? 0.9 : 0.8; want = Math.atan2(dir.y, dir.x); }
  }
  const grp = dir ? null : humanGroup(g, z);
  if (grp) {                                           // V19: nobody in sight, but they know where the humans are: shamble that way, with the odd stop to sniff the air
    z.wt -= dt;
    if (z.wt <= 0) { z.idle = Math.random() < AI.seekPause; z.wt = z.idle ? rand(0.5, 1.4) : rand(2.5, 5); z.wa = rand(-0.5, 0.5); }
    dir = steerDir(g, z, grp);
    const c = Math.cos(z.wa), s = Math.sin(z.wa), fx = dir.x * c - dir.y * s, fy = dir.x * s + dir.y * c;   // each at a slightly different angle: a loose pack, not a queue
    if (Math.abs(z.wa) <= 0.5 && !blockedAt(g, z.x + fx * (z.r + 18), z.y + fy * (z.r + 18))) dir = { x: fx, y: fy };
    sp *= z.idle ? 0 : z.type === 'basic' || z.type === 'fast' ? AI.seekSpeed : AI.seekSpecial;
    want = Math.atan2(dir.y, dir.x);
  } else if (!dir) {                                   // nobody left to find: loose herds, stopping to look around
    z.wt -= dt;
    if (z.wt <= 0) {
      z.wt = rand(1.5, 3.5); z.idle = Math.random() < 0.45; z.wa = rand(0, 6.28);
      if (Math.random() < 0.4) {                       // drift toward a nearby zombie (herding)
        for (const o of g.zombies) {
          if (o === z || o.state !== 'active') continue;
          const q = (o.x - z.x) ** 2 + (o.y - z.y) ** 2;
          if (q < 260 * 260 && q > 50 * 50) { z.wa = Math.atan2(o.y - z.y, o.x - z.x) + rand(-0.4, 0.4); break; }
        }
      }
    }
    const ax = z.x + Math.cos(z.wa) * (z.r + 18), ay = z.y + Math.sin(z.wa) * (z.r + 18);
    if (blockedAt(g, ax, ay)) z.wa += 2.2;
    dir = { x: Math.cos(z.wa), y: Math.sin(z.wa) };
    sp *= z.idle ? 0 : 0.32;
    want = z.idle ? z.face + Math.sin(g.t * 0.9 + P.ph) * dt * 1.6 : z.wa;
  }
  // shamble: a sideways sway and a lurching, uneven gait
  const lurch = 1 + 0.24 * Math.sin(g.t * P.lurchF * 6.283 + P.ph), sw = Math.sin(g.t * P.swayF * 6.283 + P.ph) * P.sway;
  return { vx: (dir.x - dir.y * sw) * sp * lurch, vy: (dir.y + dir.x * sw) * sp * lurch, want };
}

// ---- special infected (Club Z13 list) ----
// Sapper: walks to a piece of cover near the humans, tears it down, then it's done (walks off).
function sapperBrain(g, z, def, dt, scale) {
  if (!z.sapO || !g.obstacles.includes(z.sapO)) {
    z.sapO = null; z.sapT = 0;
    let best = null, bs = Infinity;
    for (const o of g.obstacles) {
      if (Math.max(o.bw, o.bh) > 220 || o.kind === 'special') continue;
      const cx = o.bx + o.bw / 2, cy = o.by + o.bh / 2, dz = Math.hypot(cx - z.x, cy - z.y);
      if (dz > 1100) continue;
      if (cx < 0 || cy < 0 || cx > CONFIG.arena.width || cy > CONFIG.arena.height) continue;      // V25: a barricade that landed outside the map: nobody can get there
      const sc = (o.temp ? 0 : 400) + dz * 0.5 + Math.hypot(cx - g.p.x, cy - g.p.y);   // your barricades first, then cover near you
      if (sc < bs) { bs = sc; best = o; }
    }
    z.sapO = best;
    if (!best) return zombieBrain(g, z, def, dt, scale);
  }
  const o = z.sapO, circ = o.shape === 'circle', cx = circ ? o.x : o.x + o.w / 2, cy = circ ? o.y : o.y + o.h / 2;
  let ux = z.x - cx, uy = z.y - cy; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  const ext = circ ? o.r : Math.abs(ux) * o.w / 2 + Math.abs(uy) * o.h / 2;
  const ax = cx + ux * (ext + z.r + 5), ay = cy + uy * (ext + z.r + 5), d = Math.hypot(ax - z.x, ay - z.y);
  const want = Math.atan2(cy - z.y, cx - z.x);
  const gap = circ ? ul - o.r : Math.hypot(Math.max(0, Math.abs(z.x - cx) - o.w / 2), Math.max(0, Math.abs(z.y - cy) - o.h / 2));      // V25: touching it is enough (next to the edge of the map the ideal spot can lie outside)
  if (d > 16 && gap > z.r + 10 && z.sapT <= 0) { const dir = steerDir(g, z, { x: ax, y: ay, spot: 1 }); const sp = z.speed * scale; return { vx: dir.x * sp, vy: dir.y * sp, want: Math.atan2(dir.y, dir.x) }; }
  z.sapT += dt; z.wiggle += dt * 20;
  if (z.sapT >= def.sapSec) {                          // cover torn down
    g.obstacles.splice(g.obstacles.indexOf(o), 1); g.nav = buildNav(g.obstacles); g.fields.clear();
    puff(g, cx, cy, '#ffffff', 24, 220, 0.6); confetti(g, cx, cy, 20, 220, 0.6, undefined, 0, ['#7a4b1a', '#2f7a3a', '#ffffff', '#c8102e']); shake(g, 3); sfx(g, 'crash');
    say(g, cx, cy - 30, 'SAPPED!', '#e6d6a8');
    goOut(g, z); return null;
  }
  return { vx: 0, vy: 0, want };
}
// The Demon: goes for your squad-mates first (their tag = possession).
function demonBrain(g, z, def, dt, scale) {
  let t = null, bd = 1200 * 1200;
  for (const h of g.humans) { if (h.dead || h.state !== 'active' || h.possessed) continue; const q = (h.x - z.x) ** 2 + (h.y - z.y) ** 2; if (q < bd) { bd = q; t = h; } }
  if (!t) t = nearestPrey(g, z.x, z.y, z.hunter ? 1e6 : CONFIG.zombies.aggroRange);
  if (!t) return zombieBrain(g, z, def, dt, scale);
  if (g.t - (z.tauntAt || -9) > 5 && (z.x - g.p.x) ** 2 + (z.y - g.p.y) ** 2 < 500 * 500) { z.tauntAt = g.t; say(g, z.x, z.y - z.r - 14, pick(CONFIG.chatter.demon), '#d98aff'); }
  const dir = steerDir(g, z, t), sp = z.speed * scale;
  return { vx: dir.x * sp, vy: dir.y * sp, want: Math.atan2(dir.y, dir.x) };
}
// Jack Sparrow: stumbles about, drifting toward the humans now and then, asking where the rum went.
function jackBrain(g, z, def, dt, scale) {
  z.wt -= dt;
  if (z.wt <= 0) {
    z.wt = rand(0.45, 1.2); const pr = nearestPrey(g, z.x, z.y, 700) || humanGroup(g, z);
    z.wa = pr && Math.random() < 0.45 ? Math.atan2(pr.y - z.y, pr.x - z.x) + rand(-0.6, 0.6) : rand(0, 6.283);
    z.idle = Math.random() < 0.2;
  }
  if (blockedAt(g, z.x + Math.cos(z.wa) * (z.r + 16), z.y + Math.sin(z.wa) * (z.r + 16))) z.wa += 2.3;
  if (g.t - (z.tauntAt || -9) > 4.5 && (z.x - g.p.x) ** 2 + (z.y - g.p.y) ** 2 < 520 * 520) { z.tauntAt = g.t; say(g, z.x, z.y - z.r - 16, pick(CONFIG.chatter.jack), '#ffd9a0'); }
  const sway = Math.sin(g.t * 2.7 + z.wiggle * 0.1) * 0.9 + Math.sin(g.t * 1.1 + z.boomT * 3) * 0.7, a = z.wa + sway, sp = z.idle ? 0 : z.speed * scale * (0.7 + 0.5 * Math.abs(Math.sin(g.t * 1.7)));
  return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, want: a };
}
// A Demon's tag possesses a squad-mate: they hunt another human until they tag one (then they're free),
// get mercy-shot by you, or the Demon takes them when time runs out.
function possess(g, h, z) {
  const def = CONFIG.zombies.types.demon;
  h.possessed = { t: def.possessSec }; h.shootT = 0.8;
  say(g, h.x, h.y - 24, (h.name ? h.name + ': ' : '') + pick(CONFIG.chatter.possessed), '#d98aff');
  say(g, z.x, z.y - z.r - 14, 'Now... make them pay.', '#d98aff');
  confetti(g, h.x, h.y, 20, 160, 0.6, undefined, 0, ['#b04dff', '#2a0a3a', '#ff4dd2']);
  if (g.phase === 1) banner(g, (h.name || 'A squad-mate') + ' is POSSESSED! Mercy-shoot them (manual fire) or run!', '#d98aff', 3);
  goOut(g, z);
}
function updatePossessed(g, h, dt) {
  const P = h.possessed, p = g.p;
  P.t -= dt;
  if (P.t <= 0) { h.possessed = null; say(g, h.x, h.y - 24, 'The Demon takes ' + (h.name || 'them') + '...', '#d98aff'); tagHuman(g, h, false); return; }
  let v = null, bd = Infinity;
  for (const o of g.humans) { if (o === h || o.dead || o.state !== 'active' || o.possessed) continue; const q = (o.x - h.x) ** 2 + (o.y - h.y) ** 2; if (q < bd) { bd = q; v = o; } }
  if (g.phase === 1 && p.eff.cloak <= 0) { const q = (p.x - h.x) ** 2 + (p.y - h.y) ** 2; if (q < bd) { bd = q; v = p; } }
  let vx = 0, vy = 0;
  if (v) {
    const d = Math.sqrt(bd) || 1, a = Math.atan2(v.y - h.y, v.x - h.x);
    if (d > 170) { vx = (v.x - h.x) / d * CONFIG.humans.speed * 1.1; vy = (v.y - h.y) / d * CONFIG.humans.speed * 1.1; }
    h.face = turnTo(h.face || 0, a, dt * 8);
    h.shootT -= dt;
    if (h.shootT <= 0 && d < 300 && segClear(g, h.x, h.y, v.x, v.y, 2)) {
      const sa = a + rand(-0.16, 0.16);
      g.bullets.push({ x: h.x, y: h.y, vx: Math.cos(sa) * 420, vy: Math.sin(sa) * 420, life: 0.85, dmg: 0, pierce: 0, owner: 'c', src: h, hit: [], color: '#b04dff' });
      h.shootT = rand(0.9, 1.3); h.kick = 1;
    }
  }
  if (Math.random() < dt * 0.35) say(g, h.x, h.y - 24, pick(CONFIG.chatter.possessed), '#d98aff');
  h.x += vx * dt; h.y += vy * dt; resolve(g, h);
}

// ---- hiding and peeking (late game) ----
function lurkers(g) {
  if (g.lurkStamp !== g.t) { g.lurkStamp = g.t; g.lurkN = 0; for (const z of g.zombies) if (z.lurk && !z.dead) g.lurkN++; }
  return g.lurkN;
}
// pick a tree / wall / car between this zombie and its prey, and a spot on the far side of it
function findCover(g, z, t) {
  let best = null, bd = 240 * 240;
  for (const o of g.obstacles) {
    if (o.temp) continue;
    const circ = o.shape === 'circle', cx = circ ? o.x : o.x + o.w / 2, cy = circ ? o.y : o.y + o.h / 2;
    const q = (cx - z.x) ** 2 + (cy - z.y) ** 2; if (q > bd) continue;
    const dx = cx - t.x, dy = cy - t.y, dd = Math.hypot(dx, dy); if (dd < 200) continue;
    const ux = dx / dd, uy = dy / dd, ext = circ ? o.r : Math.abs(ux) * o.w / 2 + Math.abs(uy) * o.h / 2;
    if (ext > 140) continue;
    const sx = cx + ux * (ext + z.r + 6), sy = cy + uy * (ext + z.r + 6);
    if (blockedAt(g, sx, sy)) continue;
    const side = Math.random() < 0.5 ? 1 : -1, pe = circ ? o.r : Math.abs(uy) * o.w / 2 + Math.abs(ux) * o.h / 2;
    let px = sx - uy * side * (pe + z.r + 4), py = sy + ux * side * (pe + z.r + 4);
    if (blockedAt(g, px, py)) { px = sx + uy * side * (pe + z.r + 4); py = sy - ux * side * (pe + z.r + 4); if (blockedAt(g, px, py)) continue; }
    bd = q; best = { x: sx, y: sy, px, py };
  }
  if (!best) return;
  const SN = CONFIG.ai.sneak;
  z.lurk = Object.assign(best, { t: rand(SN.waitSec[0], SN.waitSec[1]), peekT: rand(0.6, 1.5), peeking: 0, at: false });
}
function lurk(g, z, def, dt, sp) {
  const L = z.lurk, SN = CONFIG.ai.sneak, t = z.target;
  L.t -= dt;
  const td = t ? Math.hypot(t.x - z.x, t.y - z.y) : 1e9;
  if (!t || z.mode !== 'hunt' || L.t <= 0 || td < SN.springDist) {   // spring out and rush
    z.lurk = null; z.tucked = false;
    if (t && td < 700) { z.burstT = 0.7; mark(g, z, '!', '#ff5050'); }
    return null;
  }
  const want = Math.atan2(t.y - z.y, t.x - z.x);
  if (!L.at) {                                         // sneak over to the cover spot
    const d = Math.hypot(L.x - z.x, L.y - z.y);
    if (d < 10) L.at = true;
    else { const dir = steerDir(g, z, L); return { vx: dir.x * sp * 1.1, vy: dir.y * sp * 1.1, want: Math.atan2(dir.y, dir.x) }; }
  }
  L.peekT -= dt;
  if (L.peeking > 0) L.peeking -= dt;
  else if (L.peekT <= 0) { L.peeking = SN.peekSec * rand(0.8, 1.3); L.peekT = rand(SN.peekEvery[0], SN.peekEvery[1]); }
  const gx = L.peeking > 0 ? L.px : L.x, gy = L.peeking > 0 ? L.py : L.y, d = Math.hypot(gx - z.x, gy - z.y);
  z.tucked = L.peeking <= 0 && d < 12;                  // tucked in behind cover
  if (d < 3) return { vx: 0, vy: 0, want };
  const k = Math.min(1, d / 20) * sp * 1.3;
  return { vx: (gx - z.x) / d * k, vy: (gy - z.y) / d * k, want };
}

// ------------------------------------------------------------------- allies ----
function initAlly(g, h) {
  const used = new Set(g.humans.map((o) => o.name));
  const me = String(g.playerName || '').trim().toLowerCase();   // never give a squad-mate the player's own name
  const free = allyNames().filter((n) => !used.has(n) && n.toLowerCase() !== me);
  h.name = h.wantName || (free.length ? pick(free) : pick(allyNames()) + ' ' + (used.size + 1));
  h.pers = pick(Object.keys(ALLY_PERS));
  h.slotA = rand(0, 6.283); h.slotR = ALLY_PERS[h.pers].slotR * rand(0.85, 1.15);
  h.gun = h.baseGun = pick(ALLY_GUNS[h.pers]);
  const G = ALLY_GUN[h.gun]; h.mag = G.mag; h.ammo = h.mag; h.reloadT = 0; h.kick = 0;
  h.stam = 1; h.sprint = false; h.sockT = rand(6, 12); h.noiseT = 0; h.scan = rand(0, 6.28);
  h.jx = 0; h.jy = 0; h.jT = rand(0.5, 3); h.pauseT = 0;   // milling about near their spot
  h.look = h.slotA; h.lookT = rand(0.5, 2.5); h.tgt = null; // where they're watching, who they're shooting
}
// Every so often one squad-mate wanders off on their own, and the rest of the squad has opinions about it.
function squadSays(g, about, lines, delay) {
  if (!lines || !lines.length) return;
  const p = g.p, others = g.humans.filter((o) => o !== about && !o.dead && o.state === 'active' && o.name && (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < 600 * 600);
  const who = others.length ? pick(others) : null, line = nameLine(pick(lines), about.name);
  (g.squadQ = g.squadQ || []).push({ t: delay || 0, who, line });
}
function squadRunoff(g, act, dt) {
  const H = CONFIG.humans, C = CONFIG.chatter, p = g.p;
  if (g.runoffT === undefined) g.runoffT = rand(18, 30);
  g.runoffT -= dt;
  if (g.runoffT <= 0 && !act.some((h) => h.rogue) && act.length >= 3) {
    g.runoffT = rand(H.runoffEverySec[0], H.runoffEverySec[1]);
    const cand = act.filter((h) => !(h.stunT > 0) && g.helper !== h);
    const h = cand.find((o) => o.pers === 'scout' || o.pers === 'brave') || pick(cand);
    if (h) {
      const a = rand(0, 6.283), A = CONFIG.arena, r = g.story ? rand(300, 420) : rand(480, 650);
      h.rogue = { x: clamp(p.x + Math.cos(a) * r, 60, A.width - 60), y: clamp(p.y + Math.sin(a) * r, 60, A.height - 60), t: rand(6, 10) };
      if (C.runoffSelf) say(g, h.x, h.y - 22, pick(C.runoffSelf), '#cfe6ff');
      h.awaySaid = false;
    }
  }
  for (const h of act) {
    if (!h.name) continue;
    if (h.rogue && (h.rogue.t -= dt) <= 0) h.rogue = null;
    const pd = Math.hypot(h.x - p.x, h.y - p.y);
    if (!h.away && pd > 380) { h.away = true; if ((h.rogue || g.t - (g.runoffSayAt || -99) > 12) && !h.awaySaid) { h.awaySaid = true; g.runoffSayAt = g.t; squadSays(g, h, C.runoff, 0.3); } }
    else if (h.away && pd < 200) { h.away = false; if (h.awaySaid && C.back) say(g, h.x, h.y - 22, pick(C.back), '#cfe6ff'); h.awaySaid = false; }
  }
  if (g.squadQ) for (const q of g.squadQ) {
    q.t -= dt;
    if (q.t <= 0) { q.done = true; const w = q.who && !q.who.dead && q.who.state === 'active' ? q.who : null; say(g, w ? w.x : p.x, (w ? w.y : p.y) - 24, w ? q.line : q.line, '#ffd9a0'); }
  }
  if (g.squadQ) g.squadQ = g.squadQ.filter((q) => !q.done);
}
function turnTo(a, want, max) { const d = Math.atan2(Math.sin(want - a), Math.cos(want - a)); return a + clamp(d, -max, max); }

// The squad's blasters upgrade with yours, up to the FDL-3 (nobody else gets a Proton Pack or MOAB)
const ALLY_TIERS = ['jolt', 'outlaw', 'stryfe', 'fdl3'];
function syncAllyGuns(g) {
  const id = CONFIG.blasters[g.p.blaster] ? CONFIG.blasters[g.p.blaster].id : 'jolt';
  const tier = Math.min(3, Math.max(0, ALLY_TIERS.indexOf(id) < 0 ? 3 : ALLY_TIERS.indexOf(id)));
  for (const h of g.humans) {
    if (h.dead || h.tierSeen === tier || !ALLY_GUN[h.gun] || h.team) continue;   // (ZTDM teams keep their class blasters)
    h.tierSeen = tier;
    const want = ALLY_TIERS[Math.max(ALLY_TIERS.indexOf(h.baseGun || h.gun), tier)];
    if (want !== h.gun) { h.gun = want; h.mag = ALLY_GUN[want].mag; h.ammo = h.mag; h.reloadT = 0; }
  }
}
// Squad on the move (goes into ai.js, see build.js). Everyone gets a lane beside or just ahead of you and runs at your pace,
// so nobody chases the same spot behind you. Standing still: the old loose ring.
function squadTravel(g, act, p, dt) {
  const m = p.mo || (p.mo = { x: 0, y: 0, hx: 1, hy: 0, t: 0, n: 0, go: false }), dx = m.lx === undefined ? 0 : p.x - m.lx, dy = m.lx === undefined ? 0 : p.y - m.ly;
  m.lx = p.x; m.ly = p.y;
  if (dt > 0 && dx * dx + dy * dy < 3600) { const f = Math.min(1, dt * 6); m.x += (dx / dt - m.x) * f; m.y += (dy / dt - m.y) * f; }
  m.sp = Math.hypot(m.x, m.y);
  m.go = g.phase === 1 && !g.zdtm && !(g.rallyT > 0) && !(g.scn && g.scn.id === 'escort' && !g.scnDone) && m.sp > (m.go ? 28 : 52);
  if (!m.go) { m.t = 0; return null; }
  { const f = Math.min(1, dt * 3.5), l = Math.hypot(m.hx += (m.x / m.sp - m.hx) * f, m.hy += (m.y / m.sp - m.hy) * f) || 1; m.hx /= l; m.hy /= l; }
  const L = act.filter((h) => h.name && !h.vip && !h.trapped && !h.possessed && !h.rogue && !(h.stunT > 0));
  m.t -= dt;
  const turned = m.ax !== undefined && m.hx * m.ax + m.hy * m.ay < 0.8;
  if (m.t <= 0 || m.n !== L.length || turned) {                       // who runs where: keep the order they are already in, so nobody crosses over
    m.t = 2.5; m.n = L.length; m.ax = m.hx; m.ay = m.hy;
    const S = L.map((h, i) => { const s = i % 2 ? 1 : -1, r = i >> 1; return { a: s * (72 + (r % 2) * 66), f: (r % 2 ? -12 : 48) - (r >> 1) * 88 }; }).sort((a, b) => a.a - b.a || a.f - b.f);
    const by = L.map((h) => ({ h, a: (h.x - p.x) * -m.hy + (h.y - p.y) * m.hx })).sort((a, b) => a.a - b.a);
    by.forEach((o, i) => { o.h.lane = S[i]; o.h.laneI = i; });
  }
  return m;
}
// where that lane is right now: a wall on your side? squeeze in, or run on the other side. Single file only when there is no room at all
function laneSpot(g, h, p, m, dt) {
  h.laneT = (h.laneT || 0) - dt;
  const at = (k) => { const o = k < 0, a = o ? -h.lane.a * 0.75 : h.lane.a * k, f = o ? h.lane.f - 62 + (h.laneI % 2) * 124 : h.lane.f; return { x: p.x + m.hx * f - m.hy * a, y: p.y + m.hy * f + m.hx * a }; };
  if (h.laneT <= 0 || h.laneK === undefined) {
    h.laneT = 0.2 + (h.laneI % 4) * 0.03; h.laneK = 0;
    for (const k of [1, 0.75, -1]) { const s = at(k); if (!pointBlocked(g, s.x, s.y) && segClear(g, p.x, p.y, s.x, s.y, h.r)) { h.laneK = k; break; } }
    const s = h.laneK ? at(h.laneK) : p; h.laneSee = segClear(g, h.x, h.y, s.x, s.y, h.r);
  }
  if (h.laneK) return at(h.laneK);
  const b = 46 + h.laneI * 36; return { x: p.x - m.hx * b, y: p.y - m.hy * b };
}
function laneMove(g, h, p, m, dt, cap) {
  const s = laneSpot(g, h, p, m, dt), dx = s.x - h.x, dy = s.y - h.y, d = Math.hypot(dx, dy) || 1, top = Math.min(cap, m.sp * 1.4 + 50);
  if (!h.laneSee && d > 60) { const q = steerDir(g, h, p); return [q.x * top, q.y * top]; }
  const k = Math.min(170, d * 2.4) / d; let vx = m.x + dx * k, vy = m.y + dy * k; const l = Math.hypot(vx, vy); if (l > top) { vx *= top / l; vy *= top / l; } return [vx, vy];
}
// nobody stands inside somebody else, least of all you
function elbowRoom(h, act, p, R) {
  let x = 0, y = 0;
  for (const o of [p, ...act]) if (o !== h) { const dx = h.x - o.x, dy = h.y - o.y, d2 = dx * dx + dy * dy; if (d2 < R * R) { const d = Math.sqrt(d2) || 1, k = (R - d) / R * 110; x += (d2 ? dx / d : Math.cos(h.slotA)) * k; y += (d2 ? dy / d : Math.sin(h.slotA)) * k; } }
  return [x, y];
}

function updateHumans(g, dt) {
  const H = CONFIG.humans, p = g.p, AI = CONFIG.ai;
  if (g.phase === 1 && !g.zdtm) syncAllyGuns(g);
  // A loose squad, not a ring: everyone keeps their own favourite spot near you, and only
  // shuffles over when they're standing on top of a squadmate.
  const act = g.humans.filter((h) => !h.dead && h.state === 'active');
  for (const h of act) {
    if (!h.name) continue;
    for (const o of act) if (o !== h && o.name && Math.abs(angDiff(h.slotA, o.slotA)) < 0.6 && Math.abs(h.slotR - o.slotR) < 40) {
      h.slotA += Math.sign(Math.sin(h.slotA - o.slotA) || 1) * dt * 0.5;
    }
    h.slotA += Math.sin(g.t * 0.13 + h.scan) * dt * 0.05;   // slow, individual drift
  }

  const tv = g.invite ? squadTravel(g, act, p, dt) : null;      // campaign only
  // stunned humans (you or allies) are cured when another human touches them
  const free = act.filter((h) => !(h.stunT > 0));
  const need = (g.phase === 1 && p.stunT > 0) ? p : (act.find((h) => h.stunT > 0) || null);
  g.helper = null;
  if (need) {
    let helper = null, hd = Infinity;
    for (const h of free) { if (h === need || h.vip || h.trapped || h.possessed) continue; const d = (h.x - need.x) ** 2 + (h.y - need.y) ** 2; if (d < hd) { hd = d; helper = h; } }
    if (g.phase === 1 && need !== p && p.stunT <= 0 && (p.x - need.x) ** 2 + (p.y - need.y) ** 2 < hd) helper = p;   // you can cure allies too
    g.helper = helper;
    if (helper && (helper.x - need.x) ** 2 + (helper.y - need.y) ** 2 < (helper.r + need.r + 8) ** 2) {
      if (need === p) p.stunT = 0; else need.stunT = 0;
      say(g, need.x, need.y - 24, need === p ? 'Cured! (thanks ' + (helper.name || 'pal') + ')' : 'Thanks!', '#9be37b');
      confetti(g, need.x, need.y, 14, 140, 0.5, undefined, 0, ['#9be37b', '#ffffff']);
    } else if (helper && helper !== p && Math.random() < dt * 0.6) say(g, helper.x, helper.y - 22, need === p ? "I'm coming!" : 'Hold on!', '#cfe6ff');
  }
  g.callT = (g.callT || 3) - dt;
  const rally = g.phase === 1 ? null : rallyHuman(g, act);
  if (g.phase === 1) squadRunoff(g, act, dt);

  for (const h of g.humans) {
    if (h.dead) continue;
    if (h.state === 'tagged') {
      h.outT -= dt;
      if (h.outT <= 0) { convertHuman(g, h); continue; }
      h.x += h.ox * H.speed * 0.7 * dt; h.y += h.oy * H.speed * 0.7 * dt; resolve(g, h);
      continue;
    }
    if (h.state === 'snatched') continue;              // being carried off by Krampus
    if (!h.name) initAlly(g, h);
    const PS = ALLY_PERS[h.pers];
    if (h.stunT > 0) { h.stunT -= dt; continue; }
    if (h.possessed) { updatePossessed(g, h, dt); continue; }
    if (h.vip && g.phase === 1 && typeof scnVip === 'function') { scnVip(g, h, dt); continue; }   // Escort: the VIP walks only while you're close
    h.shootT -= dt; h.sockT -= dt; h.noiseT -= dt; h.kick = Math.max(0, (h.kick || 0) - dt * 7);
    if (h.reloadT > 0) { h.reloadT -= dt; if (h.reloadT <= 0) h.ammo = h.mag; }

    let best = null, bd = Infinity;
    for (const z of enemies(g)) {
      if (!isThreat(z)) continue;
      const d2 = (z.x - h.x) ** 2 + (z.y - h.y) ** 2;
      if (d2 < bd) { bd = d2; best = z; }
    }
    if (g.phase === 2 && !p.needBase) {               // the player is a zombie now (and back in)
      const d2 = (p.x - h.x) ** 2 + (p.y - h.y) ** 2;
      if (d2 < bd) { bd = d2; best = p; }
    }
    const d = Math.sqrt(bd), base = H.speed * PS.speed;
    let vx = 0, vy = 0, sprint = false;
    const needT = need && g.helper === h ? need : null;
    if (g.rallyT > 0 && g.phase === 1 && !h.trapped) {   // Invictus FORM VOLTRON: the squad is magnetically pulled into a ring on you
      const a = (h.rallySlot !== undefined ? h.rallySlot : h.slotA) + (g.t * 0.6), R = g.rallyR || 54;
      const sx = p.x + Math.cos(a) * R, sy = p.y + Math.sin(a) * R, sd = Math.hypot(sx - h.x, sy - h.y);
      if (sd > 4) {
        const pull = Math.min(sd, (260 + sd * 4) * dt), nx = h.x + (sx - h.x) / sd * pull, ny = h.y + (sy - h.y) / sd * pull;
        if (!blockedAt(g, nx, ny)) { h.x = nx; h.y = ny; } else { vx = (sx - h.x) / sd; vy = (sy - h.y) / sd; sprint = true; }
      }
    } else if (needT && !(best && d < 70)) {                  // protect the stunned: run over and touch them
      const q = steerDir(g, h, needT);                 // V17: squad-mates walk AROUND fences and cars (they used to push straight into them)
      vx = q.x; vy = q.y; sprint = true;
    } else if (h.rogue && !(best && d < 100)) {        // wandered off on their own
      const rx = h.rogue.x - h.x, ry = h.rogue.y - h.y, rd = Math.hypot(rx, ry);
      if (rd > 20) { const q = steerDir(g, h, h.rogue); vx = q.x; vy = q.y; sprint = rd > 200; }
    } else if (best && d < H.fleeRange * PS.flee) {    // kite: back away, but drift toward the group
      let ax = (h.x - best.x) / (d || 1), ay = (h.y - best.y) / (d || 1);
      if (g.phase === 1) {
        const pd = Math.hypot(p.x - h.x, p.y - h.y);
        if (pd > 180) { const q = pd > 300 ? steerDir(g, h, p) : { x: (p.x - h.x) / pd, y: (p.y - h.y) / pd }, k = pd > 300 ? 0.95 : 0.45; ax += q.x * k; ay += q.y * k; }   // V19: cut off from you, they work their way back while dodging
      } else if (rally && rally !== h && (rally.x - h.x) ** 2 + (rally.y - h.y) ** 2 > 200 * 200) { const q = steerDir(g, h, rally); ax += q.x * 0.6; ay += q.y * 0.6; }
      vx = ax - ay * h.side * 0.6; vy = ay + ax * h.side * 0.6;
      const l = Math.hypot(vx, vy) || 1; vx /= l; vy /= l;
      sprint = d < 130;
    } else if (g.phase === 1) {                         // stay near your spot, but mill about in it
      h.jT -= dt;
      if (h.jT <= 0) {
        h.jT = rand(1.8, 5); const ja = rand(0, 6.283), jr = rand(0, 48); h.jx = Math.cos(ja) * jr; h.jy = Math.sin(ja) * jr;
        h.pauseT = Math.random() < 0.35 ? rand(0.6, 2) : 0;   // sometimes just stand there a moment
      }
      // escort: the squad forms a loose ring around the VIP instead of around you
      const vip = g.phase === 1 && g.scn && g.scn.id === 'escort' && !g.scnDone && g.scn.vip && !g.scn.vip.dead && g.scn.vip.state === 'active' ? g.scn.vip : null;
      if (h.rushTo && ((h.rushT -= dt) <= 0 || Math.hypot(h.x - h.rushTo.x, h.y - h.rushTo.y) < 70)) h.rushTo = null;   // ZTDM: push up at GO
      const ax = h.rushTo ? h.rushTo.x : vip ? vip.x : p.x, ay = h.rushTo ? h.rushTo.y : vip ? vip.y : p.y, sr = h.rushTo ? 30 : vip ? 85 + (h.slotR % 60) : h.slotR;
      const sx = ax + Math.cos(h.slotA) * sr + h.jx, sy = ay + Math.sin(h.slotA) * sr + h.jy, sd = Math.hypot(sx - h.x, sy - h.y);
      if (h.pauseT > 0 && sd < 110) h.pauseT -= dt;
      else if (sd > 14) { const k = clamp(sd / 110, 0.22, 1); const q = sd > 60 && !segClear(g, h.x, h.y, sx, sy, h.r) ? steerDir(g, h, h.rushTo || vip || p) : { x: (sx - h.x) / sd, y: (sy - h.y) / sd }; vx = q.x * k; vy = q.y * k; sprint = sd > 260; }
    } else {                                            // you turned: the survivors huddle and roam
      h.wt -= dt;
      const rd = rally && rally !== h ? Math.hypot(rally.x - h.x, rally.y - h.y) : 0;
      if (h.wt <= 0) { h.wa = rand(0, 6.28); h.wt = rand(1, 3); }
      if (rd > 150) { const q = steerDir(g, h, rally); vx = q.x * 0.95; vy = q.y * 0.95; sprint = rd > 420; }   // V19: separated: get back to the others
      else { const k = rally === h ? 0.28 : 0.45; vx = Math.cos(h.wa) * k; vy = Math.sin(h.wa) * k; }
    }
    // V27: left behind: drop everything and run at your speed until they are back with you
    const K = H.keepUp, pd = Math.hypot(p.x - h.x, p.y - h.y), stay = g.phase !== 1 || g.zdtm || h.trapped || h.rogue || needT || g.rallyT > 0 || (g.scn && g.scn.id === 'escort' && !g.scnDone);
    h.keep = !stay && (pd > K.from || (h.keep && pd > K.to)) && !(best && d < 60);
    const trav = tv && h.lane && !stay && !(best && d < (pd > K.from ? 60 : 110));      // on the move with you, unless a zombie is right there
    if (trav) sprint = tv.sp > base; else if (h.keep) { const q = steerDir(g, h, p); vx = q.x; vy = q.y; sprint = true; }
    // stamina
    if (sprint && h.stam > 0.08 && (vx || vy)) { h.stam = Math.max(0, h.stam - dt * 0.32); h.sprint = true; }
    else { h.stam = Math.min(1, h.stam + dt * 0.22); h.sprint = false; }
    const sp = base * (h.sprint ? AI.allySprint : 1) * (h.stam <= 0.05 ? 0.8 : 1), run = h.keep ? CONFIG.player.speed * g.mods.speed * Math.max(1, p.sm || 1) * K.over : 0;
    vx *= Math.max(sp, run); vy *= Math.max(sp, run);
    if (trav) [vx, vy] = laneMove(g, h, p, tv, dt, CONFIG.player.speed * g.mods.speed * Math.max(1, p.sm || 1) * 1.38);
    if (g.invite && !h.trapped && !h.pin && !needT && !(g.rallyT > 0)) { const e = elbowRoom(h, act, p, 60); vx += e[0]; vy += e[1]; }

    // where am I watching? each ally glances around on their own clock
    h.lookT -= dt;
    if (h.lookT <= 0) {
      h.lookT = rand(1.2, 3.6); const r = Math.random(), out = g.phase === 1 ? Math.atan2(h.y - p.y, h.x - p.x) : h.face;
      if (r < 0.5) h.look = out + rand(-1.1, 1.1);                       // cover your own side
      else if (r < 0.7 && best) h.look = Math.atan2(best.y - h.y, best.x - h.x) + rand(-0.3, 0.3);   // eye the closest one
      else if (r < 0.85 && g.phase === 1) h.look = Math.atan2(p.y - h.y, p.x - h.x);                 // check on you
      else h.look = rand(0, 6.283);                                       // check six
    }
    // who do I shoot? the zombies in the direction I'm watching count as "closer", and I stick
    // with my target for a bit, so the squad spreads its fire instead of all aiming at one zombie
    let tgt = null;
    if (best && d < H.shootRange) {
      let ts = Infinity;
      const keep = h.tgt && isThreat(h.tgt) ? h.tgt : null;
      for (const z of enemies(g)) {
        if (!isThreat(z) || !isTarget(z)) continue;
        const zd = Math.hypot(z.x - h.x, z.y - h.y); if (zd > H.shootRange) continue;
        let sc = zd * (1 + 0.55 * Math.abs(angDiff(h.look, Math.atan2(z.y - h.y, z.x - h.x))));
        if (z === keep) sc *= 0.7;
        if (zd < 60) sc *= 0.4;                                           // too close to ignore
        if (g.phase === 1 && (z.x - p.x) ** 2 + (z.y - p.y) ** 2 < 160 * 160) sc *= 0.35;   // it's about to get you: protect the MC
        if (sc < ts) { ts = sc; tgt = z; }
      }
      if (g.phase === 2 && best === p) tgt = p;
    }
    h.tgt = tgt;

    // shooting: limited magazine, reload pauses
    const inRange = !!tgt;
    if (inRange && h.shootT <= 0 && h.reloadT <= 0 && h.ammo > 0 && Math.abs(angDiff(Math.atan2(tgt.y - h.y, tgt.x - h.x), h.face)) < 0.5 && segClear(g, h.x, h.y, tgt.x, tgt.y, 2)) {
      const a = Math.atan2(tgt.y - h.y, tgt.x - h.x) + rand(-0.14, 0.14);   // not perfectly accurate
      g.bullets.push({ x: h.x, y: h.y, vx: Math.cos(a) * H.bulletSpeed, vy: Math.sin(a) * H.bulletSpeed, life: 0.9, dmg: H.bulletDamage, pierce: 0, owner: 'h', src: h, hit: [], color: '#9bd1ff' });
      h.shootT = (H.shootCooldown + rand(0, 0.3)) * PS.shoot * ALLY_GUN[h.gun].rate * (g.rallyT > 0 ? 0.45 : 1); h.kick = 1;
      if (h.noiseT <= 0) { emitNoise(g, h.x, h.y, 300); h.noiseT = 0.6; }
      if (--h.ammo <= 0) { h.reloadT = ALLY_GUN[h.gun].reload * rand(0.9, 1.3); if (Math.random() < 0.35) say(g, h.x, h.y - 22, pick(['Reloading!', 'Mag out!', 'Cover me!']), '#cfe6ff'); }
    }
    if (h.pers === 'socker' && best && d > 90 && d < 320 && h.sockT <= 0) {
      g.grenades.push({ x: h.x, y: h.y, tx: best.x, ty: best.y, life: 1.4, ally: true });
      h.sockT = rand(9, 13); if (Math.random() < 0.5) say(g, h.x, h.y - 22, 'Sock out!', '#cfe6ff');
    }
    // call-outs
    if (g.phase === 1 && g.callT <= 0 && Math.hypot(p.x - h.x, p.y - h.y) < 320) {
      for (const z of g.zombies) {
        if (z.state !== 'active') continue;
        const zx = z.x - p.x, zy = z.y - p.y, zd = Math.hypot(zx, zy);
        if (zd < 170 && zd > 1 && (zx * p.dx + zy * p.dy) / zd < -0.35) { say(g, h.x, h.y - 22, pick(['Behind you!', 'On your six!', 'Watch your back!']), '#ffd166'); g.callT = rand(6, 10); break; }
      }
    }
    // turn (not snap) toward: the target, else where you're running, else where you're watching
    let wantF = h.look + Math.sin(g.t * 0.7 + h.scan) * 0.25;
    const mv = Math.hypot(vx, vy);
    if (inRange) wantF = Math.atan2(tgt.y - h.y, tgt.x - h.x);
    else if (h.sprint || mv > base * 0.75) wantF = Math.atan2(vy, vx);
    h.face = turnTo(h.face || 0, wantF, dt * (inRange ? 11 : 4.5));
    if (g.zones.length) [vx, vy] = groundMove(g, h, vx, vy, dt);
    const prevX = h.x, prevY = h.y;
    h.x += vx * dt; h.y += vy * dt;
    resolve(g, h);
    if (Math.abs(h.x - prevX - vx * dt) + Math.abs(h.y - prevY - vy * dt) > 0.5) h.side = -h.side; // bumped into something: try the other way round
    if (h.pin) { h.x = h.pin.x; h.y = h.pin.y; }      // Rescue: stuck behind the barricade
  }
  if (g.rallyT > 0) g.rallyT -= dt;
  // zombies (and Zanta) tag humans
  for (const h of g.humans) {
    if (h.dead || h.state !== 'active') continue;
    for (const z of enemies(g)) {
      if (!canTag(z)) continue;
      if ((z.x - h.x) ** 2 + (z.y - h.y) ** 2 < (z.r + h.r + (z.reach || 0)) ** 2) {
        if (z.type === 'demon') { if (!h.possessed) { possess(g, h, z); g.demonDone = true; } break; }   // one possession and the Demon is gone
        if (z.boss === 'bfz' && z.stag > 0) { stunByNoodle(g, h); break; }   // staggered BFZ: stun, not tag
        tagHuman(g, h, false);
        if ((h.rogue || h.away) && g.phase === 1) squadSays(g, h, CONFIG.chatter.goneTagged, 0.6);
        break;
      }
    }
  }
  g.humans = g.humans.filter((h) => !h.dead);
}

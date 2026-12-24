'use strict';
// V10 stage scenarios (pure logic). Each stage of a run rolls one of its two scenarios. Completing it summons
// the stage boss; failing it (the VIP or the trapped squad-mate gets tagged, the van leaves) ends the run.
//   Stage 2  Supply Run   - carry 4 crates back to base (25% slower, no sprint while carrying)
//            Rescue       - a squad-mate is trapped behind a barricade far away: stand next to it 6s to break it
//   Stage 3  Escort       - the VIP (gold name) walks slowly, only while you're close. Zombies go for the VIP first
//            Hold the Line- stay inside the ring for 3 minutes in total (the clock only runs while you're in it)
//   Stage 4  Extraction   - reach the van at the far end within 4 minutes. Tanks and sappers block the way
//            Signal Fires - light 3 flares: stand still next to each one for 5s (moving resets it). Each brings a wave

// is obstacle q within `gap` of the rect o? (a gap you and the horde can walk through)
function rectNear(o, q, gap) {
  if (q.shape === 'circle') return Math.hypot(q.x - clamp(q.x, o.x, o.x + o.w), q.y - clamp(q.y, o.y, o.y + o.h)) < q.r + gap;
  return o.x - gap < q.x + q.w && o.x + o.w + gap > q.x && o.y - gap < q.y + q.h && o.y + o.h + gap > q.y;
}
function scnStart(g, id) {
  const C = CONFIG.scenarios[id], p = g.p, A = CONFIG.arena;
  g.scn = { id, t: 0 };
  const S = g.scn;
  const far = () => ({ x: p.x < A.width / 2 ? A.width - 260 : 260, y: clamp(p.y + rand(-500, 500), 260, A.height - 260) });
  if (id === 'supply') {
    S.home = { x: p.x, y: p.y, r: 120 }; S.crates = []; S.got = 0;
    for (let i = 0; i < C.crates; i++) {
      let pos = null;
      for (let k = 0; k < 20 && !pos; k++) { const q = freeSpot(g, p.x, p.y, 650, 1350, 20); if (!S.crates.some((c) => Math.hypot(c.x - q.x, c.y - q.y) < 380)) pos = q; }
      pos = pos || freeSpot(g, p.x, p.y, 650, 1350, 20);
      S.crates.push({ x: pos.x, y: pos.y, state: 'ground' });
    }
  } else if (id === 'rescue') {
    const f = far(), pos = freeSpot(g, p.x + (f.x - p.x) * C.near, p.y + (f.y - p.y) * C.near, 0, 300, 70);      // V26: a third closer
    const h = makeHuman(g, 0, 0); h.x = pos.x; h.y = pos.y; initAlly(g, h); h.trapped = true; h.pin = { x: pos.x, y: pos.y };
    g.humans.push(h); S.mate = h; S.breakT = 0;
    // a ring of crates with one gap (facing away from you): zombies can still squeeze in
    const n = 8, R = 50, gapA = Math.atan2(pos.y - p.y, pos.x - p.x);
    for (let i = 0; i < n; i++) {
      const a = gapA + (i + 0.5) / n * 6.283; if (i === n - 1) continue;
      const cx = pos.x + Math.cos(a) * R, cy = pos.y + Math.sin(a) * R, w = 30, hh = 30;
      const o = { kind: 'crate', shape: 'rect', x: cx - w / 2, y: cy - hh / 2, w, h: hh, scnRing: true };
      o.bx = o.x; o.by = o.y; o.bw = w; o.bh = hh; g.obstacles.push(o);
    }
    g.nav = buildNav(g.obstacles); g.fields.clear();
  } else if (id === 'escort') {
    const h = makeHuman(g, 60, 90); initAlly(g, h); h.vip = true; h.name = 'VIP ' + h.name; g.humans.push(h); S.vip = h;
    const f = far(); S.goal = freeSpot(g, f.x, f.y, 0, 200, 40);
  } else if (id === 'hold') {
    // V14: three zones in a row, each with gift-box cover around it (the sapper's favourite snack)
    // V19: a zone goes where there is room: most of the 24 straight ways out of it are clear before any cover is put down
    const ways = (z) => { let n = 0; for (let k = 0; k < 24; k++) { let ok = true; for (let d = 0; d < 230 && ok; d += 8) if (blockedAt(g, z.x + Math.cos(k / 24 * 6.283) * d, z.y + Math.sin(k / 24 * 6.283) * d, 16)) ok = false; if (ok) n++; } return n; };
    S.zones = []; let from = p;
    for (let i = 0; i < C.zones; i++) { let z = null, zw = -1; for (let k = 0; k < 12 && zw < 14; k++) { const q = freeSpot(g, from.x, from.y, i ? 650 : 380, i ? 900 : 620, 60), w = S.zones.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 420) ? 0 : ways(q); if (w > zw) { z = q; zw = w; } } z.r = C.ringR; S.zones.push(z); from = z; }
    for (const z of S.zones) for (let k = 0; k < C.cover; k++) for (let tries = 0; tries < 8; tries++) {
      // V17: evenly spread just outside the ring (the middle stays clear to dodge in), never close enough to anything to wall you in
      const a = (k + 0.5) / C.cover * 6.283 + rand(-0.12, 0.12) * (1 + tries), rr = z.r + rand(5, 35), horiz = Math.abs(Math.cos(a)) < 0.6, w = horiz ? 90 : 26, h = horiz ? 26 : 90;
      const cx = z.x + Math.cos(a) * rr, cy = z.y + Math.sin(a) * rr, o = { kind: 'gifts', shape: 'rect', x: cx - w / 2, y: cy - h / 2, w, h };
      o.bx = o.x; o.by = o.y; o.bw = w; o.bh = h; if (!g.obstacles.some((q) => rectNear(o, q, C.coverGap))) { g.obstacles.push(o); (z.cv = z.cv || []).push(o); break; }
    }
    // still too few ways out: take away the piece of cover that opens up the most
    for (const z of S.zones) { for (let w = ways(z); w < 6 && z.cv && z.cv.length > 3;) { let best = null; for (const o of z.cv) { const all = g.obstacles; g.obstacles = all.filter((q) => q !== o); const n = ways(z); g.obstacles = all; if (!best || n > best.n) best = { o, n }; } g.obstacles.splice(g.obstacles.indexOf(best.o), 1); z.cv.splice(z.cv.indexOf(best.o), 1); w = best.n; } delete z.cv; }
    g.nav = buildNav(g.obstacles); g.fields.clear();
    S.zi = 0; S.ring = S.zones[0]; S.held = 0; S.total = 0; S.waveT = 4;
  } else if (id === 'extract') {
    const f = far(); S.van = freeSpot(g, f.x, f.y, 0, 200, 60); S.left = C.sec;
    for (const [k, type] of [[0.4, 'tank'], [0.55, 'sapper'], [0.68, 'tank'], [0.8, 'sapper']]) {   // the way is blocked
      const z = spawnZombie(g, 0, 0, type), q = freeSpot(g, p.x + (S.van.x - p.x) * k, p.y + (S.van.y - p.y) * k + rand(-120, 120), 0, 140, z.r);
      z.x = q.x; z.y = q.y; z.debug = true;
    }
  } else if (id === 'fires') {
    S.flares = [];
    for (let i = 0; i < C.n; i++) {
      let pos = null;
      for (let k = 0; k < 30 && !pos; k++) { const q = freeSpot(g, p.x, p.y, 450, 1350, 20); if (!S.flares.some((f) => Math.hypot(f.x - q.x, f.y - q.y) < 500)) pos = q; }
      pos = pos || freeSpot(g, p.x, p.y, 450, 1350, 20);
      S.flares.push({ x: pos.x, y: pos.y, t: 0, lit: false });
    }
    S.lit = 0;
  }
}

function scnWave(g, x, y, n, minD, maxD) {
  for (let i = 0; i < n; i++) {
    const z = spawnZombie(g, 0, 0), a = rand(0, 6.283), d = rand(minD, maxD);
    const q = freeSpot(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 0, 120, z.r); z.x = q.x; z.y = q.y; z.mode = 'hunt'; z.target = g.p; z.debug = true;
  }
}

// returns null, 'done', or { fail: true, why, at }
function scnUpdate(g, dt, inp) {
  const S = g.scn; if (!S) return 'done';
  const C = CONFIG.scenarios[S.id], p = g.p, me = g.phase === 1;
  S.t += dt;
  if (S.id === 'supply') {
    const c = S.carrying;
    if (!c) {
      for (const k of S.crates) if (k.state === 'ground' && me && (k.x - p.x) ** 2 + (k.y - p.y) ** 2 < (p.r + 24) ** 2) {
        k.state = 'carried'; S.carrying = k; p.carrying = k; say(g, p.x, p.y - 30, 'Got one! Back to base!', '#ffd166'); sfx(g, 'pickup'); break;
      }
    } else {
      c.x = p.x; c.y = p.y - 20;
      if (Math.hypot(p.x - S.home.x, p.y - S.home.y) < S.home.r) {
        c.state = 'home'; c.x = S.home.x + rand(-40, 40); c.y = S.home.y + rand(-40, 40); S.carrying = null; p.carrying = null; S.got++;
        sfx(g, 'coin'); say(g, p.x, p.y - 30, 'Crate ' + S.got + '/' + C.crates + '!', '#7bf0a0');
        if (S.got >= C.crates) return 'done';
      }
    }
  } else if (S.id === 'rescue') {
    const h = S.mate;
    if (h.dead || h.state !== 'active') return { fail: true, why: (h.name || 'Your squad-mate') + ' was tagged before you got there', at: { x: h.x, y: h.y } };
    const near = me && Math.hypot(p.x - h.x, p.y - h.y) < 120;
    S.breakT = near ? S.breakT + dt : Math.max(0, S.breakT - dt * 0.5);
    if (near && Math.random() < dt * 2) puff(g, h.x + rand(-50, 50), h.y + rand(-50, 50), '#b8742a', 3, 80, 0.4);
    if (S.breakT >= C.breakSec) {
      g.obstacles = g.obstacles.filter((o) => !o.scnRing); g.nav = buildNav(g.obstacles); g.fields.clear();
      h.trapped = false; h.pin = null; say(g, h.x, h.y - 26, h.name + ': I owe you one!', '#cfe6ff');
      confetti(g, h.x, h.y, 30, 220, 0.6, undefined, 0, ['#b8742a', '#e6c08a', '#ffffff']);
      return 'done';
    }
  } else if (S.id === 'escort') {
    const v = S.vip;
    if (g.phase === 2) return null;                  // V25: you turned: the VIP runs and fights like everybody else, and tagging them does not end the run
    if (v.dead || v.state !== 'active') return { fail: true, why: 'The VIP was tagged', at: { x: v.x, y: v.y } };
    if (Math.hypot(v.x - S.goal.x, v.y - S.goal.y) < 90) { say(g, v.x, v.y - 26, 'Made it! Thank you!', '#ffd166'); return 'done'; }
  } else if (S.id === 'hold') {
    const inside = me && Math.hypot(p.x - S.ring.x, p.y - S.ring.y) < S.ring.r;
    S.inside = inside;
    if (inside) {
      S.held += dt; S.total += dt; S.waveT -= dt;
      if (S.waveT <= 0) { S.waveT = C.waveEvery; scnWave(g, S.ring.x, S.ring.y, C.waveN, 600, 780); sfx(g, 'announce'); }
    }
    if (S.held >= C.needSec) {                       // zone held: on to the next one
      S.zi++; S.held = 0; S.waveT = 4;
      if (S.zi >= S.zones.length) return 'done';
      S.ring = S.zones[S.zi]; sfx(g, 'coin');
      banner(g, 'ZONE ' + S.zi + '/' + S.zones.length + ' HELD!  Move to the next zone - follow the arrow!', '#7bf0a0', 3);
    }
  } else if (S.id === 'extract') {
    S.left -= dt;
    if (me && Math.hypot(p.x - S.van.x, p.y - S.van.y) < 95) { banner(g, 'IN THE VAN!', '#7bf0a0', 2); return 'done'; }
    if (me && S.left <= 0) return { fail: true, why: 'The van left without you', at: { x: p.x, y: p.y } };
  } else if (S.id === 'fires') {
    const still = Math.hypot(inp.mx || 0, inp.my || 0) < 0.12;
    for (const f of S.flares) {
      if (f.lit) continue;
      const near = me && Math.hypot(p.x - f.x, p.y - f.y) < 55;
      if (near && still) {
        f.t += dt;
        if (f.t >= C.holdSec) {
          f.lit = true; S.lit++; sfx(g, 'alarm'); shake(g, 5);
          banner(g, 'FLARE ' + S.lit + '/' + C.n + ' LIT!  Here they come...', '#ff8a3c', 2.5);
          confetti(g, f.x, f.y, 40, 260, 0.9, undefined, 0, ['#ff3b3b', '#ff8a3c', '#ffd166']); emitNoise(g, f.x, f.y, 1400);
          scnWave(g, f.x, f.y, C.waveN, 520, 760);
          if (S.lit >= C.n) return 'done';
        }
      } else if (f.t > 0) { if (near && !still && f.t > 0.4) say(g, p.x, p.y - 30, 'Hold still!', '#ffb36b'); f.t = 0; }
    }
  }
  return null;
}

// The VIP walks toward safety, but only while you're close.
function scnVip(g, h, dt) {
  const S = g.scn, C = CONFIG.scenarios.escort, p = g.p;
  if (!S || !S.goal) return;
  const close = g.phase === 1 && Math.hypot(p.x - h.x, p.y - h.y) < C.followR;
  h.waiting = !close;
  if (close) {
    const sd = steerDir(g, h, S.goal); h.x += sd.x * C.speed * dt; h.y += sd.y * C.speed * dt; h.face = Math.atan2(sd.y, sd.x); resolve(g, h);
  } else if (Math.random() < dt * 0.3) say(g, h.x, h.y - 22, pick(["I'm not going without you!", 'Wait for me!', 'Hello?? Escort??', 'Stay close!']), '#ffd166');
}

// Where the objective is (HUD arrow + minimap)
function scnTarget(g) {
  const S = g.scn; if (!S || g.scnDone) return null;
  if (S.id === 'supply') {
    if (S.carrying) return { x: S.home.x, y: S.home.y, label: 'BASE' };
    let best = null, bd = Infinity; for (const c of S.crates) if (c.state === 'ground') { const d = (c.x - g.p.x) ** 2 + (c.y - g.p.y) ** 2; if (d < bd) { bd = d; best = c; } }
    return best && { x: best.x, y: best.y, label: 'CRATE' };
  }
  if (S.id === 'rescue') return { x: S.mate.x, y: S.mate.y, label: 'TRAPPED' };
  if (S.id === 'escort') return g.phase === 2 ? null : { x: S.vip.x, y: S.vip.y, label: 'VIP' };
  if (S.id === 'hold') return { x: S.ring.x, y: S.ring.y, label: 'RING' };
  if (S.id === 'extract') return { x: S.van.x, y: S.van.y, label: 'VAN' };
  if (S.id === 'fires') { let best = null, bd = Infinity; for (const f of S.flares) if (!f.lit) { const d = (f.x - g.p.x) ** 2 + (f.y - g.p.y) ** 2; if (d < bd) { bd = d; best = f; } } return best && { x: best.x, y: best.y, label: 'FLARE' }; }
  return null;
}
// One line for the HUD
function scnGoal(g) {
  const S = g.scn; if (!S) return '';
  const C = CONFIG.scenarios[S.id];
  if (g.stageDone) return 'STAGE CLEAR';
  if (g.phase === 2) return 'ZOMBIE: tag humans, +' + CONFIG.story.score.zombieTag + ' each';
  if (g.scnDone) return g.stageBossOn ? 'BEAT THE BOSS!' : 'Survive until the boss arrives  ' + fmtSec(Math.max(0, (g.bossAt || 0) - g.t));
  if (S.id === 'supply') return 'Supply crates ' + S.got + '/' + C.crates + (S.carrying ? '  (carrying: slow, no sprint)' : '');
  if (S.id === 'rescue') return 'Break the barricade: ' + (S.breakT > 0 ? Math.ceil(C.breakSec - S.breakT) + 's' : 'stand next to it');
  if (S.id === 'escort') return 'Escort the VIP' + (S.vip.waiting ? ' - get close, they are waiting!' : '');
  if (S.id === 'hold') return 'Hold zone ' + (S.zi + 1) + '/' + S.zones.length + '  ' + fmtSec(C.needSec - S.held) + (S.inside ? '' : '  - GET IN THE RING');
  if (S.id === 'extract') return 'Reach the van  ' + fmtSec(S.left);
  if (S.id === 'fires') return 'Signal flares ' + S.lit + '/' + C.n + '  (stand still next to one)';
  return C.goal;
}
function fmtSec(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

// 0..1 progress for the objective bar (null = no bar)
function scnProgress(g) {
  const S = g.scn; if (!S) return null;
  const C = CONFIG.scenarios[S.id];
  if (g.scnDone) return g.stageBossOn ? null : clamp(g.t / Math.max(1, g.bossAt), 0, 1);
  if (S.id === 'supply') return (S.got + (S.carrying ? 0.5 : 0)) / C.crates;
  if (S.id === 'rescue') return S.breakT / C.breakSec;
  if (S.id === 'escort') { const d0 = S.d0 || (S.d0 = Math.hypot(S.vip.x - S.goal.x, S.vip.y - S.goal.y) || 1); return clamp(1 - Math.hypot(S.vip.x - S.goal.x, S.vip.y - S.goal.y) / d0, 0, 1); }
  if (S.id === 'hold') return (S.zi + S.held / C.needSec) / S.zones.length;
  if (S.id === 'extract') return null;
  if (S.id === 'fires') return S.lit / C.n;
  return null;
}
// What a squad-mate shouts when the objective isn't moving
function scnHintLine(g) {
  const S = g.scn; if (!S) return null;
  const C = CONFIG.scenarios[S.id];
  const lines = {
    supply: S.carrying ? ['Get that crate back to base!', 'Base is that way - follow the arrow!'] : ['Grab a supply crate! Follow the arrow!', 'Crates! We need ' + (C.crates - S.got) + ' more at base!'],
    rescue: ['Stand by the barricade to break it open!', (S.mate && S.mate.name ? S.mate.name : 'They') + ' is trapped! Follow the arrow!'],
    escort: ['Stay close to the VIP - they only walk when you are near!', 'Walk the VIP to the safe zone!'],
    hold: S.inside ? ['Stay in the ring!', 'Hold it! Hold it!'] : ['Get in the ring! The clock only runs inside it!', 'Back to the ring!'],
    extract: ['The van! Follow the arrow before it leaves!', 'Get to the van! ' + fmtSec(S.left || 0) + ' left!'],
    fires: ['Stand STILL next to a flare to light it!', 'Light the flares! Follow the arrow!'],
  }[S.id];
  return lines ? pick(lines) : null;
}
// Every objective spot on the map (boomers won't plant near these)
function scnPoints(g) {
  const S = g.scn; if (!S || g.scnDone) return [];
  const o = [];
  if (S.home) o.push(S.home);
  if (S.crates) for (const c of S.crates) if (c.state === 'ground') o.push(c);
  if (S.mate) o.push(S.mate);
  if (S.vip) o.push(S.vip);
  if (S.goal) o.push(S.goal);
  if (S.ring) o.push(S.ring);
  if (S.van) o.push(S.van);
  if (S.flares) for (const f of S.flares) o.push(f);
  return o;
}

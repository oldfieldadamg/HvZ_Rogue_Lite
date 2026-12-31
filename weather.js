'use strict';
// V20 weather and time of day (rules only, no drawing: weatherdraw.js and world3d.js show it).
//   g.wx = { kind: what this stage rolled, now: what blows right now (New England changes), day, light: 0 day .. 1 night, ... }
// Campaign stages 2 and 3 roll from CONFIG.weather.mid, stage 4 from .last; every outdoor map rolls day or night.
// A seed always gives the same weather, and a Z13 EVENT ignores the player's own switches, so it is the same for everybody.
CONFIG.weather = {
  mid: { none: 0.6, rain: 1, wind: 1, heat: 1, fog: 1, snow: 0.7 },      // chances (snow: normal mode only, Christmas always has it)
  last: { none: 0.5, kansas: 1, florida: 1, newengland: 1 }, dayChance: 0.5,
  rainJam: 0.85,                                     // blasters jam in rain only: x the chance in config.js (2026-12-31)
  windDrift: 0.2,                                    // a dart ends up as much as this share of its flight off target
  heatStamina: 0.8, sweatEvery: 0.35, sweatSec: 6,
  tornado: { every: 45, sec: 8, count: 2, speed: 130, r: 85, carrySec: 3, safeSec: 3, max: 12, dogChance: 0.35 },
  lightning: { every: 30, warnSec: 3, r: 150, stunSec: 3, near: 650 },
  switchSec: 60,                                     // New England
  names: { none: 'CLEAR SKIES', rain: 'RAIN', wind: 'WIND', heat: 'HEAT WAVE', fog: 'FOG', snow: 'SNOW', kansas: 'KANSAS', florida: 'FLORIDA', newengland: 'NEW ENGLAND' },
  notes: { none: 'You got lucky', rain: 'blasters can jam', wind: 'darts drift off target', heat: '20% less stamina', fog: 'you can\'t see far', snow: 'just pretty',
    kansas: 'wind and tornadoes', florida: 'rain and lightning', newengland: 'wait a minute, it changes' },
};
const Weather = {
  on: true, tod: true, force: { kind: null, day: null },      // force: the dev menu's pick
  init() { const d = Store.load(); this.on = d.wx !== 0; this.tod = d.tod !== 0; },
  KINDS: ['none', 'rain', 'wind', 'heat', 'fog', 'snow', 'kansas', 'florida', 'newengland'],
  event(g) { return !!(g.story || (g.zdtm && g.zdtm.story)) && typeof Seed !== 'undefined' && !!(Seed.plan && Seed.plan.event); },
  rng(g) {                                            // same seed and stage = same weather
    const at = g.story ? g.story.idx : g.zdtm && g.zdtm.story ? 0 : -1; if (at < 0 || typeof Seed === 'undefined' || !Seed.plan) return Math.random;
    let h = 2166136261; for (const ch of Seed.code + '/' + at) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return mulberry32(h >>> 0);
  },
  begin(g) {
    const C = CONFIG.weather, r = this.rng(g), pool = Object.assign({}, g.story ? (g.story.idx >= 3 ? C.last : C.mid) : { none: 1 }), F = this.force;
    const rDay = r(), rKind = r(), rNE = r(); if (typeof Theme !== 'undefined' && Theme.xmas) pool.snow = 0;
    let k = rKind * Object.values(pool).reduce((a, b) => a + b, 0), kind = 'none'; for (const id in pool) { if (k < pool[id]) { kind = id; break; } k -= pool[id]; }
    g.wx = { kind: F.kind || (g.story && g.story.calm ? 'none' : kind), now: 'none', day: F.day === null ? rDay < C.dayChance : F.day, light: 1, gust: 0, dir: rNE * 6.283, t: 0, ne: Math.floor(rNE * 3), torT: C.tornado.every, litT: C.lightning.every, rainT: 0, windT: 0, sweatT: 0, tor: [], strikes: [], chars: [], bolts: [], sweat: [], flash: 0 };
    if (g.story && typeof Run !== 'undefined' && Run.s) (Run.s.wx = Run.s.wx || [])[g.story.idx - 1] = this.tag(g);     // goes with the score
    this.sync(g); g.wx.light = this.target(g); g.wx.told = null;
  },
  indoor(g) { return !!(g.stage && g.stage.indoor); },
  // what is blowing now, with the switches and New England taken into account
  sync(g) {
    const W = g.wx, C = CONFIG.weather; let k = (this.on || this.event(g) || this.force.kind) && !this.indoor(g) ? W.kind : 'none';
    if (k === 'newengland') k = ['kansas', 'florida', 'none'][(Math.floor(W.t / C.switchSec) + W.ne) % 3];
    if (k !== W.now) { W.now = k; W.torT = Math.min(W.torT, C.tornado.every); W.litT = Math.min(W.litT, C.lightning.every); if (k !== 'kansas') this.calm(g); if (k !== 'florida') W.strikes.length = 0; }
  },
  isDay(g) { const W = g.wx; return !!W && !this.indoor(g) && W.now !== 'florida' && (W.now === 'heat' || ((this.tod || this.event(g) || this.force.day !== null) && W.day)); },   // Florida does its own thing, a heat wave is always bright
  target(g) { const k = g.wx.now; return !this.isDay(g) ? 1 : k === 'heat' ? 0 : k === 'rain' || k === 'kansas' ? 0.3 : k === 'fog' ? 0.2 : 0.1; },
  wet(g) { return !!g.wx && (g.wx.now === 'rain' || g.wx.now === 'florida'); },
  windy(g) { return !!g.wx && (g.wx.now === 'wind' || g.wx.now === 'kansas'); },
  jam(g) { return this.wet(g) ? CONFIG.weather.rainJam : 0; },
  tag(g) { return g.wx ? g.wx.kind + (g.wx.day ? '/day' : '/night') : ''; },
  tell(g) {
    const W = g.wx, C = CONFIG.weather; if (W.told === W.now) return; const first = W.told === null; W.told = W.now;
    if (g.invite || first && W.kind === 'none' || (!g.story && !this.force.kind)) return;
    const id = first && W.kind === 'newengland' ? 'newengland' : W.now; banner(g, C.names[id] + ': ' + C.notes[id], '#9fd8ff', 3.5);
  },
  // the dev menu: change this game at once and every game after it
  pick(g, kind, day) { if (kind !== undefined) this.force.kind = kind; if (day !== undefined) this.force.day = day; if (g && g.wx) { const W = g.wx; if (kind) W.kind = kind; if (day !== undefined && day !== null) W.day = day; W.t = 0; W.ne = 0; W.torT = 4; W.litT = 3; this.sync(g); W.told = undefined; } },

  update(g, dt) {
    const W = g.wx, C = CONFIG.weather; if (!W) return;
    W.t += dt; this.sync(g); if (g.t > 1.5 && !g.banner) this.tell(g);
    W.light += clamp(this.target(g) - W.light, -dt * 0.5, dt * 0.5); W.flash = Math.max(0, W.flash - dt * 2.5);
    if (this.windy(g)) {
      W.gust = 0.55 + 0.3 * Math.sin(W.t * 0.7) + 0.15 * Math.sin(W.t * 2.3); W.dir += Math.sin(W.t * 0.13) * dt * 0.12;
      if ((W.windT -= dt) <= 0) { W.windT = 3.5; sfx(g, 'wind'); }
    } else W.gust = 0;
    if (this.wet(g) && (W.rainT -= dt) <= 0) { W.rainT = 1.8; sfx(g, 'rain'); }
    if (W.now === 'heat' && (W.sweatT -= dt) <= 0) {
      W.sweatT = C.sweatEvery; const p = g.p;
      const drip = (e) => { if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < 490000 && ((e.x - (e.swx || 0)) ** 2 + (e.y - (e.swy || 0)) ** 2 > 200)) { e.swx = e.x; e.swy = e.y; W.sweat.push({ x: e.x + rand(-5, 5), y: e.y + e.r * 0.7, r: rand(1.6, 3.2), t: C.sweatSec }); } };
      drip(p); for (const h of g.humans) if (!h.dead && h.state === 'active') drip(h); for (const z of g.zombies) if (!z.dead && z.state === 'active') drip(z);
      if (W.sweat.length > 260) W.sweat.splice(0, W.sweat.length - 260);
    }
    if (W.sweat.length) { for (const s of W.sweat) s.t -= dt; W.sweat = W.sweat.filter((s) => s.t > 0); }
    if (W.now === 'kansas' && (W.torT -= dt) <= 0) { W.torT = C.tornado.every; this.twister(g); }
    this.tornadoes(g, dt);
    if (W.now === 'florida' && (W.litT -= dt) <= 0) { W.litT = C.lightning.every; this.aimBolt(g); }
    for (const s of W.strikes) if ((s.t -= dt) <= 0) this.strike(g, s); W.strikes = W.strikes.filter((s) => s.t > 0);
    for (const b of W.bolts) b.t -= dt; W.bolts = W.bolts.filter((b) => b.t > 0);
    Critters.update(g, dt);
  },

  // ---- tornadoes: pick people and zombies up, move them, drop them; nobody can be hit on the ride or for 3 s after it
  twister(g) {
    const T = CONFIG.weather.tornado, A = CONFIG.arena, up = g.humans.filter((h) => !h.dead && h.state === 'active');
    for (let i = 0; i < T.count; i++) {
      const c = i || !up.length ? { x: rand(300, A.width - 300), y: rand(300, A.height - 300) } : g.phase === 2 ? up[0] : g.p, a = rand(0, 6.283);
      const x = clamp(c.x + Math.cos(a) * 480, 60, A.width - 60), y = clamp(c.y + Math.sin(a) * 480, 60, A.height - 60);
      g.wx.tor.push({ x, y, a: Math.atan2(c.y - y, c.x - x), t: T.sec, seed: rand(0, 9), load: [] });
    }
    banner(g, T.count > 1 ? 'TORNADOES!' : 'TORNADO!', '#d8c49a', 2.5); sfx(g, 'twister'); shake(g, 5);
  },
  drop(g, q, o) {
    const e = o.e, s = freeSpot(g, q.x, q.y, 30, 170, e.r || 14); e.wxUp = 0; e.x = s.x; e.y = s.y; e.lx = e.x; e.ly = e.y;
    const safe = CONFIG.weather.tornado.safeSec; e.wxSafe = g.t + safe; if (e === g.p) { e.invuln = Math.max(e.invuln, safe); say(g, e.x, e.y - 30, 'Safe for ' + safe + 's - run!', '#9fd8ff'); }
  },
  calm(g) { if (g.wx) { for (const q of g.wx.tor) for (const o of q.load) this.drop(g, q, o); g.wx.tor.length = 0; } },
  tornadoes(g, dt) {
    const W = g.wx, T = CONFIG.weather.tornado, A = CONFIG.arena, p = g.p; if (!W.tor.length) return;
    const can = (e) => !e.wxUp && !((e.wxSafe || 0) > g.t);
    for (const q of W.tor) {
      q.t -= dt; q.a += Math.sin(q.t * 1.7 + q.seed) * dt * 0.7; q.x += Math.cos(q.a) * T.speed * dt; q.y += Math.sin(q.a) * T.speed * dt;
      if (q.x < 60 || q.x > A.width - 60) { q.a = Math.PI - q.a; q.x = clamp(q.x, 60, A.width - 60); } if (q.y < 60 || q.y > A.height - 60) { q.a = -q.a; q.y = clamp(q.y, 60, A.height - 60); }
      const near = (e) => (e.x - q.x) ** 2 + (e.y - q.y) ** 2 < T.r * T.r, take = (e) => { if (q.load.length < T.max && can(e) && near(e)) { q.load.push({ e, t: 0, a: Math.atan2(e.y - q.y, e.x - q.x) }); e.wxUp = 1; } };
      if (q.t > 0.8) {
        if (!(g.phase === 2 && p.needBase)) { const had = p.wxUp; take(p); if (p.wxUp && !had) { say(g, p.x, p.y - 34, 'WHOOOAAA!', '#ffd166'); sfx(g, 'twister'); } }
        for (const h of g.humans) if (!h.dead && h.state === 'active' && !h.vip && !h.trapped) take(h);           // never the one a mission depends on
        for (const z of g.zombies) if (!z.dead && z.state === 'active' && !z.conga) take(z);
      }
      q.load = q.load.filter((o) => {
        const e = o.e; o.t += dt; o.a += dt * 7;
        if (e.dead || (e !== p && e.state !== 'active')) { e.wxUp = 0; return false; }
        if (o.t > T.carrySec || q.t <= 0) { this.drop(g, q, o); return false; }
        const k = Math.min(1, o.t / 0.6); e.wxUp = 1 + 58 * k + 9 * Math.sin(o.t * 5 + o.a * 0.3); e.x = clamp(q.x + Math.cos(o.a) * (52 - 16 * k), 20, A.width - 20); e.y = clamp(q.y + Math.sin(o.a) * (40 - 14 * k), 20, A.height - 20);
        e.lx = e.x; e.ly = e.y; e.wxSafe = g.t + 0.3; if (e === p) p.invuln = Math.max(p.invuln, 0.3); return true;
      });
    }
    for (const q of W.tor) if (q.t <= 0 && Math.random() < T.dogChance) Critters.dog(g, q.x, q.y);
    W.tor = W.tor.filter((q) => q.t > 0);
  },

  // ---- lightning: a ring on the ground for 3 s, then the strike. Humans in it are stunned but stay human; zombies are out
  aimBolt(g) {
    const L = CONFIG.weather.lightning, A = CONFIG.arena, a = rand(0, 6.283), d = Math.sqrt(Math.random()) * L.near;
    g.wx.strikes.push({ x: clamp(g.p.x + Math.cos(a) * d, 80, A.width - 80), y: clamp(g.p.y + Math.sin(a) * d, 80, A.height - 80), r: L.r, t: L.warnSec }); sfx(g, 'zap');
  },
  strike(g, s) {
    const L = CONFIG.weather.lightning, W = g.wx, p = g.p, hit = (e) => (e.x - s.x) ** 2 + (e.y - s.y) ** 2 < (s.r + e.r * 0.5) ** 2;
    W.flash = 1; W.bolts.push({ x: s.x, y: s.y, t: 0.45, seed: Math.floor(rand(0, 1e6)) }); W.chars.push({ x: s.x, y: s.y, r: s.r * 0.62, a: rand(0, 6.28) }); if (W.chars.length > 14) W.chars.shift();
    sfx(g, 'thunder'); shake(g, 9); buzz(g, 180); puff(g, s.x, s.y, '#fff3b0', 26, 260, 0.6);
    if (g.phase === 1 && hit(p) && !p.wxUp) { p.ghostT = 0; p.stunT = Math.max(p.stunT, L.stunSec); p.invuln = Math.max(p.invuln, L.stunSec); say(g, p.x, p.y - 30, 'ZAPPED! (still human)', '#ffe66b'); }
    else if (g.phase === 2 && hit(p) && !p.needBase && p.invuln <= 0) zombieOut(g, 'LIGHTNING!');
    for (const h of g.humans) if (!h.dead && h.state === 'active' && hit(h) && !h.wxUp) { h.stunT = Math.max(h.stunT || 0, L.stunSec); h.wxSafe = Math.max(h.wxSafe || 0, g.t + L.stunSec); say(g, h.x, h.y - 22, 'Zapped!', '#ffe66b'); }
    for (const z of g.zombies) if (!z.dead && z.state === 'active' && hit(z)) { z.shield = false; stunEnemy(z, L.stunSec, L.stunSec); damageEnemy(g, z, 99, false); }
  },
};
function staminaMax(g) { return CONFIG.player.stamina.max * (g.mods.stamina || 1) * (g.wx && g.wx.now === 'heat' ? CONFIG.weather.heatStamina : 1); }

// V21: harmless wildlife. Frogs in the Mud Bowl, frogs and gators in Florida weather, and now and then a tornado sets
// down a small dog that barks and runs off.   g.wx.pets = [{ kind, x, y, a, t, hop, snap }]
const Critters = {
  add(g, kind, x, y) { const L = g.wx.pets = g.wx.pets || []; if (L.length >= 16) return null; const c = { kind, x, y, a: rand(0, 6.283), t: rand(0.3, 3), hop: 0, snap: 0, life: 8, say: 0 }; L.push(c); return c; },
  spread(g, kind, n) { const A = CONFIG.arena; for (let i = 0; i < n; i++) { const q = freeSpot(g, rand(120, A.width - 120), rand(120, A.height - 120), 0, 120, 14); this.add(g, kind, q.x, q.y); } },
  dog(g, x, y) { const c = this.add(g, 'dog', x, y); if (!c) return; c.t = 1.4; c.a = Math.atan2(y - g.p.y, x - g.p.x); say(g, x, y - 20, 'Arf! Arf!', '#ffe6c0'); },
  update(g, dt) {
    const W = g.wx, p = g.p;
    if (W.petsFor !== W.now) {                        // the weather changed (or the stage just began)
      W.petsFor = W.now; W.pets = (W.pets || []).filter((c) => c.kind === 'dog');
      const mud = g.stage && g.stage.id === 'lake' && typeof Theme !== 'undefined' && !Theme.xmas;
      if (W.now === 'florida') { this.spread(g, 'frog', 6); this.spread(g, 'gator', 3); } else if (mud && Math.random() < 0.7) this.spread(g, 'frog', 4 + Math.floor(Math.random() * 6));
    }
    if (!W.pets.length) return;
    for (const c of W.pets) {
      const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy); c.t -= dt; c.snap = Math.max(0, c.snap - dt); c.say -= dt;
      let v = 0;
      if (c.kind === 'frog') {
        if (c.hop > 0) { c.hop -= dt; v = 130; }
        else if (c.t <= 0 || (d < 70 && c.t < 2.6)) { c.hop = 0.35; c.t = d < 70 ? 0.5 : rand(1.2, 4); c.a = d < 90 ? Math.atan2(dy, dx) + rand(-0.5, 0.5) : rand(0, 6.283); if (d < 420 && c.say <= 0 && Math.random() < 0.25) { c.say = 6; say(g, c.x, c.y - 14, 'ribbit', '#a8e08a'); } }
      } else if (c.kind === 'gator') {
        if (c.t <= 0) { c.t = rand(2, 6); c.walk = Math.random() < 0.6; c.a += rand(-1, 1); }
        if (c.walk) v = 26;
        if (d < 75 && c.say <= 0) { c.say = 4; c.snap = 0.7; c.a = Math.atan2(-dy, -dx); say(g, c.x, c.y - 18, 'SNAP!', '#a8e08a'); }      // all show, no bite
        if (c.snap > 0) v = 0;
      } else {                                        // the dog: barks, then it is off
        c.life -= dt; if (c.t <= 0) { v = 210; if (c.say <= 0) { c.say = 1.6; say(g, c.x, c.y - 18, 'Arf!', '#ffe6c0'); } }
      }
      if (v) { const nx = c.x + Math.cos(c.a) * v * dt, ny = c.y + Math.sin(c.a) * v * dt; if (blockedAt(g, nx + Math.cos(c.a) * 12, ny + Math.sin(c.a) * 12)) c.a += 1.9; else { c.x = nx; c.y = ny; } }
    }
    W.pets = W.pets.filter((c) => c.kind !== 'dog' || c.life > 0);
  },
};

'use strict';
// What the endless crawl looks like. Reads the run (S of crawl/rules.js) and dresses it up as a game object that world3d.js knows
// how to draw. No rules in here, and nothing is ever written into S. `me` is the seat this screen belongs to.
const CrawlView = (() => {
  const COLORS = ['#ff5a4d', '#4da3ff', '#ffd23f', '#5fdc7a'], LOOT = { band: '#ff8a1c', sock: '#ffffff' };
  let base = null, g = null, legId = '', cam = null, swing = 0;
  const Z = new Map(), H = [], BO = new Map(), SK = new Map();

  // ---- walls, roofs and gates: called once per section by world3d-env.js ----
  const scenery = (m) => ({ add, fr, lamp, hash, X9 }) => {
    const D = m.place, cap = D.cap || D.trim, h = D.h, hedge = !!D.hedge, homely = m.leg.place === 'quad' || m.leg.place === 'dining', snow = '#eef4ff';
    const roofing = (x, z, w, d, s, top) => {
      if (hedge) { add('box', x, 5, z, w, 10, d, '#1c3a22'); const n = Math.round(w * d / 26000); for (let i = 0; i < n; i++) { const k = 30 + hash(s + i * 3) * 16; add(X9 ? 'pine' : 'pine2', x + (hash(s + i) - 0.5) * (w - 70), 0, z + (hash(s + i * 7) - 0.5) * (d - 70), k, k * 1.2, k, '#ffffff', i); } return; }
      add('box', x, top / 2, z, w, top, d, D.roof); if (X9) add('box', x, top + 1, z, w - 16, 3, d - 16, snow);
      for (let i = 0; i < 4; i++) { const X = x + (hash(s + i) - 0.5) * (w - 180), Y = z + (hash(s + i * 5) - 0.5) * (d - 160), q = hash(s + i * 9); if (q < 0.4) { add('box', X, top + 12, Y, 74, 24, 50, '#8b949c'); add('cyl', X, top + 25, Y, 17, 3, 17, '#33383d'); } else if (q < 0.7) { add('box', X, top + 4, Y, 100, 8, 60, '#5b636a'); add('lit', X, top + 9, Y, 86, 2, 46, '#ffe3a0'); } else { add('cyl', X, top + 14, Y, 9, 28, 9, '#a3abb2'); add('cyl', X, top + 29, Y, 14, 5, 14, '#6d757c'); } }
    };
    const kinds = {
      croof(o, s) { roofing(o.x + o.w / 2, o.y + o.h / 2, o.w + 42, o.h + 42, s, h - 7); },
      cwall(o, s, f, len, wd) {
        const flat = o.w >= o.h, top = flat ? h : h - 0.9;
        if (hedge) { f.a('box', 0, top / 2, 0, len, top, wd - 4, D.wall); const n = Math.max(1, Math.round(len / 42)); for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * len; f.a('ball', u, top - 3 + hash(s + i) * 5, (hash(s + i * 3) - 0.5) * 9, 27, 13, wd * 0.58, i % 3 ? '#3b6e3d' : '#467d45'); if (X9) f.a('ball', u, top + 8, 0, 18, 5, 13, snow); } return; }
        f.a('box', 0, top / 2, 0, len, top, wd, D.wall).a('box', 0, top + 2, 0, len + 3, 5, wd + 5, cap).a('box', 0, 5, 0, len + 1, 10, wd + 2, '#2c2926'); if (X9) f.a('box', 0, top + 6, 0, len, 4, wd + 2, snow);
        if (!flat) return; const z = wd / 2 + 0.6, n = Math.floor(len / 104);
        if (homely) for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * len, on = hash(s + i * 3) < 0.6; f.a('box', u, h * 0.56, z, 52, 34, 2, D.trim).a(on ? 'lit' : 'box', u, h * 0.56, z + 1, 44, 26, 2, on ? '#ffd58a' : '#27384d').a('box', u, h * 0.56, z + 2, 3, 27, 2, D.trim); }
        else { f.a('box', 0, h * 0.42, z, len, 9, 1.6, D.trim); for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * len; f.a('box', u, h * 0.5, z, 7, h - 8, 3, D.roof); if (i % 3 === 1) f.a('lit', u + 52, h * 0.78, z + 1, 46, 6, 2, '#fff0c8'); } }
      },
      cgate(o, s, f, len) {      // double doors that never open for you: where you came from, or the way not taken
const c = o.door ? '#2f7d54' : '#8f3030', hi = o.door ? '#8dffb0' : '#ff8a6a'; f.a('box', 0, 29, 0, len, 58, 14, '#39424c').a('box', 0, 64, 0, len + 24, 8, 46, c).a('box', 0, 69, 0, len + 4, 3, 30, hi); for (const q of [-1, 1]) { f.a('box', q * (len / 2 + 2), 32, 0, 14, 64, 44, '#e8e2d4').a('box', q * len / 4, 27, 0, len / 2 - 12, 48, 18, c).a('box', q * 12, 27, 0, 5, 20, 24, '#f4f1e6').a('box', q * len / 4, 40, 0, 36, 14, 19, '#bfe2ef'); }
      },
    };
    // around the map, the two checkpoints, and the light
    const edge = () => {
      const W = Crawl.W, Ht = Crawl.H, B = 560; for (let x = -B; x < W + B; x += 700) { roofing(x + 350, -B / 2 - 18, 702, B, x, h - 7); roofing(x + 350, Ht + B / 2 + 18, 702, B, x + 3, h - 7); } for (let y = 0; y < Ht; y += 720) { roofing(-B / 2 - 18, y + 360, B, 722, y + 5, h - 7); roofing(W + B / 2 + 18, y + 360, B, 722, y + 9, h - 7); }
      for (const c of [[m.start.x, m.start.y], [m.camp.cx, m.camp.cy]]) {
        const [x, y] = c; add('box', x, 0.9, y, 560, 0.8, 300, '#27604a'); add('box', x, 1.1, y, 544, 0.8, 284, '#2f7558'); for (const q of [-1, 1]) add('box', x, 1.3, y + q * 128, 530, 0.8, 5, '#ffd166');
        // a folding table with pizza and water, and a row of lockers: nobody's in the way
        add('box', x - 40, 26, y - 322, 190, 4, 34, '#d9d4c6'); for (const q of [-1, 1]) add('box', x - 40 + q * 84, 13, y - 322, 5, 26, 28, '#6a6f75'); for (let i = 0; i < 4; i++) { add('box', x - 110 + i * 34, 30, y - 322, 27, 4, 27, '#c98f54'); add('box', x - 110 + i * 34, 32.4, y - 322, 20, 0.8, 20, '#e2432f'); } for (let i = 0; i < 5; i++) add('cyl', x + 26 + i * 6, 34, y - 326 + (i % 2) * 8, 2.4, 12, 2.4, '#9fd8f2');
        for (let i = 0; i < 7; i++) { const X = x - 330 + i * 30; add('box', X, 32, y - 328, 28, 64, 20, i % 2 ? '#c8452f' : '#d6553c'); add('box', X, 52, y - 317, 16, 2, 1.6, '#5e1f15'); add('box', X, 48, y - 317, 16, 2, 1.6, '#5e1f15'); add('box', X + 9, 34, y - 317, 2, 7, 2, '#e8e2d4'); }
        lamp(x - 120, 96, y, '#ffe2a8', 190, 0.9); lamp(x + 140, 96, y, '#ffe2a8', 190, 0.9);
      }
      if (g && g.stage.indoor) for (const o of m.rooms) for (const q of [-1, 1]) lamp(o.x + q * 190, 100, o.y - q * 90, m.leg.place === 'garage' ? '#dcffe6' : '#ffe6b4', 190, 0.95);
    };
    return { kinds, edge };
  };

  // ---- a new section: a new stage for the 3D view ----
  function enter(S) {
    const m = Crawl.map(S), st = stageById(m.place.stage), n = S.leg.n; if (!base) { const r = defaultRun(); r.stage = 'quad'; base = newGame(r); }
    const lamps = []; if (!st.indoor) for (const o of m.rooms) for (const [a, b] of [[-1, -1], [1, 1]]) lamps.push({ x: o.x + a * (Crawl.CW / 2 - 52), y: o.y + b * (Crawl.CH / 2 - 52), flick: o.x + a });
    // school starts in the afternoon and it gets dark on you, then the next day begins
    const light = st.indoor ? 1 : [0, 0.12, 0.45, 0.8, 1, 1, 1, 0.5][(n - 1) % 8];
    g = Object.assign({}, base, { stage: Object.assign({}, st, { crawl: scenery(m), dark: 1 }), obstacles: m.ob, zones: [], decor: [], base: null, lamps, humans: [], zombies: [], bullets: [], bosses: [], zanta: null, krampus: null, grenades: [], blasts: [], balls: [], gems: [], darts: [], presents: [], pickups: [], chests: [], credChests: null, sockDrops: [], sentries: [], snowballs: [], beams: [], prints: [], fx: [], floaters: [], sfx: [], lipos: [], scn: null, story: null, zdtm: null, rum: null, decoy: null, formation: null, auraR: 0, rallyT: 0, cut: null, shake: 0, mode: 'playing', phase: 1, wx: Object.assign({}, base.wx, { kind: 'none', now: 'none', light, tor: [], strikes: [], bolts: [], chars: [], pets: [], sweat: [] }) });
    g.p = Object.assign({}, base.p, { eff: { speed: 0, rapid: 0, shield: 0, cloak: 0 }, items: [], stam: undefined }); g.crawl = (D, t) => things(D, t); g.crawlS = S; g.crawlM = m; Z.clear(); BO.clear(); SK.clear(); legId = m.id; if (!cam || n > 1) cam = null;
  }

  // ---- S -> what gets drawn ----
  const keep = (map, list, make, fill) => { const seen = new Set(), out = []; for (const e of list) { let v = map.get(e.id); if (!v) map.set(e.id, (v = make(e))); fill(v, e); seen.add(e.id); out.push(v); } for (const k of map.keys()) if (!seen.has(k)) map.delete(k); return out; };
  function sync(S, me, dt) {
    const m = Crawl.map(S); if (!g || g.crawlS !== S || legId !== m.id) enter(S); const s = S.seats[me], t = performance.now() / 1000; swing += dt * 4;
    // the camera: you, or whoever can still get to you while you wait to be brought back
    let at = s; if (s.state !== 'up') { const L = S.seats.filter((o) => o.state === 'up').sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]; if (L && Math.hypot(L.x - s.x, L.y - s.y) > 260) at = L; }
    if (!cam || Math.hypot(cam.x - at.x, cam.y - at.y) > 1500) cam = { x: at.x, y: at.y, on: at.i }; if (cam.on !== at.i) { const k = 1 - Math.exp(-dt * 5); cam.x += (at.x - cam.x) * k; cam.y += (at.y - cam.y) * k; if (Math.hypot(cam.x - at.x, cam.y - at.y) < 6) cam.on = at.i; } else { cam.x = at.x; cam.y = at.y; }
    Object.assign(g.p, { x: cam.x, y: cam.y, aim: s.aim, kick: s.state === 'up' ? s.kick : 0, r: 12 });
    S.seats.forEach((q, i) => { const h = H[i] || (H[i] = { r: 12, look: i }); Object.assign(h, { seat: i, x: q.x, y: q.y, state: q.state === 'up' ? 'active' : 'tagged', char: Crawl.CLASSES[q.cls].look, gun: Crawl.CLASSES[q.cls].blaster, face: q.state === 'up' ? q.aim : q.face, kick: q.kick, stunT: q.stunT, outT: 1 - q.back, turnMax: 1, blink: q.safe > 0 && q.safe < 1.55 && Math.floor(t * 12) % 2 === 1 }); }); g.humans = H.slice(0, S.seats.length);
    g.zombies = keep(Z, S.zombies, (e) => { const z = zombieObj(e.x, e.y); initZombie(z, e.type); z.sk = e.look; z.wiggle = e.id; return z; }, (z, e) => { z.x = e.x; z.y = e.y; z.r = e.r; z.face = e.face; z.stun = e.hp > 0 ? e.stun : 0; z.flash = e.flash; z.state = e.hp > 0 ? 'active' : 'out'; z.hp = e.hp; z.maxHp = e.max; z.wind = e.wind; z.spitCd = e.spit < 3 ? 0 : 9; z.wiggle += dt * 10; z.swipeT = e.type === 'noodle' && e.hold > 0.7 ? 0.2 : 0; });
    const B = keep(BO, S.bosses.filter((b) => b.hp > 0 || b.gone > 0), (e) => ({ boss: e.kind, r: e.r, tier: 0, zanta: e.kind === 'dean' }), (b, e) => Object.assign(b, { x: e.x, y: e.y, face: e.face, hidden: e.hidden, stun: e.hp > 0 ? e.stun : 1, flash: e.flash, ward: e.ward, act: e.act === 'wind' ? 'crouch' : e.act === 'go' ? 'charge' : 'walk', cx: e.cx, cy: e.cy, speed: 0, swing: e.act === 'wind' ? swing * 4 : swing })); for (const b of B) if (b.act === 'crouch' || b.act === 'charge') b.fa = Math.atan2(b.cy, b.cx);
    g.bosses = B.filter((b) => !b.zanta); g.zanta = B.find((b) => b.zanta) || null;
    g.bullets = S.shots; g.balls = S.balls.map((b) => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, life: b.life + 0.2, dist: b.d, spin: t * 6 })); g.grenades = keep(SK, S.socks, (e) => ({ tx: e.tx, ty: e.ty, life: 1 }), (q, e) => { q.x = e.x; q.y = e.y; }); g.sockDrops = S.loot.filter((l) => l.kind === 'sock');
    updateFx(g, dt); for (const b of g.blasts) b.t -= dt; g.blasts = g.blasts.filter((b) => b.t > 0); g.shake = Math.max(0, g.shake - dt * 22); g.t = S.t; return g;
  }

  // ---- what only the crawl has ----
  function things(D, t) {
    const { put, ring, glow, halo, stick, col, P, near } = D, S = g.crawlS, m = g.crawlM, K = Crawl.K, box = (x, y, z, sx, sy, sz, c, ry, k) => put(P.box, x, y, z, sx, sy, sz, ry || 0, col(c), k);
    S.seats.forEach((s, i) => { const c = COLORS[i]; if (!near(s.x, s.y, 60)) return; if (s.state === 'up') { ring(c, s.x, s.y, 18, 1); glow(c, s.x, s.y, 34, 0.35); if (s.kick > 0.45) { const a = s.aim, X = s.x + Math.cos(a) * 34 - Math.sin(a) * -7, Y = s.y + Math.sin(a) * 34 + Math.cos(a) * -7; halo('#ffcf6a', X, 28, Y, 18 * s.kick, 1); } if (s.safe > 0 && s.safe < 1.55) halo('#ffffff', s.x, 26, s.y, 34, 0.18 + 0.14 * Math.sin(t * 24)); } else { ring(c, s.x, s.y, K.reviveR, 0.7 + 0.3 * Math.sin(t * 4)); glow(c, s.x, s.y, 80, 0.5); halo(c, s.x, 74 + Math.sin(t * 3) * 4, s.y, 15, 0.9); } });
    // a respawn point: a pop-up tent they keep stumbling out of
    for (const p of S.points) { if (!near(p.x, p.y, 90)) continue; const j = p.hit > 0 ? Math.sin(t * 90) * 2 : 0, k = 0.55 + 0.45 * p.hp / p.max, x = p.x + j; for (const a of [-1, 1]) for (const b of [-1, 1]) stick(P.stick, x + a * 27, 0, p.y + b * 24, x + a * 25, 56, p.y + b * 22, 2, col('#c9ced4')); for (let i = 0; i < 4; i++) box(x, 58 + i * 7, p.y, 62 - i * 15, 7, 56 - i * 14, i % 2 ? '#e9e4d6' : '#6a2fa0', 0, p.hit > 0 ? 2 : 1.1); box(x, 46, p.y + 25, 54, 13, 1.6, '#6a2fa0'); box(x, 46, p.y + 26, 30, 4, 1.2, '#a6ff5a', 0, 1.4); put(P.ball, x, 2, p.y, 24, 3, 20, 0, col('#101a0c')); glow('#8dff4a', p.x, p.y, 110, 0.7 + 0.2 * Math.sin(t * 3)); halo('#8dff4a', p.x, 20, p.y, 46, 0.35 * k); ring('#8dff4a', p.x, p.y, 40 + ((t * 26) % 26), 0.5); }
    for (const q of S.gens) { if (!near(q.x, q.y, 140)) continue; const on = q.on, j = !on && q.busy ? Math.sin(t * 60) * 0.8 : 0; box(q.x, 17 + j, q.y, 50, 24, 32, on ? '#3f9a5c' : '#e0a21b'); box(q.x, 32 + j, q.y, 54, 5, 36, '#25282c'); box(q.x - 12, 19 + j, q.y + 16.6, 18, 14, 1.4, '#1c1f23'); put(P.ball, q.x + 14, 20 + j, q.y + 16.4, 5, 5, 1.6, 0, col(on ? '#8dffb0' : '#ff5a4d'), 2); for (const a of [-1, 1]) for (const b of [-1, 1]) put(P.ball, q.x + a * 20, 4, q.y + b * 13, 5, 5, 4, 0, col('#17181b')); stick(P.stick, q.x + 18, 34, q.y - 8, q.x + 18, 50, q.y - 8, 3, col('#8b949c')); if (on) { glow('#8dffb0', q.x, q.y, 150, 0.7); halo('#dfffe6', q.x, 44, q.y, 40, 0.6); } else { ring(q.busy ? '#8dffb0' : '#ffd166', q.x, q.y, K.genR, 0.8); glow('#ffd166', q.x, q.y, 110, 0.35); } }
    for (const l of S.loot) if (l.kind === 'band' && near(l.x, l.y, 30)) { const y = 15 + Math.sin(t * 3 + l.x) * 3; for (let i = 0; i < 8; i++) { const a = i * 0.785 + t; box(l.x + Math.cos(a) * 9, y, l.y + Math.sin(a) * 9, 3, 6, 7.4, LOOT.band, -a, 1.2); } glow(LOOT.band, l.x, l.y, 46, 0.7); ring(LOOT.band, l.x, l.y, 20, 0.6); }
    for (const q of S.slams) { const u = 1 - q.t / q.max; ring('#ff3b3b', q.x, q.y, q.r, 1); ring('#ff8a3c', q.x, q.y, Math.max(4, q.r * u), 1); glow('#ff3b3b', q.x, q.y, q.r * 1.3, 0.35 + 0.5 * u); }
    for (const b of S.bosses) { if (b.hp <= 0) continue; if (b.act === 'wind' && (b.how === 'charge' || b.how === 'lunge')) { const L = Crawl.BOSS[b.kind].speed * (b.how === 'lunge' ? 2.7 * 0.45 : 4.6 * 0.7) + b.r; for (let i = 0; i < 10; i++) { glow('#ff3b3b', b.x + b.cx * L * i / 10, b.y + b.cy * L * i / 10, b.r * 1.5, 0.9); ring('#ff3b3b', b.x + b.cx * L * i / 10, b.y + b.cy * L * i / 10, 7, 0.9); } } if (b.how === 'check' && (b.act === 'wind' || b.act === 'go')) { ring(b.act === 'go' ? '#ff3b3b' : '#ffffff', b.x, b.y, b.act === 'go' ? 90 + 30 * Math.sin(t * 14) : 60 + 420 * (1 - b.actT / 1.3), 1); } }
    // the way into the checkpoint
    { const G = m.gate, x = G.x + G.w / 2, y0 = G.y, L = G.h, shut = !S.open || S.phase === 'camp'; if (near(x, y0 + L / 2, 160)) { for (const q of [0, 1]) { const y = y0 + (q ? L - 8 : 8); box(x, 42, y, 16, 84, 16, '#e8e2d4'); put(P.ball, x, 90, y, 8, 8, 8, 0, col(shut ? '#ff5a4d' : '#8dffb0'), 2); halo(shut ? '#ff5a4d' : '#8dffb0', x, 90, y, 30, 0.7); } box(x, 84, y0 + L / 2, 12, 16, L, shut ? '#8f3030' : '#2f7d54'); if (shut) for (let i = 0; i < 5; i++) { const y = y0 + (i + 0.5) / 5 * L; box(x, 24, y, 8, 10, L / 5 - 3, i % 2 ? '#f4f1e6' : '#ff6a13'); box(x, 42, y, 8, 10, L / 5 - 3, i % 2 ? '#ff6a13' : '#f4f1e6'); box(x, 20, y - L / 10 + 2, 5, 40, 4, '#5b636a'); } else for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; for (const q of [-1, 1]) stick(P.stick, x - 90 + u * 130, 2, y0 + L / 2 + q * 34, x - 62 + u * 130, 2, y0 + L / 2, 3.4, col('#8dffb0'), 1.6 * Math.sin(u * 3.14)); } } }
    if (S.phase === 'camp') for (const q of S.camp.doors) { const p = Crawl.padOf(m, q.door), on = S.camp.at === q.door; ring(on ? '#8dffb0' : '#ffd166', p.x, p.y, p.r, 1); glow(on ? '#8dffb0' : '#ffd166', p.x, p.y, 110, 0.6); if (on) ring('#8dffb0', p.x, p.y, p.r * Math.min(1, S.camp.hold / 1.1), 1); for (let i = 0; i < 2; i++) { const u = (t * 0.8 + i / 2) % 1; for (const a of [-1, 1]) stick(P.stick, p.x - 30 + u * 40, 2, p.y + a * 22, p.x - 8 + u * 40, 2, p.y, 3, col('#ffd166'), 1.5 * Math.sin(u * 3.14)); } }
  }
  const boom = (x, y, r, sec, o) => { if (g) g.blasts.push(Object.assign({ x, y, r, t: sec, max: sec }, o)); };
  const dust = (x, y, c, n, v, l) => { if (g) puff(g, x, y, c, n, v, l); }, shake = (k) => { if (g) g.shake = Math.max(g.shake, k); };
  return { sync, boom, dust, shake, COLORS, get g() { return g; }, reset() { g = null; cam = null; } };
})();

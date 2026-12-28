'use strict';
// The campus level itself: how buildings of any shape block, draw and stand in 3D. 
const CampusWorld = (() => {
  const D = CAMPUS, H = 74, FOOT = '#b9b2a0', EDGE = '#8d8776', STEP = '#d2cab4', ROAD = '#4b5057', BRICK = ['#9a4a38', '#94503c', '#a0543e'], TRIM = '#ddd3bd', HW = { foot: 26, steps: 28, road: 50 };
  EXTRA_STAGES.push({ id: 'campus', name: 'Campus', blurb: 'The middle of campus.', seed: 2024, obstacleCount: 0, mix: {}, ground: { kind: 'grass', base: '#73845a', dark: '#5f7048', light: '#88996a' }, outside: '#141c14', dark: 1.0, lamps: 26, music: ['jingle', 'deck', 'housetop'], icon: 'tree', start: D.start });
  // ---- shapes ----
  const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const nearest = (p, x, y, ok) => { let bd = 1e12, bx = 0, by = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], b = p[i], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), X = a[0] + t * dx, Y = a[1] + t * dy, d = (X - x) ** 2 + (Y - y) ** 2; if (d < bd && (!ok || ok(X, Y))) { bd = d; bx = X; by = Y; } } return [bx, by, Math.sqrt(bd)]; };
  const cross = (ax, ay, bx, by, cx, cy, dx, dy) => { const o = (px, py, qx, qy, rx, ry) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px)); return o(ax, ay, bx, by, cx, cy) !== o(ax, ay, bx, by, dx, dy) && o(cx, cy, dx, dy, ax, ay) !== o(cx, cy, dx, dy, bx, by); };
  const out = (o, x, y, r) => x < o.bx - r || x > o.bx + o.bw + r || y < o.by - r || y > o.by + o.bh + r;
  const hit = (o, x, y, r) => !out(o, x, y, r) && (inside(o.poly, x, y) || (r > 0 && nearest(o.poly, x, y)[2] < r));

  // ---- the level ----
  function level() {
    const obs = D.b.map((b, i) => { const X = b.p.map((q) => q[0]), Y = b.p.map((q) => q[1]), x = Math.min(...X), y = Math.min(...Y), w = Math.max(...X) - x, h = Math.max(...Y) - y; return { kind: 'building', shape: 'poly', poly: b.p, name: b.n, label: b.l, tone: i % 3, x, y, w, h, bx: x, by: y, bw: w, bh: h }; });
    for (const q of D.o) { const o = { kind: q.k }; if (q.r) Object.assign(o, { shape: 'circle', x: q.x, y: q.y, r: q.r, bx: q.x - q.r, by: q.y - q.r, bw: q.r * 2, bh: q.r * 2 }); else Object.assign(o, { shape: 'rect', x: q.x, y: q.y, w: q.w, h: q.h, bx: q.x, by: q.y, bw: q.w, bh: q.h }); obs.push(o); }
    return { obs, zones: [] };
  }
  const old = { buildStageObstacles, pushOut, pointBlocked, segClear, buildNav, freeSpot, buildDecor, drawGround, drawStageObstacle, sapperBrain };
  buildStageObstacles = (st) => st.id === 'campus' ? level() : old.buildStageObstacles(st);
  pushOut = (e, o) => {
    if (!o.poly) return old.pushOut(e, o);
    const inn = inside(o.poly, e.x, e.y), A = CONFIG.arena;
    let [x, y, d] = nearest(o.poly, e.x, e.y, inn ? (X, Y) => X > e.r && Y > e.r && X < A.width - e.r && Y < A.height - e.r : null);
    if (!inn && d >= e.r) return; if (d < 0.001 || d > 1e5) return;
    const k = inn ? (d + e.r) / d : -(e.r - d) / d; e.x += (x - e.x) * k; e.y += (y - e.y) * k;
  };
  pointBlocked = (g, x, y) => { for (const o of g.obstacles) { if (x < o.bx || x > o.bx + o.bw || y < o.by || y > o.by + o.bh) continue; if (o.poly ? inside(o.poly, x, y) : o.shape === 'circle' ? (x - o.x) ** 2 + (y - o.y) ** 2 < o.r * o.r : x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h) return true; } return false; };
  segClear = (g, x1, y1, x2, y2, r) => {
    const B = g.blds || (g.blds = g.obstacles.filter((o) => o.poly)), lx = Math.min(x1, x2) - r, hx = Math.max(x1, x2) + r, ly = Math.min(y1, y2) - r, hy = Math.max(y1, y2) + r;
    for (const o of B) {
      if (o.bx > hx || o.bx + o.bw < lx || o.by > hy || o.by + o.bh < ly) continue; const p = o.poly;
      if (hit(o, x1, y1, r) || hit(o, x2, y2, r)) return false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (cross(x1, y1, x2, y2, p[j][0], p[j][1], p[i][0], p[i][1]) || pointSegDist(p[i][0], p[i][1], x1, y1, x2, y2) < r) return false;
    }
    const all = g.obstacles; g.obstacles = g.rest && g.restOf === all && g.restN === all.length ? g.rest : (g.restOf = all, g.restN = all.length, g.rest = all.filter((o) => !o.poly)); try { return old.segClear(g, x1, y1, x2, y2, r); } finally { g.obstacles = all; }
  };
  let navB = null;                                           // the buildings never move: work out their cells once
  buildNav = (obs) => {
    const B = obs.filter((o) => o.poly), nav = old.buildNav(B.length ? obs.filter((o) => !o.poly) : obs); if (!B.length) return nav;
    if (!navB) { navB = []; for (let i = 0; i < nav.w * nav.h; i++) { const x = (i % nav.w + 0.5) * NAV_CELL, y = (Math.floor(i / nav.w) + 0.5) * NAV_CELL; if (B.some((o) => hit(o, x, y, NAV_INFLATE))) navB.push(i); } }
    for (const i of navB) nav.blocked[i] = 1; return nav;
  };
  freeSpot = (g, x, y, a, b, r) => { let q; for (let k = 0; k < 6; k++) { q = old.freeSpot(g, x, y, a, b + k * 60, r); if (!g.obstacles.some((o) => o.poly && hit(o, q.x, q.y, r + 6))) break; } return q; };
  sapperBrain = (g, z, def, dt, s) => { if (g.stage.id !== 'campus') return old.sapperBrain(g, z, def, dt, s); const all = g.obstacles; if (z.sapO && z.sapO.poly) z.sapO = null; const keep = all.filter((o) => o.poly).map((o) => [o, o.kind]); for (const [o] of keep) o.kind = 'special'; try { return old.sapperBrain(g, z, def, dt, s); } finally { for (const [o, k] of keep) o.kind = k; } };
  const wayD = (x, y) => { let d = 1e9; for (const w of D.w) for (let i = 1; i < w.p.length; i++) d = Math.min(d, pointSegDist(x, y, w.p[i - 1][0], w.p[i - 1][1], w.p[i][0], w.p[i][1]) - HW[w.k]); return d; };
  // street lamps stand beside a path, never on it
  { const sl = spawnLamp; spawnLamp = (g) => { const n = g.lamps.length; sl(g); if (g.stage.id !== 'campus' || g.lamps.length === n) return; const l = g.lamps[n]; for (let k = 0; k < 60; k++) { const x = clamp(l.x + rand(-1, 1) * (20 + k * 6), 70, CONFIG.arena.width - 70), y = clamp(l.y + rand(-1, 1) * (20 + k * 6), 70, CONFIG.arena.height - 70), d = wayD(x, y); if (d > 9 && d < 26 && !pointBlocked(g, x, y) && !g.lamps.some((o) => o !== l && Math.hypot(o.x - x, o.y - y) < 170)) { l.x = x; l.y = y; return; } } if (wayD(l.x, l.y) < 9) g.lamps.pop(); }; }
  buildDecor = (g) => { const l = old.buildDecor(g); return g.stage.id !== 'campus' ? l : l.filter((d) => wayD(d.x, d.y) > 16).map((d) => { if (d.kind === 'stake' || d.kind === 'mound') d.kind = 'bush'; return d; }); };

  // ---- flat view ----
  let lines = null;
  const trace = (c, p, close) => { p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); if (close) c.closePath(); };
  drawGround = (ctx, g, t) => {
    old.drawGround(ctx, g, t); if (g.stage.id !== 'campus') return;
    if (!lines) { lines = { foot: new Path2D(), steps: new Path2D(), road: new Path2D(), wood: new Path2D() }; for (const w of D.w) trace(lines[w.k], w.p); for (const p of D.wood) trace(lines.wood, p, true); }
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, CONFIG.arena.width, CONFIG.arena.height); ctx.clip(); ctx.lineCap = ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(40,58,26,0.35)'; ctx.fill(lines.wood);
    const st = (p, w, c) => { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(p); };
    st(lines.road, 106, EDGE); st(lines.road, 98, ROAD); st(lines.foot, 57, EDGE); st(lines.steps, 57, EDGE); st(lines.foot, 51, FOOT);
    ctx.lineCap = 'butt'; st(lines.steps, 51, STEP); ctx.setLineDash([4, 11]); st(lines.steps, 51, 'rgba(70,62,46,0.55)'); ctx.setLineDash([]); ctx.restore();
  };
  drawStageObstacle = (ctx, o, t) => {
    if (o.kind !== 'building') return old.drawStageObstacle(ctx, o, t);
    const A = CONFIG.arena, path = (dx, dy) => { ctx.beginPath(); o.poly.forEach((q, i) => (i ? ctx.lineTo(q[0] + dx, q[1] + dy) : ctx.moveTo(q[0] + dx, q[1] + dy))); ctx.closePath(); };
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, A.width, A.height); ctx.clip();
    path(9, 12); ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fill(); path(0, 0); ctx.fillStyle = '#6f6a62'; ctx.fill(); ctx.save(); ctx.clip();
    ctx.lineJoin = 'miter'; ctx.lineWidth = 30; ctx.strokeStyle = BRICK[o.tone]; ctx.stroke(); ctx.lineWidth = 8; ctx.strokeStyle = TRIM; ctx.stroke(); ctx.restore();
    if (o.label) { const f = Math.min(o.label[2] / o.name.length * 1.7, 34); ctx.font = 'bold ' + f + 'px system-ui, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f4efe2'; ctx.fillText(o.name, o.label[0], o.label[1]); }
    ctx.restore(); return true;
  };

  // ---- 3D ----
  function ears(p) {                                         // cut an outline into triangles (the small 3D library has no tool for it)
    const I = p.map((_, i) => i), res = [], ar = (a, b, c) => (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]); let A = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; A += p[i][0] * q[1] - q[0] * p[i][1]; } if (A < 0) I.reverse();
    for (let guard = 0; I.length > 3 && guard < 4000; guard++) { const n = I.length, k = guard % n, a = I[(k + n - 1) % n], b = I[k], c = I[(k + 1) % n], v = ar(a, b, c); if (Math.abs(v) < 1e-6) { I.splice(k, 1); continue; } if (v < 0 || I.some((q) => q !== a && q !== b && q !== c && ar(a, b, q) >= 0 && ar(b, c, q) >= 0 && ar(c, a, q) >= 0)) continue; res.push([a, b, c]); I.splice(k, 1); }
    if (I.length === 3) res.push(I.slice()); return res;
  }
  function build3d(T, own, lam, seeThrough) {
    const P = [], N = [], C = [], c3 = new T.Color(), vert = (x, y, z, nx, ny, nz, c) => { P.push(x, y, z); N.push(nx, ny, nz); C.push(c.r, c.g, c.b); }, ink = (h, k) => new T.Color(h).multiplyScalar(k || 1);
    const mesh = (mat, cast) => { const q = new T.BufferGeometry(), A = (a) => new T.BufferAttribute(new Float32Array(a), 3); q.setAttribute('position', A(P)); q.setAttribute('normal', A(N)); q.setAttribute('color', A(C)); P.length = N.length = C.length = 0; const m = own(new T.Mesh(q, mat)); m.castShadow = cast; m.receiveShadow = true; return m; };
    const flat = (p, y, c) => { for (const t of ears(p)) { let [a, b, d] = t.map((i) => p[i]); if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0) [b, d] = [d, b]; for (const q of [a, b, d]) vert(q[0], y, q[1], 0, 1, 0, c); } };
    // paths, roads and steps: flat ribbons with round corners
    const ribbon = (p, r, y, c, round) => {
      for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) continue; const nx = -(b[1] - a[1]) / l * r, ny = (b[0] - a[0]) / l * r; flat([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]], y, c); }
      if (round) for (const q of p) for (let k = 0; k < 14; k++) { const u = k / 14 * 6.2832, v = (k + 1) / 14 * 6.2832; for (const w of [null, v, u]) vert(q[0] + (w === null ? 0 : Math.cos(w) * r), y, q[1] + (w === null ? 0 : Math.sin(w) * r), 0, 1, 0, c); }
    };
    const e = ink(EDGE), f = ink(FOOT), s = ink(STEP), r = ink(ROAD), dk = ink('#8b8371'), wd = ink('#55663c');
    for (const p of D.wood) flat(p, 0.1, wd);
    for (const w of D.w) if (w.k === 'road') { ribbon(w.p, 53, 0.2, e, true); ribbon(w.p, 49, 0.26, r, true); }
    for (const w of D.w) if (w.k !== 'road') { ribbon(w.p, 28.5, 0.3, e, w.k === 'foot'); ribbon(w.p, 25.5, w.k === 'foot' ? 0.36 : 0.42, w.k === 'foot' ? f : s, w.k === 'foot'); }
    for (const w of D.w) if (w.k === 'steps') for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; for (let d = 6; d < l; d += 15) ribbon([[a[0] + ux * d, a[1] + uy * d], [a[0] + ux * (d + 4), a[1] + uy * (d + 4)]], 25.5, 0.48, dk); }
    mesh(lam({ vertexColors: true }), false);
    // buildings: brick walls, a light band along the top, a flat roof
    const solid = (p, h, brick, trim, roof) => {
      for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) continue; let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l;
        const wall = (y0, y1, o, c) => { const A = [a[0] + nx * o, a[1] + nz * o], B = [b[0] + nx * o, b[1] + nz * o]; for (const [q, y] of [[A, y0], [A, y1], [B, y1], [A, y0], [B, y1], [B, y0]]) vert(q[0], y, q[1], nx, 0, nz, c); };
        wall(0, h, 0, brick); wall(h - 9, h + 3, 2.5, trim); wall(0, 7, 1.5, trim); ribbon([[a[0], a[1]], [b[0], b[1]]], 4, h + 3, trim); }
      flat(p, h, roof);
    };
    D.b.forEach((b, i) => solid(b.p, H, ink(BRICK[i % 3]), ink(TRIM), ink('#77726a'))); D.out.forEach((p, i) => solid(p, H + (i % 3) * 14, ink(BRICK[i % 3], 0.92), ink(TRIM), ink('#77726a')));
    mesh(seeThrough(lam({ vertexColors: true, side: 2 })), true);
    // names on the roofs
    for (const b of D.b) { if (!b.l) continue; const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const x = c.getContext('2d'); x.font = 'bold 72px system-ui, Arial, sans-serif'; const w = Math.min(1000, x.measureText(b.n).width); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fffaf0'; x.fillText(b.n, 512, 50, 1000);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const k = Math.min(b.l[2] / w, 0.62), m = own(new T.Mesh(new T.PlaneGeometry(1024 * k, 96 * k).rotateX(-Math.PI / 2), seeThrough(lam({ map: t, transparent: true, depthWrite: false })))); m.position.set(b.l[0], H + 1.5, b.l[1]); m.renderOrder = 1; }
  }
  // windows and doors: small boxes on the walls you can see (the camera always looks north)
  function windows(add, fr, hash) {
    for (const b of D.b) { let door = 0, dl = 0; const p = b.p, E = p.map((a, i) => { const c = p[(i + 1) % p.length]; return [a, c, Math.hypot(c[0] - a[0], c[1] - a[1])]; }); E.forEach(([a, c, l], i) => { const nz = -(c[0] - a[0]) / l; if (nz > 0.7 && l > dl) { dl = l; door = i; } });
      E.forEach(([a, c, l], i) => { const nx = (c[1] - a[1]) / l, nz = -(c[0] - a[0]) / l; if (l < 46 || nz < -0.35) return; const ry = Math.atan2(nx, nz), f = fr((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, ry), n = Math.floor((l - 14) / 40), isD = i === door && l > 90;
        for (let k = 0; k < n; k++) { const u = ((k + 0.5) / n - 0.5) * (l - 14), lit = (q) => hash(a[0] + k * 13 + q * 7 + c[1]) < 0.2; if (!(isD && Math.abs(u) < 44)) f.a(lit(1) ? 'lit' : 'box', u, 22, 0.6, 20, 17, 2.4, lit(1) ? '#ffd78a' : '#2c4156'); f.a(lit(2) ? 'lit' : 'box', u, 50, 0.6, 20, 17, 2.4, lit(2) ? '#ffd78a' : '#2c4156'); }
        if (isD) f.a('box', 0, 17, 1, 46, 34, 4, '#22313f').a('box', 0, 17, 2, 3, 34, 4, TRIM).a('box', 0, 37, 12, 66, 5, 28, TRIM).a('cyl', -29, 18, 23, 2.4, 36, 2.4, TRIM).a('cyl', 29, 18, 23, 2.4, 36, 2.4, TRIM); }); }
  }
  const taken = (x, z) => D.out.concat(D.b.map((b) => b.p)).some((p) => inside(p, x, z) || nearest(p, x, z)[2] < 50);
  const place = (x, y) => { let bd = 1e9, n = ''; for (const b of D.b) if (b.n) { const d = nearest(b.p, x, y)[2]; if (d < bd) { bd = d; n = b.n; } } return n; };
  return { wayD, build3d, windows, taken, place, inside, nearest };
})();

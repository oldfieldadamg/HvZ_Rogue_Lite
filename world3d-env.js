'use strict';
// 3D scenery for every stage (only loaded with ?3d): ground, ice and belts, every kind of cover, decor, and what lies
// outside the map. Everything is instanced: one mesh per basic shape. Only what the camera can see is sent to the
// graphics chip (cull), so a big map costs no more than a small one.
function World3DEnv(T, H) {
  const { col, hash, paint, at, merge, lam, seeThrough, scene, MOOD } = H, A = CONFIG.arena;
  const GEO = shapes(), MAT = { body: seeThrough(lam({ vertexColors: true })), plain: seeThrough(lam({})), tree: seeThrough(lam({ vertexColors: true }), { sway: 0.055, sway0: 0.7 }), grass: MOOD.patch(lam({ vertexColors: true, }), { sway: 0.34 }), lit: new T.MeshBasicMaterial({}) };
  // light and mood. hemi/moon: strength; warm = indoor colours; sky = fog and background; edge: what is around the map
  const THEME = {
    yard: { sky: '#0a1430', edge: 'yard' }, lake: { sky: '#0a1734', edge: 'lake' }, shop: { sky: '#1a0d06', edge: 'walls', wall: '#8a3b2c', trim: '#e8d8b8', warm: 1 },
    lot: { sky: '#0a0f1c', edge: 'mall' }, forest: { sky: '#06110f', edge: 'woods' }, park: { sky: '#0c1630', edge: 'city' },
    warehouse: { sky: '#0d0f12', edge: 'walls', wall: '#5d6a74', trim: '#e8b70a', warm: 0.5 }, garage: { sky: '#0a0b0e', edge: 'walls', wall: '#777b80', trim: '#e8b70a', warm: 0.25 },
    gym: { sky: '#170d06', edge: 'walls', wall: '#b9a182', trim: '#c8102e', warm: 1 }, playground: { sky: '#0c1630', edge: 'yard' }, quad: { sky: '#0a1430', edge: 'campus' }, campus: { sky: '#0a1430', edge: 'real' },
  };
  let env = null, sig = [], ground = null, extras = [];

  function shapes() {
    const cone = (r, h, y, c, n) => paint(at(new T.ConeGeometry(r, h, n || 9), 0, y + h / 2, 0), c), ball = (r, x, y, z, c, a) => paint(at(new T.SphereGeometry(r, a || 12, a ? a - 2 : 9), x, y, z), c), cyl = (a, b, h, x, y, z, c, n) => paint(at(new T.CylinderGeometry(a, b, h, n || 8), x, y, z), c);
    const tiers = [], pine = [cyl(0.16, 0.22, 0.7, 0, 0.35, 0, '#3a2410', 6)], cane = [];
    [[1.55, 1.25, 0.5], [1.25, 1.15, 1.15], [0.95, 1.05, 1.8], [0.62, 0.95, 2.5]].forEach(([r, h, y], i) => { tiers.push(cone(r, h, y, i % 2 ? '#1a9468' : '#127c56')); tiers.push(cone(r * 0.66, h * 0.62, y + h * 0.4 + 0.015, '#f2f8ff')); });
    [[1.4, 1.2, 0.45], [1.15, 1.1, 1.05], [0.88, 1.0, 1.65], [0.6, 1.0, 2.25]].forEach(([r, h, y], i) => { pine.push(cone(r, h, y, i % 2 ? '#17684f' : '#10513e', 8)); pine.push(cone(r * 0.72, h * 0.66, y + h * 0.36, '#e6eefa', 8)); });
    for (let i = 0; i < 8; i++) cane.push(cyl(0.3, 0.3, 0.36, 0, 0.18 + i * 0.36, 0, i % 2 ? '#ffffff' : '#d01733', 9));
    for (let i = 0; i < 8; i++) cane.push(paint(at(new T.TorusGeometry(0.62, 0.3, 7, 2, Math.PI / 8).rotateZ(i * Math.PI / 8), -0.62, 2.88, 0), i % 2 ? '#d01733' : '#ffffff'));
    cane.push(cyl(0.3, 0.3, 0.3, -1.24, 2.74, 0, '#d01733', 9), ball(0.42, 0, 0.05, 0, '#f4f8ff', 8));
    const roof = new T.CylinderGeometry(0.577, 0.577, 1, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2); roof.computeBoundingBox(); { const b = roof.boundingBox; roof.translate(0, -b.min.y, 0).scale(1 / (b.max.x - b.min.x), 1 / (b.max.y - b.min.y), 1 / (b.max.z - b.min.z)); }
    const rs = new T.Shape(); [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.34], [0.4, 0.5], [-0.4, 0.5], [-0.5, 0.34]].forEach(([x, y], i) => (i ? rs.lineTo(x, y) : rs.moveTo(x, y))); rs.closePath();
    const blob = (r, x, y, z, c) => paint(at(new T.IcosahedronGeometry(r, 1), x, y, z), c), limb = (h, r, x, y, z, rx, rz, c) => paint(at(at(new T.CylinderGeometry(r * 0.45, r, h, 5), 0, h / 2, 0).rotateX(rx).rotateZ(rz), x, y, z), c);
    return {
      // normal theme (V19): leafy tree, plain pine, dead tree, scarecrow
      leafy: merge([cyl(0.2, 0.3, 1.5, 0, 0.75, 0, '#5a3a20', 7), blob(1.05, 0, 2.0, 0, '#2f6b33'), blob(0.78, 0.72, 1.75, 0.3, '#3a7a3a'), blob(0.74, -0.6, 1.8, -0.42, '#35733a'), blob(0.7, -0.2, 1.85, 0.75, '#3f8240'), blob(0.66, 0.25, 1.95, -0.75, '#2c6431'), blob(0.72, 0.05, 2.75, 0.05, '#4b9148')]),
      pine2: merge([cyl(0.16, 0.22, 0.7, 0, 0.35, 0, '#3a2410', 6)].concat([[1.4, 1.2, 0.45], [1.15, 1.1, 1.05], [0.88, 1.0, 1.65], [0.6, 1.0, 2.25]].map(([r, h, y], i) => cone(r, h, y, i % 2 ? '#24603a' : '#1b4c2e', 8)))),
      bare: merge([cyl(0.2, 0.36, 2.3, 0, 1.15, 0, '#4a3a2c', 7), limb(1.5, 0.16, 0, 2.1, 0, 0.3, -0.7, '#4a3a2c'), limb(1.4, 0.15, 0, 1.9, 0, -0.4, 0.8, '#43342a'), limb(1.3, 0.13, 0, 2.2, 0, 0.9, 0.1, '#4a3a2c'), limb(1.2, 0.12, 0, 1.6, 0, -1.0, -0.2, '#43342a'), limb(1.4, 0.14, 0, 2.2, 0, -0.15, 0.1, '#4a3a2c')]),
      scarecrow: merge([cyl(0.09, 0.1, 3.3, 0, 1.65, 0, '#6b4a26', 6), paint(at(new T.CylinderGeometry(0.08, 0.08, 3.2, 6).rotateX(Math.PI / 2), 0, 2.3, 0), '#6b4a26'), paint(at(new T.BoxGeometry(0.7, 1.25, 1.05), 0, 1.85, 0), '#a33a2c'), paint(at(new T.BoxGeometry(0.46, 0.46, 2.4), 0, 2.3, 0), '#a33a2c'), paint(at(new T.BoxGeometry(0.72, 0.16, 1.07), 0, 1.7, 0), '#6e241a'),
        cyl(0.42, 0.5, 0.4, 0, 1.08, 0, '#d8b048', 7), paint(at(new T.ConeGeometry(0.2, 0.5, 6).rotateX(Math.PI / 2), 0, 2.3, 1.4), '#d8b048'), paint(at(new T.ConeGeometry(0.2, 0.5, 6).rotateX(-Math.PI / 2), 0, 2.3, -1.4), '#d8b048'), ball(0.5, 0, 3.05, 0, '#d8b56a', 9), cyl(0.95, 0.95, 0.07, 0, 3.36, 0, '#7a5526', 12), cone(0.5, 0.75, 3.38, '#7a5526', 10),
        ball(0.08, 0.45, 3.14, -0.18, '#15151c', 6), ball(0.08, 0.45, 3.14, 0.18, '#15151c', 6), paint(at(new T.BoxGeometry(0.06, 0.06, 0.4), 0.46, 2.88, 0), '#3a2512')]),
      tree: merge([cyl(0.2, 0.26, 0.7, 0, 0.35, 0, '#5a3a20', 7)].concat(tiers)), pine: merge(pine), cane: merge(cane),
      snowman: merge([ball(1, 0, 0.8, 0, '#f6faff'), ball(0.74, 0, 2.05, 0, '#f6faff'), ball(0.54, 0, 3.0, 0, '#f6faff'), cyl(0.62, 0.62, 0.09, 0, 3.4, 0, '#1c1c26', 12), cyl(0.4, 0.42, 0.62, 0, 3.72, 0, '#1c1c26', 12), cyl(0.43, 0.43, 0.13, 0, 3.5, 0, '#c8102e', 12),
        paint(at(new T.TorusGeometry(0.5, 0.14, 6, 12).rotateX(Math.PI / 2), 0, 2.62, 0), '#c8102e'), paint(at(new T.BoxGeometry(0.14, 0.62, 0.24), 0.62, 2.3, 0.22), '#c8102e'), paint(at(new T.ConeGeometry(0.1, 0.6, 6).rotateZ(-Math.PI / 2), 0.78, 2.98, 0), '#ff8a1c'),
        ball(0.075, 0.48, 3.14, -0.19, '#15151c', 6), ball(0.075, 0.48, 3.14, 0.19, '#15151c', 6), ball(0.08, 0.72, 2.2, 0, '#15151c', 6), ball(0.08, 0.72, 1.92, 0, '#15151c', 6), paint(at(new T.CylinderGeometry(0.05, 0.07, 1.3, 5).rotateX(1.05), 0, 2.45, 1.15), '#5b3a1e'), paint(at(new T.CylinderGeometry(0.05, 0.07, 1.3, 5).rotateX(-1.05), 0, 2.45, -1.15), '#5b3a1e')]),
      // V28: what grows between things
      tuft: merge([0, 1, 2, 3, 4, 5, 6].map((i) => { const a = i * 0.9, h = 0.7 + hash(i) * 0.6, g = new T.BufferGeometry(), c = Math.cos(a), s = Math.sin(a), d = 0.12 + hash(i + 3) * 0.22, w = 0.075; g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 1, 2, 1, 0, 2].flatMap((q) => [[c * d - s * w, 0, s * d + c * w], [c * d + s * w, 0, s * d - c * w], [c * (d + 0.4 * h), h, s * (d + 0.4 * h)]][q])), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); return paint(g, i % 3 ? '#f0f4e0' : '#c8d0b0'); })),
      flower: merge([paint(at(new T.CylinderGeometry(0.03, 0.03, 0.9, 4), 0, 0.45, 0), '#5a7a3a')].concat([0, 1, 2, 3, 4].map((i) => paint(at(new T.SphereGeometry(0.13, 5, 4).scale(1, 0.5, 1), Math.cos(i * 1.257) * 0.17, 0.92, Math.sin(i * 1.257) * 0.17), '#ffffff')), [paint(at(new T.SphereGeometry(0.1, 5, 4), 0, 0.96, 0), '#ffd94a')])),
      // car bodies: nose at +x, 1 long, 1 wide, about 0.6 high (scaled by the car's size)
      box: new T.BoxGeometry(1, 1, 1), rbox: new T.ExtrudeGeometry(rs, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5), cyl: new T.CylinderGeometry(1, 1, 1, 10), oct: new T.CylinderGeometry(1, 1, 1, 8), cone: new T.ConeGeometry(1, 1, 8), ball: new T.SphereGeometry(1, 10, 7), rock: new T.IcosahedronGeometry(1, 0), tire: new T.TorusGeometry(0.72, 0.28, 7, 14).rotateX(Math.PI / 2),
      disc: new T.CircleGeometry(1, 12).rotateX(-Math.PI / 2), ring: new T.RingGeometry(0.95, 1, 40).rotateX(-Math.PI / 2), roof, bulb: new T.SphereGeometry(1, 6, 5), star: new T.OctahedronGeometry(1.25),
    };
  }

  // ---- ground pictures ----
  function canvasTex(size, fn, rx, ry) { const c = document.createElement('canvas'); c.width = c.height = size; fn(c.getContext('2d'), size); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(rx, ry); if (H.FX) H.FX.relief(t); return t; }
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',');
  function snowPic(G) {
    return (x) => {
      const r = mulberry32(31); x.fillStyle = G.base; x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 170; i++) { const X = r() * 512, Y = r() * 512, q = 24 + r() * 70, s = r() < 0.55 ? rgb(G.dark) : '255,255,255', a = 0.12 + r() * 0.2; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { if (X + ox < -q || X + ox > 512 + q || Y + oy < -q || Y + oy > 512 + q) continue; const g = x.createRadialGradient(X + ox, Y + oy, 0, X + ox, Y + oy, q); g.addColorStop(0, 'rgba(' + s + ',' + a + ')'); g.addColorStop(1, 'rgba(' + s + ',0)'); x.fillStyle = g; x.fillRect(X + ox - q, Y + oy - q, q * 2, q * 2); } }
      for (let i = 0; i < 1500; i++) { x.fillStyle = r() < 0.5 ? 'rgba(150,172,202,0.35)' : 'rgba(255,255,255,0.8)'; const q = 0.6 + r() * 1.4; x.fillRect(r() * 512, r() * 512, q, q); }
    };
  }
  function grassPic(G) {                                  // normal theme: grass with bald patches and fallen leaves
    return (x) => {
      const r = mulberry32(47); x.fillStyle = G.base; x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 120; i++) { const X = r() * 512, Y = r() * 512, q = 26 + r() * 70, s = i % 4 === 0 ? '104,82,50' : rgb(r() < 0.55 ? G.dark : G.light), a = 0.14 + r() * 0.2; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { if (X + ox < -q || X + ox > 512 + q || Y + oy < -q || Y + oy > 512 + q) continue; const g = x.createRadialGradient(X + ox, Y + oy, 0, X + ox, Y + oy, q); g.addColorStop(0, 'rgba(' + s + ',' + a + ')'); g.addColorStop(1, 'rgba(' + s + ',0)'); x.fillStyle = g; x.fillRect(X + ox - q, Y + oy - q, q * 2, q * 2); } }
      for (let i = 0; i < 5200; i++) { x.fillStyle = r() < 0.5 ? G.dark : G.light; x.globalAlpha = 0.35 + r() * 0.45; x.fillRect(r() * 512, r() * 509, 1.2, 2 + r() * 3.4); } x.globalAlpha = 0.85;
      for (let i = 0; i < 46; i++) { x.fillStyle = ['#a8743a', '#b89a4a', '#8a5a34'][i % 3]; x.fillRect(r() * 509, r() * 509, 2 + r() * 2, 1.6 + r()); } x.globalAlpha = 1;
    };
  }
  function floorPic(G) {                                  // 256 world units on 512 pixels, same layout as the 2D floors
    return (x) => {
      const r = mulberry32(9); x.scale(2, 2); x.fillStyle = G.base; x.fillRect(0, 0, 256, 256);
      if (G.kind === 'planks') for (let row = 0; row < 8; row++) {
        const y = row * 32, off = (row % 2) * 96; for (let k = -1; k < 3; k++) { x.fillStyle = r() < 0.5 ? G.light : G.dark; x.globalAlpha = 0.15 + r() * 0.3; const sx = k * 128 + off; x.fillRect(sx, y, 128, 32); if (sx + 128 > 256) x.fillRect(sx - 256, y, 128, 32); } x.globalAlpha = 1;
        x.strokeStyle = 'rgba(60,30,10,0.22)'; x.lineWidth = 0.8; for (let k = 0; k < 5; k++) { const gy = y + 4 + r() * 24; x.beginPath(); x.moveTo(0, gy); x.bezierCurveTo(80, gy + r() * 6 - 3, 170, gy + r() * 6 - 3, 256, gy); x.stroke(); }
        x.fillStyle = 'rgba(40,20,8,0.55)'; x.fillRect(0, y + 30.6, 256, 1.6); for (let k = 0; k < 2; k++) { const sx = (k * 128 + off) % 256; x.fillRect(sx, y, 1.4, 32); x.fillRect(sx + 5, y + 6, 1.6, 1.6); x.fillRect(sx + 5, y + 24, 1.6, 1.6); }
      } else {
        for (let i = 0; i < 2600; i++) { x.fillStyle = r() < 0.5 ? G.dark : G.light; x.fillRect(r() * 256, r() * 256, 1 + r(), 1 + r()); }
        if (G.kind === 'asphalt') { x.fillStyle = 'rgba(240,240,230,0.7)'; for (let k = 0; k < 256; k += 64) x.fillRect(k, 0, 4, 100); x.fillStyle = 'rgba(255,209,102,0.6)'; for (let k = 0; k < 256; k += 40) x.fillRect(k, 178, 22, 4); x.fillStyle = Theme.xmas ? 'rgba(226,234,246,0.3)' : 'rgba(14,20,30,0.35)'; for (let i = 0; i < 12; i++) { x.beginPath(); x.ellipse(20 + r() * 216, 16 + r() * 224, 6 + r() * 14, 3 + r() * 6, r() * 3, 0, 6.3); x.fill(); } }
        else { x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(0, 127, 256, 1.6); x.fillRect(127, 0, 1.6, 256); x.fillStyle = 'rgba(232,190,40,0.5)'; for (let k = 0; k < 256; k += 32) x.fillRect(k, 250, 18, 4); x.fillStyle = 'rgba(16,16,22,0.3)'; for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(24 + r() * 200, 24 + r() * 200, 8 + r() * 14, 5 + r() * 8, r() * 3, 0, 6.3); x.fill(); } }
      }
    };
  }
  const GR = (o, k) => MOOD.patch(lam(o), Object.assign({ ground: 1 }, k)), own = (m) => { extras.push(m); scene.add(m); return m; };
  function drop(keep) { if (!keep) { for (const m of extras) { scene.remove(m); m.geometry.dispose(); if (m.material.map) { if (H.FX) H.FX.forget(m.material.map); m.material.map.dispose(); } m.material.dispose(); } extras = []; } if (env) for (const k in env.kinds) { scene.remove(env.kinds[k].m); env.kinds[k].m.dispose(); } env = null; }

  function floors(g) {
    const st = g.stage, G = st.ground, snow = G.kind === 'snow', plane = (w, h, y, m) => { const q = new T.Mesh(new T.PlaneGeometry(w, h).rotateX(-Math.PI / 2), m); q.position.set(A.width / 2, y, A.height / 2); q.receiveShadow = true; return own(q); };
    ground = plane(A.width, A.height, 0, GR({ map: G.kind === 'grass' ? canvasTex(512, grassPic(G), A.width / 512, A.height / 512) : snow ? canvasTex(512, snowPic(G), A.width / 512, A.height / 512) : canvasTex(512, floorPic(G), A.width / 256, A.height / 256) }, { relief: G.kind === 'grass' ? 0.55 : snow ? 0.4 : 0.3 }));
    const W = A.width + 4400, Hh = A.height + 4400; plane(W, Hh, -1.5, st.indoor ? lam({ color: THEME[st.id].sky }) : GR({ map: canvasTex(512, Theme.xmas ? snowPic(snow ? G : { base: '#cfd9e6', dark: '#a9b8ca' }) : grassPic(G.kind === 'grass' ? G : { base: '#5f6b48', dark: '#4c573a', light: '#748058' }), W / 512, Hh / 512) }, { relief: 0.55, gloss: 0 }));
    env.belts = [];
    for (const z of g.zones || []) {
      if (z.kind === 'ice' && !Theme.xmas) {               // the mud bowl
        const t = canvasTex(1024, (x) => { const r = mulberry32(Math.round(z.x + z.y)); x.fillStyle = '#5a3d22'; x.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 170; i++) { const X = r() * 1024, Y = r() * 1024, q = 24 + r() * 80, g2 = x.createRadialGradient(X, Y, 0, X, Y, q), s = r() < 0.5 ? '34,20,8' : '130,96,58'; g2.addColorStop(0, 'rgba(' + s + ',.4)'); g2.addColorStop(1, 'rgba(' + s + ',0)'); x.fillStyle = g2; x.fillRect(X - q, Y - q, q * 2, q * 2); } for (let i = 0; i < 70; i++) { const X = r() * 1024, Y = r() * 1024, a = r() * 6, l = 40 + r() * 120; x.lineWidth = 3 + r() * 3; x.strokeStyle = r() < 0.7 ? 'rgba(24,13,5,.55)' : 'rgba(170,135,95,.4)'; for (const o of [0, 12]) { x.beginPath(); x.moveTo(X, Y + o); x.quadraticCurveTo(X + Math.cos(a) * l * 0.5 + 10, Y + o + Math.sin(a) * l * 0.5, X + Math.cos(a) * l, Y + o + Math.sin(a) * l); x.stroke(); } } }, 1, 1);
        const m = own(new T.Mesh(new T.CircleGeometry(1, 72).rotateX(-Math.PI / 2), MOOD.patch(new T.MeshPhongMaterial({ map: t, specular: '#6a5a48', shininess: 34 }), { ground: 1, gloss: 0.42, relief: 0.9 }))); m.scale.set(z.rx, 1, z.ry); m.position.set(z.x, 0.5, z.y); m.receiveShadow = true;
        const q = own(new T.Mesh(new T.RingGeometry(0.985, 1.03, 72).rotateX(-Math.PI / 2), lam({ color: '#3f2a14' }))); q.scale.set(z.rx, 1, z.ry); q.position.set(z.x, 0.8, z.y); q.receiveShadow = true;
      } else if (z.kind === 'ice') {
        const t = canvasTex(1024, (x) => { const r = mulberry32(Math.round(z.x + z.y)), gr = x.createLinearGradient(0, 0, 1024, 1024); gr.addColorStop(0, '#a9d2ee'); gr.addColorStop(0.45, '#6fa9d6'); gr.addColorStop(0.6, '#77b0da'); gr.addColorStop(1, '#b4daf2'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 60; i++) { const X = r() * 1024, Y = r() * 1024, q = 30 + r() * 90, g2 = x.createRadialGradient(X, Y, 0, X, Y, q); g2.addColorStop(0, r() < 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(40,96,160,.2)'); g2.addColorStop(1, 'rgba(120,170,220,0)'); x.fillStyle = g2; x.fillRect(X - q, Y - q, q * 2, q * 2); } x.strokeStyle = 'rgba(240,250,255,.55)'; for (let i = 0; i < 110; i++) { x.lineWidth = 0.6 + r() * 1.4; let X = r() * 1024, Y = r() * 1024, a = r() * 6; x.beginPath(); x.moveTo(X, Y); for (let k = 0; k < 4; k++) { a += r() - 0.5; X += Math.cos(a) * 26; Y += Math.sin(a) * 40; x.lineTo(X, Y); } x.stroke(); } }, 1, 1);
        const m = own(new T.Mesh(new T.CircleGeometry(1, 72).rotateX(-Math.PI / 2), MOOD.patch(new T.MeshPhongMaterial({ map: t, specular: '#4a6a90', shininess: 40 }), { ground: 1, gloss: 0.8, relief: 0.25 }))); m.scale.set(z.rx, 1, z.ry); m.position.set(z.x, 0.5, z.y); m.receiveShadow = true;
        const q = own(new T.Mesh(new T.RingGeometry(0.985, 1.03, 72).rotateX(-Math.PI / 2), lam({ color: '#f6faff' }))); q.scale.set(z.rx, 1, z.ry); q.position.set(z.x, 0.8, z.y); q.receiveShadow = true;
      } else {
        const L = z.dx ? z.w : z.h, wd = z.dx ? z.h : z.w, dir = z.dx || z.dy, t = canvasTex(64, (x) => { x.fillStyle = '#4a4f58'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#3c4048'; x.fillRect(0, 0, 3, 64); x.fillRect(32, 0, 3, 64); x.strokeStyle = '#ffd166'; x.lineWidth = 6; x.beginPath(); x.moveTo(20, 14); x.lineTo(40, 32); x.lineTo(20, 50); x.stroke(); }, L / 40, 1);
        const m = own(new T.Mesh(new T.PlaneGeometry(L, wd - 10).rotateX(-Math.PI / 2), lam({ map: t }))); m.position.set(z.x + z.w / 2, 1.2, z.y + z.h / 2); m.rotation.y = z.dx ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? -Math.PI / 2 : Math.PI / 2); m.receiveShadow = true; env.belts.push([t, z.speed / 40]);
      }
    }
  }

  // ---- building blocks ----
  function build(g) {
    const keep = env && env.g === g ? env.belts : null;    // same game, one piece of cover came or went: the painted ground stays (painting it again took 50 ms)
    drop(keep); sig = g.obstacles.slice(); env = { g, kinds: {}, trees: [], glows: [], live: [], belts: keep || [] };
    const L = {}, E = new T.Euler(), Q = new T.Quaternion(), Ps = new T.Vector3(), Sc = new T.Vector3(), M4 = new T.Matrix4(), st = g.stage, th = THEME[st.id] || THEME.yard;
    for (const k in GEO) L[k] = { M: [], K: [], P: [], tw: [] };
    const X9 = Theme.xmas, sid = !X9 && st.id === 'shop' ? 'warehouse' : st.id;     // X9: Christmas. The Dart Factory has plain factory walls
    const add = (k, x, y, z, sx, sy, sz, c, ry, rx, rz) => { if (c === null) return; const l = L[k];   // (colour null = snow that isn't there)
      E.set(rx || 0, ry || 0, rz || 0, 'YXZ'); M4.compose(Ps.set(x, y, z), Q.setFromEuler(E), Sc.set(sx, sy, sz)); for (let i = 0; i < 16; i++) l.M.push(M4.elements[i]); const cc = col(c || '#ffffff'); l.K.push(cc[0], cc[1], cc[2]); l.P.push(x, y, z, Math.max(sx, sy, sz)); };
    // a local frame: place parts around (x, z), turned by ry
    const fr = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry), f = { p: (a, b) => [x + a * c + b * s, z - a * s + b * c], a(k, lx, y, lz, sx, sy, sz, cc, rx, rz, r2) { add(k, x + lx * c + lz * s, y, z - lx * s + lz * c, sx, sy, sz, cc, ry + (r2 || 0), rx, rz); return f; } }; return f; };
    const bulb = (x, y, z, r, i, ph) => { if (!X9) return; add('bulb', x, y, z, r, r, r, '#ffffff'); L.bulb.tw.push(col(BULB_COLORS[i % 5]), ph); };
    const lamp = (x, y, z, c, r, k) => env.glows.push([x, y, z, c, r, k]), live = (k, x, y, z, s) => env.live.push([k, x, y, z, s || 1]), SN = X9 ? '#f4f8ff' : null, WHT = '#f4f8ff', WD = '#9a6234', WD2 = '#6e4426';
    const WR = ['#c8102e', '#1c7a4c', '#2a5bc0', '#d9a21b', '#8a3bb8', '#e8eef5'], RB = ['#ffd166', '#ffffff', '#ffd166', '#c8102e', '#ffd166', '#c8102e'];
    const gift = (x, z, w, d, h, y, n, ry) => {
      if (!X9) { const c = ['#b98a54', '#a87a46', '#c49660'][n % 3]; add('box', x, y + h / 2, z, w, h, d, c, ry); add('box', x, y + h / 2 + 0.6, z, Math.min(7, w * 0.2), h, d + 0.8, '#e0cfa4', ry); add('box', x, y + h + 0.2, z, w * 0.96, 0.8, 1.2, '#7a5528', ry); return; }   // cardboard
      const c = WR[n % 6], r = RB[n % 6], t = Math.min(9, w * 0.2, d * 0.3); add('box', x, y + h / 2, z, w, h, d, c, ry); add('box', x, y + h - 3, z, w + 3, 7, d + 3, c, ry); add('box', x, y + h / 2 + 0.6, z, t, h + 1.6, d + 3.8, r, ry); add('box', x, y + h / 2 + 0.6, z, w + 3.8, h + 1.6, t, r, ry);
      add('ball', x - 5, y + h + 4, z, 6, 4, 4, r, ry); add('ball', x + 5, y + h + 4, z, 6, 4, 4, r, ry); if (!st.indoor) add('box', x + w * 0.2, y + h + 1, z - d * 0.2, w * 0.5, 2.4, d * 0.45, SN, ry);
    };
    const teddy = (f, lx, y, lz, k, c) => { f.a('ball', lx, y + 5 * k, lz, 5 * k, 6 * k, 5 * k, c).a('ball', lx, y + 13 * k, lz, 4.2 * k, 4 * k, 4 * k, c); for (const q of [-1, 1]) f.a('ball', lx + q * 3.4 * k, y + 16.5 * k, lz, 1.7 * k, 1.7 * k, 1.4 * k, c).a('ball', lx + q * 4 * k, y + 3 * k, lz + 4 * k, 2 * k, 2 * k, 3 * k, c); };
    const planks = (f, n, len, wd, y, th2, c, lz0) => { for (let i = 0; i < n; i++) f.a('box', 0, y, (lz0 || 0) + ((i + 0.5) / n - 0.5) * wd, len, th2, wd / n - 1.4, c); };

    const OB = {
      tree(o, s) {
        const k = o.r, hk = k * (0.95 + hash(s) * 0.25);
        if (o.pine) { add('pine', o.x, 0, o.y, k, k * (1.05 + hash(s) * 0.35), k, '#ffffff', hash(s + 1) * 6); return; }
        if (o.cane) { add('cane', o.x, 0, o.y, k, k * (0.95 + hash(s) * 0.2), k, '#ffffff', hash(s + 1) * 6); lamp(o.x, k * 2, o.y, '#ff8a9a', k * 3.4, 0.22); return; }
        add('tree', o.x, 0, o.y, k, hk, k, '#ffffff', hash(s + 1) * 6); env.trees.push(o); add('star', o.x, hk * 3.62, o.y, 6, 6, 6, '#ffe27a');
        for (let j = 0; j < 16; j++) { const lv = j / 16, a = j * 2.4 + hash(s + 2) * 6, rr = (1.42 - lv * 1.28) * k; bulb(o.x + Math.cos(a) * rr, (0.75 + lv * 2.5) * hk, o.y + Math.sin(a) * rr, 2.7, j + s, hash(s + j) * 6.28); }
      },
      snowman(o, s) { add('snowman', o.x, 0, o.y, o.r, o.r, o.r, '#ffffff', -Math.PI / 2 + (hash(s) - 0.5) * 1.4); },
      rock(o, s) { add('rock', o.x, o.r * 0.3, o.y, o.r, o.r * 0.95, o.r * 0.95, '#76818f', hash(s) * 6); add('rock', o.x + o.r * 0.5, o.r * 0.12, o.y + o.r * 0.4, o.r * 0.5, o.r * 0.5, o.r * 0.5, '#8a94a4', hash(s + 1) * 6); add('ball', o.x - o.r * 0.1, o.r * 0.98, o.y - o.r * 0.1, o.r * 0.72, o.r * 0.28, o.r * 0.62, SN); },
      reeds(o, s) { add('ball', o.x, 0, o.y, o.r * 1.05, 6, o.r * 0.95, SN); for (let i = 0; i < 9; i++) { const a = i * 2.4 + s, d = o.r * (0.25 + 0.6 * hash(s + i)), h = 30 + hash(s + i * 3) * 20, tx = (hash(s + i * 7) - 0.5) * 0.3, X = o.x + Math.cos(a) * d, Z = o.y + Math.sin(a) * d; add('cyl', X, h / 2, Z, 0.9, h, 0.9, '#9a8850', 0, tx, tx); add('cyl', X - Math.sin(tx) * h * 0.5, h, Z + Math.sin(tx) * h * 0.5, 2.3, 10, 2.3, '#5a3a1a', 0, tx, tx); } },
      pillar(o) { for (let i = 0; i < 7; i++) add('cyl', o.x, 6 + i * 12, o.y, o.r, 12, o.r, i % 2 ? '#ffffff' : '#d01733'); add('oct', o.x, 3, o.y, o.r * 1.25, 6, o.r * 1.25, '#5a3418'); add('oct', o.x, 87, o.y, o.r * 1.25, 6, o.r * 1.25, '#5a3418'); add('lit', o.x, 98, o.y, 13, 16, 13, '#ffe9a0', 0.785); add('cone', o.x, 111, o.y, 13, 10, 13, '#3a2410', 0.4); lamp(o.x, 98, o.y, '#ffdf90', 150, 0.8); },
      gifts(o, s) { const X = o.x + o.w / 2, Z = o.y + o.h / 2, h = 30 + hash(s) * 14; gift(X, Z, o.w - 3, o.h - 3, h, 0, s, 0); if (Math.min(o.w, o.h) > 40) gift(X + (hash(s + 3) - 0.5) * o.w * 0.25, Z + (hash(s + 4) - 0.5) * o.h * 0.2, o.w * 0.46, o.h * 0.5, 22, h, s + 1 + Math.floor(hash(s + 5) * 4), (hash(s + 6) - 0.5) * 0.7); },
      fence(o, s, f, len) {
        const n = Math.max(2, Math.round(len / 34)), u0 = len - 8; for (let j = 0; j <= n; j++) { const u = (j / n - 0.5) * u0; for (let q = 0; q < 5; q++) f.a('cyl', u, 3.5 + q * 7, 0, 4.6, 7, 4.6, q % 2 ? '#ffffff' : '#d01733'); f.a('ball', u, 38, 0, 5.6, 5, 5.6, SN); }
        const m = Math.round(len / 13); for (const y of [13, 26]) for (let j = 0; j < m; j++) f.a('box', ((j + 0.5) / m - 0.5) * u0, y, 0, u0 / m, 5.5, 4, j % 2 ? '#ffffff' : '#d01733');
      },
      hut(o) {
        const X = o.x + o.w / 2, Z = o.y + o.h / 2, w = o.w, d = o.h, f = fr(X, Z, 0); f.a('box', 0, 25, 0, w - 4, 50, d - 4, '#8a4622'); for (let y = 6; y < 50; y += 9) f.a('box', 0, y, 0, w - 2, 1.6, d - 2, '#5c2a12');
        for (const a of [-1, 1]) for (const b of [-1, 1]) f.a('box', a * (w / 2 - 3), 25, b * (d / 2 - 3), 7, 51, 7, '#5c2a12'); f.a('roof', 0, 44, 0, w * 1.16, 40, d * 1.14, '#5c2a12').a('roof', 0, 49, 0, w * 1.12, 38, d * 1.16, SN);
        f.a('box', w * 0.16, 19, d / 2 - 1, 22, 38, 4, '#3a1a08').a('ball', w * 0.16 + 7, 19, d / 2 + 2, 1.6, 1.6, 1.6, '#ffd166').a('lit', -w * 0.24, 28, d / 2 - 1, 17, 15, 4, '#ffd98a').a('box', -w * 0.24, 28, d / 2 + 0.4, 2, 16, 3, '#5c2a12').a('box', -w * 0.24, 28, d / 2 + 0.4, 18, 2, 3, '#5c2a12').a('cyl', w * 0.28, 82, -d * 0.12, 4.5, 34, 4.5, '#8a8f98').a('cyl', w * 0.28, 100, -d * 0.12, 6.5, 4, 6.5, '#5c626c');
        lamp(X - w * 0.24, 0, Z + d / 2 + 24, '#ffd08a', 80, 0.7); f.a('cyl', w / 2 - 6, 4, d / 2 + 7, 6, 8, 6, '#c8102e').a('disc', w / 2 - 6, 8.4, d / 2 + 7, 5, 1, 5, '#1c1c26');   // fishing bucket
      },
      bench(o, s, f, len, wd) {
        planks(f, 3, len, wd, 30, 6, '#c98a50'); f.a('box', 0, 12, 0, len - 10, 4, wd - 12, '#8a5a30').a('box', 0, 25, 0, len - 6, 6, wd - 8, '#8a5430'); for (const a of [-1, 1]) for (const b of [-1, 1]) f.a('box', a * (len / 2 - 6), 14, b * (wd / 2 - 6), 9, 28, 9, '#6b3f1d');
        const n = Math.max(3, Math.round(len / 34)); for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * (len - 26), v = (hash(s + i) - 0.5) * (wd - 26), r = hash(s + i * 3), c = ['#c8102e', '#2b6fd8', '#ffd166', '#1e8f4e'][Math.floor(hash(s + i * 5) * 4)];
          if (r < 0.22) f.a('box', u, 35, v, 16, 3, 3, '#8a5a30').a('box', u + 8, 36, v, 6, 6, 9, '#8f96a2'); else if (r < 0.45) f.a('box', u, 39, v, 12, 12, 12, c, 0, 0, r * 9).a('box', u + 9, 37, v + 9, 8, 8, 8, WR[(s + i) % 5], 0, 0, r * 5); else if (r < 0.62) teddy(f, u, 33, v, 0.95, '#a86a30'); else if (r < 0.8) f.a('box', u, 41, v, 22, 9, 11, c).a('box', u - 4, 48, v, 11, 7, 9, c).a('tire', u - 7, 36.5, v + 6, 4, 4, 4, '#222', Math.PI / 2).a('tire', u + 7, 36.5, v + 6, 4, 4, 4, '#222', Math.PI / 2); else gift(...f.p(u, v), 17, 15, 13, 33, s + i, 0.4); }
      },
      toys(o, s, f, len, wd) {
        for (let i = 0; i < 11; i++) { const k = 15 + hash(s + i) * 16, u = (hash(s + i * 3) - 0.5) * (len - k), v = (hash(s + i * 5) - 0.5) * (wd - k), up = i < 6 ? 0 : 20 + hash(s + i) * 6, c = ['#d01733', '#2b6fd8', '#ffc93c', '#1e9f56', '#ff7ad0', '#f4f8ff'][Math.floor(hash(s + i * 9) * 6)]; f.a('box', u, up + k * 0.42, v, k, k * 0.84, k, c, 0, 0, hash(s + i * 7) - 0.5); if (i % 2) f.a('box', u, up + k * 0.42, v, k * 0.24, k * 0.87, k * 1.03, '#ffffff', 0, 0, hash(s + i * 7) - 0.5); }
        teddy(f, len * 0.2, 28, wd * 0.12, 1.5, '#a86a30'); f.a('ball', -len * 0.24, 40, wd * 0.1, 10, 10, 10, '#d01733').a('box', -len * 0.24, 40, wd * 0.1, 20.4, 3, 4, '#ffffff');
      },
      car(o, s, f, len, wd) {
        const c = o.color, r = o.old ? '#3a3d42' : '#dfe6f0', q = hash(s) < 0.5 ? 1 : -1; f = fr(o.x + o.w / 2, o.y + o.h / 2, (o.w > o.h ? 0 : Math.PI / 2) + (q < 0 ? Math.PI : 0));
        f.a('rbox', 0, 16, 0, len - 2, 17, wd - 3, c).a('box', 0, 9, 0, len - 6, 7, wd - 6, '#17181d').a('rbox', -len * 0.05, 32, 0, len * 0.56, 17, wd - 9, '#1b2836').a('rbox', -len * 0.05, 39, 0, len * 0.42, 5, wd - 8, c); for (const u of [-0.31, -0.05, 0.2]) f.a('box', u * len, 31, 0, 3, 15, wd - 7.4, c, 0, u < -0.2 ? -0.42 : u > 0.1 ? 0.42 : 0);
        for (const a of [-0.3, 0.3]) for (const b of [-1, 1]) f.a('cyl', a * len, 8, b * (wd / 2 - 3.5), 8, 6, 8, '#101014', Math.PI / 2).a('cyl', a * len, 8, b * (wd / 2 - 0.8), 4, 2, 4, o.old ? '#5a4a3a' : '#c0c6d0', Math.PI / 2);
        for (const b of [-1, 1]) f.a(o.old ? 'box' : 'lit', len / 2 - 1.4, 18, b * (wd / 2 - 8), 3, 5, 9, o.old ? '#8a8f96' : '#fff0c0').a(o.old ? 'box' : 'lit', -len / 2 + 1.4, 18, b * (wd / 2 - 8), 3, 5, 9, '#c8102e'); f.a('box', len / 2 - 1, 11, 0, 4, 5, wd - 5, r).a('box', -len / 2 + 1, 11, 0, 4, 5, wd - 5, r);
        if (o.old) f.a('box', len * 0.3, 25, wd * 0.1, 14, 1.4, 12, '#8a4a22').a('box', -len * 0.36, 25, -wd * 0.2, 10, 1.4, 9, '#8a4a22'); else if (!st.indoor) f.a('ball', -len * 0.05, 41, 0, len * 0.21, 4, wd * 0.4, SN).a('ball', len * 0.36, 24, 0, len * 0.1, 3, wd * 0.36, SN).a('ball', -len * 0.42, 24, 0, len * 0.06, 3, wd * 0.36, SN);
        env.cars = env.cars || []; env.cars.push(o);
      },
      snowbank(o, s, f, len, wd) { f.a('rbox', 0, 9, 0, len - 8, 20, wd - 6, '#dfe8f3'); const n = Math.max(3, Math.round(len / 26)); for (let i = 0; i < n; i++) f.a('ball', ((i + 0.5) / n - 0.5) * (len - 16), 15 + hash(s + i) * 6, (hash(s + i * 3) - 0.5) * 7, 19, 14 + hash(s + i) * 8, wd * 0.46, SN); for (let i = 0; i < 4; i++) f.a('ball', (hash(s + i * 5) - 0.5) * len * 0.9, 3, wd / 2 - 4, 5, 3.4, 4, '#a9afb8'); },
      cartcorral(o, s, f, len, wd) {
        for (const b of [-1, 1]) { for (const y of [14, 30]) f.a('box', 0, y, b * (wd / 2 - 2), len, 3, 3, '#b8c0c8'); for (let i = 0; i <= 3; i++) f.a('box', (i / 3 - 0.5) * (len - 4), 16, b * (wd / 2 - 2), 4, 32, 4, '#9aa4ae'); } f.a('box', -len / 2 + 2, 48, 0, 4, 20, wd, '#c8102e').a('box', -len / 2 + 4.4, 48, 0, 1, 6, wd * 0.7, '#ffffff').a('box', -len / 2 + 2, 20, 0, 4, 40, 4, '#9aa4ae');
        for (let i = 0; i < 5; i++) { const u = -len * 0.34 + i * 13; f.a('box', u, 13, 0, 20, 2, wd - 12, '#8f99a4').a('box', u + 9, 21, 0, 2, 16, wd - 12, '#aeb8c2').a('box', u, 21, wd / 2 - 7, 20, 14, 1.4, '#aeb8c2').a('box', u, 21, -wd / 2 + 7, 20, 14, 1.4, '#aeb8c2').a('box', u - 11, 29, 0, 3, 3, wd - 11, '#c8102e'); }
      },
      picnic(o, s, f, len, wd) { planks(f, 4, len - 4, wd * 0.56, 29, 4, WD); for (const b of [-1, 1]) f.a('box', 0, 16, b * (wd / 2 - 5), len - 4, 4, 9, '#a86c3a'); for (const a of [-1, 1]) f.a('box', a * len * 0.33, 15, 0, 5, 4, wd - 4, WD2).a('box', a * len * 0.33, 14, wd * 0.2, 5, 30, 5, WD2, -0.35).a('box', a * len * 0.33, 14, -wd * 0.2, 5, 30, 5, WD2, 0.35); f.a('ball', -len * 0.16, 31, 0, len * 0.24, 3, wd * 0.24, SN).a('ball', len * 0.2, 18, wd / 2 - 5, len * 0.16, 2, 4.4, SN); },
      pbench(o, s, f, len, wd) { planks(f, 3, len - 2, wd - 6, 17, 3, WD); for (let i = 0; i < 2; i++) f.a('box', 0, 25 + i * 8, -wd / 2 + 3, len - 2, 6, 3, WD); for (const a of [-1, 1]) f.a('box', a * len * 0.4, 9, 0, 5, 18, wd - 6, '#2c3038').a('box', a * len * 0.4, 24, -wd / 2 + 2, 5, 28, 3, '#2c3038'); f.a('ball', -len * 0.15, 19, 1, len * 0.22, 2.4, wd * 0.3, SN); },
      gazebo(o, s) {
        const R = o.r; add('oct', o.x, 4, o.y, R, 8, R, '#e8e2d6', 0.39); add('oct', o.x, 9, o.y, R * 0.93, 3, R * 0.93, '#b99a74', 0.39); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, X = o.x + Math.cos(a) * R * 0.88, Z = o.y + Math.sin(a) * R * 0.88, a2 = a + 0.3927; add('cyl', X, 45, Z, 3.4, 74, 3.4, '#f6f2ea'); if (i !== 2) { add('box', o.x + Math.cos(a2) * R * 0.82, 26, o.y + Math.sin(a2) * R * 0.82, 3, 4, R * 0.68, '#f6f2ea', -a2); add('box', o.x + Math.cos(a2) * R * 0.82, 14, o.y + Math.sin(a2) * R * 0.82, 3, 4, R * 0.68, '#f6f2ea', -a2); } bulb(o.x + Math.cos(a2) * R * 0.98, 80, o.y + Math.sin(a2) * R * 0.98, 3, i, i); }
        add('cone', o.x, 102, o.y, R * 1.14, 44, R * 1.14, '#b03a2e', 0.39); add('cone', o.x, 110, o.y, R * 0.76, 30, R * 0.76, SN, 0.39); add('ball', o.x, 127, o.y, 5, 6, 5, '#ffd166'); lamp(o.x, 40, o.y, '#ffd08a', R * 2, 0.7);
      },
      slide(o, s, f, len, wd) { const e = hash(s) < 0.5 ? 1 : -1; f = fr(o.x + o.w / 2, o.y + o.h / 2, (o.w > o.h ? 0 : Math.PI / 2) + (e < 0 ? Math.PI : 0)); f.a('box', -len / 2 + 14, 46, 0, 28, 4, wd - 2, '#c8102e'); for (const a of [2, 26]) for (const b of [-1, 1]) f.a('cyl', -len / 2 + a, 34, b * (wd / 2 - 3), 2.2, 68, 2.2, '#2b6fd8'); f.a('roof', -len / 2 + 14, 66, 0, 34, 20, wd + 6, '#ffc93c').a('roof', -len / 2 + 14, 70, 0, 30, 18, wd + 7, SN); for (let i = 1; i < 5; i++) f.a('box', -len / 2, i * 9, 0, 3, 3, wd - 8, '#c0c6d0'); const l = Math.hypot(len - 30, 42), r = Math.atan2(42, len - 30); f.a('box', 13, 26, 0, l, 3, wd - 8, '#ffc93c', 0, -r).a('box', 13, 30, wd / 2 - 3, l, 8, 3, '#2b6fd8', 0, -r).a('box', 13, 30, -wd / 2 + 3, l, 8, 3, '#2b6fd8', 0, -r).a('box', len / 2 - 6, 5, 0, 14, 3, wd - 8, '#ffc93c'); },
      swing(o, s, f, len) { for (const a of [-1, 1]) f.a('box', a * (len / 2 - 5), 32, 9, 5, 68, 5, '#c8102e', -0.27).a('box', a * (len / 2 - 5), 32, -9, 5, 68, 5, '#c8102e', 0.27); f.a('cyl', 0, 65, 0, 3, len - 4, 3, '#8a929a', 0, Math.PI / 2).a('box', 0, 68.6, 0, len * 0.6, 2, 5, SN); for (let i = 1; i < 4; i++) { const u = (i / 4 - 0.5) * len; f.a('box', u, 18, 0, 17, 3, 9, '#1f2026').a('box', u - 8, 41, 0, 1.2, 47, 1.2, '#aab2bc').a('box', u + 8, 41, 0, 1.2, 47, 1.2, '#aab2bc'); } },
      climber(o, s, f) { const w = o.w, d = o.h, n = 3; f = fr(o.x + w / 2, o.y + d / 2, 0); for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const ed = i === 0 || j === 0 || i === n || j === n; f.a('cyl', (i / n - 0.5) * (w - 6), ed ? 24 : 34, (j / n - 0.5) * (d - 6), 2.2, ed ? 48 : 68, 2.2, ed ? '#1e9f56' : '#ffc93c'); } for (const y of [18, 46]) for (let i = 0; i <= n; i++) f.a('box', 0, y, (i / n - 0.5) * (d - 6), w - 4, 3.4, 3.4, '#1e8f4e').a('box', (i / n - 0.5) * (w - 6), y, 0, 3.4, 3.4, d - 4, '#1e8f4e'); const k = (w - 6) / n, k2 = (d - 6) / n; f.a('box', 0, 67, 0, k + 4, 3.4, k2 + 4, '#c8102e').a('box', 0, 69.6, 0, k, 2.4, k2, SN); },
      crate(o, s, f, len, wd) {
        const two = o.w > 100, n = two ? 2 : 1, w = o.w / n; const one = (X, Z, w2, d2, y, h, ry) => { const q = fr(X, Z, ry); q.a('box', 0, y + h / 2, 0, w2 - 3, h - 2, d2 - 3, '#a87444'); for (const a of [-1, 1]) { for (const b of [-1, 1]) q.a('box', a * (w2 / 2 - 3), y + h / 2, b * (d2 / 2 - 3), 7, h, 7, '#7a4f26'); q.a('box', 0, y + (a > 0 ? h - 3 : 3), 0, w2 - 0.6, 6, d2 - 0.6, '#8a5a30').a('box', 0, y + h / 2, a * (d2 / 2 - 1), Math.hypot(w2, h) - 14, 5, 2.4, '#7a4f26', 0, Math.atan2(h - 8, w2 - 8)); } q.a('box', 0, y + h, 0, w2 - 16, 2, d2 - 16, '#b98450'); };
        for (let i = 0; i < n; i++) one(o.x + w * (i + 0.5), o.y + o.h / 2, w, o.h, 0, 42, 0); if (hash(s) < 0.45) one(o.x + w * (hash(s + 1) < 0.5 ? 0.5 : n - 0.5), o.y + o.h / 2, w * 0.72, o.h * 0.72, 42, 32, (hash(s + 2) - 0.5) * 0.5);
      },
      tires(o, s) { const n = 4; for (let i = 0; i < n; i++) add('tire', o.x + (hash(s + i) - 0.5) * 5, 5 + i * 11, o.y + (hash(s + i * 3) - 0.5) * 5, o.r, o.r * 0.62, o.r, i % 2 ? '#24252b' : '#1a1b20'); add('disc', o.x, 34, o.y, o.r * 0.5, 1, o.r * 0.5, '#0a0a0c'); },
      barrier(o, s, f, len, wd) { f.a('box', 0, 6, 0, len, 12, wd, '#b9bab4').a('box', 0, 22, 0, len - 1, 24, wd * 0.5, '#cfd0ca').a('box', 0, 13, 0, len - 0.5, 6, wd * 0.74, '#c4c5bf'); const n = Math.round(len / 24); for (let i = 0; i < n; i++) f.a('box', ((i + 0.5) / n - 0.5) * len, 24, 0, 11, 9, wd * 0.54, i % 2 ? '#f4f4f0' : '#ff8a3c'); },
      bleacher(o, s, f, len, wd) { const n = 5, e = o.y > A.height / 2 && o.w > o.h ? -1 : 1; for (let i = 0; i < n; i++) { const h = 12 + (n - 1 - i) * 13, v = e * ((i + 0.5) / n - 0.5) * wd; f.a('box', 0, h / 2, v, len, h, wd / n, '#4d5862').a('box', 0, h + 1.5, v, len + 2, 3.4, wd / n - 3, i % 2 ? '#c98a50' : '#d89c60'); } for (const a of [-1, 1]) f.a('box', a * (len / 2 - 2), 40, -e * wd / 2, 4, 80, 4, '#c8102e'); f.a('box', 0, 78, -e * wd / 2, len, 4, 3, '#c8102e'); },
      mat(o, s, f, len, wd) { const c = ['#2b5fa8', '#c8102e', '#2b5fa8'], n = 1 + Math.floor(hash(s) * 3); for (let i = 0; i < n; i++) f.a('rbox', (hash(s + i) - 0.5) * 5, 8 + i * 15, (hash(s + i * 3) - 0.5) * 5, len - 4, 15, wd - 4, c[(s + i) % 3]).a('box', (hash(s + i) - 0.5) * 5, 8 + i * 15, 0, 2, 13, wd - 1, '#e8eef5'); },
      ballcart(o, s, f, len, wd) { f.a('box', 0, 8, 0, len, 3, wd, '#6a7480'); for (const a of [-1, 1]) for (const b of [-1, 1]) f.a('box', a * (len / 2 - 2), 24, b * (wd / 2 - 2), 3, 36, 3, '#8f99a4').a('ball', a * (len / 2 - 4), 4, b * (wd / 2 - 4), 4, 4, 3, '#17181d'); for (const y of [24, 42]) for (const b of [-1, 1]) f.a('box', 0, y, b * (wd / 2 - 2), len, 2.4, 2.4, '#8f99a4').a('box', b * (len / 2 - 2), y, 0, 2.4, 2.4, wd, '#8f99a4'); for (let i = 0; i < 9; i++) f.a('ball', (i % 3 - 1) * 13, 17 + Math.floor(i / 6) * 16 + (i % 2) * 2, (Math.floor(i / 3) % 2 - 0.5) * 14, 7.6, 7.6, 7.6, ['#ff8a3c', '#e23b3b', '#f4f8ff', '#ffc93c'][(i + s) % 4]); },
      planter(o, s, f, len, wd) { f.a('box', 0, 11, 0, len, 22, wd, '#8f897c').a('box', 0, 22, 0, len + 3, 5, wd + 3, '#a8a294').a('box', 0, 24, 0, len - 12, 3, wd - 12, '#3a2a1c'); const n = Math.max(2, Math.round(len / 28)); for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * (len - 20), k = 12 + hash(s + i) * 5; f.a('ball', u, 30, 0, k, k * 0.95, wd * 0.34, '#1d5a34').a('ball', u, 37, 0, k * 0.8, k * 0.5, wd * 0.26, SN); } },
      statue(o) {
        const R = o.r, b = '#4f7a6a'; add('oct', o.x, 5, o.y, R, 10, R, '#7d8690', 0.39); add('oct', o.x, 14, o.y, R * 0.78, 10, R * 0.78, '#929ba5', 0.39); add('box', o.x, 34, o.y, R * 0.8, 34, R * 0.8, '#7d8690'); add('box', o.x, 52, o.y, R * 0.95, 4, R * 0.95, '#929ba5'); add('box', o.x, 34, o.y + R * 0.41, R * 0.5, 14, 1.4, '#ffd166');
        const y = 54; add('cyl', o.x - 5, y + 12, o.y, 4, 24, 4, b); add('cyl', o.x + 5, y + 12, o.y, 4, 24, 4, b); add('ball', o.x, y + 32, o.y, 10, 14, 8, b); add('ball', o.x, y + 53, o.y, 8, 8.4, 8, b); add('cyl', o.x + 14, y + 47, o.y, 3, 26, 3, b, 0, 0, -0.5); add('box', o.x + 22, y + 60, o.y, 22, 6, 5, b, 0, 0, 0.6); add('cyl', o.x - 11, y + 30, o.y, 3, 22, 3, b, 0, 0, -0.3); add('ball', o.x, y + 60, o.y, 7, 3, 7, SN); add('ball', o.x, 55, o.y, R * 0.44, 3, R * 0.44, SN);   // a human with a raised blaster
      },
      cpillar(o) { const X = o.x + o.w / 2, Z = o.y + o.h / 2; add('box', X, 52, Z, o.w, 104, o.h, '#9a9ea4'); for (let i = 0; i < 4; i++) add('box', X, 8 + i * 8, Z, o.w + 1.6, 8, o.h + 1.6, i % 2 ? '#1a1a1c' : '#e8b70a'); add('box', X, 105, Z, o.w + 8, 6, o.h + 8, '#7d8187'); },
      default(o, s, f, len, wd) { if (o.shape === 'circle') OB.rock(o, s); else f.a('box', 0, 18, 0, len, 36, wd, '#66758f'); },
    };
    const OLDCAR = OB.car;
    if (!X9) Object.assign(OB, {
      tree(o, s) { const k = o.r, ry = hash(s + 1) * 6; if (o.pine) add('pine2', o.x, 0, o.y, k, k * (1.05 + hash(s) * 0.35), k, '#ffffff', ry); else if (o.cane) add('bare', o.x, 0, o.y, k * 1.15, k * (1 + hash(s) * 0.3), k * 1.15, '#ffffff', ry); else add('leafy', o.x, 0, o.y, k * 1.12, k * (1.1 + hash(s) * 0.25), k * 1.12, hash(s + 9) < 0.25 ? '#ffc070' : '#ffffff', ry); },
      snowman(o, s) { add('scarecrow', o.x, 0, o.y, o.r, o.r, o.r, '#ffffff', -Math.PI / 2 + (hash(s) - 0.5) * 1.4); },
      pillar(o) { add('oct', o.x, 48, o.y, o.r * 0.9, 96, o.r * 0.9, '#8c959f', 0.39); for (let i = 0; i < 4; i++) add('oct', o.x, 8 + i * 8, o.y, o.r * 0.96, 8, o.r * 0.96, i % 2 ? '#1a1a1c' : '#e8b70a', 0.39); add('box', o.x, 3, o.y, o.r * 2.3, 6, o.r * 2.3, '#5a626c'); add('box', o.x, 98, o.y, o.r * 2.3, 6, o.r * 2.3, '#5a626c'); add('lit', o.x, 108, o.y, 26, 5, 10, '#f4f8ff'); lamp(o.x, 98, o.y, '#dfeaff', 150, 0.7); },
      fence(o, s, f, len) { const n = Math.round(len / 13), u0 = len - 4; for (const y of [11, 27]) f.a('box', 0, y, 0, len, 5, 3, '#8a6236'); for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * u0, h = 36 + hash(s + i) * 3; f.a('box', u, h / 2, 2.4, u0 / n - 2.4, h, 2.4, i % 4 === 2 ? '#a57a48' : '#b98c58').a('box', u, h, 2.4, (u0 / n - 2.4) * 0.7, 6, 2.3, '#b98c58', 0, Math.PI / 4); } },
      toys(o, s, f, len, wd) {                             // bins of loose darts
        f.a('box', 0, 4, 0, len, 8, wd, '#24497a'); for (const b of [-1, 1]) f.a('box', 0, 17, b * (wd / 2 - 2), len, 34, 4, '#2f5f9a').a('box', b * (len / 2 - 2), 17, 0, 4, 34, wd, '#2f5f9a'); f.a('box', 0, 24, 0, len - 6, 6, wd - 6, '#7a4a20');
        const n = Math.min(60, Math.round(len * wd / 80)); for (let i = 0; i < n; i++) { const u = (hash(s + i * 3) - 0.5) * (len - 18), v = (hash(s + i * 5) - 0.5) * (wd - 18), a = hash(s + i * 7) * 6; f.a('box', u, 28 + hash(s + i) * 6, v, 13, 4.4, 4.4, ['#ff7a1a', '#2b8fe0', '#d62828', '#3fae5a'][i % 4], 0, (hash(s + i * 11) - 0.5) * 0.8, a); }
      },
      snowbank(o, s, f, len, wd) { const n = Math.max(3, Math.round(len / 24)); for (let i = 0; i < n; i++) f.a('rock', ((i + 0.5) / n - 0.5) * (len - 14), 8 + hash(s + i) * 5, (hash(s + i * 3) - 0.5) * 7, 19, 16 + hash(s + i) * 9, wd * 0.52, i % 2 ? '#6e5030' : '#7d5c36', 0, 0, hash(s + i) * 6); f.a('ball', 0, 0, 0, len * 0.52, 9, wd * 0.6, '#5e4326'); },
    });
    const NEW = World3DProps({ add, fr, lamp, hash, live, X9, env }); Object.assign(OB, NEW, {
      lakeA: X9 ? NEW.icehut : NEW.mudtruck, lakeB: X9 ? NEW.rowboat : NEW.haybales, press: X9 ? OB.bench : NEW.dartpress, gazebo: NEW.bandstand, cartcorral: NEW.cartreturn,
      car(o, s, f, len, wd) { if (o.old) { OLDCAR(o, s, f, len, wd); return; } NEW.car2(o, s, f, len, wd); if (!st.indoor) add('ball', o.x + o.w / 2, 40, o.y + o.h / 2, o.w * 0.24, 3.4, o.h * 0.24, SN); (env.cars = env.cars || []).push(o); },
    });
    const crawl = st.crawl ? st.crawl({ add, fr, lamp, hash, X9, SN }) : null; if (crawl) Object.assign(OB, crawl.kinds);      // the endless crawl: walls, roofs and gates (crawl/view.js)
    OB.building = () => {}; if (st.id === 'campus') CampusWorld.windows(add, fr, hash);
    for (const o of g.obstacles) {
      const s = Math.floor(o.x * 7 + o.y * 13), rect = o.shape !== 'circle', h = !rect || o.w >= o.h, f = rect ? fr(o.x + o.w / 2, o.y + o.h / 2, h ? 0 : Math.PI / 2) : null;
      (OB[o.kind] || OB.default)(o, s, f, rect ? Math.max(o.w, o.h) : 0, rect ? Math.min(o.w, o.h) : 0);
    }
    const DC = {
      mound(d) { add('ball', d.x, 0, d.y, 26 * d.s, 7 * d.s, 17 * d.s, st.ground.kind === 'snow' ? st.ground.light : '#dfe8f3', d.a); },
      bush(d) { for (let j = 0; j < 3; j++) add('ball', d.x + (j - 1) * 8 * d.s, 5 * d.s, d.y + (j % 2) * 5, 9 * d.s, 8 * d.s, 9 * d.s, j === 1 ? '#14805c' : '#0c6a4b'); add('ball', d.x, 11 * d.s, d.y, 10 * d.s, 3.6 * d.s, 8 * d.s, SN); },
      stake(d) { for (let q = 0; q < 5; q++) add('cyl', d.x, 2.5 + q * 5, d.y, 2.2, 5, 2.2, q % 2 ? '#d01733' : '#ffffff'); add('cyl', d.x + 3.6, 26, d.y, 2.2, 8, 2.2, '#d01733', 0, 0, 1.2); add('cyl', d.x + 7.5, 23.5, d.y, 2.2, 5, 2.2, '#ffffff'); },
      crack(d) { let x = d.x, z = d.y; for (let i = 0; i < 5; i++) { const nx = x + Math.cos(d.a + i) * 11 * d.s, nz = z + Math.sin(d.a + i * 1.7) * 9 * d.s; add('box', (x + nx) / 2, 0.9, (z + nz) / 2, Math.hypot(nx - x, nz - z), 0.4, 1.6, '#f2faff', -Math.atan2(nz - z, nx - x)); x = nx; z = nz; } },
      scuff(d) { add('disc', d.x, 0.5, d.y, 15 * d.s, 1, 1.6 * d.s, '#8a6236', d.a); },
      sawdust(d) { add('disc', d.x, 0.5, d.y, 16 * d.s, 1, 8 * d.s, '#c99a62', d.a); }, slush(d) { add('ball', d.x, 0, d.y, 18 * d.s, 1.8, 9 * d.s, '#aeb9c6', d.a); }, oil(d) { add('disc', d.x, 0.5, d.y, 14 * d.s, 1, 9 * d.s, '#1c1c26', d.a); add('disc', d.x - 2, 0.7, d.y, 6 * d.s, 1, 3.4 * d.s, '#4a3a6a', d.a); },
      bolt(d) { add('oct', d.x, 1.6, d.y, 3.4 * d.s, 3, 3.4 * d.s, '#9aa0a8', d.a); }, block(d) { add('box', d.x, 5, d.y, 10, 10, 10, ['#c8102e', '#2b6fd8', '#ffd166', '#1e8f4e'][Math.floor(d.a) % 4], d.a); },
      cart(d) { const f = fr(d.x, d.y, -d.a); f.a('box', 0, 10, 0, 20, 2, 13, '#8f99a4').a('box', 0, 17, 6.5, 22, 12, 1.2, '#b4bec8').a('box', 0, 17, -6.5, 22, 12, 1.2, '#b4bec8').a('box', 11, 17, 0, 1.2, 12, 13, '#b4bec8').a('box', -12, 24, 0, 3, 3, 14, '#c8102e'); for (const a of [-1, 1]) for (const b of [-1, 1]) f.a('ball', a * 8, 2.5, b * 5, 2.5, 2.5, 1.6, '#17181d').a('box', a * 8, 6, b * 5, 1.4, 8, 1.4, '#8f99a4'); },
      mushroom(d) { add('cyl', d.x, 3.4 * d.s, d.y, 2 * d.s, 7 * d.s, 2 * d.s, '#efe6d0'); add('ball', d.x, 7.4 * d.s, d.y, 6.4 * d.s, 4.6 * d.s, 6.4 * d.s, '#d01733'); for (let i = 0; i < 3; i++) add('ball', d.x + Math.cos(i * 2.1) * 3.4 * d.s, 10.6 * d.s, d.y + Math.sin(i * 2.1) * 3.4 * d.s, 1.3 * d.s, 1 * d.s, 1.3 * d.s, '#ffffff'); },
      rock(d) { add('rock', d.x, 3 * d.s, d.y, 9 * d.s, 7 * d.s, 7 * d.s, '#7d8aa0', d.a); add('ball', d.x, 8 * d.s, d.y, 6.5 * d.s, 2.6 * d.s, 5 * d.s, SN, d.a); },
    };
    if (!X9) Object.assign(DC, {
      mound() {}, sawdust() {}, oil() {}, scuff() {},
      stake(d) { add('cyl', d.x, 13, d.y, 0.9, 26, 0.9, '#c9d0d8'); add('box', d.x + 7, 22, d.y, 13, 8, 0.8, '#ff7a1a'); },
      slush() {},
      crack(d) { add('disc', d.x, 0.9, d.y, 26 * d.s, 1, 4 * d.s, '#3a2512', d.a); },
      block(d) { add('box', d.x, 2.4, d.y, 14, 4.6, 4.6, ['#ff7a1a', '#2b8fe0', '#d62828'][Math.floor(d.a) % 3], d.a); },
    });
    for (const d of g.decor) (DC[d.kind] || DC.rock)(d);

    // ---- the edge of the map and beyond ----
    const Wd = A.width, Ht = A.height, X0 = Wd / 2, Z0 = Ht / 2;
    const candyEdge = () => {
      if (!X9) {                                          // normal theme: a wooden rail fence
        const post = (x, z) => add('box', x, 19, z, 7, 38, 7, '#7a5528'), seg = 160;
        for (let x = 0; x <= Wd; x += 80) { post(x, -10); post(x, Ht + 10); } for (let y = 80; y < Ht; y += 80) { post(-10, y); post(Wd + 10, y); }
        for (const y of [13, 28]) { for (let x = 0; x < Wd; x += seg) for (const z of [-10, Ht + 10]) add('box', Math.min(x + seg / 2, Wd), y, z, seg, 6, 3, '#a57a48'); for (let z = 0; z < Ht; z += seg) for (const x of [-10, Wd + 10]) add('box', x, y, Math.min(z + seg / 2, Ht), 3, 6, seg, '#a57a48'); }
        return;
      }
      const per = []; for (let x = 0; x <= Wd; x += 80) per.push([x, -10], [x, Ht + 10]); for (let y = 80; y < Ht; y += 80) per.push([-10, y], [Wd + 10, y]);
      for (const [x, z] of per) { for (let q = 0; q < 4; q++) add('cyl', x, 4 + q * 8, z, 4, 8, 4, q % 2 ? '#ffffff' : '#d01733'); add('ball', x, 34, z, 5, 4.5, 5, SN); }
      const seg = 160; for (const y of [12, 25]) { for (let x = 0; x < Wd; x += seg) for (const z of [-10, Ht + 10]) add('box', Math.min(x + seg / 2, Wd), y, z, seg, 4, 3, '#eef3fb'); for (let z = 0; z < Ht; z += seg) for (const x of [-10, Wd + 10]) add('box', x, y, Math.min(z + seg / 2, Ht), 3, 4, seg, '#eef3fb'); }
      for (let i = 0; i < Wd / 40; i++) for (const z of [-10, Ht + 10]) bulb(i * 40 + 20, 31 - (i % 2) * 3, z, 2.6, i, i * 1.3); for (let i = 0; i < Ht / 40; i++) for (const x of [-10, Wd + 10]) bulb(x, 31 - (i % 2) * 3, i * 40 + 20, 2.6, i, i * 1.3);
    };
    // V28: grass, flowers and litter between things (looks only: you walk straight through)
    if (!st.indoor) {
      const G = st.ground, soft = G.kind !== 'asphalt', n = X9 ? 380 : soft ? 2100 : 260, tones = X9 ? ['#b9a878', '#a8966a'] : [G.light, G.base, '#6f8a45', '#8a9a50', G.light];
      for (let i = 0; i < n; i++) { const cx = hash(i * 0.37 + 2) * A.width, cz = hash(i * 0.71 + 5) * A.height, m = soft ? 1 + Math.floor(hash(i + 0.3) * 3) : 1; for (let j = 0; j < m; j++) { const x = cx + (hash(i + j * 9.1) - 0.5) * 34, z = cz + (hash(i + j * 5.3) - 0.5) * 26; if ((g.zones || []).some((q) => inZone(q, x, z))) continue; if (st.id === 'campus' && CampusWorld.wayD(x, z) < 12) continue; const k = (soft ? 10 : 7) + hash(i + j * 2.2) * 9; add('tuft', x, 0, z, k, k, k, tones[(i + j) % tones.length], hash(i + j) * 6); } }
      if (!X9 && soft) for (let i = 0; i < 420; i++) { const c = Math.floor(i / 7), x = hash(c * 1.9 + 4) * A.width + (hash(i) - 0.5) * 90, z = hash(c * 2.7 + 8) * A.height + (hash(i + 0.5) - 0.5) * 70; if ((g.zones || []).some((q) => inZone(q, x, z))) continue; if (st.id === 'campus' && CampusWorld.wayD(x, z) < 14) continue; const k = 9 + hash(i * 3) * 5; add('flower', x, 0, z, k, k, k, ['#ffffff', '#ffd2ec', '#ffe27a', '#c9b8ff'][c % 4], i); }
    } else for (let i = 0; i < 150; i++) add('box', hash(i + 0.2) * A.width, 0.7, hash(i + 0.6) * A.height, 5 + hash(i) * 8, 0.5, 4 + hash(i * 3) * 5, ['#d8d2c2', '#b89a6a', '#8a9098', '#c8c0a8'][i % 4], i);
    const house = (x, z, w, d, h, c, ry) => {
      live('smoke', x + (w * 0.28) * Math.cos(ry), h * 1.45 + 36, z - (w * 0.28) * Math.sin(ry) - d * 0.1, 1.5);
      const f = fr(x, z, ry); f.a('box', 0, h / 2, 0, w, h, d, c).a('roof', 0, h, 0, w * 1.12, h * 0.72, d * 1.16, X9 ? '#eef4ff' : '#5c3a3a').a('roof', 0, h - 6, 0, w * 1.16, h * 0.7, d * 1.12, '#4a2c30').a('box', w * 0.28, h * 1.45, -d * 0.1, 26, 60, 26, '#6b3a34').a('box', w * 0.28, h * 1.45 + 32, -d * 0.1, 32, 6, 32, SN);
      for (const u of [-0.32, 0.32]) f.a('lit', u * w, h * 0.5, d / 2 + 1, 40, 44, 3, '#ffc766').a('box', u * w, h * 0.5, d / 2 + 1, 4, 46, 6, WHT).a('box', u * w, h * 0.5, d / 2 + 1, 44, 4, 6, WHT); f.a('box', 0, h * 0.32, d / 2 + 1, 38, h * 0.64, 4, '#7a2230'); { const [a, b] = f.p(0, d / 2 + 50); lamp(a, 2, b, '#ffc766', 150, 0.35); }
      for (let j = 0; j < 12; j++) { const [a, b] = f.p((j / 11 - 0.5) * w * 1.08, d * 0.58); bulb(a, h - 4, b, 4, j, j); }
    };
    const tower = (x, z, w, d, h, c, lit) => { add('box', x, h / 2, z, w, h, d, c); add('box', x, h + 3, z, w + 8, 8, d + 8, SN); const nx = Math.max(2, Math.floor(w / 46)), ny = Math.max(2, Math.floor(h / 52)), side = z < Z0 ? 1 : -1; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const on = hash(x + i * 13 + j * 7) < lit; add(on ? 'lit' : 'box', x + ((i + 0.5) / nx - 0.5) * w, 34 + j * 52, z + side * (d / 2 + 1), 20, 28, 3, on ? (hash(i + j * 5 + x) < 0.8 ? '#ffd78a' : '#bfe0ff') : '#26303f'); } };
    const woods = (n, kind, mn, mx, skip) => { for (let i = 0; i < n; i++) { const side = i % 4, u = hash(i * 3.1), v = mn + hash(i * 5.7) * (mx - mn), x = side < 2 ? -500 + u * (Wd + 1000) : side === 2 ? -v : Wd + v, z = side === 0 ? -v : side === 1 ? Ht + v : -300 + u * (Ht + 600), k = 24 + hash(i * 7.3) * 22; if (skip && skip(x, z)) continue; let q = kind === 'mix' && i % 3 === 0 ? 'cane' : kind === 'tree' ? 'tree' : 'pine'; if (!X9) q = q === 'cane' ? 'bare' : i % 5 < 2 ? 'pine2' : 'leafy'; add(q, x, 0, z, k, k * (1.1 + hash(i) * 0.5), k, q === 'cane' ? '#c8ccd8' : '#9fb2d0', u * 6); } };
    const lampPost = (x, z) => { add('cyl', x, 70, z, 3, 140, 3, '#3a4250'); add('box', x, 140, z + 10, 6, 4, 30, '#3a4250'); add('lit', x, 137, z + 20, 12, 3, 12, '#fff0c8'); lamp(x, 2, z + 26, '#ffe2a8', 170, 0.5); };
    const houses = () => { house(520, -230, 300, 190, 130, '#7c5a50', 0); house(1330, -260, 340, 200, 140, '#56708c', 0.05); house(2150, -240, 300, 190, 125, '#6f7f5c', -0.04); house(2870, -250, 320, 200, 135, '#8c6a4a', 0); house(-260, 640, 300, 190, 130, '#6a5a80', Math.PI / 2); house(-250, 1450, 300, 190, 130, '#7c5a50', Math.PI / 2); house(Wd + 250, 560, 300, 190, 130, '#56708c', -Math.PI / 2); house(Wd + 260, 1400, 320, 190, 135, '#6f7f5c', -Math.PI / 2); };
    const near = (x, z) => (z < 0 && z > -400) || ((x < 0 || x > Wd) && z > 0 && z < Ht && [640, 1450, 560, 1400].some((q) => Math.abs(z - q) < 220) && (x > -440 && x < Wd + 440));
    if (crawl) crawl.edge();
    else if (th.edge === 'walls') {
      const h = 190, c = sid === st.id ? th.wall : '#75706a', t = sid === st.id ? th.trim : '#ff7a1a', seg = 200, lk = '#ffffff';
      const wall = (x, z, ry, len, H2) => { const f = fr(x, z, ry), n = Math.ceil(len / seg); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * len - len / 2, w = len / n; f.a('box', u, H2 / 2, -12, w + 1, H2, 24, i % 2 ? c : c).a('box', u, 8, 1, w + 1, 16, 4, '#3a2a20').a('box', u, H2 - 5, 1, w + 1, 10, 5, t); if (H2 < 60) continue; f.a('box', u - w / 2, H2 / 2, 1, 12, H2, 8, sid === 'shop' ? '#5a3418' : '#4d555d');
        if (sid === 'shop') { f.a(i % 2 ? 'lit' : 'box', u, 105, 1, 74, 66, 3, i % 2 ? '#2a4a86' : '#7a4a28').a('box', u, 105, 2, 78, 5, 5, '#5a3418').a('box', u, 105, 2, 5, 70, 5, '#5a3418').a('box', u, 139, 2, 86, 6, 8, SN); for (let j = 0; j < 7; j++) { const uu = (j / 6 - 0.5) * w, [a, b] = f.p(u + uu, 6); bulb(a, 170 - Math.sin((j / 6) * Math.PI) * 18, b, 4.4, j + i, j + i); if (j < 6) f.a('ball', u + uu + w / 12, 172 - Math.sin(((j + 0.5) / 6) * Math.PI) * 18, 4, w / 11, 6, 5, '#14805a'); } if (i % 2 === 0) { f.a('box', u, 62, 9, 110, 6, 22, '#6b3f1d'); for (let j = 0; j < 4; j++) f.a('box', u + (j - 1.5) * 26, 74, 9, 18, 18, 16, WR[(i + j) % 5]); } }
        else if (sid === 'warehouse') { for (let j = 0; j < 8; j++) f.a('box', u + ((j + 0.5) / 8 - 0.5) * w, H2 / 2, 1, 4, H2 - 28, 3, '#6d7a85'); if (i % 3 === 1) { f.a('box', u, 66, 3, 130, 130, 5, '#a9b2ba'); for (let j = 0; j < 7; j++) f.a('box', u, 14 + j * 18, 6, 130, 2.4, 2, '#7d8790'); f.a('box', u, 136, 4, 142, 10, 8, '#e8b70a'); } f.a('lit', u, 172, 3, 40, 5, 4, '#e8f4ff'); }
        else if (st.id === 'garage') { f.a('box', u, 60, 1, w, 20, 3, '#e8b70a').a('box', u, 60, 1.4, w * 0.3, 20, 3.6, '#1a1a1c'); f.a('lit', u, 160, 3, 90, 5, 5, '#f4f8ff'); if (i % 4 === 2) f.a('box', u, 112, 3, 60, 40, 3, '#2b5fa8').a('box', u - 10, 112, 5, 7, 28, 2, lk).a('box', u, 122, 5, 20, 7, 2, lk).a('box', u, 110, 5, 20, 7, 2, lk).a('box', u + 9, 116, 5, 7, 14, 2, lk); }
        else { f.a('box', u, 50, 1, w, 4, 3, '#c8102e'); if (i % 3 === 1) f.a('box', u, 118, 3, 54, 86, 3, i % 2 ? '#c8102e' : '#2b5fa8').a('star', u, 126, 6, 14, 14, 3, '#ffd166').a('box', u, 92, 5, 34, 5, 2, lk); else f.a('lit', u, 140, 2, 90, 34, 3, '#34507e').a('box', u, 140, 3, 4, 36, 4, lk); } } };
      wall(X0, 0, 0, Wd, h); wall(0, Z0, Math.PI / 2, Ht, h); wall(Wd, Z0, -Math.PI / 2, Ht, h); wall(X0, Ht, Math.PI, Wd, 16);
      if (st.id === 'gym') {                                // court lines, hoops and a scoreboard
        const ln = (x, z, w, d) => add('box', x, 0.4, z, w, 0.8, d, '#f4f4ee'); ln(X0, 150, Wd - 500, 6); ln(X0, Ht - 150, Wd - 500, 6); ln(250, Z0, 6, Ht - 300); ln(Wd - 250, Z0, 6, Ht - 300); ln(X0, Z0, 6, Ht - 300); add('ring', X0, 0.6, Z0, 170, 1, 170, '#f4f4ee'); add('disc', X0, 0.4, Z0, 60, 1, 60, '#c8102e');
        for (const q of [-1, 1]) { const x = X0 + q * (X0 - 30), f = fr(x, Z0, q < 0 ? 0 : Math.PI); add('ring', X0 + q * (X0 - 620), 0.6, Z0, 120, 1, 120, '#f4f4ee'); f.a('box', 30, 150, 0, 60, 8, 8, '#3a4250').a('box', 60, 160, 0, 5, 70, 110, '#eef2f8').a('box', 63, 150, 0, 2, 26, 40, '#c8102e').a('tire', 82, 138, 0, 20, 8, 20, '#ff6a1c'); }
        add('box', X0, 150, 8, 260, 90, 14, '#14161c'); for (const q of [-1, 1]) for (let i = 0; i < 2; i++) add('lit', X0 + q * 70 + i * 34 - 17, 145, 16, 20, 40, 3, q < 0 ? '#ff4d4d' : '#5a8cff'); add('lit', X0, 175, 16, 60, 12, 3, '#ffd166');
      }
    } else {
      candyEdge();
      if (th.edge === 'yard') { houses(); woods(170, 'pine', 90, 760, near); }
      else if (th.edge === 'lake') { woods(230, 'pine', 80, 700); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, x = X0 + Math.cos(a) * (Wd / 2 + 620); let z = Z0 + Math.sin(a) * (Ht / 2 + 560); if (x > -390 && x < Wd + 390 && z > -270 && z < Ht + 270) z = z < Z0 ? -290 : Ht + 290; add('ball', x, -20, z, 380, 90 + hash(i) * 90, 260, X9 ? '#c4d2e8' : '#55633f'); } for (let i = 0; i < 9; i++) { add('cone', i * 460 - 300, 230, -1150 - hash(i) * 200, 380, 520 + hash(i * 3) * 220, 300, X9 ? '#8fa2c4' : '#4c5a5c', i); } house(420, -210, 220, 150, 90, '#7a4326', 0); house(2700, -220, 220, 150, 90, '#7a4326', 0.1); }
      else if (th.edge === 'woods') { woods(330, 'mix', 60, 560); }
      else if (th.edge === 'mall') {
        add('box', X0, 110, -330, 2300, 220, 260, '#8a7f74'); add('box', X0, 222, -330, 2320, 12, 280, SN); add('box', X0, 140, -188, 620, 280, 60, '#a39788'); add('box', X0, 284, -188, 640, 12, 80, SN); add('box', X0, 210, -156, 420, 84, 6, '#c8102e');
        const T5 = { M: '10001110111010110001', A: '01110100011111110001', L: '10000100001000011111' }; 'MALL'.split('').forEach((ch, i) => { for (let r = 0; r < 4; r++) for (let q = 0; q < 5; q++) if (T5[ch][r * 5 + q] === '1') add('lit', X0 - 165 + i * 96 + q * 14, 238 - r * 18, -150, 13, 17, 5, '#fff3d0'); });
        for (let i = 0; i < 5; i++) add('lit', X0 - 200 + i * 100, 56, -156, 82, 100, 4, '#ffd78a'); for (let i = 0; i < 12; i++) if (Math.abs(i - 5.5) > 2) { add('lit', X0 - 1050 + i * 190, 60, -198, 130, 84, 4, i % 2 ? '#ffc766' : '#bfe0ff'); add('box', X0 - 1050 + i * 190, 116, -188, 150, 12, 30, WR[i % 5]); } lamp(X0, 2, -90, '#ffd78a', 420, 0.35);
        for (let i = 0; i < 9; i++) { lampPost(i * 400, -60); lampPost(i * 400, Ht + 70); } for (const [x, z] of [[-420, 300], [-420, 1100], [Wd + 420, 500], [Wd + 420, 1400]]) tower(x, z, 300, 260, 180 + hash(x + z) * 120, '#59626e', 0.4); woods(70, 'pine', 260, 700, (x, z) => z < 0 && x > 200 && x < Wd - 200);
      } else if (th.edge === 'city') { woods(150, 'pine', 70, 380); for (let i = 0; i < 13; i++) tower(i * 280 - 160, -620 - hash(i) * 240, 190 + hash(i * 3) * 70, 160, 330 + hash(i * 7) * 520, ['#3a465c', '#46506a', '#524a5c'][i % 3], 0.45); for (let i = 0; i < 6; i++) for (const x of [-640, Wd + 640]) tower(x, i * 330, 220, 200, 300 + hash(i * 11 + x) * 300, '#3f4a62', 0.45); for (let i = 0; i < 7; i++) lampPost(i * 500, -60); }
      else if (th.edge === 'real') woods(230, 'pine', 50, 900, CampusWorld.taken);
      else { tower(560, -260, 620, 200, 190, '#8a4a3a', 0.6); tower(2680, -260, 640, 200, 190, '#8a4a3a', 0.6); add('box', X0, 170, -290, 420, 340, 220, '#96523f'); add('box', X0, 420, -290, 130, 200, 130, '#a35a45'); add('lit', X0, 450, -222, 80, 80, 5, '#fff3d0'); add('box', X0, 462, -218, 5, 30, 4, '#1c1c26'); add('box', X0 + 11, 450, -218, 24, 5, 4, '#1c1c26'); add('cone', X0, 580, -290, 110, 130, 110, X9 ? SN : '#3f6a5c', 0.785); for (let i = 0; i < 6; i++) { add('cyl', X0 - 150 + i * 60, 90, -170, 9, 180, 9, '#efe9dc'); } add('box', X0, 188, -170, 380, 18, 40, '#efe9dc'); add('lit', X0, 60, -178, 60, 110, 4, '#ffd78a'); tower(-300, 900, 220, 640, 170, '#7c4436', 0.5); tower(Wd + 300, 900, 220, 640, 170, '#7c4436', 0.5); woods(120, 'pine', 80, 700, (x, z) => z < 0 && z > -400); for (let i = 0; i < 8; i++) lampPost(i * 430, -60); }
    }
    if (!keep) { floors(g); if (st.id === 'campus') CampusWorld.build3d(T, own, lam, seeThrough); }
    for (const k in L) {
      const l = L[k], n = l.P.length / 4; if (!n) continue; const geo = GEO[k]; if (!geo.boundingSphere) geo.computeBoundingSphere(); const gr = geo.boundingSphere.radius + geo.boundingSphere.center.length();
      const flat = k === 'lit' || k === 'bulb' || k === 'star', m = new T.InstancedMesh(geo, flat ? MAT.lit : TREES[k] ? MAT.tree : k === 'tuft' || k === 'flower' ? MAT.grass : geo.attributes.color ? MAT.body : MAT.plain, n); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor.setUsage(T.DynamicDrawUsage); m.castShadow = !flat && k !== 'disc' && k !== 'ring' && k !== 'tuft' && k !== 'flower'; m.receiveShadow = !flat; m.frustumCulled = false; scene.add(m);
      const P = new Float32Array(l.P); for (let i = 0; i < n; i++) P[i * 4 + 3] *= gr; env.kinds[k] = { m, n, M: new Float32Array(l.M), K: new Float32Array(l.K), P, vis: new Int32Array(n), tw: l.tw };
    }
    env.th = th; env.cx = NaN; env.vis = 0; return env;
  }
  GEO.lit = GEO.box; const TREES = { leafy: 1, pine: 1, pine2: 1, bare: 1, tree: 1 };

  // send only what the camera sees (plus a margin, so this runs a few times a second, not every frame)
  function cull(cam, fx, fy, D, tx, ty, force) {
    if (!force && Math.hypot(fx - env.cx, fy - env.cy) < 50 && Math.abs(D - env.D) < 20) return; env.cx = fx; env.cy = fy; env.D = D;
    const e = cam.matrixWorldInverse.elements, pad = 150, far = D + 1700; let tot = 0;
    for (const k in env.kinds) {
      const q = env.kinds[k], P = q.P, M = q.M, K = q.K, m = q.m, dm = m.instanceMatrix.array, dk = m.instanceColor.array; let c = 0;
      for (let i = 0; i < q.n; i++) {
        const x = P[i * 4], y = P[i * 4 + 1], z = P[i * 4 + 2], r = P[i * 4 + 3] + pad, d = -(e[2] * x + e[6] * y + e[10] * z + e[14]); if (d < -r || d - r > far) continue; const dd = Math.max(d, 1);
        if (Math.abs(e[0] * x + e[4] * y + e[8] * z + e[12]) - r * 1.1 > dd * tx || Math.abs(e[1] * x + e[5] * y + e[9] * z + e[13]) - r * 1.1 > dd * ty) continue;
        const a = i * 16, b = c * 16; for (let j = 0; j < 16; j++) dm[b + j] = M[a + j]; dk[c * 3] = K[i * 3]; dk[c * 3 + 1] = K[i * 3 + 1]; dk[c * 3 + 2] = K[i * 3 + 2]; q.vis[c++] = i;
      }
      m.count = c; m.visible = c > 0; tot += c; m.instanceMatrix.clearUpdateRanges(); m.instanceColor.clearUpdateRanges(); if (c) { m.instanceMatrix.addUpdateRange(0, c * 16); m.instanceColor.addUpdateRange(0, c * 3); m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    }
    env.vis = tot; if (env.kinds.bulb) twinkle(env.t || 0);
  }
  function twinkle(t) { env.t = t; const q = env.kinds.bulb; if (!q || !q.m.count) return; const K = q.m.instanceColor.array; for (let c = 0; c < q.m.count; c++) { const i = q.vis[c], b = q.tw[i * 2], k = 0.45 + 0.8 * (0.5 + 0.5 * Math.sin(t * 3 + q.tw[i * 2 + 1])); K[c * 3] = b[0] * k; K[c * 3 + 1] = b[1] * k; K[c * 3 + 2] = b[2] * k; } q.m.instanceColor.clearUpdateRanges(); q.m.instanceColor.addUpdateRange(0, q.m.count * 3); q.m.instanceColor.needsUpdate = true; }
  function belts(t) { for (const [x, s] of env.belts) x.offset.x = -((t * s) % 1); }
  function reset() { if (env) env.g = null; }              // the theme changed: build again
  function stale(g) { const o = g.obstacles; if (!env || env.g !== g || sig.length !== o.length) return true; for (let i = 0; i < o.length; i++) if (sig[i] !== o[i]) return true; return false; }
  return { build, cull, twinkle, belts, stale, reset, THEME, GEO, get env() { return env; } };
}

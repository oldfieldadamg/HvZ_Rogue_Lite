'use strict';
// The firing range as a place: a netted foam-dart lane in the club's maker space, and everything in it that can be hit.
// RangeRoom(THREE, renderer) builds it once and returns { scene, targets, cans, darts ... }. No rules here: range.js decides what stands up and what counts.
// 1 unit = 1 cm. You stand at x = 0 and shoot along +x; +z is your right. Every target faces you, so a hit test is a point on its plane.
function RangeRoom(T, R) {
  const scene = new T.Scene(), NET = 1680, HALF = 285, TOP = 350, GREEN = '#35ff9a';
  scene.background = new T.Color('#0b0f14'); scene.fog = new T.Fog('#0a0f14', 1500, 3200);
  const rnd = ((s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; })(41);
  const tex = (w, h, f, rx, ry) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const q = new T.CanvasTexture(c); q.colorSpace = T.SRGBColorSpace; q.anisotropy = 8; if (rx) { q.wrapS = q.wrapT = T.RepeatWrapping; q.repeat.set(rx, ry || rx); } return q; };
  const lam = (o) => new T.MeshLambertMaterial(o), flat = (o) => new T.MeshBasicMaterial(o);
  const put = (g, m, x, y, z, par) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; (par || scene).add(q); return q; };
  // plain coloured boxes that never move go into one mesh (still()), so the room stays cheap to draw
  const lump = { p: [], n: [], c: [] }, lc = new T.Color();
  const box = (w, h, d, m, x, y, z, par) => {
    if (typeof m !== 'string' || par) return put(new T.BoxGeometry(w, h, d), typeof m === 'string' ? lam({ color: m }) : m, x, y, z, par);
    const g = new T.BoxGeometry(w, h, d), I = g.index, P = g.attributes.position, Q = g.attributes.normal; lc.set(m); for (let i = 0; i < I.count; i++) { const j = I.getX(i); lump.p.push(P.getX(j) + x, P.getY(j) + y, P.getZ(j) + z); lump.n.push(Q.getX(j), Q.getY(j), Q.getZ(j)); lump.c.push(lc.r, lc.g, lc.b); } g.dispose(); return null;
  };
  const still = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(lump.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(lump.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(lump.c, 3)); put(g, lam({ vertexColors: true }), 0, 0, 0); };
  const FONT = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif', BIG = 'Anton, Impact, "Arial Narrow", sans-serif';

  // ---- light
  const hemi = new T.HemisphereLight('#dcebff', '#4a4038', 2.3); scene.add(hemi);
  const key = new T.DirectionalLight('#fff0d8', 2.6); key.position.set(-260, 620, 330); key.target.position.set(420, 0, -20); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -760, right: 760, top: 560, bottom: -560, near: 50, far: 1800 }); key.shadow.bias = -0.0012; key.shadow.normalBias = 2; scene.add(key, key.target);
  const lampA = new T.PointLight('#7dffbf', 90000, 900, 1.9); lampA.position.set(980, 300, 0); scene.add(lampA);
  const lampB = new T.PointLight('#ffd9a0', 60000, 700, 1.9); lampB.position.set(120, 310, 60); scene.add(lampB);
  const flash = new T.PointLight('#ffe9b0', 0, 420, 1.8); scene.add(flash);

  // ---- floor: foam tiles, a lane, distance lines
  const floor = tex(1024, 512, (x, w, h) => {
    x.fillStyle = '#2a2f36'; x.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? 'rgba(255,255,255,.028)' : 'rgba(0,0,0,.12)'; x.fillRect(i * 64, j * 64, 64, 64); }
    for (let i = 0; i < 5000; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.06)'; x.fillRect(rnd() * w, rnd() * h, 2, 2); }
  }, 2.4, 1.2);
  { const m = put(new T.PlaneGeometry(2600, 1300), lam({ map: floor }), 500, 0, 0); m.rotation.x = -Math.PI / 2; m.castShadow = false; }
  const tape = flat({ color: '#d9dee6' });
  for (const d of [500, 1000, 1500]) { const m = put(new T.PlaneGeometry(5, HALF * 2 - 24), tape, d, 0.6, 0); m.rotation.x = -Math.PI / 2; m.castShadow = false; const t = tex(256, 128, (x, w, h) => { x.fillStyle = '#e9edf3'; x.font = '400 104px ' + BIG; x.textAlign = 'center'; x.fillText(d / 100 + ' M', w / 2, 108); }), n = put(new T.PlaneGeometry(92, 46), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), d - 34, 0.8, -HALF + 74); n.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); n.castShadow = false; }
  { const m = put(new T.PlaneGeometry(9, HALF * 2 - 10), flat({ color: '#ffb020' }), 62, 0.7, 0); m.rotation.x = -Math.PI / 2; m.castShadow = false; }

  const pipe0 = lam({ color: '#15181d' });
  // ---- the net lane: black pipe, green light strips, a white sheet to catch the darts
  const pipe = pipe0, strip = flat({ color: GREEN, toneMapped: false }), rail = (w, h, d, x, y, z) => box(w, h, d, '#15181d', x, y, z);
  const net = tex(64, 64, (x, w) => { x.clearRect(0, 0, w, w); x.strokeStyle = 'rgba(12,14,18,.95)'; x.lineWidth = 5; x.strokeRect(0, 0, w, w); }, 60, 13);
  const netM = new T.MeshBasicMaterial({ map: net, transparent: true, opacity: 0.8, side: T.DoubleSide === undefined ? 2 : T.DoubleSide, depthWrite: false });
  for (const s of [-1, 1]) {
    const m = put(new T.PlaneGeometry(NET - 60, TOP), netM, NET / 2 + 30, TOP / 2, s * HALF); m.castShadow = m.receiveShadow = false;
    for (let x = 60; x <= NET; x += (NET - 60) / 4) { rail(9, TOP, 9, x, TOP / 2, s * HALF); } rail(NET - 50, 9, 9, NET / 2 + 30, TOP, s * HALF); rail(NET - 50, 7, 7, NET / 2 + 30, 5, s * HALF);
    const l = box(NET - 70, 2.4, 2.4, strip, NET / 2 + 30, TOP - 8, s * (HALF - 6)); l.castShadow = false; const l2 = box(NET - 70, 2, 2, strip, NET / 2 + 30, 11, s * (HALF - 6)); l2.castShadow = false;
    const l3 = box(2.6, TOP - 14, 2.6, strip, NET - 6, TOP / 2, s * (HALF - 6)); l3.castShadow = false;
  }
  for (let x = 60; x <= NET; x += (NET - 60) / 4) rail(8, 8, HALF * 2, x, TOP, 0);
  { const l = box(2.6, 2.6, HALF * 2 - 12, strip, NET - 6, TOP - 8, 0); l.castShadow = false; }
  const sheet = tex(1024, 640, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6f8d86'); g.addColorStop(0.55, '#9fb1ac'); g.addColorStop(1, '#6d7a78'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(' + (rnd() < 0.5 ? '0,0,0,' : '255,255,255,') + rnd() * 0.07 + ')'; x.fillRect(rnd() * w, 0, 8 + rnd() * 34, h); } x.fillStyle = 'rgba(10,20,18,.72)'; x.font = '400 74px ' + BIG; x.textAlign = 'center'; x.fillText('CLUB Z13', w / 2, 120); x.font = '700 34px ' + FONT; x.fillText('FOAM ONLY. EYES ON. NO HEADSHOTS.', w / 2, 168); });
  put(new T.PlaneGeometry(HALF * 2, TOP), lam({ map: sheet }), NET + 14, TOP / 2, 0).rotation.y = -Math.PI / 2;
  box(20, 40, HALF * 2, '#3a4149', NET + 2, 20, 0);

  // ---- the maker space around it: benches, shelves, printers, posters
  const wall = tex(1024, 512, (x, w, h) => { x.fillStyle = '#272b31'; x.fillRect(0, 0, w, h); for (let j = 0; j < 16; j++) for (let i = -1; i < 17; i++) { x.fillStyle = ['#33383f', '#30353c', '#363b43', '#2e333a'][(rnd() * 4) | 0]; x.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 28); } }, 3, 1);
  for (const s of [-1, 1]) { const m = put(new T.PlaneGeometry(2600, 520), lam({ map: wall }), 500, 260, s * 560); m.rotation.y = s > 0 ? Math.PI : 0; m.castShadow = false; }
  put(new T.PlaneGeometry(1200, 520), lam({ map: wall }), NET + 110, 260, 0).rotation.y = -Math.PI / 2; { const m = put(new T.PlaneGeometry(2600, 1200), lam({ color: '#23282e' }), 500, 520, 0); m.rotation.x = Math.PI / 2; m.castShadow = false; }
  const poster = (x, z, w, h, bg, lines) => { const t = tex(256, Math.round(256 * h / w), (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 6; c.strokeRect(9, 9, W - 18, H - 18); c.textAlign = 'center'; for (const [s, y, sz, col, f] of lines) { c.fillStyle = col || '#fff'; c.font = '400 ' + sz + 'px ' + (f || BIG); c.fillText(s, W / 2, y * H); } }), m = put(new T.PlaneGeometry(w, h), lam({ map: t, emissive: '#222' }), x, 235, z); m.rotation.y = z > 0 ? Math.PI : 0; };
  poster(430, 556, 130, 170, '#b3261e', [['NO', 0.27, 64], ['HEAD', 0.48, 64], ['SHOTS', 0.69, 64], ['Greg, this means you', 0.86, 24, '#ffd9d4', FONT]]);
  poster(780, 556, 130, 170, '#1f5fae', [['EYES ON', 0.24, 52], ['O-O', 0.55, 96], ['no goggles,', 0.75, 30, '#dcebff', FONT], ['no flinging', 0.87, 30, '#dcebff', FONT]]);
  poster(430, -556, 130, 170, '#24734a', [['LOST A', 0.22, 48], ['DART?', 0.42, 58], ['It is under', 0.62, 32, '#dff5e6', FONT], ['the fridge.', 0.74, 32, '#dff5e6', FONT], ['It is always', 0.88, 28, '#b9e3c8', FONT]]);
  poster(780, -556, 130, 170, '#d98a12', [['SOCKS', 0.27, 58], ['ARE NOT', 0.47, 48], ['TARGETS', 0.67, 52], ['they are ammo', 0.86, 28, '#fff1d6', FONT]]);
  const shelf = (x, z) => { for (const y of [70, 130, 190]) box(170, 5, 46, '#8a6238', x, y, z); for (const a of [-82, 82]) box(5, 200, 42, '#2f343a', x + a, 100, z); for (let i = 0; i < 14; i++) { const y = [73, 133, 193][i % 3], w = 14 + rnd() * 18, h = 14 + rnd() * 22; box(w, h, 22, ['#e8622a', '#2f7fe0', '#7ac143', '#f0c030', '#c2c8d0', '#8e5bd6'][(rnd() * 6) | 0], x - 70 + rnd() * 140, y + h / 2, z); } };
  for (const s of [-1, 1]) for (const x of [300, 620, 960, 1300]) shelf(x, s * 520);
  const printer = (x, z) => { box(52, 4, 48, '#23272d', x, 82, z); for (const a of [-24, 24]) { box(4, 58, 4, '#e8622a', x + a, 112, z); } box(52, 4, 6, '#e8622a', x, 142, z); box(12, 10, 12, '#d9dee6', x + 6, 116, z); box(30, 2, 30, '#394049', x, 88, z); box(12, 16, 12, '#35ff9a', x + 4, 97, z); box(90, 78, 60, '#6d4c2c', x, 40, z); };
  printer(130, -430); printer(250, -430); printer(170, 430);
  // the shooting bench at your left hand: a box of darts, spare mags, a mug
  { const top = lam({ map: tex(256, 128, (x, w, h) => { for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#a9743f' : '#b88148'; x.fillRect(0, i * h / 6, w, h / 6 + 1); } for (let i = 0; i < 70; i++) { x.fillStyle = 'rgba(60,30,8,.16)'; x.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 50, 1.5); } }) }); box(54, 5, 190, top, 78, 78, -160); for (const z of [-245, -75]) for (const x of [58, 98]) box(6, 76, 6, '#2d3238', x, 38, z); box(34, 14, 46, '#2f7fe0', 80, 87, -205); for (let i = 0; i < 26; i++) { const d = put(new T.CylinderGeometry(1, 1, 7, 7), lam({ color: i % 3 ? '#3f8cff' : '#ff8a2a' }), 70 + rnd() * 20, 95 + rnd() * 2, -222 + rnd() * 34); d.rotation.set(rnd() * 3, 0, 1.2 + rnd()); d.castShadow = false; } for (const z of [-150, -136, -122]) box(22, 4, 8, '#ff7a1c', 78, 82.5, z); put(new T.CylinderGeometry(5, 4.4, 11, 14), lam({ color: '#f2efe6' }), 66, 86, -92); }

  // the chronograph: a little radar on a tripod that reads every shot and shows it to whoever stands behind it
  const chrono = (() => {
    const g = new T.Group(), cv = document.createElement('canvas'); cv.width = 256; cv.height = 176; const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; g.position.set(84, 0, 60); g.rotation.y = 0.16; scene.add(g);
    box(9, 25, 34, '#ff7a1c', 2, 92, 0, g); box(3, 21, 30, '#15181d', -2.6, 92, 0, g); box(4, 13, 20, '#0d0f13', 7, 92, 0, g); for (const z of [-15.5, 15.5]) box(3, 5, 1.4, '#c9ced6', -1, 103, z, g); const m = put(new T.PlaneGeometry(28.4, 19.5), flat({ map: t, toneMapped: false }), -4.3, 92, 0, g); m.rotation.y = -Math.PI / 2; m.castShadow = false;
    put(new T.CylinderGeometry(1.4, 1.4, 34, 10), pipe0, 2, 63, 0, g); put(new T.CylinderGeometry(3, 3, 5, 12), pipe0, 2, 47, 0, g); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 1.05, l = put(new T.CylinderGeometry(1, 1, 52, 8), pipe0, 2 + Math.cos(a) * 12, 23.5, Math.sin(a) * 12, g); l.rotation.set(Math.sin(a) * -0.49, 0, Math.cos(a) * 0.49); }
    const show = (o) => {      // { last, avg, n, cap }
      const x = cv.getContext('2d'), n = o && o.n, bad = n && o.avg > o.cap; x.fillStyle = n ? (bad ? '#3a0d0a' : '#0b2b1c') : '#10202b'; x.fillRect(0, 0, 256, 176); x.textAlign = 'center'; x.fillStyle = n ? (bad ? '#ff8a7a' : '#7dffbf') : '#8fd8ff'; x.font = '700 24px ' + FONT; x.fillText('FEET A SECOND', 128, 28); x.font = '400 88px ' + BIG; x.fillText(n ? String(Math.round(o.last)) : '- - -', 128, 112); x.font = '700 25px ' + FONT; x.fillText(n ? 'average ' + Math.round(o.avg) + (n > 1 ? ' of ' + n : '') : 'ready', 128, 142); x.fillText(n ? (bad ? 'OVER THE CAP OF ' : 'HVZ LEGAL, CAP ') + o.cap : 'fire when you are', 128, 168); t.needsUpdate = true;
    }; show(); return { g, show };
  })();

  for (const x of [300, 800, 1300]) for (const z of [-150, 150]) { const l = box(150, 4, 14, flat({ color: '#fff6e0', toneMapped: false }), x, 470, z); l.castShadow = false; box(158, 8, 22, '#3a4149', x, 477, z); }      // tube lights

  // ---- things to hit. Each: { kind, x, y, z, up 0..1 (now), want (where it is going), test(y, z) -> zone or null, m }
  const targets = [], add = (o) => { o.up = o.want = o.want || 0; o.shake = 0; o.id = targets.length; targets.push(o); return o; };
  const RING = [[7, '#ffd23a', 100], [14, '#ff4b3e', 75], [22, '#3f8cff', 50], [30, '#f4f1e6', 25]];

  // three screens, like the ones on a real indoor range: a dot lights up, you put it out
  for (const [i, z] of [-158, 0, 158].entries()) {
    const W = 112, H = 172, cv = document.createElement('canvas'); cv.width = 336; cv.height = 516; const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const g = new T.Group(); g.position.set(920, 122, z); scene.add(g); const f = put(new T.BoxGeometry(7, H + 14, W + 14), lam({ color: '#1f3d30' }), 5, 0, 0, g), s = put(new T.PlaneGeometry(W, H), flat({ map: t, toneMapped: false }), 0.9, 0, 0, g); s.rotation.y = -Math.PI / 2; s.castShadow = false; f.castShadow = true;
    for (const a of [-1, 1]) { box(6, 34, 6, pipe, 6, -H / 2 - 20, a * 40, g); box(3, H + 10, 2, strip, 1, 0, a * (W / 2 + 5), g).castShadow = false; }
    const o = add({ kind: 'screen', n: i + 1, x: 920, y: 122, z, g, want: 1, dot: null, hits: [], msg: 'READY', cv, t, W, H });
    o.show = () => { g.position.y = 122 - (1 - o.up) * 225; g.visible = o.up > 0.02; };      // they sink into the floor when a course does not need them
    o.test = (y, zz) => { if (o.up < 0.9) return null; const dy = y - o.y, dz = zz - o.z; if (Math.abs(dy) > H / 2 || Math.abs(dz) > W / 2) return null; if (!o.dot) return { zone: 'glass', pts: 0 }; const d = Math.hypot(dy - o.dot.y, dz - o.dot.z); return d < 6 ? { zone: 'bull', pts: 100 } : d < 11 ? { zone: 'ring', pts: 75 } : d < 18 ? { zone: 'edge', pts: 50 } : { zone: 'glass', pts: 0 }; };
    o.draw = () => {
      const x = cv.getContext('2d'), k = 3, X = (zz) => 168 + zz * k, Y = (yy) => 258 - yy * k; const gr = x.createLinearGradient(0, 0, 0, 516); gr.addColorStop(0, '#0e3b2a'); gr.addColorStop(0.5, '#0a1f1a'); gr.addColorStop(1, '#0c2f24'); x.fillStyle = gr; x.fillRect(0, 0, 336, 516);
      x.strokeStyle = 'rgba(90,255,180,.10)'; x.lineWidth = 2; for (let a = 0; a < 336; a += 42) { x.beginPath(); x.moveTo(a, 0); x.lineTo(a, 516); x.stroke(); } for (let a = 6; a < 516; a += 42) { x.beginPath(); x.moveTo(0, a); x.lineTo(336, a); x.stroke(); }
      x.textAlign = 'center'; x.fillStyle = '#c9ffe4'; x.font = '700 30px ' + FONT; x.fillText('SCREEN ' + o.n, 168, 44); if (!o.dot && o.msg) { x.font = '400 54px ' + BIG; x.fillText(o.msg, 168, 270); }
      for (const h of o.hits) { x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.arc(X(h[1]), Y(h[0]), 7, 0, 7); x.fill(); }
      if (o.dot) for (const [r, c] of [[18, '#ff3b30'], [11, '#ffffff'], [6, '#ff3b30']]) { x.fillStyle = c; x.beginPath(); x.arc(X(o.dot.z), Y(o.dot.y), r * k, 0, 7); x.fill(); } t.needsUpdate = true;
    }; o.draw();
  }
  // glowing pop-up discs on arms
  const glowOn = flat({ color: '#4dffb0', toneMapped: false }), glowOff = lam({ color: '#1d3a5c' }), arm = lam({ color: '#20242b' });
  for (const [x, y, z] of [[920, 248, -79], [920, 248, 79], [920, 262, 236], [920, 262, -236], [560, 52, -205], [560, 52, 205], [700, 40, 0]]) {
    const g = new T.Group(); g.position.set(x, y, z); scene.add(g); const hub = new T.Group(); g.add(hub); const d = put(new T.CylinderGeometry(15, 15, 3, 28), glowOn, 0, 15, 0, hub); d.rotation.z = Math.PI / 2; d.castShadow = false; const ring = put(new T.TorusGeometry(15.5, 1.7, 8, 30), arm, 0, 15, 0, hub); ring.rotation.y = Math.PI / 2; box(8, 10, 20, arm, 0, -5, 0, g); if (y < 100) box(6, y, 6, arm, 0, -y / 2 - 6, 0, g); else box(5, TOP - y, 5, arm, 9, (TOP - y) / 2, 0, g);
    const o = add({ kind: 'disc', x: x - 2, y: y + 15, z, g, hub, d }); o.test = (yy, zz) => (o.up > 0.6 && Math.hypot(yy - o.y, zz - o.z) < 16.5 ? { zone: 'disc', pts: 75 } : null); o.show = () => { hub.rotation.z = -(1 - o.up) * 1.5; d.material = o.up > 0.6 ? glowOn : glowOff; };
  }
  // paper bullseyes on stands, for Long Shot
  const bullT = tex(256, 256, (x) => { x.clearRect(0, 0, 256, 256); x.fillStyle = '#14161a'; x.beginPath(); x.arc(128, 128, 127, 0, 7); x.fill(); for (const [r, c] of RING.slice().reverse()) { x.fillStyle = c; x.beginPath(); x.arc(128, 128, r / 31 * 128, 0, 7); x.fill(); } });
  for (const [x, y, z] of [[600, 120, -90], [800, 150, 110], [1000, 285, -30], [1250, 150, 218], [1500, 262, -150]]) {
    const g = new T.Group(); g.position.set(x, 0, z); scene.add(g); const m = put(new T.CircleGeometry(31, 40), lam({ map: bullT, transparent: true, emissive: '#1a1a1a' }), -1.5, y, 0, g); m.rotation.y = -Math.PI / 2; const bk = put(new T.CylinderGeometry(31, 31, 2, 32), lam({ color: '#8a6238' }), 0, y, 0, g); bk.rotation.z = Math.PI / 2; box(4, y - 28, 4, pipe, 2, (y - 28) / 2, 0, g); box(30, 3, 40, pipe, 2, 1.5, 0, g);
    const o = add({ kind: 'bull', x: x - 2, y, z, g }); o.test = (yy, zz) => { if (o.up < 0.6) return null; const d = Math.hypot(yy - o.y, zz - o.z); if (d > 31) return null; const r = RING.find((q) => d < q[0]) || RING[3]; return { zone: r[2] === 100 ? 'bull' : 'ring', pts: r[2] }; }; o.show = () => { g.visible = o.up > 0.02; g.scale.setScalar(Math.max(0.01, o.up)); };
  }
  // the gong at the far end
  { const g = new T.Group(); g.position.set(1580, 268, 170); scene.add(g); const d = put(new T.CylinderGeometry(36, 36, 4, 36), new T.MeshPhongMaterial({ color: '#c89a3a', specular: '#ffe9b0', shininess: 60 }), 0, 0, 0, g); d.rotation.z = Math.PI / 2; put(new T.SphereGeometry(8, 16, 10), d.material, -2, 0, 0, g); for (const a of [-20, 20]) box(1.5, 48, 1.5, '#d8d0c0', 0, 54, a, g); const o = add({ kind: 'gong', x: 1577, y: 268, z: 170, g, want: 1 }); o.test = (yy, zz) => (Math.hypot(yy - o.y, zz - o.z) < 37 ? { zone: 'gong', pts: 150 } : null); o.show = () => { g.rotation.z = Math.sin(o.shake * 14) * o.shake * 0.35; }; }

  // cardboard people on rails: pictures of the game's own characters, printed on plywood
  const cards = {};                              // name -> { t, mask, w, h, human }
  const RAILS = [[500, 2, 118], [760, 2, 126], [1080, 2, 132], [1380, 2, 138]];
  for (const [x, n, hgt] of RAILS) {
    box(10, 5, HALF * 2 - 30, '#15181d', x + 8, 2.5, 0);
    for (let i = 0; i < n; i++) {
      const g = new T.Group(); g.position.set(x, 5, 0); scene.add(g); const m = put(new T.PlaneGeometry(1, 1).translate(0, 0.5, 0), new T.MeshLambertMaterial({ transparent: true, alphaTest: 0.5, emissive: '#1c1c1c', side: 0 }), 0, 0, 0, g); m.rotation.y = -Math.PI / 2; m.castShadow = false; const post = box(3, 60, 6, '#8a6238', 2.5, 30, 0, g);
      const o = add({ kind: 'card', x, y: 5, z: 0, g, m, post, hgt, vz: 0, who: null, rail: x }); g.visible = false;
      o.dress = (name) => { const c = cards[name]; if (!c) return; o.who = name; o.h = hgt * c.size; o.w = o.h * c.w / c.h; m.material.map = c.t; m.material.needsUpdate = true; m.scale.set(o.w, o.h, 1); };
      // the printed picture itself decides what is a hit
      o.test = (yy, zz) => { if (o.up < 0.55 || !o.who) return null; const c = cards[o.who], u = (zz - o.z) / o.w + 0.5, v = 1 - (yy - o.y) / (o.h * o.up); if (u < 0 || u > 1 || v < 0 || v > 1 || !c.mask[Math.min(c.h - 1, (v * c.h) | 0) * c.w + Math.min(c.w - 1, (u * c.w) | 0)]) return null; const d = Math.hypot((v - c.bull[1]) * o.h, (u - c.bull[0]) * o.w); return c.human ? { zone: 'human', pts: -100 } : d < o.h * 0.075 ? { zone: 'sticker', pts: 150 } : v < c.neck ? { zone: 'head', pts: 25 } : { zone: 'body', pts: 100 }; };
      o.show = () => { g.visible = o.up > 0.02; g.rotation.z = -(1 - o.up) * 1.45; g.position.z = o.z; g.rotation.x = Math.sin(o.shake * 30) * o.shake * 0.08; };
    }
  }
  function print(Cast) {                         // draws the characters once, on their own little canvas, and frees it again
    const W = 256, H = 340, cv = document.createElement('canvas'); let r; try { r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return false; } r.setSize(W, H, false); r.setClearColor(0x000000, 0); r.toneMapping = T.ACESFilmicToneMapping;
    const s = new T.Scene(), k = new T.PerspectiveCamera(20, W / H, 1, 1000); s.add(new T.HemisphereLight('#ffffff', '#8a7a70', 2.8)); const l = new T.DirectionalLight('#fff4e0', 2.6); l.position.set(80, 70, 40); s.add(l); k.position.set(172, 28, 0); k.lookAt(0, 27, 0);
    const list = [['kevin', 'basic0', 'head'], ['blur', 'fast', 'head'], ['noodle', 'noodle', 'head'], ['bub', 'boomer', 'head'], ['marge', 'basic2', 'head'], ['dean', 'dean', 'head', 1.08], ['tess', 'ninja', 'arm'], ['dee', 'engineer', 'arm'], ['ollie', 'ofd', 'arm']];
    for (const [name, id, band, size] of list) {
      const a = Cast.actor(id, { band }), human = band === 'arm'; s.add(a.g); a.look.set(300, 34, 0); a.share = 0.4; a.lag = 0; a.bk = 9; if (human) { Cast.hand(a, 1, 0.12, 1.42, 0.44, 1, 0, 0, 0.6, 0, 0.1); Cast.hand(a, -1, 0.12, 1.42, 0.44, 1, 0, 0, 0.6, 0, 0.1); Cast.mood(a, 5); } else { Cast.hand(a, 1, 0.22, 1.2, 0.52, 1, 0, 0, 0.7, 0.2, 0.5); Cast.hand(a, -1, 0.22, 1.02, 0.55, 1, 0, 0, 0.7, 0.2, 0.5); Cast.mood(a, name === 'dean' ? 9 : 1); }
      Cast.pose(a, 0, true); r.render(s, k); s.remove(a.g); Cast.free(a);
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }), sil = document.createElement('canvas'); sil.width = W; sil.height = H; const q = sil.getContext('2d'); q.drawImage(cv, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#f6f1e3'; q.fillRect(0, 0, W, H); for (let i = 0; i < 20; i++) { const an = i / 20 * 6.283; x.drawImage(sil, Math.cos(an) * 7, Math.sin(an) * 7); } x.drawImage(cv, 0, 0);
      // where the body starts: below the big head. The sticker sits on the tummy.
      const bull = [0.5, 0.70], neck = 0.56; if (!human) { for (const [rr, col] of [[21, '#fff'], [18, '#e33b2e'], [12, '#fff'], [6.5, '#e33b2e']]) { x.fillStyle = col; x.beginPath(); x.arc(bull[0] * W, bull[1] * H, rr, 0, 7); x.fill(); } } else { x.save(); x.translate(W / 2, H * 0.74); x.rotate(-0.06); x.fillStyle = '#fffbe9'; x.fillRect(-46, -19, 92, 38); x.strokeStyle = '#1d6f42'; x.lineWidth = 4; x.strokeRect(-46, -19, 92, 38); x.fillStyle = '#1d6f42'; x.font = '400 25px ' + BIG; x.textAlign = 'center'; x.fillText('HUMAN', 0, 10); x.restore(); }
      if (name === 'dean') { x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,214,90,.42)'); g.addColorStop(0.5, 'rgba(255,214,90,.06)'); g.addColorStop(1, 'rgba(255,190,60,.42)'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; }
      const d = x.getImageData(0, 0, W, H).data, mask = new Uint8Array(W * H); let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let i = 0; i < mask.length; i++) if (d[i * 4 + 3] > 128) { mask[i] = 1; const px = i % W, py = (i / W) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
      if (x1 <= x0) continue;                    // nothing drawn: leave that one out
      // trim it, so the feet stand on the rail
      const w = x1 - x0 + 1, h = y1 - y0 + 1, e = document.createElement('canvas'), mk = new Uint8Array(w * h); e.width = w; e.height = h; e.getContext('2d').drawImage(c, -x0, -y0); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) mk[j * w + i] = mask[(j + y0) * W + i + x0];
      const t = new T.CanvasTexture(e); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; cards[name] = { t, mask: mk, w, h, human, size: size || 1, bull: [(bull[0] * W - x0) / w, (bull[1] * H - y0) / h], neck: (neck * H - y0) / h, pic: e };
    }
    const x = r.getContext().getExtension('WEBGL_lose_context'); r.dispose(); if (x) x.loseContext(); return Object.keys(cards).length > 0;
  }

  // soup cans on a crate: they fall over the way cans do, more or less
  const cans = [], label = tex(256, 128, (x) => { x.fillStyle = '#b3261e'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#f6f1e3'; x.fillRect(0, 34, 256, 60); x.fillStyle = '#b3261e'; x.textAlign = 'center'; x.font = '400 34px ' + BIG; for (const X of [64, 192]) { x.fillText('SOUP?', X, 76); } }), canM = [lam({ map: label }), lam({ color: '#c9ced6' }), lam({ color: '#c9ced6' })];
  const CX = 640, CZ = 168, CH = 62, crate = new T.Group(); scene.add(crate); box(44, CH, 84, '#9a6f3f', CX, CH / 2, CZ, crate); { const t = tex(256, 192, (x, w, h) => { x.fillStyle = '#b07f48'; x.fillRect(0, 0, w, h); x.strokeStyle = '#6e4a22'; x.lineWidth = 6; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(0, i * h / 4); x.lineTo(w, i * h / 4); x.stroke(); } x.fillStyle = '#4a2f12'; x.textAlign = 'center'; x.font = '400 40px ' + BIG; x.fillText("CHEF'S", w / 2, 84); x.fillText('SURPRISE', w / 2, 132); }), m = put(new T.PlaneGeometry(84, CH), lam({ map: t }), CX - 22.4, CH / 2, CZ, crate); m.rotation.y = -Math.PI / 2; }
  for (const [row, i] of [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [2, 0]]) { const m = new T.Mesh(new T.CylinderGeometry(8, 8, 21, 18), canM); m.castShadow = m.receiveShadow = true; crate.add(m); const home = [CX - 6, CH + 10.5 + row * 21.2, CZ + (i - (2 - row) / 2) * 18]; const o = { m, home, row, i, v: [0, 0, 0], w: [0, 0, 0], loose: 0 }; cans.push(o); }
  const canReset = () => { for (const o of cans) { o.loose = 0; o.m.position.set(...o.home); o.m.rotation.set(0, -Math.PI / 2 + 0.3, 0); } }; canReset();
  const canHit = (o, vx, vy, vz) => { o.loose = 0.001; o.v = [vx * 0.05 + 90, 130 + rnd() * 90, (rnd() - 0.5) * 160 + vz * 0.05]; o.w = [(rnd() - 0.5) * 14, (rnd() - 0.5) * 8, -6 - rnd() * 8]; for (const q of cans) if (!q.loose && q.row === o.row + 1 && (q.i === o.i || q.i === o.i - 1)) canHit(q, vx * 0.3, 0, 0); };
  add({ kind: 'cans', x: CX - 14, y: CH, z: CZ, want: 1, show() { crate.visible = this.up > 0.02; crate.position.y = -(1 - this.up) * 150; }, test(y, z) { if (this.up < 0.9) return null; for (const o of cans) if (!o.loose && Math.abs(y - o.home[1]) < 11 && Math.abs(z - o.home[2]) < 8.6) return { zone: 'can', pts: 50, can: o }; return Math.abs(z - CZ) < 42 && y < CH ? { zone: 'wood', pts: 0 } : null; } });

  // ---- darts: one instanced mesh each for foam, tips, balls, discs and the streaks behind them
  const N = 320, foam = new T.InstancedMesh(new T.CylinderGeometry(1.25, 1.25, 1, 9).rotateZ(Math.PI / 2), lam({ color: '#ffffff', emissive: '#202020' }), N), tip = new T.InstancedMesh(new T.CylinderGeometry(1.0, 1.35, 1.7, 9).rotateZ(-Math.PI / 2), lam({ color: '#ffffff', emissive: '#202020' }), N), ball = new T.InstancedMesh(new T.SphereGeometry(2, 10, 8), lam({ color: '#ffe23a', emissive: '#5a4a00' }), N), disc = new T.InstancedMesh(new T.TorusGeometry(2.5, 1.05, 8, 18).rotateX(Math.PI / 2).scale(1, 0.85, 1), lam({ color: '#a4ff4a', emissive: '#4f9a14' }), N), streak = new T.InstancedMesh(new T.BoxGeometry(1, 0.7, 0.7).translate(-0.5, 0, 0), new T.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.34, depthWrite: false }), N);
  const m4 = new T.Matrix4(), q4 = new T.Quaternion(), v4 = new T.Vector3(), s4 = new T.Vector3(), X1 = new T.Vector3(1, 0, 0), d4 = new T.Vector3(), zero = new T.Matrix4().makeScale(0, 0, 0), col = new T.Color();
  for (const m of [foam, tip, ball, disc, streak]) { m.frustumCulled = false; m.castShadow = m !== tip && m !== streak; scene.add(m); for (let i = 0; i < N; i++) m.setMatrixAt(i, zero); }
  const darts = []; for (let i = 0; i < N; i++) darts.push({ i, on: 0, p: new T.Vector3(), v: new T.Vector3(), q: new T.Quaternion(), w: 0, len: 7, ball: false, disc: false }); let next = 0;
  const COLS = { dart: ['#3f8cff', '#ff8a2a'], half: ['#7ce03c', '#f4f1e6'], mega: ['#e8382e', '#f4f1e6'], ball: ['#ffe23a', '#ffe23a'], disc: ['#8ff03a', '#8ff03a'] };
  function dart(kind) { const d = darts[next]; next = (next + 1) % N; d.ball = kind === 'ball'; d.disc = kind === 'disc'; d.len = kind === 'half' ? 4.6 : kind === 'mega' ? 11 : 8.4; d.fat = kind === 'mega' ? 1.7 : 1; d.on = 1; d.age = 0; const c = COLS[kind] || COLS.dart; foam.setColorAt(d.i, col.set(c[0])); tip.setColorAt(d.i, col.set(c[1])); foam.instanceColor.needsUpdate = tip.instanceColor.needsUpdate = true; return d; }
  function drawDart(d) {
    if (d.ball) { m4.makeTranslation(d.p.x, d.p.y, d.p.z); ball.setMatrixAt(d.i, m4); foam.setMatrixAt(d.i, zero); tip.setMatrixAt(d.i, zero); disc.setMatrixAt(d.i, zero); }
    else if (d.disc) { const k = 1.1 + Math.min(0.9, d.p.x / 900); m4.compose(d.p, d.q, s4.set(k, k * 1.25, k)); disc.setMatrixAt(d.i, m4); foam.setMatrixAt(d.i, zero); tip.setMatrixAt(d.i, zero); ball.setMatrixAt(d.i, zero); }
    else { if (d.on === 1) d.q.setFromUnitVectors(X1, d4.copy(d.v).normalize()); m4.compose(d.p, d.q, s4.set(d.len, d.fat, d.fat)); foam.setMatrixAt(d.i, m4); v4.set(d.len / 2, 0, 0).applyQuaternion(d.q).add(d.p); m4.compose(v4, d.q, s4.set(d.fat, d.fat, d.fat)); tip.setMatrixAt(d.i, m4); ball.setMatrixAt(d.i, zero); disc.setMatrixAt(d.i, zero); }
    if (d.on === 1 && d.age > 0.012) { q4.setFromUnitVectors(X1, d4.copy(d.v).normalize()); m4.compose(d.p, q4, s4.set(Math.min(110, d.v.length() * 0.018), d.disc ? 1.6 : 1, d.disc ? 7 : 1)); streak.setMatrixAt(d.i, m4); } else streak.setMatrixAt(d.i, zero); dirty = true;
  }
  let dirty = true; const flush = () => { if (dirty) { for (const m of [foam, tip, ball, disc, streak]) m.instanceMatrix.needsUpdate = true; dirty = false; } };
  const sweep = () => { for (const d of darts) { d.on = 0; for (const m of [foam, tip, ball, disc, streak]) m.setMatrixAt(d.i, zero); } dirty = true; };

  function step(dt) {                            // everything that moves by itself
    for (const o of targets) { if (o.up !== o.want) { const d = o.want - o.up, s = dt * (o.want ? 5.5 : 7); o.up = Math.abs(d) <= s ? o.want : o.up + Math.sign(d) * s; o.dirty = 1; } if (o.shake > 0) { o.shake = Math.max(0, o.shake - dt * (o.kind === 'gong' ? 0.5 : 2.4)); o.dirty = 1; } if (o.vz && o.up > 0.5) { o.z += o.vz * dt; const lim = HALF - 60; if (o.z > lim) { o.z = lim; o.vz *= -1; } else if (o.z < -lim) { o.z = -lim; o.vz *= -1; } o.dirty = 1; } if (o.dirty && o.show) o.show(); o.dirty = 0; }
    for (const o of cans) if (o.loose) { o.loose += dt; const m = o.m; if (m.position.y > 8.2 || o.v[1] > 0) { o.v[1] -= 981 * dt; m.position.x += o.v[0] * dt; m.position.y += o.v[1] * dt; m.position.z = Math.max(-HALF + 12, Math.min(HALF - 12, m.position.z + o.v[2] * dt)); m.rotation.x += o.w[0] * dt; m.rotation.z += o.w[2] * dt; if (m.position.y < 8) { m.position.y = 8; if (o.v[1] < -120) { o.v[1] *= -0.32; o.v[0] *= 0.6; o.v[2] *= 0.6; o.bang = 1; } else { o.v = [0, 0, 0]; m.rotation.x = Math.PI / 2; } } } }
  }
  still(); for (const o of targets) if (o.show) o.show();
  function dispose() { scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); const m = o.material ? [].concat(o.material) : []; for (const q of m) { if (q.map) q.map.dispose(); q.dispose(); } }); for (const n in cards) cards[n].t.dispose(); }
  return { scene, chrono, targets, cans, canReset, canHit, cards, print, dart, darts, drawDart, flush, sweep, step, flash, key, dispose, NET, HALF, TOP, kinds: (k) => targets.filter((o) => o.kind === k) };
}
window.RangeRoom = RangeRoom;

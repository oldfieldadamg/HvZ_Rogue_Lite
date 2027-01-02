'use strict';
// three.js view of the world (only loaded with ?3d; scenery is in world3d-env.js, blasters in world3d-guns.js). It READS the game object and draws it: no rules live here.
// The flat map stays the truth: game (x, y) -> 3D (x, 0, y), and "up" is only for looks. Menus, HUD, names and speech are
// still the 2D canvas on top; worldToScreen() asks project() where things are.
// Everything that repeats is an instanced pool, so a horde of 150 costs about as many draw calls as one zombie.
const World3D = (function () {
  const T = window.THREE, C0 = CONFIG;
  const LOOK = { dayHemi: 3.3, daySun: 3.9, fov: 28, pitch: 0.94, zoom: 1.0, people: 1.28, night: 1, model: 1.15 };   // pitch: 0 = level with the ground, 1.57 = straight down
  let FX = null, MOOD = null, R = null, cv = null, scene, cam, moon, lamp, flash, hemi, snow, ENV = null, env = null, GUNS = null, P = {}, bad = false, W = 0, H = 0, shown = false;
  const GH = 28;                                          // how high blasters are held (darts fly at this height)
  const PHONE = (navigator.maxTouchPoints || 0) > 1 && Math.min(screen.width, screen.height) < 900;
  // a phone that had to step down in quality starts there for a week
  const QKEY = 'hvz3d_q'; let kept = null; try { kept = JSON.parse(localStorage.getItem(QKEY)); } catch (e) { /* private mode */ }
  let quality = kept && Date.now() - kept.t < 7 * 864e5 && kept.q >= 0 && kept.q < 2 ? kept.q : 2, slow = 0, good = 0, shakeX = 0, shakeY = 0;
  const px = { x: 0, y: 0 }, V = T ? new T.Vector3() : null, uPlayer = { value: T ? new T.Vector3() : null }, uCam = { value: T ? new T.Vector3() : null };

  // ---- colours: hex -> linear rgb, cached ----
  const colC = {};
  function col(hex) { let c = colC[hex]; if (!c) { const k = new T.Color(hex); c = colC[hex] = [k.r, k.g, k.b]; } return c; }
  const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  // ---- geometry helpers ----
  function paint(geo, hex) {                             // one flat colour per piece, so pieces can be merged into one mesh
    if (geo.index) geo = geo.toNonIndexed(); geo.deleteAttribute('uv');
    const n = geo.attributes.position.count, a = new Float32Array(n * 3), c = col(hex);
    for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
    geo.setAttribute('color', new T.BufferAttribute(a, 3)); return geo;
  }
  const at = (g, x, y, z) => g.translate(x, y, z);
  const merge = (list) => T.mergeGeometries(list.map((g) => { if (g.index) g = g.toNonIndexed(); if (g.attributes.uv) g.deleteAttribute('uv'); return g; }));
  const lam = (o) => new T.MeshLambertMaterial(Object.assign({}, o));

  // V19 textures: one small picture made by code, three greys in its colour channels: wood grain, leaves, grit. The shader
  // picks one from the colour of the surface (bricks are plain arithmetic) and lays it on by position in the world, so no
  // model needs its own texture and it costs a single lookup per pixel.
  let sheetTex = null;
  function sheet() {
    if (sheetTex) return sheetTex;
    const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const x2 = c.getContext('2d'), I = x2.createImageData(n, n), d = I.data, sm = (u) => u * u * (3 - 2 * u);
    const vn = (x, y, cx, cy, s) => { const X = x / n * cx, Y = y / n * cy, i = Math.floor(X), j = Math.floor(Y), u = sm(X - i), v = sm(Y - j), h = (a, b) => hash((a % cx) * 7.13 + (b % cy) * 57.7 + s); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const k = (y * n + x) * 4; d[k] = 255 * (0.6 * vn(x, y, 32, 3, 1) + 0.4 * vn(x, y, 64, 6, 2)); d[k + 1] = 255 * (0.45 * vn(x, y, 14, 14, 3) + 0.55 * vn(x, y, 40, 40, 4)); d[k + 2] = 255 * (0.4 * vn(x, y, 8, 8, 5) + 0.6 * vn(x, y, 64, 64, 6)); d[k + 3] = 255;
    }
    x2.putImageData(I, 0, 0); sheetTex = new T.CanvasTexture(c); sheetTex.wrapS = sheetTex.wrapT = T.RepeatWrapping; return sheetTex;
  }
  const SURFACE = 'vec3 fn = abs(cross(dFdx(vWP), dFdy(vWP))); vec2 tuv = fn.y > max(fn.x, fn.z) ? vWP.zx : fn.x > fn.z ? vWP.zy : vWP.xy; vec4 tx = texture2D(uTx, tuv / 72.0); vec3 dc = diffuseColor.rgb;\n'
    + 'float tv = tx.b; if (dc.g > dc.r * 1.15 && dc.g > dc.b * 1.1) tv = tx.g; else if (dc.r > dc.g * 3.0 && dc.g < dc.b * 2.2 && dc.r < 0.42) { float rw = floor(tuv.y / 9.0); vec2 bk = vec2(fract(tuv.x / 20.0 + mod(rw, 2.0) * 0.5), fract(tuv.y / 9.0)); tv = bk.x < 0.08 || bk.y < 0.16 ? 1.0 : tx.b * 0.6; } else if (dc.r > dc.b * 2.2 && dc.r < 0.6) tv = tx.r;\n'
    + 'float ts = dc.r > 0.75 && dc.b > 0.7 ? 0.16 : 0.62; diffuseColor.rgb *= 1.0 + (tv - 0.46) * ts;\n';

  // Trees and walls between the camera and you dissolve into dots, so nobody can hide behind them
  function seeThrough(mat, o) {
    o = o || {}; const key = 'see' + JSON.stringify(o); mat.customProgramCacheKey = () => key;
    mat.onBeforeCompile = (s) => {
      MOOD.inject(s, o, mat); s.uniforms.uPl = uPlayer;
      s.fragmentShader = 'uniform vec3 uPl;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + SURFACE).replace('void main() {',
        'void main() {\n vec3 ax = uPl - uCa; float L = length(ax); ax /= L; float along = dot(vWP - uCa, ax); float off = length(vWP - uCa - ax * along);\n if (along < L - 16.0 && off < 62.0) { float keep = smoothstep(30.0, 62.0, off) * 0.8 + 0.2; vec2 q = mod(floor(gl_FragCoord.xy), 4.0); float b = mod(q.x * 2.0 + q.y * 3.0 + q.x * q.y, 5.0) / 5.0; if (b >= keep) discard; }');
    };
    return mat;
  }

  // ---- instanced pools ----
  function Pool(geo, mat, max, o) {
    const m = new T.InstancedMesh(geo, mat, max); o = o || {};
    m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); m.instanceColor.setUsage(T.DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = !!o.cast; m.receiveShadow = !!o.recv; m.count = 0; if (o.order) m.renderOrder = o.order;
    scene.add(m);
    return { m, M: m.instanceMatrix.array, K: m.instanceColor.array, n: 0, max };
  }
  function flush(p) {
    const m = p.m; m.count = p.n; m.visible = p.n > 0;
    if (p.n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, p.n * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, p.n * 3); m.instanceColor.needsUpdate = true; }
    p.n = 0;
  }
  function color(p, i, c, k) { const K = p.K; i *= 3; K[i] = c[0] * k; K[i + 1] = c[1] * k; K[i + 2] = c[2] * k; }
  // plain placement: position, size, turn around "up"
  function put(p, x, y, z, sx, sy, sz, ry, c, k) {
    if (p.n >= p.max) return; const M = p.M, i = p.n * 16, a = Math.cos(ry || 0), b = Math.sin(ry || 0);
    M[i] = a * sx; M[i + 1] = 0; M[i + 2] = b * sx; M[i + 3] = 0; M[i + 4] = 0; M[i + 5] = sy; M[i + 6] = 0; M[i + 7] = 0;
    M[i + 8] = -b * sz; M[i + 9] = 0; M[i + 10] = a * sz; M[i + 11] = 0; M[i + 12] = x; M[i + 13] = y; M[i + 14] = z; M[i + 15] = 1;
    color(p, p.n++, c, k === undefined ? 1 : k);
  }
  // a stick from A to B (unit cylinder standing on y = 0..1)
  function stick(p, x1, y1, z1, x2, y2, z2, r, c, k) {
    if (p.n >= p.max) return; const M = p.M, i = p.n * 16; let dx = x2 - x1, dy = y2 - y1, dz = z2 - z1; const L = Math.hypot(dx, dy, dz) || 0.001, ux = dx / L, uy = dy / L, uz = dz / L;
    let ax, ay, az; if (Math.abs(uy) < 0.95) { const l = Math.hypot(uz, ux); ax = uz / l; ay = 0; az = -ux / l; } else { ax = 1; ay = 0; az = 0; const d = ux; ax -= ux * d; ay -= uy * d; az -= uz * d; const l = Math.hypot(ax, ay, az); ax /= l; ay /= l; az /= l; }
    const bx = ay * uz - az * uy, by = az * ux - ax * uz, bz = ax * uy - ay * ux;
    M[i] = ax * r; M[i + 1] = ay * r; M[i + 2] = az * r; M[i + 3] = 0; M[i + 4] = dx; M[i + 5] = dy; M[i + 6] = dz; M[i + 7] = 0; M[i + 8] = bx * r; M[i + 9] = by * r; M[i + 10] = bz * r; M[i + 11] = 0;
    M[i + 12] = x1; M[i + 13] = y1; M[i + 14] = z1; M[i + 15] = 1; color(p, p.n++, c, k === undefined ? 1 : k);
  }
  // body parts: local space faces +x, up is y, right is +z. B = where the body stands, s = size, th = swing forward
  const B = { x: 0, y: 0, z: 0, c: 1, s: 0, k: 1 };
  function part(p, lx, ly, lz, th, sx, sy, sz, c, k) {
    if (p.n >= p.max) return; const M = p.M, i = p.n * 16, S = B.k, ca = B.c, sa = B.s, ct = th ? Math.cos(th) : 1, st = th ? Math.sin(th) : 0;
    M[i] = sx * S * ct * ca; M[i + 1] = sx * S * st; M[i + 2] = sx * S * ct * sa; M[i + 3] = 0;
    M[i + 4] = -sy * S * st * ca; M[i + 5] = sy * S * ct; M[i + 6] = -sy * S * st * sa; M[i + 7] = 0;
    M[i + 8] = -sz * S * sa; M[i + 9] = 0; M[i + 10] = sz * S * ca; M[i + 11] = 0;
    M[i + 12] = B.x + S * (lx * ca - lz * sa); M[i + 13] = B.y + S * ly; M[i + 14] = B.z + S * (lx * sa + lz * ca); M[i + 15] = 1;
    color(p, p.n++, c, k === undefined ? 1 : k);
  }
  const wx = (lx, lz) => B.x + B.k * (lx * B.c - lz * B.s), wz = (lx, lz) => B.z + B.k * (lx * B.s + lz * B.c);

  // ---- textures ----
  function radial(stops) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [o, s] of stops) g.addColorStop(o, s); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c);
  }
  // ---- set up once ----
  function init() {
    cv = document.createElement('canvas'); cv.id = 'gl'; cv.style.cssText = 'position:fixed;left:0;top:0;display:none;pointer-events:none;z-index:-1';
    const main = document.getElementById('c'); main.parentNode.insertBefore(cv, main);
    R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); bad = true; });      // back to the 2D view rather than a black screen
    R.debug.onShaderError = (gl, prog) => { bad = true; console.error('3D is not possible on this device: ' + gl.getProgramInfoLog(prog)); };      // V25: a graphics driver that refuses our shaders: 2D, not invisible people
    cv.addEventListener('webglcontextrestored', () => { bad = false; W = H = 0; });          // (phones drop it when the app is in the background)
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
    scene = new T.Scene(); scene.background = new T.Color('#0a1430'); scene.fog = new T.Fog('#0a1430', 1000, 2400);
    cam = new T.PerspectiveCamera(LOOK.fov, 1, 40, 6000);
    hemi = new T.HemisphereLight('#7f9be0', '#2b3358', 1.15); scene.add(hemi);
    moon = new T.DirectionalLight('#a9c4ff', 1.35); moon.castShadow = true; moon.shadow.mapSize.set(PHONE ? 1024 : 2048, PHONE ? 1024 : 2048); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 1.2;
    const sc = moon.shadow.camera; sc.left = sc.bottom = -820; sc.right = sc.top = 820; sc.near = 100; sc.far = 2300; scene.add(moon, moon.target);
    lamp = new T.PointLight('#ffd6a0', 200, 520, 1); flash = new T.PointLight('#ffb950', 0, 340, 1); scene.add(lamp, flash);

    FX = typeof World3DFX === 'function' ? World3DFX(T, { hash, col }) : null;      // V32: surfaces, lamp shadows, mirror floors, colour grade. Without that file the view draws as in V31
    MOOD = World3DMood(T, { col, hash, sheet, uCam, LOOK, FX }); ENV = World3DEnv(T, { FX, col, hash, paint, at, merge, lam, seeThrough, scene, MOOD }); GUNS = World3DGuns(T, paint, merge); if (typeof Loadout !== 'undefined') Loadout.gun(T, GUNS); loadModels();

    // falling snow
    const n = 420, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = hash(i) * 1600; pos[i * 3 + 1] = hash(i + 0.5) * 600; pos[i * 3 + 2] = hash(i + 0.7) * 1400; }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
    snow = new T.Points(sg, new T.PointsMaterial({ color: '#ffffff', size: 5, sizeAttenuation: true, transparent: true, opacity: 0.85, map: radial([[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,.7)'], [1, 'rgba(255,255,255,0)']]), depthWrite: false })); snow.frustumCulled = false; scene.add(snow);

    // pools
    const body = MOOD.patch(lam({}), { thing: 1 }), shiny = new T.MeshBasicMaterial({}), S = { cast: true };
    const sph = (r, a, b) => new T.SphereGeometry(r, a || 12, b || 9);
    P.belt = Pool(new T.CylinderGeometry(6.5, 6.5, 2.2, 10).scale(0.9, 1, 1.05), body, 40);
    P.party = Pool(at(new T.ConeGeometry(4.4, 11, 8), 0, 13, 0), body, 80);
    P.stick = Pool(at(new T.CylinderGeometry(1, 1, 1, 7), 0, 0.5, 0), body, 400, S);
    P.box = Pool(new T.BoxGeometry(1, 1, 1), body, 700, S); P.ball = Pool(sph(1, 10, 8), body, 320, S);
    P.gem = Pool(new T.OctahedronGeometry(1), shiny, 240);
    P.dart = Pool(merge([paint(at(new T.CylinderGeometry(1.5, 1.5, 7, 6).rotateZ(Math.PI / 2), -1.6, 0, 0), '#e23434'), paint(at(new T.CylinderGeometry(1.75, 1.75, 3, 6).rotateZ(Math.PI / 2), 3.4, 0, 0), '#35d84a')]), lam({ vertexColors: true, emissive: '#241010' }), 620);
    P.dartC = Pool(merge([paint(at(new T.CylinderGeometry(1.5, 1.5, 7, 6).rotateZ(Math.PI / 2), -1.6, 0, 0), '#2f74d8'), paint(at(new T.CylinderGeometry(1.75, 1.75, 3, 6).rotateZ(Math.PI / 2), 3.4, 0, 0), '#ff7a1c')]), lam({ vertexColors: true, emissive: '#101824' }), 240);      // Late for Class: blue foam, orange tip
    P.fx = Pool(new T.BoxGeometry(1, 1, 1), shiny, 420);
    P.guns = {}; const gm = MOOD.patch(lam({ vertexColors: true, emissive: '#14141c' }), { rim: 1 }); for (const id in GUNS) P.guns[id] = Pool(GUNS[id].geo, gm, 26, S);
    const flat = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), add = (map, o) => new T.MeshBasicMaterial(Object.assign({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }, o));
    P.print = Pool(new T.CircleGeometry(1, 7).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false }), 330, { order: 1 });
    P.blob = Pool(flat.clone(), new T.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,.55)'], [0.6, 'rgba(0,0,0,.3)'], [1, 'rgba(0,0,0,0)']]), color: '#0a1230', transparent: true, depthWrite: false }), 320, { order: 2 });
    P.glow = Pool(flat, add(radial([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,.42)'], [1, 'rgba(255,255,255,0)']])), 420, { order: 3 });
    P.ring = Pool(new T.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), add(null, { side: T.DoubleSide }), 60, { order: 4 });
    P.ring2 = Pool(new T.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: 0.88, depthWrite: false, side: T.DoubleSide }), 60, { order: 4 });   // solid colour, so gold and green stay readable on snow
    P.halo = Pool(new T.PlaneGeometry(2, 2).rotateX(-LOOK.pitch), add(P.glow.m.material.map), 420, { order: 6 });          // glows that face the camera
    P.beam = Pool(at(new T.CylinderGeometry(1, 1, 1, 8, 1, true), 0, 0.5, 0), add(null), 16, { order: 6 });
    P.tor = Pool(sph(1, 14, 8), new T.MeshLambertMaterial({ transparent: true, opacity: 0.42, depthWrite: false }), 24, { order: 5 });
    P.puff = Pool(sph(1, 14, 10), add(null, { opacity: 0.55 }), 14, { order: 5 });
    P.mist = Pool(new T.PlaneGeometry(2, 2).rotateX(-LOOK.pitch), add(MOOD.cloudPic(), { depthTest: false }), 260, { order: 6 });
    P.cone = Pool(at(new T.CylinderGeometry(0.07, 1, 1, 20, 1, true), 0, 0.5, 0), MOOD.cone(), 60, { order: 5 });
    if (FX) P.shade = Pool(at(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 0.42, 0, 0), FX.shade(), 400, { order: 2 });
    P.icon = {};
  }
  function iconPool(id) {                                 // pickups: the little pixel icons, standing up and facing the camera
    if (P.icon[id]) return P.icon[id];
    const t = new T.CanvasTexture(iconCanvas(id)); t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace;
    return (P.icon[id] = Pool(new T.PlaneGeometry(1, 1).rotateX(-0.45), new T.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: T.DoubleSide }), 60));
  }

  // the mood of the stage: sky, moonlight, how dark
  let NG = 1, moodAt = 1, up3 = 0, snowCover = null;
  function mood(g) {                                      // V28: colours and strengths per map are in world3d-mood.js
    NG = wxNight(g); moodAt = NG; env.lamp = g.stage.indoor ? 0.75 : 1 - (1 - NG) * 0.9; LOOK.model = 1.15 + 0.6 * NG;           // people stand out a little more in the dark
    MOOD.light(g, NG, { scene, hemi, moon });
  }

  // ---- people ----
  function step(e) {                                      // how far they walked since last frame (same bookkeeping as the sprites)
    if (e.lx === undefined || !(e.wp >= 0)) { e.lx = e.x; e.ly = e.y; e.wp = 0; e.moving = 0; }   // (V21: no walk phase yet = NaN = only the boots were drawn)
    const m = Math.hypot(e.x - e.lx, e.y - e.ly); if (m > 0.25 && m < 40) { e.wp += m * 0.085; e.moving = 6; e.fa = Math.atan2(e.y - e.ly, e.x - e.lx); } else if (e.moving > 0) e.moving--; e.lx = e.x; e.ly = e.y;
    return Math.min(1, (e.moving || 0) / 4);
  }
  const WHITE = [2.2, 2.2, 2.2];
  // V21: the chibi models (world3d-models.js, made in Blender by art/export-models.py). Each character is a few rigid parts
  // - head, face, body, arms, legs, headband - and every part is an instanced pool made the first time somebody needs it.
  const U = 21.1, CH = {}, CP = []; let MV = null, MI = null, MMAT = null;       // U: Blender units -> body units
  function loadModels() {
    const D = MODELS3D, raw = (b) => { const t = atob(b), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a.buffer; };
    MV = new DataView(raw(D.v)); MI = new Uint16Array(raw(D.i)); if (typeof CAMPUS === 'undefined' || typeof Cast !== 'undefined') D.v = D.i = null;
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const im = new Image(); im.onload = () => { c.getContext('2d').drawImage(im, 0, 0); tex.needsUpdate = true; }; im.src = D.img; MMAT = MOOD.patch(lam({ vertexColors: true, map: tex }), { rim: 1 });
  }
  const LIN = new Float32Array(256).map((_, i) => Math.pow(i / 255, 2.2));      // sRGB byte -> linear
  function partGeo([v0, vn, i0, n]) {
    const p = new Float32Array(vn * 3), no = new Float32Array(vn * 3), c = new Float32Array(vn * 3), u = new Float32Array(vn * 2);
    for (let i = 0; i < vn; i++) { const o = (v0 + i) * 16; for (let k = 0; k < 3; k++) { p[i * 3 + k] = MV.getInt16(o + k * 2, true) / 8192 * U; no[i * 3 + k] = MV.getInt8(o + 6 + k) / 127; c[i * 3 + k] = LIN[MV.getUint8(o + 9 + k)]; } for (let k = 0; k < 2; k++) u[i * 2 + k] = MV.getUint16(o + 12 + k * 2, true) / 65535; }
    const g = new T.BufferGeometry(), A = (a, k) => new T.BufferAttribute(a, k); g.setAttribute('position', A(p, 3)); g.setAttribute('normal', A(no, 3)); g.setAttribute('color', A(c, 3)); g.setAttribute('uv', A(u, 2)); g.setIndex(A(MI.slice(i0, i0 + n), 1)); return g;
  }
  // Parts that always move together are one mesh, so a horde needs fewer draws: 'look' = head + face, 'daze' = head + stunned
  // face, 'xmas' = Santa-hat head + face, 'top' = body + jacket. The headband is the same one for everybody with hair.
  const PAIR = { look: ['head', 'face'], daze: ['head', 'faceS'], xmas: ['X', 'face'], top: ['body', 'shell'] }, OWNBAND = { tank: 1, bfz: 1, mallsanta: 1, zanta: 1, zena: 1, sapper: 1, gingerbread: 1, dean: 1 };
  function chr(id, part) {                                // the pool of one part of one character (null: it has none)
    let c = CH[id]; if (!c) c = CH[id] = {}; if (c[part] !== undefined) return c[part];
    if (part === 'band' && !OWNBAND[id] && id !== 'basic0' && MODELS3D.c[id] && MODELS3D.c[id].p.band) return (c[part] = chr('basic0', 'band'));
    const d = MODELS3D.c[id], two = PAIR[part]; let q;
    if (two) { const X = MODELS3D.c[id + 'X'], L = two.map((k) => (k === 'X' ? (X || d).p.head : d.p[k] || (k === 'faceS' ? d.p.face : null))).filter(Boolean); q = L.length > 1 ? L : L[0]; } else q = d && d.p[part];
    if (!q) return (c[part] = null);
    const max = id.startsWith('basic') || part === 'aband' ? (part === 'band' ? 280 : 140) : id.startsWith('p_') || C0.zombies.types[id] ? 60 : 26;
    c[part] = Pool(two && Array.isArray(q[0]) ? T.mergeGeometries(q.map(partGeo)) : partGeo(q), MMAT, part === 'leg' ? max * 2 : max, { cast: part !== 'face' && part !== 'faceS' }); CP.push(c[part]); return c[part];
  }
  // little 3 x 4 matrices, columns X Y Z and the place: a joint = its parent, moved, swung forward (th), turned out sideways (be)
  const J = () => new Float64Array(12), Rt = J(), Bd = J(), Hd = J(), Lm = J(), Tm = J();
  function root(o, x, y, z, a, k) { const c = Math.cos(a), s = Math.sin(a); o[0] = k * c; o[1] = 0; o[2] = k * s; o[3] = 0; o[4] = k; o[5] = 0; o[6] = -k * s; o[7] = 0; o[8] = k * c; o[9] = x; o[10] = y; o[11] = z; return o; }
  function joint(o, A, x, y, z, th, be) {
    const c = th ? Math.cos(th) : 1, s = th ? Math.sin(th) : 0, C = be ? Math.cos(be) : 1, S = be ? Math.sin(be) : 0, d = -s * C, e = c * C, g = s * S, h = -c * S;
    const X0 = A[0], X1 = A[1], X2 = A[2], Y0 = A[3], Y1 = A[4], Y2 = A[5], Z0 = A[6], Z1 = A[7], Z2 = A[8];
    o[9] = A[9] + X0 * x + Y0 * y + Z0 * z; o[10] = A[10] + X1 * x + Y1 * y + Z1 * z; o[11] = A[11] + X2 * x + Y2 * y + Z2 * z;
    o[0] = X0 * c + Y0 * s; o[1] = X1 * c + Y1 * s; o[2] = X2 * c + Y2 * s; o[3] = X0 * d + Y0 * e + Z0 * S; o[4] = X1 * d + Y1 * e + Z1 * S; o[5] = X2 * d + Y2 * e + Z2 * S; o[6] = X0 * g + Y0 * h + Z0 * C; o[7] = X1 * g + Y1 * h + Z1 * C; o[8] = X2 * g + Y2 * h + Z2 * C;
    return o;
  }
  const slide = (o, y) => { o[9] += o[3] * y; o[10] += o[4] * y; o[11] += o[5] * y; };       // the same joint, moved along its own "up"
  function inst(p, A, c, k) {
    if (!p || p.n >= p.max) return; const M = p.M, i = p.n * 16;
    M[i] = A[0]; M[i + 1] = A[1]; M[i + 2] = A[2]; M[i + 3] = 0; M[i + 4] = A[3]; M[i + 5] = A[4]; M[i + 6] = A[5]; M[i + 7] = 0; M[i + 8] = A[6]; M[i + 9] = A[7]; M[i + 10] = A[8]; M[i + 11] = 0; M[i + 12] = A[9]; M[i + 13] = A[10]; M[i + 14] = A[11]; M[i + 15] = 1;
    color(p, p.n++, c, k);
  }
  // A whole character is ONE mesh (one draw, one more for its shadow): every vertex knows its limb (aB.x: legs, body, arms, head)
  // and which optional piece it belongs to (aB.y: 0 always, 1 jacket, 2 face, 3 stunned face, 4 headband, 5 arm bandana).
  // Where the limbs are goes into one small float texture, 20 texels a person: 6 limbs x 3, then brightness + the pieces shown.
  const FIG = {}, FL = [], FROW = 51, FMAX = FROW * 12; let PT = null, PD = null, FM = null, FS = null, pN = 0;
  const POSE = 'attribute vec2 aB; attribute float aSlot; uniform highp sampler2D uPose; mat4 boneM; float boneK;\n#define instanceMatrix boneM\n', POSE2 = 'void main() {\n int sl = int(aSlot + 0.5); ivec2 po = ivec2((sl % 51) * 20, sl / 51); vec4 pq = texelFetch(uPose, po + ivec2(18, 0), 0); boneK = pq.x;\n'
    + ' if (aB.y > 0.5 && ((int(pq.y + 0.5) >> int(aB.y - 0.5)) & 1) == 0) boneM = mat4(1e-4, 0., 0., 0., 0., 1e-4, 0., 0., 0., 0., 1e-4, 0., 0., -9999., 0., 1.);\n'
    + ' else { po.x += int(aB.x + 0.5) * 3; vec4 bX = texelFetch(uPose, po, 0), bY = texelFetch(uPose, po + ivec2(1, 0), 0), bZ = texelFetch(uPose, po + ivec2(2, 0), 0); boneM = mat4(bX.xyz, 0., bY.xyz, 0., bZ.xyz, 0., bX.w, bY.w, bZ.w, 1.); }\n';
  function posed(mat) { mat.onBeforeCompile = (s) => { s.uniforms.uPose = { value: PT }; s.vertexShader = POSE + s.vertexShader.replace('void main() {', POSE2).replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\n vColor.rgb *= boneK;\n#endif'); }; return mat; }
  function fig(id, santa) {
    const key = santa ? id + ' X' : id; if (FIG[key]) return FIG[key];
    if (!PT) {
      PD = new Float32Array(1024 * 12 * 4); PT = new T.CanvasTexture({ data: PD, width: 1024, height: 12 }); PT.isCanvasTexture = false; PT.isDataTexture = true; PT.format = 1023; PT.type = 1015;      // = a DataTexture (RGBA, float), which our three.js build leaves out
      PT.flipY = false; PT.generateMipmaps = false; PT.magFilter = PT.minFilter = T.NearestFilter; FM = posed(lam({ vertexColors: true, map: MMAT.map })); FS = posed(new T.MeshBasicMaterial({ fog: false }));
    }
    const C = MODELS3D.c, p = C[id].p, X = santa && C[id + 'X'], L = [], add = (q, limb, piece, k) => {
      if (!q) return; const g = partGeo(q), n = q[1], a = new Float32Array(n * 2), c = g.attributes.color.array; for (let i = 0; i < n; i++) { a[i * 2] = limb; a[i * 2 + 1] = piece; } if (k) for (let i = 0; i < c.length; i++) c[i] *= k;
      g.setAttribute('aB', new T.BufferAttribute(a, 2)); L.push(g);
    };
    add(p.leg, 0, 0); add(p.leg, 1, 0); add(p.body, 2, 0); add(p.shell, 2, 1); add(p.armL, 3, 0); add(p.armR, 4, 0); add((X || C[id]).p.head, 5, 0); add(p.face, 5, 2); add(p.faceS, 5, 3);
    if (p.band) add(OWNBAND[id] ? p.band : C.basic0.p.band, 5, 4, 1.1); if (p.aband) add(C.survivor.p.aband, 3, 5, 1.1);          // (only humans have one)
    const geo = T.mergeGeometries(L), max = id.startsWith('basic') ? 200 : 80, sl = new T.InstancedBufferAttribute(new Float32Array(max), 1); sl.setUsage(T.DynamicDrawUsage); geo.setAttribute('aSlot', sl); for (const g of L) g.dispose();
    const m = new T.InstancedMesh(geo, FM, max); m.userData.people = 1; m.customDepthMaterial = FS; m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m);
    const q = FIG[key] = { m, sl, S: sl.array, n: 0, max, dz: p.faceS ? 4 : 2 }; FL.push(q); return q;
  }
  function limb(o, A) { PD[o] = A[0]; PD[o + 1] = A[1]; PD[o + 2] = A[2]; PD[o + 3] = A[9]; PD[o + 4] = A[3]; PD[o + 5] = A[4]; PD[o + 6] = A[5]; PD[o + 7] = A[10]; PD[o + 8] = A[6]; PD[o + 9] = A[7]; PD[o + 10] = A[8]; PD[o + 11] = A[11]; }
  function flushFigs() {
    for (const q of FL) { const m = q.m; m.count = q.n; m.visible = q.n > 0; if (q.n) { q.sl.clearUpdateRanges(); q.sl.addUpdateRange(0, q.n); q.sl.needsUpdate = true; } q.n = 0; }
    if (pN) { PT.clearUpdateRanges(); for (let r = 0; r * FROW < pN; r++) PT.addUpdateRange(r * 4096, Math.min(FROW, pN - r * FROW) * 80); PT.needsUpdate = true; } pN = 0;
  }
  const ONE = [1, 1, 1], HOT = [3, 3, 3], WARM = [1.35, 1.35, 1.35], GZ = -6.2;       // GZ: which side the blaster is on
  // o: { arms: pose|down|aim|up|cheer|walk, bare (headband off), dazed, band (a human's arm bandana), vest, santa, flash, dim, lift, lean, tilt, wob, kick (legs) }
  function person(id, x, z, a, size, walk, phase, o) {
    const D = MODELS3D.c[id] || MODELS3D.c[id = 'ally0'], A = D.a, big = A[6], q = (o.dim === undefined ? 1 : o.dim) * LOOK.model, tint = o.flash === true ? HOT : o.flash ? WARM : ONE;
    const sw = Math.sin(phase * Math.PI) * (o.kick || 0.75) * walk, hop = Math.abs(Math.cos(phase * Math.PI)) * 1.6 * walk, tilt = o.tilt || 0, lean = o.lean === undefined ? A[4] : o.lean, back = o.lean === undefined ? A[5] : 0; size *= LOOK.people;
    B.x = x; B.z = z; B.y = (o.lift || 0) + up3; B.k = size; B.c = Math.cos(a); B.s = Math.sin(a); root(Rt, x, B.y, z, a, size); B.y += hop * size;
    const F = fig(id, !!o.santa), full = pN >= FMAX - 1 || F.n >= F.max, sl = full ? FMAX - 1 : pN, po = (Math.floor(sl / FROW) * 1024 + (sl % FROW) * 20) * 4; if (!full) F.S[F.n++] = pN++;       // (too many: worked out, not drawn)
    const hz = (big ? 0.22 : 0.135) * U, hy = (big ? 0.42 : 0.5) * U;
    limb(po, joint(Tm, Rt, 0, hy, hz, sw, 0)); limb(po + 12, joint(Tm, Rt, 0, hy, -hz, -sw, 0));
    joint(Bd, Rt, 0, 0.5 * U + hop, 0, -lean, tilt); slide(Bd, -0.5 * U); joint(Hd, Bd, 0, 1.08 * U, 0, back, -0.6 * tilt); slide(Hd, -1.08 * U);
    limb(po + 24, Bd); if (o.vest) inst(chr(o.vest, 'shell'), Bd, tint, q * (o.vestDim || 1));
    // arms: L is the one with the bandana (+z), R holds the blaster
    let lt = A[0], ls = A[1], rt = A[2], rs = A[3]; const m = o.arms, w = o.wob || 0;
    if (m === 'pose') { lt += w; rt -= w; } else if (m === 'down') { lt = -sw * 0.6; rt = sw * 0.6; ls = rs = 0.3; } else if (m === 'aim') { rt = 1.38; rs = 0.02; lt = 1.3; ls = -0.44; } else if (m === 'up') { lt = rt = 2.75; ls = rs = 0.1; } else if (m === 'cheer') { lt = rt = 2.6 + Math.sin(phase * 6) * 0.3; ls = rs = 0.2; }
    else if (m === 'walk') { lt = -sw * 0.9; ls = 0.3; if (rs < 1) { rt = sw * 0.9; rs = 0.3; } }        // (the Sock Ninja keeps his sock up)
    const sz = (big ? 0.6 : 0.285) * U, sy = (big ? 1.08 : 1.03) * U, sx = (big ? -0.02 : -0.01) * U;
    joint(Lm, Bd, sx, sy, sz, lt, -ls); limb(po + 36, Lm);
    joint(Tm, Bd, sx, sy, -sz, rt, rs); limb(po + 48, Tm); limb(po + 60, Hd);
    PD[po + 72] = tint[0] * q; PD[po + 73] = (o.vest ? 0 : 1) + (o.dazed && !o.santa ? F.dz : 2) + (o.bare ? 0 : 8) + (o.band ? 16 : 0);
    if (o.party) part(P.party, 0, 34.5, 0, 0, 1, 1, 1, col(o.party), 1.1);
    if (quality < 2) put(P.blob, x, 0.5, z, 15 * size, 1, 12 * size, 0, WHITE, 1);
  }
  const prop = (id, F, x, y, z, th, be, k) => inst(chr(id, 'all'), joint(Tm, F, x * U, y * U, z * U, th || 0, be || 0), ONE, (k || 1) * LOOK.model);
  function gun(id, kick) { const p = P.guns[id] || P.guns.outlaw; if (p && !UI.noGuns) part(p, 9.6 - (kick || 0) * 0.9, 20.4, GZ, (kick || 0) * 0.025, 0.78, 0.78, 0.78, WHITE, 0.45); }
  const sizeOf = (r) => (r >= 30 ? 2 : r >= 18 ? 1.5 : 1);
  const allyId = (h) => h.body || (typeof CAMPUS === 'undefined' ? h.char || 'ally' + (Math.abs(h.look | 0) % 8) : (h.body = h.char || 'ally' + (Math.abs(h.look | 0) % 8)));
  const vestOf = (team, n) => (team ? 'v' + team + (Math.abs(n | 0) % 4) : null);
  const glow = (c, x, z, r, k) => { if (NG > 0.15) put(P.glow, x, 0.9, z, r, 1, r, 0, col(c), (k === undefined ? 1 : k) * NG); }, halo = (c, x, y, z, r, k) => put(P.halo, x, y, z, r, r, r, 0, col(c), k), ring = (c, x, z, r, k) => { k = k === undefined ? 0.9 : k; k > 0.6 ? put(P.ring2, x, 1.2, z, r, 1, r, 0, col(c), 1) : put(P.ring, x, 1.2, z, r, 1, r, 0, col(c), k); };
  function stars(x, y, z, t, n) { y *= LOOK.people; for (let k = 0; k < n; k++) { const a = t * 5 + k * 6.283 / n; put(P.gem, x + Math.cos(a) * 13, y, z + Math.sin(a) * 13, 2.6, 2.6, 2.6, t * 3, col('#ffd166'), 1); } }

  const L4 = (walk, still) => (still ? 0 : walk);
  function zombie(g, z, t) {
    const def = C0.zombies.types[z.type], ty = z.type, out = z.state === 'out' || z.state === 'circling', walk = step(z), s = sizeOf(z.r) * (ty === 'fast' ? 0.92 : ty === 'demon' ? 1.06 : z.elite ? 1.1 : 1) * (ty === 'tank' ? 1.08 : ty === 'jack' ? 0.95 : 1);
    const stun = z.stun > 0, off = out || stun, hop = z.conga && !stun && z.state === 'active' ? Math.abs(Math.sin(t * 7 + z.ci * 0.9)) * 11 : 0, wave = z.conga ? t * 1.2 + z.ci : z.wp, id = z.body || (ty === 'basic' ? 'basic' + (z.sk | 0) : ty), boom = z.state === 'planted';
    const o = { bare: off, dazed: stun, arms: z.conga && !stun ? 'cheer' : off ? 'down' : 'pose', wob: Math.sin(z.wp * 2.2 + s * 9) * (ty === 'fast' ? 0.12 : ty === 'shield' || ty === 'sapper' || ty === 'noodle' ? 0.03 : 0.2), flash: z.flash > 0, dim: out ? 0.62 : z.tucked ? 0.6 : 1, lift: hop, party: z.hat || (z.conga ? ['#ff8cf0', '#ffd166', '#7bf0a0', '#9bd1ff'][z.ci % 4] : null) };
    if (z.body && !off) { ring(z.troll.color, z.x, z.y, z.r + 7, 0.7); }
    if (z.team && ty !== 'tank') { o.vest = vestOf(z.team, z.sk); o.vestDim = off ? 0.75 : 0.6; }
    if (off) o.lean = stun ? 0.12 : 0; else if (z.lw > 0) o.lean = 0.42; else if (ty === 'basic') o.lean = 0.1;
    if (ty === 'jack' && !off) { const k = Math.sin(t * 2.6 + z.sk); o.tilt = k * 0.27; o.lean = 0.12 + 0.08 * Math.sin(t * 1.9); o.wob = k * 0.75; }                 // stumbling
    if (ty === 'boomer' && !off) { o.kick = 1.1; if (boom) { o.lift = Math.abs(Math.sin(t * 9)) * 3; o.lean = 0; } }                                       // knees up, like a drum major
    person(id, z.x, z.y, z.face, s, L4(walk, boom), wave, o);
    if (out) return;
    if (ty === 'noodle') { const v = z.swipeT > 0 ? 0 : Math.sin(z.wiggle * 0.6); root(Hd, z.x, B.y, z.y, z.face + v * 0.45, B.k); prop('p_noodle', Hd, 0, 0, 0, Math.sin(z.wiggle * 0.9) * 0.05); }
    if (z.shield) prop('p_shield', Bd, 0, 0, 0);
    if (ty === 'boomer') { if (boom) { prop('p_staff', Bd, 0.47, 0.9, 0.72, 0, -1.5708); ring('#ff7a00', z.x, z.y, def.ringR); glow('#ff7a00', z.x, z.y, 130, 0.5 + 0.2 * Math.sin(t * 6)); } else if (!stun) prop('p_staff', Bd, 0.47, 0.3 + 0.1 * Math.abs(Math.sin(z.wp * Math.PI)), -0.28, -0.06); }
    if (ty === 'spitter' && !stun) { const w = z.wind > 0 ? 1 - z.wind / 0.6 : 0; if (!(z.spitCd > C0.zombies.types.spitter.spit.cooldownSec * 0.75)) prop('p_ball', Bd, 0.52 - w * 0.6, 0.9 + w * 1.15, 0); }
    if (z.type === 'demon') glow('#b04dff', z.x, z.y, 60, 0.5 + 0.15 * Math.sin(t * 7));
    if (z.elite) { ring('#ffd166', z.x, z.y, z.r + 14, 0.7 + 0.2 * Math.sin(t * 6)); glow('#ffd166', z.x, z.y, 60, 0.4); put(P.box, z.x, 88 + Math.sin(t * 3) * 3, z.y, 15, 11, 11, t, col('#c8102e')); put(P.box, z.x, 88 + Math.sin(t * 3) * 3, z.y, 4, 12, 12, t, col('#ffd166')); }
    if (z.swipeT > 0 || z.lw > 0) glow('#ff3b3b', z.x + Math.cos(z.face) * 20, z.y + Math.sin(z.face) * 20, 34, 0.7);
    if (z.frozen > 0) put(P.ball, z.x, 16, z.y, z.r + 7, 24, z.r + 7, 0, col('#bfe8ff'));
    if (stun) stars(z.x, 50 * s, z.y, t, 3);
  }
  // V27: stage 3 bosses glow, stage 4 bosses have an aura; the blue bubble is the shield
  function bossLook(b, t, s) {
    if (b.tier > 0 && !b.gen) {
      const c = b.tier > 1 ? '#c14dff' : '#ffb03a', u = 0.5 + 0.5 * Math.sin(t * 3);
      halo(c, b.x, 34 * s, b.y, 62 * s, 0.2 + 0.08 * u); glow(c, b.x, b.y, 130, 0.6 + 0.2 * u);
      if (b.tier > 1) { ring(c, b.x, b.y, b.r + 22 + 7 * u, 0.8); for (let i = 0; i < 6; i++) { const a = t * 1.6 + i * 1.047, q = b.r + 26; halo(i % 2 ? '#ff5ad0' : c, b.x + Math.cos(a) * q, 10 + ((t * 26 + i * 11) % 60) * s * 0.7, b.y + Math.sin(a) * q, 9, 0.8); } }
    }
  }
  const BOSSSIZE = { zena: 1.5, bfz: 2.5, gingerbread: 1.5, mod: 1.5, oz: 1, mallsanta: 2.4, krampus: 1.7 };
  function boss(b, t) {
    const s = b.boss === 'gingerbread' && b.gen ? (b.gen === 1 ? 1 : 0.75) : BOSSSIZE[b.boss] || 1.5, walk = step(b), a = b.act === 'wind' || b.act === 'crouch' ? b.face : b.fa !== undefined && b.boss !== 'krampus' ? b.fa : b.face, B0 = C0.bosses[b.boss] || {};
    if (b.hidden) { halo('#9fc4ff', b.x, 30, b.y, 40, 0.12 + 0.06 * Math.sin(t * 9)); return; }
    if (b.boss === 'krampus' && !Theme.xmas) { golfCart(b, t); return; }
    bossLook(b, t, s);
    const stun = b.stun > 0, hands = b.boss === 'krampus' && b.act !== 'hunt', charge = b.boss === 'zena' && (b.act === 'charge' || b.act === 'wind');
    person(b.boss, b.x, b.y, a, s, walk, b.wp, { arms: stun || hands ? 'down' : 'pose', bare: stun, dazed: stun, wob: Math.sin((b.wp || 0) * 2.2) * 0.15, flash: b.flash > 0 ? 0.3 : 0, dim: stun ? 0.8 : 1, lift: b.lift || 0, lean: stun ? 0.1 : charge ? 0.5 : undefined });
    glow(b.boss === 'krampus' ? '#ff2b2b' : '#ff7a2a', b.x, b.y, 110, 0.4 + 0.1 * Math.sin(t * 4));
    if (b.boss === 'bfz' && !stun) { const v = Math.sin(b.swing || t * 4); root(Hd, b.x, B.y, b.y, a + v * 0.35, B.k); prop('p_noodles', Hd, 0, 0, 0, -0.12 + 0.12 * Math.cos(t * 3)); }
    if (b.boss === 'zena' && b.act === 'wind') { const Ln = b.speed * B0.chargeMult * B0.chargeSec + b.r; for (let i = 0; i < 10; i++) glow('#ff3b3b', b.x + b.cx * Ln * i / 10, b.y + b.cy * Ln * i / 10, b.r * 1.6, 0.8); }
    if (b.act === 'wind' || b.act === 'crouch') ring('#ff3b3b', b.x, b.y, b.r + 14, 0.5 + 0.5 * Math.sin(t * 40));
    if (b.boss === 'mod') { if (b.act === 'warn') { const k = b.actT / B0.warnSec; ring('#ffffff', b.x, b.y, 60 + 600 * k, 0.5 + 0.4 * Math.sin(t * 30)); } }
    if (b.boss === 'krampus' && b.act === 'hunt' && b.victim) for (let i = 1; i < 9; i++) glow('#ff3b3b', b.x + (b.victim.x - b.x) * i / 9, b.y + (b.victim.y - b.y) * i / 9, 12, 0.6);
    if (b.stun > 0) stars(b.x, 46 * s, b.y, t, 4);
  }
  // CampuZ Zecurity's golf cart: he drives, whoever he caught sits in the back
  function golfCart(b, t) {
    const a = b.face, jig = Math.sin(t * 22) * 0.7, on = Math.floor(t * 7) % 2; B.x = b.x; B.z = b.y; B.y = jig; B.k = LOOK.people; B.c = Math.cos(a); B.s = Math.sin(a);
    inst(chr('cart', 'all'), root(Rt, b.x, jig, b.y, a, LOOK.people), b.flash > 0 ? WARM : ONE, LOOK.model);
    for (const q of [-1, 1]) part(P.box, -20.7, 74.4, q * 5.7, 0, 6, 5, 9.5, col((q > 0) === !!on ? '#ff3030' : '#3080ff'), 2.2);
    glow(on ? '#ff3030' : '#3080ff', b.x, b.y, 130, 0.5); glow('#ffe9a0', b.x + Math.cos(a) * 90, b.y + Math.sin(a) * 90, 70, 0.5);
    if (b.act === 'hunt' && b.victim) for (let i = 1; i < 9; i++) glow('#ff3b3b', b.x + (b.victim.x - b.x) * i / 9, b.y + (b.victim.y - b.y) * i / 9, 12, 0.6);
    if (quality < 2) put(P.blob, b.x, 0.5, b.y, 52, 1, 40, 0, WHITE, 1);
  }
  function human(g, h, t) {
    if (h.state === 'snatched' && !Theme.xmas) { const k = g.krampus; if (k) { const c = Math.cos(k.face), s = Math.sin(k.face), id = allyId(h); person(id, k.x - c * 36, k.y - s * 36, k.face + Math.PI + Math.sin(t * 5) * 0.4, 1.0, 0, t * 0.8, { arms: 'cheer', lift: 24, band: true }); } return; }
    if (h.state === 'snatched') { const k = g.krampus; if (k) { const id = allyId(h), s = 1.28; root(Hd, k.x - Math.cos(k.face) * 26, 16, k.y - Math.sin(k.face) * 26, t * 5, s); inst(chr(id, Theme.xmas ? 'xmas' : 'look'), Hd, ONE, LOOK.model); } return; }      // a head sticking out of the sack
    const walk = step(h), id = allyId(h), act = h.state === 'active', near2 = h.team && g.p.team === h.team;
    person(id, h.x, h.y, h.face || 0, 1, walk, h.wp, { santa: Theme.xmas, arms: act ? (UI.noGuns ? 'walk' : 'aim') : 'up', band: act, party: h.hat || null, vest: vestOf(h.team, h.look), dim: act ? 1 : 0.65 });
    if (act) gun(h.gun || 'outlaw', Math.max(0, h.kick || 0));
    if (h.possessed) glow('#b04dff', h.x, h.y, 48, 0.8);
    if (h.team && act) { ring(TEAM[h.team].color, h.x, h.y, h.r + 6, near2 ? 1 : 0.8); glow(TEAM[h.team].color, h.x, h.y, 34, near2 ? 0.5 : 0.3); }
    if (h.vip) ring('#ffd166', h.x, h.y, h.r + 9);
    if (h.state === 'tagged') glow('#7bdc7b', h.x, h.y, 34, 0.5);
    if (h.stunT > 0) stars(h.x, 50, h.y, t, 3);
    glow('#ffdca8', h.x, h.y, 80, 0.13);
  }
  function player(g, p, t) {
    const walk = step(p), blink = p.invuln > 0 && p.invuln < 100 && Math.floor(t * 12) % 2 ? 0.5 : 1;
    if (g.phase === 1) {
      const a = p.aimT > 0 ? p.aim : Math.atan2(p.dy, p.dx), id = g.run.char, ninja = typeof isNinja === 'function' && isNinja(g), b = C0.blasters[p.blaster].id;
      person(id, p.x, p.y, a, 1.04, walk, p.wp, { santa: Theme.xmas, arms: ninja || UI.noGuns ? 'walk' : 'aim', band: true, party: p.hat || null, vest: g.zdtm ? vestOf(p.team, 0) : null, dim: p.eff.cloak > 0 ? 0.6 : blink });
      if (!ninja) gun(b, p.kick); const muz = 9.6 + (GUNS[b] || GUNS.outlaw).len * 0.78;
      if (p.bcar && !ninja && b !== 'proton' && !UI.noGuns) part(P.box, muz + 4, 21, GZ, 0, 9 + p.bcar * 2, 4, 4, col('#ff7a1a'), 1.1);
      if (p.antidote) put(P.gem, p.x - 14, 46, p.y, 4, 5, 4, t * 2, col('#ff9ecb'), 1.1);
      if (g.zdtm && p.team) { ring(TEAM[p.team].color, p.x, p.y, p.r + 7, 1); glow(TEAM[p.team].color, p.x, p.y, 40, 0.5); }
      if (b === 'proton') { part(P.box, -9, 20, 0, 0, 7, 15, 13, col('#3b3f46')); part(P.box, -9, 27, 0, 0, 6, 5, 11, col('#ffd21a')); }
      if (p.carrying) part(P.box, 2, 50, 0, 0, 20, 15, 18, col('#9a6a3a'));
      if (p.kick > 0.45 && !ninja) { const m = muz + 2; halo('#ffcf6a', wx(m, GZ), GH, wz(m, GZ), 20 * p.kick, 1); glow('#ffb950', wx(m, GZ), wz(m, GZ), 90, p.kick * 0.55); }
      if (p.eff.cloak > 0) glow('#50dcff', p.x, p.y, 70, 0.9); if (p.eff.shield > 0) { ring('#78e6ff', p.x, p.y, p.r + 11 + Math.sin(t * 8) * 1.5); halo('#78e6ff', p.x, 26, p.y, 44, 0.35); } if (p.armor) ring('#9bb7ff', p.x, p.y, p.r + 6); if (p.martyrT > 0) ring('#ff3c3c', p.x, p.y, p.r + 14, 0.6 + 0.4 * Math.sin(t * 14));
      if (g.rallyT > 0) ['#c8ccd4', '#e0262b', '#2ecc40', '#2b6dff', '#ffd400'].forEach((c, i) => ring(c, p.x, p.y, 46 + i * 5 + Math.sin(t * 6 + i) * 3, 0.8));
      if (p.caneLvl > 0 && !(p.eff.cloak > 0)) { const len = C0.cane.length + C0.cane.lengthPerLevel * (p.caneLvl - 1), nC = g.evo && g.evo.cane ? 4 : 2; for (let k = 0; k < nC; k++) { const a2 = p.caneA + k * 6.2832 / nC, c = Math.cos(a2), s = Math.sin(a2);
        if (!Theme.xmas) { const e = len, bx = (r) => p.x + c * r, by = (r) => p.y + s * r; stick(P.stick, bx(10), 17, by(10), bx(18), 17, by(18), 2.2, col('#22252e')); stick(P.stick, bx(18) - s * 8, 17, by(18) + c * 8, bx(18) + s * 8, 17, by(18) - c * 8, 2.6, col('#ff8a00')); stick(P.stick, bx(18), 17, by(18), bx(e), 17, by(e), 3.8, col('#2b8fe0')); put(P.ball, bx(e), 17, by(e), 3.8, 3.8, 3.8, 0, col('#7cc4f0')); continue; }
        const n = Math.max(5, Math.round(len / 9)); for (let i = 1; i < n; i++) stick(P.stick, p.x + c * len * i / n, 17, p.y + s * len * i / n, p.x + c * len * (i + 1) / n, 17, p.y + s * len * (i + 1) / n, 3.3, col(i % 2 ? '#ffffff' : '#d01733')); } }
      if (p.stunT > 0) stars(p.x, 50, p.y, t, 3);
      ring('#ffd166', p.x, p.y, p.r + 3, 0.5);
    } else {
      const out = p.needBase && !g.sweep;
person('basic0', p.x, p.y, Math.atan2(p.dy, p.dx), 1.08, walk, p.wp, { bare: out, arms: out ? 'down' : 'pose', wob: Math.sin(p.wp * 2.2) * 0.2, party: p.hat || null, vest: g.zdtm ? vestOf(p.team, 0) : null, vestDim: 0.6, dim: out ? 0.6 : blink, lean: 0.1 }); ring('#8fd14f', p.x, p.y, p.r + 5);
      if (p.lid && !out) prop('p_shield', Bd, 0, 0, 0);      // campaign cards
      if (p.noodle && !out) { const f = Math.atan2(p.dy, p.dx); root(Hd, p.x, B.y, p.y, f + Math.sin(t * 5) * 0.3, B.k); prop('p_noodle', Hd, 0, 0, 0, Math.sin(t * 7) * 0.05); }
    }
  }

  // Terra-Scout: a small drone tank. Tracks and hull turn with the way it drives, the blaster follows its target
  function scout(s) {
    const box = (x, y, z, sx, sy, sz, c, k) => part(P.box, x, y, z, 0, sx, sy, sz, col(c), k); B.x = s.x; B.z = s.y; B.y = 0; B.k = 1.35 + s.pop; B.c = Math.cos(s.dir); B.s = Math.sin(s.dir);
    for (const q of [-1, 1]) { box(0, 5, q * 8.4, 25, 9, 5.4, '#17171c'); for (let i = 0; i < 6; i++) { const u = ((i * 4.4 + s.tread * 0.35) % 26 + 26) % 26 - 13; box(u, 9.7, q * 8.4, 1.6, 0.8, 5.8, '#4a4e58'); } for (const u of [-8, 0, 8]) { part(P.ball, u, 5, q * 11, 0, 3.6, 3.6, 1, col('#ff7a1a')); part(P.ball, u, 5, q * 11.6, 0, 2.3, 2.3, 1, col('#22252e')); } }
    box(0, 9, 0, 22, 7, 12, '#9aa3ad'); box(-1, 14.5, 0, 19, 6, 13, '#eef1f4'); box(13.2, 8, 0, 3, 5, 15, '#ff7a1a'); box(-6, 20, 0, 3, 5, 2, '#ff7a1a'); box(3, 20, 0, 3, 5, 2, '#ff7a1a'); box(-1.5, 22.6, 0, 12, 2, 2.4, '#ff7a1a');
    part(P.ball, -2, 14.5, 8, 0, 6, 6, 2.6, col('#2b6fd8')); part(P.ball, -2, 14.5, 9.6, 0, 3.4, 3.4, 1.8, col('#ff7a1a'));
    B.c = Math.cos(s.face); B.s = Math.sin(s.face); box(6, 17, 0, 14, 5, 5.4, '#5a616e'); box(15, 17, 0, 6, 5.6, 6, '#ff7a1a'); box(18.4, 17, 0, 1, 2.6, 2.6, '#17171c');
    if (quality < 2) put(P.blob, s.x, 0.5, s.y, 20, 1, 16, 0, WHITE, 1);
  }

  // ---- everything lying about or flying ----
  function things(g, t, near) {
    const p = g.p, A = C0.arena;
    if (g.base) { const r = C0.player.baseRadius; ring('#78e664', g.base.x, g.base.y, r); glow('#6edc5a', g.base.x, g.base.y, r * 1.5, g.phase === 2 && p.needBase ? 0.55 : 0.25); }
    if (C0.visual.footprints && quality > 0) for (const f of g.prints) { const age = g.t - f.t; if (age < 28 && near(f.x, f.y, 10)) { const k = 1 - age / 28; put(P.print, f.x, 0.4, f.y, f.r * 0.42 * (0.5 + 0.5 * k), 1, f.r * 0.26 * (0.5 + 0.5 * k), f.a, col(Theme.xmas ? '#40557f' : '#2a2214')); } }
    for (const q of g.gems) if (near(q.x, q.y, 10)) { const k = q.big ? 9 : 5, c = q.big ? '#ff3b5c' : q.xp >= 5 ? '#ffd166' : q.xp >= 2 ? '#7bdcb5' : '#3ddc84'; put(P.gem, q.x, k + 2 + Math.sin(t * 3 + q.x) * 1.5, q.y, k * 0.75, k * 1.15, k * 0.75, t * 2 + q.x, col(c), 1.1); glow(c, q.x, q.y, 24, 0.4); }
    const dg = dartsGlow(g);
    for (const d of g.darts) if (near(d.x, d.y, 10)) { if (d.ball) put(P.ball, d.x, 3, d.y, 3.4, 3.4, 3.4, 0, col('#ffe600')); else put(P.dart, d.x, 1.6, d.y, 1, 1, 1, d.a, WHITE, 0.45); if (dg && ((d.mine && g.ammoLim) || g.zdtm || g.sweep)) glow('#ffe9a0', d.x, d.y, 15, g.sweep ? 0.8 : 0.5); }
    for (const b of g.bullets) if (near(b.x, b.y, 10)) { if (b.ball) put(P.ball, b.x, GH, b.y, 3.6, 3.6, 3.6, 0, col('#ffe600'), 1.3); else put(g.crawl ? P.dartC : P.dart, b.x, GH, b.y, b.long ? 2.3 : 1.15, 1.15, 1.15, Math.atan2(b.vy, b.vx), WHITE, 0.62); }
    if (g.rum) { const R = g.rum, up = R.held ? 66 : 4 + Math.abs(Math.sin(R.bob)) * 5; root(Hd, R.x, up, R.y, t * 1.6, 1.28); prop('p_rum', Hd, 0, 0, 0); if (!R.held) { glow('#7bf0a0', R.x, R.y, 60, 0.7); ring('#7bf0a0', R.x, R.y, 20 + 3 * Math.sin(t * 4)); } }      // V21
    for (const b of g.balls) {                            // V19: lobbed at the target, then it bounces on
      const D = b.dist || 320, u = Math.max(0, (2.2 - b.life) * Math.hypot(b.vx, b.vy) / D), y = u < 1 ? 24 + 4 * u * (1 - u) * clamp(D * 0.24, 20, 90) - 6 * u : 7 + 34 * Math.abs(Math.cos((u - 1) * 7)) * Math.exp(-(u - 1) * 2.6) * 0.4;
      put(P.ball, b.x, y, b.y, 7, 7, 7, b.spin, col('#e23b3b'), 1.1); put(P.blob, b.x, 0.6, b.y, 9, 1, 9, 0, WHITE);
    }
    for (const q of g.lipos || []) {                      // V19: a burning battery
      put(P.box, q.x, 5 + q.z, q.y, 20, 8, 11, q.t < C0.lipo.throwSec ? q.t * 11 : 0.3, col('#2b3b8a')); put(P.box, q.x, 5 + q.z, q.y, 9, 8.6, 11.6, q.t < C0.lipo.throwSec ? q.t * 11 : 0.3, col('#e9edf2'));
      for (let i = 0; i < 6; i++) { const u = (t * 2.2 + i / 6) % 1, r = 8 * (1 - u); put(P.fx, q.x + Math.sin(t * 11 + i * 2) * 5, 10 + q.z + u * 34, q.y + Math.cos(t * 9 + i) * 3, r, r, r, t * 5 + i, col(['#ffd166', '#ff8a3c', '#ff3b3b'][i % 3])); }
      halo('#ff8a3c', q.x, 14 + q.z, q.y, 38, 0.9); glow('#ff7a3c', q.x, q.y, 110, 0.8); put(P.blob, q.x, 0.6, q.y, 11, 1, 8, 0, WHITE);
    }
    for (const q of g.presents) if (near(q.x, q.y, 30) && !(q.life < 8 && Math.floor(q.life * 4) % 2)) {
      const y = 12 + Math.sin(q.bob) * 3; glow(q.kind === 'ammo' ? '#78c8ff' : '#ffd166', q.x, q.y, 62, 0.65);
      if (q.kind === 'special') { put(P.gem, q.x, y + 8, q.y, 13, 15, 5, t * 1.6, col('#ffd166'), 1.1); halo('#ffd166', q.x, y + 8, q.y, 34, 0.5); }
      else if (q.kind === 'ammo') { put(P.box, q.x, y, q.y, 24, 18, 18, t * 0.7, col('#1f6fd1')); for (let i = -1; i < 2; i++) put(P.box, q.x + i * 6, y + 12, q.y, 3.4, 9, 3.4, 0, col('#e23434')); }
      else if (!Theme.xmas) { put(P.box, q.x, y, q.y, 24, 18, 20, t * 0.7, col('#a97a42')); put(P.box, q.x, y + 7, q.y, 25, 4, 21, t * 0.7, col('#7a5528')); put(P.box, q.x, y - 7, q.y, 25, 4, 21, t * 0.7, col('#7a5528')); put(P.box, q.x, y, q.y, 9, 9, 21.4, t * 0.7, col('#ff8a00')); }
      else { put(P.box, q.x, y, q.y, 21, 18, 21, t * 0.7, col('#d01733')); put(P.box, q.x, y, q.y, 5, 18.8, 21.8, t * 0.7, col('#ffd166')); put(P.box, q.x, y, q.y, 21.8, 18.8, 5, t * 0.7, col('#ffd166')); put(P.ball, q.x, y + 12, q.y, 6, 4, 4, t * 0.7, col('#ffdf8a')); }
    }
    const icon = (id, x, y, z, s) => put(iconPool(id), x, y, z, s, s, 1, 0, WHITE, 0.45);
    if (g.sockDrops) for (const s of g.sockDrops) if (near(s.x, s.y, 20)) { icon('sock', s.x, 12, s.y, 20); glow('#ffffff', s.x, s.y, 24, 0.4); }
    for (const u of g.pickups) if (near(u.x, u.y, 20) && !(u.life < 6 && Math.floor(u.life * 6) % 2)) { const c1 = u.kind === 'coin1', id = PICKUP_ICON[u.kind] || 'star'; icon(id === 'coin' ? coinIcon() : id, u.x, (c1 ? 10 : 17) + Math.sin(u.bob) * 3, u.y, c1 ? 14 : 25); glow(u.kind === 'freeze' ? '#9bd1ff' : '#ffd166', u.x, u.y, c1 ? 16 : 34, 0.45); }
    for (const c of g.chests) { put(P.box, c.x, 11, c.y, 34, 18, 22, 0, col(Theme.xmas ? '#c8102e' : '#7a4f26')); put(P.box, c.x, 23, c.y, 36, 8, 24, 0, col(Theme.xmas ? '#e02a45' : '#94632f')); put(P.box, c.x, 16, c.y, 6, 24, 25, 0, col('#ffd166')); glow('#ffd166', c.x, c.y, 80, 0.6 + 0.2 * Math.sin(t * 5)); }
    if (g.credChests) for (const c of g.credChests) if (!c.got) { put(P.box, c.x, 9, c.y, 26, 16, 18, 0, col('#7a4a1a')); put(P.box, c.x, 9, c.y, 6, 17, 19, 0, col('#ffd166')); }
    for (const l of g.lamps) if (near(l.x, l.y, 160)) { if (FX && FX.post(g, l, NG, { put, stick, P, col, halo, tint: MOOD.look(g.stage.id).lamp })) continue; if (!Theme.xmas) { put(P.box, l.x, 25, l.y, 4, 50, 4, 0.5, col('#3a424e')); put(P.box, l.x, 3, l.y, 11, 6, 11, 0.5, col('#2f353e')); } else for (let q = 0; q < 6; q++) put(P.box, l.x, 4 + q * 8, l.y, 5, 8, 5, 0.5, col(q % 2 ? '#d01733' : '#ffffff')); const on = 0.8 + 0.2 * Math.sin(l.flick * 9); put(P.box, l.x, 50, l.y, 13, 3, 13, 0, col('#2a2a3a')); if (NG > 0.15) put(P.fx, l.x, 59, l.y, 13, 15, 13, 0, col('#ffe9a0'), on * 1.2); else put(P.box, l.x, 59, l.y, 10, 15, 10, 0, col('#cfd6d8')); put(P.box, l.x, 68, l.y, 9, 3, 9, 0, col('#2a2a3a')); if (NG > 0.15) halo(MOOD.look(g.stage.id).lamp || '#ffdf90', l.x, 60, l.y, 44, 0.8 * on * NG); }
    for (const s of g.sentries) if (!(s.life < 1.5 && Math.floor(s.life * 8) % 2)) { if (C0.vs.weapons.sentry.follow) { scout(s); continue; } const k = 1 + s.pop; put(P.box, s.x, 6 * k, s.y, 11 * k, 12 * k, 9 * k, -0, col('#2b5fa8')); put(P.box, s.x, 18 * k, s.y, 13 * k, 13 * k, 10 * k, 0, col('#d01733')); put(P.ball, s.x, 29 * k, s.y, 6, 6, 6, 0, col('#f2c79b')); put(P.box, s.x, 38 * k, s.y, 10, 12, 10, 0, col('#1a1a2e')); stick(P.stick, s.x, 20, s.y, s.x + Math.cos(s.face) * 20, 20, s.y + Math.sin(s.face) * 20, 2, col('#2a2a3a')); }
    for (const s of g.snowballs) { put(P.ball, s.x, s.h + 6, s.y, s.big ? 9 : 5.5, s.big ? 9 : 5.5, s.big ? 9 : 5.5, 0, col('#ffffff'), 1.2); put(P.blob, s.x, 0.6, s.y, 9, 1, 8, 0, WHITE); }
    for (const q of g.grenades) { const d = Math.hypot(q.tx - q.x, q.ty - q.y); if (!q.d0 || d > q.d0) q.d0 = Math.max(1, d); const u = 1 - d / q.d0, y = 12 + 8 * (1 - u) + 4 * u * (1 - u) * clamp(q.d0 * 0.36, 14, 95); if (q.butter) { put(P.box, q.x, y, q.y, 17, 8, 9, q.life * 9, col('#ffe680')); } else icon('sock', q.x, y, q.y, q.mini ? 15 : 23); put(P.blob, q.x, 0.6, q.y, 9, 1, 7, 0, WHITE); }
    for (const b of g.blasts) { const k = 1 - b.t / b.max, r = b.r * (0.3 + 0.7 * k), c = b.fart ? '#9be37b' : b.fire ? '#ff9a3c' : '#ffffff'; put(P.puff, b.x, 4, b.y, r, r * 0.5, r, 0, col(c), 0.55 * (1 - k)); ring(b.fart ? '#9be37b' : '#ff5a6e', b.x, b.y, r, 1 - k); glow(c, b.x, b.y, b.r * 1.6, 0.8 * (1 - k)); }
    for (const b of g.beams) { const k = b.t / b.max; stick(P.beam, b.x1, GH, b.y1, b.x2, GH, b.y2, 9 * k, col('#78e6ff'), 0.6 * k); stick(P.beam, b.x1, GH, b.y1, b.x2, GH, b.y2, 3 * k, WHITE, k); }
    if (g.auraR && g.phase === 1) { const k = g.auraPulse || 0; const c1 = Theme.xmas ? (g.evo.aura ? '#ff4fa3' : '#2fae5e') : g.evo.aura ? '#d4e03a' : '#8fae3a'; ring(c1, p.x, p.y, g.auraR, 0.6 + 0.4 * k); ring(Theme.xmas ? '#e0364e' : '#6d8a22', p.x, p.y, g.auraR * 0.94, 0.5); glow(c1, p.x, p.y, g.auraR * 1.25, 0.25 + 0.3 * k); }
    if (g.decoy) person(g.run.char, g.decoy.x, g.decoy.y, g.decoy.face || 1.57, 1, 0, 0, { santa: Theme.xmas, arms: 'walk', band: true, dim: 0.8 });
    if (g.formation && g.formation.state === 'form') { const F = g.formation; for (let i = 0; i < 16; i++) glow('#ff8a3c', F.ex + (F.tx - F.ex) * i / 15, F.ey + (F.ty - F.ey) * i / 15, 14, 0.8); }
    const mx = quality > 0 ? 400 : 140; let n = 0;
    for (const f of g.fx) { if (n >= mx) break; if (!near(f.x, f.y, 6)) continue; n++; const u = f.life / f.max, h = hash(f.r * 91.7 + f.max * 13), y = 4 + (18 + 40 * h) * Math.sin(Math.min(1, (1 - u) * 0.85 + 0.12) * Math.PI), q = f.r * 1.5 * Math.min(1, u * 2); put(P.fx, f.x, y, f.y, q, q, q, f.x + t * 6, col(f.color)); }
    // lights that belong to the scenery
    if (frameN & 1) ENV.twinkle(t); ENV.belts(t);
    for (const q of env.glows) if (near(q[0], q[2], q[4])) { const o = near(q[0], q[2], 0) ? 1 : 0.7; if (q[1] > 20) halo(q[3], q[0], q[1], q[2], q[4] * 0.3, 0.55); }
    if (env.cars) for (const o of env.cars) if (o.alarmT > 0) { const x = o.x + o.w / 2, y = o.y + o.h / 2, f = Math.floor(t * 6) % 2, c = f ? '#ff3030' : '#3080ff'; glow(c, x, y, 150, 0.9); halo(c, x, 30, y, 70, 0.6); }
    for (const o of env.trees) if (near(o.x, o.y, 200)) { halo('#ffe27a', o.x, o.r * 3.8, o.y, 22, 0.5); if (quality > 1) for (let j = 0; j < 4; j++) { const s = Math.floor(o.x * 7 + o.y * 13), a = j * 1.57 + hash(s) * 6; glow(BULB_COLORS[(j + s) % 5], o.x + Math.cos(a) * o.r * 1.9, o.y + Math.sin(a) * o.r * 1.9, o.r * 1.5, 0.22 + 0.14 * Math.sin(t * 3 + j * 1.7)); } }
  }
  // campaign missions: what 2D draws in drawRunGround
  function missions(g, t) {
    const S = g.scn; if (!S || g.scnDone) return; const zone = (x, y, r, c, k) => { ring(c, x, y, r); ring(c, x, y, r * (0.75 + 0.25 * ((t * 0.5) % 1)), 0.4); glow(c, x, y, r * 1.35, k || 0.22); };
    if (S.job) g.invite.ms.draw3d({ put, stick, P, col, ring, glow, zone, person, halo }, S, t, g); else if (S.id === 'cart') Escort.draw3d({ put, stick, P, col, ring, glow, zone, person }, S, t); else if (S.id === 'supply') { zone(S.home.x, S.home.y, S.home.r, '#7bf0a0'); for (const q of S.crates) if (q.state !== 'carried') { const up = q.up || 0, u = 13 + 41 * up, w = 1 - 0.22 * up; put(P.box, q.x, u, q.y, 27 * w, 24 * w, 24 * w, 0.3, col('#a87444')); put(P.box, q.x, u, q.y, 6 * w, 25 * w, 25 * w, 0.3, col('#d01733')); put(P.box, q.x, u + 9 * w, q.y, 28.5 * w, 4 * w, 25.5 * w, 0.3, col('#7a4f26')); if (q.state === 'ground') glow('#ffd166', q.x, q.y, 55, 0.5 + 0.2 * Math.sin(t * 6)); } }
    else if (S.id === 'rescue') zone(S.mate.x, S.mate.y, 120, '#ffd166');
    else if (S.id === 'escort') { zone(S.goal.x, S.goal.y, 90, '#7bf0a0', 0.4); ring('#ffd166', S.vip.x, S.vip.y, C0.scenarios.escort.followR, 0.25); }
    else if (S.id === 'hold') zone(S.ring.x, S.ring.y, S.ring.r, S.inside ? '#7bf0a0' : '#ffd166');
    else if (S.id === 'extract') {
      const v = S.van, b = (x, y, z, sx, sy, sz, c, k) => put(P.box, v.x + x, y, v.y + z, sx, sy, sz, 0, col(c), k); zone(v.x, v.y, 95, '#7bf0a0', 0.4);
      b(-10, 34, 0, 98, 46, 52, '#eef0f4'); b(46, 25, 0, 26, 28, 50, '#eef0f4'); b(45, 44, 0, 20, 18, 46, '#1d2a38'); b(-14, 32, 0, 91, 8, 53, '#d01733'); b(-10, 58, 0, 94, 3, 48, '#f4f8ff'); b(0, 10, 0, 118, 6, 48, '#17181d'); for (const x of [-38, 36]) for (const z of [-24, 24]) put(P.ball, v.x + x, 10, v.y + z, 10, 10, 5, 0, col('#101014')); const on = Math.floor(t * 4) % 2; b(59, 22, 18, 3, 7, 9, on ? '#ffd166' : '#ff7a1a', 1.6); b(59, 22, -18, 3, 7, 9, on ? '#ff7a1a' : '#ffd166', 1.6); glow('#ffe2a0', v.x + 110, v.y, 90, 0.7);
    } else if (S.id === 'fires') for (const f of S.flares) {
      stick(P.stick, f.x, 0, f.y, f.x, 26, f.y, 4, col(f.lit ? '#ff3b3b' : '#7a7a84')); stick(P.stick, f.x, 26, f.y, f.x, 31, f.y, 4.6, col(f.lit ? '#ffd166' : '#a4a4ae'));
      if (f.lit) { glow('#ff7a3c', f.x, f.y, 190, 0.8 + 0.1 * Math.sin(t * 13)); halo('#ffb050', f.x, 42, f.y, 40, 0.9); for (let i = 0; i < 6; i++) { const u = (t * 1.3 + i / 6) % 1; put(P.fx, f.x + Math.sin(t * 9 + i * 2) * 6 * u, 32 + u * 60, f.y, 9 * (1 - u), 9 * (1 - u), 9 * (1 - u), t * 4 + i, col(['#ffd166', '#ff8a3c', '#ff3b3b'][i % 3])); } } else zone(f.x, f.y, 55, '#ff8a3c');
    }
  }

  // ---- phones: step the quality down when frames are slow, never flip-flop back up quickly ----
  function applyQuality() {
    const dpr = Math.min(window.devicePixelRatio || 1, (PHONE ? [1, 1.3, 1.75] : [1, 1.35, 2])[quality]); R.setPixelRatio(dpr); W = 0;
    if (moon.castShadow !== quality > 1) { moon.castShadow = quality > 1; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
  }
  function watch(dt) {
    if (C0.visual.low && quality > 0) { quality = 0; applyQuality(); return; }
    if (UI.fps && UI.fps < 45) slow += dt; else slow = Math.max(0, slow - dt * 0.4);
    if (slow > 3 && quality > 0) { quality--; slow = 0; applyQuality(); if (UI.fps > 8) try { localStorage.setItem(QKEY, JSON.stringify({ q: quality, t: Date.now() })); } catch (e) { /* private mode */ } }
  }

  let frameN = 0, runG = null;
  function draw(ctx, g) {
    const t = performance.now() / 1000, p = g.p, w = Math.round(UI.w), h = Math.round(UI.h); frameN++;
    if (!shown) { cv.style.display = 'block'; document.body.style.background = 'transparent'; shown = true; }
    if (w !== W || h !== H) { if (!W && !H) applyQuality(); W = w; H = h; R.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px'; cam.aspect = w / h; }
    cv.style.left = UI.ox + 'px'; cv.style.top = UI.oy + 'px'; watch(UI.dt || 0.016); UI.brains = !!(g.story || g.zdtm);
    // camera: same width of yard on screen as the 2D view, tilted
    const ck = g.cut && typeof cutZoomK === 'function' ? cutZoomK(g.cut) : 0, z = UI.z * LOOK.zoom * (1 + ((g.cut && g.cut.zoom) || 1) * ck - ck), A = C0.arena;
    const fx = clamp(p.x + (ck ? (g.cut.fx - p.x) * ck : 0), 60, A.width - 60), fy = clamp(p.y + (ck ? (g.cut.fy - p.y) * ck : 0), 60, A.height - 30), D = (h / z / 2) / Math.tan(LOOK.fov * Math.PI / 360);
    shakeX = shakeY = 0; if (g.shake > 0.05 && g.mode === 'playing') { shakeX = (Math.random() - 0.5) * 2 * g.shake; shakeY = (Math.random() - 0.5) * 2 * g.shake; }
    cam.position.set(fx + shakeX, 10 + Math.sin(LOOK.pitch) * D, fy + Math.cos(LOOK.pitch) * D + shakeY); cam.lookAt(fx + shakeX, 10, fy + shakeY); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); scene.fog.near = D * 1.05; scene.fog.far = D * 1.05 + 1500;
    if (g !== runG) { runG = g; slow = 0; }
    UI.p3 = true; UI.zw = z; UI.camX = fx - w / z / 2; UI.camY = fy - h / z / 2; uPlayer.value.set(p.x, 18, p.y); uCam.value.copy(cam.position);
    { let force = false; if (ENV.stale(g)) { env = ENV.build(g); MOOD.bake(env, g); mood(g); force = true; } else if (Math.abs(wxNight(g) - moodAt) > 0.004) mood(g); const ty = Math.tan(LOOK.fov * Math.PI / 360); ENV.cull(cam, fx, fy, D, ty * w / h, ty, force); }
    const vw = w / z / 2 + 170, up = h / z / 2 / Math.sin(LOOK.pitch) * 1.45 + 120, dn = h / z / 2 / Math.sin(LOOK.pitch) * 0.95 + 110, near = (x, y, r) => Math.abs(x - fx) < vw * (y < fy ? 1.25 : 1) + r && y > fy - up - r && y < fy + dn + r;
    const st = 1520 / 2048 * 4, mx = Math.round(fx / st) * st, mz = Math.round((fy - 120) / st) * st; const kd = MOOD.key; moon.position.set(mx + kd[0], kd[1], mz + kd[2]); moon.target.position.set(mx, 0, mz); moon.target.updateMatrixWorld();
    lamp.position.set(p.x, 120, p.y + 14); lamp.intensity = (p.eff.cloak > 0 ? 110 : 210) * env.lamp; lamp.color.set(p.eff.cloak > 0 ? '#7fdcff' : '#ffd6a0'); flash.position.set(p.x + Math.cos(p.aim || 0) * 34, 34, p.y + Math.sin(p.aim || 0) * 34); flash.intensity = p.kick > 0.3 && g.phase === 1 ? p.kick * 190 : 0; if (g.blasts.length) { const b = g.blasts[g.blasts.length - 1], u = b.t / b.max; flash.position.set(b.x, 40, b.y); flash.color.set(b.fart ? '#9be37b' : '#ff9a4a'); flash.intensity = 620 * u; } else flash.color.set('#ffb950');
    { const q = snow.geometry.attributes.position, a = q.array, ox = fx - 800, oz = fy - 800; snow.visible = (Theme.xmas ? !(g.wx && (Weather.wet(g) || g.wx.now === 'heat')) : !!g.wx && g.wx.now === 'snow') && quality > 0 && C0.visual.snowfall > 0 && !g.stage.indoor; if (snow.visible) { for (let i = 0; i < a.length; i += 3) { a[i + 1] -= UI.dt * (55 + (i % 7) * 9); a[i] += UI.dt * (14 + Math.sin(t + i) * 10); if (a[i + 1] < 0) a[i + 1] += 600; let x = (a[i] - ox) % 1600; if (x < 0) x += 1600; a[i] = ox + x; let zz = (a[i + 2] - oz) % 1400; if (zz < 0) zz += 1400; a[i + 2] = oz + zz; } q.needsUpdate = true; } }
    MOOD.frame(g, t, UI.dt || 0.016, cam); MOOD.lamps(g); for (const k of ['tuft', 'flower']) { const q = env.kinds[k]; if (q) q.m.visible = quality > 0 && q.m.count > 0; } things(g, t, near); missions(g, t); MOOD.live(g, t, near, { P, put, part, B, halo, quality, NG, fx, fy, stick });
    for (const zz of g.zombies) if (!zz.gone) { if (near(zz.x, zz.y, 40)) { up3 = zz.wxUp || 0; zombie(g, zz, t); up3 = 0; } else { zz.lx = zz.x; zz.ly = zz.y; } }
    if (g.zanta) { const q = g.zanta; bossLook(q, t, 1.9); const sn = q.stun > 0; person(Theme.xmas ? 'zanta' : 'dean', q.x, q.y, q.fa !== undefined ? q.fa : 1.57, 1.9, step(q), q.wp, { arms: sn ? 'down' : 'pose', bare: sn, dazed: sn, wob: Math.sin((q.wp || 0) * 2.2) * 0.12, flash: q.flash > 0 ? 0.3 : 0, dim: sn ? 0.8 : 1, lean: sn ? 0.1 : undefined }); glow('#ff2b2b', q.x, q.y, 150, 0.6 + 0.15 * Math.sin(t * 4)); if (q.stun > 0) stars(q.x, 105, q.y, t, 4); }
    if (g.bosses) for (const b of g.bosses) if (!b.dead) boss(b, t);
    if (g.krampus) boss(g.krampus, t);
    for (const q of g.humans) if (!q.dead && (near(q.x, q.y, 40) || q.state === 'snatched')) { up3 = q.wxUp || 0; human(g, q, t); up3 = 0; }
    if (g.crawl) g.crawl({ person, put, part, stick, person, ring, glow, halo, stars, col, P, B, near }, t); else { up3 = p.wxUp || 0; player(g, p, t); up3 = 0; } weather3(g, t);      // crawl: crawl/view.js draws its own things and has no single player
    for (const k in P) if (P[k].m) flush(P[k]); for (const k in P.guns) flush(P.guns[k]); for (const c of CP) flush(c); flushFigs(); for (const k in P.icon) flush(P.icon[k]);
    if (FX) FX.mirror(R, scene, cam, moon, quality, P, { x: fx + shakeX, z: fy + shakeY }, g);
    R.render(scene, cam);
    overlay(ctx, g, t);
  }

  // V21: frogs, gators, and the dog the tornado dropped
  function critter(c, t) {
    B.x = c.x; B.z = c.y; B.y = c.hop > 0 ? Math.sin(c.hop / 0.35 * 3.14) * 14 : 0; B.k = 1.2; B.c = Math.cos(c.a); B.s = Math.sin(c.a);
    const box = (x, y, z, sx, sy, sz, h, th) => part(P.box, x, y, z, th || 0, sx, sy, sz, col(h)), ball = (x, y, z, sx, sy, sz, h) => part(P.ball, x, y, z, 0, sx, sy, sz, col(h));
    if (c.kind === 'frog') { const G = '#55a53c', D = '#3a7a2a'; ball(0, 5, 0, 6.5, 4.6, 5.5, G); ball(1.6, 3.4, 0, 5.2, 2.8, 4.6, '#c9d98a'); for (const q of [-1, 1]) { ball(3.6, 9, q * 2.9, 2.2, 2.2, 2.2, G); ball(5, 9.4, q * 3.1, 1.1, 1.3, 1.1, '#15180e'); const u = c.hop > 0; box(u ? -9 : -3, u ? 3 : 2, q * 6, u ? 11 : 7, 3, 3, D); box(4, 1.2, q * 5, 3, 2.4, 3, D); } }
    else if (c.kind === 'gator') { const G = '#54763f', D = '#3f5c30', o = c.snap > 0 ? 0.45 : 0.04, w = Math.sin(t * 3 + c.x) * 0.8; ball(-4, 6, 0, 15, 5.4, 8.5, G); ball(-20, 4.6, w, 10, 3.4, 4.6, G); ball(-31, 3.4, w * 3, 9, 2, 2.4, D); box(17, 4, 0, 18, 2.6, 8.6, G); box(17, 7 + o * 9, 0, 19, 3, 8, G, o); if (c.snap > 0) box(15, 6.6, 0, 15, 1.6, 6.6, '#d07070', 0.2); for (const q of [-1, 1]) { ball(10, 11, q * 3.4, 2, 2, 2, '#ffe066'); ball(11.4, 11.4, q * 3.5, 1, 1.4, 1, '#15180e'); for (const x of [-12, 5]) box(x, 2, q * 9, 6, 4, 5, D); for (let i = 0; i < 4; i++) box(-13 + i * 5, 11.4, q * 2.4, 2.6, 2.4, 1.6, D); } }
    else { const K = '#2f2925', l = Math.sin(t * 26) * 0.7; ball(-1, 9, 0, 8.4, 4.8, 4.6, K); ball(8.6, 13.6, 0, 4.9, 4.6, 4.5, '#3d352f'); box(13.4, 12.4, 0, 4, 3, 3.4, '#57493e'); ball(15.4, 13.4, 0, 1.1, 1.1, 1.1, '#0c0a09'); part(P.belt, 5, 11.2, 0, 0.7, 0.72, 0.8, 0.72, col('#d23b3b')); for (const q of [-1, 1]) { box(8, 18, q * 3.2, 2.2, 4.4, 2.2, K, 0.2); ball(12.2, 15, q * 2.1, 0.9, 1.1, 0.9, '#0c0a09'); box(4 + l * 3 * q, 3.4, q * 2.6, 2.4, 7, 2.4, K, l * q); box(-6 - l * 3 * q, 3.4, q * 2.6, 2.4, 7, 2.4, K, -l * q); } box(-10, 13.5, 0, 2, 7, 2, K, 0.7 + l * 0.4); }
    if (quality < 2) put(P.blob, c.x, 0.5, c.y, 12, 1, 9, 0, WHITE, 1);
  }

  // ---- V20 weather: scorch marks, warning rings, bolts, tornadoes, sweat, a cover of snow ----
  function weather3(g, t) {
    const W = g.wx; if (!W) return;
    if (W.now === 'snow' && !snowCover) { snowCover = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: '#eef4fb', transparent: true, opacity: 0.6, depthWrite: false })); snowCover.receiveShadow = true; scene.add(snowCover); }
    if (snowCover) { snowCover.visible = W.now === 'snow'; snowCover.scale.set(C0.arena.width, 1, C0.arena.height); snowCover.position.set(C0.arena.width / 2, 0.42, C0.arena.height / 2); }
    for (const c of W.chars) for (let i = 0; i < 3; i++) put(P.blob, c.x + i * 4, 0.6 + i * 0.05, c.y - i * 3, c.r * (1.3 - i * 0.3), 1, c.r * (1.3 - i * 0.3), c.a + i, WHITE, 1);
    for (const c of W.pets || []) critter(c, t);
    for (const s of W.sweat) put(P.ball, s.x, 0.7, s.y, s.r * 1.5, 0.5, s.r * 1.1, 0, col('#8fd2f5'), Math.min(1, s.t / 2));
    for (const s of W.strikes) { const c = Math.floor(t * 8) % 2 ? '#fff3a0' : '#ffb800'; ring(c, s.x, s.y, s.r, 1); ring(c, s.x, s.y, Math.max(2, s.r * s.t / C0.weather.lightning.warnSec), 0.9); }
    for (const b of W.bolts) { const q = boltPath(b); for (let i = 1; i < q.length; i++) stick(P.stick, q[i - 1][0], (i - 1) * 62, b.y, q[i][0], i * 62, b.y, 5 * b.t / 0.45 + 1, col('#e8f0ff'), 6); halo('#cfe0ff', b.x, 170, b.y, 150, b.t * 1.6); glow('#cfe0ff', b.x, b.y, 260, b.t * 2); }
    for (const q of W.tor) {
      const k = Math.min(1, q.t, C0.weather.tornado.sec - q.t + 0.2);
      for (let i = 0; i < 7; i++) { const u = i / 6, r = (20 + 78 * u * u) * k; put(P.tor, q.x + Math.sin(t * 3 + i) * 12 * u, 14 + u * 190, q.y + Math.cos(t * 3 + i) * 12 * u, r, 17, r, 0, col('#9a8f7c')); }
      for (let i = 0; i < 70; i++) { const u = (i / 70 + t * 0.25) % 1, r = (24 + 86 * u * u) * k, a = t * 8 + i * 2.4; put(P.fx, q.x + Math.cos(a) * r, 6 + u * 205, q.y + Math.sin(a) * r, 13, 3, 4, -a, col(i % 5 ? '#b5a98f' : '#5a4a34')); }
    }
  }

  // ---- 2D bits that must stay readable: countdowns, stamina, flags ----
  function project(x, y, up) {
    V.set(x, up || 0, y).applyMatrix4(cam.matrixWorldInverse); const zc = -V.z, f = H / 2 / Math.tan(LOOK.fov * Math.PI / 360);
    if (zc < 120) { const z = UI.zw; return [(x - UI.camX) * z, H + Math.abs(y - UI.camY) * z]; }          // far behind the camera: below the screen
    return [W / 2 + V.x * f / zc, H / 2 - V.y * f / zc];
  }
  function groundAt(sx, sy) {                              // mouse -> the spot on the ground (aiming)
    V.set(sx / W * 2 - 1, 1 - sy / H * 2, 0.5).unproject(cam); const o = cam.position, k = o.y - 18, dy = o.y - V.y; if (dy <= 0.001) return { x: V.x, y: V.z };
    return { x: o.x + (V.x - o.x) * k / dy, y: o.z + (V.z - o.z) * k / dy };
  }
  function overlay(ctx, g, t) {
    const p = g.p, k = UI.zw, txt = (s, x, y, up, c, f) => { const [a, b] = project(x, y, up); ctx.font = 'bold ' + Math.round((f || 15) * clamp(k, 0.85, 1.3)) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = '#102030'; ctx.strokeText(s, a, b); ctx.fillStyle = c; ctx.fillText(s, a, b); };
    for (const z of g.zombies) {
      if (z.dead || z.gone || z.state === 'out') continue; const def = C0.zombies.types[z.type];
      if (def.immortal && z.stun > 0) txt(Math.ceil(z.stun) + '', z.x, z.y, 80, '#ffd166'); if (z.state === 'planted') txt(Math.ceil(z.plantT) + 's', z.x, z.y, 58, '#ffb36b', 16);
      if (z.type === 'sapper' && z.sapT > 0) { const [a, b] = project(z.x, z.y, 58); ctx.strokeStyle = '#e6d6a8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(a, b, 8, -1.57, -1.57 + 6.283 * clamp(z.sapT / def.sapSec, 0, 1)); ctx.stroke(); }
      if (!def.immortal && z.hp < z.maxHp && z.maxHp > 3) { const [a, b] = project(z.x, z.y, 62), w = z.r * 2.4 * k; ctx.fillStyle = '#400'; ctx.fillRect(a - w / 2, b, w, 4); ctx.fillStyle = '#e63946'; ctx.fillRect(a - w / 2, b, w * z.hp / z.maxHp, 4); }
    }
    const arc = (x, y, rr, u, c) => { ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.beginPath(); const n = Math.max(2, Math.ceil(40 * u)); for (let i = 0; i <= n; i++) { const an = -1.571 + 6.283 * u * i / n, [a, b] = project(x + Math.cos(an) * rr, y + Math.sin(an) * rr, 0); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); } ctx.stroke(); };
    const Q = g.scn; if (Q && !g.scnDone) {
      const at2 = (o, rr, s, c) => txt(s, o.x, o.y - rr - 12, 0, c, 14);
      if (Q.job) { for (const l of g.invite.ms.labels(g)) { at2(l, l.r, l.text, l.col); if (l.k > 0) arc(l.x, l.y, l.r * 0.8, clamp(l.k, 0, 1), l.col); } } else if (Q.id === 'cart') { at2(Q.home, Q.home.r, 'THE LAB', '#7bf0a0'); { const said = []; for (const z of g.zombies) if (z.troll && z.state === 'active' && !z.dead && !said.some((o) => Math.hypot(o.x - z.x, o.y - z.y) < 190)) { said.push(z); txt(z.troll.name, z.x, z.y, 62, z.troll.color, 11); } } } else if (Q.id === 'supply') at2(Q.home, Q.home.r, 'BASE  ' + Q.got + '/' + C0.scenarios.supply.crates, '#7bf0a0');
      else if (Q.id === 'rescue') { at2(Q.mate, 120, 'BREAK IT OPEN', '#ffd166'); if (Q.breakT > 0) arc(Q.mate.x, Q.mate.y, 80, clamp(Q.breakT / C0.scenarios.rescue.breakSec, 0, 1), '#ffd166'); }
      else if (Q.id === 'escort') at2(Q.goal, 90, 'SAFE ZONE', '#7bf0a0'); else if (Q.id === 'hold') at2(Q.ring, Q.ring.r, 'HOLD THE LINE', Q.inside ? '#7bf0a0' : '#ffd166'); else if (Q.id === 'extract') at2(Q.van, 95, 'THE VAN', '#7bf0a0');
      else if (Q.id === 'fires') for (const f of Q.flares) if (!f.lit) { at2(f, 55, f.t > 0 ? Math.ceil(C0.scenarios.fires.holdSec - f.t) + 's' : 'FLARE', '#ff8a3c'); if (f.t > 0) arc(f.x, f.y, 44, clamp(f.t / C0.scenarios.fires.holdSec, 0, 1), '#ffd166'); }
    }
    for (const b of (g.bosses || []).concat(g.zanta || [])) if (!b.dead && !b.hidden && !b.gen && (b.tier > 0 || b.ward > 0)) {      // V27: aura and shield, drawn on top so they show on snow in daylight too
      const m = b.zanta ? 1.9 : BOSSSIZE[b.boss] || 1.5, [x, y] = project(b.x, b.y, 24 * m), R = 40 * m * k * LOOK.people, u = 0.5 + 0.5 * Math.sin(t * 3); if (x < -R || x > W + R || y < -R || y > H + R) continue;
      const c = b.tier > 1 ? '170,50,255' : '255,150,20', gr = ctx.createRadialGradient(x, y, R * 0.35, x, y, R * (1.15 + 0.1 * u)); gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(0.5, 'rgba(' + c + ',' + (0.38 + 0.12 * u) + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)');
      if (b.tier > 0) { ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, R * 1.25, 0, 6.3); ctx.fill(); }
      if (b.ward > 0) { ctx.fillStyle = 'rgba(60,140,255,0.3)'; ctx.strokeStyle = '#2f8cff'; ctx.lineWidth = 4 + Math.sin(t * 20); ctx.beginPath(); ctx.arc(x, y, R, 0, 6.3); ctx.fill(); ctx.stroke(); }
    }
    if (g.decoy) txt('DECOY', g.decoy.x, g.decoy.y, 70, '#ff8a8a', 12);
    for (const h of g.humans) if (h.state === 'tagged' && !h.dead) { const [a, b] = project(h.x, h.y, 0); if (a > 0 && a < W && b > 0 && b < H) arc(h.x, h.y, h.r + 6, clamp(1 - h.outT / (h.turnMax || C0.humans.convertSec), 0, 1), '#7bdc7b'); }      // V27: only for people on screen
    if (g.base) txt(g.zdtm ? 'ZOMBIE SPAWN' : 'ZOMBIE BASE', g.base.x, g.base.y, 0, '#a0ff82', 14);
    const S = staminaMax(g), [a, b] = project(p.x, p.y, 0), r = (p.r + 9) * k, ell = (u, c) => { ctx.strokeStyle = c; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(a, b, r, r * Math.sin(LOOK.pitch), 0, -Math.PI / 2, -Math.PI / 2 + 6.283 * u); ctx.stroke(); };
    if (g.phase === 1 && p.stam !== undefined && p.stam < S - 0.5) { const u = p.stam / S; ell(1, 'rgba(0,0,0,0.4)'); ell(u, p.exh ? (Math.floor(t * 6) % 2 ? '#ff5050' : '#ffb36b') : u < 0.3 ? '#ffb36b' : '#7bf0a0'); }
    if (g.phase === 2 && p.needBase && p.hideT > 0) ell(clamp(p.hideT / (C0.player.respawnHideSec || 1.5), 0, 1), '#7bdc7b');
    drawWeatherScreen(ctx, g, t);
    if (C0.lighting.darkness * NG > 0.25) { ctx.save(); drawVignette(ctx); ctx.restore(); ctx.setTransform(UI.dpr, 0, 0, UI.dpr, UI.dox, UI.doy); }
  }

  return {
    can(g) {
      if (bad || !T || !g || !g.stage) return false;
      if (!R) { try { init(); } catch (e) { console.warn('3D view not available:', e); bad = true; return false; } }
      return true;
    },
    draw, project, groundAt,
    overHead(b) { const k = b.zanta || !b.boss ? 1.9 : b.gen ? (b.gen === 1 ? 1 : 0.75) : BOSSSIZE[b.boss] || 1.5; return project(b.x, b.y, 50 * k * LOOK.people + (b.lift || 0)); },
    hide() { if (shown) { cv.style.display = 'none'; document.body.style.background = ''; shown = false; } UI.p3 = false; },
    // the theme changed: rebuild the stage, forget the colours and little pictures that were kept
    retheme() { if (ENV) ENV.reset(); for (const k in P.icon || {}) { const m = P.icon[k].m; scene.remove(m); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); m.dispose(); } if (P.icon) P.icon = {}; },
    get canvas() { return cv; }, redraw() { if (R && !bad) R.render(scene, cam); },
    // one more blaster than the game knows, under its own id (Late for Class: what players built). make(T) gives the shape
    addGun(id, make) { if (!P.guns || P.guns[id]) return; const g = make(T); if (!g.boundingBox) g.computeBoundingBox(); GUNS[id] = { geo: g, len: g.boundingBox.max.x }; P.guns[id] = Pool(g, P.guns.outlaw.m.material, 8, { cast: true }); },
    look: LOOK, get fx() { return FX && FX.on; }, get info() { return { quality, calls: R && R.info.render.calls, tris: R && R.info.render.triangles, bad }; }, set quality(q) { quality = q; applyQuality(); }, get dbg() { return { T, R, scene, cam, ENV, env, GUNS, hemi, moon, lamp }; },
  };
})();

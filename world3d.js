'use strict';
// three.js view of the world (test stage, only loaded with ?3d). It READS the game object and draws it: no rules live here.
// The flat map stays the truth: game (x, y) -> 3D (x, 0, y), and "up" is only for looks. Menus, HUD, names and speech are
// still the 2D canvas on top; worldToScreen() asks project() where things are.
// Everything that repeats is an instanced pool, so a horde of 150 costs about as many draw calls as one zombie.
const World3D = (function () {
  const T = window.THREE, C0 = CONFIG;
  const LOOK = { fov: 28, pitch: 0.94, sky: '#0a1430', zoom: 1.0 };   // pitch: 0 = level with the ground, 1.57 = straight down
  let R = null, cv = null, scene, cam, moon, lamp, flash, hemi, ground, snow, env = null, envSig = [], P = {}, bad = false, W = 0, H = 0, shown = false;
  let quality = 2, slow = 0, good = 0, shakeX = 0, shakeY = 0;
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

  // Trees and walls between the camera and you dissolve into dots, so nobody can hide behind them
  function seeThrough(mat) {
    mat.onBeforeCompile = (s) => {
      s.uniforms.uPl = uPlayer; s.uniforms.uCa = uCam;
      s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 wp4 = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n wp4 = instanceMatrix * wp4;\n#endif\n vWP = (modelMatrix * wp4).xyz;');
      s.fragmentShader = 'varying vec3 vWP; uniform vec3 uPl; uniform vec3 uCa;\n' + s.fragmentShader.replace('void main() {',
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
  function snowTex() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), r = mulberry32(31); x.fillStyle = '#e9f0f8'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 170; i++) {                      // soft drifts (drawn wrapped, so the tiles meet)
      const X = r() * 512, Y = r() * 512, q = 24 + r() * 70, s = r() < 0.5 ? '205,219,236' : '255,255,255', a = 0.1 + r() * 0.16;
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { if (X + ox < -q || X + ox > 512 + q || Y + oy < -q || Y + oy > 512 + q) continue; const g = x.createRadialGradient(X + ox, Y + oy, 0, X + ox, Y + oy, q); g.addColorStop(0, 'rgba(' + s + ',' + a + ')'); g.addColorStop(1, 'rgba(' + s + ',0)'); x.fillStyle = g; x.fillRect(X + ox - q, Y + oy - q, q * 2, q * 2); }
    }
    for (let i = 0; i < 1500; i++) { x.fillStyle = r() < 0.5 ? 'rgba(170,190,216,0.35)' : 'rgba(255,255,255,0.8)'; const q = 0.6 + r() * 1.4; x.fillRect(r() * 512, r() * 512, q, q); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }

  // ---- the blasters: the pixel-art maps, one little block per pixel ----
  function gunGeo(id) {
    const g = BLASTERS.map(id); if (!g) return null; const list = [], z = 2.6, rows = g.rows, filled = (i, j) => rows[j] && rows[j][i] && rows[j][i] !== '.';
    rows.forEach((row, j) => { for (let i = 0; i < row.length;) {
      if (!filled(i, j)) { i++; continue; } let e = i; while (e < row.length && row[e] === row[i]) e++;   // runs of one colour become one block
      const fat = row[i] === 'k' ? 0.75 : row[i] === 'o' ? 1.15 : 1; list.push(paint(at(new T.BoxGeometry(e - i, 1, z * fat), (i + e) / 2 - g.gx, g.gy - j - 0.5, 0), g.pal[row[i]] || '#444444')); i = e;
    } });
    return merge(list);
  }

  // ---- set up once ----
  function init() {
    cv = document.createElement('canvas'); cv.id = 'gl'; cv.style.cssText = 'position:fixed;left:0;top:0;display:none;pointer-events:none;z-index:0';
    const main = document.getElementById('c'); main.style.position = 'relative'; main.style.zIndex = 1; main.parentNode.insertBefore(cv, main);
    R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); bad = true; });      // back to the 2D view rather than a black screen
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
    scene = new T.Scene(); scene.background = new T.Color(LOOK.sky); scene.fog = new T.Fog(LOOK.sky, 1000, 2400);
    cam = new T.PerspectiveCamera(LOOK.fov, 1, 40, 6000);
    hemi = new T.HemisphereLight('#7f9be0', '#2b3358', 1.15); scene.add(hemi);
    moon = new T.DirectionalLight('#a9c4ff', 1.35); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 1.2;
    const sc = moon.shadow.camera; sc.left = sc.bottom = -760; sc.right = sc.top = 760; sc.near = 100; sc.far = 2200; scene.add(moon, moon.target);
    lamp = new T.PointLight('#ffd6a0', 420, 460, 1); flash = new T.PointLight('#ffb950', 0, 340, 1); scene.add(lamp, flash);

    const A = C0.arena, tex = snowTex(); tex.repeat.set((A.width + 4000) / 512, (A.height + 4000) / 512);
    ground = new T.Mesh(new T.PlaneGeometry(A.width + 4000, A.height + 4000).rotateX(-Math.PI / 2), lam({ map: tex })); ground.position.set(A.width / 2, 0, A.height / 2); ground.receiveShadow = true; scene.add(ground);

    // falling snow
    const n = 420, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = hash(i) * 1600; pos[i * 3 + 1] = hash(i + 0.5) * 600; pos[i * 3 + 2] = hash(i + 0.7) * 1400; }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
    snow = new T.Points(sg, new T.PointsMaterial({ color: '#ffffff', size: 5, sizeAttenuation: true, transparent: true, opacity: 0.85, map: radial([[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,.7)'], [1, 'rgba(255,255,255,0)']]), depthWrite: false })); snow.frustumCulled = false; scene.add(snow);

    // pools
    const body = lam({}), shiny = new T.MeshBasicMaterial({}), N = 300, S = { cast: true };
    const cap = (r, l) => new T.CapsuleGeometry(r, l, 3, 8), sph = (r, a, b) => new T.SphereGeometry(r, a || 12, b || 9);
    P.leg = Pool(at(cap(2.7, 5), 0, -4.6, 0), body, N * 2, S); P.shoe = Pool(at(sph(3, 8, 6).scale(1.25, 0.75, 1), 0.9, -9.4, 0), body, N * 2, S);
    P.torso = Pool(cap(6.1, 5.5).scale(0.88, 1, 1.05), body, N, S); P.belt = Pool(new T.CylinderGeometry(6.5, 6.5, 2.2, 10).scale(0.9, 1, 1.05), body, N);
    P.arm = Pool(at(cap(2.2, 6), 0, -4.4, 0), body, N * 2, S); P.hand = Pool(at(sph(2.5, 7, 5), 0, -9.8, 0), body, N * 2);
    P.band = Pool(at(new T.CylinderGeometry(2.9, 2.9, 2.6, 8), 0, -3.4, 0), body, N);
    P.head = Pool(sph(8.4, 14, 11).scale(1, 0.96, 1), body, N, S);
    P.eyes = Pool(merge([at(sph(1.35, 6, 5), 7.7, 0.8, -3), at(sph(1.35, 6, 5), 7.7, 0.8, 3)]), body, N);
    P.glare = Pool(merge([at(sph(1.7, 6, 5), 7.4, 1, -3.1), at(sph(1.7, 6, 5), 7.4, 1, 3.1)]), shiny, N);
    P.jaw = Pool(at(new T.BoxGeometry(2, 1.8, 6), 7.2, -3.6, 0), body, N);
    const cone = new T.ConeGeometry(7.8, 14, 10, 4); at(cone, 0, 7, 0); { const q = cone.attributes.position; for (let i = 0; i < q.count; i++) { const h = q.getY(i) / 14; q.setX(i, q.getX(i) - h * h * 7); q.setY(i, q.getY(i) - h * h * 2.5); } cone.computeVertexNormals(); }
    P.hat = Pool(cone, body, N, S); P.brim = Pool(new T.TorusGeometry(7.7, 1.9, 6, 12).rotateX(Math.PI / 2), body, N); P.pom = Pool(at(sph(2.5, 7, 5), -7, 11.8, 0), body, N);
    P.headband = Pool(merge([new T.CylinderGeometry(8.75, 8.75, 3.2, 12), at(new T.BoxGeometry(3, 2, 5).rotateY(0.4), -9.4, -0.6, 0), at(new T.BoxGeometry(4, 1.4, 2.4).rotateZ(0.6), -10.8, -2.4, 1.6)]), body, N);
    P.hair = Pool(merge([[-1, 0, 0], [2.5, 2.5, 0.3], [2, -3, -0.3], [-4.5, 2, 0.5], [-4, -2.6, -0.4]].map(([x, z, l]) => at(new T.ConeGeometry(2.6, 6, 5).rotateX(l), x, 8.8, z))), body, N);
    P.dome = Pool(merge([new T.SphereGeometry(9.1, 12, 6, 0, 6.2832, 0, 1.45), at(new T.CylinderGeometry(9.3, 9.6, 1.2, 12).scale(1.18, 1, 1), 1.4, 0.9, 0)]), body, 60, S);
    P.horn = Pool(merge([-1, 1].map((q) => at(new T.ConeGeometry(2, 9, 6).rotateX(q * 0.5), 0.5, 10, q * 5.4))), body, 20, S);
    P.beard = Pool(at(sph(6, 9, 7).scale(0.7, 1.15, 1), 5, -6.5, 0), body, 12);
    P.party = Pool(at(new T.ConeGeometry(4.4, 11, 8), 0, 13, 0), body, 80);
    P.shield = Pool(new T.CylinderGeometry(14, 14, 24, 10, 1, true, Math.PI / 2 - 0.85, 1.7), lam({ side: T.DoubleSide }), 20, S);
    P.stick = Pool(at(new T.CylinderGeometry(1, 1, 1, 7), 0, 0.5, 0), body, 400, S);
    P.box = Pool(new T.BoxGeometry(1, 1, 1), body, 500, S); P.ball = Pool(sph(1, 10, 8), body, 260, S);
    P.gem = Pool(new T.OctahedronGeometry(1), shiny, 240);
    P.dart = Pool(merge([paint(at(new T.CylinderGeometry(1.5, 1.5, 7, 6).rotateZ(Math.PI / 2), -1.6, 0, 0), '#e23434'), paint(at(new T.CylinderGeometry(1.75, 1.75, 3, 6).rotateZ(Math.PI / 2), 3.4, 0, 0), '#35d84a')]), lam({ vertexColors: true, emissive: '#241010' }), 620);
    P.fx = Pool(new T.BoxGeometry(1, 1, 1), shiny, 420);
    P.guns = {}; const gm = lam({ vertexColors: true, emissive: '#101018' }); for (const id of ['jolt', 'outlaw', 'stryfe', 'fdl3', 'proton', 'moab', 'meowser', 'seagull']) { const q = gunGeo(id); if (q) P.guns[id] = Pool(q, gm, 24, S); }
    const flat = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), add = (map, o) => new T.MeshBasicMaterial(Object.assign({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }, o));
    P.print = Pool(new T.CircleGeometry(1, 7).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false }), 330, { order: 1 });
    P.blob = Pool(flat.clone(), new T.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,.55)'], [0.6, 'rgba(0,0,0,.3)'], [1, 'rgba(0,0,0,0)']]), color: '#0a1230', transparent: true, depthWrite: false }), 320, { order: 2 });
    P.glow = Pool(flat, add(radial([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,.42)'], [1, 'rgba(255,255,255,0)']])), 420, { order: 3 });
    P.ring = Pool(new T.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), add(null, { side: T.DoubleSide }), 60, { order: 4 });
    P.halo = Pool(new T.PlaneGeometry(2, 2).rotateX(-LOOK.pitch), add(P.glow.m.material.map), 420, { order: 6 });          // glows that face the camera
    P.beam = Pool(at(new T.CylinderGeometry(1, 1, 1, 8, 1, true), 0, 0.5, 0), add(null), 16, { order: 6 });
    P.puff = Pool(sph(1, 14, 10), add(null, { opacity: 0.55 }), 14, { order: 5 });
    P.icon = {};
  }
  function iconPool(id) {                                 // pickups: the little pixel icons, standing up and facing the camera
    if (P.icon[id]) return P.icon[id];
    const t = new T.CanvasTexture(iconCanvas(id)); t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace;
    return (P.icon[id] = Pool(new T.PlaneGeometry(1, 1).rotateX(-0.45), new T.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: T.DoubleSide }), 60));
  }

  // ---- the yard: everything that stands still. Rebuilt only when cover changes. ----
  function sameEnv(g) { const o = g.obstacles; if (env && env.g === g && envSig.length === o.length) { for (let i = 0; i < o.length; i++) if (envSig[i] !== o[i]) return true; return false; } return true; }
  function buildEnv(g) {
    if (env) { for (const m of env.list) { scene.remove(m); m.dispose(); } }
    envSig = g.obstacles.slice(); env = { g, list: [], bulbs: null, bulbInfo: [], trees: [] };
    const U = env.geo = buildEnv.geo || (buildEnv.geo = envGeo()), mat = buildEnv.mat || (buildEnv.mat = { body: seeThrough(lam({ vertexColors: true })), plain: seeThrough(lam({})), lit: new T.MeshBasicMaterial({}) });
    const L = { tree: [], snowman: [], box: [], cyl: [], ball: [], roof: [], lit: [], bulb: [], star: [], rock: [] }, E = new T.Euler(), Q = new T.Quaternion(), Ps = new T.Vector3(), Sc = new T.Vector3();
    const add = (k, x, y, z, sx, sy, sz, c, ry, rx, rz) => { const m = new T.Matrix4(); E.set(rx || 0, ry || 0, rz || 0); m.compose(Ps.set(x, y, z), Q.setFromEuler(E), Sc.set(sx, sy, sz)); L[k].push([m, c || '#ffffff']); };
    const A = C0.arena, WR = ['#c8102e', '#1c7a4c', '#2a5bc0', '#d9a21b', '#8a3bb8', '#e8eef5'], RB = ['#ffd166', '#ffffff', '#ffd166', '#c8102e', '#ffd166', '#c8102e'];
    const gift = (x, z, w, d, h, y, n, ry) => {
      const c = WR[n % 6], r = RB[n % 6], t = Math.min(9, w * 0.2, d * 0.3); add('box', x, y + h / 2, z, w, h, d, c, ry); add('box', x, y + h - 3, z, w + 3, 7, d + 3, c, ry);
      add('box', x, y + h / 2 + 0.6, z, t, h + 1.6, d + 3.8, r, ry); add('box', x, y + h / 2 + 0.6, z, w + 3.8, h + 1.6, t, r, ry);
      add('ball', x - 5, y + h + 4, z, 6, 4, 4, r, ry); add('ball', x + 5, y + h + 4, z, 6, 4, 4, r, ry); add('box', x + w * 0.2, y + h + 1, z - d * 0.2, w * 0.5, 2.4, d * 0.45, '#f4f8ff', ry);
    };
    g.obstacles.forEach((o, i) => {
      const s = Math.floor(o.x * 7 + o.y * 13);
      if (o.shape === 'circle' && (o.kind === 'tree')) {
        const k = o.r; add('tree', o.x, 0, o.y, k, k * (0.95 + hash(s) * 0.25), k, '#ffffff', hash(s + 1) * 6); env.trees.push(o); const hk = k * (0.95 + hash(s) * 0.25);
        add('star', o.x, hk * 3.62, o.y, 6, 6, 6, '#ffe27a');
        for (let j = 0; j < 16; j++) { const lv = j / 16, yy = 0.75 + lv * 2.5, rr = (1.42 - lv * 1.28), a = j * 2.4 + hash(s + 2) * 6; add('bulb', o.x + Math.cos(a) * rr * k, yy * hk, o.y + Math.sin(a) * rr * k, 2.7, 2.7, 2.7, '#fff'); env.bulbInfo.push([col(BULB_COLORS[(j + s) % 5]), hash(s + j) * 6.28]); }
      } else if (o.kind === 'snowman') add('snowman', o.x, 0, o.y, o.r, o.r, o.r, '#ffffff', -Math.PI / 2 + (hash(s) - 0.5) * 1.4);
      else if (o.kind === 'gifts') {
        const X = o.x + o.w / 2, Z = o.y + o.h / 2, h = 30 + hash(s) * 14; gift(X, Z, o.w - 3, o.h - 3, h, 0, s, 0);
        if (Math.min(o.w, o.h) > 40) gift(X + (hash(s + 3) - 0.5) * o.w * 0.25, Z + (hash(s + 4) - 0.5) * o.h * 0.2, o.w * 0.46, o.h * 0.5, 22, h, s + 1 + Math.floor(hash(s + 5) * 4), (hash(s + 6) - 0.5) * 0.7);
      } else if (o.kind === 'crate') { const X = o.x + o.w / 2, Z = o.y + o.h / 2; add('box', X, 14, Z, o.w, 28, o.h, '#9a6a3a'); add('box', X, 14, Z, o.w + 1.5, 4, o.h + 1.5, '#6b4522'); add('box', X, 29, Z, o.w * 0.8, 2.5, o.h * 0.8, '#f4f8ff'); }
      else if (o.kind === 'fence') {                       // candy-cane posts and rails
        const long = o.w > o.h, len = long ? o.w : o.h, n = Math.max(2, Math.round(len / 34)), cx = o.x + o.w / 2, cz = o.y + o.h / 2;
        for (let j = 0; j <= n; j++) { const u = (j / n - 0.5) * (len - 8), X = long ? cx + u : cx, Z = long ? cz : cz + u; for (let q = 0; q < 5; q++) add('cyl', X, 3.5 + q * 7, Z, 4.6, 7, 4.6, q % 2 ? '#ffffff' : '#d01733'); add('ball', X, 38, Z, 5.6, 5, 5.6, '#f4f8ff'); }
        const m = Math.round(len / 13); for (const y of [13, 26]) for (let j = 0; j < m; j++) { const u = ((j + 0.5) / m - 0.5) * (len - 8), q = (len - 8) / m; add('box', long ? cx + u : cx, y, long ? cz : cz + u, long ? q : 4, 5.5, long ? 4 : q, j % 2 ? '#ffffff' : '#d01733'); }
      } else if (o.shape === 'circle') add('rock', o.x, o.r * 0.35, o.y, o.r, o.r * 0.9, o.r, '#7d8aa0', hash(s) * 6);
      else add('box', o.x + o.w / 2, 18, o.y + o.h / 2, o.w, 36, o.h, '#66758f');
    });
    for (const d of g.decor) {
      const s = Math.floor(d.x * 3 + d.y * 5);
      if (d.kind === 'mound') add('ball', d.x, 0, d.y, 26 * d.s, 7 * d.s, 17 * d.s, '#f2f7ff', d.a);
      else if (d.kind === 'bush') { for (let j = 0; j < 3; j++) add('ball', d.x + (j - 1) * 8 * d.s, 5 * d.s, d.y + (j % 2) * 5, 9 * d.s, 8 * d.s, 9 * d.s, j === 1 ? '#14805c' : '#0c6a4b'); add('ball', d.x, 11 * d.s, d.y, 10 * d.s, 3.6 * d.s, 8 * d.s, '#f4f8ff'); }
      else if (d.kind === 'stake') { for (let q = 0; q < 5; q++) add('cyl', d.x, 2.5 + q * 5, d.y, 2.2, 5, 2.2, q % 2 ? '#d01733' : '#ffffff'); add('cyl', d.x + 3.6, 26, d.y, 2.2, 8, 2.2, '#d01733', 0, 0, 1.2); add('cyl', d.x + 7.5, 23.5, d.y, 2.2, 5, 2.2, '#ffffff'); }
      else { add('rock', d.x, 3 * d.s, d.y, 9 * d.s, 7 * d.s, 7 * d.s, '#7d8aa0', d.a); add('ball', d.x, 8 * d.s, d.y, 6.5 * d.s, 2.6 * d.s, 5 * d.s, '#f4f8ff', d.a); }
    }
    // the edge of the yard: striped posts with a string of lights, then neighbours' houses and woods
    const per = []; for (let x = 0; x <= A.width; x += 80) per.push([x, -10], [x, A.height + 10]); for (let y = 80; y < A.height; y += 80) per.push([-10, y], [A.width + 10, y]);
    per.forEach(([x, z], i) => { for (let q = 0; q < 4; q++) add('cyl', x, 4 + q * 8, z, 4, 8, 4, q % 2 ? '#ffffff' : '#d01733'); add('ball', x, 34, z, 5, 4.5, 5, '#f4f8ff'); });
    for (const [z, y] of [[-10, 12], [-10, 25], [A.height + 10, 12], [A.height + 10, 25]]) add('box', A.width / 2, y, z, A.width + 20, 4, 3, '#eef3fb');
    for (const [x, y] of [[-10, 12], [-10, 25], [A.width + 10, 12], [A.width + 10, 25]]) add('box', x, y, A.height / 2, 3, 4, A.height + 20, '#eef3fb');
    for (let i = 0; i < A.width / 40; i++) for (const z of [-10, A.height + 10]) { add('bulb', i * 40 + 20, 31 - (i % 2) * 3, z, 2.6, 2.6, 2.6, '#fff'); env.bulbInfo.push([col(BULB_COLORS[i % 5]), i * 1.3]); }
    const house = (x, z, w, d, h, c, ry) => {
      const f = Math.cos(ry), q = Math.sin(ry), pt = (lx, lz) => [x + lx * f + lz * q, z - lx * q + lz * f]; add('box', x, h / 2, z, w, h, d, c, ry); add('roof', x, h, z, w * 1.12, h * 0.72, d * 1.16, '#eef4ff', ry); add('roof', x, h - 6, z, w * 1.16, h * 0.7, d * 1.12, '#4a2c30', ry);
      { const [a, b] = pt(w * 0.28, -d * 0.1); add('box', a, h * 1.45, b, 26, 60, 26, '#6b3a34', ry); add('box', a, h * 1.45 + 32, b, 32, 6, 32, '#f4f8ff', ry); }
      for (const u of [-0.32, 0.32]) { const [a, b] = pt(u * w, d / 2 + 1); add('lit', a, h * 0.5, b, 40, 44, 3, '#ffc766', ry); add('box', a, h * 0.5, b, 4, 46, 6, '#f4f8ff', ry); add('box', a, h * 0.5, b, 44, 4, 6, '#f4f8ff', ry); }
      const [a, b] = pt(0, d / 2 + 1); add('box', a, h * 0.32, b, 38, h * 0.64, 4, '#7a2230', ry);
      for (let j = 0; j < 12; j++) { const [a2, b2] = pt((j / 11 - 0.5) * w * 1.08, d * 0.58); add('bulb', a2, h - 4, b2, 4, 4, 4, '#fff'); env.bulbInfo.push([col(BULB_COLORS[j % 5]), j]); }
    };
    house(520, -230, 300, 190, 130, '#7c5a50', 0); house(1330, -260, 340, 200, 140, '#56708c', 0.05); house(2150, -240, 300, 190, 125, '#6f7f5c', -0.04); house(2870, -250, 320, 200, 135, '#8c6a4a', 0);
    house(-260, 640, 300, 190, 130, '#6a5a80', Math.PI / 2); house(-250, 1450, 300, 190, 130, '#7c5a50', Math.PI / 2); house(A.width + 250, 560, 300, 190, 130, '#56708c', -Math.PI / 2); house(A.width + 260, 1400, 320, 190, 135, '#6f7f5c', -Math.PI / 2);
    for (let i = 0; i < 190; i++) {
      const side = i % 4, u = hash(i * 3.1), v = 90 + hash(i * 5.7) * 620, x = side < 2 ? -500 + u * (A.width + 1000) : side === 2 ? -v : A.width + v, z = side === 0 ? -v - 260 * (v < 340 ? 1 : 0) : side === 1 ? A.height + v : -300 + u * (A.height + 600), k = 24 + hash(i * 7.3) * 20;
      if (side >= 2 && [640, 1450, 560, 1400].some((q) => Math.abs(z - q) < 210) && v < 440) continue; add('tree', x, 0, z, k, k * (1.1 + hash(i) * 0.4), k, '#8fa3c4', u * 6);
    }
    const mk = (k, geo, m, cast) => { const l = L[k]; if (!l.length) return null; const q = new T.InstancedMesh(geo, m, l.length); l.forEach(([mm, c], i) => { q.setMatrixAt(i, mm); const cc = col(c); q.instanceColor = q.instanceColor || new T.InstancedBufferAttribute(new Float32Array(l.length * 3), 3); q.instanceColor.array.set(cc, i * 3); }); q.castShadow = cast; q.receiveShadow = cast; q.frustumCulled = false; scene.add(q); env.list.push(q); return q; };
    mk('tree', U.tree, mat.body, true); mk('snowman', U.snowman, mat.body, true); mk('box', U.box, mat.plain, true); mk('cyl', U.cyl, mat.plain, true); mk('ball', U.ball, mat.plain, true); mk('rock', U.rock, mat.plain, true); mk('roof', U.roof, mat.plain, true);
    mk('lit', U.box, mat.lit, false); mk('star', U.star, mat.lit, false); env.bulbs = mk('bulb', U.bulb, mat.lit, false);
  }
  function envGeo() {
    const cone = (r, h, y, c) => paint(at(new T.ConeGeometry(r, h, 9), 0, y + h / 2, 0), c), ball = (r, x, y, z, c, a) => paint(at(new T.SphereGeometry(r, a || 12, a ? a - 2 : 9), x, y, z), c), tiers = [];
    [[1.55, 1.25, 0.5], [1.25, 1.15, 1.15], [0.95, 1.05, 1.8], [0.62, 0.95, 2.5]].forEach(([r, h, y], i) => { tiers.push(cone(r, h, y, i % 2 ? '#14805a' : '#0d6a4a')); tiers.push(paint(at(new T.ConeGeometry(r * 0.66, h * 0.62, 9), 0, y + h * 0.71 + 0.015, 0), '#f2f8ff')); });
    const roof = new T.CylinderGeometry(0.577, 0.577, 1, 3).rotateX(Math.PI / 2).rotateY(Math.PI / 2); roof.computeBoundingBox(); { const b = roof.boundingBox; roof.translate(0, -b.min.y, 0).scale(1 / (b.max.x - b.min.x), 1 / (b.max.y - b.min.y), 1 / (b.max.z - b.min.z)); }
    return {
      tree: merge([paint(at(new T.CylinderGeometry(0.2, 0.26, 0.7, 7), 0, 0.35, 0), '#5a3a20')].concat(tiers)),
      snowman: merge([ball(1, 0, 0.8, 0, '#f6faff'), ball(0.74, 0, 2.05, 0, '#f6faff'), ball(0.54, 0, 3.0, 0, '#f6faff'), paint(at(new T.CylinderGeometry(0.62, 0.62, 0.09, 12), 0, 3.4, 0), '#1c1c26'), paint(at(new T.CylinderGeometry(0.4, 0.42, 0.62, 12), 0, 3.72, 0), '#1c1c26'), paint(at(new T.CylinderGeometry(0.43, 0.43, 0.13, 12), 0, 3.5, 0), '#c8102e'),
        paint(at(new T.TorusGeometry(0.5, 0.14, 6, 12).rotateX(Math.PI / 2), 0, 2.62, 0), '#c8102e'), paint(at(new T.BoxGeometry(0.14, 0.62, 0.24), 0.62, 2.3, 0.22), '#c8102e'), paint(at(new T.ConeGeometry(0.1, 0.6, 6).rotateZ(-Math.PI / 2), 0.78, 2.98, 0), '#ff8a1c'),
        ball(0.075, 0.48, 3.14, -0.19, '#15151c', 6), ball(0.075, 0.48, 3.14, 0.19, '#15151c', 6), ball(0.08, 0.72, 2.2, 0, '#15151c', 6), ball(0.08, 0.72, 1.92, 0, '#15151c', 6), paint(at(new T.CylinderGeometry(0.05, 0.07, 1.3, 5).rotateX(1.05), 0, 2.45, 1.15), '#5b3a1e'), paint(at(new T.CylinderGeometry(0.05, 0.07, 1.3, 5).rotateX(-1.05), 0, 2.45, -1.15), '#5b3a1e')]),
      box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 8), ball: new T.SphereGeometry(1, 10, 7), rock: new T.IcosahedronGeometry(1, 0), roof, bulb: new T.SphereGeometry(1, 6, 5), star: new T.OctahedronGeometry(1.25),
    };
  }

  // ---- people ----
  function step(e) {                                      // how far they walked since last frame (same bookkeeping as the sprites)
    if (e.lx === undefined) { e.lx = e.x; e.ly = e.y; e.wp = 0; e.moving = 0; }
    const m = Math.hypot(e.x - e.lx, e.y - e.ly); if (m > 0.25 && m < 40) { e.wp += m * 0.085; e.moving = 6; e.fa = Math.atan2(e.y - e.ly, e.x - e.lx); } else if (e.moving > 0) e.moving--; e.lx = e.x; e.ly = e.y;
    return Math.min(1, (e.moving || 0) / 4);
  }
  const WHITE = [2.2, 2.2, 2.2], K = (hex, o) => (o.flash ? WHITE : col(hex));
  const looks = {};
  function look(kind, id, extra) { const k = kind + id + (extra || ''); return looks[k] || (looks[k] = Sprites.look(kind, id, extra)); }
  // o: { hat: santa|dome|hood|band|none, arms: aim|zombie|up|idle|cheer, armband, eyes: human|glow, flash, dim, lift, lean, beard, horns, party }
  function person(x, z, a, size, L, walk, phase, o) {
    const q = o.dim === undefined ? 1 : o.dim, sw = Math.sin(phase * Math.PI) * 0.75 * walk, hop = Math.abs(Math.cos(phase * Math.PI)) * 1.6 * walk, lean = o.lean || 0;
    B.x = x; B.z = z; B.y = (o.lift || 0); B.k = size; B.c = Math.cos(a); B.s = Math.sin(a);
    const pants = K(L.p, o), shoe = K(L.o || '#222222', o), shirt = K(L.c, o), slv = K(L.a, o), skin = K(L.s, o);
    part(P.leg, 0, 11, -3.2, sw, 1, 1, 1, pants, q); part(P.leg, 0, 11, 3.2, -sw, 1, 1, 1, pants, q); part(P.shoe, 0, 11, -3.2, sw, 1, 1, 1, shoe, q); part(P.shoe, 0, 11, 3.2, -sw, 1, 1, 1, shoe, q);
    B.y += hop * size;
    part(P.torso, lean * 5, 18.2, 0, -lean, 1, 1, 1, shirt, q); part(P.belt, lean * 2, 12.6, 0, -lean, 1, 1, 1, K(L.u || '#2a2018', o), q);
    const hx = lean * 14, hy = 32.6 - lean * 3; let tl, tr;
    if (o.arms === 'aim') { tl = 1.3; tr = 1.42; } else if (o.arms === 'zombie') { const w = Math.sin(phase * 2.2 + size * 9) * 0.22; tl = 1.42 + w; tr = 1.42 - w; } else if (o.arms === 'up') { tl = tr = 2.75; } else if (o.arms === 'cheer') { tl = tr = 2.6 + Math.sin(phase * 6) * 0.3; } else { tl = -sw * 0.9; tr = sw * 0.9; }
    if (o.wind) { tl += 0.9; tr += 0.9; }
    part(P.arm, lean * 9, 23.6, -7.2, tl, 1, 1, 1, slv, q); part(P.arm, lean * 9, 23.6, 7.2, tr, 1, 1, 1, slv, q); part(P.hand, lean * 9, 23.6, -7.2, tl, 1, 1, 1, skin, q); part(P.hand, lean * 9, 23.6, 7.2, tr, 1, 1, 1, skin, q);
    if (o.armband) part(P.band, lean * 9, 23.6, -7.2, tl, 1, 1, 1, K(o.armband, o), q);
    part(P.head, hx, hy, 0, 0, 1, 1, 1, skin, q);
    if (o.eyes === 'glow') { part(P.glare, hx, hy, 0, 0, 1, 1, 1, col(L.e), 1); part(P.jaw, hx, hy, 0, 0, 1, 1, 1, col('#2a0c0c'), q); } else part(P.eyes, hx, hy, 0, 0, 1, 1, 1, col(L.e || '#1c1c2e'), 1);
    if (o.hat === 'santa') { part(P.hat, hx - 0.6, hy + 3.6, 0, 0.12, 1.06, 1, 1.06, K(L.h, o), q); part(P.brim, hx - 0.4, hy + 3.9, 0, 0.12, 1.06, 1, 1.06, K(L.w, o), q); part(P.pom, hx - 0.6, hy + 3.6, 0, 0.12, 1.06, 1, 1.06, K(L.w, o), q); }
    else if (o.hat === 'dome') part(P.dome, hx, hy + 1.6, 0, 0.1, 1, 1, 1, K(L.h, o), q);
    else if (o.hat === 'hood') { part(P.head, hx - 1, hy + 0.7, 0, 0, 1.1, 1.08, 1.1, K(L.h, o), q); part(P.headband, hx, hy + 3.4, 0, 0, 1.08, 0.7, 1.08, K(L.w, o), q); part(P.eyes, hx + 1.2, hy, 0, 0, 1, 1.1, 1, WHITE, 0.5); }
    else if (o.hat === 'band' || o.hat === 'hair') { part(P.hair, hx, hy, 0, 0, 1, 1, 1, K(L.q || '#2a2018', o), q); if (o.hat === 'band') part(P.headband, hx, hy + 3.6, 0, 0, 1, 1, 1, K(L.b || '#ff8a00', o), 1.15 * q); }
    if (o.beard) part(P.beard, hx, hy, 0, 0, 1, 1, 1, K('#ffffff', o), q);
    if (o.horns) part(P.horn, hx, hy, 0, 0, 1.2, 1.2, 1.2, col(o.horns), q);
    if (o.party) part(P.party, hx, hy, 0, 0, 1, 1, 1, col(o.party), 1.1);
    if (quality < 2) put(P.blob, x, 0.5, z, 15 * size, 1, 12 * size, 0, WHITE, 1);
  }
  function gun(id, kick) { const p = P.guns[id] || P.guns.outlaw; if (p) part(p, 11.5 - (kick || 0) * 3.5, 21.5, 5, (kick || 0) * 0.12, 1.25, 1.25, 1.25, WHITE, 0.5); }
  const sizeOf = (r) => (r >= 30 ? 2 : r >= 18 ? 1.5 : 1);
  const HATS = { ninja: 'hood', sniper: 'dome', engineer: 'dome' };
  const glow = (c, x, z, r, k) => put(P.glow, x, 0.9, z, r, 1, r, 0, col(c), k), halo = (c, x, y, z, r, k) => put(P.halo, x, y, z, r, r, r, 0, col(c), k), ring = (c, x, z, r, k) => put(P.ring, x, 1.2, z, r, 1, r, 0, col(c), k === undefined ? 0.9 : k);
  function stars(x, y, z, t, n) { for (let k = 0; k < n; k++) { const a = t * 5 + k * 6.283 / n; put(P.gem, x + Math.cos(a) * 13, y, z + Math.sin(a) * 13, 2.6, 2.6, 2.6, t * 3, col('#ffd166'), 1); } }

  function zombie(g, z, t) {
    const def = C0.zombies.types[z.type], out = z.state === 'out' || z.state === 'circling', walk = step(z), s = sizeOf(z.r) * (z.type === 'fast' ? 0.92 : z.elite ? 1.1 : 1) * (z.type === 'tank' ? 1.08 : 1);
    const L = look('z', z.type, out ? 'out' : ''), stun = z.stun > 0, hop = z.conga && !stun && z.state === 'active' ? Math.abs(Math.sin(t * 7 + z.ci * 0.9)) * 11 : 0, wave = z.conga ? t * 1.2 + z.ci : z.wp;
    person(z.x, z.y, z.face, s, L, walk, wave, { hat: z.type === 'sapper' ? 'dome' : out ? 'hair' : 'band', arms: out ? 'up' : z.conga ? 'cheer' : stun ? 'idle' : 'zombie', eyes: 'glow', flash: z.flash > 0, dim: out ? 0.62 : z.tucked ? 0.6 : stun ? 0.75 : 1, lift: hop, lean: out ? 0 : stun ? 0.3 : z.lw > 0 ? 0.34 : 0.2, wind: z.lw > 0, horns: z.type === 'demon' ? '#e8d6b0' : null, party: z.conga ? ['#ff8cf0', '#ffd166', '#7bf0a0', '#9bd1ff'][z.ci % 4] : null });
    if (out) return;
    if (z.type === 'noodle') { const a = z.face + Math.sin(z.wiggle) * 0.8, Ln = z.r + def.reach + 6, w = Math.sin(z.wiggle * 1.7) * 9, hx = z.x + Math.cos(z.face) * 11, hz = z.y + Math.sin(z.face) * 11, mx = (hx + z.x + Math.cos(a) * Ln) / 2 - Math.sin(a) * w, mz = (hz + z.y + Math.sin(a) * Ln) / 2 + Math.cos(a) * w; stick(P.stick, hx, 20, hz, mx, 27, mz, 3.6, col('#ff4fa3')); stick(P.stick, mx, 27, mz, z.x + Math.cos(a) * Ln, 21, z.y + Math.sin(a) * Ln, 3.6, col('#ff4fa3')); }
    if (z.shield) part(P.shield, 0, 17, 0, 0, 1.15, 1.05, 1.15, col('#aeb9c6'));
    if (z.type === 'boomer') { const a = z.swing, Ln = z.r + def.reach, ex = z.x + Math.cos(a) * Ln, ez = z.y + Math.sin(a) * Ln; stick(P.stick, z.x - Math.cos(a) * 8, 19, z.y - Math.sin(a) * 8, ex, 21, ez, 2.4, col('#7a4b1a')); put(P.ball, ex, 21, ez, 6.5, 6.5, 6.5, 0, col('#ff7a00'), 1.4); if (z.state === 'planted') { ring('#ff7a00', z.x, z.y, def.ringR); glow('#ff7a00', z.x, z.y, 130, 0.5 + 0.2 * Math.sin(t * 6)); } }
    if (z.type === 'spitter' && !stun) put(P.ball, wx(12, 7), 24 + (z.wind > 0 ? 12 : 0), wz(12, 7), 5.5, 5.5, 5.5, 0, col('#e23b3b'));
    if (z.type === 'tank') { part(P.head, 1, 24, -8.5, 0, 0.55, 0.5, 0.55, col('#4a5648')); part(P.head, 1, 24, 8.5, 0, 0.55, 0.5, 0.55, col('#4a5648')); }
    if (z.type === 'sapper') stick(P.stick, wx(13, 7), 12, wz(13, 7), wx(16, 7), 32, wz(16, 7), 1.5, col('#c0c6d0'));
    if (z.type === 'demon') glow('#b04dff', z.x, z.y, 60, 0.5 + 0.15 * Math.sin(t * 7));
    if (z.type === 'jack' && z.flags) z.flags.forEach((c, i) => { const lz = (i - 1.5) * 6; stick(P.stick, wx(-8, lz), 12, wz(-8, lz), wx(-13, lz), 34, wz(-13, lz), 0.9, col('#3a2a12')); put(P.box, wx(-15, lz), 31 * 1.1, wz(-15, lz), 7, 6, 1, t + i, col(c), 1.2); });
    if (z.elite) { ring('#ffd166', z.x, z.y, z.r + 14, 0.7 + 0.2 * Math.sin(t * 6)); glow('#ffd166', z.x, z.y, 60, 0.4); put(P.box, z.x, 76 + Math.sin(t * 3) * 3, z.y, 15, 11, 11, t, col('#c8102e')); put(P.box, z.x, 76 + Math.sin(t * 3) * 3, z.y, 4, 12, 12, t, col('#ffd166')); }
    if (z.swipeT > 0 || z.lw > 0) glow('#ff3b3b', z.x + Math.cos(z.face) * 20, z.y + Math.sin(z.face) * 20, 34, 0.7);
    if (z.frozen > 0) put(P.ball, z.x, 14, z.y, z.r + 5, 20, z.r + 5, 0, col('#bfe8ff'));
    if (stun) stars(z.x, 50 * s, z.y, t, 3);
  }
  const BOSSLOOK = { zena: { hat: 'dome' }, bfz: { hat: 'band' }, gingerbread: { hat: 'none' }, mod: { hat: 'dome' }, oz: { hat: 'band' }, mallsanta: { hat: 'santa', beard: true }, krampus: { hat: 'none', horns: '#e6d6a8' } };
  const BOSSSIZE = { zena: 1.5, bfz: 2.5, gingerbread: 1.5, mod: 1.5, oz: 1, mallsanta: 2.4, krampus: 1.7 };
  function boss(b, t) {
    const o = BOSSLOOK[b.boss] || { hat: 'none' }, s = b.boss === 'gingerbread' && b.gen ? (b.gen === 1 ? 1 : 0.75) : BOSSSIZE[b.boss] || 1.5, walk = step(b), a = b.act === 'wind' || b.act === 'crouch' ? b.face : b.fa !== undefined && b.boss !== 'krampus' ? b.fa : b.face, B0 = C0.bosses[b.boss] || {};
    if (b.hidden) { halo('#9fc4ff', b.x, 30, b.y, 40, 0.12 + 0.06 * Math.sin(t * 9)); return; }
    person(b.x, b.y, a, s, look('b', b.boss), walk, b.wp, Object.assign({ arms: b.boss === 'krampus' && b.act !== 'hunt' ? 'idle' : 'zombie', eyes: 'glow', flash: b.flash > 0, dim: b.stun > 0 ? 0.7 : 1, lift: b.lift || 0, lean: 0.16 }, o));
    glow(b.boss === 'krampus' ? '#ff2b2b' : '#ff7a2a', b.x, b.y, 110, 0.4 + 0.1 * Math.sin(t * 4));
    if (b.boss === 'bfz') { const Ln = b.r + (B0.noodleReach || 46) + 10, sw = Math.sin(b.swing || t * 4) * 0.6; for (const q of [-1, 1]) { const an = a + q * (0.9 + sw * q), hx = wx(12, q * 8), hz = wz(12, q * 8), ex = b.x + Math.cos(an) * Ln, ez = b.y + Math.sin(an) * Ln; stick(P.stick, hx, 50, hz, (hx + ex) / 2, 62, (hz + ez) / 2, 6, col(q < 0 ? '#ff5fb8' : '#3bd1ff')); stick(P.stick, (hx + ex) / 2, 62, (hz + ez) / 2, ex, 26, ez, 6, col(q < 0 ? '#ff5fb8' : '#3bd1ff')); } }
    if (b.boss === 'zena' && b.act === 'wind') { const Ln = b.speed * B0.chargeMult * B0.chargeSec + b.r; for (let i = 0; i < 10; i++) glow('#ff3b3b', b.x + b.cx * Ln * i / 10, b.y + b.cy * Ln * i / 10, b.r * 1.6, 0.8); }
    if (b.act === 'wind' || b.act === 'crouch') ring('#ff3b3b', b.x, b.y, b.r + 14, 0.5 + 0.5 * Math.sin(t * 40));
    if (b.boss === 'krampus') {                          // the sack
      part(P.head, -10, 20, 0, 0, 1.15, 1.35, 1.2, col('#8a6540')); part(P.belt, -10, 31, 0, 0, 0.6, 1, 0.6, col('#4a3018'));
      if (b.act === 'hunt' && b.victim) for (let i = 1; i < 9; i++) glow('#ff3b3b', b.x + (b.victim.x - b.x) * i / 9, b.y + (b.victim.y - b.y) * i / 9, 12, 0.6);
    }
    if (b.stun > 0) stars(b.x, 46 * s, b.y, t, 4);
  }
  function human(g, h, t) {
    if (h.state === 'snatched') { const k = g.krampus; if (k) { B.x = k.x - Math.cos(k.face) * 18; B.z = k.y - Math.sin(k.face) * 18; B.y = 26; B.k = 1; B.c = Math.cos(t * 5); B.s = Math.sin(t * 5); const L = look('h', h.char || 'ally' + (h.look | 0)); part(P.head, 0, 34, 0, 0, 1, 1, 1, col(L.s)); part(P.eyes, 0, 34, 0, 0, 1, 1, 1, col('#1c1c2e')); part(P.hat, 0, 37, 0, 0, 1, 1, 1, col(L.h)); part(P.brim, 0, 37, 0, 0, 1, 1, 1, col(L.w)); } return; }
    const walk = step(h), id = h.char || 'ally' + (h.look | 0), act = h.state === 'active';
    person(h.x, h.y, h.face || 0, 1, look('h', id), walk, h.wp, { hat: HATS[id] || 'santa', arms: act ? 'aim' : 'up', armband: act ? '#ff8a00' : null, dim: act ? 1 : 0.65 });
    if (act) gun(h.gun || 'outlaw', Math.max(0, h.kick || 0));
    if (h.possessed) glow('#b04dff', h.x, h.y, 48, 0.8);
    if (h.vip) ring('#ffd166', h.x, h.y, h.r + 9);
    if (h.stunT > 0) stars(h.x, 50, h.y, t, 3);
    glow('#ffdca8', h.x, h.y, 80, 0.13);
  }
  function player(g, p, t) {
    const walk = step(p), blink = p.invuln > 0 && p.invuln < 100 && Math.floor(t * 12) % 2 ? 0.5 : 1;
    if (g.phase === 1) {
      const a = p.aimT > 0 ? p.aim : Math.atan2(p.dy, p.dx), id = g.run.char, ninja = typeof isNinja === 'function' && isNinja(g), b = C0.blasters[p.blaster].id;
      person(p.x, p.y, a, 1.04, look('h', id), walk, p.wp, { hat: HATS[id] || 'santa', arms: ninja ? 'idle' : 'aim', armband: '#ff8a00', dim: p.eff.cloak > 0 ? 0.6 : blink });
      if (!ninja) gun(b, p.kick);
      if (b === 'proton') { part(P.box, -9, 20, 0, 0, 7, 15, 13, col('#3b3f46')); part(P.box, -9, 27, 0, 0, 6, 5, 11, col('#ffd21a')); }
      if (p.carrying) part(P.box, 2, 50, 0, 0, 20, 15, 18, col('#9a6a3a'));
      if (p.kick > 0.45 && !ninja) { const m = 32; halo('#ffcf6a', wx(m, 5), 23, wz(m, 5), 20 * p.kick, 1); glow('#ffb950', wx(m, 5), wz(m, 5), 90, p.kick * 0.55); }
      if (p.eff.cloak > 0) glow('#50dcff', p.x, p.y, 70, 0.9); if (p.eff.shield > 0) { ring('#78e6ff', p.x, p.y, p.r + 11 + Math.sin(t * 8) * 1.5); halo('#78e6ff', p.x, 22, p.y, 36, 0.35); } if (p.armor) ring('#9bb7ff', p.x, p.y, p.r + 6); if (p.martyrT > 0) ring('#ff3c3c', p.x, p.y, p.r + 14, 0.6 + 0.4 * Math.sin(t * 14));
      if (g.rallyT > 0) ['#c8ccd4', '#e0262b', '#2ecc40', '#2b6dff', '#ffd400'].forEach((c, i) => ring(c, p.x, p.y, 46 + i * 5 + Math.sin(t * 6 + i) * 3, 0.8));
      if (p.caneLvl > 0 && !(p.eff.cloak > 0)) { const len = C0.cane.length + C0.cane.lengthPerLevel * (p.caneLvl - 1); for (let k = 0; k < 2; k++) { const a2 = p.caneA + k * Math.PI, c = Math.cos(a2), s = Math.sin(a2), n = Math.max(5, Math.round(len / 9)); for (let i = 1; i < n; i++) stick(P.stick, p.x + c * len * i / n, 17, p.y + s * len * i / n, p.x + c * len * (i + 1) / n, 17, p.y + s * len * (i + 1) / n, 3.3, col(i % 2 ? '#ffffff' : '#d01733')); } }
      if (p.stunT > 0) stars(p.x, 50, p.y, t, 3);
      ring('#ffd166', p.x, p.y, p.r + 3, 0.5);
    } else {
      const out = p.needBase && !g.sweep, L = look('z', 'basic', out ? 'out' : '');
      person(p.x, p.y, Math.atan2(p.dy, p.dx), 1.08, L, walk, p.wp, { hat: out ? 'hair' : 'band', arms: out ? 'up' : 'zombie', eyes: 'glow', dim: out ? 0.6 : blink, lean: 0.2 }); ring('#8fd14f', p.x, p.y, p.r + 5);
    }
  }

  // ---- everything lying about or flying ----
  function things(g, t, near) {
    const p = g.p, A = C0.arena;
    if (g.base) { const r = C0.player.baseRadius; ring('#78e664', g.base.x, g.base.y, r); glow('#6edc5a', g.base.x, g.base.y, r * 1.5, g.phase === 2 && p.needBase ? 0.55 : 0.25); }
    if (C0.visual.footprints && quality > 0) for (const f of g.prints) { const age = g.t - f.t; if (age < 28 && near(f.x, f.y, 10)) { const k = 1 - age / 28; put(P.print, f.x, 0.4, f.y, f.r * 0.42 * (0.5 + 0.5 * k), 1, f.r * 0.26 * (0.5 + 0.5 * k), f.a, col('#40557f')); } }
    for (const q of g.gems) if (near(q.x, q.y, 10)) { const k = q.big ? 9 : 5, c = q.big ? '#ff3b5c' : q.xp >= 5 ? '#ffd166' : q.xp >= 2 ? '#7bdcb5' : '#3ddc84'; put(P.gem, q.x, k + 2 + Math.sin(t * 3 + q.x) * 1.5, q.y, k * 0.75, k * 1.15, k * 0.75, t * 2 + q.x, col(c), 1.1); glow(c, q.x, q.y, 24, 0.4); }
    for (const d of g.darts) if (near(d.x, d.y, 10)) { if (d.ball) put(P.ball, d.x, 3, d.y, 3.4, 3.4, 3.4, 0, col('#ffe600')); else put(P.dart, d.x, 1.6, d.y, 1, 1, 1, d.a, WHITE, 0.45); if ((d.mine && g.ammoLim)) glow('#ffe9a0', d.x, d.y, 15, 0.5); }
    for (const b of g.bullets) if (near(b.x, b.y, 10)) { if (b.ball) put(P.ball, b.x, 21, b.y, 3.6, 3.6, 3.6, 0, col('#ffe600'), 1.3); else put(P.dart, b.x, 21, b.y, 1.15, 1.15, 1.15, Math.atan2(b.vy, b.vx), WHITE, 0.62); }
    for (const b of g.balls) { put(P.ball, b.x, 22, b.y, 7, 7, 7, b.spin, col('#e23b3b'), 1.1); put(P.blob, b.x, 0.6, b.y, 9, 1, 9, 0, WHITE); }
    for (const q of g.presents) if (near(q.x, q.y, 30) && !(q.life < 8 && Math.floor(q.life * 4) % 2)) {
      const y = 12 + Math.sin(q.bob) * 3; glow(q.kind === 'ammo' ? '#78c8ff' : '#ffd166', q.x, q.y, 62, 0.65);
      if (q.kind === 'special') { put(P.gem, q.x, y + 8, q.y, 13, 15, 5, t * 1.6, col('#ffd166'), 1.1); halo('#ffd166', q.x, y + 8, q.y, 34, 0.5); }
      else if (q.kind === 'ammo') { put(P.box, q.x, y, q.y, 24, 18, 18, t * 0.7, col('#1f6fd1')); for (let i = -1; i < 2; i++) put(P.box, q.x + i * 6, y + 12, q.y, 3.4, 9, 3.4, 0, col('#e23434')); }
      else { put(P.box, q.x, y, q.y, 21, 18, 21, t * 0.7, col('#d01733')); put(P.box, q.x, y, q.y, 5, 18.8, 21.8, t * 0.7, col('#ffd166')); put(P.box, q.x, y, q.y, 21.8, 18.8, 5, t * 0.7, col('#ffd166')); put(P.ball, q.x, y + 12, q.y, 6, 4, 4, t * 0.7, col('#ffdf8a')); }
    }
    const icon = (id, x, y, z, s) => put(iconPool(id), x, y, z, s, s, 1, 0, WHITE, 0.45);
    if (g.sockDrops) for (const s of g.sockDrops) if (near(s.x, s.y, 20)) { icon('sock', s.x, 12, s.y, 20); glow('#ffffff', s.x, s.y, 24, 0.4); }
    for (const u of g.pickups) if (near(u.x, u.y, 20) && !(u.life < 6 && Math.floor(u.life * 6) % 2)) { const c1 = u.kind === 'coin1', id = PICKUP_ICON[u.kind] || 'star'; icon(id === 'coin' ? coinIcon() : id, u.x, (c1 ? 10 : 17) + Math.sin(u.bob) * 3, u.y, c1 ? 14 : 25); glow(u.kind === 'freeze' ? '#9bd1ff' : '#ffd166', u.x, u.y, c1 ? 16 : 34, 0.45); }
    for (const c of g.chests) { put(P.box, c.x, 11, c.y, 34, 18, 22, 0, col('#c8102e')); put(P.box, c.x, 23, c.y, 36, 8, 24, 0, col('#e02a45')); put(P.box, c.x, 16, c.y, 6, 24, 25, 0, col('#ffd166')); glow('#ffd166', c.x, c.y, 80, 0.6 + 0.2 * Math.sin(t * 5)); }
    if (g.credChests) for (const c of g.credChests) if (!c.got) { put(P.box, c.x, 9, c.y, 26, 16, 18, 0, col('#7a4a1a')); put(P.box, c.x, 9, c.y, 6, 17, 19, 0, col('#ffd166')); }
    for (const l of g.lamps) if (near(l.x, l.y, 160)) { for (let q = 0; q < 6; q++) put(P.box, l.x, 4 + q * 8, l.y, 5, 8, 5, 0.5, col(q % 2 ? '#d01733' : '#ffffff')); const on = 0.8 + 0.2 * Math.sin(l.flick * 9); put(P.box, l.x, 50, l.y, 14, 3, 14, 0, col('#2a2a3a')); put(P.gem, l.x, 58, l.y, 7, 8, 7, 0.4, col('#ffe9a0'), on * 1.3); put(P.box, l.x, 66, l.y, 13, 3, 13, 0, col('#2a2a3a')); halo('#ffdf90', l.x, 58, l.y, 34, 0.7 * on); glow('#ffd890', l.x, l.y, 130, 0.55 * on); }
    for (const s of g.sentries) if (!(s.life < 1.5 && Math.floor(s.life * 8) % 2)) { const k = 1 + s.pop; put(P.box, s.x, 6 * k, s.y, 11 * k, 12 * k, 9 * k, -0, col('#2b5fa8')); put(P.box, s.x, 18 * k, s.y, 13 * k, 13 * k, 10 * k, 0, col('#d01733')); put(P.ball, s.x, 29 * k, s.y, 6, 6, 6, 0, col('#f2c79b')); put(P.box, s.x, 38 * k, s.y, 10, 12, 10, 0, col('#1a1a2e')); stick(P.stick, s.x, 20, s.y, s.x + Math.cos(s.face) * 20, 20, s.y + Math.sin(s.face) * 20, 2, col('#2a2a3a')); }
    for (const s of g.snowballs) { put(P.ball, s.x, s.h + 6, s.y, s.big ? 9 : 5.5, s.big ? 9 : 5.5, s.big ? 9 : 5.5, 0, col('#ffffff'), 1.2); put(P.blob, s.x, 0.6, s.y, 9, 1, 8, 0, WHITE); }
    for (const q of g.grenades) { const d = Math.hypot(q.tx - q.x, q.ty - q.y), y = 14 + Math.min(34, d * 0.22); if (q.butter) { put(P.box, q.x, y, q.y, 17, 8, 9, q.life * 9, col('#ffe680')); } else icon('sock', q.x, y, q.y, q.mini ? 15 : 23); put(P.blob, q.x, 0.6, q.y, 9, 1, 7, 0, WHITE); }
    for (const b of g.blasts) { const k = 1 - b.t / b.max, r = b.r * (0.3 + 0.7 * k), c = b.fart ? '#9be37b' : '#ffffff'; put(P.puff, b.x, 4, b.y, r, r * 0.5, r, 0, col(c), 0.55 * (1 - k)); ring(b.fart ? '#9be37b' : '#ff5a6e', b.x, b.y, r, 1 - k); glow(c, b.x, b.y, b.r * 1.6, 0.8 * (1 - k)); }
    for (const b of g.beams) { const k = b.t / b.max; stick(P.beam, b.x1, 21, b.y1, b.x2, 21, b.y2, 9 * k, col('#78e6ff'), 0.6 * k); stick(P.beam, b.x1, 21, b.y1, b.x2, 21, b.y2, 3 * k, WHITE, k); }
    if (g.auraR && g.phase === 1) { const k = g.auraPulse || 0; ring(g.evo.aura ? '#ff4fa3' : '#2fae5e', p.x, p.y, g.auraR, 0.6 + 0.4 * k); ring('#e0364e', p.x, p.y, g.auraR * 0.94, 0.5); glow(g.evo.aura ? '#ff4fa3' : '#2fae5e', p.x, p.y, g.auraR * 1.25, 0.25 + 0.3 * k); }
    if (g.decoy) person(g.decoy.x, g.decoy.y, g.decoy.face || 1.57, 1, look('h', g.run.char), 0, 0, { hat: 'santa', arms: 'idle', dim: 0.8 });
    if (g.formation && g.formation.state === 'form') { const F = g.formation; for (let i = 0; i < 16; i++) glow('#ff8a3c', F.ex + (F.tx - F.ex) * i / 15, F.ey + (F.ty - F.ey) * i / 15, 14, 0.8); }
    const mx = quality > 0 ? 400 : 140; let n = 0;
    for (const f of g.fx) { if (n >= mx) break; if (!near(f.x, f.y, 6)) continue; n++; const u = f.life / f.max, h = hash(f.r * 91.7 + f.max * 13), y = 4 + (18 + 40 * h) * Math.sin(Math.min(1, (1 - u) * 0.85 + 0.12) * Math.PI), q = f.r * 1.5 * Math.min(1, u * 2); put(P.fx, f.x, y, f.y, q, q, q, f.x + t * 6, col(f.color)); }
    // tree and star lights
    if (env.bulbs && (frameN & 1)) { const K = env.bulbs.instanceColor.array; env.bulbInfo.forEach(([c, ph], i) => { const k = 0.45 + 0.75 * (0.5 + 0.5 * Math.sin(t * 3 + ph)); K[i * 3] = c[0] * k; K[i * 3 + 1] = c[1] * k; K[i * 3 + 2] = c[2] * k; }); env.bulbs.instanceColor.needsUpdate = true; }
    for (const o of env.trees) if (near(o.x, o.y, 200)) { glow('#ffd79a', o.x, o.y, o.r * 5.2, 0.42); halo('#ffe27a', o.x, o.r * 3.8, o.y, 24, 0.6); if (quality > 1) for (let j = 0; j < 4; j++) { const s = Math.floor(o.x * 7 + o.y * 13), a = j * 1.57 + hash(s) * 6; glow(BULB_COLORS[(j + s) % 5], o.x + Math.cos(a) * o.r * 1.9, o.y + Math.sin(a) * o.r * 1.9, o.r * 1.5, 0.28 + 0.16 * Math.sin(t * 3 + j * 1.7)); } }
  }

  // ---- phones: step the quality down when frames are slow, never flip-flop back up quickly ----
  function applyQuality() {
    const dpr = Math.min(window.devicePixelRatio || 1, [1, 1.35, 2][quality]); R.setPixelRatio(dpr); W = 0;
    if (moon.castShadow !== quality > 1) { moon.castShadow = quality > 1; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
  }
  function watch(dt) {
    if (C0.visual.low && quality > 0) { quality = 0; applyQuality(); return; }
    if (UI.fps && UI.fps < 45) slow += dt; else slow = Math.max(0, slow - dt * 0.4);
    if (slow > 3 && quality > 0) { quality--; slow = 0; applyQuality(); }
  }

  let frameN = 0;
  function draw(ctx, g) {
    const t = performance.now() / 1000, p = g.p, w = Math.round(UI.w), h = Math.round(UI.h); frameN++;
    if (!shown) { cv.style.display = 'block'; shown = true; }
    if (w !== W || h !== H) { if (!W && !H) applyQuality(); W = w; H = h; R.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px'; cam.aspect = w / h; }
    cv.style.left = UI.ox + 'px'; cv.style.top = UI.oy + 'px'; watch(UI.dt || 0.016); UI.brains = !!(g.story || g.zdtm);
    // camera: same width of yard on screen as the 2D view, tilted
    const ck = g.cut && typeof cutZoomK === 'function' ? cutZoomK(g.cut) : 0, z = UI.z * LOOK.zoom * (1 + ((g.cut && g.cut.zoom) || 1) * ck - ck), A = C0.arena;
    const fx = clamp(p.x + (ck ? (g.cut.fx - p.x) * ck : 0), 60, A.width - 60), fy = clamp(p.y + (ck ? (g.cut.fy - p.y) * ck : 0), 60, A.height - 30), D = (h / z / 2) / Math.tan(LOOK.fov * Math.PI / 360);
    shakeX = shakeY = 0; if (g.shake > 0.05 && g.mode === 'playing') { shakeX = (Math.random() - 0.5) * 2 * g.shake; shakeY = (Math.random() - 0.5) * 2 * g.shake; }
    cam.position.set(fx + shakeX, 10 + Math.sin(LOOK.pitch) * D, fy + Math.cos(LOOK.pitch) * D + shakeY); cam.lookAt(fx + shakeX, 10, fy + shakeY); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); scene.fog.near = D * 1.05; scene.fog.far = D * 1.05 + 1500;
    UI.p3 = true; UI.zw = z; UI.camX = fx - w / z / 2; UI.camY = fy - h / z / 2; uPlayer.value.set(p.x, 18, p.y); uCam.value.copy(cam.position);
    if (sameEnv(g)) buildEnv(g);
    const vw = w / z / 2 + 170, up = h / z / 2 / Math.sin(LOOK.pitch) * 1.45 + 120, dn = h / z / 2 / Math.sin(LOOK.pitch) * 0.95 + 110, near = (x, y, r) => Math.abs(x - fx) < vw * (y < fy ? 1.25 : 1) + r && y > fy - up - r && y < fy + dn + r;
    const st = 1520 / 2048 * 4, mx = Math.round(fx / st) * st, mz = Math.round((fy - 120) / st) * st; moon.position.set(mx - 420, 880, mz - 330); moon.target.position.set(mx, 0, mz); moon.target.updateMatrixWorld();
    lamp.position.set(p.x, 95, p.y + 10); lamp.intensity = p.eff.cloak > 0 ? 200 : 400; flash.position.set(p.x + Math.cos(p.aim || 0) * 34, 34, p.y + Math.sin(p.aim || 0) * 34); flash.intensity = p.kick > 0.3 ? p.kick * 260 : 0;
    { const q = snow.geometry.attributes.position, a = q.array, ox = fx - 800, oz = fy - 800; snow.visible = quality > 0 && C0.visual.snowfall > 0; if (snow.visible) { for (let i = 0; i < a.length; i += 3) { a[i + 1] -= UI.dt * (55 + (i % 7) * 9); a[i] += UI.dt * (14 + Math.sin(t + i) * 10); if (a[i + 1] < 0) a[i + 1] += 600; let x = (a[i] - ox) % 1600; if (x < 0) x += 1600; a[i] = ox + x; let zz = (a[i + 2] - oz) % 1400; if (zz < 0) zz += 1400; a[i + 2] = oz + zz; } q.needsUpdate = true; } }
    things(g, t, near);
    for (const zz of g.zombies) if (!zz.gone) { if (near(zz.x, zz.y, 40)) zombie(g, zz, t); else { zz.lx = zz.x; zz.ly = zz.y; } }
    if (g.zanta) { const q = g.zanta; person(q.x, q.y, q.fa !== undefined ? q.fa : 1.57, 2.1, look('zanta', ''), step(q), q.wp, { hat: 'santa', arms: 'zombie', eyes: 'glow', beard: true, flash: q.flash > 0, dim: q.stun > 0 ? 0.7 : 1, lean: 0.12 }); glow('#ff2b2b', q.x, q.y, 150, 0.6 + 0.15 * Math.sin(t * 4)); if (q.stun > 0) stars(q.x, 105, q.y, t, 4); }
    if (g.bosses) for (const b of g.bosses) if (!b.dead) boss(b, t);
    if (g.krampus) boss(g.krampus, t);
    for (const q of g.humans) if (!q.dead && (near(q.x, q.y, 40) || q.state === 'snatched')) human(g, q, t);
    player(g, p, t);
    for (const k in P) if (P[k].m) flush(P[k]); for (const k in P.guns) flush(P.guns[k]); for (const k in P.icon) flush(P.icon[k]);
    R.render(scene, cam);
    overlay(ctx, g, t);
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
      if (z.type === 'jack' && z.stun > 0 && z.flags && z.flags.length) txt('GRAB A FLAG!', z.x, z.y + 24, 0, '#ffd166', 12);
      if (z.type === 'sapper' && z.sapT > 0) { const [a, b] = project(z.x, z.y, 58); ctx.strokeStyle = '#e6d6a8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(a, b, 8, -1.57, -1.57 + 6.283 * clamp(z.sapT / def.sapSec, 0, 1)); ctx.stroke(); }
      if (!def.immortal && z.hp < z.maxHp && z.maxHp > 3) { const [a, b] = project(z.x, z.y, 62), w = z.r * 2.4 * k; ctx.fillStyle = '#400'; ctx.fillRect(a - w / 2, b, w, 4); ctx.fillStyle = '#e63946'; ctx.fillRect(a - w / 2, b, w * z.hp / z.maxHp, 4); }
    }
    if (g.base) txt(g.zdtm ? 'ZOMBIE SPAWN' : 'ZOMBIE BASE', g.base.x, g.base.y, 0, '#a0ff82', 14);
    const S = C0.player.stamina.max * (g.mods.stamina || 1), [a, b] = project(p.x, p.y, 0), r = (p.r + 9) * k, ell = (u, c) => { ctx.strokeStyle = c; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(a, b, r, r * Math.sin(LOOK.pitch), 0, -Math.PI / 2, -Math.PI / 2 + 6.283 * u); ctx.stroke(); };
    if (g.phase === 1 && p.stam !== undefined && p.stam < S - 0.5) { const u = p.stam / S; ell(1, 'rgba(0,0,0,0.4)'); ell(u, p.exh ? (Math.floor(t * 6) % 2 ? '#ff5050' : '#ffb36b') : u < 0.3 ? '#ffb36b' : '#7bf0a0'); }
    if (g.phase === 2 && p.needBase && p.hideT > 0) ell(clamp(p.hideT / (C0.player.respawnHideSec || 1.5), 0, 1), '#7bdc7b');
    if (C0.lighting.darkness > 0) { ctx.save(); drawVignette(ctx); ctx.restore(); ctx.setTransform(UI.dpr, 0, 0, UI.dpr, UI.dox, UI.doy); }
  }

  return {
    // the test covers one stage: Classic in the Snowy Backyard. Everything else keeps the 2D view.
    can(g) {
      if (bad || !T || !g || !g.stage || g.stage.id !== 'yard' || g.story || g.zdtm) return false;
      if (!R) { try { init(); } catch (e) { console.warn('3D view not available:', e); bad = true; return false; } }
      return true;
    },
    draw, project, groundAt,
    hide() { if (shown) { cv.style.display = 'none'; shown = false; } UI.p3 = false; },
    look: LOOK, get info() { return { quality, calls: R && R.info.render.calls, tris: R && R.info.render.triangles, bad }; }, set quality(q) { quality = q; applyQuality(); }, get scene() { return scene; }, get lights() { return { hemi, moon, lamp }; },
  };
})();

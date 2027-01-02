'use strict';
// V32: surface and light effects for the 3D view. They only draw: no rule or number of the game is touched. Without this file
// world3d.js, world3d-mood.js and world3d-env.js draw exactly what they drew in V31. graphics.html (a test page) has a switch for each.
// Every effect has a switch in World3D.fx (0 or 1) that works at once, so old and new can be compared on the same frame.
//   relief   normal maps, made from the painted ground pictures and the noise sheet      shine    roughness: highlights that differ per surface
//   corners  ambient occlusion: darker where things meet the ground and under leaves     soft     wide, soft shadow edges
//   mirror   planar reflection: the scene drawn once more, upside down, for wet and polished floors
//   leaves   light through leaves, and a little through skin (a cheap subsurface look)   lamps    lamps throw shadows behind people and light them from their own side
//   grade    colour grade: cool shadows, warm light, soft highlights, a bit more contrast
function World3DFX(T, H) {
  const on = { relief: 1, shine: 1, corners: 1, soft: 1, mirror: 1, leaves: 1, lamps: 1, posts: 1, grade: 1 };
  const white = (() => { const c = document.createElement('canvas'); c.width = c.height = 2; const x = c.getContext('2d'); x.fillStyle = 'rgb(128,128,128)'; x.fillRect(0, 0, 2, 2); return new T.CanvasTexture(c); })();
  const U = { fA: { value: [0, 0, 0, 0] }, fB: { value: [0, 0, 0, 0] }, uRM: { value: new T.Matrix4() }, uRT: { value: white }, uGs: { value: new T.Color(1, 1, 1) }, uGh: { value: new T.Color(1, 1, 1) } };

  // ---- normal maps: bright paint stands up, dark joints sink in. Red and green: slope, blue: height ----
  const maps = new Map();
  function relief(t) {
    const src = t.image, n = Math.min(512, src.width); if (src.width < 256) return;
    const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, n, n); const I = x.getImageData(0, 0, n, n), d = I.data, h = new Float32Array(n * n), m = n - 1;
    for (let i = 0; i < n * n; i++) h[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
    const b = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) b[j * n + i] = (h[j * n + i] * 2 + h[j * n + ((i + 1) & m)] + h[j * n + ((i - 1) & m)] + h[((j + 1) & m) * n + i] + h[((j - 1) & m) * n + i]) / 6;
    const q = (v) => 128 + 127 * Math.max(-1, Math.min(1, v * 3.2));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4; d[k] = q(b[j * n + ((i + 1) & m)] - b[j * n + ((i - 1) & m)]); d[k + 1] = q(b[((j + 1) & m) * n + i] - b[((j - 1) & m) * n + i]); d[k + 2] = b[j * n + i] * 255; d[k + 3] = 255; }
    x.putImageData(I, 0, 0); const r = new T.CanvasTexture(c); r.wrapS = r.wrapT = T.RepeatWrapping; r.anisotropy = 4; maps.set(t, r);
  }
  function forget(t) { const r = maps.get(t); if (r) { r.dispose(); maps.delete(t); } }

  // ---- shaders. Runs after MOOD.inject has added its own parts ----
  const LUM = 'vec3(0.3, 0.59, 0.11)';
  const HEIGHT = 'float fxH(vec2 q, vec3 dc) { vec4 x = texture2D(uTx, q / 72.0); if (dc.g > dc.r * 1.15 && dc.g > dc.b * 1.1) return x.g; if (dc.r > dc.g * 3.0 && dc.g < dc.b * 2.2 && dc.r < 0.42) { float rw = floor(q.y / 9.0); vec2 bk = vec2(fract(q.x / 20.0 + mod(rw, 2.0) * 0.5), fract(q.y / 9.0)); return bk.x < 0.08 || bk.y < 0.16 ? 0.0 : 0.7 + x.b * 0.3; } return dc.r > dc.b * 2.2 && dc.r < 0.6 ? x.r : x.b; }\n';
  // sixteen looks at the shadow picture in an even 4 x 4 grid: about 7 units of soft edge (a person is 30 wide)
  const SOFT = '#include <shadowmap_pars_fragment>\n#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF)\n float fxShadow(sampler2DShadow m, vec2 sz, float k, float bias, float rad, vec4 c) { if (fA.w < 0.5) return getShadow(m, sz, k, bias, rad, c); vec3 q = c.xyz / c.w; if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0;\n'
    + ' q.z += bias * 1.6; float s = 0.0; for (int i = 0; i < 16; i++) { vec2 o = vec2(float(i % 4), float(i / 4)) - 1.5; s += texture(m, vec3(q.xy + o * 0.00105, q.z)); } return mix(1.0, s / 16.0, k); }\n#define getShadow fxShadow\n#endif\n';
  function inject(s, o, mat) {
    const see = s.fragmentShader.includes('#include <color_fragment>') && mat && String(mat.customProgramCacheKey && mat.customProgramCacheKey()).startsWith('see'), nm = o.ground && mat && mat.map && maps.get(mat.map), f = (v) => v.toFixed(3);
    s.uniforms.uNM = { value: nm || white };
    let n = '';                                            // the slope of the surface
    if (o.ground) n = ' vec3 nmT = texture2D(uNM, ' + (nm ? 'vMapUv' : 'vec2(0.5)') + ').rgb; vec2 slope = (nmT.rg - 0.502) * 2.0; slope.y = -slope.y; slope += vec2(texture2D(uTx, (vWP.xz + vec2(7.0, 0.0)) / 410.0).g - texture2D(uTx, (vWP.xz - vec2(7.0, 0.0)) / 410.0).g, texture2D(uTx, (vWP.xz + vec2(0.0, 7.0)) / 410.0).g - texture2D(uTx, (vWP.xz - vec2(0.0, 7.0)) / 410.0).g) * ' + f((o.relief || 0.5) >= 0.4 ? 0.7 : 0.1) + '; slope *= (1.0 - 0.8 * pud);\n'
      + ' if (fA.x > 0.5) normal = normalize(normal - (viewMatrix * vec4(slope.x, 0.0, slope.y, 0.0)).xyz * ' + f(Math.min(0.75, (o.relief || 0.5) * 1.3)) + ');\n';
    else if (see) n = ' if (fA.x > 0.5) { vec3 t1 = fn.y > max(fn.x, fn.z) || fn.x > fn.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), t2 = fn.y > max(fn.x, fn.z) ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0); float h0 = fxH(tuv, dc); vec3 gr = t1 * (fxH(tuv + vec2(0.9, 0.0), dc) - h0) + t2 * (fxH(tuv + vec2(0.0, 0.9), dc) - h0); normal = normalize(normal - (viewMatrix * vec4(gr, 0.0)).xyz * (dc.r > dc.b * 2.2 ? 0.9 : 0.4)); }\n';
    const gloss = o.gloss !== undefined ? f(o.gloss) : 'uGl';
    const key = '#if NUM_DIR_LIGHTS > 0\n { vec3 Lk = directionalLights[0].direction, kc = directionalLights[0].color; float nl = dot(normal, Lk), lit = saturate(dot(reflectedLight.directDiffuse, ' + LUM + ') * PI / max(1e-4, dot(diffuseColor.rgb * kc, ' + LUM + ') * max(nl, 0.05)));\n'
      // roughness: how tight and how strong the highlight of the big light is
      + ' if (fA.y > 0.5) { float gs = ' + (o.ground ? 'clamp(max(' + gloss + ' * (0.55 + 0.9 * nmT.b), pud * 0.95) + 0.10 * nmT.b + 0.06, 0.0, 1.0)' : o.rim ? '0.30' : o.sway ? '0.16' : 'dc0.g > dc0.r * 1.15 ? 0.16 : abs(dc0.r - dc0.b) < 0.10 ? 0.52 : 0.30') + '; float sh = exp2(2.0 + 6.0 * gs), nh = max(0.0, dot(normal, normalize(Lk + geometryViewDir))); reflectedLight.directDiffuse += kc * lit * smoothstep(0.0, 0.2, nl) * gs * gs * (sh + 8.0) * 0.0125 * pow(nh, sh)' + (o.ground ? ' * (1.0 - 3.6 * pud * (1.0 - pud))' : '') + '; }\n'
      // light through leaves and skin
      + (o.sway ? ' if (fB.y > 0.5) { float leaf = smoothstep(1.02, 1.3, dc0.g / max(dc0.r, 0.004)); float thru = pow(saturate(dot(-geometryViewDir, normalize(Lk * -1.0 - normal * 0.35)) * 0.5 + 0.5), 2.0) * (0.35 + 0.65 * saturate(0.35 - nl)); reflectedLight.indirectDiffuse += dc0 * vec3(1.5, 1.35, 0.35) * kc * thru * leaf * 0.20 * (1.0 - 0.7 * clamp(uLK * 0.4, 0.0, 1.0)); }\n' : '')
      + (o.rim ? ' if (fB.y > 0.5) { float skin = smoothstep(0.02, 0.14, dc0.r - dc0.g) * smoothstep(-0.02, 0.05, dc0.g - dc0.b) * smoothstep(0.18, 0.4, dc0.r); float edge = smoothstep(-0.45, 0.05, nl) * (1.0 - smoothstep(0.05, 0.5, nl)); reflectedLight.indirectDiffuse += dc0 * vec3(0.9, 0.22, 0.10) * kc * edge * skin * 0.14; }\n' : '') + ' }\n#endif\n';
    const ao = o.ground ? ' if (fA.z > 0.5) { float a2 = dot(texture2D(uAO, luv).rgb, vec3(0.3333)); diffuseColor.rgb *= 0.45 + 0.55 * a2; }\n'
      : ' if (fA.z > 0.5) { vec3 wn = inverseTransformDirection(normal, viewMatrix); float low = ' + (o.rim ? 'mix(0.62, 1.0, smoothstep(0.0, 15.0, vWP.y))' : 'mix(0.50, 1.0, smoothstep(0.0, 30.0, vWP.y + max(wn.y, 0.0) * 18.0))') + '; diffuseColor.rgb *= low * mix(0.66, 1.0, smoothstep(-0.7, 0.35, wn.y)); }\n';
    // the mirror picture: only where the floor shines, bent by its relief, washed out where it is rough
    const mir = o.ground ? ' if (fB.x > 0.5) { float gm = max(pud * pud * 0.8, pow(' + gloss + ' + 0.0001, 0.55)); if (gm > 0.05) { vec4 rp = uRM * vec4(vWP.x, 0.0, vWP.z, 1.0); vec2 ru = rp.xy / rp.w + slope * 0.006 + vec2(r1 - 0.5, n2 - 0.5) * 0.004; float bl = 0.0012 + 0.0065 * (1.0 - gm); vec3 rc = texture2D(uRT, ru).rgb * 0.28; rc += (texture2D(uRT, ru + vec2(bl, bl)).rgb + texture2D(uRT, ru + vec2(-bl, bl)).rgb + texture2D(uRT, ru + vec2(bl, -bl)).rgb + texture2D(uRT, ru - vec2(bl, bl)).rgb) * 0.18;\n'
      + ' rc = rc / (1.0 + 1.6 * max(rc.r, max(rc.g, rc.b))); float vy = max(geometryViewDirW.y, 0.0), fr2 = 0.50 + 0.50 * pow(1.0 - vy, 2.0); float k = gm * fr2 * clamp(uLK * 0.5, 0.30, 1.0); reflectedLight.directDiffuse *= 1.0 - 0.45 * k; reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * (1.0 - 0.45 * k) + rc * k * 1.9; } }\n' : '';
    const grade = ' if (fB.w > 0.5) { float gl0 = dot(outgoingLight, ' + LUM + '); outgoingLight *= mix(uGs, uGh, smoothstep(0.02, 0.45, gl0)); vec3 gq = sqrt(max(outgoingLight, vec3(0.0))); vec3 gc = min(gq, vec3(1.0)); gq += (gc * gc * (3.0 - 2.0 * gc) - gc) * (0.38 - 0.24 * clamp(uLK * 0.4, 0.0, 1.0)); outgoingLight = gq * gq; outgoingLight = mix(outgoingLight, 0.62 + 0.38 * (1.0 - exp((0.62 - outgoingLight) / 0.38)), step(0.62, outgoingLight)); }\n';
    s.fragmentShader = 'uniform vec4 fA; uniform vec4 fB; uniform mat4 uRM; uniform sampler2D uNM;' + (o.ground ? ' uniform sampler2D uRT;' : '') + ' uniform vec3 uGs; uniform vec3 uGh;\n' + s.fragmentShader
      .replace('void main() {', (see ? HEIGHT : '') + 'void main() {')
      .replace('#include <shadowmap_pars_fragment>', SOFT)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n vec3 dc0 = diffuseColor.rgb;\n' + n + ao)
      .replace('#include <lights_fragment_end>', key + '#include <lights_fragment_end>')
      .replace('lm = lm / (1.0', (o.ground || o.sway ? '' : 'if (fB.z > 0.5) { vec3 lw = vec3(0.3333); vec2 le = vec2(14.0, 0.0); vec2 lg = vec2(dot(texture2D(uLM, luv + le.xy * uAr).rgb - texture2D(uLM, luv - le.xy * uAr).rgb, lw), dot(texture2D(uLM, luv + le.yx * uAr).rgb - texture2D(uLM, luv - le.yx * uAr).rgb, lw)); float ll = length(lg); vec3 ld = normalize(vec3(lg.x, ll * 0.7 + 0.002, lg.y)); float side = dot(inverseTransformDirection(normal, viewMatrix), ld) * 0.5 + 0.5; lm *= mix(1.0, 0.35 + 1.15 * side * side, smoothstep(0.004, 0.03, ll)); }\n ') + 'lm = lm / (1.0')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + (mir ? ' vec3 geometryViewDirW = normalize(uCa - vWP);\n' + mir : ''))
      .replace('#include <opaque_fragment>', grade + '#include <opaque_fragment>');
  }

  // ---- every frame ----
  function light(o, night) {                               // the grade of this map: its shadows lean to the sky, its light to the big lamp
    const tint = (v, c, k) => { v.set(1, 1, 1).lerp(c, k); const l = v.r * 0.3 + v.g * 0.59 + v.b * 0.11; v.multiplyScalar(1 / l); }, hi = (c) => { const m = Math.max(c.r, c.g, c.b) || 1; return new T.Color(c.r / m, c.g / m, c.b / m); };
    tint(U.uGs.value, hi(o.hemi.color), 0.24); tint(U.uGh.value, hi(o.moon.color), 0.18 + 0.06 * (1 - night)); U.uGs.value.multiplyScalar(0.94); U.uGh.value.multiplyScalar(1.0);
  }
  let rt = null, vc = null, used = false; const size = new T.Vector2(), BI = new T.Matrix4();
  const HIDE = ['glow', 'blob', 'print', 'ring', 'ring2', 'mist', 'cone', 'shade'];
  function mirror(R, scene, cam, moon, quality, P, at, g) {
    const A = U.fA.value, B = U.fB.value; A[0] = on.relief; A[1] = on.shine; A[2] = on.corners; A[3] = on.soft && quality > 1 ? 1 : 0; B[1] = on.leaves; B[2] = on.lamps; B[3] = on.grade; B[0] = 0; used = false;
    const shiny = g.stage.id === 'lot' || g.stage.ground.kind !== 'grass' && g.stage.ground.kind !== 'snow' || (g.zones || []).some((z) => z.kind === 'ice') || (typeof Weather !== 'undefined' && !g.stage.indoor && Weather.wet(g));
    if (!on.mirror || quality < 2 || !shiny || !moon.shadow.map) return;
    R.getDrawingBufferSize(size); const w = Math.max(64, Math.round(size.x * 0.5)), h = Math.max(64, Math.round(size.y * 0.5));
    if (!rt) { rt = new moon.shadow.map.constructor(w, h, { colorSpace: T.SRGBColorSpace, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); vc = new T.PerspectiveCamera(); U.uRT.value = rt.texture; } else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);      // (the small three.js of the game does not hand out its render target class)
    vc.fov = cam.fov; vc.aspect = cam.aspect; vc.near = cam.near; vc.far = cam.far; vc.updateProjectionMatrix(); vc.position.set(cam.position.x, -cam.position.y, cam.position.z); vc.lookAt(at.x, -10, at.z); vc.updateMatrixWorld();
    BI.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); U.uRM.value.copy(BI).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    const off = [], hide = (m) => { if (m.visible) { m.visible = false; off.push(m); } }; for (const k of HIDE) if (P[k]) hide(P[k].m); for (const m of scene.children) if (m.isMesh && !m.isInstancedMesh) hide(m);      // the ground itself
    const au = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.clear(); R.render(scene, vc); R.setRenderTarget(null); R.shadowMap.autoUpdate = au; for (const m of off) m.visible = true;
    B[0] = 1; used = true;
  }

  // ---- shadows that lamps and fires throw behind people. (Cover has its own, painted into the light picture in world3d-mood.js.)
  // The soft glow around the player and the squad is not a lamp, only a help to see, so it throws none.
  function shade() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'); x.shadowColor = '#000'; x.fillStyle = '#000';
    const blob = (X, rx, ry, b, a) => { x.globalAlpha = a; x.shadowBlur = b; x.beginPath(); x.ellipse(X, 32, rx, ry, 0, 0, 6.3); x.fill(); }; blob(26, 20, 8, 4, 0.8); blob(52, 22, 12, 7, 0.6); blob(86, 22, 16, 11, 0.5);      // feet, body, head: softer the further away
    const m = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, fog: false }); m.customProgramCacheKey = () => 'shade';
    m.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <color_fragment>', 'diffuseColor = vec4(0.004, 0.005, 0.012, diffuseColor.a * vColor.r);'); }; return m;
  }
  const W1 = [1, 1, 1], fall = (u) => (u >= 1 ? 0 : u < 0.22 ? 1 - u * 0.9 : u < 0.55 ? 0.8 - (u - 0.22) * 1.33 : 0.36 * (1 - u) / 0.45);
  const blocked = (o, x1, y1, x2, y2) => {                 // does this piece of cover stand between the lamp and the person?
    let a = 0.04, b = 0.9; for (const [p, d, lo, hi] of [[x1, x2 - x1, o.bx, o.bx + o.bw], [y1, y2 - y1, o.by, o.by + o.bh]]) { if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; } const u = (lo - p) / d, v = (hi - p) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } return a < b;
  };
  function shades(g, near, D, base) {
    if (!on.lamps || D.NG < 0.15 || !D.P.shade) return; const L = []; for (const l of base) if (near(l.x, l.y, l.r)) L.push(l); for (const l of g.lamps) if (near(l.x, l.y, 330)) L.push({ x: l.x, y: l.y, r: 330, k: 1 }); if (!L.length) return;
    for (const l of L) l.o = g.obstacles.filter((o) => o.bx < l.x + l.r && o.bx + o.bw > l.x - l.r && o.by < l.y + l.r && o.by + o.bh > l.y - l.r);
    const cast = (x, y, size) => {
      if (!near(x, y, 60)) return; let a = null, b = null, ka = 0.1, kb = 0.1;
      for (const l of L) { const d = Math.hypot(x - l.x, y - l.y), k = fall(d / l.r) * l.k; if (d < 8 || k <= kb || l.o.some((o) => blocked(o, l.x, l.y, x, y))) continue; if (k > ka) { b = a; kb = ka; a = l; ka = k; } else { b = l; kb = k; } }
      for (const [l, k] of [[a, ka], [b, kb]]) if (l) { const d = Math.hypot(x - l.x, y - l.y), n = Math.max(24, Math.min(92, 14 + d * 0.62)) * size; D.put(D.P.shade, x, 1.3, y, n, 1, 34 * size, Math.atan2(y - l.y, x - l.x), W1, Math.min(0.85, 1.05 * k) * D.NG); }
    };
    cast(g.p.x, g.p.y, 1); for (const h of g.humans) if (!h.dead) cast(h.x, h.y, 1); for (const z of g.zombies) if (!z.gone && !z.dead) cast(z.x, z.y, z.r > 20 ? 1.5 : 1); for (const q of g.bosses || []) if (!q.dead) cast(q.x, q.y, 1.7); if (g.zanta) cast(g.zanta.x, g.zanta.y, 1.8);
  }
  // ---- what the breakable lamps look like indoors: a scoreboard in the gym, a tripod work light in the other halls. Only looks: same spot, same light, same loot
  function post(g, l, NG, D) {
    if (!on.posts || !g.stage.indoor) return false; const { put, stick, P, col, halo } = D, x = l.x, z = l.y, k = 0.85 + 0.15 * Math.sin(l.flick * 9), box = (X, y, Z, a, b, c, h, m) => put(P.box, x + X, y, z + Z, a, b, c, 0, col(h), m), lit = (X, y, Z, a, b, c, h, m) => put(P.fx, x + X, y, z + Z, a, b, c, 0, col(h), m);
    if (g.stage.id === 'gym') {
      for (const s of [-1, 1]) { box(s * 15, 19, 0, 3, 38, 3, '#8f98a3'); box(s * 15, 2, 0, 5, 4, 17, '#2b3038'); } box(0, 49, 0, 46, 29, 5, '#14181f'); lit(0, 49, 2, 46, 29, 2, '#11151d'); for (const y of [34.5, 63.5]) lit(0, y, 2, 48, 2.6, 4, '#c8102e'); lit(0, 66.5, 1, 34, 3.4, 5, '#fff0cc', 1.3 * k);
      const seg = (X, y, a, b) => lit(X, y, 3.6, a, b, 1, '#ff4a22', 1.5 * k); seg(-9, 50, 2.6, 18); for (const y of [42.3, 50, 57.7]) seg(6.5, y, 10, 2.6); seg(11.2, 50, 2.6, 18);      // 13
      halo('#ffeccc', x, 78, z - 4, 30, 0.35 * k * NG);
    } else {
      for (const a of [1.57, 3.67, 5.76]) stick(P.stick, x, 30, z, x + Math.cos(a) * 14, 0, z + Math.sin(a) * 14, 1.5, col('#2b3038')); stick(P.stick, x, 24, z, x, 54, z, 1.8, col('#8f98a3')); box(0, 54, 0, 34, 2.6, 3, '#2b3038');
      for (const s of [-1, 1]) { box(s * 10, 62, -1, 17, 14, 6, '#f2b21c'); box(s * 10, 70, -3, 12, 2, 3, '#2b3038'); lit(s * 10, 62, 2.6, 13.5, 10.5, 1.6, '#fff2c8', 1.35 * k); }
      halo(D.tint || '#ffdf90', x, 62, z + 3, 46, 0.7 * k * NG);
    } return true;
  }
  return { on, U, post, inject, relief, forget, light, mirror, shade, shades, get mirrored() { return used; } };
}

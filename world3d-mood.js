'use strict';
// V28: the light and the life of the 3D view.
//  - every lamp of the map is painted once into one small picture (light, with shadows behind cover); all surfaces read
//    that picture, so fifty street lamps cost a phone the same as one
//  - a second picture holds the lamps themselves: wet asphalt, ice, mud and polished floors mirror them
//  - a third one darkens the ground around things, so they stand on it instead of floating
//  - each map has its own key light, sky, fog and mist (LOOKS); clouds pass over by day and night; plants move in the wind
//  - fire, smoke, steam, mist, fireflies, leaves, dust, moths, crows and rats. Only looks: no rules, nothing is saved.
function World3DMood(T, H) {
  const FX = H.FX, { col, hash, sheet, uCam, LOOK } = H, A = CONFIG.arena, PAD = 320, GW = A.width + PAD * 2, GH = A.height + PAD * 2, S = 0.25, TAU = Math.PI * 2;
  const pic = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
  const tex = (c) => { const t = new T.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; return t; };
  const cLM = pic(GW * S, GH * S), cStatic = pic(GW * S, GH * S), cEM = pic(GW * S, GH * S), cAO = pic(GW * S, GH * S), tLM = tex(cLM), tEM = tex(cEM), tAO = tex(cAO);
  const U = { uT: { value: 0 }, uLM: { value: tLM }, uEM: { value: tEM }, uAO: { value: tAO }, uLK: { value: 0 }, uCl: { value: 0 }, uWet: { value: 0 }, uWi: { value: 0.5 }, uSky: { value: new T.Color() }, uRim: { value: new T.Color() }, uRD: { value: new T.Vector3(0, 1, 0) }, uGl: { value: 0 }, uCa: uCam, uTx: { value: null } };
  if (FX) Object.assign(U, FX.U);

  // what every surface gets. o.sway: how much it bends in the wind; o.ground: puddles, shade and relief; o.rim: light on the edge of people
  function inject(s, o, mat) {
    U.uTx.value = sheet(); Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vWP; uniform float uT; uniform float uWi;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n'
      + (o.sway ? '#ifdef USE_INSTANCING\n { vec3 ip = instanceMatrix[3].xyz; float hh = max(position.y - ' + (o.sway0 || 0).toFixed(2) + ', 0.0); float w1 = sin(uT * 1.5 + ip.x * 0.011 + ip.z * 0.017) + 0.45 * sin(uT * 3.7 + ip.x * 0.05); transformed.x += (w1 + 0.5) * hh * uWi * ' + o.sway.toFixed(3) + '; transformed.z += w1 * hh * uWi * ' + (o.sway * 0.5).toFixed(3) + '; }\n#endif\n' : '')
      + ' vec4 wp4 = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n wp4 = instanceMatrix * wp4;\n#endif\n vWP = (modelMatrix * wp4).xyz;');
    const g = o.ground ? ' float n1 = texture2D(uTx, vWP.xz / 1130.0).g, n2 = texture2D(uTx, vWP.zx / 270.0 + 0.31).b, r1 = texture2D(uTx, vWP.xz / 163.0).g, r2 = texture2D(uTx, (vWP.xz + vec2(3.4, 2.5)) / 163.0).g;\n'
      + ' float pud = smoothstep(0.50, 0.60, n1 * 0.55 + n2 * 0.45) * uWet; diffuseColor.rgb *= (0.70 + 0.60 * n1) * (0.86 + 0.28 * n2) * (1.0 + (r2 - r1) * ' + (o.relief || 0.5).toFixed(2) + ' * (1.0 - pud)); diffuseColor.rgb *= texture2D(uAO, luv).rgb * (1.0 - 0.42 * pud);\n' : '';
    const shine = o.ground ? ' { float gl = max(pud, ' + (o.gloss !== undefined ? o.gloss.toFixed(2) : 'uGl') + '); if (gl > 0.02) { vec3 V = normalize(vWP - uCa); vec2 off = V.xz / max(-V.y, 0.2) * 52.0 + vec2((r1 - 0.5) * 9.0, (n2 - 0.5) * 24.0); vec3 em = texture2D(uEM, luv + off * uAr).rgb; float fr = 0.25 + 0.75 * pow(1.0 - max(-V.y, 0.0), 2.0); em = em * em * uLK; em = em / (1.0 + 0.55 * em); reflectedLight.indirectDiffuse += (em * (1.35 + 0.7 * r1) + uSky * fr * 0.55) * gl; } }\n' : '';
    s.fragmentShader = 'varying vec3 vWP; uniform vec3 uCa; uniform sampler2D uTx; uniform sampler2D uLM; uniform sampler2D uEM; uniform sampler2D uAO; uniform float uT; uniform float uLK; uniform float uCl; uniform float uWet; uniform float uGl; uniform vec3 uSky; uniform vec3 uRim; uniform vec3 uRD;\nconst vec2 uAr = vec2(' + (1 / GW).toFixed(8) + ', ' + (1 / GH).toFixed(8) + ');\n'
      + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n vec2 luv = (vWP.xz + ' + PAD.toFixed(1) + ') * uAr;\n' + g)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n vec3 lm = texture2D(uLM, luv).rgb; lm = lm * lm * uLK; lm = lm / (1.0 + 0.42 * max(lm.r, max(lm.g, lm.b))); reflectedLight.indirectDiffuse += lm * exp(-max(vWP.y - 30.0, 0.0) / 55.0) * diffuseColor.rgb;\n'
          + ' if (uCl > 0.01) { float cl = texture2D(uTx, vWP.xz / 1900.0 + uT * vec2(0.0075, 0.0042)).g; reflectedLight.directDiffuse *= 1.0 - uCl * (1.0 - smoothstep(0.40, 0.60, cl)); }\n'
          + (o.rim ? ' { float rm = 1.0 - saturate(dot(normal, geometryViewDir)); reflectedLight.indirectDiffuse += uRim * rm * rm * 2.1 * smoothstep(-0.25, 0.7, dot(normal, uRD)); }\n' : '') + shine)
        .replace('#include <opaque_fragment>', ' outgoingLight = max(vec3(0.0), mix(vec3(dot(outgoingLight, vec3(0.3, 0.59, 0.11))), outgoingLight, 1.22));\n#include <opaque_fragment>');   // richer colour
    if (FX) FX.inject(s, o, mat);
  }
  function patch(mat, o) { o = o || {}; mat.onBeforeCompile = (s) => inject(s, o, mat); const k = 'mood' + JSON.stringify(o); mat.customProgramCacheKey = () => k; return mat; }

  // ---- the look of each map. key: the big light (colour, strength), dir: where it stands, sky/earth: soft light from above/below ----
  const LOOKS = {
    yard:       { n: { key: ['#8fb2ff', 2.0], sky: ['#5670d2', 0.62], earth: '#1c2247', fog: '#0c1838', rim: ['#a9c8ff', 1.1] }, d: { key: ['#fff0c8', 6.2], sky: ['#a8d4ff', 2.9], earth: '#8a9a5c', fog: '#bcd3e6' }, dir: [-640, 700, -330], mist: ['#5f7fc0', 0.05], air: 'garden' },
    lake:       { n: { key: ['#8fe3e0', 1.8], sky: ['#3f7891', 0.62], earth: '#2c1c10', fog: '#0a2230', rim: ['#a4fff2', 1.0] }, d: { key: ['#ffe2b0', 5.8], sky: ['#b4d8e8', 2.6], earth: '#80603a', fog: '#c9cfc6' }, dir: [620, 640, -430], mist: ['#5fa8b0', 0.09], air: 'garden' },
    shop:       { n: { key: ['#ffb277', 1.9], sky: ['#5f7db4', 0.66], earth: '#3a2413', fog: '#120d0c', rim: ['#ffc58e', 1.1] }, dir: [-560, 800, -260], mist: ['#a0846a', 0.035], air: 'dust', gloss: 0.16 },
    lot:        { n: { key: ['#7f98e0', 1.5], sky: ['#54598f', 0.6], earth: '#2e2415', fog: '#0c1020', rim: ['#ffb877', 1.0] }, d: { key: ['#ffe6c0', 5.6], sky: ['#c0d2f0', 2.5], earth: '#6f6a64', fog: '#cfd2d6' }, dir: [600, 660, -420], mist: ['#6a6f98', 0.04], air: 'city', gloss: 0.24, lamp: '#ff9d4a' },
    forest:     { n: { key: ['#8ff0bf', 1.9], sky: ['#2c6a60', 0.5], earth: '#0f1a10', fog: '#061c18', rim: ['#a8ffd4', 1.2] }, d: { key: ['#ffeeb0', 6.0], sky: ['#a4d4b0', 2.3], earth: '#4a5230', fog: '#a9c4a4' }, dir: [-700, 620, -240], mist: ['#5fb098', 0.11], air: 'woods', lamp: '#ffb765' },
    park:       { n: { key: ['#b0a6ff', 1.8], sky: ['#5a5fce', 0.6], earth: '#231f42', fog: '#110f34', rim: ['#c9bcff', 1.1] }, d: { key: ['#ffeec4', 6.2], sky: ['#aad4ff', 2.9], earth: '#8a9a5c', fog: '#c2d5e4' }, dir: [660, 690, -330], mist: ['#7a78c8', 0.06], air: 'garden' },
    warehouse:  { n: { key: ['#ffc48c', 1.7], sky: ['#4f7098', 0.62], earth: '#2b2018', fog: '#0a0d12', rim: ['#ffd2a2', 1.0] }, dir: [-520, 820, -300], mist: ['#8a8078', 0.03], air: 'dust', gloss: 0.12 },
    garage:     { n: { key: ['#a8f0d4', 1.5], sky: ['#4a6a80', 0.6], earth: '#1c2228', fog: '#081012', rim: ['#b8ffe6', 1.0] }, dir: [480, 840, -300], mist: ['#5f8f88', 0.045], air: 'dust', gloss: 0.3, lamp: '#d8ffe0' },
    gym:        { n: { key: ['#fff0dc', 2.1], sky: ['#e4e0ff', 0.85], earth: '#5a4030', fog: '#170d06', rim: ['#fff0d0', 0.8] }, dir: [-420, 860, -300], mist: ['#c8a070', 0.02], air: 'dust', gloss: 0.32, lamp: '#ffeccc' },
    playground: { n: { key: ['#ff9f8a', 1.7], sky: ['#6f5fc8', 0.72], earth: '#3a2230', fog: '#1d1136', rim: ['#ffc0a8', 1.1] }, d: { key: ['#ffe8c0', 5.8], sky: ['#b0d0ff', 2.6], earth: '#94784a', fog: '#d6cfc4' }, dir: [-680, 600, -300], mist: ['#9a78b8', 0.05], air: 'garden' },
    quad:       { n: { key: ['#9ec4ff', 1.9], sky: ['#4f6cc4', 0.62], earth: '#201f3c', fog: '#0c1734', rim: ['#b9d6ff', 1.1] }, d: { key: ['#ffecc0', 6.2], sky: ['#aad2ff', 2.9], earth: '#869a5c', fog: '#c4d4e2' }, dir: [640, 680, -360], mist: ['#6484c4', 0.05], air: 'garden' },
  };
  const look = (id) => LOOKS[id] || LOOKS.yard;
  let L = LOOKS.yard;

  // night: 0 = full daylight, 1 = night. In between the sun is on the horizon.
  function light(g, night, o) {
    L = look(g.stage.id); const D = L.d || L.n, c = (a, b) => new T.Color(b).lerp(new T.Color(a), night), mix = (a, b) => b + (a - b) * night, dusk = 4 * night * (1 - night), snow = Theme.xmas && !g.stage.indoor ? 1 : 0;
    o.moon.color.copy(c(L.n.key[0], D.key[0])).lerp(new T.Color('#ff7a3c'), dusk * 0.55); o.moon.intensity = mix(L.n.key[1] * (snow ? 0.72 : 1), D.key[1] * (snow ? 0.58 : 1));
    o.hemi.color.copy(c(L.n.sky[0], D.sky[0])).lerp(new T.Color('#c06a9a'), dusk * 0.4); o.hemi.groundColor.copy(c(L.n.earth, D.earth)); o.hemi.intensity = mix(L.n.sky[1], D.sky[1] * (snow ? 0.72 : 1));
    const f = c(L.n.fog, D.fog || L.n.fog).lerp(new T.Color('#e08a5c'), dusk * 0.35); o.scene.background.copy(f); o.scene.fog.color.copy(f); U.uSky.value.copy(f).multiplyScalar(0.7 + 0.5 * night);
    if (FX) FX.light(o, night);
    U.uRim.value.set(L.n.rim[0]).multiplyScalar(L.n.rim[1] * (0.25 + 0.75 * night)); U.uLK.value = (snow ? 1.25 : 2.7) * Math.max(0, night - 0.06); U.uGl.value = L.gloss || 0; cloud = g.stage.indoor ? 0 : 0.34 + 0.2 * night;
  }
  let cloud = 0;
  const RD = new T.Vector3();
  function frame(g, t, dt, cam) {
    U.uT.value = t % 3600; const W = g.wx, storm = W && (W.now === 'wind' || W.now === 'florida' || (W.tor && W.tor.length)) ? 1.7 : W && W.now === 'rain' ? 1 : 0.55; U.uWi.value += ((g.stage.indoor ? 0 : storm) - U.uWi.value) * Math.min(1, dt); U.uCl.value = cloud;
    const wet = !g.stage.indoor && typeof Weather !== 'undefined' && Weather.wet(g) ? 1 : L === LOOKS.lot && !Theme.xmas ? 0.55 : 0; U.uWet.value += (wet - U.uWet.value) * Math.min(1, dt * 0.5);
    U.uRD.value.copy(RD.set(L.dir[0], L.dir[1] * 0.55, L.dir[2] * 1.6).normalize()).transformDirection(cam.matrixWorldInverse);
  }

  // ---- painting the light ----
  const HGT = { mat: 24, barrier: 34, pbench: 34, picnic: 32, planter: 34, reeds: 0, roundabout: 24, bikes: 20, barricade: 40, lakeB: 34, hollowlog: 40 };
  const blobs = new Map();                                 // light of one lamp, kept: a broken street lamp only leaves its own out
  function lampPic(l, list) {                              // l: {x, y, r, c}
    const R = Math.ceil(l.r * S), c = pic(R * 2, R * 2), x = c.getContext('2d'), rgb = [1, 3, 5].map((i) => parseInt(l.c.slice(i, i + 2), 16)).join(',');
    const gr = x.createRadialGradient(R, R, 0, R, R, R); gr.addColorStop(0, 'rgba(' + rgb + ',1)'); gr.addColorStop(0.22, 'rgba(' + rgb + ',.8)'); gr.addColorStop(0.55, 'rgba(' + rgb + ',.36)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); x.fillStyle = gr; x.fillRect(0, 0, R * 2, R * 2);
    x.globalCompositeOperation = 'destination-out'; const px = (X) => (X - l.x) * S + R, py = (Y) => (Y - l.y) * S + R;
    for (const o of list) {
      const hh = HGT[o.kind] !== undefined ? HGT[o.kind] : 50; if (hh < 16 || o.bx > l.x + l.r || o.bx + o.bw < l.x - l.r || o.by > l.y + l.r || o.by + o.bh < l.y - l.r) continue;
      if (l.x > o.bx - 5 && l.x < o.bx + o.bw + 5 && l.y > o.by - 5 && l.y < o.by + o.bh + 5) continue;             // the lamp hangs on this very thing
      const pts = []; if (o.shape === 'circle') { const q = o.r * (o.kind === 'tree' ? 0.62 : 0.9); for (let i = 0; i < 10; i++) pts.push([o.x + Math.cos(i / 10 * TAU) * q, o.y + Math.sin(i / 10 * TAU) * q]); } else pts.push([o.x, o.y], [o.x + o.w, o.y], [o.x + o.w, o.y + o.h], [o.x, o.y + o.h]);
      const far = 0.25 + hh / 34;                          // tall things throw longer shadows
      for (const [jx, jy, a] of [[-9, 4, 0.34], [0, -8, 0.4], [9, 4, 0.34]]) {
        x.fillStyle = 'rgba(0,0,0,' + a + ')'; x.beginPath(); const ext = (p) => [p[0] + (p[0] - l.x - jx) * far, p[1] + (p[1] - l.y - jy) * far];
        const all = pts.concat(pts.map(ext)).map((p) => [px(p[0]), py(p[1])]); hull(all).forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fill();
      }
    }
    return c;
  }
  function hull(p) { p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = []; for (const pass of [p, p.slice().reverse()]) { const s = h.length; for (const q of pass) { while (h.length - s >= 2 && cr(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); } return h; }
  const stamp = (x, l, c) => { x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.min(1, l.k); x.drawImage(c, (l.x + PAD) * S - c.width / 2, (l.y + PAD) * S - c.height / 2); x.globalAlpha = 1; };
  function dot(x, l) { const X = (l.x + PAD) * S, Y = (l.y + PAD) * S, r = l.big ? 11 : 7; x.save(); x.translate(X, Y); x.scale(1, 2.4); const gr = x.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, l.c); gr.addColorStop(0.12, l.c); gr.addColorStop(0.45, l.c + '55'); gr.addColorStop(1, l.c + '00'); x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.min(1, l.k + 0.2); x.fillStyle = gr; x.fillRect(-r, -r, r * 2, r * 2); x.restore(); }
  let base = [], lampN = -1, lampG = null, env = null;
  function bake(e, g) {                                    // once per map, and when cover comes or goes
    env = e; blobs.clear(); L = look(g.stage.id); lampG = g; base = e.glows.map(([x, y, z, c, r, k]) => ({ x, y: z, r: Math.max(150, r * 1.75), c, k: Math.min(1, k * 1.05), big: r > 160 })); for (const o of e.trees) base.push({ x: o.x, y: o.y, r: o.r * 7, c: '#ffcf8a', k: 0.6 });
    let x = cStatic.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, cStatic.width, cStatic.height); for (const l of base) stamp(x, l, lampPic(l, g.obstacles));
    x = cAO.getContext('2d'); x.shadowBlur = 0; x.fillStyle = '#fff'; x.fillRect(0, 0, cAO.width, cAO.height); x.fillStyle = 'rgba(0,0,0,.62)'; x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 9;
    for (const o of g.obstacles) { const X = (o.bx + PAD) * S, Y = (o.by + PAD) * S; if (o.shape === 'circle') { x.beginPath(); x.arc((o.x + PAD) * S, (o.y + PAD) * S, o.r * S * 0.85, 0, TAU); x.fill(); } else x.fillRect(X, Y, o.bw * S, o.bh * S); }
    // bare earth, wet spots, oil and dust: ragged soft stains
    const STAIN = Theme.xmas ? {} : { mound: ['122,92,58', 30, 17], slush: ['52,64,84', 22, 13], oil: ['40,38,52', 17, 11], sawdust: ['226,190,140', 22, 12], scuff: ['110,92,70', 19, 4] }; x.shadowBlur = 0;
    g.decor.forEach((d, n) => { const q = STAIN[d.kind]; if (!q) return; x.save(); x.translate((d.x + PAD) * S, (d.y + PAD) * S); x.rotate(d.a); x.scale(1, q[2] / q[1]); for (let i = 0; i < 9; i++) { const a = hash(n + i) * TAU, r0 = q[1] * d.s * S, X = Math.cos(a) * r0 * 0.75 * hash(n + i * 3), Y = Math.sin(a) * r0 * 0.75 * hash(n + i * 5), r = r0 * (0.55 + 0.6 * hash(n * 3 + i)), gr = x.createRadialGradient(X, Y, 0, X, Y, r); gr.addColorStop(0, 'rgba(' + q[0] + ',.3)'); gr.addColorStop(1, 'rgba(' + q[0] + ',0)'); x.fillStyle = gr; x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fill(); } x.restore(); });
    x.fillStyle = 'rgba(0,0,0,.62)'; if (e.th && e.th.edge === 'walls') { x.shadowBlur = 26; x.fillRect(PAD * S - 12, PAD * S - 14, A.width * S + 24, 12); x.fillRect(PAD * S - 14, PAD * S - 12, 12, A.height * S + 24); x.fillRect((PAD + A.width) * S + 2, PAD * S - 12, 12, A.height * S + 24); } x.shadowBlur = 0; tAO.needsUpdate = true;
    lampN = -1; critters(g); lamps(g);
  }
  const headOf = () => (Theme.xmas ? '#ffd890' : L.lamp || '#ffc583');
  function lamps(g) {                                      // the street lamps people can break
    if (g === lampG && g.lamps.length === lampN) return; lampG = g; lampN = g.lamps.length;
    const x = cLM.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(cStatic, 0, 0); const e = cEM.getContext('2d'); e.globalCompositeOperation = 'source-over'; e.fillStyle = '#000'; e.fillRect(0, 0, cEM.width, cEM.height); for (const l of base) dot(e, l);
    for (const l of g.lamps) { let b = blobs.get(l); const d = { x: l.x, y: l.y, r: 330, c: headOf(), k: 1, big: true }; if (!b) blobs.set(l, (b = lampPic(d, g.obstacles))); stamp(x, d, b); dot(e, d); }
    tLM.needsUpdate = true; tEM.needsUpdate = true;
  }

  // ---- things that move ----
  function cloudPic() {                                    // one soft ragged puff for mist, smoke, steam and dust
    const c = pic(128, 128), x = c.getContext('2d'); for (let i = 0; i < 26; i++) { const a = hash(i) * TAU, d = hash(i + 9) * 26, r = 14 + hash(i + 5) * 20, X = 64 + Math.cos(a) * d, Y = 64 + Math.sin(a) * d * 0.8, g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(255,255,255,.17)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } return new T.CanvasTexture(c);
  }
  function cone() {                                        // light in the air: bright at the lamp, gone at the ground, soft at the sides
    const c = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }); c.customProgramCacheKey = () => 'cone';
    c.onBeforeCompile = (s) => {
      s.vertexShader = 'varying float vH; varying vec3 vCN; varying vec3 vCV;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vH = position.y; vec4 cw = instanceMatrix * vec4(position, 1.0); vCN = vec3(position.x, 0.4 * length(position.xz) + 0.001, position.z); vCV = cameraPosition - cw.xyz;');
      s.fragmentShader = 'varying float vH; varying vec3 vCN; varying vec3 vCV;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float ce = abs(dot(normalize(vCN), normalize(vCV))); diffuseColor.rgb *= vH * vH * smoothstep(0.05, 0.85, ce);');
    }; return c;
  }

  let birds = [], rats = [], puffs = [], lastT = 0;
  const spot = (g, n, m) => { for (let k = 0; k < 12; k++) { const x = 160 + hash(n + k * 3.3) * (A.width - 320), y = 160 + hash(n + k * 7.9 + 1) * (A.height - 320); if (!g.obstacles.some((o) => x > o.bx - m && x < o.bx + o.bw + m && y > o.by - m && y < o.by + o.bh + m)) return [x, y]; } return [A.width / 2, 200]; };
  function critters(g) {
    birds = []; rats = []; puffs = []; if (!g.stage.indoor) for (let f = 0; f < 9; f++) { const [x, y] = spot(g, f * 17 + 3, 40), n = 3 + Math.floor(hash(f) * 4); for (let i = 0; i < n; i++) birds.push({ f, x: x + (hash(f + i * 3) - 0.5) * 90, y: y + (hash(f + i * 5) - 0.5) * 70, h: 0, a: hash(i + f) * TAU, s: hash(i * 7 + f), up: 0, c: f * 31 + i }); }
    else if (g.stage.id !== 'gym') for (let i = 0; i < 12; i++) { const [x, y] = spot(g, i * 23 + 5, 16); rats.push({ x, y, a: hash(i) * TAU, run: 0, s: hash(i * 3) }); }
  }
  const scared = (g, b, r) => { const p = g.p; if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < (p.kick > 0.5 ? 4 : 1) * r * r) return p; for (const z of g.zombies) if (z.state === 'active' && (b.x - z.x) ** 2 + (b.y - z.y) ** 2 < r * r * 0.5) return z; return null; };

  // P: the pools of world3d.js. Everything here is drawn fresh each frame and only near the camera.
  function live(g, t, near, D) {
    const { P, put, part, B, halo, quality: q, NG, fx, fy } = D, dt = Math.min(0.05, Math.max(0, t - lastT)); lastT = t; if (!env) return;
    const mist = (c, x, y, z, rx, ry, k) => put(P.mist, x, y, z, rx, ry, 1, 0, c, k), wind = U.uWi.value, inn = g.stage.indoor;
    // light you can see: a cone under every lamp, moths around it
    if (NG > 0.15) {
      const c = col(headOf()); for (const l of g.lamps) if (near(l.x, l.y, 90)) { put(P.cone, l.x, 0, l.y, 62, 58, 62, 0, c, (FX && FX.on.posts && g.stage.id === 'gym' ? 0.05 : 0.3) * NG); if (q > 0 && !inn && !Theme.xmas) for (let i = 0; i < 4; i++) { const a = t * (2.1 + i * 0.7) + i * 2 + l.x, r = 9 + 6 * Math.sin(t * 1.7 + i * 3); put(P.fx, l.x + Math.cos(a) * r, 58 + Math.sin(a * 1.7) * 8, l.y + Math.sin(a) * r, 1.7, 0.7, 1.7, a, c, 1.1); } }
      for (const e of env.glows) if (e[1] > 20 && near(e[0], e[2], 90)) put(P.cone, e[0], 0, e[2], Math.min(80, e[4] * 0.42), e[1], Math.min(80, e[4] * 0.42), 0, col(e[3]), 0.24 * e[5] * NG);
    }
    if (FX) FX.shades(g, near, D, base);
    for (const [k, x, y, z, s] of env.live) {
      if (!near(x, z, 90)) continue;
      if (k === 'fire') {
        for (let i = 0; i < 14; i++) { const u = (t * 1.25 + i / 14) % 1, r = Math.sin(Math.min(1, u * 1.6 + 0.35) * Math.PI) * 6.4 * s + 0.6, a = i * 2.4; put(P.gem, x + Math.cos(a) * 6 * (1 - u) + Math.sin(t * 6 + i) * 2.5 * u, y + u * 30 * s, z + Math.sin(a) * 6 * (1 - u), r * 0.62, r * 1.7, r * 0.62, a, col(u < 0.3 ? '#ffb02e' : u < 0.65 ? '#ff6a14' : '#c22a0c'), 1); }
        if (q > 0) for (let i = 0; i < 7; i++) { const u = (t * 0.45 + i / 7) % 1; put(P.fx, x + Math.sin(t * 2 + i * 5) * 16 * u + wind * 24 * u, y + 20 + u * 95, z + Math.cos(t * 1.6 + i * 4) * 12 * u, 1.8 * (1 - u), 1.8 * (1 - u), 1.8 * (1 - u), i, col('#ffb347'), 1.6); }
        const f = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 7.3); halo('#ff7a24', x, y + 14, z, 74 * f, 0.34 * f); put(P.glow, x, 1.4, z, 150 * f, 1, 150 * f, 0, col('#ff7a2c'), 0.22 * f * (0.3 + 0.7 * NG));
      }
      if (q > 0) { const n = k === 'fire' ? 3 : 5, c = k === 'steam' ? '#cfd8e4' : '#9aa2b0'; for (let i = 0; i < n; i++) { const u = (t * (k === 'steam' ? 0.5 : 0.22) + i / n + hash(x)) % 1; mist(col(c), x + wind * 40 * u * u + Math.sin(t + i * 2) * 4, y + (k === 'fire' ? 40 : 0) + u * (k === 'steam' ? 42 : 95) * s, z, (7 + 26 * u) * s, (7 + 24 * u) * s, 0.2 * (1 - u) * Math.min(1, u * 6)); } }
    }
    if (q > 0) {
      const w = 1500, h = 1100, wrap = (v, o, m) => { let r = (v - o) % m; if (r < 0) r += m; return o + r; }, ox = fx - w / 2, oy = fy - h * 0.62;
      // mist that drifts over the ground
      const c = col(L.mist[0]), mk = L.mist[1] * (0.35 + 0.65 * NG) * (Theme.xmas ? 0.7 : 1); for (let i = 0; i < 13; i++) { const x = wrap(hash(i) * w + t * (9 + 7 * hash(i + 2)) * (0.4 + wind), ox, w), z = wrap(hash(i + 0.5) * h + t * 3, oy, h), e = Math.min(1, (x - ox) / 220, (ox + w - x) / 220, (z - oy) / 200, (oy + h - z) / 200); mist(c, x, 26, z, 190 + 90 * hash(i + 4), 130 + 40 * hash(i + 6), mk * 0.8 * Math.max(0, e) * (0.75 + 0.25 * Math.sin(t * 0.4 + i))); }
      const air = Theme.xmas && !inn ? '' : L.air;
      if (air === 'dust') { const dc = col('#ffdca8'); for (let i = 0; i < 26; i++) { const x = wrap(hash(i) * w + t * 6 + Math.sin(t * 0.5 + i) * 14, ox, w), z = wrap(hash(i + 0.4) * h + t * 4, oy, h); put(P.fx, x, 18 + 50 * hash(i + 0.8) + 8 * Math.sin(t * 0.6 + i * 2), z, 1.3, 1.3, 1.3, i, dc, 0.35 + 0.3 * Math.sin(t * 1.4 + i * 3)); } }
      else if (air) {
        if (NG > 0.4 && air !== 'city') { const n = air === 'woods' ? 34 : 18, gc = '#c8ff6a'; for (let i = 0; i < n; i++) { const b = Math.sin(t * (0.9 + hash(i) * 0.8) + i * 2.6); if (b < 0) continue; const x = wrap(hash(i + 0.1) * w + Math.sin(t * 0.5 + i * 3) * 60, ox, w), z = wrap(hash(i + 0.6) * h + Math.cos(t * 0.4 + i * 2) * 50, oy, h), y = 14 + 20 * hash(i + 0.3) + 8 * Math.sin(t + i); put(P.fx, x, y, z, 1.8, 1.8, 1.8, i, col('#e6ff9a'), 0.6 + b); halo(gc, x, y, z, 13, 0.5 * b); } }
        const lc = air === 'city' ? ['#d8d4c8', '#b8a88a', '#9ab0c0'] : ['#c8752c', '#d9a23c', '#8f5a2c'], n = Math.round((air === 'city' ? 7 : 16) * Math.min(1.8, 0.5 + wind)); for (let i = 0; i < n; i++) { const v = 26 + 60 * wind, x = wrap(hash(i + 0.2) * w + t * v * (0.7 + hash(i)), ox, w), z = wrap(hash(i + 0.7) * h + t * v * 0.25 + Math.sin(t * 1.3 + i) * 20, oy, h), y = 2 + Math.max(0, Math.sin(t * 0.9 + i * 1.9)) * 26; part2(P.fx, put, part, B, x, y, z, t * 2 + i, Math.sin(t * 3 + i) * 1.2, 5, 0.6, 3.6, col(lc[i % 3]), 0.3 + 0.5 * (1 - NG)); }
      }
      for (const b of birds) crow(b, g, t, dt, near, D); for (const r of rats) rat(r, g, t, dt, near, D);
      // dust under running feet
      if (q > 1 && !(Weather.wet && Weather.wet(g))) {
        const kick = (e) => { if (!(e.moving > 0) || !near(e.x, e.y, 0)) return; const s = Math.floor((e.wp || 0) / 3.14); if (e.pf === s) return; e.pf = s; if (puffs.length < 46) puffs.push({ x: e.x, y: e.y, t: 0, s: e.r > 20 ? 1.7 : 1 }); };
        kick(g.p); for (const h2 of g.humans) kick(h2); for (const z of g.zombies) if (z.state === 'active') kick(z);
      }
      const pc = col(Theme.xmas && !inn ? '#e8f0ff' : inn ? '#8a8478' : '#a08a62'); for (const f of puffs) { f.t += dt; const u = f.t / 0.55; if (u < 1) mist(pc, f.x, 4 + u * 9, f.y + 3, (6 + 11 * u) * f.s, (5 + 7 * u) * f.s, 0.3 * (1 - u) * (0.5 + 0.5 * (1 - NG))); } if (puffs.length && puffs[0].t > 0.55) puffs = puffs.filter((f) => f.t < 0.55);
    }
  }
  function part2(p, put, part, B, x, y, z, ry, th, sx, sy, sz, c, k) { B.x = x; B.y = y; B.z = z; B.k = 1; B.c = Math.cos(ry); B.s = Math.sin(ry); part(p, 0, 0, 0, th, sx, sy, sz, c, k); }
  function crow(b, g, t, dt, near, D) {
    const { P, part, B } = D; if (b.up > 0) { b.up += dt; b.x += Math.cos(b.a) * 250 * dt; b.y += Math.sin(b.a) * 250 * dt; b.h += 105 * dt; if (b.up > 4) { const [x, y] = spot(g, b.c + Math.floor(t), 40); if (!near(x, y, 60)) { b.x = x + (b.s - 0.5) * 80; b.y = y + (hash(b.c) - 0.5) * 60; b.h = 0; b.up = 0; } } }
    else { const z = near(b.x, b.y, 0) ? scared(g, b, 105 + 40 * b.s) : null; if (z) { const a = Math.atan2(b.y - z.y, b.x - z.x) + (b.s - 0.5) * 0.9; for (const o of birds) if (o.f === b.f && !o.up) { o.up = 0.001 + o.s * 0.05; o.a = a + (o.s - 0.5) * 0.8; } } }
    if (!near(b.x, b.y, 30) || b.h > 420) return; const fly = b.up > 0, K = col('#1c1d26'), K2 = col('#2e3040'), hop = fly ? 0 : Math.max(0, Math.sin(t * 2 + b.s * 40)) > 0.97 ? 3 : 0, peck = !fly && Math.sin(t * 1.7 + b.s * 30) > 0.45;
    B.x = b.x; B.y = b.h + hop; B.z = b.y; B.k = 1.25; B.c = Math.cos(b.a); B.s = Math.sin(b.a);
    part(P.ball, 0, 6, 0, 0.15, 6.4, 3.4, 3.4, K, 1); part(P.ball, 5.8, peck ? 4.4 : 9.4, 0, 0, 2.7, 2.6, 2.5, K, 1); part(P.box, 9, peck ? 2.6 : 9.2, 0, peck ? -0.6 : 0, 3.6, 1.2, 1.2, col('#d8a030'), 0.8); part(P.box, -7.4, 5.6, 0, 0.2, 6, 1, 3.4, K2, 1);
    if (fly) { const w = Math.sin(t * 24 + b.s * 9); for (const s of [-1, 1]) { part(P.box, 0, 8 + w * 3, s * 6.6, 0, 5.4, 0.9, 8, K2, 1); part(P.box, -0.8, 8 + w * 8, s * 12.6, 0, 4, 0.8, 5.4, K, 1); } } else { part(P.box, -1, 7, 0, 0.1, 8, 2.6, 7.2, K2, 1); part(P.stick, 0, 0, 1.4, 0, 0.5, 4, 0.5, col('#d8a030'), 0.7); part(P.stick, 0, 0, -1.4, 0, 0.5, 4, 0.5, col('#d8a030'), 0.7); }
  }
  function rat(r, g, t, dt, near, D) {
    if (!near(r.x, r.y, 30)) return; const { P, part, B } = D, z = r.run > 0 ? null : scared(g, r, 120); if (z) { r.run = 0.9 + r.s; r.a = Math.atan2(r.y - z.y, r.x - z.x) + (r.s - 0.5); }
    if (r.run > 0) { r.run -= dt; const nx = r.x + Math.cos(r.a) * 230 * dt, ny = r.y + Math.sin(r.a) * 230 * dt; if (nx < 20 || ny < 20 || nx > A.width - 20 || ny > A.height - 20 || g.obstacles.some((o) => nx > o.bx && nx < o.bx + o.bw && ny > o.by && ny < o.by + o.bh)) r.a += 1.3; else { r.x = nx; r.y = ny; } }
    const c = col('#5a5048'), w = r.run > 0 ? Math.sin(t * 40) * 0.8 : 0; B.x = r.x; B.y = 0; B.z = r.y; B.k = 1.2; B.c = Math.cos(r.a); B.s = Math.sin(r.a); part(P.ball, 0, 3.4 + Math.abs(w), 0, 0, 5.4, 3, 2.9, c, 1); part(P.ball, 5.2, 3.6, 0, 0, 2.8, 2, 2, c, 1.1); for (const s of [-1, 1]) part(P.ball, 4.4, 5.6, s * 1.4, 0, 0.9, 1.2, 0.5, col('#c08a80'), 0.8); part(P.box, -9, 2, w, 0, 9, 0.7, 0.7, col('#c08a80'), 0.6);
  }
  return { patch, inject, light, frame, bake, lamps, live, cloudPic, cone, look, U, get key() { return L.dir; }, LOOKS };
}

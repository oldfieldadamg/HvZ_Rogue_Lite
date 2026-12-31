'use strict';
// The firing range, over the shoulder. Range.open({ id, attachments, cls, char, onExit, onResult }) puts it on top of any page, Range.close() takes it away.
// Blasters come from ARMORY (data.js, guns.js), the room from range-room.js, the sounds from sounds.js, the person from campaign/cast.js.
// onExit({ id, attachments, cls }): what you were holding. onResult({ mode, id, score, best, hits, shots, accuracy 0..1, streak }): after every course, and once for free fire. Text it returns after a course is shown under the score.
const Range = (() => {
  const KEY = 'hvz-range-v1', G_ = 981 * 0.35, DRAG = 0.00018, FT = 30.48, ZERO = 900, SP = 0.55, CAP = 120;      // foam falls slower here than on earth, and flies a bit straighter
  const COURSES = {
    chrono: { name: 'Chronograph', text: 'How fast is it really? HvZ games allow an average of 120 feet a second.', keys: 'Five shots, no score.' },
    free: { name: 'Free fire', text: 'No clock, no score. Shoot the soup.', keys: 'Everything stands up again by itself.' },
    rush: { name: 'Screen Rush', text: 'Put out the lights before they go out by themselves.', keys: '30 seconds. Fast and centred scores more.', time: 30, medals: [1000, 2200, 3800] },
    horde: { name: 'Cardboard Horde', text: 'Cardboard zombies pop up. So do cardboard humans.', keys: '45 seconds. Sticker 150, body 100, head 25, human minus 100.', time: 45, medals: [1800, 3400, 5200] },
    long: { name: 'Long Shot', text: 'Five bullseyes, from 6 to 15 metres. Two tries each (ten if it sprays).', keys: 'No clock. Foam drops, so aim a little high at the far ones.', medals: [350, 700, 1050] },
  }, ORDER = ['rush', 'horde', 'long', 'chrono', 'free'];
  const RANKS = [['Did you load it?', 'The targets would like to thank you for the breeze.'], ['Certified foam flinger', 'Bronze. Greg clapped. Greg claps at everything.'], ['Menace to cardboard', 'Silver. The cardboard has asked for a meeting.'], ['Head mod material', 'Gold. Please stop, we have to print new ones.']];
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k, rnd = Math.random, esc = (s) => String(s).replace(/[<&"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' }[c]));
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion:reduce)').matches;
  let S = null, opening = 0;                     // S: everything of the open range; null when closed
  const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && typeof d === 'object') return { best: d.best || {}, auto: !!d.auto, gyro: !!d.gyro, log: d.log && typeof d.log === 'object' ? d.log : {} }; } catch (e) { /* no storage */ } return { best: {}, auto: false, gyro: false, log: {} }; };
  const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* private window */ } };
  let data = load();

  // ---------------------------------------------------------------- page
  const CSS = `#range{position:fixed;inset:0;z-index:60;background:#07090d;color:#fff;font:600 16px/1.3 "Barlow Condensed","Arial Narrow",system-ui,sans-serif;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:none;--sl:max(14px,env(safe-area-inset-left));--sr:max(14px,env(safe-area-inset-right));--st:max(12px,env(safe-area-inset-top));--sb:max(12px,env(safe-area-inset-bottom))}
#range canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}#range .hud{pointer-events:none}#range.shoot{cursor:none}
#range button{font:inherit;color:inherit;border:0;cursor:pointer;touch-action:none}#range button:focus-visible{outline:3px solid #ffd166;outline-offset:2px}
#range .b{min-height:44px;padding:0 14px;border-radius:10px;background:#12181fe6;border:1px solid #ffffff3d;font-size:17px}#range .b:hover{background:#22303c}
#range .tl{position:absolute;left:var(--sl);top:var(--st);display:flex;gap:8px}
#range .sc{position:absolute;top:var(--st);left:50%;transform:translateX(-50%);text-align:center;pointer-events:none;text-shadow:0 1px 4px #000}#range .sc b{display:block;font:400 34px/1 Anton,Impact,sans-serif;font-variant-numeric:tabular-nums}#range .sc span{font-size:15px;color:#d5e3ea}#range .sc i{font-style:normal;color:#ffd166}
#range .gun{position:absolute;right:var(--sr);top:var(--st);display:flex;align-items:center;gap:4px}#range .gun .b{padding:0;min-width:44px}#range .gun .nm{padding:0 10px;max-width:min(34vw,260px);line-height:1.05;text-align:center;font-size:18px}#range .gun small{display:block;font-size:13px;color:#a9c0cc;font-weight:500}
#range .am{position:absolute;right:var(--sr);bottom:var(--sb);text-align:right;pointer-events:none;text-shadow:0 1px 4px #000}#range .am b{font:400 40px/1 Anton,Impact,sans-serif;font-variant-numeric:tabular-nums}#range .am small{font-size:18px;color:#a9c0cc}#range .am div{font-size:15px;color:#ffd166}
#range .ch{position:absolute;right:var(--sr);top:calc(var(--st) + 54px);text-align:right;pointer-events:none;background:#0b1117b8;border-radius:12px;padding:7px 11px;text-shadow:0 1px 4px #000;font-size:15px;line-height:1.15;color:#a9c0cc}#range .ch:empty{display:none}#range .ch b{font:400 24px/1 Anton,Impact,sans-serif;color:#fff;font-variant-numeric:tabular-nums}#range .ch i{font-style:normal;color:#7dffbf}#range .ch i.no{color:#ff9f8a}
#range .lg{width:100%;border-collapse:collapse;font-size:16px;font-weight:500;margin-top:10px}#range .lg th{font-size:14px;color:#a9c0cc;font-weight:500;text-align:right;padding:3px 4px}#range .lg td{border-top:1px solid #ffffff1f;padding:5px 4px;text-align:right;font-variant-numeric:tabular-nums}#range .lg td:first-child,#range .lg th:first-child{text-align:left}#range .lg small{display:block;color:#a9c0cc;font-size:13px}#range .lg .me{color:#7dffbf;font-weight:700}#range .lg .no{color:#ff9f8a}#range .lg tr.cur td:first-child{color:#ffd166}
#range .hint{position:absolute;left:50%;bottom:calc(var(--sb) + 4px);transform:translateX(-50%);max-width:min(60vw,560px);text-align:center;font-size:16px;color:#e6eff4;text-shadow:0 1px 3px #000,0 0 8px #000;pointer-events:none}
#range .say{position:absolute;left:50%;top:calc(var(--st) + 62px);transform:translateX(-50%);padding:5px 14px;border-radius:9px;background:#14261df0;font-size:18px;text-align:center;width:max-content;max-width:min(80vw,460px);pointer-events:none;transition:opacity .2s}
#range .tb{display:none}#range.touch .tb{display:block}#range.touch .hint{bottom:auto;top:calc(var(--st) + 62px);max-width:70vw}#range.touch .say{top:calc(var(--st) + 104px)}
#range .tb button{position:absolute;border-radius:50%;background:#12181fb8;border:2px solid #ffffff80;font-size:17px;text-shadow:0 1px 2px #000}#range .tb button.on{background:#ffd166;color:#1a1200;text-shadow:none}
#range .fire{right:calc(var(--sr) + 6px);bottom:calc(var(--sb) + 66px);width:92px;height:92px;background:#d3402cd9!important;font-size:22px!important}#range .fire.on{background:#ff7a5c!important;color:#fff!important}#range .two{left:calc(var(--sl) + 6px);bottom:calc(var(--sb) + 66px);width:92px;height:92px;font-size:20px!important}#range .two.want{border-color:#ffd166;box-shadow:0 0 0 4px #ffd16666}
#range .rl,#range .md{font-size:15px}#range .rl{right:calc(var(--sr) + 108px);bottom:calc(var(--sb) + 58px);width:62px;height:62px}#range .zm{right:calc(var(--sr) + 24px);bottom:calc(var(--sb) + 168px);width:56px;height:56px}#range .gy{left:calc(var(--sl) + 24px);bottom:calc(var(--sb) + 168px);width:56px;height:56px;font-size:15px}#range .gy.on{border-color:#ffd166;color:#ffd166}#range .md{left:calc(var(--sl) + 108px);bottom:calc(var(--sb) + 58px);width:62px;height:62px}
#range .pn{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#05080ca8;padding:var(--st) var(--sr) var(--sb) var(--sl);box-sizing:border-box}
#range .bx{width:min(100%,560px);max-height:100%;overflow:auto;touch-action:pan-y;background:#10161df5;border:1px solid #ffffff2e;border-radius:16px;padding:18px;box-sizing:border-box}#range .bx *{touch-action:pan-y}
#range h2{margin:0 0 4px;font:400 30px/1.05 Anton,Impact,sans-serif;letter-spacing:.3px}#range .bx p{margin:0 0 12px;color:#c3d2da;font-weight:500;font-size:17px}
#range .ls{display:grid;grid-template-columns:1fr 1fr;gap:8px}#range .ls button{text-align:left;padding:11px 13px;border-radius:12px;background:#1c2731;border:1px solid #ffffff24;min-height:64px;line-height:1.2}#range .ls button:hover,#range .ls button.cur{background:#263a49;border-color:#ffd166}#range .ls b{display:block;font-size:20px}#range .ls span{display:block;font-weight:500;font-size:15px;color:#c3d2da}#range .ls em{display:block;font-style:normal;font-size:14px;color:#ffd166;margin-top:3px}
#range .rw{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}#range .rw .go{background:#ffd166;color:#1a1200;border-color:#ffd166}#range .rw .go:hover{background:#ffe09a}
#range .big{font:400 62px/1 Anton,Impact,sans-serif;color:#ffd166;font-variant-numeric:tabular-nums}#range .big small{font:600 18px "Barlow Condensed",sans-serif;color:#7dffbf;margin-left:10px}
#range .st{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0 2px}#range .st div{background:#1c2731;border-radius:10px;padding:8px 6px;text-align:center;font-weight:500;font-size:14px;color:#c3d2da}#range .st b{display:block;font-size:22px;color:#fff;font-weight:700}
#range .ky{color:#c3d2da;font-weight:500;font-size:15px;margin-top:14px;line-height:1.5}#range .ky b{color:#fff}
#range [hidden]{display:none!important}
@media(max-width:560px){#range .bk span{display:none}#range .tl{gap:5px}#range .tl .b{padding:0 10px;font-size:15px}#range .ls.ct{grid-template-columns:1fr}#range .ls button{min-height:52px;padding:8px 12px}#range .gun .nm{max-width:30vw;font-size:16px;padding:0 6px}#range .sc{top:calc(var(--st) + 52px)}#range.touch .hint{top:calc(var(--st) + 116px)}#range.touch .say{top:calc(var(--st) + 178px)}#range .ch{top:calc(var(--st) + 104px)}#range .ch{font-size:14px}#range .ch b{font-size:21px}#range .say{top:calc(var(--st) + 112px)}#range .hint{max-width:92vw}}
@media(max-height:460px){#range .sc b{font-size:26px}#range .bx{width:min(100%,720px);padding:12px 16px}#range h2{font-size:24px}#range .bx p{margin-bottom:8px}#range .ls button{min-height:50px;padding:7px 12px}#range .big{font-size:42px}#range .st{grid-template-columns:repeat(4,1fr);margin:6px 0 0}#range.touch .fire,#range.touch .two{bottom:calc(var(--sb) + 48px);width:84px;height:84px}#range.touch .rl,#range.touch .md{bottom:calc(var(--sb) + 40px)}#range.touch .zm,#range.touch .gy{bottom:calc(var(--sb) + 140px)}#range.touch .am{right:calc(var(--sr) + 184px)}}`;
  const HTML = '<canvas class="c3"></canvas><canvas class="hud"></canvas><div class="tl"><button class="b bk" type="button" aria-label="Back to the armory">&larr;<span> Armory</span></button><button class="b co" type="button">Courses</button></div><div class="sc" aria-live="off"><b></b><span></span></div><div class="gun"><button class="b pv" type="button" aria-label="Previous blaster">&#9664;</button><button class="b nm" type="button"></button><button class="b nx" type="button" aria-label="Next blaster">&#9654;</button></div><div class="ch"></div><div class="am"><b></b><small></small><div></div></div><div class="hint"></div><div class="say" role="status" style="opacity:0"></div><div class="tb"><button class="fire" type="button">FIRE</button><button class="two" type="button"></button><button class="rl" type="button">Reload</button><button class="zm" type="button">Aim</button><button class="gy" type="button">Gyro</button><button class="md" type="button"></button></div><div class="pn" hidden></div>';

  const script = (u) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('Could not load ' + u)); }; document.head.append(s); });
  let files = null;
  const need = () => (files = files || (async () => {
    if (typeof THREE === 'undefined') await script('lib/three.min.js'); if (typeof MODELS3D === 'undefined') await script('world3d-models.js'); if (typeof Cast === 'undefined') await script('campaign/cast.js');
    if (typeof BlasterSfx === 'undefined') await script('armory/sounds.js'); if (typeof RangeRoom === 'undefined') await script('armory/range-room.js'); if (typeof ARMORY === 'undefined') await script('armory/data.js'); if (!ARMORY.model) { if (typeof World3DGuns === 'undefined') await script('world3d-guns.js'); await script('armory/guns.js'); }
    await Cast.ready; if (document.fonts && document.fonts.load) await Promise.race([Promise.all([document.fonts.load('400 40px Anton'), document.fonts.load('700 30px "Barlow Condensed"')]).catch(() => 0), new Promise((r) => setTimeout(r, 1500))]);
  })().catch((e) => { files = null; throw e; }));

  // ---------------------------------------------------------------- open and close
  async function open(o) {
    if (S || opening) return false; o = o || {}; const my = opening = Date.now() + rnd(); data = load();
    if (!document.getElementById('range-css')) { const s = document.createElement('style'); s.id = 'range-css'; s.textContent = CSS; document.head.append(s); }
    const el = document.createElement('div'); el.id = 'range'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Firing range'); el.innerHTML = HTML; const $ = (q) => el.querySelector(q); const back = document.activeElement; document.body.append(el);
    const pn = $('.pn'); pn.hidden = false; pn.innerHTML = '<div class="bx"><h2>Setting up the range</h2><p>Somebody is picking up the darts. Wear your goggles.</p><div class="rw"><button class="b x" type="button">Back</button></div></div>'; for (const q of ['.tb', '.am', '.gun', '.tl', '.hint', '.ch', '.gy']) $(q).hidden = true;
    let gone = false; const quit = () => { gone = true; opening = 0; el.remove(); if (o.onExit) o.onExit({ id: o.id, attachments: o.attachments || {}, cls: o.cls }); if (back && back.focus) back.focus(); }; pn.querySelector('.x').onclick = quit; pn.querySelector('.x').focus();
    const early = (e) => { if (e.key === 'Escape' && !S && !gone) { e.stopImmediatePropagation(); quit(); } }; window.addEventListener('keydown', early, true);
    if (typeof BlasterSfx !== 'undefined') BlasterSfx.wake();
    try {
      await need(); await new Promise((r) => setTimeout(r, 30)); if (gone || opening !== my) return false;
      BlasterSfx.wake(); build(el, $, o, back); opening = 0; return true;
    } catch (e) { console.error('Range:', e); if (S) { try { teardown(); } catch (e2) { S = null; } } opening = 0; if (!gone && el.isConnected) { pn.innerHTML = '<div class="bx"><h2>The range is closed</h2><p>The 3D view did not start on this device. Closing other tabs sometimes helps.</p><div class="rw"><button class="b x" type="button">Back</button></div></div>'; pn.querySelector('.x').onclick = quit; pn.querySelector('.x').focus(); } return false; }
    finally { window.removeEventListener('keydown', early, true); }
  }
  function build(el, $, o, back) {
    const T = THREE, cv = $('.c3'), R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!api.keep });
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
    const room = RangeRoom(T, R), cam = new T.PerspectiveCamera(50, 1, 6, 3400); room.print(Cast);
    const D = MODELS3D.c, who = o.char && D[o.char] && D[o.char].p.aband ? o.char : 'survivor', me = Cast.actor(who, { band: 'arm' }); me.size = 60 / Cast.U; me.g.scale.setScalar(me.size); me.g.position.set(-6, 0, -58); me.h.scale.setScalar(0.72); room.scene.add(me.g); me.look.set(900, 120, 0); me.share = 0.9; me.lag = 0;
    S = { T, el, $, o, back, R, room, cam, me, hud: $('.hud').getContext('2d'), hold: new T.Group(), on: 1, W: 0, H: 0, cur: { x: 0.12, y: 0.02 }, aim: { p: new T.Vector3(900, 122, 0), d: 900 }, zoom: 0, z: 0, kick: 0, kv: 0, yaw: 0, pit: 0, touch: matchMedia('(pointer:coarse)').matches, keys: {}, float: [], mark: 0, run: null, tot: { hits: 0, shots: 0, streak: 0, top: 0 }, t: 0, last: 0, q: Math.min(2, devicePixelRatio || 1), slow: 0, off: [], heard: 0, shots: 0 };
    room.scene.add(S.hold); S.v = Array.from({ length: 12 }, () => new T.Vector3()); S.ray = new T.Raycaster();
    el.classList.toggle('touch', S.touch); for (const q of ['.tb', '.am', '.gun', '.tl', '.hint', '.ch', '.gy']) $(q).hidden = false; $('.gy').hidden = typeof DeviceOrientationEvent === 'undefined';
    equip(o.id, o.attachments, true); listen(); resize(); course('free'); panel('courses', true); S.raf = requestAnimationFrame(frame);
  }
  function teardown() {
    const s = S; if (!s) return; S = null; s.on = 0; cancelAnimationFrame(s.raf); for (const f of s.off) f(); BlasterSfx.stop(); try { Cast.free(s.me); drop(s.gun); s.room.dispose(); } catch (e) { console.warn(e); }
    const x = s.R.getContext().getExtension('WEBGL_lose_context'); s.R.dispose(); if (x) x.loseContext(); s.el.remove(); if (s.back && s.back.isConnected && s.back.focus) s.back.focus({ preventScroll: true });
  }
  function close() { if (!S) return; tellFree(); const o = S.o, now = { id: S.id, attachments: S.att, cls: o.cls }; teardown(); if (o.onExit) o.onExit(now); }
  const drop = (g) => { if (g && g.userData.dispose) g.userData.dispose(); else if (g) g.traverse((m) => { if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); }); };

  // ---------------------------------------------------------------- the blaster in your hands
  function equip(id, att, first) {
    const s = S, b = ARMORY.get ? ARMORY.get(id) : ARMORY.blasters.find((q) => q.id === id) || ARMORY.blasters[0]; if (s.gun) { s.hold.remove(s.gun); drop(s.gun); s.gun = null; } if (s.pack) { s.me.bi.remove(s.pack); drop(s.pack); s.room.scene.remove(s.feed.mesh); s.feed.mesh.geometry.dispose(); s.pack = s.feed = null; }
    BlasterSfx.revStop(s.st); s.id = b.id; s.kit = s.kit || {}; if (att) s.kit[b.id] = att; s.att = s.kit[b.id] || {}; s.st = ARMORY.stats(b.id, s.att); const st = s.st;
    s.gun = ARMORY.model ? ARMORY.model(s.T, b.id, s.att) : new s.T.Group(); s.gun.traverse((m) => { if (m.isMesh) m.castShadow = true; }); wear();
    s.hold.add(s.gun); s.hold.scale.setScalar(clamp(56 / st.len, 1.12, 1.75));      // toy-sized people hold toy-sized blasters: the small ones a bit bigger, so you can see them work
    s.ammo = one() ? 0 : st.mag; s.primed = false; s.w = 0; s.trig = 0; s.rev = 0; s.cool = 0.25; s.act = null; s.queue = 0; s.mode = 0; s.revOn = 0; s.pt = 0; s.zoom = 0; 
    if (!first) BlasterSfx.ui('click'); clock(); label();
  }
  // the pack goes on your back, its good side to the camera, and the hose or the belt from it to the blaster is laid anew every frame
  function wear() {
    const s = S, u = s.gun.userData, q = u.parts && u.parts.pack; if (!q) return; const T = s.T, k = s.pack = new T.Group(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], big = s.id === 'moab' ? 0.86 : 0.8;
    if (u.parts.feed) u.parts.feed.visible = false; q.traverse((m) => { if (!m.geometry) return; m.geometry.computeBoundingBox(); const B = m.geometry.boundingBox; for (const [i, a] of ['x', 'y', 'z'].entries()) { lo[i] = Math.min(lo[i], B.min[a]); hi[i] = Math.max(hi[i], B.max[a]); } });
    q.position.set(0, 0, 0); u.still = 1; k.add(q); if (u.parts.chute) { u.parts.chute.position.set(0, 0, 0); u.parts.chute.rotation.y = Math.PI; k.add(u.parts.chute); }
    k.rotation.y = -Math.PI / 2; k.scale.setScalar(big / s.me.size); k.position.set(-(15 + hi[2] * big) / s.me.size, 56 / s.me.size, 0); s.me.bi.add(k);
    const f = s.feed = ARMORY.feed(T, s.id), p = f.pin(1), n = u.parts.chute ? -1 : 1; f.o = p; p.b.x *= n; p.b.z *= n; p.bd.x *= n; p.bd.z *= n; f.v = Array.from({ length: 4 }, () => new T.Vector3()); f.q = new T.Quaternion(); f.run = 0; s.room.scene.add(f.mesh);
  }
  function feeding(dt) {
    const s = S, f = s.feed; if (!f) return; const o = f.o, [a, ad, b, bd] = f.v, w = s.hold.scale.x; f.run = (f.run + dt * (s.cool > 0 && s.queue > 0 && s.ammo > 0 ? Math.min(14, s.st.rof * 0.4) : 0)) % 1;
    s.gun.updateWorldMatrix(true, false); s.pack.updateWorldMatrix(true, false); a.copy(o.a).applyMatrix4(s.gun.matrixWorld); b.copy(o.b).applyMatrix4(s.pack.matrixWorld); ad.copy(o.ad).applyQuaternion(s.gun.getWorldQuaternion(f.q)); bd.copy(o.bd).applyQuaternion(s.pack.getWorldQuaternion(f.q)); f.lay(a, ad, b, bd, o.sag * (s.id === 'moab' ? 0.8 : 1), s.id === 'moab' ? 0.8 : w * 0.62, f.run);
  }
  const list = () => ARMORY.blasters.filter((b) => !S.o.allow || S.o.allow(b.id)), step = (d) => { const l = list(), i = l.findIndex((b) => b.id === S.id); if (S.run && S.run.k !== 'free' && !S.run.done) { say('Finish the course first, or press Courses.'); return; } equip(l[(i + d + l.length) % l.length].id); };
  const NAMES = { semi: 'Single', burst: 'Burst', auto: 'Auto', slam: 'Slam' }, PRIMES = { pump: 'Pump', bolt: 'Bolt', lever: 'Lever', hammer: 'Hammer', slide: 'Slide', pull: 'Prime' }, wheels = () => S.st.kind !== 'springer', one = () => S.st.mag === 1 && !wheels(), RND = { dart: ['dart', 'darts'], half: ['dart', 'darts'], ball: ['ball', 'balls'], disc: ['disc', 'discs'] };
  function label() {
    const s = S, st = s.st, $ = s.$, w = wheels(); $('.nm').innerHTML = esc(st.name) + '<small>' + (one() ? 'Load, prime, fire' : w ? 'Rev, then fire' : 'Prime every shot') + '</small>'; $('.rl').hidden = one(); $('.md').textContent = NAMES[st.modes[s.mode]] || 'Single'; $('.md').hidden = st.modes.length < 2;
    $('.hint').innerHTML = s.touch ? '' : 'Aim with the mouse, click to fire. ' + (w ? 'Hold <b>right click</b> or <b>Space</b> to rev' : '<b>Right click</b> or <b>Space</b> to ' + (one() ? 'load, again to prime' : 'prime')) + '. <b>R</b> reload, <b>Z</b> aim' + (st.modes.length > 1 ? ', <b>F</b> fire mode' : '') + '.'; s.hintT = 9; ammo();
  }
  function ammo() { const s = S, st = s.st, $ = s.$; $('.am b').textContent = s.ammo; $('.am small').textContent = ' / ' + st.mag; $('.am div').textContent = s.act && s.act.k === 'reload' ? (one() ? 'Loading' : 'Reloading') : wheels() ? (st.modes.length > 1 ? NAMES[st.modes[s.mode]] : '') : s.primed ? 'Primed' : s.ammo ? 'Not primed' : one() ? 'Not loaded' : 'Empty'; $('.two').textContent = wheels() ? 'REV' : !s.ammo && !s.primed && !s.act ? (one() ? 'LOAD' : 'RELOAD') : (PRIMES[st.prime] || 'Prime').toUpperCase(); $('.two').classList.toggle('want', !wheels() && !s.primed && !s.act); $('.md').textContent = NAMES[st.modes[s.mode]]; }

  const hint1 = (k, t) => { S.told = S.told || {}; if ((S.told[k] = (S.told[k] || 0) + 1) < 4) say(t); };
  function prime() {
    const s = S; if (wheels()) return; if (s.act) { if (s.act.k === 'reload') s.act.next = 1; return; } if (s.primed) { hint1('pp', 'It is already primed. Fire!'); return; } if (!s.ammo) return reload();
    s.act = { k: 'prime', t: 0, d: Math.max(0.16, s.st.primeSec || 0.3), half: 0 }; BlasterSfx.prime(s.st, 0); ammo();
  }
  function reload() { const s = S; if (s.act || s.ammo >= s.st.mag) return; s.queue = 0; s.act = { k: 'reload', t: 0, d: Math.max(0.4, s.st.reload), n: 0 }; const box = !['hammer', 'pull', 'lever'].includes(s.st.prime) && s.id !== 'breacher'; s.act.box = box; if (box) BlasterSfx.magOut(s.st); else BlasterSfx.shell(); ammo(); }
  function mode() { const s = S; if (s.st.modes.length < 2) return; s.mode = (s.mode + 1) % s.st.modes.length; s.queue = 0; BlasterSfx.ui('click'); ammo(); say(NAMES[s.st.modes[s.mode]] + (s.st.modes[s.mode] === 'slam' ? ': hold the trigger and pump' : '')); }
  function press() {
    const s = S; if (s.trig || !live() || spent()) return; s.trig = 1; const m = s.st.modes[s.mode]; if (s.act) return;
    if (!s.ammo) { BlasterSfx.dry(s.st); s.empty = (s.empty || 0) + 1; if (one() && !data.auto) hint1('load', s.touch ? 'Nothing in it yet. Press LOAD, then PRIME.' : 'Nothing in it yet. Right click or Space loads it, again primes it.'); else if (s.touch || s.empty > 1) { s.empty = 0; reload(); } else hint1('dry', 'Empty. R to reload, or click again.'); return; }
    if (!wheels()) { if (s.primed) { if (s.cool <= 0) shoot(1); } else { BlasterSfx.dry(s.st); if (data.auto) prime(); else hint1('prime', s.touch ? 'Springers do not fire until you prime them.' : 'Not primed. Right click or Space first.'); } }
    else s.queue = m === 'auto' ? 1e9 : m === 'burst' ? 3 : 1;
  }
  const release = () => { const s = S; if (!s) return; s.trig = 0; if (s.queue > 3) s.queue = 0; };
  const second = (on) => { const s = S; if (!live()) { s.rev = 0; return; } if (wheels()) s.rev = on ? 1 : 0; else if (on) prime(); };
  const spent = () => !!S.run && S.run.left !== undefined && S.run.left <= 0, live = () => S && S.$('.pn').hidden && !(S.run && S.run.wait > 0);

  function gunTick(dt) {
    const s = S, st = s.st, w = wheels(), m = st.modes[s.mode]; s.cool -= dt;
    if (w) {
      const want = s.rev || s.queue > 0 || (s.trig && s.ammo > 0 && !s.act); if (want && !s.revOn) { s.revOn = 1; BlasterSfx.revStart(st); } if (!want && s.revOn) { s.revLag = (s.revLag || 0) + dt; if (s.revLag > 0.12) { s.revOn = 0; s.revLag = 0; BlasterSfx.revStop(st); } } else s.revLag = 0;
      s.w = clamp(s.w + (s.revOn ? dt / Math.max(0.05, st.rev || 0.3) : -dt / 1.4), 0, 1);
    }
    const a = s.act; if (a) {
      a.t += dt; const k = a.t / a.d;
      if (a.k === 'prime') { s.pt = k < 0.5 ? k * 2 : 2 - k * 2; if (k >= 0.5 && !a.half) { a.half = 1; BlasterSfx.prime(st, 1); } if (k >= 1) { s.act = null; s.pt = 0; s.primed = true; ammo(); if (s.trig && m === 'slam' && s.ammo) shoot(1); } }
      else if (a.k === 'reload') { if (!a.box) { const n = Math.min(5, st.mag), i = Math.floor(k * n); if (i > a.n && i < n) { a.n = i; BlasterSfx.shell(); } } else if (k > 0.68 && !a.n) { a.n = 1; BlasterSfx.magIn(st); } if (k >= 1) { s.act = null; s.ammo = st.mag; if (!a.box) BlasterSfx.magIn(st); ammo(); if (!w && !s.primed && (data.auto || a.next)) prime(); } }
    }
    if (w && s.queue > 0 && !s.act) { const ready = s.rev && s.w > 0.25 ? 1 : s.w >= 0.92; let n = 0; while (ready && s.cool <= 0 && s.queue > 0 && s.ammo > 0 && n < 4) { shoot(s.w, n++); s.queue--; } if (!s.ammo) s.queue = 0; }
    if (s.gun) { const u = s.gun.userData; if (u.prime) u.prime(s.pt); if (u.spin && w) u.spin(dt, s.w); const re = a && a.k === 'reload', k = re ? a.t / a.d : 0; if (u.mag) u.mag(re && a.box ? clamp(Math.min(k / 0.3, (1 - k) / 0.3), 0, 1) : 0); if (u.ammo) u.ammo(re && k > 0.5 ? 1 : s.ammo / st.mag); if (u.load) u.load(re ? clamp((k - 0.15) / 0.7, 0, 1) : s.ammo ? 1 : 0); }
  }

  // ---------------------------------------------------------------- darts
  const fall = (v0, d) => { const t = (Math.exp(DRAG * d) - 1) / (DRAG * v0); return G_ * t * t / 2; };
  // a disc is not a dart: it glides level on its own spin until it is slow, then it drops and curls away
  const DISC = 0.00034, lift = (v, v0) => Math.min(1, v * v / (v0 * v0) * 1.35);
  const sink = (v0, d) => { let x = 0, y = 0, vy = 0, v = v0; const h = d / 40; while (x < d) { const t = h / v; vy += G_ * (1 - lift(v, v0)) * t; y += vy * t; v *= Math.exp(-DISC * h); x += h; } return y; };
  function shoot(power, n) {
    const s = S, st = s.st, room = s.room, v = s.v; if (!s.gun || spent()) { s.queue = 0; return; } s.ammo--; s.primed = false; s.cool = (s.cool > -0.05 ? s.cool : 0) + 1 / Math.max(0.5, st.rof); s.empty = 0; if (st.kind === 'springer') s.cool = 0.05;
    BlasterSfx.fire(st); if (wheels()) { BlasterSfx.revSag(); s.w = Math.max(0.3, s.w - (s.id === 'moab' ? 0 : 0.03)); } if (st.ding) BlasterSfx.ding(); if (st.attachments && st.attachments.muzzle === 'horn') BlasterSfx.toot();
    s.gun.updateWorldMatrix(true, false); const M = v[0].copy(s.gun.userData.muzzle || v[1].set(30, 6, 0)).applyMatrix4(s.gun.matrixWorld), A = s.aim.p, dx = v[1].copy(A).sub(M), dist = Math.max(60, dx.length()), v0 = Math.max(900, st.fps * FT * (0.35 + 0.65 * power));
    const near = Math.min(dist, ZERO), disc = st.ammo === 'disc', up = (disc ? sink(v0, near) : fall(v0, near)) / near; dx.normalize(); const side = v[2].set(-dx.z, 0, dx.x).normalize(), top = v[3].crossVectors(side, dx).normalize();
    const shot = { n: ++s.shots, live: st.count || 1, hit: 0, run: s.run, max: 0 }, vary = wheels() ? 0.045 : 0.02; let sum = 0; if (s.run) { s.run.shots++; if (s.run.left !== undefined) s.run.left--; }
    for (let i = 0; i < shot.live; i++) {
      const sp = st.spread * SP * (power < 0.9 ? 1.8 - power * 0.8 : 1) * (s.touch ? 0.9 : 1) * Math.PI / 180, r = Math.tan(sp) * rnd(), an = rnd() * 6.283, d = room.dart(st.ammo); d.shot = shot; d.x0 = M.x; d.p.copy(M); d.v.copy(dx).addScaledVector(top, up + Math.sin(an) * r).addScaledVector(side, Math.cos(an) * r).normalize().multiplyScalar(v0 * (1 + (rnd() + rnd() - 1) * vary)); sum += d.v.length() / FT; if (disc) { d.v0 = d.v.length(); d.curl = (rnd() - 0.5) * 90; d.roll = (rnd() - 0.5) * 0.2; }
      if (n) d.p.addScaledVector(d.v, n * 0.004); d.miss = null;
    }
    clock(sum / shot.live);
    s.kv += (calm ? 0.4 : 1) * (0.5 + st.kick * 2.6); room.flash.position.copy(M); room.flash.intensity = 0; if (navigator.vibrate && s.touch && (st.rof < 12 || s.shots % 4 === 0)) { try { navigator.vibrate(12); } catch (e) { /* not allowed */ } }
    ammo(); if (data.auto && !wheels() && (s.ammo || one())) s.again = 0.12;
  }
  function dartsTick(dt) {
    const s = S, room = s.room, X = room.NET;
    for (const d of room.darts) {
      if (!d.on || d.on === 3) continue;
      if (d.on === 1) {
        d.age += dt; const sp = d.v.length(), k = Math.exp(-(d.disc ? DISC : DRAG) * sp * dt), x0 = d.p.x, y0 = d.p.y, z0 = d.p.z; d.v.multiplyScalar(k); if (d.disc) { const l = lift(sp, d.v0); d.v.y -= G_ * (1 - l) * dt; d.v.z += d.curl * (1 - l) * 3 * dt; d.q.setFromAxisAngle(s.v[11].set(1, 0, 0), d.roll + d.curl * 0.008 * (1 - l)); } else d.v.y -= G_ * dt; d.p.addScaledVector(d.v, dt); let hit = null, at = 2;
        for (const o of room.targets) if (o.x > x0 && o.x <= d.p.x) { const f = (o.x - x0) / (d.p.x - x0), y = lerp(y0, d.p.y, f), z = lerp(z0, d.p.z, f), h = o.test(y, z); if (h && f < at) { at = f; hit = [o, h, y, z]; } else if (!h && d.shot.run && d.shot.run.k === 'long' && o === d.shot.run.t && !d.shot.hit) d.miss = [y - o.y, z - o.z]; }
        if (hit) { const [o, h, y, z] = hit; d.p.set(o.x - 2, y, z); landed(d, o, h); bounce(d, o.kind === 'gong' || o.kind === 'screen' ? 0.16 : 0.1); }
        else if (d.p.x > X) { d.p.x = X - 2; BlasterSfx.hit('net', 0.8); gone(d); bounce(d, 0.02); } else if (d.p.y < 1) { d.p.y = 1; gone(d); bounce(d, -0.25); }
        else if (Math.abs(d.p.z) > room.HALF - 4) { d.p.z = Math.sign(d.p.z) * (room.HALF - 5); d.v.z *= -0.1; d.v.x *= 0.2; gone(d); bounce(d, -0.6); } else if (d.p.y > room.TOP) { d.v.y = -40; d.v.x *= 0.3; gone(d); bounce(d, -0.5); }
        room.drawDart(d);
      } else {                                   // tumbling down, then lying about
        d.v.y -= 981 * dt; d.p.addScaledVector(d.v, dt); d.p.z = clamp(d.p.z, -room.HALF + 5, room.HALF - 5); if (!d.ball) { s.T.Quaternion.prototype.setFromAxisAngle.call(s.qt || (s.qt = new s.T.Quaternion()), d.ax, d.w * dt); d.q.premultiply(s.qt); }
        if (d.p.y < 1.4) { d.p.y = 1.4; if (d.v.y < -110) { d.v.y *= -0.3; d.v.x *= 0.55; d.v.z *= 0.55; d.w *= 0.5; } else { d.on = 3; if (d.disc) d.q.set(0, 0, 0, 1); else d.q.setFromAxisAngle(s.v[11].set(0, 1, 0), rnd() * 6.28); } } room.drawDart(d);
      }
    }
    room.flush();
  }
  function bounce(d, back) { d.on = 2; d.v.set(-d.v.x * back + (rnd() - 0.5) * 60, 60 + rnd() * 120 + Math.min(0, d.v.y * 0.1), d.v.z * 0.1 + (rnd() - 0.5) * 120); d.ax = d.ax || new S.T.Vector3(); d.ax.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); d.w = 8 + rnd() * 14; }
  function gone(d) { const h = d.shot; if (--h.live > 0 || h.hit) return; const r = h.run; if (!r || r !== S.run || r.done) return; if (d.miss) { const [y, z] = d.miss; pop(Math.abs(y) > Math.abs(z) ? (y > 0 ? 'HIGH' : 'LOW') : z > 0 ? 'RIGHT' : 'LEFT', r.t.x, r.t.y + 46, r.t.z, '#ff9f8a'); } if (S.st.squeak) BlasterSfx.squeak(); r.streak = 0; }

  // ---------------------------------------------------------------- the chronograph
  // every shot goes through it. No number: a new blaster or a new string, start again
  function clock(f) {
    const s = S, c = f === undefined ? (s.ch = { n: 0, sum: 0, lo: 1e9, hi: 0, last: 0, at: 0 }) : s.ch; if (f === undefined) { s.room.chrono.show(); s.$('.ch').innerHTML = ''; c.said = 0; return; }
    c.n++; c.sum += f; c.last = f; c.avg = c.sum / c.n; c.lo = Math.min(c.lo, f); c.hi = Math.max(c.hi, f); if (c.n === 5) note(c.avg); if (s.t - c.at < 0.08 && c.n > 1) return; c.at = s.t;
    s.room.chrono.show({ last: f, avg: c.avg, n: c.n, cap: CAP }); s.$('.ch').innerHTML = '<b>' + Math.round(f) + '</b> fps<br>average ' + Math.round(c.avg) + '<br>' + (c.avg > CAP ? '<i class="no">over the cap</i>' : '<i>HvZ legal</i>'); if (c.avg > CAP && c.n > 2 && !c.said) { c.said = 1; hint1('cap', 'Over 120 feet a second: fun here, not allowed at HvZ.'); }
  }
  const setup = () => S.id + (S.st.attachments && (S.st.attachments.tune || S.st.attachments.muzzle || S.st.attachments.mag) ? '+' : ''), note = (v) => { data.log[S.id] = { f: Math.round(v), p: setup() !== S.id ? 1 : 0 }; save(data); };

  // ---------------------------------------------------------------- hits, scores, courses
  function landed(d, o, h) {
    const s = S, r = s.run, far = o.x / 1600; o.shake = Math.min(1, (o.shake || 0) + 0.6); BlasterSfx.hit(o.kind === 'cans' ? (h.can ? 'can' : 'card') : o.kind === 'bull' ? 'card' : o.kind, far); s.mark = h.pts ? 0.16 : 0; s.markBad = h.pts < 0;
    if (o.kind === 'screen') { o.hits.push([d.p.y - o.y, d.p.z - o.z]); if (o.hits.length > 14) o.hits.shift(); } if (h.can) s.room.canHit(h.can, d.v.x, d.v.y, d.v.z);
    let pts = h.pts; if (pts && d.shot.run === r && !r.done && r.hit) pts = r.hit(o, h, d) || 0; else if (d.shot.run !== r || r.done) pts = 0; if (o.kind === 'screen') o.draw();
    if (!pts) { gone(d); return; } d.shot.live--;
    if (pts < 0) { r.score = Math.max(0, r.score + pts); r.streak = 0; d.shot.hit = 1; pop('' + pts, o.x, d.p.y + 16, d.p.z, '#ff7a6a', 1); BlasterSfx.ui('bad'); return; }
    if (!d.shot.hit) { d.shot.hit = 1; r.hits++; r.streak++; if (r.streak > r.top) r.top = r.streak; if (r.streak % 5 === 0 && r.streak <= 10) { BlasterSfx.ui('streak'); say(r.streak + ' in a row: score x' + mult(r)); } }
    const got = Math.round(pts * (r.k === 'long' ? 1 : mult(r))); r.score += got; pop('+' + got, o.x, d.p.y + 16, d.p.z, h.zone === 'bull' || h.zone === 'sticker' || h.zone === 'gong' ? '#ffd166' : '#ffffff', h.zone === 'bull' || h.zone === 'sticker');
  }
  const mult = (r) => Math.min(3, 1 + Math.floor(r.streak / 5)), pop = (t, x, y, z, c, big) => { const f = S.float; f.push({ t, p: new S.T.Vector3(x, y, z), c, big, a: 0 }); if (f.length > 14) f.shift(); };
  const say = (t) => { const e = S.$('.say'); e.textContent = t; e.style.opacity = 1; clearTimeout(S.sayT); const s = S; S.sayT = setTimeout(() => { if (S === s) e.style.opacity = 0; }, 2400); };
  const pick = (l) => l[(rnd() * l.length) | 0];
  const all = (f) => { for (const o of S.room.targets) f(o); };
  function clear(k) { all((o) => { o.vz = 0; o.till = 0; if (o.kind === 'screen') { o.dot = null; o.hits = []; o.msg = ''; o.draw(); } else if (o.kind !== 'gong' && o.kind !== 'cans') o.want = 0; if (o.kind === 'screen') o.want = k === 'free' || k === 'rush' ? 1 : 0; if (o.kind === 'cans') o.want = k === 'free' ? 1 : 0; }); S.room.canReset(); }
  const dot = (o) => { o.dot = { y: (rnd() - 0.5) * (o.H - 62) - 8, z: (rnd() - 0.5) * (o.W - 46) }; o.msg = ''; o.draw(); };
  const card = (o, name, z, vz) => { o.dress(name); o.z = z; o.vz = vz || 0; o.want = 1; o.dirty = 1; };
  const ZEDS = ['kevin', 'kevin', 'blur', 'noodle', 'bub', 'marge'], PEOPLE = ['tess', 'dee', 'ollie'];

  function tellFree() { const r = S.run; if (r && r.k === 'free' && r.shots && S.o.onResult) S.o.onResult({ mode: 'free', id: S.id, score: 0, best: false, hits: r.hits, shots: r.shots, accuracy: r.shots ? r.hits / r.shots : 0, streak: r.top }); }
  function course(k) {
    const s = S, C = COURSES[k]; if (s.run) tellFree(); s.run = null; clear(k); s.float.length = 0; s.act = null; s.queue = 0; s.trig = s.rev = 0; s.pt = 0; s.ammo = one() && k === 'free' ? 0 : s.st.mag; s.primed = k !== 'free' && k !== 'chrono'; if (k === 'chrono') clock(); const kinds = s.room.kinds, r = { k, score: 0, hits: 0, shots: 0, streak: 0, top: 0, t0: C.time, time: C.time, wait: k === 'free' || k === 'chrono' ? 0 : 3.2, beep: 4, at: 0 };
    if (k === 'free') {
      all((o) => { if (o.kind === 'disc') o.want = 1; if (o.kind === 'bull') o.want = o.x < 1100 ? 0 : 1; if (o.kind === 'screen') { o.msg = ''; dot(o); } }); const c = kinds('card'); card(c[2], 'kevin', -165); card(c[3], 'marge', 40, 0); card(c[4], 'bub', -60, 70); card(c[6], 'dean', 90, -60);
      r.hit = (o, h) => { if (o.kind === 'screen') { if (!h.pts) return 0; o.dot = null; o.back = 0.5; } else if (o.kind === 'disc' || o.kind === 'card') { o.want = 0; o.back = 1.4; } return h.pts; };
      r.tick = (dt) => { all((o) => { if (o.back > 0 && (o.back -= dt) <= 0) { if (o.kind === 'screen') dot(o); else o.want = 1; } }); if (s.room.cans.every((c) => c.loose > 2.2)) s.room.canReset(); };
    } else if (k === 'rush') {
      const pool = kinds('screen').concat(kinds('disc').filter((o) => o.x > 600 || o.y < 100)); let lastO = null;
      r.tick = (dt, t) => { const lit = pool.filter((o) => o.lit), life = lerp(3.1, 1.9, 1 - r.time / 30); for (const o of lit) if ((o.lit -= dt) <= 0) { off(o); BlasterSfx.ui('click'); } r.at -= dt; if (r.at <= 0 && lit.length < 2) { const o = pick(pool.filter((q) => !q.lit && q !== lastO && q.up < 0.1 === (q.kind === 'disc'))); if (o) { lastO = o; o.lit = o.life = life; if (o.kind === 'screen') dot(o); else o.want = 1; } r.at = lit.length ? 0.55 : 0.2; } };
      const off = (o) => { o.lit = 0; if (o.kind === 'screen') { o.dot = null; o.draw(); } else o.want = 0; }; r.hit = (o, h) => { if (!o.lit || !h.pts) return 0; const p = h.pts + Math.round(50 * o.lit / o.life / 5) * 5; off(o); r.at = Math.min(r.at, 0.18); return p; }; pool.forEach((o) => { o.lit = 0; });
    } else if (k === 'horde') {
      const pool = kinds('card'); r.said = 0; pool.forEach((o) => { o.stay = 0; });
      r.tick = (dt) => { const p = 1 - r.time / 45; for (const o of pool) if (o.stay > 0 && (o.stay -= dt) <= 0) o.want = 0; r.at -= dt; if (r.at <= 0) { const free = pool.filter((o) => !o.want && o.up < 0.02), far = p < 0.25 ? 1000 : 9999, o = pick(free.filter((q) => q.x < far)); if (o) { const q = rnd(), name = q < 0.2 ? pick(PEOPLE) : q < 0.27 ? 'dean' : pick(ZEDS), busy = pool.filter((a) => a.rail === o.rail && a !== o && a.want); let z = (rnd() - 0.5) * 400; if (busy.length && Math.abs(z - busy[0].z) < 100) z = busy[0].z > 0 ? busy[0].z - 170 : busy[0].z + 170; const v = rnd() < 0.3 + p * 0.4 || name === 'dean' ? (rnd() < 0.5 ? -1 : 1) * (50 + p * 70 + (name === 'blur' ? 70 : 0) + (name === 'dean' ? 60 : 0)) : 0; card(o, name, z, v); o.stay = lerp(3.4, 2.2, p) + (o.x > 1000 ? 0.5 : 0); } r.at = lerp(1.05, 0.55, p); } };
      r.hit = (o, h) => { if (o.kind !== 'card' || !o.want) return 0; o.want = 0; o.stay = 0; if (h.zone === 'human') { say(pick(['That one was a human. They signed a waiver.', 'Friendly foam! Say sorry to the plywood.', 'The sign says HUMAN. In green. In capitals.'])); return h.pts; } if (h.zone === 'head') hint1('head', 'No headshots. Greg, this means you.'); return Math.round(h.pts * (1 + (o.x - 500) / 1600) * (o.who === 'dean' ? 2 : 1) / 5) * 5; };
    } else if (k === 'chrono') {
      const t = kinds('bull')[1]; t.want = 1; r.t = t; r.left = s.st.rof > 5 ? 10 : 5; r.per = r.left; r.rest = 0; r.hit = () => 0; r.tick = (dt) => { if (r.left <= 0) { r.rest += dt; if (r.rest > 0.8) r.over = 1; } }; say(r.per + ' shots, any way you like');
    } else {
      const bulls = kinds('bull'), F = [1, 1.2, 1.5, 1.9, 2.4], per = s.st.rof > 5 ? 10 : 2, div = per / 2; r.i = -1; r.per = per; r.rest = 0; r.at = 0.1;
      const nextB = () => { if (r.t) r.t.want = 0; if (++r.i >= bulls.length) { r.time = 0; r.over = 1; return; } r.t = bulls[r.i]; r.t.want = 1; r.left = per; r.rest = 0; say('Bullseye ' + (r.i + 1) + ' of 5: ' + (r.t.x / 100).toFixed(0) + ' metres'); };
      r.tick = (dt) => { if (!r.t) { nextB(); return; } if (r.left <= 0) { r.rest += dt; if (r.rest > 0.9 && !s.room.darts.some((d) => d.on === 1)) nextB(); } }; r.hit = (o, h) => (o === r.t ? Math.max(1, Math.round(h.pts * F[r.i] / div)) : 0);
    }
    s.run = r; if (k !== 'free') s.w = 0; label(); if (s.st.mag < (r.left || 0) && k === 'chrono') r.more = 1; board();
  }
  function board() {
    const s = S, r = s.run, C = COURSES[r.k], b = s.$('.sc b'), t = s.$('.sc span'), B = r.k === 'free' ? 'FREE FIRE' : r.k === 'chrono' ? (s.ch.n ? Math.round(s.ch.last) + ' FPS' : 'CHRONOGRAPH') : r.wait > 0 ? C.name.toUpperCase() : String(r.score), acc = r.shots ? Math.round(r.hits / r.shots * 100) + '%' : '-';
    const L = r.k === 'free' ? r.hits + ' of ' + r.shots + ' hit (' + acc + ')' : r.k === 'chrono' ? Math.max(0, r.left) + ' of ' + r.per + ' shots to go' : r.wait > 0 ? 'Ready' : (r.k === 'long' ? (Math.max(0, r.left) + (r.left === 1 ? ' dart' : ' darts') + ' for bullseye ' + (Math.max(0, r.i) + 1)) : Math.ceil(Math.max(0, r.time)) + ' s') + (mult(r) > 1 && r.k !== 'long' ? ' <i>x' + mult(r) + '</i>' : '') + (r.streak > 2 ? ' <i>' + r.streak + ' in a row</i>' : ''); if (r.b !== B) b.textContent = r.b = B; if (r.l !== L) t.innerHTML = r.l = L;
  }
  function runTick(dt) {
    const s = S, r = s.run; if (!r || r.done || !s.$('.pn').hidden) return;
    if (r.wait > 0) { r.wait -= dt; const n = Math.ceil(r.wait); if (n < r.beep && n > 0 && n <= 3) { r.beep = n; BlasterSfx.ui('beep'); say(String(n)); } if (r.wait <= 0) { BlasterSfx.ui('go'); say(r.k === 'horde' ? 'Here they come. Flat, but motivated.' : 'GO!'); } return; }
    if (r.t0) { r.time -= dt; if (r.time <= 3 && Math.ceil(r.time) < (r.tk || 4) && r.time > 0) { r.tk = Math.ceil(r.time); BlasterSfx.ui('beep'); } } r.tick(dt); if ((r.t0 && r.time <= 0) || r.over) finish();
  }
  function finish() {
    const s = S, r = s.run, C = COURSES[r.k]; r.done = 1; s.trig = s.rev = s.queue = 0; if (r.k === 'chrono') { note(s.ch.avg); all((o) => { if (o.kind === 'bull') o.want = 0; }); BlasterSfx.ui(s.ch.avg > CAP ? 'bad' : 'end'); panel('chrono'); return; } const old = data.best[r.k], best = r.score > 0 && (!old || r.score > old.s); if (best) { data.best[r.k] = { s: r.score, id: s.id }; save(data); }
    const m = C.medals.filter((x) => r.score >= x).length, acc = r.shots ? r.hits / r.shots : 0; BlasterSfx.ui(best ? 'best' : 'end'); s.last_ = { mode: r.k, id: s.id, score: r.score, best, hits: r.hits, shots: r.shots, accuracy: +acc.toFixed(3), streak: r.top, medal: m };
    all((o) => { if (o.kind === 'card' || o.kind === 'disc' || o.kind === 'bull') o.want = 0; }); panel('result', false, { m, best, old, acc, r, C }); if (s.o.onResult) { try { const t = s.o.onResult(s.last_), w = s.$('.pn .rw'); if (t && typeof t === 'string' && w) { const n = document.createElement('p'); n.textContent = t; n.style.cssText = 'color:#ffd166;margin:8px 0 0'; w.before(n); BlasterSfx.ui('streak'); } } catch (e) { console.warn(e); } }
  }

  // ---------------------------------------------------------------- panels
  function panel(k, first, a) {
    const s = S, pn = s.$('.pn'); s.trig = s.rev = s.queue = 0; s.panel = k; s.el.classList.remove('shoot'); if (!k) { pn.hidden = true; pn.innerHTML = ''; if (!s.touch) s.el.classList.add('shoot'); if (document.activeElement && s.el.contains(document.activeElement)) document.activeElement.blur(); return; }
    const med = (id) => { if (id === 'chrono') { const n = list().filter((b) => data.log[b.id]).length; return n + ' of ' + list().length + ' blasters measured'; } const b = data.best[id]; if (!b) return 'No score yet'; const m = COURSES[id].medals.filter((x) => b.s >= x).length; return 'Best ' + b.s + ['', ', bronze', ', silver', ', gold'][m] + ' (' + esc(ARMORY.get(b.id).name) + ')'; };
    let h = '';
    if (k === 'courses') h = '<h2>' + (first ? 'Firing range' : 'Pick a course') + '</h2><p>' + (first ? 'You brought the ' + esc(s.st.name) + '. ' : '') + (one() ? 'One dart: load it, prime it, fire.' : wheels() ? 'The wheels need a moment: rev it up, then fire.' : 'It has a spring: prime it, fire, prime it again.') + '</p><div class="ls ct">' + ORDER.map((id) => '<button type="button" data-c="' + id + '"><b>' + COURSES[id].name + '</b><span>' + COURSES[id].text + ' ' + COURSES[id].keys + '</span>' + (id === 'free' ? '' : '<em>' + med(id) + '</em>') + '</button>').join('') + '</div><div class="rw"><button class="b" type="button" data-a="guns">Change blaster</button><button class="b" type="button" data-a="auto" aria-pressed="' + data.auto + '">Prime for me: ' + (data.auto ? 'on' : 'off') + '</button>' + (canGyro() ? '<button class="b" type="button" data-a="gyro" aria-pressed="' + !!s.gyro + '">Gyro aiming: ' + (s.gyro ? 'on' : 'off') + '</button>' : '') + '<button class="b" type="button" data-a="log">Chronograph log</button><button class="b" type="button" data-a="exit">Armory</button></div>' + (s.touch ? '<div class="ky">Drag anywhere to aim. You can keep aiming with the thumb that holds <b>FIRE</b>.' + (canGyro() ? ' With <b>Gyro aiming</b> you turn the phone instead, and both work together.' : '') + '</div>' : '');
    else if (k === 'guns') h = '<h2>Pick a blaster</h2><p>Springers need priming before every shot. Flywheelers need to rev.</p><div class="ls">' + list().map((b) => '<button type="button" data-g="' + b.id + '"' + (b.id === s.id ? ' class="cur"' : '') + '><b>' + esc(b.name) + '</b><span>' + (b.kind === 'springer' ? PRIMES[b.prime] + ' to prime' : b.kind === 'flywheel' ? 'Flywheels' : 'Something else') + ', ' + b.mag + ' ' + RND[b.ammo][b.mag > 1 ? 1 : 0] + ', ' + (b.chrono ? '' : 'about ') + b.fps + ' fps</span></button>').join('') + '</div><div class="rw"><button class="b" type="button" data-a="back">Back</button></div>';
    else if (k === 'chrono') { const c = s.ch, st = s.st, bad = c.avg > CAP, a1 = Math.round(c.avg); h = '<h2>' + (bad ? 'Over the cap' : 'HvZ legal') + '</h2><p>' + (bad ? 'The referee has taken a step back. Fun at the range, not allowed at a game.' : c.avg > 105 ? 'Right under the cap, where everybody claims to be.' : c.avg > 80 ? 'Well inside the cap. The referee nods.' : 'As gentle as it came out of the box.') + '</p><div class="big">' + a1 + '<small' + (bad ? ' style="color:#ff9f8a"' : '') + '>feet a second on average, the cap is ' + CAP + '</small></div><div class="st"><div><b>' + Math.round(c.lo) + '</b>slowest</div><div><b>' + Math.round(c.hi) + '</b>fastest</div><div><b>' + Math.round(a1 * 0.3048) + '</b>metres a second</div><div><b>' + c.n + '</b>shots</div></div><p style="margin:10px 0 0">' + esc(st.name) + '. ' + spec(st) + '</p><div class="rw"><button class="b go" type="button" data-c="chrono">Again</button><button class="b" type="button" data-a="log">All blasters</button><button class="b" type="button" data-a="guns">Change blaster</button><button class="b" type="button" data-a="courses">Other course</button></div>'; }
    else if (k === 'log') h = '<h2>Chronograph log</h2><p>Every blaster here is set up for HvZ: 120 feet a second or less on average. Five shots put your own number in the list.</p><table class="lg"><tr><th>Blaster</th><th>set up</th><th>you got</th><th>from the box</th></tr>' + list().map((b) => { const l = data.log[b.id]; return '<tr' + (b.id === s.id ? ' class="cur"' : '') + '><td>' + esc(b.name) + (b.setup ? '<small>' + esc(b.setup) + '</small>' : '') + '</td><td>' + (b.chrono ? '' : '~') + b.fps + '</td><td class="' + (l ? (l.f > CAP ? 'no' : 'me') : '') + '">' + (l ? l.f + (l.p ? '*' : '') : '-') + '</td><td' + ((b.box || b.fps) > CAP ? ' class="no"' : '') + '>' + (b.box || b.fps) + '</td></tr>'; }).join('') + '</table><p style="margin:10px 0 0;font-size:15px">~ is our estimate, the others were measured by Out of Darts. * is with other parts on it.</p><div class="rw"><button class="b go" type="button" data-c="chrono">Measure the ' + esc(s.st.name) + '</button><button class="b" type="button" data-a="back">Back</button></div>';
    else { const R = RANKS[a.m], nx = a.C.medals[a.m]; h = '<h2>' + R[0] + '</h2><p>' + R[1] + '</p><div class="big">' + a.r.score + (a.best ? '<small>New best' + (a.old ? ', was ' + a.old.s : '') + '</small>' : a.old ? '<small style="color:#c3d2da">Best ' + a.old.s + '</small>' : '') + '</div><div class="st"><div><b>' + Math.round(a.acc * 100) + '%</b>accuracy</div><div><b>' + a.r.hits + '</b>hits</div><div><b>' + a.r.shots + '</b>shots</div><div><b>' + a.r.top + '</b>in a row</div></div><p style="margin:10px 0 0">' + COURSES[a.r.k].name + ' with the ' + esc(s.st.name) + '. ' + (nx ? ['Bronze', 'Silver', 'Gold'][a.m] + ' starts at ' + nx + '.' : 'There is nothing above gold. We checked.') + '</p><div class="rw"><button class="b go" type="button" data-c="' + a.r.k + '">Again</button><button class="b" type="button" data-a="courses">Other course</button><button class="b" type="button" data-a="guns">Change blaster</button><button class="b" type="button" data-a="exit">Armory</button></div>'; }
    pn.innerHTML = '<div class="bx">' + h + '</div>'; pn.hidden = false; const f = pn.querySelector('.cur, .go, [data-c]'); if (f) f.focus({ preventScroll: k !== 'guns' }); if (k === 'log') pn.firstChild.scrollTop = 0; s.opened = performance.now();
  }
  // where its speed comes from, in one or two sentences
  const spec = (st) => (st.setup ? 'Set up for HvZ: ' + esc(st.setup) + '. ' : '') + (st.box ? 'Straight out of the box it does ' + st.box + (st.box > CAP ? ', which no game allows.' : '.') : 'That is how it comes out of the box.');
  function tapPanel(e) {
    const b = e.target.closest('button'); if (!b || !S) return; BlasterSfx.wake(); BlasterSfx.ui('click'); const d = b.dataset; if (d.c) { panel(null); course(d.c); if (d.c === 'free') say(one() ? 'Range is hot. Load it, then prime it!' : wheels() ? 'Range is hot. Rev it up!' : 'Range is hot. Prime it!'); }
    else if (d.g) { const k = S.run.k; equip(d.g); if (S.run.done || k !== 'free') { course('free'); panel('courses'); } else panel(null); } else if (d.a === 'guns') panel('guns'); else if (d.a === 'log') panel('log'); else if (d.a === 'gyro') gyro(!S.gyro, b); else if (d.a === 'courses') panel('courses'); else if (d.a === 'back') panel('courses'); else if (d.a === 'exit') close(); else if (d.a === 'auto') { data.auto = !data.auto; save(data); b.textContent = 'Prime for me: ' + (data.auto ? 'on' : 'off'); b.setAttribute('aria-pressed', data.auto); }
    if (data.gyro && S && canGyro() && !S.gyro && !S.gTry && d.a !== 'gyro') { S.gTry = 1; gyro(true, 0); }      // it was on last time: the first tap may ask the phone again
  }

  // ---------------------------------------------------------------- aiming with the phone itself
  // The browser tells how the phone lies in the room. Only the turn since the last message counts, so it works in any position, together with your thumb, and never needs a compass. Left and right is the turn around the upright, so it is the same however far the phone leans.
  const canGyro = () => S.touch && typeof DeviceOrientationEvent !== 'undefined' && !S.noGyro;
  const lay = (a, b, g) => { const r = Math.PI / 180, cz = Math.cos(a * r), sz = Math.sin(a * r), cx = Math.cos(b * r), sx = Math.sin(b * r), cy = Math.cos(g * r), sy = Math.sin(g * r); return [cz * cy - sz * sx * sy, -cx * sz, cy * sz * sx + cz * sy, cy * sz + cz * sx * sy, cz * cx, sz * sy - cz * cy * sx, -cx * sy, sx, cx * cy]; };
  function turned(e) {      // deviceorientation
    const s = S; if (!s || !s.gyro || e.alpha === null || e.beta === null || e.gamma === null) return; const n = lay(e.alpha, e.beta, e.gamma), p = s.gm; s.gm = n; s.gSeen = 1; if (!p || !live()) return;
    const at = (i, j) => p[i] * n[j] + p[3 + i] * n[3 + j] + p[6 + i] * n[6 + j], wx = (at(2, 1) - at(1, 2)) / 2, wy = (at(0, 2) - at(2, 0)) / 2, wz = (at(1, 0) - at(0, 1)) / 2; if (Math.abs(wx) + Math.abs(wy) + Math.abs(wz) > 0.6) return;      // a jump, not a hand
    const o = ((screen.orientation && screen.orientation.angle) || (typeof window.orientation === 'number' ? window.orientation : 0)) * Math.PI / 180, c = Math.cos(o), d = Math.sin(o), up = c * wx - d * wy, turn = p[6] * wx + p[7] * wy + p[8] * wz, left = Math.sign(turn) * Math.min(Math.abs(turn) * 1.5, Math.hypot(d * wx + c * wy, wz)), k = 1.25 * (s.near ? 0.8 : 1);
    s.cur.x = clamp(s.cur.x - left * k / (s.hv || 0.6), -1, 1); s.cur.y = clamp(s.cur.y + up * k / (s.vv || 0.4), -1, 1);
  }
  const centre = () => { const s = S; s.cur.x = 0.05; s.cur.y = 0.02; s.gm = null; };
  function gyroOff(t) { const s = S; if (!s) return; window.removeEventListener('deviceorientation', turned); s.gyro = 0; s.gm = null; const b = s.$('.gy'); b.textContent = 'Gyro'; b.classList.remove('on'); const q = s.$('[data-a="gyro"]'); if (q) { q.textContent = 'Gyro aiming: off'; q.setAttribute('aria-pressed', 'false'); } if (t) say(t); }
  async function gyro(on, tap) {      // from a tap: an iPhone asks for permission, and only then
    const s = S; if (!on) { data.gyro = false; save(data); return gyroOff(); } if (s.gyro) return;
    let w = null; const NONE = 'No motion from this phone here. Opened inside an app? Try the page in the browser.';
    try {      // askMotion: only a page that has to ask its own viewer first brings one; saying yes there may load the page again, so remember what was wanted
      w = window.askMotion ? window.askMotion() : null; if (w) { data.gyro = true; save(data); await w; } const D = DeviceOrientationEvent; if (typeof D.requestPermission === 'function' && (await D.requestPermission()) === 'denied') throw 0;
    } catch (e) { data.gyro = false; save(data); if (S === s) gyroOff(e === 'none' ? NONE : w && e && e.name === 'NotAllowedError' ? 'One more tap on Gyro, then the phone asks you.' : 'The phone said no to motion. Allow it for this page, then try again.'); return; }
    if (S !== s || s.gyro) return; s.gyro = 1; s.gSeen = 0; s.gm = null; data.gyro = true; save(data); window.addEventListener('deviceorientation', turned); centre();
    const b = s.$('.gy'); b.textContent = 'Centre'; b.classList.add('on'); const q = s.$('[data-a="gyro"]'); if (q) { q.textContent = 'Gyro aiming: on'; q.setAttribute('aria-pressed', 'true'); } if (tap !== 0) say('Turn the phone to aim. Centre puts the dot back in the middle.');
    setTimeout(() => { if (S === s && s.gyro && !s.gSeen) { data.gyro = false; save(data); gyroOff(NONE); } }, 1500);
  }

  // ---------------------------------------------------------------- hands on the controls
  function listen() {
    const s = S, el = s.el, $ = s.$, on = (t, k, f, o) => { t.addEventListener(k, f, o); s.off.push(() => t.removeEventListener(k, f, o)); }, stop = (e) => { e.preventDefault(); e.stopPropagation(); };
    const setTouch = (v) => { if (s.touch !== v) { s.touch = v; el.classList.toggle('touch', v); el.classList.toggle('shoot', !v && $('.pn').hidden); label(); } };
    const at = (e) => { s.cur.x = clamp(e.clientX / s.W * 2 - 1, -1, 1); s.cur.y = clamp(1 - e.clientY / s.H * 2, -1, 1); }, drags = {};
    const move = (e, d) => { const k = (s.zoom ? 0.55 : 1) * (s.near ? 0.55 : 1) * 2.7 / Math.min(s.W, s.H * 1.3); s.cur.x = clamp(s.cur.x + (e.clientX - d.x) * k * (s.W < s.H ? 0.8 : 1), -1, 1); s.cur.y = clamp(s.cur.y - (e.clientY - d.y) * k * 0.9, -1, 1); d.x = e.clientX; d.y = e.clientY; };
    // anything on the picture itself: aim, and with a mouse also fire
    const cv = $('.c3'); on(cv, 'pointerdown', (e) => { stop(e); BlasterSfx.wake(); if (e.pointerType === 'mouse') { setTouch(false); at(e); if (e.button === 0) press(); else if (e.button === 2) second(true); else if (e.button === 1) zoom(); } else { setTouch(true); drags[e.pointerId] = { x: e.clientX, y: e.clientY }; } try { cv.setPointerCapture(e.pointerId); } catch (err) { /* gone already */ } });
    on(cv, 'pointermove', (e) => { if (e.pointerType === 'mouse') { setTouch(false); at(e); if (e.buttons & 1) { if (!s.trig && s.wasUp) press(); } s.wasUp = !(e.buttons & 1); } else if (drags[e.pointerId]) move(e, drags[e.pointerId]); });
    const up = (e) => { if (e.pointerType === 'mouse') { if (e.type === 'pointercancel' || !(e.buttons & 1)) release(); if (e.type === 'pointercancel' || !(e.buttons & 2)) second(false); } delete drags[e.pointerId]; }; on(cv, 'pointerup', up); on(cv, 'pointercancel', up); on(cv, 'mousemove', (e) => { if (!(e.buttons & 2) && s.rev && !s.keys.rev && !s.pad) second(false); });
    on(el, 'contextmenu', stop); on(cv, 'wheel', (e) => { stop(e); if (s.t - (s.whl || 0) > 0.25) { s.whl = s.t; if (!wheels()) prime(); } }, { passive: false });
    const btn = (q, dn, upf) => { const b = $(q); let id = null; on(b, 'pointerdown', (e) => { stop(e); BlasterSfx.wake(); if (e.pointerType !== 'mouse') setTouch(true); id = e.pointerId; try { b.setPointerCapture(id); } catch (err) { /* gone already */ } b.classList.add('on'); drags[id] = { x: e.clientX, y: e.clientY }; dn(); }); on(b, 'pointermove', (e) => { if (q === '.fire' && drags[e.pointerId]) move(e, drags[e.pointerId]); }); const end = (e) => { if (e.pointerId !== id) return; id = null; delete drags[e.pointerId]; b.classList.remove('on'); if (upf) upf(); }; on(b, 'pointerup', end); on(b, 'pointercancel', end); on(b, 'lostpointercapture', end); };
    btn('.fire', press, release); btn('.two', () => second(true), () => second(false)); btn('.rl', () => live() && reload()); btn('.zm', () => live() && zoom()); btn('.md', () => live() && mode());
    on($('.gy'), 'click', () => { if (s.gyro) { centre(); BlasterSfx.ui('click'); } else gyro(true); }); s.off.push(() => window.removeEventListener('deviceorientation', turned)); on($('.bk'), 'click', close); on($('.co'), 'click', () => { if (S.run.k !== 'free') course('free'); panel(s.panel ? null : 'courses'); }); on($('.pv'), 'click', () => step(-1)); on($('.nx'), 'click', () => step(1)); on($('.nm'), 'click', () => { if (S.run.k !== 'free' && !S.run.done) course('free'); panel('guns'); }); on($('.pn'), 'click', tapPanel);
    // the page underneath must not hear the keys
    on(window, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, inP = !$('.pn').hidden; e.stopImmediatePropagation(); BlasterSfx.wake();
      if (k === 'Tab') { const f = [...(inP ? $('.pn') : el).querySelectorAll('button')].filter((b) => b.getClientRects().length), i = f.indexOf(document.activeElement); if (f.length) { e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } return; }
      if (inP) { if (k === 'Escape') { e.preventDefault(); if (s.panel === 'guns' || s.panel === 'log') panel('courses'); else { if (S.run.done) course('free'); panel(null); } } else if (/^Arrow/.test(k)) { e.preventDefault(); const f = [...$('.pn').querySelectorAll('button')], i = f.indexOf(document.activeElement); if (f.length) f[(i + (k === 'ArrowUp' || k === 'ArrowLeft' ? -1 : 1) + f.length) % f.length].focus(); } return; }
      const bt = document.activeElement && el.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON'; if (bt && (k === 'Enter' || k === ' ')) return;
      if (k === ' ') { e.preventDefault(); if (!e.repeat) { s.keys.rev = 1; second(true); } } else if (e.repeat) return; else if (k === 'r' || k === 'R') { if (live()) reload(); } else if (k === 'f' || k === 'F') { if (live()) mode(); } else if (k === 'z' || k === 'Z') zoom(); else if (k === 'Enter') { e.preventDefault(); s.keys.fire = 1; press(); } else if (k === 'ArrowLeft' || k === '[') step(-1); else if (k === 'ArrowRight' || k === ']') step(1); else if (k === 'c' || k === 'C' || k === 'Escape') { e.preventDefault(); if (S.run.k !== 'free') course('free'); panel('courses'); }
    }, true);
    on(window, 'keyup', (e) => { e.stopImmediatePropagation(); if (e.key === ' ') { s.keys.rev = 0; second(false); } if (e.key === 'Enter' && s.keys.fire) { s.keys.fire = 0; release(); } }, true);
    const calmDown = () => { if (S !== s) return; s.keys = {}; s.rev = 0; release(); s.queue = 0; }; on(window, 'blur', calmDown); on(document, 'visibilitychange', () => { if (document.hidden) { calmDown(); s.revOn = 0; s.w = 0; } }); on(window, 'resize', resize);
    on(cv, 'webglcontextlost', (e) => { e.preventDefault(); if (S === s) { const o = s.o, now = { id: s.id, attachments: s.att, cls: o.cls }; teardown(); if (o.onExit) o.onExit(now); } });
  }
  const zoom = () => { S.zoom = 1 - S.zoom; S.$('.zm').classList.toggle('on', !!S.zoom); };
  // controller: right stick (or left) aims, right trigger fires, left trigger revs or primes, X reloads, Y fire mode, B courses, bumpers change blaster
  function pads(dt) {
    const s = S; if (!navigator.getGamepads) return; let p = null; for (const q of navigator.getGamepads()) if (q && q.connected) { p = q; break; } if (!p) return; const b = (i) => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4)), was = s.pb || {}, now = {}, hit = (i) => (now[i] = b(i)) && !was[i]; let x = p.axes[2] || 0, y = p.axes[3] || 0; if (Math.hypot(x, y) < 0.16) { x = p.axes[0] || 0; y = p.axes[1] || 0; } const l = Math.hypot(x, y);
    const inP = !s.$('.pn').hidden, a = hit(0), B = hit(1), X = hit(2), Y = hit(3), LB = hit(4), RB = hit(5), LT = b(6), RT = b(7), nav = inP ? (b(12) || b(14) || y < -0.6 || x < -0.6 ? -1 : b(13) || b(15) || y > 0.6 || x > 0.6 ? 1 : 0) : 0;
    now[6] = LT; now[7] = RT; now.nav = nav; const fresh = !s.pb; s.pb = now; if (fresh) { now[11] = b(11); return; } if (inP) { const f = [...s.$('.pn').querySelectorAll('button')], i = f.indexOf(document.activeElement); if (nav && !was.nav && f.length) f[(i + nav + f.length) % f.length].focus({ focusVisible: true }); if (a && i >= 0) { f[i].click(); return; } if (B) { if (S.run.done) course('free'); panel(null); } return; }
    if (l > 0.16) { const k = Math.pow((l - 0.16) / 0.84, 1.7) * (s.zoom ? 0.8 : 1.5) * (s.near ? 0.5 : 1) * dt / l; s.cur.x = clamp(s.cur.x + x * k, -1, 1); s.cur.y = clamp(s.cur.y - y * k * 1.3, -1, 1); }
    if (RT && !was[7]) { BlasterSfx.wake(); press(); } if (!RT && was[7]) release(); if (LT && !was[6]) { s.pad = 1; second(true); } if (!LT && was[6]) { s.pad = 0; second(false); } if (X) reload(); if (Y) mode(); if (hit(11)) zoom(); if (LB) step(-1); if (RB) step(1); if (B) { if (S.run.k !== 'free') course('free'); panel('courses'); }
  }

  // ---------------------------------------------------------------- picture
  function resize() { const s = S; if (!s) return; s.W = s.el.clientWidth || innerWidth; s.H = s.el.clientHeight || innerHeight; s.R.setPixelRatio(s.q); s.R.setSize(s.W, s.H, false); const h = s.$('.hud'), k = Math.min(2, devicePixelRatio || 1); h.width = s.W * k; h.height = s.H * k; s.hk = k; s.cam.aspect = s.W / s.H; s.room.chrono.g.position.z = clamp(s.cam.aspect * 46 - 14, 12, 62); }
  function view(dt) {
    const s = S, c = s.cam, tall = s.W < s.H, sm = 1 - Math.exp(-dt * 12); s.z += (s.zoom - s.z) * sm; const zf = 1 + s.z * (0.45 + ((s.st.zoom || 1) - 1) * 0.55), base = tall ? 58 : clamp(50 - (c.aspect - 1.4) * 14, 38, 54); c.fov = 2 * Math.atan(Math.tan(base * Math.PI / 360) / zf) * 180 / Math.PI;
    s.kv += (-s.kick * 260 - s.kv * 22) * dt; s.kick += s.kv * dt * 6; if (Math.abs(s.kick) > 2) { s.kick = Math.sign(s.kick) * 2; s.kv = 0; }
    // the picture turns a little with the aim, so the whole lane is in reach and the reticle stays under your finger
    const hv = Math.atan(Math.tan(c.fov * Math.PI / 360) * c.aspect), vv = c.fov * Math.PI / 360, yMax = Math.max(0.05, 0.36 - hv * 0.35 + (hv < 0.36 ? 0.36 - hv : 0) * 0.65), pMax = Math.max(0.03, 0.30 - vv * 0.55), yaw = s.cur.x * yMax + (tall ? 0.02 : 0.015), pit = s.cur.y * pMax + (tall ? -0.055 : -0.045) * (1 - s.z * 0.5) - (s.pack ? 0.07 : 0) + (calm ? 0 : s.kick * 0.006);
    s.hv = hv + yMax; s.vv = vv + pMax;
    c.position.set((tall ? -205 : -158) + s.z * 60 - (s.pack ? 60 : 0), (tall ? 150 : 128) - s.z * 4 + (s.pack ? 10 : 0), (tall ? -18 : 8) + s.z * 4); c.up.set(0, 1, 0); c.lookAt(c.position.x + Math.cos(yaw) * Math.cos(pit) * 100, c.position.y + Math.sin(pit) * 100, c.position.z + Math.sin(yaw) * Math.cos(pit) * 100); c.updateProjectionMatrix(); c.updateMatrixWorld();
    // what is under the reticle: the nearest thing that can be hit, else the back net or the floor
    const r = s.ray; r.setFromCamera(s.v[4].set(s.cur.x, s.cur.y, 0), c); const o = r.ray.origin, d = r.ray.direction; let X = s.room.NET, near = null; if (d.x < 0.01) d.x = 0.01; if (d.y < -0.0001) X = Math.min(X, o.x + d.x * (o.y - 2) / -d.y); if (Math.abs(d.z) > 0.0001) X = Math.min(X, o.x + d.x * ((Math.sign(d.z) * s.room.HALF - o.z) / d.z)); X = Math.max(X, 150); s.near = 0;
    for (const q of s.room.targets) { if (q.x > X || q.up < 0.55) continue; const k = (q.x - o.x) / d.x, y = o.y + d.y * k, z = o.z + d.z * k; if (q.test(y, z)) { X = q.x; near = q; } else if (q.kind !== 'cans' && Math.hypot(y - q.y - (q.kind === 'card' ? 45 : 0), z - q.z) < 34) s.near = 1; } if (near) s.near = 1;
    const k = (X - o.x) / d.x; s.aim.p.set(X, o.y + d.y * k, o.z + d.z * k); s.aim.d = k;
  }
  function person(dt) {
    const s = S, a = s.me, v = s.v, g = s.gun; if (!g) return; const A = s.aim.p, st = s.st, long = st.len > 45, act = s.act, sm = 1 - Math.exp(-dt * 20), kb = Math.max(0, s.kick);
    const px = a.g.position.x, pz = a.g.position.z, yaw = Math.atan2(A.z - pz - 32, Math.max(200, A.x - px)); s.yaw += (yaw - s.yaw) * sm; const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw); a.g.rotation.y = -s.yaw;
    // the grip: in front of the right shoulder; both hands on it. Lower while you reload.
    const f = (long ? 25 : 27) - kb * 3.2 - (act && act.k !== 'prime' ? 4 : 0), side = long ? 34 : 31, h = 75 - (act && act.k !== 'prime' ? 9 : 0) + (long ? 0 : 3); s.hold.position.set(px + cy * f - sy * side, h, pz + sy * f + cy * side);
    const dx = A.x - s.hold.position.x, dy = A.y - h, dz = A.z - s.hold.position.z, gy = Math.atan2(dz, dx), gp = Math.atan2(dy, Math.hypot(dx, dz)); s.pit += (gp - s.pit) * sm; const busy = act && act.k !== 'prime' ? Math.sin(clamp(act.t / act.d, 0, 1) * Math.PI) : 0; s.hold.rotation.order = 'YZX'; s.hold.rotation.set(busy * 0.5, -gy, s.pit + kb * 0.05 * (1 + st.kick) + busy * 0.22); s.hold.updateMatrixWorld(true);
    a.look.copy(A); Cast.torso(a, 0.04 + st.kick * kb * -0.05, 0, long ? 0.18 : 0, 0.01); const U = Cast.U, put = (sd, p, back, down, px_, py_, pz_, el, wr, cu, ix) => { a.g.worldToLocal(p); const o = sd > 0 ? Cast.AL : Cast.AR; Cast.hand(a, sd, p.x / U - back, p.y / U - down, sd * p.z / U, px_, py_, pz_, el, wr, cu, ix); for (let i = o; i < o + 7; i++) { a.P[i] = a.T[i]; a.V[i] = 0; } };
    a.g.updateMatrixWorld(true); a.fixL = a.fixR = 1; g.updateMatrixWorld(true); const u = g.userData; put(1, v[5].set(0, -3, 0).applyMatrix4(g.matrixWorld), 0.07, -0.01, 0, 0, -1, 0.55, 0, 1.2, s.trig ? 1.1 : 0.5);
    const fo = v[6]; if (busy > 0.05) fo.copy(u.parts && u.parts.loaded ? v[7].copy(u.muzzle).applyMatrix4(g.matrixWorld) : u.parts && u.parts.mag ? v[7].set(0, 0, 0).setFromMatrixPosition(u.parts.mag.matrixWorld) : v[7].set(10, -10, 0).applyMatrix4(g.matrixWorld)); else fo.copy(u.fore || v[7].set(20, 0, 0)).applyMatrix4(g.matrixWorld); put(-1, fo, 0.05, 0.05, 0.2, 1, 0, 0.35, 0, 0.75, 0.75);
    Cast.pose(a, dt); feeding(dt);
  }
  function hud(dt) {
    if (S.hintT > 0 && S.$('.pn').hidden && (S.hintT -= dt) <= 0) S.$('.hint').innerHTML = '';
    const s = S, x = s.hud, k = s.hk, W = s.W, H = s.H, st = s.st; x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.lineJoin = 'round';
    for (const f of s.float) { f.a += dt; const p = s.v[8].copy(f.p).project(s.cam); if (p.z > 1) continue; const X = (p.x + 1) * W / 2, Y = (1 - p.y) * H / 2 - f.a * 46, q = clamp(2 - f.a * 1.8, 0, 1); x.globalAlpha = q; x.font = '400 ' + (f.big ? 30 : 23) + 'px Anton, Impact, sans-serif'; x.lineWidth = 5; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(f.t, X, Y); x.fillStyle = f.c; x.fillText(f.t, X, Y); } x.globalAlpha = 1; while (s.float.length && s.float[0].a > 1.15) s.float.shift();
    if (!s.$('.pn').hidden) return;
    const X = (s.cur.x + 1) * W / 2, Y = (1 - s.cur.y) * H / 2, r = clamp(Math.tan(st.spread * SP * (wheels() && s.w < 0.9 && s.revOn ? 1.5 : 1) * Math.PI / 180) / Math.tan(s.cam.fov * Math.PI / 360) * H / 2, 6, H * 0.2), ok = !s.act && s.ammo > 0 && (wheels() || s.primed), c = s.mark > 0 ? (s.markBad ? '#ff5a4a' : '#ffd166') : ok ? '#ffffff' : '#ffb49a';
    const L = (w, col) => { x.lineWidth = w; x.strokeStyle = col; x.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { x.moveTo(X + a * r, Y + b * r); x.lineTo(X + a * (r + 9), Y + b * (r + 9)); } x.stroke(); }; L(4, 'rgba(0,0,0,.6)'); L(2, c); x.fillStyle = 'rgba(0,0,0,.6)'; x.beginPath(); x.arc(X, Y, 3.4, 0, 7); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(X, Y, 2.1, 0, 7); x.fill();
    if (s.mark > 0) { s.mark -= dt; x.lineWidth = 3; x.strokeStyle = c; x.beginPath(); for (const a of [-1, 1]) for (const b of [-1, 1]) { x.moveTo(X + a * 7, Y + b * 7); x.lineTo(X + a * 15, Y + b * 15); } x.stroke(); }
    // round the reticle: the wheels coming up to speed, or how far the prime or the reload is
    const a = s.act, v = a ? clamp(a.t / a.d, 0, 1) : wheels() ? s.w : 0, R = r + 17; if (v > 0.01) { x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.arc(X, Y, R, 0, 7); x.stroke(); x.lineWidth = 4; x.strokeStyle = a ? '#7dcfff' : v > 0.9 ? '#35ff9a' : '#ffd166'; x.beginPath(); x.arc(X, Y, R, -Math.PI / 2, -Math.PI / 2 + v * 6.283); x.stroke(); }
    const w = a ? (a.k === 'reload' ? (one() ? 'LOADING' : 'RELOADING') : '') : !s.ammo ? (one() ? 'LOAD IT' : 'EMPTY') : !wheels() && !s.primed ? (PRIMES[st.prime] || 'Prime').toUpperCase() + ' IT' : ''; if (w) { x.font = '700 17px "Barlow Condensed", "Arial Narrow", sans-serif'; x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,.7)'; x.strokeText(w, X, Y + R + 22); x.fillStyle = '#ffd166'; x.fillText(w, X, Y + R + 22); }
  }
  function tick(dt) {
    const s = S; s.t += dt; pads(dt); if (!S) return; if (s.again > 0 && (s.again -= dt) <= 0 && !s.act) prime(); if (s.$('.pn').hidden || s.act || s.w > 0) gunTick(dt); runTick(dt); if (!S) return; s.room.step(dt); for (const c of s.room.cans) if (c.bang) { c.bang = 0; BlasterSfx.hit('can', 0.6); } dartsTick(dt); board();
  }
  function frame(now) {
    if (!S || !S.on) return; const s = S; s.raf = requestAnimationFrame(frame); const real = s.last ? (now - s.last) / 1000 : 0.016; s.last = now; const dt = clamp(real, 0.001, 0.05);
    try {
      view(dt); person(dt); tick(dt); if (S !== s) return; hud(dt); s.R.render(s.room.scene, s.cam);
      // too slow for this screen: fewer pixels first, then no shadows
      if (real < 0.4) { s.slow = lerp(s.slow || 0.016, real, 0.03); s.seen = (s.seen || 0) + 1; if (s.seen > 90 && s.slow > 0.026) { s.seen = 0; s.slow = 0.016; if (s.q > 1) { s.q = Math.max(1, s.q - 0.5); resize(); } else if (s.room.key.castShadow) s.room.key.castShadow = false; } }
      s.errs = 0;
    } catch (e) { if (!s.errs) console.error('Range:', e); if ((s.errs = (s.errs || 0) + 1) > 60 && S === s) close(); }
  }
  const api = { open, close, get isOpen() { return !!S || !!opening; }, get state() { return S; }, courses: COURSES, best: () => load().best,
    // for the tests: run without a picture
    _: { tick: (dt) => { view(dt); person(dt); tick(dt); }, course, panel, equip: (id, att) => equip(id, att), turned, gyro, sink, clock, press, release, second, reload, prime, zoom } };
  return api;
})();
window.Range = Range;

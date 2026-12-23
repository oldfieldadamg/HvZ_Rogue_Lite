// V25 checks: node tests/v25.js  (bugs from the big review; the whole game runs here on a pretend phone)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); };
const [SI, SN] = (process.env.SHARD || '0/1').split('/').map(Number); let partN = 0;
const safe = async (name, fn) => { if (partN++ % SN !== SI) return; try { await fn(); } catch (e) { check(name + ' (no exception)', false, e.stack.split('\n').slice(0, 4).join(' | ')); } };

// ---- the whole page without a browser: index.html's own script list, a canvas that draws nothing, and real input events
const FILES = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
const CODE = FILES.map((f) => new vm.Script(read(f), { filename: f }));
function app(w, h, o) {
  o = o || {}; const box = o.box || {}, on = {}, frames = [], errors = []; let clock = 1000;
  const grad = { addColorStop() {} };
  const context = (cv) => new Proxy({ canvas: cv, globalAlpha: 1, font: '10px x' }, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? (s) => ({ width: String(s).length * 0.55 * (parseFloat((/([\d.]+)px/.exec(t.font) || [0, 10])[1])) }) : /^create.*(Gradient|Pattern)$/.test(k) ? () => grad : /ImageData$/.test(k) ? (a, b, c, d) => ({ data: new Uint8ClampedArray(4 * Math.max(1, (c || a || 1) * (d || b || 1))), width: c || 1, height: d || 1 }) : k === 'fillText' ? (s, x, y) => { if (cv.id === 'c') A.texts.push([String(s), x, y, parseFloat((/([\d.]+)px/.exec(t.font) || [0, 10])[1])]); } : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
  const el = (id) => { const L = {}; const e = { id, style: { setProperty() {} }, value: '', width: w, height: h, clientWidth: w, clientHeight: h, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, addEventListener: (t, f) => { (L[t] = L[t] || []).push(f); }, removeEventListener() {}, setAttribute() {}, appendChild() {}, remove() {}, focus() { doc.activeElement = e; }, blur() { if (doc.activeElement === e) doc.activeElement = null; }, setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }), toDataURL: () => 'data:,', fire: (t, ev) => (L[t] || []).forEach((f) => f(Object.assign({ target: e, preventDefault() {} }, ev))) }; const cx = context(e); e.getContext = () => cx; return e; };
  const els = {}, doc = { title: '', hidden: false, visibilityState: 'visible', activeElement: null, documentElement: el('html'), body: el('body'), head: el('head'), getElementById: (id) => els[id] = els[id] || el(id), createElement: (t) => el(t), querySelector: () => null, querySelectorAll: () => [], addEventListener: (t, f) => { (on[t] = on[t] || []).push(f); } };
  const win = { console: Object.assign({}, console, { error: (...a) => errors.push(a.map((x) => x && x.message || x).join(' ')), warn() {}, log() {} }), document: doc, innerWidth: w, innerHeight: h, devicePixelRatio: 1, navigator: { onLine: true, userAgent: 'test', maxTouchPoints: 5 }, location: { hostname: 'localhost', search: o.search || '', href: 'http://localhost/', reload() {} }, performance: { now: () => clock },
    localStorage: { getItem: (k) => (k in box ? box[k] : null), setItem: (k, v) => { if (o.full) throw new Error('storage is full'); box[k] = String(v); }, removeItem: (k) => { delete box[k]; } }, URLSearchParams, URL, TextEncoder, crypto: globalThis.crypto, Uint8ClampedArray, setTimeout: (f, ms) => { const t = setTimeout(f, ms); t.unref(); return t; }, clearTimeout, setInterval: () => 0, clearInterval() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener: (t, f) => { (on[t] = on[t] || []).push(f); }, removeEventListener() {}, requestAnimationFrame: (f) => { frames.push(f); return 1; }, getComputedStyle: () => ({ getPropertyValue: () => '0' }), Image: function () { return el('img'); }, Audio: function () { return Object.assign(el('audio'), { play: () => Promise.resolve(), pause() {} }); }, fetch: o.fetch || (async () => { throw new Error('offline'); }) };
  win.window = win.self = win; vm.createContext(win);
  const run = (c) => vm.runInContext(c, win), A = { win, run, box, errors, els, texts: [] };
  vm.runInContext('var __seen;', win);
  const [first, ...rest] = CODE; first.runInContext(win); run("CONFIG.leaderboard.remoteUrl = ''; CONFIG.intros.on = 0;"); if (o.setup) o.setup(run); rest.forEach((s) => s.runInContext(win));
  A.frame = (n) => { for (let i = 0; i < (n || 1); i++) { clock += 16.7; A.texts.length = 0; const f = frames.splice(0); f.forEach((g) => g(clock)); if (!f.length) return false; } return true; };
  A.alive = () => frames.length > 0;
  const cv = doc.getElementById('c'), ptr = (type, id, x, y, m) => cv.fire(type, Object.assign({ type, pointerId: id, pointerType: 'touch', clientX: x, clientY: y, button: 0 }, m));
  A.down = (id, x, y, m) => ptr('pointerdown', id, x, y, m); A.move = (id, x, y, m) => ptr('pointermove', id, x, y, m); A.up = (id, x, y, m) => ptr('pointerup', id, x, y, m);
  A.key = (k) => { (on.keydown || []).forEach((f) => f({ key: k, target: doc.body, preventDefault() {} })); (on.keyup || []).forEach((f) => f({ key: k, target: doc.body, preventDefault() {} })); };
  A.btn = (id) => run('UI.buttons').find((b) => b.id.indexOf(id) === 0);
  A.tap = (id) => { const b = A.btn(id); if (!b) return false; const x = b.x + b.w / 2 + run('UI.ox'), y = b.y + b.h / 2 + run('UI.oy'); A.down(99, x, y); A.up(99, x, y); A.frame(2); return true; };
  A.act = (id) => { win.__hvz.act(id); A.frame(2); }; Object.defineProperty(A, 'g', { get: () => win.__hvz.game });
  A.play = () => { win.__hvz.startRun(); A.g.p.invuln = 1e9; A.frame(3); return A.g; };
  A.frame(2); if (A.btn('newsok')) A.act('newsok'); return A;
}
const cover = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

(async () => {
  await safe('pretend phone', () => { const a = app(812, 375); check('the whole game starts and plays without a browser', !!a.btn('story') && !!a.play() && a.frame(120) && a.g.t > 1.5 && !a.errors.length, a.errors[0]); });
  await safe('one bad frame', () => { const a = app(812, 375); a.play(); a.run('var dl = drawLabels, once = 0; drawLabels = function () { if (!once++) throw new Error("bad frame"); return dl.apply(this, arguments); }'); try { a.frame(1); } catch (e) { /* the browser would log it */ } const t = a.g.t; a.frame(30); check('one error in one frame does not freeze the game', a.alive() && a.g.t > t + 0.3, (a.g.t - t).toFixed(2) + ' s'); check('and the error is still reported', a.errors.length === 1); });
  await safe('lifted thumb', () => { const a = app(812, 375); a.play(); a.down(1, 150, 240); a.frame(2); a.run('debugLevelUp')(a.g); a.frame(20); const c = a.btn('pick') || a.run('UI.buttons')[0]; a.up(1, 150, 240); a.frame(3); check('lifting the steering thumb picks no card', a.g.mode === 'levelup', a.g.mode + ' ' + c.id); a.tap('pick0'); check('a real tap still picks one', a.g.mode === 'playing', a.g.mode); });
  await safe('held thumb', () => { const a = app(812, 375); a.play(); a.down(1, 150, 240); a.move(1, 190, 240); a.frame(2); const was = a.run('Input.move()').x; a.run('debugLevelUp')(a.g); a.frame(5); a.run('chooseUpgrade')(a.g, 0); a.frame(3); a.move(1, 195, 240); a.frame(1); check('a thumb that stays down keeps steering after a card', was > 0.5 && a.run('Input.move()').x > 0.5, a.run('Input.move()').x); a.up(1, 195, 240); a.frame(1); check('and stops when it is lifted', a.run('Input.move()').x === 0); });
  await safe('pause', () => { const a = app(812, 375); a.play(); a.g.p.items = ['decoy']; a.run('Input').isTouch = true; a.frame(2); const has = !!a.btn('item:0'); a.act('pause'); a.tap('item:0'); check('items cannot be used up while paused', has && a.g.p.items.length === 1 && a.win.__hvz.paused); });
  await safe('mouse', () => { const a = app(1280, 720), m = (b) => ({ pointerType: 'mouse', button: b }); a.play(); a.down(1, 600, 300, m(0)); a.up(1, 600, 300, m(2)); a.frame(1); check('no endless firing after pressing both mouse buttons', !a.run('Input.firing()')); a.run('Input').isTouch = true; a.down(1, 600, 300, m(0)); a.frame(1); check('using the mouse brings mouse aiming back', a.run('Input.isTouch') === false); });
  await safe('R at the end', () => { const a = app(812, 375), g = a.play(); a.run('endRun')(g, false, 'test'); a.frame(3); a.key('r'); a.frame(3); check('R does not skip the result screen', a.g === g && g.mode === 'end'); a.key('Enter'); a.frame(3); check('Enter does play again', a.g !== g); });
  await safe('PIN without storage', () => { const a = app(812, 375, { full: true, setup: (r) => 0 }); a.els.name.value = 'Talon 7'; a.run("Meta.use('Talon 7')"); a.run('Meta').pinState = 'new'; a.run('Meta').use = () => {}; a.act('story'); const pin = !!a.btn('pk:1'); a.act('pinback'); a.act('story'); check('NOT NOW is remembered even when the phone cannot store anything', pin && !a.btn('pk:1'), pin ? '' : 'no PIN screen'); });
  await safe('PIN button', () => { const a = app(812, 375); a.els.name.value = 'Adam27'; a.run("Meta.use('Adam27')"); a.run('Meta').pinState = 'new'; a.frame(2); const has = !!a.btn('pin'); a.els.name.value = 'Adam27 '; a.run("Meta.use('Adam27 ')"); a.frame(2); check('a space after the name does not hide the PIN button', has && !!a.btn('pin')); });
  await safe('end of a campaign', () => { for (const [w, h] of [[844, 390], [812, 375], [667, 375], [568, 320], [375, 667], [320, 568]]) {
    const a = app(w, h); a.act('story'); if (a.btn('seedgo')) a.act('seedgo'); a.run('Input').isTouch = true; a.g.mode = 'end'; a.g.result = { win: true, reason: 'x', humanSec: 900, score: 4321, saved: true, brains: { earned: 50, total: 900 }, story: { reached: 4, stageName: 'x', zdtmWins: 2, zdtmTags: 9, stages: 3, bosses: 3, brains: 20, zTags: 4, superSweep: { pct: 90, bonusPct: 9, pts: 300 } } }; a.frame(2);
    const B = a.run('UI.buttons').filter((b) => /^(again|board|title|saveseed)$/.test(b.id)), s = a.run('UI.s'); let hit = 0, off = 0;
    B.forEach((b, i) => { B.forEach((c, j) => { if (j > i && cover(b, c) > 9) hit++; }); if (b.y < 0 || b.y + b.h > h + 1 || b.x < 0 || b.x + b.w > w + 1) off++; });
    const words = a.texts.filter((t) => /^(SCORE|\+50|Saved to|Seed:|Time as|Super)/.test(t[0])).filter((t) => B.some((b) => t[1] > b.x && t[1] < b.x + b.w && t[2] > b.y - 5 * s && t[2] < b.y + b.h + 5 * s));
    const out = a.texts.filter((t) => /^(YOU SURV|Seed:|Saved to|SCORE)/.test(t[0])).filter((t) => t[2] < 6 || t[2] > h - 4 || t[1] - t[0].length * t[3] * 0.29 < 0);
    check('and no text leaves the screen ' + w + 'x' + h, !out.length, out.map((t) => t[0].slice(0, 12) + ' ' + Math.round(t[1]) + ',' + Math.round(t[2])).join('/'));
    check('campaign result fits ' + w + 'x' + h, B.length === 4 && !hit && !off && !words.length, 'buttons ' + B.length + ', overlaps ' + hit + ', off ' + off + ', covered: ' + words.map((t) => t[0].slice(0, 12)).join('/')); } });
  await safe('seed screen', () => { for (const [w, h] of [[812, 375], [568, 320], [375, 667]]) { const a = app(w, h, { search: '?seed=Z13-ABCDEFG' }); a.act('story'); const b = a.btn('seedback'), o = a.run('UI.buttons').filter((x) => x !== b && cover(x, b) > 9); check('event seed screen: BACK covers nothing ' + w + 'x' + h, !!b && !o.length, o.map((x) => x.id).join()); } });
  await safe('seed box', () => { const a = app(812, 375); a.act('story'); a.els.seed.value = 'SNOWDAY'; a.els.seed.fire('keydown', { key: 'Enter' }); a.frame(3); check('Enter in the seed box starts the run', !!a.g); });
  await safe('volume 0', () => { const a = app(812, 375); a.run('CONFIG').audio.volume = 0; a.run('Music').off = false; const row = () => a.run('Options').rows().find((r) => r[0] === 'music'); check('music at volume 0 shows OFF', row()[2] === 'OFF'); a.run('Options').act('music'); check('and one tap switches it on', row()[2] === 'ON' && a.run('CONFIG').audio.volume > 0); });
  await safe('ZTDM result', () => { const a = app(812, 375); a.win.__hvz.startZdtm(3); a.frame(2); a.g.mode = 'end'; a.g.result = { win: true, reason: 'x', humanSec: 100, score: 40, saved: true, zdtm: { wins: { red: 2, blue: 0 }, team: 'red', tags: 5 } }; a.frame(2); check('a separate ZTDM match does not claim to be on the campaign board', !a.texts.some((t) => /CAMPAIGN leaderboard/.test(t[0]))); });
  await safe('scores on this phone', () => {
    const a = app(812, 375), St = a.run('Store'), v = a.run('CONFIG').version, old = []; for (let i = 0; i < 30; i++) old.push({ name: 'P' + i, sec: 1500 + i, kind: 'run', v: 'V16', mode: 'upgrades' });
    St.save({ scores: old, best: { name: 'A', sec: 900, v: 'V16' } }); St.addScore({ name: 'Me', sec: 300, pts: 650, mode: 'upgrades' });
    check('a new score stays on this phone\'s list after an update', St.board('upgrades').entries.length === 1); check('and the best time starts afresh', !!St.getBest() && St.load().best.v === v);
    for (let i = 0; i < 80; i++) St.addScore({ name: 'Me', sec: 300 + i, pts: 650 + i, mode: 'upgrades' }); check('the list on the phone stays short', St.load().scores.length < 70, St.load().scores.length);
  });
  await safe('shared board', async () => {
    const db = {}, V = 'V' + /version: 'V(\d+)/.exec(read('config.js'))[1]; for (let i = 0; i < 650; i++) db['a' + String(i).padStart(4, 0)] = { name: 'O' + i, sec: 1000 + i, kind: 'run', v: 'V16' }; for (let i = 0; i < 5; i++) db['z' + i] = { name: 'N' + i, sec: 300 + i, pts: 600 + i, mode: 'upgrades', v: V };
    const a = app(812, 375, { fetch: async (u) => { const L = Object.entries(db); if (/%22sec%22/.test(u)) L.sort((x, y) => x[1].sec - y[1].sec); return { ok: true, status: 200, json: async () => Object.fromEntries(L.slice(-600)) }; } }); a.run('CONFIG').leaderboard.remoteUrl = 'http://nowhere.invalid'; await a.run('Store').fetchRemote();
    check('new Classic scores show on the shared board when it is long', a.run('Store').board('upgrades').entries.length === 5, a.run('Store').board('upgrades').entries.length);
  });
  await safe('stats page', async () => {
    const src = /<script>\s*'use strict';([^]*?)<\/script>/.exec(read('stats.html'))[1];
    const page = async (rows) => { const el = {}, c = { document: { getElementById: (id) => el[id] = el[id] || { value: '', innerHTML: '' } }, CONFIG: { leaderboard: { remoteUrl: 'http://x' }, upgrades: [], story: {}, version: 'V24' }, console, fetch: async () => ({ ok: true, status: 200, json: async () => rows }) }; vm.createContext(c); vm.runInContext(read('config.js').replace(/const CONFIG/, 'CONFIG'), c); vm.runInContext(src, c); await new Promise((r) => setTimeout(r, 30)); return el; };
    let e = await page({ a: { sec: 10, v: 'V9' }, b: { sec: 20, v: 'V16' }, c: { sec: 30, v: 'V22' } }); check('stats page opens on the newest version', e.ver.value === 'V22', e.ver.value);
    e = await page({ a: { sec: 10, v: 'V24', fps: '<img src=x>' } }); check('stats page shows no code from the database', !(e.out.innerHTML || '').includes('<img src=x'));
    e = await page({ a: { sec: 10, v: 'V24', picks: 5 } }); check('one odd record does not blank the stats page', !/Could not reach/.test(e.out.textContent || ''));
  });
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();

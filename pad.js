'use strict';
// V25: game controllers (Xbox, PlayStation, Switch Pro and others with the browser's "standard" layout).
// While playing the pad feeds Input, exactly like keys and touches. In menus it moves a highlight over the same buttons a finger would tap.
const Pad = {
  MAP: { A: 0, B: 1, X: 2, LB: 4, RB: 5, LT: 6, RT: 7, START: 9, L3: 10 },      // places, not letters: 0 = bottom, 1 = right, 2 = left
  STEPS: [['A', 'SPECIAL / SELECT'], ['B', 'THROW A SOCK / BACK'], ['X', 'RELOAD'], ['RT', 'SHOOT'], ['LT', 'SPRINT'], ['START', 'PAUSE']],
  name: '', now: [], step: -1, custom: false, plain: true,
  active: false,             // the pad was the last thing used: show its hints and the highlight
  x: 0, y: 0, ax: 0, ay: 0, fire: false, sprint: false, aiming: false,
  id: null, was: [], focus: null, place: '', lock: 0, rep: 0, dir: '',
  DEAD: 0.22,
  A: 0, B: 1, X: 2, LB: 4, RB: 5, LT: 6, RT: 7, START: 9, L3: 10, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15,
  BACK: ['resume', 'padback', 'sback', 'optback', 'pinback', 'seedback', 'se:back', 'homeback', 'bugback', 'newsok', 'title'],
  FIRST: ['resumerun', 'story', 'resume', 'introok', 'briefgo', 'clearok', 'pick0', 'zgo', 'again', 'newsok'],

  init() {
    window.addEventListener('pointerdown', () => { this.active = false; });
    window.addEventListener('keydown', () => { this.active = false; });
  },
  idle() { this.x = this.y = this.ax = this.ay = 0; this.fire = this.sprint = this.aiming = false; },
  stick(x, y) {                                   // dead zone in the middle, then smoothly up to 1
    x = +x || 0; y = +y || 0; const l = Math.hypot(x, y); if (l < this.DEAD) return [0, 0];
    const m = Math.min(1, (l - this.DEAD) / (0.95 - this.DEAD)); return [x / l * m, y / l * m];
  },
  held(p, i) { const b = p.buttons[i]; return !!b && (b.pressed || b.value > 0.4); },
  find() {
    let all; try { all = navigator.getGamepads ? Array.from(navigator.getGamepads()) : []; } catch (e) { all = []; }
    all = all.filter((p) => p && p.connected !== false && p.axes && p.axes.length >= 2 && p.buttons);
    const busy = (p) => p.buttons.some((b) => b.pressed) || Math.hypot(p.axes[0], p.axes[1]) > 0.5;
    return all.find((p) => p.index === this.id && busy(p)) || all.find(busy) || all.find((p) => p.index === this.id) || null;
  },

  // once per frame, before the game reads its input. o: { playing, place, act }
  tick(dt, o) {
    const p = this.find(); this.lock = Math.max(0, this.lock - dt);
    if (o.place !== this.place) { this.place = o.place; this.focus = null; this.lock = 0.4; }        // a card that just came up is not pressed by accident
    if (!p) { const lost = this.id !== null; this.id = null; this.was = []; this.idle(); if (lost && this.active && o.playing) Input.pressed.push('p'); if (lost) this.active = false; return; }
    if (p.index !== this.id || (p.id || '') !== this.name) { this.id = p.index; this.was = []; this.name = p.id || ''; this.plain = p.mapping === 'standard'; this.load(); }
    const now = p.buttons.map((b, i) => this.held(p, i)), hit = (i) => now[i] && !this.was[i];
    [this.x, this.y] = this.stick(p.axes[0], p.axes[1]); [this.ax, this.ay] = this.stick(p.axes[2], p.axes[3]);
    if (now.some((b, i) => b && !this.was[i]) || Math.hypot(this.x, this.y) > 0.4 || Math.hypot(this.ax, this.ay) > 0.4) this.active = true;
    this.now = now;
    this.fire = now[this.RT]; this.sprint = now[this.LT] || now[this.L3]; this.aiming = Math.hypot(this.ax, this.ay) > 0.25;
    if (o.playing) {
      if (hit(this.A) || hit(this.LB)) Input.pressed.push('e');
      if (hit(this.B) || hit(this.RB)) Input.pressed.push('q');
      if (hit(this.X)) Input.pressed.push('r');
      if (hit(this.START)) Input.pressed.push('p');
      [this.UP, this.RIGHT, this.DOWN, this.LEFT].forEach((b, i) => { if (hit(b)) Input.pressed.push('' + (i + 1)); });
    } else if (this.active && o.place === 'padhelp') this.help(now, hit, o.act);
    else if (this.active) this.menu(dt, now, hit, o.act);
    this.was = now;
  },

  load() {                                        // the player's own buttons for this controller, if they set any
    const m = (Store.load().pads || {})[this.name]; this.custom = !!m;
    Object.assign(this, this.MAP, m ? Object.assign({ LB: -1, RB: -1, L3: -1 }, m) : {});
  },
  save(m) { const d = Store.load(); d.pads = d.pads || {}; if (m) d.pads[this.name] = m; else delete d.pads[this.name]; Store.save(d); this.load(); },
  // the CONTROLLER screen: buttons only light up here, so they can be tried. START (or a tap on BACK) leaves.
  help(now, hit, act) {
    if (this.step >= 0) {
      const i = now.findIndex((b, k) => b && !this.was[k]); if (i < 0 || this.lock > 0 || Object.values(this.draft).includes(i)) return;
      this.draft[this.STEPS[this.step][0]] = i; if (++this.step >= this.STEPS.length) { this.step = -1; this.save(this.draft); this.lock = 0.4; }
    } else if (this.lock <= 0 && (hit(this.START) || (hit(8) && !this.custom))) act('padback');
  },
  act(id) {
    if (id === 'padset' && this.id !== null) { this.step = this.step >= 0 ? -1 : 0; this.draft = {}; this.lock = 0.3; }
    else if (id === 'padreset') { this.step = -1; this.save(null); }
  },
  // what is printed on the buttons differs per brand, so letters are only an extra when the brand is known
  letters() {
    const n = this.name.toLowerCase(), pick = (b, r, l) => ({ A: b, B: r, X: l });
    if (this.id === null || this.custom || !this.plain) return {};
    if (/057e|nintendo|switch|joy-?con/.test(n)) return Object.assign(pick('B', 'A', 'Y'), { LT: 'ZL', RT: 'ZR', START: '+' });
    if (/054c|playstation|dualshock|dualsense|sony/.test(n)) return Object.assign(pick('Cross', 'Circle', 'Square'), { LT: 'L2', RT: 'R2', START: 'Options' });
    if (/045e|xbox|xinput/.test(n)) return Object.assign(pick('A', 'B', 'X'), { LT: 'LT', RT: 'RT', START: 'Menu' });
    return {};
  },
  // four dots like the buttons on the pad, the one that is meant filled in
  glyph(ctx, key, x, y, r) {
    const at = { Y: [0, -1], B: [1, 0], A: [0, 1], X: [-1, 0] }, own = this.custom;
    for (const k in at) { const on = k === key && !own; ctx.beginPath(); ctx.arc(x + at[k][0] * r, y + at[k][1] * r, r * (on ? 0.62 : 0.42), 0, 6.3); ctx.fillStyle = on ? '#ffd166' : 'rgba(255,255,255,0.35)'; ctx.fill(); }
  },
  drawHelp(ctx) {
    backdrop(ctx); const s = UI.s, side = UI.w > UI.h * 1.2, L = this.letters(), n = (k) => !!this.now[this[k]] && this.id !== null, stick = (x, y) => Math.hypot(x, y) > 0;
    text(ctx, 'CONTROLLER', UI.w / 2, 26 * s, 28, CONFIG.theme.gold, 'center');
    fit(ctx, this.step >= 0 ? 'Press the button you want for:  ' + this.STEPS[this.step][1] : this.id === null ? 'Connect a controller and press any button on it.' : 'Try it: every button lights up here. Letters differ per brand, the places do not.', UI.w / 2, 50 * s, this.step >= 0 ? 17 : 12, this.step >= 0 ? '#4dd2ff' : '#cfe6ff', 'center', this.step >= 0, UI.w - 16);
    // the pad
    const w = Math.min(side ? UI.w * 0.46 : UI.w - 40, (side ? UI.h - 150 * s : UI.h * 0.32) * 1.55), u = w / 200, ox = side ? UI.w * 0.26 : UI.w / 2, oy = side ? UI.h * 0.5 : 62 * s + 70 * u, X = (v) => ox + v * u, Y = (v) => oy + v * u;
    const lit = (on) => { ctx.fillStyle = on ? '#4dd2ff' : '#50617a'; ctx.fill(); ctx.lineWidth = Math.max(1, 1.4 * u); ctx.strokeStyle = '#dfe9f5'; ctx.stroke(); }, dot = (x, y, r, on) => { ctx.beginPath(); ctx.arc(X(x), Y(y), r * u, 0, 6.3); lit(on); }, box = (x, y, bw, bh, r, on) => { rrect(ctx, X(x), Y(y), bw * u, bh * u, r * u); lit(on); };
    const c = !this.custom; box(-78, -58, 40, 13, 5, n('LT')); box(38, -58, 40, 13, 5, n('RT')); box(-80, -43, 44, 9, 4, n('LB')); box(36, -43, 44, 9, 4, n('RB'));
    ctx.beginPath(); ctx.moveTo(X(-62), Y(-34)); ctx.lineTo(X(62), Y(-34)); ctx.bezierCurveTo(X(98), Y(-34), X(104), Y(62), X(80), Y(62)); ctx.bezierCurveTo(X(62), Y(62), X(56), Y(34), X(36), Y(34)); ctx.lineTo(X(-36), Y(34)); ctx.bezierCurveTo(X(-56), Y(34), X(-62), Y(62), X(-80), Y(62)); ctx.bezierCurveTo(X(-104), Y(62), X(-98), Y(-34), X(-62), Y(-34)); ctx.closePath(); ctx.fillStyle = '#26344a'; ctx.fill(); ctx.lineWidth = 2 * u; ctx.strokeStyle = '#dfe9f5'; ctx.stroke();
    const sticks = (x, y, a, b, on) => { dot(x, y, 14, false); dot(x + a * 6, y + b * 6, 9, on); };
    sticks(-62, -10, this.x, this.y, stick(this.x, this.y) || n('L3')); sticks(28, 16, this.ax, this.ay, stick(this.ax, this.ay));
    for (const [x, y, b] of [[-28, 7, 12], [-28, 25, 13], [-37, 16, 14], [-19, 16, 15]]) box(x - 4.5, y - 4.5, 9, 9, 2, !!this.now[b]);
    const F = [['B', 14, 0, 1], ['A', 0, 14, 0], ['X', -14, 0, 2], ['', 0, -14, 3]]; for (const [k, x, y, i] of F) dot(62 + x, -10 + y, 7.5, !!this.now[c && k ? this[k] : i]);
    if (c) for (const [k, x, y] of F) if (k) text(ctx, k === 'A' ? '1' : k === 'B' ? '2' : '3', X(62 + x), Y(-10 + y) + 0.5, 9 * u / s, '#fff', 'center', true);
    box(8, -24, 12, 7, 3, n('START')); box(-20, -24, 12, 7, 3, !!this.now[8] && c);
    // what they do
    const T = (k, t) => (this.custom ? 'Your ' + t : t) + (L[k] ? '  (' + L[k] + ')' : ''), rows = [
      ['Left stick', 'Move', stick(this.x, this.y)], [T('LT', this.custom ? 'sprint button' : 'Left trigger'), 'Sprint', n('LT')], ['Right stick', 'Aim (or let it aim by itself)', stick(this.ax, this.ay)], [T('RT', this.custom ? 'shoot button' : 'Right trigger'), 'Shoot', n('RT')],
      [T('A', this.custom ? 'special button' : '1  Bottom button'), 'Special  /  select', n('A')], [T('B', this.custom ? 'sock button' : '2  Right button'), 'Throw a sock  /  back', n('B')], [T('X', this.custom ? 'reload button' : '3  Left button'), 'Reload  /  back to base', n('X')],
      ['D-pad', 'Items 1 to 4', [12, 13, 14, 15].some((i) => this.now[i])], [T('START', this.custom ? 'pause button' : 'Small right button'), 'Pause', n('START')]];
    const x0 = side ? UI.w * 0.52 : 14 * s, x1 = UI.w - 14 * s, top = side ? 68 * s : oy + 74 * u, bot = UI.h - 62 * s, rh = Math.min(30 * s, (bot - top) / rows.length);
    rows.forEach(([a, b, on], i) => { const y = top + i * rh, m = y + rh / 2; ctx.fillStyle = on ? 'rgba(77,210,255,0.45)' : 'rgba(255,255,255,0.08)'; rrect(ctx, x0, y + 1.5, x1 - x0, rh - 3, 6 * s); ctx.fill(); const h = (x1 - x0) / 2 - 10 * s; fit(ctx, a, x0 + 8 * s, m, 13, '#ffd166', 'left', true, h); fit(ctx, b, x0 + (x1 - x0) / 2, m, 13, '#fff', 'left', false, h); });
    const by = UI.h - 30 * s, bw = Math.min(170, (UI.w / s - 24) / 3 - 6), k = this.id === null ? 0 : 1; button(ctx, 'padback', this.id === null ? 'BACK' : 'BACK (pause)', UI.w / 2 - k * (bw + 8) * s, by, bw, 42, CONFIG.theme.red, 13);
    if (k) { button(ctx, 'padset', this.step >= 0 ? 'CANCEL' : 'SET MY OWN', UI.w / 2, by, bw, 42, '#33506b', 13); if (this.custom) button(ctx, 'padreset', 'STANDARD', UI.w / 2 + (bw + 8) * s, by, bw, 42, '#33506b', 13); }
  },

  // what can be pressed right now: no buttons hidden under a card, none of the ones that belong to the running game
  list() {
    const B = UI.prevButtons || [], out = [];
    B.forEach((b, i) => {
      if (b.id === 'none' || b.id === 'pause' || b.id === 'music' || b.id.indexOf('item:') === 0) return;
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      for (let k = B.length - 1; k > i; k--) if (cx >= B[k].x && cx <= B[k].x + B[k].w && cy >= B[k].y && cy <= B[k].y + B[k].h) return;
      out.push(b);
    });
    return out;
  },
  current(L) {
    const f = L.find((b) => b.id === this.focus); if (f) return f;
    for (const id of this.FIRST) { const b = L.find((q) => q.id === id); if (b) return b; }
    return L.find((b) => b.list) || L.find((b) => !/^(bug|news|pin|dev:toggle|title)$/.test(b.id)) || L[0] || null;
  },
  menu(dt, now, hit, act) {
    const L = this.list(), cur = this.current(L); this.focus = cur ? cur.id : null;
    let d = now[this.UP] ? 'u' : now[this.DOWN] ? 'd' : now[this.LEFT] ? 'l' : now[this.RIGHT] ? 'r' : '';
    if (!d && Math.hypot(this.x, this.y) > 0.5) d = Math.abs(this.x) > Math.abs(this.y) ? (this.x < 0 ? 'l' : 'r') : (this.y < 0 ? 'u' : 'd');
    if (Input.scrollMode && this.ay) Input.scrollDy += this.ay * 900 * dt;
    if (d !== this.dir) { this.dir = d; this.rep = 0.38; if (d) this.go(d, L, cur); } else if (d && (this.rep -= dt) <= 0) { this.rep = 0.13; this.go(d, L, cur); }

    if (hit(this.A) && cur && this.lock <= 0) { const el = document.activeElement; if (el && el.blur && /^(INPUT|TEXTAREA)$/.test(el.tagName || '')) el.blur(); act(cur.id); return; }
    if (hit(this.B) || (hit(this.START) && L.some((b) => b.id === 'resume'))) { const id = this.BACK.find((q) => L.some((b) => b.id === q)); if (id) act(id); }
  },
  go(d, L, cur) {
    if (!cur) { if (Input.scrollMode && (d === 'u' || d === 'd')) Input.scrollDy += d === 'u' ? -70 : 70; return; }
    const v = d === 'u' || d === 'd', sg = d === 'u' || d === 'l' ? -1 : 1, mid = (b) => [b.x + b.w / 2, b.y + b.h / 2], [cx, cy] = mid(cur);
    const best = (from) => {
      let b0 = null, s0 = Infinity;
      for (const b of from) {
        if (b === cur) continue;
        const [x, y] = mid(b), ahead = (v ? y - cy : x - cx) * sg; if (ahead < (v ? Math.min(cur.h, b.h) : Math.min(cur.w, b.w)) * 0.45) continue;
        const gap = v ? Math.max(0, Math.max(b.x, cur.x) - Math.min(b.x + b.w, cur.x + cur.w)) : Math.max(0, Math.max(b.y, cur.y) - Math.min(b.y + b.h, cur.y + cur.h));      // 0 = straight ahead
        const s = ahead + gap * 3 + (v ? Math.abs(x - cx) : Math.abs(y - cy)) * 0.3; if (s < s0) { s0 = s; b0 = b; }
      }
      return b0;
    };
    const n = (v && cur.list && best(L.filter((b) => b.list))) || best(L);
    if (n) this.focus = n.id;
    else if (v && Input.scrollMode) Input.scrollDy += sg * 70;                                          // text only (WHAT'S NEW)
    if (n && n.list && v) Input.scrollDy += mid(n)[1] - UI.h / 2;                                       // keep the chosen row in the middle of the list
  },
  draw(ctx) {
    if (!this.active || !this.focus) return;
    const b = UI.buttons.find((q) => q.id === this.focus); if (!b || b.w > UI.w * 0.95) return;
    const s = UI.s, g = 5 * s; ctx.save(); ctx.lineWidth = 7 * s; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; rrect(ctx, b.x - g, b.y - g, b.w + 2 * g, b.h + 2 * g, 14 * s); ctx.stroke();
    ctx.lineWidth = 3.5 * s; ctx.strokeStyle = '#4dd2ff'; ctx.stroke(); ctx.restore();
  },
  rumble(ms) {
    if (!this.active || this.id === null) return;
    ms = Math.min(400, Array.isArray(ms) ? ms.reduce((a, b) => a + b, 0) : +ms || 0);
    try { const a = navigator.getGamepads()[this.id].vibrationActuator, r = a && a.playEffect && a.playEffect('dual-rumble', { duration: ms, strongMagnitude: 0.5, weakMagnitude: 0.6 }); if (r && r.catch) r.catch(() => {}); } catch (e) { /* no rumble on this pad */ }
  },
};

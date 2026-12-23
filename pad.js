'use strict';
// V25: game controllers (Xbox, PlayStation, Switch Pro and others with the browser's "standard" layout).
// While playing the pad feeds Input, exactly like keys and touches. In menus it moves a highlight over the same buttons a finger would tap.
const Pad = {
  active: false,             // the pad was the last thing used: show its hints and the highlight
  x: 0, y: 0, ax: 0, ay: 0, fire: false, sprint: false, aiming: false,
  id: null, was: [], focus: null, place: '', lock: 0, rep: 0, dir: '',
  DEAD: 0.22,
  A: 0, B: 1, X: 2, LB: 4, RB: 5, LT: 6, RT: 7, START: 9, L3: 10, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15,
  BACK: ['resume', 'sback', 'optback', 'pinback', 'seedback', 'se:back', 'homeback', 'bugback', 'newsok', 'title'],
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
    if (p.index !== this.id) { this.id = p.index; this.was = []; }
    const now = p.buttons.map((b, i) => this.held(p, i)), hit = (i) => now[i] && !this.was[i];
    [this.x, this.y] = this.stick(p.axes[0], p.axes[1]); [this.ax, this.ay] = this.stick(p.axes[2], p.axes[3]);
    if (now.some((b, i) => b && !this.was[i]) || Math.hypot(this.x, this.y) > 0.4 || Math.hypot(this.ax, this.ay) > 0.4) this.active = true;
    this.fire = now[this.RT]; this.sprint = now[this.LT] || now[this.L3]; this.aiming = Math.hypot(this.ax, this.ay) > 0.25;
    if (o.playing) {
      if (hit(this.A) || hit(this.LB)) Input.pressed.push('e');
      if (hit(this.B) || hit(this.RB)) Input.pressed.push('q');
      if (hit(this.X)) Input.pressed.push('r');
      if (hit(this.START)) Input.pressed.push('p');
      [this.UP, this.RIGHT, this.DOWN, this.LEFT].forEach((b, i) => { if (hit(b)) Input.pressed.push('' + (i + 1)); });
    } else if (this.active) this.menu(dt, now, hit, o.act);
    this.was = now;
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

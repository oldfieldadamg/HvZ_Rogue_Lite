'use strict';
// Keyboard (WASD/arrows, Space = manual fire), mouse (click = manual fire at
// cursor) and touch (drag anywhere = virtual joystick, FIRE button = manual fire).
const Input = {
  keys: {},
  pressed: [],          // keys pressed since last frame (lowercase)
  taps: [],             // {x,y} screen taps/clicks since last frame
  mouse: { x: 0, y: 0, down: false, seen: false },
  joy: null,            // {id, ox, oy, x, y}
  fireId: null,         // touch pointer id holding the FIRE button
  captureMove: false,   // set by main: true only while actually playing
  fireBtn: { x: 0, y: 0, r: 0 }, // set by renderer
  specialBtn: { x: 0, y: 0, r: 0 }, // set by renderer
  sockBtn: { x: 0, y: 0, r: 0 },    // set by renderer
  baseBtn: { x: 0, y: 0, r: 0 },    // set by renderer (respawn at base, while turned)
  noJoyRects: [],       // set by renderer: touches here (pause button) never start the joystick
  down: {},             // active pointers {x,y,ly,moved}
  scrollMode: false,    // set by main on scrolling screens (settings)
  scrollDy: 0,
  isTouch: typeof matchMedia === 'function' && !!matchMedia('(pointer: coarse)').matches,      // V25: a phone sees the touch help from the start
  // V26: thumb distances from the centre (px): full speed, sprint starts, sprint stops. A wide band in between = run without sprinting.
  JOY_R: 50, SPRINT_ON: 100, SPRINT_OFF: 85, sprintHit: false,
  // Started close to a screen edge? Then reaching the edge counts as sprint. Returns { full, on, off } for where the thumb is heading.
  joyRange() {
    const j = this.joy, dx = j.x - j.ox, dy = j.y - j.oy, l = Math.hypot(dx, dy);
    let on = this.SPRINT_ON;
    if (l > 6) {
      const ux = dx / l, uy = dy / l, L = -UI.ox, T = -UI.oy;
      const ex = ux > 0.01 ? (UI.w - j.ox) / ux : ux < -0.01 ? (L - j.ox) / ux : Infinity, ey = uy > 0.01 ? (UI.h - j.oy) / uy : uy < -0.01 ? (T - j.oy) / uy : Infinity;
      on = clamp(Math.min(ex, ey) - 6, 24, this.SPRINT_ON);
    }
    return { full: Math.min(this.JOY_R, on * 0.75), on, off: on * this.SPRINT_OFF / this.SPRINT_ON };
  },

  init(canvas) {
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!this.keys[k]) this.pressed.push(k);
      this.keys[k] = true;
    });
    window.addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { this.keys = {}; this.mouse.down = false; this.joy = null; this.fireId = null; });

    canvas.style.touchAction = 'none';
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { if (this.scrollMode) { this.scrollDy += e.deltaY; e.preventDefault(); } }, { passive: false });
    canvas.addEventListener('pointerdown', (e) => {
      const x = (e.clientX - UI.ox), y = (e.clientY - UI.oy);
      this.down[e.pointerId] = { x, y, ly: y, moved: 0, play: this.captureMove };
      if (e.pointerType === 'mouse') {
        this.mouse.x = x; this.mouse.y = y; this.mouse.seen = true;
        this.isTouch = false; if (e.button === 0) this.mouse.down = true;
      } else {
        this.isTouch = true;
        if (!this.captureMove) { try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } return; }
        if (this.noJoyRects.some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)) return;
        const sb = this.specialBtn;
        if (sb.r && Math.hypot(x - sb.x, y - sb.y) <= sb.r * 1.25) { this.pressed.push('e'); return; }
        const kb = this.sockBtn;
        if (kb.r && Math.hypot(x - kb.x, y - kb.y) <= kb.r * 1.2) { this.pressed.push('q'); return; }
        const bb = this.baseBtn;
        if (bb.r && Math.hypot(x - bb.x, y - bb.y) <= bb.r * 1.2) { this.pressed.push('r'); return; }
        const fb = this.fireBtn;
        if (this.fireId === null && fb.r && Math.hypot(x - fb.x, y - fb.y) <= fb.r * 1.3) this.fireId = e.pointerId;
        else if (!this.joy) { this.joy = { id: e.pointerId, ox: x, oy: y, x, y }; this.down[e.pointerId].stick = true; }
      }
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    canvas.addEventListener('pointermove', (e) => {
      const d = this.down[e.pointerId];
      if (d) {
        d.moved = Math.max(d.moved, Math.hypot((e.clientX - UI.ox) - d.x, (e.clientY - UI.oy) - d.y));
        if (this.scrollMode) this.scrollDy -= (e.clientY - UI.oy) - d.ly;
        d.ly = (e.clientY - UI.oy);
      }
      if (e.pointerType === 'mouse') { this.mouse.x = (e.clientX - UI.ox); this.mouse.y = (e.clientY - UI.oy); this.mouse.seen = true; }
      else if (this.joy && this.joy.id === e.pointerId) { this.joy.x = (e.clientX - UI.ox); this.joy.y = (e.clientY - UI.oy); }
      else if (d && d.stick && !this.joy && this.captureMove) this.joy = { id: e.pointerId, ox: d.x, oy: d.y, x: e.clientX - UI.ox, y: e.clientY - UI.oy };   // still held after a card closed
    });
    const up = (e) => {
      const d = this.down[e.pointerId];
      if (d && e.type === 'pointerup' && d.moved < 12) this.taps.push({ x: (e.clientX - UI.ox), y: (e.clientY - UI.oy), play: d.play });  // a tap, not a drag
      delete this.down[e.pointerId];
      if (e.pointerType === 'mouse') { this.mouse.down = false; }
      else {
        if (this.joy && this.joy.id === e.pointerId) this.joy = null;
        if (this.fireId === e.pointerId) this.fireId = null;
      }
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
  },

  // Movement vector with length <= 1.
  move() {
    let x = 0, y = 0;
    const k = this.keys;
    if (k['a'] || k['arrowleft']) x -= 1;
    if (k['d'] || k['arrowright']) x += 1;
    if (k['w'] || k['arrowup']) y -= 1;
    if (k['s'] || k['arrowdown']) y += 1;
    if (this.joy) {
      const dx = this.joy.x - this.joy.ox, dy = this.joy.y - this.joy.oy;
      const l = Math.hypot(dx, dy);
      if (l > 6) { const m = Math.min(1, l / this.joyRange().full); x += dx / l * m; y += dy / l * m; }
    }
    x += Pad.x; y += Pad.y;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  },

  // Manual fire requested? (Space, mouse button, or on-screen FIRE button.)
  firing() { return !!(this.keys[' '] || this.mouse.down || this.fireId !== null || Pad.fire); },

  // Sprint: hold Shift, or push the touch stick out to the dashed circle.
  sprinting() {
    if (this.keys['shift'] || Pad.sprint) return true;
    if (!this.joy) { this.joySprint = false; return false; }
    // with a gap between "start" and "stop" so a thumb resting near the ring doesn't flicker sprint on/off every frame
    const l = Math.hypot(this.joy.x - this.joy.ox, this.joy.y - this.joy.oy);
    const R = this.joyRange();
    if (l >= R.on) { if (!this.joySprint) this.sprintHit = true; this.joySprint = true; } else if (l < R.off) this.joySprint = false;
    return !!this.joySprint;
  },

  endFrame() { this.pressed.length = 0; this.taps.length = 0; },
};

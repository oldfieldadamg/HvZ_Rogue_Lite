'use strict';
// V24: the PIN screen. A name's online progress has a 4-digit PIN: chosen the first time (typed twice), asked once on
// every other device. Playing never waits for it: without a PIN, progress simply stays on this device. (Saving: meta.js)
const Pin = {
  digits: '', first: '', msg: '', busy: false, after: '', practice: false, fails: 0, waitTill: 0,
  said: {},
  asked(k) { return !!(this.said[k] || (Meta._all().pinAsked || {})[k]); },
  shouldAsk() { return (Meta.pinState === 'new' || Meta.pinState === 'locked') && !this.asked(Meta.key(Meta.name)); },
  open(after) { Object.assign(this, { digits: '', first: '', msg: '', busy: false, after: after || '', practice: false, done: false }); },
  skip() { if (!this.practice) this.said[Meta.key(Meta.name)] = 1; if (!this.practice && !Meta.nameless()) Meta._device((d) => { (d.pinAsked = d.pinAsked || {})[Meta.key(Meta.name)] = 1; }); this.after = ''; this.practice = false; this.digits = this.first = ''; },
  locked() { return Meta.pinState === 'locked' && !this.practice; },
  key(k) {
    if (this.busy || this.done) return;
    if (k === 'backspace' || k === 'del') { this.digits = this.digits.slice(0, -1); return; }
    if (Date.now() < this.waitTill) return;
    if (this.digits.length < 4) this.digits += k; this.msg = '';
    if (this.digits.length === 4) this.enter();
  },
  enter() {
    const pin = this.digits; this.digits = '';
    if (!this.locked()) {                                // a new PIN is typed twice
      if (!this.first) { this.first = pin; return; }
      if (this.first !== pin) { this.first = ''; this.msg = 'Those two were not the same. Choose a PIN again.'; return; }
    }
    if (this.practice) { this.done = true; this.msg = 'Practice only: nothing was saved.'; return; }
    this.busy = true; this.msg = 'One moment...';
    Meta.setPin(pin).then((r) => {
      this.busy = false; this.first = '';
      if (r === 'ok') { this.done = true; this.fails = 0; this.msg = 'Done! Your progress is saved online.'; return; }
      if (r === 'wrong' && ++this.fails % 5 === 0) { this.waitTill = Date.now() + 30000; this.msg = 'Wrong PIN. Try again in 30 seconds.'; return; }
      this.msg = { wrong: 'Wrong PIN. Try again, or go back and add numbers to your name.', taken: 'Somebody just set a PIN for this name. Enter it, or pick another name.', test: 'Test copy: a new PIN is not saved to the server.', old: 'Online saving with a PIN is not switched on yet.' }[r] || 'No connection. Your progress is safe on this device: try again later.';
    });
  },
  draw(ctx) {
    backdrop(ctx);
    const s = UI.s, wide = UI.w > UI.h * 1.25, L = wide ? UI.w * 0.28 : UI.w / 2, R = wide ? UI.w * 0.72 : UI.w / 2, lk = this.locked(), w = Math.min(wide ? UI.w * 0.46 : UI.w - 30, 380 * s);
    let y = wide ? Math.max(40 * s, UI.h / 2 - 130 * s) : 56 * s;
    text(ctx, lk ? 'ENTER PIN' : 'CHOOSE A PIN', L, y, 30, CONFIG.theme.gold, 'center'); y += 36 * s;
    text(ctx, (Meta.name || 'Your name').slice(0, 16), L, y, 18, '#fff', 'center'); y += 28 * s;
    const say = lk ? 'This name already has progress online. Is it yours? Enter its PIN. If not, go back and add numbers to your name.'
      : 'Four digits that keep this name yours. You only need them again on another device. Don\'t use your phone or bank PIN.';
    for (const ln of wrapLines(ctx, say, w, 13 * s)) { text(ctx, ln, L, y, 13, '#cfe6ff', 'center', false); y += 18 * s; }
    y += 20 * s;
    if (!this.done) for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(L + (i - 1.5) * 34 * s, y, 11 * s, 0, 6.283); ctx.fillStyle = i < this.digits.length ? CONFIG.theme.gold : 'rgba(255,255,255,0.12)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke(); }
    y += 28 * s; text(ctx, this.done ? '' : lk ? '' : this.first ? 'Once more, to be sure' : 'Choose 4 digits', L, y, 13, '#bfe9a6', 'center', false); y += 20 * s;
    for (const ln of wrapLines(ctx, this.msg, w, 13 * s)) { text(ctx, ln, L, y, 13, this.done ? '#7bf0a0' : '#ffd166', 'center', false); y += 17 * s; }
    const kh = 52 * s, kw = 84 * s, ky = wide ? UI.h / 2 - 130 * s : Math.max(y + 24 * s, UI.h * 0.45);
    if (!this.done) ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].forEach((k, i) => { if (k) button(ctx, 'pk:' + k, k === 'del' ? 'DELETE' : k, R + (i % 3 - 1) * kw, ky + (Math.floor(i / 3) + 0.5) * kh, 78, 46, k === 'del' ? '#555d68' : '#33506b', k === 'del' ? 12 : 22); });
    const by = wide && !this.done ? ky + 4 * kh + 26 * s : wide ? UI.h / 2 : Math.min(UI.h - 34 * s, ky + 4 * kh + 34 * s);
    button(ctx, 'pinback', this.done ? 'CONTINUE' : lk ? 'PLAY WITHOUT IT' : 'NOT NOW', R, by, 240, 42, this.done ? CONFIG.theme.green : CONFIG.theme.red, 15);
  },
};

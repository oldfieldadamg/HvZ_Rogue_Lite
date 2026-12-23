'use strict';
// V23: SAVE AND RESUME. Phones throw a web page out of memory whenever they like, and the run went with it.
// The whole run (g, plus the campaign around it) is written to this browser: when the game is put away, at every
// level-up, shop and stage card, and when you are turned. One save, on this device only; it is gone once the run ends.
// A run is plain data (no functions), so new fields in g are saved by themselves. Things that point into CONFIG or
// STAGES are stored as "where it is", so they are the real entries again afterwards.
const Resume = {
  KEY: 'hvz-run-v1', info: undefined, note: '', key: '',

  // ---- any object graph (shared objects, circles, Map, Set, typed arrays, Infinity) <-> text
  roots() { return { CONFIG, STAGES }; },
  pack(root) {
    const known = new Map(), at = new Map(), out = [];
    const mark = (o, p) => { if (!o || typeof o !== 'object' || known.has(o)) return; known.set(o, p); for (const k of Object.keys(o)) mark(o[k], p.concat(k)); };
    const R = this.roots(); for (const k in R) mark(R[k], [k]);
    const enc = (v) => {
      if (v === undefined) return [-1];
      if (typeof v === 'number' && !Number.isFinite(v)) return [v === Infinity ? -2 : v === -Infinity ? -3 : -4];
      if (typeof v === 'function') throw new Error('a run must not hold functions');
      if (v === null || typeof v !== 'object') return v;
      if (at.has(v)) return [at.get(v)];
      const i = out.length; at.set(v, i); out.push(0); todo.push(v); return [i];
    };
    const todo = []; enc(root);
    for (let n = 0; n < todo.length; n++) {                      // a list, not recursion: long chains are fine
      const o = todo[n]; let e;
      if (known.has(o)) e = { c: known.get(o) };
      else if (Array.isArray(o)) e = { a: Array.from(o, enc) };
      else if (ArrayBuffer.isView(o)) e = { t: Object.prototype.toString.call(o).slice(8, -1), d: Array.from(o, enc) };
      else { const T = Object.prototype.toString.call(o); e = T === '[object Map]' ? { m: [...o].map(([k, v]) => [enc(k), enc(v)]) } : T === '[object Set]' ? { s: [...o].map(enc) } : { o: Object.keys(o).map((k) => [k, enc(o[k])]) }; }
      out[n] = e;
    }
    return JSON.stringify(out);
  },
  unpack(text) {
    const src = JSON.parse(text), R = this.roots(), T = { Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array, Uint8ClampedArray };
    const made = src.map((e) => {
      if (e.c) { let o = R[e.c[0]]; for (const k of e.c.slice(1)) o = o[k]; if (!o || typeof o !== 'object') throw new Error('missing ' + e.c.join('.')); return o; }
      return e.a ? [] : e.t ? new T[e.t](e.d.length) : e.m ? new Map() : e.s ? new Set() : {};
    });
    const dec = (v) => (!Array.isArray(v) ? v : v[0] >= 0 ? made[v[0]] : [undefined, Infinity, -Infinity, NaN][-1 - v[0]]);
    src.forEach((e, i) => {
      const o = made[i];
      if (e.a) e.a.forEach((v) => o.push(dec(v)));
      else if (e.t) e.d.forEach((v, k) => { o[k] = dec(v); });
      else if (e.m) e.m.forEach(([k, v]) => o.set(dec(k), dec(v)));
      else if (e.s) e.s.forEach((v) => o.add(dec(v)));
      else if (e.o) e.o.forEach(([k, v]) => { o[k] = dec(v); });
    });
    return made[0];
  },

  // ---- the one saved run: a short header line (what the title screen shows), then the run
  over(g) { return !g || ['end', 'next', 'znext'].includes(g.mode); },
  label(g) { return (g.story ? 'STAGE ' + (g.storyIdx + 1) + ': ' : g.zdtm ? 'ZTDM: ' : 'CLASSIC: ') + String(g.stage.name || g.stage.id).toUpperCase() + ', ' + fmtTime(g.t); },
  save(g, kind, best, name) {
    if (this.over(g)) return false;
    const fields = g.fields; g.fields = new Map();                 // walking routes: most of the size, and worked out again in a moment
    try {
      const head = { v: CONFIG.version, label: this.label(g), name, kind, best, xmas: Theme.xmas, seed: { code: Seed.code, random: Seed.random, pick: Seed.pickChar } };
      localStorage.setItem(this.KEY, JSON.stringify(head) + '\n' + this.pack({ g, run: g.story || g.run.storyRun ? Run.s : null }));
      this.info = head; this.note = ''; return true;
    } catch (e) { return false; }                                  // storage full or blocked: the last good save stays
    finally { g.fields = fields; }
  },
  // Called every frame: saves at the quiet moments (a card or menu is up, or the game is paused) and when you are turned.
  watch(g, paused, save) {
    if (g.mode === 'end') { if (this.key !== 'end') { this.key = 'end'; this.clear(); } return; }
    const was = this.key, key = [g.mode, g.phase, paused].join(); if (key === was) return;
    this.key = key; if (g.mode !== 'playing' || paused || was.split(',')[1] !== String(g.phase)) save();
  },
  peek() {
    if (this.info !== undefined) return this.info;
    this.info = null;
    try {
      const t = localStorage.getItem(this.KEY), h = t && JSON.parse(t.slice(0, t.indexOf('\n')));
      if (h && h.v === CONFIG.version) this.info = h; else if (t) { this.clear(); this.note = 'Your saved run was from ' + ((h && h.v) || 'an older version') + ' and can\'t be continued in ' + CONFIG.version + '.'; }
    } catch (e) { this.clear(); }
    return this.info;
  },
  load() {
    const h = this.peek(); if (!h) return null;
    try {
      const t = localStorage.getItem(this.KEY); if (Theme.xmas !== h.xmas) Theme.set(h.xmas, false);
      const d = this.unpack(t.slice(t.indexOf('\n') + 1)); if (!d.g || !d.g.p) throw new Error('no run');
      Seed.set(h.seed.code); Seed.random = h.seed.random; Seed.pickChar = h.seed.pick; Run.s = d.run; this.key = '';
      return Object.assign({ g: d.g }, h);
    } catch (e) { this.clear(); this.note = 'The saved run could not be opened.'; return null; }
  },
  clear() { this.info = null; try { localStorage.removeItem(this.KEY); } catch (e) { /* storage blocked */ } },
};

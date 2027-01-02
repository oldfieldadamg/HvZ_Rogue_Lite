'use strict';
// Playing the crawl together. One phone (the host) runs all the rules; the others send what they press and draw what they are told.
//   host:  const h = CrawlNet.host(link, me)     each step: h.input(S, i) for a seat somebody else holds; each frame: h.frame(S, now)
//   guest: const g = CrawlNet.guest(link, me)    each step: g.press(input); each frame: g.frame(now) fills in g.S, which the view draws
// A link only has to do this: send(obj) replaces what the others see from you (the newest one counts, older ones may get lost),
// onmsg(from, obj), onleft(from), close(). A link may stay silent when the same thing is sent twice, so every message carries a
// pulse (p) that changes: that is how the others know you are still there, also while you only wait. And every message here stands on its own: nothing breaks when one goes missing.
const CrawlNet = (() => {
  const C = typeof Crawl !== 'undefined' ? Crawl : require('./rules.js');
  const V = 2, CAP = 3900, SEE = 1050, TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), IDS = Object.keys(C.CARDS), TYPE = Object.keys(C.ZOMBIE), GUNS = Object.keys(C.BLASTER), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), BK = Object.keys(C.BOSS), HOW = ['', 'slam', 'charge', 'lunge', 'check'], ACT = ['walk', 'wind', 'go', 'rest'], VS = ['wait', 'go', 'down'];
  const SEND = 50, GUEST = 50, IDLE = 250, GONE = 2500, PULSE = 400;      // ms: how often the host and a guest send (IDLE: in the lobby, or when nobody is in the run), and how long silence lasts before a bot steps in. The relay counts messages: see relay/README.md

  // ---- bytes, as text ----
  const b64 = { to: (a, n) => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(a[i]); return btoa(s); }, from: (t) => { const s = atob(t), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; } };
  const buf = new Uint8Array(8192);
  function W() { let n = 0; const o = { u8(v) { buf[n++] = clamp(Math.round(v), 0, 255); }, i8(v) { buf[n++] = clamp(Math.round(v), -127, 127) & 255; }, u16(v) { v = Math.round(v) & 65535; buf[n++] = v & 255; buf[n++] = v >> 8; }, i16(v) { o.u16(clamp(Math.round(v), -32767, 32767)); }, u32(v) { o.u16(v & 65535); o.u16(v >>> 16); }, pos(v) { o.u16(clamp(v, 0, 8190) * 8); }, ang(v) { o.u8(((v / TAU) % 1 + 1) % 1 * 256 % 255.5); }, ang2(v) { o.u16(((v / TAU) % 1 + 1) % 1 * 65535); }, sec(v) { o.u8(Math.ceil(clamp(v || 0, 0, 5.1) * 50)); }, get n() { return n; }, text: () => b64.to(buf, n) }; return o; }
  function R(t) { const a = b64.from(t); let n = 0; const o = { u8: () => { if (n >= a.length) throw new Error('short'); return a[n++]; }, i8: () => (o.u8() << 24) >> 24, u16: () => o.u8() | (o.u8() << 8), i16: () => (o.u16() << 16) >> 16, u32: () => (o.u16() | (o.u16() << 16)) >>> 0, pos: () => o.u16() / 8, ang: () => o.u8() / 256 * TAU, ang2: () => o.u16() / 65535 * TAU, sec: () => o.u8() / 50, get more() { return n < a.length; } }; return o; }

  // ---- what one player pressed, one record of 8 bytes a step ----
  function putInput(w, q) { w.i8(q.mx * 127); w.i8(q.my * 127); w.u8((q.fire ? 1 : 0) | (q.sprint ? 2 : 0) | (q.sock ? 4 : 0) | (q.reload ? 8 : 0) | (q.ax === null || q.ax === undefined ? 0 : 16)); w.u8(q.pick ? IDS.indexOf(q.pick) + 1 : 0); w.i16(q.ax || 0); w.i16(q.ay || 0); }
  function getInput(r) { const q = { mx: r.i8() / 127, my: r.i8() / 127 }, f = r.u8(), p = r.u8(), x = r.i16(), y = r.i16(); return Object.assign(q, { fire: !!(f & 1), sprint: !!(f & 2), sock: !!(f & 4), reload: !!(f & 8), ax: f & 16 ? x : null, ay: f & 16 ? y : null, pick: IDS[p - 1] || null }); }
  const same = (q) => { const w = W(); putInput(w, q); return getInput(R(w.text())); };      // what the host will read: the guest walks with exactly that

  // ---- the run, in two parts: what seldom changes (text) and where everything is (bytes) ----
  // a blaster somebody built, as a few letters; and which ones they have, for a swap during the run
  const gunTo = (g) => (g ? g.join('.') : 0), gunFrom = (t) => (typeof t === 'string' && t.length < 90 ? C.Gear.clean(t.split('.')) : null), hasTo = (l) => (l || []).reduce((v, id) => v + (GUNS.includes(id) ? 2 ** GUNS.indexOf(id) : 0), 0), hasFrom = (v) => (v > 0 ? GUNS.filter((_, i) => Math.floor(v / 2 ** i) % 2) : undefined);
  const r1 = (v) => Math.round(v * 10) / 10;
  function slow(S, toks) {
    const o = { seed: S.seed, leg: S.leg, cp: S.cp, k: toks, s: S.seats.map((s) => [s.cls, s.name, s.human ? 1 : 0, IDS.map((id) => C.have(s, id)).join(''), s.cards ? s.cards.map((c) => IDS.indexOf(c)) : 0, s.picks || 0, Math.round(s.bonus.dmg * 1000) / 1000, s.bonus.socks, gunTo(s.gun), s.swap || 0]) };
    if (S.camp) o.camp = { n: S.camp.n, area: S.camp.area, doors: S.camp.doors }; if (S.over) { o.over = S.over; o.st = S.seats.map((s) => [s.outs, s.saves, s.tags]); } return o;
  }
  function fast(S, acks, focus, room) {
    const w = W(), near = (e, d) => focus.some((f) => Math.abs(e.x - f.x) < d && Math.abs(e.y - f.y) < d), some = (l, max, put) => { l = l.slice(0, max); w.u8(l.length); for (const e of l) put(e); };
    w.u32(S.tick); w.u8(S.leg.n & 255); w.u8((S.phase === 'camp' ? 1 : 0) | (S.open ? 2 : 0)); w.u8(S.camp ? S.camp.at + 1 : 1); w.sec(S.camp ? S.camp.hold : 0); w.sec(S.gateT);
    // the hallways and the job: what has opened, what is shut, who has been where
    w.u8(S.halls.length); for (const h of S.halls) { w.u32(h.mask); w.u8(h.on ? 1 : 0); } w.u8(S.shut.reduce((v, k, i) => v | (k ? 1 << i : 0), 0)); w.u16(S.been); some(S.items, 3, (q) => { w.u16(q.id); w.pos(q.x); w.pos(q.y); w.u8(q.kind); });
    w.u8(S.hold ? (S.hold.on ? 2 : 1) : 0); if (S.hold) { w.u16(S.hold.t * 100); w.u8(S.hold.max); }
    { const v = S.vip; w.u8(v ? VS.indexOf(v.state) + 1 : 0); if (v) { w.u8((v.kind === 'moderator' ? 1 : 0) | (v.moving ? 2 : 0)); w.pos(v.x); w.pos(v.y); w.ang(v.face); w.u8(v.bands); w.u8(v.back * 200); } }
    S.seats.forEach((s, i) => { w.u32(acks[i] || 0); w.pos(s.x); w.pos(s.y); w.ang(s.face); w.ang(s.aim); w.u8((s.state === 'up' ? 1 : 0) | (s.tired ? 2 : 0) | (s.moving ? 4 : 0)); w.u8(s.bands); w.u8(s.ammo); w.sec(s.reloadT); w.u16(clamp(s.stam, 0, 600) * 100); w.u8(s.socks); w.sec(s.safe); w.sec(s.stunT); w.u8(s.kick * 200); w.u8(s.back * 200); w.i16(s.vx * 20); w.i16(s.vy * 20); });
    some(S.bosses, 3, (b) => { w.u16(b.id); w.u8(BK.indexOf(b.kind)); w.pos(b.x); w.pos(b.y); w.ang(b.face); w.u16(b.hp > 0 ? Math.max(1, b.hp / b.max * 60000) : 0); w.u8((b.awake ? 1 : 0) | (b.hidden ? 2 : 0) | (b.ward > 0 ? 4 : 0) | (b.flash > 0 ? 8 : 0)); w.u8(ACT.indexOf(b.act) * 8 + Math.max(0, HOW.indexOf(b.how))); w.sec(b.actT); w.sec(b.stun); w.sec(b.gone); w.i8(b.cx * 127); w.i8(b.cy * 127); w.u8(b.r); });
    some(S.points, 12, (p) => { w.u16(p.id); w.pos(p.x); w.pos(p.y); w.u16(Math.max(1, p.hp / p.max * 60000)); w.sec(p.hit); });
    some(S.gens, 8, (g) => { w.u16(g.id); w.pos(g.x); w.pos(g.y); w.u8(g.k * 250); w.u8((g.on ? 1 : 0) | (g.busy ? 2 : 0)); });
    some(S.loot, 8, (l) => { w.u16(l.id); w.pos(l.x); w.pos(l.y); w.u8(l.kind === 'sock' ? 1 : 0); });
    some(S.slams, 8, (q) => { w.u16(q.id); w.pos(q.x); w.pos(q.y); w.u8(q.r); w.sec(q.t); w.sec(q.max); });
    some(S.socks, 8, (q) => { w.u16(q.id); w.pos(q.x); w.pos(q.y); w.pos(q.tx); w.pos(q.ty); });
    some(S.balls.filter((b) => near(b, SEE)), 20, (b) => { w.u16(b.id); w.pos(b.x); w.pos(b.y); w.i16(b.vx * 10); w.i16(b.vy * 10); w.sec(b.life); w.u16(b.d); });
    some(S.shots.filter((b) => near(b, SEE)), Math.min(70, room), (b) => { w.u16(b.id); w.u8(b.i); w.pos(b.x); w.pos(b.y); w.ang2(Math.atan2(b.vy, b.vx)); w.u8(Math.hypot(b.vx, b.vy) / 5); });
    const d = (z) => (z.type === 'keeper' ? 0 : Math.min(...focus.map((f) => Math.hypot(z.x - f.x, z.y - f.y))));
    some(S.zombies.filter((z) => z.type === 'keeper' || near(z, SEE)).map((z) => [d(z), z]).sort((a, b) => a[0] - b[0]).map((a) => a[1]), Math.min(250, room), (z) => { w.u16(z.id); w.u8(TYPE.indexOf(z.type) | (z.look & 3) << 3 | (z.flash > 0 ? 32 : 0) | (z.spit < 3 ? 64 : 0) | (z.hold > 0.7 || (z.type === 'keeper' && !z.idle) ? 128 : 0)); w.pos(z.x); w.pos(z.y); w.ang(z.face); w.u8(z.hp > 0 ? Math.max(1, z.hp / z.max * 255) : 0); w.sec(z.stun); w.sec(z.wind); });
    return w.text();
  }
  function read(t) {
    const r = R(t), L = (f) => Array.from({ length: r.u8() }, f), o = { tick: r.u32(), leg: r.u8() }, f = r.u8(); o.camp = !!(f & 1); o.open = !!(f & 2); o.at = r.u8() - 1; o.hold = r.sec(); o.gateT = r.sec();
    o.halls = L(() => ({ mask: r.u32(), on: !!r.u8() })); { const k = r.u8(); o.shut = [0, 1, 2, 3].map((i) => k >> i & 1); } o.been = r.u16(); o.items = L(() => ({ id: r.u16(), x: r.pos(), y: r.pos(), kind: r.u8() })); { const k = r.u8(); o.job = k ? { on: k === 2, t: r.u16() / 100, max: r.u8() } : null; }
    { const k = r.u8(); if (k) { const b = r.u8(); o.vip = { id: 1, state: VS[k - 1] || 'wait', kind: b & 1 ? 'moderator' : 'freshman', moving: b & 2 ? 1 : 0, x: r.pos(), y: r.pos(), face: r.ang(), bands: r.u8(), back: r.u8() / 200, safe: 0 }; } else o.vip = null; }
    o.seats = Array.from({ length: 4 }, () => { const s = { ack: r.u32(), x: r.pos(), y: r.pos(), face: r.ang(), aim: r.ang() }, g = r.u8(); return Object.assign(s, { state: g & 1 ? 'up' : 'out', tired: !!(g & 2), moving: g & 4 ? 1 : 0, bands: r.u8(), ammo: r.u8(), reloadT: r.sec(), stam: r.u16() / 100, socks: r.u8(), safe: r.sec(), stunT: r.sec(), kick: r.u8() / 200, back: r.u8() / 200, vx: r.i16() / 20, vy: r.i16() / 20 }); });
    o.bosses = L(() => { const b = { id: r.u16(), kind: BK[r.u8()] || BK[0], x: r.pos(), y: r.pos(), face: r.ang(), hp: r.u16() / 60000, max: 1 }, g = r.u8(), a = r.u8(); return Object.assign(b, { awake: !!(g & 1), hidden: !!(g & 2), ward: g & 4 ? 1 : 0, flash: g & 8 ? 0.1 : 0, act: ACT[a >> 3] || 'walk', how: HOW[a & 7] || '', actT: r.sec(), stun: r.sec(), gone: r.sec(), cx: r.i8() / 127, cy: r.i8() / 127, r: r.u8() }); });
    o.points = L(() => ({ id: r.u16(), x: r.pos(), y: r.pos(), hp: r.u16() / 60000, max: 1, hit: r.sec() })); o.gens = L(() => { const g = { id: r.u16(), x: r.pos(), y: r.pos(), k: r.u8() / 250 }, f2 = r.u8(); g.on = !!(f2 & 1); g.busy = f2 & 2 ? 1 : 0; return g; });
    o.loot = L(() => ({ id: r.u16(), x: r.pos(), y: r.pos(), kind: r.u8() ? 'sock' : 'band' })); o.slams = L(() => ({ id: r.u16(), x: r.pos(), y: r.pos(), r: r.u8(), t: r.sec(), max: r.sec() || 1 })); o.socks = L(() => ({ id: r.u16(), x: r.pos(), y: r.pos(), tx: r.pos(), ty: r.pos() }));
    o.balls = L(() => ({ id: r.u16(), x: r.pos(), y: r.pos(), vx: r.i16() / 10, vy: r.i16() / 10, life: r.sec(), d: r.u16() })); o.shots = L(() => { const b = { id: r.u16(), i: r.u8() & 3, x: r.pos(), y: r.pos() }, a = r.ang2(), v = r.u8() * 5; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; return b; });
    o.zombies = L(() => { const id = r.u16(), k = r.u8(); const z = { id, type: TYPE[k & 7] || 'basic', look: k >> 3 & 3, flash: k & 32 ? 0.1 : 0, spit: k & 64 ? 1 : 9, hold: k & 128 ? 1 : 0, x: r.pos(), y: r.pos(), face: r.ang(), hp: r.u8() / 255, max: 1, stun: r.sec(), wind: r.sec() }; z.r = C.ZOMBIE[z.type].r; if (z.type === 'keeper') z.idle = !z.hold; return z; });
    return o;
  }
  const nameOf = (n) => (String(n || '').replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 10) || 'Player'), clsOf = (c) => (Object.prototype.hasOwnProperty.call(C.CLASSES, c) ? c : 'regular');
  const BORING = { dart: 1, hit: 1 };

  // ---------------------------------------------------------------- host ----
  function host(link, me) {
    const people = new Map();      // by their own token, so somebody whose page reloads gets their seat back
    let t0 = -1e9, recent = [], count = 0, H = { me, people, link, seat: 0, olds: [], replaced: false, started: false, onchange: null, note: null, bytes: 0 };
    const unique = (n, p) => { const used = (q) => q === me.name || [...people.values()].some((o) => o !== p && o.name === q); let k = 2, out = n; while (used(out)) out = n.slice(0, 8) + ' ' + k++; return out; };      // two of the same name: Sam and Sam 2
    const tell = (k, p) => { if (H.note) H.note(k, p); if (H.onchange) H.onchange(); };
    link.onmsg = (from, m) => {
      if (m && m.v === V && typeof m.h === 'string' && m.h !== me.tok && Array.isArray(m.o) && m.o.includes(me.tok)) { H.replaced = true; return; }      // you were away and somebody else runs it now
      if (!m || m.v !== V || typeof m.g !== 'string' || m.g.length > 40 || m.g === me.tok) return; let p = people.get(m.g); const now = H.now();
      if (!p) { if (people.size >= 3 && ![...people.values()].some((q) => q.away && people.delete(q.tok))) return; p = { tok: m.g, seat: -1, at: 0, top: 0, q: new Map(), last: null, starve: 0, away: false, press: {} }; people.set(m.g, p); p.from = from; p.name = unique(nameOf(m.n), p); p.cls = clsOf(m.c); p.gun = gunFrom(m.b); p.seen = now; tell('join', p); }
      const back = p.away; p.from = from; p.seen = now; p.away = false; const n = unique(nameOf(m.n), p), c = clsOf(m.c), b = gunFrom(m.b); p.has = hasFrom(m.w); if (n !== p.name || ((c !== p.cls || gunTo(b) !== gunTo(p.gun)) && !H.started)) { p.name = n; if (!H.started) { p.cls = c; p.gun = b; } if (H.onchange) H.onchange(); } if (back) tell('back', p);
      if (m.r !== p.run) { p.run = m.r; p.at = p.top = 0; p.q.clear(); }      // their page started counting again
      if (typeof m.i === 'string' && m.i.length < 2000) try { const r = R(m.i); let t = r.u32(); while (r.more) { const q = getInput(r); if (t > p.at) p.q.set(t, q); if (t > p.top) p.top = t; t++; } } catch (e) { /* half a message: the next one has it all again */ }
    };
    link.onleft = (from) => { for (const p of people.values()) if (p.from === from && !p.away) { p.away = true; tell('left', p); if (!H.started) { people.delete(p.tok); if (H.onchange) H.onchange(); } } };
    H.now = () => performance.now();
    H.seats = (bots) => { for (const p of people.values()) if (p.away) people.delete(p.tok); return crew(bots); };
    const crew = (bots) => [{ cls: me.cls, name: me.name, human: true, gun: me.gun, has: me.has }].concat([0, 1, 2].map((i) => { const p = [...people.values()][i]; return p ? { cls: p.cls, name: p.name, human: true, tok: p.tok, gun: p.gun, has: p.has } : bots[i]; }));
    H.begin = (S) => { H.started = true; H.seat = 0; recent = []; t0 = -1e9; let i = 1; for (const p of people.values()) { p.seat = i++; p.at = p.top; p.q.clear(); } };
    // the host is gone: this phone goes on with the same squad. Everybody keeps their seat, the old host's too if they come back
    H.takeOver = (S, seat, toks, olds) => { H.started = true; H.seat = seat; H.olds = olds; toks.forEach((tok, i) => { if (!tok || i === seat) return; const q = S.seats[i]; people.set(tok, { tok, seat: i, at: 0, top: 0, q: new Map(), last: null, starve: 0, away: olds.includes(tok), press: {}, from: '', name: q.name, cls: q.cls, seen: H.now() }); }); };
    H.lobby = () => { H.started = false; for (const p of people.values()) p.seat = -1; };
    const seatOf = (i) => { for (const p of people.values()) if (p.seat === i) return p; return null; };
    H.holds = (S, i) => { const p = seatOf(i); return !!(p && !p.away); };
    // the next thing seat i did; a bot's turn when nobody is there
    H.input = (S, i) => {
      const p = seatOf(i); if (!p || p.away) return C.bot(S, i);
      const wait = p.top - p.at; const grab = (t) => { const q = p.q.get(t); p.q.delete(t); if (!q) return; for (const k of ['sock', 'reload', 'pick']) if (q[k]) { p.press[k] = q[k]; if (k === 'sock') { p.press.ax = q.ax; p.press.ay = q.ay; } } p.last = q; };
      if (wait <= 0) { p.starve++; if (p.starve > 15 || !p.last) return C.IDLE; return Object.assign({}, p.last, { sock: false, reload: false, pick: null }); }      // late: keep walking the same way for a moment
      p.starve = 0; let n = wait > 14 ? wait - 3 : wait > 5 && S.tick % 8 === 0 ? 2 : 1; while (n--) grab(++p.at);      // too far behind: catch up, but no press gets lost
      const q = Object.assign({}, p.last || C.IDLE, { sock: false, reload: false, pick: null }, p.press); p.press = {}; return q;
    };
    H.frame = (S, now) => {
      if (S) for (const e of S.ev) if (e.k !== 'dart') recent.push({ t: S.tick, n: ++count, e });
      for (const p of people.values()) if (!p.away && now - p.seen > GONE) { p.away = true; if (!H.started) people.delete(p.tok); tell('left', p); }
      if (S) { S.seats.forEach((s, i) => { if (i !== H.seat) s.human = H.holds(S, i); }); for (const p of people.values()) if (p.seat < 0 && !p.away) { const i = S.seats.findIndex((s, j) => j !== H.seat && !seatOf(j)); if (i < 0) for (const q of people.values()) { if (q.away) { p.seat = q.seat; people.delete(q.tok); break; } } else p.seat = i; if (p.seat >= 0) { S.seats[p.seat].name = p.name; p.at = Math.max(0, p.top - 2); } } }
      if (now - t0 < (S && !S.over && people.size ? SEND : IDLE) - 4) return; t0 = now; const m = { v: V, h: me.tok, p: Math.floor(now / PULSE) }; if (H.olds.length) m.o = H.olds;
      if (!S) { m.lobby = { s: [[me.name, me.cls, me.tok, gunTo(me.gun)]].concat([...people.values()].map((p) => [p.name, p.cls, p.tok, gunTo(p.gun)])), b: me.bots ? me.bots() : [] }; link.send(m); return; }
      recent = recent.filter((r) => S.tick - r.t < 36); const acks = [0, 1, 2, 3].map((i) => { const p = seatOf(i); return p ? p.at : 0; }), focus = [];
      S.seats.forEach((s, i) => { if (i === H.seat || !seatOf(i)) return; focus.push(s); if (s.state !== 'up') { const o = S.seats.filter((q) => q.state === 'up').sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]; if (o) focus.push(o); } }); if (!focus.length) { if (!people.size) { m.run = 1; link.send(m); return; } focus.push(S.seats[H.seat]); }
      m.s = slow(S, [0, 1, 2, 3].map((i) => { if (i === H.seat) return me.tok; const p = seatOf(i); return p ? p.tok : 0; }));
      // words and sounds of the last half second, hits only the newest few
      let hits = 4; const ev = []; for (let i = recent.length - 1; i >= 0 && ev.length < 16; i--) { const { t, n, e } = recent[i]; if (BORING[e.k] && --hits < 0) continue; const o = { t, d: n, k: e.k }; for (const k in e) if ((k !== 'id' || typeof e.id === 'string') && !['k', 'name', 'tip', 'text'].includes(k)) o[k] = typeof e[k] === 'number' ? r1(e[k]) : e[k]; ev.push(o); } m.e = ev.reverse();
      for (let room = 250; ; room = Math.floor(Math.min(room, S.zombies.length) * 0.8)) { m.f = fast(S, acks, focus, room); H.bytes = JSON.stringify(m).length; if (H.bytes <= CAP || room < 8) break; }
      while (H.bytes > CAP && m.e.length) { m.e.shift(); H.bytes = JSON.stringify(m).length; }
      link.send(m);
    };
    H.close = () => link.close(); return H;
  }

  // --------------------------------------------------------------- guest ----
  const mixA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  function guest(link, me) {
    const G = { me, link, S: null, seat: -1, lobby: null, state: 'looking', lag: 0, quiet: 0, onchange: null, now: () => performance.now() }, run = Math.floor(Math.random() * 1e9);
    let hostTok = null, hostFrom = null, snaps = [], slowText = '', slowNow = null, tick = 1, out = [], sent = -1e9, heard = -1e9, rt = null, last = null, gaps = [], evTop = 0, made = new Map(), shown = new Set(), ackDone = 0, olds = [], doneTop = null; const alive = new Map();
    link.onmsg = (from, m) => {
      if (m && m.v === V && typeof m.g === 'string') { alive.set(m.g, G.now()); return; } if (!m || m.v !== V || typeof m.h !== 'string') return; const o = Array.isArray(m.o) ? m.o.filter((t) => typeof t === 'string').slice(0, 8) : [];
      if (hostTok && m.h !== hostTok) { if (!o.includes(hostTok)) return; snaps = []; rt = null; evTop = 0; slowText = ''; doneTop = null; G.S = null; if (G.note) G.note('host', null); } olds = o; hostTok = m.h; hostFrom = from; const now = G.now();
      if (m.lobby && Array.isArray(m.lobby.s)) { const was = G.state; G.lobby = { seats: m.lobby.s.slice(0, 4).map((s) => ({ name: nameOf(s[0]), cls: clsOf(s[1]), tok: s[2], gun: gunFrom(s[3]) })), bots: (m.lobby.b || []).slice(0, 3).map(clsOf) }; heard = now; if (was !== 'lobby') { G.state = 'lobby'; G.S = null; snaps = []; } if (G.onchange) G.onchange(); return; }
      heard = now; if (!m.f || !m.s) return; let sn; try { sn = read(m.f); const t = JSON.stringify(m.s); if (t !== slowText) { slowNow = check(m.s); slowText = t; } } catch (e) { return; }
      sn.slow = slowNow; sn.ev = Array.isArray(m.e) ? m.e : []; sn.got = now; const top = snaps[snaps.length - 1]; if (top && (sn.slow.seed !== top.slow.seed || sn.tick < top.tick - 300)) { snaps = []; rt = null; evTop = 0; G.S = null; } else if (top && sn.tick <= top.tick) return;
      const before = snaps[snaps.length - 1]; if (before) { gaps.push([now, (now - before.got) / 1000 * 60]); while (gaps.length && now - gaps[0][0] > 3000) gaps.shift(); } snaps.push(sn); if (snaps.length > 30) snaps.shift();
      const i = sn.slow.k.indexOf(me.tok); if (i < 0) { if (G.state !== 'full') { G.state = 'full'; if (G.onchange) G.onchange(); } return; } const fresh = G.state !== 'run' || G.seat !== i; G.seat = i; G.state = 'run';
      const a = sn.seats[i].ack, t1 = made.get(a); if (t1 && a > ackDone) G.lag = G.lag ? G.lag * 0.9 + (now - t1) * 0.1 : now - t1; for (const k of made.keys()) if (k <= a) made.delete(k); ackDone = Math.max(a, ackDone); out = out.filter((o) => o.t > a);
      if (fresh && G.onchange) G.onchange();
    };
    link.onleft = (from) => { if (from === hostFrom) heard = Math.min(heard, G.now() - 1500); };
    const twist = (t) => (typeof t === 'string' && own(C.TWISTS, t) ? t : ''), past = (l) => (Array.isArray(l) ? l.filter((t) => C.JOBS.includes(t)).slice(-3) : []), type = (t) => (typeof t === 'string' && own(C.TYPES, t) ? t : 'horde');
    function check(s) {      // nothing from outside goes in as it is
      if (!s.leg || !Object.prototype.hasOwnProperty.call(C.PLACES, s.leg.place) || !Object.prototype.hasOwnProperty.call(C.TYPES, s.leg.type)) throw new Error('leg');
      const leg = { n: s.leg.n | 0, place: s.leg.place, type: s.leg.type, reward: C.REWARDS[s.leg.reward] ? s.leg.reward : 'card', door: s.leg.door < 0 ? -1 : 1, twist: twist(s.leg.twist), past: past(s.leg.past) };
      return { seed: s.seed >>> 0, leg, cp: s.cp | 0, k: s.k.map((k) => k || ''), seats: s.s.slice(0, 4).map((q) => ({ cls: clsOf(q[0]), name: nameOf(q[1]), human: !!q[2], own: IDS.flatMap((id, i) => Array(Math.min(9, +String(q[3])[i] || 0)).fill(id)), cards: Array.isArray(q[4]) ? q[4].map((c) => IDS[c]).filter(Boolean) : null, picks: q[5] | 0, bonus: { dmg: +q[6] || 1, socks: q[7] | 0 }, gun: gunFrom(q[8]), swap: GUNS.includes(q[9]) ? q[9] : '' })),
        camp: s.camp ? { n: s.camp.n | 0, area: typeof s.camp.area === 'string' && own(C.AREAS, s.camp.area) ? s.camp.area : '', doors: s.camp.doors.slice(0, 2).map((d) => ({ door: d.door < 0 ? -1 : 1, place: own(C.PLACES, d.place) ? d.place : 'quad', type: type(d.type), twist: twist(d.twist), past: past(d.past), reward: C.REWARDS[d.reward] ? d.reward : 'card' })) } : null, over: s.over ? { cp: s.over.cp | 0, n: s.over.n | 0, t: +s.over.t || 0, place: '' } : null, st: s.st };
    }
    // one step of your own: walk at once, and remember it until the host has done it too
    G.press = (inp) => {
      const q = same(inp); tick++; out.push({ t: tick, q }); if (out.length > 60) out.shift(); made.set(tick, G.now()); if (made.size > 400) made.delete(made.keys().next().value);
      const S = G.S, s = S && S.seats[G.seat]; if (!s || S.over) return; const top = snaps[snaps.length - 1]; if (s.state === 'up' && top && top.slow.leg.n === S.leg.n && G.quiet < 1000) C.walk(S, C.map(S), s, q);
    };
    G.post = (now) => { if (now - sent < (G.state === 'run' && !(G.S && G.S.over) ? GUEST : IDLE) - 4) return; sent = now; const m = { v: V, g: me.tok, n: me.name, c: me.cls, b: gunTo(me.gun), w: hasTo(me.has), r: run, p: Math.floor(now / PULSE) }; if (out.length && G.state === 'run') { const w = W(), l = out.slice(-45); w.u32(l[0].t); for (const o of l) putInput(w, o.q); m.i = w.text(); } link.send(m); };
    function adopt(S, a) {
      const w = a.slow; if (!S || S.seed !== w.seed) { S = C.create({ seed: w.seed, seats: w.seats, leg: w.leg, cp: w.cp }); S.ev = []; }
      if (S.slowNow !== w) { S.slowNow = w; if (S.leg.n !== w.leg.n || S.leg.place !== w.leg.place) S.leg = w.leg; S.cp = w.cp; w.seats.forEach((q, i) => Object.assign(S.seats[i], { cls: q.cls, name: q.name, human: q.human, own: q.own, cards: q.cards, picks: q.picks, bonus: q.bonus, gun: q.gun, swap: q.swap })); if (w.over && !S.over) { (w.st || []).forEach((q, i) => Object.assign(S.seats[i], { outs: q[0] | 0, saves: q[1] | 0, tags: q[2] | 0 })); S.over = w.over; } } return S;
    }
    G.frame = (now) => {
      G.post(now); G.quiet = now - heard; if (G.state !== 'run' || !snaps.length) return; const top = snaps[snaps.length - 1];
      // the others are shown a little in the past, so that there are always two messages to move them between. The worse the line, the more
      const gap = gaps.reduce((m, g) => Math.max(m, g[1]), 3), back = clamp(gap + 1.5, 4, 24), want = top.tick + Math.min(12, (now - top.got) * 0.06) - back; G.behind = back;
      if (rt === null || Math.abs(want - rt) > 90) rt = want; else { const dt = Math.min(0.1, (now - last) / 1000) * 60; rt += dt * clamp(1 + (want - rt) * 0.04, 0.5, 1.6); rt = Math.min(rt, top.tick + 3); } last = now;
      let j = 0; while (j < snaps.length - 1 && snaps[j + 1].tick <= rt) j++; const a = snaps[j], n = snaps[j + 1], b = n && n.leg === a.leg && n.camp === a.camp ? n : a, k = b === a ? 0 : clamp((rt - a.tick) / (b.tick - a.tick), 0, 1), S = G.S = adopt(G.S, a); if (j > 1) snaps.splice(0, j - 1);
      S.tick = Math.max(0, Math.round(rt)); S.t = S.over ? S.over.t : rt / 60; S.phase = a.camp ? 'camp' : 'run'; S.open = a.open; S.gateT = a.gateT; S.camp = a.camp && a.slow.camp ? Object.assign({}, a.slow.camp, { at: a.at, hold: a.hold, t: 0 }) : null;
      const ids = (l) => { const m = new Map(); for (const e of l) m.set(e.id, e); return m; }, ease = (l, m) => { const q = ids(m); return l.map((e) => { const o = q.get(e.id); return o && o !== e ? Object.assign({}, e, { x: e.x + (o.x - e.x) * k, y: e.y + (o.y - e.y) * k, face: e.face === undefined ? undefined : mixA(e.face, o.face, k) }) : e; }); }, age = (rt - a.tick) / 60, run2 = (l) => l.map((e) => Object.assign({}, e, { x: e.x + e.vx * age, y: e.y + e.vy * age }));
      S.halls = a.halls; S.shut = a.shut; S.been = a.been; S.items = a.items; S.hold = a.job ? Object.assign({}, a.job, { t: a.job.t + (a.job.on ? age : 0) }) : null; S.vip = a.vip ? ease([a.vip], b.vip ? [b.vip] : [])[0] : null;
      S.zombies = ease(a.zombies, b.zombies); S.bosses = ease(a.bosses, b.bosses).map((e) => Object.assign({}, e, { actT: Math.max(0, e.actT - age) })); S.socks = ease(a.socks, b.socks); S.points = a.points; S.gens = a.gens; S.loot = a.loot; S.slams = a.slams.map((q) => Object.assign({}, q, { t: Math.max(0, q.t - age) })); S.balls = run2(a.balls);
      // darts fly straight: your own are shown where they are now, the others' with their blaster
      const on = Math.min(0.1, (now - top.got) / 1000), mine = top.leg === a.leg ? top.shots.filter((q) => q.i === G.seat).map((q) => Object.assign({}, q, { x: q.x + q.vx * on, y: q.y + q.vy * on })) : []; S.shots = run2(a.shots.filter((q) => q.i !== G.seat)).concat(mine);
      for (const q of S.shots) if (!shown.has(q.id)) { shown.add(q.id); S.ev.push({ k: 'dart', i: q.i, x: q.x, y: q.y }); } if (shown.size > 600) shown = new Set(S.shots.map((q) => q.id));
      S.seats.forEach((s, i) => {
        if (i === G.seat) return; const p = a.seats[i], q = b.seats[i]; Object.assign(s, p, { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, face: mixA(p.face, q.face, k), aim: mixA(p.aim, q.aim, k) }); });
      mySeat(S, top);
      for (const s2 of snaps.slice(0, j + 1)) for (const e of s2.ev) { if (!e || !(e.d > evTop) || typeof e.k !== 'string') continue; evTop = e.d; const o = Object.assign({}, e); if (o.k === 'boss' || o.k === 'bossout') { if (!Object.prototype.hasOwnProperty.call(C.BOSS, o.kind)) continue; o.tip = C.BOSS[o.kind].tip; } if (o.i !== undefined && !S.seats[o.i]) continue; S.ev.push(o); }
    };
    // your own seat: where the host says you were, plus every step since then. What is left of a difference fades away
    function mySeat(S, top) {
      const s = S.seats[G.seat]; if (top.leg !== (S.leg.n & 255) || top.slow.leg.n !== S.leg.n) return; if (doneTop === top) return; const jump = !doneTop || doneTop.leg !== top.leg || doneTop.camp !== top.camp || s.state !== top.seats[G.seat].state; doneTop = top; const x = s.x, y = s.y, p = top.seats[G.seat]; Object.assign(s, p); s.gx = s.x; s.gy = s.y;
      const q = top.slow.seats[G.seat]; s.cards = q.cards; s.picks = q.picks; s.own = q.own; s.bonus = q.bonus; s.gun = q.gun; s.swap = q.swap; const m = C.map(S); if (s.state === 'up') for (const o of out) if (o.t > p.ack) C.walk(S, m, s, o.q);
      const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy); G.err = d; if (!jump && d < 90) { const keep = d > 30 ? 0.75 : 0.85; s.x += dx * keep; s.y += dy * keep; }
    }
    // who goes on when the host stays away: the first of the squad whose phone still answers. Everybody works out the same one
    G.heir = () => { const now = G.now(), i = slowNow ? slowNow.k.findIndex((t) => t && t !== hostTok && (t === me.tok || now - (alive.get(t) || -1e9) < GONE)) : -1; return i < 0 ? null : { i, me: i === G.seat, name: G.S ? G.S.seats[i].name : '' }; };
    G.toks = () => slowNow.k; G.hostSeat = () => (slowNow ? slowNow.k.indexOf(hostTok) : 0); G.olds = () => olds.concat(hostTok).slice(-8);
    G.carry = () => { const S = G.S; return { seed: S.seed, leg: S.leg, cp: S.cp, seats: S.seats.map((s, i) => ({ cls: s.cls, name: s.name, human: i === G.seat, own: s.own, bonus: s.bonus, gun: s.gun, swap: s.swap, has: i === G.seat ? me.has : undefined })) }; };      // the host is gone for good: start this section again here
    G.close = () => link.close(); return G;
  }

  // ---------------------------------------------------------------- links ----
  // pages of one browser talking to each other, with the delay and losses of a phone line: only for trying things out
  function local(code, o) {
    o = Object.assign({ lag: 0, jitter: 0, loss: 0 }, o); const c = new BroadcastChannel('crawl-' + code), id = Math.random().toString(36).slice(2); let shut = false; const put = (t) => { if (!shut) c.postMessage([id, t]); }, L = { send(m) { if (Math.random() < o.loss) return; const d = o.lag + Math.random() * o.jitter, t = JSON.stringify(m); if (d) setTimeout(() => put(t), d); else put(t); }, close() { put(null); shut = true; c.close(); } };
    c.onmessage = (e) => { const [from, t] = e.data; if (t === null) { if (L.onleft) L.onleft(from); } else if (L.onmsg) L.onmsg(from, JSON.parse(t)); }; return Promise.resolve(L);
  }
  // the private test page on claude.ai: whoever has the page open can meet in a named room
  async function room(code) {
    const r = await window.claude.use('room'); if (!r) return null; const q = await r.join('late-' + code.toLowerCase()), seen = new Map(), L = { send(m) { q.presence({ m }).catch((e) => { L.error = e.code; }); }, close() { q.leave().catch(() => {}); } };
    q.onPeers(({ peers, left }) => { for (const p of peers) { if (p.sameTab) continue; const m = p.presence && p.presence.m; if (m && seen.get(p.peer) !== m) { seen.set(p.peer, m); if (L.onmsg) L.onmsg(p.peer, m); } } for (const p of left) { seen.delete(p.peer); if (L.onleft) L.onleft(p.peer); } }, (e) => { L.error = e.code; if (L.onleft) for (const k of seen.keys()) L.onleft(k); }); return L;
  }
  // the public game: our relay on Cloudflare (relay/). crawl/direct.js then lets the phones talk straight to each other; ?link=relay keeps everything on the relay. A lost connection comes back by itself, under the same id, so the others notice nothing but a pause
  function socket(c, base) {
    const id = (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).slice(0, 16), url = base.replace(/^http/, 'ws').replace(/\/$/, '') + '/r/' + c + '?id=' + id, WAIT = 8000;
    return new Promise((done) => {
      let ws = null, shut = false, tries = 0, timer = 0, stuck = 0, hid = 0, up = false; const L = { id, others: 0, lost: 0, send(m) { if (!up) return; if (ws.bufferedAmount > 9000) { const now = Date.now(); if (!stuck) stuck = now; else if (now - stuck > 3000) again(); return; } stuck = 0; ws.send(JSON.stringify(m)); }, close() { shut = true; clearTimeout(timer); document.removeEventListener('visibilitychange', seen); drop(); } };
      const drop = () => { up = false; if (!ws) return; ws.onopen = ws.onmessage = ws.onclose = null; try { ws.close(); } catch (e) { /* was not open yet */ } ws = null; };
      const again = () => { drop(); stuck = 0; clearTimeout(timer); if (!shut) go(); };      // an old line that leads nowhere: take a new one
      const seen = () => { if (document.hidden) hid = Date.now(); else if (hid && (!up || Date.now() - hid > 3000)) { tries = 0; again(); } };      // a phone that was locked often does not notice that its line is dead
      function go() {
        const w = ws = new WebSocket(url); w.onclose = () => { if (ws !== w) return; drop(); L.lost++; if (!shut && (L.met || tries < 1)) timer = setTimeout(go, Math.min(4000, 300 * 2 ** tries++)); else if (!L.met) { L.close(); done(null); } };
        w.onmessage = (e) => { const t = String(e.data); if (t[0] === '!') { up = true; tries = 0; if (!L.met) { L.met = true; L.others = +t.slice(1) || 0; done(L); } return; } const i = t.indexOf(' '); if (i < 0) { if (L.onleft) L.onleft(t); return; } let m; try { m = JSON.parse(t.slice(i + 1)); } catch (x) { return; } if (L.onmsg) L.onmsg(t.slice(0, i), m); };
      }
      document.addEventListener('visibilitychange', seen); setTimeout(() => { if (!L.met) { L.close(); done(null); } }, WAIT); go();
    });
  }
  const LETTERS = 'BCDFGHJKMNPQRTVWXY', code = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const query = new URLSearchParams(typeof location !== 'undefined' ? location.search : ''), here = typeof location !== 'undefined' && /^(localhost|127\.)/.test(location.hostname), trial = here ? query.get('net') : '';      // on this computer: ?net=local, or ?net=http://localhost:8787 for a relay of your own
  const relay = () => (/^http/.test(trial || '') ? trial : (typeof CONFIG !== 'undefined' && CONFIG.online && CONFIG.online.relay) || ''), claude = () => typeof window !== 'undefined' && !!(window.claude && window.claude.use);
  const open = async (c) => (trial === 'local' ? local(c, { lag: +query.get('lag') || 0, jitter: +query.get('jitter') || 0, loss: +query.get('loss') || 0 }) : claude() ? room(c) : relay() ? socket(c, relay()).then((L) => (typeof CrawlDirect === 'undefined' || query.get('link') === 'relay' ? L : CrawlDirect.wrap(L))) : null);
  const offered = () => trial === 'local' || claude() || !!relay();
  return { host, guest, open, offered, code, fast, slow, read, putInput, getInput, W, R, CAP, GONE };
})();
if (typeof module !== 'undefined') module.exports = CrawlNet;

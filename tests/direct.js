// Phones that find each other through the relay and then talk directly, without phones: a made-up relay and made-up direct lines.   node tests/direct.js
'use strict';
const D = require('../crawl/direct.js'); let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; console.log('FAIL ' + n + (x === undefined ? '' : '  ' + x)); } }, nap = () => new Promise((r) => setImmediate(r));
function world() {
  const T = { now: 0, relays: new Map(), box: new Map(), blocked: () => false, count: 0, seq: 0, mail: [] };
  const post = (ms, f) => T.mail.push([T.now + ms, f]);
  T.RTC = function (id) { return class {
    constructor() { this.key = id + '#' + ++T.seq; this.signalingState = 'stable'; this.connectionState = 'new'; this.iceGatheringState = 'complete'; T.box.set(this.key, this); }
    createDataChannel() { const pc = this; return this.dc = { readyState: 'connecting', bufferedAmount: 0, pc, send(t) { const q = this.far; if (q && !T.blocked(id, q.pc.owner)) post(20, () => { if (q.readyState === 'open' && q.onmessage) q.onmessage({ data: t }); }); } }; }
    async createOffer() { return { type: 'offer' }; } async createAnswer() { return { type: 'answer' }; } get owner() { return id; }
    async setLocalDescription(d) { this.localDescription = { type: d.type, sdp: this.key }; if (d.type === 'offer') this.signalingState = 'have-local-offer'; }
    async setRemoteDescription(d) { const far = T.box.get(d.sdp); if (!far) throw new Error('sdp'); this.far = far; if (d.type === 'answer') { this.signalingState = 'stable'; if (T.blocked(id, far.owner)) return; const a = this.dc, b = far.createDataChannel(); a.far = b; b.far = a; post(30, () => { if (far.shut || this.shut) return; a.readyState = b.readyState = 'open'; if (far.ondatachannel) far.ondatachannel({ channel: b }); if (a.onopen) a.onopen(); if (b.onopen) b.onopen(); }); } }
    close() { this.shut = true; const d = this.dc; if (d && d.far && d.readyState === 'open') { const f = d.far; d.readyState = f.readyState = 'closed'; post(50, () => { if (f.onclose) f.onclose(); }); } }
  }; };
  T.phone = (id, o) => { const R = { id, others: T.relays.size, lost: 0, send(m) { if (R.cut) return; T.count++; const t = JSON.stringify(m); for (const q of T.relays.values()) if (q !== R) post(50, () => { if (!q.cut && !q.shut) q.onmsg(id, JSON.parse(t)); }); }, close() { if (R.shut) return; R.shut = true; T.relays.delete(id); for (const q of T.relays.values()) post(50, () => q.onleft(id)); } }; T.relays.set(id, R);
    const L = D.wrap(R, { RTC: o && o.old ? null : T.RTC(id), now: () => T.now }), P = { id, L, R, got: [], left: [], host: !!(o && o.host), n: 0 }; L.onmsg = (f, m) => P.got.push([T.now, f, m]); L.onleft = (f) => P.left.push(f); return P; };
  T.go = async (ms, phones) => { for (const e = T.now + ms; T.now < e;) { T.now += 50; const due = T.mail.filter((m) => m[0] <= T.now); T.mail = T.mail.filter((m) => m[0] > T.now); for (const [, f] of due) f(); await nap(); for (const p of phones) if (!p.asleep) p.L.send(Object.assign({ n: ++p.n }, p.host ? { h: p.id } : { g: p.id })); await nap(); } };
  return T;
}
const from = (p, q, since) => p.got.filter((g) => g[1] === q.id && g[0] > since).length;
(async () => {
  { // four phones, every line possible
    const T = world(), h = T.phone('mmm', { host: true }), g = ['aaa', 'zzz', 'bbb'].map((i) => T.phone(i)), all = [h, ...g]; await T.go(3000, all); check('everybody is direct', all.every((p) => p.L.via() === 'direct' && p.L.peers.size === 3), all.map((p) => p.L.via() + p.L.peers.size).join());
    T.count = 0; const t = T.now; await T.go(10000, all); check('the relay rests', T.count <= 8, T.count); check('nothing is lost or doubled', g.every((p) => Math.abs(from(p, h, t) - 200) < 4 && Math.abs(from(h, p, t) - 200) < 4), g.map((p) => from(p, h, t)).join());
    // somebody new comes in although the relay is quiet
    const e = T.phone('ccc'); all.push(e); await T.go(3000, all); check('a latecomer is heard and direct', e.L.via() === 'direct' && from(e, h, t) > 20);
    // a page closes: everybody hears it once
    g[0].L.close(); all.splice(1, 1); await T.go(3000, all); check('a goodbye arrives once', h.left.join() === 'aaa' && g[1].left.join() === 'aaa', h.left.join());
    // the relay goes away (its day is used up): the run goes on
    for (const p of all) p.R.cut = true; const t2 = T.now; await T.go(15000, all); check('the run goes on without the relay', from(g[1], h, t2) > 290 && !g[1].left.includes('mmm'), from(g[1], h, t2)); }
  { // one guest can't be reached directly by anybody
    const T = world(); T.blocked = (a, b) => a === 'zzz' || b === 'zzz'; const h = T.phone('mmm', { host: true }), a = T.phone('aaa'), z = T.phone('zzz'), all = [h, a, z]; await T.go(4000, all); check('backup for one, direct for the other', z.L.via() === 'relay' && a.L.via() === 'direct' && h.L.via() === 'relay', [z, a, h].map((p) => p.L.via()).join());
    const t = T.now; T.count = 0; await T.go(10000, all); check('the run reaches both', from(z, h, t) > 190 && from(a, h, t) > 190 && from(h, z, t) > 190); check('no message twice', from(a, h, t) < 210, from(a, h, t)); check('only those who need it use the relay', T.count > 380 && T.count < 440, T.count);
    // it becomes possible later
    T.blocked = () => false; await T.go(70000, all); check('tries again and succeeds', z.L.via() === 'direct'); }
  { // a direct line breaks in the middle and comes back
    const T = world(), h = T.phone('mmm', { host: true }), a = T.phone('aaa'), all = [h, a]; await T.go(3000, all); T.blocked = () => true; const t = T.now; await T.go(6000, all); const l = a.got.filter((g) => g[0] > t).map((g) => g[0]), gap = Math.max(...l.map((v, i) => v - (i ? l[i - 1] : t))); check('the relay takes over in under 2 seconds', gap < 2000 && a.L.via() === 'relay', gap); check('nobody is thought gone', !a.left.length && !h.left.length); T.blocked = () => false; await T.go(30000, all); check('and it goes back to direct', a.L.via() === 'direct' && h.L.via() === 'direct'); }
  { // the host's phone is locked, then back; an old version without direct lines; nonsense
    const T = world(), h = T.phone('mmm', { host: true }), a = T.phone('aaa'), b = T.phone('bbb'), all = [h, a, b]; await T.go(3000, all); h.asleep = true; await T.go(9000, all); const t = T.now; check('guests still hear each other', a.got.some((g) => g[1] === 'bbb' && g[0] > t - 1000)); h.asleep = false; await T.go(9000, all); check('the host is heard again', from(a, h, t) > 150 && from(h, a, t) > 150, [from(a, h, t), from(h, a, t)].join());
    const old = T.phone('old', { old: true }); all.push(old); const t2 = T.now; await T.go(5000, all); check('without direct lines it works as before', from(old, h, t2) > 80 && from(h, old, t2) > 80 && a.L.via() === 'direct', [from(old, h, t2), from(h, old, t2)].join());
    for (const m of [{ d: 5 }, { d: { to: 'mmm' } }, { d: { to: 'mmm', k: 'offer', s: 'x', n: 1 } }, { d: { to: 'mmm', k: 'answer', s: 'x', n: 1 } }, 7, null]) h.R.onmsg('abc', m); await T.go(3000, all); const t3 = T.now; await T.go(2000, all); check('nonsense does no harm', from(a, h, t3) > 35); }
  console.log(ok + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();

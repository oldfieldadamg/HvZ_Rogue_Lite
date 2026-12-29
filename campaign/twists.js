'use strict';
// What only the TEST missions have (deer, kevin, raid, float, seat): nothing here touches the weekend, its stars or its cards.
//   the napkin          the Dean writes down which squad the whole horde goes for, and everybody can see it coming
//   your nemesis        whoever tagged you comes back in the next test mission with a party hat. A human who shot you does too
//   the campus remembers    how one test mission ended changes one thing in another one
// A mission takes part by going through Twists.wrap(mission, options).
const Twists = (() => {
  const KEY = 'hvz-campaign-test-v1', ORDER = ['deer', 'kevin', 'raid', 'float', 'seat'], dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), live = (h) => !h.dead && h.state === 'active';
  const NAP = { warn: 11, long: 16, short: 7, ask: 9, giveUp: 12 }, NEM = { at: 40, hp: 3, speed: 102, grace: 8 }, INK = '#c6f07a', HAT = '#ff8cf0';

  // ---- what is remembered: { done: { deer: { won: 'humans' | 'zombies', stars, side } }, nem: { name, side, n }, hat }
  let M = null;
  const blank = () => ({ v: 1, done: {}, nem: null, hat: false });
  function load() {
    if (M) return M; M = blank();
    try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.v === 1) { for (const k of ORDER) { const e = o.done && o.done[k]; if (e && /^(humans|zombies)$/.test(e.won)) M.done[k] = { won: e.won, side: e.side === 'zombies' ? 'zombies' : 'humans', stars: clamp(e.stars | 0, 0, 3) }; } if (o.nem && typeof o.nem.name === 'string') M.nem = { name: o.nem.name.slice(0, 40), side: o.nem.side === 'humans' ? 'humans' : 'zombies', n: clamp(o.nem.n | 0, 1, 99) }; M.hat = !!o.hat; } } catch (e) { /* nothing saved, or not ours */ }
    return M;
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { /* private window: it lasts until the page closes */ } };
  const past = (id) => { const e = load().done[id]; return e ? e.won : null; };
  function finish(id, side, won, stars) { load().done[id] = { won: won ? 'humans' : 'zombies', side, stars: stars | 0 }; save(); }
  const reset = () => { M = blank(); save(); };

  // one line for the "ready" screen, and one voice at the start: what an earlier test mission changed here
  const LINES = {
    deer: ['seat', 'The deer watched the bus leave. It is calmer now.', 'The deer saw what happened at the bus. It is jumpy.'],
    kevin: ['deer', 'You have a copy of the napkin: earlier warnings when the horde picks a squad.', 'The Dean got his napkin back: later warnings when the horde picks a squad.'],
    raid: ['kevin', 'Kevin is on your side. He told you the back door is barely guarded.', 'Kevin went home hungry. He is guarding the kitchen.'],
    float: ['raid', 'The horde missed lunch. The float is slower.', 'The horde had a big lunch. The float is faster.'],
    seat: ['float', 'The parade got stopped. The late squads are closer.', 'The parade got through. The Dean kept the lids.'],
  };
  const note = (id) => { const L = LINES[id], w = L && past(L[0]); return w ? L[w === 'humans' ? 1 : 2] : ''; };

  // ---- the napkin ------------------------------------------------------------
  const squadsLeft = (g) => g.invite.squads.filter((q) => q.n > 0 && !q.troll), warn = () => (past('deer') === 'humans' ? NAP.long : past('deer') === 'zombies' ? NAP.short : NAP.warn);
  function mark(g, q, more) {
    const T = g.scn.tw; T.nap = { q, t: warn(), more, state: 'warn' }; sfx(g, 'announce');
    const you = q.me && g.phase === 1; banner(g, you ? 'THE NAPKIN SAYS: YOU!' : 'THE NAPKIN SAYS: ' + q.name.toUpperCase(), you ? '#ff8a3c' : INK, 3); T.napN = (T.napN || 0) + 1;
  }
  function write(g, more) {      // a push is due: the Dean picks somebody. A zombie player may pick for him
    const T = g.scn.tw, L = squadsLeft(g).filter((q) => !(q.me && g.phase === 2 && q.n < 2)); if (!L.length || T.nap) return;
    const by = L.slice().sort((a, b) => (b.n + rand(0, 3)) - (a.n + rand(0, 3)));
    if (g.phase === 2 && by.length > 1 && !g.scn.offer) { const [a, b] = by; T.nap = { state: 'ask', more, two: [a, b], t: NAP.ask }; Object.assign(T.words, { t: 'Your turn with the napkin', s: 'Who does the whole horde go for?', y: a.name, n: b.name }); g.scn.offer = { t: NAP.ask, kind: 'nap', z: true }; sfx(g, 'announce'); return; }
    const mine = L.find((q) => q.me && g.phase === 1); mark(g, mine && T.last !== mine && Math.random() < 0.45 ? mine : by[0], more); T.last = T.nap.q;
  }
  function napkin(g, I, dt) {
    const S = g.scn, T = S.tw, N = T.nap;
    if (!N) { if (I.more && !I.hold && !I.mercy) { I.more = false; write(g, true); } return; }
    if (N.state === 'fire') {      // the horde went: point it at the squad on the napkin
      if (I.push > 0 && I.lastPush >= N.at) { N.state = 'on'; I.big = N.q; if (g.banner && /WHOLE HORDE/.test(g.banner.text)) g.banner = null; } else if (I.t - N.at > NAP.giveUp || !N.q.n) { T.nap = null; I.more = false; } return;
    }
    if (I.more) I.more = false;      // one napkin at a time
    if (N.state === 'ask') { N.t -= dt; if (g.phase !== 2) T.nap = null; else if (N.t < -1) { S.offer = null; mark(g, N.two[0], N.more); } return; }
    if (N.state === 'on') { if (!(I.push > 0)) T.nap = null; else I.big = N.q; return; }
    if (!N.q.n) { T.nap = null; return; }      // nobody left to visit
    N.t -= dt; if (N.t <= 0) { N.state = 'fire'; N.at = I.t; if (N.more) I.more = true; }
  }
  function pushDue(g, I, due) {
    const T = g.scn.tw, N = T.nap; if (N) return N.state === 'fire' && !N.more; if (I.hold || I.mercy) return false;
    if (due(g, I)) write(g, false); return false;
  }

  // ---- your nemesis ------------------------------------------------------------
  function meet(g, I, dt) {
    const S = g.scn, T = S.tw, n = load().nem, p = g.p; if (!n || T.met || I.t < NEM.at || I.over) return;
    if (n.side === 'zombies' && g.phase === 1) {
      T.met = true; const z = Jobs.add(g, I, p, 1, 'basic')[0]; T.nem = z; z.nem = true; z.name = n.name; z.hat = HAT; dress(z); z.hunt = I.t + NEM.grace;
      banner(g, 'YOUR NEMESIS IS HERE: ' + n.name.toUpperCase(), HAT, 3); sfx(g, 'announce');
    } else if (n.side === 'humans' && g.phase === 2) {
      const L = g.humans.filter((h) => live(h) && h.sq && !h.sq.me), h = L[Math.floor(Math.random() * L.length)]; if (!h) return; T.met = true; T.nem = h; h.nem = true; h.name = n.name; banner(g, 'YOUR NEMESIS IS HERE: ' + n.name.toUpperCase(), HAT, 3); sfx(g, 'announce');
    } else T.met = true;
  }
  const dress = (z) => { z.hp = z.maxHp = NEM.hp; z.speed = NEM.speed; };
  function beaten(g, text) { const T = g.scn.tw, p = g.p; T.beat = true; T.nem = null; load().nem = null; M.hat = true; save(); p.hat = HAT; confetti(g, p.x, p.y, 40, 260, 0.8, undefined, 0, [HAT, '#ffd166', '#ffffff']); banner(g, text, HAT, 3); sfx(g, 'coin'); }
  function watch(g) {
    const T = g.scn.tw, z = T.nem; if (!z) return;
    if (g.phase === 1 && z.type) { if (z.dead || z.state === 'out') { z.nem = false; z.hat = null; beaten(g, 'NEMESIS BEATEN! The hat is yours'); } }
    else if (g.phase === 2 && !z.type) { if (!live(z)) { const you = dist(z, g.p) < 80 && !g.p.needBase; T.nem = null; if (you) beaten(g, 'YOU GOT YOUR NEMESIS! Keep the hat'); } }
  }
  function grudge(g, name, side) { load(); const same = M.nem && M.nem.name === name; M.nem = { name, side, n: same ? M.nem.n + 1 : 1 }; save(); g.scn.tw.made = name; }
  // who did it? Whoever stood closest when it happened
  { const bz = becomeZombie; becomeZombie = (g, byZanta) => {
    const T = g.invite && g.scn && g.scn.tw, was = g.phase; let by = null, bd = 90; if (T && was === 1 && g.mode === 'playing') for (const z of g.zombies) if (!z.dead && z.state === 'active') { const d = dist(z, g.p); if (d < bd) { bd = d; by = z; } }
    bz(g, byZanta); if (!T || was !== 1 || g.invite.t < 1) return; if (T.nem && T.nem.type) { T.nem.nem = false; T.nem = null; } T.met = true; if (g.scn.tagName) grudge(g, g.scn.tagName, 'zombies'); else if (by) { if (!by.name) by.name = Names.person(new Set()); grudge(g, by.name, 'zombies'); } }; }
  { const zo = zombieOut; zombieOut = (g, why) => {
    const T = g.invite && g.scn && g.scn.tw; let by = null; if (T && !T.nem && why === 'Shot!') { let bd = 40; for (const b of g.bullets) if (b.src && b.owner === 'h') { const d = dist(b, g.p); if (d < bd) { bd = d; by = b.src; } } }
    zo(g, why); if (by && by.name && live(by) && g.p.needBase) { T.nem = by; by.nem = true; T.met = true; grudge(g, by.name, 'humans'); } }; }
  { const br = zombieBrain; zombieBrain = (g, z, def, dt, scale) => {
    if (!z.nem || !g.invite || g.phase !== 1 || z.lw > 0 || z.lt > 0 || g.invite.mercy || g.invite.t < z.hunt || g.p.invuln > 1) return br(g, z, def, dt, scale);
    const q = nearestPrey(g, z.x, z.y, 60); if (q) return br(g, z, def, dt, scale); const d = dist(z, g.p) > 8 ? steerDir(g, z, { x: g.p.x, y: g.p.y, spot: 1 }) : { x: 0, y: 0 }; return { vx: d.x * z.speed * scale, vy: d.y * z.speed * scale, want: Math.atan2(d.y, d.x) }; }; }

  // ---- put it round a mission ------------------------------------------------------
  // o = { id, napkin: false to leave the napkin out }
  function wrap(ms, o) {
    const begin = ms.begin, update = ms.update, labels = ms.labels, due = ms.pushDue, answer = ms.answer, story = ms.story, yes = ms.yes, words = { t: '', s: '', y: '', n: '' };
    ms.test = o.id; ms.words = words; ms.offer = Object.assign({}, ms.offer, { nap: words });
    ms.begin = (g, I, home) => { const S = begin(g, I, home); S.tw = { words, nap: null, nem: null, met: !load().nem }; if (load().hat) g.p.hat = HAT; return S; };
    ms.update = (g, I, dt) => { const r = update(g, I, dt); if (r) return r; if (o.napkin !== false) napkin(g, I, dt); meet(g, I, dt); watch(g); return r; };
    if (o.napkin !== false) ms.pushDue = (g, I) => pushDue(g, I, due);
    ms.answer = (g, a) => { const S = g.scn, f = S && S.offer; if (!f || !f.z) return answer(g, a); S.offer = null; const N = S.tw.nap; if (!N || N.state !== 'ask' || g.phase !== 2) return; mark(g, N.two[a ? 0 : 1], N.more); };
    ms.yes = yes;
    ms.labels = (g) => {
      const L = labels(g), T = g.scn.tw; if (!T) return L; const N = T.nap, z = T.nem;
      if (N && N.q && N.q.n && N.state !== 'ask') L.push({ x: N.q.a.x, y: N.q.a.y, r: 95, text: N.state === 'warn' ? 'HORDE IN ' + Math.max(1, Math.ceil(N.t)) : 'HERE THEY COME', col: INK, k: N.state === 'warn' ? 1 - N.t / warn() : 0 });
      if (z && (z.type ? !z.dead : live(z))) L.push({ x: z.x, y: z.y, r: 24, text: String(z.name).toUpperCase(), col: HAT, k: 0 }); return L;
    };
    ms.story = (g, I, once, radio) => {
      const T = g.scn.tw, N = T.nap, h = g.phase === 1, v = note(o.id);
      if (v && I.t > 3 && I.t < 30 && once('past', () => radio(h ? 'Head mod' : 'The Dean', v))) return;
      if (N && N.state === 'warn' && once('nap', () => radio('The Dean', h ? 'I wrote a name on my napkin. In gravy. You can all read it, can you not.' : 'It is on the napkin. Everybody go there. Do not eat the napkin.'))) return;
      if (T.nem && once('nem', () => radio(h ? 'Head mod' : 'The Dean', h ? T.nem.name + ' asked for you by name. They brought a hat. Three darts should do it.' : T.nem.name + ' is telling everybody how they got you. Go and say hello.'))) return;
      if (T.beat && once('beat', () => radio(h ? 'Head mod' : 'The Dean', h ? 'You are wearing the hat now. That is how hats work.' : 'Lovely. That grudge can come off the fridge.'))) return;
      return story(g, I, once, radio);
    };
    return ms;
  }
  const at = (R, s) => { s = clamp(s, 0, R.len); let i = 1; while (i < R.d.length - 1 && R.d[i] < s) i++; const a = R.pts[i - 1], b = R.pts[i], l = R.d[i] - R.d[i - 1] || 1, k = (s - R.d[i - 1]) / l; return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l }; };
  return { ORDER, KEY, NAP, NEM, wrap, past, note, finish, reset, at, load, warn, entry: (id) => load().done[id] || null, any: () => Object.keys(load().done).length > 0 || !!M.nem || M.hat, reload() { M = null; return load(); } };
})();

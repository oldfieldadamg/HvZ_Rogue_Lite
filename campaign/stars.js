'use strict';
// Stars and cards (approved by the user on 2026-12-27: one card per star). A mission pays up to three stars, every star lets
// you keep one card out of five, and cards last all weekend. Nothing levels up during a mission. Numbers are first guesses.
// What you own is never stored: it is worked out from the list of finished missions. Missions are played in order, once each per weekend
// (user's play notes, 2026-12-29), and nothing is dealt after the last one: there is no next mission to use a card in.
const Weekend = (() => {
  const KEY = 'hvz-campaign-v1', MAX = 3, HAND = 5, NO = { night: 0, supply: 1, escort: 2, power: 3, rescue: 4, final: 5 }, LAST = 5;
  const LINES = { supply: { easy: 18, medium: 15, hard: 11 }, escort: { easy: 13, medium: 11, hard: 7 } }, JOBS = { supply: '12 crates home', escort: 'Cart at the lab' }, TAGS = [2, 5];      // people left for the second star; tags for a zombie's first two
  const CARDS = {
    humans: [
      { id: 'blaster', name: 'Better blaster', max: 2, text: (n) => (n ? 'The Stryfe: 14 darts, and fast' : 'The Outlaw: 5 darts instead of 1') },
      { id: 'ext', name: 'Extendos', max: 2, text: () => '30% bigger magazine', needs: 'blaster' },
      { id: 'bcar', name: 'Super BCAR', max: 2, text: () => 'Straighter shots, 18% more range' },
      { id: 'shoes', name: 'Comfy shoes', max: 2, text: () => 'Walk 6% faster' },
      { id: 'breath', name: 'Deep breath', max: 2, text: () => '25% more sprint' },
      { id: 'drills', name: 'Squad drills', max: 2, text: () => 'Your squad shoots 10% faster' },
      { id: 'armor', name: 'Body Armor', once: true, save: true, text: () => 'Stops one tag. Next mission only' },
      { id: 'antidote', name: 'Antidote', once: true, save: true, text: () => 'Stops one tag. Next mission only' },
    ],
    zombies: [
      { id: 'arms', name: 'Long arms', max: 2, text: () => 'Lunge and sprint 15% further' },
      { id: 'quick', name: 'Quick recovery', max: 2, text: () => 'Your trick is ready 15% sooner' },
      { id: 'both', name: 'Both tricks', max: 1, text: () => 'Lunge and sprint in the same mission' },
      { id: 'noodle', name: 'Pool noodle', max: 1, text: () => 'Tag people from further away' },
      { id: 'lid', name: 'Trash can lid', max: 1, text: () => 'Stops darts from the front', needs: 'noodle' },
      { id: 'bub', name: 'Friend of Bub', once: true, text: () => 'The first dart does not count. Next mission only' },
    ],
  };
  const card = (id) => CARDS.humans.concat(CARDS.zombies).find((c) => c.id === id);

  // ------------------------------------------------------------------ saved ----
  // done[n] = { side: how it ended for you, stars, owe: picks left, hand: the cards on the table, picks: [ids] }
  let S = null;
  function load() {
    if (S) return S; S = { v: 1, done: {} };
    try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.v === 1 && o.done && typeof o.done === 'object') for (const n in o.done) { const e = o.done[n]; if (/^[0-5]$/.test(n) && e && CARDS[e.side]) S.done[n] = { side: e.side, stars: clamp(e.stars | 0, 0, MAX), owe: clamp(e.owe | 0, 0, MAX + 1), hand: (Array.isArray(e.hand) ? e.hand : []).filter(card), picks: (Array.isArray(e.picks) ? e.picks : []).filter(card), score: Math.max(0, e.score | 0) }; } if (o && card(o.carry)) S.carry = o.carry; if (o && card(o.keep)) S.keep = o.keep; } catch (e) { /* nothing saved, or not ours */ }
    if (S.done[LAST]) { S.done[LAST].owe = 0; S.done[LAST].hand = []; }
    return S;
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private window: it lasts until the page closes */ } if (typeof Profile !== 'undefined') Profile.week(S); };
  const before = (n) => Object.keys(load().done).map(Number).filter((k) => k < n).sort((a, b) => a - b);

  // the mission you can play now: the one after the last one you finished. null = the weekend is over
  const next = () => { const k = Object.keys(load().done).map(Number), n = k.length ? Math.max(...k) + 1 : 0; return n > LAST ? null : n; };
  const complete = () => next() === null, total = () => Object.values(load().done).reduce((a, e) => a + e.stars, 0), most = LAST * MAX;      // stars this weekend, out of 15 (Friday pays none)

  // which side you are on when mission n starts: tagged once means a zombie for the rest of the weekend (Friday does not count, everybody resets)
  const side = (n) => (before(n).some((k) => k > 0 && S.done[k].side === 'zombies') ? 'zombies' : 'humans');
  // the cards you hold when mission n starts: { id: how many }. "Next mission only" cards count for the first mission after the one that paid them
  function gear(n) {
    const own = {}, sd = side(n), list = before(n), last = list[list.length - 1];
    if (S.carry && CARDS[sd].includes(card(S.carry))) own[S.carry] = 1;      // the card you kept from last weekend
    for (const k of list) for (const id of S.done[k].picks) { const c = card(id); if (CARDS[sd].includes(c) && (!c.once || k === last)) own[id] = Math.min(c.max || 1, (own[id] || 0) + 1); }
    return own;
  }
  // what can be offered after mission n: nothing you have already maxed out, nothing that would do nothing
  function pool(n, level) {
    const e = S.done[n], own = gear(n), sd = e.side; if (side(n) !== sd) { for (const k in own) delete own[k]; if (S.carry && CARDS[sd].includes(card(S.carry))) own[S.carry] = 1; }
    for (const k in own) if (card(k).once) delete own[k];
    for (const id of e.picks) own[id] = (own[id] || 0) + 1;
    const saved = e.picks.some((id) => card(id).save);
    return CARDS[sd].filter((c) => (own[c.id] || 0) < (c.max || 1) && (c.when ? c.when() : !c.needs || own[c.needs]) && !(c.save && (saved || level === 'easy')));
  }
  const count = (n, id) => (gear(n)[id] || 0) + S.done[n].picks.filter((k) => k === id).length;
  function deal(n, level) {
    const e = S.done[n], p = pool(n, level); e.hand = []; if (!e.owe) return;
    while (e.hand.length < HAND && p.length) e.hand.push(p.splice(Math.floor(Math.random() * p.length), 1)[0].id);
    if (!e.hand.length) e.owe = 0;
  }
  function pick(n, id, level) {
    const e = load().done[n]; if (!e || !e.owe || !e.hand.includes(id)) return false;
    e.picks.push(id); e.owe--; deal(n, level); save(); return true;
  }
  const owed = () => { const k = Object.keys(load().done).find((n) => S.done[n].owe > 0); return k === undefined ? null : +k; };

  // ------------------------------------------------------------------ stars ----
  const mission = () => Invite.mission || 'supply', line = (I, level) => { const L = (I.ms && I.ms.stars) || LINES[mission()]; return L ? L[level] || L.medium : Math.round(I.start * 0.6); };
  const jobText = (ms) => (ms && ms.jobText) || JOBS[mission()] || 'Mission done';
  // the three stars, each with whether you got it. A mission may bring its own job(g, over), jobText and stars (see escort.js for the shape of a mission)
  function rate(g, o, level) {
    const I = g.invite, ms = I.ms, need = line(I, level);
    if (g.phase === 2) return TAGS.map((n) => ({ ok: g.tally >= n, text: 'Tag ' + n + ' people' })).concat({ ok: o.left < need, text: 'Fewer than ' + need + ' people left' });
    const job = ms ? (ms.job ? ms.job(g, o) : o.won) : o.got >= 12, list = [{ ok: !!job, text: jobText(ms) }, { ok: o.left >= need, text: need + ' people left' }, { ok: true, text: 'You were not turned' }];
    if (g.scn && (g.scn.bonus || (g.scn.scenic && o.won))) { const miss = list.find((s) => !s.ok); if (miss) { miss.ok = true; miss.text = "The Dean's extra, instead of: " + miss.text.toLowerCase(); } }
    return list;
  }
  // before the mission: what the stars are for
  function goals(sd, level) {
    const ms = Invite.missions[mission()], L = (ms && ms.stars) || LINES[mission()], need = L ? L[level] || L.medium : 0; if (mission() === 'night') return [];
    return sd === 'zombies' ? TAGS.map((n) => 'tag ' + n).concat(need ? 'under ' + need + ' left' : 'few left') : [jobText(ms).toLowerCase(), need ? need + ' people left' : 'most people left', 'do not get turned'];
  }
  // points: stars first, then the people you kept (or tagged), more on Hard. Only the total counts, and only against your own best
  const points = (g, o, level, stars) => Math.round((stars * 100 + (g.phase === 2 ? (g.tally || 0) * 20 : (o.left || 0) * 10)) * ({ easy: 1, hard: 1.5 }[level] || 1.25)), score = () => Object.values(load().done).reduce((a, e) => a + (e.score || 0), 0);
  // after the last mission: one card may come along to the next weekend. It takes the place of an older one, they never pile up
  const keepable = () => (complete() ? Object.keys(gear(LAST)).filter((id) => !card(id).once) : []), keep = (id) => { if (!keepable().includes(id)) return false; S.keep = id; save(); return true; };
  // the mission is over: write it down, deal the first cards
  function finish(g, o, level) {
    const n = NO[mission()], list = n ? rate(g, o, level) : [], was = side(n); load();
    const sd = n && g.phase === 2 ? 'zombies' : 'humans', stars = list.filter((s) => s.ok).length;
    S.done[n] = { side: sd, stars, owe: n === LAST ? 0 : stars + (!n || (sd === 'zombies' && was === 'humans') ? 1 : 0), hand: [], picks: [], score: points(g, o, level, stars) };      // one free card after Friday, and one when you change sides
    deal(n, level); save(); return { n, list, free: n === LAST ? 0 : S.done[n].owe - stars, last: n === LAST };
  }

  // ------------------------------------------------------------ what they do ----
  const BASE = { reach: CONFIG.player.zombieReach, lunge: Object.assign({}, Invite.MOVES.lunge), sprint: Object.assign({}, Invite.MOVES.sprint) };
  function moves(own) {
    for (const k of ['lunge', 'sprint']) { const M = Invite.MOVES[k]; M.sec = BASE[k].sec * (1 + 0.15 * (own.arms || 0)); M.cd = BASE[k].cd * Math.pow(0.85, own.quick || 0); }
    CONFIG.player.zombieReach = BASE.reach + (own.noodle ? 18 : 0);
  }
  function apply(g, sd) {      // at the start of a mission, after Invite.setup (and after you became a zombie, if you start as one)
    const n = NO[mission()], own = side(n) === sd ? gear(n) : {}, p = g.p; g.noLevels = true; g.spDropT = 1e9; g.cards = own;      // no gold star gifts either: they open the same menu
    moves(sd === 'zombies' ? own : {}); p.noodle = p.lid = false;
    if (sd === 'zombies') { p.noodle = !!own.noodle; p.lid = !!own.lid; p.bub = !!own.bub; return own; }
    g.mods = Object.assign({}, g.mods); if (own.shoes) g.mods.speed *= Math.pow(1.06, own.shoes); if (own.breath) g.mods.stamina = (g.mods.stamina || 1) * (1 + 0.25 * own.breath);
    p.blaster = own.blaster || 0; p.ext = own.ext || 0; p.bcar = own.bcar || 0; p.ammo = magOf(g, CONFIG.blasters[p.blaster]); p.stam = CONFIG.player.stamina.max * (g.mods.stamina || 1); p.exh = false; p.stamIdle = 0;
    for (const h of g.humans) h.tierSeen = p.blaster;      // the card is yours: the others keep the blasters they brought
    if (!p.armor) { if (own.antidote) p.antidote = true; else if (own.armor) p.armor = true; }
    return own;
  }
  { const up = levelUp; levelUp = (g) => { if (!g.noLevels) up(g); }; }
  { const re = reward; reward = (g, z, by) => { re(g, z, by); if (g.noLevels) g.gems.length = 0; }; }      // nothing to collect: no gems on the ground
  { const uh = updateHumans; updateHumans = (g, dt) => {      // Squad drills
    const k = g.invite && g.phase === 1 && g.cards && g.cards.drills; if (!k) return uh(g, dt);
    const T = new Map(); for (const h of g.humans) if (h.sq && h.sq.me) T.set(h, h.shootT); uh(g, dt); for (const [h, t] of T) if (h.shootT > t) h.shootT *= Math.pow(0.9, k); }; }
  { const zo = zombieOut; zombieOut = (g, why) => { const p = g.p; if (!g.invite || !p.bub) return zo(g, why); p.bub = false; p.hp = CONFIG.player.zombieHp; p.invuln = Math.max(p.invuln, 1.5); say(g, p.x, p.y - 26, 'Bub says that did not count!', '#9be37b'); sfx(g, 'armor'); }; }
  // Both tricks: the button lunges, sprinting sprints, and each has its own clock
  { const uz = updateZombiePlayer; updateZombiePlayer = (g, dt, inp) => {
    const I = g.invite, p = g.p; if (!I || !g.cards || !g.cards.both || p.needBase) return uz(g, dt, inp);
    const c = p.cds || (p.cds = { lunge: 0, sprint: 0 });
    if (!(p.mvT > 0)) { const want = inp.special ? 'lunge' : inp.sprint ? 'sprint' : 'lunge'; if (want !== I.move) { c[I.move] = p.mvCd || 0; I.move = want; p.mvCd = c[want]; } }
    const o = I.move === 'lunge' ? 'sprint' : 'lunge'; c[o] = Math.max(0, c[o] - dt); uz(g, dt, inp); }; }

  const list = (own) => Object.keys(own).map((id) => card(id).name + (own[id] > 1 ? ' x' + own[id] : ''));
  return { NO, LAST, next, complete, total, most, CARDS, LINES, TAGS, card, side, gear, pool, pick, owed, rate, goals, finish, apply, list, count, moves, entry: (n) => load().done[n] || null, any: () => Object.keys(load().done).length > 0, score, keepable, keep, kept: () => load().keep || null, carried: () => load().carry || null, reset() { const c = (complete() && S.keep) || S.carry; S = { v: 1, done: {} }; if (c) S.carry = c; save(); }, reload() { S = null; return load(); } };
})();

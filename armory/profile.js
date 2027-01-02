'use strict';
// What a player keeps between campaigns: the weekend, the loadout, the counters behind the challenges, the best scores.
// It lives inside the same profile as the Brains of the normal game (profiles[name].campaign), so one name and one PIN cover both.
// The campaign page keeps its own Meta in memory (no Workshop upgrades here), and this file has a second one, M, on the real storage:
// M only ever changes `campaign` and `rev`. A copy per name is also kept on the device, because a newer online save replaces the profile whole.
const Profile = (() => {
  const COPY = 'hvz-armory-v1', WEEK = 'hvz-campaign-v1', WHO = 'hvz-campaign-who', LIVE = 'oldfieldadamg.github.io';
  // Anywhere but on the public site this is a test version: everything can be used, and online saves are read but never written.
  const host = typeof location === 'undefined' ? '' : location.hostname, test = host !== LIVE;
  let preview = false;      // the test version can show what a new player would see
  const store = () => window.PROFILE_STORE || null, num = (v) => (typeof v === 'number' && isFinite(v) && v > 0 ? v : 0);
  const M = Object.assign(Object.create(Meta), { name: '', p: null, mode: 'upgrades', syncStatus: 'local', pinState: '', _timer: null });
  const pageUse = Meta.use; M.use = pageUse; Meta.use = (n) => { pageUse.call(Meta, n); use(n); };      // whoever sets the name on this page sets it here too
  M._all = () => { try { return JSON.parse(store().get()) || {}; } catch (e) { return {}; } };
  M._write = (d) => { try { store().set(JSON.stringify(d)); } catch (e) { /* no storage: it lasts until the page closes */ } };
  M.hasRemote = () => !!(CONFIG.leaderboard && CONFIG.leaderboard.remoteUrl);
  M.testCopy = () => test || Store.isLocalTest();

  const blank = () => ({ v: 1, rules: 2, at: 0, sent: 0, count: {}, best: {}, use: {}, kept: [], arm: { at: 0, sel: 'outlaw', cls: 'regular', att: {} }, week: null });
  const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
  const nums = (o) => { const r = {}; o = obj(o); for (const k in o) if (num(o[k])) r[k] = o[k]; return r; };
  function tidy(c) {      // whatever comes out of a file or the database: only what we know, in the shape we know
    const r = blank(); c = obj(c); r.at = num(c.at); r.sent = num(c.sent); r.count = nums(c.count); r.best = nums(c.best);
    // V33 changed what opens some things. Whatever was open by the old list stays open
    r.kept = (Array.isArray(c.kept) ? c.kept.filter((i) => ARMORY.before[i]) : []); if (!(c.rules >= 2)) for (const i in ARMORY.before) if ((r.count[ARMORY.before[i][0]] || 0) >= ARMORY.before[i][1] && !r.kept.includes(i)) r.kept.push(i);
    for (const k in obj(c.use)) if (ARMORY.get(k).id === k) r.use[k] = nums(c.use[k]);
    const a = obj(c.arm); r.arm.at = num(a.at); if (a.sel && ARMORY.get(a.sel).id === a.sel) r.arm.sel = a.sel; r.arm.cls = ARMORY.cls(a.cls).id; for (const k in obj(a.att)) if (ARMORY.get(k).id === k) r.arm.att[k] = ARMORY.clean(k, a.att[k]);
    const w = c.week; if (w && typeof w === 'object' && w.v === 1) r.week = Object.assign({}, w, { at: num(w.at), done: w.done && typeof w.done === 'object' ? w.done : {} });
    return r;
  }
  const most = (a, b) => { const r = Object.assign({}, a); for (const k in b) r[k] = Math.max(r[k] || 0, b[k]); return r; };
  // the later of two weekends. One from V30 carries no time: then the one with more missions in it
  const later = (a, b) => { if (!a || !b) return a || b; const d = b.at - a.at, n = (w) => Object.keys(w.done).length; return d > 0 || (!d && n(b) > n(a)) ? b : a; };
  function merge(a, b) {      // two devices: counters and records keep the higher number, the weekend and the loadout are the later ones
    a = tidy(a); b = tidy(b); const r = blank(); r.at = Math.max(a.at, b.at); r.sent = Math.max(a.sent, b.sent); r.count = most(a.count, b.count); r.best = most(a.best, b.best); r.kept = [...new Set(a.kept.concat(b.kept))];
    for (const k of new Set(Object.keys(a.use).concat(Object.keys(b.use)))) r.use[k] = most(a.use[k] || {}, b.use[k] || {});
    r.arm = b.arm.at > a.arm.at ? b.arm : a.arm; r.week = later(a.week, b.week); return r;
  }
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } }, copies = () => { try { return obj(JSON.parse(get(COPY))); } catch (e) { return {}; } };
  let C = blank(), heard = [], busy = () => false;
  const id = () => M.key(M.name), tell = (what) => { for (const f of heard) f(what); };
  function keep() { M.p.campaign = C; const all = copies(); all[id()] = C; set(COPY, JSON.stringify(all)); M._saveLocal(); }
  function save() {
    C.at = Date.now(); keep();
    // online only while we know we have the newest copy: a save from a phone that was offline must not wipe the Brains earned elsewhere
    if (M.syncStatus === 'shared' && !M.testCopy()) { C.sent = C.at; M.p.rev = Date.now(); keep(); M._pushRemote(); } else if (M.syncStatus === 'offline' && !M.nameless()) M.connect(id());
  }
  M._take = (rem) => { const mine = C; Meta._take.call(M, rem); C = merge(mine, rem.campaign); keep(); week(); tell(); };
  M.connect = async (k, fresh) => { await Meta.connect.call(M, k, fresh); if (M.key(M.name) !== k) return; if (M.syncStatus === 'shared' && C.at > C.sent) save(); tell(); };

  // The weekend is read by stars.js from its own key, one per device. Hand it the one of this player.
  function week() {
    if (busy()) return; let here = null; try { here = JSON.parse(get(WEEK)); } catch (e) { here = null; } const who = get(WHO), was = get(WEEK);
    here = tidy({ week: here }).week;
    if (here && (who === null || who === id()) && later(here, C.week) === here) { C.week = here; keep(); }      // played before there were profiles, or simply the same player
    else set(WEEK, JSON.stringify(C.week || { v: 1, done: {} }));
    set(WHO, id()); Weekend.reload(); if (get(WEEK) !== was) tell('week');
  }
  function use(name) {
    name = String(name || '').slice(0, 16); if (M.p && M.key(name) === id()) { M.name = name; return; }
    C = blank(); M.p = null; const k = M.key(name), saved = (M._all().profiles || {})[k]; C = merge(copies()[k], saved && saved.campaign);
    M.use(name); C = merge(C, M.p.campaign); take(); keep(); week(); tell();
  }

  // ------------------------------------------------------- challenges ----
  // the level and Late for Class are kept next to the Brains, because the other pages write them too (meta.js)
  const CRAWL = { crawlRuns: 'runs', crawlBest: 'best', crawlCps: 'cps', crawlSaves: 'saves', crawlOuts: 'outs' };
  const has = (n) => (n === 'level' ? Level.of(Level.sec(M.p)) : CRAWL[n] ? num(M.p && M.p.crawl && M.p.crawl[CRAWL[n]]) : C.count[n] || 0), items = () => ARMORY.blasters.concat(ARMORY.parts), real = (i) => { const u = ARMORY.unlocks[i]; return !u || has(u[0]) >= u[1] || C.kept.includes(i); };
  const open = () => (test || (typeof Dev !== 'undefined' && Dev.on)) && !preview;
  const owned = (i) => open() || real(i);
  const goal = (i) => { const u = ARMORY.unlocks[i]; return u ? { text: u[2], now: Math.min(u[1], has(u[0])), of: u[1], part: Math.min(1, has(u[0]) / u[1]), done: real(i) } : { text: 'Yours from the start', now: 1, of: 1, part: 1, done: true }; };
  const share = (list) => { const n = list.filter((x) => real(x.id)).length; return { n, of: list.length, pct: Math.floor(n / list.length * 100) }; };
  const progress = () => ({ all: share(items()), blasters: share(ARMORY.blasters), parts: share(ARMORY.parts.filter((p) => p.slot !== 'charm' && p.slot !== 'skin')), extras: share(ARMORY.parts.filter((p) => p.slot === 'charm' || p.slot === 'skin')) });
  // f changes the counters; you get back what that opened
  function record(f) { const was = items().filter((x) => real(x.id)).map((x) => x.id); f(C); save(); const news = items().map((x) => x.id).filter((i) => real(i) && !was.includes(i)); tell(); return news; }
  const add = (n, k) => { C.count[n] = (C.count[n] || 0) + (k === undefined ? 1 : k); }, top = (n, k) => { if (k > (C.count[n] || 0)) C.count[n] = k; };
  const useOf = (i) => (C.use[i] = C.use[i] || {});
  // a round at the firing range: { mode, id, score, hits, shots, accuracy (0..1), streak }
  function range(r) {
    r = obj(r); const hits = Math.round(num(r.hits)), shots = Math.max(hits, Math.round(num(r.shots))); if (!shots) return [];
    return record(() => { const acc = hits / shots, m = 'range-' + String(r.mode || 'free').toLowerCase().replace(/[^a-z0-9]+/g, '-'); add('rounds'); add('hits', hits); add('shots', shots); top('streak', Math.round(num(r.streak))); if (shots >= 20 && acc >= 0.8) add('sharp'); C.best[m] = Math.max(C.best[m] || 0, Math.round(num(r.score))); if (ARMORY.get(r.id).id === r.id) { const u = useOf(r.id); u.shots = (u.shots || 0) + shots; u.hits = (u.hits || 0) + hits; u.rounds = (u.rounds || 0) + 1; } });
  }
  // what somebody did without a name comes along when they pick one: counted on top, records stay records (player.js puts it in `bring`)
  const TOPS = ['streak', 'bestTags', 'weekStars'];
  function take() {
    const g = M.p.bring; if (!g) return; delete M.p.bring; const b = tidy(g), was = C.count, r = merge(C, b); for (const k in b.count) if (!TOPS.includes(k)) r.count[k] = (was[k] || 0) + b.count[k]; C = r; C.at = Date.now();
  }
  function played(sec) { Level.add(M.p, sec); M._saveLocal(); }
  function arm(f) { f(C.arm); C.arm.at = Date.now(); save(); }

  return {
    test, use, week(w) { C.week = tidy({ week: Object.assign({ v: 1 }, w, { at: Date.now() }) }).week; if (M.p) save(); }, on(f) { heard.push(f); }, busy(f) { busy = f; }, played, save, take() { take(); keep(); week(); save(); tell(); }, record, add, top, useOf, range, arm, owned, real, goal, progress, merge, tidy, count: has,
    get data() { return C; }, get name() { return M.name; }, get status() { return { sync: M.syncStatus, pin: M.pinState, nameless: M.nameless() }; }, get open() { return open(); }, get preview() { return preview; }, set preview(v) { preview = !!v; tell(); },
    setPin: async (pin) => { const r = await M.setPin(pin); tell(); return r; }, meta: M,
  };
})();

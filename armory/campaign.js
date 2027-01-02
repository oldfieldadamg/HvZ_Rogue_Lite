'use strict';
// The loadout in the missions: your blaster, its parts and your class on the campus, plus what a finished mission counts for.
// Everything hangs on the outside of stars.js and blasters.js. Without this file the campaign plays as it did in V30.
const Loadout = (() => {
  const FALL = 'outlaw', E = { id: 'loadout', zdtm: true, name: '', damage: 1.5, cooldown: 0.4, mag: 5, reload: 1, jam: 0.02, count: 1, spread: 0, jitter: 0, speed: 560, range: 420, pierce: 0, color: '#fb8500' };
  CONFIG.blasters.push(E); const IDX = CONFIG.blasters.length - 1;      // zdtm: never offered as an upgrade
  const arm = () => Profile.data.arm, usable = (id) => Profile.owned(id) && !ARMORY.get(id).rangeOnly;
  // what you really take along: a locked blaster or part (somebody turned the test unlocks off) stays at home, and so does whatever makes it faster than HvZ allows
  const blaster = () => (usable(arm().sel) ? arm().sel : usable(FALL) ? FALL : 'jolt');
  const parts = (id) => { id = id || blaster(); const a = ARMORY.clean(id, arm().att[id]); for (const k in a) if (!Profile.owned(a[k])) delete a[k]; return ARMORY.hvz(id, a); };
  const cls = () => ARMORY.cls(arm().cls), stats = () => ARMORY.stats(blaster(), parts()), key = () => blaster() + JSON.stringify(parts());
  function fill(tune) {      // the numbers of the loadout go into the one entry the game knows
    const s = stats(), G = s.game, n = tune || 0;
    Object.assign(E, { name: s.name, cooldown: +(G.cooldown * Math.pow(0.9, n)).toFixed(3), mag: s.mag, reload: s.reload, jam: s.jam, count: s.count, spread: G.spread || 0, jitter: +G.jitter.toFixed(4), speed: G.speed, range: Math.round(G.range * Math.pow(1.05, n)), pierce: G.pierce || 0, color: s.color }); return s;
  }
  function apply(g, own) {
    const s = fill(own.blaster), m = cls().m, p = g.p, M = g.mods;
    M.speed *= s.walk * (m.speed || 1); M.stamina = (M.stamina || 1) * (m.stamina || 1); M.sprint = (M.sprint || 1) * s.sprint * (m.sprint || 1); M.reload *= m.reload || 1; M.mag *= m.mag || 1; M.range *= m.range || 1;
    p.blaster = IDX; p.prevBl = IDX; p.ammo = magOf(g, E); p.stam = CONFIG.player.stamina.max * M.stamina; refresh();
  }
  { const ap = Weekend.apply; Weekend.apply = (g, sd) => { const own = ap(g, sd); g.arm = sd === 'humans' ? { id: blaster(), cls: cls().id } : null; if (g.arm) apply(g, own); return own; }; }
  { const sync = syncAllyGuns; syncAllyGuns = (g) => { if (!g.arm) sync(g); }; }      // your loadout is yours: everybody else keeps the blaster they brought (the game would hand them all an FDL-3)
  // the card that used to hand out the Outlaw and the Stryfe now works on the blaster you chose
  Object.assign(Weekend.card('blaster'), { name: 'Tune-up', text: () => 'Your blaster shoots 10% faster and 5% further' });
  Object.assign(Weekend.card('ext'), { when: () => stats().mag * (cls().m.mag || 1) > 1.4 });

  // ------------------------------------------------------- what counts ----
  let news = [];
  { const fin = Weekend.finish; Weekend.finish = (g, o, level) => {
    const r = fin(g, o, level), e = Weekend.entry(r.n), z = g.phase === 2, won = z ? !o.won : !!o.won, job = !!o.won || !!(!z && r.list[0] && r.list[0].ok), a = g.arm || { id: blaster() };
    news = Profile.record((C) => {
      const { add, top } = Profile; add('missions'); add('stars', e.stars); if (won) add('wins'); add('tags', g.tally || 0); add('stopped', g.kills || 0); top('bestTags', g.tally || 0); if (z) add('turned'); if (won && level === 'hard') add('hard'); if (e.stars === 3) add('three');
      if (r.n && job) add('won' + r.n); if (r.n === 2 && job && !z) add('clean2'); if (won && !z && ARMORY.get(a.id).mag === 1) add('oneDart'); top('weekStars', Weekend.total());
      if (r.last) { add('weekends'); if (Weekend.total() === Weekend.most) add('fullStars'); C.best.weekend = Math.max(C.best.weekend || 0, Weekend.score()); }
      const u = Profile.useOf(a.id); u.missions = (u.missions || 0) + 1; if (won) u.wins = (u.wins || 0) + 1; u.stopped = (u.stopped || 0) + (g.kills || 0);
    });
    return r; }; }
  // extra lines for the result screen (start.js): what you unlocked, and after the last mission the score and the card to keep
  const name = (id) => (ARMORY.blasters.find((b) => b.id === id) || ARMORY.part(id)).name;
  function carry() {
    const L = Weekend.keepable(), k = Weekend.kept(); if (!L.length) return '';
    return '<p>' + (k && L.includes(k) ? '<b class="star">' + Weekend.card(k).name + '</b> comes along to your next weekend.' : 'One card may come along to your next weekend. Which one?') + '</p>' + L.map((id) => '<button data-keep="' + id + '" aria-pressed="' + (id === k) + '"><b>' + (id === k ? '&#10003; ' : '') + Weekend.card(id).name + '</b></button>').join('');
  }
  function after(r) {
    const n = news.length ? '<p class="kept"><b class="star">Unlocked in the armory:</b> ' + news.map(name).join(', ') + '.</p>' : '', e = Weekend.entry(r.n);
    return (typeof Player !== 'undefined' ? Player.line() : '') + n + (e && e.score ? '<p>Points: <b class="star">' + e.score + '</b>' + (r.last ? '. The whole weekend: <b class="star">' + Weekend.score() + '</b>. Your best: ' + (Profile.data.best.weekend || 0) : '') + '.</p>' : '') + (r.last ? '<div id="carry">' + carry() + '</div>' : '');
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', (ev) => { const b = ev.target.closest && ev.target.closest('[data-keep]'); if (!b) return; ev.stopPropagation(); Weekend.keep(b.dataset.keep); const c = document.getElementById('carry'); c.innerHTML = carry(); const f = c.querySelector('[data-keep="' + b.dataset.keep + '"]'); if (f) f.focus({ preventScroll: true }); }, true);

  // --------------------------------------------------------- how it looks ----
  let T3 = null, slot = null, made = '', pic = null, picKey = '';
  const geo = () => { const g = ARMORY.gameGeo(T3, blaster(), parts()); g.computeBoundingBox(); return g; };
  function gun(T, GUNS) { T3 = T; try { const g = geo(); slot = GUNS.loadout = { geo: g, len: g.boundingBox.max.x, tris: g.attributes.position.count / 3 }; made = key(); } catch (e) { console.warn('Loadout model:', e.message); } }      // world3d.js, when the 3D game starts
  function refresh() {      // another loadout: same mesh, new shape
    if (!slot || made === key()) return; try { const g = geo(), o = slot.geo; o.dispose(); for (const k in o.attributes) o.deleteAttribute(k); o.setIndex(null); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); if (g.index) o.setIndex(g.index); o.boundingBox = g.boundingBox; o.boundingSphere = null; slot.len = g.boundingBox.max.x; made = key(); } catch (e) { console.warn('Loadout model:', e.message); }
  }
  const lib = () => T3 || (typeof THREEA !== 'undefined' ? THREEA : typeof THREE !== 'undefined' ? THREE : null);
  // a side view of any blaster, or null while the 3D files are not here yet
  function picture(id, att, w, h) { const T = lib(); if (!T || typeof World3DGuns === 'undefined' || !ARMORY.picture) return null; try { return ARMORY.picture(T, id, att, w, h); } catch (e) { return null; } }
  const mine = () => { const k = key(); if (picKey !== k || !pic) { const c = picture(blaster(), parts(), 220, 110); if (c) { pic = c; picKey = k; } } return pic; };
  { const B = BLASTERS, old = Object.assign({}, B), L = 'loadout', near = () => (old.has(blaster()) ? blaster() : FALL), size = (k) => ARMORY.get(blaster()).len * 0.42 * k;
    B.has = (id) => id === L || old.has(id); B.map = (id) => old.map(id === L ? near() : id);
    B.draw = (ctx, id, x, y, a, k, kick, firing) => { const c = id === L && mine(); if (!c) return old.draw(ctx, id === L ? near() : id, x, y, a, k, kick, firing); const q = size(k) / ((c.box.x1 - c.box.x0) * c.box.k); ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (Math.cos(a) < 0) ctx.scale(1, -1); ctx.translate(-(kick || 0) * 0.8, 0); ctx.drawImage(c, -c.box.ox * q, -c.box.oy * q, c.width * q, c.height * q); ctx.restore(); };
    B.icon = (ctx, id, x, y, w, h) => { const c = id === L && mine(); if (!c) return old.icon(ctx, id === L ? near() : id, x, y, w, h); const k = Math.min(w / c.width, h / c.height); ctx.drawImage(c, x - c.width * k / 2, y - c.height * k / 2, c.width * k, c.height * k); };
    B.muzzle = (id, x, y, a, k) => { const c = id === L && mine(); if (!c) return old.muzzle(id === L ? near() : id, x, y, a, k); const q = size(k) * c.box.x1 / (c.box.x1 - c.box.x0); return { x: x + Math.cos(a) * q, y: y + Math.sin(a) * q }; }; }
  return { index: IDX, entry: E, blaster, parts, cls, stats, fill, usable, after, gun, refresh, picture, name };
})();

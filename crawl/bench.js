'use strict';
// Your own classes for Late for Class: a class perk, a blaster from the armory and its parts, kept under a name in your player.
// What everything does is in crawl/gear.js; what you own follows the armory's list (armory/data.js), read from the player's save.
const Bench = (() => {
  const A = ARMORY, G = CrawlGear, MAX = 5, LIVE = 'oldfieldadamg.github.io', all = typeof location === 'undefined' || location.hostname !== LIVE;      // away from the public site everything is open, as in the armory
  const $ = (id) => document.getElementById(id), esc = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';'), P = () => Meta.p || {};
  const CR = { crawlRuns: 'runs', crawlBest: 'best', crawlCps: 'cps', crawlSaves: 'saves', crawlOuts: 'outs' };
  const count = (n) => { const p = P(), c = p.campaign; return n === 'level' ? Level.of(Level.sec(p)) : +(CR[n] ? p.crawl && p.crawl[CR[n]] : c && c.count && c.count[n]) || 0; };
  const kept = (id) => { const c = P().campaign, b = A.before[id]; return !!c && ((Array.isArray(c.kept) && c.kept.includes(id)) || (!(c.rules >= 2) && !!b && count(b[0]) >= b[1])); };
  const owned = (id) => { const u = A.unlocks[id]; return all || !u || count(u[0]) >= u[1] || kept(id); }, how = (id) => A.unlocks[id][2];
  const blasters = () => Object.keys(G.BLASTER).filter(owned).sort((a, b) => A.blasters.findIndex((x) => x.id === a) - A.blasters.findIndex((x) => x.id === b));

  // ---- what is saved ----
  const nameOf = (n) => String(n || '').replace(/[^\p{L}\p{N} .'!?&+-]/gu, '').trim().slice(0, 14);
  function tidy(b) { const g = b && G.clean(b.g); if (!g || !owned(g[0])) return null; return { n: nameOf(b.n) || 'My class', c: Object.prototype.hasOwnProperty.call(Crawl.CLASSES, b.c) ? b.c : 'regular', g: [g[0]].concat(g.slice(1).filter(owned)) }; }
  const list = () => (Array.isArray(P().crawlBuilds) ? P().crawlBuilds : []).map(tidy).filter(Boolean).slice(0, MAX), keep = (l) => { const p = P(); p.crawlBuilds = l; Meta.save(); };

  // ---- pictures, drawn once ----
  const pics = new Map(); function pic(g, w, h) { const k = g.join('.') + w; if (!pics.has(k)) { let c = null; try { c = A.picture(THREE, g[0], A.clean(g[0], parts(g)), w, h); } catch (e) { /* the name will do */ } pics.set(k, c ? c.toDataURL() : ''); if (pics.size > 90) pics.delete(pics.keys().next().value); } return pics.get(k); }
  const parts = (g) => { const o = {}; for (const id of g.slice(1)) o[A.part(id).slot] = id; return o; };

  // ---- the screen ----
  let B = null, at = -1, done = null;
  const num = (v, n) => String(+v.toFixed(n === undefined ? 1 : n));
  function bars() {      // the class perk counts too. The mark is the Regular with a Stryfe, so you see what you trade
    const s = G.stats(B.g), m = Crawl.CLASSES[B.c].m, z = G.stats(['stryfe']), v = (s2, m2) => [s2.range * (m2.range || 1), 1 / s2.cd > 1 / s2.reload && s2.mag > 1 ? 1 / s2.cd : 1 / (s2.cd + s2.reload), s2.dmg * s2.count, Math.round(s2.mag * (m2.mag || 1)), s2.reload * (m2.reload || 1), s2.walk * (m2.speed || 1), s2.stam * (m2.stamina || 1), 1 / (s2.jit + 0.025)], a = v(s, m), b = v(z, {}), top = [680, 8, 4.2, 46, 0.3, 1.1, 1.4, 40], low = [250, 0.6, 0, 0, 4.4, 0.85, 0.7, 6], f = (x, i) => Math.round(100 * Math.max(0.03, Math.min(1, (x - low[i]) / (top[i] - low[i]))));
    const T = ['Reach', 'Darts a second', 'Power of a dart', 'Darts in the blaster', 'Quick reload', 'Walking', 'Sprint', 'Straightness'], W = [Math.round(a[0] / 14) + ' m', num(a[1]), num(a[2], 2), a[3], num(a[4]) + ' s', Math.round(a[5] * 100) + '%', Math.round(a[6] * 100) + '%', ''];
    return T.map((t, i) => '<div><span>' + t + '</span><em>' + W[i] + '</em><i><u style="width:' + f(a[i], i) + '%"></u><s style="left:' + f(b[i], i) + '%"></s></i></div>').join('');
  }
  const btn = (k, v, on, h, lock) => '<button type="button" data-' + k + '="' + v + '" aria-pressed="' + on + '"' + (lock ? ' disabled' : '') + '>' + h + '</button>', gn = (w) => (w[0] ? '<span class="g">' + w[0] + '</span>' : '') + (w[1] ? '<span class="n">' + w[1] + '</span>' : '');
  function draw() {
    const id = B.g[0], on = parts(B.g), ids = A.blasters.map((b) => b.id).filter((b) => G.BLASTER[b]).sort((a, b) => owned(b) - owned(a));
    $('bpic').innerHTML = '<img alt="" src="' + pic(B.g, 420, 190) + '"><b>' + esc(G.BLASTER[id].name) + '</b><span>' + (G.BLASTER[id].tip || Object.values(Crawl.CLASSES).filter((c) => c.blaster === id).map((c) => 'The blaster of the ' + c.name)[0] || '') + '</span>'; $('bbars').innerHTML = bars() + '<small>White line: the Regular with a Stryfe</small>';
    $('bperk').innerHTML = Object.keys(Crawl.CLASSES).map((c) => { const q = Crawl.CLASSES[c]; return btn('c', c, c === B.c, '<b>' + q.name + '</b>' + gn([q.good, q.bad])); }).join('');
    $('bguns').innerHTML = ids.map((b) => { const o = owned(b); return btn('g', b, b === id, '<img alt="" src="' + pic([b], 150, 66) + '"><b>' + esc(G.BLASTER[b].name) + '</b>' + (o ? '' : '<span>' + how(b) + '</span>'), !o); }).join('');
    $('bparts').innerHTML = A.slots.map((s) => { const L = G.options(id, s.id); return !L.length ? '' : '<h3>' + s.name + '</h3><div class="row">' + btn('p', s.id + ':', !on[s.id], '<b>' + (s.id === 'mag' || s.id === 'skin' ? 'As it comes' : 'Nothing') + '</b>' + (s.id === 'mag' ? '<span class="g">' + G.BLASTER[id].mag + ' darts</span>' : '')) + L.map((p) => { const o = owned(p); return btn('p', s.id + ':' + p, on[s.id] === p, '<b>' + esc(A.part(p).name) + '</b>' + (o ? gn(G.words(p, id)) : '<span>' + how(p) + '</span>'), !o); }).join('') + '</div>'; }).join('');
  }
  function open(i, cb) {
    at = i; done = cb; const l = list(); B = l[i] ? JSON.parse(JSON.stringify(l[i])) : { n: '', c: 'regular', g: [owned('outlaw') ? 'outlaw' : 'jolt'] }; $('bname').value = B.n; $('bdel').hidden = i < 0; $('bench').hidden = false; $('bench').scrollTop = 0; draw();
  }
  function shut(r) { $('bench').hidden = true; if (document.activeElement) document.activeElement.blur(); const f = done; done = null; if (f) f(r); }
  function start() {
    $('bench').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
      if (d.c) B.c = d.c; else if (d.g) { const o = parts(B.g); B.g = G.clean([d.g].concat(Object.values(o))); } else if (d.p) { const [s, p] = d.p.split(':'), o = parts(B.g); if (p) o[s] = p; else delete o[s]; B.g = G.clean([B.g[0]].concat(Object.values(o))); } else return; draw(); });
    $('bback').onclick = () => shut(); $('bdel').onclick = () => { const l = list(); l.splice(at, 1); keep(l); shut({ gone: at }); };
    $('bsave').onclick = () => { const l = list(); B.n = nameOf($('bname').value) || G.BLASTER[B.g[0]].name.replace(/^(Retro-Shot|Dart Zone|OFD|Worker|Vortex|Nitroshot\+) /, '').slice(0, 14); const i = at >= 0 ? at : l.length; l[i] = B; keep(l); shut({ i }); };
  }
  return { MAX, list, open, start, owned, has: blasters, pic, get isOpen() { return !$('bench').hidden; } };
})();

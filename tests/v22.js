// V22 checks: node tests/v22.js  (who writes online saves; the offline copy never mixes versions; 3D files only for 3D players)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- a phone (or a test copy) with its own storage, talking to one pretend server
const LIVE = 'oldfieldadamg.github.io';
function phone(host, server, search) {
  const box = {}, log = [];
  const ctx = { console, Math, setTimeout, clearTimeout, Date, URLSearchParams, location: { hostname: host, search: search || '' }, navigator: { onLine: true },
    localStorage: { getItem: (k) => (k in box ? box[k] : null), setItem: (k, v) => { box[k] = String(v); } },
    fetch: async (url, o) => { const m = (o && o.method) || 'GET', k = url.split('.com')[1]; if (/^\/(vault|claimed)/.test(k)) return { ok: false, status: 401, json: async () => ({}) }; log.push(m + ' ' + k); /* the database before the V24 rules */  if (server.refuse && m !== 'GET') return { ok: false, status: 401, json: async () => ({}) }; if (m === 'PUT') server[k] = JSON.parse(o.body); return { ok: true, status: 200, json: async () => (k in server ? server[k] : null) }; } };
  vm.createContext(ctx); vm.runInContext(['config.js', 'storage.js', 'meta.js'].map(read).join('\n;\n') + "\n;CONFIG.leaderboard.remoteUrl = 'https://x.firebaseio.com'; this.M = Meta;", ctx);
  return { M: ctx.M, log, writes: () => log.filter((l) => !l.startsWith('GET')).length };
}
async function saves() {
  let S = { '/saves/anonymous.json': { rev: 9e12, brains: 282, sel: 'invictus' } }, a = phone(LIVE, S);
  a.M.use(''); await wait(20); check('a new player without a name starts from zero', a.M.p.brains === 0 && a.M.p.sel === 'survivor' && a.M.syncStatus === 'local', a.M.p.sel + ' ' + a.M.p.brains);
  a.M.p.brains = 5; a.M.save(); await wait(450); check('without a name nothing goes to the server', a.log.length === 0, a.log.join());
  a.M.name = '?'; a.M.use('!!!'); await wait(20); check('a name of only symbols counts as no name', a.log.length === 0, a.log.join());
  a.M.use('Talon 7'); await wait(450); check('a name with nothing earned yet is not written', a.writes() === 0, a.log.join());
  a.M.p.brains = 40; a.M.save(); await wait(450); check('a named save goes online', S['/saves/talon-7.json'] && S['/saves/talon-7.json'].brains === 40 && a.M.syncStatus === 'shared');
  const b = phone(LIVE, S); b.M.use('Talon 7'); await wait(20); check('and shows up on another phone', b.M.p.brains === 40);
  for (const h of ['localhost', '127.0.0.1']) { const t = phone(h, S); t.M.use('Talon 7'); await wait(20); const got = t.M.p.brains; t.M.p.brains = 999; t.M.save(); await wait(450); check('a test copy (' + h + ') reads but never writes', got === 40 && t.writes() === 0 && S['/saves/talon-7.json'].brains === 40); }
  a.M.save(); a.M.use(''); a.M.p.brains = 77; a.M.save(); await wait(450); check('a save waiting to go out is not sent under another name', S['/saves/anonymous.json'].brains === 282 && S['/saves/talon-7.json'].brains === 40);
  S = {}; const d = phone(LIVE, S); d.M.use('Ann'); await wait(20); d.M.p.brains = 9; d.M.save(); d.M.use('Bob'); await wait(450); check('changing the name right after a save keeps it with its owner', S['/saves/ann.json'] && S['/saves/ann.json'].brains === 9 && !S['/saves/bob.json'], Object.keys(S).join());
  S = { refuse: true }; const c = phone(LIVE, S); c.M.use('Bo'); await wait(20); c.M.p.brains = 3; c.M.save(); await wait(450); check('a refused save says so', c.M.syncStatus === 'offline', c.M.syncStatus);
}

// ---- the service worker, with pretend caches and a pretend website
function worker(src, site, store) {
  const on = {}, key = (r) => String(r.url || r).replace('https://s/', '').split('?')[0] || './';
  const get = async (r) => { const f = key(r); if (site.down || !(f in site.files)) throw new Error('no network'); site.hits.push(f); return resp(site.files[f]); };
  const resp = (t) => ({ ok: true, body: t, clone() { return this; }, text: async () => t });
  const open = (n) => { const m = store[n] = store[n] || {}; return { match: async (r) => (key(r) in m ? resp(m[key(r)]) : undefined), add: async (r) => { m[key(r)] = (await get(r)).body; }, addAll: async (rs) => { const all = await Promise.all(rs.map(get)); rs.forEach((r, i) => { m[key(r)] = all[i].body; }); }, delete: async (r) => delete m[key(r)], keys: async () => Object.keys(m) }; };
  const ctx = { console, URL, Promise, Error, fetch: get, Request: function (u) { this.url = u; }, caches: { open: async (n) => open(n), has: async (n) => n in store, keys: async () => Object.keys(store), delete: async (n) => delete store[n] },
    self: { location: { origin: 'https://s' }, addEventListener: (n, f) => { on[n] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} } } };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  const fire = async (n, extra) => { let p; on[n](Object.assign({ waitUntil: (q) => { p = q; }, respondWith: (q) => { p = q; } }, extra)); return p; };
  return { install: () => fire('install'), activate: () => fire('activate'), say: (d) => fire('message', { data: d }), ask: async (f) => (await fire('fetch', { request: { method: 'GET', url: 'https://s/' + f } })).body };
}
async function offline() {
  const src = read('sw.js'), V = /const VERSION = '(V\d+)'/.exec(src)[1], list = [...src.matchAll(/'([\w./-]+\.(?:js|json|html|png|jpg|webp))'/g)].map((m) => m[1]).concat('./');
  const list3d = [...read('main.js').match(/\['lib\/three\.min\.js'.*?\]/)[0].matchAll(/'([^']+)'/g)].map((m) => m[1]); check('every 3D file the game loads is in the offline copy', list3d.includes('world3d-fx.js') && list3d.every((f) => /const FILES3D = (.*)/.exec(src)[1].includes("'" + f + "'")), list3d.length);
  check('sw.js and config.js name the same version', read('config.js').includes("version: '" + V + "'") && src.includes('hvz-z13-' + V.toLowerCase()), V);
  const site = (v) => { const files = {}; for (const f of list) files[f] = f === 'config.js' ? "version: '" + v + "'" : f + ' ' + v; return { files, hits: [], down: false }; };
  const next = src.replace("'" + V + "'", "'V99'").replace('hvz-z13-' + V.toLowerCase(), 'hvz-z13-v99'), store = { 'hvz-z13-v21': { 'game.js': 'old' } };
  let web = site(V), w = worker(src, web, store); await w.install(); await w.activate();
  check('the old copy is removed after the new one is complete', !store['hvz-z13-v21']);
  check('3D files are not downloaded for 2D players', !web.hits.some((f) => /3d|three/.test(f)), web.hits.length + ' files');
  web.down = true; check('the game opens without signal', await w.ask('') === './ ' + V && await w.ask('game.js') === 'game.js ' + V); web.down = false;
  web.files = site('V99').files; check('new files online do not mix into the running version', await w.ask('game.js') === 'game.js ' + V && await w.ask('ai.js') === 'ai.js ' + V);
  await w.say('3d'); check('no 3D files of another version either', !Object.keys(store['hvz-z13-' + V.toLowerCase()]).some((f) => /world3d/.test(f)));
  web.files = site(V).files; await w.say('3d'); web.down = true; check('after switching 3D on it works offline', await w.ask('world3d-models.js') === 'world3d-models.js ' + V); web.down = false;
  const half = site('V99'); half.files['config.js'] = "version: '" + V + "'"; let refused = false; try { await worker(next, half, store).install(); } catch (e) { refused = true; }
  check('a half-published update is refused', refused && !store['hvz-z13-v99'] && await w.ask('game.js') === 'game.js ' + V);
  const cut = site('V99'); delete cut.files['main.js']; refused = false; try { await worker(next, cut, store).install(); } catch (e) { refused = true; } check('a broken download is refused', refused && !store['hvz-z13-v99']);
  const n = worker(next, site('V99'), store); await n.install(); await n.activate(); check('a complete update takes over, with 3D for 3D players', await n.ask('game.js') === 'game.js V99' && !!store['hvz-z13-v99']['world3d.js'] && !store['hvz-z13-' + V.toLowerCase()]);
  await n.say('2d'); check('switching 3D off frees the space', !store['hvz-z13-v99']['world3d.js'] && !store['hvz-z13-keep3d']);
}
(async () => {
  if ((process.env.SHARD || '0/1').split('/')[0] === '0') for (const f of [saves, offline]) try { await f(); } catch (e) { check(f.name + ' (no exception)', false, e.stack.split('\n').slice(0, 4).join(' | ')); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exitCode = fail ? 1 : 0;
})();

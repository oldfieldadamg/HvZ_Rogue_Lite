// V24 checks: node tests/v24.js  (PIN per name, against a pretend database that enforces the exact rules from EVENT.md)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms)); let busy = 0;
// at least this long, and then until the pretend database has been quiet for a moment (a busy computer must not fail the test)
const wait = async (ms) => { await pause(ms); for (let quiet = 0, n = 0; quiet < 5 && n < 600; n++) { quiet = busy ? 0 : quiet + 1; await pause(5); } };
const RULES = JSON.parse(/```json([^]*?)```/.exec(read('EVENT.md'))[1]).rules;
const OLD = { scores: RULES.scores, runs: RULES.runs, saves: { $name: { '.read': true, '.write': true } } };      // what is live before the user publishes

// ---- a small Firebase: a tree, and rules read the way Firebase reads them
const clean = (v) => { if (v === null || typeof v !== 'object') return v === undefined ? null : v; const o = {}; for (const k in v) { const c = clean(v[k]); if (c !== null) o[k] = c; } return Object.keys(o).length ? o : null; };   // empty = not there
const get = (t, p) => p.reduce((o, k) => (o && typeof o === 'object' && k in o ? o[k] : null), t);
const snap = (t, p) => ({ val: () => get(t, p), exists: () => get(t, p) !== null, child: (c) => snap(t, p.concat(String(c).split('/'))), parent: () => snap(t, p.slice(0, -1)), isNumber: () => typeof get(t, p) === 'number', isString: () => typeof get(t, p) === 'string', hasChildren: (l) => { const v = get(t, p); return !!v && typeof v === 'object' && (!l || l.every((k) => k in v)); } });
class Db {
  constructor(rules, tree) { this.rules = rules; this.tree = tree || {}; this.log = []; this.down = false; }
  ev(x, vars, p, next) { return typeof x === 'boolean' ? x : !!new Function(...Object.keys(vars), 'data', 'newData', 'root', 'return ' + x)(...Object.values(vars), snap(this.tree, p), snap(next || this.tree, p), snap(this.tree, [])); }
  walk(p, f) { let r = this.rules; const vars = {}; f(r, vars, []); for (let i = 0; i < p.length; i++) { const w = Object.keys(r).find((k) => k[0] === '$'); if (p[i] in r) r = r[p[i]]; else if (w) { vars[w] = p[i]; r = r[w]; } else return null; f(r, vars, p.slice(0, i + 1)); } return [r, vars]; }
  can(kind, p, next) { let ok = false; this.walk(p, (r, v, at) => { if (r[kind] !== undefined && this.ev(r[kind], v, at, next)) ok = true; }); return ok; }
  valid(p, next) { let ok = true; const one = (r, v, at) => { if (r['.validate'] !== undefined && get(next, at) !== null && !this.ev(r['.validate'], v, at, next)) ok = false; }; this.walk(p, one); return ok; }
  async fetch(url, o) { busy++; try { return await this.answer(url, o); } finally { busy--; } }
  async answer(url, o) {
    const m = (o && o.method) || 'GET', p = url.split('.com/')[1].replace('.json', '').split('/'); this.log.push(m + ' ' + p.join('/')); await pause(1); if (this.down) throw new Error('no network');
    const res = (status, v) => ({ ok: status === 200, status, json: async () => v });
    if (m === 'GET') return this.can('.read', p) ? res(200, JSON.parse(JSON.stringify(get(this.tree, p)))) : res(401);
    const next = JSON.parse(JSON.stringify(this.tree)); let t = next; for (const k of p.slice(0, -1)) t = t[k] = t[k] && typeof t[k] === 'object' ? t[k] : {}; t[p[p.length - 1]] = m === 'DELETE' ? null : clean(JSON.parse(o.body));
    const n2 = clean(next) || {}; if (!this.can('.write', p, n2) || !this.valid(p, n2)) return res(401); this.tree = n2; return res(200);
  }
}
function phone(db, host) {
  const box = {}, ctx = { console, Math, setTimeout, clearTimeout, Date, URLSearchParams, TextEncoder, crypto: globalThis.crypto, location: { hostname: host || 'oldfieldadamg.github.io', search: '' }, navigator: { onLine: true }, localStorage: { getItem: (k) => (k in box ? box[k] : null), setItem: (k, v) => { box[k] = String(v); } }, fetch: (u, o) => db.fetch(u, o) };
  vm.createContext(ctx); vm.runInContext(['config.js', 'storage.js', 'meta.js', 'pin.js'].map(read).join('\n;\n') + "\n;CONFIG.leaderboard.remoteUrl = 'https://x.firebaseio.com'; this.M = Meta; this.P = Pin;", ctx);
  const M = ctx.M; return { M, P: ctx.P, box, use: async (n) => { M.use(n); await wait(90); }, earn: async (b) => { M.p.brains += b; M.p.runs++; M.save(); await wait(440); } };
}
const put = (db, p, v) => db.fetch('https://x.com/' + p + '.json', v === undefined ? { method: 'DELETE' } : { method: 'PUT', body: JSON.stringify(v) }).then((r) => r.ok);
const see = (db, p) => db.fetch('https://x.com/' + p + '.json').then((r) => r.ok);

async function newName() {
  const db = new Db(RULES), a = phone(db); await a.use('Talon 7'); check('a free name asks for a PIN', a.M.pinState === 'new' && a.P.shouldAsk());
  await a.earn(40); check('without a PIN nothing goes online', !db.log.some((l) => !l.startsWith('GET')) && a.M.p.brains === 40);
  check('setting the PIN saves the progress so far', await a.M.setPin('1234') === 'ok' && a.M.pinState === 'ok'); await wait(20);
  const v = db.tree.vault['talon-7'], sec = Object.keys(v)[0]; check('it is online, under a secret address', v[sec].brains === 40 && /^[0-9a-f]{32}$/.test(sec) && !JSON.stringify(db.tree).includes('1234') && db.tree.claimed['talon-7'] === true);
  await a.earn(5); check('later progress follows by itself', db.tree.vault['talon-7'][sec].brains === 45);
  const b = phone(db); await b.use('talon 7'); check('another phone must enter the PIN', b.M.pinState === 'locked' && b.M.p.brains === 0);
  await b.earn(3); check('and cannot write without it', db.tree.vault['talon-7'][sec].brains === 45);
  check('a wrong PIN is refused', await b.M.setPin('9999') === 'wrong' && b.M.pinState === 'locked' && Object.keys(db.tree.vault['talon-7']).length === 1);
  check('the right PIN brings the progress', await b.M.setPin('1234') === 'ok' && b.M.p.brains === 45); await b.earn(10);
  await a.use(''); await a.use('Talon 7'); check('both phones stay in step, without asking again', a.M.pinState === 'ok' && a.M.p.brains === 55 && !a.P.shouldAsk());
  // ---- somebody without the PIN talks to the database directly
  const good = { brains: 1, rev: 9e15 }, fake = 'f'.repeat(32);
  check('nobody can list the names or addresses', !(await see(db, 'vault')) && !(await see(db, 'vault/talon-7')) && !(await see(db, 'claimed')));
  check('nobody can add a second PIN', !(await put(db, 'vault/talon-7/' + fake, good)));
  check('nobody can erase or replace a name', !(await put(db, 'vault/talon-7')) && !(await put(db, 'vault/talon-7', { [fake]: good })) && !(await put(db, 'vault', {})) && !(await put(db, 'claimed/talon-7')) && !(await put(db, 'claimed/talon-7', false)));
  check('even the owner cannot erase by accident', !(await put(db, 'vault/talon-7/' + sec)) && !(await put(db, 'vault/talon-7/' + sec, { rev: 1 })) && db.tree.vault['talon-7'][sec].brains === 55);
  check('a name cannot be blocked without a save', !(await put(db, 'claimed/victim', true)) && !(await put(db, 'vault/victim/short', good)));
  check('scores still work', await put(db, 'scores/a1', { name: 'Bo', sec: 5 }) && !(await put(db, 'scores/a1', { name: 'Bo', sec: 6 })));
}
async function oldSaves() {
  const save = { brains: 300, up: { speed: 2 }, chars: { survivor: 1, ninja: 1 }, sel: 'ninja', runs: 12, rev: 1000, stage: 'yard' };
  let db = new Db(OLD, { saves: { bo: save } }), a = phone(db); await a.use('Bo'); check('before the rules are published it works as before', a.M.pinState === 'old' && a.M.p.brains === 300 && !a.P.shouldAsk() && a.M.syncStatus === 'shared');
  await a.earn(20); check('and saves as before', db.tree.saves.bo.brains === 320);
  db.rules = RULES; await a.earn(5); check('rules published while playing: nothing is lost', a.M.p.brains === 325 && db.tree.saves.bo.brains === 320);
  await a.use(''); await a.use('Bo'); check('next time it asks for a PIN, progress still there', a.M.pinState === 'new' && a.M.p.brains === 325); await a.M.setPin('0007'); check('PINs may start with zeros', Object.values(db.tree.vault.bo)[0].brains === 325);
  db = new Db(RULES, { saves: { bo: save } }); const c = phone(db); await c.use('bo'); check('an old online save shows up on a new phone and can be claimed', c.M.p.brains === 300 && c.M.p.sel === 'ninja' && await c.M.setPin('5555') === 'ok' && Object.values(db.tree.vault.bo)[0].brains === 300);
  check('old saves are read only now', !(await put(db, 'saves/bo', { brains: 0, rev: 9e15 })));
}
async function awkward() {
  const db = new Db(RULES), a = phone(db), b = phone(db); await a.use('Ann'); await b.use('Ann'); await a.M.setPin('1111'); check('two at once: the second one is told', await b.M.setPin('2222') === 'taken' && b.M.pinState === 'locked' && Object.keys(db.tree.vault.ann).length === 1);
  const c = phone(db); db.down = true; await c.use('Cy'); await c.earn(9); check('no signal: play goes on, saved on the device', c.M.syncStatus === 'offline' && c.M.p.brains === 9 && await c.M.setPin('1212') === 'offline'); db.down = false;
  await c.earn(1); check('back in range it finds its way', c.M.pinState === 'new'); await c.M.setPin('1212'); db.down = true; await c.earn(5); db.down = false; await c.use(''); await c.use('Cy'); await wait(450); check('progress made without signal goes up later', Object.values(db.tree.vault.cy)[0].brains === 15, Object.values(db.tree.vault.cy)[0].brains);
  delete db.tree.vault.cy; delete db.tree.claimed.cy; await c.use(''); await c.use('Cy'); check('PIN reset in the console: asks for a new one, progress kept', c.M.pinState === 'new' && c.M.p.brains === 15 && await c.M.setPin('3434') === 'ok');
  const d = phone(db); await d.use('Dee'); const real = db.fetch.bind(db); db.fetch = (u, o) => (/claimed/.test(u) && o ? Promise.reject(new Error('x')) : real(u, o)); await d.M.setPin('1000'); await wait(20); db.fetch = real; await d.earn(8);
  const e = phone(db); await e.use('Dee'); check('the name marker got lost: the right PIN still never overwrites', await e.M.setPin('1000') === 'ok' && e.M.p.brains === 8);
  const w = phone(db); await w.use(''); check('no name: never asks, never connects', w.M.pinState === '' && !w.P.shouldAsk() && await w.M.setPin('1234') === 'offline');
  const n = db.log.length, t = phone(db, 'localhost'); await t.use('Tess'); check('a test copy never sets a PIN', await t.M.setPin('1234') === 'test' && !db.log.slice(n).some((l) => !l.startsWith('GET')));
  const s = phone(db); await s.use('Ann'); await s.earn(2); await s.earn(2); await a.earn(70); check('a stranger\'s few brains never replace the owner\'s', await s.M.setPin('1111') === 'ok' && s.M.p.brains === 70 || s.M.p.brains === 70, s.M.p.brains);
}
async function screen() {
  const db = new Db(RULES), a = phone(db); await a.use('Eve'); const P = a.P, type = (t) => { for (const k of t) P.key(k); }; P.open('story');
  type('12'); P.key('del'); type('234'); check('typed twice', P.first === '1234' && !P.busy); type('1235'); check('two different PINs start over', !P.first && /not the same/.test(P.msg)); type('12341234'); for (let i = 0; i < 60 && P.busy; i++) await wait(20); check('the screen sets the PIN', P.done && a.M.pinState === 'ok');
  const b = phone(db); await b.use('Eve'); b.P.open(''); for (let n = 0; n < 5; n++) { for (const k of '0000') b.P.key(k); for (let i = 0; i < 60 && b.P.busy; i++) await wait(20); } b.P.key('1'); check('five wrong PINs: 30 seconds of rest', b.P.waitTill > Date.now() && b.P.digits === '');
  b.P.skip(); check('NOT NOW is remembered', !b.P.shouldAsk() && b.M.pinState === 'locked');
}
(async () => {
  if ((process.env.SHARD || '0/1').split('/')[0] === '0') await Promise.all([newName, oldSaves, awkward, screen].map((f) => f().catch((e) => check(f.name + ' (no exception)', false, e.stack.split('\n').slice(0, 4).join(' | ')))));
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exitCode = fail ? 1 : 0;
})();

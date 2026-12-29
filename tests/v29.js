// V29 checks: node tests/v29.js  (start screen, the campaign page, its two missions, and that the normal game is left alone)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n'), there = (f) => fs.existsSync(path.join(__dirname, '..', f));
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); };
const [SI, SN] = (process.env.SHARD || '0/1').split('/').map(Number); let partN = 0;
const safe = async (name, fn) => { if (partN++ % SN !== SI) return; try { await fn(); } catch (e) { check(name + ' (no exception)', false, e.stack.split('\n').slice(0, 4).join(' | ')); } };
const V25 = read('tests/v25.js'), cut = (a, b) => { const i = V25.indexOf(a), j = V25.indexOf(b, i); if (i < 0 || j < 0) throw new Error('v25.js changed: ' + a); return V25.slice(i, j); };
const { world } = new Function('read', 'vm', 'globalThis', cut('const FILES = ', 'const cover = ') + cut('  const world = () => {', '\n  };\n') + '\n  };\nreturn { app, world };')(read, vm, globalThis);
const camp = () => { const W = world(); for (const f of ['campus-data', 'campus', 'names', 'mod', 'escort', 'jobs', 'night', 'power', 'rescue', 'final', 'stars']) W.run(read('campaign/' + f + '.js').replace(/^'use strict';/, '')); return W; };
const mission = (W, m) => { W.run("Invite.mission = '" + m + "'"); const r = W.run('defaultRun()'); r.stage = 'campus'; const g = W.run('newGame')(r); W.run('Invite').setup(g); g.mode = 'playing'; return g; };
const still = { mx: 0, my: 0, firing: false, aim: null, aimDown: false, special: false, sprint: false };

(async () => {
  await safe('files', () => {
    const sw = read('sw.js'), ix = read('index.html'), cp = read('campaign.html'), app = read('campaign/app.js') + read('campaign/decks.js'), miss = [], off = [];
    const used = [...(ix + cp).matchAll(/(?:src="|href="|url\()([\w./-]+\.(?:js|jpg|html))[")]/g)].map((m) => m[1]).concat([...app.matchAll(/script\('([^']+)'\)/g)].map((m) => m[1]), fs.readdirSync(path.join(__dirname, '../campaign')).map((f) => 'campaign/' + f), fs.readdirSync(path.join(__dirname, '../assets/campaign')).map((f) => 'assets/campaign/' + f));
    for (const f of new Set(used)) { if (!there(f)) miss.push(f); if (!sw.includes("'" + f + "'")) off.push(f); }
    check('every file of the start screen and the campaign exists', used.length > 60 && !miss.length, miss.join()); check('and works offline', !off.length, off.join());
    const gone = [...sw.matchAll(/'([\w./-]+\.(?:js|jpg|html|png|webp|json))'/g)].map((m) => m[1]).filter((f) => !there(f)); check('nothing in the offline list is missing (one missing file would stop the update)', !gone.length, gone.join());
    const faces = [...app.matchAll(/\['([a-z]+\d?)', '[A-Z][A-Za-z ]*'\]/g)].map((m) => m[1]); check('every portrait on the squad cards exists', faces.length >= 15 && faces.every((f) => there('assets/campaign/pt-' + f + '.jpg')), faces.filter((f) => !there('assets/campaign/pt-' + f + '.jpg')).join());
  });
  await safe('names', () => {
    const W = camp(), names = [...new Set(W.run('CAMPUS').b.map((b) => b.n).filter(Boolean))], ours = ['Library', 'Student Center', 'Parking Deck', 'Dining Hall', 'Nap Hall', 'Long Hall', 'Marble Hall', 'Monday Hall', 'Chalk Hall', 'Moose Hall', 'Paper Hall', 'Button Hall', 'Rock Hall', 'Echo Hall', 'Stapler Hall', 'Paint Hall', 'Gear Hall', 'Second Nap Hall'];
    check('only made-up building names', names.length === 18 && names.every((n) => ours.includes(n)), names.filter((n) => !ours.includes(n)).join()); check('the map credit is there', /OpenStreetMap contributors/.test(read('campaign.html')));
  });
  await safe('normal game', () => {
    const W = world(), src = read('ai.js'); check('no campaign code is loaded', W.run("typeof CAMPUS + typeof Invite") === 'undefinedundefined'); check('the new squad moves are for the campaign only', /const tv = g\.invite \? squadTravel/.test(src) && /if \(g\.invite && !h\.trapped/.test(src));
    const r = W.Meta.runConfig(); r.stage = 'quad'; const g = W.run('newGame')(r), up = W.run('updateGame'); for (let i = 0; i < 600; i++) { g.p.invuln = 5; if (g.mode === 'levelup') W.run('chooseUpgrade')(g, 0); up(g, 1 / 60, still); } check('a normal run plays', g.t > 5 && !g.invite, g.t.toFixed(1));
    const ix = read('index.html'), re = new RegExp(/if \(\/(\[\?&\][^/]+)\/\.test\(location\.search\)\) return;/.exec(ix)[1]); check('event, seed, board and dev links skip the start screen, others see it', ['?event', '?seed=Z13-X', '?board', '?dev', '?event&seed=Z13-X'].every((q) => re.test(q)) && !re.test('') && !re.test('?3d'));
  });
  await safe('saves', () => {
    const js = /<script>\n(    window\.CAMPUS_HOLD[\s\S]*?)<\/script>/.exec(read('campaign.html'))[1], real = { 'hvz-xmas-meta-v1': 'upgrades', 'hvz-run-v1': 'run', hvzSeeds: 'seeds', other: 'x' }, L = { getItem: (k) => (k in real ? real[k] : null), setItem: (k, v) => { real[k] = v; }, removeItem: (k) => { delete real[k]; } }, win = { localStorage: L };
    new Function('window', js)(win); const S = win.localStorage; check('the campaign does not see upgrades or a saved run', S.getItem('hvz-xmas-meta-v1') === null && S.getItem('hvz-run-v1') === null);
    for (const k of ['hvz-xmas-meta-v1', 'hvz-run-v1', 'hvzSeeds']) { S.setItem(k, 'new'); S.removeItem(k); } check('and cannot change them', real['hvz-xmas-meta-v1'] === 'upgrades' && real['hvz-run-v1'] === 'run' && real.hvzSeeds === 'seeds'); S.setItem('other', 'y'); check('settings are shared', real.other === 'y' && S.getItem('other') === 'y');
    check('no scores or statistics leave the campaign', /Store\.postRemote = Store\.postStats = \(\) => \{\}/.test(read('campaign.html')));
  });
  await safe('missions', () => {
    const W = camp(), up = W.run('updateGame'), go = (g, s) => { for (let i = 0; i < s * 60; i++) { g.p.invuln = 5; if (g.mode === 'levelup') W.run('chooseUpgrade')(g, 0); up(g, 1 / 60, still); } };
    let g = mission(W, 'supply'); check('mission 1: 25 people in five squads, 15 crates, slower pace', g.humans.length === 24 && g.invite.squads.length === 5 && g.scn.crates.length === 15 && W.run('CONFIG').player.speed === 112); go(g, 60); check('mission 1: the squads bring crates home', g.scn.got > 0 && !g.invite.over, g.scn.got);
    g = mission(W, 'escort'); check('mission 2: a cart and 20 people, one squad is late', g.scn.id === 'cart' && g.humans.length === 19 && g.invite.squads.filter((q) => q.troll).length === 1); go(g, 60); check('mission 2: the cart rolls', g.scn.s > 100, Math.round(g.scn.s));
  });
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();

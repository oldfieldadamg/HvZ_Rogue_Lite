// V28 checks: node tests/v28.js  (new props on the maps, their 2D pictures, recorded music, offline files)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else fail++; console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : '')); };
const [SI, SN] = (process.env.SHARD || '0/1').split('/').map(Number); let partN = 0;
const safe = async (name, fn) => { if (partN++ % SN !== SI) return; try { await fn(); } catch (e) { check(name + ' (no exception)', false, e.stack.split('\n').slice(0, 4).join(' | ')); } };
const V25 = read('tests/v25.js').replace(/\r\n/g, '\n'), cut = (a, b) => { const i = V25.indexOf(a), j = V25.indexOf(b, i); if (i < 0 || j < 0) throw new Error('v25.js changed: ' + a); return V25.slice(i, j); };
const { world } = new Function('read', 'vm', 'globalThis', cut('const FILES = ', 'const cover = ') + cut('  const world = () => {', '\n  };\n') + '\n  };\nreturn { app, world };')(read, vm, globalThis);

(async () => {
  await safe('props', () => {
    const W = world(), P = W.run('PROPS'), src = read('world3d-props.js') + ' lakeA( lakeB( press( gazebo(', few = [], solid = [], stuck = [], kinds = new Set();
    for (const st of W.run('STAGES.concat(EXTRA_STAGES)')) {
      const r = W.Meta.runConfig(); r.stage = st.id; const g = W.run('newGame')(r);
      for (const [k, n] of P[st.id] || []) { kinds.add(k); if (g.obstacles.filter((o) => o.kind === k).length < n) few.push(st.id + ' ' + k); }
      if (g.obstacles.some((o) => o.prop && !(o.bw > 0 && o.bh > 0 && isFinite(o.bx + o.by)))) solid.push(st.id);
      if (g.obstacles.some((o) => o.prop && g.p.x > o.bx - g.p.r && g.p.x < o.bx + o.bw + g.p.r && g.p.y > o.by - g.p.r && g.p.y < o.by + o.bh + g.p.r)) stuck.push(st.id);
    }
    check('every map has its new props', kinds.size >= 20 && !few.length, kinds.size + ' kinds ' + few); check('they are solid cover', !solid.length, solid.join()); check('nobody starts inside one', !stuck.length, stuck.join());
    check('each has a 3D model', [...kinds].every((k) => new RegExp('\\b' + k + '\\(').test(src)), [...kinds].filter((k) => !new RegExp('\\b' + k + '\\(').test(src)).join());
    const art = read('stagedraw.js'), i = art.indexOf('const PROP_ART'), A = new Function(art.slice(i, art.indexOf('};', i) + 2) + 'return PROP_ART;')(); check('each has a picture for the 2D view', [...kinds].every((k) => A[k] && A[k].length), [...kinds].filter((k) => !A[k]).join());
  });
  await safe('music', () => {
    const src = read('audio.js'), box = { window: {}, document: {}, console, performance, Math, Object, CONFIG: { audio: { volume: 50, sfx: 50 } }, Theme: { xmas: false } }; vm.createContext(box);
    const M = vm.runInContext(src + '\n;Music', box), T = M.TRACKS; for (const id in M.SONGS) M.songs[id] = Object.assign(M.SONGS[id], { id }); for (const id in T) M.songs[id] = Object.assign({ id }, T[id]);
    const gone = Object.values(T).filter((t) => !fs.existsSync(path.join(__dirname, '../assets/music', t.file + '.mp3'))); check('every recorded track is there', Object.keys(T).length >= 6 && !gone.length, gone.map((t) => t.file).join());
    check('every track names its author, and the README too', Object.values(T).every((t) => t.by && read('README.md').includes(t.by)));
    M.playlist = M.themed(); M.plIdx = 0; M.song = M.songs.foam; const seen = new Set(); let bad = 0; for (let i = 0; i < 40; i++) { M.advance(); if (M.song.file) bad++; seen.add(M.song.id); } check('without signal: our own songs keep playing', !bad && seen.size >= 5, [...seen].join());
    M.blobs.chase = 'x'; let hit = 0; for (let i = 0; i < 40; i++) { M.advance(); if (M.song.id === 'chase') hit++; } check('a track that arrived gets its turn', hit > 0, hit);
    box.Theme.xmas = true; const X = M.themed(); check('Christmas keeps the carols', X.includes('jingle') && X.filter((id) => T[id]).every((id) => T[id].winter), X.filter((id) => T[id]).join());
  });
  await safe('dev menu', () => {
    const W = world(), D = W.run('Dev'), r = W.Meta.runConfig(); r.stage = 'quad'; const g = W.run('newGame')(r), n = g.obstacles.filter((o) => o.prop).length, seen = new Set(); let far = 0;
    D.tab = 'new'; check('both V28 buttons are on the NEW tab', ['v28p', 'v28s'].every((id) => D.buttons(g).some((b) => b.id === id)));
    for (let i = 0; i < n; i++) { D.act('v28p', g, {}); const o = g.obstacles.filter((q) => q.prop)[D.propI]; seen.add(o); if (Math.hypot(g.p.x - o.bx - o.bw / 2, g.p.y - o.by - o.bh / 2) > 260) far++; } check('the button visits every new prop', seen.size === n && !far && g.dev, n + ' props, far ' + far);
  });
  await safe('offline', () => {
    const sw = read('sw.js'), main = read('main.js'); check('the new files work offline', ["'world3d-mood.js'", "'world3d-props.js'"].every((f) => sw.includes(f) && main.includes(f)) && sw.includes("'assets/props.webp'"));
    check('music is not part of the first download, and an update keeps it', !/assets\/music/.test(sw) && sw.includes('hvz-z13-music'));
  });
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();

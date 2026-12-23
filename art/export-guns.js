// Writes the game's own 3D blasters (world3d-guns.js) to art/guns.json, so Blender can put them in the characters' hands.
const fs = require('fs'), vm = require('vm'), path = require('path'), R = path.join(__dirname, '..');
const box = { console, self: {}, performance }; box.window = box.globalThis = box; vm.createContext(box);
for (const f of ['lib/three.min.js', 'world3d-guns.js']) vm.runInContext(fs.readFileSync(path.join(R, f), 'utf8'), box);
const T = box.THREE || box.T || box.self.THREE, out = {}; let list = [];
const paint = (g, hex) => { if (g.index) g = g.toNonIndexed(); return { p: Array.from(g.attributes.position.array, (x) => +x.toFixed(3)), c: hex }; };
const merge = (l) => { list.push(l); const n = l.reduce((s, q) => s + q.p.length / 3, 0); let m = 0; l.forEach((q) => { for (let i = 0; i < q.p.length; i += 3) m = Math.max(m, q.p[i]); }); return { computeBoundingBox() {}, boundingBox: { max: { x: m } }, attributes: { position: { count: n } } }; };
box.__p = paint; box.__m = merge; box.__T = T; const G = vm.runInContext('World3DGuns(__T, __p, __m)', box);
Object.keys(G).forEach((k, i) => { out[k] = list[i]; console.log(k, 'length', G[k].len.toFixed(1), 'tris', G[k].tris); });
fs.writeFileSync(path.join(__dirname, 'guns.json'), JSON.stringify(out));

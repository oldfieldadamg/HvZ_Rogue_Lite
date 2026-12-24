'use strict';
// Pixel-art foam blasters, drawn in the hands at the aim angle (muzzle points right in the maps).
// Looks are based on photos of the real thing: Nerf Jolt (little orange single-shot with the black pull
// handle), Dart Zone Max Outlaw (red and grey revolver), Nerf Stryfe (blue, light blue and grey camo with
// white grip), Project FDL-3 (3D-printed in orange and deep blue), Proton Pack (Rival-ball hopper backpack + hose into a chunky Rival blaster) and
// the MOAB (multi-barrel minigun with a drum, motor box and orange carry handle).
const BLASTERS = (function () {
  const P = {
    k: '#14121c', K: '#2a2838', b: '#2e6fd8', B: '#1f4e9e', w: '#eef2f7', W: '#c9d2de', o: '#ff7a1a', O: '#c75a0c',
    g: '#3a9a4a', G: '#2a6e35', s: '#b8c0cc', S: '#7d8794', y: '#ffd21a', Y: '#e8f23a', p: '#2a2340', P: '#45386a',
    c: '#5cf2ff', r: '#c8102e', R: '#8a0a1e', d: '#3b3f46', D: '#2a2d33', h: '#6b4a2a', e: '#d62828', t: '#ffffff',
    v: '#9a5bd6', V: '#6e3ba3', m: '#1c1c22', a: '#b4b8b0', l: '#6fbcee', T: '#12a9cc', q: '#0b84a3', z: '#b9a4f4', Z: '#9484d6', x: '#5c6d88', n: '#2b36c4', N: '#1b2388',
  };
  // gx, gy = where the hand holds it (grip)
  const MAPS = {
    // OFD Meowser (V19, from the photo): broomhandle pistol - teal frame with the beavertail and square mag well, black
    // "GO MEOW" top and barrel, white side plate, orange sights, trigger and muzzle, and a clear orange Worker Talon mag.
    meowser: { gx: 2, gy: 10, s: 0.78, rows: [
      '......oo...............',
      '.....kkkkk...kkkk..oo..',
      '....kkkkkkoookSkSkkkkoo',
      '...kkkkkkkkkkkkkkkkSkoo',
      '..kwwwwwwwwwwwwwkkSkSoo',
      '..kkkwwwwwwwwwkwkkkkko.',
      '.TkkkwwwwwwwwwwwkkkkO..',
      'TTkkkTTTTTwwwwwT.......',
      '..TTTTTTTTTTTTT........',
      '..TTTo.qTTTTq..........',
      '..kTTo.qTTTTq..........',
      '.kkkTTTTTTTTq..........',
      '.kSk....oOoo...........',
      '.kkk....ooOo...........',
      'kSk.....oOoo...........',
      'kkk......ooOo..........',
      'kk.......oOoo..........'] },
    // Worker Seagull (V19, from the photo): lavender body and stock tube, blue-grey rail, black sights and red dot,
    // foregrip, curved mag, grip and skeleton stock, long clear orange tip.
    seagull: { gx: 11, gy: 10, s: 0.88, rows: [
      '...................k..................',
      '...........kk...kkkk...........kk.....',
      '...........kkxxxkkkkkxxxxxxxxxxkkx....',
      'kk.......zzzzzzzzzzzzzzzzzzzzzzzzzz...',
      'kkzzzzzzzzzzzzzzzzzzkkkkkzzzxxxxxzzooooo',
      'kkzzzzzzzzzzzzzzzzzzzzzzzzzzzxSxSzzooooo',
      'kkkZZZZZZZzzzzzzzzzzzzZZZZZZZZZZZZZ...',
      '.kkk.....zzzzxzzzzzz.........kkkk.....',
      '..kkk....zkkz.xzzzzz.........kkk......',
      '...kkk...kkkz..zkkkk.........kkk......',
      '....kkk..kkkzzzzkkkk........kkk.......',
      '....kkk..kkk.....kkkk.................',
      '....kk...kkk.....kkkk.................',
      '........xxxx......kkkk................',
      '..................kkkk................'] },
    // Jolt (V18, from the photo): all orange, black JOLT on the barrel, grey trigger inside the
    // loop guard, NERF badge on the grip and the black priming T-handle out of the bottom. Tiny.
    jolt: { gx: 4, gy: 8, s: 0.75, rows: [
      '...OooO.......o.',
      '...ooooooooooooo',
      '...oooookokokkoo',
      '...OoooooooooOOo',
      '...ooooOsSs..o..',
      '...ooooOsSs..o..',
      '..ooooo.sSs..o..',
      '..okkkoooooooO..',
      '..kokkoO........',
      '.ooooooo........',
      '.oooooO.........',
      '.oOoooooO.......',
      'kkOoooooO.......',
      '..kkkkkkk.......',
      '..kk....kk......',
      '.kkk.....k......',
      'kkkkk...........'] },
    // Outlaw (V18): Dart Zone Max revolver - red top slide, side panel and cylinder, light grey frame with
    // the slotted barrel shroud, grey hammer, orange trigger and orange muzzle.
    outlaw: { gx: 3, gy: 9, s: 0.95, rows: [
      '....WWrrrrrrrrrrrrrrr.o.',
      '...WwWWWWrrrrrrrrrrrroo.',
      'SSWWWWWWWRrrrrRkwkwkWooo',
      '...rrrrrrRrrrrRwkwkwWooo',
      '...rwrwrrRrrrrRWkWkWWoo.',
      '...rrrrrrRrrrrRWWWWWWW..',
      '...WWWWWooRRRRWWrrrrrr..',
      '..WWWWWWWWWWWWW.RRRRRR..',
      '..WWWWooWW.WW...........',
      '.WSWSWoo.W.SW...........',
      '.SWSWSWWWW..............',
      'WSWSW...................',
      'SWSWW...................',
      'WWWW....................'] },
    // Stryfe (V18): blue / light blue / grey camo with the white stripe, white grip and stock lug,
    // orange jam door, orange trigger, light blue mag well, orange barrel and lower rail.
    stryfe: { gx: 3, gy: 9, rows: [
      '....wwwwwww.............',
      'www.aaaabbboooooo.ww....',
      'wwwaaaaabbboOoOobaaaa...',
      'wwwbaaaabbbbbbbbbaaaabb.',
      '...bwwwwwbbbbbbbwwwaabbo',
      '...bbbbbwwwwwwwwbbbaaboo',
      '.wwwwbbbbbblllwwwbbbbooo',
      '.wwwwoo.wwllllbbwwbbbbo.',
      '..www.o.wwlkklbbaaaaoo..',
      '.wwwwwwwwolllabooooo....',
      '.wWw......lwaab.........',
      '.wWww.....wlaab.........',
      'wWww......bbbbb.........',
      'www.....................'] },
    // FDL-3 (V18): 3D-printed in orange and deep blue - long orange top rail, orange side box and front plates,
    // blue body, grip and angled fore-grip, orange skeleton guard and orange mag.
    fdl3: { gx: 3, gy: 8, rows: [
      '....o..kooooooooooooooooo...',
      '..nnnnnnnnnnnnnooooooooooo..',
      '..nnnnnnnNnNnNnooOoOoooooooo',
      'nnoooooooooooooooooooooooooo',
      'nnoOOOOOOOOOOOonnnnnnnnooooo',
      'n.oooooooooooooooooonnnnnnoo',
      '.nnnnnnoooonnnnoooooooooooo.',
      '..nnnno..nonnnnoooooooooo.n.',
      '..nnnno.nnonnnnnnnnnnnnnnn..',
      '..nnnoooooonnnnnnnnnnnnnn...',
      '..nnn.....ono..oooooo.nnn...',
      '.nnnn....oo....oOOOOo.nn....',
      '.nnn....oo.....oOOOOo.......',
      '.nnnoooooo.....oooooo.......',
      '.nn............ooooooo......'] },
    proton: { gx: 7, gy: 6, rows: [
      '......ddddddddd.........',
      '....ddDDDDDDDDDdd.......',
      'dd.ddrrrrrrrrrrrdddddddk',
      'ddddDDDDDDDDDDDDDDDDDDDk',
      'ddddddddddddddddddDDDDDk',
      '..ddddrrdkDDDk.dddddddd.',
      '...ddddkdd.kDk..........',
      '....dddk...kDk..........',
      '....DDD....kkk..........'] },
    moab: { gx: 10, gy: 7, rows: [
      '.......ooooooooo..................',
      '.......o.......o..................',
      '...dddddddddddddddd...............',
      '..dDDDDDDDDDDDDDDDDdssssssssssssssk',
      'ddDrrrrrrrrrrrrrrrDdSSSSSSSSSSSSSSk',
      'dddDDDDDDDDDDDDDDDDdssssssssssssssk',
      '..dddddddddddddddddSSSSSSSSSSSSSSSk',
      '...dddKkddddddddddddsssssssssssssk',
      '....ddKk.ddddddd..................',
      '.........dDDDDDd..................',
      '.........dDrrDDd..................',
      '..........ddddd...................'] },
  };
  // Every foam blaster has an orange tip: paint the last 2 pixels of each row that reaches the muzzle.
  for (const id of ['proton', 'moab']) {
    const m = MAPS[id], W = Math.max(...m.rows.map((r) => r.length));
    m.rows = m.rows.map((r) => {
      const last = r.replace(/\.+$/, '').length;
      if (last < W - 1) return r;
      return r.slice(0, last - 2) + 'oo' + r.slice(last);
    });
  }
  // MOAB barrels spin: a second frame with the barrel bands shifted
  MAPS.moab2 = { gx: MAPS.moab.gx, gy: MAPS.moab.gy, rows: MAPS.moab.rows.map((r, j) => (j >= 3 && j <= 7 ? r.replace(/[sS]/g, (ch, i) => ((i + j) % 2 ? 's' : 'S')) : r)) };
  // V18: the photo blasters get a thin dark outline all round, so the white and grey ones stand out on snow
  for (const id of ['jolt', 'outlaw', 'stryfe', 'fdl3', 'meowser', 'seagull']) {
    const m = MAPS[id], W = Math.max(...m.rows.map((r) => r.length)) + 2, src = ['.'.repeat(W)].concat(m.rows.map((r) => ('.' + r).padEnd(W, '.')), ['.'.repeat(W)]);
    m.plain = { rows: m.rows, gx: m.gx, gy: m.gy }; m.gx++; m.gy++;
    m.rows = src.map((r, j) => r.replace(/\./g, (ch, i) => ([[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].some(([a, b]) => src[b] && src[b][a] && src[b][a] !== '.') ? 'k' : '.')));
  }
  const cache = {};
  function canvas(id) {
    if (cache[id]) return cache[id];
    const m = MAPS[id], w = Math.max(...m.rows.map((r) => r.length)), h = m.rows.length;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    m.rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const col = P[row[i]]; if (col) { x.fillStyle = col; x.fillRect(i, j, 1, 1); } } });
    return (cache[id] = c);
  }
  return {
    has: (id) => !!MAPS[id],
    map: (id) => MAPS[id] && { rows: MAPS[id].rows, gx: MAPS[id].gx, gy: MAPS[id].gy, pal: P },   // for the 3D view
    // (x, y) = hand position, a = aim angle, k = pixel scale, kick = 0..1 recoil
    draw(ctx, id, x, y, a, k, kick, firing) {
      if (!MAPS[id]) return;
      const mid = id === 'moab' && firing && Math.floor(performance.now() / 45) % 2 ? 'moab2' : id;
      const m = MAPS[mid], cv = canvas(mid); k *= m.s || 1;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      if (Math.cos(a) < 0) ctx.scale(1, -1);         // keep it upright when aiming left
      ctx.translate(-(kick || 0) * 0.8, 0);            // V27: foam blasters barely recoil
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cv, -m.gx * k, -m.gy * k, cv.width * k, cv.height * k);
      ctx.restore();
    },
    // side view fitted into a w x h box, centred (HUD)
    icon(ctx, id, x, y, w, h) {
      const cv = canvas(id), k = Math.min(w / cv.width, h / cv.height), o = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cv, x - cv.width * k / 2, y - cv.height * k / 2, cv.width * k, cv.height * k); ctx.imageSmoothingEnabled = o;
    },
    // muzzle position (for flashes)
    muzzle(id, x, y, a, k) { const m = MAPS[id]; if (!m) return { x, y }; k *= m.s || 1; const L = (Math.max(...m.rows.map((r) => r.length)) - m.gx) * k; return { x: x + Math.cos(a) * L, y: y + Math.sin(a) * L }; },
  };
})();

// Proton Pack: hopper backpack full of yellow Rival balls, worn behind the player, hose to the blaster
function drawProtonPack(ctx, x, y, r, a, front) {
  const bx = x - Math.cos(a) * r * 0.7, by = y - 2 - Math.sin(a) * r * 0.5;
  if (!front) {
    ctx.fillStyle = '#2a2d33'; ctx.fillRect(Math.round(bx - 9), Math.round(by - 12), 18, 20);
    ctx.fillStyle = '#3b3f46'; ctx.fillRect(Math.round(bx - 8), Math.round(by - 11), 16, 8);
    ctx.fillStyle = 'rgba(255,240,140,0.55)'; ctx.fillRect(Math.round(bx - 7), Math.round(by - 10), 14, 6);   // see-through hopper
    for (let i = 0; i < 6; i++) { ctx.fillStyle = '#ffd21a'; ctx.fillRect(Math.round(bx - 6 + (i % 3) * 4), Math.round(by - 9 + Math.floor(i / 3) * 3), 3, 3); }
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#1a1a1a' : '#e8b70a'; ctx.fillRect(Math.round(bx - 8 + i * 4), Math.round(by + 3), 4, 3); }   // hazard stripe
    return;
  }
  const hx = x + Math.cos(a) * r * 0.9, hy = y - 2 + Math.sin(a) * r * 0.9;           // ribbed hose
  ctx.strokeStyle = '#1e2126'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx, by + 4);
  ctx.quadraticCurveTo((bx + hx) / 2 - Math.sin(a) * 10, (by + hy) / 2 + 10, hx, hy); ctx.stroke();
  ctx.strokeStyle = '#4a4f58'; ctx.lineWidth = 1; ctx.setLineDash([2, 2]); ctx.stroke(); ctx.setLineDash([]);
}

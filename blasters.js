'use strict';
// Pixel-art foam blasters, drawn in the hands at the aim angle (muzzle points right in the maps).
// Looks are based on the real thing: Nerf Jolt (stubby blue single-shot with the orange pull tab),
// Dart Zone Outlaw (hammer revolver with a 6-dart cylinder), Nerf Stryfe (white/blue flywheel SMG
// with the hump and a vertical mag), Project FDL-3 (long 3D-printed galaxy-purple rifle with an
// OLED screen), Proton Pack (Rival-ball hopper backpack + hose into a chunky Rival blaster) and
// the MOAB (multi-barrel minigun with a drum, motor box and orange carry handle).
const BLASTERS = (function () {
  const P = {
    k: '#14121c', K: '#2a2838', b: '#2e6fd8', B: '#1f4e9e', w: '#eef2f7', W: '#c9d2de', o: '#ff7a1a', O: '#c75a0c',
    g: '#3a9a4a', G: '#2a6e35', s: '#b8c0cc', S: '#7d8794', y: '#ffd21a', Y: '#e8f23a', p: '#2a2340', P: '#45386a',
    c: '#5cf2ff', r: '#c8102e', R: '#8a0a1e', d: '#3b3f46', D: '#2a2d33', h: '#6b4a2a', e: '#d62828', t: '#ffffff',
    v: '#9a5bd6', V: '#6e3ba3', m: '#1c1c22',
  };
  // gx, gy = where the hand holds it (grip)
  const MAPS = {
    // OFD Meowser (ZTDM): little flywheel "broomhandle" pistol - box mag in front of the trigger,
    // black body, orange top rail and muzzle, round grip raked back.
    meowser: { gx: 3, gy: 5, rows: [
      '...kkkkkkkkkkk.....',
      '..koooooooooooookoo',
      '..kmmmmmmmmmmmmmkoo',
      '..kmmkyykmmmmmmk...',
      '..kmmkyyk.kkkkk....',
      '.kmmk.kkSk.........',
      'kmmmk..Sk..........',
      'kmmk...............',
      'kkk................'] },
    // Worker Seagull (ZTDM): purple springer carbine - long body, priming handle on top, stock, orange tip.
    seagull: { gx: 9, gy: 5, rows: [
      '.........kkkkkk..............',
      '........kSSSSSSk.............',
      'kkkk...kkkkkkkkkkkkkkkkkkkkoo',
      'kVVvkkkvvvvvvvvvvvvvvvvvvvvoo',
      'kVvvvvvvvvvVVVVVVVVVVvvvvvkoo',
      '.kkkvvvkkvvvkkkkkkkkkkkkkkk..',
      '....kkkkSkvvk................',
      '.......kSkVVk................',
      '..........kVVk...............',
      '..........kkkk...............'] },
    // Jolt: stubby blue body, white top stripe, orange priming handle out the back,
    // grey trigger, dark grip with the orange tab, orange barrel ring.
    jolt: { gx: 4, gy: 5, rows: [
      '...kkkkkkkkk...',
      'ookbwwwwwwwbkoo',
      'oOkbbbbbbbbbbOo',
      '..kBBsbbbbBBkoo',
      '...kBsSkkkkkk..',
      '...kKK.Sk......',
      '..kKKk.k.......',
      '..kOOk.........',
      '..kkk..........'] },
    // Outlaw: red/white revolver - hammer, slotted white top slide, big red cylinder,
    // grey grip raked back, orange muzzle.
    outlaw: { gx: 3, gy: 6, rows: [
      '...kk..................',
      '..kRRkkkkkkkkkkkkkkkk..',
      '..kwwwwkwkwkwkwwwwwwwko',
      '.kkRRRRRRRwwwwwwwwwwwoo',
      '.kWRkRkRkRRkkkkkkkkkkoo',
      '..kWRRRRRRk............',
      '..kWWkRSRk.............',
      '..kWWk.kk..............',
      '.kWWk..................',
      '.kWWk..................',
      '.kkk...................'] },
    // Stryfe: white/blue flywheel blaster - grey top rail, orange jam door, grey trigger,
    // dark grip and the straight vertical mag ahead of it, orange muzzle.
    stryfe: { gx: 4, gy: 6, rows: [
      '......kkkkkkkk..........',
      '.....kSSSSSSSSk.........',
      'kkkkkbbbbbbbbbbbbbbbbkoo',
      'kwwwwwwwwwwwwwwwwwwwwwoo',
      'kbBwwwwwoOowwwwwwwbbbkoo',
      '.kbbbbkSkbbbkddkbbbbbk..',
      '..kbbk.Sk...kDdk........',
      '..kKKk......kDdk........',
      '..kKKk......kDdk........',
      '..kkk.......kkkk........'] },
    fdl3: { gx: 11, gy: 5, rows: [
      '...........YYYYYYYY..........',
      'ppp.......pPPPcPPPPpppppppp..',
      'pPPppppppppPPPPPPPPPPPPPPPPkk',
      'pPYPPPPPPPPPPPPPPPPPPPPPPPPPk',
      'pppp..ppppPPPPPPPYYYYYYYPPPk.',
      '.pp.....ppPPYkp.kSSk.........',
      '........ppPpp...kSSk.........',
      '.........ppp....kSSk.........',
      '................kkkk.........'] },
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
  for (const id of ['fdl3', 'proton', 'moab']) {
    const m = MAPS[id], W = Math.max(...m.rows.map((r) => r.length));
    m.rows = m.rows.map((r) => {
      const last = r.replace(/\.+$/, '').length;
      if (last < W - 1) return r;
      return r.slice(0, last - 2) + 'oo' + r.slice(last);
    });
  }
  // MOAB barrels spin: a second frame with the barrel bands shifted
  MAPS.moab2 = { gx: MAPS.moab.gx, gy: MAPS.moab.gy, rows: MAPS.moab.rows.map((r, j) => (j >= 3 && j <= 7 ? r.replace(/[sS]/g, (ch, i) => ((i + j) % 2 ? 's' : 'S')) : r)) };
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
      const m = MAPS[mid], cv = canvas(mid);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      if (Math.cos(a) < 0) ctx.scale(1, -1);         // keep it upright when aiming left
      ctx.translate(-(kick || 0) * 3, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cv, -m.gx * k, -m.gy * k, cv.width * k, cv.height * k);
      ctx.restore();
    },
    // muzzle position (for flashes)
    muzzle(id, x, y, a, k) { const m = MAPS[id]; if (!m) return { x, y }; const L = (Math.max(...m.rows.map((r) => r.length)) - m.gx) * k; return { x: x + Math.cos(a) * L, y: y + Math.sin(a) * L }; },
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

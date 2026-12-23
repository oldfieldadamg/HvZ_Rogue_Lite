'use strict';
// 16-bit style sprite engine. Sprites are drawn as palette-indexed pixel maps (no image files),
// cached as tiny canvases and drawn with smoothing off. Top-down 3/4 view like SNES Zelda /
// Chrono Trigger: dark outline, 3-tone shading, 4-way facing (left = flipped right), 3 walk frames.
// Palette swaps give every zombie type and playable character from the same bodies.
const Sprites = (function () {
  const W = 16, H = 21;
  const mir = (h) => h + h.split('').reverse().join('');
  const rows = (halves) => halves.map(mir);

  // ---- heads (10 rows) ----
  const HUMAN_HEAD = ['.......w', '.....kkh', '....khhh', '...khhhh', '..kwwwww', '..kwwwww', '..ksssss', '..ksesss', '..ksssss', '...ksssd'];
  // V19, normal theme: no Santa hats. BARE = hair, CAP = a cap in the character's own hat colours, GRAD = The Dean
  const BARE_HEAD = ['........', '........', '....kkkk', '...kqqqq', '..kqqqqq', '..kqqqqq', '..kqssss', '..ksesss', '..ksssss', '...ksssd'];
  const CAP_HEAD = ['........', '........', '....kkkk', '...khhhh', '..khhhhh', '..kwwwww', '..ksssss', '..ksesss', '..ksssss', '...ksssd'];
  const GRAD_HEAD = ['........', '..kkkkkk', 'kkhhhhhh', '..kkhhhh', '..khhhhh', '..kqqqqq', '..kqssss', '..ksesss', '..ksssss', '...kqqqd'];
  const HEADS = { h: HUMAN_HEAD, hb: BARE_HEAD, hc: CAP_HEAD, hg: GRAD_HEAD };
  const ZOMBIE_HEAD = ['.....q.q', '....kqqq', '...kqqqq', '..kbbbbb', '..kbbbbb', '..kzzzzz', '..kzezzz', '..kzzzzz', '...kzzdd', '...kzzzz'];
  // ---- body (7 rows) and legs ----
  // 'n' = the orange bandana tied round one upper arm (humans), 'N' = its knot tail sticking out
  const BODY = ['...kkccC', '.kaacccc', 'NknnccCc', '.kaacccc', '.ksscccc', '..kkuuuu', '...kpppp'];
  const LEGS = {
    0: ['...kppp..pppk...', '...kppp..pppk...', '...kooo..oook...', '....kkk..kkk....'],
    1: ['...kppp..pppk...', '...kooo..pppk...', '....kkk..oook...', '.........kkk....'],
  };
  const flipRow = (r) => r.split('').reverse().join('');
  LEGS[2] = LEGS[1].map(flipRow);

  // face tweaks for the side and back views
  function sideRow(front, skin, mark) {                // shift the face to the right: eyes/mouth near the right edge
    return '..k' + skin.repeat(7) + mark + skin.repeat(3) + 'k.';
  }
  function build(kind, dir) {
    const head = (HEADS[kind] || ZOMBIE_HEAD).slice(); if (HEADS[kind]) kind = 'h';
    const skin = kind === 'h' ? 's' : 'z', eyeRow = kind === 'h' ? 7 : 6, mouthRow = kind === 'h' ? 9 : 8;
    let h = rows(head);
    if (dir === 'u') {
      const from = kind === 'h' ? 6 : 5;
      h = rows(head.map((r, i) => (i < from ? r : (i >= 8 ? '...kqqqq' : '..kqqqqq'))));
    } else if (dir === 's') {
      h[eyeRow] = sideRow(h[eyeRow], skin, 'e'); h[mouthRow] = sideRow(h[mouthRow], skin, 'd');
    }
    // the bandana goes round ONE arm only: the left arm of the image from the front, the right one from behind
    const b = rows(BODY), plain = '.kaacccc', tied = BODY[2];
    b[2] = dir === 'u' ? plain + flipRow(tied) : tied + flipRow(plain);
    return { h, b };
  }
  const cache = {};
  function get(kind, palName, pal, dir, frame) {
    const key = kind + '|' + palName + '|' + dir + frame;
    if (cache[key]) return cache[key];
    const parts = build(kind, dir), grid = parts.h.concat(parts.b, LEGS[frame]);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    for (let j = 0; j < grid.length && j < H; j++) {
      const row = grid[j];
      for (let i = 0; i < W; i++) {
        const ch = row[i]; if (!ch || ch === '.') continue;
        const col = pal[ch]; if (!col) continue;
        x.fillStyle = col; x.fillRect(i, j, 1, 1);
      }
    }
    return (cache[key] = c);
  }

  // ---- palettes ----
  const HUMAN = { k: '#16121f', w: '#f4f4f4', h: '#d6303f', H: '#9b1c2a', s: '#ffd2a8', e: '#1c1c2e', d: '#c4745d', c: '#3b7be0', C: '#2b58a6', a: '#2f63bf', n: '#ff8a00', N: '#ffb04a', u: '#3a2a1a', p: '#2d3350', o: '#5a3a22', q: '#6b4423' };
  const CHARS = {
    survivor: {},
    ally0: {}, ally1: { c: '#3fae5a', C: '#2c7d40', a: '#359a4e' }, ally2: { c: '#9a5bd6', C: '#6e3ba3', a: '#8448c0' }, ally3: { c: '#e8c030', C: '#b8921f', a: '#cfa826', h: '#2f8f5b', H: '#1f6a42' },
    ninja: { h: '#2a2a38', H: '#15151f', w: '#c8102e', c: '#33384a', C: '#222634', a: '#2a2e3d', p: '#20222e', o: '#111', q: '#222' },
    sniper: { h: '#4f6b3a', H: '#34492a', w: '#7e9a5d', c: '#55703f', C: '#3c5230', a: '#4a6436', p: '#3a4a2c', o: '#2a2a1c', q: '#3a2c1c' },
    engineer: { h: '#f2c230', H: '#c4981f', w: '#ffe58a', c: '#ff8a1c', C: '#c96a10', a: '#4a5a73', p: '#3b4a63', o: '#5a3a22', q: '#4a3018' },
    // V10 characters
    invictus: { h: '#ff7a1a', H: '#c4560c', w: '#8fd3ff', c: '#ff7a1a', C: '#c4560c', a: '#8fd3ff', p: '#2a3a52', o: '#111', q: '#3a2a1a' },        // mainly orange, light blue sleeves (so the orange arm bandana shows)
    ddw: { h: '#7a3bb8', H: '#4e2180', w: '#ff8a1c', c: '#7a3bb8', C: '#55257f', a: '#6a30a3', s: '#f0c49a', p: '#2e2240', o: '#2a1a0e', q: '#ff8a1c' },   // mainly purple, some orange
    ofd: { h: '#8fd3ff', H: '#5aa8d8', w: '#ff7a1a', c: '#8fd3ff', C: '#5aa8d8', a: '#7cc4f0', p: '#2a3a52', o: '#111', q: '#ff7a1a' },               // mainly light blue, some orange
  };
  // ZTDM: a team-coloured VEST over the shirt (humans keep the orange arm bandana; zombies keep the head bandana
  // and a dimmed vest so you can see which side they came from)
  const TEAMBAND = { red: { c: '#e0393b', C: '#9e2224', u: '#5a1214' }, blue: { c: '#3b7bff', C: '#2148a8', u: '#13285e' } };
  const TEAMZ = { red: { c: '#8a3a3a', C: '#5e2626' }, blue: { c: '#3a527e', C: '#26385a' } };
  const ZOMBIE = { k: '#13201a', z: '#6fbf4f', s: '#6fbf4f', e: '#ff3030', d: '#2a0c0c', c: '#6b5b4a', C: '#4d4035', a: '#566b3d', n: '#566b3d', u: '#2a2018', p: '#3d3a4a', o: '#222', q: '#2a2018', b: '#ff8a00' };
  const ZTYPE = {
    basic: {}, fast: { c: '#8a8a3a', C: '#6a6a2a', a: '#7e9a3d', n: '#7e9a3d' }, noodle: { c: '#c95a9a', C: '#a03c78' },
    shield: { c: '#5f6f86', C: '#44526a' }, spitter: { c: '#3f7f4a', C: '#2c5a35' }, boomer: { c: '#d9a21b', C: '#a77a10' },
    tank: { c: '#ff7a1a', C: '#c2560e', a: '#3d7a37', n: '#3d7a37' },
    sapper: { c: '#8a7a3a', C: '#5e5228', a: '#6b5e2c', u: '#3a2a12', h: '#d9b13b' },
    demon: { z: '#c25454', s: '#c25454', c: '#1a1016', C: '#0d080b', a: '#1a1016', n: '#1a1016', e: '#ffdd00', p: '#1a1016' },
    jack: { c: '#f2ead8', C: '#c9bea4', a: '#7a2a2a', n: '#7a2a2a', u: '#3a2a12', p: '#2a2a3a' },
  };
  const OUT = { z: '#8aa386', s: '#8aa386', b: '#2a2018', e: '#2a2a2a', a: '#707f68', n: '#707f68' };
  const ZANTA = Object.assign({}, HUMAN, { s: '#8fcf6a', d: '#ffffff', e: '#ff2b2b', c: '#c8102e', C: '#8a0f20', a: '#a30f27', n: '#ffffff', N: '', p: '#2a2a2a', o: '#111' });
  // mid-run bosses
  const BOSS = {
    zena: { kind: 'h', scale: 3, pal: Object.assign({}, HUMAN, { h: '#2a7de1', H: '#1d5fae', w: '#ff8a00', s: '#8fcf6a', e: '#ff2b2b', d: '#2a0c0c', c: '#8a3cff', C: '#6424c4', a: '#8fcf6a', n: '#f4f4f4', N: '', u: '#2a2a2a', p: '#4f7fbf', o: '#f4f4f4' }) },
    bfz: { kind: 'z', scale: 5, pal: Object.assign({}, ZOMBIE, { z: '#4f8a3a', s: '#4f8a3a', c: '#6a4630', C: '#4a2f1f', a: '#4f8a3a', n: '#4f8a3a', p: '#2d3350', e: '#ffdd33' }) },
    gingerbread: { kind: 'h', scale: 3, pal: Object.assign({}, HUMAN, { h: '#b8742a', H: '#8a521a', w: '#ff8a00', s: '#c98a3a', e: '#1c1c2e', d: '#ffffff', c: '#b8742a', C: '#8a521a', a: '#c98a3a', n: '#ffffff', N: '', u: '#ff3b3b', p: '#b8742a', o: '#8a521a' }) },
    mod: { kind: 'h', scale: 3, pal: Object.assign({}, HUMAN, { h: '#1c1c22', H: '#0e0e12', w: '#ff8a00', s: '#8fcf6a', e: '#ff2b2b', c: '#f4f4f4', C: '#1c1c22', a: '#f4f4f4', n: '#f4f4f4', u: '#1c1c22', p: '#1c1c22', o: '#111' }) },   // referee stripes
    oz: { kind: 'z', scale: 2, pal: Object.assign({}, ZOMBIE, { z: '#7fd45a', s: '#7fd45a', c: '#3b7be0', C: '#2b58a6', a: '#2f63bf', n: '#2f63bf', e: '#ffdd33' }) },
    mallsanta: { kind: 'h', scale: 5, pal: Object.assign({}, HUMAN, { h: '#c8102e', H: '#8a0f20', w: '#ff8a00', s: '#8fcf6a', e: '#ff2b2b', d: '#ffffff', c: '#c8102e', C: '#8a0f20', a: '#c8102e', n: '#ffffff', N: '', u: '#1c1c22', p: '#c8102e', o: '#1c1c22' }) },
    krampus: { kind: 'z', scale: 3, pal: Object.assign({}, ZOMBIE, { q: '#e6d6a8', z: '#5a3434', s: '#5a3434', e: '#ffdd00', d: '#ff3b5c', c: '#2a1e1e', C: '#1a1212', a: '#2a1e1e', n: '#9aa3ad', u: '#9aa3ad', p: '#2a1e1e', o: '#0d0d0d' }) },
  };
  const FLASH = {}; for (const k of Object.keys(HUMAN).concat(Object.keys(ZOMBIE))) FLASH[k] = k === 'k' ? '#555' : '#ffffff';

  // ---- normal theme ----
  // who wears a cap in their own colours; everybody else shows their hair
  const CAPS = { ninja: 1, sniper: 1, engineer: 1, invictus: 1, ddw: 1, ofd: 1, ally3: 1 };
  const HAIR = { survivor: '#6b4423', ally0: '#2a1c14', ally1: '#8a5a2c', ally2: '#c98a3a' };
  const headFor = (id) => (Theme.xmas ? 'h' : CAPS[id] ? 'hc' : 'hb');
  const DEAN = Object.assign({}, HUMAN, { s: '#8fcf6a', q: '#c9ccd4', d: '#2a0c0c', e: '#ff2b2b', h: '#1b1b26', H: '#101018', w: '#ff8a00', c: '#2a2348', C: '#1a1530', a: '#2a2348', n: '#2a2348', N: '', u: '#ffd166', p: '#1a1530', o: '#111' });
  const CAMPUZ = Object.assign({}, HUMAN, { s: '#8fcf6a', q: '#3a2a1a', d: '#2a0c0c', e: '#ff2b2b', h: '#1d3a6a', H: '#14284a', w: '#ff8a00', c: '#c9d6ea', C: '#8ea4c8', a: '#c9d6ea', n: '#c9d6ea', N: '', u: '#22252e', p: '#1d2a4a', o: '#111' });

  const palCache = {};
  function pal(name, base, over) { return palCache[name] || (palCache[name] = Object.assign({}, base, over)); }

  function dirOf(a) {
    const c = Math.cos(a), s = Math.sin(a);
    if (Math.abs(s) < 0.72) return { d: 's', flip: c < 0 };
    return { d: s > 0 ? 'd' : 'u', flip: false };
  }
  // Walk state kept on the entity, updated at draw time from how far it moved.
  function walkFrame(e) {
    if (e.lx === undefined || !(e.wp >= 0)) { e.lx = e.x; e.ly = e.y; e.wp = 0; return 0; }   // (V21: no walk phase yet = NaN = only the boots were drawn)
    const m = Math.hypot(e.x - e.lx, e.y - e.ly); e.lx0 = e.lx; e.ly0 = e.ly; e.lx = e.x; e.ly = e.y;
    if (m > 0.25 && m < 40) { e.wp += m * 0.085; e.moving = 6; e.fa = Math.atan2(e.y - e.ly0, e.x - e.lx0); } else if (e.moving > 0) e.moving--;
    return e.moving > 0 ? (Math.floor(e.wp) % 2 ? 1 : 2) : 0;
  }
  function blit(ctx, cv, x, y, scale, flip, feet) {
    const q = 1 / ((UI.dpr || 1) * (UI.z || 1));          // one device pixel in world units: snap to it
    const w = W * scale, h = H * scale;
    // snap the anchor first, then offset by a whole number of pixels: the sprite never wobbles against its position
    let dx = (Math.round(x / q) - Math.round(w / 2 / q)) * q, dy = (Math.round(y / q) + Math.round((feet - h) / q)) * q;
    ctx.imageSmoothingEnabled = false;
    if (flip) { ctx.save(); ctx.translate(dx + w, dy); ctx.scale(-1, 1); ctx.drawImage(cv, 0, 0, w, h); ctx.restore(); }
    else ctx.drawImage(cv, dx, dy, w, h);
  }
  const scaleFor = (r) => (r >= 30 ? 4 : r >= 18 ? 3 : 2);

  return {
    W, H,
    reset() { for (const k in cache) delete cache[k]; for (const k in palCache) delete palCache[k]; },   // the theme changed
    headFor,
    // human-shaped body (player, allies, zanta, menu icons)
    human(ctx, e, charId, angle, opts) {
      opts = opts || {};
      const dir = dirOf(angle), fr = walkFrame(e);
      const name = 'h:' + charId + (opts.band ? ':' + opts.band : '') + (opts.flash ? ':f' : '');
      const p = opts.flash ? FLASH : pal(name, HUMAN, Object.assign({}, CHARS[charId] || {}, TEAMBAND[opts.band] || {}, !Theme.xmas && HAIR[charId] ? { q: HAIR[charId] } : {}));
      blit(ctx, get(headFor(charId), name, p, dir.d, fr), e.x, e.y + (fr ? -1 : 0), opts.scale || scaleFor(e.r), dir.flip, e.r * 1.0);
    },
    zombie(ctx, z, typeName, angle, o) {
      o = o || {};
      const def = CONFIG.zombies.types[typeName];
      const dir = dirOf(angle), fr = walkFrame(z);
      const name = 'z:' + typeName + (o.out ? ':o' : '') + (o.skin || '') + (o.band ? ':' + o.band : '') + (o.bare ? ':b' : '') + (o.flash ? ':f' : '');
      const base = Object.assign({}, ZOMBIE, { z: o.skin || (def && def.color) || '#6fbf4f', s: o.skin || (def && def.color) || '#6fbf4f' });
      const p = o.flash ? FLASH : pal(name, base, Object.assign({}, ZTYPE[typeName] || {}, o.out ? OUT : {}, o.band ? TEAMZ[o.band] : {}, o.bare ? { b: ZOMBIE.q } : {}));   // bare: stunned, the headband is off until they are back in
      blit(ctx, get('z', name, p, dir.d, fr), z.x, z.y + (fr ? -1 : 0), o.scale || scaleFor(z.r), dir.flip, z.r * 1.0);
    },
    zanta(ctx, z, angle, flash) {
      const fr = walkFrame(z), dir = dirOf(z.fa !== undefined ? z.fa : Math.PI / 2), name = 'zanta' + (flash ? 'f' : '');
      blit(ctx, get(Theme.xmas ? 'h' : 'hg', name, flash ? FLASH : pal(name, Theme.xmas ? ZANTA : DEAN, {}), dir.d, fr), z.x, z.y + (fr ? -2 : 0), 4, dir.flip, z.r * 1.0);
    },
    boss(ctx, b, angle, flash, scale) {
      const guard = !Theme.xmas && b.boss === 'krampus', B = guard ? { kind: 'hc', scale: 3, pal: CAMPUZ } : BOSS[b.boss]; if (!B) return;
      const fr = walkFrame(b), dir = dirOf(angle), name = 'boss:' + b.boss + (flash ? ':f' : '');
      const sc = scale || (b.boss === 'gingerbread' && b.gen ? (b.gen === 1 ? 2 : 1.5) : B.scale);
      blit(ctx, get(B.kind === 'h' && !Theme.xmas ? 'hc' : B.kind, name, flash ? FLASH : B.pal, dir.d, fr), b.x, b.y + (fr ? -2 : 0) - (b.lift || 0), sc, dir.flip, b.r * 1.0);
    },
    // the plain colours of a character, for the 3D view (kind: h = human, z = zombie, b = boss, zanta)
    look(kind, id, extra) {
      extra = extra || ''; const band = extra.includes('red') ? 'red' : extra.includes('blue') ? 'blue' : null;
      if (kind === 'h') return Object.assign({}, HUMAN, CHARS[id] || {}, TEAMBAND[band] || {}, !Theme.xmas && HAIR[id] ? { q: HAIR[id] } : {});
      if (kind === 'b' && id === 'krampus' && !Theme.xmas) return Object.assign({}, CAMPUZ);
      if (kind === 'b') return Object.assign({}, (BOSS[id] || BOSS.zena).pal);
      if (kind === 'zanta') return Object.assign({}, Theme.xmas ? ZANTA : DEAN);
      const def = CONFIG.zombies.types[id], skin = (def && def.color) || '#6fbf4f';
      return Object.assign({}, ZOMBIE, { z: skin, s: skin }, ZTYPE[id] || {}, extra.includes('out') ? OUT : {}, TEAMZ[band] || {});
    },
    // standalone icon for menus
    icon(ctx, charId, x, y, scale) {
      const e = { x, y, r: 10 };
      this.human(ctx, e, charId, Math.PI / 2, { scale: scale || 2 });
    },
  };
})();

function drawCharIcon(ctx, id, x, y) { Sprites.icon(ctx, id, x, y, 2); }

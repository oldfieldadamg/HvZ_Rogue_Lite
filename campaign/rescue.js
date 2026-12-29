'use strict';
// Mission 4, Sunday morning: the rescue. Three lab interns have locked themselves in with the last three things the cure needs.
// Break them out, and walk what they carry back to the lab. Nobody is wiped out on a Sunday: the mods stop it at three people.
const Rescue = (() => {
  const { dist, live, one, count, make, panel, crew } = Jobs, MOD = 'Head mod', DEAN = 'The Dean', PROF = 'The professor', LAB = { x: 2960, y: 1572, r: 130 }, FEW = [8, 5], STOP = 3;
  const SITES = [{ x: 1510, y: 820, item: 'the salt', look: 'ally1', name: 'Pepper' }, { x: 625, y: 1000, item: 'the big spoon', look: 'ally5', name: 'Ladle' }, { x: 2050, y: 170, item: 'the recipe', look: 'ally3', name: 'Sticky' }], EXTRA = { x: 180, y: 640, item: 'a second spoon', look: 'ally6', name: 'Sprout' };
  const LEVELS = {
    easy: { zombies: 18, shields: 2, saved: 1, plan: 17, you: 120, floor: 0.66, cool: 2.4, need: 28 },
    medium: { zombies: 22, shields: 4, plan: 14, you: 180, floor: 0.56, cool: 2.6, need: 36 },
    hard: { zombies: 27, shields: 6, plan: 11, you: 220, floor: 0.42, cool: 2.8, need: 42, breakAt: [230, 380] },
  };
  const site = (q, i) => Object.assign({ i, r: 130, t: 0, state: 'locked', n: 0, zs: 0, bx: q.x, by: q.y, who: null }, q);
  function begin(g, I, home) {
    Invite.C.hour = 10; CONFIG.zombies.types.shield.max = api.lv.shields; g.typesAt = { basic: 0, fast: 20, shield: 25, boomer: 60 }; Jobs.zbase(g, I, SITES.concat(LAB));
    return { id: 'rescue', job: true, t: 0, got: 0, home, sites: SITES.map(site), few: 0 };
  }
  const sq = (g, k) => (k.who === g.p ? g.invite.squads[0] : k.who && k.who.sq), locked = (g) => g.scn.sites.filter((k) => k.state === 'locked'), open = (g) => g.scn.sites.filter((k) => k.state === 'locked' || k.state === 'loose');
  function free(g, k) {
    const I = g.invite; let q = null, bn = 0; for (const s of I.squads) { let n = s.me && k.me ? 20 : 0; for (const h of g.humans) if (h.sq === s && live(h) && dist(h, k) < k.r) n++; if (n > bn) { bn = n; q = s; } } q = q || I.squads.find((s) => s.n) || I.squads[0];
    k.state = 'loose'; confetti(g, k.x, k.y, 30, 220, 0.6, undefined, 0, ['#b8742a', '#e6c08a', '#ffffff']); sfx(g, 'coin');
    for (let i = 0; i < 2; i++) { const h = makeHuman(g, 0, 0), w = freeSpot(g, k.bx, k.by, 0, 40, 12); h.x = w.x; h.y = w.y; h.sq = q; h.body = i ? 'ally' + (k.i * 2 + 1) % 8 : k.look; h.wantName = i ? undefined : k.name; g.humans.push(h); initAlly(g, h); if (!i) { k.who = h; k.state = 'moving'; say(g, h.x, h.y - 28, h.name + ': I have ' + k.item + '!', '#ffd166'); } }
    I.start += 2; banner(g, g.phase === 1 ? k.name.toUpperCase() + ' IS OUT! Bring ' + k.item + ' to the lab' : k.name.toUpperCase() + ' GOT OUT! Tag whoever has ' + k.item, '#ffd166', 3); if (I.t > 40) I.more = true;
  }
  function update(g, I, dt) {
    const S = g.scn, p = g.p; S.t += dt; Jobs.tick(g, dt);
    for (const k of S.sites) {
      if (k.state === 'locked') { count(g, k); Jobs.shove(g, k.bx, k.by, 56, 56); k.why = k.zs ? 'zombie' : k.n ? '' : 'nobody'; if (!k.why) { k.t += dt / api.lv.need * crew(k.n); if (Math.random() < dt * 3) puff(g, k.bx + rand(-45, 45), k.by + rand(-45, 45), '#b8742a', 3, 80, 0.4); } else k.t = Math.max(0, k.t - dt / 60); if (k.t >= 1) free(g, k); continue; }
      if (k.state === 'moving') {
        const w = k.who; if (w === p ? g.phase !== 1 : !live(w)) { k.state = 'loose'; k.who = null; k.n = k.zs = 0; say(g, k.x, k.y - 24, k.item + ' is on the ground!', '#ff9a7a'); continue; }
        k.x = w.x; k.y = w.y; if (dist(k, S.home) < S.home.r) { k.state = 'home'; S.got = S.sites.filter((o) => o.state === 'home' && !o.extra).length; if (k.extra) S.bonus = true; const q = sq(g, k); if (q) q.got++; k.who = null; sfx(g, 'coin'); banner(g, k.item.toUpperCase() + ' IS AT THE LAB!', '#7bf0a0', 2.5); }
      } else if (k.state === 'loose') {      // on the ground: the first human who walks over it has it
        count(g, k, 130); if (g.phase === 1 && dist(p, k) < 44) k.who = p; else k.who = g.humans.find((h) => live(h) && dist(h, k) < 34) || null; if (k.who) { k.state = 'moving'; say(g, k.x, k.y - 28, 'Got ' + k.item + '!', '#ffd166'); }
      }
    }
    // Sunday rules: a coffee break when it gets thin, and the mods call it off at three
    const n = Jobs.left(g); if (n <= STOP) return S.got >= 3 ? true : 'lost';
    if (S.few < FEW.length && n <= FEW[S.few]) { while (S.few < FEW.length && n <= FEW[S.few]) S.few++; I.hold = 22; I.push = 0; S.coffee = I.t; for (const z of g.zombies) if (!z.dead && z.state === 'active') goOut(g, z); banner(g, 'COFFEE BREAK! Only ' + n + ' humans left. Zombies, sit down', '#ffd166', 4); sfx(g, 'announce'); }
    if (!S.asked && S.got >= 1 && I.t < 140 && Jobs.lost(g) <= Jobs.K.early) Jobs.offer(g, 'call');
    const x = S.sites[3]; return S.got >= 3 && (!x || x.state === 'home' || I.t >= Invite.C.limit - 0.05);
  }
  function yes(g) { const S = g.scn; if (S.sites[3]) return; const k = site(EXTRA, 3); k.extra = true; S.sites.push(k); if (g.phase === 1) banner(g, EXTRA.name.toUpperCase() + ' IS STUCK TOO, FAR OUT WEST!', '#ffd166', 3); g.invite.more = true; }
  // a squad with something in its hands goes home, the others look for the next thing or walk along
  function goal(g, I, q, dt) {
    const S = g.scn; if (S.sites.some((k) => k.state === 'moving' && sq(g, k) === q)) { q.spot = null; q.near = 30; return S.home; }
    if (open(g).length) return Jobs.goal(g, I, q, dt);
    const k = S.sites.filter((o) => o.state === 'moving' && o.who).sort((a, b) => dist(a, q.a) - dist(b, q.a))[0]; q.near = 110; return k ? k : S.home;
  }
  function mine(g) { const S = g.scn, p = g.p; return S.sites.find((k) => k.who === p && k.state === 'moving') || S.sites.find((k) => k.state === 'moving' && g.phase === 1 && k.who.sq === g.invite.squads[0]); }
  const next = (g) => open(g).sort((a, b) => dist(a, g.p) - dist(b, g.p))[0];
  function target(g) {
    const S = g.scn; if (g.invite.over) return null; if (g.phase === 2) { const m = S.sites.filter((k) => k.state === 'moving').sort((a, b) => dist(a, g.p) - dist(b, g.p))[0]; if (m) return { x: m.x, y: m.y, label: m.item.toUpperCase() }; const k = next(g); return k ? { x: k.x, y: k.y, label: k.name.toUpperCase() } : { x: S.home.x, y: S.home.y, label: 'THE LAB' }; }
    if (mine(g)) return { x: S.home.x, y: S.home.y, label: 'THE LAB' }; const k = next(g) || S.sites.find((o) => o.state === 'moving'); return k ? { x: k.x, y: k.y, label: k.state === 'locked' ? k.name.toUpperCase() : k.item.toUpperCase() } : { x: S.home.x, y: S.home.y, label: 'THE LAB' };
  }
  const total = (g) => g.scn.sites.slice(0, 3).reduce((s, k) => s + (k.state === 'home' ? 1 : k.state === 'locked' ? k.t * 0.4 : 0.5), 0) / 3;
  function hud(ctx, g) {
    const S = g.scn, z = g.phase === 2, here = S.sites.find((k) => k.state === 'locked' && (k.me || k.mine)), m = !z && mine(g); let t, bad = false;
    if (here) { bad = here.why === 'zombie'; t = bad ? (z ? 'You are holding the door shut!' : 'Zombie at the door!') : 'Breaking ' + here.name + ' out: ' + Math.floor(here.t * 100) + '%'; } else if (m) t = (m.who === g.p ? 'You have ' : 'Your squad has ') + m.item + ': to the lab!'; else { const k = S.sites.filter((o) => o.state === 'moving').length, w = locked(g).length; t = k ? k + (k > 1 ? ' things are' : ' thing is') + ' on the way' : w ? w + ' still locked in' : 'Something is on the ground!'; }
    panel(ctx, g, t, bad === z ? '#7bf0a0' : '#ff9a7a', S.got + '/3 home', total(g), '#ffd166', [1 / 3, 2 / 3]);
  }
  const labels = (g) => { const S = g.scn, L = [{ x: S.home.x, y: S.home.y, r: S.home.r, text: 'THE LAB  ' + S.got + '/3', col: '#7bf0a0' }]; for (const k of S.sites) if (k.state === 'locked') L.push({ x: k.x, y: k.y, r: k.r, text: 'BREAK ' + k.name.toUpperCase() + ' OUT', col: k.why === 'zombie' ? '#ff8a6a' : '#ffd166', k: k.t }); else if (k.state !== 'home') L.push({ x: k.x, y: k.y, r: 26, text: k.item.toUpperCase(), col: '#ffd166', k: 0 }); return L; };
  // the barricade: chairs, tables and a lot of hope. S = scene helpers
  function draw2d(ctx, S, t, ring, g) {
    Jobs.rings2d(ctx, g, t, ring); for (const k of S.sites) if (k.state === 'locked') { ctx.fillStyle = '#8a5a2c'; ctx.strokeStyle = '#4a2c12'; ctx.lineWidth = 2; for (let i = 0; i < 9; i++) { if (i / 9 < k.t) continue; const a = i * 0.698, x = k.bx + Math.cos(a) * 44, y = k.by + Math.sin(a) * 44; ctx.save(); ctx.translate(x, y); ctx.rotate(a + i); ctx.fillRect(-13, -9, 26, 18); ctx.strokeRect(-13, -9, 26, 18); ctx.restore(); } ctx.fillStyle = '#ffd9a8'; ctx.beginPath(); ctx.arc(k.bx, k.by, 11, 0, 6.3); ctx.fill(); }
  }
  function draw3d(W, S, t, g) {
    W.zone(S.home.x, S.home.y, S.home.r, '#7bf0a0');
    for (const k of S.sites) {
      if (k.state === 'locked') {
        W.zone(k.x, k.y, k.r, k.why === 'zombie' ? '#ff6a4a' : '#ffd166'); W.person(k.look, k.bx, k.by, 1.57 + Math.sin(t) * 0.4, 1, 0, t * 0.4, { arms: k.n ? 'cheer' : 'up', band: true });
        for (let i = 0; i < 9; i++) { if (i / 9 < k.t) continue; const a = i * 0.698, x = k.bx + Math.cos(a) * 46, y = k.by + Math.sin(a) * 46, j = !k.why && k.n ? Math.sin(t * 30 + i) * 1.2 : 0, b = Jobs.at3(W, x + j, y, a + 1.57 + (i % 3 - 1) * 0.25); if (i % 3 === 1) { b(0, 15, 0, 30, 3, 20, '#c9854a'); b(-12, 7, 0, 3, 14, 18, '#6a7480'); b(12, 7, 0, 3, 14, 18, '#6a7480'); b(0, 24, 4, 22, 15, 3, '#3f7fc0'); } else { b(0, 12, 0, 28, 24, 20, i % 2 ? '#9a6a3a' : '#7f5a34'); b(0, 12, 0, 29, 4, 21, '#5a3c1e'); b(2, 30, 0, 20, 12, 16, '#a9793f'); } }
      } else if (k.state !== 'home') {
        const y = k.state === 'moving' ? 66 + Math.sin(t * 5) * 2 : 9, b = Jobs.at3(W, k.x, k.y, t * 1.4); W.ring('#ffd166', k.x, k.y, 24); W.glow('#ffd166', k.x, k.y, 60, 0.7); W.halo('#ffd166', k.x, y, k.y, 24, 0.5);
        if (/spoon/.test(k.item)) { b(0, y, 0, 24, 2.5, 3.5, '#c98a4a'); b(14, y, 0, 9, 3.5, 9, '#c98a4a'); } else if (/salt/.test(k.item)) { b(0, y, 0, 10, 15, 10, '#ffffff'); b(0, y + 9, 0, 11, 4, 11, '#c9ccd2'); } else { b(0, y, 0, 17, 21, 1.5, '#fff6b8', 1.2); b(0, y + 4, 1, 11, 1.5, 1, '#2a2016'); b(0, y, 1, 11, 1.5, 1, '#2a2016'); }
      }
    }
  }
  function story(g, I, once, radio) {
    const S = g.scn;
    if (g.phase === 1) {
      if (I.t > 6 && once('a', () => radio(MOD, 'Three interns, three barricades. They are very good at furniture.'))) return;
      if (S.offer && once('offer', () => radio(DEAN, 'Is that your phone? Somebody called Sprout. Far away. Sounds crunchy.'))) return;
      if (S.answered === 'no' && once('no', () => radio('Sprout', 'It is fine! I have a plant to talk to.'))) return;
      if (S.sites[3] && once('call', () => radio('Sprout', 'Hello? I also have a spoon. Is that a thing we need?'))) return;
      if (S.coffee && I.t - S.coffee < 8 && once('coffee', () => radio(MOD, 'Coffee break! It is Sunday. Even zombies get a biscuit.'))) return;
      if (S.sites.some((k) => k.state === 'moving') && once('out', () => radio(PROF, 'Bring it here, and do NOT taste it. Any of it. Especially the recipe.'))) return;
      if (S.sites.some((k) => k.state === 'loose' && k.t >= 1) && once('drop', () => radio(MOD, 'Somebody dropped an ingredient. Five second rule!'))) return;
      if (S.got === 1 && once('one', () => radio(PROF, 'One! The soup is smiling. I did not know it could do that.'))) return;
      if (S.got === 2 && once('two', () => radio(PROF, 'Two! One more and it is a cure. Or a very good stew.'))) return;
      if (I.t > 240) once('late', () => radio(MOD, 'One minute! The bus is at noon and the soup is not in a jar.'));
    } else {
      if (once('za', () => radio(DEAN, 'Stand by the doors. Knock politely. They will never open.'))) return;
      if (S.coffee && I.t - S.coffee < 8 && once('zcoffee', () => radio(DEAN, 'Coffee break. The mods insist. One biscuit each, Kevin.'))) return;
      if (S.sites[3] && once('zcall', () => radio(DEAN, 'There is a fourth one, out west. They are sending people. I love Sundays.'))) return;
      if (S.sites.some((k) => k.state === 'moving') && once('zout', () => radio(DEAN, 'One got out! Follow the thing floating over their head.'))) return;
      if (g.tally > 0 && once('ztag', () => radio(DEAN, 'A tag before lunch! Gold star. It is a sticker. It is on your eye.'))) return;
      if (I.t > 240) once('zlate', () => radio(DEAN, 'One minute. If they cook that soup I have to do paperwork again.'));
    }
  }
  function ending(g, o) {
    const S = g.scn, few = o.left <= STOP; if (g.phase === 2) return o.won ? ['They have the recipe', 'It is written on a napkin. The Dean ate the first copy. There were two.'] : few ? ['The mods called it', 'Three humans left, and it is Sunday. The mods walked them home. You may keep the furniture.'] : ['No cure today', 'The soup stays lonely. The Dean cancelled his paperwork.'];
    return o.won ? [S.bonus ? 'Everybody is out!' : 'The cure, maybe', 'Salt, spoon, recipe. It bubbles, it burps, it turns blue. "That is either right or very wrong," says the professor.'] : few ? ['The mods called it', 'Only three of you left. Nobody is wiped out on a Sunday, so the mods walked you to the lab. With umbrellas.'] : ['Out of time', S.got + ' of 3 things made it. The professor is stirring with a ruler.'];
  }
  const summary = (g, o) => g.scn.got + ' of 3 things at the lab after ' + fmtSec(Math.min(o.t, Invite.C.limit)) + '. ' + o.left + ' of ' + o.start + ' humans made it.' + (g.scn.bonus && g.phase === 1 ? '<br><b class="star">&#9733; Answered the call</b>' : '');
  function facts(side, lv, g) {
    if (side === 'humans') return { t: 'Get the interns', facts: [['3', 'interns behind a lot of furniture'], ['5', 'minutes to bring it all to the lab'], [String(lv.zombies), 'zombies, not morning people']], sq: 'You are with Club Z13' };
    return { t: 'Keep them in', facts: [[g ? String(3 - g.scn.got) : '3', 'things that must not reach the lab'], [g ? fmtSec(Math.max(0, Invite.C.limit - g.invite.t)) : '5', g ? 'left to hold out' : 'minutes to hold out'], [String(g ? g.humans.filter((h) => !h.dead).length : 24), 'humans before breakfast']], sq: 'You are on door duty' };
  }
  const api = make({
    LEVELS, day: 1, pushAt: [70, 150, 225], banner: 'SUNDAY MORNING: break three interns out', zstart: 'Stand by the doors, then follow whatever floats over their heads.', jobText: 'Salt, spoon and recipe at the lab', stars: { easy: 18, medium: 15, hard: 7 },
    place(g) { const q = freeSpot(g, LAB.x, LAB.y, 0, 50, 14); g.p.x = q.x; g.p.y = q.y; }, home: () => Object.assign({}, LAB), begin, open, update, yes, goal, hud, labels, draw2d, draw3d, story, ending, summary, facts, frac: total, target,
    watch: (g) => { const L = locked(g), S = g.scn; return L.length ? L : S.sites.some((k) => k.state === 'moving' || k.state === 'loose') ? [S.gate || (S.gate = { x: 2415, y: 1590, r: 200 })] : L; }, magnet: (g, z) => { const S = g.scn; let b = null, bd = 800; for (const k of S.sites) if (k.state === 'locked' ? k.n > 0 : k.state === 'moving') { const d = dist(k, z); if (d < bd) { bd = d; b = k; } } return b; },
    offer: { t: 'Fetch Sprout too?', s: 'One more, a long way west. Bring them home for a star.', y: 'On our way', n: 'Sorry, Sprout' },
    label: (g) => (g.phase === 1 ? 'Things at the lab  ' + g.scn.got + '/3' : 'Keep them in!  Tagged ' + g.tally), orders: (g, c) => (c ? 'to the door - CHARGE!' : 'guard the doors, chase the carriers'),
    skipText: 'Open a door', skip(g) { const k = locked(g)[0]; if (k) k.t = 0.99; return k; }, ask(g) { Jobs.offer(g, 'call'); },
  });
  return api;
})();
Invite.missions.rescue = Rescue;

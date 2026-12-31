'use strict';
// ZTDM - Zombie Team Death Match (pure logic). Red vs Blue, 10 v 10 counting you.
//  - Shot by an enemy human (dart or sock) = you turn. No friendly fire.
//  - Zombies are one team: they tag ANY human. Human darts stun zombies (they don't go out).
//  - Round: 3 minutes. Runs until every human is turned (the team of the last human standing wins), or
//    time-up (more humans left wins; a tie is a draw). Turned players keep playing as zombies. From 1:15 turned zombies may come back as noodles or shields; at 2:00 two tanks and a boomer.
//  - Story match: 2 rounds; at 1-1 a third AWFULS round (everyone has a Jolt, no specials).
//  - Standalone: best of 3 / 5 / 7, all normal rounds.
// No upgrades, no power-ups. Characters keep their specials.

const TEAM = { red: { name: 'RED', color: '#e0393b', dark: '#8e1c1e' }, blue: { name: 'BLUE', color: '#3b7bff', dark: '#1d3f8e' } };
const ZD_CLASSES = [
  { id: 'meowser', blaster: 6, name: 'OFD Meowser', blurb: 'Small flywheeler. Fast fire, more spread, shorter range.' },
  { id: 'seagull', blaster: 7, name: 'Worker Seagull', blurb: 'Springer carbine. Slower, accurate, long range.' },
];
const otherTeam = (t) => (t === 'red' ? 'blue' : 'red');

function newZdtmMatch(o) {
  o = o || {};
  return { story: !!o.story, bestOf: o.bestOf || 3, awfulsTie: !!o.awfulsTie, map: o.map || 'warehouse', maps: o.maps || null,
    round: 1, wins: { red: 0, blue: 0 }, draws: 0, team: o.team || null, cls: o.cls || null, tags: 0, rounds: [], over: false, winner: null };
}
const zdNeed = (M) => (M.story ? 2 : Math.ceil(M.bestOf / 2));
const zdAwfuls = (M) => M.story && M.round === 3;

function zdtmInit(g) {
  const M = g.zdtm, A = CONFIG.arena, Z = CONFIG.zdtm, p = g.p;
  g.typesAt = { basic: 0 }; g.zdT = 0; g.zdTags = 0;
  g.zr = { phase: M.team ? 'pre' : 'pick', t: 3, extras: false, heavy: false };
  if (!M.team) { g.mode = 'zpick'; g.zpick = { team: 'red', cls: 'meowser' }; }
  g.base = { x: A.width / 2, y: 170 };               // the zombie spawn
  g.krampusAt = Infinity; g.presentT = Infinity; g.spDropT = Infinity; g.eliteT = Infinity;
  g.awfuls = zdAwfuls(M);
  if (M.team) zdSetup(g);
}
// after the pick screen
function zdtmPick(g, team, cls) {
  const M = g.zdtm; M.team = team; M.cls = cls; g.zpick = null; g.mode = 'playing'; g.zr.phase = 'pre'; g.zr.t = 3;
  zdSetup(g);
}
function zdSetup(g) {
  const M = g.zdtm, A = CONFIG.arena, Z = CONFIG.zdtm, p = g.p, aw = zdAwfuls(M);
  const side = (team) => (team === 'red' ? 240 : A.width - 240);
  p.team = M.team;
  const cls = ZD_CLASSES.find((c) => c.id === M.cls) || ZD_CLASSES[0];
  p.blaster = aw ? 0 : cls.blaster; p.ammo = magOf(g, CONFIG.blasters[p.blaster]); p.reloadT = 0; p.jamT = 0;
  if (aw) { g.special = null; g.spLvl = 0; }
  const pos = freeSpot(g, side(p.team), A.height / 2, 0, 120, p.r); p.x = pos.x; p.y = pos.y; p.dx = p.team === 'red' ? 1 : -1; p.dy = 0;
  g.humans = [];
  for (const team of ['red', 'blue']) {
    const n = Z.perTeam - (team === p.team ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const h = makeHuman(g, 0, 0), q = freeSpot(g, side(team) + rand(-90, 90), A.height / 2 + (i - n / 2) * 70, 0, 120, h.r);
      h.x = q.x; h.y = q.y; h.team = team; initAlly(g, h);
      h.role = i < Z.roles.back ? 'back' : i < Z.roles.back + Z.roles.flank ? 'flank' : 'front'; h.edge = i % 2 ? 1 : -1;      // V26
      h.gun = aw ? 'jolt' : h.role === 'back' ? 'seagull' : h.role === 'front' ? 'meowser' : pick(['meowser', 'seagull']); h.blaster = aw ? 0 : h.gun === 'meowser' ? 6 : 7;
      const B = CONFIG.blasters[h.blaster]; h.mag = B.mag; h.ammo = B.mag; h.reloadT = 0;
      h.face = team === 'red' ? 0 : Math.PI; h.look = h.look | 0; h.lane = (i / Math.max(1, n - 1) - 0.5) * A.height * 0.7;
      h.reactT = 0; h.sockT = rand(Z.npcSockEvery[0], Z.npcSockEvery[1]); h.socks = 2; h.strafeT = rand(0.5, 1.5); h.cover = null;
      h.char = pick(['ally0', 'ally1', 'ally2', 'ally3', 'survivor', 'ninja', 'sniper', 'engineer', 'invictus', 'ddw', 'ofd']);
      g.humans.push(h);
    }
  }
  banner(g, (aw ? 'AWFULS TIEBREAKER!  Everyone has a Jolt.' : 'ROUND ' + M.round + '  -  ') + (aw ? '' : 'you are ' + TEAM[p.team].name), TEAM[p.team].color, 3);
  g.zombies = [];
  for (let i = 0; i < 2; i++) { const z = spawnZombie(g, 0, 0, 'basic'), q = freeSpot(g, g.base.x + (i ? 60 : -60), g.base.y, 0, 100, z.r); z.x = q.x; z.y = q.y; z.zchk = true; }   // the original zombies
  if (M.round === 1) introduce(g, 'zdtm');
}

function zdCount(g, team) {
  let n = 0;
  for (const h of g.humans) if (!h.dead && h.state === 'active' && h.team === team) n++;
  if (g.phase === 1 && g.p.team === team) n++;
  return n;
}

// round flow
function zdtmUpdate(g, dt, inp) {
  const M = g.zdtm, R = g.zr, Z = CONFIG.zdtm;
  if (g.sweep) { updateSweep(g, dt); return; }
  if (g.sweepDelay !== undefined) { g.sweepDelay -= dt; if (g.sweepDelay <= 0) { g.sweepDelay = undefined; startSweep(g); } return; }
  if (R.phase === 'pre' && !R.chat) {                 // the squad calls out its plan before GO
    R.chat = true;
    const mates = g.humans.filter((h) => !h.dead && h.team === g.p.team && h.name).sort(() => Math.random() - 0.5).slice(0, 4);
    const lines = CONFIG.zdtm.preChat.slice().sort(() => Math.random() - 0.5);
    mates.forEach((h, i) => say(g, h.x, h.y - 24 - (i % 2) * 14, h.name + ': ' + lines[i % lines.length], '#cfe6ff'));
  }
  if (R.phase === 'pre') { R.t -= dt; if (R.t <= 0) {
    R.phase = 'live'; banner(g, 'GO GO GO!', '#ffd166', 1.5); sfx(g, 'alarm');
    zdRush(g);                                        // V26: everyone sprints to a piece of cover up ahead
  } return; }
  if (R.phase === 'post') {
    R.t -= dt;
    if (R.t <= 0) zdNextRound(g);
    return;
  }
  g.zdT += dt;
  // turned zombies toughen up from 1:15; two tanks and a boomer join at 2:00
  if (g.zdT >= Z.extrasFromSec) for (const z of g.zombies) if (!z.zchk) { z.zchk = true; if (z.type === 'basic' && Math.random() < Z.extraChance) { const t = z.team; initZombie(z, pick(['noodle', 'shield'])); z.team = t; } }
  if (g.zdT >= Z.extrasFromSec && !R.extras) { R.extras = true; banner(g, 'The zombies are getting nasty...', '#9be37b', 2.5); }
  if (g.zdT >= Z.tankAt && !R.heavy) {
    R.heavy = true; banner(g, 'TWO TANKS AND A BOOMER JOIN THE HORDE!', '#ff4d4d', 3); sfx(g, 'announce');
    for (const t of Z.heavies) zdJoin(g, t, 120, false);
  }
  // the round runs until every human is turned (the last human standing wins it for their team) or time runs out
  const r = zdCount(g, 'red'), b = zdCount(g, 'blue');
  if (r && !b) R.last = 'red'; else if (b && !r) R.last = 'blue';
  if (r && !b && !R.lastCalled) { R.lastCalled = 'red'; banner(g, 'BLUE IS ALL ZOMBIES!  Red: last one standing wins it!', TEAM.red.color, 3); }
  if (b && !r && !R.lastCalled) { R.lastCalled = 'blue'; banner(g, 'RED IS ALL ZOMBIES!  Blue: last one standing wins it!', TEAM.blue.color, 3); }
  // one team wiped out: the horde closes in on the survivors (a boomer after 30 s, two tanks 45 s after that)
  if (R.lastCalled && R.lastAt === undefined) R.lastAt = g.zdT;
  if (R.lastAt !== undefined) {
    const since = g.zdT - R.lastAt, drop = (types, msg) => { banner(g, msg, '#ff4d4d', 3); sfx(g, 'announce'); for (const t of types) zdJoin(g, t, 160, true); };
    if (since >= Z.lastBoomerSec && !R.lastBoomer) { R.lastBoomer = true; drop(['boomer'], 'A BOOMER IS COMING FOR THE LAST ONES STANDING!'); }
    if (since >= Z.lastBoomerSec + Z.lastTanksSec && !R.lastTanks) { R.lastTanks = true; drop(['tank', 'tank'], 'TWO TANKS! FINISH THEM!'); }
  }
  let winner;
  if (!r && !b) winner = R.last || 'draw';
  else if (g.zdT >= Z.roundSec) winner = r > b ? 'red' : b > r ? 'blue' : 'draw';
  if (winner) zdRoundOver(g, winner, r, b);
}

function zdRoundOver(g, winner, r, b) {
  const M = g.zdtm, R = g.zr, SC = CONFIG.story.score, me = M.team;
  R.phase = 'post'; R.t = 4.5; R.winner = winner;
  if (winner === 'draw') M.draws++; else M.wins[winner]++;
  M.rounds.push({ winner, red: r, blue: b, awfuls: zdAwfuls(M), tags: g.zdTags });
  M.tags += g.zdTags;
  if (Run.s) { Run.s.zdtmTags += g.zdTags; Run.s.score += g.zdTags * SC.zdtmTag; if (winner === me) { Run.s.zdtmWins++; Run.s.score += SC.zdtmRound; } }
  const txt = winner === 'draw' ? 'DRAW!' : TEAM[winner].name + ' TEAM WINS THE ROUND!';
  banner(g, txt + '   ' + TEAM.red.name + ' ' + M.wins.red + ' - ' + M.wins.blue + ' ' + TEAM.blue.name, winner === 'draw' ? '#ffffff' : TEAM[winner].color, 4.5);
  sfx(g, winner === me ? 'win' : 'lose');
  // is the match decided?
  const need = zdNeed(M);
  if (M.story) {
    const played = M.rounds.length;
    if (played >= 3 || (played === 2 && M.wins.red !== M.wins.blue)) M.over = true;
  } else if (M.wins.red >= need || M.wins.blue >= need || M.rounds.length >= M.bestOf + 2) M.over = true;
  if (M.over) M.winner = M.wins.red > M.wins.blue ? 'red' : M.wins.blue > M.wins.red ? 'blue' : 'draw';
}

function zdNextRound(g) {
  const M = g.zdtm;
  if (!M.over) { M.round++; if (!M.story && M.maps) M.map = M.maps[(M.round - 1) % M.maps.length]; g.mode = 'znext'; return; }
  const won = M.winner === M.team;
  if (M.story) {                                     // on to the dart sweep; everyone goes on to stage 2
    banner(g, (won ? 'YOU WON THE MATCH!' : M.winner === 'draw' ? 'MATCH DRAWN.' : 'YOU LOST THE MATCH.') + '  Everyone goes on to stage 2.', '#ffd166', 3);
    if (g.phase === 2) { g.phase = 1; g.p.needBase = false; g.p.downed = 0; g.p.hp = CONFIG.player.zombieHp; }
    g.zr.phase = 'done'; g.sweepDelay = 2.2;
    for (const h of g.humans) if (h.state === 'tagged') h.state = 'active';
    return;
  }
  // standalone: a normal dart sweep (no wide pull), then the result
  banner(g, won ? 'YOU WON THE MATCH!' : M.winner === 'draw' ? 'MATCH DRAWN.' : 'YOU LOST THE MATCH.', '#ffd166', 2.5);
  if (g.phase === 2) { g.phase = 1; g.p.needBase = false; g.p.downed = 0; g.p.hp = CONFIG.player.zombieHp; }
  g.zr.phase = 'done'; g.sweepDelay = 2.2; g.zdEnd = true;
}
function zdFinish(g) {
  const M = g.zdtm, won = M.winner === M.team, sw = g.sweep ? g.sweep.got : 0;
  g.sweep = null;
  endRun(g, won, won ? 'Your team took the match ' + M.wins[M.team] + '-' + M.wins[otherTeam(M.team)] + '!' : M.winner === 'draw' ? 'The match was drawn.' : 'The ' + TEAM[M.winner].name + ' team took the match.');
  g.result.zdtm = { wins: M.wins, team: M.team, rounds: M.rounds, tags: M.tags, bestOf: M.bestOf, swept: sw };
  g.result.score = M.wins[M.team] * CONFIG.story.score.zdtmRound + M.tags * CONFIG.story.score.zdtmTag + sw;
}

// A human hit by the other team (dart, sock, special)
function zdtmTagHuman(g, h, by) {
  if (h.dead || h.state !== 'active') return;
  const mine = by === g.p;
  tagHuman(g, h, false);
  for (const o of g.humans) if (!o.dead && o.state === 'active' && o.team !== h.team && o.role !== 'back' && (o.x - h.x) ** 2 + (o.y - h.y) ** 2 < 420 * 420) o.pushT = 3;      // V26: one down, push!
  if (mine && g.zr.phase === 'live') { g.zdTags++; g.tally++; say(g, h.x, h.y - 30, 'TAGGED! +' + CONFIG.story.score.zdtmTag, TEAM[g.p.team].color); buzz(g, 30); }
}

// V19: a zombie that's shot, socked or hit is OUT and comes back by the normal rules, like in every other mode.
// A boomer plants. The usual exceptions stand: tanks and Jack are only stunned, sappers and the Demon don't care.
function zdtmZombieHit(g, z, byPlayer) {
  if (z.dead || z.state !== 'active') return;
  const def = CONFIG.zombies.types[z.type]; z.flash = 0.1; if (byPlayer) sfx(g, 'hit');
  if (def.sapper || def.demon) return;
  if (def.immortal) { stunEnemy(z, def.stunSec, def.stunSec); return; }
  if (def.plants) { plantBoomer(g, z, false); return; }
  goOut(g, z); if (byPlayer) sfx(g, 'out'); grumble(g, z);
}
// a zombie dropped in by the match (tank, boomer): on top of the head-count, so the population limit never removes it
// V21: only one Boomer at a time. Is there one already? Then it just gets sent after the survivors.
function zdJoin(g, type, near, hunter) {
  const b = type === 'boomer' && g.zombies.find((z) => z.type === 'boomer' && !z.dead && !z.rest);
  if (b) { if (hunter) b.hunter = true; return b; }
  if (type === 'tank') {                             // V27: never more than two tanks: the ones already here go after the survivors
    const T = g.zombies.filter((z) => z.type === 'tank' && !z.dead); if (T.length >= 2) { const o = T.find((z) => !z.hunter) || T[0]; if (hunter) o.hunter = true; return o; }
  }
  const z = zdSpecial(g, type), q = freeSpot(g, g.base.x, g.base.y, 0, near, z.r); z.x = q.x; z.y = q.y; z.zchk = true; if (hunter) z.hunter = true; return z;
}
function zdSpecial(g, type) { const z = spawnZombie(g, 0, 0, type); z.debug = true; return z; }

// one sub-step of a team dart
function zdtmBulletStep(g, b) {
  const p = g.p;
  for (const z of g.zombies) {
    if (z.state !== 'active' || z.stun > 0 || (z.x - b.x) ** 2 + (z.y - b.y) ** 2 > (z.r + 4) ** 2) continue;   // darts pass through a stunned zombie
    if (shieldBlocks(z, b.x, b.y)) { deflect(g, b, z); return; }
    stagger(z, b); b.dead = true; zdtmZombieHit(g, z, b.owner === 'p'); return;
  }
  for (const h of g.humans) {
    if (h.dead || h.state !== 'active' || h.team === b.team || h === b.src || (h.x - b.x) ** 2 + (h.y - b.y) ** 2 > (h.r + 4) ** 2) continue;
    b.dead = true; zdtmTagHuman(g, h, b.owner === 'p' ? p : b.src);
    if (b.src && b.src.name && Math.random() < 0.3) say(g, b.src.x, b.src.y - 22, pick(['Got one!', 'Hit!', 'Bandana up!', 'Ha!']), '#cfe6ff');
    return;
  }
  if (b.owner === 'p') return;
  if (g.phase === 1 && p.team !== b.team && p.invuln <= 0 && (p.x - b.x) ** 2 + (p.y - b.y) ** 2 < (p.r + 4) ** 2) {
    b.dead = true; g.tagBy = 'enemy'; g.zdShotBy = b.src && b.src.name; tagPlayer(g, false); return;
  }
  if (g.phase === 2 && !p.needBase && p.invuln <= 0 && (p.x - b.x) ** 2 + (p.y - b.y) ** 2 < (p.r + 4) ** 2) {
    b.dead = true; zombieOut(g, 'Stunned!');
  }
}

// a sock blast: turns humans of the other team, puts zombies out
function zdtmSockBlast(g, gr, r) {
  const p = g.p, team = gr.team || (gr.src && gr.src.team) || p.team;
  g.blasts.push({ x: gr.x, y: gr.y, r, t: 0.35, max: 0.35 }); sfx(g, 'sock'); shake(g, 3);
  for (const z of g.zombies) if (z.state === 'active' && (z.x - gr.x) ** 2 + (z.y - gr.y) ** 2 < (r + z.r) ** 2) zdtmZombieHit(g, z, !!gr.mine);
  for (const h of g.humans) if (!h.dead && h.state === 'active' && h.team !== team && (h.x - gr.x) ** 2 + (h.y - gr.y) ** 2 < (r + h.r) ** 2) zdtmTagHuman(g, h, gr.mine ? p : gr.src);
  if (g.phase === 1 && p.team !== team && (p.x - gr.x) ** 2 + (p.y - gr.y) ** 2 < (r + p.r) ** 2) { g.tagBy = 'enemy'; tagPlayer(g, false); }
}

// ------------------------------------------------------------ NPC humans ----
// V26, like paintball: sprint to cover at GO, move up from cover to cover, lean out to shoot and duck back in, reload
// hidden, and push when the other side is short of players, reloading or just lost someone.
// Roles: front players push up the middle, flankers take the sides, back players hold long lanes with Seagulls.

// A spot next to a crate or wall where `foe` can't see you: { hide, peek }. As near as possible to you and to `goal`.
// needPeek: there must be a place one step to the side to shoot from.
function zdCover(g, h, foe, goal, maxD, needPeek) {
  const r = h.r + 5, A = CONFIG.arena; let best = null, bs = Infinity;
  for (const o of g.obstacles) {
    if (o.bw < 24 && o.bh < 24) continue;
    if (h.x < o.bx - maxD || h.x > o.bx + o.bw + maxD || h.y < o.by - maxD || h.y > o.by + o.bh + maxD) continue;
    const x0 = o.bx, y0 = o.by, x1 = x0 + o.bw, y1 = y0 + o.bh, mx = Math.min(16, o.bw / 2), my = Math.min(16, o.bh / 2);
    for (const [x, y] of [[x0 - r, y0 + my], [x0 - r, y1 - my], [x1 + r, y0 + my], [x1 + r, y1 - my], [x0 + mx, y0 - r], [x1 - mx, y0 - r], [x0 + mx, y1 + r], [x1 - mx, y1 + r]]) {
      const dh = Math.hypot(x - h.x, y - h.y); if (dh > maxD) continue;
      const s = dh + Math.hypot(x - goal.x, y - goal.y) * 1.3; if (s >= bs) continue;
      const fx = foe.x - x, fy = foe.y - y, fd = Math.hypot(fx, fy) || 1;
      if (fd < 90 || x < 20 || y < 20 || x > A.width - 20 || y > A.height - 20 || pointBlocked(g, x, y) || segClear(g, x, y, foe.x, foe.y, 2)) continue;
      let peek = null;
      for (const k of [34, -34, 58, -58]) { const px = x - fy / fd * k, py = y + fx / fd * k; if (!pointBlocked(g, px, py) && segClear(g, x, y, px, py, 4) && segClear(g, px, py, foe.x, foe.y, 3)) { peek = { x: px, y: py }; break; } }
      if (!peek && needPeek) continue;
      bs = s; best = { hide: { x, y, spot: 1 }, peek };
    }
  }
  return best;
}
// V27: tagged: run to where nobody can see you, and only there start turning. True once it is done.
function zdTurning(g, h, dt) {
  const Z = CONFIG.zdtm, sp = CONFIG.humans.speed * 1.5;
  if (h.turnMax !== Z.turnSec) { h.turnMax = h.outT = Z.turnSec; h.turnT = 0; h.lookT = 0; h.hideAt = null; }
  h.turnT += dt; h.lookT -= dt;
  if (h.lookT <= 0) {
    h.lookT = 0.4; h.inSight = seenByHumans(g, h);
    if (h.inSight) {                                   // who is closest to seeing you: hide from them
      let foe = null, bd = Infinity; const look = (e) => { const d = (e.x - h.x) ** 2 + (e.y - h.y) ** 2; if (d < bd) { bd = d; foe = e; } };
      if (g.phase === 1) look(g.p); for (const o of g.humans) if (!o.dead && o.state === 'active') look(o);
      const c = foe && zdCover(g, h, foe, h, 520, false);
      if (c) h.hideAt = { x: c.hide.x, y: c.hide.y, spot: 1 };
      else if (foe) { const d = Math.sqrt(bd) || 1; h.hideAt = null; h.ox = (h.x - foe.x) / d; h.oy = (h.y - foe.y) / d; }
    } else h.hideAt = null;
  }
  if (h.inSight) {
    if (h.hideAt && Math.hypot(h.hideAt.x - h.x, h.hideAt.y - h.y) > 6) { const q = steerDir(g, h, h.hideAt); h.x += q.x * sp * dt; h.y += q.y * sp * dt; h.face = Math.atan2(q.y, q.x); }
    else if (!h.hideAt) { h.x += h.ox * sp * dt; h.y += h.oy * sp * dt; }
    resolve(g, h);
  } else if ((h.outT -= dt) <= 0 && seenByHumans(g, h)) { h.outT = 0.4; h.inSight = true; h.lookT = 0; }      // spotted at the last moment: hide again
  return h.outT <= 0 || h.turnT >= Z.turnMaxSec;
}
// GO: everyone runs for cover on their own part of the field
function zdRush(g) {
  const A = CONFIG.arena;
  for (const h of g.humans) {
    if (h.dead) continue;
    const dir = h.team === 'red' ? 1 : -1, far = h.role === 'back' ? 420 : h.role === 'flank' ? 800 : 900;
    const goal = { x: clamp(h.x + dir * far, 60, A.width - 60), y: h.role === 'flank' ? (h.edge > 0 ? 260 : A.height - 260) : clamp(A.height / 2 + (h.lane || 0), 60, A.height - 60) };
    const from = { x: h.x + (goal.x - h.x) * 0.6, y: h.y + (goal.y - h.y) * 0.6, r: h.r }, c = zdCover(g, from, { x: h.team === 'red' ? A.width - 200 : 200, y: goal.y }, goal, 450, false);
    const to = c ? c.hide : freeSpot(g, goal.x, goal.y, 0, 90, h.r); h.rushTo = { x: to.x, y: to.y, spot: 1 }; h.rushT = 7;
  }
}
function zdtmUpdateHumans(g, dt) {
  const p = g.p, Z = CONFIG.zdtm, H = CONFIG.humans, A = CONFIG.arena, live = g.zr && g.zr.phase === 'live';
  const up = { red: [], blue: [] }; let onP = 0;        // V26: who is still in, and how many enemies are after you
  for (const h of g.humans) if (!h.dead && h.state === 'active' && up[h.team]) { up[h.team].push(h); if (h.tgt === p && g.phase === 1 && h.team !== p.team) onP++; }
  if (g.phase === 1 && up[p.team]) up[p.team].push(p);
  const near = (list, e, r) => { let n = 0; for (const o of list) if ((o.x - e.x) ** 2 + (o.y - e.y) ** 2 < r * r) n++; return n; };
  for (const h of g.humans) {
    if (h.dead) continue;
    if (h.state === 'tagged') {
      if (zdTurning(g, h, dt)) { const team = h.team; convertHuman(g, h); const z = g.zombies[g.zombies.length - 1]; if (z) z.team = team; }
      continue;
    }
    if (g.sweep) continue;
    if (h.stunT > 0) { h.stunT -= dt; continue; }
    h.kick = Math.max(0, (h.kick || 0) - dt * 7);
    const B = CONFIG.blasters[h.blaster || 0];
    if (h.reloadT > 0) { h.reloadT -= dt; if (h.reloadT <= 0) h.ammo = h.mag; }
    h.shootT -= dt; h.sockT -= dt; h.strafeT -= dt;
    // threats: zombies (always) and the other team
    let foe = null, fd = Infinity, zom = null, zd = Infinity;
    for (const z of g.zombies) {
      if (!isThreat(z)) continue;
      const d = Math.hypot(z.x - h.x, z.y - h.y); if (d < zd) { zd = d; zom = z; }
    }
    if (g.phase === 2 && !p.needBase) { const d = Math.hypot(p.x - h.x, p.y - h.y); if (d < zd) { zd = d; zom = p; } }
    const seen = (e, d) => d < B.range * 1.15 && segClear(g, h.x, h.y, e.x, e.y, 2);
    for (const o of g.humans) {
      if (o.dead || o.state !== 'active' || o.team === h.team) continue;
      const d = Math.hypot(o.x - h.x, o.y - h.y); if (d < fd && seen(o, d)) { fd = d; foe = o; }
    }
    if (g.phase === 1 && p.team !== h.team && p.eff.cloak <= 0 && (h.tgt === p || onP < Z.npcOnPlayer)) { const d = Math.hypot(p.x - h.x, p.y - h.y); if (d < fd && seen(p, d)) { fd = d; foe = p; } }
    // zombies close by are the bigger problem
    let tgt = foe, td = fd;
    if (zom && zd < 200 && zd < fd + 80 && segClear(g, h.x, h.y, zom.x, zom.y, 2)) { tgt = zom; td = zd; }
    // ducked behind cover: they still know who they were fighting, for a moment
    if (foe) { h.mem = foe; h.memT = 1.6; } else if (h.mem && ((h.memT -= dt) <= 0 || h.mem.dead || (h.mem === p ? g.phase !== 1 : h.mem.state !== 'active'))) h.mem = null;
    const duel = foe || h.mem || null, dd = foe ? fd : duel ? Math.hypot(duel.x - h.x, duel.y - h.y) : Infinity;
    if (tgt !== h.tgt && !(tgt === null && h.mem && h.tgt === h.mem)) { if (h.tgt === p && h.team !== p.team) onP--; if (tgt === p && h.team !== p.team) onP++; h.tgt = tgt; h.reactT = rand(Z.npcReact[0], Z.npcReact[1]); }
    h.reactT -= dt;
    // movement
    let vx = 0, vy = 0, sprint = false;
    const eff = B.range * Z.npcRange, foes = up[otherTeam(h.team)] || [], role = h.role || 'front'; let still = false;
    if (h.pushT > 0) h.pushT -= dt;
    if (h.rushTo && ((h.rushT -= dt) <= 0 || Math.hypot(h.x - h.rushTo.x, h.y - h.rushTo.y) < 16 || (foe && fd < eff * 0.8))) h.rushTo = null;
    if (zom && zd < 150) {                                  // back off from zombies, sideways
      const ax = (h.x - zom.x) / (zd || 1), ay = (h.y - zom.y) / (zd || 1);
      vx = ax - ay * h.side * 0.5; vy = ay + ax * h.side * 0.5; sprint = zd < 100;
    } else if (live && h.rushTo) {                          // GO: sprint to cover
      const q = steerDir(g, h, h.rushTo); vx = q.x; vy = q.y; sprint = true;
    } else if (duel) {
      if (h.strafeT <= 0) {                                 // think again: push, or fight from cover?
        h.strafeT = rand(0.6, 1.3); if (Math.random() < 0.5) h.side = -h.side;
        h.push = role !== 'back' && h.reloadT <= 0 && (h.pushT > 0 || duel.reloadT > 0.4 || near(up[h.team] || [], h, 380) > near(foes, duel, 380) + (role === 'front' ? 0 : 1));
        h.cv = h.push ? null : zdCover(g, h, duel, h, 190, h.reloadT <= 0);
      }
      const ax = (duel.x - h.x) / (dd || 1), ay = (duel.y - h.y) / (dd || 1);
      if (h.cv && (h.reloadT > 0 || dd < eff * 1.05)) {     // lean out, shoot, duck back; reload hidden
        if ((h.peekT = (h.peekT || 0) - dt) <= 0) { h.out = !h.out; const k = h.out ? Z.peekOut : Z.peekIn; h.peekT = rand(k[0], k[1]); }
        const to = h.reloadT <= 0 && h.out && h.cv.peek ? h.cv.peek : h.cv.hide, q = Math.hypot(to.x - h.x, to.y - h.y);
        if (q > 7) { vx = (to.x - h.x) / q; vy = (to.y - h.y) / q; sprint = h.reloadT > 0 && q > 40; } else still = true;
      } else if (h.reloadT > 0) {                           // no cover: get away from them, sideways
        vx = -ax * 0.7 - ay * h.side * 0.7; vy = -ay * 0.7 + ax * h.side * 0.7;
      } else {                                              // close in to a distance I can really shoot from, weaving
        const hold = eff * (h.push ? 0.5 : 0.8), k = dd > hold ? 1 : dd < hold * 0.6 ? -0.6 : 0, q = k > 0 && !foe ? steerDir(g, h, { x: duel.x, y: duel.y, spot: 1 }) : { x: ax * k, y: ay * k };
        vx = q.x - ay * h.side * (k > 0 ? 0.45 : 0.9); vy = q.y + ax * h.side * (k > 0 ? 0.45 : 0.9); sprint = k > 0 && (h.push || dd > eff);
      }
    } else if (live) {                                      // move up from cover to cover
      let tx = 0, ty = 0, pace = 0.75;
      if (foes.length) {
        if (h.hopT > 0) h.hopT -= dt;
        if (!h.hop || Math.hypot(h.hop.x - h.x, h.hop.y - h.y) < 18 || (h.hopMax -= dt) <= 0) {
          let ne = null, nd = Infinity; for (const o of foes) { const d = Math.hypot(o.x - h.x, o.y - h.y); if (d < nd) { nd = d; ne = o; } }
          const edge = h.edge > 0 ? 220 : A.height - 220, goal = role === 'flank' && Math.abs(ne.x - h.x) > 320 ? { x: ne.x, y: edge } : { x: ne.x, y: ne.y }, gd = Math.hypot(goal.x - h.x, goal.y - h.y) || 1;
          const stepN = Math.min(role === 'back' ? 260 : 400, gd), a = { x: h.x + (goal.x - h.x) / gd * stepN, y: h.y + (goal.y - h.y) / gd * stepN };
          const c = zdCover(g, h, ne, a, 460, false), ok = c && Math.hypot(c.hide.x - goal.x, c.hide.y - goal.y) < gd - 60;      // only forward
          const to = ok ? c.hide : freeSpot(g, a.x, a.y, 0, 60, h.r);
          h.hopT = h.hop ? (role === 'back' ? rand(0.6, 1.6) : rand(0, 0.5)) : 0; h.hop = { x: to.x, y: to.y, spot: 1 }; h.hopMax = 5;
        }
        tx = h.hop.x; ty = h.hop.y; pace = h.hopT > 0 ? 0 : 1; sprint = pace > 0 && role !== 'back' && (h.stam > 0.45 || (h.sprint && h.stam > 0.1));
      }
      else {                                                // V21: nobody left to push at: keep moving round the map, away from the zombies (they used to line up along one wall and run on the spot)
        if (!h.roam || (h.roamT -= dt) <= 0 || Math.hypot(h.roam.x - h.x, h.roam.y - h.y) < 70) {
          let best = null, bs = -1;
          for (let k = 0; k < 4; k++) { const q = freeSpot(g, rand(160, A.width - 160), rand(160, A.height - 160), 0, 120, h.r); let s = 1e9; for (const o of g.zombies) if (isThreat(o)) s = Math.min(s, Math.hypot(o.x - q.x, o.y - q.y)); s = Math.min(s, 900) + rand(0, 200); if (s > bs) { bs = s; best = q; } }
          h.roam = { x: best.x, y: best.y, spot: 1 }; h.roamT = rand(5, 9);
        }
        tx = h.roam.x; ty = h.roam.y;
      }
      const sd = steerDir(g, h, { x: clamp(tx, 40, A.width - 40), y: clamp(ty, 40, A.height - 40), spot: 1 }); vx = sd.x * pace; vy = sd.y * pace;
    }
    if (sprint && h.stam > 0.08) { h.stam = Math.max(0, (h.stam || 1) - dt * 0.32); h.sprint = true; } else { h.stam = Math.min(1, (h.stam === undefined ? 1 : h.stam) + dt * 0.22); h.sprint = false; }
    const l = Math.hypot(vx, vy); if (l > 1) { vx /= l; vy /= l; }
    const sp = h.sprint ? Z.npcSprint : Z.npcSpeed;
    // shoot
    if (live && tgt && h.reactT <= 0 && h.reloadT <= 0 && td < B.range * (tgt.team ? Z.npcRange : 1) && h.shootT <= 0) {
      const a = Math.atan2(tgt.y - h.y, tgt.x - h.x);
      if (Math.abs(angDiff(a, h.face)) < 0.35) {
        const lead = tgt === p ? 0 : 0, aa = a + rand(-1, 1) * (Z.npcAim + B.jitter * 0.6) + lead;
        g.bullets.push({ x: h.x, y: h.y, vx: Math.cos(aa) * B.speed * 0.9, vy: Math.sin(aa) * B.speed * 0.9, life: B.range / B.speed, dmg: 1, pierce: 0, owner: 'h', src: h, hit: [], color: B.color || '#9bd1ff', team: h.team });
        h.shootT = B.cooldown * rand(Z.npcRate[0], Z.npcRate[1]); h.kick = 1;
        if (--h.ammo <= 0) { h.reloadT = B.reload * rand(0.95, 1.2); if (Math.random() < 0.4) say(g, h.x, h.y - 22, pick(['Reloading!', 'Cover me!', 'Mag out!']), TEAM[h.team].color); }
      }
    }
    if (live && h.sockT <= 0 && h.socks > 0 && foe && fd > 110 && fd < 330) {
      h.sockT = rand(Z.npcSockEvery[0], Z.npcSockEvery[1]); h.socks--;
      g.grenades.push({ x: h.x, y: h.y, tx: foe.x + rand(-20, 20), ty: foe.y + rand(-20, 20), life: 1.4, ally: true, team: h.team, src: h });
      if (Math.random() < 0.5) say(g, h.x, h.y - 22, 'Sock out!', TEAM[h.team].color);
    }
    // facing: the target, else where I'm going
    const wantF = tgt ? Math.atan2(tgt.y - h.y, tgt.x - h.x) : duel && (h.cv || still) ? Math.atan2(duel.y - h.y, duel.x - h.x) : (vx || vy) ? Math.atan2(vy, vx) : h.face;
    h.face = turnTo(h.face || 0, wantF, dt * 9);
    let mvx = vx * sp, mvy = vy * sp;
    if (g.zones.length) [mvx, mvy] = groundMove(g, h, mvx, mvy, dt);
    const px = h.x, py = h.y;
    h.x += mvx * dt; h.y += mvy * dt; resolve(g, h);
    if (Math.abs(h.x - px - mvx * dt) + Math.abs(h.y - py - mvy * dt) > 0.5) h.side = -h.side;
  }
  // zombies tag humans of either team
  for (const h of g.humans) {
    if (h.dead || h.state !== 'active') continue;
    for (const z of g.zombies) {
      if (!canTag(z)) continue;
      if ((z.x - h.x) ** 2 + (z.y - h.y) ** 2 < (z.r + h.r + (z.reach || 0)) ** 2) { tagHuman(g, h, false); break; }
    }
  }
  g.humans = g.humans.filter((h) => !h.dead);
}

// the next round of the match is a fresh game on the same match object
function zdtmNext(g) {
  if (!g.zdtm.story) g.run.stage = g.zdtm.map;
  const n = newGame(g.run); n.storyIdx = g.storyIdx; if (g.zdtm.story) n.coins = g.coins; n.playerName = g.playerName;
  return n;
}

'use strict';
// V10 story run (pure logic, no DOM). A run is:
//   Stage 1  ZTDM (Red vs Blue, no upgrades, just for points - everyone makes it to stage 2)
//   Stage 2  Park War            scenario (Supply Run / Rescue)       -> boss (John Zena / Gingerbread Man)
//   Stage 3  Mall Parking Lot    scenario (Escort / Hold the Line)    -> boss (The Mod / The OZ)
//   Stage 4  Candy Cane Forest   scenario (Extraction / Signal Fires) -> big boss (Zanta / The BFZ / Mall Santa)
// A stage is cleared only by beating its boss. After every stage: DART SWEEP (darts -> Z Creds), then the
// shop (one-use power-ups). Turning (or failing the scenario) ends the run; the score turns into banked Brains.
// Run carries over: level, XP, weapons, passives, special, Sock Ninja upgrades, shop items, surviving squad.

const Run = {
  s: null,                         // the run in progress
  start(base) {
    this.s = { base, idx: 0, score: 0, creds: 0, carry: null, items: [], zdtmWins: 0, zdtmTags: 0, stages: 0, bosses: 0, brains: 0,
      sweeps: [], seen: {}, squad: null, startT: 0, time: 0, hard: base.mode === 'hardcore', rerolls: null, zdtmMatch: null };
    return this.makeGame();
  },
  active() { return !!this.s; },
  def() { return CONFIG.story.stages[this.s.idx]; },

  // Build the game for the current stage.
  makeGame() {
    const s = this.s, d = this.def(), base = s.base, c = s.carry;
    const run = Object.assign({}, base, { mods: c && c.mods ? c.mods : Object.assign({}, base.mods), special: c && c.special ? c.special : base.special, start: Object.assign({}, base.start) });
    if (d.kind === 'zdtm') {
      run.stage = d.map;
      s.zdtmMatch = s.zdtmMatch || newZdtmMatch({ story: true, map: d.map, bestOf: 3, awfulsTie: true });
      run.zdtm = s.zdtmMatch;
    } else {
      run.stage = d.stage;
      const sq = CONFIG.story.squad[Math.max(0, s.idx - 1)] + (base.start.allies || 0);
      run.story = Object.assign({}, d, { idx: s.idx, squad: sq });
      run.start.allies = 0;
    }
    if (c && c.blaster !== undefined) run.start.blaster = c.blaster;
    const g = newGame(run);
    g.storyIdx = s.idx; g.run.storyRun = true;
    if (d.kind !== 'zdtm') this.applyCarry(g);
    return g;
  },

  // What a stage hands to the next one.
  takeCarry(g) {
    const p = g.p, s = this.s;
    s.carry = {
      mods: g.mods, level: g.level, xp: g.xp, inv: g.inv, evo: g.evo, special: g.special, spLvl: g.spLvl, sk: g.sk,
      bcar: p.bcar, dtap: p.dtap, ext: p.ext, blaster: p.blaster, prevBl: p.prevBl, ammo: p.ammo, sockLvl: p.sockLvl, caneLvl: p.caneLvl, antidote: p.antidote, armor: p.armor, items: (p.items || []).slice(), bonusSocks: p.bonusSocks || 0,
      rerolls: g.rerolls, skips: g.skips, banishes: g.banishes, banished: g.banished, picks: g.picks, darts: p.darts, balls: p.balls, gotBalls: g.gotBalls,
      squad: g.humans.filter((h) => !h.dead && h.state === 'active' && h.name && !h.vip).map((h) => h.name),
    };
  },
  applyCarry(g) {
    const c = this.s.carry, p = g.p; if (!c) { this.applyStageStart(g); return; }
    if (c.first) { p.items = c.items.slice(); p.antidote = p.antidote || !!c.antidote; p.bonusSocks = c.bonusSocks; if (c.rerolls) g.rerolls = (g.rerolls || 0) + c.rerolls; this.applyStageStart(g); return; }
    g.level = c.level; g.xp = c.xp; if (c.inv) g.inv = c.inv; if (c.evo) g.evo = c.evo; g.sk = c.sk;
    if (c.special) { g.special = c.special; g.spLvl = c.spLvl || 1; }
    p.bcar = c.bcar; p.dtap = c.dtap; p.ext = c.ext;
    p.blaster = c.blaster; p.ammo = magOf(g, CONFIG.blasters[p.blaster]); p.sockLvl = c.sockLvl; p.caneLvl = c.caneLvl;
    p.prevBl = c.prevBl; if (CONFIG.blasters[p.blaster].oneMag) p.ammo = Math.min(p.ammo, c.ammo);      // the MOAB comes along with what is left in it
    p.antidote = c.antidote; p.armor = c.armor || p.armor; p.items = c.items.slice(); p.bonusSocks = c.bonusSocks;
    p.socks = sockCarry(g);
    ['rerolls', 'skips', 'banishes', 'banished', 'picks'].forEach((k) => { if (c[k] !== undefined) g[k] = c[k]; });
    if (g.ammoLim && c.darts !== undefined) { p.darts = c.darts; p.balls = c.balls || 0; g.gotBalls = c.gotBalls; p.ammo = 0; loadFromPool(g, CONFIG.blasters[p.blaster].oneMag ? c.ammo : magOf(g, CONFIG.blasters[p.blaster])); }
    // surviving squad-mates keep their names; the rest are fresh faces (reinforcements)
    c.squad.forEach((n, i) => { if (g.humans[i]) g.humans[i].wantName = n; });
    this.applyStageStart(g);
  },
  applyStageStart(g) {
    if (g.char && g.char.stageArmor) g.p.armor = true;     // DDW: armored up at the start of every stage
  },

  // After the shop: on to the next stage. Returns the next game (or null when the run is over).
  advance(g) {
    const s = this.s;
    if (s.idx === 0) s.carry = { first: true, items: (g.p.items || []).slice(), antidote: g.p.antidote, bonusSocks: g.p.bonusSocks || 0, rerolls: Math.max(0, g.rerolls - CONFIG.vs.rerolls) };   // after ZTDM only the shop buys carry
    else { this.takeCarry(g); if (g.ammoLim) s.carry[poolOf(CONFIG.blasters[g.p.blaster])] += g.p.ammo; }
    s.time += g.t;
    s.idx++;
    if (s.idx >= CONFIG.story.stages.length) return null;
    return this.makeGame();
  },
  end() { this.s = null; },
};

// ----------------------------------------------------------------- seeds ----
// A seed makes every player's campaign the same: the mission and boss on each stage.
//  - any word ("SNOWDAY") picks from each stage's normal pools, the same way for everyone
//  - EVENT codes (Z13- + 7 letters, made in the dev seed editor) fix the missions and bosses, switch the
//    Workshop upgrades off, and limit the characters (any allowed one is playable, locked or not).
//    A check letter means a typo is rejected instead of starting some other campaign.
//    Event scores go on their own Z13 EVENT leaderboard.
const Seed = {
  code: '', plan: null, filter: null, random: true, invalid: false, pickChar: null, urlSeed: '',
  ABC: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',             // no I, O, 0, 1: easy to read off a screen
  clean(code) { return String(code || '').trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '').slice(0, 24); },
  set(code) {
    code = this.clean(code);
    this.code = code; this.invalid = false; this.plan = code ? this.parse(code) : null;
    if (code && !this.plan) { this.invalid = true; this.code = ''; }
  },
  isEvent(code) { return /^Z13-/.test(code || ''); },
  stageDefs() { return CONFIG.story.stages.filter((d) => d.kind !== 'zdtm'); },
  scnIds() { return Object.keys(CONFIG.scenarios); },
  bossIds() { return Object.keys(CONFIG.bosses).filter((k) => k !== 'schedule').concat(['zanta']); },
  check(d) { return (Math.imul(d ^ (d >>> 13), 0x9e3779b1) >>> 27) & 31; },
  parse(code) {
    const st = this.stageDefs();
    if (this.isEvent(code)) {
      const t = code.slice(4); if (!/^[A-Z2-9]{7}$/.test(t)) return null;
      let n = 0; for (const ch of t) { const k = this.ABC.indexOf(ch); if (k < 0) return null; n = n * 32 + k; }
      const chk = n % 32, d = Math.floor(n / 32);
      if (this.check(d) !== chk) return null;
      const sc = this.scnIds(), bo = this.bossIds(), all = CONFIG.meta.characters;
      const stages = st.map((x, i) => { const b = (d >>> (i * 6)) & 63; return { scn: sc[b & 7] || x.scenarios[0], boss: bo[b >>> 3] || x.bosses[0] }; });
      const mask = (d >>> 18) & 127, chars = all.filter((c, i) => mask & (1 << i)).map((c) => c.id);
      return { stages, chars: chars.length ? chars : all.slice(0, 4).map((c) => c.id), noUp: true, event: true, salt: (d >>> 25) & 31 };
    }
    let h = 2166136261; for (const ch of code) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const rng = mulberry32(h >>> 0);
    return { stages: st.map((d) => ({ scn: d.scenarios[Math.floor(rng() * d.scenarios.length)], boss: d.bosses[Math.floor(rng() * d.bosses.length)] })), chars: null, mode: null };
  },
  encode(E) {                                          // the dev seed editor's event code
    const sc = this.scnIds(), bo = this.bossIds(), all = CONFIG.meta.characters;
    let d = 0;
    E.stages.forEach((s, i) => { d |= ((Math.max(0, sc.indexOf(s.scn)) & 7) | ((Math.max(0, bo.indexOf(s.boss)) & 7) << 3)) << (i * 6); });
    let mask = 0; all.forEach((c, i) => { if (E.chars.includes(c.id)) mask |= 1 << i; });
    d = (d | (mask << 18) | ((E.salt & 31) << 25)) >>> 0;
    let n = d * 32 + this.check(d), t = '';
    for (let i = 0; i < 7; i++) { t = this.ABC[n % 32] + t; n = Math.floor(n / 32); }
    return 'Z13-' + t;
  },
  link(code) { return location.origin + location.pathname.replace(/index\.html$/, '') + '?event&seed=' + code; },
  stage(idx) { return this.plan && this.plan.stages[idx - 1]; },   // story idx 1..3 (0 is the ZTDM match)
  describe() {
    if (!this.plan) return 'No seed: a random campaign.';
    const P = this.plan, sc = CONFIG.scenarios;
    if (!P.event) return 'Same missions and bosses for everyone on this seed.';
    return 'Z13 EVENT: ' + P.stages.map((s, i) => (i + 1) + ': ' + sc[s.scn].name + ' / ' + bossName(s.boss, i + 1)).join('   ') + '   No upgrades.';
  },
  random6() { this.roll(); },
  roll() { let c = ''; for (let i = 0; i < 6; i++) c += this.ABC[Math.floor(Math.random() * 32)]; this.set(c); this.random = true; },
  saved() { try { return JSON.parse(localStorage.getItem('hvzSeeds') || '[]'); } catch (e) { return []; } },
  save(code) {
    const l = [code].concat(this.saved().filter((c) => c !== code)).slice(0, 8);
    try { localStorage.setItem('hvzSeeds', JSON.stringify(l)); } catch (e) { /* storage full or blocked */ }
    try { navigator.clipboard.writeText(code).catch(() => { /* not allowed */ }); } catch (e) { /* no clipboard */ }
  },
  // the run config with the seed's rules applied: event = no Workshop upgrades, one of the allowed characters
  runConfig() {
    const P = this.plan, m0 = Meta.mode, sel = Meta.selected, lv = Meta.level;
    if (P && P.mode) Meta.mode = P.mode;
    if (P && P.noUp) { Meta.level = () => 0; Meta.mode = 'upgrades'; }
    if (P && P.chars) { const want = P.chars.includes(this.pickChar) ? this.pickChar : P.chars.includes(Meta.p.sel) ? Meta.p.sel : P.chars[0]; Meta.selected = () => want; }
    try { return Meta.runConfig(); } finally { Meta.mode = m0; Meta.selected = sel; Meta.level = lv; }
  },
};

// ---------------------------------------------------------------- stages ----
function storyInit(g) {
  const S = g.story;
  g.storyIdx = S.idx; g.scnDone = false; g.stageDone = false; g.credFound = 0; g.decoy = null;
  placeCredChests(g);
  const sd = Seed.stage(S.idx), id = sd ? sd.scn : pick(S.scenarios);
  if (typeof scnStart === 'function') scnStart(g, id);
  const st = g.stage;
  g.stageIntroT = 0.3; g.hintT = CONFIG.story.hintEvery;
  g.mode = 'brief'; g.brief = { t: 0 };              // the stage briefing card: map, objective, the run so far
}
function closeBrief(g) {
  if (g.mode !== 'brief' || g.brief.t < 0.5) return;
  g.brief = null; g.mode = 'playing';
  banner(g, 'STAGE ' + (g.story.idx + 1) + ': ' + g.stage.name.toUpperCase() + '  -  ' + (g.scn ? CONFIG.scenarios[g.scn.id].name.toUpperCase() : ''), '#ffd166', 3.5);
}

// 1-2 brown treasure chests hidden somewhere on every map: one Z Cred each
function placeCredChests(g) {
  const R = CONFIG.story.credChests, n = R[0] + Math.floor(Math.random() * (R[1] - R[0] + 1));
  g.credChests = [];
  for (let i = 0; i < n; i++) {
    let best = null;
    for (let k = 0; k < 30; k++) {                    // tucked in next to some cover, far from the start
      const o = g.obstacles[Math.floor(Math.random() * g.obstacles.length)]; if (!o || o.temp) continue;
      const cx = o.shape === 'circle' ? o.x : o.x + o.w / 2, cy = o.shape === 'circle' ? o.y : o.y + o.h / 2;
      const pos = freeSpot(g, cx, cy, 30, 80, 14);
      if (Math.hypot(pos.x - g.p.x, pos.y - g.p.y) > 700 && !g.credChests.some((c) => Math.hypot(c.x - pos.x, c.y - pos.y) < 500)) { best = pos; break; }
    }
    if (best) g.credChests.push({ x: best.x, y: best.y, got: false, bob: Math.random() * 6 });
  }
}
function updateCredChests(g) {
  if (!g.credChests || g.phase !== 1) return;
  const p = g.p;
  for (const c of g.credChests) {
    if (c.got || (c.x - p.x) ** 2 + (c.y - p.y) ** 2 > (p.r + 20) ** 2) continue;
    c.got = true; g.credFound = (g.credFound || 0) + 1; sfx(g, 'chest'); buzz(g, 40);
    say(g, c.x, c.y - 26, '+1 Z CRED!', '#ffd166'); confetti(g, c.x, c.y, 26, 200, 0.7, undefined, 0, ['#ffd166', '#b8742a', '#ffffff']);
  }
}

function storyUpdate(g, dt, inp) {
  const p = g.p;
  if (g.storyEndT !== undefined) { g.storyEndT -= dt; if (g.storyEndT <= 0) storyOver(g, false, g.storyEndWhy || 'You were tagged'); return; }
  if (g.oneOfUsT !== undefined) { oneOfUs(g, dt); return; }
  updateItems(g, dt);
  updateCredChests(g);
  if (g.sweep) { updateSweep(g, dt); return; }
  if (g.sweepDelay !== undefined) { g.sweepDelay -= dt; if (g.sweepDelay <= 0) { g.sweepDelay = undefined; startSweep(g); } return; }
  const SY = CONFIG.story;
  if (!g.scnDone) {
    const r = typeof scnUpdate === 'function' ? scnUpdate(g, dt, inp) : null;
    if (r === 'done') objectiveDone(g);
    else if (r && r.fail) { scnFail(g, r.why, r.at); return; }
    else if (g.phase === 2 && g.t >= SY.bossMinSec) objectiveDone(g, true);   // you turned: the squad still gets its boss fight
    else if (g.t >= SY.bossMaxSec) {                 // V15: the boss comes by 5:00 no matter what (no farming the stage)
      objectiveDone(g, true); sfx(g, 'alarm');
      banner(g, "TIME'S UP!  The boss is coming...", '#ff9a9a', 3.5);
    }
    else scnHint(g, dt);
  } else if (!g.stageBossOn) {
    if (g.t >= g.bossAt) spawnStageBoss(g);
    else {                                           // objective done early: hold out until the boss arrives
      g.holdT = (g.holdT || 0) - dt;
      if (g.holdT <= 0) { g.holdT = SY.holdoutEvery; scnWave(g, g.p.x, g.p.y, SY.holdoutN, 600, 820); }
    }
  } else if (!g.stageDone && g.mode === 'playing' && stageBossDead(g)) stageClear(g);
  if (g.phase === 2 && g.mode === 'playing' && !g.stageDone && !g.humans.some((h) => !h.dead && h.state === 'active')) {
    storyOver(g, false, 'Every human was turned');  // you kept going as a zombie until the end
    return;
  }
  finalStandCheck(g, dt);
}
// The objective is done: the boss comes at the LATER of now (+ a beat) and minute 4.
function objectiveDone(g, quiet) {
  if (g.scn && g.scn.carrying) { g.scn.carrying.state = 'ground'; g.scn.carrying = null; } g.p.carrying = null;
  g.scnDone = true; g.bossAt = Math.max(g.t + 2.5, CONFIG.story.bossMinSec); g.holdT = 6;
  if (quiet) return;
  sfx(g, 'win');
  banner(g, g.bossAt - g.t > 5 ? 'OBJECTIVE COMPLETE!  Now hold out - something big is coming...' : 'OBJECTIVE COMPLETE!  Something big is coming...', '#7bf0a0', 3.5);
}
// Every so often a squad-mate shouts what to do (only while nothing's moving on the objective)
function scnHint(g, dt) {
  g.hintT = (g.hintT || 0) - dt;
  if (g.hintT > 0 || g.phase !== 1 || typeof scnHintLine !== 'function') return;
  g.hintT = CONFIG.story.hintEvery;
  const line = scnHintLine(g); if (!line) return;
  const h = g.humans.filter((m) => !m.dead && m.state === 'active' && m.name && !m.trapped).sort((a, b) => (a.x - g.p.x) ** 2 + (a.y - g.p.y) ** 2 - (b.x - g.p.x) ** 2 - (b.y - g.p.y) ** 2)[0];
  if (h) say(g, h.x, h.y - 24, h.name + ': ' + line, '#ffd166');
}

// Isaac-style: the boss is drawn from the stage's pool, never announced in advance.
function spawnStageBoss(g) {
  const sd = Seed.stage(g.story.idx), S = Run.s; let id = g.devBoss || (sd ? sd.boss : pick(g.story.bosses));
  if (typeof Theme !== 'undefined' && !Theme.xmas && !g.devBoss) {     // the normal version has fewer bosses: stand-ins, and never The Mod twice in one run
    id = Theme.bossFor(id, g.story.idx);
    if (S) { if (id === 'mod' && S.hadMod) id = 'oz'; if (id === 'mod') S.hadMod = true; }
  }
  g.stageBossId = id; g.stageBossOn = true;
  if (id === 'zanta') spawnZanta(g);
  else if (id === 'oz') spawnOZ(g, { stageBoss: true, tier: g.story.idx - 1 });
  else spawnBoss(g, id, { stageBoss: true, tier: g.story.idx - 1 });
  if (typeof Music !== 'undefined' && Music.setBoss) g.bossMusic = true;
}
function stageBossDead(g) {
  if (g.stageBossId === 'zanta') return !g.zanta;
  return !(g.bosses || []).some((b) => b.stageBoss && !b.dead);
}
function stageClear(g) {
  g.banner = null;                                   // V25: the card says it
  const s = Run.s, SC = CONFIG.story.score;
  g.stageDone = true; g.bossMusic = false;
  if (s) { (s.passed = s.passed || []).push(g.scn ? g.scn.id : '?'); s.stages++; s.bosses++; s.score += SC.stage + SC.boss; }
  sfx(g, 'evolve'); buzz(g, 120);
  confetti(g, g.p.x, g.p.y, 80, 340, 1.1);
  const last = !s || s.idx >= CONFIG.story.stages.length - 1;
  g.clear = { t: 0, pts: SC.stage + SC.boss, boss: bossName(g.stageBossId, g.storyIdx),
    scn: g.scn ? CONFIG.scenarios[g.scn.id].name : '', kills: g.kills || 0, chests: g.credFound || 0, last, turned: g.phase === 2 };
  g.mode = 'clear';
}
function closeClear(g) {
  if (g.mode !== 'clear' || g.clear.t < 0.8) return;
  const c = g.clear; g.clear = null; g.mode = 'playing';
  if (c.turned) storyOver(g, false, 'Your squad beat the boss without you');
  else if (c.last) storyOver(g, true, 'You made it through the whole night!');
  else { g.sweepDelay = 0.6; g.p.invuln = Math.max(g.p.invuln, 1); g.p.martyrT = 0; for (const c of g.chests) { c.x = g.p.x; c.y = g.p.y; } }
}

// ------------------------------------------------------------ dart sweep ----
function startSweep(g, sup) {
  g.banner = null;
  const p = g.p, SS = CONFIG.story.superSweep;
  g.bullets.length = 0; p.tapQ = null; p.fireT = 0;   // no stray darts flying as the sweep starts
  g.sweep = { t: sup ? SS.sec : CONFIG.story.sweepSec, got: 0, max: sup ? SS.sec : CONFIG.story.sweepSec, super: !!sup };
  g.gems.length = 0;                                 // V27: a sweep is for darts only, no XP
  g.bullets = []; g.blasts = []; g.beams = []; p.stunT = 0; p.carrying = null; p.needBase = false; p.invuln = 0; g.cut = null;   // nobody has a blaster out, nobody is stunned
  for (const h of g.humans) { h.stunT = 0; h.possessed = null; if (h.state === 'tagged') h.state = 'active'; }
  g.p.martyrT = 0;
  for (const z of g.zombies) if (!z.dead && z.state !== 'out') { goOut(g, z); z.outT = 999; }   // the game's over: zombies wander off
  for (const z of g.zombies) z.outT = 999;
  if (typeof freeKrampusVictim === 'function') freeKrampusVictim(g);
  g.bosses = []; g.krampus = null; g.zanta = null; g.balls = []; g.grenades = []; g.decoy = null;
  if (g.phase === 2) { g.phase = 1; p.needBase = false; p.downed = 0; }   // everyone sweeps, zombies too
  for (const k in p.eff) p.eff[k] = 0;
  // every spent dart of the night is on the floor: make sure there are plenty to scramble for
  const want = 220 - g.darts.length;
  for (let i = 0; i < want; i++) {
    const pos = freeSpot(g, p.x, p.y, 40, 1300, 4);
    g.darts.push({ x: pos.x, y: pos.y, a: rand(0, 6.28), ball: false, color: '#c8102e', vx: 0, vy: 0, spin: 0, mine: false });
  }
  g.sweep.total = g.darts.length;
  if (sup) { sfx(g, 'evolve'); introduce(g, 'supersweep', true); } else introduce(g, 'sweep');   // the super sweep explains itself every run   // the HUD says it all (a banner would cover the countdown)
  sfx(g, 'alarm'); buzz(g, 80);
  if (typeof Music !== 'undefined') g.bossMusic = false;
}
// Z Creds for a sweep: 1-3 (hardcore: at most 1). Never 10, however many darts you grab.
function credsFor(n, hard) {
  const C = CONFIG.story.creds;
  if (hard) return n >= C.hardcoreAt ? Math.min(1, C.hardcoreMax) : 0;
  let c = 0; for (const k of C.per) if (n >= k) c++;
  return Math.min(C.max, c);
}
function updateSweep(g, dt) {
  const W = g.sweep, p = g.p, M = CONFIG.player.magnetRadius * (g.mods.magnet || 1) * 1.2 * (W.super ? CONFIG.story.superSweep.magnetMult : 1), step = CONFIG.xp.gemMagnetSpeed * (W.super ? 2.6 : 1.4) * dt;
  W.t -= dt;
  let got = 0;
  for (let i = g.darts.length - 1; i >= 0; i--) {     // your darts: vacuumed in from pickup range
    const d = g.darts[i], dx = p.x - d.x, dy = p.y - d.y, q = Math.hypot(dx, dy);
    if (q > M) continue;
    if (q > 14) { d.x += dx / q * Math.min(step, q); d.y += dy / q * Math.min(step, q); d.vx = d.vy = 0; continue; }
    g.darts.splice(i, 1); got++;
    if (g.ammoLim) addAmmo(g, d.ball ? 'balls' : 'darts', 1);
  }
  if (got) { W.got += got; g.pickN = (g.pickN || 0) + got; if (g.t - (g.pickSfxAt || -9) > 0.08) { g.pickSfxAt = g.t; sfx(g, 'dartpick'); } }
  if (g.pickN && g.t - (g.pickSayAt || -9) > 0.6) { say(g, p.x, p.y - 30, '+' + g.pickN, '#9bd1ff'); g.pickN = 0; g.pickSayAt = g.t; }
  // the squad scrambles for them too
  for (const h of g.humans) {
    if (h.dead || h.state !== 'active') continue;
    if (!h.sweepT || h.sweepT.taken) {
      let best = null, bd = 600 * 600;
      for (const d of g.darts) { const q = (d.x - h.x) ** 2 + (d.y - h.y) ** 2; if (q < bd) { bd = q; best = d; } }
      h.sweepT = best;
    }
    const d = h.sweepT; if (!d) continue;
    const dx = d.x - h.x, dy = d.y - h.y, q = Math.hypot(dx, dy) || 1, sp = CONFIG.humans.speed * 1.35 * dt;
    if (q < 10) { const k = g.darts.indexOf(d); if (k >= 0) g.darts.splice(k, 1); d.taken = true; h.sweepT = null; if (Math.random() < 0.04) say(g, h.x, h.y - 22, pick(['Mine!', 'Got one!', 'Dibs!', 'That one was mine anyway']), '#cfe6ff'); }
    else { h.x += dx / q * Math.min(sp, q); h.y += dy / q * Math.min(sp, q); h.face = Math.atan2(dy, dx); resolve(g, h); }
  }
  if (W.t <= 0 && W.super) { superSweepDone(g); return; }
  if (W.t <= 0 && g.zdEnd && typeof zdFinish === 'function') { zdFinish(g); return; }   // standalone ZTDM: sweep, then the result
  if (W.t <= 0) {
    const creds = credsFor(W.got, g.ammoLim || (Run.s && Run.s.hard));
    const M = g.zdtm, win = M && M.story && M.winner === M.team ? CONFIG.story.zdtmWinCred : 0;      // V26: the match win pays too
    g.bag = { t: 0, darts: W.got, creds, chests: g.credFound || 0, win };
    if (Run.s) { Run.s.creds += creds + win + (g.credFound || 0); Run.s.sweeps.push(W.got); Run.s.brains += g.coins || 0; Run.s.score += (g.coins || 0) * CONFIG.story.score.brain; }
    g.coins = 0; g.credFound = 0;
    g.sweep = null; g.mode = 'bag'; sfx(g, 'chest');
  }
}

// bag animation -> shop (or the final tally after the last stage)
function storyIdle(g, dt) {
  if (g.mode === 'brief' && g.brief) g.brief.t += dt;
  if (g.mode === 'clear' && g.clear) g.clear.t += dt;
  if (g.mode === 'turnpick' && g.turnpick) g.turnpick.t += dt;
  if (g.mode === 'bag' && g.bag) {
    g.bag.t += dt;
    if (g.bag.t > 3.6) openShop(g);
  }
}

// ------------------------------------------------------------------ shop ----
function shopPrice(bought) { return bought + 1; }      // 1 item = 1, 2 items = 1+2 = 3, 3 items = 6 ...
function openShop(g) {
  const SH = CONFIG.shop, ninja = isNinja(g);
  const pool = SH.items.filter((it) => !(ninja && it.noNinja)).sort(() => Math.random() - 0.5).slice(0, SH.offer);
  const offer = pool.map((it) => it.id);
  if (g.zdtm) for (const id of SH.afterZdtm) if (!offer.includes(id)) offer[Math.floor(Math.random() * offer.length)] = id;
  g.shop = { offer, bought: 0, msg: '' };
  g.mode = 'shop';
}
const shopItem = (id) => CONFIG.shop.items.find((it) => it.id === id);
function holds(g, id) { return id === 'antidote' ? !!g.p.antidote : id === 'socks' ? g.p.bonusSocks > 0 : hasItem(g, id); }
function buyItem(g, id) {
  const sh = g.shop, it = shopItem(id), s = Run.s; if (!sh || !it || !s) return false;
  if (id !== 'reroll' && holds(g, id)) { sh.msg = "You can't hold two of the same item."; return false; }
  const price = shopPrice(sh.bought);
  if (s.creds < price) { sh.msg = 'Not enough Z Creds (' + price + ' needed).'; return false; }
  s.creds -= price; sh.bought++; sh.msg = it.name + ' bought!';
  const p = g.p;
  if (id === 'antidote') p.antidote = true;
  else if (id === 'socks') p.bonusSocks = 2;
  else if (id === 'reroll') g.rerolls = (g.rerolls || 0) + 1;
  else p.items.push(id);
  sfx(g, 'coin');
  return true;
}
function leaveShop(g) { if (g.mode === 'shop') { g.shop = null; g.mode = 'next'; } }

// ----------------------------------------------------------- items in use ----
const activeItems = (g) => (g.p.items || []).filter((id) => { const it = shopItem(id); return it && !it.passive; });
function useItem(g, slot) {
  const id = activeItems(g)[slot], p = g.p, SH = CONFIG.shop; if (!id || g.phase !== 1 || g.mode !== 'playing') return false;
  useItemId(g, id); sfx(g, 'special'); buzz(g, 30);
  if (id === 'cloak') { p.eff.cloak = SH.cloakSec; say(g, p.x, p.y - 30, 'Cloaked! Fire to break it', '#4dd2ff'); }
  else if (id === 'decoy') { g.decoy = { x: p.x, y: p.y, r: 12, t: SH.decoySec, decoy: true, face: Math.atan2(p.dy, p.dx) }; say(g, p.x, p.y - 30, 'Decoy down!', '#ffd166'); }
  else if (id === 'barricade') {
    const ax = p.dx, ay = p.dy, horiz = Math.abs(ax) > Math.abs(ay), w = horiz ? 34 : 220, h = horiz ? 220 : 34;
    const cx = p.x + ax * (p.r + 80), cy = p.y + ay * (p.r + 80);
    const o = { kind: 'crate', shape: 'rect', x: cx - w / 2, y: cy - h / 2, w, h, temp: SH.barricadeSec, tempMax: SH.barricadeSec };
    o.bx = o.x; o.by = o.y; o.bw = w; o.bh = h; g.obstacles.push(o); confetti(g, cx, cy, 20, 160, 0.5, undefined, 0, ['#b8742a', '#e6c08a']);
  } else if (id === 'rapid') { p.eff.rapid = SH.rapidSec; say(g, p.x, p.y - 30, 'RAPID FIRE!', '#ffd166'); }
  else if (id === 'magnet') { g.magnetT = 3; say(g, p.x, p.y - 30, 'DART MAGNET!', '#9bd1ff'); }
  return true;
}
function updateItems(g, dt) {
  if (g.decoy) { g.decoy.t -= dt; if (g.decoy.t <= 0) { puff(g, g.decoy.x, g.decoy.y, '#b8742a', 12, 120, 0.5); g.decoy = null; } }
  if (g.magnetT > 0) {                                // every dart on the map flies to you
    g.magnetT -= dt; const p = g.p, step = 900 * dt; let got = 0;
    for (let i = g.darts.length - 1; i >= 0; i--) {
      const d = g.darts[i], dx = p.x - d.x, dy = p.y - d.y, q = Math.hypot(dx, dy) || 1;
      if (q < 16) { g.darts.splice(i, 1); got++; if (g.ammoLim) addAmmo(g, d.ball ? 'balls' : 'darts', 1); if (g.sweep) g.sweep.got++; }
      else { d.x += dx / q * Math.min(step, q); d.y += dy / q * Math.min(step, q); d.vx = d.vy = 0; }
    }
    if (got && Math.random() < 0.3) sfx(g, 'dartpick');
  }
}

// --------------------------------------------------- failing a scenario ----
function scnFail(g, why, at) {
  g.oneOfUsT = 3.6; g.oneOfUsAt = at || { x: g.p.x, y: g.p.y }; g.oneOfUsWhy = why; g.oneOfUsSay = 0;
  banner(g, 'ONE OF US! ONE OF US!', '#9be37b', 3.6); sfx(g, 'lose');
  for (const h of g.humans) if (!h.dead && h.state === 'active') h.rogue = { x: g.oneOfUsAt.x + rand(-70, 70), y: g.oneOfUsAt.y + rand(-70, 70), t: 5 };
}
function oneOfUs(g, dt) {
  g.oneOfUsT -= dt; g.oneOfUsSay -= dt;
  const at = g.oneOfUsAt;
  if (g.oneOfUsSay <= 0) {                           // everyone crowds round the tagged VIP and chants
    g.oneOfUsSay = 0.8;
    const near = g.zombies.filter((z) => z.state === 'active' && (z.x - at.x) ** 2 + (z.y - at.y) ** 2 < 700 * 700).slice(0, 6);
    for (const z of near) say(g, z.x, z.y - z.r - 14, pick(CONFIG.chatter.oneOfUs), '#9be37b');
    for (const h of g.humans) if (!h.dead && h.state === 'active' && Math.random() < 0.4) say(g, h.x, h.y - 22, 'One of Us!', '#cfe6ff');
  }
  for (const z of g.zombies) if (z.state === 'active') { const dx = at.x - z.x, dy = at.y - z.y, d = Math.hypot(dx, dy); if (d > 60) { z.x += dx / d * 60 * dt; z.y += dy / d * 60 * dt; z.face = Math.atan2(dy, dx); } }
  if (g.oneOfUsT <= 0) { g.oneOfUsT = undefined; storyOver(g, false, g.oneOfUsWhy || 'The objective failed'); }
}

// --------------------------------------------------------------- the end ----
// The run is over (won, tagged, rage quit, objective failed, everyone turned): one last SUPER DART SWEEEEEEP, then the tally.
function storyOver(g, win, why) {
  if (!Run.s || g.superDone || (g.sweep && g.sweep.super)) { finishStory(g, win, why); return; }
  g.superDone = true; g.superEnd = { win, why };
  g.storyEndT = undefined; g.oneOfUsT = undefined; g.sweepDelay = undefined; g.mode = 'playing'; g.cut = null;
  startSweep(g, true);
}
function superSweepDone(g) {
  const W = g.sweep, s = Run.s, cap = CONFIG.story.superSweep.capPct;
  const pct = W.total ? W.got / W.total * 100 : 0, bonusPct = Math.min(cap, pct);
  const pts = Math.round((s ? s.score : 0) * bonusPct / 100);
  if (s) { s.score += pts; s.superSweep = { darts: W.got, total: W.total, pct: Math.round(pct), bonusPct: Math.round(bonusPct * 10) / 10, pts }; }
  g.sweep = null;
  finishStory(g, g.superEnd ? g.superEnd.win : false, g.superEnd ? g.superEnd.why : 'The campaign is over');
}
// You were tagged in a run: keep playing as a zombie, or call it
function turnChoice(g, keep) {
  if (g.mode !== 'turnpick') return;
  g.turnpick = null; g.mode = 'playing';
  if (keep) { banner(g, 'CONTINUE AS ZOMBIE!  Every human you tag: +' + CONFIG.story.score.zombieTag, '#7bdc7b', 4); return; }
  storyOver(g, false, (g.storyEndWhy || 'You were tagged') + ' - rage quit');
}
function finishStory(g, win, why) {
  const s = Run.s, SC = CONFIG.story.score;
  if (s && g.coins) { s.brains += g.coins; s.score += g.coins * SC.brain; g.coins = 0; }
  endRun(g, win, why);
  const r = g.result;
  r.humanSec = (s ? s.time : 0) + g.t;
  if (s) {
    r.story = { score: s.score, zdtmWins: s.zdtmWins, zdtmTags: s.zdtmTags, stages: s.stages, bosses: s.bosses, brains: s.brains, creds: s.creds, zTags: s.zTags || 0, superSweep: s.superSweep || null,
      reached: s.idx + 1, stageName: (CONFIG.story.stages[s.idx] || {}).name || (g.stage && g.stage.name), hard: s.hard };
    r.score = s.score;
    if (!win) r.tip = runTip(g);
  }
}
// V26: what to do better next time
function runTip(g) {
  const T = CONFIG.tips, by = g.turnedBy, has = (o) => Object.prototype.hasOwnProperty.call(o, by);
  if (g.phase !== 2 && !by) return T.fail;
  return has(T) ? T[by] : has(CONFIG.bosses) || by === 'zanta' ? T.boss : '';
}

// ------------------------------------------------------- FINAL STAND!! ----
// A squad-mate cut off on their own, about to be tagged, goes out swinging (at most about once a minute).
function finalStandCheck(g, dt) {
  if (g.t - (g.fsAt || -40) < 60 || g.phase !== 1) return;
  for (const h of g.humans) {
    if (h.dead || h.state !== 'active' || !h.name || h.vip || h.trapped || h.stunT > 0) continue;
    let close = null;
    for (const z of g.zombies) if (canTag(z) && (z.x - h.x) ** 2 + (z.y - h.y) ** 2 < (z.r + h.r + 26) ** 2) { close = z; break; }
    if (!close) continue;
    let alone = Math.hypot(g.p.x - h.x, g.p.y - h.y) > 280;
    for (const o of g.humans) if (o !== h && !o.dead && o.state === 'active' && (o.x - h.x) ** 2 + (o.y - h.y) ** 2 < 260 * 260) { alone = false; break; }
    if (!alone) continue;
    g.fsAt = g.t;
    if (typeof cutFinalStand === 'function' && cutFinalStand(g, h)) return;
    finalStandFire(g, h);
    return;
  }
}
function finalStandFire(g, h) {
  say(g, h.x, h.y - 30, h.name + ': ' + pick(CONFIG.chatter.finalStand), '#ffb36b');
  const n = 10;
  for (let i = 0; i < n; i++) {                      // spin and shoot
    const a = (h.face || 0) + i / n * 6.283;
    g.bullets.push({ x: h.x, y: h.y, vx: Math.cos(a) * 460, vy: Math.sin(a) * 460, life: 0.55, dmg: 1, pierce: 0, owner: 'h', src: h, hit: [], color: '#9bd1ff' });
  }
  confetti(g, h.x, h.y, 20, 200, 0.5, undefined, 0, ['#ffb36b', '#ffffff']);
}

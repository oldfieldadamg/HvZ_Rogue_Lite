'use strict';
// Tunable values editable in the Settings screen (title or pause menu). Changes apply
// to CONFIG immediately and are saved in this browser. Defaults live in config.js.
const Settings = {
  scroll: 0,
  defaults: {},
  defs: [
    { group: 'Zombies' },
    { path: 'zombies.count', label: 'Zombie count (fixed)', step: 5, min: 0, max: 250 },
    { path: 'zombies.outSec', label: 'Respawn delay (s)', step: 1, min: 1, max: 60 },
    { path: 'zombies.speedScalePerMin', label: 'Speed gain per minute', step: 0.01, min: 0, max: 0.5, pct: true },
    { path: 'zombies.aggroRange', label: 'Aggro range (px)', step: 100, min: 200, max: 3000 },
    { path: 'zombies.tactics.fromSec', label: 'Tank escorts / column rushes start (s)', step: 30, min: 0, max: 900 },
    { path: 'zombies.tactics.columnEverySec', label: 'Column rush every (s)', step: 5, min: 5, max: 120 },
    { path: 'zombies.tactics.columnSize', label: 'Column size', step: 1, min: 4, max: 30 },
    { path: 'zombies.tactics.escortsPerTank', label: 'Escorts per tank', step: 1, min: 0, max: 12 },
    { path: 'zombies.sightRange', label: 'Respawn hidden from humans (range px)', step: 50, min: 100, max: 2000 },
    { group: 'Special zombies (arrival time / max alive)' },
    { path: 'zombies.types.fast.fromSec', label: 'Fast: arrives (s)', step: 15, min: 0, max: 1200 },
    { path: 'zombies.types.noodle.fromSec', label: 'Noodle: arrives (s)', step: 15, min: 0, max: 1200 },
    { path: 'zombies.types.noodle.max', label: 'Noodle: max alive', step: 1, min: 0, max: 60 },
    { path: 'zombies.types.noodle.reach', label: 'Noodle: reach (px)', step: 5, min: 0, max: 120 },
    { path: 'zombies.types.shield.fromSec', label: 'Shield: arrives (s)', step: 15, min: 0, max: 1200 },
    { path: 'zombies.types.shield.max', label: 'Shield: max alive', step: 1, min: 0, max: 60 },
    { path: 'zombies.types.shield.turnRate', label: 'Shield: turn rate (rad/s)', step: 0.1, min: 0.1, max: 6 },
    { path: 'zombies.types.shield.shieldArc', label: 'Shield: cover (half-arc rad)', step: 0.1, min: 0.1, max: 3 },
    { path: 'zombies.types.boomer.fromSec', label: 'Boomer: arrives (s)', step: 15, min: 0, max: 1200 },
    { path: 'zombies.types.boomer.max', label: 'Boomer: max alive', step: 1, min: 0, max: 20 },
    { path: 'zombies.types.boomer.plantSec', label: 'Boomer: stays planted (s)', step: 1, min: 1, max: 120 },
    { path: 'zombies.types.tank.fromSec', label: 'Tank: arrives (s)', step: 15, min: 0, max: 1200 },
    { path: 'zombies.types.tank.max', label: 'Tank: max alive', step: 1, min: 0, max: 20 },
    { path: 'zombies.types.tank.stunSec', label: 'Tank: stun time (s)', step: 0.5, min: 0.5, max: 20 },
    { group: 'Run' },
    { path: 'run.durationSec', label: 'Run length (s)', step: 60, min: 60, max: 3600 },
    { path: 'run.zantaSpawnSec', label: 'Zanta / The Dean arrives (s)', step: 30, min: 0, max: 3600 },
    { path: 'zanta.hp', label: 'Zanta / The Dean health', step: 50, min: 50, max: 5000 },
    { path: 'zanta.speed', label: 'Zanta / The Dean speed', step: 5, min: 10, max: 200 },
    { group: 'Player and humans' },
    { path: 'player.zombieSpeed', label: 'Player speed as zombie', step: 5, min: 60, max: 450 },
    { path: 'player.speed', label: 'Player speed', step: 10, min: 60, max: 400 },
    { path: 'player.jamScale', label: 'Blaster jam chance (x, 0 = never)', step: 0.5, min: 0, max: 10 },
    { path: 'player.jamFixSec', label: 'Jam fix time (s)', step: 0.5, min: 0.5, max: 10 },
    { path: 'player.baseRadius', label: 'Zombie Base radius (px)', step: 10, min: 40, max: 300 },
    { path: 'player.baseTags', label: 'Starting tags', step: 1, min: 1, max: 5 },
    { path: 'player.maxTags', label: 'Max tags (stacking)', step: 1, min: 1, max: 8 },
    { path: 'humans.count', label: 'Starting AI humans', step: 1, min: 0, max: 40 },
    { path: 'humans.speed', label: 'AI human speed', step: 5, min: 20, max: 300 },
    { path: 'humans.convertSec', label: 'Tagged human becomes zombie after (s)', step: 1, min: 1, max: 60 },
    { path: 'intros.on', label: 'Explain new specials the first time (1 = on)', step: 1, min: 0, max: 1 },
    { action: 'intros', label: 'Show the special explainers again' },
    { path: 'player.stamina.max', label: 'Stamina (sprint)', step: 10, min: 20, max: 400 },
    { path: 'player.stamina.sprintMult', label: 'Sprint speed (x)', step: 0.05, min: 1, max: 2.5 },
    { path: 'ai.lungeRange', label: 'Zombie lunge range (0 = no lunges)', step: 15, min: 0, max: 240 },
    { path: 'vs.elite.firstSec', label: 'First elite + chest (s)', step: 10, min: 10, max: 600 },
    { path: 'vs.conga.firstSec', label: 'First conga line (s)', step: 10, min: 10, max: 900 },
    { path: 'audio.volume', label: 'Music volume (0 = off)', step: 5, min: 0, max: 100 },
    { path: 'audio.sfx', label: 'Sound effects volume', step: 5, min: 0, max: 100 },
    { path: 'darts.maxOnGround', label: 'Darts kept on ground', step: 50, min: 0, max: 1000 },
    { group: 'Blasters (magazine size / reload seconds)' },
    { path: 'blasters.0.mag', label: 'Jolt: magazine', step: 1, min: 1, max: 100 },
    { path: 'blasters.0.reload', label: 'Jolt: reload (s)', step: 0.5, min: 0.1, max: 10 },
    { path: 'blasters.1.mag', label: 'Outlaw: magazine', step: 1, min: 1, max: 100 },
    { path: 'blasters.1.reload', label: 'Outlaw: reload (s)', step: 0.5, min: 0.1, max: 10 },
    { path: 'blasters.2.mag', label: 'Stryfe: magazine', step: 1, min: 1, max: 100 },
    { path: 'blasters.2.reload', label: 'Stryfe: reload (s)', step: 0.5, min: 0.1, max: 10 },
    { path: 'blasters.3.mag', label: 'FDL-3: magazine', step: 1, min: 1, max: 200 },
    { path: 'blasters.3.reload', label: 'FDL-3: reload (s)', step: 0.5, min: 0.1, max: 10 },
    { path: 'blasters.4.mag', label: 'Proton Pack: magazine', step: 50, min: 50, max: 2000 },
    { path: 'blasters.4.reload', label: 'Proton Pack: reload (s)', step: 0.5, min: 0.1, max: 15 },
    { path: 'blasters.5.mag', label: 'MOAB: magazine', step: 100, min: 100, max: 5000 },
    { path: 'blasters.5.reload', label: 'MOAB: reload (s)', step: 0.5, min: 0.1, max: 20 },
    { path: 'blasters.5.minLevel', label: 'MOAB: offered from level', step: 1, min: 1, max: 60 },
    { group: 'Visuals' },
    { path: 'lighting.darkness', label: 'Night darkness (0 = day)', step: 0.05, min: 0, max: 0.95 },
    { path: 'lighting.playerRadius', label: 'Light around you (px)', step: 20, min: 100, max: 900 },
    { path: 'lighting.allyRadius', label: 'Light around allies (px)', step: 10, min: 40, max: 400 },
    { path: 'lighting.treeRadius', label: 'Light around trees (px)', step: 10, min: 40, max: 400 },
    { path: 'visual.sprites', label: '16-bit sprites (0 = vector shapes)', step: 1, min: 0, max: 1 },
    { path: 'visual.pixel', label: 'Pixel-art size (0 = smooth)', step: 1, min: 0, max: 6 },
    { path: 'visual.snowfall', label: 'Snowflakes (0 = off)', step: 20, min: 0, max: 400 },
    { path: 'visual.low', label: 'Low effects for slow phones (1 = on)', step: 1, min: 0, max: 1 },
    { path: 'haptics.on', label: 'Vibration (1 = on, Android)', step: 1, min: 0, max: 1 },
    { group: 'Run (V10)' },
    { path: 'story.squad.0', label: 'Squad size, stage 2', step: 1, min: 0, max: 20 },
    { path: 'story.squad.1', label: 'Squad size, stage 3', step: 1, min: 0, max: 20 },
    { path: 'story.squad.2', label: 'Squad size, stage 4', step: 1, min: 0, max: 20 },
    { path: 'story.xpMult', label: 'XP needed per level (x)', step: 0.2, min: 0.4, max: 5 },
    { path: 'zdtm.roundSec', label: 'ZTDM round length (s)', step: 30, min: 60, max: 600 },
    { group: 'Debug' },
    { toggle: 'god', label: 'God mode (cannot be tagged)' },
    { toggle: 'hitboxes', label: 'Show hitboxes and states' },
    { toggle: 'stats', label: 'Show FPS and counts' },
    { group: 'Debug actions (needs a run in progress)', needsGame: true },
    { action: 'spawn:fast', label: 'Spawn fast zombie', needsGame: true },
    { action: 'spawn:noodle', label: 'Spawn noodle zombie', needsGame: true },
    { action: 'spawn:shield', label: 'Spawn shield zombie', needsGame: true },
    { action: 'spawn:boomer', label: 'Spawn boomer', needsGame: true },
    { action: 'spawn:tank', label: 'Spawn tank', needsGame: true },
    { action: 'skip', label: 'Skip ahead 1 minute', needsGame: true },
    { action: 'zanta', label: 'Jump to Zanta arrival', needsGame: true },
    { action: 'level', label: 'Level up now', needsGame: true },
    { action: 'gear', label: 'Give antidote + body armor', needsGame: true },
    { action: 'cloak', label: 'Give cloak', needsGame: true },
    { action: 'moab', label: 'Give MOAB', needsGame: true },
    { action: 'stageboss', label: 'Run: finish the objective (boss comes)', needsGame: true },
    { action: 'krampus', label: 'Summon KrampuZ', needsGame: true },
    { action: 'creds', label: 'Run: +5 Z Creds', needsGame: true },
  ],

  getPath(path) {
    let o = CONFIG; const k = path.split('.');
    for (let i = 0; i < k.length - 1; i++) { o = o[k[i]]; if (o == null) return undefined; }
    return o[k[k.length - 1]];
  },
  setPath(path, v) {
    let o = CONFIG; const k = path.split('.');
    for (let i = 0; i < k.length - 1; i++) { o = o[k[i]]; if (o == null) return; }
    o[k[k.length - 1]] = v;
  },
  decimals(step) { return (String(step).split('.')[1] || '').length; },
  format(d) {
    const v = this.getPath(d.path);
    if (v === undefined) return '-';
    return d.pct ? Math.round(v * 100) + '%' : String(+v.toFixed(this.decimals(d.step)));
  },

  init() {
    for (const d of this.defs) if (d.path) this.defaults[d.path] = this.getPath(d.path);
    const saved = Store.load().settings || {};
    for (const p in saved) if (p in this.defaults && typeof saved[p] === 'number') this.setPath(p, saved[p]);
  },
  // anything changed that isn't sound, looks, vibration or explainers: scores from this browser don't count
  tampered() {
    for (const p in this.defaults) if (!/^(audio|visual|haptics|intros|lighting)\./.test(p) && this.getPath(p) !== this.defaults[p]) return true;
    return false;
  },
  // the dev menu was switched off: rules back to normal, the player's sound and looks stay
  untamper() {
    for (const p in this.defaults) if (!/^(audio|visual|haptics|intros|lighting)\./.test(p)) this.setPath(p, this.defaults[p]);
    this.persist();
  },
  persist() {
    const out = {};
    for (const p in this.defaults) { const v = this.getPath(p); if (v !== this.defaults[p]) out[p] = v; }
    const d = Store.load(); d.settings = out; Store.save(d);
  },
  change(i, dir) {
    const d = this.defs[i]; if (!d || !d.path) return;
    const cur = this.getPath(d.path); if (cur === undefined) return;
    const dec = this.decimals(d.step);
    this.setPath(d.path, +clamp(cur + dir * d.step, d.min, d.max).toFixed(dec));
    this.persist();
  },
  toggle(i) { const d = this.defs[i]; if (d && d.toggle) DEBUG[d.toggle] = !DEBUG[d.toggle]; },
  reset() {
    for (const p in this.defaults) this.setPath(p, this.defaults[p]);
    this.persist();
  },
  action(id, g) {
    if (id === 'intros') { Store.resetIntros(); if (g) g.introSeen = {}; return; }
    if (!g || g.mode === 'end') return;
    const [kind, arg] = id.split(':');
    if (kind === 'spawn') debugSpawn(g, arg);
    else if (kind === 'skip') skipTime(g, CONFIG.run.debugSkipSec);
    else if (kind === 'zanta') g.t = Math.max(g.t, CONFIG.run.zantaSpawnSec - 1);
    else if (kind === 'level') debugLevelUp(g);
    else if (kind === 'gear' && g.phase === 1) { g.p.antidote = true; g.p.armor = true; }
    else if (kind === 'stageboss' && g.story && !g.scnDone) { g.scnDone = true; g.bossAt = g.t + 0.5; }
    else if (kind === 'krampus' && g.phase === 1 && !g.krampus) summonKrampus(g);
    else if (kind === 'creds' && typeof Run !== 'undefined' && Run.s) Run.s.creds += 5;
    else if (kind === 'moab' && g.phase === 1) { g.p.blaster = CONFIG.blasters.findIndex((b) => b.id === 'moab'); g.p.ammo = CONFIG.blasters[g.p.blaster].mag; g.p.reloadT = 0; }
    else if (kind === 'cloak' && g.phase === 1) g.p.eff.cloak = CONFIG.powerups.cloak.sec;
  },
};

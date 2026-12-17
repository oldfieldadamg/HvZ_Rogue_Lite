'use strict';
// ---------------------------------------------------------------------------
// ALL tunable game values live here. Times are in SECONDS, distances in world
// pixels, speeds in pixels/second. Edit freely for your club's rules/themes.
// ---------------------------------------------------------------------------
const CONFIG = {
  title: 'HvZ: Christmas Survivors',

  run: {
    durationSec: 600,      // 10 minute run
    zantaSpawnSec: 480,    // Zanta (zombie Santa) arrives at minute 8
    debugSkipSec: 60,      // debug key ] skips this much time
  },

  arena: {
    width: 3200,
    height: 2000,
    seed: 1225,            // same seed = same map for everyone
    obstacleCount: 55,
  },

  player: {
    speed: 190,
    radius: 12,
    baseTags: 1,           // tags survived at start (1 tag = become a zombie)
    maxTags: 3,            // base + antidote + body armor
    invulnAfterTagSec: 1.5,// grace after using up an antidote/armor layer
    magnetRadius: 95,      // XP gems get pulled in from this far
    // phase 2 (player is a zombie)
    zombieSpeed: 175,
    zombieHp: 6,           // dart hits before being downed
    zombieDownedSec: 5,    // respawn delay when shot down by humans
    zombieInvulnSec: 1.5,
  },

  // Starter blaster line-up. The player starts on index 0 and each blaster
  // upgrade moves one step up the list.
  blasters: [
    { id: 'jolt',   name: 'Jolt',             damage: 1.5, cooldown: 0.6 , count: 1, spread: 0,    jitter: 0,    speed: 540, range: 380, pierce: 0, color: '#ffb703' },
    { id: 'outlaw', name: 'Dart Zone Outlaw', damage: 1.5, cooldown: 0.55, count: 2, spread: 0.16, jitter: 0.02, speed: 560, range: 420, pierce: 0, color: '#fb8500' },
    { id: 'stryfe', name: 'Stryfe',           damage: 1.5, cooldown: 0.28, count: 1, spread: 0,    jitter: 0.05, speed: 580, range: 450, pierce: 0, color: '#ff6b35' },
    { id: 'fdl3',   name: 'FDL-3',            damage: 2,   cooldown: 0.16, count: 1, spread: 0,    jitter: 0.06, speed: 620, range: 480, pierce: 1, color: '#e63946' },
    { id: 'proton', name: 'Proton Pack',      damage: 2.5, cooldown: 0.10, count: 2, spread: 0.10, jitter: 0.05, speed: 660, range: 560, pierce: 3, color: '#4cc9f0' },
  ],

  sock: {                  // sock grenade: lobbed at nearest zombie, AoE + stun
    maxLevel: 5,
    cooldown: 4.0,         cooldownPerLevel: -0.4,
    range: 380,            speed: 320,
    radius: 85,            radiusPerLevel: 8,
    damage: 3,             damagePerLevel: 1.5,
    stunSec: 2,            bossStunSec: 3,
  },

  cane: {                  // candy cane melee: two spinning arms
    maxLevel: 5,
    length: 55,            lengthPerLevel: 8,
    damage: 2,             damagePerLevel: 1,
    hitCooldown: 0.5,      spinSpeed: 4.2, // rad/s
    knockback: 40,
  },

  // Present power-ups (found on the map, plus random zombie drops).
  powerups: {
    speed:  { sec: 8,  mult: 1.5 },
    rapid:  { sec: 8,  mult: 0.5 },   // cooldown multiplier
    shield: { sec: 8 },
    cloak:  { sec: 25 },              // blue glow stick: zombies ignore you; auto-fire is OFF until you fire manually
    // antidote / armor each add +1 tag (max 'player.maxTags' total)
  },
  presents: {
    firstSpawnSec: 10,
    spawnEverySec: [18, 32],
    maxOnMap: 5,
    lifetimeSec: 45,
    zombieDropChance: 0.03,
    weights: { speed: 3, rapid: 3, shield: 3, antidote: 1.5, armor: 1.5, cloak: 2 },
  },

  zombies: {
    types: {
      basic: { hp: 3,  speed: 70,  radius: 12, xp: 1, color: '#6fbf4f' },
      fast:  { hp: 2,  speed: 125, radius: 10, xp: 2, color: '#b7e34f' },
      tank:  { hp: 14, speed: 45,  radius: 20, xp: 5, color: '#3d7a37' },
    },
    // Spawn mix by time; the last entry whose 'from' <= elapsed is used.
    waves: [
      { from: 0,   weights: { basic: 1 } },
      { from: 90,  weights: { basic: 4, fast: 1 } },
      { from: 240, weights: { basic: 4, fast: 2, tank: 1 } },
      { from: 420, weights: { basic: 3, fast: 2, tank: 2 } },
    ],
    baseCount: 8,          // zombies alive at t=0 ...
    perMinute: 10,         // ... growing by this much per minute
    maxCount: 130,
    respawnSec: 5,         // shot zombies come back after this long
    aggroRange: 800,
    speedScalePerMin: 0.03,
    spawnMinDist: 500, spawnMaxDist: 900,
  },

  zanta: {                 // zombie Santa boss
    hp: 400,
    speed: 60,
    radius: 36,
    stunnedBySocks: true,
    ignoresArmor: true,    // a Zanta tag always turns you, even with antidote/armor
  },

  // Computer-controlled human survivors (phase 2)
  humans: {
    count: 10,
    speed: 115,
    radius: 12,
    fleeRange: 260,
    shootRange: 300,
    shootCooldown: 0.9,
    bulletDamage: 1,
    bulletSpeed: 440,
    respawnSec: 15,
  },

  xp: {
    gemMagnetSpeed: 330,
    maxGems: 250,
    levelNeeded: (level) => 4 + level * 4,   // XP to go from `level` to level+1
  },

  // Level-up choices. 'weight' is how likely each card is to be offered.
  upgrades: {
    blaster:  { weight: 3,   title: null,                   desc: 'Upgrade your blaster' }, // title filled from blasters[]
    sock:     { weight: 2.5, title: 'Sock Grenade',         desc: 'Lobbed stun grenade' },
    cane:     { weight: 2.5, title: 'Candy Cane',           desc: 'Spinning melee arms' },
    antidote: { weight: 1.5, title: 'Antidote',             desc: 'Survive 1 extra tag' },
    armor:    { weight: 1.5, title: 'Body Armor',           desc: 'Survive 1 extra tag' },
    cloak:    { weight: 1.2, title: 'Blue Glow Stick Cloak',desc: 'Hidden for a while; fire manually to reveal' },
    speed:    { weight: 0.7, title: 'Speed Boost',          desc: 'Move faster for a bit' },
    rapid:    { weight: 0.7, title: 'Rapid Fire',           desc: 'Fire faster for a bit' },
    shield:   { weight: 0.7, title: 'Shield',               desc: 'Temporary invulnerability' },
  },

  leaderboard: {
    maxEntries: 10,
    // Optional shared leaderboard. Leave '' for local-only (this browser).
    // Example (Firebase Realtime Database, see README):
    //   'https://YOUR-PROJECT-default-rtdb.firebaseio.com'
    remoteUrl: '',
    refreshSec: 8,         // board screen auto-refresh
  },

  theme: {
    snow: '#eef5fb', snowDark: '#d3e2ef', outside: '#1b2a3a',
    red: '#c8102e', green: '#0b6e4f', white: '#ffffff', gold: '#ffd166',
    ui: '#102030',
  },
};

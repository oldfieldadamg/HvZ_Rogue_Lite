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
    zombieSpeed: 210,      // slightly faster than the human speed above
    jamFixSec: 3,          // a jammed blaster takes this long to clear, then it must reload
    jamScale: 1,           // multiplies every blaster's jam chance (0 = never jam)
    zombieReach: 10,
    baseRadius: 110,       // 'Zombie Base': a freshly turned player must reach it, or break line of sight from every human, before they can tag       // extra tag reach when you are the zombie
    zombieHp: 6,           // dart hits before being downed
    zombieDownedSec: 5,    // respawn delay when shot down by humans
    zombieInvulnSec: 1.5,
  },

  // 'mag' = shots (projectiles) per magazine, 'reload' = seconds to reload an empty blaster
  // (halved by the rapid-fire power-up). Starter blaster line-up. The player starts on index 0 and each blaster
  // upgrade moves one step up the list.
  blasters: [
    { id: 'jolt', jam: 0.015,    name: 'Jolt',             damage: 1.5, cooldown: 0.6 , mag: 1,   reload: 1.0, count: 1, spread: 0,    jitter: 0,    speed: 540, range: 380, pierce: 0, color: '#ffb703' },
    { id: 'outlaw', jam: 0.02,  name: 'Dart Zone Outlaw', damage: 1.5, cooldown: 0.38, mag: 5,   reload: 1.0, count: 1, spread: 0,    jitter: 0.02, speed: 560, range: 420, pierce: 0, color: '#fb8500' },
    { id: 'stryfe', jam: 0.012,  name: 'Stryfe',           damage: 1.5, cooldown: 0.25, mag: 14,  reload: 1.5, count: 1, spread: 0,    jitter: 0.05, speed: 580, range: 450, pierce: 0, color: '#ff6b35' },
    { id: 'fdl3', jam: 0.006,    name: 'FDL-3',            damage: 2,   cooldown: 0.16, mag: 22,  reload: 2.0, count: 1, spread: 0,    jitter: 0.06, speed: 620, range: 480, pierce: 1, color: '#e63946' },
    { id: 'proton', jam: 0.0008, manual: true,  name: 'Proton Pack',      damage: 2.5, cooldown: 0.10, mag: 500, reload: 3.0, count: 2, spread: 0.10, jitter: 0.05, speed: 660, range: 560, pierce: 3, color: '#ffe600', ball: true },  // yellow Rival balls
    // MOAB (Mother Of All Blasters): 1000-round minigun, 50 darts per second. Offered from level 'minLevel'.
    { id: 'moab', jam: 0.0003, manual: true,    name: 'MOAB',             damage: 1.5, cooldown: 0.02, mag: 1000, reload: 5.0, count: 1, spread: 0, jitter: 0.12, speed: 700, range: 520, pierce: 1, color: '#d62828', minLevel: 10 },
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
    // Fixed population: shot zombies take off their orange bandana, walk away for
    // 'outSec' seconds, then come back (possibly as a different type). The total
    // never changes, so the horde is "constantly respawning".
    count: 30,
    outSec: 5,
    speedScalePerMin: 0.06, // every minute zombies get this much faster (0.06 = +6%/min)
    aggroRange: 800,
    tactics: {             // late-game coordination
      fromSec: 300,        // tank escorts and column rushes start here
      escortsPerTank: 4,   // zombies that shelter behind each tank, using it as a dart shield
      escortRange: 450,    // how close a zombie must be to a tank to join its escort
      breakDist: 230,      // escorts break cover and charge once the tank is this close to a human
      columnEverySec: 28,  // a column rush is organised this often
      columnSize: 9,       // zombies per column
      columnSpacing: 30,   // gap between zombies queued in the column (px)
      stagingDist: 650,    // the column lines up this far from the target, then all rush at once
      rushSpeedMult: 1.4,
      formSec: 10,         // max time allowed to line up
      rushSec: 14,         // rush lasts this long
    },
    sightRange: 650,       // a walked-away zombie only respawns when no human has a clear line of sight within this range
    spawnMinDist: 450, spawnMaxDist: 1500,
    // A type becomes available at 'fromSec'. 'weight' = how often it is rolled when a
    // zombie (re)spawns; 'max' = most of this type alive at once.
    types: {
      basic:  { hp: 3, speed: 90,  radius: 12, xp: 1, color: '#6fbf4f', fromSec: 0,   weight: 4 },
      fast:   { hp: 2, speed: 135, radius: 10, xp: 2, color: '#b7e34f', fromSec: 45,  weight: 2,
                announce: 'Fast zombies are on the loose!' },
      // Noodle zombie: waves a pool noodle, so it can tag from farther away.
      noodle: { hp: 3, speed: 92,  radius: 12, xp: 3, color: '#76c25a', fromSec: 90,  weight: 1.5, max: 10, reach: 34,
                announce: 'Noodle zombies: long reach, keep your distance!' },
      // Shield zombie: darts bounce off its front. Turns slowly, so flank it, or use a sock bomb to bust the shield.
      shield: { hp: 3, speed: 72,  radius: 14, xp: 3, color: '#5fae52', fromSec: 180, weight: 1.5, max: 8,
                shield: true, shieldArc: 1.0, turnRate: 1.2,
                announce: 'Shield zombies: flank them or bust the shield with a sock bomb!' },
      // Boomer: one hit and it plants for 'plantSec'. Tagged-out zombies run to it, circle it, and respawn instantly.
      boomer: { hp: 2, speed: 72,  radius: 15, xp: 4, color: '#d9a21b', fromSec: 300, weight: 0.8, max: 3, reach: 42,
                plants: true, plantSec: 15, circleSec: 1.0, range: 900, ringR: 75,
                announce: 'BOOMER! Stop it or it will respawn the horde around it.' },
      // Tank: cannot be eliminated, only stunned.
      tank:   { hp: 1, speed: 55,  radius: 20, xp: 0, color: '#3d7a37', fromSec: 420, weight: 0.6, max: 3,
                immortal: true, stunSec: 3, stunImmuneSec: 1.2,
                announce: 'TANKS! They cannot be eliminated - only stunned. Keep moving.' },
    },
  },

  lighting: {              // night mode: dark arena, lit around players and on trees
    darkness: 0.74,        // 0 = daylight/off, 0.95 = nearly black
    playerRadius: 300,
    allyRadius: 130,
    treeRadius: 125,
    presentRadius: 75,
  },

  visual: {
    snowfall: 140,         // falling snowflakes (0 = off)
    pixel: 2,              // pixel-art mode: world rendered at 1/N size and scaled up (0 = smooth)
    footprints: true,      // footprints in the snow
  },

  audio: {
    volume: 35,            // 0-100, 0 = music off (also toggle with the speaker button or M)
  },

  darts: {
    maxOnGround: 400,
    length: 9,             // nerf-dart proportions: ~5:1 long and thin
    width: 1.7,      // spent darts stay on the ground (oldest vanish past this many)
  },

  zanta: {                 // zombie Santa boss
    hp: 400,
    speed: 60,
    radius: 36,
    stunnedBySocks: true,
    ignoresArmor: true,    // a Zanta tag always turns you, even with antidote/armor
  },

  // Computer-controlled human survivors (phase 2)
  // Allied computer-controlled humans. You start the run with them. A tagged human walks
  // away for 'convertSec' and then returns as a zombie. They do not respawn.
  humans: {
    count: 10,
    startMinDist: 120, startMaxDist: 450,   // where they start around you
    speed: 85,             // zombies are slightly faster
    convertSec: 5,
    radius: 12,
    fleeRange: 260,
    shootRange: 300,
    shootCooldown: 0.9,
    bulletDamage: 1,
    bulletSpeed: 440,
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

// Debug flags (toggled in the pause > Settings menu; not saved).
const DEBUG = { god: false, hitboxes: false, stats: false };

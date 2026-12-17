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
    stamina: {             // hold Shift (or push the touch stick all the way) to sprint
      max: 100, drain: 32, regen: 22, delay: 0.7, sprintMult: 1.55,
      recoverAt: 35,       // running dry leaves you winded until stamina is back to this
      exhaustedMult: 0.82, // speed while winded
    },
    respawnBodies: 10,     // turned: respawn once out of every human's sight AND this many body lengths from the nearest one
    baseCallSec: 2,        // ...or press RESPAWN AT BASE (R) and you're back at the Zombie Base after this countdown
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
    { id: 'proton', jam: 0.0008, manual: true,  name: 'Proton Pack',      damage: 2.5, cooldown: 0.10, mag: 500, reload: 5.5, count: 2, spread: 0.10, jitter: 0.05, speed: 660, range: 560, pierce: 3, color: '#ffe600', ball: true },  // yellow Rival balls
    // MOAB (Mother Of All Blasters): 1000-round minigun, 50 darts per second. Offered from level 'minLevel'.
    { id: 'moab', jam: 0.0003, manual: true,    name: 'MOAB',             damage: 1.5, cooldown: 0.02, mag: 1000, reload: 8.0, count: 1, spread: 0, jitter: 0.12, speed: 700, range: 520, pierce: 1, color: '#d62828', minLevel: 10 },
  ],

  sock: {                  // sock grenade: lobbed at nearest zombie, AoE + stun
    carry: 3,              // EVERYONE starts with 3 socks (any mode). A thrown sock lands where it went off: go pick it back up.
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
    count: 34,             // standard zombies go down in one hit, so the horde is a bit bigger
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
    // FUNDAMENTAL RULE: standard zombies go down to ONE hit (hp 1). Shields block from the front, so shoot them
    // from the side. Tanks can only be stunned. Elites and bosses have health bars.
    types: {
      basic:  { hp: 1, speed: 90,  radius: 12, xp: 1, color: '#6fbf4f', fromSec: 0,   weight: 4 },
      fast:   { hp: 1, speed: 135, radius: 10, xp: 2, color: '#b7e34f', fromSec: 45,  weight: 2,
                announce: 'Fast zombies are on the loose!' },
      // Noodle zombie: waves a pool noodle, so it can tag from farther away.
      noodle: { hp: 1, speed: 92,  radius: 12, xp: 3, color: '#76c25a', fromSec: 90,  weight: 1.5, max: 10, reach: 34,
                announce: 'Noodle zombies: long reach, keep your distance!' },
      // Shield zombie: darts bounce off its front. Turns slowly, so flank it, or use a sock bomb to bust the shield.
      shield: { hp: 1, speed: 72,  radius: 14, xp: 3, color: '#5fae52', fromSec: 180, weight: 1.5, max: 8,
                shield: true, shieldArc: 1.0, turnRate: 1.2,
                announce: 'Shield zombies: flank them or bust the shield with a sock bomb!' },
      // Spitter: stops at range and lobs a dodgeball. A hit stuns you for 'stunSec' unless a human touches you to cure you.
      spitter: { hp: 1, speed: 80, radius: 12, xp: 3, color: '#7dbb7a', fromSec: 150, weight: 1.2, max: 5,
                 spit: { range: 520, minRange: 150, cooldownSec: 4.5, ballSpeed: 330, stunSec: 5 },
                 announce: 'SPITTERS lob dodgeballs! A hit stuns you until a human touches you.' },
      // Boomer: one hit and it plants for 'plantSec'. Tagged-out zombies run to it, circle it, and respawn instantly.
      boomer: { hp: 1, speed: 72,  radius: 15, xp: 4, color: '#d9a21b', fromSec: 300, weight: 0.8, max: 3, reach: 42,
                plants: true, plantSec: 15, circleSec: 1.0, range: 900, ringR: 75,
                announce: 'BOOMER! Stop it or it will respawn the horde around it.' },
      // Tank: cannot be eliminated, only stunned (3s). When a stun wears off it ALWAYS gets one step and a swipe.
      tank:   { hp: 1, speed: 55,  radius: 20, xp: 0, color: '#3d7a37', fromSec: 420, weight: 0.6, max: 3,
                immortal: true, stunSec: 3, stunImmuneSec: 1.2, swipeSec: 0.5, swipeReach: 24,
                announce: 'TANKS! They cannot be eliminated - only stunned. Keep moving.' },
      // Sapper: can't be stunned and can't tag. Walks to a piece of cover, tears it down, then is done.
      sapper: { hp: 1, speed: 78, radius: 12, xp: 2, color: '#9a8a4a', fromSec: 240, weight: 0.5, max: 2, sapper: true, sapSec: 2.2,
                announce: 'SAPPER! It tears down cover - and darts do not stop it.' },
      // The Demon: can't be stunned. Its tag POSSESSES a squad-mate, who turns on the other humans.
      demon:  { hp: 1, speed: 86, radius: 13, xp: 5, color: '#a33a3a', fromSec: 300, weight: 0.35, max: 1, demon: true, possessSec: 10,
                announce: 'THE DEMON! Keep your squad away from it.' },
      // Jack Sparrow: a tank that stumbles about asking where the rum went. Stun him, then grab his 4 flags.
      jack:   { hp: 1, speed: 50, radius: 18, xp: 0, color: '#7fa86a', fromSec: 450, weight: 0.5, max: 1, immortal: true, stunSec: 3.5, stunImmuneSec: 1,
                swipeSec: 0.4, swipeReach: 18, jack: true, flags: ['#e63946', '#ffd166', '#3b9bff', '#7bdc7b'], bootyBrains: 50,
                announce: 'JACK SPARROW! Stun him and steal all 4 flags for booty.' },
    },
  },

  // How alive the AI feels.
  ai: {
    hearDist: 170,         // zombies notice humans this close even without line of sight
    lunge: true, lungeRange: 105, lungeWind: 0.3, lungeSec: 0.26, lungeSpeed: 2.7, stumbleSec: 0.4,
    allySprint: 1.45,
    // Later in the run zombies get sneaky: some duck behind cover, peek out, then rush you, and hunters
    // put on short little bursts of speed as they close in.
    sneak: { fromSec: 330, maxHiders: 6, chance: 0.3, waitSec: [3, 7], peekEvery: [1.1, 2.4], peekSec: 0.6, springDist: 230,
             burstMult: 1.15, burstSec: 0.22, burstCd: [3, 6], burstFromSec: 480 },
  },

  stages: {
    unlockAll: 0,           // 1 = event mode: every stage open from the start (also in Settings)
  },

  // Survivors-style layer (vs.js).
  vs: {
    maxWeapons: 4,          // blaster + 3 more (sock, cane, snowball, aura, sentry)
    maxPassives: 5,
    rerolls: 2, skips: 2, banishes: 2,   // per run, on the level-up screen
    gemMergeAt: 220,        // too many gems on the ground: the oldest merge into one big red gem
    passives: {
      cocoa:   { name: 'Hot Cocoa Thermos', desc: '+20% stamina and recovery.', max: 5, mods: { stamina: 0.2, stamRegen: 0.2 } },
      mittens: { name: 'Wool Mittens', desc: '+8% fire rate.', max: 5, mods: { fire: 0.08 } },
      boots:   { name: 'Elf Boots', desc: '+6% move speed.', max: 5, mods: { speed: 0.06 } },
      sweater: { name: 'Lucky Sweater', desc: '+10% damage.', max: 5, mods: { dmg: 0.1 } },
      tinsel:  { name: 'Tinsel', desc: '+25% pickup range.', max: 5, mods: { magnet: 0.25 } },
      globe:   { name: 'Snow Globe', desc: '+10% XP.', max: 5, mods: { xp: 0.1 } },
      star:    { name: 'Tree Topper Star', desc: '+10% range.', max: 5, mods: { range: 0.1 } },
      hands:   { name: 'Elf Hands', desc: '-8% reload time.', max: 5, mods: { reload: 0.08 } },
    },
    weapons: {
      snowball: { name: 'Snowball Flinger', desc: 'Lobs snowballs that splash and slow zombies.', up: 'More snowballs, more damage, faster.', max: 5,
                  cooldown: 2.4, cdPerLevel: 0.25, count: 1, range: 420, speed: 520, damage: 1, dmgPerLevel: 0.4, splash: 34, slowSec: 2.2, freezeSec: 1.6 },
      aura:     { name: 'Ugly Sweater Aura', desc: 'So ugly that nearby zombies recoil.', up: 'Uglier: bigger and stronger.', max: 5,
                  radius: 62, rPerLevel: 12, tick: 0.55, damage: 0.35, dmgPerLevel: 0.15, knock: 10 },
      sentry:   { name: 'Nutcracker Sentry', desc: 'Drops a nutcracker that fires darts for a few seconds.', up: 'Lasts longer, deploys more often.', max: 5,
                  cooldown: 14, cdPerLevel: 1.5, life: 6, lifePerLevel: 1, range: 330, fireSec: 0.45, damage: 1 },
    },
    // A maxed weapon + its partner passive evolves when you open a treasure chest.
    evolutions: [
      { weapon: 'sock', passive: 'tinsel', name: 'Stocking Stuffer', desc: 'Every sock blast throws three more!' },
      { weapon: 'cane', passive: 'mittens', name: 'Peppermint Twister', desc: 'Four canes, spinning twice as fast.' },
      { weapon: 'snowball', passive: 'globe', name: 'Blizzard', desc: 'Huge snowballs freeze zombies solid.' },
      { weapon: 'aura', passive: 'cocoa', name: 'Hideous Holiday Sweater', desc: 'Massive aura that stuns everything it touches.' },
      { weapon: 'sentry', passive: 'sweater', name: 'Nutcracker Battalion', desc: 'Three nutcrackers deploy at once and fire faster.' },
    ],
    elite: { firstSec: 70, everySec: [55, 80], hpMult: 12, hpPerMin: 3, radiusMult: 1.35, speedMult: 1.08 },
    chest: { three: 0.22, five: 0.06, coins: 10 },     // chance of a 3-item / 5-item chest
    coins: { dropChance: 0.05, brainsEach: 0.5, skipCoins: 5 },
    lamps: { count: 14, hp: 1, respawnSec: 25,
             drops: { cocoa: 3, magnet: 1.4, freeze: 1.1, miracle: 0.5, coins: 3, gem: 3 } },
    pickups: { cocoaSpeedSec: 4, freezeSec: 5, miracleRadius: 700, coinBag: 15 },
    conga: { firstSec: 130, everySec: [95, 140], length: 18, speed: 170 },
  },

  // Zombies mutter. Lines are picked by what the zombie is doing. Add your club's inside jokes here.
  chatter: {
    everySec: 1.1,         // at most one bubble this often (nearest zombies to you only)
    range: 520,
    chase: ['brainssss', 'braaains', 'BRAINS!', 'stop running plz', 'come here, human', 'just a little tag', 'nom nom'],
    out: ["I'm tired", 'when is lunch', 'my legs hurt', 'who has a Stryfe?', 'I need a nap', 'ow my bandana', 'brb'],
    late: ["I'm SO tired", 'are we there yet', 'is it lunch yet', 'my feet hurt', 'why so many darts'],
    spit: ['DODGEBALL!', 'catch!', 'heads up!'],
    human: ['Reloading!', 'Cover me!', "I'm good!", 'Stay behind me!', 'Anyone have a sock?'],
    hitChance: 0.4,        // how often a zombie complains when it's tagged out
    hit: ['aww man', 'this zucks', 'NOOO', 'not again', 'lucky shot', 'ugh, fine', 'that was my good bandana', 'I was so close', 'rude', 'ow ow ow', 'I want a recount', 'zombie down :('],
    shieldHit: ['ha! shield!', 'nope', 'try the side', 'CLANG!'],
    // a column forming up for a rush hypes itself up ({n} = a random human name)
    hype: ["LET'S GOOO", 'on three!', 'we got this', 'who wants brains?!', 'all together now', 'ONE... TWO...', 'get hype!', 'nobody stop', "they can't get us all", 'for the horde!', 'go for {n}!', "{n}'s mine!"],
    // humans when a squad-mate wanders off ({n} = the one running off)
    runoff: ['What are you doing? Get back here!', '{n}! Get back here!', 'Welp, {n} is definitely dead', 'Where is {n} going?!', 'Bye {n}, it was nice knowing you', '{n} is going rogue!', 'Somebody grab {n}!', '{n}, NO!'],
    runoffSelf: ['I got this!', 'Be right back!', 'I saw a sock!', 'Trust me!', 'Cover me, going in!'],
    back: ["I'm back!", 'Told you I was fine', 'Miss me?', 'That was a bad idea'],
    demon: ['*laughs*', 'Your darts mean nothing', 'Join me...', 'Who wants to play a game?'],
    possessed: ['I CAN\'T STOP!', 'Run! I\'m sorry!', 'It\'s making me do it!', 'GET AWAY FROM ME', 'Shoot me, please!'],
    freed: ["I'm free! Sorry!!", 'Phew. That was weird.', 'I owe you one'],
    mercy: ['Thank... you...', 'Tell my blaster I loved it', 'Worth it'],
    sapper: ["Can't stop me!", 'Darts tickle', 'Just doing my job', 'Nice tree. Shame if...'],
    jack: ['Why is the rum gone?', 'But WHY is the rum always gone?', 'Savvy?', '*hic*', 'This is the day you will always remember...', 'Not all treasure is silver and gold, mate'],
    turned: ["I'm coming for you, {n}!", 'This is what you get for not protecting me!', 'You LEFT me, {n}!', "Remember me, {n}? I remember YOU.", 'Brains... starting with yours, {n}', "Nothing personal, {n}. Okay it's personal.", 'You had ONE job, {n}', 'Cover fire would have been nice, {n}!'],
    turnedTeam: ['Welcome to the team, {n}!', 'Told you it was nice over here', 'Took you long enough, {n}', "Let's get 'em, {n}!"],
    goneTagged: ['Called it.', 'Yep. {n} is gone.', 'RIP {n}', 'We warned you, {n}!'],
  },

  // Special moves are a second progression slot: you start WITHOUT one. Gold star gifts show up on the map
  // (first at 'firstSec'); the first one gives your character's signature move, later ones let you level it
  // up or swap it for another character's move.
  specials: {
    firstSec: 40, everySec: [75, 110], lifeSec: 120,
    maxLevel: 5,
    cdPerLevel: 0.85,      // each level: cooldown x0.85
    powerPerLevel: 0.25,   // each level: +25% radius / damage / socks / wall time
  },

  // Rogue-lite meta layer: earn Brains after every run, spend them in the Workshop.
  // 'Hardcore' runs ignore all upgrades and unlocks, and have their own leaderboard.
  meta: {
    brainsPerSec: 0.35, brainsPerShot: 0.3, brainsPerTag: 4, winBonus: 80, zantaBonus: 80, bossBonus: 30, hardcoreMult: 1.3,
    upgrades: [
      { id: 'magnet', name: 'Gem Magnet', desc: '+20% pickup range per level', max: 5, cost: [40, 70, 110, 160, 230] },
      { id: 'xp', name: 'Quick Learner', desc: '+10% XP per level', max: 5, cost: [50, 90, 140, 200, 280] },
      { id: 'speed', name: 'Fast Feet', desc: '+4% move speed per level', max: 5, cost: [60, 100, 150, 220, 300] },
      { id: 'mag', name: 'Extended Mags', desc: '+10% magazine size per level', max: 5, cost: [50, 90, 140, 200, 280] },
      { id: 'reload', name: 'Speed Loader', desc: '-8% reload time per level', max: 5, cost: [50, 90, 140, 200, 280] },
      { id: 'jam', name: 'Jam-Proof Darts', desc: '-20% jam chance per level', max: 4, cost: [40, 80, 130, 200] },
      { id: 'fire', name: 'Trigger Finger', desc: '+5% fire rate per level', max: 5, cost: [70, 120, 180, 260, 360] },
      { id: 'allies', name: 'Squad Up', desc: '+1 starting ally per level', max: 3, cost: [120, 240, 400] },
      { id: 'startblaster', name: 'Better Starter Blaster', desc: 'Start one blaster tier higher per level', max: 2, cost: [200, 450] },
      { id: 'antidote', name: 'Pre-dosed', desc: 'Start every run with an Antidote (2nd tag)', max: 1, cost: [300] },
      { id: 'brains', name: 'Brain Trust', desc: '+10% Brains earned per level', max: 5, cost: [60, 100, 160, 240, 340] },
    ],
    // mods multiply: dmg, range, fire (rate), speed, mag, reload (time), jam, xp, magnet
    characters: [
      { id: 'survivor', name: 'Survivor', cost: 0, desc: 'Plain old human with a plain old blaster.',
        mods: {}, special: { id: 'secondwind', name: 'Second Wind', cd: 12, desc: 'Full stamina, 3s of free sprinting, and shove nearby zombies back.' } },
      { id: 'ninja', name: 'Sock Ninja', cost: 250, desc: 'Quick and sneaky. Starts with sock bombs.',
        mods: { speed: 1.1 }, start: { sock: 1 }, special: { id: 'sockstorm', name: 'Sock Storm', cd: 14, desc: 'Throw a ring of 8 stunning socks around you.' } },
      { id: 'sniper', name: 'Sniper', cost: 400, desc: 'Hits hard from far away, but fires slowly.',
        mods: { dmg: 1.4, range: 1.5, fire: 0.75 }, special: { id: 'snipe', name: 'Overwatch Shot', cd: 10, desc: 'A piercing beam that hits everything in a long line.' } },
      { id: 'engineer', name: 'Engineer', cost: 400, desc: 'Big mags, fast hands, starts with Body Armor.',
        mods: { mag: 1.25, reload: 0.75 }, start: { armor: true }, special: { id: 'barricade', name: 'Gift Barricade', cd: 12, desc: 'Drop a wall of gift boxes that blocks zombies and darts.' } },
    ],
  },

  // "Pixel vomit": the more powered-up you are, the more the screen erupts with silly effects.
  juice: {
    maxParticles: 700,
    shake: true,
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
    sprites: 1,            // 16-bit style sprites for characters (0 = old vector shapes)
    pixel: 2,              // pixel-art mode: world rendered at 1/N size and scaled up (0 = smooth)
    footprints: true,      // footprints in the snow
    low: 0,                // low effects: no snowfall/footprints, fewer particles. Switches on by itself if a phone struggles (autoLowFps).
    autoLowFps: 38,
  },
  haptics: { on: 1 },      // phone vibration on tags, socks, specials (Android; iPhone browsers don't support it)

  audio: {
    volume: 35,            // 0-100, 0 = music off (also toggle with the speaker button or M)
    sfx: 55,               // sound effects volume 0-100
  },

  // HARDCORE mode: darts are limited. Every dart you fire lands on the ground and has to be picked back up.
  ammo: {
    hardcore: 1,           // 1 = hardcore runs use limited darts (0 = unlimited like normal)
    start: 50,             // darts you start with (counting the ones in your blaster)
    maxDarts: 500,         // most darts you can carry (MOAB shares these)
    maxBalls: 200,         // Proton Pack balls: their own supply, only the Proton Pack uses them
    pickupRadius: 30,
    resupply: { darts: 30, balls: 60 },   // what a resupply gift box holds
    presentWeight: 6,      // how often a gift box is a resupply in hardcore (other kinds total ~14)
    dropChance: 0.05,      // chance a tagged-out zombie drops a resupply box
  },

  darts: {
    maxOnGround: 400,
    length: 9,             // nerf-dart proportions: ~5:1 long and thin
    width: 1.7,      // spent darts stay on the ground (oldest vanish past this many)
  },

  // Mid-run bosses (Zanta is still the finale). One boss is picked from each pool when its time comes.
  // Bosses have health bars, their own moves, and drop a treasure chest.
  bosses: {
    schedule: [{ at: 200, pool: ['zena'] }, { at: 360, pool: ['bfz'] }],
    zena: { name: 'John Zena', hp: 90, speed: 96, radius: 20, xp: 30, announce: "JOHN ZENA is here - and you can't see him!",
            hideEvery: [6, 9], hideSec: 2.4, chargeRange: 420, chargeWind: 0.7, chargeSec: 0.6, chargeMult: 3.6, wallStunSec: 2.2 },
    // The BFZ: two full-length pool noodles. Can't be stunned, but every hit staggers him until he goes
    // 3 seconds without being hit - and his tags while staggered only STUN a human instead of turning them.
    bfz: { name: 'The BFZ', hp: 220, speed: 52, radius: 34, xp: 50, announce: 'THE BFZ! Two pool noodles. RUN.',
           noodleReach: 46, staggerSec: 3, staggerSlow: 0.4, stunHumanSec: 2.5, summonEvery: 18, summonN: 4 },
  },

  // Late game: Krampus walks in, grabs a squad-mate (never you), and carries them off to join the horde.
  // Nothing stops him - darts pass right through. Like the yeti on the ski slope: just get out of his way.
  krampus: {
    at: [420, 540], speed: 165, carrySpeed: 125, radius: 24,
    taunt: ["YOU'VE BEEN A NAUGHTY LITTLE HUMAN", "YOU'LL MAKE A GREAT ADDITION TO THE HORDE", 'INTO THE SACK!', 'NAUGHTY LIST, PAGE ONE: {n}', 'NO PRESENTS FOR YOU', 'HO HO... NO.'],
    victim: ['NOOOO', 'I WANT MOMMY', 'HELP ME!', 'TELL MY MOM I LOVE HER', "I'VE BEEN GOOD! MOSTLY!", 'NOT THE SACK!'],
  },

  zanta: {                 // zombie Santa boss
    hp: 400,
    speed: 60,
    radius: 36,
    stunnedBySocks: true,
    ignoresArmor: true,    // a Zanta tag always turns you, even with antidote/armor
  },

  // Specials are always announced with a banner. The FIRST time a player meets one (remembered
  // in this browser), the game pauses on a card that explains how it works, until they tap GOT IT.
  intros: {
    on: 1,                 // 0 = banners only, never pause
    fast:    { title: 'FAST ZOMBIE', lines: ['Half again as quick as a basic zombie.', 'Still goes down to one dart - pick them off early.'] },
    noodle:  { title: 'NOODLE ZOMBIE', lines: ['Swings a pool noodle: it can tag you from farther away.', 'Keep a little extra distance.'] },
    shield:  { title: 'SHIELD ZOMBIE', lines: ['Darts bounce off the shield in front.', 'It turns slowly: flank it and shoot it from the side or back.', 'A sock grenade busts the shield.'] },
    spitter: { title: 'SPITTER', lines: ['Stops at range and lobs a dodgeball at you.', 'A hit STUNS you for 5 seconds - unless an ally runs over and touches you.', 'Strafe sideways to dodge.'] },
    boomer:  { title: 'BOOMER', lines: ['Tagging it out makes it PLANT for 15 seconds (orange ring).', 'While planted, every tagged-out zombie runs to it and respawns right away.', 'Lead the fight away from the ring until the timer runs out.'] },
    elite:   { title: 'ELITE ZOMBIE', lines: ['A huge, tough zombie with a health bar.', 'Take it down and it drops a TREASURE CHEST.', 'Chests level up your gear - and evolve maxed weapons.'] },
    conga:   { title: 'CONGA LINE', lines: ['A long line of dancing zombies marches straight across the map.', 'They do not turn - step out of the way, or mow them down for XP.'] },
    zena:    { title: 'JOHN ZENA', lines: ["\"YOU CAN'T SEE ME!\" - he turns invisible for a few seconds (darts pass right through).", 'Then he winds up and CHARGES in a straight line. Sidestep!', 'Make him charge into a tree or wall and he knocks himself silly.'] },
    bfz:     { title: 'THE BFZ', lines: ['Huge, 220 HP, swinging TWO full-length pool noodles.', 'Socks do not stun him. Every dart STAGGERS him until he goes 3 seconds without a hit.', 'While staggered, his noodles only stun you instead of turning you. Keep the darts coming!'] },
    krampus: { title: 'KRAMPUS', lines: ['He is here for one of your squad-mates, and NOTHING stops him.', 'Darts pass right through. He grabs someone and carries them off to join the horde.', 'Get out of his way - he will flatten you if you stand in his path.'] },
    sapper:  { title: 'SAPPER', lines: ['Darts do not stop it, and it cannot tag you.', 'It walks to a piece of cover - a tree, a wall, YOUR barricade - and tears it down.', 'Then it is done and walks off. Plan for the cover to disappear.'] },
    demon:   { title: 'THE DEMON', lines: ['Darts do not stop it. If it tags a squad-mate, they are POSSESSED (purple).', 'The possessed hunts another human. If they tag someone, they are free.', 'You can mercy-shoot a possessed human (manual fire). After 10 seconds the Demon takes them anyway.'] },
    jack:    { title: 'JACK SPARROW', lines: ['A tank who stumbles around asking why the rum is gone.', 'He wears 4 colored flags. Stun him with darts, then touch him to steal a flag.', 'Grab all 4 without getting tagged for BOOTY: a treasure chest and bonus Brains.'] },
    tank:    { title: 'TANK', lines: ['Cannot be eliminated - darts only STUN it for 3 seconds.', 'When the stun wears off it ALWAYS gets one step and a swipe - back off first.', 'Other zombies hide behind it as a dart shield. Keep moving!'] },
    special: { title: 'SPECIAL MOVES', lines: ['A gold star gift just appeared (gold star on the minimap).', 'Grab it to unlock your special move. Later stars level it up or swap it for another one.'] },
    ammo:    { title: 'HARDCORE: LIMITED DARTS', lines: ['You start with 50 darts. Every shot is a dart you have to pick back up.', 'Walk over your spent darts (they glint) to grab them. Gift boxes can hold dart resupplies.', 'MOAB uses darts too (carry up to 500). The Proton Pack has its own 200 balls.'] },
    zanta:   { title: 'ZANTA', lines: ['The boss: zombie Santa with 400 HP.', 'His tag ALWAYS turns you, even with Antidote or Body Armor.', 'Sock grenades stun him. Take him down for bonus Brains!'] },
  },

  // Computer-controlled human survivors (phase 2)
  // Allied computer-controlled humans. You start the run with them. A tagged human walks
  // away for 'convertSec' and then returns as a zombie. They do not respawn.
  humans: {
    // squad-mate names (Club Z13). Allies pick from these, no repeats.
    names: ['Tim', 'Jolt King', 'Alex', 'Adam', 'Brown Sugar', 'Spike', 'Luke', 'Squirrelslaya', 'LightningEagle', 'Talonaxe', 'Allen',
            'Chase4306', 'Cody', 'Br0puNs3l', 'Ognuvuh', 'GSP', 'Monkweygoose', 'Turkey', 'Big Al', 'Eric', 'Ki'],
    runoffEverySec: [35, 60],   // every so often one squad-mate wanders off on their own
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

  // Club event night (see EVENT.md). joinUrl is printed on the ?board projector screen.
  event: {
    joinUrl: 'oldfieldadamg.github.io/HvZ_Rogue_Lite',           // e.g. 'yourname.github.io/hvz' (blank = this page's address)
  },

  version: 'V9',

  leaderboard: {
    stats: 1,               // also send anonymous run stats (no name) to <remoteUrl>/runs, for balancing: see ?stats
    maxEntries: 10,
    // Optional shared leaderboard. Leave '' for local-only (this browser).
    // Example (Firebase Realtime Database, see README):
    //   'https://YOUR-PROJECT-default-rtdb.firebaseio.com'
    remoteUrl: 'https://hvz-rogue-lite-default-rtdb.firebaseio.com',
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

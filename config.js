'use strict';
// ---------------------------------------------------------------------------
// ALL tunable game values live here. Times are in SECONDS, distances in world
// pixels, speeds in pixels/second. Edit freely for your club's rules/themes.
// ---------------------------------------------------------------------------
const CONFIG = {
  title: 'HvZ: Christmas Survivors',
  // Wording used by the code in more than one place. This file is the CHRISTMAS version; theme.js holds what changes in the normal one.
  words: {
    coins: 'candy coins', coinTitle: 'Candy Coins', cane: 'Candy Cane',
    cocoa: 'Hot cocoa! Full stamina', magnet: 'Tinsel magnet!', freeze: 'SNOW GLOBE! Everything freezes!', miracle: 'CHRISTMAS MIRACLE!',
    sentry: 'Nutcracker on guard!', star: 'A gold star gift appeared', zantaIn: 'ZANTA APPROACHES! Take him down.',
    krampus: 'KRAMPUZ', krampusName: 'KrampuZ', krDrop: 'ARG MY SACK!', krIn: ' is going in the sack!', krChase: 'sock',
  },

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
    invulnAfterTagSec: 3,// grace after using up an antidote/armor layer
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
    respawnHideSec: 1.5,   // OUT zombie player: this long hidden (out of sight + far away) to respawn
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
    { id: 'proton', jam: 0.0008, loud: true,   name: 'Proton Pack',      damage: 2.5, cooldown: 0.10, mag: 500, reload: 5.5, count: 2, spread: 0.10, jitter: 0.05, speed: 660, range: 560, pierce: 3, color: '#ffe600', ball: true, manual: true, fromStage: 3 },  // yellow Rival balls. fromStage: the campaign stage it may show up in (V27)
    // MOAB (Mother Of All Blasters): ONE magazine of 500, 50 darts per second, then back to the blaster before it (oneMag). manual: fires only while you hold FIRE. Offered from level 'minLevel'.
    { id: 'moab', jam: 0.0003, loud: true,     name: 'MOAB',             damage: 1.5, cooldown: 0.02, mag: 500, reload: 8.0, count: 1, spread: 0, jitter: 0.12, speed: 700, range: 520, pierce: 1, color: '#d62828', minLevel: 10, manual: true, oneMag: true, fromStage: 4 },
    // ZTDM classes only (never offered as upgrades). Same reload, same 22-round mag.
    // OFD Meowser: small Mauser-shaped flywheel pistol - fast, sprays, short range.
    { id: 'meowser', zdtm: true, jam: 0.008, name: 'OFD Meowser',     damage: 1.5, cooldown: 0.17, mag: 22, reload: 2.2, count: 1, spread: 0, jitter: 0.13, speed: 560, range: 330, pierce: 0, color: '#ff7a1a' },
    // Worker Seagull: purple mid-length springer carbine - slow, accurate, long range.
    { id: 'seagull', zdtm: true, jam: 0.006, name: 'Worker Seagull',  damage: 1.5, cooldown: 0.42, mag: 22, reload: 2.2, count: 1, spread: 0, jitter: 0.015, speed: 660, range: 540, pierce: 0, color: '#9a5bd6' },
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
      boomer: { hp: 1, speed: 72,  radius: 15, xp: 4, color: '#d9a21b', fromSec: 300, weight: 0.8, max: 3, staff: 42, keepOff: 95, slingSec: 0.45, slingMult: 3.2,
                plants: true, plantSec: 15, restSec: 30, circleSec: 1.0, range: 900, ringR: 75,
                announce: 'BOOMER! Stop it or it will respawn the horde around it.' },
      // Tank: cannot be eliminated, only stunned (3s). When a stun wears off it ALWAYS gets one step and a swipe.
      tank:   { hp: 1, speed: 55,  radius: 20, xp: 0, color: '#3d7a37', fromSec: 420, weight: 0.6, max: 3,
                immortal: true, stunSec: 3, stunImmuneSec: 0.35, swipeSec: 0.35, swipeReach: 24, lungeMult: 3.2, shout: 'TANK!',
                announce: 'TANKS! They cannot be eliminated - only stunned. Keep moving.' },
      // Sapper: can't be stunned and can't tag. Walks to a piece of cover, tears it down, then is done.
      sapper: { hp: 1, speed: 78, radius: 12, xp: 2, color: '#9a8a4a', fromSec: 240, weight: 0.5, max: 2, sapper: true, sapSec: 2.2,
                announce: 'SAPPER! It tears down cover - and darts do not stop it.' },
      // The Demon: can't be stunned. Its tag POSSESSES a squad-mate, who turns on the other humans.
      demon:  { hp: 1, speed: 86, radius: 13, xp: 5, color: '#a33a3a', fromSec: 300, weight: 0.35, max: 1, demon: true, possessSec: 10,
                announce: 'THE DEMON! Keep your squad away from it.' },
      // Jack Sparrow: a tank that stumbles about asking where the rum went. Bring him the bottle of rum: chest, Brains, and he leaves.
      jack:   { hp: 1, speed: 50, radius: 18, xp: 0, color: '#7fa86a', fromSec: 450, weight: 0.5, max: 1, immortal: true, stunSec: 3.5, stunImmuneSec: 1,
                swipeSec: 0.4, swipeReach: 18, jack: true, rumBrains: 100, rumReach: 46,
                announce: 'JACK SPARROW! Find his rum and bring it to him.' },
    },
  },

  // How alive the AI feels.
  ai: {
    hearDist: 170,         // zombies notice humans this close even without line of sight
    lunge: true, lungeRange: 105, lungeWind: 0.3, lungeSec: 0.26, lungeSpeed: 2.7, stumbleSec: 0.4,
    allySprint: 1.45,
    seekSpeed: 0.55, seekSpecial: 0.75, seekPause: 0.22,   // V19: zombies with nobody in sight walk toward the humans at this share of their speed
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
      scavenger: { name: 'Scavenger', desc: 'Walk over any dart on the ground: straight into your magazine. Levels: more reach, a few over the limit, faster reloads.', max: 5, mods: {}, noNinja: true,
                   reach: 12, reachPerLevel: 13, overPerLevel: 0.06, reloadCut: 0.035, cutPerLevel: 0.01 },   // reloadCut: how much of a reload each dart saves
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
    conga: { firstSec: 130, everySec: [95, 140], length: 18, speed: 170, gap: 32, snake: 70, snakeLen: 620 },   // snake: how far it weaves, over how long a stretch
  },

  // Zombies mutter. Lines are picked by what the zombie is doing. Add your club's inside jokes here.
  chatter: {
    everySec: 1.1,         // at most one bubble this often (nearest zombies to you only)
    range: 520,
    chase: ['brainssss', 'braaains', 'BRAINS!', 'stop running plz', 'come here, human', 'just a little tag', 'nom nom'],
    out: ["I'm tired", 'when is lunch', 'my legs hurt', 'who has a Stryfe?', 'I need a nap', 'ow my bandana', 'brb'],
    late: ["I'm SO tired", 'are we there yet', 'is it lunch yet', 'my feet hurt', 'why so many darts'],
    spit: ['DODGEBALL!', 'catch!', 'heads up!', 'If you can dodge a wrench, you can dodge a horde egg!'],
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
    jack: ['Where is the rum?', 'Have any rum?', 'Anyone got rum?', 'Why is the rum gone?', 'But WHY is the rum always gone?', 'Rum? Anyone? Rum?', 'Savvy?', '*hic*', 'This is the day you will always remember...', 'Not all treasure is silver and gold, mate'],
    // the Survivor's Second Wind is a fart: zombies nearby gag and walk away
    fart: ['who cut the cheese?', "that's disgusting", 'MY EYES', 'ew ew EW', 'I can TASTE it', 'nope nope nope', 'what did you EAT?', "I'm out"],
    rally: ['On you!', 'Coming!', 'Form up!', 'VOLTRON!', 'Right behind you!'],
    finalStand: ['FINAL STAND!!', 'COME AND GET ME!', 'TELL THEM I WENT DOWN SWINGING!', 'NOT LIKE THIS!'],
    oneOfUs: ['One of Us!', 'ONE OF US! ONE OF US!', 'One of us...', 'Welcome to the horde!'],
    mod: ['RULE CHECK!', "That's a tag!", 'Bandana on properly!', 'Dart was a hit, I saw it', 'Eyes on me, people'],
    mallsanta: ["Ho ho ho, who's been naughty?", 'HO HO HO!', 'Have you been GOOD this year?', 'Santa sees EVERYTHING', 'Line starts HERE'],
    oz: ['Surprise!', 'Nothing personal!', 'I was never on your side!', 'Bet you didn\'t see THAT coming', 'Catch me if you can!'],
    gingerbread: ["Run, run, as fast as you can!", "You can't catch me!", "I'm the Gingerbread Man!", '*crumbles menacingly*'],
    turned: ["I'm coming for you, {n}!", 'This is what you get for not protecting me!', 'You LEFT me, {n}!', "Remember me, {n}? I remember YOU.", 'Brains... starting with yours, {n}', "Nothing personal, {n}. Okay it's personal.", 'You had ONE job, {n}', 'Cover fire would have been nice, {n}!'],
    turnedTeam: ['Welcome to the team, {n}!', 'Told you it was nice over here', 'Took you long enough, {n}', "Let's get 'em, {n}!"],
    goneTagged: ['Called it.', 'Yep. {n} is gone.', 'RIP {n}', 'We warned you, {n}!'],
  },

  // Special moves are a second progression slot: you start WITHOUT one. Gold star gifts show up on the map
  // (first at 'firstSec'); the first one gives your character's signature move, later ones let you level it
  // up or swap it for another character's move.
  specials: {
    exclusive: ['rally', 'butter', 'dual'],   // Invictus, DDW and OFD only: never offered to anyone else as a swap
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
    // 'shout' is yelled every time the special is used.
    characters: [
      { id: 'survivor', name: 'Survivor', cost: 0, desc: 'Plain old human with a plain old blaster.',
        mods: {}, special: { id: 'secondwind', name: 'Second Wind', cd: 12, shout: '*PFFFRRRT*', desc: 'A mighty fart: full stamina, and nearby zombies are stunned, gag and walk away.' } },
      { id: 'ninja', name: 'Sock Ninja', cost: 250, desc: 'Socks only - no blasters. 10 socks, and he throws when you press SOCK. Go pick them back up!',
        ninja: true, mods: { speed: 1.1 }, start: { sock: 1 }, special: { id: 'sockstorm', name: 'Sock Storm', cd: 14, shout: 'SOCK STORM!', desc: 'Throw a ring of 8 stunning socks around you (they vanish - your 10 are safe).' } },
      { id: 'sniper', name: 'Sniper', cost: 400, desc: 'Hits hard from far away, but fires slowly.',
        mods: { dmg: 1.4, range: 1.5, fire: 0.75 }, special: { id: 'snipe', name: 'Overwatch Shot', cd: 10, shout: 'OVERWATCH!', desc: 'A piercing beam that hits everything in a long line.' } },
      { id: 'engineer', name: 'Engineer', cost: 400, desc: 'Big mags and fast hands.',
        mods: { mag: 1.25, reload: 0.75 }, special: { id: 'barricade', name: 'Gift Barricade', cd: 12, shout: 'BARRICADE UP!', desc: 'Drop a wall of gift boxes that blocks zombies and darts.' } },
      // club specials
      { id: 'invictus', name: 'Invictus', cost: 1000, desc: 'Body armor that regrows every minute, +50% magazine (the Jolt holds 2), +2 squad-mates.',
        armorRegen: 60, mods: { mag: 1.5 }, start: { armor: true, allies: 2 },
        special: { id: 'rally', name: 'Rally', cd: 18, shout: 'READY TO FORM VOLTRON!', desc: 'FORM VOLTRON: your squad is pulled into a tight ring around you and fires faster for 6 seconds.' } },
      { id: 'ddw', name: 'DDW', cost: 1000, desc: 'Heavy: slower, but starts every stage in body armor. Short, slow sprints. Butter, not socks.',
        stageArmor: true, butter: true, sprintShout: 'Mead Squad!', mods: { speed: 0.9, stamina: 0.7, sprint: 0.88 }, start: { armor: true },
        special: { id: 'butter', name: 'Paula Zean', cd: 14, shout: 'PAULA ZEAN!', desc: 'Two big butter blasts right around you, a second apart. They stun like extra-large sock bombs.' } },
      { id: 'ofd', name: 'OFD', cost: 1000, desc: 'Fast feet, and sees the special zombies on the minimap.',
        seeSpecials: true, mods: { speed: 1.12 },
        special: { id: 'dual', name: 'OFDeez Nuts', cd: 16, shout: 'OFDeez NUTS!', desc: 'Dual-wield two high-rate blasters for 6 seconds, unlimited ammo.' } },
    ],
    allChars: 0,            // every character playable without unlocking: ONLY ?dev turns this on, for that session (never saved)
    runBrainsPerPoint: 0.1, // a story run's score turns into banked Brains at this rate
  },

  // ---- V10 story run: ZTDM, then 3 stages. Death (turning) ends the run. ----
  story: {
    squad: [12, 8, 5],     // squad-mates at the start of stages 2 / 3 / 4 (refilled to this: attrition)
    xpMult: 2.4,           // level-ups need this many times more XP than Classic (far fewer)
    stageSec: 300,         // target pace per stage (scenario + boss)
    sweepSec: 10,
    // Darts picked up in the sweep -> Z Creds: 1 at per[0], 2 at per[1], 3 at per[2]. Never more than max.
    creds: { per: [15, 45, 90], max: 3, hardcoreMax: 1, hardcoreAt: 20 },
    zdtmWinCred: 1,        // V26: winning the ZTDM match (not a round) pays this on top of the sweep
    credChests: [1, 2],    // hidden brown treasure chests per map, 1 Cred each
    krampusPerStage: 2,
    score: { stage: 250, boss: 150, brain: 2, zdtmRound: 150, zdtmTag: 20, zombieTag: 100 },   // zombieTag: each human you tag after you turned
    bossMinSec: 240, bossMaxSec: 300,       // the stage boss comes at the LATER of: objective done, and this many seconds into the stage
    holdoutEvery: 18,      // objective done early: a wave this often until the boss arrives
    holdoutN: 5,
    hintEvery: 22,         // a squad-mate shouts what to do this often while the objective isn't moving
    // the run's last act: SUPER DART SWEEEEEEP. Bonus = % of the map's darts you grab, capped.
    superSweep: { sec: 10, magnetMult: 2.5, capPct: 15 },
    stages: [
      { kind: 'zdtm', map: 'warehouse', name: 'ZTDM' },
      { stage: 'park', tOff: 0, zcount: 18, ramp: { from: 12, sec: 240 }, calm: true, scenarios: ['supply', 'rescue'], bosses: ['zena', 'gingerbread', 'mod', 'oz', 'bfz', 'mallsanta'],      // V26: the horde builds up to zcount. V27: calm = no weather, only day or night; any mini boss, in its stage version (bossTiers)
        types: { basic: 0, fast: 90, noodle: 150, spitter: 200 } },
      { stage: 'lot', tOff: 220, zcount: 30, scenarios: ['escort', 'hold'], bosses: ['zena', 'gingerbread', 'mod', 'oz', 'bfz', 'mallsanta'],
        types: { basic: 0, fast: 0, noodle: 0, spitter: 30, shield: 0, sapper: 60, boomer: 90, tank: 120 } },
      { stage: 'forest', tOff: 420, zcount: 38, scenarios: ['extract', 'fires'], bosses: ['zanta', 'zanta', 'zanta', 'zena', 'gingerbread', 'mod', 'oz', 'bfz', 'mallsanta'], sink: true,
        types: { basic: 0, fast: 0, noodle: 0, spitter: 0, shield: 0, sapper: 30, boomer: 45, tank: 60, demon: 100, jack: 140 } },
    ],
  },
  scenarios: {
    supply:  { name: 'Supply Run', crates: 4, slow: 0.75, goal: 'Carry 4 supply crates back to base' },
    rescue:  { name: 'Rescue', breakSec: 4, near: 0.67, goal: 'Break the barricade around your trapped squad-mate' },
    escort:  { name: 'Escort', followR: 230, speed: 46, dist: 1700, goal: 'Walk the VIP to safety - they only move while you are close' },
    hold:    { name: 'Hold the Line', zones: 3, needSec: 45, cover: 6, coverGap: 44, ringR: 150, waveEvery: 12, waveN: 6, goal: 'Hold 3 zones in a row, 45 seconds each (the clock only runs inside the ring)' },
    extract: { name: 'Extraction', sec: 240, goal: 'Reach the van before time runs out' },
    fires:   { name: 'Signal Fires', n: 3, holdSec: 5, waveN: 10, goal: 'Light 3 flares - stand still next to each one' },
  },
  // Between stages: one-use power-ups bought with Z Creds. 1 item = 1, 2 = 3, 3 = 6 (each extra costs one more).
  // V26: one tip on the campaign's end screen, by what tagged you (or the mission that failed)
  tips: {
    basic: 'Keep moving. A basic zombie is slower than you, even without sprinting.',
    fast: 'Fast zombies slip in from the side. Shoot them before the slow ones and save your sprint.',
    noodle: 'Noodles reach further than they look. Keep a few steps away and shoot them first.',
    shield: 'Darts bounce off the front of a shield. Walk around it, or throw a sock.',
    spitter: 'Spitters stop to throw. Step sideways, and get a squad-mate to tag you up if you are hit.',
    tank: 'A dart only stuns a tank for 3 seconds. Use that time to leave, not to get close.',
    boomer: 'Shoot a boomer from far away, then stay out of the orange ring for 15 seconds.',
    jack: 'Jack only wants his rum. Follow the arrow to the bottle.',
    demon: 'Darts do nothing to the demon. Put your squad and some cover between you.',
    possessed: 'A purple squad-mate is possessed. Get away from them until they are free again.',
    'squad-mate': 'A tagged squad-mate comes back as a zombie. Move away from them right away.',
    martyr: 'Someone yelling MARTYR can tag anyone for 15 seconds. Run first, shoot later.',
    conga: 'Never cross a conga line. Wait for the end of it.',
    elite: 'Elites are tough. Circle one from a distance: it drops a treasure chest.',
    boss: 'Circle a boss at a distance and keep your sprint for when it charges.',
    fail: 'Go straight for the mission and follow the arrow. Your squad fights better next to you.',
  },
  shop: {
    motto: "Pick up your darts, get a cred! Useful if you're alive or dead!",
    offer: 6,              // items shown per visit
    afterZdtm: ['antidote'],   // V26: always for sale between ZTDM and stage 2 (the other slots stay random)
    items: [
      { id: 'antidote', name: 'Antidote',     passive: true, desc: 'One tag does not turn you.' },
      { id: 'cloak',    name: 'Cloak',        desc: 'Zombies ignore you. Auto-fire pauses; firing, a sock or a special breaks it (30s max).' },
      { id: 'decoy',    name: 'Decoy',        desc: 'A cardboard cutout of you. Zombies chase it for 10 seconds.' },
      { id: 'barricade',name: 'Barricade',    desc: 'A wall of crates that blocks zombies for 20 seconds.' },
      { id: 'rapid',    name: 'Rapid Fire',   desc: 'Double fire rate for 10 seconds.', noNinja: true },
      { id: 'socks',    name: 'Sock Bundle',  passive: true, desc: '+2 socks on top of your normal ones, until thrown.' },
      { id: 'magnet',   name: 'Dart Magnet',  desc: 'Pulls in every dart on the map.', noNinja: true },
      { id: 'riot',     name: 'Riot Armor',   passive: true, desc: 'Blocks one hit from a special: Tank swipe, Noodle.' },
      { id: 'reroll',   name: 'Reroll Token', passive: true, desc: '+1 reroll on the level-up screen.' },
      { id: 'martyr',   name: 'Martyr',       passive: true, desc: 'The tag that would turn you: yell MARTYR! and rampage for 15s, untaggable, tagging zombies by touch. Then you turn.' },
    ],
    cloakSec: 30, decoySec: 10, barricadeSec: 20, rapidSec: 10, martyrSec: 15,
  },
  // ---- ZTDM: Red vs Blue, 10 v 10, plus a horde made of whoever gets tagged ----
  zdtm: {
    roundSec: 180, perTeam: 10,            // V26: 3-minute rounds
    turnSec: 2.5, turnMaxSec: 14,          // V27: a tagged human first runs out of sight, then takes turnSec to turn (after turnMaxSec wherever they are)
    extrasFromSec: 75, extraChance: 0.35,   // turned zombies sometimes come back with a noodle or shield
    tankAt: 120, heavies: ['tank', 'tank', 'boomer'],   // and two tanks + a boomer join at 2:00
    npcSockEvery: [24, 38],                  // NPC humans throw socks, but fewer and slower than you
    preChat: ["I'm going left!", "I'm going right!", "Idk where I'm going!", "Ig I'm following you", 'Up the middle!', 'Watch our backs!', "I've got the flank!", 'Stick together!', "Who's got socks?", 'Camping this corner, no shame'],
    lastBoomerSec: 30, lastTanksSec: 45,   // one team wiped out: a boomer 30 s later, 2 tanks 45 s after that
    npcAim: 0.28, npcReact: [0.5, 1], npcRange: 0.6, npcRate: [2.6, 3.8],
    npcSpeed: 130, npcSprint: 185,         // V26: they play it like paintball: fast, from cover, in roles
    npcOnPlayer: 3,                        // at most this many enemies target you at once
    roles: { back: 3, flank: 3 },          // per team; everyone else is a front player who pushes
    peekOut: [1.1, 1.9], peekIn: [0.4, 0.9],
    maps: ['warehouse', 'garage', 'gym', 'playground', 'quad'],
    bestOf: [3, 5, 7],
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
    edgePad: 110,          // how far the view slides past the map edge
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
    schedule: [{ at: 300, pool: ['zena', 'bfz', 'gingerbread', 'mod', 'mallsanta', 'oz'] }],   // V16 classic: one random mini boss at 5:00, then Zanta
    zena: { name: 'John Zena', hp: 90, speed: 96, radius: 20, xp: 30, announce: "JOHN ZENA is here - and you can't see him!",
            hideEvery: [6, 9], hideSec: 2.4, chargeRange: 420, chargeWind: 0.7, chargeSec: 0.6, chargeMult: 3.6, wallStunSec: 2.2 },
    // The BFZ: two full-length pool noodles. Can't be stunned, but every hit staggers him until he goes
    // 3 seconds without being hit - and his tags while staggered only STUN a human instead of turning them.
    bfz: { name: 'The BFZ', hp: 220, speed: 52, radius: 34, xp: 50, announce: 'THE BFZ! Two pool noodles. RUN.',
           noodleReach: 46, staggerSec: 3, staggerSlow: 0.4, stunHumanSec: 2.5, summonEvery: 18, summonN: 4 },
    // V10 run bosses
    gingerbread: { name: 'Gingerbread Man', hp: 26, speed: 112, radius: 18, xp: 20, announce: "Run, run, as fast as you can... it's the GINGERBREAD MAN!",
                   split: 3, kidHp: [8, 3], kidSpeed: [150, 178], kidR: [12, 9] },   // crumbles into 3 fast minis, each splits once more
    mod: { name: 'The Mod', hp: 150, speed: 84, radius: 16, xp: 40, announce: 'THE MOD is reffing tonight. Get to cover on a RULE CHECK!',
           checkEvery: [9, 13], warnSec: 1, freezeSec: 2, callEvery: [14, 19], callRange: 420 },
    oz: { name: 'The OZ', hp: 70, speed: 150, radius: 13, xp: 40, announce: 'SURPRISE! One of your own was the OZ all along!', dodgeCd: 0.7, dodgeChance: 0.55 },
    mallsanta: { name: 'Mall Santa', hp: 380, speed: 55, radius: 34, xp: 60, announce: 'MALL SANTA! Darts bounce off his belly - get round the back!',
                 bellEvery: [14, 18], bellN: 7, arc: 1.1 },
  },

  // Late game: Krampus walks in, grabs a squad-mate (never you), and carries them off to join the horde.
  // Nothing stops him - darts pass right through. Like the yeti on the ski slope: just get out of his way.
  krampus: {
    at: [420, 540], speed: 165, carrySpeed: 125, radius: 24,
    taunt: ["YOU'VE BEEN A NAUGHTY LITTLE HUMAN", "YOU'LL MAKE A GREAT ADDITION TO THE HORDE", 'INTO THE SACK!', 'NAUGHTY LIST, PAGE ONE: {n}', 'NO PRESENTS FOR YOU', 'HO HO... NO.'],
    saved: ['THANK YOU! I owe you one!', 'You came back for me!!', 'I am never going near a sack again', 'MY HERO!', 'I thought I was a goner!'],
    victim: ['NOOOO', 'I WANT MOMMY', 'HELP ME!', 'TELL MY MOM I LOVE HER', "I'VE BEEN GOOD! MOSTLY!", 'NOT THE SACK!'],
  },

  // V27: campaign bosses come in versions, one per stage (2, 3, 4). hp = health per boss, set so the fight lasts about 20 s with an
  // FDL-3 in stage 2, 25 s with a Proton Pack in stage 3 and 35 s in stage 4 (nobody helping, no upgrades).
  // ward = a shield: blocks everything for 'sec' seconds, a sock breaks it. quick: attacks come this much faster.
  bossTiers: {
    hp: { zena: [170, 560, 600], gingerbread: [125, 620, 900], mod: [245, 1000, 1130], oz: [210, 950, 1200], bfz: [250, 1050, 1130], mallsanta: [200, 800, 960], zanta: [400, 400, 1180] },
    mark: ['', ' II', ' III'], speed: [1, 1.04, 1.1], quick: [1, 1, 1.35],
    ward: [null, { every: [9, 12], sec: 1.6 }, { every: [7, 10], sec: 2.4 }],
  },

  zanta: {                 // zombie Santa boss
    name: 'Zanta',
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
    boomer:  { title: 'BOOMER', lines: ['It cannot tag you. Shoot it and it stops, spins and goes BOOM for 15 seconds (orange ring).', 'Every tagged-out zombie nearby runs to it, swings half a lap around it and is back in at once.', 'Lead the fight away from the ring until the timer runs out.'] },
    elite:   { title: 'ELITE ZOMBIE', lines: ['A huge, tough zombie with a health bar.', 'Take it down and it drops a TREASURE CHEST.', 'Chests level up your gear - and evolve maxed weapons.'] },
    conga:   { title: 'CONGA LINE', lines: ['A long line of dancing zombies marches straight across the map.', 'They do not turn - step out of the way, or mow them down for XP.'] },
    zena:    { title: 'JOHN ZENA', lines: ["\"YOU CAN'T SEE ME!\" - he turns invisible for a few seconds (darts pass right through).", 'Then he winds up and CHARGES in a straight line. Sidestep!', 'Make him charge into a tree or wall and he knocks himself silly.'] },
    bfz:     { title: 'THE BFZ', lines: ['Huge, 220 HP, swinging TWO full-length pool noodles.', 'Socks do not stun him. Every dart STAGGERS him until he goes 3 seconds without a hit.', 'While staggered, his noodles only stun you instead of turning you. Keep the darts coming!'] },
    krampus: { title: 'KRAMPUZ', lines: ['He is here for one of your squad-mates, and NOTHING stops him.', 'Darts pass right through. He grabs someone and carries them off to join the horde.', 'Get out of his way - he will flatten you if you stand in his path.', 'Chase him down and hit him with a SOCK BOMB while he carries someone: he drops his sack!'] },
    sapper:  { title: 'SAPPER', lines: ['Darts do not stop it, and it cannot tag you.', 'It walks to a piece of cover - a tree, a wall, YOUR barricade - and tears it down.', 'Then it is done and walks off. Plan for the cover to disappear.'] },
    demon:   { title: 'THE DEMON', lines: ['Darts do not stop it. If it tags a squad-mate, they are POSSESSED (purple).', 'The possessed hunts another human. If they tag someone, they are free.', 'You can mercy-shoot a possessed human (manual fire). After 10 seconds the Demon takes them anyway.'] },
    jack:    { title: 'JACK SPARROW', lines: ['A tank who stumbles around asking why the rum is gone.', 'When he shows up, a bottle of RUM lies somewhere on the map. The arrow points to it.', 'Bring it to him: he drops a treasure chest and 100 Brains, and he leaves. Darts only stun him.'] },
    tank:    { title: 'TANK', lines: ['Cannot be eliminated - darts only STUN it for 3 seconds.', 'When the stun wears off it ALWAYS gets one step and a swipe - back off first.', 'Other zombies hide behind it as a dart shield. Keep moving!'] },
    special: { title: 'SPECIAL MOVES', lines: ['A gold star gift just appeared (gold star on the minimap).', 'Grab it to unlock your special move. Later stars level it up or swap it for another one.'] },
    ammo:    { title: 'HARDCORE: LIMITED DARTS', lines: ['You start with 50 darts. Every shot is a dart you have to pick back up.', 'Walk over your spent darts (they glint) to grab them. Gift boxes can hold dart resupplies.', 'The MOAB uses darts too (carry up to 500). The Proton Pack has its own 200 balls.'] },
    zanta:   { title: 'ZANTA', lines: ['The last boss: zombie Santa. A blue shield blocks everything - a sock breaks it.', 'His tag ALWAYS turns you, even with Antidote or Body Armor.', 'Sock grenades stun him. Take him down for bonus Brains!'] },
    gingerbread: { title: 'GINGERBREAD MAN', lines: ['Not much health - but take him down and he CRUMBLES into 3 fast minis.', 'Each mini splits once more. Keep the darts coming until every crumb is gone.'] },
    mod:     { title: 'THE MOD', lines: ['A referee who is NOT on your side.', '"RULE CHECK!" - a whistle, then every human in his sight freezes for 2 seconds. Get behind cover when he winds up!', 'He also calls "That\'s a tag!" on squad-mates near him.'] },
    oz:      { title: 'THE OZ', lines: ['One of your squad-mates was the Original Zombie all along.', 'Fast, and dodges darts. Keep shooting - every dodge has a cooldown.'] },
    mallsanta: { title: 'MALL SANTA', lines: ['Darts bounce off his big belly from the front. Flank him!', 'He rings his bell to call in waves of zombies.'] },
    zdtm:    { title: 'ZTDM: RED vs BLUE', lines: ['Two human teams and one horde. A dart (or sock) from the OTHER team turns you.', 'No friendly fire. Zombies you hit are OUT until they respawn.', 'A team wins the round when the other team is all zombies, or has fewer humans when time runs out.'] },
    supersweep: { title: 'SUPER DART SWEEEEEEP!', lines: ['The campaign is over - this is your LAST CHANCE to score points!', '10 seconds with a huge pull: every dart you grab is worth more score.', 'Your bonus is the % of the map\'s darts you collect, up to +' + 15 + '% of your score.'] },
    sweep:   { title: 'DART SWEEP!', lines: ['10 seconds: grab as many darts off the floor as you can. Your squad is grabbing them too!', 'Darts turn into Z Creds for the shop. Hidden brown treasure chests hold a Cred each.'] },
  },

  // Computer-controlled human survivors (phase 2)
  // Allied computer-controlled humans. You start the run with them. A tagged human walks
  // away for 'convertSec' and then returns as a zombie. They do not respawn.
  humans: {
    // squad-mate names (Club Z13). Allies pick from these, no repeats.
    names: ['Tim', 'Jolt King', 'Alex', 'Adam', 'Brown Sugar', 'Spike', 'Luke', 'Squirrelslaya', 'LightningEagle', 'Talonaxe', 'Allen',
            'Chase4306', 'Cody', 'Br0puNs3l', 'Ognuvuh', 'GSP', 'Monkweygoose', 'Turkey', 'Big Al', 'Eric', 'Ki'],
    runoffEverySec: [70, 120],   // every so often one squad-mate wanders off on their own
    keepUp: { from: 230, to: 140, over: 1.15 },   // V27: further than 'from' away they run at your speed x over until they are within 'to'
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
  // V19: a battery catches fire now and then (campaign, after the first stage). It costs you a normal reload and the
  // explosion does nothing - for now.
  lipo: {
    guns: ['stryfe', 'fdl3', 'proton'], chance: 0.3, atSec: [35, 160],      // chance per stage, and when
    throwSec: 0.9, burnSec: 0.9, range: 190,
    shout: ['SPICY PILLOW OUT!', 'LIPO FIRE!'],
    human: ['Lipo noob', 'I forgot my lipo bag', 'This is why I run springers', 'Who charged that one?!', 'NOT ON THE GRASS!'],
    zombie: ['Lipo noob', 'This is why I run springers', 'I forgot my lipo bag', 'Smells... spicy...', 'Brains... AND fireworks?'],
  },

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
    bcar:     { weight: 1.4, title: 'Super BCAR',           desc: 'Orange suppressor: tighter shots, more range' },
    dtap:     { weight: 1.0, title: 'Double Tap',           desc: 'Every trigger pull fires a 2-shot burst' },
    ext:      { weight: 1.4, title: 'Extendos!',            desc: 'Bigger magazines (+30%)' },
  },

  // Club event night (see EVENT.md). joinUrl is printed on the ?board projector screen.
  event: {
    joinUrl: 'oldfieldadamg.github.io/HvZ_Rogue_Lite',           // e.g. 'yourname.github.io/hvz' (blank = this page's address)
  },

  version: 'V27',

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

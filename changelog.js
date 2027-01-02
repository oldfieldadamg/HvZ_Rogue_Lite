'use strict';
// Release notes, newest first. Each release adds an entry here AND bumps CONFIG.version:
// returning players see a "WHAT'S NEW" popup once per new version (title screen), and can reopen it any time.

const CHANGELOG = [
  { v: 'V33', date: '2027-01-02', title: 'Build your own class', items: [
    'BUILD YOUR OWN CLASS in Late for Class: one perk, any blaster you have unlocked and its accessories. Keep up to five. The four quick classes are still there.',
    'NEW JOBS: walk a freshman out, hold the room, grab the supplies, find the zombie with the key. The order is different every run, and a boss still waits every 4th period.',
    'HALLWAYS between the rooms: lockers that shake, a dark tunnel, a wrong turn that pays off, and a stairwell you should run through.',
    'DOORS tell you the place, the job and the reward. From the 5th period they also warn you about a twist, like lights out or a wet floor.',
    'BLASTER UPGRADES behind some doors: a bigger magazine, a better barrel, or a swap to another of your blasters, for that run.',
    'NEW PARTS OF CAMPUS after each boss: Sports Side, Back Lots and North Woods.',
    'YOUR BANNER: your name and level on every start page, and one sign-in for the whole game. Your 4-digit PIN stays the same.',
    'LEVELS come from time played in any mode and open blasters. Campaign and Late for Class open accessories. You keep everything you had.',
    'HARDER CLASSIC: the horde keeps growing, three mini bosses come at 4:00, 6:30 and 9:00, and the last boss takes a lot more darts. Workshop upgrades make it tougher too. Hardcore Classic is harder as well.',
    'ONLINE SQUADS now connect phone to phone when they can, and switch to the relay by themselves when they can\'t.',
  ] },
  { v: 'V32', date: '2027-01-02', title: 'Late for Class, together', items: [
    'CO-OP is new on the start screen: LATE FOR CLASS. Four of you run through a campus that never ends. Every checkpoint locks behind you, and bosses wait on the way.',
    'PLAY ONLINE: tap Host a squad, give your friends the four letters, and up to four phones are in one run. Bots fill the empty seats, also when somebody drops out.',
    'SOMEBODY LEFT? Come back with the same code and your seat is yours again. If the host is gone, another phone can carry on from the last checkpoint.',
    '3D GRAPHICS: lamps and fires light you from their own side and throw your shadow away from them.',
    'WET AND POLISHED FLOORS mirror what stands on them. Bricks, grass and ice have depth and their own shine.',
    'SOFTER SHADOWS, darker corners, light through the leaves, and richer colours on every map and in the campaign.',
    'INDOORS the street lamps are now work lights, and small scoreboards in the gym. They still drop the same loot.',
    'Only the look changed: no rules, no numbers. The campaign has it right away; for Z13, turn on 3D graphics in SETTINGS.',
  ] },
  { v: 'V31', date: '2026-12-31', title: 'The armory opens', items: [
    'ARMORY: 20 blasters on the wall of a workshop, on the campus screen of the campaign. Swap barrels, sights, magazines and paint, pick one of four classes, and take it all into your missions.',
    'FIRING RANGE: over your shoulder, with scores and medals. Rev the flywheelers, prime the springers. The Proton Pack and the MOAB are there too.',
    'CHRONOGRAPH: see how fast your blaster shoots. HvZ allows 120 feet a second. Anything faster stays at the range.',
    'GYRO AIMING at the range: turn your phone to aim.',
    'CHALLENGES unlock blasters and parts, and the armory shows how much you have. A finished weekend gets a score, and one card comes along to the next one.',
    'FIVE TEST MISSIONS: herd the deer, walk Kevin, raid the kitchen, stop the parade, save a seat. Play them as often as you like, from both sides, and tell us which ones to keep.',
    'TIPS IN ONE LINE: new zombies no longer stop the game.',
    'HALF THE LEVEL-UPS: each card is worth two levels. A blaster card is still one step.',
    'JAMS ONLY IN RAIN, and a little less often.',
  ] },
  { v: 'V30', date: '2026-12-29', title: 'The whole weekend: six missions', items: [
    'FOUR NEW MISSIONS: HOLD THE LINE, LIGHTS ON, GET THE INTERNS and CATCH THE LAST BUS.',
    'ONE WEEKEND, IN ORDER: every mission gets one go, from Friday night to Sunday noon.',
    'STARS AND CARDS: every star is worth one card before the next mission. Your weekend is saved on this device.',
    'THE LAST STAND is a real one now: very few people get on that bus. On Hard, three at most.',
    'LIVE BALANCING: the mods turn the horde up when it is too easy and hold it back when it hurts.',
    'THE HORDE KEEPS MOVING: zombies prowl instead of standing in one spot, and nobody stands inside anybody else.',
    'NEW MUSIC: six more songs, and every mission has its own mood.',
    'A CALMER SCREEN: one short line for the squads (tap it for more), and BASE is far away from your trick button. Tap it again to cancel.',
    'NEW SLIDES in every briefing. Kevin is still on the chart.',
  ] },
  { v: 'V29', date: '2026-12-28', title: 'The campaign: one weekend on campus', items: [
    'NEW START SCREEN: choose Z13, the game you know, or the new CAMPAIGN.',
    'CAMPAIGN: an HvZ weekend with a story. Every mission starts with a briefing in a 3D lecture hall. You may raise your hand.',
    'MISSION 1, GET THE SNACKS: bring 15 crates back to base with five squads. Walking and sprinting are slower here, so stay together.',
    'MISSION 2, PUSH THE PROFESSOR: the cart only rolls while humans are near it. Watch out for zombies with lids.',
    'GET TAGGED and you switch sides: the horde has its own meeting, its own orders, and you pick a lunge or a sprint.',
    'HORDE RULES: one dart and you are out. Everybody comes back on the clock.',
    'EASY, MEDIUM AND HARD change the size and the nerve of the horde.',
    'THIS IS A FIRST LOOK: two missions are ready. The campaign has no leaderboard yet and keeps nothing between visits. Tell us what you think.',
    'RENAMED: the old Z13 CAMPAIGN button is now Z13 RUN. Nothing else about it changed.',
  ] },
  { v: 'V28', date: '2026-12-27', title: 'The maps come alive', items: [
    'NEW THINGS ON EVERY MAP: food trucks, camps, playground towers, forklifts, dumpsters, dog houses, a donut-topped truck on campus and more. All of it is cover.',
    '3D LIGHT: every map has its own mood. Moonlit woods, orange parking lamps, a pink sunset at the playground. Lamps throw real shadows.',
    '3D REFLECTIONS: wet asphalt, mud and polished floors shine back at you.',
    '3D LIFE: campfires, smoke, mist, fireflies, leaves in the wind, rats indoors, and crows that fly off when you come running.',
    'NEW MUSIC: eight recorded tracks, from metal to chiptune, mixed in with our own songs. At Christmas you hear two of them between the carols.',
    'SETTINGS > NEXT SONG skips a song and shows what is playing.',
    'MUSIC AND YOUR DATA: songs load one at a time (2 to 4 MB each) and stay on your phone. With data saver on, or without signal, you hear our own songs.',
    '3D RUNNING SLOWLY? The game lowers the detail by itself. SETTINGS > 3D graphics turns it off.',
  ] },
  { v: 'V27', date: '2026-12-23', title: 'Bosses that fight back', items: [
    'BOSSES come in three versions: any mini boss can show up in stages 2, 3 and 4, and every stage makes them tougher. From stage 3 they glow, in stage 4 they have an aura.',
    'BOSS SHIELDS: from stage 3 a blue shield blocks everything for a moment. A sock breaks it.',
    'BIG BLASTERS: the Proton Pack starts in stage 3 and the MOAB in stage 4. From stage 3 you are always offered the next blaster until you have a Proton Pack.',
    'DART SWEEPS are for darts only: no more XP lying around.',
    'STAGE 2: normal XP again, and no weather, only day or night.',
    'YOUR SQUAD keeps up with you now and wanders off less.',
    'ZTDM: tagged players run out of sight before they turn, up to three enemies come for you, and never more than two tanks.',
    'CHESTS show which level you get, and waiting cards always show the right one.',
    'DEV RUNS are on the board with an orange DEV tag and take no place from anybody.',
    'SMALLER THINGS: less blaster recoil, full-length MOAB darts, a clearer ammo label, an honest message if a bug report is refused, and a new line for the Spitter.',
  ] },
  { v: 'V26', date: '2026-12-23', title: 'Faster ZTDM, fairer start', items: [
    'ZTDM: 3-minute rounds. Two tanks and a boomer show up at 2:00. Two wins in a row still take the match.',
    'ZTDM PLAYERS mean it now: they sprint to cover at GO, lean out to shoot, flank, and push when they have the numbers.',
    'WIN THE ZTDM MATCH in the campaign and you get 1 extra Z Cred on top of your dart sweep.',
    'THE SHOP after ZTDM always sells the Antidote. Everything else in there is still luck.',
    'TOUCH STICK: much more room to run at full speed. Push out to the dashed circle to sprint.',
    'STAGE 2 starts calmer: a smaller horde, special zombies later, quicker level-ups and a shorter Rescue.',
    'TAGGED? The campaign end screen gives you one tip for next time.',
    'DEV MENU: the NEW tab has buttons for the ZTDM heavies and the dart count after a win.',
  ] },
  { v: 'V25', date: '2026-12-23', title: 'Controllers, and a big clean-up', items: [
    'CONTROLLERS: plug in or pair an Xbox, PlayStation or similar pad. Works in play and in all menus.',
    'SETTINGS > CONTROLLER shows a picture of what every button does, whatever is printed on yours. You can also set your own buttons.',
    'TURNED ON ESCORT? The VIP now runs like everyone else, and tagging them no longer ends your run.',
    'BIG FIGHTS: names and shouts no longer pile up over each other.',
    'SMALL PHONES: menus, the shop, the boss bar and the score screens fit. Nothing covers anything else.',
    'LEADERBOARD: names, scores and WIN marks each have their own place.',
    'BARRICADES last as long as their card says (they used to crumble in half the time).',
    'DOUBLE TAP also works on the fastest blasters. Your squad and turrets no longer waste darts on zombies that cannot be tagged.',
    'Zombies no longer appear right on top of you, and a level-up never gets lost behind a chest.',
    '3D: much less work for your phone in a crowd, with the same look. Street lamps are off by day.',
    'And about 50 smaller bugs, found by reading every line of the game and by robot players.',
  ] },
  { v: 'V24', date: '2026-12-22', title: 'A PIN for your name', items: [
    'YOUR NAME IS YOURS: choose a 4-digit PIN and nobody else can open or change your online progress.',
    'You type it twice the first time, and once on every other device. This device remembers it.',
    'Already have progress under a name? The first person to set its PIN keeps it, so do it soon.',
    'No PIN? You can always play. Your progress then stays on this device.',
    'DEV MENU: the NEW tab has a practice PIN screen.',
  ] },
  { v: 'V23', date: '2026-12-22', title: 'Resume your run', items: [
    'RESUME RUN: if your phone closes the game, your run is waiting on the title screen, exactly where you left it.',
    'Works in the campaign, classic and ZTDM, in 2D and 3D. QUIT TO MENU keeps your run too.',
    'One run is kept, on this device. Starting a new run replaces it, and a game update ends it.',
    'DEV MENU: the NEW tab can save your run and reload, to try it out.',
  ] },
  { v: 'V22', date: '2026-12-22', title: 'Safer saves, smoother updates', items: [
    'NO NAME? Your progress now stays on your own phone. Before, everyone without a name shared one online save.',
    'Type a name on the title screen to keep your progress online and use it on other devices.',
    'UPDATES: a new version is used only once all of it has arrived. No more mix of old and new on a weak signal.',
    'SMALLER DOWNLOAD: the 3D files are only fetched if you switch 3D on. After that, 3D works offline too.',
    'On a computer, the debug line at the bottom only shows with the dev menu on.',
    'DEV MENU: the NEW tab can show your version, where your save goes and what works offline.',
  ] },
  { v: 'V21', date: '2026-12-22', title: 'New faces', items: [
    '3D: EVERY CHARACTER IS NEW. Players, squad-mates, zombies and bosses have new models, with hats, glasses, jackets, jerseys and now and then purple camo.',
    'BANDANAS: humans wear theirs on the arm, zombies on the head. A stunned zombie takes it off until it is back in.',
    'JACK wants his RUM. When he shows up, a bottle is hidden on the map. Bring it to him: he drops a chest, you get 100 Brains, and he leaves.',
    'BOOMER marches with a skull staff and only booms when shot. He does not tag, but zombies swing half a lap around him and fly out fast. Look out!',
    'MOAB: one magazine of 500, no reload. When it is empty you get your old blaster back.',
    'PROTON PACK and MOAB only shoot when you do: on a phone, hold FIRE and they aim at the nearest zombie.',
    'SOCK NINJA throws only when you press SOCK.',
    'Frogs and gators in Florida, frogs in the mud, and sometimes a tornado drops a dog.',
    'ZTDM: no more players stuck at an invisible wall after one team is wiped out.',
    'Fixed: zombies in 3D that were nothing but a pair of boots.',
    'DEV MENU: all of this is on the NEW tab, with a line-up of the new models.',
  ] },
  { v: 'V20', date: '2026-12-22', title: 'Weather, and the sun comes up', items: [
    'WEATHER in the campaign. Stages 2 and 3: rain (more jams), wind (darts drift: watch the arrow), heat wave (20% less stamina, sweat everywhere), fog, snow, or nothing if you are lucky.',
    'Stage 4 gets serious. KANSAS: wind, and tornadoes every 45 seconds that pick up people and zombies. Nobody can be tagged on the ride, or for 3 seconds after it.',
    'FLORIDA: rain and lightning. Get out of the yellow ring! Humans are stunned for 3 seconds but stay human, zombies are out.',
    'NEW ENGLAND: Kansas, Florida or nothing. Wait a minute.',
    'DAY AND NIGHT: some maps are now played in daylight.',
    'Both can be switched off in SETTINGS. On an event code everyone gets the same weather.',
    'DEV MENU: every kind of weather, day, night, tornadoes and lightning on the NEW and SPAWN tabs.',
  ] },
  { v: 'V19', date: '2026-12-22', title: 'Club Z13 Survivors: not just for Christmas', items: [
    'NEW SETTINGS on the title screen: Christmas mode, 3D graphics, sound and the dev menu, all switchable without a new link.',
    'NORMAL MODE: turn Christmas off for grass, mud and a dart factory, EDM music, The Dean, and CampuZ Zecurity in a golf cart. Christmas comes back by itself every December.',
    'Terra-Scout: a little drone tank that follows you and shoots for a few seconds, then comes back later. Upgrade it to a battalion of three.',
    'New power-up, SCAVENGER: darts you walk near go straight into your magazine.',
    'SPICY PILLOW! Once in a while a flywheel blaster has a battery fire. Throw it far.',
    'ZTDM: Boomers show up now. Zombies and specials always know where the humans are, and lost squad-mates come back to the group.',
    'The OFD Meowser (with a Talon mag) and the Worker Seagull now look like the real blasters.',
    '3D: wood, leaf and brick textures, dodge balls and socks fly in an arc, and the music should start on every phone.',
    'Darts only glow where it is really dark.',
    'REPORT A BUG on the title screen and the pause menu: a picture, your comment, and no name.',
    'DEV MENU for everyone (in SETTINGS): try any stage, boss or blaster. Those runs are not scored.',
  ] },
  { v: 'V18', date: '2026-12-22', title: 'Real blasters, and a 3D version', items: [
    'The Jolt, Outlaw, Stryfe and FDL-3 are redrawn to match the real blasters, and the top-left icon shows the one you are holding.',
    'NEW 3D VERSION to try: open the game link with ?3d at the end. Every map, mission, boss and mode, with the same rules, scores and progress.',
    'Prefer the classic look? Nothing changed: the normal link is still the 2D game.',
    'ZTDM on a phone: the red and blue score is no longer hidden behind the sprint bar.',
    'The warehouse, garage and gym no longer have snow and bushes on the floor.',
  ] },
  { v: 'V17', date: '2026-12-22', title: 'Smoother nights, KrampuZ fixed', items: [
    'Big hordes run much smoother, and a short stutter no longer turns the whole game into slow motion.',
    'KrampuZ no longer freezes when you chase him. He always heads off the map, with an arrow and a minimap dot so you can hunt him down.',
    'Nobody gets left in his sack: he finishes the job if you turn, and a dart sweep sets his victim free.',
    'KrampuZ never takes the VIP or the squad-mate you are rescuing.',
    'Squad-mates walk around fences, benches and cars instead of getting stuck behind them.',
    'The view slides a little past the map edge, so nobody hides under the minimap or your thumbs.',
    'The conga line is one real line now: it snakes once around the whole map, bobbing to the beat.',
    'Hold the Line: cover is spread evenly around each zone and never walls you in.',
    'The projector leaderboard always shows a QR code to scan and play.',
  ] },
  { v: 'V16', date: '2026-12-18', title: 'Classic gets points', items: [
    'Classic is scored in points: 1 a second as a human, +2 a Brain, +150 for the mini boss, +500 for Zanta, +250 for surviving the night.',
    'Classic: one random mini boss at 5:00, then Zanta as the big bad.',
    'Rotating your phone no longer leaves odd borders.',
    'The tip under the name box is no longer hidden.',
  ] },
  { v: 'V15', date: '2026-12-18', title: 'Z13 EVENT seeds', items: [
    'Z13 EVENT codes (Z13- and 7 letters): same missions and bosses for everyone, no Workshop upgrades, and a set of characters you can all play - even ones you have not unlocked.',
    'Scan the QR code on the projector, or open the event link, and the code is filled in for you. Typos are caught.',
    'New Z13 EVENT leaderboard. Every board now shows each player once, with their best score.',
    'The stage boss now comes by 5:00 at the latest, even if the mission is not done (no more farming the stage).',
    'After a save from a tag you can walk through anything for 3 seconds - no more stun-lock.',
    'ZTDM: everyone pushes toward the middle at GO, and the last-stand tanks and boomer always know where you are.',
    'Name tip on the title screen, and a warning if a name already has someone\'s progress.',
    'Phone leaderboard layout fixed, and no stray darts at the start of a dart sweep.',
  ] },
  { v: 'V14', date: '2026-12-18', title: 'KrampuZ, Hold the Line zones, new blaster mods', items: [
    'EVENT SEEDS: Z13 Campaign now asks for a seed. Everyone on the same seed gets the same missions and bosses. Leave it empty for a random one - you can SAVE SEED at the end to replay or share it.',
    'Leaderboard: type a seed to see only its scores, or tap NEXT BEST SEED. The top score wears a crown.',
    'Krampus is now KRAMPUZ. Chase him down and hit him with a SOCK BOMB while he carries someone off: "ARG MY SACK!" Your squad-mate is free (not the first time - that one is a cutscene).',
    'Hold the Line is now 3 zones in a row, 45 seconds each, with cover around every zone.',
    'New level-up cards: SUPER BCAR (orange suppressor: tighter shots, more range), DOUBLE TAP (2-shot bursts, not on the Jolt) and EXTENDOS! (bigger mags).',
    'Escort: your squad loosely surrounds the VIP.',
    'ZTDM: nobody moves before GO, and your squad calls out its plan.',
    'Spent boomers wander off and stay gone for 30 seconds.',
    'Your name now shows under your player.',
    'Settings are gone from the normal game. Old custom settings show a red warning: those scores don\'t count.',
  ] },
  { v: 'V13', date: '2026-12-18', title: 'Music on its own, auto-aim big blasters', items: [
    'Music is now its own radio: every song on a shuffled loop, at a steady pace. The game no longer changes it, so it can\'t stutter or stop.',
    'The Proton Pack and MOAB aim themselves, like every other blaster.',
    'Leaderboard: CAMPAIGN tab, labelled with the current version.',
    '"Run" is now "Campaign" on the end screen and in tips.',
  ] },
  { v: 'V12', date: '2026-12-18', title: 'Z13 Campaign, steadier music, tougher tanks', items: [
    'PLAY RUN is now the Z13 CAMPAIGN. CLASSIC opens the map picker. Workshop is now UPGRADES.',
    'Music keeps a steady pace and no longer cuts out or stutters.',
    'Fresh leaderboard for every version. Characters must be unlocked again (they were all unlocked by mistake).',
    'Saved by an antidote or armor? 3 seconds of blinking invulnerability to get clear of the mob.',
    'Stunned zombies are left alone: nobody keeps shooting or crowding them.',
    'Tanks shout TANK! every second, show a 3-second stun timer, then lunge (no stunning mid-lunge).',
    'ZTDM: when one team is wiped out, a boomer joins after 30 s and two tanks 45 s after that.',
    'Boomers never plant right on an objective. Your squad\'s blasters upgrade with yours, up to the FDL-3.',
    'OFDeez Nuts lasts 6 s. Paula Zean: two big butter blasts close around DDW, a second apart. Sock bombs land among zombies right next to you.',
    'The SUPER DART SWEEEEEEP explains itself: it is your last chance to score.',
    'ADD TO HOME SCREEN button: put the game on your phone like an app.',
  ] },
  { v: 'V11', date: '2026-12-17', title: 'Clearer stages, play on as a zombie', items: [
    'Each stage opens with a briefing card. An objective bar with progress sits at the top, and your squad shouts tips.',
    'The boss comes once the objective is done AND 4 minutes have passed. Finish early and you hold out against waves.',
    'STAGE CLEAR card after each boss, with a run map: ZTDM > Park War > Mall Parking Lot > Candy Cane Forest.',
    'Tagged in a run? CONTINUE AS ZOMBIE (+100 a tag) or RAGE QUIT.',
    'Every run ends with the SUPER DART SWEEEEEEP: up to +15% score.',
    'Dart sweeps: blasters away, nobody fires, nobody stays stunned.',
    'Zombie respawn: you are OUT (grey) and can move at once. Hide out of sight to get BACK IN.',
    'ZTDM: rounds run until everyone turns or time is up; last human standing wins it. Team vests, rings and name tags. Darts on the floor glint.',
    'Rally, Paula Zean and OFDeez Nuts belong to Invictus, DDW and OFD only. New colours for all three.',
    'Invictus FORM VOLTRON: the squad snaps into a ring around him inside a five-colour aura.',
    'Character cards fit on phones. The phone mute switch now mutes the game.',
  ] },
  { v: 'V10', date: '2026-12-17', title: 'The Run, ZTDM, the shop', items: [
    'PLAY RUN: a ZTDM match, then 3 stages (Park War, Mall Parking Lot, Candy Cane Forest). Each stage has an objective and a hidden boss.',
    'Objectives: Supply Run, Rescue, Escort, Hold the Line, Extraction, Signal Fires. Fail one and it is ONE OF US.',
    'Dart Sweep after every stage: grab darts for Z Creds, then spend them in the shop (Antidote, Cloak, Decoy, Barricade and more). Use items with 1-5 or the slots bottom-left.',
    'ZTDM on its own: Red vs Blue, best of 3 / 5 / 7, five maps, OFD Meowser or Worker Seagull, a heavy new track.',
    'New characters: Invictus, DDW, OFD. Sock Ninja gets sock upgrades (Sockbreaker!).',
    'New bosses: Gingerbread Man, The Mod, The OZ, Mall Santa.',
    'KrampuZ and FINAL STAND cinematics. The Demon possesses once and leaves. Jack wants rum.',
    'New RUN leaderboard (score). Classic is still there.',
    'iPhone: sound now plays with the silent switch on.',
  ] },
  { v: 'V9', date: '2026-12-17', title: 'Turned squad-mates, offline play', items: [
    'Turned squad-mates keep their name and come after you.',
    'Socks are thrown with a button (SOCK on phones, Q on a keyboard).',
    'When you turn you can move right away; respawn out of sight or at the Zombie Base.',
    'Works offline after one visit; scores wait and send when signal is back.',
    'Anonymous run stats (stats.html).',
  ] },
  { v: 'V8', date: '2026-12-17', title: 'Specials you find, club infected', items: [
    'Smoother movement on phones.',
    'Specials are found as gold stars and level up.',
    'Thrown socks can be picked back up.',
    'The club\'s special infected join the horde.',
  ] },
  { v: 'V7', date: '2026-12-17', title: 'Bosses and hardcore darts', items: [
    'Standard zombies go down in one hit (shields still block from the front).',
    'Mid-run bosses with health bars: John Zena, The BFZ, KrampuZ.',
    'Hardcore: limited darts - pick spent ones back up, ammo boxes.',
    'The Club Z13 squad by name; bandanas on the arm; smarter, sneakier zombies.',
    'Shared leaderboard for event night.',
  ] },
  { v: 'V6.1', date: '2026-12-17', title: 'Playtest fixes', items: [
    'Redrawn Jolt, Outlaw and Stryfe with orange tips.',
    'A looser, more natural squad.',
    'First-time explainer cards for new zombies and specials.',
  ] },
  { v: 'V6', date: '2026-12-17', title: 'Stages, loot, real blasters, music', items: [
    'Five stages: Backyard, Frozen Lake, North Pole Workshop, Mall Parking Lot, Candy Cane Forest.',
    'Survivors loot: passives, gadgets, evolutions, chests, coins, conga lines.',
    'Pixel-art Nerf blasters: Jolt, Outlaw, Stryfe, FDL-3, Proton Pack, MOAB.',
    'Stamina and sprint; zombies that see, hear, search and lunge.',
    '12 carols arranged live, plus sound effects for everything.',
  ] },
  { v: 'V5', date: '2026-12-16', title: 'Brains, workshop, characters', items: [
    'Earn Brains, spend them in the Workshop, unlock characters with special moves.',
    'Hardcore and Upgrades leaderboards.',
    '16-bit sprites.',
  ] },
  { v: 'V4', date: '2026-12-16', title: 'Jams and the All of Us chant', items: [
    'Blasters jam, MOAB and Proton Pack are aimed by hand.',
    'Tanks with escorts, column rushes, the All of Us chant.',
  ] },
  { v: 'V3', date: '2026-12-16', title: 'Magazines and night', items: [
    'Magazines and reloads, the MOAB, bouncing darts, night lighting.',
  ] },
  { v: 'V2', date: '2026-12-16', title: 'The squad', items: [
    'A squad of human allies from the start; tagged humans turn into zombies.',
  ] },
  { v: 'V1', date: '2026-12-16', title: 'First build', items: [
    'Survive the Christmas horde: bandanas, special zombies, Zanta Klaws, music.',
  ] },
];

const Changelog = {
  // returning players see the popup once per new version; a brand-new player just gets it marked as seen
  shouldShow() {
    const d = Store.load(), v = CONFIG.version;
    if (d.lastVer === v) return false;
    const returning = !!(d.lastVer || (d.scores && d.scores.length) || d.seen || d.best);
    if (!returning) { this.markSeen(); return false; }
    return true;
  },
  markSeen() { const d = Store.load(); d.lastVer = CONFIG.version; Store.save(d); },
};

function wrapLines(ctx, str, maxW, size) {
  ctx.font = Math.round(size) + 'px system-ui, Arial, sans-serif';
  const out = []; let line = '';
  for (const w of str.split(' ')) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

// The WHAT'S NEW screen: this version on top, every older one below (scroll)
function drawNews(ctx) {
  backdrop(ctx);
  const s = UI.s, cx = UI.w / 2, colW = Math.min(600 * s, UI.w - 20), fs = 13 * s, lh = fs * 1.3;
  text(ctx, "WHAT'S NEW", cx, 34 * s, 32, CONFIG.theme.gold, 'center');
  text(ctx, (Theme.xmas ? 'HvZ: Christmas Survivors  ' : 'Club Z13 Survivors  ') + CONFIG.version, cx, 64 * s, 14, '#cfe6ff', 'center', false);
  const items = CHANGELOG.map((r, i) => {
    const lines = r.items.map((it) => wrapLines(ctx, it, colW - 46 * s, fs));
    const n = lines.reduce((a, l) => a + l.length, 0);
    return {
      h: (46 * s + n * lh + r.items.length * 4 * s) / s,
      draw(ctx, x, y) {
        text(ctx, r.v + (i === 0 ? '  (NEW)' : ''), x + 14 * s, y + 18 * s, 18, i === 0 ? CONFIG.theme.gold : '#ffd9a0', 'left');
        text(ctx, r.title + '  -  ' + r.date, x + colW - 14 * s, y + 18 * s, 12, '#9fc4e8', 'right', false);
        let ly = y + 40 * s;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        for (const ls of lines) {
          ctx.fillStyle = i === 0 ? '#7bdc7b' : '#8aa'; ctx.fillRect(x + 18 * s, ly - 2 * s, 5 * s, 5 * s);
          ctx.font = Math.round(fs) + 'px system-ui, Arial, sans-serif'; ctx.fillStyle = i === 0 ? '#fff' : '#d6e4f0';
          for (const l of ls) { ctx.fillText(l, x + 32 * s, ly); ly += lh; }
          ly += 4 * s;
        }
      },
    };
  });
  metaList(ctx, items, 86 * s);
  button(ctx, 'newsok', 'GOT IT', cx, UI.h - 34 * s, 180, 44, CONFIG.theme.green);
}

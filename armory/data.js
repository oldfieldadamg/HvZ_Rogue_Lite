'use strict';
// The armory: every blaster, part, class and challenge, and the maths that turns a loadout into numbers.
// Real speeds, rates of fire, magazines and "what fits where" were read on outofdarts.com (product pages and compatibility guides) on
// 2026-12-29. chrono: 1 = that speed was measured by Out of Darts, 0 = our own guess. Everything called `silly` is our own idea.
// This file is plain data: no page, no three.js. guns.js draws the models, page.js is the screen, campaign.js puts it into the missions.
const ARMORY = (() => {
  // ------------------------------------------------------------ blasters ----
  // rof = darts a second at best, spread = degrees (half cone), reload / rev / primeSec = seconds, fps = feet a second, walk = how fast you walk with it
  // game = the same thing on the campus map: cooldown (s), range and speed (px), jitter (radians)
  const RAIL = ['iron', 'dot', 'scope', 'tube', 'duck'], TAPE = ['tube', 'duck'], TALON = ['t10', 't15', 'claw', 'c18', 'koda'], UNDER = ['vert', 'angled', 'stub', 'chicken'], CHARMS = ['googly', 'bell', 'bandana', 'spork'], SKINS = ['orange', 'beige', 'clear', 'club', 'gold', 'soup'], NOSE = ['horn', 'cone'];
  const B = [
    { id: 'jolt', name: 'Jolt', maker: 'Nerf', year: 'Pocket classic', line: 'One dart. One dream. Then ten seconds of apologising.', kind: 'springer', prime: 'pull', modes: ['semi'], mag: 1, reload: 1.0, rof: 1.6, rev: 0, fps: 70, spread: 2.6, kick: 0.15, ammo: 'dart', count: 1, color: '#ff8a14', len: 19, walk: 1.06, jam: 0.015, game: { cooldown: 0.6, range: 380, speed: 540, jitter: 0 },
      fits: { muzzle: NOSE, sight: TAPE } },
    { id: 'hamster', name: 'Hamster', maker: 'Shanye + Phantom Tech', line: 'Smaller than your phone, angrier than your roommate. It has a ring on the end. Do not propose.', kind: 'springer', prime: 'pull', modes: ['semi'], mag: 1, reload: 0.85, rof: 1.5, rev: 0, fps: 120, chrono: 1, spread: 2.0, kick: 0.25, ammo: 'half', count: 1, color: '#7a5fd0', len: 14, walk: 1.08, jam: 0.01, game: { cooldown: 0.62, range: 410, speed: 600, jitter: 0.01 },
      fits: { muzzle: ['horn'], sight: ['duck'] } },
    { id: 'outlaw', name: 'Max Outlaw', maker: 'Dart Zone', line: 'Five darts and a hammer. This campus was big enough for both of you until now.', kind: 'springer', prime: 'hammer', modes: ['semi'], mag: 5, reload: 1.0, rof: 2.6, rev: 0, fps: 130, spread: 1.8, kick: 0.3, ammo: 'half', count: 1, color: '#cf1538', len: 31, walk: 1.02, jam: 0.02, game: { cooldown: 0.38, range: 420, speed: 560, jitter: 0.02 },
      fits: { muzzle: NOSE, sight: TAPE, tune: ['soft'] } },
    { id: 'blazer', name: 'Retro-Shot Blazer', maker: 'Dart Zone', line: 'Six suction darts and an engraved cowboy finish. Spinning it on your finger is a skill. Dropping it is a hobby.', kind: 'springer', prime: 'hammer', modes: ['semi'], mag: 6, reload: 1.3, rof: 2.9, rev: 0, fps: 65, chrono: 1, spread: 2.8, kick: 0.2, ammo: 'dart', count: 1, color: '#f28a1c', len: 33, walk: 1.03, jam: 0.012, game: { cooldown: 0.34, range: 360, speed: 530, jitter: 0.035 },
      fits: { muzzle: NOSE, sight: TAPE } },
    { id: 'stryfe', name: 'Stryfe', maker: 'Nerf', line: 'Everybody owns one. Everybody has opened one. Not everybody has closed one.', kind: 'flywheel', prime: null, modes: ['semi'], mag: 12, reload: 1.5, rof: 4, rev: 0.75, fps: 61, chrono: 1, spread: 2.4, kick: 0.1, ammo: 'dart', count: 1, color: '#1f63e6', len: 52, walk: 1.0, jam: 0.012, game: { cooldown: 0.25, range: 450, speed: 580, jitter: 0.05 },
      fits: { muzzle: NOSE, sight: RAIL, grip: UNDER, stock: ['light', 'noodle'], mag: ['f22'], tune: ['kit', 'fauto'] }, adapter: { sight: 'Comes with a rail adapter: Nerf rails and Picatinny rails do not speak.', grip: 'Comes with a rail adapter, printed at 2 in the morning.' } },
    { id: 'nightingale', name: 'Nightingale 2.0', maker: 'Worker', line: 'The magazine lives in the grip. So does your whole personality.', kind: 'flywheel', prime: null, modes: ['auto', 'semi'], mag: 15, reload: 1.35, rof: 11, rev: 0.3, fps: 127, chrono: 1, spread: 2.9, kick: 0.15, ammo: 'half', count: 1, color: '#f58a3c', len: 29, walk: 1.01, jam: 0.012, game: { cooldown: 0.17, range: 385, speed: 590, jitter: 0.1 },
      fits: { muzzle: NOSE, sight: RAIL, tune: ['s2', 's4'] } },
    { id: 'diana', name: 'Diana', maker: 'Hare Tech', line: 'Brushless, burst, see-through. You can watch it think.', kind: 'flywheel', prime: null, modes: ['burst', 'semi', 'auto'], mag: 11, reload: 1.2, rof: 16, rev: 0.16, fps: 140, chrono: 1, spread: 2.3, kick: 0.12, ammo: 'half', count: 1, color: '#a9e02a', len: 21, walk: 1.03, jam: 0.008, game: { cooldown: 0.2, range: 400, speed: 610, jitter: 0.06 },
      fits: { muzzle: NOSE, sight: TAPE, mag: ['h16'] } },
    { id: 'meowser', name: 'OFD Meowser', maker: 'OFD, Detroit', line: 'GO MEOW, it says on the side. So it does.', kind: 'flywheel', prime: null, modes: ['auto', 'semi'], mag: 22, reload: 2.2, rof: 6, rev: 0.35, fps: 110, spread: 3.4, kick: 0.2, ammo: 'half', count: 1, color: '#12a9cc', len: 30, walk: 1.0, jam: 0.008, game: { cooldown: 0.17, range: 330, speed: 560, jitter: 0.13 },
      fits: { muzzle: NOSE, sight: TAPE, mag: ['t10', 't15', 'koda'] } },
    { id: 'repeater', name: 'Nitroshot+ Repeater', maker: 'Dart Zone Max', line: 'Lever action. Loads from the side, like a gentleman, while a zombie waits politely.', kind: 'springer', prime: 'lever', modes: ['semi'], mag: 12, reload: 2.6, rof: 2.2, rev: 0, fps: 166, chrono: 1, spread: 1.3, kick: 0.35, ammo: 'half', count: 1, color: '#4cb8e6', len: 82, walk: 0.99, jam: 0.006, game: { cooldown: 0.42, range: 500, speed: 640, jitter: 0.02 },
      fits: { muzzle: ['bcar'].concat(NOSE), sight: RAIL, stock: ['cheeks', 'maresleg'], tune: ['soft', 'hot'] } },
    { id: 'nexusx', name: 'Nexus Pro X', maker: 'Adventure Force', line: 'Fifty dollars and it outshoots your car payment. Slam fire included. Restraint not included.', kind: 'springer', prime: 'pump', modes: ['semi', 'slam'], mag: 12, reload: 1.6, rof: 3, rev: 0, fps: 190, chrono: 1, spread: 1.5, kick: 0.4, ammo: 'half', count: 1, color: '#4a2f9e', len: 74, walk: 0.97, jam: 0.008, game: { cooldown: 0.33, range: 490, speed: 650, jitter: 0.03 },
      fits: { muzzle: ['bcar', 'pcar', 'long'].concat(NOSE), sight: RAIL, grip: UNDER, stock: ['aframe', 'premium', 'noodle'], mag: ['t10', 't15', 'claw', 'c18', 'koda'], tune: ['soft', 'hot'] }, adapter: { muzzle: 'The long barrel needs a printed collet. We printed four. One fits.' } },
    { id: 'seagull', name: 'Seagull', maker: 'Worker', line: 'The best seller. It will also steal your fries.', kind: 'springer', prime: 'pump', modes: ['semi'], mag: 15, reload: 1.9, rof: 2.4, rev: 0, fps: 152, chrono: 1, spread: 1.2, kick: 0.35, ammo: 'half', count: 1, color: '#b7a3f2', len: 64, walk: 0.98, jam: 0.006, game: { cooldown: 0.42, range: 540, speed: 660, jitter: 0.015 },
      fits: { muzzle: ['bcar', 'pcar', 'long'].concat(NOSE), sight: RAIL, grip: UNDER, stock: ['aframe', 'premium', 'noodle'], mag: ['t10', 't15', 'koda'], tune: ['soft', 'hot'] } },
    { id: 'harrier', name: 'Harrier', maker: 'Worker', line: 'A Seagull that went to the gym and will tell you about it.', kind: 'springer', prime: 'pump', modes: ['semi'], mag: 5, reload: 1.5, rof: 2.2, rev: 0, fps: 183, chrono: 1, spread: 0.95, kick: 0.5, ammo: 'half', count: 1, color: '#eceff2', len: 80, walk: 0.95, jam: 0.005, game: { cooldown: 0.44, range: 570, speed: 690, jitter: 0.01 },
      fits: { muzzle: ['bcar', 'pcar', 'long', 'shroud'].concat(NOSE), sight: RAIL, grip: UNDER, stock: ['aframe', 'premium', 'noodle'], mag: ['t10', 't15', 'claw', 'c18', 'koda'], tune: ['soft', 'hot'] } },
    { id: 'kunlun', name: 'Kunlun', maker: 'Worker', line: 'Bolt action. Over a metre long. You will not fit through the dining hall door.', kind: 'springer', prime: 'bolt', modes: ['semi'], mag: 6, reload: 1.9, rof: 1.1, rev: 0, fps: 201, chrono: 1, spread: 0.5, kick: 0.6, ammo: 'half', count: 1, color: '#dfe5ea', len: 103, walk: 0.9, jam: 0.004, game: { cooldown: 0.8, range: 680, speed: 760, jitter: 0, pierce: 1 },
      fits: { muzzle: ['bcar', 'shroud'].concat(NOSE), sight: RAIL, grip: ['bipod'], mag: ['t10', 't15', 'koda'], tune: ['hot'] } },
    { id: 'breacher', name: 'Breacher', maker: 'Sillybutts', line: 'Pump, bang, and the shell flies out. You will pick up every shell. Forever.', kind: 'springer', prime: 'pump', modes: ['semi'], mag: 5, reload: 2.4, rof: 1.5, rev: 0, fps: 102, chrono: 1, spread: 5, kick: 0.7, ammo: 'half', count: 3, color: '#8fd12a', len: 78, walk: 0.95, jam: 0.01, game: { cooldown: 0.62, range: 330, speed: 560, jitter: 0.04, spread: 0.16 },
      fits: { muzzle: NOSE, sight: RAIL, mag: ['slug'], tune: ['soft'] } },
    { id: 'vesper', name: 'Vesper', maker: 'Hare Tech', line: 'It has a heat sink. For foam. In December.', kind: 'flywheel', prime: null, modes: ['auto', 'burst', 'semi'], mag: 16, reload: 1.6, rof: 15, rev: 0.2, fps: 176, chrono: 1, spread: 2.1, kick: 0.25, ammo: 'half', count: 1, color: '#d8e82a', len: 62, walk: 0.95, jam: 0.007, game: { cooldown: 0.17, range: 455, speed: 640, jitter: 0.06 },
      fits: { muzzle: ['bcar'].concat(NOSE), sight: RAIL, grip: UNDER, mag: ['h10'], tune: ['low'] } },
    { id: 'fdl3', name: 'FDL-3', maker: 'Project FDL', line: 'Somebody printed this. It took four days, and it is still faster than the shuttle bus.', kind: 'flywheel', prime: null, modes: ['auto', 'burst', 'semi'], mag: 22, reload: 2.0, rof: 13, rev: 0.25, fps: 150, spread: 2.2, kick: 0.25, ammo: 'half', count: 1, color: '#ff7a1c', len: 58, walk: 0.92, jam: 0.006, game: { cooldown: 0.16, range: 480, speed: 620, jitter: 0.06, pierce: 1 },
      fits: { muzzle: NOSE, sight: RAIL, grip: UNDER, mag: ['t15', 'c18', 'koda'] } },
    { id: 'proton', name: 'Proton Pack', maker: 'Basement physics', line: 'Five hundred yellow balls on your back. Do not cross the streams. Do not bend over.', kind: 'special', prime: null, modes: ['auto'], mag: 500, reload: 5.5, rof: 10, rev: 0.6, fps: 100, spread: 5, kick: 0.4, ammo: 'ball', count: 2, color: '#ffe600', len: 60, walk: 0.85, jam: 0.0008, loud: true, rangeOnly: true, game: { cooldown: 0.1, range: 560, speed: 660, jitter: 0.05, spread: 0.1, pierce: 3 },
      fits: { muzzle: ['horn'], sight: ['duck'] } },
    { id: 'moab', name: 'MOAB', maker: 'Nobody will admit it', line: 'The Mother Of All Blasters. One magazine. Fifty darts a second. Ten seconds of joy, two hours of sweeping.', kind: 'special', prime: null, modes: ['auto'], mag: 500, reload: 8, rof: 50, rev: 1.1, fps: 130, spread: 6, kick: 0.8, ammo: 'dart', count: 1, color: '#d62828', len: 95, walk: 0.8, jam: 0.0003, loud: true, rangeOnly: true, game: { cooldown: 0.02, range: 520, speed: 700, jitter: 0.12, pierce: 1 },
      fits: { muzzle: NOSE, sight: ['duck'] } },
  ];

  // --------------------------------------------------------------- parts ----
  // e: spread, range, fps, rof, reload, rev, walk, sprint, kick, jam multiply; mag and count replace; zoom, laser, light, quiet pass through
  const SLOTS = [['muzzle', 'Muzzle'], ['sight', 'Sight'], ['grip', 'Under the front'], ['stock', 'Stock'], ['mag', 'Ammo'], ['tune', 'Insides'], ['charm', 'Nonsense'], ['skin', 'Paint']].map(([id, name]) => ({ id, name }));
  const P = [
    { id: 'bcar', slot: 'muzzle', name: 'Metal BCAR', text: 'Tiny bearings spin the dart. Much straighter, a little slower.', e: { spread: 0.6, range: 1.08, fps: 0.95 } },
    { id: 'pcar', slot: 'muzzle', name: 'Worker PCAR', text: 'A plastic tube with grooves. Straighter, weighs 15 grams.', e: { spread: 0.78 } },
    { id: 'long', slot: 'muzzle', name: '450 mm barrel', text: 'More barrel, more speed, more things to bump into.', e: { fps: 1.1, range: 1.12, walk: 0.97 } },
    { id: 'shroud', slot: 'muzzle', name: 'Decorative sniper shroud', text: 'Does nothing. Looks like it does everything. It says so on the box.', e: { quiet: true, walk: 0.99 } },
    { id: 'horn', slot: 'muzzle', name: 'Party horn', silly: 1, text: 'Every shot is somebody\'s birthday.', e: { spread: 1.1, loud: true } },
    { id: 'cone', slot: 'muzzle', name: 'Traffic cone', silly: 1, text: 'Borrowed from Facilities. Facilities is a zombie, so it is fine.', e: { spread: 0.9, walk: 0.96, loud: true } },
    { id: 'iron', slot: 'sight', name: 'Iron sights', text: 'Two bumps. Line up the bumps.', e: { spread: 0.94 } },
    { id: 'dot', slot: 'sight', name: 'Micro red dot', text: 'The dot is where the dart goes. In theory.', e: { spread: 0.86, zoom: 1.25, sprint: 0.97 } },
    { id: 'scope', slot: 'sight', name: 'Faux scope', text: 'Came in the box. There is glass in it, and hope.', e: { spread: 0.8, range: 1.1, zoom: 2.5, walk: 0.97 } },
    { id: 'tube', slot: 'sight', name: 'Paper towel tube', silly: 1, text: 'Zooms in by hiding everything else. Taped on.', e: { spread: 0.92, zoom: 1.5 } },
    { id: 'duck', slot: 'sight', name: 'Rubber duck', silly: 1, text: 'Aim with the beak. Squeaks when you miss.', e: { squeak: true, spread: 1.02 } },
    { id: 'vert', slot: 'grip', name: 'Vertical foregrip', text: 'Something to hold. Steadier when you keep firing.', e: { kick: 0.7, spread: 0.94, walk: 0.99 } },
    { id: 'angled', slot: 'grip', name: 'Angled foregrip', text: 'Like the vertical one, but it leans. Quicker to reload with.', e: { kick: 0.82, reload: 0.94 } },
    { id: 'stub', slot: 'grip', name: 'Stubby foregrip', text: 'Small grip, big confidence.', e: { kick: 0.85, sprint: 1.03 } },
    { id: 'bipod', slot: 'grip', name: 'Kunlun bipod', text: 'Two little legs. More legs than Greg has this weekend.', e: { kick: 0.4, spread: 0.7, walk: 0.95 } },
    { id: 'chicken', slot: 'grip', name: 'Rubber chicken', silly: 1, text: 'Ergonomic. Emotional support. Screams.', e: { kick: 0.9, squeak: true } },
    { id: 'aframe', slot: 'stock', name: 'A-frame stock', text: 'Light, simple, digs into your shoulder.', e: { kick: 0.8, spread: 0.95 } },
    { id: 'premium', slot: 'stock', name: 'Premium stock', text: 'Soft pad, six positions, all of them fine.', e: { kick: 0.65, spread: 0.9, walk: 0.98 } },
    { id: 'light', slot: 'stock', name: 'Lightweight stock', text: 'Clips on the back. Wobbles with enthusiasm.', e: { kick: 0.85, spread: 0.94 } },
    { id: 'cheeks', slot: 'stock', name: 'Dart storage stock', text: 'Keeps spare darts next to your face. Quicker to reload.', e: { reload: 0.82, walk: 0.98 } },
    { id: 'maresleg', slot: 'stock', name: 'No stock at all', text: 'Fire from the hip like an action hero. Miss like one too.', e: { spread: 1.35, walk: 1.06, reload: 0.95, off: true } },
    { id: 'noodle', slot: 'stock', name: 'Pool noodle stock', silly: 1, text: 'Confiscated from a zombie. Very comfortable.', e: { kick: 0.5, walk: 0.99, spread: 1.04 } },
    { id: 't10', slot: 'mag', name: '10-round Talon', text: 'Short and quick to swap.', e: { mag: 10, reload: 0.82 } },
    { id: 't15', slot: 'mag', name: '15-round Talon', text: 'The normal one. Everyone has nine and can find two.', e: { mag: 15 } },
    { id: 'claw', slot: 'mag', name: 'Dragon Claw', text: 'Fifteen darts, but curved, so it is cooler.', e: { mag: 15 } },
    { id: 'c18', slot: 'mag', name: '18-round curved Talon', text: 'Three more darts and a jaunty bend.', e: { mag: 18, reload: 1.08 } },
    { id: 'koda', slot: 'mag', name: '23-round Koda', text: 'The biggest straight mag there is. Slower to swap, drags on the stairs.', e: { mag: 23, reload: 1.2, walk: 0.98 } },
    { id: 'f22', slot: 'mag', name: '22-round full-length', text: 'As long as the blaster. Watch your knees.', e: { mag: 22, reload: 1.15, walk: 0.98 } },
    { id: 'h10', slot: 'mag', name: '10-round Hare mag', text: 'Slim, angled, gone in under a second.', e: { mag: 10, reload: 0.75 } },
    { id: 'h16', slot: 'mag', name: '16-round Hare mag', text: 'The Vesper\'s mag also fits the Diana. It sticks out. Own it.', e: { mag: 16, reload: 1.1, walk: 0.99 } },
    { id: 'slug', slot: 'mag', name: 'Single-dart shells', text: 'One dart, no cloud. Reaches much further.', e: { count: 1, spread: 0.25, range: 1.4, fps: 1.15 } },
    { id: 'soft', slot: 'tune', name: 'Lighter spring', text: 'Quick to prime, kind to foreheads. Shorter range.', e: { rof: 1.2, fps: 0.82, range: 0.88, kick: 0.8, prime: 0.8 } },
    { id: 'hot', slot: 'tune', name: 'Heavier spring', text: 'Faster and further. Priming it counts as leg day.', e: { rof: 0.82, fps: 1.14, range: 1.12, kick: 1.25, prime: 1.25 } },
    { id: 'kit', slot: 'tune', name: 'Ultimate mod kit', text: 'New motors, new wheels, one screw left over.', e: { fps: 1.9, range: 1.1, rev: 0.45, jam: 1.4, kick: 1.3 } },
    { id: 'fauto', slot: 'tune', name: 'Full-auto kit', text: 'Hold the trigger. Regret it at 12 darts.', e: { rof: 2, spread: 1.4, jam: 1.6, auto: true } },
    { id: 's2', slot: 'tune', name: '2S battery', text: 'Calm. Straighter. Your roommate can sleep.', e: { rof: 0.6, fps: 0.87, spread: 0.75, rev: 1.3, quiet: true } },
    { id: 's4', slot: 'tune', name: '4S battery (not recommended)', text: 'The page says not recommended. In bold. You read that as a dare.', e: { rof: 1.36, fps: 1.06, spread: 1.25, jam: 3, rev: 0.7, loud: true } },
    { id: 'low', slot: 'tune', name: 'Library preset', text: '48 feet a second. The dart arrives with a note of apology.', e: { fps: 0.45, range: 0.72, spread: 0.7, reload: 0.9, walk: 1.04, quiet: true } },
    { id: 'googly', slot: 'charm', name: 'Googly eyes', silly: 1, text: 'It sees everything. It understands nothing.', e: {} },
    { id: 'bell', slot: 'charm', name: 'Bike bell', silly: 1, text: 'On your left!', e: { ding: true } },
    { id: 'bandana', slot: 'charm', name: 'Lucky bandana', silly: 1, text: 'Orange. Smells like the last person who believed in it.', e: {} },
    { id: 'spork', slot: 'charm', name: 'Bayonet spork', silly: 1, text: 'For soup. Legally, only for soup.', e: {} },
    { id: 'orange', slot: 'skin', name: 'Safety orange', text: 'Campus security loves this one.', c: ['#ff7a1c', '#e85c0a', '#2a2d33'], e: {} },
    { id: 'beige', slot: 'skin', name: 'Dining Hall Beige', text: 'The colour of every Tuesday.', c: ['#cdb892', '#a8946f', '#6b5b45'], e: {} },
    { id: 'clear', slot: 'skin', name: 'Clear edition', text: 'See all the parts you did not grease.', c: ['#bfe6ff', '#8fcdf2', '#d0d8e0'], clear: 1, e: {} },
    { id: 'club', slot: 'skin', name: 'Club Z13', text: 'Black, red, and about two seconds faster in your head.', c: ['#1c1e24', '#c8102e', '#3a3e48'], e: {} },
    { id: 'gold', slot: 'skin', name: 'Participation gold', text: 'Everybody gets one. Not everybody deserves one.', c: ['#e8b93a', '#c08a1e', '#4a3a1c'], metal: 1, e: {} },
    { id: 'soup', slot: 'skin', name: 'Chef\'s Surprise', text: 'It was white when we bought it.', c: ['#a63a1c', '#d98a2b', '#4a2a16'], e: {} },
  ];

  // ------------------------------------------------------------- classes ----
  // m: speed, stamina, sprint, reload, mag, range multiply. No specials: only a little more of this for a little less of that
  const C = [
    { id: 'regular', name: 'Regular', line: 'Shows up. Brings snacks. Survives by accident.', good: 'No weak spots', bad: 'No strong ones either', m: {} },
    { id: 'runner', name: 'Runner', line: 'Has never finished a sentence or a lap.', good: '25% more sprint', bad: 'Reloads 20% slower', m: { stamina: 1.25, reload: 1.2 } },
    { id: 'mule', name: 'Pack Mule', line: 'Carries darts for everyone. Will mention it.', good: '50% bigger magazines', bad: 'Walks 8% slower', m: { mag: 1.5, speed: 0.92 } },
    { id: 'marksman', name: 'Marksman', line: 'Says "wind" a lot. Indoors.', good: '20% more range', bad: '20% less sprint', m: { range: 1.2, stamina: 0.8 } },
  ];

  // ------------------------------------------------------------- unlocks ----
  // everything is a counter and a number to reach, so progress is always a percentage. No entry = yours from the start.
  const U = {
    stryfe: ['missions', 1, 'Finish a mission'], blazer: ['streak', 6, 'Hit 6 targets in a row at the range'], nightingale: ['stars', 5, 'Earn 5 stars'], nexusx: ['won2', 1, 'Get the professor to the lab'], seagull: ['clean2', 1, 'Win the escort without being tagged'], diana: ['won3', 1, 'Light it up on Saturday night'],
    meowser: ['bestTags', 3, 'Tag 3 people in one mission'], repeater: ['sharp', 1, 'Hit 80% at the range (20 shots or more)'], harrier: ['three', 1, 'Get all 3 stars in one mission'], breacher: ['won4', 1, 'Win the rescue'], vesper: ['weekStars', 10, 'Earn 10 stars in one weekend'], kunlun: ['oneDart', 1, 'Win a mission with a one-dart blaster'], fdl3: ['weekends', 1, 'Play a whole weekend'],
    proton: ['hits', 150, 'Hit 150 targets at the range'], moab: ['won5', 1, 'Win the last stand'],
    bcar: ['hits', 60, 'Hit 60 targets at the range'], pcar: ['hits', 20, 'Hit 20 targets at the range'], long: ['stars', 8, 'Earn 8 stars'], shroud: ['streak', 15, 'Hit 15 targets in a row'], horn: ['missions', 2, 'Finish 2 missions'], cone: ['won1', 1, 'Bring the snacks home'],
    dot: ['stars', 3, 'Earn 3 stars'], scope: ['streak', 10, 'Hit 10 targets in a row'], duck: ['rounds', 5, 'Play 5 rounds at the range'],
    angled: ['stars', 4, 'Earn 4 stars'], stub: ['missions', 3, 'Finish 3 missions'], bipod: ['hits', 100, 'Hit 100 targets at the range'], chicken: ['turned', 1, 'Get turned into a zombie'],
    premium: ['wins', 3, 'Win 3 missions'], cheeks: ['rounds', 3, 'Play 3 rounds at the range'], maresleg: ['wins', 2, 'Win 2 missions'], noodle: ['tags', 5, 'Tag 5 people as a zombie'],
    c18: ['wins', 2, 'Win 2 missions'], koda: ['wins', 4, 'Win 4 missions'], f22: ['missions', 2, 'Finish 2 missions'], h16: ['stars', 9, 'Earn 9 stars'], slug: ['stars', 11, 'Earn 11 stars'], hot: ['stars', 6, 'Earn 6 stars'], kit: ['wins', 1, 'Win a mission'], fauto: ['wins', 3, 'Win 3 missions'], s4: ['hard', 1, 'Win a mission on Hard'], low: ['missions', 6, 'Finish 6 missions'],
    bell: ['missions', 3, 'Finish 3 missions'], bandana: ['tags', 1, 'Tag somebody'], spork: ['won2', 1, 'Get the professor to the lab'],
    beige: ['missions', 4, 'Finish 4 missions'], clear: ['hits', 80, 'Hit 80 targets at the range'], club: ['stars', 13, 'Earn 13 stars'], gold: ['fullStars', 1, 'Earn 15 of 15 stars in one weekend'], soup: ['won1', 1, 'Bring the snacks home'],
  };

  // --------------------------------------------------------------- maths ----
  const get = (id) => B.find((b) => b.id === id) || B[0], part = (id) => P.find((p) => p.id === id) || null, cls = (id) => C.find((c) => c.id === id) || C[0];
  // what goes on: every blaster takes the nonsense and the paint, the rest is in its `fits`
  const options = (id, slot) => (slot === 'charm' ? CHARMS : slot === 'skin' ? SKINS : get(id).fits[slot] || []);
  const fits = (id, partId) => { const p = part(partId); return !!p && options(id, p.slot).includes(partId); };
  const clean = (id, att) => { const o = {}; for (const s of SLOTS) { const v = att && att[s.id]; if (v && part(v) && part(v).slot === s.id && fits(id, v)) o[s.id] = v; } return o; };
  const PRIME = { pull: 0.45, hammer: 0.2, pump: 0.3, lever: 0.32, bolt: 0.6 };
  function stats(id, att) {
    const b = get(id), a = clean(id, att), s = Object.assign({}, b, { game: Object.assign({}, b.game), zoom: 1, laser: false, light: false, quiet: false, loud: !!b.loud, sprint: 1, primeSec: b.prime ? PRIME[b.prime] : 0, attachments: a }); delete s.fits; delete s.adapter;
    for (const k in a) {
      const e = part(a[k]).e;
      for (const m of ['spread', 'fps', 'rof', 'reload', 'rev', 'walk', 'sprint', 'kick', 'jam']) if (e[m]) s[m] *= e[m];
      if (e.prime) s.primeSec *= e.prime; if (e.mag) s.mag = e.mag; if (e.count) { s.count = e.count; s.game.spread = 0; } if (e.zoom) s.zoom = Math.max(s.zoom, e.zoom);
      if (e.range) s.game.range *= e.range; if (e.rof) s.game.cooldown /= Math.min(e.rof, 1.6); if (e.fps) s.game.speed *= 1 + (e.fps - 1) * 0.35; if (e.spread) s.game.jitter = Math.max(s.game.jitter, 0.004) * e.spread;
      for (const f of ['laser', 'light', 'quiet', 'squeak', 'ding']) if (e[f]) s[f] = true; if (e.loud) s.loud = true; if (e.auto && !s.modes.includes('auto')) s.modes = ['auto'].concat(s.modes);
    }
    if (s.loud) s.quiet = false; s.kick = Math.min(1, s.kick); s.cooldown = 1 / s.rof; s.revSec = s.rev; s.auto = s.modes[0] === 'auto'; s.range = Math.round(s.game.range / 14); for (const k of ['fps', 'rof', 'spread', 'reload', 'rev', 'walk', 'sprint', 'kick', 'primeSec']) s[k] = +s[k].toFixed(3);
    s.game.range = Math.round(s.game.range); s.game.speed = Math.round(s.game.speed); s.fps = Math.round(s.fps); return s;
  }
  // the bars on the screen, 0..1
  const bars = (s) => [['Accuracy', 1 - Math.min(1, Math.max(0, (s.spread - 0.3) / 5))], ['Speed', Math.min(1, s.fps / 230)], ['Rate of fire', Math.min(1, Math.log2(1 + s.rof) / 4.3)], ['Reach', Math.min(1, (s.game.range - 220) / 560)], ['Magazine', Math.min(1, Math.sqrt(s.mag / 24))], ['Easy to carry', Math.min(1, Math.max(0.05, (s.walk - 0.78) / 0.32))]];
  return { version: 1, blasters: B, parts: P, slots: SLOTS, classes: C, unlocks: U, get, part, cls, options, fits, clean, stats, bars, why: (id, slot) => (get(id).adapter || {})[slot] || '' };
})();
if (typeof module !== 'undefined') module.exports = ARMORY;

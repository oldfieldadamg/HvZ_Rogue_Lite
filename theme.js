'use strict';
// =====================================================================================================
// THEME (V19): one game, two looks. The code and config.js hold the CHRISTMAS version; everything below is what
// changes when Christmas is OFF ("Club Z13 Survivors"). Theme.set(false) lays these values over CONFIG and the stage
// table and remembers the originals, Theme.set(true) puts them back. The rules of the game are the same in both,
// except: no Snowball Flinger / Gingerbread Man / Mall Santa, and the Terra-Scout follows you (the nutcracker stands still).
// Drawing code asks Theme.xmas. Loaded right after config.js.
// =====================================================================================================
const Theme = {
  xmas: true,

  // Laid over CONFIG. Lists of things (evolutions, characters) are matched by id / weapon.
  CONFIG: {
    title: 'Club Z13 Survivors',
    words: {
      coins: 'loose change', coinTitle: 'Loose Change', cane: 'Foam Sword',
      cocoa: 'ENERGY DRINK! Full stamina', magnet: 'Dart Vacuum!', freeze: 'ADMIN FREEZE! Nobody move!', miracle: 'HAIL MARY!',
      sentry: 'Terra-Scout deployed!', star: 'A gold star crate appeared', zantaIn: 'THE DEAN IS HERE! Take him down.',
      krampus: 'CAMPUZ ZECURITY', krampusName: 'CampuZ Zecurity', krDrop: 'HEY! GET BACK IN THE CART!', krIn: ' is going for a ride!', krChase: 'cart',
    },
    vs: {
      passives: {
        cocoa: { name: 'Energy Drink' }, mittens: { name: 'Grip Gloves' }, boots: { name: 'Running Shoes' }, sweater: { name: 'Lucky Bandana' },
        tinsel: { name: 'Foam Fork' }, globe: { name: 'Player Handbook' }, star: { name: 'FPS Upgrade' }, hands: { name: 'Quick Mags' },
      },
      weapons: {
        snowball: { off: true },
        aura: { name: 'Unwashed Hoodie', desc: 'So ripe that nearby zombies recoil.', up: 'Riper: bigger and stronger.' },
        sentry: { name: 'Terra-Scout', desc: 'A little drone tank rolls along with you, firing darts for a few seconds.', up: 'Stays longer, comes back sooner.', follow: true },
      },
      evolutions: {
        sock: { name: 'Laundry Day' }, cane: { name: 'Foam Blender', desc: 'Four swords, spinning twice as fast.' }, aura: { name: 'Con Funk', desc: 'A massive cloud that stuns everything it touches.' },
        sentry: { name: 'Terra-Scout Battalion', desc: 'Three Terra-Scouts roll out at once and fire faster.' },
      },
    },
    upgrades: { cane: { title: 'Foam Sword', desc: 'Two foam swords spin around you' } },
    meta: { characters: { engineer: { special: { name: 'Cardboard Fort', desc: 'Drop a wall of cardboard boxes that blocks zombies and darts.' } } } },
    bosses: { schedule: [{ at: 300, pool: ['zena', 'bfz', 'mod', 'oz'] }] },
    zanta: { name: 'The Dean', sayEvery: [4, 7],
      taunt: ["YOU'RE EXPELLED!", 'MY OFFICE. NOW.', 'THIS GOES ON YOUR PERMANENT RECORD', 'NO BLASTERS ON CAMPUS!', 'I KNOW YOUR PARENTS', 'TENURE IS FOREVER', "THAT'S A ZERO!", 'WHO APPROVED THIS CLUB?!'] },
    krampus: {
      taunt: ['Got a permit for that?', 'YOU NEED MORE ORANGE ON THAT BLASTER', 'STUDENT ID. NOW.', 'NO RUNNING ON THE QUAD', "THAT'S A WRITE-UP, {n}", 'THIS IS A DART-FREE ZONE', 'IS THAT THING REGISTERED?', 'EVENT ENDED AT TEN, {n}'],
      saved: ['THANK YOU! I owe you one!', 'You came back for me!!', 'That cart smells like old coffee', 'MY HERO!', 'I was THIS close to a write-up!'],
      victim: ["IT'S FOAM! IT'S JUST FOAM!", 'NOT THE CART!', 'CALL MY RA!', 'HELP ME!', 'TELL MY MOM I LOVE HER', 'WE HAVE A PERMIT! I THINK!'],
    },
    intros: {
      krampus: { title: 'CAMPUZ ZECURITY', lines: ['He is here for one of your squad-mates, and NOTHING stops his golf cart.', 'Darts bounce right off. He throws someone in the back and drives off to join the horde.', 'Get out of the way - he will flatten you if you stand in front of the cart.', 'Chase him down and hit the cart with a SOCK BOMB while someone is in the back: they jump out!'] },
      special: { lines: ['A gold star crate just appeared (gold star on the minimap).', 'Grab it to unlock your special move. Later stars level it up or swap it for another one.'] },
      ammo: { lines: ['You start with 50 darts. Every shot is a dart you have to pick back up.', 'Walk over your spent darts to grab them. Supply crates can hold dart resupplies.', 'MOAB uses darts too (carry up to 500). The Proton Pack has its own 200 balls.'] },
      zanta: { title: 'THE DEAN', lines: ['The last boss: zombie administration. A blue shield blocks everything - a sock breaks it.', 'His tag ALWAYS turns you, even with Antidote or Body Armor.', 'Sock grenades stun him. Take him down for bonus Brains!'] },
    },
  },

  // Laid over the stage table by stage id
  STAGES: {
    yard: { name: 'The Backyard', blurb: 'Where it all began. Trees, scarecrows and a LOT of supply crates.', ground: { kind: 'grass', base: '#77825a', dark: '#626d47', light: '#8d986c' }, outside: '#161d14', icon: 'tree' },
    lake: { name: 'Mud Bowl', blurb: 'The middle is one giant mud pit. Everyone slides - zombies too.', ground: { kind: 'grass', base: '#80805a', dark: '#6a6746', light: '#97956c' }, outside: '#1a1710', icon: 'boots' },
    shop: { name: 'Dart Factory', blurb: 'Conveyor belts carry you (and the horde) around the foam works.', ground: { kind: 'concrete', base: '#6a6b68', dark: '#585956', light: '#7c7d79' }, outside: '#17181a' },
    lot: { blurb: 'Detroit after hours. Darts that hit a car set off its alarm - and the horde hears it.' },
    forest: { name: 'Dark Woods', blurb: 'Dense, dark woods. Spitters love it here.', ground: { kind: 'grass', base: '#5d5a3f', dark: '#494630', light: '#736e4e' }, outside: '#0b120c', icon: 'tree' },
    park: { ground: { kind: 'grass', base: '#73805a', dark: '#5f6b48', light: '#89966c' }, outside: '#141c16', icon: 'tree' },
    playground: { ground: { kind: 'grass', base: '#94805a', dark: '#7c6a48', light: '#aa966e' }, outside: '#1c1812' },
    quad: { ground: { kind: 'grass', base: '#7a8a5c', dark: '#65754a', light: '#90a06f' }, outside: '#141c14', icon: 'tree' },
  },

  // Bosses that only exist at Christmas: who stands in for them (event codes can still name them)
  bossFor(id, stageIdx) {
    if (this.xmas) return id;
    if (id === 'gingerbread') return stageIdx === 1 ? 'mod' : 'zena';
    return id === 'mallsanta' ? 'bfz' : id;
  },
  POOLS: { park: ['zena', 'mod', 'oz', 'bfz'], lot: ['zena', 'mod', 'oz', 'bfz'], forest: ['zanta', 'zanta', 'zena', 'mod', 'oz', 'bfz'] },

  _saved: null,
  _find(list, k) { return list.find((x) => x.id === k || x.weapon === k); },
  _lay(target, patch, saved) {
    for (const k in patch) {
      const cur = Array.isArray(target) ? this._find(target, k) : target[k], v = patch[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && cur && typeof cur === 'object') { this._lay(cur, v, saved); continue; }
      saved.push([target, k, k in target, target[k]]); target[k] = v;
    }
  },
  apply() {
    if (this._saved) { for (const [o, k, had, v] of this._saved.reverse()) { if (had) o[k] = v; else delete o[k]; } this._saved = null; }
    if (this.xmas) return;
    const s = this._saved = [];
    this._lay(CONFIG, this.CONFIG, s);
    if (typeof STAGES !== 'undefined') for (const id in this.STAGES) this._lay(stageById(id), this.STAGES[id], s);
    for (const d of CONFIG.story.stages) if (this.POOLS[d.stage]) { s.push([d, 'bosses', true, d.bosses]); d.bosses = this.POOLS[d.stage]; }
  },
  // Christmas runs from December 1 through January 1 unless the player picked for themselves
  season(d) { d = d || new Date(); return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() === 1); },
  init() {
    const pick = typeof Store !== 'undefined' ? Store.load().theme : null;
    this.xmas = pick === 'xmas' ? true : pick === 'normal' ? false : this.season();
    this.apply();
  },
  set(on, save) {
    this.xmas = !!on; this.apply();
    if (save && typeof Store !== 'undefined') { const d = Store.load(); d.theme = on ? 'xmas' : 'normal'; Store.save(d); }
    // everything drawn once and kept has to be drawn again
    if (typeof Sprites !== 'undefined' && Sprites.reset) Sprites.reset();
    if (typeof resetGroundArt === 'function') resetGroundArt();
    if (typeof resetIcons === 'function') resetIcons();
    if (typeof World3D !== 'undefined' && World3D.retheme) World3D.retheme();
    if (typeof Music !== 'undefined' && Music.retheme) Music.retheme();
    if (typeof document !== 'undefined' && document.title !== undefined) document.title = CONFIG.title;
  },
};
// white snow at this strength: gone when it isn't Christmas
const snowInk = (a) => (Theme.xmas ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,0)');

// =====================================================================================================
// DEV MENU: SETTINGS > Dev menu (V19: in every version), or ?dev on the end of the link. A DEV button opens a panel
// of skips and cheats for testing. Any run it was on for is marked (g.dev): it earns no Brains, and goes on the board with a DEV tag and no rank (V27).
// =====================================================================================================
const Dev = {
  on: false, open: false, tab: 'new', speed: 1, scroll: 0, maxScroll: 0, pick: { scn: null, boss: null },
  TABS: ['new', 'run', 'zdtm', 'player', 'gear', 'items', 'spawn'],

  // main.js calls this once at the start: the link, or the switch in SETTINGS from last time
  init() { if ((typeof location !== 'undefined' && /[?&]dev\b/.test(location.search)) || Store.load().dev) this.set(true); },
  set(on, save) {
    if (on !== this.on) {
      if (on) { this.old = { chars: CONFIG.meta.allChars, stages: CONFIG.stages.unlockAll }; CONFIG.meta.allChars = true; CONFIG.stages.unlockAll = true; }   // everything to try
      else {
        CONFIG.meta.allChars = this.old.chars; CONFIG.stages.unlockAll = this.old.stages || /[?&]event\b/.test(location.search);
        for (const k in DEBUG) DEBUG[k] = false;
        this.open = false; this.speed = 1; Weather.force = { kind: null, day: null }; Settings.untamper();          // and the rules of the game go back to normal
        if (Meta.p && !Meta.owns(Meta.p.sel)) Meta.select('survivor');
      }
      this.on = on;
    }
    if (save) { const d = Store.load(); d.dev = on ? 1 : 0; Store.save(d); }
  },

  buttons(g) {
    const B = [], add = (id, label, col) => B.push({ id, label, col });
    const st = CONFIG.story.stages, onCol = '#2c6e49', inv = g && g.inv, lvl = (kind, id) => (inv && inv[kind][id] ? '  Lv ' + inv[kind][id] : '');
    const F = Weather.force, sky = () => {             // V20: weather and time of day (on the NEW and the SPAWN tab)
      for (const k of Weather.KINDS) add('wx:' + k, 'Weather: ' + CONFIG.weather.names[k].toLowerCase(), F.kind === k ? onCol : '#1d6b8a');
      add('tod:day', 'Day', F.day === true ? onCol : '#8a7a1a'); add('tod:night', 'Night', F.day === false ? onCol : '#2a3a6a'); add('wxauto', 'Weather + time: random again', F.kind || F.day !== null ? '#3a4656' : onCol);
      add('tornado', 'Tornadoes now', '#6b5a3a'); add('bolt', 'Lightning now', '#8a7a1a');
    };
    if (this.tab === 'new') {                          // everything V22, V21, V20 and V19 added, in one place
      add('status', 'Version, save + offline copy', '#1d6b8a'); add('drop', 'Save run + reload (try RESUME)', '#1d6b8a'); add('pin', 'PIN screen (practice, nothing saved)', '#1d6b8a'); add('crowd', 'V25: big crowd'); add('camp', 'V29: campaign with the Test menu'); add('v26z', 'V26: ZTDM (press again: jump to 1:55)', '#1d6b8a'); add('v26w', 'V26: campaign ZTDM won, dart count + shop', '#1d6b8a'); for (const i of [0, 1, 2]) add('v27b:' + i, 'V27: John Zena, stage ' + (i + 2) + ' version', '#6b4a9a'); add('v27m', 'V27: MOAB in hand', '#6b4a9a'); add('v28p', 'V28: go to the next new prop', '#1d6b8a'); add('v28s', 'V28: next song', '#1d6b8a');
      const T21 = (id, label) => add('spawn:' + id, label, '#6b4a9a');
      add('lineup', 'MODEL LINE-UP (everybody, frozen)', onCol); add('freeze', 'Freeze: ' + (this.speed < 0.01 ? 'ON' : 'off'), this.speed < 0.01 ? onCol : '#3a4656');
      add('rum', 'Jack + his rum near me', '#6b4a9a'); T21('tank', 'Tank (orange vest)'); T21('fast', 'Fast zombie (new run)'); T21('boomer', 'Boomer (skull staff)');
      add('ninja', 'Sock Ninja, 3 socks', '#6b4a9a');
      CONFIG.blasters.forEach((b, i) => { if (['proton', 'moab'].includes(b.id)) add('gun:' + i, 'Blaster: ' + b.name + ' (touch FIRE)', g && g.p.blaster === i ? onCol : '#34506e'); });
      add('pet:frog', 'Frogs', '#6b4a9a'); add('pet:gator', 'Gator', '#6b4a9a'); add('pet:dog', 'Dog', '#6b4a9a');
      add('zwipe', 'ZTDM: one team wiped out' + (g && g.zdtm ? '' : ' (in a match)'), '#6b4a9a');
      sky();
      add('theme', 'Christmas mode: ' + (Theme.xmas ? 'ON' : 'OFF'), Theme.xmas ? onCol : '#8a5a1a');
      add('3d', '3D graphics: ' + (UI.on3d ? 'ON' : 'off'), UI.on3d ? onCol : '#3a4656');
      if (typeof World3D !== 'undefined' && World3D.fx) add('fx', 'V32: 3D light effects ' + (World3D.fx.grade ? 'ON' : 'off'), World3D.fx.grade ? onCol : '#3a4656');
      add('w:sentry', CONFIG.vs.weapons.sentry.name + lvl('w', 'sentry')); add('evo:sentry', CONFIG.vs.evolutions.find((e) => e.weapon === 'sentry').name, '#6b4a9a');
      add('p:scavenger', 'Scavenger +1' + lvl('p', 'scavenger')); add('litter', 'Drop 40 darts around me');
      add('lipo', 'LIPO FIRE now', '#a8481a');
      add('zantanow', 'Boss: ' + CONFIG.zanta.name); add('krampus', CONFIG.words.krampusName + ' (takes a squad-mate)');
      add('zboomer', 'ZTDM: Boomer now' + (g && g.zdtm ? '' : ' (starts a match)'));
      CONFIG.blasters.forEach((b, i) => { if (['meowser', 'seagull'].includes(b.id)) add('gun:' + i, 'Blaster: ' + b.name, g && g.p.blaster === i ? onCol : '#34506e'); });
      add('balls', 'Dodge balls now'); add('sock1', 'Throw a sock'); add('bug', 'Report a bug');
      add('sandbox', 'SANDBOX: empty map', onCol);
    } else if (this.tab === 'items') {                 // weapons, passives, evolutions and power-ups
      add('up:sock', 'Sock Grenade' + (g && g.p.sockLvl ? '  Lv ' + g.p.sockLvl : '')); add('up:cane', CONFIG.words.cane + (g && g.p.caneLvl ? '  Lv ' + g.p.caneLvl : ''));
      for (const id in CONFIG.vs.weapons) if (!CONFIG.vs.weapons[id].off) add('w:' + id, CONFIG.vs.weapons[id].name + lvl('w', id));
      for (const e of CONFIG.vs.evolutions) if (!(CONFIG.vs.weapons[e.weapon] || {}).off) add('evo:' + e.weapon, 'EVO: ' + e.name, g && g.evo && g.evo[e.weapon] ? onCol : '#6b4a9a');
      for (const id in CONFIG.vs.passives) add('p:' + id, CONFIG.vs.passives[id].name + lvl('p', id), '#1d6b8a');
      for (const id of ['bcar', 'dtap', 'ext']) add('up:' + id, CONFIG.upgrades[id].title + (g && g.p[id] ? '  ' + (g.p[id] === true ? 'ON' : 'Lv ' + g.p[id]) : ''));
      for (const id of ['speed', 'rapid', 'shield', 'cloak', 'antidote', 'armor']) add('pw:' + id, CONFIG.upgrades[id].title, '#3a4656');
      for (const it of CONFIG.shop.items) add('item:' + it.id, 'Shop: ' + it.name, '#3a4656');
      add('chest', 'Open a chest', '#8a5a1a');
    } else if (this.tab === 'run') {
      st.forEach((d, i) => add('stage:' + i, 'Go to ' + (i + 1) + ': ' + (d.kind === 'zdtm' ? 'ZTDM' : stageById(d.stage).name), '#1d6b8a'));
      const all = (k) => [...new Set(st.flatMap((d) => d[k] || []))];
      const cur = { scenarios: all('scenarios'), bosses: all('bosses') };
      for (const id of cur.scenarios) add('scn:' + id, (this.pick.scn === id ? '> ' : '') + 'Objective: ' + CONFIG.scenarios[id].name, this.pick.scn === id ? '#2c6e49' : '#3a4656');
      for (const id of cur.bosses) add('bossp:' + id, (this.pick.boss === id ? '> ' : '') + 'Boss: ' + (id === 'zanta' ? CONFIG.zanta.name : id === 'oz' ? 'The OZ' : (CONFIG.bosses[id] || {}).name || id), this.pick.boss === id ? '#2c6e49' : '#3a4656');
      if (g && g.story) {
        add('obj', 'Finish objective'); add('boss', 'Spawn boss now'); add('beat', 'Beat the boss');
        add('sweep', 'Skip to dart sweep'); add('shop', 'Skip to shop'); add('next', 'Skip to NEXT stage');
        add('super', 'SUPER DART SWEEP'); add('end', 'End the run now', '#8a2a2a');
      }
    } else if (this.tab === 'zdtm') {
      if (g && g.zdtm) { add('zwin', 'Win this round'); add('zlose', 'Lose this round'); add('znext', 'Next round now'); add('zend', 'End the match', '#8a2a2a'); }
      add('zboomer', 'Boomer now'); add('zgo:3', 'New ZTDM match (best of 3)', '#1d6b8a');
    } else if (this.tab === 'player') {
      add('god', 'God mode: ' + (DEBUG.god ? 'ON' : 'off'), DEBUG.god ? '#2c6e49' : '#3a4656');
      add('tag', 'Get tagged now', '#8a2a2a');
      add('lv5', '+5 levels'); add('creds', '+5 Z Creds'); add('blaster', 'Next blaster');
      add('char', 'Next character (next run)');
      add('slow', 'Slow-mo ' + (this.speed === 0.3 ? 'ON' : 'off')); add('fast', 'Fast-forward ' + (this.speed === 3 ? 'ON' : 'off'));
      add('gear', 'Antidote + body armor'); add('cloak', 'Cloak'); add('moab', 'MOAB');
      add('reset', 'Reset seen explainers + news');
    } else if (this.tab === 'gear') {
      CONFIG.blasters.forEach((b, i) => add('gun:' + i, 'Blaster: ' + b.name, g && g.p.blaster === i ? '#2c6e49' : '#34506e'));
      for (const c of CONFIG.meta.characters) add('spec:' + c.special.id, 'Special: ' + c.special.name, g && g.special && g.special.id === c.special.id ? '#2c6e49' : '#6b4a9a');
      add('splvl', 'Special +1 level');
    } else {
      add('sandbox', 'SANDBOX: empty map (' + stageById(Meta.stage()).name + ')', '#2c6e49');
      if (g && g.sandbox) add('clear', 'Clear everything', '#8a2a2a');
      sky();
      for (const t of Object.keys(CONFIG.zombies.types)) add('spawn:' + t, 'Zombie: ' + t);
      add('elite', 'Elite zombie'); add('conga', 'Conga line');
      for (const id of Object.keys(CONFIG.bosses).filter((k) => k !== 'schedule' && k !== 'oz')) add('sboss:' + id, 'Boss: ' + (CONFIG.bosses[id].name || id));
      add('oz', 'Boss: The OZ'); add('zantanow', 'Boss: ' + CONFIG.zanta.name); add('krampus', CONFIG.words.krampusName); add('ally', 'Squad-mate');
      add('skip', 'Skip 1 minute');
    }
    return B;
  },

  draw(ctx, g, screen) {
    if (!this.on || (screen !== 'game' && screen !== 'title')) return;
    const s = UI.s, bw = 64 * s, bh = 28 * s, bx = UI.w - bw - 8 * s, by = UI.h - bh - (screen === 'game' ? 120 : 8) * s;
    ctx.fillStyle = this.open ? '#c8102e' : 'rgba(200,16,46,0.75)'; rrect(ctx, bx, by, bw, bh, 8 * s); ctx.fill();
    text(ctx, this.open ? 'CLOSE' : 'DEV', bx + bw / 2, by + bh / 2, 13, '#fff', 'center');
    UI.buttons.push({ id: 'dev:toggle', x: bx, y: by, w: bw, h: bh });
    if (!this.open) return;
    const pw = Math.min(UI.w - 16, 560 * s), px = UI.w / 2 - pw / 2, py = 10 * s, ph = by - 18 * s;
    ctx.fillStyle = 'rgba(10,14,22,0.94)'; rrect(ctx, px, py, pw, ph, 12 * s); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#c8102e'; ctx.stroke();
    text(ctx, this.note || 'DEV MENU  (this run is not scored)', px + pw / 2, py + 16 * s, 13, '#ff9a9a', 'center');
    const tw = (pw - 16 * s) / this.TABS.length;
    this.TABS.forEach((t, i) => {
      const x = px + 8 * s + i * tw, y = py + 30 * s;
      ctx.fillStyle = t === this.tab ? '#c8102e' : '#2a3442'; rrect(ctx, x + 2, y, tw - 4, 26 * s, 6 * s); ctx.fill();
      text(ctx, t.toUpperCase(), x + tw / 2, y + 13 * s, Math.min(12, tw / s / 5.2), t === this.tab ? '#ffffff' : '#cfe6ff', 'center');
      UI.buttons.push({ id: 'dev:tab:' + t, x: x + 2, y, w: tw - 4, h: 26 * s });
    });
    const cols = pw < 420 * s ? 2 : 3, cw = (pw - 16 * s) / cols, rh = 34 * s;
    const B = this.buttons(g), top = py + 62 * s, bot = py + ph - 6 * s, all = Math.ceil(B.length / cols) * (rh + 4 * s);
    this.maxScroll = Math.max(0, all - (bot - top)); this.scroll = clamp(this.scroll, 0, this.maxScroll);
    if (this.maxScroll) { const h = bot - top, k = h / all; ctx.fillStyle = '#ffd166'; ctx.fillRect(px + pw - 5 * s, top + h * (this.scroll / all), 3 * s, h * k); }   // more below: drag or use the wheel
    ctx.save(); ctx.beginPath(); ctx.rect(px, top, pw, bot - top); ctx.clip();
    B.forEach((b, i) => {
      const x = px + 8 * s + (i % cols) * cw, y = top + 2 * s + Math.floor(i / cols) * (rh + 4 * s) - this.scroll;
      if (y + rh < top || y > bot) return;
      ctx.fillStyle = b.col || '#34506e'; rrect(ctx, x + 2, y, cw - 4, rh, 6 * s); ctx.fill();
      const lines = wrapLines(ctx, b.label, cw - 12 * s, 11 * s);
      lines.slice(0, 2).forEach((ln, k) => text(ctx, ln, x + cw / 2, y + rh / 2 + (k - (Math.min(2, lines.length) - 1) / 2) * 12 * s, 11, '#fff', 'center', false));
      const y0 = Math.max(y, top), y1 = Math.min(y + rh, bot); if (y1 - y0 > 10 * s) UI.buttons.push({ id: 'dev:' + b.id, x: x + 2, y: y0, w: cw - 4, h: y1 - y0 });
    });
    ctx.restore();
  },

  // H = { begin, startStory, startZdtm } from main.js
  act(id, g, H) {
    const [k, a] = id.split(':'), P = g && g.p;
    if (k === 'toggle') { this.open = !this.open; this.note = ''; return; }
    if (k === 'tab') { this.tab = a; this.scroll = 0; return; }
    if (k === 'theme' || k === '3d') { Options.act(k); return; }
    if (k === 'fx') { const F = World3D.fx, v = F.grade ? 0 : 1; for (const e in F) F[e] = v; return; }
    if (k === 'wx' || k === 'tod' || k === 'wxauto') { if (k === 'wx') Weather.pick(g, a); else if (k === 'tod') Weather.pick(g, undefined, a === 'day'); else Weather.pick(g, null, null); if (g && g.p && Weather.indoor(g)) banner(g, 'No weather indoors - it starts on the next outdoor map', '#9fd8ff', 3); return; }
    if (k === 'bug') { this.open = false; H.act('bug'); return; }
    if (k === 'zboomer' && !(g && g.zdtm && g.mode !== 'end')) { this.open = false; this.wantBoomer = true; H.startZdtm(3); return; }
    if (k === 'scn') { this.pick.scn = this.pick.scn === a ? null : a; return; }
    if (k === 'bossp') { this.pick.boss = this.pick.boss === a ? null : a; if (g) g.devBoss = this.pick.boss; return; }
    if (k === 'stage') { this.jump(+a, H); return; }
    if (k === 'zgo') { this.open = false; H.startZdtm(+a); return; }
    if (k === 'sandbox') { this.open = false; this.sandbox(H); return; }
    if (k === 'crowd') { this.open = false; if (!(g && g.p) || g.zdtm || g.mode !== 'playing') { this.sandbox(H); g = H.game ? H.game() : window.__hvz.game; } if (g && g.p) for (let i = 0; i < 40; i++) { if (i < 14) g.humans.push(makeHuman(g, 60, 260)); const z = spawnZombie(g, 180, 420); if (z) z.debug = true; } return; }      // V25: names and shouts in a big fight
    if (k === 'v28s') { Options.act('song'); this.note = Music.started ? 'Now playing: ' + Music.nowPlaying() : 'Music has not started yet'; return; }
    if (k === 'camp') { location.href = 'campaign.html?dev'; return; }      // V29: the campaign with its Test menu
    if (k === 'v28p') {                                // V28: stand in front of the next new prop on this map
      const L = g && g.p && g.mode !== 'end' ? g.obstacles.filter((o) => o.prop) : []; if (!L.length) { this.note = 'Start a game first'; return; }
      const o = L[this.propI = ((this.propI === undefined ? -1 : this.propI) + 1) % L.length], q = freeSpot(g, o.bx + o.bw / 2, o.by + o.bh + 60, 0, 40, g.p.r + 4);
      g.dev = true; if (g.run && g.run.storyRun && Run.s) Run.s.dev = true; g.p.x = q.x; g.p.y = q.y; this.note = 'New prop ' + (this.propI + 1) + ' of ' + L.length + ': ' + o.kind; return;
    }
    if (k === 'v27b' || k === 'v27m') {               // V27: bosses by stage, and the MOAB
      if (!g || g.mode === 'end') { this.note = 'Start a game first'; return; }
      this.open = false; g.dev = true; if (Run.s) Run.s.dev = true;
      if (k === 'v27m') { g.p.blaster = CONFIG.blasters.findIndex((b) => b.id === 'moab'); g.p.ammo = 500; g.p.prevBl = 3; return; }
      const q = freeSpot(g, g.p.x + 260, g.p.y, 0, 120, 20), b = spawnBoss(g, 'zena', { at: q, tier: +a }); if (b.ward !== undefined) b.wardT = 2; return;
    }
    if (k === 'v26z') { this.open = false; if (g && g.zdtm && g.zr && g.zr.phase === 'live' && g.mode === 'playing') { g.dev = true; g.zdT = Math.max(g.zdT, 115); } else if (!(g && g.zdtm && g.mode !== 'end')) H.startZdtm(3); return; }
    if (k === 'v26w') { this.open = false; if (!(g && g.zdtm && g.zdtm.story && Run.s && g.mode !== 'end')) { H.startStory(); g = H.game ? H.game() : window.__hvz.game; } if (!g || !g.zdtm) return; g.dev = true; Run.s.dev = true; if (g.mode === 'zpick') zdtmPick(g, 'red', 'meowser'); g.intro = null; g.mode = 'playing'; g.zr.phase = 'done'; g.zdtm.winner = g.zdtm.team; g.darts.length = 0; g.sweep = { t: 0.01, got: 50 }; return; }      // V26
    if (k === 'pin') { this.open = false; H.act('title'); H.act('pin'); Pin.practice = true; return; }              // V24
    if (k === 'drop') { if (Resume.now()) location.reload(); else this.note = 'No run to save'; return; }   // V23: what a phone does when it drops the page
    if (k === 'status') {                              // V22: what is running, where the save goes, what works offline
      const say = (off) => { this.note = CONFIG.version + ' | save: ' + Meta.syncStatus + (Meta.nameless() ? ' (no name)' : '') + ' | offline: ' + off; };
      say('checking'); if (typeof caches === 'undefined') { say('not available'); return; }
      caches.keys().then(async (ks) => { const n = ks.find((c) => c !== 'hvz-z13-keep3d' && c.startsWith('hvz-z13')), c = n && await caches.open(n); say(c ? n.slice(8) + ', ' + (await c.keys()).length + ' files, 3D ' + (await c.match('world3d.js') ? 'yes' : 'no') : 'no copy'); }).catch(() => say('unknown')); return;
    }
    if (k === 'lineup') { this.open = false; this.lineup(H); return; }
    if (k === 'freeze') { this.speed = this.speed < 0.01 ? 1 : 0.0001; return; }
    if (k === 'god') { DEBUG.god = !DEBUG.god; return; }
    if (k === 'slow') { this.speed = this.speed === 0.3 ? 1 : 0.3; return; }
    if (k === 'fast') { this.speed = this.speed === 3 ? 1 : 3; return; }
    if (k === 'reset') { Store.resetIntros(); const d = Store.load(); d.lastVer = ''; Store.save(d); if (g) g.introSeen = {}; return; }
    if (k === 'char') { const L = CONFIG.meta.characters, i = L.findIndex((c) => c.id === Meta.selected()); Meta.select(L[(i + 1) % L.length].id); banner(g || {}, 'Next run: ' + L[(i + 1) % L.length].name, '#ffd166', 2); return; }
    if (!g || g.mode === 'end' || !P) return;
    // flow actions close the panel; spawns and gear keep it open so you can add several in a row
    if (['tag', 'obj', 'boss', 'beat', 'sweep', 'shop', 'next', 'super', 'end', 'zwin', 'zlose', 'znext', 'zend'].includes(k)) this.open = false;
    if (k === 'tag') { DEBUG.god = false; P.invuln = 0; P.eff.shield = 0; P.eff.cloak = 0; P.martyrT = 0; P.antidote = false; P.armor = false; P.items = []; if (g.phase === 1) becomeZombie(g, false); }
    else if (k === 'lv5') for (let i = 0; i < 5; i++) debugLevelUp(g);
    else if (k === 'blaster' && g.phase === 1) { P.blaster = (P.blaster + 1) % CONFIG.blasters.length; P.ammo = CONFIG.blasters[P.blaster].mag; P.reloadT = 0; banner(g, CONFIG.blasters[P.blaster].name, '#ffd166', 1.5); }
    else if (k === 'obj' && g.story && !g.scnDone) { objectiveDone(g); }
    else if (k === 'boss' && g.story && !g.stageBossOn) { g.scnDone = true; g.bossAt = g.t; }
    else if (k === 'beat' && g.story) {
      if (!g.stageBossOn) { g.scnDone = true; spawnStageBoss(g); }
      for (let n = 0; n < 6; n++) {
        if (g.zanta) { g.zanta.hp = 0.1; damageEnemy(g, g.zanta, 99, true); }
        for (const b of (g.bosses || []).slice()) if (b.stageBoss && !b.dead) { b.hp = 0.1; damageEnemy(g, b, 99, true); }
        for (const b of (g.bosses || []).slice()) if (!b.dead && b.gen) { b.hp = 0.1; damageEnemy(g, b, 99, true); }
      }
      if (g.zanta) g.zanta = null;
    }
    else if (k === 'sweep' && (g.story || g.zdtm)) { g.mode = 'playing'; g.clear = null; g.sweepDelay = undefined; if (g.zdtm) g.zr.phase = 'done'; startSweep(g); }
    else if (k === 'shop' && (g.story || g.zdtm)) { g.sweep = null; g.mode = 'playing'; openShop(g); }
    else if (k === 'next' && (g.story || g.zdtm) && Run.s && Run.s.idx < CONFIG.story.stages.length - 1) { g.sweep = null; g.shop = null; g.mode = 'next'; }
    else if (k === 'super' && g.story) { g.superDone = false; g.sweep = null; storyOver(g, true, 'Dev: super sweep'); }
    else if (k === 'end') { g.sweep = null; if (g.story) { g.superDone = true; finishStory(g, false, 'Dev: ended'); } else endRun(g, false, 'Dev: ended'); }
    else if ((k === 'zwin' || k === 'zlose') && g.zdtm && g.zr.phase === 'live') {
      const lose = k === 'zwin' ? otherTeam(g.zdtm.team) : g.zdtm.team;
      for (const h of g.humans) if (!h.dead && h.team === lose && h.state === 'active') h.state = 'tagged';
      if (g.p.team === lose && g.phase === 1) { g.phase = 2; g.p.needBase = true; }
      g.zdT = CONFIG.zdtm.roundSec;                  // call time: the side with humans left takes it
      zdtmUpdate(g, 0.001, { mx: 0, my: 0 });
    }
    else if (k === 'znext' && g.zdtm) { if (g.zr.phase === 'live') { g.zdT = CONFIG.zdtm.roundSec; zdtmUpdate(g, 0.001, { mx: 0, my: 0 }); } g.zr.t = 0; }
    else if (k === 'zend' && g.zdtm) { const M = g.zdtm; M.over = true; M.winner = M.wins.red > M.wins.blue ? 'red' : M.wins.blue > M.wins.red ? 'blue' : 'draw'; g.zr.phase = 'post'; g.zr.t = 0; }
    else if ((k === 'tornado' || k === 'bolt') && g.wx) { this.open = false; if (k === 'tornado') Weather.twister(g); else Weather.aimBolt(g); }
    else if (k === 'zboomer' && g.zdtm) this.boomer(g);
    else if (k === 'rum') { this.open = false; g.jackDone = false; const z = spawnZombie(g, 260, 340, 'jack'), q = freeSpot(g, P.x, P.y, 110, 180, 16); z.debug = true; g.rum = { x: q.x, y: q.y, held: false, bob: 0 }; }
    else if (k === 'pet' && g.wx) for (let i = 0; i < (a === 'frog' ? 4 : 1); i++) { const q = freeSpot(g, P.x, P.y, 90, 200, 14); if (a === 'dog') Critters.dog(g, q.x, q.y); else Critters.add(g, a, q.x, q.y); }
    else if (k === 'ninja' && g.phase === 1) { g.run.char = 'ninja'; P.socks = 3; banner(g, 'SOCK NINJA', '#ffd166', 2); }
    else if (k === 'zwipe' && g.zdtm && g.zr.phase === 'live') { this.open = false; const foe = otherTeam(g.zdtm.team); for (const h of g.humans) if (h.team === foe && !h.dead && h.state === 'active') h.state = 'tagged'; }
    else if (k === 'lipo' && g.phase === 1) { if (!CONFIG.lipo.guns.includes(CONFIG.blasters[P.blaster].id)) { P.blaster = CONFIG.blasters.findIndex((b) => b.id === 'stryfe'); P.ammo = magOf(g, CONFIG.blasters[P.blaster]); } P.reloadT = 0; lipoFire(g); this.open = false; }
    else if (k === 'litter') for (let i = 0; i < 40; i++) { const an = Math.random() * 6.28, d = 60 + Math.random() * 220, x = P.x + Math.cos(an) * d, y = P.y + Math.sin(an) * d; if (!blockedAt(g, x, y)) g.darts.push({ x, y, a: an, ball: !!CONFIG.blasters[P.blaster].ball, color: CONFIG.blasters[P.blaster].color, vx: 0, vy: 0, spin: 0 }); }
    else if (k === 'balls') { this.open = false; for (let i = 0; i < 8; i++) { const an = i / 8 * 6.283, x = P.x + Math.cos(an) * 300, y = P.y + Math.sin(an) * 300, v = CONFIG.zombies.types.spitter.spit.ballSpeed; g.balls.push({ x, y, vx: -Math.cos(an) * v, vy: -Math.sin(an) * v, life: 2.2, spin: 0 }); } }
    else if (k === 'sock1' && g.phase === 1) { this.open = false; P.socks = Math.max(1, P.socks); throwSock(g, nearestEnemy(g, P.x, P.y, CONFIG.sock.range)); }
    else if (k === 'w' && g.inv && CONFIG.vs.weapons[a]) { if ((g.inv.w[a] || 0) < CONFIG.vs.weapons[a].max) vsApply(g, id); }
    else if (k === 'p' && g.inv && CONFIG.vs.passives[a]) { if ((g.inv.p[a] || 0) < CONFIG.vs.passives[a].max) vsApply(g, id); }
    else if (k === 'evo' && g.inv) {
      const e = CONFIG.vs.evolutions.find((x) => x.weapon === a); if (!e) return;
      if (a === 'sock') P.sockLvl = CONFIG.sock.maxLevel; else if (a === 'cane') P.caneLvl = CONFIG.cane.maxLevel; else g.inv.w[a] = CONFIG.vs.weapons[a].max;
      if (!g.inv.p[e.passive]) addPassive(g, e.passive);
      g.evo[a] = true; g.sentryT = 0; banner(g, e.name.toUpperCase(), '#ffd166', 2);
    }
    else if (k === 'up') { if (a === 'sock') P.sockLvl = Math.min(CONFIG.sock.maxLevel, P.sockLvl + 1); else if (a === 'cane') P.caneLvl = Math.min(CONFIG.cane.maxLevel, P.caneLvl + 1); else if (a === 'dtap') P.dtap = !P.dtap; else P[a] = ((P[a] || 0) + 1) % 4; }
    else if (k === 'pw' && g.phase === 1) applyPowerup(g, a);
    else if (k === 'item') { P.items = P.items || []; P.items.push(a); }
    else if (k === 'chest') { this.open = false; openChest(g); }
    else if (k === 'creds' && Run.s) Run.s.creds += 5;
    else if (k === 'gun' && g.phase === 1) { P.blaster = +a; P.ammo = typeof magOf === 'function' ? magOf(g, CONFIG.blasters[P.blaster]) : CONFIG.blasters[P.blaster].mag; P.reloadT = 0; P.jamT = 0; }
    else if (k === 'spec') { const sp = CONFIG.meta.characters.map((c) => c.special).find((x) => x.id === a); if (sp) { g.special = sp; g.spLvl = Math.max(1, g.spLvl || 1); P.spT = 0; } }
    else if (k === 'splvl' && g.special) { g.spLvl = Math.min(CONFIG.specials.maxLevel, (g.spLvl || 1) + 1); P.spT = 0; }
    else if (k === 'clear') { g.zombies.length = 0; g.bosses.length = 0; g.humans.length = 0; g.zanta = null; g.krampus = null; g.bullets.length = 0; }
    else if (k === 'elite' && typeof spawnElite === 'function') spawnElite(g);
    else if (k === 'conga' && typeof startConga === 'function') startConga(g);
    else if (k === 'sboss') { const b = spawnBoss(g, a, {}); if (b) { const q = freeSpot(g, g.p.x, g.p.y, 260, 360, b.r || 30); b.x = q.x; b.y = q.y; } }
    else if (k === 'oz') { if (!g.humans.some((h) => !h.dead && h.state === 'active')) g.humans.push(makeHuman(g, 200, 300)); spawnOZ(g, {}); }
    else if (k === 'zantanow') { if (!g.zanta) spawnZanta(g); }
    else if (k === 'ally') g.humans.push(makeHuman(g, 80, 160));
    else Settings.action(id, g);                     // the old Settings debug actions: spawn, skip, zanta, gear, cloak, moab, krampus
  },

  boomer(g) {
    if (g.zr.phase !== 'live') { this.wantBoomer = true; banner(g, 'Boomer comes when the round starts', '#ffd166', 2); return; }
    for (const o of g.zombies) if (o.type === 'boomer') o.dead = true;
    const z = zdSpecial(g, 'boomer'), q = freeSpot(g, g.p.x, g.p.y, 280, 420, z.r); z.x = q.x; z.y = q.y; z.zchk = true; z.hunter = true; this.wantBoomer = false; banner(g, 'BOOMER!', '#ff4d4d', 2);
  },
  // once a frame while a game is on screen
  tick(g) { if (this.wantBoomer && g && g.zdtm && g.zr && g.zr.phase === 'live' && g.mode === 'playing') this.boomer(g); },

  // SANDBOX: the current classic map with nobody on it - no horde, no squad, no events. Spawn what you want to watch.
  sandbox(H) {
    Run.end();
    const g = newGame();
    g.sandbox = true; g.humans.length = 0; g.zombies.length = 0; g.bosses = []; g.bossPlan = [];
    g.krampusAt = Infinity; g.zantaSpawned = true; g.eliteT = Infinity; g.congaT = Infinity;
    DEBUG.god = true; this.tab = 'spawn';
    H.begin(g);
    banner(g, 'SANDBOX - open DEV > SPAWN to add units (god mode on)', '#7bf0a0', 4);
  },

  // V21: every character once, side by side, standing still
  lineup(H) {
    this.sandbox(H); const g = H.game ? H.game() : window.__hvz.game, A = CONFIG.arena, X = g.p.x = A.width / 2, Y = g.p.y = A.height / 2, put = (o, x, y) => { o.x = X + x; o.y = Y + y; o.face = Math.PI / 2; return o; };
    g.obstacles = []; g.p.dx = 0; g.p.dy = 1; g.p.aim = Math.PI / 2;
    Object.keys(CONFIG.zombies.types).forEach((t, i) => { const z = put(spawnZombie(g, 100, 300, t), -400 + i * 80, -110); z.debug = true; });
    CONFIG.meta.characters.concat([0, 1, 2, 3]).forEach((c, i) => { const h = makeHuman(g, 100, 300); if (c.id) h.char = c.id; else { h.char = undefined; h.look = i; } g.humans.push(put(h, -400 + i * 80, 110)); });
    ['zena', 'mod', 'gingerbread', 'oz', 'krampus', 'bfz', 'mallsanta'].forEach((id, i) => { if (CONFIG.bosses[id]) { const b = spawnBoss(g, id, {}); if (b) put(b, -420 + i * 140, -260); } });
    this.speed = 0.0001;
  },

  // Start a run straight at stage n (the chosen objective and boss, if any)
  jump(n, H) {
    this.open = false;
    H.startStory();
    if (!n) return;
    const s = Run.s, d = CONFIG.story.stages[n], old = d.scenarios;
    s.idx = n;
    if (this.pick.scn && CONFIG.scenarios[this.pick.scn]) {                                 // any objective on any map (the rolled seed has its own list)
      d.scenarios = [this.pick.scn];
      if (Seed.plan) Seed.plan = Object.assign({}, Seed.plan, { stages: Seed.plan.stages.map((x, i) => (i === n - 1 ? Object.assign({}, x, { scn: this.pick.scn }) : x)) });
    }
    const g = Run.makeGame(); d.scenarios = old;
    if (this.pick.boss) g.devBoss = this.pick.boss;
    H.begin(g);
  },
};

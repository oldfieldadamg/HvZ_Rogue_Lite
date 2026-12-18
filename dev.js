// =====================================================================================================
// DEV MODE: open the game with ?dev on the end of the link. A DEV button opens a panel of skips and
// cheats for testing. Dev games never post to the shared leaderboard or stats.
// =====================================================================================================
const Dev = {
  on: typeof location !== 'undefined' && /[?&]dev\b/.test(location.search),
  open: false, tab: 'run', speed: 1, pick: { scn: null, boss: null },
  TABS: ['run', 'zdtm', 'player', 'gear', 'spawn'],

  init() {
    if (!this.on) return;
    CONFIG.meta.allChars = true;                     // every character to try
    CONFIG.stages.unlockAll = true;
  },

  buttons(g) {
    const B = [], add = (id, label, col) => B.push({ id, label, col });
    const st = CONFIG.story.stages;
    if (this.tab === 'run') {
      st.forEach((d, i) => add('stage:' + i, 'Go to ' + (i + 1) + ': ' + (d.kind === 'zdtm' ? 'ZTDM' : stageById(d.stage).name), '#1d6b8a'));
      const all = (k) => [...new Set(st.flatMap((d) => d[k] || []))];
      const cur = { scenarios: all('scenarios'), bosses: all('bosses') };
      for (const id of cur.scenarios) add('scn:' + id, (this.pick.scn === id ? '> ' : '') + 'Objective: ' + CONFIG.scenarios[id].name, this.pick.scn === id ? '#2c6e49' : '#3a4656');
      for (const id of cur.bosses) add('bossp:' + id, (this.pick.boss === id ? '> ' : '') + 'Boss: ' + (id === 'zanta' ? 'Zanta' : id === 'oz' ? 'The OZ' : (CONFIG.bosses[id] || {}).name || id), this.pick.boss === id ? '#2c6e49' : '#3a4656');
      if (g && g.story) {
        add('obj', 'Finish objective'); add('boss', 'Spawn boss now'); add('beat', 'Beat the boss');
        add('sweep', 'Skip to dart sweep'); add('shop', 'Skip to shop'); add('next', 'Skip to NEXT stage');
        add('super', 'SUPER DART SWEEP'); add('end', 'End the run now', '#8a2a2a');
      }
    } else if (this.tab === 'zdtm') {
      if (g && g.zdtm) { add('zwin', 'Win this round'); add('zlose', 'Lose this round'); add('znext', 'Next round now'); add('zend', 'End the match', '#8a2a2a'); }
      add('zgo:3', 'New ZTDM match (best of 3)', '#1d6b8a');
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
      for (const t of Object.keys(CONFIG.zombies.types)) add('spawn:' + t, 'Zombie: ' + t);
      add('elite', 'Elite zombie'); add('conga', 'Conga line');
      for (const id of Object.keys(CONFIG.bosses).filter((k) => k !== 'schedule' && k !== 'oz')) add('sboss:' + id, 'Boss: ' + (CONFIG.bosses[id].name || id));
      add('oz', 'Boss: The OZ'); add('zantanow', 'Zanta'); add('krampus', 'KrampuZ'); add('ally', 'Squad-mate');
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
    text(ctx, 'DEV MODE  (scores are not posted)', px + pw / 2, py + 16 * s, 13, '#ff9a9a', 'center');
    const tw = (pw - 16 * s) / this.TABS.length;
    this.TABS.forEach((t, i) => {
      const x = px + 8 * s + i * tw, y = py + 30 * s;
      ctx.fillStyle = t === this.tab ? '#ffd166' : '#2a3442'; rrect(ctx, x + 2, y, tw - 4, 26 * s, 6 * s); ctx.fill();
      text(ctx, t.toUpperCase(), x + tw / 2, y + 13 * s, 12, t === this.tab ? '#10202e' : '#cfe6ff', 'center');
      UI.buttons.push({ id: 'dev:tab:' + t, x: x + 2, y, w: tw - 4, h: 26 * s });
    });
    const cols = pw < 420 * s ? 2 : 3, cw = (pw - 16 * s) / cols, rh = 34 * s;
    this.buttons(g).forEach((b, i) => {
      const x = px + 8 * s + (i % cols) * cw, y = py + 64 * s + Math.floor(i / cols) * (rh + 4 * s);
      if (y + rh > py + ph - 4 * s) return;
      ctx.fillStyle = b.col || '#34506e'; rrect(ctx, x + 2, y, cw - 4, rh, 6 * s); ctx.fill();
      const lines = wrapLines(ctx, b.label, cw - 12 * s, 11 * s);
      lines.slice(0, 2).forEach((ln, k) => text(ctx, ln, x + cw / 2, y + rh / 2 + (k - (Math.min(2, lines.length) - 1) / 2) * 12 * s, 11, '#fff', 'center', false));
      UI.buttons.push({ id: 'dev:' + b.id, x: x + 2, y, w: cw - 4, h: rh });
    });
  },

  // H = { begin, startStory, startZdtm } from main.js
  act(id, g, H) {
    const [k, a] = id.split(':'), P = g && g.p;
    if (k === 'toggle') { this.open = !this.open; return; }
    if (k === 'tab') { this.tab = a; return; }
    if (k === 'scn') { this.pick.scn = this.pick.scn === a ? null : a; return; }
    if (k === 'bossp') { this.pick.boss = this.pick.boss === a ? null : a; if (g) g.devBoss = this.pick.boss; return; }
    if (k === 'stage') { this.jump(+a, H); return; }
    if (k === 'zgo') { this.open = false; H.startZdtm(+a); return; }
    if (k === 'sandbox') { this.open = false; this.sandbox(H); return; }
    if (k === 'god') { DEBUG.god = !DEBUG.god; return; }
    if (k === 'slow') { this.speed = this.speed === 0.3 ? 1 : 0.3; return; }
    if (k === 'fast') { this.speed = this.speed === 3 ? 1 : 3; return; }
    if (k === 'reset') { Store.resetIntros(); const d = Store.load(); d.lastVer = ''; Store.save(d); if (g) g.introSeen = {}; return; }
    if (k === 'char') { const L = CONFIG.meta.characters, i = L.findIndex((c) => c.id === Meta.selected()); Meta.select(L[(i + 1) % L.length].id); banner(g || {}, 'Next run: ' + L[(i + 1) % L.length].name, '#ffd166', 2); return; }
    if (!g || g.mode === 'end') return;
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

  // Start a run straight at stage n (the chosen objective and boss, if any)
  jump(n, H) {
    this.open = false;
    H.startStory();
    if (!n) return;
    const s = Run.s, d = CONFIG.story.stages[n], old = d.scenarios;
    s.idx = n;
    if (this.pick.scn && CONFIG.scenarios[this.pick.scn]) d.scenarios = [this.pick.scn];   // any objective on any map
    const g = Run.makeGame(); d.scenarios = old;
    if (this.pick.boss) g.devBoss = this.pick.boss;
    H.begin(g);
  },
};
Dev.init();

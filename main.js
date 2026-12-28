'use strict';
// App state machine: title / leaderboard / settings / game (+ pause, level-up, end overlays).
(function () {
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const nameEl = document.getElementById('name'), seedEl = document.getElementById('seed'), bugEl = document.getElementById('bugtxt');
  Input.init(canvas); Pad.init();
  Settings.init();
  Theme.init(); Weather.init(); Dev.init();
  document.title = CONFIG.title;
  Music.init();
  nameEl.value = Store.getName();
  Meta.use(Store.getName());
  let nameTimer = null;
  nameEl.addEventListener('input', () => { Store.setName(nameEl.value); clearTimeout(nameTimer); nameTimer = setTimeout(() => Meta.use(nameEl.value), 500); });

  const params = new URLSearchParams(location.search);
  if (params.has('event')) CONFIG.stages.unlockAll = 1;    // ?event = every stage open (club night)
  Seed.urlSeed = Seed.clean(params.get('seed') || '');      // ?seed=Z13-XXXXXXX: the event code, filled in for you (from the QR)
  let screen = params.has('board') ? 'board' : Changelog.shouldShow() ? 'news' : 'title';   // new version: WHAT'S NEW first
  const displayMode = params.has('board');   // ?board = projector / shared-screen mode
  let game = null, paused = false, settingsReturn = 'title', optReturn = 'title', padReturn = 'title', bugReturn = 'title', bugAsk = false, boardMode = Seed.isEvent(Seed.urlSeed) ? 'event' : 'run', lastKind = 'story', zBestOf = 3;
  let last = performance.now(), boardTimer = 0;

  function begin(g) {
    game = g; game.playerName = nameEl.value.trim(); paused = false; screen = 'game';
    Music.setBoss(false); Music.setPlaylist(game.stage.music);
    nameEl.style.display = 'none';
  }
  // Classic: the endless single-map game
  function startRun() {
    Store.setName(nameEl.value); Meta.use(nameEl.value); Run.end(); lastKind = 'classic';
    begin(newGame());
  }
  // V10 run: ZTDM, then three stages
  function startStory() {
    Store.setName(nameEl.value); Meta.use(nameEl.value); lastKind = 'story';
    if (!Seed.code || Seed.random) Seed.roll();          // a fresh random seed each time unless one was typed
    begin(Run.start(Seed.runConfig()));   // the seed (if any) fixes missions, bosses, mode and characters
  }
  // standalone ZTDM: best of 3 / 5 / 7 over the ZTDM maps
  function startZdtm(bestOf) {
    Store.setName(nameEl.value); Meta.use(nameEl.value); Run.end(); lastKind = 'zdtm'; zBestOf = bestOf;
    const maps = CONFIG.zdtm.maps.slice().sort(() => Math.random() - 0.5), r = Meta.runConfig();
    r.zdtm = newZdtmMatch({ bestOf, map: maps[0], maps }); r.stage = maps[0];
    begin(newGame(r));
  }
  // V23: the run is kept in this browser, so it survives the phone closing the game (resume.js)
  const saveRun = () => !!game && !window.CAMPUS_GO && Resume.save(game, lastKind, zBestOf, nameEl.value.trim());
  function resumeRun() {
    const r = Resume.load(); if (!r) return;
    nameEl.value = r.name; Store.setName(r.name); Meta.use(r.name); lastKind = r.kind; zBestOf = r.best;
    begin(r.g); paused = game.mode === 'playing';        // you say when it goes on
  }
  Resume.now = saveRun;
  seedEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); seedEl.blur(); if (screen === 'seed') act('seedgo'); } });
  function again() { if (window.CAMPUS_GO && game && game.stage.id === 'campus') return window.CAMPUS_GO(); if (lastKind === 'story') startStory(); else if (lastKind === 'zdtm') startZdtm(zBestOf); else startRun(); }
  function openBoard() { const ev = Seed.isEvent(Seed.urlSeed); seedEl.value = ev ? Seed.urlSeed : ''; screen = 'board'; boardTimer = 0; boardMode = ev ? 'event' : 'run'; Store.fetchRemote(); }

  // Android/desktop Chrome hands us an install prompt; iPhone needs the Share menu (shown as steps)
  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });
  function act(id) {
    if (['story', 'stages', 'zdtm'].includes(id) && screen === 'title') { Meta.use(nameEl.value); if (Pin.shouldAsk()) { Pin.open(id); nameEl.blur(); screen = 'pin'; return; } }      // V24: asked once per name
    if (id === 'start') startRun();
    else if (id === 'pin') { Meta.use(nameEl.value); Pin.open(''); nameEl.blur(); screen = 'pin'; }
    else if (id === 'pinback') { const go = Pin.after; Pin.skip(); screen = 'title'; if (go) act(go); }
    else if (id.indexOf('pk:') === 0) Pin.key(id.slice(3));
    else if (id === 'resumerun') resumeRun();
    else if (id === 'again' || id === 'restart') again();
    else if (id === 'story') { screen = 'seed'; seedEl.value = Seed.urlSeed || (Seed.random ? '' : Seed.code); }   // V14: seed screen first
    else if (id === 'seedgo') { Seed.set(seedEl.value); if (Seed.invalid) return; Seed.random = !Seed.code; seedEl.blur(); startStory(); }
    else if (id.startsWith('pickc:')) Seed.pickChar = id.slice(6);
    else if (id === 'seednone') { Seed.set(''); Seed.random = true; seedEl.value = ''; seedEl.blur(); startStory(); }
    else if (id === 'seedback') screen = 'title';
    else if (id === 'saveseed') { Seed.save(Seed.code); Seed.copied = performance.now(); }
    else if (id.startsWith('useseed:')) seedEl.value = id.slice(8);
    else if (id === 'seededit') { Seed.set(seedEl.value); const P = Seed.plan && Seed.plan.event ? Seed.plan : null; Seed.edit = { stages: (P ? P.stages : Seed.stageDefs().map((d) => ({ scn: d.scenarios[0], boss: d.bosses[0] }))).map((x) => Object.assign({}, x)), chars: P ? P.chars.slice() : CONFIG.meta.characters.slice(0, 4).map((c) => c.id), salt: P ? P.salt : Math.floor(Math.random() * 32) }; screen = 'seededit'; }
    else if (id.startsWith('se:')) {
      const [, k, a] = id.split(':'), E = Seed.edit, cyc = (list, v) => list[(list.indexOf(v) + 1) % list.length];
      if (k === 'scn') E.stages[+a].scn = cyc(Object.keys(CONFIG.scenarios), E.stages[+a].scn);
      else if (k === 'boss') E.stages[+a].boss = cyc(Seed.bossIds(), E.stages[+a].boss);
      else if (k === 'char') { const i = E.chars.indexOf(a); if (i >= 0) E.chars.splice(i, 1); else E.chars.push(a); }
      else if (k === 'salt') E.salt = (E.salt + 1 + Math.floor(Math.random() * 30)) % 32;   // same rules, fresh code = a fresh event board
      else if (k === 'use') { seedEl.value = Seed.encode(E); Seed.set(seedEl.value); screen = 'seed'; }
      else if (k === 'copy' || k === 'link') { try { navigator.clipboard.writeText(k === 'link' ? Seed.link(Seed.encode(E)) : Seed.encode(E)).catch(() => { /* not allowed */ }); Seed.copied = performance.now(); Seed.copiedWhat = k; } catch (e) { /* no clipboard */ } }
      else if (k === 'board') window.open(location.pathname + '?board&seed=' + Seed.encode(E), '_blank');
      else if (k === 'back') screen = 'seed';
    }
    else if (id === 'bm:seed') {                   // leaderboard: step through seeds, highest top score first, then back to all
      const B = (Store.hasRemote() && Store.remote.entries ? Store.remote.entries : Store.getLocal()).filter((e) => Store.isRun(e) && e.seed && Seed.isEvent(e.seed) === (boardMode === 'event'));
      const best = {}; for (const e of B) best[e.seed] = Math.max(best[e.seed] || 0, e.sec || 0);
      const list = [''].concat(Object.keys(best).sort((a, b) => best[b] - best[a]));
      seedEl.value = list[(list.indexOf(String(seedEl.value || '').trim().toUpperCase()) + 1) % list.length];
    }
    else if (id === 'news') { screen = 'news'; Settings.scroll = 0; }
    else if (id === 'newsok') { Changelog.markSeen(); screen = 'title'; }
    else if (id === 'zdtm') { screen = 'zsetup'; }
    else if (id.indexOf('zbo:') === 0) startZdtm(+id.slice(4));
    else if (id.indexOf('zteam:') === 0 && game && game.zpick) game.zpick.team = id.slice(6);
    else if (id.indexOf('zcls:') === 0 && game && game.zpick) game.zpick.cls = id.slice(5);
    else if (id === 'zgo' && game && game.zpick) zdtmPick(game, game.zpick.team, game.zpick.cls);
    else if (id.indexOf('shop:') === 0 && game) buyItem(game, id.slice(5));
    else if (id === 'shopdone' && game) leaveShop(game);
    else if (id.indexOf('dev:') === 0 && typeof Dev !== 'undefined') Dev.act(id.slice(4), game, { begin, startStory, startZdtm, act });
    else if (id === 'briefgo' && game) closeBrief(game);
    else if (id === 'clearok' && game) closeClear(game);
    else if (id === 'zcont' && game) turnChoice(game, true);
    else if (id === 'ragequit' && game) turnChoice(game, false);
    else if (id.indexOf('item:') === 0 && game && !paused) useItem(game, +id.slice(5));
    else if (id === 'bm:run') { boardMode = 'run'; seedEl.value = ''; }
    else if (id === 'bm:ev') { boardMode = 'event'; seedEl.value = Seed.isEvent(Seed.urlSeed) ? Seed.urlSeed : ''; }
    else if (id === 'board') openBoard();
    else if (id === 'mode') Meta.toggleMode();
    else if (id === 'workshop' || id === 'chars') { Meta.use(nameEl.value); screen = id; Settings.scroll = 0; }
    else if (id === 'stages') { Meta.use(nameEl.value); screen = 'stages'; Settings.scroll = 0; }
    else if (id.indexOf('stage:') === 0) { Meta.selectStage(id.slice(6)); startRun(); }   // Classic: pick a map and go
    else if (id === 'homeapp') { if (deferredInstall) { Promise.resolve(deferredInstall.prompt()).catch(() => { screen = 'homeapp'; }); deferredInstall = null; } else screen = 'homeapp'; }
    else if (id === 'homeback') screen = 'title';
    else if (id.indexOf('buy:') === 0) Meta.buy(id.slice(4));
    else if (id.indexOf('char:') === 0) { const c = id.slice(5); if (Meta.owns(c)) Meta.select(c); else Meta.unlock(c); }
    else if (id === 'bm:up') boardMode = 'upgrades';
    else if (id === 'bm:hc') boardMode = 'hardcore';
    else if (id === 'title' && window.CAMPUS_GO) { paused = false; Campaign.go('campus'); }
    else if (id === 'title') { saveRun(); screen = 'title'; if (game) { Music.setBoss(false); Music.setPlaylist(stageById('yard').music); } game = null; paused = false; if (displayMode) history.replaceState(null, '', location.pathname); }
    else if (id === 'options') { optReturn = screen; screen = 'options'; }
    else if (id === 'optback') screen = optReturn;
    else if (id === 'padhelp') { padReturn = screen; Pad.step = -1; screen = 'padhelp'; }
    else if (id === 'padback') { Pad.step = -1; screen = padReturn; }
    else if (id === 'padset' || id === 'padreset') Pad.act(id);
    else if (id.indexOf('opt:') === 0) Options.act(id.slice(4));
    else if (id === 'bug') bugAsk = true;               // the picture is taken at the end of this frame
    else if (id === 'bugsend') { bugEl.blur(); Bug.send(bugEl.value); if (Bug.state) bugEl.value = ''; }
    else if (id === 'bugback') { bugEl.blur(); screen = bugReturn; }
    else if (id === 'settings') { settingsReturn = screen; screen = 'settings'; Settings.scroll = 0; }
    else if (id === 'music') Music.toggle();
    else if (id === 'sback') screen = settingsReturn;
    else if (id === 'sreset') Settings.reset();
    else if (id === 'sresetall') Settings.reset();
    else if (id === 'pause') { if (screen === 'game' && game && game.mode === 'playing') paused = true; }
    else if (id === 'resume') paused = false;
    else if (id.indexOf('sd:') === 0) { const p = id.split(':'); Settings.change(+p[1], +p[2]); }
    else if (id.indexOf('st:') === 0) Settings.toggle(+id.slice(3));
    else if (id.indexOf('sa:') === 0) Settings.action(id.slice(3), game);
    else if (id.indexOf('pick') === 0 && game) chooseUpgrade(game, +id.slice(4));
    else if (id === 'reroll' && game) rerollChoices(game);
    else if (id === 'skip' && game) skipLevel(game);
    else if (id === 'banish' && game) toggleBanish(game);
    else if (id === 'chestok' && game) closeChest(game);
    else if (id === 'introok' && game) closeIntro(game);
  }
  function hit(tap) {
    for (let i = UI.prevButtons.length - 1; i >= 0; i--) {
      const b = UI.prevButtons[i];
      if (tap.x >= b.x && tap.x <= b.x + b.w && tap.y >= b.y && tap.y <= b.y + b.h) return b.id;
    }
    return null;
  }

  document.addEventListener('visibilitychange', () => {   // auto-pause when the tab/app is hidden
    if (document.hidden && screen === 'game' && game && game.mode === 'playing') paused = true;
    if (document.hidden) saveRun();
  });
  window.addEventListener('pagehide', saveRun);

  if (screen === 'board') Store.fetchRemote();
  Store.retryBugs(); Store.flush(); window.addEventListener('online', () => Store.flush());   // send scores that were saved offline
  // The offline copy (sw.js). A test copy on a computer runs without it, so an edited file always shows; add ?sw to test it there.
  const SW = 'serviceWorker' in navigator ? navigator.serviceWorker : null; let newVersion = false;
  if (SW && (Store.isLocalTest() ? params.has('sw') : location.protocol === 'https:')) {
    const had = !!SW.controller;
    SW.addEventListener('controllerchange', () => { newVersion = had; });      // V22: a new version is ready: the title screen reloads into it
    SW.register('sw.js').catch(() => { /* offline mode unavailable */ });
  } else if (SW && Store.isLocalTest()) SW.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
  const tellSW = (m) => { if (SW && (SW.controller || params.has('sw') || !Store.isLocalTest())) SW.ready.then((r) => r.active && r.active.postMessage(m)).catch(() => {}); };

  // ?3d: the three.js version of every stage. Nothing of it is loaded without the link, and if a file or WebGL
  // is missing the game simply stays 2D.
  // V19: also switched on and off in SETTINGS, without reloading (Options.want3d is the saved choice; the link always means 3D).
  UI.on3d = false; UI.load3d = '';
  UI.set3d = (on) => {
    UI.on3d = !!on;
    if (!on) { tellSW('2d'); UI.has3d = false; if (params.has('3d')) { params.delete('3d'); history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : '')); } return; }
    if (typeof World3D !== 'undefined') { UI.has3d = true; tellSW('3d'); return; }
    if (newVersion) return;                            // V22: those files would be the next version's: 3D starts after the title screen reloads
    if (UI.load3d === 'loading') return;
    UI.load3d = 'loading';
    (function next(list) {
      if (!list.length) { UI.load3d = typeof World3D !== 'undefined' ? 'ok' : 'failed'; UI.has3d = UI.on3d && UI.load3d === 'ok'; if (UI.load3d === 'failed') UI.on3d = false; else tellSW('3d'); return; }      // keep the 3D files for playing offline
      const s = document.createElement('script'); s.src = list[0]; s.onload = () => next(list.slice(1)); s.onerror = () => { UI.load3d = 'failed'; UI.on3d = false; }; document.head.appendChild(s);
    })(['lib/three.min.js', 'world3d-guns.js', 'world3d-mood.js', 'world3d-props.js', 'world3d-env.js', 'world3d-models.js', 'world3d.js']);
  };
  if (params.has('3d') || Options.want3d()) UI.set3d(true);
  let slowT = 0;
  // V25: the next frame is asked for first, so one error costs one frame and not the whole run
  let lastErr = '';
  function frame(now) { requestAnimationFrame(frame); if (window.CAMPUS_HOLD) { last = now; return; } try { tick(now); } catch (e) { Input.endFrame(); if (lastErr !== String(e)) { lastErr = String(e); console.error(e); } } }
  function tick(now) {
    const rawDt = (now - last) / 1000;
    const dt = clamp(rawDt, 0, 0.05); last = now;   // never negative (rAF stamps can trail performance.now)
    if (rawDt > 0 && rawDt < 1) { UI.fms = (UI.fms || 1 / 60) * 0.95 + rawDt * 0.05; UI.fps = 1 / UI.fms; }   // V17: average the frame TIME (averaging fps hid the slow frames)
    Music.tick();
    beginFrame(ctx, canvas); UI.dt = dt; UI.noGuns = !!(game && game.sweep && screen === 'game');

    const playing = screen === 'game' && game && game.mode === 'playing' && !paused;
    { const own = playing && !(typeof Dev !== 'undefined' && Dev.open); Pad.tick(rawDt > 0 ? Math.min(rawDt, 0.1) : 0, { playing: own, place: screen + (screen === 'game' && game ? ':' + game.mode + (paused ? ':p' : '') : '') + (Dev.open ? ':dev' : ''), act }); }
    // taps -> buttons. While playing only the pause button counts.
    for (const tap of Input.taps) {
      if (tap.play && !playing) continue;               // this finger went down while playing: not meant for the card that just came up
      const id = hit(tap);
      if (playing) { if (id && (id === 'pause' || id === 'music' || id.indexOf('item:') === 0 || id.indexOf('dev:') === 0)) act(id); continue; }
      if (id) { act(id); break; }
      if (screen === 'board' && displayMode) { act('title'); break; }
    }
    Input.captureMove = screen === 'game' && game && game.mode === 'playing' && !paused && !(typeof Dev !== 'undefined' && Dev.open);
    if (!Input.captureMove) { Input.joy = null; Input.fireId = null; }
    Input.scrollMode = screen === 'settings' || screen === 'news' || screen === 'workshop' || screen === 'chars' || screen === 'stages';
    if (Dev.open) Input.scrollMode = true;
    if (Input.scrollDy) { if (Dev.open) Dev.scroll += Input.scrollDy; else Settings.scroll += Input.scrollDy; Input.scrollDy = 0; }

    if (UI.p3 && screen !== 'game' && screen !== 'bug') World3D.hide();
    if (screen === 'title' && newVersion && !Resume.peek() && document.activeElement !== nameEl) { newVersion = false; location.reload(); return; }
    if (screen === 'title') {
      drawTitle(ctx, nameEl);
      if (typeof Dev !== 'undefined' && Dev.open) nameEl.style.display = 'none';
      if (Input.pressed.includes('enter') && document.activeElement !== nameEl) startRun();
    } else nameEl.style.display = 'none';

    if (screen === 'board') {
      boardTimer += dt;
      if (boardTimer > CONFIG.leaderboard.refreshSec) { boardTimer = 0; Store.fetchRemote(); }
      drawBoard(ctx, displayMode, boardMode);
    }

    if (screen === 'pin') { for (const k of Input.pressed) if (/^[0-9]$/.test(k) || k === 'backspace') Pin.key(k); Pin.draw(ctx); if (Input.pressed.includes('escape')) act('pinback'); }
    if (screen === 'workshop') drawWorkshop(ctx);
    if (screen === 'homeapp') drawHomeApp(ctx);
    if (screen === 'seed') { seedEl.placeholder = 'type a seed, or leave empty'; drawSeed(ctx, seedEl); if (Input.pressed.includes('enter')) act('seedgo'); } else if (screen !== 'board') seedEl.style.display = 'none';
    if (screen === 'seededit') drawSeedEdit(ctx);
    if (screen === 'chars') drawChars(ctx);
    if (screen === 'stages') drawStages(ctx);

    if (screen === 'settings') drawSettings(ctx, !!game);
    if (screen === 'options') Options.draw(ctx);
    if (screen === 'title' && Pad.active && !Store.load().padSeen) { const d = Store.load(); d.padSeen = 1; Store.save(d); act('padhelp'); }      // V25: the first time a controller is used: show what does what
    if (screen === 'padhelp') { Pad.drawHelp(ctx); if (Input.pressed.includes('escape')) act('padback'); }
    if (screen === 'bug') Bug.draw(ctx, bugEl); else bugEl.style.display = 'none';
    if (screen === 'zsetup') drawZSetup(ctx);
    if (screen === 'news') { drawNews(ctx); if (Input.pressed.includes('escape') || Input.pressed.includes('enter')) act('newsok'); }

    if (screen === 'game' && game) {
      for (const k of Input.pressed) {
        if (k === 'm') Music.toggle();
        if ((k === 'escape' || k === 'p') && (game.mode === 'playing')) paused = !paused;
        if (paused) continue;
        if (game.mode === 'playing' && '12345'.includes(k) && k.length === 1 && typeof useItem === 'function') useItem(game, +k - 1);
        if (game.mode === 'shop' && (k === 'enter' || k === ' ')) leaveShop(game);
        if (game.mode === 'brief' && (k === 'enter' || k === ' ')) closeBrief(game);
        if (game.mode === 'clear' && (k === 'enter' || k === ' ')) closeClear(game);
        if (game.mode === 'zpick' && (k === 'enter' || k === ' ')) zdtmPick(game, game.zpick.team, game.zpick.cls);
        if (game.mode === 'levelup' && '123'.includes(k)) chooseUpgrade(game, +k - 1);
        else if (game.mode === 'levelup' && k === 'r') rerollChoices(game);
        else if (game.mode === 'levelup' && k === 'x') skipLevel(game);
        else if (game.mode === 'levelup' && k === 'b') toggleBanish(game);
        else if (game.mode === 'chest') closeChest(game);
        else if (game.mode === 'intro' && (k === 'enter' || k === ' ' || k === 'escape')) closeIntro(game);
        if (k === ']' && Dev.on) skipTime(game, CONFIG.run.debugSkipSec);
        if (k === 'l' && Dev.on) debugLevelUp(game);
        if (k === 'b' && DEBUG.stats && Dev.on) { if (Math.random() < 0.34) summonKrampus(game); else debugBoss(game, pick(['zena', 'bfz'])); }
        if (game.mode === 'end' && k === 'enter') { again(); break; }
      }
      if (!paused && !(typeof Dev !== 'undefined' && Dev.open)) {
        const mv = Input.move();
        let aim = null;
        if (Pad.active) { if (Pad.aiming) aim = { x: game.p.x + Pad.ax * 300, y: game.p.y + Pad.ay * 300 }; }
        else if (!Input.isTouch && Input.mouse.seen) aim = UI.p3 ? World3D.groundAt(Input.mouse.x, Input.mouse.y) : { x: UI.camX + Input.mouse.x / UI.z, y: UI.camY + Input.mouse.y / UI.z };
        // V17: a slow frame is caught up in up to 3 steps (never more than 0.05s each), so a dip in fps is not slow motion.
        // If the game logic itself is what's slow, don't pile more on.
        const steps = rawDt > 0.05 && (UI.updMs || 0) < 9 ? Math.min(3, Math.ceil(rawDt / 0.05)) : 1, sdt = steps > 1 ? Math.min(rawDt, 0.15) / steps : dt;
        const inp = { mx: mv.x, my: mv.y, firing: Input.firing(), aim, aimDown: Input.mouse.down || (Pad.active && Pad.aiming), special: Input.pressed.includes('e'), reload: Input.pressed.includes('r'), sock: Input.pressed.includes('q'), sprint: Input.sprinting() };
        if (Input.sprintHit) { Input.sprintHit = false; buzz(game, 15); }      // V26: feel where sprint starts
        for (let i = 0; i < steps && game.mode === 'playing' || !i; i++) {
          const u0 = performance.now(); updateGame(game, sdt * (typeof Dev !== 'undefined' ? Dev.speed : 1), inp);
          UI.updMs = (UI.updMs || 0) * 0.9 + (performance.now() - u0) * 0.1; inp.special = inp.reload = inp.sock = false;   // one press, one action
        }
        if (game.mode === 'next') { const n = Run.advance(game); if (n) begin(n); }          // shop done: the next stage
        else if (game.mode === 'znext') begin(zdtmNext(game));                              // the next ZTDM round
      }
      if (game.mode === 'end' && game.result && !game.result.saved) {
        game.result.saved = true;
        const R = game.result; R.dev = !!(game.dev || (Run.s && Run.s.dev) || Dev.on);
        {
        const kind = R.story ? 'run' : R.zdtm ? 'zdtm' : null;
        Store.addScore({ dev: R.dev, name: nameEl.value.trim() || 'Anonymous', sec: R.humanSec, win: R.win, tagged: R.tally, mode: game.run.mode, char: game.run.char, stage: game.stage.id,
          pts: kind ? undefined : R.pts = Math.round(R.humanSec) + 2 * (game.coins || 0) + 150 * (game.bossKills || 0) + (game.zantaDead ? 500 : 0) + (R.win ? 250 : 0),   // V16 classic points
          kind, wx: R.story ? (Run.s && Run.s.wx || [Weather.tag(game)]).join(',') : Weather.tag(game), seed: kind === 'run' ? Seed.code : '', score: R.score, reached: R.story ? R.story.reached : 0, hard: R.story ? R.story.hard : false });
        if (!R.dev) game.result.brains = Meta.award(game);
        const st = runStats(game); if (R.dev) st.dev = true; st.touch = !!Input.isTouch; st.fps = Math.round(UI.fps || 0); st.low = CONFIG.visual.low ? 1 : 0; Store.postStats(st);
        }
      }
      if (game.sfx && game.sfx.length) { for (const n of game.sfx) Sfx.play(n); game.sfx.length = 0; }
      if (game.buzz) { if (CONFIG.haptics.on) Pad.rumble(game.buzz); if (CONFIG.haptics.on && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) { try { navigator.vibrate(game.buzz); } catch (e) { /* ignore */ } } game.buzz = 0; }
      if (!CONFIG.visual.low && game.mode === 'playing' && !paused && UI.fps) {     // a phone struggling: switch to low effects once
        slowT = UI.fps < CONFIG.visual.autoLowFps ? slowT + Math.min(rawDt, 0.1) : Math.max(0, slowT - Math.min(rawDt, 0.1) * 0.15);
        if (slowT > 6) { CONFIG.visual.low = 1; banner(game, 'Low effects switched on to keep things smooth (Settings)', '#9fc4e8', 3.5); }
      }
      if (game.mode === 'playing') {
        let near = 0; for (const z of game.zombies) if (z.state === 'active' && (z.x - game.p.x) ** 2 + (z.y - game.p.y) ** 2 < 300 * 300) near++;
        Music.setIntensity(Math.max(game.J || 0, Math.min(1, near / 14), game.t / 600 * 0.6));
        Music.setBoss(!!(game.zanta || game.bossMusic || (game.story && game.bosses && game.bosses.some((b) => b.stageBoss && !b.dead))) && game.phase === 1);
      }
      Resume.watch(game, paused, saveRun);
      const v3 = UI.has3d && World3D.can(game);
      if (v3) { ctx.clearRect(0, 0, UI.w, UI.h); World3D.draw(ctx, game); } else { if (UI.p3) World3D.hide(); drawWorldPixel(ctx, game); }
      drawLabels(ctx, game);             // names + speech, sharp, on top of the night lighting
      drawHUD(ctx, game, !Input.isTouch);
      if (game.mode === 'levelup') drawLevelUp(ctx, game);
      if (game.mode === 'chest') drawChestOverlay(ctx, game);
      if (game.mode === 'intro') drawIntro(ctx, game);
      if (game.mode === 'end') drawEnd(ctx, game);
      if (game.mode === 'bag') drawBag(ctx, game);
      if (game.mode === 'shop') drawShop(ctx, game);
      if (game.mode === 'zpick') drawZPick(ctx, game);
      if (game.mode === 'brief') drawBrief(ctx, game);
      if (game.mode === 'clear') drawClear(ctx, game);
      if (game.mode === 'turnpick') drawTurnPick(ctx, game);
      if (paused && game.mode === 'playing' && !bugAsk) drawPause(ctx);
    }
    if (Dev.on && game && screen === 'game') { game.dev = true; if (Run.s && (game.story || game.zdtm)) Run.s.dev = true; }   // this run no longer counts, even if the dev menu goes off again
    if (bugAsk) {                                      // V19: photograph what the player was looking at, then open the form
      bugAsk = false; Bug.grab(UI.p3 && screen === 'game' && World3D.canvas ? [World3D.canvas, canvas] : [canvas]); Bug.collect(game, screen); bugReturn = screen; screen = 'bug'; UI.buttons = [];
    }
    if (Dev.on) { Dev.tick(game); Dev.draw(ctx, game, screen); }
    if (screen !== 'game' || !game || game.mode !== 'playing' || paused || Dev.open) Pad.draw(ctx);

    Input.endFrame();
  }
  requestAnimationFrame(frame);

  // expose for debugging / automated checks
  window.__hvz = { get game() { return game; }, startRun, startStory, startZdtm, act, begin, tick: (n) => { for (let i = 0; i < (n || 1); i++) { const t = performance.now(); last = t - 1000 / 60; tick(t); } }, get paused() { return paused; }, set paused(v) { paused = v; } };
})();

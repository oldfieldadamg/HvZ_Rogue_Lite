'use strict';
// App state machine: title / leaderboard / settings / game (+ pause, level-up, end overlays).
(function () {
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const nameEl = document.getElementById('name');
  document.title = CONFIG.title;
  Input.init(canvas);
  Settings.init();
  Music.init();
  nameEl.value = Store.getName();
  nameEl.addEventListener('input', () => Store.setName(nameEl.value));

  const params = new URLSearchParams(location.search);
  let screen = params.has('board') ? 'board' : 'title';
  const displayMode = params.has('board');   // ?board = projector / shared-screen mode
  let game = null, paused = false, settingsReturn = 'title';
  let last = performance.now(), boardTimer = 0;

  function startRun() {
    Store.setName(nameEl.value);
    game = newGame(); paused = false; screen = 'game';
    nameEl.style.display = 'none';
  }
  function openBoard() { screen = 'board'; boardTimer = 0; Store.fetchRemote(); }

  function act(id) {
    if (id === 'start' || id === 'again' || id === 'restart') startRun();
    else if (id === 'board') openBoard();
    else if (id === 'title') { screen = 'title'; game = null; paused = false; if (displayMode) history.replaceState(null, '', location.pathname); }
    else if (id === 'settings') { settingsReturn = screen; screen = 'settings'; Settings.scroll = 0; }
    else if (id === 'music') Music.toggle();
    else if (id === 'sback') screen = settingsReturn;
    else if (id === 'sreset') Settings.reset();
    else if (id === 'pause') { if (screen === 'game' && game && game.mode === 'playing') paused = true; }
    else if (id === 'resume') paused = false;
    else if (id.indexOf('sd:') === 0) { const p = id.split(':'); Settings.change(+p[1], +p[2]); }
    else if (id.indexOf('st:') === 0) Settings.toggle(+id.slice(3));
    else if (id.indexOf('sa:') === 0) Settings.action(id.slice(3), game);
    else if (id.indexOf('pick') === 0 && game) chooseUpgrade(game, +id.slice(4));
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
  });

  if (screen === 'board') Store.fetchRemote();

  function frame(now) {
    const rawDt = (now - last) / 1000;
    const dt = Math.min(0.05, rawDt); last = now;
    if (rawDt > 0) UI.fps = (UI.fps || 60) * 0.9 + (1 / rawDt) * 0.1;
    beginFrame(ctx, canvas); UI.dt = dt;

    const playing = screen === 'game' && game && game.mode === 'playing' && !paused;
    // taps -> buttons. While playing only the pause button counts.
    for (const tap of Input.taps) {
      const id = hit(tap);
      if (playing) { if (id === 'pause' || id === 'music') act(id); continue; }
      if (id) { act(id); break; }
      if (screen === 'board' && displayMode) { act('title'); break; }
    }
    Input.captureMove = screen === 'game' && game && game.mode === 'playing' && !paused;
    if (!Input.captureMove) { Input.joy = null; Input.fireId = null; }
    Input.scrollMode = screen === 'settings';
    if (Input.scrollDy) { Settings.scroll += Input.scrollDy; Input.scrollDy = 0; }

    if (screen === 'title') {
      drawTitle(ctx, nameEl);
      if (Input.pressed.includes('enter') && document.activeElement !== nameEl) startRun();
    } else nameEl.style.display = 'none';

    if (screen === 'board') {
      boardTimer += dt;
      if (boardTimer > CONFIG.leaderboard.refreshSec) { boardTimer = 0; Store.fetchRemote(); }
      drawBoard(ctx, displayMode);
    }

    if (screen === 'settings') drawSettings(ctx, !!game);

    if (screen === 'game' && game) {
      for (const k of Input.pressed) {
        if (k === 'm') Music.toggle();
        if ((k === 'escape' || k === 'p') && (game.mode === 'playing')) paused = !paused;
        if (paused) continue;
        if (game.mode === 'levelup' && '123'.includes(k)) chooseUpgrade(game, +k - 1);
        if (k === ']') skipTime(game, CONFIG.run.debugSkipSec);
        if (k === 'l') debugLevelUp(game);
        if (game.mode === 'end' && (k === 'enter' || k === 'r')) { startRun(); break; }
      }
      if (!paused) {
        const mv = Input.move();
        let aim = null;
        if (!Input.isTouch && Input.mouse.seen) aim = { x: UI.camX + Input.mouse.x / UI.z, y: UI.camY + Input.mouse.y / UI.z };
        updateGame(game, dt, { mx: mv.x, my: mv.y, firing: Input.firing(), aim, aimDown: Input.mouse.down });
      }
      if (game.mode === 'end' && game.result && !game.result.saved) {
        game.result.saved = true;
        Store.addScore({ name: nameEl.value.trim() || 'Anonymous', sec: game.result.humanSec, win: game.result.win, tagged: game.result.tally });
      }
      drawWorldPixel(ctx, game);
      drawHUD(ctx, game, !Input.isTouch);
      if (game.mode === 'levelup') drawLevelUp(ctx, game);
      if (game.mode === 'end') drawEnd(ctx, game);
      if (paused && game.mode === 'playing') drawPause(ctx);
    }

    Input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // expose for debugging / automated checks
  window.__hvz = { get game() { return game; }, startRun, get paused() { return paused; }, set paused(v) { paused = v; } };
})();

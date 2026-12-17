'use strict';
// App state machine: title -> game -> end, plus the leaderboard screen.
(function () {
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const nameEl = document.getElementById('name');
  document.title = CONFIG.title;
  Input.init(canvas);
  nameEl.value = Store.getName();
  nameEl.addEventListener('input', () => Store.setName(nameEl.value));

  const params = new URLSearchParams(location.search);
  let screen = params.has('board') ? 'board' : 'title';
  const displayMode = params.has('board');   // ?board = projector / shared-screen mode
  let game = null, last = performance.now(), boardTimer = 0;

  function startRun() {
    Store.setName(nameEl.value);
    game = newGame();
    screen = 'game';
    nameEl.style.display = 'none';
  }
  function openBoard() {
    screen = 'board'; boardTimer = 0;
    Store.fetchRemote();
  }
  function act(id) {
    if (id === 'start' || id === 'again') startRun();
    else if (id === 'board') openBoard();
    else if (id === 'title') { screen = 'title'; game = null; if (displayMode) history.replaceState(null, '', location.pathname); }
    else if (id.indexOf('pick') === 0 && game) chooseUpgrade(game, +id.slice(4));
  }
  function hit(tap) {
    for (let i = UI.prevButtons.length - 1; i >= 0; i--) {
      const b = UI.prevButtons[i];
      if (tap.x >= b.x && tap.x <= b.x + b.w && tap.y >= b.y && tap.y <= b.y + b.h) return b.id;
    }
    return null;
  }

  if (screen === 'board') Store.fetchRemote();

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    beginFrame(ctx, canvas);

    // taps -> buttons (when a menu/overlay is showing)
    const menuActive = screen !== 'game' || (game && game.mode !== 'playing');
    if (menuActive) {
      for (const tap of Input.taps) {
        const id = hit(tap);
        if (id) { act(id); break; }
        if (screen === 'board' && displayMode) { act('title'); break; }
      }
    }
    Input.captureMove = screen === 'game' && game && game.mode === 'playing';
    if (!Input.captureMove) { Input.joy = null; Input.fireId = null; }

    if (screen === 'title') {
      drawTitle(ctx, nameEl);
      if (Input.pressed.includes('enter') && document.activeElement !== nameEl) startRun();
    } else {
      nameEl.style.display = 'none';
    }

    if (screen === 'board') {
      boardTimer += dt;
      if (boardTimer > CONFIG.leaderboard.refreshSec) { boardTimer = 0; Store.fetchRemote(); }
      drawBoard(ctx, displayMode);
    }

    if (screen === 'game' && game) {
      // keyboard shortcuts
      for (const k of Input.pressed) {
        if (game.mode === 'levelup' && '123'.includes(k) && k) chooseUpgrade(game, +k - 1);
        if (k === ']') skipTime(game, CONFIG.run.debugSkipSec);
        if (k === 'l') debugLevelUp(game);
        if (game.mode === 'end' && (k === 'enter' || k === 'r')) { startRun(); break; }
      }
      const mv = Input.move();
      let aim = null;
      if (Input.mouse.down && !Input.isTouch) aim = { x: UI.camX + Input.mouse.x / UI.z, y: UI.camY + Input.mouse.y / UI.z };
      updateGame(game, dt, { mx: mv.x, my: mv.y, firing: Input.firing(), aim });

      if (game && game.mode === 'end' && game.result && !game.result.saved) {
        game.result.saved = true;
        Store.addScore({ name: nameEl.value.trim() || 'Anonymous', sec: game.result.humanSec, win: game.result.win, tagged: game.result.tally });
      }
      drawWorld(ctx, game);
      drawHUD(ctx, game, !Input.isTouch);
      if (game.mode === 'levelup') drawLevelUp(ctx, game);
      if (game.mode === 'end') drawEnd(ctx, game);
    }

    Input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // expose for debugging / automated checks
  window.__hvz = { get game() { return game; }, startRun };
})();

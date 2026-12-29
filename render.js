'use strict';
// All drawing. Simple shapes only. Screens register tappable buttons in UI.buttons.
const UI = { ox: 0, oy: 0, dox: 0, doy: 0, dt: 0.016, ammoDisp: 1, buttons: [], prevButtons: [], w: 0, h: 0, dpr: 1, z: 1, s: 1, camX: 0, camY: 0 };

function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}

let snowPattern = null;
function makeSnow(ctx) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); const T = CONFIG.theme;
  x.fillStyle = T.snow; x.fillRect(0, 0, 256, 256);
  const rng = mulberry32(7);
  x.fillStyle = T.snowDark;
  for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(rng() * 256, rng() * 256, 1 + rng() * 2.5, 0, 6.3); x.fill(); }
  x.fillStyle = '#ffffff';
  for (let i = 0; i < 30; i++) { x.beginPath(); x.arc(rng() * 256, rng() * 256, 1 + rng() * 2, 0, 6.3); x.fill(); }
  snowPattern = ctx.createPattern(c, 'repeat');
}

let safeEl = null, safeCache = null, safeAt = 0;
function safeInsets() {
  const now = performance.now();
  if (safeCache && now - safeAt < 500) return safeCache;
  safeAt = now; safeEl = safeEl || document.getElementById('safe');
  if (!safeEl) return (safeCache = { l: 0, r: 0, t: 0, b: 0 });
  const cs = getComputedStyle(safeEl), f = (v) => Math.round(parseFloat(v) || 0);
  return (safeCache = { l: f(cs.paddingLeft), r: f(cs.paddingRight), t: f(cs.paddingTop), b: f(cs.paddingBottom) });
}
function beginFrame(ctx, canvas) {
  // dpr capped at 2: a 3x iPhone canvas costs 2.25x the pixels for detail nobody can see
  const dpr = Math.min(CONFIG.visual.low ? 1.5 : 2, window.devicePixelRatio || 1), W = window.innerWidth, H = window.innerHeight;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    safeCache = null; window.scrollTo(0, 0);       // rotated: re-measure the notch / home-bar margins
  }
  if (UI.rotT === undefined) { UI.rotT = 0; window.addEventListener('orientationchange', () => { safeCache = null; setTimeout(() => { safeCache = null; }, 350); }); }
  // keep everything clear of the notch / rounded corners / home bar (iPhone safe area)
  const sa = safeInsets(), w = W - sa.l - sa.r, h = H - sa.t - sa.b;
  UI.w = w; UI.h = h; UI.dpr = dpr; UI.ox = sa.l; UI.oy = sa.t; UI.dox = sa.l * dpr; UI.doy = sa.t * dpr;
  UI.s = clamp(Math.min(w, h) / 700, 0.8, 1.4);   // UI scale
  UI.z = clamp(Math.min(w, h) / 640, 0.7, 1.25);  // world zoom
  UI.prevButtons = UI.buttons; UI.buttons = [];   // taps are tested against last frame's buttons
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (UI.sealed) { ctx.restore(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }      // V27: let go of the last frame's edge, so the notch margins are painted fresh every frame (they were painted once, and anything drawn there stayed)
  UI.sealed = !!(sa.l || sa.t || sa.r || sa.b); if (UI.sealed) ctx.save();
  if (UI.sealed) { ctx.fillStyle = '#071423'; ctx.fillRect(0, 0, W, H); ctx.translate(sa.l, sa.t); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); }
  if (!snowPattern) makeSnow(ctx);
}

function text(ctx, str, x, y, size, color, align, bold) {
  ctx.font = (bold === false ? '' : 'bold ') + Math.round(size * UI.s) + 'px system-ui, Arial, sans-serif';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size * UI.s * 0.2); ctx.strokeStyle = 'rgba(10,25,45,0.85)';
  ctx.strokeText(str, x, y); ctx.fillStyle = color || '#fff'; ctx.fillText(str, x, y);
}
// V25: the same, but shrunk until it fits into maxW
function fit(ctx, str, x, y, size, color, align, bold, maxW) {
  ctx.font = (bold === false ? '' : 'bold ') + Math.round(size * UI.s) + 'px system-ui, Arial, sans-serif';
  const w = ctx.measureText(str).width; text(ctx, str, x, y, w > maxW ? size * maxW / w : size, color, align, bold);
}
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function button(ctx, id, label, cx, cy, w, h, color, fs) {
  w *= UI.s; h *= UI.s;
  const x = cx - w / 2, y = cy - h / 2;
  ctx.fillStyle = color || CONFIG.theme.green; rrect(ctx, x, y, w, h, 12 * UI.s); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
  text(ctx, label, cx, cy, fs || 22, '#fff', 'center');
  UI.buttons.push({ id, x, y, w, h });
}
function backdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, UI.h);
  g.addColorStop(0, Theme.xmas ? '#0d2b45' : '#10192b'); g.addColorStop(1, Theme.xmas ? '#1d5a4a' : '#3a2348');
  ctx.fillStyle = g; ctx.fillRect(0, 0, UI.w, UI.h);
  if (!Theme.xmas) { drawDartBackdrop(ctx); return; }
  const rng = mulberry32(99); ctx.fillStyle = 'rgba(255,255,255,0.7)';
  const tt = performance.now() / 1000;
  for (let i = 0; i < 70; i++) {
    const x = rng() * UI.w, sp = 15 + rng() * 25, y = (rng() * UI.h + tt * sp) % UI.h;
    ctx.beginPath(); ctx.arc(x, y, 1 + rng() * 2, 0, 6.3); ctx.fill();
  }
}

// ----------------------------------------------------------------- title ---
// Club logo (Club Z13, Detroit). Drawn on the title, end screen and leaderboard when loaded.
const Z13 = (typeof Image !== 'undefined') ? Object.assign(new Image(), { src: 'assets/z13-logo.jpg' }) : null;
function drawLogo(ctx, cx, cy, size) {
  if (!Z13 || !Z13.complete || !Z13.naturalWidth) return false;
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, size / 2, 0, 6.3); ctx.clip();
  ctx.drawImage(Z13, cx - size / 2, cy - size / 2, size, size); ctx.restore();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(cx, cy, size / 2, 0, 6.3); ctx.stroke();
  return true;
}

function drawTitle(ctx, nameEl) {
  backdrop(ctx);
  const s = UI.s, wide = UI.w > UI.h * 1.25 && UI.h < 620;   // short landscape phone: two columns
  const hard = Meta.mode === 'hardcore', ch = Meta.charDef(Meta.selected()), st = stageById(Meta.stage());
  const L = wide ? UI.w * 0.3 : UI.w / 2, R = wide ? UI.w * 0.7 : UI.w / 2;
  const tight = !wide && UI.h < 660 * s + (Resume.peek() ? 60 * s : 0);         // V25: small upright phones: less air, so the last button stays on the screen
  let y = wide ? UI.h * 0.12 : tight ? 40 * s : UI.h * 0.08;
  const logo = (wide ? 70 : tight ? 48 : 84) * s;
  if (drawLogo(ctx, L, y + logo / 2, logo)) y += logo + 8 * s;
  text(ctx, Theme.xmas ? 'HvZ' : 'CLUB Z13', L, y + 22 * s, wide ? 44 : 52, CONFIG.theme.gold, 'center'); y += 56 * s;
  text(ctx, Theme.xmas ? 'CHRISTMAS SURVIVORS' : 'SURVIVORS', L, y, wide ? 24 : 28, '#fff', 'center'); y += 26 * s;
  text(ctx, Theme.xmas ? 'Club Z13  -  Detroit' : 'Humans vs Zombies  -  Detroit', L, y, 13, '#ff9ecb', 'center'); y += 22 * s;
  fit(ctx, 'Z13 RUN: a ZTDM match, then 3 stages - beat each boss.', L, y, 13, '#cfe6ff', 'center', false, wide ? 2 * Math.min(L - 6, R - 134 * s - L) : UI.w - 16); y += 34 * s;
  text(ctx, 'Your name', L, y - 6 * s, 13, '#cfe6ff', 'center', false);
  nameEl.style.display = 'block';
  nameEl.style.left = (UI.ox + L - 110 * s) + 'px'; nameEl.style.top = (UI.oy + y + 4 * s) + 'px';
  nameEl.style.width = (220 * s) + 'px'; nameEl.style.fontSize = Math.round(18 * s) + 'px';
  nameEl.placeholder = 'Name + numbers, e.g. Adam27';
  const nk = Meta.key(nameEl.value || ''), mine = (Meta._all().profiles || {})[nk];
  const pin = Meta.name === (nameEl.value || '') ? Meta.pinState : '';
  if (pin === 'new' || pin === 'locked') button(ctx, 'pin', pin === 'new' ? 'SET A PIN TO SAVE ONLINE' : 'NAME HAS A PIN: ENTER IT', L, y + 61 * s, 220, 26, pin === 'new' ? '#33506b' : '#8a5a12', 11);
  else if (pin === 'ok') text(ctx, 'PIN set: your progress is saved online.', L, y + 58 * s, 11, '#bfe9a6', 'center', false);
  else if (Meta.name === (nameEl.value || '') && Meta.remoteTaken && !mine) text(ctx, 'This name already has saved progress. If it is not yours, add some numbers.', L, y + 58 * s, 11, '#ffd166', 'center', false);
  else text(ctx, 'Add numbers to your name to keep your progress yours.', L, y + 58 * s, 11, '#9fc4e8', 'center', false);
  y += (pin === 'new' || pin === 'locked' ? 88 : 76) * s;
  const best = Store.getBest();
  if (wide) {
    if (best) text(ctx, 'Best: ' + fmtTime(best.sec) + (best.win ? ' (WIN)' : '') + ' - ' + best.name, L, y + 6 * s, 13, CONFIG.theme.gold, 'center');
    y = UI.h * 0.12;
  }
  button(ctx, 'news', CONFIG.version + " - WHAT'S NEW", UI.w - 78 * s, 22 * s, 140, 28, '#33506b', 11);
  button(ctx, 'bug', 'REPORT A BUG', 66 * s, 22 * s, 116, 28, '#33506b', 11);
  const bx = R, sv = Resume.peek();
  if (sv) { button(ctx, 'resumerun', 'RESUME RUN', bx, y + 18 * s, 250, 42, CONFIG.theme.green, 20); text(ctx, sv.label + (sv.name ? ' - ' + sv.name : ''), bx, y + 49 * s, 11, '#bfe9a6', 'center', false); y += 60 * s; }
  else if (Resume.note) { text(ctx, Resume.note, bx, y, 11, '#ffd166', 'center', false); y += 12 * s; }
  button(ctx, 'story', 'Z13 RUN', bx, y + 24 * s, 250, 50, CONFIG.theme.red); y += 56 * s;
  button(ctx, 'stages', 'CLASSIC', bx - 64 * s, y + 18 * s, 122, 36, '#8a2a3a', 14);   // Classic: pick a map first
  button(ctx, 'zdtm', 'ZTDM', bx + 64 * s, y + 18 * s, 122, 36, '#5a1a6a', 14); y += 42 * s;
  button(ctx, 'mode', hard ? 'MODE: HARDCORE' : 'MODE: NORMAL', bx, y + 18 * s, 250, 36, hard ? '#7a1a1a' : '#2c6e49', 16); y += 40 * s;
  text(ctx, (hard ? 'Hardcore: no Brain upgrades, limited darts.  ' : '') + 'Playing as ' + ch.name + '  |  Brains: ' + (Meta.p ? Meta.p.brains : 0), bx, y + 4 * s, 12, hard ? '#ff9a9a' : '#bfe9a6', 'center', false); y += 18 * s;
  button(ctx, 'workshop', 'UPGRADES', bx - 64 * s, y + 18 * s, 122, 36, '#6b4a9a', 14);
  button(ctx, 'chars', 'CHARACTERS', bx + 64 * s, y + 18 * s, 122, 36, '#6b4a9a', 14); y += 42 * s;
  button(ctx, 'board', 'LEADERBOARD', bx - 64 * s, y + 18 * s, 122, 36, CONFIG.theme.green, 14); button(ctx, 'options', 'SETTINGS', bx + 64 * s, y + 18 * s, 122, 36, '#33506b', 14);   // V19: settings for everyone
  y += 46 * s;
  if (Settings.tampered()) {                          // leftover custom settings from an older version
    text(ctx, 'Custom settings are on - scores will NOT count toward the leaderboard', bx, y + 2 * s, 12, '#ff5a5a', 'center');
    button(ctx, 'sresetall', 'RESET TO NORMAL SETTINGS', bx, y + 26 * s, 250, 28, '#8a2a2a', 12); y += 58 * s;
  }
  if (!(window.matchMedia && matchMedia('(display-mode: standalone)').matches) && !navigator.standalone && y + 28 * s < UI.h) { button(ctx, 'homeapp', 'ADD TO HOME SCREEN', bx, y + 14 * s, 250, 28, '#33506b', 12); y += 34 * s; }
  if (!wide && best) { text(ctx, 'Best: ' + fmtTime(best.sec) + (best.win ? ' (HUMANS WIN)' : '') + ' - ' + best.name, bx, y + 4 * s, 14, CONFIG.theme.gold, 'center'); y += 24 * s; }
  const lines = Pad.active ? ['Left stick moves, left trigger sprints. Right stick aims, right trigger shoots.', 'Which button does what: SETTINGS > Controller.'] : Input.isTouch
    ? ['Drag to move (push to the edge to SPRINT). Blasters auto-fire.', 'FIRE = manual shot, SPECIAL = character move.']
    : ['WASD / arrows move, SHIFT sprints. Blasters fire automatically.', 'Q = throw a sock.  R = reload.  E = special (find a gold star).  Space / click = manual shot.'];
  if (y + lines.length * 18 * s < UI.h - 4) lines.forEach((l, i) => fit(ctx, l, bx, y + 6 * s + i * 18 * s, 12, '#9fc4e8', 'center', false, 2 * Math.min(bx, UI.w - bx) - 12));
}

// -------------------------------------------------------------- leaderboard
function drawBoard(ctx, displayMode, mode) {
  backdrop(ctx);
  mode = mode || 'hardcore';
  const isEv = mode === 'event', isRun = mode === 'run' || isEv;
  if (displayMode && isEv) Seed.filter = Seed.urlSeed || null;   // projector: the event in the link (no typing box)
  const cx = UI.w / 2, s = UI.s, B = Store.board(mode);
  text(ctx, isEv ? 'Z13 EVENT' : 'LEADERBOARD', cx, UI.h * 0.09, 40, isEv ? '#ff5a5a' : CONFIG.theme.gold, 'center');
  text(ctx, B.source + (isEv ? ' - ' + (Seed.filter ? 'event ' + Seed.filter : 'all event seeds') + ', best score per player' : isRun ? ' - ' + CONFIG.version + ' Z13 Run, best score per player' : ' - ' + CONFIG.version + ' classic, ranked by points'), cx, UI.h * 0.09 + 30 * s, 13, '#cfe6ff', 'center', false);
  const tw = Math.min(112, (UI.w / s - 24) / 4 - 6), tg = (tw + 8) * s;
  button(ctx, 'bm:ev', 'EVENT', cx - tg * 1.5, UI.h * 0.09 + 62 * s, tw, 34, isEv ? '#a30f27' : '#33506b', 13);
  button(ctx, 'bm:run', 'CAMPAIGN', cx - tg * 0.5, UI.h * 0.09 + 62 * s, tw, 34, mode === 'run' ? '#a30f27' : '#33506b', 13);
  button(ctx, 'bm:up', 'CLASSIC', cx + tg * 0.5, UI.h * 0.09 + 62 * s, tw, 34, mode === 'upgrades' ? '#2c6e49' : '#33506b', 13);
  button(ctx, 'bm:hc', 'HARDCORE', cx + tg * 1.5, UI.h * 0.09 + 62 * s, tw, 34, mode === 'hardcore' ? '#7a1a1a' : '#33506b', 13);
  const sEl = document.getElementById('seed');        // campaign: type a seed to filter (the event), or step through seeds best-first
  if (isRun && !displayMode) {
    sEl.placeholder = 'type a seed (empty = all)';
    sEl.style.display = 'block'; sEl.style.left = (UI.ox + cx - 175 * s) + 'px'; sEl.style.top = (UI.oy + UI.h * 0.09 + 86 * s) + 'px';
    sEl.style.width = (210 * s) + 'px'; sEl.style.fontSize = Math.round(13 * s) + 'px'; sEl.style.padding = Math.round(3 * s) + 'px 6px';
    button(ctx, 'bm:seed', isEv ? 'NEXT EVENT' : 'NEXT BEST SEED', cx + 105 * s, UI.h * 0.09 + 100 * s, 130, 26, '#6b4a9a', 11);
    Seed.filter = Seed.clean(sEl.value) || null;
  } else sEl.style.display = 'none';
  const rowH = Math.min(46 * s, (UI.h * 0.62) / Math.max(CONFIG.leaderboard.maxEntries, B.entries.length)), y0 = UI.h * 0.09 + (isRun ? 126 : 112) * s;
  const evQR = isEv && Seed.isEvent(Seed.urlSeed), qrOn = displayMode && (evQR || UI.w > 700), qW = qrOn ? Math.min(UI.h * 0.3, 240 * s) + 40 : 0;   // projector QR sits on the right
  const colW = Math.min(620 * s, UI.w - 30 - qW), x0 = qrOn ? 15 + Math.max(0, (UI.w - qW - 30 - colW) / 2) : cx - colW / 2;
  if (!B.entries.length) text(ctx, 'No scores yet. Be the first!', cx, y0 + 40, 22, '#fff', 'center');
  const narrowB = colW < 480 * Math.max(1, s * 0.8);
  let place = 0;
  B.entries.forEach((e, row) => {
    const y = y0 + row * rowH, i = e.dev ? -1 : place++;    // V27: dev runs are listed, but take no place
    ctx.fillStyle = row % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.12)'; ctx.fillRect(x0, y - rowH / 2 + 2, colW, rowH - 4);
    const col = i === 0 ? CONFIG.theme.gold : e.dev ? '#b9c4d2' : '#fff', fs = Math.min(24, rowH / s * 0.55);
    text(ctx, e.dev ? '\u2013' : (i + 1) + '.', x0 + 12, y, fs, col);
    if (i === 0) {                                     // the top score wears the crown
      const k = fs * s * 0.5, x = x0 + 46 * s, yy = y - fs * s * 0.15;
      ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#7a5200'; ctx.lineWidth = 1.5; ctx.beginPath();
      ctx.moveTo(x - k, yy + k * 0.6); ctx.lineTo(x - k, yy - k * 0.5); ctx.lineTo(x - k * 0.5, yy); ctx.lineTo(x, yy - k * 0.8); ctx.lineTo(x + k * 0.5, yy); ctx.lineTo(x + k, yy - k * 0.5); ctx.lineTo(x + k, yy + k * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff3b3b'; ctx.beginPath(); ctx.arc(x, yy + k * 0.15, k * 0.18, 0, 6.3); ctx.fill();
    }
    const nm = e.name.length > (narrowB ? 10 : 16) ? e.name.slice(0, narrowB ? 9 : 15) + '.' : e.name;
    const flat = rowH < 30, sd = isRun && e.seed && !flat;      // V25: low rows (a phone held sideways) have one line each
    const ny = y - (sd ? fs * 0.18 * s : 0), nmax = colW * (narrowB ? 0.6 : 0.42) - 68 * s, tagW = e.dev ? fs * 2 * s : 0; fit(ctx, nm, x0 + 60 * s, ny, fs, col, 'left', true, nmax - tagW);
    if (e.dev) { const used = Math.min(ctx.measureText(nm).width, nmax - tagW); text(ctx, 'DEV', x0 + 60 * s + used + fs * 0.35 * s, ny, fs * 0.72, '#ff9a3c', 'left'); }
    if (sd) text(ctx, 'seed ' + e.seed, x0 + 60 * s, y + fs * 0.42 * s, fs * 0.42, '#c9a6ff', 'left', false);
    text(ctx, isRun || e.pts !== undefined ? (isRun ? e.sec : e.pts) + ' pts' + (e.hard && narrowB ? '  HC' : '') : fmtTime(e.sec), x0 + colW * (narrowB ? 0.6 : 0.42), y, fs, col);
    if (narrowB) return;   // phones: rank, name, score only
    text(ctx, (e.win ? 'WIN  ' : '') + (e.hard ? 'HC' : ''), x0 + colW * 0.6, y, fs * 0.62, col);
    if (flat) fit(ctx, Meta.charDef(e.char || 'survivor').name + '  ' + (isRun ? 'S' + (e.reached || 1) : ''), x0 + colW * 0.71, y, Math.max(fs * 0.7, 9 / s), '#bfe9a6', 'left', false, colW * 0.29 - 62 * s);
    else {
      text(ctx, (Meta.charDef(e.char || 'survivor').name), x0 + colW * 0.71, y - fs * 0.3 * s, fs * 0.6, '#bfe9a6', 'left', false);
      text(ctx, isRun ? 'Stage ' + (e.reached || 1) : stageById(e.stage || 'yard').name, x0 + colW * 0.71, y + fs * 0.35 * s, fs * 0.5, '#9fc4e8', 'left', false);
    }
    text(ctx, isRun ? fmtTime(e.hs || 0) : (e.tagged || 0) + ' tags', x0 + colW - 12, y, fs * 0.8, '#cfe6ff', 'right');
  });
  if (!displayMode) button(ctx, 'title', 'BACK', UI.h < 520 ? 62 * s : cx, UI.h < 520 ? 34 * s : UI.h - 50 * s, UI.h < 520 ? 104 : 200, 46, CONFIG.theme.red);
  else {
    // projector extras: club logo, the join address and the latest finished runs
    const lg = Math.min(130 * s, UI.h * 0.16);
    if (UI.w > 700) { drawLogo(ctx, 18 + lg / 2, 14 + lg / 2, lg); drawLogo(ctx, UI.w - 18 - lg / 2, 14 + lg / 2, lg); }
    const url = (CONFIG.event && CONFIG.event.joinUrl) || (location.host + location.pathname).replace(/index\.html$/, '') + (CONFIG.stages.unlockAll ? '?event' : '');
    if (qrOn) {          // scan to play: this exact event on event night, otherwise the regular game (V17)
      const link = evQR ? Seed.link(Seed.urlSeed) : /^https?:/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname) ? location.origin + location.pathname.replace(/index\.html$/, '') + (CONFIG.stages.unlockAll ? '?event' : '') : 'https://' + url.replace(/\/?$/, '/'), q = Math.min(UI.h * 0.3, 240 * s), qx = UI.w - q / 2 - 20, qy = UI.h - q / 2 - 70 * s;
      QR.draw(ctx, link, qx, qy, q);
      text(ctx, 'SCAN TO PLAY', qx, qy - q / 2 - 12 * s, 16, CONFIG.theme.gold, 'center');
      text(ctx, evQR ? 'EVENT CODE  ' + Seed.urlSeed : 'PLAY ON YOUR PHONE:  ' + url, cx, UI.h - 52 * s, 20, '#fff3a0', 'center');
    } else text(ctx, 'PLAY ON YOUR PHONE:  ' + url, cx, UI.h - 52 * s, 20, '#fff3a0', 'center');
    const R = (Store.remote && Store.remote.recent) || [];
    if (R.length && UI.w > 1100 && !evQR) {
      const rx = x0 + colW + 24 * s, rw = UI.w - rx - 16;
      if (rw > 170) {
        text(ctx, 'JUST IN', rx, y0 - 26 * s, 16, CONFIG.theme.gold);
        R.slice(0, Math.max(0, Math.floor((UI.h - Math.min(UI.h * 0.3, 240 * s) - 110 * s - y0) / (34 * s)))).forEach((e, i) => { const yy = y0 + i * 34 * s; text(ctx, e.name + (e.dev ? '  DEV' : ''), rx, yy, 15, e.dev ? '#ffb36b' : '#fff'); text(ctx, e.kind ? e.sec + ' pts RUN' : fmtTime(e.sec) + ' ' + (e.mode === 'upgrades' ? 'UPG' : 'HC'), rx, yy + 15 * s, 12, '#9fc4e8', 'left', false); });
      }
    }
    text(ctx, 'Tap anywhere to open the game', cx, UI.h - 24 * s, 13, '#9fc4e8', 'center', false);
  }
}

// ------------------------------------------------------------------ world --
function hat(ctx, x, y, r, color) {
  if (!Theme.xmas) return;
  ctx.fillStyle = color || CONFIG.theme.red;
  ctx.beginPath(); ctx.moveTo(x - r * 0.85, y - r * 0.35); ctx.lineTo(x + r * 0.85, y - r * 0.35); ctx.lineTo(x + r * 0.4, y - r * 1.9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(x - r * 0.9, y - r * 0.5, r * 1.8, r * 0.3);
  ctx.beginPath(); ctx.arc(x + r * 0.4, y - r * 1.9, r * 0.28, 0, 6.3); ctx.fill();
}
function disc(ctx, x, y, r, fill, stroke) {
  ctx.beginPath(); ctx.arc(x, y, r > 0 ? r : 0, 0, 6.3); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke(); }
}

// ---- shared drawing helpers ----
function shadow(ctx, x, y, r, k) {
  if (CONFIG.lighting.darkness > 0.85) return;
  ctx.fillStyle = 'rgba(10,25,50,' + (0.24 * (k || 1)) + ')';
  ctx.beginPath(); ctx.ellipse(x + r * 0.25, y + r * 0.6, r * 1.05, r * 0.55, 0, 0, 6.3); ctx.fill();
}
function shade(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.32, r * 0.55, 0, 6.3); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,30,0.12)'; ctx.beginPath(); ctx.arc(x + r * 0.35, y + r * 0.4, r * 0.55, 0, 6.3); ctx.fill();
}
// Arms holding a foam blaster out front.
function armsGun(ctx, x, y, r, a, sleeve, moab, band, noArms, gun, kick) {
  if (UI.noGuns) return;                             // dart sweep: blasters are put away
  const c = Math.cos(a), s = Math.sin(a), px = -s, py = c;
  ctx.lineCap = 'round'; ctx.lineWidth = r * 0.34; ctx.strokeStyle = sleeve;
  if (!noArms) for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + px * k * r * 0.8, y + py * k * r * 0.8); ctx.lineTo(x + c * r * 1.15 + px * k * r * 0.2, y + s * r * 1.15 + py * k * r * 0.2); ctx.stroke(); }
  if (band && !noArms) {                            // orange bandana tied round each upper arm
    ctx.strokeStyle = band; ctx.lineWidth = r * 0.5;
    for (const k of [-1, 1]) { const bx = x + px * k * r * 0.82 + c * r * 0.3, by = y + py * k * r * 0.82 + s * r * 0.3; ctx.beginPath(); ctx.moveTo(bx - c * 2, by - s * 2); ctx.lineTo(bx + c * 2.5, by + s * 2.5); ctx.stroke(); }
  }
  if (gun && typeof BLASTERS !== 'undefined' && BLASTERS.has(gun)) {   // pixel-art blaster in the hands
    const k = r >= 12 ? 2 : 1.5, hx = x + c * r * 0.35, hy = y + s * r * 0.35 + 5;
    BLASTERS.draw(ctx, gun, hx, hy, a, k, kick || 0, (kick || 0) > 0.15);
    ctx.lineCap = 'butt'; return;
  }
  const L = moab ? 22 : 15;
  ctx.lineWidth = r * (moab ? 0.55 : 0.42); ctx.strokeStyle = '#2b2f36'; ctx.beginPath(); ctx.moveTo(x + c * r * 0.8, y + s * r * 0.8); ctx.lineTo(x + c * (r + L), y + s * (r + L)); ctx.stroke();
  ctx.lineWidth = r * 0.42; ctx.strokeStyle = '#ff7a00'; ctx.beginPath(); ctx.moveTo(x + c * (r + L - 3), y + s * (r + L - 3)); ctx.lineTo(x + c * (r + L), y + s * (r + L)); ctx.stroke();
  ctx.lineCap = 'butt';
}
// Zombie arms stretched out in front.
function zombieArms(ctx, z, a, color) {
  const c = Math.cos(a), s = Math.sin(a), px = -s, py = c, r = z.r;
  ctx.lineCap = 'round'; ctx.lineWidth = r * 0.3; ctx.strokeStyle = color;
  for (const k of [-1, 1]) {
    const hx = z.x + c * r * 1.5 + px * k * r * 0.35, hy = z.y + s * r * 1.5 + py * k * r * 0.35;
    ctx.beginPath(); ctx.moveTo(z.x + px * k * r * 0.75, z.y + py * k * r * 0.75); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(hx, hy, r * 0.22, 0, 6.3); ctx.fill();
  }
  ctx.lineCap = 'butt';
}

const BULB_COLORS = ['#ff3b3b', '#ffd166', '#3b9bff', '#3dd9a0', '#ff8cf0'];
function treeBulbs(o) {
  if (o.bulbs) return o.bulbs;
  const b = [], rng = mulberry32(Math.floor(o.x * 7 + o.y * 13));
  for (let j = 0; j < 3; j++) {
    const w = o.r * (1.5 - j * 0.35), y = o.y + o.r * 0.6 - j * o.r * 0.7;
    for (let i = 0; i < 3; i++) {
      const u = (i - 1) * 0.62 + (rng() - 0.5) * 0.15;
      b.push({ x: o.x + u * w, y: y - o.r * (0.12 + (1 - Math.abs(u)) * 0.38), c: BULB_COLORS[Math.floor(rng() * 5)], ph: rng() * 6.28 });
    }
  }
  return (o.bulbs = b);
}

function drawObstacle(ctx, o, t) {
  if (o.temp !== undefined && o.temp < 2.5 && Math.floor(t * 8) % 2) ctx.globalAlpha = 0.45;
  if (drawProp(ctx, o)) { ctx.globalAlpha = 1; return; }
  if (!Theme.xmas && drawPlainObstacle(ctx, o, t)) { ctx.globalAlpha = 1; return; }
  if (drawStageObstacle(ctx, o, t)) { ctx.globalAlpha = 1; return; }
  if (o.kind === 'tree') {
    shadow(ctx, o.x + o.r * 0.3, o.y + o.r * 0.55, o.r * 1.45, 1.1);
    ctx.fillStyle = '#4a2f17'; ctx.fillRect(o.x - 5, o.y + o.r * 0.4, 10, o.r * 0.9);
    for (let i = 0; i < 3; i++) {
      const w = o.r * (1.5 - i * 0.35), y = o.y + o.r * 0.6 - i * o.r * 0.7, top = y - o.r * 1.0;
      ctx.fillStyle = i % 2 ? '#0f7f58' : '#0a6447';
      ctx.beginPath(); ctx.moveTo(o.x - w, y); ctx.lineTo(o.x + w, y); ctx.lineTo(o.x, top); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.moveTo(o.x - w, y); ctx.lineTo(o.x, y); ctx.lineTo(o.x, top); ctx.closePath(); ctx.fill();   // lit side
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.moveTo(o.x + w, y); ctx.lineTo(o.x, y); ctx.lineTo(o.x, top); ctx.closePath(); ctx.fill();         // shaded side
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath();                                                     // snow on the branch edge
      for (let k = 0; k <= 4; k++) { const u = -1 + k * 0.5; const px = o.x + u * w * 0.95, py = y - 2 + (k % 2) * 3; if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.moveTo(o.x - w * 0.22, top + o.r * 0.32); ctx.lineTo(o.x + w * 0.22, top + o.r * 0.32); ctx.lineTo(o.x, top); ctx.closePath(); ctx.fill();   // snow cap
    }
    ctx.fillStyle = CONFIG.theme.gold; ctx.beginPath(); ctx.arc(o.x, o.y - o.r * 1.5, 4.5, 0, 6.3); ctx.fill();
    for (const b of treeBulbs(o)) {                                  // string lights
      const k = 0.55 + 0.45 * Math.sin(t * 3 + b.ph);
      ctx.globalAlpha = 0.45 + 0.55 * k; ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, b.y, 3.2, 0, 6.3); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(b.x - 0.8, b.y - 0.8, 1, 0, 6.3); ctx.fill();
    }
  } else if (o.kind === 'snowman') {
    shadow(ctx, o.x, o.y + o.r * 0.3, o.r * 1.1, 1.1);
    disc(ctx, o.x, o.y + o.r * 0.2, o.r, '#fff', '#b8cde0'); shade(ctx, o.x, o.y + o.r * 0.2, o.r);
    disc(ctx, o.x, o.y - o.r * 0.9, o.r * 0.62, '#fff', '#b8cde0'); shade(ctx, o.x, o.y - o.r * 0.9, o.r * 0.62);
    ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';                                        // stick arms
    ctx.beginPath(); ctx.moveTo(o.x - o.r * 0.9, o.y); ctx.lineTo(o.x - o.r * 1.7, o.y - o.r * 0.7); ctx.moveTo(o.x + o.r * 0.9, o.y); ctx.lineTo(o.x + o.r * 1.7, o.y - o.r * 0.6); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#c8102e'; ctx.fillRect(o.x - o.r * 0.6, o.y - o.r * 0.42, o.r * 1.2, o.r * 0.2);                // scarf
    for (let i = 0; i < 3; i++) disc(ctx, o.x, o.y - o.r * 0.1 + i * o.r * 0.28, 2, '#222');                        // buttons
    ctx.fillStyle = '#222'; ctx.fillRect(o.x - o.r * 0.5, o.y - o.r * 1.52, o.r, o.r * 0.14); ctx.fillRect(o.x - o.r * 0.32, o.y - o.r * 1.95, o.r * 0.64, o.r * 0.46);   // top hat
    disc(ctx, o.x - 4, o.y - o.r * 1.0, 2, '#222'); disc(ctx, o.x + 4, o.y - o.r * 1.0, 2, '#222');
    ctx.fillStyle = '#f77f00'; ctx.beginPath(); ctx.moveTo(o.x, o.y - o.r * 0.85); ctx.lineTo(o.x + 11, o.y - o.r * 0.78); ctx.lineTo(o.x, o.y - o.r * 0.72); ctx.fill();
  } else if (o.kind === 'gifts') {
    ctx.fillStyle = 'rgba(10,25,50,0.25)'; ctx.fillRect(o.x + 7, o.y + 8, o.w, o.h);
    ctx.fillStyle = '#c8102e'; ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = '#0b6e4f'; ctx.fillRect(o.x + o.w * 0.08, o.y + o.h * 0.1, o.w * 0.34, o.h * 0.8);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(o.x, o.y, o.w, o.h * 0.18);                              // lid highlight
    ctx.fillStyle = CONFIG.theme.gold; ctx.fillRect(o.x + o.w / 2 - 5, o.y, 10, o.h); ctx.fillRect(o.x, o.y + o.h / 2 - 5, o.w, 10);
    const bx = o.x + o.w / 2, by = o.y + o.h / 2;                                                                    // bow
    ctx.fillStyle = '#ffdf8a'; ctx.beginPath(); ctx.ellipse(bx - 9, by - 4, 9, 5, -0.5, 0, 6.3); ctx.ellipse(bx + 9, by - 4, 9, 5, 0.5, 0, 6.3); ctx.fill(); disc(ctx, bx, by - 3, 4, '#e0a92c');
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(o.x - 2, o.y - 3, o.w + 4, 5);                           // snow on top
    ctx.strokeStyle = '#7a0a1c'; ctx.lineWidth = 2; ctx.strokeRect(o.x, o.y, o.w, o.h);
  } else { // candy cane fence with posts
    ctx.fillStyle = 'rgba(10,25,50,0.22)'; ctx.fillRect(o.x + 5, o.y + 6, o.w, o.h);
    ctx.fillStyle = '#fff'; ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = '#c8102e';
    if (o.w > o.h) for (let x = 0; x < o.w; x += 28) ctx.fillRect(o.x + x, o.y, 14, o.h);
    else for (let y = 0; y < o.h; y += 28) ctx.fillRect(o.x, o.y + y, o.w, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; if (o.w > o.h) ctx.fillRect(o.x, o.y, o.w, 4); else ctx.fillRect(o.x, o.y, 4, o.h);
    ctx.strokeStyle = '#8a1126'; ctx.lineWidth = 2; ctx.strokeRect(o.x, o.y, o.w, o.h);
  }
  ctx.globalAlpha = 1;
}

// Foam dart: red body, green tip. len = total length in world px.
// Invictus FORM VOLTRON: five lions' colours spin around him, with magnet lines to the squad
const VOLTRON = ['#1a1a1a', '#e0262b', '#2ecc40', '#2b6dff', '#ffd400'];
function drawVoltronAura(ctx, g, p, t) {
  const k = clamp(g.rallyT / 0.4, 0, 1) * clamp(((g.rallyMax || 6) - g.rallyT) / 0.25 + 0.3, 0, 1), R = 40 + Math.sin(t * 6) * 3;
  ctx.save(); ctx.globalAlpha = 0.55 * k;
  for (const h of g.humans) if (!h.dead && h.state === 'active' && h.rallySlot !== undefined && Math.hypot(h.x - p.x, h.y - p.y) < 500) {
    const ci = Math.floor(h.rallySlot * 5 / 6.283) % 5; ctx.strokeStyle = ci === 0 ? '#9aa3ad' : VOLTRON[ci];
    ctx.lineWidth = 2; ctx.setLineDash([4, 6]); ctx.lineDashOffset = -t * 40;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(h.x, h.y); ctx.stroke();
  }
  ctx.setLineDash([]); ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {                       // five spinning arcs: black, red, green, blue, yellow
    const a0 = t * 2.4 + i * 1.2566;
    ctx.globalAlpha = 0.85 * k; ctx.lineWidth = 7; ctx.strokeStyle = VOLTRON[i];
    ctx.beginPath(); ctx.arc(p.x, p.y, R, a0, a0 + 0.95); ctx.stroke();
    ctx.globalAlpha = 0.35 * k; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(p.x, p.y, R, a0 + 0.2, a0 + 0.75); ctx.stroke();
  }
  ctx.globalAlpha = 0.18 * k; ctx.fillStyle = '#ffd400'; ctx.beginPath(); ctx.arc(p.x, p.y, R - 6, 0, 6.3); ctx.fill();
  ctx.restore();
}
// ZTDM: a coloured ring on the ground under each human (brighter, doubled for your own team)
function teamRing(ctx, x, y, r, team, mine, t) {
  const col = TEAM[team].color;
  ctx.globalAlpha = mine ? 0.9 : 0.6; ctx.strokeStyle = col; ctx.lineWidth = mine ? 3 : 2;
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.75, r * 1.15, r * 0.5, 0, 0, 6.3); ctx.stroke();
  if (mine) { ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 4); ctx.beginPath(); ctx.ellipse(x, y + r * 0.75, r * 1.45, r * 0.65, 0, 0, 6.3); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
function dartShape(ctx, x, y, a, len) {
  len = len || CONFIG.darts.length;
  const c = Math.cos(a), sn = Math.sin(a), h = len / 2, tip = len * 0.3;
  ctx.lineCap = 'butt'; ctx.lineWidth = CONFIG.darts.width;
  ctx.strokeStyle = '#d62828'; ctx.beginPath(); ctx.moveTo(x - c * h, y - sn * h); ctx.lineTo(x + c * (h - tip), y + sn * (h - tip)); ctx.stroke();
  ctx.strokeStyle = '#2ecc40'; ctx.beginPath(); ctx.moveTo(x + c * (h - tip), y + sn * (h - tip)); ctx.lineTo(x + c * h, y + sn * h); ctx.stroke();
}

// V17: many darts at once: one stroke per colour instead of two per dart
function dartsShape(ctx, list, size) {
  if (!list.length) return;
  const h = CONFIG.darts.length / 2 * (size || 1), m = h - CONFIG.darts.length * 0.3; ctx.lineCap = 'butt'; ctx.lineWidth = CONFIG.darts.width;
  for (const [col, a, b] of [['#d62828', -h, m], ['#2ecc40', m, h]]) {
    ctx.strokeStyle = col; ctx.beginPath();
    for (const d of list) { const an = d.a !== undefined ? d.a : Math.atan2(d.vy, d.vx), c = Math.cos(an), s = Math.sin(an); ctx.moveTo(d.x + c * a, d.y + s * a); ctx.lineTo(d.x + c * b, d.y + s * b); }
    ctx.stroke();
  }
}

function drawDecor(ctx, d) {
  if (!Theme.xmas && drawPlainDecor(ctx, d)) return;
  if (drawStageDecor(ctx, d)) return;
  if (d.kind === 'mound') {
    ctx.fillStyle = 'rgba(120,150,185,0.25)'; ctx.beginPath(); ctx.ellipse(d.x + 3, d.y + 4, 26 * d.s, 11 * d.s, d.a * 0.2, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 24 * d.s, 10 * d.s, d.a * 0.2, 0, 6.3); ctx.fill();
  } else if (d.kind === 'bush') {
    shadow(ctx, d.x, d.y + 2, 11 * d.s, 0.9);
    for (let i = 0; i < 3; i++) disc(ctx, d.x + (i - 1) * 7 * d.s, d.y + (i % 2) * 3, 8 * d.s, i === 1 ? '#0f7f58' : '#0a6447');
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(d.x, d.y - 5 * d.s, 10 * d.s, 3.5 * d.s, 0, 0, 6.3); ctx.fill();
  } else if (d.kind === 'stake') {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(d.x, d.y + 8); ctx.lineTo(d.x, d.y - 10); ctx.arc(d.x + 5, d.y - 10, 5, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = '#c8102e'; ctx.setLineDash([4, 5]); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
  } else {
    shadow(ctx, d.x, d.y, 9 * d.s, 0.8); ctx.fillStyle = '#7d8794'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 9 * d.s, 6 * d.s, d.a, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(d.x, d.y - 3 * d.s, 7 * d.s, 2.5 * d.s, d.a, 0, 6.3); ctx.fill();
  }
}

function drawPrints(ctx, g, vis) {
  ctx.fillStyle = Theme.xmas ? 'rgb(70,95,140)' : 'rgb(45,36,22)';                    // V17: plain little rects (they are only 1-3 game pixels), one alpha each
  for (const f of g.prints) {
    const age = g.t - f.t; if (age > 28 || !vis(f.x, f.y, 6)) continue;
    const c = Math.abs(Math.cos(f.a)), sn = Math.abs(Math.sin(f.a)), w = f.r * (0.42 * c + 0.24 * sn), h = f.r * (0.42 * sn + 0.24 * c);
    ctx.globalAlpha = 0.28 * (1 - age / 28); ctx.fillRect(f.x - w, f.y - h, w * 2, h * 2);
  }
  ctx.globalAlpha = 1;
}

// ---- night lighting ----
let lightCanvas = null, lightCtx = null, lightSprite = null; const glowCache = {};
function makeSprite(rgb) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(' + rgb + ',1)'); gr.addColorStop(0.35, 'rgba(' + rgb + ',0.72)'); gr.addColorStop(0.7, 'rgba(' + rgb + ',0.22)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return c;
}
function glowSprite(hex) {
  if (!glowCache[hex]) glowCache[hex] = makeSprite(parseInt(hex.slice(1, 3), 16) + ',' + parseInt(hex.slice(3, 5), 16) + ',' + parseInt(hex.slice(5, 7), 16));
  return glowCache[hex];
}
// V19: darts on the floor only glow where it is really dark (not in the bright gym or factory, and never by daylight)
function dartsGlow(g) { return wxNight(g) * CONFIG.lighting.darkness * ((g.stage && g.stage.dark) || 1) > 0.6; }
function applyLighting(ctx, g, t, vis) {
  const L = CONFIG.lighting, D = Math.min(0.96, wxNight(g) * L.darkness * ((g.stage && g.stage.dark) || 1)); if (D <= 0.02) return;
  const cv = ctx.canvas, z = UI.z, dpr = UI.dpr, p = g.p;
  if (!lightCanvas) { lightCanvas = document.createElement('canvas'); lightCtx = lightCanvas.getContext('2d'); lightSprite = makeSprite('255,255,255'); }
  if (lightCanvas.width !== cv.width || lightCanvas.height !== cv.height) { lightCanvas.width = cv.width; lightCanvas.height = cv.height; }
  const lc = lightCtx, world = [dpr * z, 0, 0, dpr * z, -UI.camX * z * dpr + UI.dox, -UI.camY * z * dpr + UI.doy];
  lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalCompositeOperation = 'source-over'; lc.globalAlpha = 1;
  if (wxNight(g) < 1) lc.clearRect(0, 0, lightCanvas.width, lightCanvas.height);     // by day last frame's shade must not pile up
  lc.fillStyle = 'rgba(6,12,34,' + D + ')'; lc.fillRect(0, 0, lightCanvas.width, lightCanvas.height);
  lc.setTransform(...world); lc.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a) => { lc.globalAlpha = a; lc.drawImage(lightSprite, x - r, y - r, r * 2, r * 2); };
  hole(p.x, p.y, L.playerRadius, 1);
  if (p.kick > 0.5) hole(p.x, p.y, L.playerRadius * 1.25, p.kick * 0.5);       // muzzle flash lights up a bit more
  for (const h of g.humans) if (vis(h.x, h.y, L.allyRadius)) hole(h.x, h.y, L.allyRadius, h.state === 'tagged' ? 0.4 : 0.9);
  for (const o of g.obstacles) if (o.kind === 'tree' && !o.pine && !o.cane && vis(o.x, o.y, L.treeRadius)) hole(o.x, o.y - o.r * 0.6, L.treeRadius, Theme.xmas ? 0.85 : 0.5);
  for (const pr of g.presents) if (vis(pr.x, pr.y, L.presentRadius)) hole(pr.x, pr.y, L.presentRadius, 0.9);
  for (const gem of g.gems) if (vis(gem.x, gem.y, 30)) hole(gem.x, gem.y, 30, 0.6);
  if (g.base) hole(g.base.x, g.base.y, CONFIG.player.baseRadius * 1.5, 0.9);
  vsLights(hole, null, g, vis, t);
  stageLights(hole, null, g, vis, t);
  for (const zb of g.zombies) if (vis(zb.x, zb.y, 40)) hole(zb.x, zb.y, zb.state === 'planted' ? 120 : 36, zb.state === 'planted' ? 0.9 : zb.tucked ? 0.08 : 0.4);
  if (g.zanta) hole(g.zanta.x, g.zanta.y, 190, 0.95);
  if (g.bosses) for (const b of g.bosses) if (!b.hidden && vis(b.x, b.y, 150)) hole(b.x, b.y, 150, 0.9);
  if (dartsGlow(g) && (g.ammoLim || g.zdtm || g.sweep)) for (const d of g.darts) if ((d.mine || g.zdtm || g.sweep) && vis(d.x, d.y, 20)) hole(d.x, d.y, 16, 0.5);   // spent darts glint (ZTDM and sweeps: every dart)
  for (const bl of g.blasts) hole(bl.x, bl.y, bl.r * 2.2, 0.9 * (bl.t / bl.max));
  lc.globalAlpha = 1; lc.globalCompositeOperation = 'source-over';
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(lightCanvas, 0, 0);

  if (wxNight(g) < 0.5) { ctx.globalAlpha = 1; return; }     // by day nothing glows
  // coloured glows on top (additive)
  ctx.setTransform(...world); ctx.globalCompositeOperation = 'lighter';
  const glow = (c, x, y, r, a) => { ctx.globalAlpha = a; ctx.drawImage(glowSprite(c), x - r, y - r, r * 2, r * 2); };
  glow(p.eff.cloak > 0 ? '#4dd2ff' : '#ffc27a', p.x, p.y, p.eff.cloak > 0 ? 170 : 150, p.eff.cloak > 0 ? 0.3 : 0.13);
  if (p.kick > 0.3) glow('#ffd37a', p.x, p.y, 110, p.kick * 0.3);
  if (Theme.xmas) for (const o of g.obstacles) if (o.kind === 'tree' && !o.pine && !o.cane && vis(o.x, o.y, 120)) {
    glow('#ffe2a0', o.x, o.y - o.r * 0.6, o.r * 2.4, 0.1);
    for (const b of treeBulbs(o)) glow(b.c, b.x, b.y, 20, 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(t * 3 + b.ph)));
  }
  for (const pr of g.presents) if (vis(pr.x, pr.y, 60)) glow('#ffd166', pr.x, pr.y, 55, 0.35);
  for (const gem of g.gems) if (vis(gem.x, gem.y, 30)) glow(gem.xp >= 5 ? '#ffd166' : '#3ddc84', gem.x, gem.y, 22, 0.4);
  if (g.base) glow('#6edc5a', g.base.x, g.base.y, CONFIG.player.baseRadius * 1.6, g.phase === 2 && g.p.needBase ? 0.35 : 0.15);
  for (const zb of g.zombies) if (zb.state === 'planted' && vis(zb.x, zb.y, 120)) glow('#ff7a00', zb.x, zb.y, 110, 0.35 + 0.2 * Math.sin(t * 6));
  if (g.zanta) glow('#ff2b2b', g.zanta.x, g.zanta.y, 130, 0.3 + 0.1 * Math.sin(t * 4));
  if (g.bosses) for (const b of g.bosses) if (!b.hidden && vis(b.x, b.y, 120)) glow('#ff7a2a', b.x, b.y, 110, 0.22 + 0.08 * Math.sin(t * 4));
  vsLights(() => {}, glow, g, vis, t);
  stageLights(null, glow, g, vis, t);
  for (const bl of g.blasts) glow('#ffffff', bl.x, bl.y, bl.r * 1.6, 0.35 * (bl.t / bl.max));
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

let flakes = null;
function drawSnowfall(ctx, t) {
  const n = CONFIG.visual.low || !Theme.xmas || drawSnowfall.off ? 0 : CONFIG.visual.snowfall; if (!n) return;
  if (!flakes || flakes.length !== n) { const r = mulberry32(5); flakes = []; for (let i = 0; i < n; i++) flakes.push({ x: r(), y: r(), v: 20 + r() * 50, s: 0.8 + r() * 2.2, d: r() * 6.28 }); }
  ctx.setTransform(UI.dpr, 0, 0, UI.dpr, UI.dox, UI.doy); ctx.fillStyle = '#fff';
  for (const f of flakes) {
    const x = ((f.x * UI.w + t * 14 * f.s + Math.sin(t * 0.8 + f.d) * 22) % UI.w + UI.w) % UI.w, y = (f.y * UI.h + t * f.v) % UI.h;
    ctx.globalAlpha = 0.35 + f.s * 0.2; ctx.fillRect(x - f.s, y - f.s, f.s * 2, f.s * 2);
  }
  ctx.globalAlpha = 1;
}
function drawVignette(ctx) {
  ctx.setTransform(UI.dpr, 0, 0, UI.dpr, UI.dox, UI.doy);
  const g = ctx.createRadialGradient(UI.w / 2, UI.h / 2, Math.min(UI.w, UI.h) * 0.45, UI.w / 2, UI.h / 2, Math.hypot(UI.w, UI.h) * 0.62);
  g.addColorStop(0, 'rgba(0,0,15,0)'); g.addColorStop(1, 'rgba(0,0,15,0.5)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, UI.w, UI.h);
}

// Ammo: pips for small magazines, a bar for big ones. Animated: pips/bar fade out as you fire,
// sweep back in while reloading, and the panel kicks on every shot.
function drawAmmo(ctx, g) {
  const s = UI.s, p = g.p, b = CONFIG.blasters[p.blaster], mag = magOf(g, b);
  const jammed = p.jamT > 0, reloading = !jammed && p.reloadT > 0, prog = reloading ? 1 - p.reloadT / p.reloadTotal : 1;
  const target = reloading ? mag * prog : p.ammo;
  if (Math.abs(UI.ammoDisp - target) > mag + 1) UI.ammoDisp = target;
  UI.ammoDisp += (target - UI.ammoDisp) * Math.min(1, UI.dt * 18);
  const da = UI.ammoDisp, k = 1 + 0.07 * p.kick;
  const w = Math.min(280 * s, UI.w * (Input.isTouch ? 0.52 : 0.6)), cx = Input.isTouch ? UI.w * 0.4 : UI.w / 2, y = UI.h - 52 * s;
  ctx.save(); ctx.translate(cx, y); ctx.scale(k, k); ctx.translate(-cx, -y);
  ctx.fillStyle = 'rgba(10,25,40,0.62)'; rrect(ctx, cx - w / 2 - 10 * s, y - 24 * s, w + 20 * s, 56 * s, 10 * s); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = jammed ? (Math.floor(performance.now() / 150) % 2 ? '#ff4d4d' : '#7a1010') : reloading ? '#ffd166' : 'rgba(255,255,255,0.7)'; ctx.stroke();
  const low = !reloading && p.ammo <= Math.max(1, mag * 0.2), flash = low && Math.floor(performance.now() / 160) % 2;
  const pool = g.ammoLim ? p[b.ball ? 'balls' : 'darts'] : 0, dry = g.ammoLim && !reloading && !jammed && p.ammo <= 0 && pool <= 0;
  const right = jammed ? 'JAMMED! CLEARING...' : dry ? (b.ball ? 'NO BALLS - PICK UP!' : 'NO DARTS - PICK UP!') : reloading ? 'RELOADING' : Math.ceil(p.ammo) + ' / ' + mag;
  text(ctx, right, cx + w / 2, y - 12 * s, 13, jammed || dry ? (dry && Math.floor(performance.now() / 250) % 2 ? '#ffffff' : '#ff6b6b') : reloading ? '#ffd166' : (low ? '#ff6b6b' : '#fff'), 'right');
  if (g.ammoLim) {                                  // hardcore: how many darts are left in your pouch
    const lw = text(ctx, b.name, cx - w / 2, y - 12 * s, 13, CONFIG.theme.gold, 'left');
    text(ctx, '+' + pool + (b.ball ? ' balls' : ' darts'), cx - w / 2 + (typeof lw === 'number' ? lw : ctx.measureText(b.name).width) + 10 * s, y - 12 * s, 12, pool <= 0 ? '#ff6b6b' : pool < mag ? '#ffd166' : '#9bd1ff', 'left');
  } else text(ctx, b.name + (b.manual ? '  ' + (typeof Pad !== 'undefined' && Pad.active ? '(aim + hold trigger)' : Input.isTouch ? '(hold FIRE)' : '(aim + hold click)') : ''), cx - w / 2, y - 12 * s, 13, CONFIG.theme.gold, 'left');
  const by = y + 6 * s;
  if (mag <= 24) {
    const gap = 3 * s, pw = clamp((w - (mag - 1) * gap) / mag, 5 * s, 26 * s), tot = mag * pw + (mag - 1) * gap, x0 = cx - tot / 2, ph = 20 * s;
    for (let i = 0; i < mag; i++) {
      const x = x0 + i * (pw + gap), a = clamp(da - i, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; rrect(ctx, x, by - ph / 2, pw, ph, 3 * s); ctx.fill();
      if (a > 0) {
        const pop = reloading && a < 1 ? 1 + (1 - a) * 0.0 : 1;
        ctx.globalAlpha = a; const hh = ph * (0.55 + 0.45 * a * pop), yy = by + ph / 2 - hh;
        ctx.fillStyle = flash ? '#ffffff' : (b.ball ? '#ffe600' : '#d62828'); rrect(ctx, x, yy, pw, hh, 3 * s); ctx.fill();
        if (!b.ball) { ctx.fillStyle = '#2ecc40'; ctx.fillRect(x, yy, pw, Math.min(hh, ph * 0.28)); }
        ctx.globalAlpha = 1;
      }
    }
  } else {
    const bh = 16 * s, x0 = cx - w / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; rrect(ctx, x0, by - bh / 2, w, bh, 4 * s); ctx.fill();
    const fw = w * clamp(da / mag, 0, 1);
    if (fw > 1) {
      const gr = ctx.createLinearGradient(x0, 0, x0 + w, 0); gr.addColorStop(0, '#2ecc40'); gr.addColorStop(0.5, '#ffd166'); gr.addColorStop(1, '#d62828');
      ctx.save(); rrect(ctx, x0, by - bh / 2, fw, bh, 4 * s); ctx.clip(); ctx.fillStyle = flash ? '#fff' : (reloading ? '#7fc8ff' : gr); ctx.fillRect(x0, by - bh / 2, w, bh);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x0, by - bh / 2, w, bh * 0.35); ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) { ctx.beginPath(); ctx.moveTo(x0 + w * i / 10, by - bh / 2); ctx.lineTo(x0 + w * i / 10, by + bh / 2); ctx.stroke(); }
  }
  if (jammed) {                                      // jam: red clearing bar
    const jw = w * (1 - p.jamT / p.jamTotal), jy = y + 26 * s;
    ctx.fillStyle = 'rgba(255,90,90,0.95)'; ctx.fillRect(cx - w / 2, jy - 2 * s, jw, 4 * s);
    ctx.fillStyle = '#fff'; ctx.fillRect(cx - w / 2 + jw - 3, jy - 3 * s, 3, 6 * s);
    ctx.fillStyle = 'rgba(120,0,0,0.35)'; ctx.fillRect(cx - w / 2, by - 12 * s, w, 24 * s);
  }
  if (reloading) {                                   // reload sweep with a shimmer
    const rw = w * prog, ry = y + 26 * s;
    ctx.fillStyle = 'rgba(255,209,102,0.9)'; ctx.fillRect(cx - w / 2, ry - 2 * s, rw, 4 * s);
    ctx.fillStyle = '#fff'; ctx.fillRect(cx - w / 2 + rw - 3, ry - 3 * s, 3, 6 * s);
  }
  ctx.restore();
}

// socks in hand (everyone gets 3; thrown ones must be picked back up)
function drawSocks(ctx, g) {
  const s = UI.s, n = Math.min(10, sockCarry(g)), sz = (n > 5 ? 13 : 18) * s, x0 = Input.isTouch ? 10 * s : 14 * s, y = Input.isTouch ? UI.h - 120 * s : UI.h - 112 * s;
  for (let i = 0; i < n; i++) { ctx.globalAlpha = i < g.p.socks ? 1 : 0.25; drawIcon(ctx, 'sock', x0 + sz / 2 + i * (sz + 3 * s), y, sz); }
  ctx.globalAlpha = 1;
  if (g.p.socks <= 0) text(ctx, 'socks: pick them up!', x0, y + sz * 0.9, 11, '#ffd166', 'left', false);
  else if (!Input.isTouch) if (Pad.active) Pad.glyph(ctx, 'B', x0 + n * (sz + 3 * s) + 9 * s, y, 5 * s); else text(ctx, 'Q', x0 + n * (sz + 3 * s) + 4 * s, y, 12, '#ffd166', 'left', false);
}

function drawPresent(ctx, pr) {
  const y = pr.y + Math.sin(pr.bob) * 3;
  if (pr.life < 8 && Math.floor(pr.life * 4) % 2) return; // blink before vanishing
  ctx.fillStyle = pr.kind === 'ammo' ? 'rgba(120,200,255,0.4)' : 'rgba(255,209,102,0.35)'; ctx.beginPath(); ctx.arc(pr.x, y, pr.kind === 'special' ? 30 : 22, 0, 6.3); ctx.fill();
  if (pr.kind === 'special') {                      // gold star gift: a special move
    const t = performance.now() / 1000;
    ctx.save(); ctx.translate(pr.x, y); ctx.rotate(Math.sin(t * 2) * 0.2);
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 17, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    return;
  }
  if (pr.kind === 'ammo') {                         // hardcore resupply: a blue box of darts
    ctx.fillStyle = '#1f6fd1'; ctx.fillRect(pr.x - 12, y - 10, 24, 20);
    for (let i = 0; i < 3; i++) { ctx.fillStyle = '#d62828'; ctx.fillRect(pr.x - 8 + i * 6, y - 15, 3, 10); ctx.fillStyle = '#ff8a00'; ctx.fillRect(pr.x - 8 + i * 6, y - 16, 3, 3); }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center'; ctx.fillText('AMMO', pr.x, y + 6);
    return;
  }
  if (!Theme.xmas) { drawPlainPresent(ctx, pr, y); return; }
  ctx.fillStyle = '#c8102e'; ctx.fillRect(pr.x - 12, y - 10, 24, 20);
  ctx.fillStyle = CONFIG.theme.gold; ctx.fillRect(pr.x - 2.5, y - 10, 5, 20); ctx.fillRect(pr.x - 12, y - 2.5, 24, 5);
  ctx.beginPath(); ctx.arc(pr.x - 4, y - 13, 4, 0, 6.3); ctx.arc(pr.x + 4, y - 13, 4, 0, 6.3); ctx.fill();
}

function bandana(ctx, z) {
  ctx.strokeStyle = '#ff7a00'; ctx.lineWidth = z.r * 0.5; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.arc(z.x, z.y, z.r * 0.72, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  ctx.fillStyle = '#ff7a00'; ctx.beginPath();
  ctx.moveTo(z.x - z.r * 0.95, z.y - z.r * 0.35); ctx.lineTo(z.x - z.r * 1.55, z.y - z.r * 0.75); ctx.lineTo(z.x - z.r * 1.4, z.y - z.r * 0.1); ctx.closePath(); ctx.fill();
}

function drawZombie(ctx, z, t) {
  if (z.conga && !z.bobbing && z.state === 'active' && !(z.stun > 0)) {   // V17: conga dancers bob to the beat (drawn a little higher, shadow and all)
    const b = Math.abs(Math.sin(t * 7 + z.ci * 0.9)) * 8, y = z.y; z.bobbing = true; z.y = y - b; drawZombie(ctx, z, t); z.y = y; z.bobbing = false; return;
  }
  const def = CONFIG.zombies.types[z.type];
  const out = z.state === 'out' || z.state === 'circling';
  ctx.globalAlpha = out ? 0.5 : (z.stun > 0 ? 0.6 : z.tucked ? 0.45 : 1);
  if (def.immortal && z.stun > 0 && z.state === 'active') {   // tank stun countdown over its head
    const a0 = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.arc(z.x, z.y - z.r - 22, 11, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(Math.ceil(z.stun) + '', z.x, z.y - z.r - 21); ctx.globalAlpha = a0;
  }
  shadow(ctx, z.x, z.y, z.r);
  zombieArms(ctx, z, z.face, out ? '#7d927a' : def.color);
  // noodle / boomer staff are drawn under the body
  if (z.type === 'noodle' && !out) {
    const a = z.face + Math.sin(z.wiggle) * 0.8, L = z.r + def.reach + 6, wob = Math.sin(z.wiggle * 1.7) * 9;
    const ex = z.x + Math.cos(a) * L, ey = z.y + Math.sin(a) * L;
    ctx.lineCap = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = '#ff4fa3';
    ctx.beginPath(); ctx.moveTo(z.x, z.y); ctx.quadraticCurveTo((z.x + ex) / 2 - Math.sin(a) * wob, (z.y + ey) / 2 + Math.cos(a) * wob, ex, ey); ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffc2e2'; ctx.stroke(); ctx.lineCap = 'butt';
  }
  if (z.type === 'boomer') {
    if (z.state === 'planted') {
      ctx.setLineDash([10, 8]); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,122,0,0.8)';
      ctx.beginPath(); ctx.arc(z.x, z.y, def.ringR, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
    }
    if (!out) {
      // V21: marches with the staff upright like a drum major, spins with it held out while booming; a skull on top
      const a = z.swing, L = z.r + def.staff, boom = z.state === 'planted', hx = z.x + Math.cos(z.face) * 4 + 11, pump = Math.sin(t * 7) * 3;
      const x1 = boom ? z.x - Math.cos(a) * 8 : hx, y1 = boom ? z.y - Math.sin(a) * 8 : z.y + 12 + pump, x2 = boom ? z.x + Math.cos(a) * L : hx, y2 = boom ? z.y + Math.sin(a) * L : z.y - 40 + pump;
      ctx.lineCap = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#7a4b1a'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.lineCap = 'butt';
      disc(ctx, x2, y2, 7, '#efe9d6', '#5a5140'); ctx.fillStyle = '#efe9d6'; ctx.fillRect(x2 - 4, y2 + 4, 8, 5); ctx.fillStyle = '#1a1512'; ctx.fillRect(x2 - 4, y2 - 2, 3, 4); ctx.fillRect(x2 + 1, y2 - 2, 3, 4);
    }
  }
  if (CONFIG.visual.sprites) Sprites.zombie(ctx, z, z.type, z.face, { out, bare: z.stun > 0, flash: z.flash > 0, band: z.type === 'tank' ? null : z.team });
  else {
  disc(ctx, z.x, z.y, z.r, z.flash > 0 ? '#fff' : (out ? '#8aa386' : def.color), '#244a22');
  shade(ctx, z.x, z.y, z.r);
  const e = z.r * 0.32;
  disc(ctx, z.x - e, z.y - z.r * 0.1, z.r * 0.17, '#1a1a1a'); disc(ctx, z.x + e, z.y - z.r * 0.1, z.r * 0.17, '#1a1a1a');
  if (z.type === 'tank') { ctx.fillStyle = CONFIG.theme.red; ctx.fillRect(z.x - z.r, z.y + z.r * 0.4, z.r * 2, z.r * 0.28); }
  if (!out && !(z.stun > 0)) bandana(ctx, z);                       // orange bandana = still in play
  }
  if (z.shield) {
    const arc = def.shieldArc;
    ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = '#aeb9c6';
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r + 5, z.face - arc, z.face + arc); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#5c6b7b'; ctx.stroke(); ctx.lineCap = 'butt';
  }
  if (z.state === 'planted') {
    ctx.globalAlpha = 1; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#102030';
    ctx.strokeText(Math.ceil(z.plantT) + 's', z.x, z.y - z.r - 10); ctx.fillStyle = '#ffb36b'; ctx.fillText(Math.ceil(z.plantT) + 's', z.x, z.y - z.r - 10);
  }
  if (z.stun > 0) { ctx.strokeStyle = CONFIG.theme.gold; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(z.x, z.y - z.r - 6, 6, t * 8, t * 8 + 4); ctx.stroke(); }
  if (z.lw > 0) {                                  // lunge wind-up: a flashing red tell
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 40); ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r + 5, z.face - 0.9, z.face + 0.9); ctx.stroke(); ctx.globalAlpha = 1;
  }
  drawZombieExtra(ctx, z, t);
  if (!out && !def.immortal && z.hp < z.maxHp && z.maxHp > 3) { ctx.fillStyle = '#400'; ctx.fillRect(z.x - z.r, z.y - z.r - 8, z.r * 2, 4); ctx.fillStyle = '#e63946'; ctx.fillRect(z.x - z.r, z.y - z.r - 8, z.r * 2 * z.hp / z.maxHp, 4); }
  ctx.globalAlpha = 1;
}

function drawZanta(ctx, z, t) {
  ctx.globalAlpha = z.stun > 0 ? 0.65 : 1;
  shadow(ctx, z.x, z.y, z.r, 1.2);
  if (CONFIG.visual.sprites) Sprites.zanta(ctx, z, 0, z.flash > 0);
  else {
  disc(ctx, z.x, z.y, z.r, z.flash > 0 ? '#fff' : '#5e8a4a', '#1f3a18'); shade(ctx, z.x, z.y, z.r);
  hat(ctx, z.x, z.y - z.r * 0.35, z.r * 0.95, '#c8102e');
  ctx.fillStyle = '#f2f2f2'; ctx.beginPath(); ctx.arc(z.x, z.y + z.r * 0.45, z.r * 0.6, 0, Math.PI); ctx.fill();
  disc(ctx, z.x - z.r * 0.3, z.y - z.r * 0.05, z.r * 0.12, '#ff2b2b'); disc(ctx, z.x + z.r * 0.3, z.y - z.r * 0.05, z.r * 0.12, '#ff2b2b');
  }
  if (z.stun > 0) { ctx.strokeStyle = CONFIG.theme.gold; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(z.x, z.y - z.r - 14, 10, t * 8, t * 8 + 4.5); ctx.stroke(); }
  ctx.globalAlpha = 1;
}

let pixCanvas = null;
// Pixel-art mode: render the world at 1/N resolution, then upscale with no smoothing.
function drawWorldPixel(ctx, g) {
  const px = CONFIG.visual.pixel | 0;
  if (px < 1) { UI.pixel = false; drawWorld(ctx, g); return; }
  const k = Math.max(px, 1 / UI.dpr), w = Math.ceil(UI.w / k), h = Math.ceil(UI.h / k), realDpr = UI.dpr;
  if (!pixCanvas) pixCanvas = document.createElement('canvas');
  if (pixCanvas.width !== w || pixCanvas.height !== h) { pixCanvas.width = w; pixCanvas.height = h; }
  const pc = pixCanvas.getContext('2d'); pc.setTransform(1, 0, 0, 1, 0, 0); pc.imageSmoothingEnabled = false;
  const dox = UI.dox, doy = UI.doy;
  UI.dpr = 1 / k; UI.pixel = true; UI.dox = 0; UI.doy = 0;
  drawWorld(pc, g);
  UI.dpr = realDpr; UI.dox = dox; UI.doy = doy;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pixCanvas, dox, doy, w * k * realDpr, h * k * realDpr);
  ctx.setTransform(realDpr, 0, 0, realDpr, dox, doy);
}

function drawWorld(ctx, g) {
  const A = CONFIG.arena, T = CONFIG.theme, p = g.p, t = performance.now() / 1000;
  UI.brains = !!(g.story || g.zdtm);
  const ck = g.cut && typeof cutZoomK === 'function' ? cutZoomK(g.cut) : 0, z0 = UI.z, z = UI.z * (1 + ((g.cut && g.cut.zoom) || 1) * ck - ck);
  UI.z = z;   // (sprites snap to the zoomed pixel grid; restored at the end)
  const vw = UI.w / z, vh = UI.h / z;
  const fx = ck ? p.x + (g.cut.fx - p.x) * ck : p.x, fy = ck ? p.y + (g.cut.fy - p.y) * ck : p.y;
  // Pixel mode: lock the camera to the player's pixel-snapped position, so the player sits on the exact
  // same screen pixel every frame. (Snapping the camera and the player separately made the player, or the
  // whole world, hop a pixel back and forth - very visible on phones with analog touch movement.)
  const pq = UI.pixel ? z * UI.dpr : 0, snap = (v) => (pq ? Math.round(v * pq) / pq : v);
  // V17: the view may slide a little past the map edge, so whoever is in a corner isn't hidden under the minimap or your thumbs
  const E = CONFIG.visual.edgePad; UI.camX = clamp(snap(fx) - snap(vw / 2), -E, Math.max(-E, A.width - vw + E)); UI.camY = clamp(snap(fy) - snap(vh / 2), -E, Math.max(-E, A.height - vh + E));
  if (A.width < vw) UI.camX = (A.width - vw) / 2; if (A.height < vh) UI.camY = (A.height - vh) / 2;
  // never shake under a menu: shake only decays while playing, so it would wobble the level-up screen forever
  if (g.shake > 0.05 && g.mode === 'playing') { UI.camX += (Math.random() - 0.5) * 2 * g.shake; UI.camY += (Math.random() - 0.5) * 2 * g.shake; }
  if (UI.pixel) { const q = z * UI.dpr; UI.camX = Math.round(UI.camX * q) / q; UI.camY = Math.round(UI.camY * q) / q; }   // snap camera to the pixel grid
  ctx.fillStyle = (g.stage && g.stage.outside) || T.outside; ctx.fillRect(0, 0, UI.w, UI.h);
  ctx.setTransform(UI.dpr * z, 0, 0, UI.dpr * z, -UI.camX * z * UI.dpr + UI.dox, -UI.camY * z * UI.dpr + UI.doy);
  drawGround(ctx, g, t);
  // candy-stripe border (hazard tape when it isn't Christmas)
  ctx.lineWidth = 14; ctx.strokeStyle = Theme.xmas ? '#fff' : '#1c1c20'; ctx.strokeRect(-7, -7, A.width + 14, A.height + 14);
  ctx.strokeStyle = Theme.xmas ? T.red : '#e8a50a'; ctx.setLineDash([30, 30]); ctx.strokeRect(-7, -7, A.width + 14, A.height + 14); ctx.setLineDash([]);

  const L = UI.camX - 80, R = UI.camX + vw + 80, Tp = UI.camY - 80, B = UI.camY + vh + 80;
  const vis = (x, y, r) => x + r > L && x - r < R && y + r > Tp && y - r < B;

  for (const d of g.decor) if (vis(d.x, d.y, 40)) drawDecor(ctx, d);
  if (CONFIG.visual.footprints && !CONFIG.visual.low) drawPrints(ctx, g, vis);
  if (g.base) {                                       // Zombie Base
    const bx = g.base.x, by = g.base.y, br = CONFIG.player.baseRadius, pulse = 0.5 + 0.5 * Math.sin(t * 2.5);
    ctx.fillStyle = 'rgba(110,200,90,' + (g.phase === 2 && g.p.needBase ? 0.22 + 0.12 * pulse : 0.1) + ')'; ctx.beginPath(); ctx.arc(bx, by, br, 0, 6.3); ctx.fill();
    ctx.strokeStyle = 'rgba(120,230,100,0.75)'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.arc(bx, by, br, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
    lateLabel(g.zdtm ? 'ZOMBIE SPAWN' : 'ZOMBIE BASE', bx, by, '#a0ff82');
  }
  if (g.formation && g.formation.state === 'form') {  // telegraph the column
    const F = g.formation; ctx.strokeStyle = 'rgba(255,138,60,0.55)'; ctx.lineWidth = 4; ctx.setLineDash([12, 10]);
    ctx.beginPath(); ctx.moveTo(F.ex, F.ey); ctx.lineTo(F.tx, F.ty); ctx.stroke(); ctx.setLineDash([]);
  }
  for (const o of g.obstacles) if (o.bx + o.bw > L && o.bx < R && o.by + o.bh > Tp && o.by < B) drawObstacle(ctx, o, t);
  if (typeof drawRunGround === 'function') drawRunGround(ctx, g, vis, t);
  for (const gem of g.gems) if (vis(gem.x, gem.y, 10)) {
    const gk = gem.big ? 1.9 : 1;
    ctx.fillStyle = gem.big ? '#ff3b5c' : gem.xp >= 5 ? '#ffd166' : gem.xp >= 2 ? '#7bdcb5' : '#3ddc84';
    ctx.beginPath(); ctx.moveTo(gem.x, gem.y - 7 * gk); ctx.lineTo(gem.x + 5 * gk, gem.y); ctx.lineTo(gem.x, gem.y + 7 * gk); ctx.lineTo(gem.x - 5 * gk, gem.y); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(Math.round(gem.x - 2 * gk), Math.round(gem.y - 4 * gk), Math.ceil(2 * gk), Math.ceil(3 * gk));
  }
  const floor = [];
  for (const d of g.darts) if (vis(d.x, d.y, 10)) { if (d.ball) disc(ctx, d.x, d.y, 3.2, '#ffe600', '#a38900'); else floor.push(d); }
  if (g.zdtm && floor.length && dartsGlow(g)) {         // ZTDM floors are dark: a pale rim so darts on the ground stand out
    const L = CONFIG.darts.length / 2 + 1.5; ctx.lineCap = 'round'; ctx.lineWidth = CONFIG.darts.width + 3; ctx.strokeStyle = 'rgba(255,255,230,0.6)'; ctx.beginPath();
    for (const d of floor) { ctx.moveTo(d.x - Math.cos(d.a) * L, d.y - Math.sin(d.a) * L); ctx.lineTo(d.x + Math.cos(d.a) * L, d.y + Math.sin(d.a) * L); }
    ctx.stroke();
  }
  drawWeatherGround(ctx, g, vis, t);
  dartsShape(ctx, floor);
  for (const pr of g.presents) if (vis(pr.x, pr.y, 30)) drawPresent(ctx, pr);
  if (g.sockDrops) for (const sd of g.sockDrops) if (vis(sd.x, sd.y, 20)) {      // your thrown socks, waiting to be picked up
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(sd.x, sd.y, 13 + Math.sin(t * 5) * 2, 0, 6.3); ctx.fill();
    drawIcon(ctx, 'sock', sd.x, sd.y - 2, 18);
  }
  drawVsGround(ctx, g, vis, t);
  for (const zb of g.zombies) if (!zb.gone && vis(zb.x, zb.y, zb.r + 10)) { if (zb.wxUp) { ctx.save(); ctx.translate(0, -zb.wxUp); drawZombie(ctx, zb, t); ctx.restore(); } else drawZombie(ctx, zb, t); }
  if (g.zanta) { drawBossLook(ctx, g.zanta, t); drawZanta(ctx, g.zanta, t); drawBossWard(ctx, g.zanta, t); }
  if (g.bosses) for (const b of g.bosses) if (vis(b.x, b.y, b.r + 200)) { drawBoss(ctx, b, t); drawBossWard(ctx, b, t); }
  if (g.krampus && vis(g.krampus.x, g.krampus.y, 200)) drawKrampus(ctx, g.krampus, t);

  for (const h of g.humans) if (vis(h.x, h.y, 20) && !(h.state === 'snatched' && !Theme.xmas && CONFIG.visual.sprites)) {      // (in the golf cart: drawn with it)
    ctx.save(); if (h.wxUp) ctx.translate(0, -h.wxUp);
    ctx.globalAlpha = h.state === 'tagged' ? 0.5 : h.wxSafe > g.t && Math.floor(t * 12) % 2 ? 0.5 : 1;
    if (h.possessed) { ctx.fillStyle = 'rgba(176,77,255,' + (0.35 + 0.2 * Math.sin(t * 12)) + ')'; ctx.beginPath(); ctx.arc(h.x, h.y - 6, h.r + 10, 0, 6.3); ctx.fill(); }
    if (h.state !== 'snatched') shadow(ctx, h.x, h.y, h.r);
    if (g.zdtm && h.team && h.state === 'active') teamRing(ctx, h.x, h.y, h.r, h.team, h.team === g.p.team && g.phase === 1, t);
    if (CONFIG.visual.sprites) {
      const behind = Math.sin(h.face || 0) < -0.4, gun = h.gun || 'outlaw', kk = Math.max(0, (h.kick || 0));
      if (h.vip) { ctx.strokeStyle = 'rgba(255,209,102,' + (0.6 + 0.3 * Math.sin(t * 5)) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(h.x, h.y, h.r + 7, 0, 6.3); ctx.stroke(); }
      if (h.state === 'active' && behind) armsGun(ctx, h.x, h.y - 2, h.r, h.face || 0, '#2b5fa8', false, '#ff8a00', true, gun, kk);
      Sprites.human(ctx, h, h.char || 'ally' + (h.look | 0), h.face || 0, { band: h.team });
      if (h.state === 'active' && !behind) armsGun(ctx, h.x, h.y - 2, h.r, h.face || 0, '#2b5fa8', false, '#ff8a00', true, gun, kk);
    } else {
    if (h.state === 'active') armsGun(ctx, h.x, h.y, h.r, h.face || 0, '#2b5fa8', false, '#ff8a00');
    disc(ctx, h.x, h.y, h.r, h.state === 'tagged' ? '#9fb4c8' : '#5aa9ff', '#1b4b8a'); shade(ctx, h.x, h.y, h.r); hat(ctx, h.x, h.y - h.r * 0.2, h.r * 0.8);
    }
    if (h.state === 'tagged') { ctx.strokeStyle = '#7bdc7b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(h.x, h.y, h.r + 4, 0, 6.3 * clamp(1 - h.outT / (h.turnMax || CONFIG.humans.convertSec), 0, 1)); ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  // player (drawn at its pixel-snapped spot, the same one the camera is locked to)
  const realPX = p.x, realPY = p.y; p.x = snap(p.x); p.y = snap(p.y);
  ctx.save(); if (p.wxUp) ctx.translate(0, -p.wxUp);
  if (g.phase === 1) {
    if (p.invuln > 0 && Math.floor(t * 12) % 2) ctx.globalAlpha = 0.4;
    if (p.eff.cloak > 0) {
      ctx.globalAlpha = 0.6;
      const pulse = 24 + Math.sin(t * 6) * 4;
      const gr = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, pulse + 14);
      gr.addColorStop(0, 'rgba(80,220,255,0.9)'); gr.addColorStop(1, 'rgba(80,220,255,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, pulse + 14, 0, 6.3); ctx.fill();
    }
    if (g.rallyT > 0) drawVoltronAura(ctx, g, p, t);
    shadow(ctx, p.x, p.y, p.r);
    if (g.zdtm && p.team) teamRing(ctx, p.x, p.y, p.r, p.team, true, t);
    const pa = p.aimT > 0 ? p.aim : Math.atan2(p.dy, p.dx), moab = CONFIG.blasters[p.blaster].id === 'moab';
    if (CONFIG.visual.sprites) {
      const gun = isNinja(g) ? null : CONFIG.blasters[p.blaster].id, behind = Math.sin(pa) < -0.4;
      if (gun === 'proton') drawProtonPack(ctx, p.x, p.y, p.r, pa, false);
      if (behind) armsGun(ctx, p.x, p.y - 2, p.r, pa, '#1f4d99', moab, '#ff8a00', true, gun, p.kick);
      Sprites.human(ctx, p, g.run.char, pa, { band: g.zdtm ? p.team : null });
      if (p.martyrT > 0) { ctx.strokeStyle = 'rgba(255,60,60,' + (0.5 + 0.4 * Math.sin(t * 14)) + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 10, 0, 6.3); ctx.stroke(); }
      if (p.carrying) { ctx.fillStyle = '#9a6a3a'; ctx.fillRect(p.x - 11, p.y - 40, 22, 16); ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 2; ctx.strokeRect(p.x - 11, p.y - 40, 22, 16); ctx.beginPath(); ctx.moveTo(p.x - 11, p.y - 32); ctx.lineTo(p.x + 11, p.y - 32); ctx.stroke(); }
      if (!behind) armsGun(ctx, p.x, p.y - 2, p.r, pa, '#1f4d99', moab, '#ff8a00', true, gun, p.kick);
      if (p.bcar && gun && gun !== 'proton') {        // Super BCAR: the orange suppressor on the muzzle
        ctx.save(); ctx.translate(p.x, p.y - 2); ctx.rotate(pa); ctx.fillStyle = '#ff7a1a'; ctx.strokeStyle = '#7a3500'; ctx.lineWidth = 1.5;
        ctx.fillRect(p.r + 12, -3.5, 11 + p.bcar * 2, 7); ctx.strokeRect(p.r + 12, -3.5, 11 + p.bcar * 2, 7); ctx.restore();
      }
      if (gun === 'proton') drawProtonPack(ctx, p.x, p.y, p.r, pa, true);
    } else {
    armsGun(ctx, p.x, p.y, p.r, pa, '#1f4d99', moab, '#ff8a00');
    disc(ctx, p.x, p.y, p.r, '#2a6fdb', '#fff'); shade(ctx, p.x, p.y, p.r); hat(ctx, p.x, p.y - p.r * 0.2, p.r * 0.9);
    }
    if (p.stam !== undefined && p.stam < staminaMax(g) - 0.5) {   // stamina ring under the feet
      const k = p.stam / (staminaMax(g));
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 9, 0, 6.3); ctx.stroke();
      ctx.strokeStyle = p.exh ? (Math.floor(t * 6) % 2 ? '#ff5050' : '#ffb36b') : k < 0.3 ? '#ffb36b' : '#7bf0a0';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 9, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); ctx.stroke();
    }
    if (p.eff.shield > 0) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(120,230,255,0.9)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 8 + Math.sin(t * 8) * 1.5, 0, 6.3); ctx.stroke(); }
    if (p.armor) { ctx.lineWidth = 3; ctx.strokeStyle = '#9bb7ff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 3, 0, 6.3); ctx.stroke(); }
    if (p.antidote) { disc(ctx, p.x + p.r, p.y + p.r * 0.6, 4, '#ff9ecb'); }
    // candy cane arms
    if (p.caneLvl > 0 && p.eff.cloak <= 0) {
      const len = CONFIG.cane.length + CONFIG.cane.lengthPerLevel * (p.caneLvl - 1);
      for (let k = 0; k < 2; k++) {
        const a = p.caneA + k * Math.PI, ex = p.x + Math.cos(a) * len, ey = p.y + Math.sin(a) * len;
        ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = Theme.xmas ? '#fff' : '#2b8fe0'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(ex, ey); ctx.stroke();
        if (!Theme.xmas) {                               // Foam Sword: orange guard, a lighter core
          const gx = p.x + Math.cos(a) * 17, gy = p.y + Math.sin(a) * 17; ctx.lineWidth = 2.5; ctx.strokeStyle = '#a9dcff'; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.lineWidth = 5; ctx.strokeStyle = '#ff8a00'; ctx.beginPath(); ctx.moveTo(gx - Math.sin(a) * 7, gy + Math.cos(a) * 7); ctx.lineTo(gx + Math.sin(a) * 7, gy - Math.cos(a) * 7); ctx.stroke(); ctx.lineCap = 'butt'; continue;
        }
        ctx.lineWidth = 7; ctx.strokeStyle = '#c8102e'; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
        ctx.lineCap = 'butt';
      }
    }
  } else {
    const out = p.needBase && !g.sweep;                 // OUT: a grey ghost until you respawn
    if (out) ctx.globalAlpha = 0.45 + 0.1 * Math.sin(t * 5); else if (p.invuln > 0 && Math.floor(t * 12) % 2) ctx.globalAlpha = 0.4;
    shadow(ctx, p.x, p.y, p.r);
    zombieArms(ctx, { x: p.x, y: p.y, r: p.r + 2 }, Math.atan2(p.dy, p.dx), out ? '#9aa3ad' : '#8fd14f');
    if (CONFIG.visual.sprites) Sprites.zombie(ctx, p, 'basic', Math.atan2(p.dy, p.dx), { skin: '#8fd14f', band: g.zdtm ? p.team : null, out });
    if (out && p.hideT > 0) {                           // the respawn countdown ring
      const k = clamp(p.hideT / (CONFIG.player.respawnHideSec || 1.5), 0, 1); ctx.globalAlpha = 1;
      ctx.strokeStyle = '#7bdc7b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 10, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); ctx.stroke();
    }
    else {
    disc(ctx, p.x, p.y, p.r + 2, '#8fd14f', '#fff'); shade(ctx, p.x, p.y, p.r + 2); hat(ctx, p.x, p.y - p.r * 0.2, p.r * 0.9);
    disc(ctx, p.x - 4, p.y - 1, 2.2, '#111'); disc(ctx, p.x + 4, p.y - 1, 2.2, '#111');
    }
    if (!out && p.lid) { const f = Math.atan2(p.dy, p.dx); ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = '#aeb9c6'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 6, f - 1, f + 1); ctx.stroke(); ctx.lineCap = 'butt'; }      // campaign cards
    if (!out && p.noodle) { const f = Math.atan2(p.dy, p.dx) + Math.sin(t * 5) * 0.4, L = p.r + 28; ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = '#ff4fa3'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(f) * L, p.y + Math.sin(f) * L); ctx.stroke(); ctx.lineCap = 'butt'; }
  }
  ctx.restore();
  p.x = realPX; p.y = realPY;

  // projectiles
  for (const b of g.bullets) if (vis(b.x, b.y, 10)) {
    if (b.ball) disc(ctx, b.x, b.y, 3.2, b.color, '#a38900');
  }
  for (const long of [false, true]) dartsShape(ctx, g.bullets.filter((b) => !b.ball && !!b.long === long && vis(b.x, b.y, 10)).map((b) => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy })), long ? 1.9 : 1);      // V27: the MOAB shoots full-length darts
  for (const b of g.balls) if (vis(b.x, b.y, 12)) {          // spitter dodgeballs
    disc(ctx, b.x, b.y, 6.5, '#e23b3b', '#7a1010');
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b.x, b.y, 4.2, b.spin, b.spin + 2.2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(Math.round(b.x - 3), Math.round(b.y - 4), 2, 2);
  }
  for (const bm of g.beams) {                                  // sniper beam
    const k = bm.t / bm.max; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(120,230,255,' + (0.35 * k) + ')'; ctx.lineWidth = 18 * k; ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,' + k + ')'; ctx.lineWidth = 5 * k; ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke(); ctx.lineCap = 'butt';
  }
  if (g.phase === 1 && g.p.stunT > 0) {                        // stunned: stars circle the head
    for (let k = 0; k < 3; k++) { const a = t * 5 + k * 2.1; ctx.fillStyle = '#ffd166'; ctx.fillRect(Math.round(g.p.x + Math.cos(a) * 14 - 2), Math.round(g.p.y - 26 + Math.sin(a) * 5 - 2), 4, 4); }
  }
  for (const h of g.humans) if (h.stunT > 0 && vis(h.x, h.y, 20)) for (let k = 0; k < 3; k++) { const a = t * 5 + k * 2.1; ctx.fillStyle = '#ffd166'; ctx.fillRect(Math.round(h.x + Math.cos(a) * 12 - 2), Math.round(h.y - 24 + Math.sin(a) * 4 - 2), 4, 4); }
  drawVsAir(ctx, g, vis);
  for (const q of g.lipos || []) if (vis(q.x, q.y, 60)) {     // V19: a burning battery, end over end
    shadow(ctx, q.x, q.y + 3, 7); ctx.save(); ctx.translate(q.x, q.y - q.z); ctx.rotate(q.t < CONFIG.lipo.throwSec ? q.t * 12 : 0.3);
    ctx.fillStyle = '#2b3b8a'; ctx.fillRect(-9, -5, 18, 10); ctx.fillStyle = '#e9edf2'; ctx.fillRect(-5, -5, 8, 10); ctx.fillStyle = '#d62828'; ctx.fillRect(9, -4, 5, 2); ctx.fillStyle = '#22252e'; ctx.fillRect(9, 2, 5, 2); ctx.restore();
    for (let i = 0; i < 4; i++) { const h = 9 + 7 * Math.abs(Math.sin(t * 21 + i * 1.9)); ctx.fillStyle = i % 2 ? '#ffd166' : '#ff6a1a'; ctx.beginPath(); ctx.moveTo(q.x - 9 + i * 5, q.y - q.z - 3); ctx.lineTo(q.x - 6 + i * 5, q.y - q.z - 3 - h); ctx.lineTo(q.x - 3 + i * 5, q.y - q.z - 3); ctx.fill(); }
  }
  for (const gr of g.grenades) {
    ctx.save(); ctx.translate(gr.x, gr.y); ctx.rotate(gr.life * 9);
    if (gr.butter) { ctx.fillStyle = '#ffe680'; ctx.fillRect(-9, -5, 18, 10); ctx.fillStyle = '#f2c94c'; ctx.fillRect(-9, 2, 18, 3); ctx.strokeStyle = '#a07a1a'; ctx.lineWidth = 1.5; ctx.strokeRect(-9, -5, 18, 10); }
    else drawIcon(ctx, 'sock', 0, 0, gr.mini ? 12 : 18);
    ctx.restore();
  }
  for (const bl of g.blasts) {
    const k = 1 - bl.t / bl.max;
    ctx.globalAlpha = 0.5 * (1 - k); disc(ctx, bl.x, bl.y, bl.r * (0.3 + 0.7 * k), bl.fart ? '#9be37b' : bl.fire ? '#ffb347' : '#fff', bl.fart ? '#5a8a2a' : bl.fire ? '#ff5a1a' : '#c8102e'); ctx.globalAlpha = 1;
  }
  for (const f of g.fx) if (vis(f.x, f.y, 6)) { ctx.globalAlpha = clamp(f.life / f.max, 0, 1); if (f.sq) { ctx.fillStyle = f.color; ctx.fillRect(Math.round(f.x - f.r), Math.round(f.y - f.r), Math.ceil(f.r * 2), Math.ceil(f.r * 2)); } else disc(ctx, f.x, f.y, f.r * (0.7 + 0.6 * (1 - f.life / f.max)), f.color); }
  ctx.globalAlpha = 1;
  applyLighting(ctx, g, t, vis);
  ctx.setTransform(UI.dpr * z, 0, 0, UI.dpr * z, -UI.camX * z * UI.dpr + UI.dox, -UI.camY * z * UI.dpr + UI.doy); drawWeatherAir(ctx, g, vis, t);
  if (DEBUG.hitboxes) {
    ctx.lineWidth = 1.5;
    for (const zb of g.zombies) if (vis(zb.x, zb.y, 60)) {
      ctx.strokeStyle = zb.state === 'active' ? '#ff0000' : '#0066ff';
      ctx.beginPath(); ctx.arc(zb.x, zb.y, zb.r, 0, 6.3); ctx.stroke();
      if (zb.reach) { ctx.strokeStyle = '#ff9900'; ctx.beginPath(); ctx.arc(zb.x, zb.y, zb.r + zb.reach, 0, 6.3); ctx.stroke(); }
      ctx.fillStyle = '#000'; ctx.font = '10px monospace'; ctx.textAlign = 'center'; ctx.fillText(zb.type + ':' + zb.state, zb.x, zb.y + zb.r + 12);
    }
    ctx.strokeStyle = '#00aa00'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.stroke();
    if (g.zanta) { ctx.strokeStyle = '#ff0000'; ctx.beginPath(); ctx.arc(g.zanta.x, g.zanta.y, g.zanta.r, 0, 6.3); ctx.stroke(); }
    for (const o of g.obstacles) { ctx.strokeStyle = '#8800ff'; if (o.shape === 'circle') { ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 6.3); ctx.stroke(); } else ctx.strokeRect(o.x, o.y, o.w, o.h); }
  }
  // names, zombie !/? marks and speech are drawn by drawLabels (bossdraw.js) in screen space
  drawSnowfall.off = g.wx && (Weather.wet(g) || g.wx.now === 'heat');
  if (!(g.stage && g.stage.indoor)) drawSnowfall(ctx, t);
  UI.zw = z; drawWeatherScreen(ctx, g, t);
  if (CONFIG.lighting.darkness * wxNight(g) > 0.25) drawVignette(ctx);
  ctx.setTransform(UI.dpr, 0, 0, UI.dpr, UI.dox, UI.doy);
  UI.zw = z; UI.z = z0;
}

// -------------------------------------------------------------------- HUD --
function drawHUD(ctx, g, showDebug) {
  const s = UI.s, p = g.p, dur = CONFIG.run.durationSec, T = CONFIG.theme;
  drawVsScreenFx(ctx, g); drawWeatherChip(ctx, g);
  if (g.phase === 1) drawChestArrows(ctx, g);
  const over = !g.story && !g.zdtm && g.t >= dur;
  // timer (a run shows its objective instead)
  const remaining = g.invite ? Math.max(0, Invite.C.limit - g.invite.t) : dur - g.t;
  if (g.story || g.zdtm) drawRunTop(ctx, g);
  else text(ctx, over ? 'OVERTIME' : fmtTime(remaining), UI.w / 2, 24 * s, 30, over ? '#ff6b6b' : '#fff', 'center');
  let alive = 0; for (const h of g.humans) if (h.state === 'active') alive++;
  const narrow = UI.w < 560;   // phone in portrait: shorter labels, buttons under the minimap
  const phaseLabel = g.invite && g.invite.ms ? g.invite.ms.label(g) : g.invite && g.phase === 1 ? 'Crates to base  ' + g.scn.got + '/' + Invite.C.crates : narrow ? (g.phase === 1 ? (over ? 'Beat Zanta!' : 'Survive!') + '  Allies ' + alive : 'Tagged ' + g.tally + '  Left ' + alive)
    : g.phase === 1 ? (over ? 'Defeat Zanta to win!' : 'HUMAN - survive!') + '   Allies: ' + alive : 'ZOMBIE - hunt the humans! Tagged: ' + g.tally + '   Left: ' + alive;
  if (!g.story && !g.zdtm && !(g.invite && g.invite.ms && g.phase === 1)) text(ctx, g.invite && g.phase === 2 ? 'Tagged ' + g.tally : phaseLabel, UI.w / 2, 50 * s, narrow ? 12 : 14, g.phase === 1 ? '#cfe6ff' : '#9be37b', 'center');
  if (g.phase === 2 && g.p.needBase && !g.sweep) {
    const P2 = g.p, bx = g.base.x - P2.x, by = g.base.y - P2.y, a = Math.atan2(by, bx), pulse = 0.6 + 0.4 * Math.sin(performance.now() / 180);
    const far = Math.round(nearestHumanDist(g, P2) / (P2.r * 2)), needFar = CONFIG.player.respawnBodies;
    const status = g.invite && Invite.outText(g) ? Invite.outText(g) : P2.baseT > 0 ? 'Back to base in ' + P2.baseT.toFixed(1) + 's'
      : P2.hideT > 0 ? 'Respawning ' + Math.max(0, (CONFIG.player.respawnHideSec || 1.5) - P2.hideT).toFixed(1) + '...'
      : P2.seen ? 'A human can see you - get behind cover'
      : !P2.farOk ? 'Too close - get ' + needFar + ' body lengths away (' + Math.min(far, needFar) + '/' + needFar + ')' : 'Hold still out of sight...';
    const nb = g.story ? (g.zanta ? 1 : 0) + (g.bosses || []).length : 0;       // (below the boss bars)
    const oy0 = g.invite && narrow ? UI.h * 0.19 + 46 : (narrow ? Math.max(UI.runTopBottom || 0, 160 * s) + 14 * s : (g.story || g.zdtm ? 100 : 72) * s) + (nb ? nb * 20 + 8 : 0) * s + (g.invite && g.invite.ms ? (narrow ? UI.h * 0.19 + 34 : 56 * s) : 0); UI.outY = oy0;
    text(ctx, 'OUT', UI.w / 2, oy0, 22, '#ff8888', 'center');
    text(ctx, status + (P2.baseT > 0 ? '' : narrow ? '' : '   (or ' + (Pad.active ? (Pad.custom ? 'your reload button' : 'the left button of the four') : Input.isTouch ? 'tap BASE' : 'press R') + ' for the base)'), UI.w / 2, oy0 + 22 * s, narrow ? 13 : 15, '#ffd166', 'center');
    ctx.save(); ctx.translate(UI.w / 2 + Math.cos(a) * 70 * s, (g.invite && g.invite.ms ? oy0 + 62 * s : 110 * s) + Math.sin(a) * 28 * s); ctx.rotate(a); ctx.globalAlpha = pulse;
    ctx.fillStyle = '#7bdc7b'; ctx.beginPath(); ctx.moveTo(14 * s, 0); ctx.lineTo(-8 * s, -9 * s); ctx.lineTo(-8 * s, 9 * s); ctx.fill(); ctx.restore();
  }

  if (g.phase === 1) {
    // level + xp bar
    const need = xpNeed(g), bw = 150 * s;
    if (g.noLevels) text(ctx, 'Sprint', 12, 33 * s, 12, '#cfe6ff', 'left', false);      // campaign: cards after the mission, no levels
    else {
      text(ctx, 'Lv ' + g.level, 12, 20 * s, 16, '#fff');
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(12, 34 * s, bw, 8 * s);
      ctx.fillStyle = '#3ddc84'; ctx.fillRect(12, 34 * s, bw * clamp(g.xp / need, 0, 1), 8 * s);
    }
    const smax = staminaMax(g), sk = clamp((p.stam === undefined ? smax : p.stam) / smax, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(12, 44 * s, bw, 5 * s);
    ctx.fillStyle = p.exh ? '#ff6b6b' : p.dashT > 0 ? '#ffd166' : '#7bf0a0'; ctx.fillRect(12, 44 * s, bw * sk, 5 * s);
    if (p.exh || (g.story ? UI.w / 2 > 18 + 530 * s : !narrow)) text(ctx, p.exh ? 'WINDED' : Input.isTouch ? 'SPRINT: push stick further out' : Pad.active ? 'left trigger: sprint' : 'SHIFT sprint', 18 + bw, 46 * s, 10, p.exh ? '#ff6b6b' : 'rgba(207,230,255,0.75)', 'left', false);
    // tag pips
    if (!g.noLevels || p.armor || p.antidote) { text(ctx, 'Tags', 12, 58 * s, 12, '#cfe6ff', 'left', false);
    const pips = [['base', '#ffffff'], ['antidote', '#ff9ecb'], ['armor', '#9bb7ff']];
    pips.forEach(([k, col], i) => {
      const on = k === 'base' || p[k];
      ctx.beginPath(); ctx.arc(60 * s + i * 20 * s, 58 * s, 7 * s, 0, 6.3);
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,25,45,0.85)'; ctx.stroke(); ctx.fillStyle = on ? col : 'rgba(10,25,45,0.55)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
    }); }
    // weapons + passives (icons) and candy coins
    text(ctx, isNinja(g) ? 'Socks only' : CONFIG.blasters[p.blaster].name, 12, 76 * s, 12, T.gold, 'left');
    let ey = drawInventory(ctx, g, 12, 86 * s) + 10 * s;
    const labels = { speed: 'SPEED', rapid: 'RAPID FIRE', shield: 'SHIELD', cloak: 'CLOAK (fire to reveal)' };
    for (const k in p.eff) if (p.eff[k] > 0) { text(ctx, labels[k] + ' ' + Math.ceil(p.eff[k]) + 's', 12, ey, 14, k === 'cloak' ? '#4dd2ff' : '#ffd166'); ey += 20 * s; }
    if (p.martyrT > 0) { text(ctx, 'MARTYR ' + Math.ceil(p.martyrT) + 's', 12, ey, 16, '#ff6b6b'); ey += 20 * s; }
    if (p.dualT > 0) { text(ctx, 'OFDEEZ NUTS ' + Math.ceil(p.dualT) + 's', 12, ey, 14, '#ff7a1a'); ey += 20 * s; }
  } else if (!g.invite || CONFIG.player.zombieHp > 1) {
    text(ctx, 'Zombie HP', 12, 20 * s, 14, '#fff');
    for (let i = 0; i < CONFIG.player.zombieHp; i++) { ctx.fillStyle = i < p.hp ? '#8fd14f' : 'rgba(255,255,255,0.2)'; ctx.fillRect(12 + i * 18 * s, 32 * s, 14 * s, 10 * s); }
  }

  // Zanta + boss health bars
  drawBossBars(ctx, g);

  // minimap
  const A = CONFIG.arena, mw = 140 * s, mh = mw * A.height / A.width, mx = UI.w - mw - 10, my = 10;
  if (g.phase === 1) {
    drawAmmo(ctx, g);
    const sp = g.special, ready = g.p.spT <= 0, sx = Input.isTouch ? 0 : 14 * s, spCd = specialCd(g);
    if (!Input.isTouch) drawSocks(ctx, g);
    if (!Input.isTouch && sp) {                                           // special move indicator (bottom-left)
      const bw = 150 * s, by = UI.h - 70 * s;
      ctx.fillStyle = 'rgba(10,25,40,0.62)'; rrect(ctx, sx, by - 16 * s, bw, 40 * s, 8 * s); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = ready ? '#ffd166' : 'rgba(255,255,255,0.35)'; ctx.stroke();
      text(ctx, (Pad.active ? '     ' : 'E: ') + sp.name + (g.spLvl > 1 ? ' Lv' + g.spLvl : ''), sx + 10 * s, by - 3 * s, 13, ready ? '#ffd166' : '#9fb0c0', 'left'); if (Pad.active) Pad.glyph(ctx, 'A', sx + 17 * s, by - 3 * s, 4.5 * s);
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(sx + 10 * s, by + 10 * s, bw - 20 * s, 5 * s);
      ctx.fillStyle = ready ? '#ffd166' : '#6fb3ff'; ctx.fillRect(sx + 10 * s, by + 10 * s, (bw - 20 * s) * (ready ? 1 : 1 - g.p.spT / spCd), 5 * s);
    }
    if (g.p.stunT > 0) {
      text(ctx, 'STUNNED! ' + Math.ceil(g.p.stunT) + 's', UI.w / 2, UI.h * 0.3, 30, '#ffb36b', 'center');
      text(ctx, 'Wait for an ally to touch you to cure it', UI.w / 2, UI.h * 0.3 + 30 * s, 15, '#fff', 'center', false);
    }
  }
  // pause button (left of the minimap)
  const narrow2 = UI.w < 560, pb = narrow2 ? { x: UI.w - 10 - 38 * s, y: my + mh + 6, w: 38 * s, h: 38 * s } : { x: mx - 46 * s, y: my, w: 38 * s, h: 38 * s };
  ctx.fillStyle = 'rgba(10,25,40,0.65)'; rrect(ctx, pb.x, pb.y, pb.w, pb.h, 8 * s); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fillRect(pb.x + pb.w * 0.3, pb.y + pb.h * 0.25, pb.w * 0.14, pb.h * 0.5); ctx.fillRect(pb.x + pb.w * 0.56, pb.y + pb.h * 0.25, pb.w * 0.14, pb.h * 0.5);
  UI.buttons.push({ id: 'pause', x: pb.x, y: pb.y, w: pb.w, h: pb.h });
  // music on/off button (speaker icon)
  const mb = { x: pb.x - 46 * s, y: pb.y, w: 38 * s, h: 38 * s }, on = Music.isOn();
  ctx.fillStyle = 'rgba(10,25,40,0.65)'; rrect(ctx, mb.x, mb.y, mb.w, mb.h, 8 * s); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
  const sx = mb.x + mb.w * 0.3, sy = mb.y + mb.h / 2;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(sx - 6 * s, sy - 4 * s); ctx.lineTo(sx, sy - 4 * s); ctx.lineTo(sx + 7 * s, sy - 10 * s); ctx.lineTo(sx + 7 * s, sy + 10 * s); ctx.lineTo(sx, sy + 4 * s); ctx.lineTo(sx - 6 * s, sy + 4 * s); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  if (on) { ctx.beginPath(); ctx.arc(sx + 7 * s, sy, 6 * s, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(sx + 7 * s, sy, 11 * s, -0.9, 0.9); ctx.stroke(); }
  else { ctx.strokeStyle = '#ff6b6b'; ctx.beginPath(); ctx.moveTo(mb.x + mb.w * 0.2, mb.y + mb.h * 0.2); ctx.lineTo(mb.x + mb.w * 0.8, mb.y + mb.h * 0.8); ctx.stroke(); }
  UI.buttons.push({ id: 'music', x: mb.x, y: mb.y, w: mb.w, h: mb.h });
  Input.noJoyRects = [pb, mb];
  ctx.fillStyle = 'rgba(10,25,40,0.55)'; ctx.fillRect(mx, my, mw, mh); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(mx, my, mw, mh);
  const kx = mw / A.width, ky = mh / A.height;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (const o of g.obstacles) if (o.poly) { ctx.save(); ctx.beginPath(); ctx.rect(mx, my, mw, mh); ctx.clip(); ctx.beginPath(); o.poly.forEach((q) => ctx.lineTo(mx + q[0] * kx, my + q[1] * ky)); ctx.fill(); ctx.restore(); } else ctx.fillRect(mx + o.bx * kx, my + o.by * ky, Math.max(1.5, o.bw * kx), Math.max(1.5, o.bh * ky));
  if (g.invite && g.invite.ms) g.invite.ms.mini(ctx, mx, my, kx, ky, g);
  ctx.fillStyle = '#7bdc4f'; for (const z of g.zombies) if (z.x > 0 && z.y > 0 && z.x < A.width && z.y < A.height) ctx.fillRect(mx + z.x * kx - 1, my + z.y * ky - 1, 2, 2);
  ctx.fillStyle = '#ffd166'; for (const pr of g.presents) { const z2 = pr.kind === 'special' ? 3 + Math.sin(performance.now() / 150) : 1.5; ctx.fillRect(mx + pr.x * kx - z2, my + pr.y * ky - z2, z2 * 2, z2 * 2); }
  for (const h of g.humans) if (h.state === 'active') { ctx.fillStyle = h.team ? TEAM[h.team].color : h.vip ? '#ffd166' : h.sq ? h.sq.color : '#5aa9ff'; ctx.fillRect(mx + h.x * kx - 1.5, my + h.y * ky - 1.5, 3, 3); }
  if (typeof scnTarget === 'function' && (g.story || g.invite)) { const tg = scnTarget(g); if (tg) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx + tg.x * kx, my + tg.y * ky, 5 + Math.sin(performance.now() / 150), 0, 6.3); ctx.stroke(); } }
  if (g.krampus) { ctx.fillStyle = Math.floor(performance.now() / 200) % 2 ? '#ff2b2b' : '#fff'; ctx.beginPath(); ctx.arc(mx + clamp(g.krampus.x, 0, A.width) * kx, my + clamp(g.krampus.y, 0, A.height) * ky, 4, 0, 6.3); ctx.fill(); }
  if (g.zanta) { ctx.fillStyle = '#ff2b2b'; ctx.beginPath(); ctx.arc(mx + g.zanta.x * kx, my + g.zanta.y * ky, 4, 0, 6.3); ctx.fill(); }
  if (g.bosses) for (const b of g.bosses) if (!b.hidden) { ctx.fillStyle = '#ff7a2a'; ctx.beginPath(); ctx.arc(mx + b.x * kx, my + b.y * ky, 4, 0, 6.3); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(mx + p.x * kx, my + p.y * ky, 3, 0, 6.3); ctx.fill();

  // banner
  if (g.banner) {
    ctx.globalAlpha = Math.min(1, g.banner.t);
    let fs = 28; ctx.font = 'bold ' + Math.round(fs * s) + 'px system-ui, Arial, sans-serif';
    const tw = ctx.measureText(g.banner.text).width; if (tw > UI.w * 0.92) fs = Math.max(12, fs * UI.w * 0.92 / tw);
    text(ctx, g.banner.text, UI.w / 2, g.phase === 2 && g.p.needBase && !g.sweep ? Math.max(UI.h * 0.3, (UI.outY || 0) + (g.invite && narrow ? 130 : 54) * s) : UI.h * 0.3, fs, g.banner.color, 'center');
    ctx.globalAlpha = 1;
  }

  // touch controls: SOCK + SPECIAL by the right thumb; FIRE only for the manual-aim blasters (or hardcore)
  if (Input.isTouch && g.phase) {
    const bl = CONFIG.blasters[g.p.blaster], showFire = g.phase === 1 && (bl.manual || g.ammoLim);
    const r = 44 * s, fx = UI.w - r - 26, fy = UI.h - r - 34;
    if (showFire) {
      Input.fireBtn.x = fx; Input.fireBtn.y = fy; Input.fireBtn.r = r;
      const active = Input.fireId !== null;
      ctx.beginPath(); ctx.arc(fx, fy, r, 0, 6.3); ctx.fillStyle = active ? 'rgba(200,16,46,0.9)' : 'rgba(200,16,46,0.55)'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
      text(ctx, 'FIRE', fx, fy, 18, '#fff', 'center');
    } else { Input.fireBtn.r = 0; Input.fireId = null; }
    if (g.phase === 1) {                                           // SOCK: bottom-right, or left of FIRE
      const kr = r * (showFire ? 0.6 : 0.78), kx = showFire ? fx - r - kr - 10 * s : fx, ky = showFire ? fy - r - 10 * s : fy, has = g.p.socks > 0;
      Input.sockBtn.x = kx; Input.sockBtn.y = ky; Input.sockBtn.r = kr;
      ctx.beginPath(); ctx.arc(kx, ky, kr, 0, 6.3); ctx.fillStyle = has ? 'rgba(43,95,168,0.7)' : 'rgba(60,70,85,0.6)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
      drawIcon(ctx, 'sock', kx, ky, kr * 1.05);
      text(ctx, 'SOCK ' + g.p.socks + '/' + sockCarry(g) + (g.p.bonusSocks ? ' +' + g.p.bonusSocks : ''), kx, ky + kr + 9 * s, 12, has ? '#ffffff' : '#ffd166', 'center');
    } else Input.sockBtn.r = 0;
    if (g.phase === 2 && g.p.needBase && !g.sweep) {     // RESPAWN AT BASE
      const br = r * 0.85, busy = g.p.baseT > 0;
      const fx0 = fx, fy0 = fy; { const fx = g.invite ? br + 10 : fx0, fy = g.invite ? Math.max(UI.h * 0.19, 128) + (narrow ? 88 : 58) + br : fy0;      // campaign: on the left, under Leave, far from the thumb on the trick button
      Input.baseBtn.x = fx; Input.baseBtn.y = fy; Input.baseBtn.r = br;
      ctx.beginPath(); ctx.arc(fx, fy, br, 0, 6.3); ctx.fillStyle = busy ? 'rgba(110,220,90,0.85)' : 'rgba(46,120,50,0.7)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
      text(ctx, busy ? g.p.baseT.toFixed(1) + 's' : 'BASE', fx, fy - 6 * s, 15, '#fff', 'center'); text(ctx, busy && g.invite ? 'cancel' : 'respawn', fx, fy + 12 * s, 10, '#eaffea', 'center', false); }
    } else Input.baseBtn.r = 0;
    const top = showFire ? { x: fx, y: fy, r } : { x: Input.sockBtn.x, y: Input.sockBtn.y, r: Input.sockBtn.r || r * 0.78 };
    if (g.phase === 1 && g.special) {                              // SPECIAL above (once you own one)
      const sr = r * 0.72, sx2 = top.x - top.r * 0.2, sy2 = top.y - top.r - sr - 18 * s, rdy = g.p.spT <= 0;
      Input.specialBtn.x = sx2; Input.specialBtn.y = sy2; Input.specialBtn.r = sr;
      ctx.beginPath(); ctx.arc(sx2, sy2, sr, 0, 6.3); ctx.fillStyle = rdy ? 'rgba(255,209,102,0.7)' : 'rgba(60,80,110,0.6)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
      if (!rdy) { ctx.beginPath(); ctx.moveTo(sx2, sy2); ctx.arc(sx2, sy2, sr, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - g.p.spT / specialCd(g))); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill(); }
      text(ctx, 'SPECIAL', sx2, sy2, 12, '#fff', 'center');
    } else Input.specialBtn.r = 0;
    if (Input.joy) {
      const j = Input.joy, dx = j.x - j.ox, dy = j.y - j.oy, l = Math.hypot(dx, dy) || 1, R = Input.joyRange();
      const spr = !!Input.joySprint, mm = Math.min(l, R.on * 1.08);
      ctx.beginPath(); ctx.arc(j.ox, j.oy, R.full, 0, 6.3); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(j.ox, j.oy, R.on, 0, 6.3); ctx.strokeStyle = spr ? 'rgba(123,240,160,0.9)' : 'rgba(123,240,160,0.45)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(j.ox + dx / l * mm, j.oy + dy / l * mm, 24, 0, 6.3); ctx.fillStyle = spr ? 'rgba(123,240,160,0.8)' : 'rgba(255,255,255,0.6)'; ctx.fill();
      if (spr) text(ctx, 'SPRINT', j.ox, Math.max(14, j.oy - R.on - 12), 11, '#7bf0a0', 'center', false);
    }
  } else { Input.fireBtn.r = 0; Input.sockBtn.r = 0; Input.specialBtn.r = 0; Input.baseBtn.r = 0; }
  if (DEBUG.stats) {
    const c = { active: 0, out: 0, circling: 0, planted: 0 }; for (const z of g.zombies) c[z.state]++;
    text(ctx, 'FPS ' + Math.round(UI.fps || 0) + '  zombies a' + c.active + ' o' + c.out + ' c' + c.circling + ' p' + c.planted + '  darts ' + g.darts.length + '  bullets ' + g.bullets.length, UI.w / 2, UI.h - 96 * s, 12, '#ffe', 'center', false);
  }
  if (typeof drawRunHUD === 'function') drawRunHUD(ctx, g);
  if (g.invite) Invite.hud(ctx, g);
  if (showDebug) text(ctx, 'ESC pause   M music' + (typeof Dev !== 'undefined' && Dev.on ? '   DEBUG  ] +1 min   L level up   t=' + fmtTime(g.t) : ''), UI.w / 2, UI.h - 14 * s, 12, 'rgba(255,255,255,0.7)', 'center', false);
}

// --------------------------------------------------------------- overlays --
function drawLevelUp(ctx, g) {
  ctx.fillStyle = 'rgba(8,20,35,0.78)'; ctx.fillRect(0, 0, UI.w, UI.h);
  const s = UI.s, cx = UI.w / 2;
  text(ctx, g.spChoice ? 'SPECIAL MOVE!' : 'LEVEL UP!  Level ' + g.level, cx, UI.h * 0.13, 34, CONFIG.theme.gold, 'center');
  text(ctx, 'Pick one (tap a card, or press 1 / 2 / 3)', cx, UI.h * 0.13 + 32 * s, 15, '#cfe6ff', 'center', false);
  const n = g.choices.length, portrait = UI.w < UI.h;
  const cw = portrait ? Math.min(UI.w - 40, 420 * s) : Math.min(260 * s, (UI.w - 60) / n), ch = portrait ? Math.min(120 * s, (UI.h * 0.7) / n - 12) : 200 * s;
  g.choices.forEach((c, i) => {
    const x = portrait ? cx : cx + (i - (n - 1) / 2) * (cw + 16);
    const y = portrait ? UI.h * 0.3 + i * (ch + 14) + ch / 2 : UI.h * 0.5;
    const bx = x - cw / 2, by = y - ch / 2;
    ctx.fillStyle = i % 2 ? '#0b6e4f' : '#a30f27'; rrect(ctx, bx, by, cw, ch, 14 * s); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    if (g.banishMode) { ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 4; ctx.stroke(); }
    text(ctx, (i + 1) + '', bx + 16, by + 18 * s, 16, CONFIG.theme.gold);
    const isz = Math.min(36 * s, ch * 0.3);
    if (portrait) drawIcon(ctx, choiceIcon(c.id), bx + 14 + isz / 2 + 14 * s, by + ch / 2, isz);
    else drawIcon(ctx, choiceIcon(c.id), x, by + ch * 0.2, isz);
    if ((c.id.startsWith('p:') || c.id.startsWith('w:')) && !/Lv \d/.test(c.title)) text(ctx, 'NEW!', bx + cw - 30 * s, by + 16 * s, 12, '#7bf0a0', 'center');
    const pad = portrait ? 14 + isz + 22 * s : 0, tx = portrait ? bx + pad + (cw - pad) / 2 : x;   // portrait: text sits right of the icon
    text(ctx, c.title, tx, by + ch * (portrait ? 0.34 : 0.44), 20, '#fff', 'center');
    wrapText(ctx, c.desc, tx, by + ch * (portrait ? 0.62 : 0.68), cw - 24 - pad, 14 * s, '#e8f1fa');
    UI.buttons.push({ id: 'pick' + i, x: bx, y: by, w: cw, h: ch });
  });
  if (g.inv && !g.spChoice) drawLevelUpExtras(ctx, g);
}
function wrapText(ctx, str, x, y, maxW, size, color) {
  ctx.font = Math.round(size) + 'px system-ui, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = color; ctx.textBaseline = 'middle';
  const words = str.split(' '); let line = '', ly = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, ly); line = w; ly += size * 1.25; } else line = test;
  }
  ctx.fillText(line, x, ly);
}

function drawEnd(ctx, g) {
  const r = g.result, s = UI.s;
  if ((r.story || r.zdtm) && typeof drawRunEnd === 'function') { drawRunEnd(ctx, g); return; }
  ctx.fillStyle = 'rgba(8,20,35,0.85)'; ctx.fillRect(0, 0, UI.w, UI.h);
  // short landscape phone: results on the left, buttons on the right
  const wide = UI.h < 520 && UI.w > UI.h * 1.3, cx = wide ? UI.w * 0.32 : UI.w / 2, bx = wide ? UI.w * 0.76 : UI.w / 2;
  const y0 = wide ? Math.max(40 * s, UI.h * 0.14) : UI.h * 0.2, sc = wide ? 0.85 : 1;
  if (!wide && y0 > 110 * s) drawLogo(ctx, cx, y0 - 72 * s, 70 * s);
  text(ctx, r.win ? 'HUMANS WIN!' : 'ZOMBIES WIN', cx, y0, 54 * sc, r.win ? CONFIG.theme.gold : '#8fd14f', 'center');
  text(ctx, r.reason, cx, y0 + 52 * s * sc, 16, '#cfe6ff', 'center', false);
  fit(ctx, (r.pts !== undefined ? 'SCORE ' + r.pts + ' pts   -   ' : '') + 'Time as a human: ' + fmtTime(r.humanSec), cx, y0 + 100 * s * sc, 22 * sc, r.pts !== undefined ? '#ffd166' : '#fff', 'center', true, wide ? 2 * Math.min(cx - 6, bx - 126 * s - cx) : UI.w - 16);
  text(ctx, 'Humans tagged as a zombie: ' + r.tally, cx, y0 + 134 * s * sc, 18 * sc, '#9be37b', 'center');
  text(ctx, 'Zombies tagged by blasters: ' + g.kills, cx, y0 + 162 * s * sc, 16 * sc, '#cfe6ff', 'center', false);
  text(ctx, 'Saved to the ' + (g.run.mode === 'hardcore' ? 'HARDCORE' : 'UPGRADES') + ' leaderboard' + (Store.hasRemote() ? ' (shared)' : ' (this device)'), cx, y0 + 192 * s * sc, 14, CONFIG.theme.gold, 'center', false);
  if (r.dev) text(ctx, 'DEV run: on the board with a DEV tag, no rank, no Brains', cx, y0 + 218 * s * sc, 15 * sc, '#ff9a9a', 'center');
  else if (r.brains) text(ctx, '+' + r.brains.earned + ' Brains   (total ' + r.brains.total + ')', cx, y0 + 218 * s * sc, 20 * sc, '#ff9ecb', 'center');
  if ((r.brains && r.brains.unlocked)) text(ctx, 'NEW STAGE UNLOCKED: ' + (r.brains && r.brains.unlocked), cx, y0 + 244 * s * sc, 16 * sc, '#7bf0a0', 'center');
  const by = wide ? UI.h / 2 - 66 * s : y0 + ((r.brains && r.brains.unlocked) ? 290 : 264) * s;
  if (wide) drawLogo(ctx, bx, by - 70 * s, 64 * s);
  button(ctx, 'again', 'PLAY AGAIN', bx, by, 240, 52, CONFIG.theme.red);
  button(ctx, 'board', 'LEADERBOARD', bx, by + 66 * s, 240, 46, CONFIG.theme.green);
  button(ctx, 'title', 'MAIN MENU', bx, by + 126 * s, 240, 42, '#33506b');
}

// -------------------------------------------------------- pause + settings --
function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,20,35,0.8)'; ctx.fillRect(0, 0, UI.w, UI.h);
  const cx = UI.w / 2, s = UI.s, y = UI.h * 0.2;
  text(ctx, 'PAUSED', cx, y, 48, CONFIG.theme.gold, 'center');
  const st = Math.min(1, (UI.h - y - 50 * s) / (330 * s)), at = (k) => y + k * s * st;      // short landscape phones: closer together
  button(ctx, 'resume', 'RESUME', cx, at(80), 260, 50 * st, CONFIG.theme.green);
  button(ctx, 'options', 'SETTINGS', cx, at(142), 260, 46 * st, '#33506b');
  button(ctx, 'bug', 'REPORT A BUG', cx, at(198), 260, 46 * st, '#33506b');
  button(ctx, 'restart', 'RESTART RUN', cx, at(254), 260, 46 * st, CONFIG.theme.red);
  button(ctx, 'title', 'QUIT TO MENU', cx, at(310), 260, 46 * st, '#33506b');
  if (Pad.active) button(ctx, 'padhelp', 'CONTROLLER', cx, at(362), 260, 40 * st, '#33506b', 16); else text(ctx, 'Esc / P also resumes', cx, at(350), 13, '#9fc4e8', 'center', false);
}

function drawSettings(ctx, hasGame) {
  backdrop(ctx);
  const s = UI.s, cx = UI.w / 2;
  text(ctx, 'SETTINGS / DEBUG', cx, 34 * s, 28, CONFIG.theme.gold, 'center');
  text(ctx, 'Changes apply immediately and are saved in this browser.', cx, 62 * s, 12, '#cfe6ff', 'center', false);
  const top = 84 * s, bottom = UI.h - 70 * s, rowH = 40 * s, headH = 32 * s;
  const items = [];
  let y = 0;
  Settings.defs.forEach((d, i) => {
    if (d.needsGame) return;                         // the old debug actions live in the DEV panel now
    const h = d.group ? headH : rowH;
    items.push({ d, i, y, h }); y += h;
  });
  const maxScroll = Math.max(0, y - (bottom - top));
  Settings.scroll = clamp(Settings.scroll, 0, maxScroll);
  const colW = Math.min(560 * s, UI.w - 24), x0 = cx - colW / 2;
  ctx.save(); ctx.beginPath(); ctx.rect(0, top, UI.w, bottom - top); ctx.clip();
  for (const it of items) {
    const ry = top + it.y - Settings.scroll, d = it.d;
    if (ry + it.h < top || ry > bottom) continue;
    const mid = ry + it.h / 2;
    if (d.group) { text(ctx, d.group, x0, mid + 4 * s, 15, CONFIG.theme.gold, 'left'); continue; }
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x0, ry + 2, colW, it.h - 4);
    const clipped = (b) => b.y >= top - 2 && b.y + b.h <= bottom + 2;
    if (d.path) {
      text(ctx, d.label, x0 + 10, mid, 14, '#fff', 'left', false);
      const bw = 34 * s, bh = 28 * s, bxPlus = x0 + colW - bw - 8, bxMinus = bxPlus - 76 * s - bw;
      const bm = { id: 'sd:' + it.i + ':-1', x: bxMinus, y: mid - bh / 2, w: bw, h: bh }, bp = { id: 'sd:' + it.i + ':1', x: bxPlus, y: mid - bh / 2, w: bw, h: bh };
      for (const [b, lab] of [[bm, '-'], [bp, '+']]) {
        ctx.fillStyle = '#a30f27'; rrect(ctx, b.x, b.y, b.w, b.h, 6 * s); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
        text(ctx, lab, b.x + b.w / 2, b.y + b.h / 2, 18, '#fff', 'center');
        if (clipped(b)) { b.list = true; UI.buttons.push(b); }
      }
      text(ctx, Settings.format(d), (bxMinus + bw + bxPlus) / 2, mid, 15, CONFIG.theme.gold, 'center');
    } else if (d.toggle) {
      text(ctx, d.label, x0 + 10, mid, 14, '#fff', 'left', false);
      const on = DEBUG[d.toggle], b = { id: 'st:' + it.i, x: x0 + colW - 96 * s, y: mid - 14 * s, w: 88 * s, h: 28 * s };
      ctx.fillStyle = on ? CONFIG.theme.green : '#555'; rrect(ctx, b.x, b.y, b.w, b.h, 6 * s); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
      text(ctx, on ? 'ON' : 'OFF', b.x + b.w / 2, b.y + b.h / 2, 14, '#fff', 'center');
      if (clipped(b)) { b.list = true; UI.buttons.push(b); }
    } else if (d.action) {
      const b = { id: 'sa:' + d.action, x: x0 + 4, y: ry + 4, w: colW - 8, h: it.h - 8 };
      ctx.fillStyle = '#33506b'; rrect(ctx, b.x, b.y, b.w, b.h, 8 * s); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
      text(ctx, d.label, cx, mid, 15, '#fff', 'center');
      if (clipped(b)) { b.list = true; UI.buttons.push(b); }
    }
  }
  ctx.restore();
  if (maxScroll > 0) {
    const th = (bottom - top) * (bottom - top) / (y), ty = top + (bottom - top - th) * (Settings.scroll / maxScroll);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x0 + colW + 4, ty, 5, th);
  }
  button(ctx, 'sback', 'BACK', cx - 90 * s, UI.h - 34 * s, 150, 44, CONFIG.theme.red);
  button(ctx, 'sreset', 'RESET DEFAULTS', cx + 90 * s, UI.h - 34 * s, 170, 44, '#33506b');
}

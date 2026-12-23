'use strict';
// Workshop (spend Brains on permanent upgrades) and Characters (unlock / pick a player).

function metaHeader(ctx, title, tab) {
  backdrop(ctx);
  const s = UI.s, cx = UI.w / 2;
  text(ctx, title, cx, 30 * s, 30, CONFIG.theme.gold, 'center');
  text(ctx, 'Brains: ' + (Meta.p ? Meta.p.brains : 0), cx, 62 * s, 22, '#ff9ecb', 'center');
  const st = Meta.hasRemote() ? ({ shared: 'Saved to the shared server', syncing: 'Syncing...', offline: 'Server offline: saved on this device', local: 'Saved on this device. Type a name on the title screen to play on other devices too', test: 'Test copy: not saved to the server',
    new: 'Saved on this device. Set a PIN on the title screen to save online', locked: 'This name has a PIN. Enter it on the title screen to get its progress' }[Meta.syncStatus] || '') : 'Saved on this device (set leaderboard.remoteUrl to share saves)';
  text(ctx, (Meta.name || 'Anonymous') + ' - ' + st, cx, 84 * s, 12, '#cfe6ff', 'center', false);
  if (Meta.mode === 'hardcore') text(ctx, 'HARDCORE mode ignores upgrades and unlocks. Switch to UPGRADES on the title screen to use them.', cx, 102 * s, 12, '#ff9a9a', 'center', false);
  button(ctx, 'workshop', 'UPGRADES', cx - 90 * s, 128 * s, 160, 32, tab === 'workshop' ? '#6b4a9a' : '#33506b', 14);
  button(ctx, 'chars', 'CHARACTERS', cx + 90 * s, 128 * s, 160, 32, tab === 'chars' ? '#6b4a9a' : '#33506b', 14);
  button(ctx, 'title', 'BACK', cx, UI.h - 34 * s, 160, 44, CONFIG.theme.red);
}

// Scrollable list of cards. items: [{h, draw(ctx, x, y, w, h, addBtn)}]
function metaList(ctx, items, topY) {
  const s = UI.s, top = topY || 152 * s, bottom = UI.h - 66 * s, gap = 8 * s, colW = Math.min(600 * s, UI.w - 20), x0 = UI.w / 2 - colW / 2;
  let total = 0; for (const it of items) total += it.h * s + gap;
  const maxScroll = Math.max(0, total - (bottom - top));
  Settings.scroll = clamp(Settings.scroll, 0, maxScroll);
  ctx.save(); ctx.beginPath(); ctx.rect(0, top, UI.w, bottom - top); ctx.clip();
  let y = top - Settings.scroll;
  for (const it of items) {
    const h = it.h * s;
    if (y + h > top && y < bottom) {
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; rrect(ctx, x0, y, colW, h, 10 * s); ctx.fill();
      it.draw(ctx, x0, y, colW, h, (b) => { if (b.y >= top - 2 && b.y + b.h <= bottom + 2) { b.list = true; UI.buttons.push(b); } });
    }
    y += h + gap;
  }
  ctx.restore();
  if (maxScroll > 0) {
    const th = (bottom - top) * (bottom - top) / total, ty = top + (bottom - top - th) * (Settings.scroll / maxScroll);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x0 + colW + 3, ty, 5, th);
  }
}

function cardButton(ctx, id, label, x, y, w, h, color, addBtn, enabled) {
  ctx.fillStyle = enabled ? color : '#4a4f57'; rrect(ctx, x, y, w, h, 8 * UI.s); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = enabled ? '#fff' : '#777'; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2, 14, enabled ? '#fff' : '#9aa', 'center');
  if (enabled) addBtn({ id, x, y, w, h });
}

function drawWorkshop(ctx) {
  metaHeader(ctx, 'UPGRADES', 'workshop');
  const s = UI.s, items = CONFIG.meta.upgrades.map((u) => ({
    h: 70,
    draw(c, x, y, w, h, addBtn) {
      const lvl = Meta.level(u.id), cost = Meta.nextCost(u.id), tw = w - 24 - 114 * s;
      text(c, u.name, x + 12, y + 20 * s, 17, '#fff', 'left');
      const dl = wrapLines(c, u.desc, tw, 12 * s);
      dl.slice(0, 2).forEach((ln, i) => text(c, ln, x + 12, y + (dl.length > 1 ? 38 : 44) * s + i * 14 * s, 12, '#cfe6ff', 'left', false));
      for (let i = 0; i < u.max; i++) { c.fillStyle = i < lvl ? '#ff9ecb' : 'rgba(255,255,255,0.2)'; c.fillRect(x + 12 + i * 16 * s, y + h - 12 * s, 12 * s, 5 * s); }
      const bw = 104 * s, bh = 38 * s, bx = x + w - bw - 10 * s, by = y + (h - bh) / 2;
      if (cost === null) cardButton(c, '', 'MAXED', bx, by, bw, bh, '#555', addBtn, false);
      else cardButton(c, 'buy:' + u.id, 'BUY ' + cost, bx, by, bw, bh, '#2c6e49', addBtn, Meta.p.brains >= cost);
    },
  }));
  metaList(ctx, items);
}

// Card text wraps to the card; on a narrow phone the button goes under the text and the card grows to fit
function cardLayout(ctx, textX, w) {
  const s = UI.s, colW = Math.min(600 * s, UI.w - 20), narrow = colW < 470 * s, bw = 104 * s;
  const tw = narrow ? colW - textX - 12 * s : colW - textX - bw - 22 * s;
  return { narrow, tw, bw };
}
function drawChars(ctx) {
  metaHeader(ctx, 'CHARACTERS', 'chars');
  const s = UI.s, L = cardLayout(ctx, 70 * s), lh = 15;
  const items = Meta.chars().map((ch) => {
    const desc = wrapLines(ctx, ch.desc, L.tw, 12 * s), spec = wrapLines(ctx, 'Special: ' + ch.special.name + ' - ' + ch.special.desc + ' (' + ch.special.cd + 's cooldown)', L.tw, 12 * s);
    const textH = 32 + (desc.length + spec.length) * lh + 10;
    return {
      h: Math.max(96, textH + (L.narrow ? 48 : 0)),
      draw(c, x, y, w, h, addBtn) {
        const own = Meta.owns(ch.id), sel = Meta.selected() === ch.id && Meta.mode !== 'hardcore';
        if (sel) { c.lineWidth = 3; c.strokeStyle = CONFIG.theme.gold; rrect(c, x, y, w, h, 10 * s); c.stroke(); }
        if (typeof drawCharIcon === 'function') drawCharIcon(c, ch.id, x + 34 * s, y + (L.narrow ? 44 * s : h / 2));
        text(c, ch.name, x + 70 * s, y + 20 * s, 18, own ? '#fff' : '#aab', 'left');
        let yy = y + 40 * s;
        for (const ln of desc) { text(c, ln, x + 70 * s, yy, 12, '#cfe6ff', 'left', false); yy += lh * s; }
        for (const ln of spec) { text(c, ln, x + 70 * s, yy, 12, '#ffd166', 'left', false); yy += lh * s; }
        const bh = 38 * s, bx = L.narrow ? x + (w - L.bw * 1.6) / 2 : x + w - L.bw - 10 * s, by = L.narrow ? y + h - bh - 8 * s : y + (h - bh) / 2, bw = L.narrow ? L.bw * 1.6 : L.bw;
        if (sel) cardButton(c, '', 'SELECTED', bx, by, bw, bh, '#555', addBtn, false);
        else if (own) cardButton(c, 'char:' + ch.id, 'SELECT', bx, by, bw, bh, '#2c6e49', addBtn, true);
        else cardButton(c, 'char:' + ch.id, 'UNLOCK ' + ch.cost, bx, by, bw, bh, '#6b4a9a', addBtn, Meta.p.brains >= ch.cost);
      },
    };
  });
  metaList(ctx, items);
}

// ---------------------------------------------------------------- stages ----
function drawStages(ctx) {
  backdrop(ctx);
  const s = UI.s, cx = UI.w / 2;
  text(ctx, 'CLASSIC: PICK A MAP', cx, 30 * s, 30, CONFIG.theme.gold, 'center');
  text(ctx, CONFIG.stages.unlockAll ? 'Event mode: every stage is open!' : 'Survive long enough on one stage to open the next.', cx, 62 * s, 13, '#cfe6ff', 'center', false);
  button(ctx, 'title', 'BACK', cx, UI.h - 34 * s, 160, 44, CONFIG.theme.red);
  const best = (Meta.p && Meta.p.best) || {}, cur = Meta.stage();
  const items = STAGES.map((st) => ({
    h: 96,
    draw(c, x, y, w, h, addBtn) {
      const open = stageUnlocked(st.id, best), sel = cur === st.id;
      if (sel) { c.lineWidth = 3; c.strokeStyle = CONFIG.theme.gold; rrect(c, x, y, w, h, 10 * s); c.stroke(); }
      // preview swatch: the stage's ground with its icon
      const pw = 64 * s, px = x + 10 * s, py = y + (h - pw) / 2;
      c.save(); rrect(c, px, py, pw, pw, 8 * s); c.clip();
      c.fillStyle = groundPattern(c, st); c.fillRect(px, py, pw, pw);
      if (st.id === 'lake') { c.fillStyle = '#bfe0f5'; c.beginPath(); c.ellipse(px + pw / 2, py + pw / 2, pw * 0.42, pw * 0.3, 0, 0, 6.3); c.fill(); }
      if (st.id === 'shop') { c.fillStyle = '#4a4f58'; c.fillRect(px, py + pw * 0.4, pw, pw * 0.2); c.fillStyle = '#ffd166'; c.fillRect(px + pw * 0.2, py + pw * 0.48, pw * 0.6, 3); }
      if (st.id === 'yard') c.fillStyle = 'rgba(0,0,0,0)';
      c.fillStyle = 'rgba(0,0,0,' + (open ? 0.1 : 0.55) + ')'; c.fillRect(px, py, pw, pw);
      c.restore();
      drawIcon(c, open ? st.icon : 'chest', px + pw / 2, py + pw / 2, pw * 0.55);
      const tx = px + pw + 12 * s;
      text(c, st.name, tx, y + 20 * s, 17, open ? '#fff' : '#aab', 'left');
      wrapLeft(c, st.blurb, tx, y + 42 * s, w - (tx - x) - 120 * s, 12, '#cfe6ff');
      const b = best[st.id];
      text(c, open ? (b ? 'Your best here: ' + fmtTime(b) : 'Not played yet') : 'Locked: survive ' + fmtTime(st.unlock.sec) + ' on ' + stageById(st.unlock.stage).name, tx, y + 80 * s, 11, open ? '#ffd166' : '#ff9a9a', 'left', false);
      const bw = 100 * s, bh = 38 * s, bx = x + w - bw - 10 * s, by = y + (h - bh) / 2;
      cardButton(c, 'stage:' + st.id, open ? 'PLAY' : 'LOCKED', bx, by, bw, bh, sel && open ? '#2c6e49' : '#1d6b8a', addBtn, open);
    },
  }));
  const save = UI.h; metaList(ctx, items, 84 * s);
}
function wrapLeft(ctx, str, x, y, maxW, size, color) {
  ctx.font = Math.round(size * UI.s) + 'px system-ui, Arial, sans-serif';
  const words = str.split(' '); let line = '', yy = y;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { text(ctx, line, x, yy, size, color, 'left', false); line = w; yy += size * UI.s * 1.25; }
    else line = t;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', false);
}

// How to put the game on your phone's home screen (it then opens full screen and works offline)
function drawHomeApp(ctx) {
  backdrop(ctx);
  const s = UI.s, cx = UI.w / 2, w = Math.min(UI.w - 30, 480 * s), ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  text(ctx, 'ADD TO HOME SCREEN', cx, 40 * s, 26, CONFIG.theme.gold, 'center');
  const steps = ios
    ? ['1. Open this page in Safari.', '2. Tap the Share button (the square with the arrow).', '3. Scroll down and tap "Add to Home Screen".', '4. Tap Add. The Z13 icon opens the game full screen, even offline.']
    : ['1. Open this page in Chrome.', '2. Tap the menu (three dots, top right).', '3. Tap "Add to Home screen" or "Install app".', '4. The Z13 icon opens the game full screen, even offline.'];
  let y = 100 * s;
  for (const st of steps) { for (const ln of wrapLines(ctx, st, w, 15 * s)) { text(ctx, ln, cx - w / 2, y, 15, '#fff', 'left', false); y += 22 * s; } y += 10 * s; }
  button(ctx, 'homeback', 'BACK', cx, UI.h - 40 * s, 160, 44, CONFIG.theme.red);
}

// ------------------------------------------------------------- seed screen ----
function drawSeed(ctx, el) {
  backdrop(ctx);
  const s = UI.s, cx = UI.w / 2, w = Math.min(UI.w - 30, 460 * s);
  text(ctx, 'Z13 CAMPAIGN', cx, 46 * s, 30, CONFIG.theme.gold, 'center');
  text(ctx, 'EVENT SEED', cx, 92 * s, 16, '#fff', 'center');
  let y = 112 * s;
  for (const ln of wrapLines(ctx, 'Everyone who types the same seed gets the same missions and bosses, and their scores share a leaderboard category. No seed = a random campaign.', w, 13 * s)) { text(ctx, ln, cx, y, 13, '#cfe6ff', 'center', false); y += 18 * s; }
  y += 8 * s;
  el.style.display = (typeof Dev !== 'undefined' && Dev.open) ? 'none' : 'block';
  el.style.left = (UI.ox + cx - 150 * s) + 'px'; el.style.top = (UI.oy + y) + 'px';
  el.style.width = (300 * s) + 'px'; el.style.fontSize = Math.round(17 * s) + 'px';
  y += 52 * s;
  const typed = String(el.value || '').trim();
  let evPlan = null;
  if (typed) {
    const keep = Seed.code, kr = Seed.random; Seed.set(typed);
    const bad = Seed.invalid, info = bad ? 'That is not a valid event code - check the letters (no I, O, 0 or 1).' : 'Seed ' + Seed.code + ': ' + Seed.describe();
    evPlan = !bad && Seed.plan && Seed.plan.event ? Seed.plan : null;
    for (const ln of wrapLines(ctx, info, w, 12 * s)) { text(ctx, ln, cx, y, 12, bad ? '#ff5a5a' : '#ffd166', 'center', false); y += 17 * s; }
    Seed.set(keep); Seed.random = kr;
  }
  if (evPlan) {                                        // event: pick one of the allowed characters (locked or not)
    if (!evPlan.chars.includes(Seed.pickChar)) Seed.pickChar = evPlan.chars.includes(Meta.p.sel) ? Meta.p.sel : evPlan.chars[0];
    y += 6 * s; text(ctx, 'CHOOSE YOUR CHARACTER', cx, y, 13, '#fff', 'center'); y += 14 * s;
    const per = Math.min(4, evPlan.chars.length), cw = 104;
    evPlan.chars.forEach((id, i) => {
      const col = i % per, row = Math.floor(i / per), n = Math.min(per, evPlan.chars.length - row * per);
      const on = Seed.pickChar === id;
      button(ctx, 'pickc:' + id, Meta.charDef(id).name, cx + (col - (n - 1) / 2) * (cw + 6) * s, y + 16 * s + row * 34 * s, cw, 28, on ? '#2c6e49' : '#33506b', 12);
    });
    y += Math.ceil(evPlan.chars.length / per) * 34 * s + 10 * s;
  }
  y += 14 * s;
  button(ctx, 'seedgo', typed ? 'PLAY THIS SEED' : 'PLAY (RANDOM SEED)', cx, y + 24 * s, 260, 50, CONFIG.theme.red); y += 62 * s;
  if (typed) { button(ctx, 'seednone', 'NO SEED', cx, y + 18 * s, 200, 36, '#33506b', 14); y += 46 * s; }
  const sv = Seed.saved().slice(0, 4);
  if (sv.length) {                                    // your saved seeds, one tap to fill the box
    text(ctx, 'YOUR SAVED SEEDS', cx, y + 4 * s, 12, '#cfe6ff', 'center'); y += 16 * s;
    sv.forEach((c, i) => button(ctx, 'useseed:' + c, c.length > 14 ? c.slice(0, 13) + '..' : c, cx + ((i % 2) - 0.5) * 170 * s, y + 16 * s + Math.floor(i / 2) * 34 * s, 160, 28, '#33506b', 11));
    y += Math.ceil(sv.length / 2) * 34 * s + 12 * s;
  }
  if (typeof Dev !== 'undefined' && Dev.on) { button(ctx, 'seededit', 'SEED EDITOR (DEV)', cx, y + 18 * s, 220, 36, '#6b4a9a', 14); y += 46 * s; }
  button(ctx, 'seedback', 'BACK', UI.h < 520 ? 60 * s : cx, UI.h - 40 * s, UI.h < 520 ? 100 : 160, 44, '#33506b');
}

function drawSeedEdit(ctx) {
  backdrop(ctx);
  const s = UI.s, cx = UI.w / 2, E = Seed.edit, sc = CONFIG.scenarios, defs = Seed.stageDefs();
  const code = Seed.encode(E), wide = UI.w > 760 * s || UI.w > UI.h * 1.25, colX = wide ? Math.max(214 * s, cx - 150 * s) : cx;
  text(ctx, 'Z13 EVENT SEED EDITOR', cx, 30 * s, 24, CONFIG.theme.gold, 'center');
  fit(ctx, 'Event runs: no Workshop upgrades, only the characters below. Stage 0 is always the ZTDM match.', cx, 54 * s, 11, '#cfe6ff', 'center', false, UI.w - 12);
  let y = 82 * s;
  const bw = Math.min(160, (Math.min(UI.w, 460 * s) / s - 30) / 2 - 6);
  defs.forEach((d, i) => {
    text(ctx, 'STAGE ' + (i + 1) + ': ' + stageById(d.stage).name, colX, y, 13, '#fff', 'center'); y += 20 * s;
    button(ctx, 'se:scn:' + i, sc[E.stages[i].scn].name, colX - (bw / 2 + 5) * s, y, bw, 28, '#2c6e49', 12);
    button(ctx, 'se:boss:' + i, bossName(E.stages[i].boss, i + 1), colX + (bw / 2 + 5) * s, y, bw, 28, '#8a2a2a', 12); y += 36 * s;
  });
  text(ctx, 'CHARACTERS ALLOWED', colX, y, 13, '#fff', 'center'); y += 18 * s;
  const all = CONFIG.meta.characters, per = Math.max(2, Math.min(4, Math.floor((Math.min(UI.w, 460 * s) / s - 10) / 106))), cw = 98;
  all.forEach((c, i) => {
    const col = i % per, row = Math.floor(i / per), n = Math.min(per, all.length - row * per);
    const x = colX + (col - (n - 1) / 2) * (cw + 6) * s, on = E.chars.includes(c.id);
    button(ctx, 'se:char:' + c.id, (on ? '* ' : '') + c.name, x, y + row * 32 * s, cw, 26, on ? '#2c6e49' : '#33506b', 11);
  });
  y += Math.ceil(all.length / per) * 32 * s + 4 * s;
  if (!E.chars.length) { text(ctx, 'None ticked = the first 4', colX, y, 11, '#ffb36b', 'center', false); y += 16 * s; }
  // the code, its QR and how to share it
  const q = wide ? Math.min(220 * s, UI.h - 220 * s) : Math.min(150 * s, UI.h - y - 190 * s), qx = wide ? Math.min(cx + 220 * s, UI.w - 146 * s) : cx, qy = wide ? 70 * s + q / 2 : y + q / 2 + 8 * s;
  if (q > 60) QR.draw(ctx, Seed.link(code), qx, qy, q);
  if (!wide) y += q + 18 * s; else y += 8 * s;
  const cy2 = wide ? qy + q / 2 + 26 * s : y;
  text(ctx, code, qx, cy2, 22, '#ffd166', 'center');
  const copied = Seed.copied && performance.now() - Seed.copied < 1500;
  let by = (wide ? cy2 : y) + 30 * s; const sw = wide ? 132 : 150, sx = (wide ? 69 : 80) * s, dy = (wide ? 34 : 38) * s;
  button(ctx, 'se:copy', copied && Seed.copiedWhat === 'copy' ? 'COPIED!' : 'COPY CODE', qx - sx, by, sw, 30, '#33506b', 12);
  button(ctx, 'se:link', copied && Seed.copiedWhat === 'link' ? 'COPIED!' : 'COPY LINK', qx + sx, by, sw, 30, '#33506b', 12); by += dy;
  button(ctx, 'se:salt', wide ? 'NEW CODE' : 'NEW CODE (fresh board)', qx - sx, by, sw, 30, '#6b4a9a', 11);
  button(ctx, 'se:board', 'OPEN PROJECTOR', qx + sx, by, sw, 30, CONFIG.theme.green, 11); by += dy;
  button(ctx, 'se:use', 'PLAY THIS EVENT', qx, by, 200, 34, CONFIG.theme.red, 13);
  button(ctx, 'se:back', 'BACK', 60 * s, UI.h - 30 * s, 100, 36, '#33506b', 12);
}

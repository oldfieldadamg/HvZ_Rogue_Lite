'use strict';
// Workshop (spend Brains on permanent upgrades) and Characters (unlock / pick a player).

function metaHeader(ctx, title, tab) {
  backdrop(ctx);
  const s = UI.s, cx = UI.w / 2;
  text(ctx, title, cx, 30 * s, 30, CONFIG.theme.gold, 'center');
  text(ctx, 'Brains: ' + (Meta.p ? Meta.p.brains : 0), cx, 62 * s, 22, '#ff9ecb', 'center');
  const st = Meta.hasRemote() ? ({ shared: 'Saved to the shared server', syncing: 'Syncing...', offline: 'Server offline: saved on this device' }[Meta.syncStatus] || '') : 'Saved on this device (set leaderboard.remoteUrl to share saves)';
  text(ctx, (Meta.name || 'Anonymous') + ' - ' + st, cx, 84 * s, 12, '#cfe6ff', 'center', false);
  if (Meta.mode === 'hardcore') text(ctx, 'HARDCORE mode ignores upgrades and unlocks. Switch to UPGRADES on the title screen to use them.', cx, 102 * s, 12, '#ff9a9a', 'center', false);
  button(ctx, 'workshop', 'WORKSHOP', cx - 90 * s, 128 * s, 160, 32, tab === 'workshop' ? '#6b4a9a' : '#33506b', 14);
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
      it.draw(ctx, x0, y, colW, h, (b) => { if (b.y >= top - 2 && b.y + b.h <= bottom + 2) UI.buttons.push(b); });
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
  metaHeader(ctx, 'WORKSHOP', 'workshop');
  const s = UI.s, items = CONFIG.meta.upgrades.map((u) => ({
    h: 70,
    draw(c, x, y, w, h, addBtn) {
      const lvl = Meta.level(u.id), cost = Meta.nextCost(u.id);
      text(c, u.name, x + 12, y + 20 * s, 17, '#fff', 'left');
      text(c, u.desc, x + 12, y + 44 * s, 12, '#cfe6ff', 'left', false);
      for (let i = 0; i < u.max; i++) { c.fillStyle = i < lvl ? '#ff9ecb' : 'rgba(255,255,255,0.2)'; c.fillRect(x + 12 + i * 16 * s, y + h - 12 * s, 12 * s, 5 * s); }
      const bw = 104 * s, bh = 38 * s, bx = x + w - bw - 10 * s, by = y + (h - bh) / 2;
      if (cost === null) cardButton(c, '', 'MAXED', bx, by, bw, bh, '#555', addBtn, false);
      else cardButton(c, 'buy:' + u.id, 'BUY ' + cost, bx, by, bw, bh, '#2c6e49', addBtn, Meta.p.brains >= cost);
    },
  }));
  metaList(ctx, items);
}

function drawChars(ctx) {
  metaHeader(ctx, 'CHARACTERS', 'chars');
  const s = UI.s, items = Meta.chars().map((ch) => ({
    h: 96,
    draw(c, x, y, w, h, addBtn) {
      const own = Meta.owns(ch.id), sel = Meta.selected() === ch.id && Meta.mode !== 'hardcore';
      if (sel) { c.lineWidth = 3; c.strokeStyle = CONFIG.theme.gold; rrect(c, x, y, w, h, 10 * s); c.stroke(); }
      if (typeof drawCharIcon === 'function') drawCharIcon(c, ch.id, x + 34 * s, y + h / 2);
      text(c, ch.name, x + 70 * s, y + 20 * s, 18, own ? '#fff' : '#aab', 'left');
      text(c, ch.desc, x + 70 * s, y + 42 * s, 12, '#cfe6ff', 'left', false);
      text(c, 'Signature special (find a gold star): ' + ch.special.name + ' - ' + ch.special.desc, x + 70 * s, y + 64 * s, 12, '#ffd166', 'left', false);
      text(c, 'cooldown ' + ch.special.cd + 's', x + 70 * s, y + 82 * s, 11, '#9fc4e8', 'left', false);
      const bw = 104 * s, bh = 38 * s, bx = x + w - bw - 10 * s, by = y + (h - bh) / 2;
      if (sel) cardButton(c, '', 'SELECTED', bx, by, bw, bh, '#555', addBtn, false);
      else if (own) cardButton(c, 'char:' + ch.id, 'SELECT', bx, by, bw, bh, '#2c6e49', addBtn, true);
      else cardButton(c, 'char:' + ch.id, 'UNLOCK ' + ch.cost, bx, by, bw, bh, '#6b4a9a', addBtn, Meta.p.brains >= ch.cost);
    },
  }));
  metaList(ctx, items);
}

// ---------------------------------------------------------------- stages ----
function drawStages(ctx) {
  backdrop(ctx);
  const s = UI.s, cx = UI.w / 2;
  text(ctx, 'STAGES', cx, 30 * s, 30, CONFIG.theme.gold, 'center');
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
      if (sel) cardButton(c, '', 'SELECTED', bx, by, bw, bh, '#555', addBtn, false);
      else cardButton(c, 'stage:' + st.id, open ? 'PLAY HERE' : 'LOCKED', bx, by, bw, bh, '#1d6b8a', addBtn, open);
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

'use strict';
// V19: the player's SETTINGS screen (home page and pause menu) and the bug report form.
// The long list of tuning values (settings.js) is still there, under ADVANCED, only while the dev menu is on.
const Options = {
  want3d() { return !!Store.load().view3d; },
  save(k, v) { const d = Store.load(); d[k] = v; Store.save(d); },
  setting(path, v) { Settings.setPath(path, v); Settings.persist(); },

  // [id, label, value shown, is it on?, what it does]
  rows() {
    return [
      ['theme', 'Christmas mode', Theme.xmas ? 'ON' : 'OFF', Theme.xmas, 'Snow, Santa hats and carols - or grass, crates and EDM. New runs also get other bosses.'],
      ['3d', '3D graphics', UI.load3d === 'loading' ? 'LOADING' : UI.load3d === 'failed' ? 'NOT AVAILABLE' : UI.on3d ? 'ON' : 'OFF', UI.on3d, 'The same game in 3D. Turn it off if your phone gets hot or slow.'],
      ['wx', 'Weather', Weather.on ? 'ON' : 'OFF', Weather.on, 'Campaign stages 2 to 4: rain, wind, heat, fog, tornadoes, lightning.'],
      ['tod', 'Time of day', Weather.tod ? 'ON' : 'OFF', Weather.tod, 'Some maps by daylight. Off: always night.'],
      ['music', 'Music', Music.isOn() ? 'ON' : 'OFF', Music.isOn(), ''],
      ['song', 'Next song', 'NEXT', Music.isOn(), Music.isOn() ? 'Now playing: ' + Music.nowPlaying() : ''],
      ['sfx', 'Sound effects', CONFIG.audio.sfx > 0 ? 'ON' : 'OFF', CONFIG.audio.sfx > 0, ''],
      ['vib', 'Vibration', CONFIG.haptics.on ? 'ON' : 'OFF', !!CONFIG.haptics.on, 'Android phones only.'],
      ['low', 'Low effects', CONFIG.visual.low ? 'ON' : 'OFF', !!CONFIG.visual.low, 'For slower phones.'],
      ['pad', 'Controller', 'SHOW', true, 'Which button does what. Change them if yours are different.'],
      ['dev', 'Dev menu', Dev.on ? 'ON' : 'OFF', Dev.on, 'Try anything: stages, bosses, weapons. Runs that use it are not scored.'],
    ];
  },
  act(id) {
    if (id === 'theme') Theme.set(!Theme.xmas, true);
    else if (id === '3d') { UI.set3d(!UI.on3d); this.save('view3d', UI.on3d); }
    else if (id === 'wx') { Weather.on = !Weather.on; this.save('wx', Weather.on ? 1 : 0); }
    else if (id === 'tod') { Weather.tod = !Weather.tod; this.save('tod', Weather.tod ? 1 : 0); }
    else if (id === 'music') { if (!(CONFIG.audio.volume > 0)) { this.setting('audio.volume', 35); Music.off = true; } Music.toggle(); }
    else if (id === 'song') { if (Music.started) Music.advance(true); }
    else if (id === 'sfx') { this.setting('audio.sfx', CONFIG.audio.sfx > 0 ? 0 : 55); Music.applyVolume(); }
    else if (id === 'vib') this.setting('haptics.on', CONFIG.haptics.on ? 0 : 1);
    else if (id === 'low') this.setting('visual.low', CONFIG.visual.low ? 0 : 1);
    else if (id === 'dev') Dev.set(!Dev.on, true);
  },
  draw(ctx) {
    backdrop(ctx);
    const s = UI.s, cx = UI.w / 2, w = Math.min(560 * s, UI.w - 24), x0 = cx - w / 2, rows = this.rows();
    text(ctx, 'SETTINGS', cx, 30 * s, 30, CONFIG.theme.gold, 'center');
    const top = 58 * s, bottom = UI.h - 64 * s, rh = Math.min(62 * s, (bottom - top) / rows.length), small = rh < 46 * s;
    rows.forEach(([id, label, val, on, note], i) => {
      const y = top + i * rh, mid = y + rh / 2, bw = 116 * s, bh = Math.min(36 * s, rh - 8);
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; rrect(ctx, x0, y + 2, w, rh - 4, 8 * s); ctx.fill();
      const lines = note && !small ? wrapLines(ctx, note, w - bw - 40 * s, 11 * s).slice(0, 2) : [];
      text(ctx, label, x0 + 14 * s, mid - (lines.length ? 6 + 6 * lines.length : 0) * s, 16, '#fff', 'left');
      lines.forEach((ln, k) => text(ctx, ln, x0 + 14 * s, mid + (6 + k * 13 - (lines.length - 1) * 5) * s, 11, '#9fc4e8', 'left', false));
      button(ctx, id === 'pad' ? 'padhelp' : 'opt:' + id, val, x0 + w - bw / 2 - 10 * s, mid, 116, bh / s, on ? CONFIG.theme.green : '#555d68', val.length > 7 ? 11 : 15);
    });
    const by = UI.h - 32 * s, n = Dev.on ? 3 : 2, step = Math.min(180 * s, (UI.w - 20) / n), bx = (k) => cx + (k - (n - 1) / 2) * step, bw = step / s - 10;
    button(ctx, 'optback', 'BACK', bx(0), by, bw, 42, CONFIG.theme.red, 16); button(ctx, 'bug', 'REPORT A BUG', bx(1), by, bw, 42, '#33506b', 13);
    if (Dev.on) button(ctx, 'settings', 'ADVANCED', bx(2), by, bw, 42, '#6b4a9a', 13);
  },
};

// ------------------------------------------------------------------ bug reports ----
// A snapshot, what the player typed, and the facts needed to find the bug. No name, nothing about the player.
const Bug = {
  shot: '', info: null, state: '', img: null,
  // canvases: bottom to top (the 3D view sits under the 2D one)
  grab(list) {
    try {
      const top = list[list.length - 1], k = Math.min(1, 640 / Math.max(top.width, top.height)), c = document.createElement('canvas');
      c.width = Math.round(top.width * k); c.height = Math.round(top.height * k); const x = c.getContext('2d');
      x.fillStyle = '#071423'; x.fillRect(0, 0, c.width, c.height);
      for (const v of list) x.drawImage(v, 0, 0, c.width, c.height);
      let q = 0.6, s = c.toDataURL('image/jpeg', q); while (s.length > 90000 && q > 0.15) { q -= 0.15; s = c.toDataURL('image/jpeg', q); }
      this.shot = s.length <= 120000 ? s : '';
    } catch (e) { this.shot = ''; }
    this.img = null; if (this.shot) { this.img = new Image(); this.img.src = this.shot; }
  },
  collect(g, screen) {
    const M = Music, r = (v) => Math.round(v * 10) / 10, I = { v: CONFIG.version, at: screen, theme: Theme.xmas ? 'xmas' : 'normal', view: UI.p3 ? '3d' : '2d', dev: Dev.on,
      ua: navigator.userAgent.slice(0, 200), size: innerWidth + 'x' + innerHeight + '@' + r(window.devicePixelRatio || 1), touch: !!Input.isTouch, app: !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches),
      fps: Math.round(UI.fps || 0), updMs: r(UI.updMs || 0), low: CONFIG.visual.low, q3d: typeof World3D !== 'undefined' && World3D.info ? World3D.info : undefined, load3d: UI.load3d,
      music: { started: M.started, off: M.off, vol: CONFIG.audio.volume, sfx: CONFIG.audio.sfx, ctx: M.ctx ? M.ctx.state : 'none', song: M.song && M.song.id, now: M.ctx ? r(M.ctx.currentTime) : 0, next: r(M.nextT || 0), sinceTick: Math.round(performance.now() - (M.tickAt || 0)) } };
    if (g) Object.assign(I, { mode: g.mode, kind: g.zdtm ? 'zdtm' : g.story ? 'campaign' : 'classic', stage: g.stage.id, idx: g.storyIdx, seed: (typeof Seed !== 'undefined' && Seed.code) || '', t: r(g.t), phase: g.phase, char: g.run.char, hard: g.run.mode === 'hardcore',
      p: [Math.round(g.p.x), Math.round(g.p.y)], gun: CONFIG.blasters[g.p.blaster].id, ammo: g.p.ammo, inv: g.inv, evo: g.evo, lvl: g.level, scn: g.scn && g.scn.id, boss: g.stageBossId, bosses: (g.bosses || []).map((b) => b.boss),
      n: { z: g.zombies.length, h: g.humans.length, darts: g.darts.length, bullets: g.bullets.length }, krampus: g.krampus ? [g.krampus.act, Math.round(g.krampus.x), Math.round(g.krampus.y)] : undefined, devUsed: !!g.dev });
    this.info = I; this.state = '';
  },
  send(msg) {
    msg = String(msg || '').trim().slice(0, 400);
    if (!msg && !this.shot) return;
    if (Store.isLocalTest()) { this.state = 'local'; return; }
    Store.bugState = ''; this.state = 'queued';
    Store.send('bugs', { v: CONFIG.version, date: Date.now(), msg: msg || '(no comment)', shot: this.shot, info: JSON.stringify(this.info || {}).slice(0, 5000) });
  },
  status() {
    if (this.state === 'local') return 'This is a test copy on a computer: nothing was sent.';
    return Store.bugState === 'sent' ? 'Sent. Thank you!' : Store.bugState === 'held' ? 'NOT sent: the server refused it. Kept on this phone, next try when you reopen the game.' : 'Sending... (no connection? It goes out later by itself.)';
  },
  draw(ctx, el) {
    backdrop(ctx);
    const s = UI.s, cx = UI.w / 2, w = Math.min(520 * s, UI.w - 24), short = UI.h < 480;
    text(ctx, 'REPORT A BUG', cx, 28 * s, 28, CONFIG.theme.gold, 'center');
    if (this.state) { el.style.display = 'none'; fit(ctx, this.status(), cx, UI.h * 0.4, 18, '#fff', 'center', true, UI.w - 24 * s); button(ctx, 'bugback', 'BACK', cx, UI.h * 0.4 + 70 * s, 200, 46, CONFIG.theme.green); return; }
    const ask = 'What went wrong? This sends your comment, the picture and technical details - not your name.';
    if (UI.w < 560) wrapText(ctx, ask, cx, 50 * s, UI.w - 24, 11, '#cfe6ff'); else text(ctx, ask, cx, 54 * s, 12, '#cfe6ff', 'center', false);
    const side = short && UI.w > UI.h, ih = side ? UI.h - 150 * s : Math.min(UI.h * 0.32, 230 * s), top = (UI.w < 560 ? 84 : 72) * s; let ty = top;
    if (this.img && this.img.naturalWidth) {
      const k = Math.min((side ? Math.min(w * 0.8, UI.w - Math.min(w, UI.w * 0.5) - 36) : w) / this.img.naturalWidth, ih / this.img.naturalHeight), iw = this.img.naturalWidth * k, h2 = this.img.naturalHeight * k, ix = side ? 12 : cx - iw / 2;
      ctx.drawImage(this.img, ix, top, iw, h2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(ix, top, iw, h2); if (!side) ty = top + h2 + 12 * s;
    }
    const ex = side ? UI.w - Math.min(w, UI.w * 0.5) - 12 : cx - w / 2, ew = side ? Math.min(w, UI.w * 0.5) : w, eh = Math.max(60, Math.min(130 * s, UI.h - ty - 80 * s));
    Object.assign(el.style, { display: 'block', left: UI.ox + ex + 'px', top: UI.oy + ty + 'px', width: ew + 'px', height: eh + 'px', fontSize: Math.max(16, Math.round(15 * s)) + 'px' });
    button(ctx, 'bugsend', 'SEND', cx + 85 * s, UI.h - 36 * s, 150, 46, CONFIG.theme.green); button(ctx, 'bugback', 'CANCEL', cx - 85 * s, UI.h - 36 * s, 150, 46, '#33506b');
  },
};

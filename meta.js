'use strict';
// Rogue-lite meta layer: Brains, Workshop upgrades, unlockable characters.
// A profile is saved per player name in localStorage and, when the shared
// leaderboard is configured (CONFIG.leaderboard.remoteUrl), mirrored online so the same name has the same unlocks on any device.
// V24: online saves have a 4-digit PIN. A save lives at vault/<name>/<secret>, where the secret is made from name and PIN.
// The database rules (EVENT.md) never list the secrets and refuse a second one for a name. claimed/<name> says a name has a PIN.
// pinState: 'new' (nobody set a PIN yet), 'locked' (somebody did, this device doesn't know it), 'ok' (this device knows it),
//           'old' (the PIN rules are not published: the open saves/<name> of V23 is used, as before), '' (no name, or not known yet)
const Meta = {
  KEY: 'hvz-xmas-meta-v1',
  mode: 'upgrades',           // 'upgrades' | 'hardcore'
  name: '',
  p: null,                    // current profile
  syncStatus: 'local',
  pinState: '',
  _timer: null,

  key(n) { return (String(n || 'anonymous').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'anonymous').slice(0, 16); },
  blank() { return { brains: 0, up: {}, chars: { survivor: 1 }, sel: 'survivor', runs: 0, rev: 0, stage: 'yard', best: {} }; },
  _all() { try { return JSON.parse(localStorage.getItem(this.KEY)) || {}; } catch (e) { return {}; } },
  _write(d) { try { localStorage.setItem(this.KEY, JSON.stringify(d)); } catch (e) { /* storage unavailable */ } },
  hasRemote() { return !!(CONFIG.leaderboard && CONFIG.leaderboard.remoteUrl); },
  // V22: no name = this device only (everybody without a name used to share one online save)
  nameless() { return this.key(this.name) === 'anonymous'; },
  // V22: a test copy on a computer reads saves but never writes them
  testCopy() { return typeof Store !== 'undefined' && Store.isLocalTest(); },
  base() { return CONFIG.leaderboard.remoteUrl.replace(/\/$/, '') + '/'; },
  secret(k) { return (this._all().pins || {})[k] || ''; },
  _device(f) { const all = this._all(); f(all); this._write(all); },
  // name + PIN -> the secret part of the address (slow on purpose, so trying all PINs costs time)
  async makeSecret(k, pin) {
    const enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('hvz-z13/' + k), iterations: 150000 }, key, 128);
    return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
  },
  // read one address: {ok, val}; ok false = the rules don't allow it. Throws without a connection or when the server has trouble.
  async _get(path) { const r = await fetch(this.base() + path + '.json'); if (r.ok) return { ok: true, val: await r.json() }; if (r.status === 401 || r.status === 403) return { ok: false }; throw new Error('server ' + r.status); },
  async _put(path, v) { const r = await fetch(this.base() + path + '.json', { method: 'PUT', body: JSON.stringify(v) }); if (r.ok) return true; if (r.status === 401 || r.status === 403) return false; throw new Error('server ' + r.status); },
  _take(rem) { const was = this.p; this.p = Object.assign(this.blank(), rem); Level.keep(this.p, was); this.p.up = this.p.up || {}; this.p.best = this.p.best || {}; this.p.chars = Object.assign({ survivor: 1 }, this.p.chars); this._saveLocal(); },
  _isSave(v) { return !!v && typeof v.rev === 'number'; },

  // Switch to the profile for this name (loads local, then merges the shared save if newer).
  use(name) {
    const k = this.key(name);
    if (this.p && this.key(this.name) === k) { this.name = name || ''; return; }
    this.name = name || '';
    const all = this._all();
    this.mode = all.mode || 'upgrades';
    this.remoteTaken = false;
    this.p = Object.assign(this.blank(), all.profiles && all.profiles[k]);
    this.p.up = this.p.up || {}; this.p.chars = Object.assign({ survivor: 1 }, this.p.chars);
    this.syncStatus = 'local'; this.pinState = '';
    if (this.hasRemote() && !this.nameless()) this.connect(k, !(all.profiles && all.profiles[k]));
  },
  // Find out how this name is saved online and fetch the newer copy.
  async connect(k, fresh) {
    const here = () => this.key(this.name) === k; this.syncStatus = 'syncing';
    try {
      const mine = this.secret(k); let r;
      if (mine) {
        r = await this._get('vault/' + k + '/' + mine); if (!here()) return;
        if (r.ok && r.val) {                             // this device knows the PIN
          this.pinState = 'ok'; if (this._isSave(r.val) && r.val.rev > this.p.rev) this._take(r.val); else if (!this._isSave(r.val) || r.val.rev < this.p.rev) this._pushRemote();
          this.syncStatus = this.testCopy() ? 'test' : 'shared'; this._mark(k); return;
        }
        if (r.ok) this._device((d) => { delete d.pins[k]; if (d.marked) delete d.marked[k]; });     // the PIN was reset in the database: ask again
      }
      r = await this._get('claimed/' + k); if (!here()) return;
      if (r.ok && r.val) { this.pinState = 'locked'; this.syncStatus = 'locked'; return; }
      const open = await this._get('saves/' + k), rem = open.ok ? open.val : null; if (!here()) return;      // a save from before V24
      if (this._isSave(rem) && rem.rev > this.p.rev) this._take(rem);
      if (r.ok) { this.pinState = 'new'; this.syncStatus = 'new'; return; }                       // waits for a PIN before anything goes online
      this.pinState = 'old'; if (rem && fresh) this.remoteTaken = true;                            // (title shows a hint)
      if (open.ok && ((!rem && this.p.rev) || (rem && rem.rev < this.p.rev))) this._pushRemote();      // (nothing earned yet: nothing to send)
      this.syncStatus = this.testCopy() ? 'test' : 'shared';
    } catch (e) { if (here()) this.syncStatus = 'offline'; }
  },
  // tell other devices that this name has a PIN (once; the rules only allow it for a name that has a save)
  _mark(k) {
    if (this.testCopy() || (this._all().marked || {})[k]) return;
    this._put('claimed/' + k, true).then(() => this._device((d) => { (d.marked = d.marked || {})[k] = 1; })).catch(() => { /* next time */ });
  },
  // The PIN from the PIN screen. Resolves to 'ok', 'wrong', 'taken' (somebody was faster), 'test', 'offline' or 'old'.
  async setPin(pin) {
    const k = this.key(this.name), here = () => this.key(this.name) === k; if (this.nameless() || !this.hasRemote()) return 'offline';
    try {
      const sec = await this.makeSecret(k, pin), at = 'vault/' + k + '/' + sec, r = await this._get(at); if (!here()) return 'offline';
      if (!r.ok) return 'old';
      if (r.val) {                                       // right PIN: the online save wins, unless this device simply played on from it
        if (this._isSave(r.val) && !(this.p.rev > r.val.rev && (this.p.runs || 0) >= (r.val.runs || 0))) this._take(r.val);
      } else {
        if (this.pinState === 'locked') return 'wrong';
        if (this.testCopy()) return 'test';
        if (!this.p.rev) { this.p.rev = Date.now(); this._saveLocal(); }
        if (!(await this._put(at, this.p))) { if (here()) { this.pinState = 'locked'; this.syncStatus = 'locked'; } return 'taken'; }
      }
      this._device((d) => { (d.pins = d.pins || {})[k] = sec; }); this._mark(k);
      if (here()) { this.pinState = 'ok'; this.syncStatus = this.testCopy() ? 'test' : 'shared'; if (r.val && r.val.rev < this.p.rev) this._pushRemote(); }
      return 'ok';
    } catch (e) { return 'offline'; }
  },
  _saveLocal() {
    const all = this._all(); all.mode = this.mode; all.profiles = all.profiles || {}; all.profiles[this.key(this.name)] = this.p; this._write(all);
  },
  _pushRemote() {
    clearTimeout(this._timer);
    if (!this.hasRemote() || this.nameless() || this.testCopy() || (this.pinState !== 'ok' && this.pinState !== 'old')) return;
    const k = this.key(this.name), p = this.p, url = this.base() + (this.pinState === 'ok' ? 'vault/' + k + '/' + this.secret(k) : 'saves/' + k) + '.json';   // (the name can change before this goes out)
    this._timer = setTimeout(() => {
      fetch(url, { method: 'PUT', body: JSON.stringify(p) }).then((r) => { this.syncStatus = r.ok ? 'shared' : 'offline'; }).catch(() => { this.syncStatus = 'offline'; });
    }, 400);
  },
  save() { this.p.rev = Date.now(); this._saveLocal(); if (this.syncStatus === 'offline' && !this.nameless()) this.connect(this.key(this.name)); else this._pushRemote(); },      // back in range: look again
  setMode(m) { this.mode = m; this._saveLocal(); },
  toggleMode() { this.setMode(this.mode === 'upgrades' ? 'hardcore' : 'upgrades'); },

  // ---- upgrades ----
  def(id) { return CONFIG.meta.upgrades.find((u) => u.id === id); },
  level(id) { return (this.p && this.p.up[id]) | 0; },
  nextCost(id) { const d = this.def(id), l = this.level(id); return l >= d.max ? null : d.cost[l]; },
  buy(id) {
    const c = this.nextCost(id);
    if (c === null || this.p.brains < c) return false;
    this.p.brains -= c; this.p.up[id] = this.level(id) + 1; this.save(); return true;
  },
  // ---- characters ----
  chars() { return CONFIG.meta.characters; },
  charDef(id) { return this.chars().find((c) => c.id === id) || this.chars()[0]; },
  unlock(id) {
    const c = this.charDef(id);
    if (this.owns(id) || this.p.brains < c.cost) return false;
    this.p.brains -= c.cost; this.p.chars[id] = 1; this.p.sel = id; this.save(); return true;
  },
  select(id) { if (this.owns(id)) { this.p.sel = id; this.save(); } },
  // ---- stages ----
  stage() { const s = (this.p && this.p.stage) || 'yard'; return stageUnlocked(s, this.p && this.p.best) ? s : 'yard'; },
  selectStage(id) { if (stageUnlocked(id, this.p.best)) { this.p.stage = id; this.save(); } },
  selected() { return this.owns(this.p.sel) || (CONFIG.meta.allChars && this.charDef(this.p.sel).id === this.p.sel) ? this.p.sel : 'survivor'; },   // V10: characters play in hardcore too
  owns(id) { return !!(this.p && (this.p.chars[id] || CONFIG.meta.allChars)); },

  // Everything newGame() needs: character, stat multipliers, starting kit.
  // how much of the Workshop you own, 0 to 1 (only Classic looks at it: CONFIG.classic.workshop)
  shopShare() { let n = 0, max = 0; for (const u of CONFIG.meta.upgrades) { n += this.level(u.id); max += u.max; } return max ? n / max : 0; },
  runConfig() {
    const hard = this.mode === 'hardcore', ch = this.charDef(this.selected());
    const mods = { dmg: 1, range: 1, fire: 1, speed: 1, mag: 1, reload: 1, jam: 1, xp: 1, magnet: 1 };
    const start = { blaster: 0, antidote: false, armor: false, sock: 0, allies: 0 };
    if (!hard) {
      const L = (id) => this.level(id);
      mods.magnet *= 1 + 0.2 * L('magnet'); mods.xp *= 1 + 0.1 * L('xp'); mods.speed *= 1 + 0.04 * L('speed');
      mods.mag *= 1 + 0.1 * L('mag'); mods.reload *= 1 - 0.08 * L('reload'); mods.jam *= 1 - 0.2 * L('jam'); mods.fire *= 1 + 0.05 * L('fire');
      start.allies = L('allies'); start.blaster = L('startblaster'); start.antidote = L('antidote') > 0;
    }
    for (const k in ch.mods) mods[k] *= ch.mods[k];
    if (ch.start) Object.assign(start, ch.start, { blaster: start.blaster, allies: start.allies + (ch.start.allies || 0), antidote: start.antidote || !!ch.start.antidote });
    return { mode: this.mode, char: ch.id, special: ch.special, mods, start, stage: this.stage(), shop: hard ? 0 : this.shopShare() };
  },

  // Brains for a finished run. Returns {earned, total}.
  award(g) {
    const M = CONFIG.meta, r = g.result, hard = g.run && g.run.mode === 'hardcore';
    if (r.story || r.zdtm) {                           // V10 run: the score turns into banked brains
      const earned = Math.max(1, Math.round((r.score || 0) * M.runBrainsPerPoint * (hard ? M.hardcoreMult : 1 + 0.1 * this.level('brains'))));
      this.p.brains += earned; this.p.runs++; this.save();
      return { earned, total: this.p.brains };
    }
    let b = r.humanSec * M.brainsPerSec + g.kills * M.brainsPerShot + r.tally * M.brainsPerTag + (r.win ? M.winBonus : 0) + (g.zantaDead ? M.zantaBonus : 0) + (g.bossKills || 0) * (M.bossBonus || 0) + (g.bootyBrains || 0);
    b += (g.coins || 0) * CONFIG.vs.coins.brainsEach;
    b *= hard ? M.hardcoreMult : 1 + 0.1 * this.level('brains');
    const earned = Math.max(1, Math.round(b));
    this.p.best = this.p.best || {};
    const sid = (g.stage && g.stage.id) || 'yard', before = STAGES.filter((s) => stageUnlocked(s.id, this.p.best)).length;
    this.p.best[sid] = Math.max(this.p.best[sid] || 0, Math.floor(r.humanSec || 0));
    const after = STAGES.filter((s) => stageUnlocked(s.id, this.p.best));
    this.p.brains += earned; this.p.runs++; this.save();
    if (after.length > before) return { earned, total: this.p.brains, unlocked: after[after.length - 1].name };
    return { earned, total: this.p.brains };
  },
};

// V33: the player's level. It grows with the time played on campus (campaign, Late for Class, firing range) and opens blasters
// in the armory; Z13 and Classic pay Brains instead. Lives in the profile next to them: play = seconds, crawl = Late for Class.
const Level = {
  // level 2 after 10 minutes, every further level takes 5 minutes longer than the one before
  at(n) { let m = 0; for (let i = 2; i <= n; i++) m += 10 + 5 * (i - 2); return m * 60; },
  of(sec) { let n = 1; while (sec >= this.at(n + 1)) n++; return n; },
  OPENS: { 2: ['stryfe', 'Stryfe'], 3: ['blazer', 'Retro-Shot Blazer'], 4: ['praxis', 'Vortex Praxis'], 5: ['nexusx', 'Nexus Pro X'], 6: ['nightingale', 'Nightingale 2.0'], 7: ['pyragon', 'Vortex Pyragon'], 8: ['harrier', 'Harrier'], 9: ['diana', 'Diana'], 10: ['meowser', 'OFD Meowser'] },
  // somebody who played before there were levels starts where those missions and rounds would have brought them
  sec(p) { if (!p) return 0; if (typeof p.play === 'number' && p.play >= 0) return p.play; const c = (p.campaign && p.campaign.count) || {}, q = p.crawl || {}; return Math.round(300 * (+c.missions || 0) + 60 * (+c.rounds || 0) + 360 * (+q.runs || 0)); },
  add(p, sec) { p.play = this.sec(p) + sec; },
  // two copies of one player: the longer time and the better records count
  keep(p, was) { if (!was) return; if (!Array.isArray(p.crawlBuilds) && Array.isArray(was.crawlBuilds)) p.crawlBuilds = was.crawlBuilds; if (typeof p.play === 'number' || typeof was.play === 'number') p.play = Math.max(this.sec(p), this.sec(was)); if (typeof was.seen === 'number') p.seen = Math.max(+p.seen || 0, was.seen); if (was.crawl) { const r = Object.assign({}, p.crawl); for (const k in was.crawl) r[k] = Math.max(+r[k] || 0, +was.crawl[k] || 0); p.crawl = r; } },
  // opens: what the next level brings. Nothing when they have it already, or while a save from V31 was not looked through yet (armory/profile.js)
  state(p) { const s = this.sec(p), n = this.of(s), a = this.at(n), b = this.at(n + 1), o = this.OPENS[n + 1], c = p && p.campaign; return { n, part: (s - a) / (b - a), left: b - s, opens: o && !(c && (!(c.rules >= 2) || (c.kept || []).includes(o[0]))) ? o[1] : '' }; },
};

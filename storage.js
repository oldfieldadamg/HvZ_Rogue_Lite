'use strict';
// Saves best time / local leaderboard in localStorage and (optionally) syncs
// with a shared leaderboard via CONFIG.leaderboard.remoteUrl (Firebase RTDB REST).
const Store = {
  KEY: 'hvz-xmas-survivors-v1',
  remote: { entries: null, status: 'off', updated: 0 },

  load() {
    try { return JSON.parse(localStorage.getItem(this.KEY)) || {}; } catch (e) { return {}; }
  },
  save(d) {
    try { localStorage.setItem(this.KEY, JSON.stringify(d)); } catch (e) { /* storage unavailable */ }
  },
  getName() { return this.load().name || ''; },
  setName(n) { const d = this.load(); d.name = String(n || '').slice(0, 16); this.save(d); },
  getBest() { const b = this.load().best; return b && this.thisVer(b) ? b : null; },
  // first-time explainer cards already seen in this browser
  seenIntro(id) { return !!(this.load().seen || {})[id]; },
  markIntro(id) { const d = this.load(); d.seen = d.seen || {}; d.seen[id] = 1; this.save(d); },
  resetIntros() { const d = this.load(); d.seen = {}; this.save(d); },
  // every version starts a fresh board: older scores stay stored but are not shown
  thisVer(e) { return e && e.v === CONFIG.version; },
  getLocal() { return (this.load().scores || []).filter((e) => this.thisVer(e)); },

  sortScores(list) {
    const k = (e) => (e.pts !== undefined ? e.pts : e.sec);   // V16 classic: points
    return list.slice().sort((a, b) => (k(b) - k(a)) || ((b.tagged || 0) - (a.tagged || 0)));
  },
  // V10 run entries keep their score in `sec` (the only indexed field), so the shared top list carries them
  isRun(e) { return e && e.kind === 'run'; },

  // entry: {name, sec, win, tagged}
  addScore(entry) {
    const e = {
      name: (entry.name || 'Anonymous').slice(0, 16),
      sec: Math.round(entry.sec * 10) / 10,
      win: !!entry.win,
      tagged: entry.tagged | 0,
      mode: entry.mode === 'upgrades' ? 'upgrades' : 'hardcore',   // two boards: runs with upgrades vs hardcore
      char: entry.char || 'survivor',
      stage: String(entry.stage || 'yard').slice(0, 12),
      date: Date.now(), v: CONFIG.version, theme: typeof Theme === 'undefined' || Theme.xmas ? 'xmas' : 'normal', wx: String(entry.wx || '').slice(0, 60),
    };
    if (entry.dev) e.dev = true;                       // V27: shown with a DEV tag and without a rank
    if (!entry.kind && entry.pts !== undefined) e.pts = Math.round(entry.pts);   // V16: classic ranks by points
    if (entry.kind === 'run' || entry.kind === 'zdtm') {   // V10: runs rank by score
      e.kind = entry.kind === 'zdtm' ? 'zdtm' : 'run'; e.sec = Math.round(entry.score || 0); e.hs = Math.round((entry.sec || 0) * 10) / 10;
      e.reached = entry.reached | 0; e.hard = !!entry.hard;
      if (e.kind === 'run' && entry.seed) e.seed = String(entry.seed).toUpperCase().replace(/[^A-Z0-9.\-]/g, '').slice(0, 48);
    }
    const d = this.load();
    const grp = (x) => (x.dev ? 'dev ' : '') + (x.kind || x.mode) + (x.v === e.v ? '' : ' old'), n = {}; d.scores = this.sortScores((d.scores || []).concat(e)).filter((x) => (n[grp(x)] = (n[grp(x)] || 0) + 1) <= CONFIG.leaderboard.maxEntries * 3);
    if (!e.kind && !e.dev && (!this.thisVer(d.best) || e.sec > d.best.sec)) d.best = e;
    this.save(d);
    if (!(e.kind && e.sec <= 0)) this.postRemote(e);   // a 0-point run stays local
    return e;
  },

  hasRemote() { return !!CONFIG.leaderboard.remoteUrl; },

  // Everything bound for the shared server goes through an outbox kept in this browser: if there is no
  // signal (or it drops), it is sent the next time the game is opened or the phone comes back online.
  postRemote(e) { if (typeof Settings !== 'undefined' && Settings.tampered()) return; this.send('scores', e); },   // custom settings: local only
  postStats(s) { if (CONFIG.leaderboard.stats) this.send('runs', s); },
  // a copy running on this computer or on the home network (a phone trying it out over Wi-Fi) is a test: it reads the shared board but never writes to it
  isLocalTest() { return typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|.+\.local)$/.test(location.hostname) && !/[?&]remote/.test(location.search); },
  send(path, body) {
    if (!this.hasRemote() || this.isLocalTest() || (path !== 'bugs' && !(body && body.dev) && typeof Dev !== 'undefined' && Dev.on)) return;   // dev games only post when they are marked as dev (bug reports always do)
    const d = this.load(); d.outbox = (d.outbox || []).concat([{ path, body }]).slice(-60); this.save(d);
    this.flush();
  },
  flush() {
    if (!this.hasRemote() || this.flushing) return;
    const box = this.load().outbox || []; if (!box.length) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    this.flushing = true;
    const item = box[0], url = CONFIG.leaderboard.remoteUrl.replace(/\/$/, '') + '/' + item.path + '.json';
    fetch(url, { method: 'POST', body: JSON.stringify(item.body) })
      .then((r) => {
        this.flushing = false;
        if (!r.ok && r.status !== 400 && r.status !== 401 && r.status !== 403) return;   // server trouble: try later
        const d = this.load(); d.outbox = (d.outbox || []).slice(1);                 // sent (or refused for good)
        if (item.path === 'bugs') { this.bugState = r.ok ? 'sent' : 'held'; if (!r.ok && r.status !== 400) d.bugHeld = (d.bugHeld || []).concat([item]).slice(-3); }   // the server doesn't take reports yet: keep it for the next visit
        this.save(d);
        this.flush();
      })
      .catch(() => { this.flushing = false; });
  },
  // Bug reports the server refused earlier get another try each time the game is opened
  retryBugs() { const d = this.load(); if (!(d.bugHeld || []).length || this.isLocalTest()) return; d.outbox = (d.outbox || []).concat(d.bugHeld).slice(-60); d.bugHeld = []; this.save(d); },
  pending() { return (this.load().outbox || []).length; },

  fetchRemote() {
    if (!this.hasRemote()) return Promise.resolve();
    this.remote.status = 'loading';
    const base = CONFIG.leaderboard.remoteUrl.replace(/\/$/, '') + '/scores.json';
    // with the ".indexOn": ["sec"] rule only the top 300 come down; without it, fall back to everything
    return fetch(base + '?orderBy=%22sec%22&limitToLast=600')
      .then((r) => (r.ok ? r : fetch(base)))
      .then((r) => r.json())
      // V25: once there are more than 600 records, small Classic scores would drop out: get the newest 600 as well
      .then((o) => (Object.keys(o || {}).length !== 600 ? o : fetch(base + '?orderBy=%22$key%22&limitToLast=600').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((n) => Object.assign({}, n, o))))
      .then((obj) => {
        const list = Object.values(obj || {}).filter((x) => x && typeof x.sec === 'number' && this.thisVer(x));
        this.remote.entries = this.sortScores(list);
        this.remote.recent = list.slice().sort((a, b) => (b.date || 0) - (a.date || 0)).slice(0, 6);
        this.remote.status = 'ok';
        this.remote.updated = Date.now();
      })
      .catch(() => { this.remote.status = 'error'; });
  },

  // Entries to show for one board ('upgrades' | 'hardcore'): shared if configured and loaded, else local.
  board(mode) {
    const sf = typeof Seed !== 'undefined' ? Seed.filter : null, ev = (e) => /^Z13-/.test(e.seed || '');
    const keep = (e) => mode === 'event' ? this.isRun(e) && ev(e) && (sf === null || e.seed === sf)
      : mode === 'run' ? this.isRun(e) && !ev(e) && (sf === null || (e.seed || '') === sf)
      : !e.kind && (e.mode || 'hardcore') === mode;
    const pick = (list) => {                         // V15: each name once, with its best score (lists are sorted best first)
      const seen = new Set(), out = [], M = CONFIG.leaderboard.maxEntries; let n = 0, nd = 0;
      for (const e of list) {                          // V27: dev runs come on top of the real ones (3 at most) and never hide a real score
        if (!keep(e)) continue; const k = (e.dev ? 'dev|' : '') + String(e.name || '').trim().toLowerCase(); if (seen.has(k)) continue;
        if (e.dev ? nd >= 3 : n >= M) continue; seen.add(k); out.push(e); if (e.dev) nd++; else n++;
      }
      return out;
    };
    if (this.hasRemote() && this.remote.entries) return { entries: pick(this.remote.entries), source: 'Shared leaderboard' };
    return { entries: pick(this.getLocal()), source: this.hasRemote() ? 'This device (shared board unavailable)' : 'This device' };
  },
};

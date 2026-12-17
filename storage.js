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
  getBest() { return this.load().best || null; },
  // first-time explainer cards already seen in this browser
  seenIntro(id) { return !!(this.load().seen || {})[id]; },
  markIntro(id) { const d = this.load(); d.seen = d.seen || {}; d.seen[id] = 1; this.save(d); },
  resetIntros() { const d = this.load(); d.seen = {}; this.save(d); },
  getLocal() { return this.load().scores || []; },

  sortScores(list) {
    return list.slice().sort((a, b) => (b.sec - a.sec) || ((b.tagged || 0) - (a.tagged || 0)));
  },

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
      date: Date.now(),
    };
    const d = this.load();
    d.scores = this.sortScores((d.scores || []).concat(e)).slice(0, CONFIG.leaderboard.maxEntries * 3);
    if (!d.best || e.sec > d.best.sec) d.best = e;
    this.save(d);
    this.postRemote(e);
    return e;
  },

  hasRemote() { return !!CONFIG.leaderboard.remoteUrl; },

  // Everything bound for the shared server goes through an outbox kept in this browser: if there is no
  // signal (or it drops), it is sent the next time the game is opened or the phone comes back online.
  postRemote(e) { this.send('scores', e); },
  postStats(s) { if (CONFIG.leaderboard.stats) this.send('runs', s); },
  send(path, body) {
    if (!this.hasRemote()) return;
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
        const d = this.load(); d.outbox = (d.outbox || []).slice(1); this.save(d);   // sent (or refused for good)
        this.flush();
      })
      .catch(() => { this.flushing = false; });
  },
  pending() { return (this.load().outbox || []).length; },

  fetchRemote() {
    if (!this.hasRemote()) return Promise.resolve();
    this.remote.status = 'loading';
    const base = CONFIG.leaderboard.remoteUrl.replace(/\/$/, '') + '/scores.json';
    // with the ".indexOn": ["sec"] rule only the top 300 come down; without it, fall back to everything
    return fetch(base + '?orderBy=%22sec%22&limitToLast=300')
      .then((r) => (r.ok ? r : fetch(base)))
      .then((r) => r.json())
      .then((obj) => {
        const list = Object.values(obj || {}).filter((x) => x && typeof x.sec === 'number');
        this.remote.entries = this.sortScores(list);
        this.remote.recent = list.slice().sort((a, b) => (b.date || 0) - (a.date || 0)).slice(0, 6);
        this.remote.status = 'ok';
        this.remote.updated = Date.now();
      })
      .catch(() => { this.remote.status = 'error'; });
  },

  // Entries to show for one board ('upgrades' | 'hardcore'): shared if configured and loaded, else local.
  board(mode) {
    const pick = (list) => list.filter((e) => (e.mode || 'hardcore') === mode).slice(0, CONFIG.leaderboard.maxEntries);
    if (this.hasRemote() && this.remote.entries) return { entries: pick(this.remote.entries), source: 'Shared leaderboard' };
    return { entries: pick(this.getLocal()), source: this.hasRemote() ? 'This device (shared board unavailable)' : 'This device' };
  },
};

'use strict';
// V33: one player on every page. The banner at the top of the menus (who you are, your level, your Brains), the one box for name and
// PIN, and the clock that turns play time on campus into levels (Level, in meta.js). The pages say where they are with Player.start().
const Player = (() => {
  const LIVE = 'oldfieldadamg.github.io', IDLE = 30, test = typeof location === 'undefined' || location.hostname !== LIVE;
  const hasProfile = () => typeof Profile !== 'undefined', B = () => (hasProfile() ? Profile.meta : Meta), P = () => B().p;      // the campaign page keeps the real profile in Profile
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';'), $ = (q) => el.querySelector(q);
  let where = () => '', live = () => false, on = () => {}, el = null, bar = null, step = '', then = null, guest = null, back = '', note = '', bad = false, busy = false, wait = 0, fails = 0, held = false, drawn = '', from = null, name = '';

  // ------------------------------------------------------------- who ----
  const flag = (k, v) => { const d = Store.load(); if (v !== undefined) { d[k] = v; Store.save(d); } return d[k]; };
  const practised = (k) => test && !!(flag('practice') || {})[k];
  function state() {      // guest | look | locked | nopin | in
    const m = B(); if (!m.p || m.nameless()) return 'guest'; if (practised(m.key(m.name))) return 'in'; if (m.syncStatus === 'syncing') return 'look';
    return m.pinState === 'locked' ? 'locked' : m.pinState === 'new' ? 'nopin' : m.pinState === 'ok' || m.pinState === 'old' ? 'in' : m.secret(m.key(m.name)) ? 'in' : 'nopin';
  }
  function call(n) { Store.setName(n); const i = document.getElementById('name'); if (i) i.value = n; Meta.use(n); if (!P()) return; seen(); tell(); }      // the one place that changes the name
  function seen() { const p = P(); if (p && typeof p.seen !== 'number') p.seen = Level.sec(p); }
  function first() {      // V32 kept the best run of Late for Class on the device only: it counts for whoever plays here first
    try { const k = 'hvz-crawl-best', d = JSON.parse(localStorage.getItem(k) || '{}'), p = P(); if (!p || d.given) return; d.given = 1; localStorage.setItem(k, JSON.stringify(d)); if (!(d.best > 0)) return; const q = Object.assign({ runs: 0, best: 0, cps: 0, saves: 0, outs: 0 }, p.crawl); q.runs = Math.max(1, q.runs); q.best = Math.max(q.best, d.best); q.cps = Math.max(q.cps, d.best - 1); p.crawl = q; if (hasProfile()) Profile.played(0); else Meta._saveLocal(); } catch (e) { /* no storage */ }
  }
  const settle = async () => { for (let i = 0; i < 70 && B().syncStatus === 'syncing'; i++) await new Promise((r) => setTimeout(r, 100)); };
  const save = () => (hasProfile() ? Profile.save() : Meta.save());

  // what somebody did without a name
  const some = (p) => !!p && (p.brains > 0 || p.runs > 0 || Level.sec(p) > 0 || Object.keys((p.campaign && p.campaign.count) || {}).length > 0 || (Array.isArray(p.crawlBuilds) && p.crawlBuilds.length > 0) || !!(p.campaign && p.campaign.week && Object.keys(p.campaign.week.done || {}).length));
  const copy = (o) => JSON.parse(JSON.stringify(o));
  function bring(g) {      // ... comes along, and is gone from the guest, so it never counts twice
    const m = B(), p = m.p, sum = Level.sec(p) + Level.sec(g); p.brains += g.brains || 0; p.runs = (p.runs || 0) + (g.runs || 0); p.up = p.up || {}; p.best = p.best || {};
    for (const k in g.up) p.up[k] = Math.max(p.up[k] || 0, g.up[k]); for (const k in g.best) p.best[k] = Math.max(p.best[k] || 0, g.best[k]); for (const k in g.chars) p.chars[k] = 1; if (p.sel === 'survivor' && g.sel) p.sel = g.sel;
    const q = Object.assign({}, p.crawl); for (const k in g.crawl) q[k] = k === 'best' ? Math.max(q[k] || 0, g.crawl[k]) : (q[k] || 0) + g.crawl[k]; if (Object.keys(q).length) p.crawl = q;
    p.play = sum; p.seen = sum; if (g.campaign) p.bring = g.campaign; if (Array.isArray(g.crawlBuilds)) p.crawlBuilds = (Array.isArray(p.crawlBuilds) ? p.crawlBuilds : []).concat(g.crawlBuilds).slice(0, 5);
    m._device((d) => { if (d.profiles) delete d.profiles.anonymous; }); try { const k = 'hvz-armory-v1', c = JSON.parse(localStorage.getItem(k) || '{}'); delete c.anonymous; localStorage.setItem(k, JSON.stringify(c)); } catch (e) { /* no storage */ }
    if (hasProfile()) Profile.take(); else Meta.save();
  }

  // ------------------------------------------------------- the clock ----
  let due = 0, lastAct = 0, lastTick = 0;
  function pads() { try { for (const p of navigator.getGamepads ? navigator.getGamepads() : []) if (p && (p.buttons.some((b) => b.pressed) || p.axes.some((a) => Math.abs(a) > 0.3))) lastAct = Date.now(); } catch (e) { /* not allowed */ } }
  function clock() {
    const t = Date.now(), dt = Math.min(2, (t - lastTick) / 1000); lastTick = t; pads();
    if (live() && !document.hidden && t - lastAct < IDLE * 1000) { due += dt; if (due >= 10) flush(); }
  }
  function flush() { const s = Math.round(due); if (!s || !P()) return; due = 0; if (hasProfile()) Profile.played(s); else { Level.add(P(), s); Meta._saveLocal(); } }

  // what somebody keeps from before the levels (armory/profile.js writes the list on the campaign page; until then it is worked out here)
  const had = (p) => (typeof ARMORY === 'undefined' ? (p.campaign || {}).kept || [] : ARMORY.kept(p.campaign));

  // ---------------------------------------------------- after a run ----
  // what the last run brought, for the result screens of the campaign and Late for Class
  function line(more, plain) {
    flush(); const p = P(); if (!p) return ''; seen(); const was = Level.of(p.seen), L = Level.state(p), kept = had(p), got = []; for (let n = was + 1; n <= L.n; n++) { const o = Level.OPENS[n]; if (o && !kept.includes(o[0])) got.push(o[1]); }
    const gain = Math.round((Level.sec(p) - p.seen) / 60); p.seen = Level.sec(p); save(); tell(); const all = got.concat(more || []), g = state() === 'guest';
    if (plain) return 'Level ' + L.n + '!' + (all.length ? ' New in the armory: ' + all.join(', ') + '.' : '');
    return '<div class="plr-line' + (L.n > was ? ' up' : '') + '"><b>' + (L.n > was ? 'Level ' + L.n + '!' : 'Level ' + L.n) + '</b><span>' + (all.length ? 'New in the armory: ' + esc(all.join(', ')) + '. ' : '') + next(L) + '</span><em><u style="width:' + Math.round(L.part * 100) + '%"></u></em>' + (g ? '<button type="button" data-player="in">Sign in to keep it</button>' : '') + (gain ? '<small>+' + gain + ' min</small>' : '') + '</div>';
  }
  function levelUp() { flush(); const p = P(); if (!p) return ''; seen(); return Level.of(Level.sec(p)) > Level.of(p.seen) ? line(null, true) : ''; }      // the same in one line of text, and only when there is news (firing range)
  const mins = (s) => Math.max(1, Math.ceil(s / 60)), next = (L) => mins(L.left) + ' min to level ' + (L.n + 1) + (L.opens ? ': ' + L.opens : '') + '.';
  function crawl(r) {      // a run of Late for Class is over: { period, cps, saves, outs }. Returns what that opened in the armory
    const p = P(); if (!p) return []; const A = typeof ARMORY === 'undefined' ? null : ARMORY, KEY = { crawlRuns: 'runs', crawlBest: 'best', crawlCps: 'cps', crawlSaves: 'saves', crawlOuts: 'outs' }, q = Object.assign({ runs: 0, best: 0, cps: 0, saves: 0, outs: 0 }, p.crawl), old = copy(q), kept = had(p);
    q.runs++; q.best = Math.max(q.best, r.period || 0); q.cps += r.cps || 0; q.saves += r.saves || 0; q.outs += r.outs || 0; p.crawl = q; save();
    return A ? A.parts.concat(A.blasters).filter((x) => { const u = A.unlocks[x.id], k = u && KEY[u[0]]; return k && old[k] < u[1] && q[k] >= u[1] && !kept.includes(x.id); }).map((x) => x.name) : [];
  }

  // ------------------------------------------------------ the banner ----
  const CSS = `.plr{--ink:#0c0f0e;--bone:#f2efe6;--dim:#c3c1b6;--hot:#ff6a13;--line:rgba(242,239,230,.2);box-sizing:border-box;color:var(--bone);font:500 16px/1.35 Barlow,system-ui,sans-serif;text-align:left;text-transform:none;letter-spacing:0}.plr *{box-sizing:border-box;margin:0}.plr [hidden]{display:none!important}
#player{position:fixed;z-index:22;display:flex;align-items:center;gap:10px;height:50px;padding:0 12px 3px 0;max-width:330px;background:rgba(12,15,14,.86);border:1px solid var(--line);cursor:pointer;overflow:hidden;top:calc(9px + env(safe-area-inset-top,0px));right:max(12px,env(safe-area-inset-right,0px));-webkit-tap-highlight-color:transparent;touch-action:manipulation;user-select:none;-webkit-user-select:none}
#player[hidden]{display:none}#player:hover{border-color:var(--bone)}#player:focus-visible{outline:3px solid #ffd166;outline-offset:2px}
#player .lv{flex:none;align-self:stretch;min-width:44px;margin-bottom:-3px;padding:0 7px;display:grid;place-content:center;justify-items:center;background:var(--hot);color:var(--ink);font:800 25px/.9 "Barlow Condensed",Impact,sans-serif}#player .lv small{font:600 11px/1 Barlow,sans-serif}
#player .who{min-width:0;flex:1;display:block}#player .who b,#player .who span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#player .who b{font:700 20px/1.1 "Barlow Condensed",Impact,sans-serif}#player .who span{font-size:13.5px;line-height:1.25;color:var(--dim)}
#player .do{flex:none;background:var(--bone);color:var(--ink);font:700 17px/1 "Barlow Condensed",Impact,sans-serif;padding:8px 11px}#player>i{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(242,239,230,.16)}#player>i u{display:block;height:100%;background:#ffd166}
#player[data-at=campus],#player[data-at=armory]{right:auto;left:calc(max(20px,env(safe-area-inset-left,0px)) + 96px)}
#player[data-at=armory]{left:auto;right:calc(max(20px,env(safe-area-inset-right,0px)) + 400px);max-width:280px}
@media(min-aspect-ratio:1/1) and (max-width:1240px){#player[data-at=armory]{display:none}}
@media(max-aspect-ratio:1/1){#player[data-at=campus],#player[data-at=armory]{left:calc(max(20px,env(safe-area-inset-left,0px)) + 92px);right:max(12px,env(safe-area-inset-right,0px));max-width:none}}
#player[data-at=title]{left:50%;right:auto;transform:translateX(-50%);width:min(330px,calc(100vw - 24px));max-width:none;top:calc(5px + env(safe-area-inset-top,0px));height:46px}
@media(min-aspect-ratio:1/1) and (max-height:480px){#player{height:42px;top:calc(5px + env(safe-area-inset-top,0px))}#player .who b{font-size:18px}#player .who span{font-size:12.5px}#player[data-at=campus]{max-width:min(310px,calc(54vw - 150px))}#player[data-at=title]{width:min(290px,calc(100vw - 320px));height:38px;top:calc(3px + env(safe-area-inset-top,0px))}}
#playerbox{position:fixed;inset:0;z-index:60;display:grid;place-items:center;overflow:auto;padding:calc(12px + env(safe-area-inset-top,0px)) 12px calc(12px + env(safe-area-inset-bottom,0px));background:rgba(5,7,7,.8)}#playerbox[hidden]{display:none}
@media(max-aspect-ratio:1/1){#playerbox{align-items:start;padding-top:calc(54px + env(safe-area-inset-top,0px))}}
#playerbox form{width:min(100%,430px);display:grid;gap:12px;padding:20px;background:#141a18;border-top:6px solid var(--hot)}#playerbox h2{font:800 34px/1 "Barlow Condensed",Impact,sans-serif;text-transform:none;color:var(--bone);overflow-wrap:anywhere}#playerbox p{font-size:16px;color:#dcd9ce}#playerbox p.say{color:#dcd9ce;min-height:1.35em}#playerbox p.say.bad{color:#ffb08a}#playerbox .small{font-size:14.5px;color:var(--dim)}
#playerbox label{display:grid;gap:5px;font-size:15px;color:var(--dim)}#playerbox input[type=text],#playerbox input[type=tel]{width:100%;min-height:52px;padding:0 14px;font:600 21px Barlow,system-ui,sans-serif;color:var(--ink);background:var(--bone);border:0;border-radius:0;text-align:left}#playerbox input[type=tel]{letter-spacing:.5em;font-size:26px}#playerbox input:focus-visible{outline:3px solid #ffd166;outline-offset:1px}
#playerbox .tick{display:flex;align-items:center;gap:10px;min-height:44px;color:var(--bone);font-size:16px}#playerbox .tick input{width:22px;height:22px;flex:none;accent-color:var(--hot)}
#playerbox button{min-height:52px;padding:0 18px;border:0;cursor:pointer;font:800 23px/1 "Barlow Condensed",Impact,sans-serif;background:var(--hot);color:var(--ink);text-align:center;width:100%}#playerbox button.ghost{background:rgba(242,239,230,.13);color:var(--bone)}#playerbox button:disabled{opacity:.55;cursor:default}#playerbox button:focus-visible{outline:3px solid #ffd166;outline-offset:2px}
#playerbox .lvl{display:grid;gap:6px}#playerbox .lvl b{font:800 26px/1 "Barlow Condensed",Impact,sans-serif;color:#ffd166}#playerbox .lvl i{display:block;height:8px;background:rgba(242,239,230,.16)}#playerbox .lvl u{display:block;height:100%;background:#ffd166}
#playerbox dl{display:grid;gap:7px;border-top:1px solid var(--line);padding-top:12px;font-size:15px}#playerbox dt{font-weight:600;color:var(--bone)}#playerbox dd{color:var(--dim)}
@media(max-height:480px) and (min-aspect-ratio:1/1){#playerbox form{width:min(100%,660px);gap:8px 12px;padding:12px 18px;grid-template-columns:repeat(6,1fr)}#playerbox form>*{grid-column:1/-1}#playerbox form>button{grid-column:span 2;min-height:46px;padding:0 8px;font-size:21px}#playerbox form>button:only-of-type,#playerbox form>button:nth-last-of-type(2):first-of-type,#playerbox form>button:nth-last-of-type(2):first-of-type~button{grid-column:span 3}#playerbox h2{font-size:28px}#playerbox dl{grid-template-columns:1fr 1fr 1fr;gap:14px;font-size:14px;padding-top:8px}#playerbox input[type=text],#playerbox input[type=tel]{min-height:46px}}
.plr-line{position:relative;grid-column:1/-1;display:grid;grid-template-columns:auto 1fr auto;gap:2px 12px;align-items:center;padding:10px 12px;background:rgba(242,239,230,.08);text-align:left;font:500 15px/1.35 Barlow,system-ui,sans-serif;color:#f2efe6;margin:8px 0}.plr-line b{font:800 25px/1 "Barlow Condensed",Impact,sans-serif;color:#ffd166}.plr-line.up{background:rgba(255,209,102,.17)}.plr-line small{font-size:14px;color:#c3c1b6;white-space:nowrap}.plr-line em{grid-column:1/-1;display:block;height:6px;background:rgba(242,239,230,.18);margin-top:5px;order:5}.plr-line u{display:block;height:100%;background:#ffd166}@media(max-aspect-ratio:1/1){.plr-line{grid-template-columns:1fr auto}.plr-line span{grid-column:1/-1;order:3}}.plr-line button{grid-column:1/-1;order:6;justify-self:start;min-height:44px;margin-top:6px;padding:0 16px;border:0;cursor:pointer;background:#f2efe6;color:#0c0f0e;font:700 19px/1 "Barlow Condensed",Impact,sans-serif}`;
  function tell() {
    if (!bar) return; const at = step ? '' : where(), show = !!at && !!P(); if (bar.hidden === show) bar.hidden = !show; if (!show) return; if (bar.dataset.at !== at) bar.dataset.at = at;
    const s = state(), p = P(), L = Level.state(p), n = esc(B().name), br = (p.brains || 0).toLocaleString('en-US') + ' Brains';
    const T = { guest: ['Hi guest', 'Not saved online', 'Sign in'], look: ['Hi ' + n, 'Looking for your save', ''], locked: [n, 'This name has a PIN', 'Enter PIN'], nopin: ['Hi ' + n, 'Not saved online', 'Add a PIN'], in: ['Hi ' + n, 'Level ' + L.n + ', ' + br, ''] }[s];
    const h = '<span class="lv"><small>Level</small>' + L.n + '</span><span class="who"><b>' + T[0] + '</b><span>' + (s === 'in' ? br + (L.opens ? ', ' + esc(L.opens) + ' next' : '') : T[1]) + '</span></span>' + (T[2] ? '<span class="do">' + T[2] + '</span>' : '') + '<i><u style="width:' + Math.round(L.part * 100) + '%"></u></i>';
    if (h !== drawn) { drawn = h; bar.innerHTML = h; bar.setAttribute('aria-label', T[0].replace(/&#\d+;/g, '') + '. ' + T[1] + '. ' + (T[2] || 'Your player')); on(); }
  }

  // ------------------------------------------------ name, PIN, player ----
  const SAVED = { shared: 'Saved online. Your name and PIN bring it to any device.', syncing: 'Looking for your save.', offline: 'No connection right now, so it is saved on this device for the moment.', new: 'Saved on this device only. Add a PIN to save it online.', locked: 'This name has a PIN. Enter it to load your save.' };
  const F = {
    ask: () => '<h2>Save your progress?</h2><p>Pick a name and a 4-digit PIN to keep your levels, blasters and Brains on any device. Without them, progress stays on this device only and can be lost.</p><button type="submit">Sign in</button><button type="button" class="ghost" data-do="play">Just play</button>',
    name: () => '<h2>' + (back ? 'Switch player' : 'Sign in') + '</h2><p>One name for the whole game. New here? Pick any name.</p><label>Player name<input type="text" name="n" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Like Adam27" value="' + esc(name) + '"></label>'
      + (guest ? '<label class="tick"><input type="checkbox" name="g" checked><span>Bring along what you did as a guest: level ' + Level.of(Level.sec(guest)) + (guest.brains ? ', ' + guest.brains + ' Brains' : '') + '</span></label>' : '') + say() + '<button type="submit">Next</button>' + (back ? '<button type="button" class="ghost" data-do="guest">Play as guest</button>' : '') + '<button type="button" class="ghost" data-do="close">Cancel</button>',
    pin: () => { const s = state(), k = s === 'locked'; return '<h2>' + (k ? 'Welcome back, ' : 'Hi ') + esc(B().name) + '</h2><p>' + (k ? 'This name is taken. If it is yours, enter its PIN.' : 'This name is free. Choose a 4-digit PIN, so that only you can use it. You need it again on other devices.') + '</p><label>PIN, 4 digits<input type="tel" name="p" inputmode="numeric" maxlength="4" autocomplete="off"></label>' + (k ? '' : '<p class="small">Don\'t use the PIN of your phone or bank.</p>') + say() + '<button type="submit">' + (k ? 'Load my save' : 'Save my progress') + '</button>' + (from === 'name' ? '<button type="button" class="ghost" data-do="other">Another name</button>' : '') + (k && from === 'name' ? '' : '<button type="button" class="ghost" data-do="later">' + (k ? 'Play without it' : 'Not now') + '</button>') + (from || then ? '' : '<button type="button" class="ghost" data-do="switch">Switch player</button>'); },
    done: () => '<h2>Hi ' + esc(B().name) + '</h2><p>' + esc(note) + '</p>' + level() + '<button type="submit">' + (then ? 'Play' : 'Done') + '</button>',
    me: () => { const s = state(), m = B(); return '<h2>' + (s === 'in' ? 'Hi ' : '') + esc(m.name) + '</h2>' + level() + '<p>' + (practised(m.key(m.name)) ? 'Test page: everything stays on this device.' : SAVED[m.syncStatus] || 'Saved on this device.') + '</p><dl><div><dt>' + (P().brains || 0).toLocaleString('en-US') + ' Brains</dt><dd>From Z13 and Classic. They buy upgrades and characters there.</dd></div><div><dt>Levels open blasters</dt><dd>From time played in the campaign, Late for Class and the range.</dd></div><div><dt>Accessories and trophy blasters</dt><dd>From missions, Late for Class and a few range challenges.</dd></div></dl>' + (note ? say() : '') + '<button type="submit">Done</button>' + (test ? '<button type="button" class="ghost" data-do="more">Test: +10 minutes</button>' : '') + '<button type="button" class="ghost" data-do="switch">Switch player</button>'; },
  };
  const say = () => '<p class="say' + (bad ? ' bad' : '') + '" role="status">' + esc(note) + '</p>', level = () => { const L = Level.state(P()); return '<div class="lvl"><b>Level ' + L.n + '</b><i><u style="width:' + Math.round(L.part * 100) + '%"></u></i><span class="small">' + next(L) + '</span></div>'; };
  function draw(focus) {
    el.firstElementChild.innerHTML = F[step](); el.firstElementChild.setAttribute('aria-label', { ask: 'Save your progress', name: 'Sign in', pin: 'PIN', done: 'Signed in', me: 'Your player' }[step]); const f = focus !== false && ($('input[type=text],input[type=tel]') || $('button')); if (f) f.focus({ preventScroll: true });
  }
  function open(s, cb) {
    if (!el) return; then = cb || null; note = ''; bad = busy = false; from = null; back = ''; name = ''; const k = state(), p = P(); guest = k === 'guest' && some(p) ? copy(p) : null; flush();
    step = s || (k === 'guest' ? 'name' : k === 'nopin' || k === 'locked' ? 'pin' : 'me'); held = !!window.CAMPUS_HOLD; window.CAMPUS_HOLD = true; el.hidden = false; tell(); draw();
  }
  function shut(play) {
    step = ''; el.hidden = true; window.CAMPUS_HOLD = held; if (typeof Input !== 'undefined') { Input.endFrame(); Input.keys = {}; Input.mouse.down = false; } const f = then; then = null; tell(); if (play && f) f(); else if (bar && !bar.hidden) bar.focus({ preventScroll: true });
  }
  function err(t) { note = t; bad = true; busy = false; draw(); }
  async function submitName() {
    const n = $('[name=n]').value.trim().slice(0, 16), g = $('[name=g]'); name = n; if (Meta.key(n) === 'anonymous') return err('Type a name with letters or numbers.'); if (g && !g.checked) guest = null;
    const old = B().name; busy = true; bad = false; note = 'One moment.'; draw(false); $('button[type=submit]').disabled = true; if (!back) back = old; call(n); await settle(); if (!step) return; busy = false; note = '';
    if (state() === 'in' && (B().pinState === 'ok' || B().pinState === 'old' || practised(B().key(n)))) return finish('Your save is here.');      // this device knows the PIN already
    from = 'name'; step = 'pin'; draw();
  }
  async function submitPin() {
    const v = $('[name=p]').value.replace(/\D/g, ''), k = B().key(B().name); if (v.length !== 4) return err('A PIN has four digits.'); if (Date.now() < wait) return err('Too many tries. Wait half a minute.');
    const was = state(); busy = true; $('button[type=submit]').disabled = true; $('.say').textContent = 'One moment.'; const r = await (hasProfile() ? Profile : Meta).setPin(v); if (!step) return;
    if (r === 'ok') { fails = 0; return finish(was === 'locked' ? 'Your save is here.' : 'Your progress is saved online from now on.'); }
    if (test && r !== 'wrong' && r !== 'taken') { const d = flag('practice') || {}; d[k] = 1; flag('practice', d); return finish('This is a test page, so your name and progress stay on this device. In the public game they are saved online.'); }
    if (r === 'wrong') { if (++fails % 5 === 0) wait = Date.now() + 30000; return err('That is not the PIN for ' + B().name + '.'); }
    if (r === 'taken') return err('Somebody just took this name. Enter its PIN or pick another name.');
    err('No connection right now. Your name is set and progress stays on this device. You can add the PIN later.');
  }
  function finish(t) { const g = guest; guest = null; if (g) { bring(g); t += ' What you did as a guest came along.'; } seen(); save(); note = t; bad = busy = false; step = 'done'; from = null; draw(); }
  const DO = {
    close() { if (back && B().name !== back) call(back); else if (from === 'name' && B().name) call(back || ''); shut(); }, play() { shut(true); },
    more() { if (!test) return; if (hasProfile()) Profile.played(600); else Level.add(P(), 600); note = levelUp() || 'Ten minutes added, only on this test page.'; draw(false); },      // to look at the levels without playing for hours
    other() { step = 'name'; note = ''; bad = false; draw(); },
    later() { if (from === 'name' && guest) { const g = guest; guest = null; bring(g); } const k = B().key(B().name); Meta._device((d) => { (d.pinAsked = d.pinAsked || {})[k] = 1; }); flag('pinAsked', Object.assign({}, flag('pinAsked'), { [k]: 1 })); shut(true); },
    guest() { out(B().name); call(''); shut(); }, switch() { back = B().name; name = ''; note = ''; step = 'name'; guest = null; draw(); },
  };
  function out(n) { const m = B(), k = m.key(n); if (m.pinState === 'ok') m._device((d) => { if (d.pins) delete d.pins[k]; }); }      // signed out: this device asks for the PIN again
  function submit(e) { e.preventDefault(); if (busy) return; if (step === 'ask') { step = 'name'; draw(); } else if (step === 'name') submitName(); else if (step === 'pin') submitPin(); else if (step === 'done') shut(true); else shut(); }

  // Before the first run: a guest is asked once whether to sign in, a name without its PIN once for the PIN. cb = on with the game.
  const asked = {};      // a phone that can not store anything is not asked again and again either
  function ask(cb) {
    if (!el || step) return false; const s = state(), k = B().key(B().name); if (asked[k]) return false; if (s === 'guest') { if (flag('askedName')) return false; asked[k] = 1; flag('askedName', 1); open('ask', cb); return true; }
    if ((s === 'nopin' || s === 'locked') && B().syncStatus !== 'offline' && !(flag('pinAsked') || {})[k] && !((B()._all().pinAsked || {})[k])) { asked[k] = 1; open('pin', cb); return true; } return false;
  }

  let pad = 1; function padTick() {      // a controller in the box: d-pad or stick moves, A presses, B goes back
    if (!step || !navigator.getGamepads) { pad = 1; return; } let now = 0; try { for (const p of navigator.getGamepads()) { if (!p) continue; const b = (i) => p.buttons[i] && p.buttons[i].pressed, y = p.axes[1] || 0; now = now || (b(0) ? 1 : b(1) ? 2 : b(12) || y < -0.6 ? 3 : b(13) || y > 0.6 ? 4 : 0); } } catch (e) { return; }
    if (now && !pad) { const l = [...el.querySelectorAll('input,button')].filter((b) => !b.disabled), i = l.indexOf(document.activeElement); if (now === 1) { if (i >= 0) l[i].click(); } else if (now === 2) DO[step === 'ask' ? 'play' : 'close'](); else l[i < 0 ? 0 : (i + (now === 3 ? -1 : 1) + l.length) % l.length].focus(); } pad = now;
  }
  function start(o) {
    where = o.at; live = o.live || live; on = o.on || on; if (typeof document === 'undefined' || !document.body || !document.body.append) return; const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
    bar = document.createElement('button'); bar.type = 'button'; bar.id = 'player'; bar.className = 'plr'; bar.hidden = true; bar.onclick = (e) => { e.stopPropagation(); open(); };
    el = document.createElement('div'); el.id = 'playerbox'; el.className = 'plr'; el.hidden = true; el.innerHTML = '<form role="dialog" aria-modal="true" autocomplete="off"></form>'; document.body.append(bar, el);
    el.firstElementChild.onsubmit = submit; el.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !busy) DO[b.dataset.do](); }); el.addEventListener('input', (e) => { if (e.target.name === 'p') { const v = e.target.value.replace(/\D/g, '').slice(0, 4); if (v !== e.target.value) e.target.value = v; } });
    el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' && !busy) DO[step === 'ask' ? 'play' : 'close'](); if (e.key === 'Tab') { const l = [...el.querySelectorAll('input,button')].filter((b) => !b.disabled), i = l.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === l.length - 1) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } } });
    document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-player]'); if (b) { e.stopPropagation(); open(); } }, true);
    for (const t of ['pointerdown', 'pointermove', 'keydown', 'touchmove']) window.addEventListener(t, () => { lastAct = Date.now(); }, { passive: true, capture: true });
    window.addEventListener('pagehide', flush); window.addEventListener('pageshow', (e) => { if (e.persisted && !live()) location.reload(); });      // another page may have changed the profile meanwhile
    first(); seen(); lastTick = Date.now(); setInterval(clock, 1000); setInterval(tell, 200); setInterval(padTick, 50); tell();
  }
  return { start, first, open, ask, line, levelUp, crawl, state, call, flush, bring, tell, box: () => (step ? el : null), get isOpen() { return !!step; }, get name() { return B().nameless() ? '' : B().name; } };
})();
if (typeof window !== 'undefined') window.Player = Player;

'use strict';
// The campaign screens (app.js) on top, the missions underneath. The Test menu only shows in dev mode.
{
  const H = window.__hvz, $ = (i) => document.getElementById(i), cool = CONFIG.humans.shootCooldown, horde = CONFIG.zombies.count, crates = CONFIG.scenarios.supply.crates, N = Invite.C.crates, wake = Invite.C.breakAt;
  // Approved 2026-12-27: tags = getting tagged counts (off: the test page keeps you safe), levels = the three difficulties differ
  const RULES = Object.assign(Invite.RULES, { tags: true, levels: true });
  const LEVELS = { easy: { zombies: 17, saved: 1, plan: 21, you: 140 }, medium: { zombies: 20, plan: 17, you: 200 }, hard: { zombies: 24, breakAt: [230, 380], plan: 13, you: 240 } }, ms = () => Invite.missions[Invite.mission] || null, ORDER = ['night', 'supply', 'escort', 'power', 'rescue', 'final', ...Twists.ORDER], MUSIC = [0, 1, 2, 3, 4, 5, 1, 2, 3, 0, 5], lv = () => { const L = ms() ? ms().LEVELS : LEVELS; return (RULES.levels && L[level]) || L.medium; }, floor = Invite.C.floor;
  let quiet = 0, seen = '', seenAt = 0, wide = 0, day = 1, safe = null, play = 1, shown = null, level = 'medium', side = 'humans', line = null, told = null, open = 0, trick = 'lunge';
  const isSafe = () => (safe === null ? !RULES.tags : !!safe);
  Invite.mates = [['ninja', 'Tess'], ['sniper', 'Moss'], ['engineer', 'Dee'], ['ofd', 'Ollie']];
  const mood = () => { Weather.force.kind = 'none'; Weather.force.day = !!day; const g = H.game; if (g) Weather.pick(g, 'none', !!day); };
  const roll = () => { const used = new Set(['Club Z13']); Invite.names = Invite.SQUADS.slice(1).map(() => Names.squad(used)); Invite.troll = 1 + Math.floor(Math.random() * 4); };
  const live = () => { const g = H.game, I = g && g.invite; return I && !I.over && !I.left && g.phase === 2 ? g : null; };
  const mission = window.CAMPUS_GO = () => {
    Run.end(); $('over').hidden = true; shown = line = null; told = {}; H.paused = false; Invite.C.crates = N; Invite.C.breakAt = lv().breakAt || wake; Invite.C.plan = lv().plan; Invite.C.you = lv().you; Invite.C.zombies = lv().zombies; Invite.C.floor = lv().floor === undefined ? floor : lv().floor; if (ms()) { ms().lv = lv(); day = ms().day; } else day = 1; if (!Invite.names) roll();
    CONFIG.zombies.count = play ? lv().zombies : horde; CONFIG.humans.shootCooldown = cool; CONFIG.scenarios.supply.crates = crates;
    const r = Meta.runConfig(); r.stage = 'campus'; const g = newGame(r); g.dev = true; H.begin(g); if (play) Invite.setup(g); g.mode = 'playing'; mood();
    if (play && lv().saved) g.p.armor = true;
    if (play) Weekend.apply(g, 'humans');      // your cards
    if (play && ms()) banner(g, ms().banner, '#ffd166', 4); else if (play) banner(g, 'SATURDAY MORNING: bring ' + Invite.C.crates + ' crates to base', '#ffd166', 4);
    if (play) Radio.mission(MUSIC[ORDER.indexOf(Invite.mission)]); quiet = performance.now() + 4000;
    window.CAMPUS_HOLD = false; Input.endFrame(); label();
  };
  const up = updateGame; updateGame = (g, dt, inp) => { if (g.stage.id === 'campus') { if (isSafe() && g.phase === 1) g.p.invuln = Math.max(g.p.invuln || 0, 1); if (!play) { g.zombies.length = 0; g.spawnT = 99; if (g.bosses) g.bosses.length = 0; } } return up(g, dt, inp); };

  // ---- what the campaign screens ask for
  window.CampaignGame = {
    ready3d: () => new Promise((ok) => { const w = () => (UI.load3d === 'loading' ? setTimeout(w, 60) : ok()); w(); }),
    hold() { window.CAMPUS_HOLD = true; for (const i of ['bar', 'squads', 'order', 'over', 'offer', 'credit']) $(i).hidden = true; try { if (Music.el) Music.el.pause(); } catch (e) { /* no music then */ } },
    roll,
    leave() { const I = H.game && H.game.invite; if (I) I.left = true; },      // back on the campus screen: that mission is over, nobody walks back into it
    late() { if (Weekend.owed() !== null) { stats = null; shown = H.game && H.game.invite; cards(Weekend.owed()); } },      // closed the page with cards still on the table
    pick(n) { Invite.mission = ORDER[n] || 'supply'; label(); },
    dress(Deck, s, l) { level = l; const g = s === 'zombies' && live(); if (!Invite.names) roll(); Deck.SQ.length = 0; Invite.SQUADS.forEach((q, i) => Deck.SQ.push([i ? Invite.names[i - 1] : q.name, q.color])); Deck.info.z = g ? g.zombies.filter((z) => !z.dead).length + 1 : lv().zombies; Deck.info.h = g ? g.humans.filter((h) => !h.dead).length : ((ms() && ms().people) || 25) - (s === 'zombies' ? 1 : 0); Deck.info.late = Invite.troll; },
    facts(s, l) {
      level = l; const g = s === 'zombies' && live();
      if (ms()) return ms().facts(s, lv(), g);
      if (s === 'humans') return { facts: [[String(N), 'crates to carry back to base'], ['5', 'minutes (not 6)'], [String(lv().zombies), 'zombies who heard the same plan']], sq: 'You are with Club Z13' };
      if (!g) return null; const I = g.invite, h = g.humans.filter((o) => !o.dead).length;
      return { facts: [[String(Invite.C.crates - g.scn.got), 'crates they still need'], [fmtSec(Math.max(0, Invite.C.limit - I.t)), 'left to hold out'], [String(h), 'humans, slightly crunchy']] };
    },
    play(s, l, m) {
      side = s; level = l; play = 1; trick = m || trick; label(); if (s === 'humans' || !live()) from = s;
      if (s === 'zombies') { if (!live()) { mission(); const g = H.game, p = g.p, z = g.zombies.filter((o) => !o.dead).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (z) { const s = freeSpot(g, z.x, z.y, 20, 80, p.r); p.x = s.x; p.y = s.y; } becomeZombie(g, false); g.p.needBase = false; g.p.invuln = 1.5; g.banner = null; Weekend.apply(g, 'zombies'); } H.game.invite.move = trick; told.tag = 9; window.CAMPUS_HOLD = false; Input.endFrame(); radio(Invite.mission === 'night' ? 'A voice in the dark' : 'The Dean', ms() ? ms().zstart : 'Follow the squad on your arrow. Breathe loudly.'); }
      else mission();
    },
  };

  // ---- voices in your ear: the plot moves on while you carry crates
  const radio = (who, text) => { const now = performance.now(); line = { text: who + ': ' + text, till: now + 6000 }; quiet = now + 15000; };      // one voice at a time, then some peace
  const MOD = [[1, 'One crate down. It is warm. That is normal.'], [5, 'Five. Please stop shaking them. They shake back.'], [10, 'Ten. The label says "Chef\'s Surprise". What a coincidence.'], [14, 'One more! Nobody open anything.']];
  function story(g, I) {
    const once = (k, f) => { if (!told[k]) { told[k] = 1; f(); return true; } };
    const N = I.news; if (N && N !== told.news) { told.news = N; const o = 'on the ' + N.every + 's'; radio(g.phase === 1 ? 'Head mod' : 'The Dean', g.phase === 1 ? (N.longer ? 'You are losing people, so zombie respawns are now ' + o + '. Breathe.' : 'Too easy? Zombie respawns are now ' + o + '. You did this.') : (N.longer ? 'The humans complained. Respawns are now ' + o + '. Boo.' : 'Good news! Respawns are now ' + o + '. Bring friends.')); return; }
    if (I.ms) return I.ms.story(g, I, once, radio);
    if (g.phase === 1) {
      { const got = MOD.filter(([n]) => g.scn.got >= n).pop(); if (got) for (const [n] of MOD) if (n < got[0]) told['c' + n] = 1; if (got && once('c' + got[0], () => radio('Head mod', got[1]))) return; }
      if (g.zombies.some((z) => z.state === 'planted') && once('boom', () => radio('Head mod', 'Did you hear a boom? Act natural.'))) return;
      const q = I.squads.find((s, i) => i && !s.n && s.gone && !told['q' + i]); if (q && once('q' + q.i, () => radio('Head mod', q.name + ' have gone quiet. They were never quiet.'))) return;
      if (I.t > 240) once('late', () => radio('Head mod', 'One minute. The snacks have started without us.'));
    } else {
      if (g.zombies.some((z) => z.state === 'planted') && once('zboom', () => radio('The Dean', 'Bub is booming. Everybody say thank you, Bub.'))) return;
      if (g.tally > 0 && once('ztag', () => radio('The Dean', 'Your first tag. I am putting it on the fridge.'))) return;
      if (I.t > 240) once('zlate', () => radio('The Dean', 'One minute. Office hours are almost over.'));
    }
  }
  const ending = (g, o) => {
    if (g.invite.ms) return g.invite.ms.ending(g, o);
    if (g.phase === 2) return o.won ? ['They got the crates', 'Fifteen crates of us, delivered to their front door. The Dean calls that a win.'] : !o.left ? ['Full house', 'Everybody came to the meeting. There are not enough chairs.'] : ['The horde held', 'The crates stayed put. The Dean gave you a B plus.'];
    return o.won ? ['Snacks secured!', 'All fifteen crates say "Chef\'s Surprise". Nobody saw that coming. (Everybody saw that coming.)'] : !o.left ? ['Everyone turned', 'The next meeting is behind the kitchen. Bring a chair.'] : ['Out of time', 'The crates are still by the library. One of them waved.'];
  };

  // ---- stars, then a card for each of them
  let stats = null;
  const row = (list) => '<ul class="stars">' + list.map((s) => '<li class="' + (s.ok ? 'got' : '') + '"><b>' + (s.ok ? '&#9733;' : '&#9734;') + '</b>' + esc(s.text) + '<i>' + (s.ok ? ', earned' : ', missed') + '</i></li>').join('') + '</ul>';
  function cards(n) {
    const e = Weekend.entry(n), box = $('cards'), left = e ? e.owe : 0; $('over').hidden = false; $('over').classList.toggle('late', !stats); $('over3').hidden = left > 0; $('overS').hidden = left > 0;
    if (!stats) { $('overT').textContent = left ? 'You still have cards to pick' : 'Cards picked'; $('overS').innerHTML = ''; } else $('overT').textContent = left ? 'Pick your cards' : stats.title;
    const got = e.picks.map((id) => Weekend.card(id).name);
    box.innerHTML = left ? '<p>' + (left > 1 ? left + ' cards to pick. ' : got.length ? 'Last card. ' : 'One card to pick. ') + 'Keep one of these' + (e.side === 'zombies' ? ', zombie.' : '.') + '</p>' + e.hand.map((id) => { const c = Weekend.card(id), k = Weekend.count(n, id); return '<button data-card="' + id + '"><b>' + c.name + (k ? ' ' + (k + 1) : '') + '</b><span>' + c.text(k) + '</span></button>'; }).join('') : got.length ? '<p class="kept">You kept: ' + got.join(', ') + '.</p>' : '';
    $('over').scrollTop = 0;
  }
  // a test mission: stars to look at, no cards, and not a word to the weekend
  let from = 'humans';
  function test(g, o) {
    const id = g.invite.ms.test, list = Weekend.rate(g, o, level); stats = { n: null, title: $('overT').textContent }; Twists.finish(id, g.phase === 2 ? 'zombies' : 'humans', o.won === true, list.filter((s) => s.ok).length);
    $('overS').innerHTML = row(list) + $('overS').innerHTML; $('over').classList.remove('late'); $('overS').hidden = $('over3').hidden = false; $('over').scrollTop = 0; $('cards').innerHTML = (typeof Player !== 'undefined' ? Player.line() : '') + '<p>Test mission: it does not count for your weekend.</p><button class="go" data-again="1">Play it again</button>';
  }
  function result(g, o) {
    if (g.invite.ms && g.invite.ms.test) return test(g, o);
    const r = Weekend.finish(g, o, level); stats = Object.assign(r, { title: $('overT').textContent });
    $('overS').innerHTML = (r.list.length ? row(r.list) : '') + $('overS').innerHTML + (r.n ? '' : '<p>Everybody is human again tomorrow.</p>'); const e = Weekend.entry(r.n), box = $('cards');
    $('over').classList.remove('late'); $('overS').hidden = false; $('over3').hidden = e.owe > 0; $('over').scrollTop = 0;
    box.innerHTML = e.owe ? (r.free && r.n ? '<p>You changed sides. Your human cards are gone, but the horde gives you one of its own.</p>' : r.free ? '<p>Thanks for coming. One card is on the house.</p>' : '') + '<button class="go" data-card="">Pick ' + (e.owe > 1 ? e.owe + ' cards' : 'a card') + '</button>' : r.last ? '<p><b class="star">&#9733; ' + Weekend.total() + ' of ' + Weekend.most + '</b> stars this weekend. That was the last mission. Thank you for playing!</p>' : '<p>No stars, no card this time.</p>'; if (typeof Loadout !== 'undefined') box.innerHTML += Loadout.after(r);
  }
  $('cards').onclick = (ev) => { const b = ev.target.closest('button'), n = stats ? stats.n : Weekend.owed(); if (b && b.dataset.again) { CampaignGame.leave(); return CampaignGame.play(from, level, trick); } if (!b || n === null) return; if (b.dataset.card) Weekend.pick(n, b.dataset.card, level); cards(n); const f = $('cards').querySelector('button') || $('over3'); if (Pad.active) f.focus(); };

  const label = () => { $('modb').textContent = 'Mod: ' + (Invite.mod ? 'on' : 'off'); $('live').textContent = 'Live balance: ' + (RULES.live ? 'on' : 'off'); $('zed').textContent = play ? 'Mission' : 'Just walk'; $('tagme').textContent = 'Safe: ' + (isSafe() ? 'on' : 'off'); $('day').textContent = day ? 'Day' : 'Night'; $('mis').textContent = 'Mission: ' + ORDER.indexOf(Invite.mission); $('skipa').hidden = !ms(); $('dean').hidden = !(ms() && ms().ask); if (ms()) $('skipa').textContent = ms().skipText; };
  $('squads').onclick = () => { wide = performance.now() < wide ? 0 : performance.now() + 6000; };
  $('test').onclick = () => { open = 1 - open; $('bar').classList.toggle('open', !!open); $('test').setAttribute('aria-expanded', String(!!open)); };
  $('leave').onclick = $('over3').onclick = () => Campaign.go('campus');
  $('modb').onclick = () => { Invite.mod = !Invite.mod; label(); const g = H.game; if (g && g.invite) { g.invite.mod = Invite.mod; for (const z of g.zombies) { z.ord = null; if (z.mode === 'order') { z.mode = 'wander'; z.wt = 0; } } } };
  $('live').onclick = () => { RULES.live = !RULES.live; label(); };      // on by default since 2026-12-29
  $('turn').onclick = () => { const g = H.game; if (!g || !g.invite || g.invite.over || g.phase !== 1) return; g.p.x = clamp(g.p.x, 60, CONFIG.arena.width - 60); becomeZombie(g, false); };      // straight to the other side, the same way a tag does it
  $('zed').onclick = () => { play = 1 - play; label(); mission(); };
  $('tagme').onclick = () => { safe = isSafe() ? 0 : 1; label(); if (!safe && H.game) H.game.p.invuln = 2; };
  $('day').onclick = () => { day = 1 - day; label(); mood(); };
  $('again').onclick = () => mission();
  $('mis').onclick = () => { Campaign.choose((ORDER.indexOf(Invite.mission) + 1) % ORDER.length, true); label(); mission(); };
  $('skipa').onclick = () => { const g = H.game; if (!g || !g.invite || !g.invite.ms || g.invite.over) return; const to = g.invite.ms.skip(g); if (!to) return; if (g.phase === 1) { const q = freeSpot(g, to.x, to.y, 45, 90, 14); g.p.x = q.x; g.p.y = q.y; } for (const h of g.humans) if (!h.dead) { const q = freeSpot(g, to.x, to.y, 50, 190, 14); h.x = q.x; h.y = q.y; } for (const q of g.invite.squads) if (!q.me) { q.a.x = to.x; q.a.y = to.y; q.jobT = 0; } };
  $('dean').onclick = () => { const g = H.game; if (g && g.invite && g.invite.ms && g.invite.ms.ask && !g.invite.over) g.invite.ms.ask(g); };
  $('yes').onclick = () => { const g = H.game; if (g && g.scn && g.scn.offer) g.invite.ms.answer(g, true); $('offer').hidden = true; };
  $('no').onclick = () => { const g = H.game; if (g && g.scn && g.scn.offer) g.invite.ms.answer(g, false); $('offer').hidden = true; };
  addEventListener('keydown', (e) => { const g = H.game; if ((e.key === 'y' || e.key === 'n') && !$('offer').hidden && g && g.scn && g.scn.offer) (e.key === 'y' ? $('yes') : $('no')).click(); });
  const esc = (s) => String(s).replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;'));
  const rows = (I) => I.squads.map((q) => '<div><i style="background:' + q.color + '"></i>' + esc(q.name) + ' <b>' + (q.troll ? (I.over ? 'trolls, human again tomorrow' : I.revealed ? 'zombies today!' : 'running late') : q.n ? q.n + (q.n > q.size ? '' : '/' + q.size) : q.joined ? 'joined ' + esc(q.joined) : 'turned') + '</b></div>').join('');
  Theme.set(false); UI.set3d(!/2d/.test(location.search)); label(); $('test').hidden = !Dev.on; document.querySelector('#app .mock').hidden = !Dev.on; for (const i of ['bar', 'squads', 'order', 'offer']) $(i).hidden = true;
  setInterval(() => {
    if (window.CAMPUS_HOLD) return;
    const g = H.game, I = g && g.invite; $('credit').hidden = !(H.paused || (I && !I.over && I.t < 9)); $('where').textContent = (Dev.on ? (g && g.stage.id === 'campus' ? CampusWorld.place(g.p.x, g.p.y) + ' - ' : '') + Math.round(UI.fps || 0) + ' fps' : '') + (UI.load3d === 'failed' ? ' - 3D did not load' : '');
    const calm = g && g.mode === 'playing' && !H.paused; $('bar').hidden = !calm; $('squads').hidden = !I || !calm || I.t < 4.6; if (!I) { $('order').hidden = true; return; }
    // one short line while you play; tap it for the squads
    { const full = performance.now() < wide, h = '<b>' + Invite.headcount(g) + '</b> humans <b>' + (g.zombies.filter((z) => !z.dead).length + (g.phase === 2 ? 1 : 0)) + '</b> zombies'; $('squads').classList.toggle('full', full); $('squads').innerHTML = full ? '<div>' + h + '</div>' + rows(I) : h; }
    if (calm && !I.over) {
      if (g.phase === 2 && !told.tag) told.tag = I.t;
      if (told.tag && told.tag !== 9 && I.t - told.tag > 1.6) { told.tag = 9; return Campaign.go('tagged'); }       // over to the other hall; the clock waits
      if ((g.phase === 1 || told.tag === 9) && performance.now() > quiet && !(g.banner && g.banner.t > 0)) story(g, I);
    }
    { const f = calm && !I.over && g.scn && g.scn.offer; $('offer').hidden = !f; if (f) { const O = I.ms.offer[f.kind] || I.ms.offer; for (const [i, w] of [['offerT', O.t], ['offerS', O.s], ['yes', O.y]]) if ($(i).textContent !== w) $(i).textContent = w; $('no').textContent = O.n + ' (' + Math.ceil(f.t) + ')'; } }
    const T = I.groups[1].focus, orders = g.phase === 2 && I.ms ? 'Your orders: ' + I.ms.orders(g, I.groups.some((G) => G.attack > 0)) : g.phase === 2 && I.mod && T && T.n ? 'Your orders: trail ' + T.name + (I.groups[1].attack ? ' - CHARGE!' : ', wait for the charge') : open ? (RULES.live && I.e !== undefined ? 'Mods: ' + (I.mercy ? 'calling the horde back' : I.e < -0.25 ? 'easing off' : I.e > 0.35 ? 'turning it up' : 'on plan') + '. ' : '') + I.note : '', r = line && performance.now() < line.till;
    if (orders !== seen) { seen = orders; seenAt = performance.now(); }      // your orders: only when they change
    $('order').textContent = r ? line.text : open || performance.now() - seenAt < 5000 ? orders : ''; $('order').classList.toggle('radio', !!r); $('order').hidden = !calm || !$('order').textContent;
    if (I.over && shown !== I) { shown = I; const o = I.over, [t, s] = ending(g, o); g.mode = 'result'; $('overT').textContent = t; $('overS').innerHTML = '<p>' + s + '</p><p>' + (I.ms ? I.ms.summary(g, o) : o.got + ' of ' + Invite.C.crates + ' crates in ' + fmtSec(o.t) + '. ' + o.left + ' of ' + o.start + ' humans made it.') + '</p><div class="sq">' + rows(I) + '</div>'; if (play) result(g, o); $('over').hidden = false; }
  }, 200);
  CONFIG.intros.on = 0;
}

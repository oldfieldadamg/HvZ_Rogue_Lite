'use strict';
// The crawl's screens, controls and squad display. The rules are in crawl/rules.js, the 3D view in crawl/view.js.
// Who steers which seat is decided in one place only: inputs(). Seat ME is this screen; the others are bots, later people online.
(() => {
  const MODE = 'Late for Class', KEEP = 'hvz-crawl-best';      // the mode's name lives here and in the page's title
  const $ = (id) => document.getElementById(id), canvas = $('c'), ctx = canvas.getContext('2d'), esc = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const ids = Object.keys(Crawl.CLASSES), FACE = { regular: 'survivor', runner: 'ofd', mule: 'engineer', marksman: 'sniper' }, nth = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  let ME = 0, S = null, net = null, role = '', code = '', menuOpen = false, lagT = 0, lost = false, tok = '', myName = '', mine = ids[0], build = -1, gun = null, bots = ids.slice(1), paused = false, acc = 0, last = performance.now(), noteT = 0, dipT = 0, endT = 0, picked = null, seen = '', html = {}, names = ['You', 'Bo', 'Remy', 'Tess'];
  Input.init(canvas); Pad.init(); Settings.init(); Theme.xmas = false; Theme.apply(); Weather.init(); Music.init();
  // ^ no Christmas in this mode, on any date and whatever the player chose for Z13 (Adam)
  document.title = MODE; for (const e of document.querySelectorAll('[data-name]')) e.textContent = MODE;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEEP)) || {}; } catch (e) { return {}; } }, save = (o) => { try { localStorage.setItem(KEEP, JSON.stringify(o)); } catch (e) { /* private mode */ } };
  { const k = load(); myName = k.name || ''; tok = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); try { tok = sessionStorage.getItem(KEEP) || tok; sessionStorage.setItem(KEEP, tok); } catch (e) { /* a reload then looks like somebody new */ } if (Crawl.CLASSES[k.cls]) { mine = k.cls; bots = ids.filter((c) => c !== mine); } build = typeof k.build === 'number' ? k.build : -1; }
  const set = (id, h) => { if (html[id] !== h) { html[id] = h; $(id).innerHTML = h; } };      // only touch the page when something changed

  // ---- menus ----
  // the run counts for the player: time for the level (player.js), and how far it went for accessories in the armory
  let since = { seed: null, cp: 0 };      // somebody who joins a run halfway counts their own checkpoints
  function credit() { const s = S.seats[ME], cps = S.cp - (since.seed === S.seed ? since.cp : 0); since = { seed: S.seed, cp: S.cp }; return Player.crawl({ period: S.leg.n, cps, saves: s.saves, outs: s.outs }); }
  const record = () => (Meta.p && Meta.p.crawl && Meta.p.crawl.best) || 0, best = () => { const b = record(); $('best').hidden = !b; if (b) $('best').textContent = 'Your best: ' + nth(b) + ' period'; };
  function show(id) { if (id && S && !S.over && S.cp) { credit(); Player.line(); } for (const s of ['menu', 'squad', 'bench']) $(s).hidden = s !== id; $('hud').hidden = !!id; if (id) { S = null; World3D.hide(); $('end').hidden = $('pausebox').hidden = true; $('dip').style.opacity = 0; ctx.clearRect(0, 0, canvas.width, canvas.height); } best(); if (id === 'squad') squad(); if (id === 'menu') hangUp(); }
  function squad() {
    $('classes').innerHTML = ids.map((c) => { const q = Crawl.CLASSES[c]; return '<button data-c="' + c + '" aria-pressed="' + (c === mine && !gun) + '" style="background-image:url(assets/campaign/pt-' + FACE[c] + '.jpg)"><b>' + q.name + '</b><i>' + Crawl.BLASTER[q.blaster].name + '</i><span class="g">' + q.good + '</span><span class="n">' + q.bad + '</span></button>'; }).join('');
    drawBuilds(); const chip = (name, cls, i, b) => '<button' + (b === undefined ? ' disabled' : ' data-b="' + b + '"') + ' style="--c:' + CrawlView.COLORS[i] + '">' + esc(name) + '<small>' + Crawl.CLASSES[cls].name + '</small></button>';
    if (role === 'guest') { const L = net && net.lobby; $('bots').innerHTML = (L ? L.seats.map((q, i) => chip(q.name + (q.tok === tok ? ', you' : ''), q.cls, i)).concat(L.bots.slice(L.seats.length - 1).map((c, i) => chip(names[L.seats.length + i] + ', bot', c, L.seats.length + i))) : []).filter((h, i) => !L || !L.seats[i] || L.seats[i].tok !== tok).join(''); }
    else { const P = net ? [...net.people.values()] : []; $('bots').innerHTML = bots.map((c, i) => (P[i] ? chip(P[i].name, P[i].cls, i + 1) : chip(names[i + 1] + ', bot', c, i + 1, i))).join(''); }
    $('online').hidden = !role; $('codeword').textContent = role ? code : ''; $('codehelp').textContent = role === 'host' ? 'Others tap Join a squad and type it.' : ''; $('go').disabled = role === 'guest' || (role && !net); $('go').textContent = role === 'host' && !net ? 'Connecting' : role !== 'guest' ? 'Ring the bell' : net && (net.state === 'full' || (net.lobby && net.lobby.seats.length > 3 && !net.lobby.seats.some((q) => q.tok === tok))) ? 'This squad is full' : net && net.lobby ? (net.lobby.seats.some((q) => q.tok === tok) ? 'You\'re in. Waiting for ' + net.lobby.seats[0].name : 'Joining ' + net.lobby.seats[0].name + '\'s squad') : 'Looking for squad ' + code;
  }
  // your own classes, next to the four
  function use(i) { const L = Bench.list(), b = L[i]; if (!b) { if (gun) { gun = null; if (net) net.me.gun = null; } build = -1; return; } const old = mine; build = i; gun = b.g; mine = b.c; const k = bots.indexOf(mine); if (k >= 0 && old !== mine) bots[k] = old; if (net) { net.me.cls = mine; net.me.gun = gun; net.me.has = Bench.has(); } }
  function drawBuilds() { const L = Bench.list(); if (build >= 0) use(build); $('builds').innerHTML = L.map((b, i) => '<div class="' + (i === build ? 'on' : '') + '"><button class="use" data-u="' + i + '" aria-pressed="' + (i === build) + '"><b>' + esc(b.n) + '</b><small>' + Crawl.CLASSES[b.c].name + ', ' + esc(Crawl.BLASTER[b.g[0]].name) + '</small></button><button class="ed" data-e="' + i + '" aria-label="Change ' + esc(b.n) + '">Edit</button></div>').join('') + (L.length < Bench.MAX ? '<button class="new" data-e="-1"><b>+ Build your own</b><small>Perk, blaster and parts</small></button>' : ''); }
  $('builds').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.u) { use(+b.dataset.u); return squad(); } Bench.open(+b.dataset.e, (r) => { if (r && r.i !== undefined) use(r.i); else if (r && r.gone !== undefined) use(r.gone === build ? -1 : r.gone < build ? build - 1 : build); squad(); }); };
  $('classes').onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; build = -1; gun = null; if (net) net.me.gun = null; const old = mine; mine = b.dataset.c; const i = bots.indexOf(mine); if (i >= 0) bots[i] = old; if (net) net.me.cls = mine; squad(); };      // you take a bot's class: it takes yours
  $('bots').onclick = (e) => { const b = e.target.closest('[data-b]'); if (b) { bots[+b.dataset.b] = ids[(ids.indexOf(bots[+b.dataset.b]) + 1) % 4]; squad(); } };
  const first = (f) => () => { if (!Player.ask(f)) f(); };      // sign in? Asked once, before the first run
  $('solo').onclick = first(() => { hangUp(); show('squad'); }); $('tomenu').onclick = () => show('menu'); $('go').onclick = () => start(); $('pause').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('quit').onclick = () => { pause(false); show('menu'); };

  // ---- online: one hosts, the others join with the code. What travels between the phones is in crawl/net.js ----
  const online = CrawlNet.offered(); for (const id of ['host', 'join']) { $(id).disabled = !online; $(id).querySelector('small').hidden = online; }
  function hangUp() { if (net) net.close(); net = null; role = ''; lost = false; $('lag').hidden = $('waiting').hidden = true; menuOpen = false; ME = 0; names[0] = 'You'; }
  async function meet(r, c) {
    hangUp(); role = r; code = c; myName = $('myname').value.trim().slice(0, 10) || 'Player'; save(Object.assign(load(), { name: myName })); show('squad'); let link = null; try { link = await CrawlNet.open(c); for (let n = 0; r === 'host' && link && link.others && n < 4; n++) { link.close(); code = c = CrawlNet.code(); link = await CrawlNet.open(c); } } catch (e) { link = null; }      // somebody else has this code already: take another
    if (role !== r || code !== c) { if (link) link.close(); return; } if (!link) { show('menu'); $('joinbox').hidden = false; $('joinsay').textContent = 'Could not connect. Try again in a moment. If it keeps failing, online play may have reached its limit for today.'; return; }
    attach(r, link); squad();
  }
  function attach(r, link) {
    role = r; net = CrawlNet[r](link, { tok, name: myName, cls: mine, gun, has: Bench.has(), bots: () => bots }); names[0] = myName; net.onchange = () => { if (!S || (role === 'guest' && net.state === 'lobby')) { if (S) show('squad'); else squad(); } if (role === 'guest' && net.state === 'run' && !S) ring(); };
    net.note = (k, p) => { if (!S) return; if (k === 'host') return note('The squad goes on', 'Back at the last checkpoint', 2.6); note(p.name + { join: ' joined', back: ' is back', left: ' dropped out' }[k], k === 'left' ? 'A bot has their seat' : '', 2.4); };
  }
  const ask = (r) => { const who = Player.name; if (who) { myName = who.slice(0, 10); $('asname').textContent = 'You play as ' + who + '.'; } $('asname').hidden = !who; $('nameask').hidden = !!who; $('joinbox').dataset.r = r; $('joinbox').hidden = false; $('myname').value = myName; $('coderow').hidden = r === 'host'; $('joinsay').textContent = ''; $('joingo').textContent = r === 'host' ? 'Get a code' : 'Join'; (r === 'host' ? (who ? $('joingo') : $('myname')) : who || myName ? $('thecode') : $('myname')).focus(); };
  $('host').onclick = first(() => ask('host')); $('join').onclick = first(() => ask('guest')); $('joinno').onclick = () => { $('joinbox').hidden = true; };
  $('joinform').onsubmit = (e) => { e.preventDefault(); const r = $('joinbox').dataset.r, c = r === 'host' ? CrawlNet.code() : $('thecode').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 4) { $('joinsay').textContent = 'The code has four letters.'; return; } $('joinbox').hidden = true; if (document.activeElement) document.activeElement.blur(); meet(r, c); };
  function ring() { show(''); CrawlView.reset(); paused = menuOpen = false; acc = 0; endT = 0; picked = null; html = {}; $('end').hidden = $('joinbox').hidden = true; Input.endFrame(); last = performance.now(); }      // a guest's run begins when the host's does
  // the host stays away: this phone runs the squad from here on, from the last checkpoint, and the others follow it
  $('alone').onclick = () => { const old = net, c = old.carry(), i = old.seat; attach('host', old.link); ME = i; S = Crawl.create(c); net.takeOver(S, i, old.toks(), old.olds()); lost = false; $('waiting').hidden = true; CrawlView.reset(); html = {}; acc = 0; last = performance.now(); note('You run the squad now', 'Back at the last checkpoint', 2.6); };
  $('leave').onclick = () => show('menu');
  const hostName = () => { const i = net.hostSeat(); return S.seats[i] ? S.seats[i].name : 'the host'; };
  function line(dt) {      // how the connection is doing
    const g = role === 'guest', q = g ? net.quiet : 0; $('waiting').hidden = !(g && S && !S.over && q > 1500); if (g) { lost = q > 1500; const H = S && q > 1500 && net.heir(), w = S && hostName(); if (H) { $('waitwho').textContent = w; $('alone').hidden = q < 5000 || !H.me; $('waitsay').textContent = q < 5000 || H.me ? 'Their phone has gone quiet. The run goes on when they are back.' : H.name + ' can carry on without ' + w + '. You will come along.'; } }
    lagT -= dt; if (lagT > 0) return; lagT = 0.5; const L = $('lag'); L.hidden = false; const V = net.link.via ? { direct: ', direct', relay: ', through the relay' }[net.link.via()] || '' : ''; L.textContent = (g ? 'Lag ' + Math.round(net.lag) + ' ms' : 'Squad ' + code) + V;
  }

  function start(seed) {
    save(Object.assign(load(), { cls: mine, build })); show(''); CrawlView.reset(); paused = false; acc = 0; endT = 0; picked = null; html = {}; $('end').hidden = true; Input.endFrame();
    const crew = bots.map((c, i) => ({ cls: c, name: names[i + 1] })); menuOpen = false; ME = 0; S = Crawl.create({ seed, seats: net ? net.seats(crew) : [{ cls: mine, name: names[0], human: true, gun, has: Bench.has() }].concat(crew) }); if (net) net.begin(S); last = performance.now();
  }
  function pause(on) {      // the game itself only stops while nobody else's phone is in the run
    $('pausebox').querySelector('h2').textContent = net ? 'The game keeps going' : 'Paused'; $('quit').textContent = net ? 'Leave the squad' : 'Give up this run'; if (net) { menuOpen = on && !!S && !S.over; $('pausebox').hidden = !menuOpen; if (!menuOpen) Input.endFrame(); else help(); return; }
    if (on && (!S || S.over || S.seats.filter((s) => s.human).length > 1)) return; paused = on; $('pausebox').hidden = !on; if (!on) { Input.endFrame(); last = performance.now(); return; } help();
  }
  function help() {
    $('help').innerHTML = (Pad.active ? [['Left stick', 'walk'], ['Right stick', 'aim yourself'], ['LT', 'sprint'], ['B', 'throw a sock'], ['X', 'reload']] : Input.isTouch ? [['Drag anywhere', 'walk. Push out to the dashed ring to sprint'], ['Blaster', 'fires by itself'], ['Sock', 'stuns a crowd']] : [['WASD', 'walk, Shift to sprint'], ['Mouse', 'hold to aim yourself, or let it fire by itself'], ['Q', 'throw a sock'], ['R', 'reload']]).concat([['Squad-mate down', 'stand next to them for 3 seconds']]).map(([a, b]) => '<li><b>' + a + '</b> ' + b + '</li>').join('');
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && !net) pause(true); });

  // ---- one input record per seat ----
  function person() {
    const mv = Input.move(), s = S.seats[ME], q = Object.assign({}, Crawl.IDLE, { mx: mv.x, my: mv.y, sprint: Input.sprinting(), sock: Input.pressed.includes('q'), reload: Input.pressed.includes('r'), pick: picked }); picked = null;
    if (Pad.active) { if (Pad.aiming) { q.ax = Pad.ax * 260; q.ay = Pad.ay * 260; q.fire = true; } } else if (!Input.isTouch && Input.mouse.seen && (Input.firing() || q.sock)) { const a = World3D.groundAt(Input.mouse.x, Input.mouse.y); q.ax = a.x - s.x; q.ay = a.y - s.y; q.fire = true; }
    return q;
  }
  let auto = false;      // tests: a bot plays your seat too
  const inputs = (menu) => { const me = menu ? Crawl.IDLE : person(); return S.seats.map((s, i) => (i === ME && !auto ? me : net && i !== ME ? net.input(S, i) : Crawl.bot(S, i))); };

  // ---- what happened: sounds, words, shaking ----
  function note(a, b, sec, c) { set('note', '<b style="color:' + (c || '#f2efe6') + '">' + esc(a) + '</b>' + (b ? '<span>' + esc(b) + '</span>' : '')); noteT = sec || 2; }
  const near = (e) => { const s = CrawlView.g && CrawlView.g.p; return s && Math.hypot(e.x - s.x, e.y - s.y) < 620; }, buzz = (ms) => { if (!CONFIG.haptics.on) return; Pad.rumble(ms); if (navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* not allowed */ } };
  const bossName = (k) => Crawl.BOSS[k].name;
  const ON = {
    leg(e) { const P = Crawl.PLACES[S.leg.place], A = Crawl.AREAS[P.area], T = Crawl.TWISTS[S.leg.twist], fresh = S.leg.n > 1 && S.leg.n % Crawl.LOOP === 1; $('dip').innerHTML = '<i>' + nth(S.leg.n) + ' period' + (fresh ? '. Welcome to the ' + A.name : '') + '</i><b>' + P.name + '</b><span>' + Crawl.todo(S) + '</span>' + (T ? '<em>' + T.name + ': ' + T.text.toLowerCase() + '</em>' : ''); dipT = T || fresh ? 2.6 : 1.7; hallAt = -1; halled.clear(); Sfx.play('bell'); },
    dart: (e) => near(e) && Sfx.play('dart'), reload: (e) => e.i === ME && Sfx.play('reload'), hit(e) { if (near(e)) { Sfx.play('hit'); CrawlView.dust(e.x, e.y, '#ffe9a0', 2, 70, 0.25); } }, clank(e) { if (near(e)) { Sfx.play('zap'); CrawlView.dust(e.x, e.y, '#9cc8ff', 3, 90, 0.25); } },
    zout(e) { if (near(e)) { Sfx.play('out'); CrawlView.dust(e.x, e.y, '#ff8a1c', 5, 110, 0.5); } }, pop: (e) => near(e) && CrawlView.dust(e.x, e.y, '#a6ff5a', 5, 90, 0.5), sock(e) { CrawlView.boom(e.x, e.y, e.r, 0.45); if (near(e)) { Sfx.play('sock'); CrawlView.shake(4); } },
    shut(e) { CrawlView.boom(e.x, e.y, 170, 0.5); CrawlView.shake(8); CrawlView.dust(e.x, e.y, '#8dff4a', 30, 260, 0.9); Sfx.play('crash'); const n = S.points.length; if (S.leg.type === 'horde' && n) note(n + ' to go', '', 1.4, '#9fd62b'); else note('Respawn shut down', '', 1.4, '#9fd62b'); },
    spit: (e) => near(e) && Sfx.play('spit'), splat(e) { Sfx.play('stun'); if (e.i === ME) buzz(60); },
    tag(e) { if (e.i === ME) { Sfx.play('armor'); CrawlView.shake(9); buzz(90); note(e.left === 1 ? 'Last bandana' : e.left + ' bandanas left', '', 1.3, '#ff8a5a'); } else if (near(e)) Sfx.play('hit'); },
    out(e) { Sfx.play('tag'); if (e.i === ME) { buzz(200); CrawlView.shake(14); note('Tagged out', 'A squad-mate can bring you back', 3, '#ff5a4d'); } else note(S.seats[e.i].name + ' is out', 'Stand next to them to bring them back', 2.4, CrawlView.COLORS[e.i]); },
    back(e) { Sfx.play('level'); note(e.i === ME ? 'Back in' : S.seats[e.i].name + ' is back', '', 1.3, CrawlView.COLORS[e.i]); CrawlView.boom(e.x, e.y, 60, 0.4); }, loot(e) { Sfx.play('pickup'); note(e.kind === 'sock' ? 'A sock for everyone' : 'A bandana for everyone', '', 1.3, '#ffd166'); },
    boss(e) { Sfx.play('announce'); note(bossName(e.kind), e.tip, 3.4, '#ff6a13'); CrawlView.shake(6); }, bossout(e) { Sfx.play('chest'); CrawlView.boom(e.x, e.y, 200, 0.7); CrawlView.shake(16); CrawlView.dust(e.x, e.y, '#ffd166', 50, 320, 1.2); note(bossName(e.kind) + ' is out', '', 2.2, '#ffd166'); },
    wind: () => Sfx.play('lunge'), check() { Sfx.play('whistle'); note('Rule check', 'Stand still!', 1.3, '#ffffff'); }, freeze() { Sfx.play('freeze'); note('Freeze', '', 1.3, '#ff5a4d'); }, caught(e) { if (e.i === ME) { Sfx.play('stun'); note('You moved', '', 1.2, '#ff5a4d'); } }, call() { Sfx.play('whistle'); note('Here comes the horde', '', 1.6, '#ff8a5a'); },
    slam(e) { CrawlView.boom(e.x, e.y, e.r, 0.5, { fire: true }); if (near(e)) { Sfx.play('stomp'); CrawlView.shake(12); } }, bonk(e) { Sfx.play('crash'); CrawlView.shake(7); CrawlView.dust(e.x, e.y, '#ffffff', 14, 160, 0.5); }, hide: () => Sfx.play('freeze'), show: () => Sfx.play('zap'), ward(e) { Sfx.play(e.off ? 'crash' : 'zap'); if (e.off) note('Shield broken', '', 1.2, '#4da3ff'); },
    genstart: () => Sfx.play('groan'), genon() { Sfx.play('level'); const [a, b] = Crawl.progress(S); if (a < b) note(b - a + ' to go', '', 1.4, '#9fd62b'); },
    // hallways and the newer jobs
    burst(e) { if (near(e)) { Sfx.play('crash'); CrawlView.shake(6); CrawlView.dust(e.x, e.y, '#d6553c', 10, 170, 0.5); } }, chase(e) { if (near(e)) { Sfx.play('groan'); CrawlView.shake(6); note('Run!', 'They are right behind you', 2, '#ff8a5a'); } }, climb: (e) => near(e) && (Sfx.play('crash'), CrawlView.dust(e.x, e.y, '#8dff4a', 8, 120, 0.5)),
    alarm() { Sfx.play('whistle'); note('Fire drill', 'Here it comes', 1.8, '#ff8a5a'); }, drill() { Sfx.play('bell'); CrawlView.shake(6); note('Everybody is awake', '', 1.4, '#ff8a5a'); },
    item(e) { Sfx.play('chest'); note(e.left ? e.left + ' to go' : 'Got everything', e.left ? 'More of them are coming' : '', 1.7, '#ffd166'); }, vip(e) { Sfx.play('pickup'); note(e.kind === 'moderator' ? 'The moderator follows you' : 'The freshman follows you', 'Keep the zombies off them', 2.6, '#c9a4ff'); }, viptag() { Sfx.play('armor'); note('They got tagged', 'Keep the zombies off them', 1.4, '#ff8a5a'); }, vipdown(e) { Sfx.play('tag'); note('The ' + e.kind + ' is down', 'Stand next to them', 2.6, '#ff5a4d'); }, vipup() { Sfx.play('level'); note('Back up', '', 1.3, '#c9a4ff'); },
    keeper(e) { Sfx.play('announce'); note('There is the key', 'Catch it! It stops to catch its breath', 2.8, '#ffd166'); }, holdon() { Sfx.play('crash'); CrawlView.shake(9); note('The doors lock', 'Last until the bell', 2.6, '#ff8a5a'); }, holdoff() { Sfx.play('bell'); },
    open() { Sfx.play('bell'); note('The door is open', 'Get to the checkpoint', 2.6, '#8dffb0'); }, camp(e) { Sfx.play('level'); note('Checkpoint ' + e.cp, e.reward === 'card' ? 'Two cards each' : e.reward === 'gun' ? 'An upgrade and a card each' : Crawl.REWARDS[e.reward], 2, '#8dffb0'); buzz(40); }, card: (e) => e.i === ME && Sfx.play('chest'), over: () => Sfx.play('lose'),
  };
  function happened() { for (const e of S.ev) if (ON[e.k]) ON[e.k](e); S.ev.length = 0; }

  // ---- the display ----
  const pips = (n, of) => Array.from({ length: of }, (_, i) => '<i' + (i < n ? '' : ' class="no"') + '></i>').join('');
  function hud() {
    const [a, b] = Crawl.progress(S), camp = S.phase === 'camp', me = S.seats[ME];
    set('mates', S.seats.map((s, i) => '<div class="mate' + (i === ME ? ' me' : '') + (s.state === 'up' ? '' : ' out') + '" style="--c:' + CrawlView.COLORS[i] + '"><b>' + esc(s.name) + '</b>' + (s.state === 'up' ? '<div class="pips">' + pips(s.bands, Crawl.stat(s, 'bands')) + '</div>' : s.back > 0 ? '<div class="bar"><u style="width:' + Math.round(s.back * 20) * 5 + '%"></u></div>' : '<div class="pips"><span>Tagged out</span></div>') + '</div>').join(''));
    set('goal', '<b>' + nth(S.leg.n) + ' period</b><span>' + (camp ? (me.cards ? 'Pick a card' : 'Walk to a door') : S.open ? (S.gateT > 0 ? 'Waiting for the squad' : 'Get to the checkpoint') : Crawl.todo(S)) + '</span>' + (camp || S.open || b < 2 ? '' : '<div class="pips">' + pips(a, b) + '</div>') + (!camp && Crawl.TWISTS[S.leg.twist] ? '<em>' + Crawl.TWISTS[S.leg.twist].name + '</em>' : ''));
    set('bosses', camp ? '' : S.bosses.filter((q) => q.awake && q.hp > 0).map((q) => '<div><b>' + bossName(q.kind) + '</b><div class="bar' + (q.ward > 0 ? ' ward' : '') + '"><u style="width:' + Math.ceil(100 * q.hp / q.max) + '%"></u></div>' + (q.ward > 0 ? '<span>Shield up. Throw a sock!</span>' : '') + '</div>').join(''));
    const C = me.cards; $('cards').hidden = !C; if (C) { const k = C.join() + me.picks; if (k !== seen) { seen = k; $('cards').innerHTML = '<h2>' + (Crawl.CARDS[C[0]].gun ? 'Upgrade your blaster' : me.picks > 1 ? 'Pick two cards' : 'Pick a card') + '</h2><div>' + C.map((id) => { const q = Crawl.CARDS[id], n = Crawl.have(me, id), sw = id === 'gswap' && Crawl.BLASTER[me.swap]; return '<button data-p="' + id + '"><b>' + (sw ? 'Swap to ' + sw.name : q.name) + '</b><span>' + (sw ? (sw.tip ? sw.tip + '. ' : '') + q.text : q.text) + '</span>' + (n ? '<small>You have ' + n + '</small>' : '') + '</button>'; }).join('') + '</div>'; } } else seen = '';
  }
  $('cards').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) picked = b.dataset.p; });
  const say2 = (str, x, y, size, c) => { ctx.font = '700 ' + size + 'px "Barlow Condensed", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,12,12,.85)'; ctx.strokeText(str, x, y); ctx.fillStyle = c; ctx.fillText(str, x, y); };
  const meter = (x, y, w, u, c) => { ctx.fillStyle = 'rgba(8,12,12,.75)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 7); ctx.fillStyle = c; ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, u)), 5); };
  function over() {      // everything that hangs in the world but has to stay readable
    const m = Crawl.map(S), pr = World3D.project, me = S.seats[ME], on = ([x, y], k) => x > -k && x < UI.w + k && y > -k && y < UI.h + k, cards = !!me.cards;
    for (const s of S.seats) { const p = pr(s.x, s.y, 66); if (!on(p, 40)) { if (s.state !== 'up') edge(p, CrawlView.COLORS[s.i], s.name); continue; } if (s.i !== ME || s.state !== 'up') say2(s.state === 'up' ? s.name : s.back > 0 ? 'Hold on' : 'Help ' + (s.i === ME ? 'is coming' : s.name), p[0], p[1], 15, CrawlView.COLORS[s.i]); }
    { const s = me, p = pr(s.x, s.y, -6); if (s.state === 'up') { const M = Crawl.stat(s, 'mag'), w = 46, y = p[1] + 18; if (s.reloadT > 0) meter(p[0], y, w, 1 - s.reloadT / Crawl.stat(s, 'reload'), '#ffd166'); else meter(p[0], y, w, s.ammo / M, '#ff8a3c'); if (s.stam < Crawl.stat(s, 'stam') - 1) meter(p[0], y + 8, w, s.stam / Crawl.stat(s, 'stam'), s.tired ? '#ff5a4d' : '#7bf0a0'); } }
    for (const q of S.points) { const p = pr(q.x, q.y, 96); if (on(p, 30) && q.hp < q.max) meter(p[0], p[1], 64, q.hp / q.max, '#9fd62b'); }
    for (const q of S.gens) { const p = pr(q.x, q.y, 70); if (on(p, 30) && !q.on) { say2(q.busy ? 'Hold the ring' : 'Generator', p[0], p[1] - 12, 15, q.busy ? '#8dffb0' : '#ffd166'); if (q.k > 0) meter(p[0], p[1], 76, q.k, '#8dffb0'); } }
    for (const q of S.items) { const p = pr(q.x, q.y, 60); if (on(p, 30)) say2(['Snacks', 'Batteries', 'Darts'][q.kind % 3], p[0], p[1], 15, '#ffd166'); }
    { const V = S.vip; if (V && S.phase === 'run') { const p = pr(V.x, V.y, 84), w = V.kind === 'moderator' ? 'Moderator' : 'Freshman'; if (!on(p, 40)) { if (V.state !== 'wait') edge(p, '#c9a4ff', w); } else { say2(V.state === 'down' ? 'Help the ' + w.toLowerCase() : V.state === 'go' && !V.moving ? 'Too scared to walk' : w, p[0], p[1], 15, '#c9a4ff'); if (V.state === 'down' && V.back > 0) meter(p[0], p[1] + 12, 60, V.back, '#8dffb0'); else if (V.state === 'go') meter(p[0], p[1] + 12, 46, V.bands / Crawl.K.vip, '#c9a4ff'); } } }
    for (const z of S.zombies) if (z.type === 'keeper' && z.hp > 0 && S.phase === 'run') { const p = pr(z.x, z.y, 92); if (on(p, 30)) { if (z.hp < z.max) meter(p[0], p[1], 60, z.hp / z.max, '#ffd166'); if (z.wind > 0) say2('Out of breath', p[0], p[1] - 14, 15, '#ffd166'); } }
    if (S.phase === 'camp' && !cards) for (const q of S.camp.doors) { const o = Crawl.padOf(m, q.door), p = pr(o.x, o.y, 30); if (!on(p, 200)) continue; const T = Crawl.TWISTS[q.twist], L = [[Crawl.PLACES[q.place].name, 27, '#ffffff'], [Crawl.TYPES[q.type].name, 20, q.type === 'boss' ? '#ff8a5a' : '#8dffb0'], T && [T.name + ': ' + T.text.toLowerCase(), 16, '#ff9a6a'], [Crawl.REWARDS[q.reward], 16, '#ffd166']].filter(Boolean); let hw = 70; for (const l of L) { ctx.font = '700 ' + (l[1] + 1) + 'px "Barlow Condensed", system-ui, sans-serif'; hw = Math.max(hw, ctx.measureText(l[0]).width / 2 + 8); } const x = Math.max(hw, Math.min(UI.w - hw, p[0])); let y = p[1] - 30; ctx.fillStyle = 'rgba(8,12,12,.66)'; ctx.fillRect(x - hw - 4, y - 19, 2 * hw + 8, L.reduce((v, l) => v + l[1] * 0.6 + 11, 12)); for (const l of L) { say2(l[0], x, y, l[1], l[2]); y += l[1] * 0.6 + 11; } }
    if (S.phase === 'camp' && !cards) { const q = S.camp.doors, a = Crawl.padOf(m, 1), p = pr(a.x, m.camp.cy, 0), s = pr(me.x, me.y, 20); if (!on(pr(a.x, a.y, 0), -60) && q) arrow(s, p[0] - s[0], p[1] - s[1], '#ffd166'); }
    const G = me.state === 'up' && Crawl.guide(S, ME); if (G) { const t = pr(G.x, G.y, 20), s = pr(me.x, me.y, 20); if (!on(t, -50) || G.d > 420) { const t2 = pr(me.x + G.dx * 100, me.y + G.dy * 100, 20); arrow(s, t2[0] - s[0], t2[1] - s[1], S.open ? '#8dffb0' : '#ffd166'); } }
    touch(me);
  }
  // where you can't see far: the tunnel, and the whole place when the lights are out
  let gloomK = 0, gloomR = 0; function gloom(dt) {
    const m = Crawl.map(S), c = CrawlView.g.p, run = S.phase === 'run' && !S.over, t = run && Crawl.inDark(m, c), R = t ? Crawl.K.tunnel + 30 : Crawl.K.dark + 40, want = t || (run && S.leg.twist === 'dark') ? 1 : 0; gloomK += (want - gloomK) * Math.min(1, dt * 4); if (want) gloomR += (R - gloomR) * (gloomR ? Math.min(1, dt * 4) : 1); if (gloomK < 0.02) { gloomR = 0; return; }
    const o = World3D.project(c.x, c.y, 20), a = World3D.project(c.x + gloomR, c.y, 20), r = Math.abs(a[0] - o[0]), q = ctx.createRadialGradient(o[0], o[1], r * 0.5, o[0], o[1], r * 1.35); q.addColorStop(0, 'rgba(4,7,12,0)'); q.addColorStop(0.55, 'rgba(4,7,12,' + 0.55 * gloomK + ')'); q.addColorStop(1, 'rgba(4,7,12,' + 0.94 * gloomK + ')'); ctx.fillStyle = q; ctx.fillRect(0, 0, UI.w, UI.h);
  }
  // a word about the hallway you just walked into
  let hallAt = -1; const halled = new Set(); function hallway() { if (S.phase !== 'run' || S.over) return; const m = Crawl.map(S), c = CrawlView.g.p, i = m.at(c.x, c.y); if (i === hallAt) return; hallAt = i; const h = m.halls.find((o) => o.i === i), D = h && Crawl.HALLS[h.kind]; if (!D || !D.tip || halled.has(i)) return; halled.add(i); note(D.name, D.tip, 2.6, '#9fd6ff'); }
  function arrow([x, y], dx, dy, c) { const l = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), r = 84 + 5 * Math.sin(performance.now() / 160); ctx.save(); ctx.translate(x + dx / l * r, y + dy / l * r); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-10, -13); ctx.lineTo(-4, 0); ctx.lineTo(-10, 13); ctx.closePath(); ctx.fillStyle = c; ctx.strokeStyle = 'rgba(8,12,12,.85)'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fill(); ctx.restore(); }
  function edge([x, y], c, name) { const cx = UI.w / 2, cy = UI.h / 2, dx = x - cx, dy = y - cy, k = Math.min((cx - 46) / Math.abs(dx || 1), (cy - 120) / Math.abs(dy || 1)), X = cx + dx * k, Y = cy + dy * k; ctx.beginPath(); ctx.arc(X, Y, 15 + 2 * Math.sin(performance.now() / 120), 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#0c0f0e'; ctx.stroke(); say2(name, X, Y + 26, 15, c); }
  function socksLeft(me) {      // keyboard or controller: no button to press, but the count has to be seen all the same
    const r = 38, x = UI.w - r - 22, y = UI.h - r - 24; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = me.socks ? 'rgba(43,95,168,.78)' : 'rgba(60,70,85,.6)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#f2efe6'; ctx.stroke(); say2(me.socks + (me.socks === 1 ? ' sock' : ' socks'), x, y - 7, 21, '#fff'); say2(Pad.active ? 'press B' : 'press Q', x, y + 15, 15, '#fff');
  }
  function touch(me) {
    if (!Input.isTouch || Pad.active || me.cards) { Input.sockBtn.r = Input.baseBtn.r = 0; if (!me.cards) socksLeft(me); return; } const r = 44 * UI.s, x = UI.w - r - 22, y = UI.h - r - 30, disc = (b, X, Y, R, c, a, l) => { b.x = X; b.y = Y; b.r = R; ctx.beginPath(); ctx.arc(X, Y, R, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#f2efe6'; ctx.stroke(); say2(a, X, Y - R * 0.17, Math.round(R * 0.5), '#fff'); say2(l, X, Y + R * 0.36, Math.max(13, Math.round(R * 0.38)), '#fff'); };
    disc(Input.sockBtn, x, y, r, me.socks ? 'rgba(43,95,168,.78)' : 'rgba(60,70,85,.6)', 'SOCK', me.socks + ' left'); disc(Input.baseBtn, x - r * 1.9, y + r * 0.3, r * 0.68, 'rgba(12,15,14,.6)', me.reloadT > 0 ? '...' : String(me.ammo), 'reload');
    const j = Input.joy; if (j) { const dx = j.x - j.ox, dy = j.y - j.oy, l = Math.hypot(dx, dy) || 1, R = Input.joyRange(), run = !!Input.joySprint, mm = Math.min(l, R.on * 1.08); ctx.beginPath(); ctx.arc(j.ox, j.oy, R.full, 0, 7); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 3; ctx.stroke(); ctx.beginPath(); ctx.arc(j.ox, j.oy, R.on, 0, 7); ctx.strokeStyle = run ? 'rgba(123,240,160,.9)' : 'rgba(123,240,160,.45)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(j.ox + dx / l * mm, j.oy + dy / l * mm, 24, 0, 7); ctx.fillStyle = run ? 'rgba(123,240,160,.8)' : 'rgba(255,255,255,.6)'; ctx.fill(); }
  }
  function ended() {
    const old = record(), best = Math.max(old, S.leg.n), isNew = S.leg.n > old, q = S.t, got = credit();
    $('end').firstElementChild.innerHTML = '<h1>Made it to ' + nth(S.leg.n) + ' period</h1><p>' + (isNew ? 'Your best run yet.' : 'Your best: ' + nth(best) + ' period.') + ' ' + S.cp + (S.cp === 1 ? ' checkpoint' : ' checkpoints') + ' in ' + Math.floor(q / 60) + ':' + String(Math.floor(q % 60)).padStart(2, '0') + '. Everyone got a tardy slip.</p><table><tr><th>Squad</th><th>Zombies out</th><th>Brought back</th><th>Tagged</th></tr>' + S.seats.map((s, i) => '<tr><td><i style="--c:' + CrawlView.COLORS[i] + '"></i>' + esc(s.name) + '</td><td>' + s.outs + '</td><td>' + s.saves + '</td><td>' + s.tags + '</td></tr>').join('') + '</table>' + Player.line(got) + '<button class="cta" id="again">Go again</button><button class="cta ghost" id="other">Change classes</button>';
    $('end').hidden = false; $('again').onclick = () => start(); $('other').onclick = () => { if (net) net.lobby(); show('squad'); }; if (role === 'guest') { $('again').disabled = true; $('again').textContent = 'Waiting for ' + hostName(); $('other').textContent = 'Leave the squad'; $('other').onclick = () => show('menu'); }
  }

  // ---- a controller on the menus: stick or d-pad moves, the lowest button presses ----
  let was = 0; setInterval(() => {
    if (Player.isOpen) { was = 1; return; }
    const boxes = [$('end'), $('pausebox'), $('joinbox'), $('waiting'), $('bench'), $('menu'), $('squad')].filter((b) => !b.hidden), root = boxes[0] || (S && S.seats[ME].cards ? $('cards') : null); let now = 0; if (!navigator.getGamepads || !root) { was = 1; return; }
    for (const p of navigator.getGamepads()) { if (!p) continue; const b = (i) => p.buttons[i] && p.buttons[i].pressed, x = p.axes[0] || 0, y = p.axes[1] || 0; now = now || (b(0) ? 1 : b(12) || b(14) || y < -0.6 || x < -0.6 ? 2 : b(13) || b(15) || y > 0.6 || x > 0.6 ? 3 : 0); }
    if (now && !was) { const l = [...root.querySelectorAll('button:not([disabled]), a[href]')], i = l.indexOf(document.activeElement); if (now === 1) { if (i >= 0) l[i].click(); else if (l[0]) l[0].focus({ focusVisible: true }); } else if (l.length) l[i < 0 ? 0 : (i + (now === 2 ? -1 : 1) + l.length) % l.length].focus({ focusVisible: true }); } was = now;
  }, 50);

  // ---- every frame ----
  let lastErr = ''; function frame(now) { requestAnimationFrame(frame); try { tick(now); } catch (e) { Input.endFrame(); if (lastErr !== String(e)) { lastErr = String(e); console.error(e); } } }
  function tick(now) {
    const raw = Math.max(0, (now - last) / 1000), dt = Math.min(raw, 0.1); last = now; if (raw > 0 && raw < 1) { UI.fms = (UI.fms || 1 / 60) * 0.95 + raw * 0.05; UI.fps = 1 / UI.fms; } Music.tick(); if (net && net.replaced) { S = null; attach('guest', net.link); } if (net) { net.frame(role === 'host' ? S : now, now); if (role === 'guest' && net.state === 'run' && net.S) { if (!S) ring(); else if (S !== net.S) { CrawlView.reset(); html = {}; $('end').hidden = true; endT = 0; } S = net.S; ME = net.seat; } } if (!S) { Input.endFrame(); return; } if (net) line(dt);
    beginFrame(ctx, canvas); ctx.clearRect(0, 0, UI.w, UI.h); if (UI.w < UI.h) UI.z *= 0.88; UI.dt = Math.min(dt, 0.05); const play = !paused && !S.over && !menuOpen; Input.captureMove = play; if (!play) { Input.joy = null; Input.fireId = null; }
    Pad.tick(dt, { playing: play, place: play ? 'crawl' : 'crawl:p', act: (id) => { if (id === 'pause') pause(!(paused || menuOpen)); } }); for (const k of Input.pressed) { if (k === 'escape' || k === 'p') pause(!(paused || menuOpen)); else if (k === 'm') Music.toggle(); else if (S.seats[ME].cards && '123'.includes(k)) picked = S.seats[ME].cards[+k - 1] || null; }
    if (role === 'guest') {      // the host runs the rules: this phone sends what you press and shows what comes back
      acc += Math.abs(dt - Crawl.DT) < 0.004 ? Crawl.DT : dt; let n = 0; while (acc >= Crawl.DT - 1e-6 && n < 6) { acc -= Crawl.DT; n++; net.press(!play ? Crawl.IDLE : auto ? Crawl.bot(S, ME) : person()); if (play) Input.pressed.length = 0; } if (n === 6) acc = 0;
    } else if (!paused && !S.over) {      // the rules always move in steps of 1/60 second. A frame that lasts about one step is one step, so walking stays smooth
      acc += Math.abs(dt - Crawl.DT) < 0.004 ? Crawl.DT : dt; let n = 0; while (acc >= Crawl.DT - 1e-6 && n < 6 && !S.over) { acc -= Crawl.DT; n++; Crawl.step(S, inputs(!play)); Input.pressed.length = 0; } if (n === 6) acc = 0;      // one press, one action
    }
    happened(); const g = CrawlView.sync(S, ME, paused ? 0 : UI.dt); if (World3D.can(g)) World3D.draw(ctx, g); gloom(dt); hallway(); over(); hud();
    noteT -= dt; $('note').style.opacity = noteT > 0 && !S.seats[ME].cards ? 1 : 0; if (!paused) dipT -= dt; const C = S.camp; $('dip').style.opacity = S.over ? 0 : Math.max(0, Math.min(1, Math.max(dipT / 0.6, C && C.at ? (C.hold - 0.6) / 0.45 : 0)));
    if (since.seed !== S.seed) since = { seed: S.seed, cp: S.cp };
    if (S.over) { endT += dt; if (endT > 1.4 && $('end').hidden) ended(); } Input.endFrame();
  }
  window.CrawlApp = { start, set auto(v) { auto = v; }, get S() { return S; }, set S(v) { S = v; }, get net() { return net; }, get role() { return role; }, get code() { return code; }, show, pause };
  Meta.use(Store.getName()); Bench.start();
  Player.start({ on: () => best(), at: () => (!$('bench').hidden || !$('joinbox').hidden || !$('waiting').hidden ? '' : !$('menu').hidden ? 'crawl' : !$('squad').hidden && $('squad').scrollTop < 8 ? 'crawl' : ''), live: () => !!S && !S.over && !paused });
  show('menu'); requestAnimationFrame(frame);
})();

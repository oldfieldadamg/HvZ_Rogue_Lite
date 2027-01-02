'use strict';
{
const $ = (q) => document.querySelector(q), app = $('#app'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
// One entry per tap: [slide, camera, line, seconds before the camera moves on to the slide]
const DECK = {
  humans: { who: 'Head mod', face: 'engineer', place: ['Lecture hall 101', 'Saturday, 9:40 AM. Mission 1'], steps: [
    ['nosignal', 'faces', 'Give me one second. It worked this morning.'],
    ['welcome', 'hero', 'Good morning. Thank you all for not being eaten.'],
    ['why', 'slide', 'The university would like me to say that the dining hall passed its inspection.'],
    ['why', 'desk', 'It did not say which inspection.'],
    ['dean', 'slide', 'The Dean can not be here. He sent a photo. He says he feels great.'],
    ['dean', 'desk', 'He does look a bit green. Bad printer, probably. Moving on!'],
    ['goal', 'slide', 'The vending machines are empty. But fifteen crates of snacks turned up around the library overnight. Nobody knows who left them. How lucky is that?'],
    ['rules', 'slide', 'If a zombie hand touches you, you are tagged, and you switch sides for the weekend. No hard feelings. Some biting.'],
    ['rules2', 'slide', 'Base is safe. The stairs are not. Greg can tell you about the stairs.'],
    ['boom', 'slide', 'Last thing. People keep hearing a boom behind the trees. Facilities says it is construction.'],
    ['boom', 'desk', 'Facilities has been a zombie since Friday.'],
    ['boom2', 'slide', 'So. If one of them has a long pole and shouts BOOM, that is a Boomer. When and where? I am not allowed to tell you. It is on my shirt.'],
    ['count', 'slide', 'Here is where we stand. I was told the chart would help.'],
    ['ask', 'faces', 'Any questions?'],
    ['ask', 'back', 'No? Great. The doors are that way. So are the zombies.']],
    hands: { nosignal: 'Yes, it is plugged in. Who said that?', welcome: 'Hand down, please. We have not started.', why: 'Yes. Kevin had seconds. That is all we know.', dean: 'No, I will not zoom in on his neck.', goal: 'It is five minutes. It is on the slide.', rules: 'No, Greg. You can not wear the backpack on your face.', rules2: 'It counts as running if you are screaming.', boom: 'It is a very long noodle for construction, yes.', boom2: 'No, you can not run round it too.', count: 'Kevin is his own category.', ask: 'I just answered that one.' } },
  zombies: { who: 'The Dean', face: 'dean', place: ['Banquet room B', 'Behind the kitchen. Horde meeting'], steps: [
    ['zwelcome', 'faces', 'Settle down. Whoever is eating the chair, stop eating the chair.'],
    ['zwelcome', 'hero', 'Welcome to our newest member. You were a human ten minutes ago. We forgive you.'],
    ['zwelcome', 'desk', 'Yes, it is me. The Dean. You look surprised. There was a whole slide about it.'],
    ['zwhy', 'slide', 'The humans think somebody lost fifteen crates of snacks. Nobody loses fifteen crates of snacks.'],
    ['zplan', 'slide', 'Group A follows them. Group B waits by the crates. Everybody else is the crowd. Be a good crowd.'],
    ['zrules', 'slide', 'Hands only. One dart and you are out. Then you come back on the tens. If the humans cry about it, the mods change the tens.'],
    ['zmove', 'slide', 'New this year: everybody gets one trick. No, Kevin. Falling over is not a trick.'],
    ['zboom', 'slide', 'This is Bub. When Bub goes boom, run to Bub, and you are back in at once. The humans call it unfair. We call it Bub.'],
    ['zcount', 'slide', 'Every human you tag comes to the next meeting. Please bring a chair.'],
    ['zcount', 'back', 'Class dismissed. Somebody wake up the soup.']],
    hands: { zwelcome: 'Is that your own hand?', zwhy: 'No, you may not have a crate. The crates are for guests.', zplan: 'Groaning is not a question.', zrules: 'Licking counts as chewing.', zmove: 'The noodle is for zombies who tidy up after themselves.', zboom: 'Bub does not take questions.', zcount: 'There is no extra credit.' } },
};
// Mission 2: the escort. Same rooms, other slides.
const DECK2 = {
  humans: { who: 'Head mod', face: 'engineer', place: ['Lecture hall 101', 'Saturday, 1:40 PM. Mission 2'], steps: [
    ['m2update', 'faces', 'It is updating. It has been updating since lunch.'],
    ['m2welcome', 'hero', 'Welcome back! There were more of you this morning. Let us not dwell on that.'],
    ['m2soup', 'slide', 'Good news about the snacks: they were soup. Bad news about the soup: it looked at me.'],
    ['m2goal', 'slide', 'Our soup professor wants to study it, in the lab, on the other side of campus. The professor can not walk. Greg was helping on the stairs.'],
    ['m2goal', 'desk', 'So we borrowed a cart. Please ignore the star on the map. It is only a very nice view.'],
    ['m2cart', 'slide', 'Stand in the ring and it rolls. Walk off and it stops. If a zombie stands in the ring, it stops too, and the professor gets chatty.'],
    ['m2lost', 'slide', 'Facilities asks who took all the trash can lids. Facilities is a zombie, so that is odd.'],
    ['m2roll', 'slide', 'Attendance. One squad is running late. They asked for my hat size. So thoughtful.'],
    ['count', 'slide', 'Here is the chart again. Kevin asked to stay on the chart.'],
    ['m2ask', 'faces', 'No questions? The pot has a question. Do not answer the pot.'],
    ['m2ask', 'back', 'Five minutes to the lab. Lid on. Off you go.']],
    hands: { m2update: 'No, you may not press the button.', m2welcome: 'They are fine. They just have new hobbies.', m2soup: 'No, you can not taste it. Kevin tasted it.', m2goal: 'The professor teaches Soup 101. It is a hard class.', m2cart: 'No, you may not ride along. It has a weight limit and a professor.', m2lost: 'If you see a lid with legs, walk around it.', m2roll: 'Yes, all five of them. Yes, with orange bandanas. Why?', count: 'The chart is a pie. Please stop asking for a slice.', m2ask: 'That was the pot.' } },
  zombies: { who: 'The Dean', face: 'dean', place: ['Banquet room B', 'Behind the kitchen. Emergency meeting'], steps: [
    ['z2welcome', 'faces', 'Sit down, everyone. Not on Doris.'],
    ['z2why', 'slide', 'They are taking our soup to a lab. If they make a cure, we all have math at eight in the morning.'],
    ['z2plan', 'slide', 'The plan is to stand there. You are all very good at that. Stand in the ring and the cart can not move.'],
    ['z2lids', 'slide', 'New equipment! Doris found some lids. Nobody ask where. Everybody is asking where.'],
    ['z2guests', 'slide', 'And please welcome our guests. They volunteered! Humans do that sometimes.'],
    ['zrules', 'slide', 'Same house rules. One dart and you are out, back on the tens. Yes, Kevin, still.'],
    ['zmove', 'slide', 'You keep your trick from this morning. Or swap it. We are a very modern horde.'],
    ['zcount', 'slide', 'That is how many are left. Save me a crunchy one.'],
    ['zcount', 'back', 'Go and stand somewhere. Make me proud.']],
    hands: { z2welcome: 'Soup is a friend. You do not eat friends. Except lunch.', z2why: 'No, zombies can not take math. I checked.', z2plan: 'Leaning also counts as standing.', z2lids: 'The handle goes on your side, Marge.', z2guests: 'They are leaving after dinner. Everybody leaves after dinner.', zrules: 'You can not put a lid on somebody\'s head. I checked the rules.', zmove: 'No noodles until you put the lids back.', zcount: 'You may bring a friend to dinner. That is the whole idea.' } },
};
const READY = {
  humans: { t: 'Get the snacks', facts: [['15', 'crates to carry back to base'], ['5', 'minutes (not 6)'], ['15', 'zombies who heard the same plan']], sq: 'You are with the Noodle Wranglers', heads: [['survivor', 'You'], ['ninja', 'Tess'], ['sniper', 'Moss'], ['engineer', 'Dee'], ['ofd', 'Ollie']], go: 'Deploy' },
  zombies: { t: 'Guard the snacks', facts: [['15', 'crates to keep away from them'], ['5', 'minutes to hold out'], ['25', 'humans, slightly crunchy']], sq: 'You are in group A, the followers', heads: [['basic0', 'You'], ['fast', 'Kevin'], ['boomer', 'Bub'], ['dean', 'The Dean'], ['basic2', 'Marge']], go: 'Shamble out' },
};
const READY2 = {
  humans: { t: 'Push the professor', facts: [['1', 'cart, 1 professor, 1 pot. Keep the lid on'], ['5', 'minutes to reach the lab'], ['18', 'zombies, and one squad is running late']], sq: 'You are with Club Z13', heads: READY.humans.heads, go: 'Deploy' },
  zombies: { t: 'Stop the soup', facts: [['100%', 'of the way still to go'], ['5', 'minutes to hold the cart up'], ['19', 'humans, lightly salted']], sq: 'You are on cart duty', heads: [['basic0', 'You'], ['fast', 'Kevin'], ['shield', 'Doris'], ['dean', 'The Dean'], ['basic2', 'Marge']], go: 'Shamble out' },
};
let free = false;      // the Test menu may pick any mission
let list = 'week', from = 'humans'; const isTest = (n) => n > 5, TESTS = (n) => Twists.ORDER[n - 6];      // the second list: test missions 6 to 10. Any order, either side, as often as you like, nothing counts
let mission = 1; const deck = () => (mission === 1 ? DECK : mission === 2 ? DECK2 : DECKS.deck[mission]);      // missions 0, 3, 4 and 5: decks.js
// The mission itself, when this runs on top of the game (start.js of the campus build): { ready3d(), roll(), facts(side), play(side, level), hold() }
const GAME = window.CampaignGame || null; let level = 'medium', trick = 'lunge';
let side = 'humans', step = 0, hall = null, scripts = null, raf = 0, last = 0, asked = 0, timers = [];
let tt = 0; const toast = (s) => { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2800); };
const later = (f, ms) => timers.push(setTimeout(f, ms)), clear = () => { timers.forEach(clearTimeout); timers = []; };
const script = (u) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + u)); document.head.append(s); });
const picture = (u) => new Promise((r) => { const m = new Image(); m.onload = m.onerror = () => r(m); m.src = u; });
// files once, a room per side: only the hall you are sitting in exists
function loadHall(who) {
  scripts = scripts || (async () => {
    await script('campaign/slides.js'); await script('campaign/slides2.js'); await script('campaign/slides3.js');
    await Promise.all(['700 20px "Comic Neue"', '400 20px "Comic Neue"', '400 20px Anton', '700 20px "Barlow Condensed"'].map((f) => document.fonts.load(f).catch(() => 0)));
    await Promise.all(Object.entries({ kevin: 'basic0', prof: 'prof', shield: 'shield', greg: 'ally2', dean: 'dean', boomer: 'boomer', blur: 'blur' }).map(async ([k, f]) => { Deck.pics[k] = await picture('assets/campaign/pt-' + f + '.jpg'); }));
    if (GAME) await GAME.ready3d();
    if (typeof THREE === 'undefined') await script('lib/three.min.js'); if (typeof MODELS3D === 'undefined') await script('world3d-models.js'); await script('campaign/cast.js'); await script('campaign/hall.js');
  })();
  if (hall && hall.who === who) return hall;
  const old = hall, p = (async () => {
    await closing; if (old) await old; await scripts.catch(() => 0); if (hall !== p) return false;
    try { await scripts; Hall.stop(); const c = $('#hall'), n = c.cloneNode(); c.replaceWith(n); n.hidden = false; $('#flat').hidden = true; await new Promise((r) => setTimeout(r, 30)); await Hall.start(n, who); return true; }
    catch (e) { console.warn('No 3D here, flat slides instead:', e.message); $('#hall').hidden = true; $('#flat').hidden = false; return false; }
  })();
  p.who = who; hall = p; return p;
}
let closing = Promise.resolve();
function leaveHall() { const h = hall; hall = null; if (h) closing = closing.then(() => h).then(() => { if (typeof Hall !== 'undefined') Hall.stop(); }); }
function screen(n) {
  clear(); $('#toast').classList.remove('on'); cancelAnimationFrame(raf); raf = 0; $('#mockm').hidden = true; $('#mockb').setAttribute('aria-expanded', 'false');
  document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== n; }); app.dataset.screen = n; app.dataset.side = side; if (n === 'deploy' || n === 'over' || n === 'armory') leaveHall(); if (n !== 'armory' && window.Armory) Armory.close();
}
async function go(n) {
  if (n === 'brief' && GAME && !can(mission) && !free) return go('campus');      // one go each, in order
  if (n === 'brief' && GAME && (isTest(mission) ? from : Weekend.side(mission)) === 'zombies') n = 'zbrief';      // tagged earlier this weekend: straight to the other hall
  app.hidden = false; if (GAME) { GAME.hold(); GAME.pick(mission); if (n === 'campus') { GAME.leave(); week(); GAME.late(); } } if (n === 'brief' && GAME) GAME.roll(level);
  if (n === 'z13' || n === 'splash') { location.href = 'index.html'; return; }
  if (n === 'brief' || n === 'zbrief') { side = n === 'brief' ? 'humans' : 'zombies'; return brief(); }
  if (n === 'tagged') side = 'zombies'; else if (n !== 'deploy') side = 'humans';
  const was = app.dataset.screen; screen(n); if (n === 'armory') return Armory.open(was); if (n === 'deploy') ready(); if (n === 'campus') loadHall('humans'); if (n === 'tagged') { $('#until').textContent = isTest(mission) ? 'You are with the horde until this test is over.' : UNTIL[mission] || UNTIL[1]; loadHall('zombies'); }
}
const UNTIL = ['You are with the horde until breakfast.', 'You are with the horde until Sunday.', 'You are with the horde until Sunday.', 'You are with the horde until Sunday.', 'You are with the horde until the end. It is not long.', 'You are with the horde for the big finish.'];
const TRICK = { lunge: 'A short leap at whoever you face. Miss, and you stumble.', sprint: 'Two seconds of real running. Then you wheeze.' };
const can = (n) => !GAME || isTest(n) || n === Weekend.next();
function choose(n) {      // which mission: the list on the campus screen, and the pins on the map
  mission = n; app.dataset.mission = n; document.querySelectorAll('.week button').forEach((b) => { const on = +b.dataset.mission === n; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
}
// stars on the mission list, and what you carry
function week() {
  const T = list === 'tests' && !!GAME; $('#week').hidden = T; $('#tests').hidden = !T; document.querySelectorAll('#lists button').forEach((b) => { const on = (b.dataset.list === 'tests') === T; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  document.querySelectorAll('#sides button').forEach((b) => { const on = b.dataset.side === from; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  if (T) {
    document.querySelectorAll('#tests .week button').forEach((b) => { const e = Twists.entry(TESTS(+b.dataset.mission)), s = b.querySelector('span'); s.textContent = e ? '\u2605'.repeat(e.stars) + '\u2606'.repeat(3 - e.stars) : 'Play'; s.setAttribute('aria-label', e ? e.stars + ' of 3 stars' : 'Play'); });
    if (!isTest(mission)) choose(6); GAME.pick(mission); $('#start').hidden = $('#level').hidden = false; $('#dnote').textContent = $('#level .on').dataset.d; $('#fresh').classList.remove('big'); $('#fresh').hidden = !Twists.any(); $('#fresh').textContent = 'Forget the test results'; delete $('#fresh').dataset.sure; return;
  }
  document.querySelectorAll('#week button').forEach((b) => { const e = Weekend.entry(+b.dataset.mission), s = b.querySelector('span'); const n = +b.dataset.mission, ok = can(n); s.textContent = e ? (n ? '\u2605'.repeat(e.stars) + '\u2606'.repeat(3 - e.stars) : 'Done') : ok ? 'Play' : 'Later'; s.setAttribute('aria-label', e ? (n ? e.stars + ' of 3 stars' : 'Done') : ok ? 'Play' : 'Later'); b.classList.toggle('off', !ok); b.setAttribute('aria-disabled', String(!ok)); });
  const over = Weekend.complete(); if (!over) { choose(Weekend.next()); if (GAME) GAME.pick(mission); } $('#start').hidden = over; $('#level').hidden = over; $('#dnote').textContent = over ? 'The weekend is over: ' + Weekend.total() + ' of ' + Weekend.most + ' stars.' : $('#level .on').dataset.d; $('#fresh').classList.toggle('big', over);
  $('#fresh').hidden = !Weekend.any(); $('#fresh').textContent = 'Start a new weekend'; delete $('#fresh').dataset.sure;
}
function moves() { document.querySelectorAll('#moves button').forEach((x) => { const on = x.dataset.m === trick; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }); $('#mnote').textContent = TRICK[trick]; }
function ready() {
  const own = GAME ? Weekend.gear(mission) : {}, mine = GAME && Weekend.side(mission) === side ? Weekend.list(own) : [], aim = GAME ? Weekend.goals(side, level) : [];
  $('#aims').innerHTML = (aim.length ? '<b>Stars</b> ' + aim.join(' &middot; ') : '') + (mine.length ? '<br><b>Cards</b> ' + mine.join(' &middot; ') : '') + (GAME && isTest(mission) && Twists.note(TESTS(mission)) ? '<br><b>From before</b> ' + Twists.note(TESTS(mission)) : ''); $('#aims').hidden = !$('#aims').innerHTML;
  $('#trick').hidden = side === 'humans'; $('#load').hidden = !GAME || side !== 'humans'; if (window.Armory) Armory.tell(); moves(); if (own.both && mine.length) { $('#moves').hidden = true; $('#mnote').textContent = 'You have both: the button lunges, sprinting sprints.'; } else $('#moves').hidden = false;
  const r = Object.assign({}, (mission === 1 ? READY : mission === 2 ? READY2 : DECKS.ready[mission])[side], GAME ? GAME.facts(side, level) : null); $('#dt').textContent = r.t; $('#sq').textContent = r.sq; $('#go').textContent = r.go;
  $('#facts').innerHTML = r.facts.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join(''); $('#basepin').textContent = side === 'humans' ? 'Base' : 'Humans';
  $('#heads').innerHTML = r.heads.map(([a, b], i) => `<figure class="${i ? '' : 'me'}"><img src="assets/campaign/pt-${a}.jpg" alt=""><figcaption>${b}</figcaption></figure>`).join('');
}
async function brief() {
  screen('brief'); const d = deck()[side]; step = 0; $('#brief').classList.remove('wide'); $('#loading').classList.remove('off'); $('#cap').hidden = true;
  $('#pips').innerHTML = d.steps.map(() => '<i></i>').join(''); $('#who').textContent = d.who; $('#face').src = `assets/campaign/pt-${d.face}.jpg`; $('#place b').textContent = d.place[0]; $('#place span').textContent = d.place[1]; $('#place').classList.remove('off');
  const was = side, ok = await loadHall(side); if (app.dataset.screen !== 'brief' || was !== side) return;
  if (typeof Deck !== 'undefined') Deck.info.m = mission; if (GAME) GAME.dress(Deck, side, level); if (ok) { last = 0; const tick = (t) => { raf = requestAnimationFrame(tick); Hall.frame(Math.min(0.05, last ? (t - last) / 1000 : 0.016)); last = t; }; cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
  $('#cap').hidden = false; play(0, true); $('#loading').classList.add('off'); $('#brief').classList.add('wide'); later(() => $('#place').classList.add('off'), 5200);
}
function say(text) { if (in3d()) Hall.say(text); const p = $('#say'); if (calm) { p.textContent = text; return; } p.innerHTML = ''; text.split(' ').forEach((w, i) => { const s = document.createElement('span'); s.textContent = w + ' '; s.style.animationDelay = i * 70 + 'ms'; p.append(s); }); }
const in3d = () => typeof Hall !== 'undefined' && !!Hall.R && $('#flat').hidden;
function slide(id) { if (in3d()) Hall.slide(id); else { Deck.draw(id); $('#flat').getContext('2d').drawImage(Deck.cv, 0, 0); } }
function shot(n, cut) { if (in3d()) Hall.shot(n, cut); }
function play(i, cut) {
  step = i; const d = deck()[side], [id, cam, line] = d.steps[i]; slide(id); shot(cam, cut || calm || i === 1); say(line); asked = 0; if (i) $('#place').classList.add('off');
  $('#pips').querySelectorAll('i').forEach((p, k) => p.classList.toggle('on', k <= i)); $('#next').textContent = i === d.steps.length - 1 ? 'Move out' : 'Next';
}
function next() { if (!$('#loading').classList.contains('off')) return; if (step < deck()[side].steps.length - 1) play(step + 1); else go('deploy'); }
function hand() { const id = deck()[side].steps[step][0]; if (!$('#loading').classList.contains('off')) return; say(asked++ ? 'Please put your hand down.' : deck()[side].hands[id]); shot('desk'); if (in3d()) Hall.react('you'); }
document.addEventListener('click', (e) => {
  if (!e.target.closest('#app')) return; const b = e.target.closest('button'), scr = app.dataset.screen;
  if (b) {
    if (b.dataset.toast) return toast(b.dataset.toast); if (b.id === 'start' && typeof Player !== 'undefined' && Player.ask(() => go('brief'))) return; if (b.dataset.go) return go(b.dataset.go);
    if (b.id === 'next') return next(); if (b.id === 'hand') return hand(); if (b.id === 'skip') return go('deploy'); if (b.id === 'go') { app.hidden = true; return GAME.play(side, level, trick); }
    if (b.id === 'mockb') { const m = $('#mockm'); m.hidden = !m.hidden; b.setAttribute('aria-expanded', String(!m.hidden)); return; }
    if (b.dataset.list) { list = b.dataset.list; if (list === 'week' && isTest(mission)) choose(Weekend.complete() ? 5 : Weekend.next()); week(); GAME.pick(mission); return; } if (b.dataset.side) { from = b.dataset.side; week(); return; }
    if (b.id === 'fresh' && list === 'tests') { Twists.reset(); week(); return toast('Forgotten. The test missions have never heard of you.'); }
    if (b.id === 'fresh') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sure? Stars and cards will be gone. Tap again'; return; } Weekend.reset(); week(); $('.panel').scrollTop = 0; return toast('A new weekend. Everybody is human again.'); }
    if (b.dataset.mission) { const n = +b.dataset.mission; return can(n) ? choose(n) : toast(Weekend.entry(n) ? 'You played this one. Every mission is one go per weekend.' : Weekend.complete() ? 'The weekend is over. Start a new one.' : 'That one comes later this weekend.'); }
    if (b.dataset.m) { trick = b.dataset.m; moves(); return; }
    if (b.dataset.d) { document.querySelectorAll('#level button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); $('#dnote').textContent = b.dataset.d; level = b.dataset.l; }
    return;
  }
  $('#mockm').hidden = true; if (scr === 'brief') next();
});
document.addEventListener('keydown', (e) => { if (app.hidden) return; if (app.dataset.screen === 'brief' && (e.key === 'ArrowRight' || (e.key === ' ' && e.target === document.body))) { e.preventDefault(); next(); } else if (e.key === 'Escape') go(app.dataset.screen === 'brief' ? 'deploy' : 'splash'); });
choose(0);
window.Campaign = { go, choose(n, any) { free = !!any; list = isTest(n) ? 'tests' : 'week'; choose(n); if (GAME) GAME.pick(n); }, get mission() { return mission; }, get level() { return level; } };
go('campus');
}

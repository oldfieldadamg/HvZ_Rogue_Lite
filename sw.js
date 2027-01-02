'use strict';
// Offline support: the whole game is cached on the phone, so it still loads at the field with no signal.
// V22: every version is downloaded whole, checked, and only then used, so a phone never runs a mix of old and new files.
// The game itself always comes from that copy; the browser looks for a new sw.js each time the game is opened, and main.js
// reloads the title screen when a new version is ready. The shared leaderboard (Firebase, another site) is not touched here:
// storage.js keeps unsent scores in an outbox and sends them later.
const VERSION = 'V32';             // must be CONFIG.version: a half-published update is refused and tried again next time
const CACHE = 'hvz-z13-v32';
const FILES = ['./', 'index.html', 'manifest.json', 'config.js', 'theme.js', 'storage.js', 'meta.js', 'settings.js', 'audio.js', 'pad.js', 'input.js',
  'game.js', 'ai.js', 'stages.js', 'vs.js', 'bosses.js', 'scenarios.js', 'run.js', 'cutscene.js', 'zdtm.js', 'weather.js', 'rundraw.js', 'sprites.js', 'blasters.js', 'themedraw.js', 'weatherdraw.js', 'vsdraw.js', 'bossdraw.js',
  'stagedraw.js', 'render.js', 'menus.js', 'changelog.js', 'qr.js', 'dev.js', 'resume.js', 'pin.js', 'player.js', 'options.js', 'main.js', 'assets/z13-logo.jpg', 'assets/props.webp', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-maskable-512.png', 'manifest-dev.json', 'manifest-event.json',
  // the campaign (its own page, V29 and later) with the armory and the firing range (V31)
  'armory/data.js', 'armory/guns.js', 'armory/profile.js', 'armory/campaign.js', 'armory/page.js', 'armory/room.js', 'armory/range.js', 'armory/range-room.js', 'armory/sounds.js',
  'crawl.html', 'crawl/gear.js', 'crawl/rules.js', 'crawl/bench.js', 'crawl/direct.js', 'crawl/net.js', 'crawl/view.js', 'crawl/app.js', 'crawl/art.jpg',
  'campaign.html', 'campaign/app.js', 'campaign/campus-data.js', 'campaign/campus.js', 'campaign/cast.js', 'campaign/decks.js', 'campaign/decks3.js', 'campaign/deer.js', 'campaign/escort.js', 'campaign/final.js', 'campaign/float.js', 'campaign/hall.js', 'campaign/jobs.js', 'campaign/kevin.js', 'campaign/mod.js', 'campaign/names.js', 'campaign/night.js', 'campaign/power.js', 'campaign/radio.js', 'campaign/raid.js', 'campaign/rescue.js', 'campaign/seat.js', 'campaign/slides.js', 'campaign/slides2.js', 'campaign/slides3.js', 'campaign/stars.js', 'campaign/start.js', 'campaign/twists.js', 'assets/campaign/art-campus.jpg', 'assets/campaign/art-hall.jpg', 'assets/campaign/art-z13.jpg', 'assets/campaign/pt-ally2.jpg', 'assets/campaign/pt-basic0.jpg', 'assets/campaign/pt-basic2.jpg', 'assets/campaign/pt-blur.jpg', 'assets/campaign/pt-boomer.jpg', 'assets/campaign/pt-dean.jpg', 'assets/campaign/pt-engineer.jpg', 'assets/campaign/pt-fast.jpg', 'assets/campaign/pt-ninja.jpg', 'assets/campaign/pt-ofd.jpg', 'assets/campaign/pt-prof.jpg', 'assets/campaign/pt-shield.jpg', 'assets/campaign/pt-sniper.jpg', 'assets/campaign/pt-survivor.jpg'];
// The 3D view: only for people who switch 3D on (main.js sends '3d' / '2d'). KEEP remembers that choice between versions.
const KEEP = 'hvz-z13-keep3d';
const FILES3D = ['lib/three.min.js', 'lib/three-armory.min.js', 'world3d-guns.js', 'world3d-mood.js', 'world3d-props.js', 'world3d-env.js', 'world3d-models.js', 'world3d-fx.js', 'world3d.js', 'manifest-3d.json'];

const fresh = (f) => new Request(f, { cache: 'reload' });
const isOurs = async (res) => !!res && res.ok && (await res.clone().text()).includes("version: '" + VERSION + "'");
async function add3d(cache) {
  if (!(await isOurs(await fetch(fresh('config.js'))))) return;      // the site has moved on: the next version brings its own
  await Promise.allSettled(FILES3D.map(async (f) => { if (!(await cache.match(f))) await cache.add(f); }));
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      await cache.addAll(FILES.map(fresh));
      if (!(await isOurs(await cache.match('config.js')))) throw new Error('not all of ' + VERSION + ' is online yet');
    } catch (err) { await caches.delete(CACHE); throw err; }          // keep playing the old version
    if (await caches.has(KEEP)) await add3d(cache).catch(() => { /* 3D comes later, the game is complete */ });
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== KEEP && k !== 'hvz-z13-music').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (e.data === '3d') e.waitUntil((async () => { await caches.open(KEEP); await add3d(await caches.open(CACHE)); })().catch(() => { /* no signal: next time */ }));
  if (e.data === '2d') e.waitUntil((async () => { await caches.delete(KEEP); const c = await caches.open(CACHE); await Promise.all(FILES3D.map((f) => c.delete(f))); })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // leaderboard etc. go straight to the network
  e.respondWith((async () => (await (await caches.open(CACHE)).match(req, { ignoreSearch: true })) || fetch(req))());
});

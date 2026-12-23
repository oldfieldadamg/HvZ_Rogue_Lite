'use strict';
// Offline support: the whole game is cached on the phone, so it still loads at the field with no signal.
// Network first (so a new version shows up as soon as there is signal), falling back to the cached copy
// when the network is down or too slow. The shared leaderboard (Firebase, another site) is not touched here:
// storage.js keeps unsent scores in an outbox and sends them later.
const CACHE = 'hvz-z13-v21';
const FILES = ['./', 'index.html', 'manifest.json', 'config.js', 'theme.js', 'storage.js', 'meta.js', 'settings.js', 'audio.js', 'input.js',
  'game.js', 'ai.js', 'stages.js', 'vs.js', 'bosses.js', 'scenarios.js', 'run.js', 'cutscene.js', 'zdtm.js', 'weather.js', 'rundraw.js', 'sprites.js', 'blasters.js', 'themedraw.js', 'weatherdraw.js', 'vsdraw.js', 'bossdraw.js',
  'stagedraw.js', 'render.js', 'menus.js', 'changelog.js', 'qr.js', 'dev.js', 'options.js', 'main.js', 'assets/z13-logo.jpg', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-maskable-512.png', 'manifest-dev.json', 'manifest-event.json'];
// V18: the 3D view (?3d). Fetched after the game itself, and a failure here never blocks the 2D game.
const FILES3D = ['lib/three.min.js', 'world3d-guns.js', 'world3d-env.js', 'world3d-models.js', 'world3d.js', 'manifest-3d.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES).then(() => Promise.allSettled(FILES3D.map((f) => c.add(f))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // leaderboard etc. go straight to the network
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; });
    const timeout = new Promise((resolve) => setTimeout(resolve, 2500));
    try {
      const res = await Promise.race([net, timeout]);
      if (res) return res;
    } catch (err) { /* offline */ }
    const hit = await cache.match(req, { ignoreSearch: true });
    return hit || net;
  })());
});

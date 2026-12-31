/* Stats Stats — cache hors ligne et mise à jour choisie par l’utilisateur. */
const CACHE = 'stats-stats-v2.6.4-connexions';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './studio-192.png',
  './studio-512.png',
  './studio-android.png',
  './studio-touch.png',
  './masculine.png','./feminine.png'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const legacyInstall = (await caches.keys()).includes('stats-stats-v1');
    // L’application doit être disponible hors ligne avant l’activation.
    await cache.add(new Request('./index.html', {cache: 'reload'}));
    await Promise.all(['./masculine.png','./feminine.png'].map(u=>cache.add(new Request(u,{cache:'reload'}))));
    await Promise.all(ASSETS.filter(u => u !== './index.html' && !['./masculine.png','./feminine.png'].includes(u)).map(u =>
      cache.add(new Request(u, {cache: 'reload'})).catch(() => {})));
    // Une mise à jour attend que la saisie en cours soit terminée.
    // L’ancienne app n’a pas de bouton : activer ce premier passage sans recharger sa page.
    if (legacyInstall) await self.skipWaiting();
  })());
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') e.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('stats-stats-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  // L'icône installée dépend du manifeste que Chrome relit périodiquement.
  if (new URL(e.request.url).pathname === new URL('./manifest.webmanifest', self.location.href).pathname) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(e.request, {cache:'no-store'});
        if (response.ok) {
          await cache.put('./manifest.webmanifest',response.clone());
          return response;
        }
      } catch {}
      return await cache.match('./manifest.webmanifest') || Response.error();
    })());
    return;
  }
  if (e.request.mode === 'navigate') {
    // À chaque ouverture, demander la version en ligne ; hors ligne, utiliser la copie locale.
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const pathname = new URL(e.request.url).pathname;
      const isApp = [new URL('./', self.location.href).pathname,
        new URL('./index.html', self.location.href).pathname].includes(pathname);
      const cacheKey = isApp ? './index.html' : e.request;
      try {
        const response = await fetch(e.request, {cache: 'no-store'});
        if (response.ok) {
          await cache.put(cacheKey, response.clone());
          return response;
        }
      } catch (err) {}
      const cached = await cache.match(cacheKey) || await cache.match('./index.html');
      return cached || Response.error();
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(e.request);
    if (cached) return cached;
    const response = await fetch(e.request);
    if (response.ok && response.type === 'basic') await cache.put(e.request, response.clone());
    return response;
  })());
});

// Une notification de repos ouvre le journal existant sans réinitialiser une séance.
self.addEventListener('notificationclick', e => {
  if(e.notification.tag !== 'stats-stats-rest') return;
  e.notification.close();
  e.waitUntil((async () => {
    const clients = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const scope = self.registration.scope;
    const existing = clients.find(c => c.url.startsWith(scope));
    if(existing) return existing.focus();
    return self.clients.openWindow(scope);
  })());
});

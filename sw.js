// ネットがない時も ひらけるように、アプリ本体だけ とっておく（作品や AI との通信は さわらない）
const C = 'katachi-3b8c24b40a6f', F = ['./', './manifest.webmanifest', './icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('katachi-') && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.mode !== 'navigate' || new URL(e.request.url).pathname !== new URL('./', self.registration.scope).pathname) return; e.respondWith(fetch(e.request).catch(() => caches.match('./'))); });

/* Padel Lab · service worker: l'app si apre anche senza connessione.
   Pagina: prima la rete (così gli aggiornamenti arrivano), se non risponde entro 4 secondi la copia salvata.
   Icone e manifest: prima la copia salvata. I dati del diario non passano di qui: restano nel telefono. */
const CACHE = 'padel-lab-4.1-1e8d949042';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('padel-lab-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const net = fetch(req).then(res => {
        if (res && res.ok) cache.put('./index.html', res.clone());
        return res;
      });
      try {
        return await Promise.race([net, new Promise((_, reject) => setTimeout(() => reject(new Error('lenta')), 4000))]);
      } catch (err) {
        const hit = (await cache.match('./index.html')) || (await cache.match('./'));
        if (hit) { event.waitUntil(net.catch(() => null)); return hit; }
        return net;
      }
    })());
    return;
  }

  event.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});

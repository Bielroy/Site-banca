// Guarda só a casca do app. Nada de /api (estado, câmera, vídeo) entra no cache.
const V = 'casa-11', CASCA = ['/', '/app.css', '/app.js', '/escuta.js', '/quem.js', '/comum/timbre.js', '/rosto.js', '/pontos.js', '/formas.js', '/formas-mais.js', '/galeria.js', '/comum/cenas.js', '/comum/entender.js', '/comum/encerrar.js', '/comum/politica.js', '/comum/catalogo.js', '/comum/aprender.js', '/icone.svg', '/casa.webmanifest'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(CASCA)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match('/'))));
});

// Guarda só a casca do app. Nada de /api (estado, câmera, vídeo) entra no cache.
const V = 'casa-20', CASCA = ['/', '/app.css', '/app.js', '/escuta.js', '/quem.js', '/comum/timbre.js', '/rosto.js', '/pontos.js', '/formas.js', '/montar.js', '/comum/pecas.js', '/comum/moldes.js', '/comum/moldes-mesa.js', '/comum/tracos.js', '/comum/combina.js', '/formas-mais.js', '/galeria.js', '/esboco.js', '/comum/cenas.js', '/comum/entender.js', '/comum/encerrar.js', '/comum/politica.js', '/comum/catalogo.js', '/comum/aprender.js', '/icone.svg', '/casa.webmanifest'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(CASCA)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(buscar(e.request));
});
/** Rede primeiro. Central desligada (502 a 504 de quem está na frente dela) ou muda por 8 segundos: abre o que está guardado. */
async function buscar(req) {
  const rede = fetch(req); let r = null; try { r = await Promise.race([rede, new Promise((_, no) => { setTimeout(no, 8000); })]); } catch { /* sem rede ou demorou */ }
  if (r && !(r.status >= 502 && r.status <= 504)) { if (r.ok) { const c = r.clone(); caches.open(V).then((x) => x.put(req, c)); } return r; }
  return (await caches.match(req)) || (await caches.match('/')) || r || rede;
}

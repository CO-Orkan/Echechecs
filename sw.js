/* Hors ligne : tout est gardé sur l'appareil. En ligne, la version la plus récente est prise d'abord,
   sauf pour le moteur et les polices (lourds, et dont le nom change avec la version). */
const CACHE = 'gambit-12';
const FICHIERS = ['./', 'style.css', 'themes.css', 'manifest.webmanifest', 'LICENCES.txt', 'vendor/chess.js',
  ...['theme', 'base', 'plateau', 'moteur', 'explications', 'ouvertures', 'relecture', 'lichess', 'amis', 'emotes', 'partie', 'probleme', 'progres', 'app'].map(f => `js/${f}.js`),
  ...['K', 'Q', 'R', 'B', 'N', 'P'].flatMap(p => ['', 'unlock/', 'contemporain/'].flatMap(t => [`pieces/${t}w${p}.svg`, `pieces/${t}b${p}.svg`])),
  'polices/fraunces.woff2', 'polices/nunito-sans.woff2', 'polices/orbitron.woff2', 'polices/jetbrains-mono.woff2', 'polices/hanken-grotesk.woff2', 'icones/logo.svg', 'icones/gambit-192.png', 'icones/gambit-512.png', 'icones/gambit-pleine-512.png',
  'moteur/stockfish-17.1-lite-single-03e3232.js', 'moteur/stockfish-17.1-lite-single-03e3232.wasm'];
addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => /^(gambit|echec-et-libre)-/.test(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const o = {ignoreSearch: true};
  if (/\/(moteur|polices)\//.test(u.pathname)) return e.respondWith(caches.match(e.request, o).then(r => r || fetch(e.request)));
  e.respondWith(fetch(u.href, {cache: 'no-cache'}).then(r => {
    if (r.ok && !u.search) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(e.request, c))); } return r;
  }).catch(() => caches.match(e.request, o).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});

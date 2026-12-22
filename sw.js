/* Matin clair — service worker : garde une copie de l'application pour qu'elle fonctionne sans réseau.

   POUR PUBLIER UNE MISE À JOUR : change le numéro de VERSION ci-dessous (par exemple 2.0.1).
   Le téléphone affichera alors « Une nouvelle version est prête » sur l'accueil.

   Ce fichier ne s'occupe que du dossier de Matin clair et ne supprime que les caches
   dont le nom commence par « matin-clair- » : les autres applications du même site (Palier) ne sont pas touchées. */
const VERSION = '2.0.0';
const PREFIXE = 'matin-clair-';
const CACHE = PREFIXE + VERSION;
const FICHIERS = [
  './', './index.html', './css/style.css', './manifest.webmanifest',
  './js/app.js', './js/contenu.js', './js/logique.js', './js/stockage.js', './js/affichage.js', './js/soutien.js', './js/rituel.js', './js/ecrans.js',
  './icons/icone.svg', './icons/icone-180.png', './icons/icone-192.png', './icons/icone-512.png', './icons/icone-masque-512.png'
];
const DOSSIER = new URL('./', self.location).href;

const remplir = async seulementManquants => {
  const c = await caches.open(CACHE);
  for (const f of FICHIERS) {
    if (seulementManquants && await c.match(f)) continue;
    await c.add(new Request(f, { cache: 'reload' }));
  }
};

self.addEventListener('install', e => e.waitUntil(remplir(false))); // pas de skipWaiting : jamais de remplacement en plein rituel

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(noms => Promise.all(noms.filter(n => n.startsWith(PREFIXE) && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim())));

self.addEventListener('message', e => {
  if (e.data === 'activer') self.skipWaiting();
  if (e.data === 'verifier') {
    e.source?.postMessage({ version: VERSION });
    e.waitUntil(remplir(true).catch(() => { /* hors ligne : on réessaiera à la prochaine ouverture */ }));
  }
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(DOSSIER)) return; // on ne touche qu'aux fichiers de Matin clair
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const garde = await c.match(r, { ignoreSearch: true });
    if (garde) return garde;
    try {
      const rep = await fetch(r);
      if (rep.ok) c.put(r, rep.clone());
      return rep;
    } catch (err) {
      if (r.mode === 'navigate') { const page = await c.match('./index.html'); if (page) return page; }
      throw err;
    }
  })());
});

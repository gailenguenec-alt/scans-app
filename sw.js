// Service worker : met la coquille de l'appli en cache pour l'usage hors ligne.
// Les appels à GitHub / AniList ne passent jamais par le cache (autre domaine).
const VERSION = 'scans-v12';
const COQUILLE = ['./', 'index.html', 'css/style.css', 'manifest.json', 'icons/icone-192.png', 'icons/icone-512.png',
  'js/main.js', 'js/store.js', 'js/github.js', 'js/anilist.js', 'js/logique.js', 'js/suivi.js', 'js/lien.js', 'js/partage.js', 'js/outils.js', 'js/categories.js',
  'js/vue-biblio.js', 'js/vue-nouveautes.js', 'js/vue-webtoon.js', 'js/vue-propositions.js', 'js/vue-ajouter.js', 'js/vue-reglages.js',
  'demo/bibliotheque.json', 'demo/chapitres.json', 'demo/propositions.json', 'demo/webtoon.json'];

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(COQUILLE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Réseau d'abord (toujours la dernière version), cache si hors ligne.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(rep => {
    const copie = rep.clone(); caches.open(VERSION).then(c => c.put(e.request, copie)); return rep;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});

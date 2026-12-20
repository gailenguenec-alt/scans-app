// Point d'entrée : onglets, chargement, service worker.
import { etat, charger, rafraichirDonnees } from './store.js';
import { $, squelettes, esc } from './outils.js';
import { compteurPastille, visibles } from './logique.js';
import { initPartage, lirePartage } from './partage.js';
import { initSuivi, verifierRetour, depuisVisite } from './suivi.js';
import { rendreBiblio } from './vue-biblio.js';
import { rendreNouveautes } from './vue-nouveautes.js';
import { rendreWebtoon } from './vue-webtoon.js';
import { rendreProps } from './vue-propositions.js';
import { rendreAjouter } from './vue-ajouter.js';
import { rendreReglages } from './vue-reglages.js';
import { rendrePasOuf } from './vue-pasouf.js';

const VUES = { biblio: rendreBiblio, nouveautes: rendreNouveautes, webtoon: rendreWebtoon, propositions: rendreProps, ajouter: rendreAjouter, pasouf: rendrePasOuf, reglages: null };
// « pasouf » est une page cachée : pas dans la barre du bas, on y va par un lien discret (bas de la Biblio, Réglages).
const vue = $('#vue');

function onglet() { const m = location.hash.match(/^#\/(\w+)/); return m && m[1] in VUES ? m[1] : 'biblio'; }

function afficher() {
  const nom = onglet();
  document.querySelectorAll('#onglets a').forEach(a => a.setAttribute('aria-current', a.dataset.v === nom ? 'page' : 'false'));
  $('#bandeau').innerHTML = etat.demo ? 'Mode démo : données d\'essai. <a href="#/reglages">Ajouter ton jeton</a>' : '';
  $('#bandeau').hidden = !etat.demo;
  // pastille sur « Nouveautés »
  const n = compteurPastille(visibles(etat.biblio.titres), etat.chapitres.titres, depuisVisite());
  const p = $('#pastille'); p.textContent = n; p.hidden = !n;
  vue.classList.remove('entre'); void vue.offsetWidth; vue.classList.add('entre'); // relance l'animation
  verifierRetour();   // question « Tu as lu… ? » si on revient d'une lecture
  if (etat.erreur && nom !== 'reglages') {
    vue.innerHTML = `<div class="vide"><div class="vide-ico">⚠️</div><p>${esc(etat.erreur)}</p><a class="btn primaire" href="#/reglages">Ouvrir les réglages</a></div>`; return;
  }
  if (nom === 'reglages') rendreReglages(vue, recharger); else VUES[nom](vue);
}

async function recharger() {
  vue.innerHTML = squelettes();
  await charger(); afficher();
}

addEventListener('hashchange', () => { window.scrollTo(0, 0); afficher(); });
initSuivi(afficher);
initPartage(afficher);
recharger().then(lirePartage);   // lien reçu par « Partager » : traité une fois les données chargées

// Retour dans l'appli (après une lecture dans Safari) : on relit la bibliothèque sur GitHub,
// pour voir tout de suite le chapitre et le lien notés par le script de suivi.
let dernierRafraichi = 0;
async function auRetour() {
  if (document.visibilityState !== 'visible' || Date.now() - dernierRafraichi < 5000) return;
  dernierRafraichi = Date.now();
  if (await rafraichirDonnees()) afficher();
}
document.addEventListener('visibilitychange', auRetour);
addEventListener('focus', auRetour);
addEventListener('pageshow', auRetour);

// Service worker : permet l'usage hors ligne de la coquille de l'appli.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// État de l'application : données chargées, mode démo, sauvegarde.
import { lireJson, ecrireJson, connecte } from './github.js';
import { lienChapitre } from './logique.js';

export const etat = {
  demo: true, erreur: '',
  biblio: { version: 1, titres: [] }, shaBiblio: null,
  chapitres: { maj: null, titres: {} },
  propositions: { liste: [] },
  webtoon: { series: [] },
};
const CLE_DEMO = 'scans.demo.bibliotheque';

async function demoJson(nom) { return await (await fetch('demo/' + nom)).json(); }

export async function charger() {
  etat.erreur = '';
  etat.demo = !connecte();
  if (etat.demo) {
    // Mode démo : données d'essai, modifications gardées dans localStorage seulement.
    let biblio;
    try { biblio = JSON.parse(localStorage.getItem(CLE_DEMO) || 'null'); } catch { biblio = null; }
    etat.biblio = biblio || await demoJson('bibliotheque.json');
    etat.chapitres = await demoJson('chapitres.json');
    etat.propositions = await demoJson('propositions.json');
    etat.webtoon = await demoJson('webtoon.json');
    return;
  }
  try {
    const b = await lireJson('bibliotheque.json');
    etat.biblio = b ? b.data : { version: 1, titres: [] }; etat.shaBiblio = b ? b.sha : null;
    const [c, p, w] = await Promise.all([lireJson('chapitres.json'), lireJson('propositions.json'), lireJson('webtoon.json')]);
    etat.chapitres = c ? c.data : { maj: null, titres: {} };
    etat.propositions = p ? p.data : { liste: [] };
    etat.webtoon = w ? w.data : { series: [] };
  } catch (e) { etat.erreur = e.message; }
}

// Enregistre la bibliothèque (démo : localStorage ; réel : GitHub avec sha).
// Les sauvegardes passent l'une après l'autre (file de promesses) : deux appuis rapides
// ne se marchent plus dessus. Chaque écriture envoie la DERNIÈRE version de etat.biblio.
let file = Promise.resolve();
export function sauverBibliotheque(message = 'Mise à jour de la bibliothèque') {
  if (etat.demo) { localStorage.setItem(CLE_DEMO, JSON.stringify(etat.biblio)); return Promise.resolve(); }
  const suite = file.then(() => ecrireBiblio(message));
  file = suite.catch(() => {});   // une erreur ne bloque pas les sauvegardes suivantes
  return suite;
}

async function ecrireBiblio(message) {
  try {
    etat.shaBiblio = await ecrireJson('bibliotheque.json', etat.biblio, etat.shaBiblio, message);
  } catch (e) {
    if (e.status !== 409 && e.status !== 422) throw e;
    // Le fichier a changé : on relit son sha, puis on réessaie une seule fois.
    const b = await lireJson('bibliotheque.json');
    etat.shaBiblio = b ? b.sha : null;
    etat.shaBiblio = await ecrireJson('bibliotheque.json', etat.biblio, etat.shaBiblio, message);
  }
}

export function reinitialiserDemo() { localStorage.removeItem(CLE_DEMO); }

// Change le chapitre lu d'un titre, note la date du changement (maj_lu) et enregistre.
// Utilisé par les boutons de la bibliothèque et par la question « Tu as lu… ? ».
export function definirLu(titre, valeur, message) {
  titre.lu = valeur;
  // Le lien « Lire » suit le chapitre lu (si on connaît son adresse Scan-Manga ; sinon on garde l'actuelle).
  const lien = lienChapitre(titre, valeur);
  if (lien) titre.url_lecture = lien;
  titre.maj_lu = new Date().toISOString();
  return sauverBibliotheque(message || `Lu : ${titre.titre} ${valeur}`);
}

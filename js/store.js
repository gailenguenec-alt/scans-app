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

// Fusion locale / distante : un titre présent des deux côtés garde la version dont
// « maj_lu » est la plus récente ; les titres présents d'un seul côté sont gardés.
export function fusionner(local, distant) {
  const parId = new Map((distant.titres || []).map(t => [t.id, t]));
  const titres = (local.titres || []).map(t => {
    const d = parId.get(t.id);
    if (!d) return t;
    parId.delete(t.id);
    return (d.maj_lu || '') > (t.maj_lu || '') ? { ...t, ...d } : { ...d, ...t };
  });
  for (const d of parId.values()) titres.push(d);
  return { ...distant, ...local, titres };
}

// Relit les données depuis GitHub (ex. au retour dans l'appli) sans perdre une sauvegarde en cours.
export async function rafraichirDonnees() {
  if (etat.demo) return false;
  await file;
  const avant = etat.shaBiblio;
  try {
    const b = await lireJson('bibliotheque.json');
    if (!b || b.sha === avant) return false;
    etat.biblio = b.data; etat.shaBiblio = b.sha;
    const c = await lireJson('chapitres.json');
    if (c) etat.chapitres = c.data;
    return true;
  } catch { return false; }
}

async function ecrireBiblio(message) {
  try {
    etat.shaBiblio = await ecrireJson('bibliotheque.json', etat.biblio, etat.shaBiblio, message);
  } catch (e) {
    if (e.status !== 409 && e.status !== 422) throw e;
    // Le fichier a changé ailleurs (ex. le script Safari a noté un chapitre) : on relit,
    // on FUSIONNE (pour chaque titre, la version la plus récente gagne), puis on réessaie.
    const b = await lireJson('bibliotheque.json');
    if (b) etat.biblio = fusionner(etat.biblio, b.data);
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

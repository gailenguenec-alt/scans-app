// État de l'application : données chargées, mode démo, sauvegarde.
import { lireJson, ecrireJson, connecte } from './github.js';
import { lienChapitre, estEcartee } from './logique.js';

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
    const m = (d.maj_lu || '') > (t.maj_lu || '') ? { ...t, ...d } : { ...d, ...t };
    // « Pas ouf » : la décision la plus récente (pas_ouf_le) gagne, même si l'autre côté a un maj_lu plus récent.
    if ((d.pas_ouf_le || '') > (t.pas_ouf_le || '')) { m.pas_ouf = d.pas_ouf; m.pas_ouf_le = d.pas_ouf_le; }
    else if (t.pas_ouf_le) { m.pas_ouf = t.pas_ouf; m.pas_ouf_le = t.pas_ouf_le; }
    return m;
  });
  for (const d of parId.values()) titres.push(d);
  // Champs de la racine (ex. « ecartes ») : la version locale gagne, celle du distant sert de repli.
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

// « Lien d'avant » : photo de ce qu'il faut pouvoir remettre (chapitre, lien, date).
export function photoLu(t) { return { lu: t.lu ?? null, url_lecture: t.url_lecture ?? '', maj_lu: t.maj_lu ?? null }; }
// À appeler APRÈS un changement, avec la photo prise AVANT : garde « precedent » seulement si lu ou lien ont vraiment changé.
export function noterPrecedent(t, avant) {
  if (avant.lu !== (t.lu ?? null) || avant.url_lecture !== (t.url_lecture ?? '')) t.precedent = avant;
}
// Échange courant <-> précédent (re-toucher refait le changement). Renvoie false s'il n'y a rien à échanger.
export function revenirAvant(t) {
  const p = t.precedent; if (!p) return false;
  const courant = photoLu(t);
  t.lu = p.lu; t.url_lecture = p.url_lecture; t.maj_lu = new Date().toISOString();
  t.precedent = courant;
  return true;
}

// Change le chapitre lu d'un titre, note la date du changement (maj_lu) et enregistre.
// Utilisé par les boutons de la bibliothèque et par la question « Tu as lu… ? ».
// « avant » : photo déjà prise par l'appelant (si le lien a été changé avant l'appel).
export function definirLu(titre, valeur, message, avant) {
  avant = avant || photoLu(titre);
  titre.lu = valeur;
  // Le lien « Lire » suit le chapitre lu (si on connaît son adresse Scan-Manga ; sinon on garde l'actuelle).
  const lien = lienChapitre(titre, valeur);
  if (lien) titre.url_lecture = lien;
  titre.maj_lu = new Date().toISOString();
  noterPrecedent(titre, avant);
  return sauverBibliotheque(message || `Lu : ${titre.titre} ${valeur}`);
}

// ---------- « Pas ouf » ----------
// Range un titre dans l'onglet caché (ou le remet avec valeur = false). On met pas_ouf à false au lieu de
// supprimer le champ : ainsi la fusion avec une version plus récente ne le ressort pas. Renvoie la promesse de sauvegarde.
export function rangerPasOuf(titre, valeur = true) {
  titre.pas_ouf = valeur;
  titre.pas_ouf_le = new Date().toISOString();
  return sauverBibliotheque((valeur ? 'Pas ouf : ' : 'Remis dans la biblio : ') + titre.titre);
}

// Écarte une idée (onglet Idées) : elle est notée dans bibliotheque.json -> ecartes.
export function ecarterIdee(idee) {
  if (!Array.isArray(etat.biblio.ecartes)) etat.biblio.ecartes = [];
  if (estEcartee(etat.biblio, idee.anilist_id)) return Promise.resolve();
  etat.biblio.ecartes.push({ anilist_id: idee.anilist_id, titre: idee.titre, couverture: idee.couverture || '', le: new Date().toISOString() });
  return sauverBibliotheque('Idée écartée : ' + idee.titre);
}
// Remet une idée écartée (on la retire de « ecartes »).
export function remettreIdee(anilistId) {
  etat.biblio.ecartes = (etat.biblio.ecartes || []).filter(e => String(e.anilist_id) !== String(anilistId));
  return sauverBibliotheque('Idée remise');
}

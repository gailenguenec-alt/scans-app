// Onglet 1 : Bibliothèque (grille de couvertures).
import { etat, sauverBibliotheque, definirLu, photoLu, noterPrecedent, revenirAvant } from './store.js';
import { nombre, urlSure, luInconnu, dernierVF, lienChapitre, badge, peutAJourVF, trier, lienARepare, nouveauDepuis } from './logique.js';
import { noterReprise, depuisVisite } from './suivi.js';
import { traiterLien } from './partage.js';
import { esc, $, couverture, toast, vide } from './outils.js';

let filtre = 'tous', recherche = '';
let tri = localStorage.getItem('scans.tri') || 'recent';   // « Lu récemment » par défaut
const TRIS = { recent: 'Lu récemment', ecart: 'Plus gros écart', az: 'A-Z' };
const STATUTS = { en_cours: 'En cours', pause: 'En pause', fini: 'Terminé' };

export function rendreBiblio(zone) {
  const aReparer = etat.biblio.titres.filter(lienARepare).length;
  const liste = trier(etat.biblio.titres.filter(t =>
    (filtre === 'tous' || (filtre === 'liens' ? lienARepare(t) : t.statut === filtre)) && t.titre.toLowerCase().includes(recherche.toLowerCase())),
    etat.chapitres.titres, tri);
  zone.innerHTML = `
    <div class="outils">
      <div class="coller"><button class="btn primaire" id="coller">📋 Coller le lien</button></div>
      <div class="coller-champ" id="coller-champ" hidden><input id="coller-txt" type="url" inputmode="url" placeholder="Colle le lien ici" aria-label="Lien à coller"><button class="btn primaire" id="coller-ok">OK</button></div>
      <input id="rech" type="search" placeholder="Rechercher un titre" value="${esc(recherche)}" aria-label="Rechercher">
      <div class="puces" role="group" aria-label="Filtrer par statut">
        ${['tous', 'en_cours', 'pause', 'fini'].map(s => `<button class="puce" data-f="${s}" aria-pressed="${filtre === s}">${s === 'tous' ? 'Tous' : STATUTS[s]}</button>`).join('')}
        ${aReparer ? `<button class="puce" data-f="liens" aria-pressed="${filtre === 'liens'}">Liens à réparer (${aReparer})</button>` : ''}
      </div>
      <label class="tri">Trier : <select id="tri" aria-label="Trier la bibliothèque">${Object.entries(TRIS).map(([k, v]) => `<option value="${k}" ${tri === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    </div>
    ${liste.length ? `<div class="grille">${liste.map(carte).join('')}</div>` : vide('📚', etat.biblio.titres.length ? 'Aucun titre ne correspond.' : 'Ta bibliothèque est vide. Va dans « Ajouter ».')}`;
  // « Coller le lien » : lit le presse-papiers au toucher ; si le téléphone refuse, un petit champ s'ouvre.
  $('#coller', zone).onclick = async () => {
    try { const txt = await navigator.clipboard.readText(); if (!txt.trim()) throw new Error('vide'); traiterLien(txt); }
    catch { $('#coller-champ', zone).hidden = false; $('#coller-txt', zone).focus(); }
  };
  $('#coller-ok', zone).onclick = () => { const v = $('#coller-txt', zone).value; $('#coller-champ', zone).hidden = true; traiterLien(v); };
  const rech = $('#rech', zone);
  rech.oninput = () => { recherche = rech.value; const pos = rech.selectionStart; rendreBiblio(zone); const n = $('#rech', zone); n.focus(); n.setSelectionRange(pos, pos); };
  zone.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filtre = b.dataset.f; rendreBiblio(zone); });
  $('#tri', zone).onchange = e => { tri = e.target.value; localStorage.setItem('scans.tri', tri); rendreBiblio(zone); };
  zone.querySelectorAll('[data-reprise]').forEach(a => a.addEventListener('click', () => noterReprise(a.dataset.reprise)));
  zone.querySelectorAll('[data-reparer]').forEach(f => f.onsubmit = e => { e.preventDefault(); reparer(f.dataset.reparer, f.elements.lien.value, zone); });
  zone.querySelectorAll('[data-act]').forEach(b => b.onclick = () => action(b.dataset.act, b.dataset.id, zone));
}

// Adresse à ouvrir avec « Lire » : le chapitre lu (lienChapitre) si on le connaît, sinon url_lecture.
// Dans l'appli installée sur iPhone, un lien normal s'ouvre dans une vue sans extensions :
// « x-safari-https:// » lance le vrai Safari (où le script de suivi tourne).
function lienLire(t) {
  const base = urlSure((t.lu != null && t.lu !== '' ? lienChapitre(t, t.lu) : '') || t.url_lecture);
  if (!base) return '';
  const standalone = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  if (standalone && /iPhone|iPad/.test(navigator.userAgent) && base.startsWith('https://')) return 'x-safari-' + base;
  return base;
}

// Un « lien d'avant » existe et diffère de l'état actuel.
const peutRevenir = t => !!t.precedent && (t.precedent.lu !== (t.lu ?? null) || t.precedent.url_lecture !== (t.url_lecture ?? ''));

function carte(t) {
  const c = etat.chapitres.titres[t.id];
  const bd = badge(t, c);
  const inconnu = luInconnu(t);   // chapitre lu pas renseigné : jamais « Nouveau »
  const lien = lienLire(t);
  const vf = dernierVF(c, t), lienVF = c ? urlSure(c.url_vf) : '';
  const neuf = nouveauDepuis(t, c, depuisVisite());
  return `<article class="carte">
    <div class="couv-boite">${couverture(t)}
      ${bd.type ? `<span class="badge vf">${bd.texte}</span>` : ''}
      <button class="mini" data-act="modifier" data-id="${esc(t.id)}" aria-label="Modifier ${esc(t.titre)}">✎</button>
    </div>
    <h3>${esc(t.titre)}${neuf ? ' <span class="nouv">nouveau</span>' : ''}</h3>
    <p class="jelis">${inconnu ? 'Chapitre lu ?' : 'Où j\'en suis : ch. ' + esc(t.lu)}</p>
    ${vf != null ? `<p class="meta vf-ligne">VF : ch. ${esc(vf)}${lienVF ? ` · <a class="lien-en" href="${esc(lienVF)}" target="_blank" rel="noopener noreferrer">Voir la VF</a>` : ''}</p>` : ''}
    ${lienARepare(t) ? `<form class="reparer" data-reparer="${esc(t.id)}"><label>Colle ici le lien Scan-Manga<input name="lien" type="url" inputmode="url" placeholder="https://…" required></label><button class="btn primaire">Enregistrer</button></form>` : ''}
    <div class="btns">
      ${lien ? `<a class="btn primaire" data-reprise="${esc(t.id)}" href="${esc(lien)}" target="_blank" rel="noopener noreferrer">${lienARepare(t) ? 'Chercher' : 'Lire'}</a>` : `<span class="btn off">Pas de lien</span>`}
      ${inconnu ? '' : `<button class="btn" data-act="plus1" data-id="${esc(t.id)}" aria-label="Un chapitre de plus lu">+1 lu</button>`}
      ${peutRevenir(t) ? `<button class="btn" data-act="retour" data-id="${esc(t.id)}" title="Revenir au ch. ${esc(t.precedent.lu ?? '?')}">↩ Lien d'avant</button>` : ''}
      ${peutAJourVF(t, c) ? `<button class="btn" data-act="ajour" data-id="${esc(t.id)}">À jour VF</button>` : ''}
    </div></article>`;
}

// Enregistre un lien Scan-Manga collé à la main (http/https seulement).
async function reparer(id, texte, zone) {
  const t = etat.biblio.titres.find(x => x.id === id); if (!t) return;
  const u = urlSure(texte.trim());
  if (!u) return toast('Lien invalide (il doit commencer par http)', true);
  const avant = photoLu(t); t.url_lecture = u; noterPrecedent(t, avant); rendreBiblio(zone);
  try { await sauverBibliotheque('Lien réparé : ' + t.titre); toast('Lien enregistré'); }
  catch (e) { toast('Pas enregistré : ' + e.message, true); }
}

async function action(act, id, zone) {
  const t = etat.biblio.titres.find(x => x.id === id); if (!t) return;
  if (act === 'modifier') return ouvrirEdition(t, zone);
  if (act === 'retour') {
    if (!peutRevenir(t)) return;
    revenirAvant(t);   // échange courant <-> précédent
    rendreBiblio(zone);
    try { await sauverBibliotheque(`Retour au ch. ${t.lu ?? '?'} : ${t.titre}`); toast(`Revenu au ch. ${t.lu ?? '?'}`); }
    catch (e) { toast('Pas enregistré : ' + e.message, true); }
    return;
  }
  let valeur;
  if (act === 'plus1') valeur = Math.round((nombre(t.lu) + 1) * 100) / 100;
  // « À jour VF » : on prend le dernier chapitre FRANÇAIS (jamais l'anglais).
  if (act === 'ajour') valeur = dernierVF(etat.chapitres.titres[id], t);
  if (valeur == null) return;
  const enCours = definirLu(t, valeur);   // met lu + maj_lu, puis enregistre
  rendreBiblio(zone);
  try { await enCours; toast('Enregistré'); }
  // Pas de retour en arrière de t.lu : avec plusieurs appuis rapides ce serait faux.
  // La valeur reste affichée ; si GitHub a refusé, on le dit et le prochain appui réessaie.
  catch (e) { toast('Pas enregistré : ' + e.message, true); }
}

// Fenêtre de modification / suppression.
function ouvrirEdition(t, zone) {
  const d = $('#dialogue');
  d.innerHTML = `<form method="dialog" class="formulaire" id="f-edit">
    <h2>Modifier</h2>
    <label>Titre<input name="titre" value="${esc(t.titre)}" required></label>
    <label>Dernier chapitre lu<input name="lu" inputmode="decimal" value="${esc(t.lu ?? '')}" placeholder="inconnu"></label>
    <label>Lien de lecture<input name="url" type="url" value="${esc(t.url_lecture)}"></label>
    <label>Statut<select name="statut">${Object.entries(STATUTS).map(([k, v]) => `<option value="${k}" ${t.statut === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <div class="btns grands"><button class="btn primaire" value="ok">Enregistrer</button>
    <button class="btn danger" type="button" id="suppr">Supprimer</button>
    <button class="btn" value="annuler" formnovalidate>Annuler</button></div></form>`;
  d.showModal();
  $('#suppr', d).onclick = async () => {
    if (!confirm('Supprimer « ' + t.titre + ' » de ta liste ?')) return;
    const copie = [...etat.biblio.titres];
    etat.biblio.titres = copie.filter(x => x.id !== t.id); d.close(); rendreBiblio(zone);
    try { await sauverBibliotheque('Suppression : ' + t.titre); toast('Supprimé'); }
    catch (e) { etat.biblio.titres = copie; rendreBiblio(zone); toast(e.message, true); }
  };
  $('#f-edit', d).onsubmit = async e => {
    if (e.submitter?.value !== 'ok') return;
    const f = new FormData(e.target), avant = { ...t }, photo = photoLu(t);
    const nouveauLu = String(f.get('lu')).trim() === '' ? null : nombre(f.get('lu'));
    if (nouveauLu !== t.lu) t.maj_lu = new Date().toISOString();
    const urlSaisie = f.get('url').trim();
    t.titre = f.get('titre').trim() || t.titre; t.lu = String(f.get('lu')).trim() === '' ? null : nombre(f.get('lu')); t.url_lecture = urlSaisie; t.statut = f.get('statut');
    // Chapitre changé et lien laissé tel quel : le lien suit le nouveau chapitre (si on le connaît).
    if (nouveauLu !== avant.lu && nouveauLu != null && urlSaisie === avant.url_lecture) t.url_lecture = lienChapitre(t, nouveauLu) || urlSaisie;
    noterPrecedent(t, photo);
    rendreBiblio(zone);
    try { await sauverBibliotheque('Modification : ' + t.titre); toast('Enregistré'); }
    catch (er) { Object.assign(t, avant); rendreBiblio(zone); toast(er.message, true); }
  };
}

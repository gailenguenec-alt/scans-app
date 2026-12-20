// Onglet 1 : Bibliothèque (grille de couvertures).
import { etat, sauverBibliotheque, definirLu, photoLu, noterPrecedent, revenirAvant, rangerPasOuf } from './store.js';
import { nombre, urlSure, luInconnu, dernierVF, lienChapitre, badge, peutAJourVF, trier, lienARepare, nouveauDepuis, visibles, compterPasOuf } from './logique.js';
import { noterReprise, depuisVisite } from './suivi.js';
import { traiterLien } from './partage.js';
import { esc, $, couverture, toast, vide } from './outils.js';
import { TYPES, typeDe, compterTypes, genresPresents, genreFr, genreEmoji, THEMES, themesDe, themesPresents } from './categories.js';

// Fenêtre « C'est quoi ? » : explique chaque catégorie.
function expliquerCategories() {
  const d = $('#dialogue');
  d.innerHTML = `<div class="formulaire"><h2>Les catégories de scans</h2>
    ${['manhwa', 'manga', 'manhua'].map(k => `<div class="explique" style="--c:${TYPES[k].couleur}"><h3>${TYPES[k].drapeau} ${TYPES[k].nom} <small>${esc(TYPES[k].pays)}</small></h3><p>${esc(TYPES[k].texte)}</p></div>`).join('')}
    <p class="meta">Le « scan » est la version numérisée et traduite par des fans ou un éditeur. Le robot trouve la catégorie tout seul chaque matin.</p>
    <button class="btn primaire" id="fermer-info">Compris</button></div>`;
  d.showModal();
  $('#fermer-info', d).onclick = () => d.close();
}

// Petite couverture de la rangée « Reprendre ».
function mini(t) {
  const lien = lienLire(t);
  return `<a class="mini-carte" ${lien ? `href="${esc(lien)}" target="_blank" rel="noopener noreferrer" data-reprise="${esc(t.id)}"` : ''}>
    ${couverture(t)}<span>${esc(t.titre)}</span><small>${luInconnu(t) ? 'ch. ?' : 'ch. ' + esc(t.lu)}</small></a>`;
}

// Filtres gardés d'une visite à l'autre.
const memo = (cle, defaut) => localStorage.getItem('scans.' + cle) || defaut;
let filtre = memo('statut', 'tous'), recherche = '';
let categorie = memo('categorie', 'tous'), genre = memo('genre', ''), theme = memo('theme', '');
let tri = memo('tri', 'recent');   // « Lu récemment » par défaut
const TRIS = { recent: 'Lu récemment', ecart: 'Plus gros écart', az: 'A-Z' };
const STATUTS = { en_cours: 'En cours', pause: 'En pause', fini: 'Terminé' };
const sansAccent = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function rendreBiblio(zone) {
  const defile = {};   // position des rangées de puces avant de tout redessiner
  zone.querySelectorAll('[data-rang]').forEach(r => { defile[r.dataset.rang] = r.scrollLeft; });
  const tous = visibles(etat.biblio.titres);   // les titres « pas ouf » n'apparaissent pas ici
  const nbPasOuf = compterPasOuf(etat.biblio);
  const aReparer = tous.filter(lienARepare).length;
  const nb = compterTypes(tous);
  if (categorie !== 'tous' && !nb[categorie]) categorie = 'tous';   // catégorie vide : on revient à « Tous »
  const genres = genresPresents(tous), themes = themesPresents(tous);
  if (genre && !genres.some(([g]) => g === genre)) genre = '';        // genre ou thème qui n'existe plus : on l'oublie
  if (theme && !themes.some(([k]) => k === theme)) theme = '';
  const q = sansAccent(recherche.trim());
  const liste = trier(tous.filter(t =>
    (filtre === 'tous' || (filtre === 'liens' ? lienARepare(t) : t.statut === filtre))
    && (categorie === 'tous' || typeDe(t) === categorie)
    && (!genre || (t.genres || []).includes(genre))
    && (!theme || themesDe(t).includes(theme))
    && (!q || sansAccent(t.titre).includes(q))),
    etat.chapitres.titres, tri);
  const cats = ['tous', 'manhwa', 'manga', 'manhua', 'autre'].filter(k => k === 'tous' || nb[k]);
  const enCours = tous.filter(t => t.statut === 'en_cours').length;
  const aLire = tous.filter(t => badge(t, etat.chapitres.titres[t.id]).type).length;
  const reprendre = filtre === 'tous' && categorie === 'tous' && !genre && !theme && !q
    ? trier(tous.filter(t => t.maj_lu && t.statut !== 'fini'), etat.chapitres.titres, 'recent').slice(0, 8) : [];
  zone.innerHTML = `
    <div class="stats">
      <div><b>${tous.length}</b><span>titres</span></div>
      <div><b>${enCours}</b><span>en cours</span></div>
      <div><b>${aLire}</b><span>avec VF à lire</span></div>
    </div>
    <div class="outils">
      <div class="coller"><button class="btn primaire" id="coller">📋 Coller le lien</button></div>
      <div class="coller-champ" id="coller-champ" hidden><input id="coller-txt" type="url" inputmode="url" placeholder="Colle le lien ici" aria-label="Lien à coller"><button class="btn primaire" id="coller-ok">OK</button></div>
      <div class="champ-rech"><input id="rech" type="search" placeholder="Rechercher un titre" value="${esc(recherche)}" aria-label="Rechercher"></div>
      <div class="cats-tete"><h2>Catégories</h2><button class="lien-info" id="info-cats" type="button">C'est quoi ?</button></div>
      <div class="cats" role="group" aria-label="Filtrer par catégorie">
        ${cats.map(k => `<button class="cat" data-c="${k}" aria-pressed="${categorie === k}" style="--c:${k === 'tous' ? 'var(--accent)' : TYPES[k].couleur}">
          <i>${k === 'tous' ? '📚' : TYPES[k].drapeau}</i><b>${k === 'tous' ? 'Tous' : TYPES[k].nom}</b><span>${nb[k]}</span></button>`).join('')}
      </div>
      ${categorie !== 'tous' ? `<p class="cat-aide">${TYPES[categorie].drapeau} <b>${TYPES[categorie].nom}</b> · ${esc(TYPES[categorie].pays)} — ${esc(TYPES[categorie].texte)}</p>` : ''}
      <div class="puces" role="group" aria-label="Filtrer par statut">
        ${['tous', 'en_cours', 'pause', 'fini'].map(s => `<button class="puce" data-f="${s}" aria-pressed="${filtre === s}">${s === 'tous' ? 'Tous' : STATUTS[s]}</button>`).join('')}
        ${aReparer ? `<button class="puce" data-f="liens" aria-pressed="${filtre === 'liens'}">Liens à réparer (${aReparer})</button>` : ''}
      </div>
      ${genres.length ? `<div class="cats-tete"><h2>Genres</h2></div>
      <div class="rang-puces" data-rang="genres" role="group" aria-label="Filtrer par genre">
        ${genres.map(([g, n]) => `<button class="chip" data-g="${esc(g)}" aria-pressed="${genre === g}"><i>${genreEmoji(g)}</i><b>${esc(genreFr(g))}</b><span>${n}</span></button>`).join('')}
      </div>` : ''}
      ${themes.length ? `<div class="cats-tete"><h2>Thèmes</h2></div>
      <div class="rang-puces" data-rang="themes" role="group" aria-label="Filtrer par thème">
        ${themes.map(([k, n]) => `<button class="chip" data-th="${k}" aria-pressed="${theme === k}"><i>${THEMES[k].emoji}</i><b>${esc(THEMES[k].nom)}</b><span>${n}</span></button>`).join('')}
      </div>` : ''}
      <div class="deux">
        <label class="tri">Trier <select id="tri" aria-label="Trier la bibliothèque">${Object.entries(TRIS).map(([k, v]) => `<option value="${k}" ${tri === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      </div>
    </div>
    ${reprendre.length ? `<h2 class="titre-section">Reprendre</h2><div class="rangee">${reprendre.map(mini).join('')}</div>` : ''}
    <div class="compte"><span>${liste.length} titre${liste.length > 1 ? 's' : ''}</span>${(categorie !== 'tous' || genre || theme || filtre !== 'tous' || q) ? '<button class="lien-info" id="effacer" type="button">Tout afficher</button>' : ''}</div>
    ${liste.length ? `<div class="grille">${liste.map(carte).join('')}</div>` : vide('📚', tous.length ? 'Aucun titre ne correspond.' : 'Ta bibliothèque est vide. Va dans « Ajouter ».')}
    ${nbPasOuf ? `<div class="lien-discret"><a href="#/pasouf">🙈 Pas ouf (${nbPasOuf})</a></div>` : ''}`;
  // « Coller le lien » : lit le presse-papiers au toucher ; si le téléphone refuse, un petit champ s'ouvre.
  $('#coller', zone).onclick = async () => {
    try { const txt = await navigator.clipboard.readText(); if (!txt.trim()) throw new Error('vide'); traiterLien(txt); }
    catch { $('#coller-champ', zone).hidden = false; $('#coller-txt', zone).focus(); }
  };
  $('#coller-ok', zone).onclick = () => { const v = $('#coller-txt', zone).value; $('#coller-champ', zone).hidden = true; traiterLien(v); };
  const rech = $('#rech', zone);
  rech.oninput = () => { recherche = rech.value; const pos = rech.selectionStart; rendreBiblio(zone); const n = $('#rech', zone); n.focus(); n.setSelectionRange(pos, pos); };
  zone.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filtre = b.dataset.f; localStorage.setItem('scans.statut', filtre); rendreBiblio(zone); });
  zone.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { categorie = b.dataset.c; localStorage.setItem('scans.categorie', categorie); rendreBiblio(zone); });
  // Puces de genre et de thème : un toucher active, un deuxième toucher désactive.
  zone.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { genre = genre === b.dataset.g ? '' : b.dataset.g; localStorage.setItem('scans.genre', genre); rendreBiblio(zone); });
  zone.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { theme = theme === b.dataset.th ? '' : b.dataset.th; localStorage.setItem('scans.theme', theme); rendreBiblio(zone); });
  zone.querySelectorAll('[data-rang]').forEach(r => { r.scrollLeft = defile[r.dataset.rang] || 0; });   // la rangée reste où elle était
  $('#tri', zone).onchange = e => { tri = e.target.value; localStorage.setItem('scans.tri', tri); rendreBiblio(zone); };
  $('#info-cats', zone).onclick = expliquerCategories;
  const eff = $('#effacer', zone);
  if (eff) eff.onclick = () => { filtre = 'tous'; categorie = 'tous'; genre = ''; theme = ''; recherche = '';
    ['statut', 'categorie', 'genre', 'theme'].forEach(k => localStorage.removeItem('scans.' + k)); rendreBiblio(zone); };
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
      <span class="type-tag" style="--c:${TYPES[typeDe(t)].couleur}">${TYPES[typeDe(t)].nom}</span>
      <button class="mini haut" data-act="pasouf" data-id="${esc(t.id)}" aria-label="Pas ouf : ${esc(t.titre)}">👎</button>
      <button class="mini" data-act="modifier" data-id="${esc(t.id)}" aria-label="Modifier ${esc(t.titre)}">✎</button>
    </div>
    <h3>${esc(t.titre)}${neuf ? ' <span class="nouv">nouveau</span>' : ''}</h3>
    ${themesDe(t).length ? `<p class="themes-carte">${themesDe(t).slice(0, 2).map(k => `<span>${THEMES[k].emoji} ${esc(THEMES[k].nom)}</span>`).join('')}</p>` : ''}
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

// 👎 « Pas ouf » : le titre quitte la bibliothèque (il reste dans bibliotheque.json, onglet caché #/pasouf).
// Si l'enregistrement échoue, on remet le titre comme avant. Le message propose « Annuler ».
async function mettrePasOuf(t, zone) {
  // on ne redessine que si on est encore sur la bibliothèque (le message « Annuler » reste affiché quelques secondes)
  const ici = () => { if (/^(#\/biblio.*)?$/.test(location.hash)) rendreBiblio(zone); };
  const avant = { pas_ouf: t.pas_ouf, pas_ouf_le: t.pas_ouf_le };
  const enCours = rangerPasOuf(t, true);
  ici();
  try {
    await enCours;
    toast('Rangé dans « Pas ouf »', false, { texte: 'Annuler', fn: async () => {
      const ancien = { pas_ouf: t.pas_ouf, pas_ouf_le: t.pas_ouf_le };
      const e = rangerPasOuf(t, false); ici();
      try { await e; toast('Remis dans ta bibliothèque'); }
      catch (er) { Object.assign(t, ancien); ici(); toast('Pas enregistré : ' + er.message, true); }
    } });
  } catch (e) { Object.assign(t, avant); ici(); toast('Pas enregistré : ' + e.message, true); }
}

async function action(act, id, zone) {
  const t = etat.biblio.titres.find(x => x.id === id); if (!t) return;
  if (act === 'modifier') return ouvrirEdition(t, zone);
  if (act === 'pasouf') return mettrePasOuf(t, zone);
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
// « redessiner » : fonction qui réaffiche la page d'où on vient (par défaut la bibliothèque).
export function ouvrirEdition(t, zone, redessiner = () => rendreBiblio(zone)) {
  const d = $('#dialogue');
  d.innerHTML = `<form method="dialog" class="formulaire" id="f-edit">
    <h2>Modifier</h2>
    <label>Titre<input name="titre" value="${esc(t.titre)}" required></label>
    <label>Dernier chapitre lu<input name="lu" inputmode="decimal" value="${esc(t.lu ?? '')}" placeholder="inconnu"></label>
    <label>Lien de lecture<input name="url" type="url" value="${esc(t.url_lecture)}"></label>
    <label>Statut<select name="statut">${Object.entries(STATUTS).map(([k, v]) => `<option value="${k}" ${t.statut === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label>Catégorie<select name="type">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${typeDe(t) === k ? 'selected' : ''}>${v.drapeau} ${v.nom}</option>`).join('')}</select></label>
    <div class="btns grands"><button class="btn primaire" value="ok">Enregistrer</button>
    <button class="btn danger" type="button" id="suppr">Supprimer</button>
    <button class="btn" value="annuler" formnovalidate>Annuler</button></div></form>`;
  d.showModal();
  $('#suppr', d).onclick = async () => {
    if (!confirm('Supprimer « ' + t.titre + ' » de ta liste ?')) return;
    const copie = [...etat.biblio.titres];
    etat.biblio.titres = copie.filter(x => x.id !== t.id); d.close(); redessiner();
    try { await sauverBibliotheque('Suppression : ' + t.titre); toast('Supprimé'); }
    catch (e) { etat.biblio.titres = copie; redessiner(); toast(e.message, true); }
  };
  $('#f-edit', d).onsubmit = async e => {
    if (e.submitter?.value !== 'ok') return;
    const f = new FormData(e.target), avant = { ...t }, photo = photoLu(t);
    const nouveauLu = String(f.get('lu')).trim() === '' ? null : nombre(f.get('lu'));
    if (nouveauLu !== t.lu) t.maj_lu = new Date().toISOString();
    const urlSaisie = f.get('url').trim();
    t.titre = f.get('titre').trim() || t.titre; t.lu = String(f.get('lu')).trim() === '' ? null : nombre(f.get('lu')); t.url_lecture = urlSaisie; t.statut = f.get('statut');
    if (f.get('type') !== typeDe(t)) t.type = f.get('type') === 'autre' ? null : f.get('type');
    // Chapitre changé et lien laissé tel quel : le lien suit le nouveau chapitre (si on le connaît).
    if (nouveauLu !== avant.lu && nouveauLu != null && urlSaisie === avant.url_lecture) t.url_lecture = lienChapitre(t, nouveauLu) || urlSaisie;
    noterPrecedent(t, photo);
    redessiner();
    try { await sauverBibliotheque('Modification : ' + t.titre); toast('Enregistré'); }
    catch (er) { Object.assign(t, avant); redessiner(); toast(er.message, true); }
  };
}

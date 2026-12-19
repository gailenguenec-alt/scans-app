// Onglet 1 : Bibliothèque (grille de couvertures).
import { etat, sauverBibliotheque } from './store.js';
import { estNouveau, retard, nombre, urlSure, luInconnu } from './logique.js';
import { esc, $, couverture, toast, vide } from './outils.js';

let filtre = 'tous', recherche = '';
const STATUTS = { en_cours: 'En cours', pause: 'En pause', fini: 'Terminé' };

export function rendreBiblio(zone) {
  const liste = etat.biblio.titres.filter(t =>
    (filtre === 'tous' || t.statut === filtre) && t.titre.toLowerCase().includes(recherche.toLowerCase()));
  zone.innerHTML = `
    <div class="outils">
      <input id="rech" type="search" placeholder="Rechercher un titre" value="${esc(recherche)}" aria-label="Rechercher">
      <div class="puces" role="group" aria-label="Filtrer par statut">
        ${['tous', 'en_cours', 'pause', 'fini'].map(s => `<button class="puce" data-f="${s}" aria-pressed="${filtre === s}">${s === 'tous' ? 'Tous' : STATUTS[s]}</button>`).join('')}
      </div>
    </div>
    ${liste.length ? `<div class="grille">${liste.map(carte).join('')}</div>` : vide('📚', etat.biblio.titres.length ? 'Aucun titre ne correspond.' : 'Ta bibliothèque est vide. Va dans « Ajouter ».')}`;
  const rech = $('#rech', zone);
  rech.oninput = () => { recherche = rech.value; const pos = rech.selectionStart; rendreBiblio(zone); const n = $('#rech', zone); n.focus(); n.setSelectionRange(pos, pos); };
  zone.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filtre = b.dataset.f; rendreBiblio(zone); });
  zone.querySelectorAll('[data-act]').forEach(b => b.onclick = () => action(b.dataset.act, b.dataset.id, zone));
}

function carte(t) {
  const c = etat.chapitres.titres[t.id];
  const nouveau = estNouveau(t, c), n = retard(t, c);
  const inconnu = luInconnu(t);   // chapitre lu pas renseigné : jamais « Nouveau »
  const lien = urlSure(t.url_lecture);
  const anglais = c ? urlSure(c.url_dernier) : '';   // lien vers la sortie anglaise
  return `<article class="carte">
    <div class="couv-boite">${couverture(t)}
      ${nouveau ? `<span class="badge">+${n} EN</span>` : ''}
      <button class="mini" data-act="modifier" data-id="${esc(t.id)}" aria-label="Modifier ${esc(t.titre)}">✎</button>
    </div>
    <h3>${esc(t.titre)}</h3>
    <p class="jelis">${inconnu ? 'Chapitre lu ?' : 'Où j\'en suis : ch. ' + esc(t.lu)}</p>
    ${c && c.dernier != null ? `<p class="meta">Sorti en anglais : ch. ${esc(c.dernier)}${anglais ? ` · <a class="lien-en" href="${esc(anglais)}" target="_blank" rel="noopener noreferrer">Voir en anglais</a>` : ''}</p>` : ''}
    <div class="btns">
      ${lien ? `<a class="btn primaire" href="${esc(lien)}" target="_blank" rel="noopener noreferrer">Reprendre</a>` : `<span class="btn off">Pas de lien</span>`}
      ${inconnu ? '' : `<button class="btn" data-act="plus1" data-id="${esc(t.id)}" aria-label="Un chapitre de plus lu">+1 lu</button>`}
      ${(nouveau || (inconnu && c && c.dernier != null)) ? `<button class="btn" data-act="ajour" data-id="${esc(t.id)}">À jour</button>` : ''}
    </div></article>`;
}

async function action(act, id, zone) {
  const t = etat.biblio.titres.find(x => x.id === id); if (!t) return;
  if (act === 'modifier') return ouvrirEdition(t, zone);
  if (act === 'plus1') t.lu = Math.round((nombre(t.lu) + 1) * 100) / 100;
  if (act === 'ajour') { const c = etat.chapitres.titres[id]; if (c) t.lu = nombre(c.dernier); }
  rendreBiblio(zone);
  try { await sauverBibliotheque(`Lu : ${t.titre} ${t.lu}`); toast('Enregistré'); }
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
    const f = new FormData(e.target), avant = { ...t };
    t.titre = f.get('titre').trim() || t.titre; t.lu = String(f.get('lu')).trim() === '' ? null : nombre(f.get('lu')); t.url_lecture = f.get('url').trim(); t.statut = f.get('statut');
    rendreBiblio(zone);
    try { await sauverBibliotheque('Modification : ' + t.titre); toast('Enregistré'); }
    catch (er) { Object.assign(t, avant); rendreBiblio(zone); toast(er.message, true); }
  };
}

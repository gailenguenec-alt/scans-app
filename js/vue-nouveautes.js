// Onglet 2 : Nouveautés + « À vérifier à la main ».
import { etat } from './store.js';
import { dernierVF, dateVF, listeNouvellesVF, listeEnAvanceEN, retard, retardVF, urlSure, nouveauDepuis } from './logique.js';
import { depuisVisite } from './suivi.js';
import { esc, couverture, vide } from './outils.js';

export function rendreNouveautes(zone) {
  const chaps = etat.chapitres.titres, titres = etat.biblio.titres;
  const nouveaux = listeEnAvanceEN(titres, chaps), nouvellesVF = listeNouvellesVF(titres, chaps), depuis = depuisVisite();
  const neuf = t => nouveauDepuis(t, chaps[t.id], depuis) ? ' <span class="nouv">nouveau</span>' : '';
  const averifier = titres.filter(t => chaps[t.id]?.etat === 'a_verifier');
  zone.innerHTML = `
    <h2 class="titre-section">Nouvelle VF</h2>
    ${nouvellesVF.length ? `<ul class="liste">${nouvellesVF.map(t => {
      const c = chaps[t.id] || {}, lien = urlSure(c.url_vf) || urlSure(t.url_lecture);
      return `<li class="ligne"><div class="mini-couv">${couverture(t)}</div>
        <div class="ligne-txt"><b>${esc(t.titre)}${neuf(t)}</b><span class="jelis">Où j'en suis : ch. ${esc(t.lu)}</span><span>VF : ch. ${esc(dernierVF(c, t))} · <span class="vf-txt">+${retardVF(t, c)} VF</span> · ${esc(dateVF(c, t))}</span></div>
        ${lien ? `<a class="btn primaire" href="${esc(lien)}" target="_blank" rel="noopener noreferrer">Lire en VF</a>` : ''}</li>`; }).join('')}</ul>`
      : vide('🇫🇷', 'Pas de nouvelle VF pour le moment.')}
    <h2 class="titre-section">En avance en anglais</h2>
    <p class="meta">Chapitres sortis en anglais au-delà de là où tu en es. La VF peut arriver plus tard.</p>
    ${etat.chapitres.maj ? `<p class="meta">Dernière vérification : ${esc(new Date(etat.chapitres.maj).toLocaleString('fr-FR'))}</p>` : ''}
    ${nouveaux.length ? `<ul class="liste">${nouveaux.map(t => {
      const c = chaps[t.id], lien = urlSure(c.url_dernier);   // lien anglais seulement
      return `<li class="ligne"><div class="mini-couv">${couverture(t)}</div>
        <div class="ligne-txt"><b>${esc(t.titre)}${neuf(t)}</b><span class="jelis">Où j'en suis : ch. ${esc(t.lu)}</span><span>Sorti en anglais : ch. ${esc(c.dernier)} · +${retard(t, c)} EN · ${esc(c.date_dernier || '')}</span></div>
        ${lien ? `<a class="btn primaire" href="${esc(lien)}" target="_blank" rel="noopener noreferrer">Voir en anglais</a>` : ''}</li>`; }).join('')}</ul>`
      : '<p class="meta">Rien en avance en anglais.</p>'}
    <h2 class="titre-section">À vérifier à la main</h2>
    ${averifier.length ? `<ul class="liste">${averifier.map(t => {
      const lien = urlSure(t.source?.url) || urlSure(t.url_lecture);
      return `<li class="ligne"><div class="mini-couv">${couverture(t)}</div>
        <div class="ligne-txt"><b>${esc(t.titre)}</b><span>Le robot n'arrive pas à lire ce site (${esc(chaps[t.id].echecs)} échecs)</span></div>
        ${lien ? `<a class="btn" href="${esc(lien)}" target="_blank" rel="noopener noreferrer">Ouvrir</a>` : ''}</li>`; }).join('')}</ul>`
      : '<p class="meta">Rien à vérifier.</p>'}`;
}

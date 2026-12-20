// Onglet caché « Pas ouf » (adresse #/pasouf, pas dans la barre du bas) :
// les titres rangés avec 👎 et les idées écartées. On peut tout remettre.
import { etat, rangerPasOuf, remettreIdee } from './store.js';
import { pasOuf, ideesEcartees } from './logique.js';
import { esc, couverture, toast, vide } from './outils.js';
import { ouvrirEdition } from './vue-biblio.js';

export function rendrePasOuf(zone) {
  const titres = pasOuf(etat.biblio.titres), idees = ideesEcartees(etat.biblio);
  const redessiner = () => rendrePasOuf(zone);
  zone.innerHTML = `
    <a class="retour-biblio" href="#/biblio">‹ Ma bibliothèque</a>
    <div class="entete-pasouf"><img src="img/pasouf.webp" alt="" data-repli><h2>🙈 Pas ouf</h2></div>
    <p class="meta">Les scans que tu as mis de côté. Ils ne comptent plus nulle part. Rien n'est perdu : tu peux les remettre.</p>
    ${titres.length || idees.length ? '' : vide('🙈', 'Rien ici pour le moment.')}
    ${titres.length ? `<h2 class="titre-section">Mes titres (${titres.length})</h2><div class="grille">${titres.map(t => `
      <article class="carte"><div class="couv-boite">${couverture(t)}
        <button class="mini" data-modifier="${esc(t.id)}" aria-label="Modifier ${esc(t.titre)}">✎</button></div>
        <h3>${esc(t.titre)}</h3>
        <div class="btns"><button class="btn primaire" data-remettre="${esc(t.id)}">Remettre dans ma biblio</button></div></article>`).join('')}</div>` : ''}
    ${idees.length ? `<h2 class="titre-section">Idées écartées (${idees.length})</h2><div class="grille">${idees.map(e => `
      <article class="carte ecartee"><div class="couv-boite">${couverture(e)}</div>
        <h3>${esc(e.titre)}</h3>
        <div class="btns"><button class="btn primaire" data-idee="${esc(e.anilist_id)}">Remettre</button></div></article>`).join('')}</div>` : ''}`;

  zone.querySelectorAll('[data-modifier]').forEach(b => b.onclick = () => {
    const t = etat.biblio.titres.find(x => x.id === b.dataset.modifier); if (t) ouvrirEdition(t, zone, redessiner);
  });
  zone.querySelectorAll('[data-remettre]').forEach(b => b.onclick = async () => {
    const t = etat.biblio.titres.find(x => x.id === b.dataset.remettre); if (!t) return;
    const avant = { pas_ouf: t.pas_ouf, pas_ouf_le: t.pas_ouf_le };
    const enCours = rangerPasOuf(t, false); redessiner();
    try { await enCours; toast('Remis dans ta bibliothèque'); }
    catch (e) { Object.assign(t, avant); redessiner(); toast('Pas enregistré : ' + e.message, true); }
  });
  zone.querySelectorAll('[data-idee]').forEach(b => b.onclick = async () => {
    const avant = ideesEcartees(etat.biblio).slice();
    const enCours = remettreIdee(b.dataset.idee); redessiner();
    try { await enCours; toast('Idée remise. Elle reviendra dans « Idées » au prochain passage du robot.'); }
    catch (e) { etat.biblio.ecartes = avant; redessiner(); toast('Pas enregistré : ' + e.message, true); }
  });
}

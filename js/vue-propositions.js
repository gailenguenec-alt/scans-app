// Onglet 4 : Propositions.
import { etat, sauverBibliotheque } from './store.js';
import { nouvelId, urlSure } from './logique.js';
import { esc, couverture, toast, vide } from './outils.js';

export function rendreProps(zone) {
  const deja = new Set(etat.biblio.titres.map(t => t.anilist_id));
  const nom = id => etat.biblio.titres.find(t => t.id === id)?.titre;
  const liste = (etat.propositions.liste || []).filter(p => !deja.has(p.anilist_id));
  zone.innerHTML = liste.length ? `<div class="grille">${liste.map(p => {
    const pq = (p.parce_que || []).map(nom).filter(Boolean);
    const lien = urlSure(p.lien) || `https://anilist.co/manga/${encodeURIComponent(p.anilist_id)}`;
    return `<article class="carte"><div class="couv-boite">${couverture(p)}${p.score ? `<span class="badge score">★ ${esc(p.score)}</span>` : ''}</div>
      <h3>${esc(p.titre)}</h3><p class="meta">${esc((p.genres || []).join(' · '))}</p>
      ${pq.length ? `<p class="parce">Parce que tu lis ${esc(pq.join(', '))}</p>` : ''}
      <div class="btns"><button class="btn primaire" data-ajout="${esc(p.anilist_id)}">Ajouter à ma liste</button>
      <a class="btn" href="${esc(lien)}" target="_blank" rel="noopener noreferrer">AniList</a></div></article>`; }).join('')}</div>`
    : vide('✨', 'Pas de proposition pour le moment. Le robot en prépare chaque jour.');
  zone.querySelectorAll('[data-ajout]').forEach(b => b.onclick = async () => {
    const p = liste.find(x => String(x.anilist_id) === b.dataset.ajout); if (!p) return;
    const titre = { id: nouvelId(), titre: p.titre, url_lecture: '', site: '', lu: 0, statut: 'en_cours', anilist_id: p.anilist_id,
      mangadex_id: null, couverture: p.couverture || '', genres: p.genres || [], tags: [], ajoute: new Date().toISOString().slice(0, 10), source: { type: 'auto', url: '' } };
    etat.biblio.titres.push(titre); rendreProps(zone);
    try { await sauverBibliotheque('Ajout : ' + p.titre); toast('Ajouté. Ajoute un lien de lecture via ✎.'); }
    catch (e) { etat.biblio.titres.pop(); rendreProps(zone); toast(e.message, true); }
  });
}

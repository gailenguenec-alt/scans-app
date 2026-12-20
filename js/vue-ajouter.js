// Onglet 5 : Ajouter un titre.
import { etat, sauverBibliotheque } from './store.js';
import { devinerSite, devinerTitre, nouvelId, nombre, urlSure } from './logique.js';
import { chercherAniList } from './anilist.js';
import { esc, $, toast, couverture } from './outils.js';
import { TYPES, genreFr } from './categories.js';

let brouillon = null; // titre en cours de saisie (garde les champs si on change d'onglet)

export function rendreAjouter(zone) {
  brouillon ||= { titre: '', url: '', site: '', lu: 0, statut: 'en_cours', choix: null, resultats: [] };
  const b = brouillon;
  zone.innerHTML = `<form class="formulaire" id="f-ajout" autocomplete="off">
    <label>Lien d'un chapitre ou de la page du titre<input name="url" type="url" inputmode="url" placeholder="https://…" value="${esc(b.url)}"></label>
    <label>Titre<input name="titre" required value="${esc(b.titre)}"></label>
    <button class="btn large" type="button" id="chercher">🔎 Chercher sur AniList</button>
    <div id="resultats">${b.resultats.map((r, i) => `<button type="button" class="ligne bouton ${b.choix === i ? 'choisi' : ''}" data-r="${i}">
      <div class="mini-couv">${couverture(r)}</div><div class="ligne-txt"><b>${esc(r.titre)}</b><span>${r.type ? esc(TYPES[r.type].drapeau + ' ' + TYPES[r.type].nom + ' · ') : ''}${esc(r.genres.map(genreFr).join(' · '))}</span></div>${b.choix === i ? '<span>✓</span>' : ''}</button>`).join('')}</div>
    <label>Dernier chapitre lu<input name="lu" inputmode="decimal" value="${esc(b.lu)}"></label>
    <label>Statut<select name="statut"><option value="en_cours">En cours</option><option value="pause">En pause</option><option value="fini">Terminé</option></select></label>
    <button class="btn primaire large" type="submit">Enregistrer</button></form>`;
  const f = $('#f-ajout', zone); f.statut.value = b.statut;
  const lire = () => { b.url = f.url.value; b.titre = f.titre.value; b.lu = f.lu.value; b.statut = f.statut.value; };
  f.addEventListener('input', lire);
  // Quand on colle un lien : on devine le site et le titre.
  f.url.addEventListener('change', () => { if (!f.titre.value.trim()) { f.titre.value = devinerTitre(f.url.value); } lire(); });
  $('#chercher', zone).onclick = async () => {
    lire(); const q = b.titre.trim() || devinerTitre(b.url); if (!q) return toast('Écris un titre à chercher', true);
    $('#resultats', zone).innerHTML = '<p class="meta">Recherche…</p>';
    try { b.resultats = await chercherAniList(q); b.choix = null; if (!b.resultats.length) toast('Aucun résultat'); }
    catch (e) { b.resultats = []; toast(e.message, true); }
    rendreAjouter(zone);
  };
  zone.querySelectorAll('[data-r]').forEach(el => el.onclick = () => {
    lire(); b.choix = Number(el.dataset.r); b.titre = b.resultats[b.choix].titre; rendreAjouter(zone);
  });
  f.onsubmit = async e => {
    e.preventDefault(); lire();
    const r = b.choix != null ? b.resultats[b.choix] : null;
    const url = b.url.trim();
    if (url && !urlSure(url)) return toast('Le lien doit commencer par https://', true);
    const titre = { id: nouvelId(), titre: b.titre.trim(), url_lecture: url, site: devinerSite(url), lu: String(b.lu).trim() === '' ? null : nombre(b.lu), statut: b.statut,
      anilist_id: r?.anilist_id ?? null, type: r?.type ?? null, mangadex_id: null, couverture: r?.couverture || '', genres: r?.genres || [], tags: r?.tags || [],
      ajoute: new Date().toISOString().slice(0, 10), source: { type: 'auto', url } };
    etat.biblio.titres.push(titre);
    try { await sauverBibliotheque('Ajout : ' + titre.titre); toast('Ajouté à ta bibliothèque'); brouillon = null; location.hash = '#/biblio'; }
    catch (er) { etat.biblio.titres.pop(); toast(er.message, true); }
  };
}

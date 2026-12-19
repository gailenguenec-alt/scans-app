// Mise à jour presque sans rien taper : on reçoit un lien (menu « Partager » d'Android
// ou bouton « Coller le lien »), on le lit comme du texte (lien.js) et on met la bibliothèque à jour.
// Aucune requête vers le site de lecture : seul AniList est appelé, pour la couverture d'une nouvelle série.
import { etat, definirLu, sauverBibliotheque, photoLu, noterPrecedent } from './store.js';
import { analyserLien, premiereUrl, trouverTitre } from './lien.js';
import { nombre, luInconnu, nouvelId, urlSure, lienARepare } from './logique.js';
import { chercherAniList } from './anilist.js';
import { esc, $, toast } from './outils.js';

let rafraichir = () => {};
export const initPartage = f => { rafraichir = f; };

const arrondi = n => Math.round(n * 100) / 100;

// Zone d'affichage de la question (sous le bandeau, au-dessus de la vue).
function question(html) {
  const z = $('#partage'); z.innerHTML = html; z.hidden = false;
  return { z, fermer: () => { z.hidden = true; z.innerHTML = ''; } };
}
const champNumero = (id = 'p-num') => `<div class="suivi-champ"><input id="${id}" inputmode="decimal" placeholder="Autre numéro" aria-label="Numéro du chapitre"><button class="btn" id="p-ok">Valider</button></div>`;

// Enregistre : chapitre lu + lien de lecture, puis message.
async function noter(t, chapitre, lien, lienEstFiche) {
  const avant = photoLu(t);   // pour le bouton « Lien d'avant »
  if (lien && (!lienEstFiche || !t.url_lecture || lienARepare(t))) t.url_lecture = lien;
  const envoi = chapitre != null ? definirLu(t, chapitre, undefined, avant) : (noterPrecedent(t, avant), sauverBibliotheque('Lien : ' + t.titre));
  rafraichir();
  try { await envoi; toast(chapitre != null ? `Ch. ${chapitre} de ${t.titre} enregistré` : 'Lien enregistré'); }
  catch (e) { toast('Pas enregistré : ' + e.message, true); }
}

// Point d'entrée : texte = un lien, ou un texte qui en contient un.
export async function traiterLien(texte) {
  const url = premiereUrl(texte);
  const a = analyserLien(url);
  if (!a) return toast(url ? 'Lien non reconnu (Scan-Manga, Aniverse…)' : 'Aucun lien trouvé', true);
  const fiche = a.chapitre == null && !/\/read\//.test(a.lien) && !/lecture-en-ligne/.test(a.lien);   // page de présentation, pas une lecture
  const t = trouverTitre(etat.biblio.titres, a);
  if (!t) return proposerAjout(a);
  if (a.chapitre != null) {
    if (luInconnu(t) || a.chapitre > nombre(t.lu)) return noter(t, a.chapitre, a.lien, false);
    // Chapitre plus ancien ou égal à celui déjà lu : on demande avant de reculer.
    const { z, fermer } = question(`<p><b>Tu es déjà au ch. ${esc(t.lu)} de ${esc(t.titre)}. Mettre le ch. ${esc(a.chapitre)} ?</b></p>
      <div class="btns"><button class="btn primaire" id="p-oui">Oui</button><button class="btn" id="p-non">Non</button></div>`);
    $('#p-oui', z).onclick = () => { fermer(); noter(t, a.chapitre, a.lien, false); };
    $('#p-non', z).onclick = fermer;
    return;
  }
  // Chapitre inconnu (Aniverse…) : on propose le suivant, ou un autre numéro.
  const suivant = luInconnu(t) ? null : arrondi(nombre(t.lu) + 1);
  const { z, fermer } = question(`<p><b>${suivant != null ? `Chapitre ${esc(suivant)} de ${esc(t.titre)} ?` : `Tu en es à quel chapitre de ${esc(t.titre)} ?`}</b></p>
    ${suivant != null ? '<div class="btns"><button class="btn primaire" id="p-oui">Oui</button></div>' : ''}${champNumero()}
    <div class="btns"><button class="btn" id="p-non">Annuler</button></div>`);
  if (suivant != null) $('#p-oui', z).onclick = () => { fermer(); noter(t, suivant, a.lien, fiche); };
  $('#p-ok', z).onclick = () => {
    const v = nombre($('#p-num', z).value);
    if (!(v > 0)) return toast('Écris un numéro de chapitre', true);
    fermer(); noter(t, v, a.lien, fiche);
  };
  $('#p-non', z).onclick = fermer;
}

// Série absente de la bibliothèque : on propose de l'ajouter (couverture via AniList).
function proposerAjout(a) {
  const { z, fermer } = question(`<p><b>Ajouter ${esc(a.serie)}${a.chapitre != null ? ` (ch. ${esc(a.chapitre)})` : ''} ?</b></p>
    ${a.chapitre == null ? champNumero('p-num') : ''}
    <div class="btns"><button class="btn primaire" id="p-oui">Ajouter</button><button class="btn" id="p-non">Annuler</button></div>`);
  $('#p-non', z).onclick = fermer;
  const ajouter = async () => {
    let lu = a.chapitre;
    if (lu == null) { const v = $('#p-num', z).value.trim(); lu = v === '' ? null : nombre(v); }
    fermer();
    let r = null;
    try { r = (await chercherAniList(a.serie))[0] || null; } catch { /* sans couverture, ce n'est pas grave */ }
    const titre = { id: nouvelId(), titre: a.serie, url_lecture: urlSure(a.lien), site: a.site, lu, statut: 'en_cours',
      anilist_id: r?.anilist_id ?? null, mangadex_id: null, couverture: r?.couverture || '', genres: r?.genres || [], tags: r?.tags || [],
      ajoute: new Date().toISOString().slice(0, 10), source: { type: 'auto', url: a.lien }, maj_lu: new Date().toISOString() };
    etat.biblio.titres.push(titre); rafraichir();
    try { await sauverBibliotheque('Ajout : ' + titre.titre); toast(`${titre.titre} ajouté${lu != null ? ' (ch. ' + lu + ')' : ''}`); }
    catch (e) { etat.biblio.titres.pop(); rafraichir(); toast(e.message, true); }
  };
  $('#p-oui', z).onclick = ajouter;
}

// Au démarrage : lien reçu par le menu « Partager » (?partage=1&url=…).
export function lirePartage() {
  const p = new URLSearchParams(location.search);
  if (!p.has('partage')) return;
  const texte = p.get('url') || premiereUrl(p.get('text'), p.get('title')) || '';
  history.replaceState(null, '', location.pathname + location.hash);   // adresse propre
  traiterLien(texte);
}

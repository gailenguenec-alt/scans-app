// Petites fonctions « pures » (sans écran) : faciles à tester avec node.

// Convertit en nombre (accepte "120.5" ou "120,5"). Renvoie 0 si invalide.
export function nombre(x) {
  const n = parseFloat(String(x ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

// Chapitre lu inconnu : lu est null (ou absent). On ne peut alors pas dire « Nouveau ».
export function luInconnu(titre) { return titre.lu == null || titre.lu === ''; }

// Règle unique : « Nouveau » si dernier > lu (jamais si le chapitre lu est inconnu).
export function estNouveau(titre, chap) {
  if (luInconnu(titre)) return false;
  if (!chap || chap.dernier == null) return false;
  return nombre(chap.dernier) > nombre(titre.lu);
}

// Nombre de chapitres de retard (120.5 - 118 = 2.5 -> 3 chapitres).
export function retard(titre, chap) {
  if (!estNouveau(titre, chap)) return 0;
  return Math.ceil(nombre(chap.dernier) - nombre(titre.lu));
}

// Garde seulement les liens http(s) : évite les liens « javascript: ».
export function urlSure(u) {
  try { const x = new URL(u); return (x.protocol === 'https:' || x.protocol === 'http:') ? x.href : ''; }
  catch { return ''; }
}

// Devine le nom du site (domaine sans « www. »).
export function devinerSite(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

// Devine le titre depuis le dernier morceau « parlant » de l'URL.
export function devinerTitre(url) {
  let u; try { u = new URL(url); } catch { return ''; }
  const morceaux = u.pathname.split('/').filter(Boolean)
    .filter(m => !/^(manga|manhwa|series?|serie|comic|webtoon|title|titles|read|chapter|chapitre|ch|c)$/i.test(m))
    .filter(m => !/^(chapter|chapitre|ch)[-_]?\d/i.test(m) && !/^\d+(\.\d+)?$/.test(m));
  let slug = morceaux[morceaux.length - 1] || '';
  slug = decodeURIComponent(slug).replace(/\.(html?|php)$/i, '').replace(/[-_]+/g, ' ')
    .replace(/\b\d{5,}\b/g, '').replace(/\s+/g, ' ').trim();
  return slug.replace(/\b\p{L}/gu, c => c.toUpperCase());
}

// Identifiant simple et unique pour un nouveau titre.
export function nouvelId() {
  return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
}

// Titres avec nouveaux chapitres, du plus récent au plus ancien.
export function listeNouveautes(titres, chaps) {
  return titres.filter(t => estNouveau(t, chaps[t.id]))
    .sort((a, b) => String(chaps[b.id].date_dernier || '').localeCompare(String(chaps[a.id].date_dernier || '')));
}

// Couleur de dégradé stable à partir d'un texte (pour les couvertures manquantes).
export function teinte(texte) {
  let h = 0; for (const c of String(texte)) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

// Encodage UTF-8 <-> base64 (pour l'API GitHub).
export function versBase64(texte) {
  const octets = new TextEncoder().encode(texte); let s = '';
  octets.forEach(o => s += String.fromCharCode(o)); return btoa(s);
}
export function depuisBase64(b64) {
  const s = atob(b64.replace(/\s/g, '')); const o = Uint8Array.from(s, c => c.charCodeAt(0));
  return new TextDecoder().decode(o);
}

// ---------- VF d'abord (le robot ajoute dernier_vf / date_vf / url_vf quand il trouve du français) ----------

// Dernier chapitre français connu (nombre) ou null s'il n'y en a pas.
// Priorité : Scan-Manga (titre.dernier_vf_site, lu par le script Safari), sinon MangaDex (chap.dernier_vf).
export function dernierVF(chap, titre) {
  const vide = v => v == null || v === '';
  if (titre && !vide(titre.dernier_vf_site)) return nombre(titre.dernier_vf_site);
  if (!chap || vide(chap.dernier_vf)) return null;
  return nombre(chap.dernier_vf);
}
// Date de la dernière VF, de la même source que dernierVF.
export function dateVF(chap, titre) {
  if (titre && titre.dernier_vf_site != null && titre.dernier_vf_site !== '') return titre.date_vf_site || '';
  return (chap && chap.date_vf) || '';
}

// Lien direct vers le chapitre n de Scan-Manga (ou '' si on ne connaît pas son id).
// n = 65 -> .../Death-Penalty-Chapitre-65-FR_550385.html ; 28.3 -> ...-Chapitre-28-3-FR_...
export function lienChapitre(titre, n) {
  if (!titre || !titre.sm_slug || !titre.sm_ids || n == null || n === '') return '';
  const cle = String(nombre(n));
  const id = titre.sm_ids[cle];
  if (!id) return '';
  return `https://www.scan-manga.com/lecture-en-ligne/${titre.sm_slug}-Chapitre-${cle.replace('.', '-')}-FR_${id}.html`;
}

// Nouvelle VF : un chapitre français plus récent que le dernier lu (jamais si lu inconnu).
export function nouveauVF(titre, chap) {
  const vf = dernierVF(chap, titre);
  return vf != null && !luInconnu(titre) && vf > nombre(titre.lu);
}

export function retardVF(titre, chap) {
  return nouveauVF(titre, chap) ? Math.ceil(dernierVF(chap, titre) - nombre(titre.lu)) : 0;
}

// Badge de la carte : VF en priorité (vert), sinon EN discret, sinon rien.
// Renvoie { type: 'VF'|'EN'|null, n, texte }.
export function badge(titre, chap) {
  if (nouveauVF(titre, chap)) { const n = retardVF(titre, chap); return { type: 'VF', n, texte: `+${n} VF` }; }
  if (estNouveau(titre, chap)) { const n = retard(titre, chap); return { type: 'EN', n, texte: `+${n} EN` }; }
  return { type: null, n: 0, texte: '' };
}

// Valeur de « À jour VF » : le dernier chapitre français, ou null si pas de VF (bouton absent).
export function valeurAJourVF(chap, titre) { return dernierVF(chap, titre); }
// Le bouton « À jour VF » s'affiche s'il y a de la VF à rattraper (ou si lu est inconnu).
export function peutAJourVF(titre, chap) {
  return dernierVF(chap, titre) != null && (nouveauVF(titre, chap) || luInconnu(titre));
}

// Nouvelles VF, la plus récente d'abord.
export function listeNouvellesVF(titres, chaps) {
  return titres.filter(t => nouveauVF(t, chaps[t.id]))
    .sort((a, b) => dateVF(chaps[b.id], b).localeCompare(dateVF(chaps[a.id], a)));
}
// En avance en anglais seulement (ceux qui ont déjà une nouvelle VF sont dans l'autre section).
export function listeEnAvanceEN(titres, chaps) {
  return listeNouveautes(titres, chaps).filter(t => !nouveauVF(t, chaps[t.id]));
}

// « Nouveau depuis ta dernière visite » : date (AAAA-MM-JJ…) strictement après le jour de la visite.
export function apres(date, depuis) {
  if (!date || !depuis) return false;
  return String(date).slice(0, 10) > String(depuis).slice(0, 10);
}
export function nouveauDepuis(titre, chap, depuis) {
  chap = chap || {};
  return (nouveauVF(titre, chap) && apres(dateVF(chap, titre), depuis)) || (estNouveau(titre, chap) && apres(chap.date_dernier, depuis));
}
// Nombre affiché sur la pastille : nouvelles VF + sorties EN arrivées depuis la dernière visite.
export function compteurPastille(titres, chaps, depuis) {
  return titres.filter(t => nouveauVF(t, chaps[t.id]) || (estNouveau(t, chaps[t.id]) && apres(chaps[t.id].date_dernier, depuis))).length;
}

// ---------- Tri de la bibliothèque ----------
// Écart = chapitres de retard (VF si elle existe, sinon anglais).
export function ecart(titre, chap) {
  if (luInconnu(titre)) return 0;
  const vf = dernierVF(chap, titre);
  if (vf != null) return Math.max(0, vf - nombre(titre.lu));
  return retard(titre, chap);
}
// mode : 'recent' (lu récemment), 'ecart' (plus gros écart), 'az'. Ne modifie pas la liste d'origine.
export function trier(titres, chaps, mode) {
  const az = (a, b) => a.titre.localeCompare(b.titre, 'fr', { sensitivity: 'base' });
  const l = [...titres];
  if (mode === 'az') return l.sort(az);
  if (mode === 'ecart') return l.sort((a, b) => ecart(b, chaps[b.id]) - ecart(a, chaps[a.id]) || az(a, b));
  // récent : maj_lu la plus récente d'abord, ceux sans date à la fin
  return l.sort((a, b) => String(b.maj_lu || '').localeCompare(String(a.maj_lu || '')) || az(a, b));
}

// ---------- Liens à réparer ----------
// Le robot met parfois une recherche Google à la place du vrai lien Scan-Manga.
export function lienARepare(titre) { return /google\.[a-z.]+\/search/i.test(String(titre.url_lecture || '')); }

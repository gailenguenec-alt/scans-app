// Analyse d'un lien collé ou partagé. Fonctions PURES : aucune requête réseau.
// On lit seulement le texte de l'adresse (jamais la page elle-même).

// « I-m-a-Villain » -> « I'm a Villain » ; « Duke-s-Third » -> « Duke's Third ».
export function titreLisible(slug) {
  let s = decodeURIComponent(slug).replace(/\.html?$/i, '').replace(/[_]+/g, '-');
  s = s.replace(/-(s|m|t|d|re|ll|ve)(?=-|$)/gi, "'$1");   // contractions anglaises
  s = s.replace(/-+/g, ' ').trim();
  if (s !== s.toLowerCase()) return s;   // majuscules déjà présentes (Scan-Manga) : on garde
  return s.replace(/(^|\s)(\p{L})/gu, (m, a, c) => a + c.toUpperCase());   // slug tout en minuscules (Aniverse)
}

// Texte simplifié pour comparer : minuscules, sans accents ni ponctuation.
export const normaliser = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

const num = s => (s == null ? null : Number(String(s).replace('-', '.')));

// Retourne { site, serie, slug, chapitre, lien } ou null si le lien n'est pas reconnu.
export function analyserLien(url) {
  let u; try { u = new URL(String(url).trim()); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const hote = u.hostname.replace(/^(www|m)\./, '');
  const chemin = decodeURIComponent(u.pathname);
  const fait = (site, slug, chapitre) => slug ? { site, serie: titreLisible(slug), slug, chapitre, lien: u.href } : null;
  let m;
  if (hote === 'scan-manga.com') {
    if ((m = chemin.match(/\/lecture-en-ligne\/(.+)-Chapitre-(\d+(?:-\d+)?)-FR_\d+\.html$/i))) return fait('scan-manga.com', m[1], num(m[2]));
    if ((m = chemin.match(/^\/\d+(?:-\d+)?\/(.+)\.html$/i))) return fait('scan-manga.com', m[1], null);
    return null;
  }
  if (hote === 'aniverse.fr') {
    if ((m = chemin.match(/^\/read\/([^/]+)\/[0-9a-f-]{8,}/i))) return fait('aniverse.fr', m[1], null);
    if ((m = chemin.match(/^\/manga\/([^/]+)/i))) return fait('aniverse.fr', m[1], null);
    return null;
  }
  // Autres sites : on cherche un morceau de chemin « série » et un numéro de chapitre éventuel.
  if (/phenixscans|manga-scantrad|anime-sama|webtoons\.com/.test(hote)) {
    const morceaux = chemin.split('/').filter(Boolean);
    const ch = chemin.match(/(?:chapitre|chapter|episode|scan)[-_/ ]?(\d+(?:[.-]\d+)?)/i);
    const inutiles = /^(fr|en|manga|manhwa|catalogue|series?|serie|title|titles|read|lire|scan|vf|vostfr|chapitre?s?|chapter|episode|viewer|list|genre|[a-z]{2})$/i;
    let slug;
    if (hote.includes('webtoons')) { const p = /^[a-z]{2}$/i.test(morceaux[0]) ? morceaux.slice(1) : morceaux; slug = p[1]; }   // /fr/genre/serie/...
    else slug = morceaux.filter(p => !inutiles.test(p) && !/^(chapitre|chapter|episode|scan)[-_]?\d/i.test(p) && !/^\d+(\.\d+)?$/.test(p))[0];
    return fait(hote, slug, ch ? num(ch[1]) : null);
  }
  return null;
}

// Première adresse http(s) trouvée dans un texte (partage Android : « Titre https://… »).
export function premiereUrl(...textes) {
  for (const t of textes) { const m = String(t || '').match(/https?:\/\/[^\s<>"']+/i); if (m) return m[0]; }
  return '';
}

// Retrouve le titre de la bibliothèque qui correspond à l'analyse (ou null).
export function trouverTitre(titres, a) {
  if (!a) return null;
  const cible = normaliser(a.slug);
  const proche = (x, y) => {
    if (!x || !y) return false;
    if (x === y) return true;
    const [c, l] = x.length < y.length ? [x, y] : [y, x];
    return c.length >= 8 && l.includes(c) && c.length / l.length >= 0.7;   // tolérance : « …Chapitre » en trop, etc.
  };
  const slugDe = lien => { const b = analyserLien(lien); return b ? normaliser(b.slug) : ''; };
  return titres.find(t => proche(normaliser(t.titre), cible) || proche(slugDe(t.url_lecture), cible) || proche(slugDe(t.source?.url), cible)) || null;
}

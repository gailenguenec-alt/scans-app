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

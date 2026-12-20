// Catégories de scans (type selon le pays d'origine) et genres en français.
// Le robot remplit titre.type chaque jour (AniList, puis MangaUpdates en secours).

export const TYPES = {
  manhwa: { nom: 'Manhwa', pays: 'Corée du Sud', drapeau: '🇰🇷', couleur: '#4c8dff',
    texte: 'BD coréenne. Presque toujours en couleur et en défilement vertical (format webtoon, pensé pour le téléphone). Se lit de haut en bas. Beaucoup de fantasy, de « régression » et de héros qui montent en niveau.' },
  manga: { nom: 'Manga', pays: 'Japon', drapeau: '🇯🇵', couleur: '#ff5c6c',
    texte: 'BD japonaise. Souvent en noir et blanc, en pages comme un livre, et se lit de droite à gauche. Sort d\'abord dans des magazines, puis en tomes.' },
  manhua: { nom: 'Manhua', pays: 'Chine', drapeau: '🇨🇳', couleur: '#f5b942',
    texte: 'BD chinoise (ou de Taïwan, Hong Kong). En couleur, souvent en défilement vertical comme le manhwa. Beaucoup de cultivation (arts martiaux, immortels), de système et de réincarnation.' },
  autre: { nom: 'Autre', pays: 'Inconnu', drapeau: '❔', couleur: '#9d97bd',
    texte: 'Le robot n\'a pas encore trouvé le pays. Tu peux choisir la catégorie avec ✎ sur la carte.' },
};

// Catégorie d'un titre : « autre » si inconnue.
export function typeDe(t) { return TYPES[t?.type] ? t.type : 'autre'; }

// Nombre de titres par catégorie (« tous » compris).
export function compterTypes(titres) {
  const n = { tous: titres.length, manhwa: 0, manga: 0, manhua: 0, autre: 0 };
  titres.forEach(t => n[typeDe(t)]++);
  return n;
}

// Genres AniList -> français.
const GENRES = {
  Action: 'Action', Adventure: 'Aventure', Comedy: 'Comédie', Drama: 'Drame', Ecchi: 'Ecchi', Fantasy: 'Fantasy',
  Horror: 'Horreur', 'Mahou Shoujo': 'Magical girl', Mecha: 'Mecha', Music: 'Musique', Mystery: 'Mystère',
  Psychological: 'Psychologique', Romance: 'Romance', 'Sci-Fi': 'Science-fiction', 'Slice of Life': 'Tranche de vie',
  Sports: 'Sport', Supernatural: 'Surnaturel', Thriller: 'Thriller',
};
export const genreFr = g => GENRES[g] || g;

// Genres présents dans la liste, du plus fréquent au plus rare : [[genre, nombre], …].
export function genresPresents(titres) {
  const n = {};
  titres.forEach(t => (t.genres || []).forEach(g => n[g] = (n[g] || 0) + 1));
  return Object.entries(n).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

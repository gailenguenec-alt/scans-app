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

// Emoji des genres (pour les puces).
const EMOJI_GENRE = { Action: '💥', Adventure: '🧭', Comedy: '😂', Drama: '🎭', Ecchi: '🔥', Fantasy: '🧙', Horror: '👻', 'Mahou Shoujo': '🪄',
  Mecha: '🤖', Music: '🎵', Mystery: '🕵️', Psychological: '🧠', Romance: '💗', 'Sci-Fi': '🚀', 'Slice of Life': '☕', Sports: '⚽',
  Supernatural: '🔮', Thriller: '😱' };
export const genreEmoji = g => EMOJI_GENRE[g] || '🏷️';

// ---------- Thèmes (regroupent les tags AniList, en anglais, de t.tags) ----------
// Les tags de forme (Full Color, Long Strip, Male Protagonist, Heterosexual…) ne sont dans aucun thème : ils sont ignorés.
// L'ordre de cette liste sert aussi à choisir les étiquettes de la carte (les premiers thèmes d'un titre).
export const THEMES = {
  isekai:       { emoji: '🌀', nom: 'Isekai', tags: ['Isekai'] },
  regression:   { emoji: '🔄', nom: 'Régression / temps', tags: ['Age Regression', 'Time Manipulation', 'Time Skip'] },
  reincarnation:{ emoji: '👼', nom: 'Réincarnation', tags: ['Reincarnation'] },
  vengeance:    { emoji: '😤', nom: 'Vengeance', tags: ['Revenge'] },
  murim:        { emoji: '🥋', nom: 'Arts martiaux / Murim', tags: ['Martial Arts', 'Wuxia'] },
  cultivation:  { emoji: '🧘', nom: 'Cultivation', tags: ['Cultivation'] },
  donjons:      { emoji: '🏰', nom: 'Donjons & tours', tags: ['Dungeon'] },
  systeme:      { emoji: '🎮', nom: 'Système / jeu vidéo', tags: ['Video Games', 'Virtual World', 'Death Game'] },
  magie:        { emoji: '🪄', nom: 'Magie', tags: ['Magic'] },
  epee:         { emoji: '⚔️', nom: 'Combat à l\'épée', tags: ['Swordplay'] },
  demons:       { emoji: '😈', nom: 'Démons', tags: ['Demons'] },
  dragons:      { emoji: '🐉', nom: 'Dragons', tags: ['Dragons'] },
  dieux:        { emoji: '✨', nom: 'Dieux', tags: ['Gods'] },
  academie:     { emoji: '🏫', nom: 'Académie', tags: ['School'] },
  pouvoirs:     { emoji: '🦸', nom: 'Super-pouvoirs', tags: ['Super Power'] },
  urbaine:      { emoji: '🌆', nom: 'Fantasy urbaine', tags: ['Urban Fantasy'] },
  apocalypse:   { emoji: '☢️', nom: 'Apocalypse & survie', tags: ['Post-Apocalyptic', 'Survival'] },
  vampires:     { emoji: '🧛', nom: 'Vampires', tags: ['Vampire'] },
  necromancie:  { emoji: '💀', nom: 'Nécromancie', tags: ['Necromancy'] },
  royaute:      { emoji: '👑', nom: 'Royauté & politique', tags: ['Royal Affairs', 'Kingdom Management', 'Politics'] },
  heroine:      { emoji: '👩', nom: 'Héroïne', tags: ['Female Protagonist'] },
  antiheros:    { emoji: '😎', nom: 'Anti-héros', tags: ['Anti-Hero'] },
  harem:        { emoji: '💕', nom: 'Harem', tags: ['Female Harem', 'Male Harem', 'Harem'] },
  tragedie:     { emoji: '😢', nom: 'Tragédie', tags: ['Tragedy'] },
};
const TAG_VERS_THEME = {};
Object.entries(THEMES).forEach(([id, th]) => th.tags.forEach(tag => TAG_VERS_THEME[tag.toLowerCase()] = id));

// Thèmes d'un titre (identifiants, sans doublon), dans l'ordre de THEMES.
export function themesDe(t) {
  const ids = new Set((t?.tags || []).map(tag => TAG_VERS_THEME[String(tag).toLowerCase()]).filter(Boolean));
  return Object.keys(THEMES).filter(id => ids.has(id));
}
// Thèmes présents dans la liste, du plus fréquent au plus rare : [[id, nombre], …].
export function themesPresents(titres) {
  const n = {};
  titres.forEach(t => themesDe(t).forEach(id => n[id] = (n[id] || 0) + 1));
  return Object.entries(n).sort((a, b) => b[1] - a[1] || THEMES[a[0]].nom.localeCompare(THEMES[b[0]].nom, 'fr'));
}

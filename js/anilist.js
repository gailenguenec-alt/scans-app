// Recherche AniList (API GraphQL publique, sans clé).
const REQUETE = `query($q:String){Page(perPage:6){media(search:$q,type:MANGA,sort:SEARCH_MATCH){
 id title{romaji english} coverImage{large} genres tags{name rank} siteUrl countryOfOrigin}}}`;

export async function chercherAniList(texte) {
  let rep;
  try {
    rep = await fetch('https://graphql.anilist.co', { method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: REQUETE, variables: { q: texte } }) });
  } catch { throw new Error('AniList injoignable (hors ligne ?).'); }
  if (!rep.ok) throw new Error('AniList a répondu une erreur (' + rep.status + ').');
  const j = await rep.json();
  return (j.data?.Page?.media || []).map(m => ({
    anilist_id: m.id,
    titre: m.title.english || m.title.romaji,
    couverture: m.coverImage?.large || '',
    genres: m.genres || [],
    tags: (m.tags || []).filter(t => t.rank >= 60).slice(0, 8).map(t => t.name),
    type: { KR: 'manhwa', JP: 'manga', CN: 'manhua', TW: 'manhua', HK: 'manhua' }[m.countryOfOrigin] || null,
    lien: m.siteUrl }));
}

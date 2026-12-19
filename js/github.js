// Accès à l'API GitHub Contents du dépôt privé (données). Le jeton vient de localStorage.
import { versBase64, depuisBase64 } from './logique.js';

const CLE = 'scans.reglages';
export function lireReglages() {
  try { return { jeton: '', proprio: '', depot: 'scans-data', ...JSON.parse(localStorage.getItem(CLE) || '{}') }; }
  catch { return { jeton: '', proprio: '', depot: 'scans-data' }; }
}
export function ecrireReglages(r) { localStorage.setItem(CLE, JSON.stringify(r)); }
export function effacerReglages() { localStorage.removeItem(CLE); }
export function connecte() { const r = lireReglages(); return !!(r.jeton && r.proprio && r.depot); }

// Erreur avec un message clair en français.
export class ErreurGitHub extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function messagePour(status) {
  if (status === 401) return 'Jeton refusé ou expiré. Crée un nouveau jeton et colle-le dans Réglages.';
  if (status === 403) return 'Accès refusé (droits du jeton ou limite atteinte). Vérifie les droits « Contents » du jeton.';
  if (status === 404) return 'Fichier ou dépôt introuvable. Vérifie le propriétaire et le nom du dépôt.';
  if (status === 409 || status === 422) return 'Le fichier a changé ailleurs. Recharge la page puis réessaie.';
  return 'Erreur GitHub (' + status + ').';
}

async function appel(chemin, options = {}, raw = false) {
  const r = lireReglages();
  if (!r.jeton || !r.proprio) throw new ErreurGitHub(401, 'Aucun jeton : va dans Réglages.');
  const url = `https://api.github.com/repos/${encodeURIComponent(r.proprio)}/${encodeURIComponent(r.depot)}/contents/${chemin.split('/').map(encodeURIComponent).join('/')}`;
  let rep;
  try {
    rep = await fetch(url, { ...options, headers: {
      Authorization: 'Bearer ' + r.jeton,
      Accept: raw ? 'application/vnd.github.raw' : 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28', ...(options.headers || {}) } });
  } catch { throw new ErreurGitHub(0, 'Pas de connexion à GitHub (hors ligne ?).'); }
  if (!rep.ok) throw new ErreurGitHub(rep.status, messagePour(rep.status));
  return rep;
}

// Lit un fichier JSON : renvoie { data, sha }. Renvoie null si le fichier n'existe pas.
// Si le fichier est absent ET que le dépôt est introuvable (mauvais nom, jeton sans accès), on lève
// une erreur claire au lieu de montrer une bibliothèque vide en silence.
export async function lireJson(chemin) {
  let rep;
  try { rep = await appel(chemin); }
  catch (e) {
    if (e.status === 404) { await verifierDepot(); return null; }
    throw e;
  }
  const j = await rep.json();
  // Fichier de plus de 1 Mo : l'API ne donne pas le contenu, on le relit en « brut » (sha gardé).
  if (!j.content || j.encoding === 'none') {
    const brut = await appel(chemin, { headers: { Accept: 'application/vnd.github.raw+json' } });
    return { data: JSON.parse(await brut.text()), sha: j.sha };
  }
  return { data: JSON.parse(depuisBase64(j.content)), sha: j.sha };
}

// Vérifie que le dépôt existe et que le jeton y a accès. Renvoie la réponse du dépôt.
async function verifierDepot() {
  const r = lireReglages();
  let rep;
  try {
    rep = await fetch(`https://api.github.com/repos/${encodeURIComponent(r.proprio)}/${encodeURIComponent(r.depot)}`,
      { headers: { Authorization: 'Bearer ' + r.jeton, Accept: 'application/vnd.github+json' } });
  } catch { throw new ErreurGitHub(0, 'Pas de connexion à GitHub (hors ligne ?).'); }
  if (rep.status === 404) throw new ErreurGitHub(404, 'Dépôt « ' + r.proprio + '/' + r.depot + ' » introuvable, ou le jeton n\'y a pas accès. Vérifie le propriétaire, le nom du dépôt et les droits du jeton dans Réglages.');
  if (!rep.ok) throw new ErreurGitHub(rep.status, messagePour(rep.status));
  return rep;
}

// Écrit un fichier JSON (sha = version connue, null pour un nouveau fichier). Renvoie le nouveau sha.
export async function ecrireJson(chemin, data, sha, message) {
  const corps = { message, content: versBase64(JSON.stringify(data, null, 1) + '\n') };
  if (sha) corps.sha = sha;
  const rep = await appel(chemin, { method: 'PUT', body: JSON.stringify(corps), headers: { 'Content-Type': 'application/json' } });
  return (await rep.json()).content.sha;
}

// Télécharge un fichier binaire (image) en blob.
export async function lireBlob(chemin) {
  const rep = await appel(chemin, {}, true);
  return await rep.blob();
}

// Test de connexion : lit le dépôt (sans rien écrire).
export async function tester() {
  const j = await (await verifierDepot()).json();
  return j.full_name + (j.private ? ' (privé)' : ' (ATTENTION : dépôt public)');
}

// Test de la logique pure de suivi-auto.user.js. Lancer : node outils/test-userscript.mjs
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const ici = path.dirname(fileURLToPath(import.meta.url));
const ctx = { URL, TextEncoder, TextDecoder, globalThis: null };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ici, '..', 'suivi-auto.user.js'), 'utf8'), ctx);   // sans « document » : expose SuiviAuto
const S = ctx.SuiviAuto; assert(S, 'SuiviAuto non exposé');

// 1) Les 50 URLs de liens-test.txt : aucune ne doit planter, et celles de chapitre donnent un numéro
const urls = fs.readFileSync(path.join(ici, 'liens-test.txt'), 'utf8').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
let reconnus = 0, avecChap = 0;
for (const u of urls) {
  const d = S.detecter({ url: u, titreOnglet: '', h1: '', extras: [] });
  const a = S.analyserLien(u);
  if (a) reconnus++;
  if (d) { avecChap++; assert(d.slug && d.chapitre >= 0, u); }
  if (/Chapitre-\d+/.test(u)) assert(d && d.chapitre != null, 'chapitre attendu : ' + u);
}
assert.equal(urls.length, 50);
console.log(`URLs : ${urls.length} lues, ${reconnus} reconnues, ${avecChap} avec numéro de chapitre`);
const ex = S.detecter({ url: urls[0], titreOnglet: '', h1: '' });
console.log('Exemple :', JSON.stringify({ serie: ex.serie, chapitre: ex.chapitre, site: ex.site }));
assert.deepEqual([ex.serie, ex.chapitre], ["I'm a Villain But I'm Favored", 12]);
// Aniverse : l'URL n'a pas de chapitre, on lit le titre / H1 / élément
const an = urls.find(u => /aniverse\.fr\/read\//.test(u));
let d = S.detecter({ url: an, titreOnglet: 'Goblin Corporation - Chapitre 14 | Aniverse', h1: '', extras: [] });
assert.equal(d.chapitre, 14); assert.equal(d.slug, 'goblin-corporation');
d = S.detecter({ url: an, titreOnglet: 'Aniverse', h1: 'Chapitre 9', extras: [] }); assert.equal(d.chapitre, 9);
d = S.detecter({ url: an, titreOnglet: 'Aniverse', h1: '', extras: ['Chapitre 21'] }); assert.equal(d.chapitre, 21);
assert.equal(S.detecter({ url: an, titreOnglet: 'Aniverse', h1: '', extras: [] }), null);   // rien de lisible : on n'enregistre pas

// 2) Titres d'onglets
const T = [
  ['« Daywalker » Chapitre 25 VF | Scan-Manga', 'Daywalker', 25],
  ['The Regressed Son of a Duke is an Assassin Chapitre 46 - PhenixScans', 'The Regressed Son of a Duke is an Assassin', 46],
  ['Ep.77 - 77 | I Was the Final Boss', 'I Was the Final Boss', 77],
  ['Ending Maker Chapter 12', 'Ending Maker', 12],
  ['Solo Leveling Chapitre 12.5 VF | Scan-Manga', 'Solo Leveling', 12.5],
];
for (const [t, s, c] of T) {
  const r = S.analyserTitre(t);
  console.log(JSON.stringify(t), '->', JSON.stringify(r));
  assert.deepEqual([r.serie, r.chapitre], [s, c], t);
}
assert.equal(S.analyserTitre('Accueil | Scan-Manga'), null);
// Titre seul sur un site inconnu de l'URL (phenixscans)
d = S.detecter({ url: 'https://phenixscans.fr/manga/x/chapitre-3', titreOnglet: 'X Chapitre 3 - PhenixScans' });
assert.equal(d.chapitre, 3);

// 3) Correspondance + mise à jour
const biblio = () => ({ version: 1, titres: [
  { id: 'daywalker', titre: 'Daywalker', url_lecture: 'https://m.scan-manga.com/lecture-en-ligne/Daywalker-Chapitre-20-FR_1.html', lu: 20, statut: 'en_cours' },
  { id: 'nul', titre: 'Ending Maker', url_lecture: '', lu: null, statut: 'en_cours' }] });
let b = biblio();
let s = S.detecter({ url: 'https://m.scan-manga.com/lecture-en-ligne/Daywalker-Chapitre-25-FR_9.html' });
let r = S.appliquer(b, s, '2026-12-19T10:00:00Z');
assert(r.modifie && b.titres[0].lu === 25 && b.titres[0].maj_lu); console.log('maj :', r.message);
assert(!S.appliquer(b, s, 'x').modifie, 'même chapitre : rien');
s = S.detecter({ url: 'https://m.scan-manga.com/lecture-en-ligne/Daywalker-Chapitre-24-FR_8.html' });
r = S.appliquer(b, s, 'x');
assert(r.modifie && b.titres[0].lu === 24, 'petit retour en arrière (+1 de trop) : on suit');
s = S.detecter({ url: 'https://m.scan-manga.com/lecture-en-ligne/Daywalker-Chapitre-2-FR_7.html' });
assert(!S.appliquer(b, s, 'x').modifie && b.titres[0].lu === 24, 'relecture du début : rien');
s = S.detecter({ url: 'https://m.scan-manga.com/lecture-en-ligne/Daywalker-Chapitre-25-FR_9.html' });
S.appliquer(b, s, 'x');   // on revient au 25 pour la suite du test
s = S.detecter({ url: 'https://x.org/y', titreOnglet: 'Accueil' });   // aucun chapitre -> null
assert.equal(s, null);
s = S.detecter({ url: 'https://phenixscans.fr/manga/ending-maker/chapitre-12', titreOnglet: 'Ending Maker Chapter 12' });
r = S.appliquer(b, s, 't'); assert(r.modifie && b.titres[1].lu === 12, 'lu null -> mis à jour');
s = S.detecter({ url: 'https://m.scan-manga.com/lecture-en-ligne/Nouvelle-Serie-Chapitre-3-FR_5.html' });
r = S.appliquer(b, s, 't'); const n = b.titres.at(-1);
assert(r.modifie && n.id === 'nouvelle-serie' && n.lu === 3 && n.statut === 'en_cours' && n.source.type === 'auto' && n.couverture === null);
b.titres.push({ id: 'nouvelle-serie-2', titre: 'Autre', lu: 1 }); assert.equal(S.idUnique(b.titres, 'Nouvelle Serie'), 'nouvelle-serie-3');
console.log('Nouvelle série :', JSON.stringify(n));
// 2) Scan-Manga : lecture du select_chapter (du plus récent au plus ancien) et table sm_ids
const lc = S.lireListeChapitres([{ texte: '100', valeur: '585005' }, { texte: '28.3', valeur: '111' }, { texte: ' 65 ', valeur: '550385' }, { texte: 'Spécial', valeur: '9' }, { texte: '12', valeur: '' }]);
assert.deepEqual(JSON.parse(JSON.stringify(lc)), { ids: { '100': 585005, '28.3': 111, '65': 550385 }, vf: 100 });
assert.equal(S.lireListeChapitres([]), null);
const bs = { titres: [{ id: 'dp', titre: 'Death Penalty', lu: 70, url_lecture: 'https://www.scan-manga.com/lecture-en-ligne/Death-Penalty-Chapitre-70-FR_1.html' }] };
const ss = S.detecter({ url: 'https://m.scan-manga.com/lecture-en-ligne/Death-Penalty-Chapitre-65-FR_550385.html' });
ss.sm = lc;
let rs = S.appliquer(bs, ss, '2026-12-19T10:00:00Z');   // chapitre 65 <= lu 70 mais table nouvelle : on écrit
assert(rs.modifie, 'table nouvelle : écrire');
const t0 = bs.titres[0];
assert.equal(t0.lu, 70, 'lu ne baisse pas'); assert(t0.url_lecture.includes('Chapitre-70'), 'url_lecture inchangée');
assert.deepEqual(JSON.parse(JSON.stringify(t0.sm_ids)), { '100': 585005, '28.3': 111, '65': 550385 });
assert.equal(t0.sm_slug, 'Death-Penalty'); assert.equal(t0.dernier_vf_site, 100); assert.equal(t0.date_vf_site, '2026-12-19T10:00:00Z');
assert(!S.appliquer(bs, ss, '2026-12-20T00:00:00Z').modifie, 'rien de changé : rien');
ss.sm = S.lireListeChapitres([{ texte: '101', valeur: '600' }, ...[{ texte: '100', valeur: '585005' }, { texte: '65', valeur: '550385' }, { texte: '28.3', valeur: '111' }]]);
rs = S.appliquer(bs, ss, '2026-12-21T00:00:00Z');
assert(rs.modifie && t0.dernier_vf_site === 101 && t0.date_vf_site === '2026-12-21T00:00:00Z' && t0.sm_ids['101'] === 600, 'VF du site a augmenté');
const ss2 = S.detecter({ url: 'https://www.scan-manga.com/lecture-en-ligne/Death-Penalty-Chapitre-75-FR_7.html' }); ss2.sm = ss.sm;
rs = S.appliquer(bs, ss2, '2026-12-22T00:00:00Z');
assert(rs.modifie && t0.lu === 75 && t0.url_lecture.includes('Chapitre-75') && t0.date_vf_site === '2026-12-21T00:00:00Z', 'lu monte, date VF inchangée');
console.log('Scan-Manga : table + VF du site OK');
console.log('TOUT EST BON');
// --- « Lien d'avant » écrit par appliquer ---
{
  const bb = { titres: [{ id: 'daywalker', titre: 'Daywalker', url_lecture: 'https://m.scan-manga.com/lecture-en-ligne/Daywalker-Chapitre-20-FR_1.html', lu: 20, maj_lu: 'avant' }] };
  const ss = S.detecter({ url: 'https://m.scan-manga.com/lecture-en-ligne/Daywalker-Chapitre-25-FR_9.html' });
  S.appliquer(bb, ss, 'maintenant');
  assert.deepEqual(bb.titres[0].precedent, { lu: 20, url_lecture: 'https://m.scan-manga.com/lecture-en-ligne/Daywalker-Chapitre-20-FR_1.html', maj_lu: 'avant' });
  const p = bb.titres[0].precedent; S.appliquer(bb, ss, 'plus tard');
  assert.equal(bb.titres[0].precedent, p, 'pas d\'écrasement si rien ne change');
  console.log('precedent userscript : OK');
}
// --- Champs « Pas ouf » gardés par le script de suivi ---
{
  const bb = { version: 1, ecartes: [{ anilist_id: 9 }], titres: [{ id: 'daywalker', titre: 'Daywalker', url_lecture: 'https://m.scan-manga.com/lecture-en-ligne/Daywalker-Chapitre-20-FR_1.html', lu: 20, maj_lu: 'avant', pas_ouf: true, pas_ouf_le: '2026-12-20T00:00:00Z' }] };
  S.appliquer(bb, S.detecter({ url: 'https://m.scan-manga.com/lecture-en-ligne/Daywalker-Chapitre-25-FR_9.html' }), 'maintenant');
  assert.equal(bb.titres[0].pas_ouf, true); assert.equal(bb.titres[0].pas_ouf_le, '2026-12-20T00:00:00Z'); assert.equal(bb.ecartes.length, 1);
  console.log('pas_ouf userscript : OK');
}

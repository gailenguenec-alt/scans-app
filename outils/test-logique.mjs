// Test de la règle « Nouveau » et des devinettes. Lancer : node outils/test-logique.mjs
import assert from 'node:assert';
import { devinerTitre, devinerSite, nombre, luInconnu,
  dernierVF, nouveauVF, badge, peutAJourVF, valeurAJourVF, trier, lienARepare, listeNouvellesVF, nouveauDepuis, compteurPastille, urlSure, lienChapitre, dateVF } from '../js/logique.js';
assert.equal(nombre('12,5'), 12.5);
assert.equal(devinerSite('https://www.exemple.org/x'), 'exemple.org');
assert.equal(devinerTitre('https://a.org/manga/solo-leveling/chapter-12'), 'Solo Leveling');
// --- VF d'abord ---
const cVF = { dernier: 66, dernier_vf: 40, date_vf: '2026-12-18' };
assert.equal(dernierVF(cVF), 40); assert.equal(dernierVF({ dernier: 5 }), null);
assert.deepEqual(badge({ lu: 25 }, cVF), { type: 'VF', n: 15, texte: '+15 VF' });        // VF prioritaire
assert.equal(badge({ lu: 25 }, { dernier: 66 }).type, null);                              // pas de VF : aucun badge (l'anglais est ignoré)
assert.equal(badge({ lu: 40 }, cVF).type, null);                                          // VF rattrapée : aucun badge
assert.equal(badge({ lu: 66 }, cVF).type, null);
assert.equal(badge({ lu: null }, cVF).type, null);                                        // lu inconnu : jamais de badge
// « À jour VF » : lu = dernier_vf (jamais l'anglais) ; sans VF, pas de bouton
assert.equal(valeurAJourVF(cVF), 40); assert.equal(valeurAJourVF({ dernier: 66 }), null);
assert(peutAJourVF({ lu: 25 }, cVF)); assert(!peutAJourVF({ lu: 40 }, cVF)); assert(!peutAJourVF({ lu: 25 }, { dernier: 66 }));
assert(peutAJourVF({ lu: null }, cVF));
// Sections de Nouveautés
const ts = [{ id: 'a', titre: 'A', lu: 1 }, { id: 'b', titre: 'B', lu: 1 }];
const cs = { a: { dernier: 9, dernier_vf: 5, date_vf: '2026-12-01' }, b: { dernier: 9 } };
assert.deepEqual(listeNouvellesVF(ts, cs).map(t => t.id), ['a']);
// Depuis la dernière visite
assert(nouveauDepuis(ts[0], cs.a, '2026-11-30T10:00:00Z')); assert(!nouveauDepuis(ts[0], cs.a, '2026-12-02T10:00:00Z'));
assert.equal(compteurPastille(ts, cs, '2026-11-30T10:00:00Z'), 1);   // seulement la VF
assert.equal(compteurPastille(ts, { ...cs, b: { dernier: 9, date_dernier: '2026-12-10' } }, '2026-11-30T10:00:00Z'), 1);   // l'anglais ne compte pas
// Tri
const tt = [{ id: 'x', titre: 'Zèbre', lu: 10, maj_lu: '2026-01-01T00:00:00Z' }, { id: 'y', titre: 'Abeille', lu: 10, maj_lu: '2026-03-01T00:00:00Z' }, { id: 'z', titre: 'Mante', lu: 10 }];
const cc = { x: { dernier: 30 }, y: { dernier: 12 }, z: { dernier: 11 } };
assert.deepEqual(trier(tt, cc, 'recent').map(t => t.id), ['y', 'x', 'z']);
const cc2 = { x: { dernier_vf: 30 }, y: { dernier_vf: 12 }, z: { dernier: 99 } };   // z : anglais seulement = écart 0
assert.deepEqual(trier(tt, cc2, 'ecart').map(t => t.id), ['x', 'y', 'z']);
assert.deepEqual(trier(tt, cc, 'az').map(t => t.id), ['y', 'z', 'x']);
assert.equal(tt[0].id, 'x');   // la liste d'origine n'est pas modifiée
// Liens à réparer
assert(lienARepare({ url_lecture: 'https://www.google.com/search?q=truc' })); assert(!lienARepare({ url_lecture: 'https://www.scan-manga.com/x' }));
assert(!lienARepare({}));
assert.equal(urlSure('javascript:alert(1)'), ''); assert(urlSure('https://www.scan-manga.com/1/x.html'));
console.log('Logique : OK');

// ----- analyserLien : les 50 liens réels de outils/liens-test.txt -----
import { readFileSync } from 'node:fs';
import { analyserLien, premiereUrl, trouverTitre, titreLisible } from '../js/lien.js';
const liens = readFileSync(new URL('./liens-test.txt', import.meta.url), 'utf8').split(/\r?\n/).map(x => x.trim()).filter(x => /^https?:/.test(x));
assert.equal(liens.length, 50);
for (const l of liens) { const a = analyserLien(l); assert(a && a.serie && a.slug && a.site, 'non reconnu : ' + l); }
const ch = nom => analyserLien(liens.find(l => l.includes(nom))).chapitre;
assert.equal(ch('Angel-Next-Door'), 28.3); assert.equal(ch('Death-Penalty'), 64); assert.equal(ch('Kidnapped-Dragons'), 30);
assert.equal(ch('goblin-corporation'), null); assert.equal(ch('Under-the-Oak-Tree'), null); assert.equal(ch('rising-with-the-monsters'), null);
assert.equal(liens.filter(l => analyserLien(l).chapitre != null).length, 40);   // 40 liens de chapitre, 10 fiches ou pages aniverse
assert.equal(analyserLien(liens[0]).serie, "I'm a Villain But I'm Favored");
assert.equal(analyserLien(liens.find(l => l.includes('Grand-Duke'))).serie, "Reincarnated as the Grand Duke's Third Son");
assert.equal(analyserLien('https://exemple.org/x'), null); assert.equal(analyserLien('pas un lien'), null);
// Partage Android : l'adresse est parfois cachée dans le texte
assert.equal(premiereUrl('', 'Regarde ça https://a.org/x?y=1 super'), 'https://a.org/x?y=1');
// Correspondance avec la bibliothèque
const bib = [{ id: 'a', titre: "Death Penalty", url_lecture: '' }, { id: 'b', titre: 'Wimp Strategy', url_lecture: 'https://m.scan-manga.com/16611-12317/A-Wimp-s-Strategy-Guide-to-Conquer-the-Tower.html' },
  { id: 'c', titre: 'X', url_lecture: '', source: { url: 'https://aniverse.fr/manga/goblin-corporation' } }];
assert.equal(trouverTitre(bib, analyserLien(liens.find(l => l.includes('Death-Penalty')))).id, 'a');
assert.equal(trouverTitre(bib, analyserLien(liens.find(l => l.includes('A-Wimp')))).id, 'b');
assert.equal(trouverTitre(bib, analyserLien(liens.find(l => l.includes('goblin-corporation')))).id, 'c');
assert.equal(trouverTitre(bib, analyserLien(liens[1])), null);
assert.equal(titreLisible('Duke-s'), "Duke's");
console.log('Liens : OK (' + liens.length + ' reconnus)');

// ---------- Le lien suit le chapitre lu + VF réelle Scan-Manga ----------
const dp = { id: 'dp', titre: 'Death Penalty', lu: 64, url_lecture: 'x', sm_slug: 'Death-Penalty', sm_ids: { '65': 550385, '28.3': 777, '100': 585005 } };
assert.equal(lienChapitre(dp, 65), 'https://www.scan-manga.com/lecture-en-ligne/Death-Penalty-Chapitre-65-FR_550385.html');
assert.equal(lienChapitre(dp, 28.3), 'https://www.scan-manga.com/lecture-en-ligne/Death-Penalty-Chapitre-28-3-FR_777.html');
assert.equal(lienChapitre(dp, 66), ''); assert.equal(lienChapitre({ titre: 'a' }, 1), ''); assert.equal(lienChapitre(dp, null), '');
// +1 change l'URL (definirLu de store.js : testé via une copie de la même règle, sans réseau)
const { definirLu, etat } = await import('../js/store.js');
etat.demo = true; globalThis.localStorage = { setItem() {}, getItem() { return null; }, removeItem() {} };
definirLu(dp, 65); assert.equal(dp.lu, 65); assert(dp.url_lecture.endsWith('Chapitre-65-FR_550385.html'), 'lu=65 -> lien 65');
definirLu(dp, 66); assert.equal(dp.lu, 66); assert(dp.url_lecture.endsWith('Chapitre-65-FR_550385.html'), 'chapitre inconnu : URL gardée');
// Priorité VF : site > MangaDex
const chp = { dernier_vf: 90, date_vf: '2026-01-01' };
assert.equal(dernierVF(chp), 90); assert.equal(dernierVF(chp, dp), 90);
dp.dernier_vf_site = 100; dp.date_vf_site = '2026-12-01';
assert.equal(dernierVF(chp, dp), 100); assert.equal(dernierVF(undefined, dp), 100); assert.equal(dateVF(chp, dp), '2026-12-01');
assert.deepEqual(badge(dp, chp), { type: 'VF', n: 34, texte: '+34 VF' });
assert(peutAJourVF(dp, undefined) && valeurAJourVF(chp, dp) === 100);
assert.equal(listeNouvellesVF([dp], {}).length, 1);
console.log('Lien du chapitre + VF site : OK');
// --- Bouton « Lien d'avant » ---
{
  const { definirLu, photoLu, noterPrecedent, revenirAvant } = await import('../js/store.js');
  const t = { id: 'r', titre: 'R', lu: 10, url_lecture: 'https://a/10', maj_lu: '2026-01-01T00:00:00Z' };
  definirLu(t, 11);
  assert.deepEqual(t.precedent, { lu: 10, url_lecture: 'https://a/10', maj_lu: '2026-01-01T00:00:00Z' }, 'precedent écrit par definirLu');
  const p1 = t.precedent;
  const a = photoLu(t); noterPrecedent(t, a);                       // rien n'a changé
  assert.equal(t.precedent, p1, 'pas d\'écrasement si identique');
  assert(revenirAvant(t)); assert.equal(t.lu, 10); assert.equal(t.url_lecture, 'https://a/10'); assert.equal(t.precedent.lu, 11);
  assert(revenirAvant(t)); assert.equal(t.lu, 11);                  // aller-retour
  assert(!revenirAvant({ lu: 1 }));
  console.log('Lien d\'avant : OK');
}
// --- « Pas ouf » ---
{
  const { visibles, pasOuf, ideesEcartees, estEcartee, compterPasOuf, listeNouvellesVF, compteurPastille, nouveauVF } = await import('../js/logique.js');
  const { etat, rangerPasOuf, ecarterIdee, remettreIdee, fusionner } = await import('../js/store.js');
  // mode démo : sauverBibliotheque écrit dans localStorage -> on en fournit un faux
  globalThis.localStorage = { setItem() {}, getItem() { return null; }, removeItem() {} };
  etat.demo = true;
  const a = { id: 'a', titre: 'A', lu: 1 }, b = { id: 'b', titre: 'B', lu: 1 };
  etat.biblio = { version: 1, titres: [a, b] };
  const chp = { a: { dernier_vf: 5, date_vf: '2026-12-01' }, b: { dernier_vf: 5, date_vf: '2026-12-01' } };
  assert.equal(listeNouvellesVF([a, b], chp).length, 2);
  await rangerPasOuf(a);
  assert.equal(a.pas_ouf, true); assert(a.pas_ouf_le);
  assert.deepEqual(visibles(etat.biblio.titres).map(t => t.id), ['b']);
  assert.deepEqual(pasOuf(etat.biblio.titres).map(t => t.id), ['a']);
  assert.equal(nouveauVF(a, chp.a), false);                                         // plus de badge « nouveau VF »
  assert.deepEqual(listeNouvellesVF(etat.biblio.titres, chp).map(t => t.id), ['b']); // plus dans Nouveautés
  assert.equal(compteurPastille(etat.biblio.titres, chp, '2026-11-30'), 1);          // ni dans la pastille
  assert.equal(compterPasOuf(etat.biblio), 1);
  // idées écartées
  assert.deepEqual(ideesEcartees(etat.biblio), []); assert(!estEcartee(etat.biblio, 42));
  await ecarterIdee({ anilist_id: 42, titre: 'Idée', couverture: 'https://x/c.jpg' });
  await ecarterIdee({ anilist_id: 42, titre: 'Idée' });                              // pas de doublon
  assert.equal(etat.biblio.ecartes.length, 1); assert(estEcartee(etat.biblio, '42'));
  assert.deepEqual(Object.keys(etat.biblio.ecartes[0]).sort(), ['anilist_id', 'couverture', 'le', 'titre']);
  assert.equal(compterPasOuf(etat.biblio), 2);
  await remettreIdee(42); assert(!estEcartee(etat.biblio, 42));
  // remettre : pas_ouf false, le champ reste (la fusion ne le ressort pas)
  await rangerPasOuf(a, false); assert.equal(a.pas_ouf, false); assert.equal(visibles(etat.biblio.titres).length, 2);
  // fusion : les champs inconnus sont gardés, la décision « pas ouf » la plus récente gagne
  const local = { version: 1, ecartes: [{ anilist_id: 7, titre: 'Z', couverture: '', le: 'x' }], titres: [{ id: 'a', titre: 'A', lu: 1, maj_lu: '2026-01-01', pas_ouf: true, pas_ouf_le: '2026-12-02T00:00:00Z' }] };
  const distant = { version: 1, titres: [{ id: 'a', titre: 'A', lu: 9, maj_lu: '2026-12-01', pas_ouf: false, pas_ouf_le: '2026-12-01T00:00:00Z', dernier_vf_site: 3 }, { id: 'n', titre: 'N', pas_ouf: true }] };
  const f = fusionner(local, distant);
  assert.equal(f.titres[0].lu, 9);                        // le suivi auto (plus récent) gagne pour le chapitre
  assert.equal(f.titres[0].pas_ouf, true);                // mais le 👎 plus récent est gardé
  assert.equal(f.titres[0].dernier_vf_site, 3);
  assert.equal(f.titres.find(t => t.id === 'n').pas_ouf, true);   // titre seulement distant : champ gardé
  assert.equal(f.ecartes.length, 1);
  const f2 = fusionner({ version: 1, titres: [] }, { version: 1, ecartes: [{ anilist_id: 1 }], titres: [] });
  assert.equal(f2.ecartes.length, 1);                     // « ecartes » seulement distant : gardé
  console.log('Pas ouf : OK');
}
// --- Thèmes (regroupement des tags AniList) ---
{
  const { themesDe, themesPresents, THEMES, genreEmoji } = await import('../js/categories.js');
  const a = { id: 'a', tags: ['Male Protagonist', 'Full Color', 'Age Regression', 'Time Manipulation', 'Dungeon', 'Isekai'] };
  const b = { id: 'b', tags: ['Wuxia', 'Martial Arts', 'Long Strip', 'Heterosexual'] };
  assert.deepEqual(themesDe(a), ['isekai', 'regression', 'donjons']);     // Age Regression + Time Manipulation = un seul thème
  assert.deepEqual(themesDe(b), ['murim']);                                // Wuxia + Martial Arts = un seul thème, tags de forme ignorés
  assert.deepEqual(themesDe({ id: 'c', tags: ['Full Color', 'Male Protagonist'] }), []);
  assert.deepEqual(themesDe({ id: 'd' }), []);
  assert.deepEqual(themesPresents([a, b, { id: 'e', tags: ['Dungeon', 'isekai'] }]).map(([k, n]) => k + ':' + n), ['donjons:2', 'isekai:2', 'murim:1', 'regression:1']);
  assert(Object.values(THEMES).every(t => t.emoji && t.nom && t.tags.length));
  assert.equal(genreEmoji('Action'), '💥'); assert.equal(genreEmoji('Inconnu'), '🏷️');
  console.log('Thèmes : OK');
}

// Test de la règle « Nouveau » et des devinettes. Lancer : node outils/test-logique.mjs
import assert from 'node:assert';
import { estNouveau, retard, devinerTitre, devinerSite, nombre, listeNouveautes, luInconnu,
  dernierVF, nouveauVF, badge, peutAJourVF, valeurAJourVF, trier, lienARepare, listeNouvellesVF, listeEnAvanceEN, nouveauDepuis, compteurPastille, urlSure, lienChapitre, dateVF } from '../js/logique.js';
assert(estNouveau({ lu: 118 }, { dernier: 120.5 }));
assert(!estNouveau({ lu: 120.5 }, { dernier: 120.5 }));
assert(!estNouveau({ lu: 5 }, undefined));
assert.equal(retard({ lu: 118 }, { dernier: 120.5 }), 3);
assert.equal(nombre('12,5'), 12.5);
assert.equal(devinerSite('https://www.exemple.org/x'), 'exemple.org');
assert.equal(devinerTitre('https://a.org/manga/solo-leveling/chapter-12'), 'Solo Leveling');
const l = listeNouveautes([{ id: 'a', lu: 1 }, { id: 'b', lu: 1 }], { a: { dernier: 2, date_dernier: '2026-01-01' }, b: { dernier: 2, date_dernier: '2026-02-01' } });
assert.equal(l[0].id, 'b');
// Chapitre lu inconnu (null) : jamais « Nouveau », pas de retard, pas dans la liste.
assert(luInconnu({ lu: null }) && luInconnu({}) && !luInconnu({ lu: 0 }));
assert(!estNouveau({ lu: null }, { dernier: 235 }));
assert.equal(retard({ lu: null }, { dernier: 235 }), 0);
assert.equal(listeNouveautes([{ id: 'a', lu: null }], { a: { dernier: 235 } }).length, 0);
assert(estNouveau({ lu: 0 }, { dernier: 3 }));   // 0 = « rien lu », reste valable
// Affichage « anglais » : +n EN = retard arrondi, jamais si lu inconnu.
assert.equal(retard({ lu: 25 }, { dernier: 66 }), 41);
assert.equal(`+${retard({ lu: 25 }, { dernier: 66 })} EN`, '+41 EN');
// --- VF d'abord ---
const cVF = { dernier: 66, dernier_vf: 40, date_vf: '2026-12-18' };
assert.equal(dernierVF(cVF), 40); assert.equal(dernierVF({ dernier: 5 }), null);
assert.deepEqual(badge({ lu: 25 }, cVF), { type: 'VF', n: 15, texte: '+15 VF' });        // VF prioritaire
assert.equal(badge({ lu: 25 }, { dernier: 66 }).texte, '+41 EN');                         // pas de VF : EN discret
assert.equal(badge({ lu: 40 }, cVF).texte, '+26 EN');                                     // VF rattrapée, reste de l'EN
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
assert.deepEqual(listeEnAvanceEN(ts, cs).map(t => t.id), ['b']);
// Depuis la dernière visite
assert(nouveauDepuis(ts[0], cs.a, '2026-11-30T10:00:00Z')); assert(!nouveauDepuis(ts[0], cs.a, '2026-12-02T10:00:00Z'));
assert.equal(compteurPastille(ts, cs, '2026-12-02T10:00:00Z'), 1);   // seulement la VF (EN ancien, sans date = pas nouveau)
assert.equal(compteurPastille(ts, { ...cs, b: { dernier: 9, date_dernier: '2026-12-10' } }, '2026-12-02T10:00:00Z'), 2);
// Tri
const tt = [{ id: 'x', titre: 'Zèbre', lu: 10, maj_lu: '2026-01-01T00:00:00Z' }, { id: 'y', titre: 'Abeille', lu: 10, maj_lu: '2026-03-01T00:00:00Z' }, { id: 'z', titre: 'Mante', lu: 10 }];
const cc = { x: { dernier: 30 }, y: { dernier: 12 }, z: { dernier: 11 } };
assert.deepEqual(trier(tt, cc, 'recent').map(t => t.id), ['y', 'x', 'z']);
assert.deepEqual(trier(tt, cc, 'ecart').map(t => t.id), ['x', 'y', 'z']);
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

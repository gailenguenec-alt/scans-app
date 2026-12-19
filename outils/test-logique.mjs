// Test de la règle « Nouveau » et des devinettes. Lancer : node outils/test-logique.mjs
import assert from 'node:assert';
import { estNouveau, retard, devinerTitre, devinerSite, nombre, listeNouveautes, luInconnu } from '../js/logique.js';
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
console.log('Logique : OK');

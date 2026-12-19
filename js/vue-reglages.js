// Écran Réglages : jeton GitHub, propriétaire, dépôt.
import { lireReglages, ecrireReglages, effacerReglages, tester, connecte } from './github.js';
import { reinitialiserDemo, etat } from './store.js';
import { esc, $, toast } from './outils.js';

export function rendreReglages(zone, apres) {
  const r = lireReglages();
  zone.innerHTML = `<form class="formulaire" id="f-reg" autocomplete="off">
    <h2 class="titre-section">Réglages</h2>
    <p class="meta">${connecte() ? 'Connecté à tes données privées.' : 'Mode démo : aucun jeton. Les modifications restent dans ce navigateur.'}</p>
    <label>Jeton GitHub (fine-grained)<input name="jeton" type="password" value="${esc(r.jeton)}" placeholder="github_pat_…" autocapitalize="off" spellcheck="false"></label>
    <p class="meta">Droits à donner : dépôt <b>scans-data</b> seulement, « Contents : lecture et écriture ». Il reste dans ce téléphone (localStorage), jamais dans le code.</p>
    <label>Propriétaire (ton pseudo GitHub)<input name="proprio" value="${esc(r.proprio)}" autocapitalize="off"></label>
    <label>Dépôt de données<input name="depot" value="${esc(r.depot)}" autocapitalize="off"></label>
    <div class="btns grands"><button class="btn primaire" type="submit">Enregistrer</button>
    <button class="btn" type="button" id="test">Tester la connexion</button>
    <button class="btn danger" type="button" id="oubli">Effacer le jeton</button>
    ${etat.demo ? '<button class="btn" type="button" id="razdemo">Remettre la démo à zéro</button>' : ''}</div>
    <p id="resultat-test" class="meta" role="status"></p></form>`;
  const f = $('#f-reg', zone);
  const lire = () => ({ jeton: f.jeton.value.trim(), proprio: f.proprio.value.trim(), depot: f.depot.value.trim() || 'scans-data' });
  f.onsubmit = e => { e.preventDefault(); ecrireReglages(lire()); toast('Réglages enregistrés'); apres(); };
  $('#test', zone).onclick = async () => {
    const z = $('#resultat-test', zone); const v = lire();
    if (!v.jeton) { z.textContent = 'Aucun jeton : colle-le dans le champ ci-dessus.'; return; }
    ecrireReglages(v); z.textContent = 'Test en cours…';
    try { z.textContent = '✅ Connexion réussie : ' + await tester(); } catch (er) { z.textContent = '❌ ' + er.message; }
  };
  $('#oubli', zone).onclick = () => { effacerReglages(); toast('Jeton effacé'); apres(); };
  const raz = $('#razdemo', zone); if (raz) raz.onclick = () => { reinitialiserDemo(); toast('Démo remise à zéro'); apres(); };
}

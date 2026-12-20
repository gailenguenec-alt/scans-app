// Écran Réglages : jeton GitHub, propriétaire, dépôt.
import { lireReglages, ecrireReglages, effacerReglages, tester, connecte } from './github.js';
import { reinitialiserDemo, etat } from './store.js';
import { esc, $, toast } from './outils.js';
import { compterPasOuf } from './logique.js';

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
    <p id="resultat-test" class="meta" role="status"></p></form>
    <h2 class="titre-section">Pas ouf</h2>
    <a class="ligne-reglage" href="#/pasouf"><b>🙈 Pas ouf (${compterPasOuf(etat.biblio)})</b><span>Scans et idées mis de côté ›</span></a>
    <h2 class="titre-section">Suivi automatique (iPhone, Safari)</h2>
    <p class="meta">Le chapitre que tu lis se note tout seul dans ta bibliothèque (après 8 secondes sur la page). Seuls le titre, le numéro et l'adresse sont lus.</p>
    <ol class="meta">
      <li>Installe « Userscripts » depuis l'App Store.</li>
      <li>Réglages de l'iPhone &gt; Safari &gt; Extensions &gt; Userscripts : active-la et choisis « Autoriser sur tous les sites web ».</li>
      <li>Ouvre ce lien dans Safari : <a href="suivi-auto.user.js">https://gailenguenec-alt.github.io/scans-app/suivi-auto.user.js</a></li>
      <li>Touche l'icône Userscripts (aA ou puzzle) &gt; Installer.</li>
      <li>Test : ouvre un chapitre dans Safari, tu dois voir la pastille 📚 en bas à droite. Touche-la pour coller ton jeton (une seule fois) et voir l'état du suivi.</li>
    </ol>
    <p class="meta">Version du script : <b>1.5.0</b> (pastille 📚 de diagnostic ; il note aussi la liste des chapitres Scan-Manga : le bouton « Lire » ouvre ainsi le chapitre où tu en es). Si tu avais une version plus ancienne, ouvre le lien ci-dessus et réinstalle.</p>
    <p class="meta">Pour effacer le jeton du script : ajoute <b>#scans-effacer-jeton</b> à la fin de l'adresse d'une page du site.</p>`;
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

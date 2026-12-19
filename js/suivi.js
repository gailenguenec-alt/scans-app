// Suivi presque automatique : quand Gaïlen touche « Reprendre », on note où il en était.
// À son retour sur le site (plus de 2 min après), on lui pose UNE question pour mettre « lu » à jour.
// On mémorise aussi la date de dernière visite pour marquer « nouveau ».
import { etat, definirLu } from './store.js';
import { nombre, luInconnu } from './logique.js';
import { esc, $, toast } from './outils.js';

const CLE_LECTURE = 'scans.lecture', CLE_VISITE = 'scans.visite';
const DELAI = 2 * 60 * 1000;          // 2 minutes avant de poser la question
const PAUSE_VISITE = 30 * 60 * 1000;  // au-delà de 30 min d'absence, une « nouvelle visite » commence

const lire = cle => { try { return JSON.parse(localStorage.getItem(cle) || 'null'); } catch { return null; } };

// ----- Dernière visite -----
let depuis = lire(CLE_VISITE);   // ISO de la visite précédente (null à la toute première fois)
export const depuisVisite = () => depuis;
function noterVisite() { localStorage.setItem(CLE_VISITE, JSON.stringify(new Date().toISOString())); }

// ----- Reprendre -----
// Appelé au toucher sur « Reprendre » (le lien s'ouvre quand même).
export function noterReprise(id) {
  const t = etat.biblio.titres.find(x => x.id === id); if (!t) return;
  localStorage.setItem(CLE_LECTURE, JSON.stringify({ id, lu: luInconnu(t) ? null : nombre(t.lu), heure: Date.now() }));
}

// ----- La question -----
let rafraichir = () => {};
export function verifierRetour() {
  const zone = $('#suivi'); if (!zone) return;
  const s = lire(CLE_LECTURE);
  const t = s && etat.biblio.titres.find(x => x.id === s.id);
  // Rien à demander : pas de lecture notée, titre disparu, trop tôt, ou lu déjà changé depuis.
  if (!t || Date.now() - s.heure < DELAI || (s.lu != null && nombre(t.lu) !== s.lu) || (s.lu == null && !luInconnu(t))) {
    if (!t || (s && Date.now() - s.heure >= DELAI)) localStorage.removeItem(CLE_LECTURE);
    zone.hidden = true; zone.innerHTML = ''; return;
  }
  if (!zone.hidden) return;   // déjà affichée
  const inconnu = s.lu == null;
  zone.innerHTML = `<p><b>${inconnu ? `Tu en es à quel chapitre de ${esc(t.titre)} ?` : `Tu as lu le ch. ${esc(s.lu + 1)} de ${esc(t.titre)} ?`}</b></p>
    <div class="suivi-champ" ${inconnu ? '' : 'hidden'} id="s-champ"><input id="s-num" inputmode="decimal" placeholder="Numéro" aria-label="Numéro du chapitre"><button class="btn primaire" id="s-ok">Valider</button></div>
    <div class="btns" id="s-btns">
      ${inconnu ? '' : '<button class="btn primaire" id="s-oui">Oui</button><button class="btn" id="s-plus">J\'en ai lu plus</button>'}
      <button class="btn" id="s-non">Non</button></div>`;
  zone.hidden = false;
  const fin = () => { localStorage.removeItem(CLE_LECTURE); zone.hidden = true; zone.innerHTML = ''; rafraichir(); };
  const enregistrer = async v => {
    const envoi = definirLu(t, v);   // change lu tout de suite, enregistre en arrière-plan
    fin();
    try { await envoi; toast('Enregistré : ch. ' + v); }
    catch (e) { toast('Pas enregistré : ' + e.message, true); }
  };
  $('#s-non', zone).onclick = fin;
  if (!inconnu) {
    $('#s-oui', zone).onclick = () => enregistrer(Math.round((s.lu + 1) * 100) / 100);
    $('#s-plus', zone).onclick = () => { $('#s-champ', zone).hidden = false; $('#s-btns', zone).hidden = true; $('#s-num', zone).focus(); };
  }
  $('#s-ok', zone).onclick = () => {
    const txt = $('#s-num', zone).value.trim();
    if (!txt || nombre(txt) <= 0) return toast('Écris un numéro de chapitre', true);
    enregistrer(nombre(txt));
  };
}

// À appeler une fois au démarrage (rafraichirVue = redessine l'onglet courant).
export function initSuivi(rafraichirVue) {
  rafraichir = rafraichirVue;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { noterVisite(); return; }
    // Retour après une longue absence : nouvelle visite, on compare à la précédente.
    const v = lire(CLE_VISITE);
    if (v && Date.now() - Date.parse(v) > PAUSE_VISITE) { depuis = v; rafraichir(); }
    verifierRetour();
  });
  addEventListener('focus', verifierRetour);
  addEventListener('pagehide', noterVisite);
}

// Analyse des liens (voir lien.js) : réexportée ici pour le suivi.
export { analyserLien } from './lien.js';

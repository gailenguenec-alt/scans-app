// Aides d'affichage : échappement HTML, couvertures, messages.
import { urlSure, teinte } from './logique.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, r = document) => r.querySelector(s);

// Couverture : image si URL valide, sinon dégradé généré en CSS avec le titre.
export function couverture(titre) {
  const u = titre.couverture;
  const ok = u && (/^data:image\//.test(u) || urlSure(u));
  if (ok) return `<img class="couv" src="${esc(u)}" alt="Couverture de ${esc(titre.titre)}" loading="lazy" referrerpolicy="no-referrer">`;
  const h = teinte(titre.titre);
  return `<div class="couv couv-vide" style="--h:${h}" role="img" aria-label="Couverture de ${esc(titre.titre)}"><span>${esc(titre.titre)}</span></div>`;
}

// Message en bas de l'écran. « action » (facultatif) = { texte: 'Annuler', fn: () => ... } : bouton dans le message.
let minuteur;
export function toast(message, erreur = false, action = null) {
  const t = $('#toast'); t.textContent = message; t.className = 'visible' + (erreur ? ' erreur' : '');
  if (action) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = action.texte;
    b.onclick = () => { clearTimeout(minuteur); t.className = ''; action.fn(); };
    t.append(b);
  }
  clearTimeout(minuteur); minuteur = setTimeout(() => t.className = '', action ? 7000 : 3500);
}

// Images facultatives (bannière, illustrations) : si le fichier manque, l'image se cache et le repli CSS reste.
// (Un attribut onerror serait bloqué par la CSP : on écoute l'événement « error » une seule fois, pour toute la page.)
if (typeof document !== 'undefined') {
  document.addEventListener('error', e => { if (e.target && e.target.matches && e.target.matches('img[data-repli]')) e.target.hidden = true; }, true);
  // Image déjà en erreur avant que ce fichier soit chargé (la bannière de l'en-tête) : on la cache aussi.
  document.querySelectorAll('img[data-repli]').forEach(i => { if (i.complete && i.naturalWidth === 0) i.hidden = true; });
}

export const squelettes = (n = 6) => `<div class="grille">${'<div class="carte sq"><div class="couv sq-bloc"></div><div class="sq-ligne"></div></div>'.repeat(n)}</div>`;
export const vide = (icone, texte) => `<div class="vide"><img class="vide-img" src="img/vide.webp" alt="" data-repli><div class="vide-ico">${icone}</div><p>${esc(texte)}</p></div>`;

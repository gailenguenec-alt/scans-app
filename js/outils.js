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

let minuteur;
export function toast(message, erreur = false) {
  const t = $('#toast'); t.textContent = message; t.className = 'visible' + (erreur ? ' erreur' : '');
  clearTimeout(minuteur); minuteur = setTimeout(() => t.className = '', 3500);
}

export const squelettes = (n = 6) => `<div class="grille">${'<div class="carte sq"><div class="couv sq-bloc"></div><div class="sq-ligne"></div></div>'.repeat(n)}</div>`;
export const vide = (icone, texte) => `<div class="vide"><div class="vide-ico">${icone}</div><p>${esc(texte)}</p></div>`;

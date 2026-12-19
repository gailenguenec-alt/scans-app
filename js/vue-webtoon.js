// Onglet 3 : Mon webtoon (lecteur vertical continu).
import { etat } from './store.js';
import { connecte, lireBlob } from './github.js';
import { esc, $, vide } from './outils.js';

const CLE = 'scans.webtoon.lu';
const lu = () => { try { return JSON.parse(localStorage.getItem(CLE) || '{}'); } catch { return {}; } };
const retenir = (serie, n) => { const o = lu(); o[serie] = n; localStorage.setItem(CLE, JSON.stringify(o)); };

let serieId = null, urlsCrees = [], observateur = null;

function nettoyer() {
  urlsCrees.forEach(u => URL.revokeObjectURL(u)); urlsCrees = [];
  observateur?.disconnect(); observateur = null;
}

// Image d'essai (mode démo) : grande case dégradée en SVG.
function imageDemo(nom, i) {
  const h = (i * 47 + 250) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},60%,35%)"/><stop offset="1" stop-color="hsl(${h + 60},60%,12%)"/></linearGradient></defs><rect width="800" height="1100" fill="url(#g)"/><text x="400" y="560" text-anchor="middle" font-family="sans-serif" font-size="44" fill="#fff" opacity=".85">${nom}</text></svg>`;
  return URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
}

export function rendreWebtoon(zone) {
  nettoyer();
  const series = etat.webtoon.series || [];
  if (!series.length) { zone.innerHTML = vide('🎨', 'Aucun chapitre publié pour le moment.'); return; }
  const serie = series.find(s => s.id === serieId) || series[0]; serieId = serie.id;
  const chapitres = [...serie.chapitres].sort((a, b) => a.n - b.n);
  const reprise = lu()[serie.id];
  zone.innerHTML = `
    ${series.length > 1 ? `<select id="serie" aria-label="Série">${series.map(s => `<option value="${esc(s.id)}" ${s.id === serie.id ? 'selected' : ''}>${esc(s.titre)}</option>`).join('')}</select>` : ''}
    <h2 class="titre-section">${esc(serie.titre)}</h2>
    ${reprise ? `<button class="btn primaire large" data-ch="${esc(reprise)}">Reprendre le chapitre ${esc(reprise)}</button>` : ''}
    <ul class="liste">${chapitres.map(c => `<li><button class="ligne bouton" data-ch="${esc(c.n)}"><div class="ligne-txt"><b>Chapitre ${esc(c.n)}</b><span>${c.images.length} images${String(reprise) === String(c.n) ? ' · dernier lu' : ''}</span></div><span>›</span></button></li>`).join('')}</ul>`;
  $('#serie', zone) && ($('#serie', zone).onchange = e => { serieId = e.target.value; rendreWebtoon(zone); });
  zone.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => ouvrirChapitre(zone, serie, chapitres, Number(b.dataset.ch)));
}

function ouvrirChapitre(zone, serie, chapitres, n) {
  nettoyer();
  const i = chapitres.findIndex(c => c.n === n); if (i < 0) return;
  const c = chapitres[i]; retenir(serie.id, c.n);
  zone.innerHTML = `
    <div class="barre-lecteur"><button class="btn" id="retour">‹ Chapitres</button><b>Chapitre ${esc(c.n)}</b></div>
    <div class="lecteur">${c.images.map((f, k) => `<div class="page" data-k="${k}"><div class="page-sq"></div></div>`).join('')}</div>
    <div class="fin-chap">${chapitres[i + 1] ? `<button class="btn primaire large" id="suiv">Chapitre suivant ›</button>` : '<p class="meta">À suivre…</p>'}</div>`;
  window.scrollTo(0, 0);
  $('#retour', zone).onclick = () => rendreWebtoon(zone);
  const suiv = $('#suiv', zone); if (suiv) suiv.onclick = () => ouvrirChapitre(zone, serie, chapitres, chapitres[i + 1].n);
  // Chargement paresseux : une image n'est téléchargée que quand elle approche de l'écran.
  observateur = new IntersectionObserver(async entrees => {
    for (const e of entrees) {
      if (!e.isIntersecting) continue;
      const page = e.target; observateur.unobserve(page);
      const k = Number(page.dataset.k), nom = c.images[k];
      try {
        const url = connecte() ? URL.createObjectURL(await lireBlob(`webtoon/${serie.id}/${c.dossier}/${nom}`)) : imageDemo(nom, k + c.n * 7);
        urlsCrees.push(url);
        page.innerHTML = `<img src="${url}" alt="Chapitre ${esc(c.n)}, partie ${k + 1}">`;
      } catch (er) { page.innerHTML = `<p class="meta">Image indisponible : ${esc(er.message)}</p>`; }
    }
  }, { rootMargin: '1200px 0px' });
  zone.querySelectorAll('.page').forEach(p => observateur.observe(p));
}

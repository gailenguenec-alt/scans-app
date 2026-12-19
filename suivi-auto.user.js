// ==UserScript==
// @name         Mes scans : suivi automatique
// @namespace    https://gailenguenec-alt.github.io/scans-app/
// @version      1.2.0
// @description  Note tout seul le chapitre que tu lis (titre + numéro + adresse seulement) dans ta bibliothèque « Mes scans ».
// @match        *://*.scan-manga.com/*
// @match        *://aniverse.fr/*
// @match        *://*.aniverse.fr/*
// @match        *://phenixscans.fr/*
// @match        *://*.phenixscans.fr/*
// @match        *://manga-scantrad.io/*
// @match        *://*.manga-scantrad.io/*
// @match        *://anime-sama.fr/*
// @match        *://*.anime-sama.fr/*
// @match        *://*.webtoons.com/*
// @match        *://sushiscan.fr/*
// @match        *://*.sushiscan.net/*
// @connect      api.github.com
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.deleteValue
// @grant        GM.xmlHttpRequest
// @grant        GM.registerMenuCommand
// @grant        GM_registerMenuCommand
// @noframes
// @run-at       document-idle
// ==/UserScript==

// COMMENT AJOUTER UN SITE : copie une ligne « @match » ci-dessus et remplace le nom de domaine
// (ex. « // @match        *://*.monsite.com/* »), puis réinstalle le script dans Safari.
// Si le site a une adresse de chapitre spéciale, ajoute une règle dans analyserLien() ;
// sinon le titre de l'onglet (« Titre Chapitre N ») suffit presque toujours.
//
// AUCUN jeton dans ce fichier (il est public). Le jeton est demandé au premier usage
// et gardé dans le stockage du script (GM.setValue), jamais affiché.

(function () {
  'use strict';

  // =====================================================================
  // PARTIE 1 : LOGIQUE PURE (testée sous node : outils/test-userscript.mjs)
  // Aucun accès à la page ni au réseau ici.
  // =====================================================================

  // « I-m-a-Villain » -> « I'm a Villain » (même règle que js/lien.js)
  function titreLisible(slug) {
    let s = decodeURIComponent(slug).replace(/\.html?$/i, '').replace(/[_]+/g, '-');
    s = s.replace(/-(s|m|t|d|re|ll|ve)(?=-|$)/gi, "'$1");
    s = s.replace(/-+/g, ' ').trim();
    if (s !== s.toLowerCase()) return s;
    return s.replace(/(^|\s)(\p{L})/gu, (m, a, c) => a + c.toUpperCase());
  }

  // Texte simplifié pour comparer : minuscules, sans accents ni ponctuation.
  const normaliser = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

  const num = s => (s == null ? null : Number(String(s).replace(/[-,]/, '.')));

  // Analyse l'adresse : { site, serie, slug, chapitre, lien } ou null (même logique que js/lien.js).
  function analyserLien(url) {
    let u; try { u = new URL(String(url).trim()); } catch (e) { return null; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const hote = u.hostname.replace(/^(www|m)\./, '');
    let chemin; try { chemin = decodeURIComponent(u.pathname); } catch (e) { chemin = u.pathname; }
    const fait = (site, slug, chapitre) => slug ? { site, serie: titreLisible(slug), slug, chapitre, lien: u.href } : null;
    let m;
    if (hote === 'scan-manga.com') {
      if ((m = chemin.match(/\/lecture-en-ligne\/(.+)-Chapitre-(\d+(?:-\d+)?)-FR_\d+\.html$/i))) return fait('scan-manga.com', m[1], num(m[2]));
      if ((m = chemin.match(/^\/\d+(?:-\d+)?\/(.+)\.html$/i))) return fait('scan-manga.com', m[1], null);
      return null;
    }
    if (hote === 'aniverse.fr') {
      if ((m = chemin.match(/^\/read\/([^/]+)\/[0-9a-f-]{8,}/i))) return fait('aniverse.fr', m[1], null);
      if ((m = chemin.match(/^\/manga\/([^/]+)/i))) return fait('aniverse.fr', m[1], null);
      return null;
    }
    // Autres sites : un morceau de chemin « série » et un numéro de chapitre éventuel.
    if (/phenixscans|manga-scantrad|anime-sama|webtoons\.com|sushiscan/.test(hote)) {
      const morceaux = chemin.split('/').filter(Boolean);
      const ch = chemin.match(/(?:chapitre|chapter|episode|scan)[-_/ ]?(\d+(?:[.-]\d+)?)/i);
      const inutiles = /^(fr|en|manga|manhwa|catalogue|series?|serie|title|titles|read|lire|scan|vf|vostfr|chapitre?s?|chapter|episode|viewer|list|genre|[a-z]{2})$/i;
      let slug;
      if (hote.includes('webtoons')) { const p = /^[a-z]{2}$/i.test(morceaux[0]) ? morceaux.slice(1) : morceaux; slug = p[1]; }
      else slug = morceaux.filter(p => !inutiles.test(p) && !/^(chapitre|chapter|episode|scan)[-_]?\d/i.test(p) && !/^\d+(\.\d+)?$/.test(p))[0];
      return fait(hote, slug, ch ? num(ch[1]) : null);
    }
    return null;
  }

  // Noms de sites à retirer d'un titre d'onglet.
  const NOMS_SITES = /^(scan[\s-]?manga|phenix\s?scans?|manga[\s-]?scantrad|anime[\s-]?sama|aniverse|webtoons?|sushi\s?scans?)$/i;
  // Mot « chapitre » + numéro : Chapitre 25, Chapter 12, Chap. 3, Épisode 8, Ep.77
  const RE_CHAP = /(?:chapitre|chapter|chap\.?|[ée]pisode|ep\.?)\s*(\d+(?:[.,]\d+)?)/i;

  const nettoyerNom = t => String(t || '').replace(/[«»"“”]/g, '').replace(/\b(VF|VOSTFR|VO)\b\s*$/i, '').replace(/^[\s\-–—:|]+|[\s\-–—:|]+$/g, '').replace(/\s+/g, ' ').trim();

  // Lit un titre d'onglet (ou un H1) : { serie, chapitre } ou null.
  function analyserTitre(texte) {
    const t = String(texte || '').replace(/\s+/g, ' ').trim();
    if (!t) return null;
    // « Ep. A - N | Série » (Webtoon) : le chapitre est le dernier nombre avant la barre.
    let m = t.match(/^(?:ep\.?|[ée]pisode)\s*[^|]*?-\s*(\d+(?:[.,]\d+)?)\s*\|\s*(.+)$/i);
    if (m) { const s = nettoyerNom(m[2].split('|')[0]); if (s && !NOMS_SITES.test(s)) return { serie: s, chapitre: num(m[1]) }; }
    // Sinon on coupe sur « | », on garde la partie qui contient « Chapitre N ».
    const parties = t.split('|').map(p => p.trim()).filter(Boolean);
    const idx = parties.findIndex(p => RE_CHAP.test(p));
    if (idx < 0) return null;
    const p = parties[idx];
    m = p.match(RE_CHAP);
    const chapitre = num(m[1]);
    let serie = nettoyerNom(p.slice(0, m.index));
    if (!serie) {   // « Épisode 12 - Titre » ou « Ep.77 - 77 | Série » : on cherche le nom ailleurs
      const autres = parties.filter((_, i) => i !== idx).map(nettoyerNom).filter(x => x && !NOMS_SITES.test(x));
      serie = autres[0] || '';
    }
    // « X Chapitre N - PhenixScans » : le nom du site traîne après un tiret, déjà exclu car après le numéro.
    if (!serie || NOMS_SITES.test(serie)) return null;
    return { serie, chapitre };
  }

  // Cherche aussi un chapitre dans une liste de textes (H1, élément « courant »…).
  // Renvoie le premier numéro de chapitre trouvé (le nom de série n'est pas exigé).
  function chapitreDansTextes(textes) {
    for (const x of textes || []) {
      const m = String(x || '').match(RE_CHAP) || String(x || '').match(/^\s*(\d+(?:[.,]\d+)?)\s*$/);
      if (m) return num(m[1]);
    }
    return null;
  }

  // Détection complète : adresse d'abord, puis titre d'onglet, puis H1/éléments.
  // entree = { url, titreOnglet, h1, extras:[textes] }  ->  { site, serie, slug, noms:[...], chapitre, lien } ou null
  function detecter(entree) {
    const url = entree.url;
    const a = analyserLien(url);
    const textes = [entree.titreOnglet, entree.h1];
    let chapitre = a && a.chapitre != null ? a.chapitre : null;
    let serieTitre = null;
    if (chapitre == null) {
      for (const tx of textes) { const r = analyserTitre(tx); if (r) { chapitre = r.chapitre; serieTitre = r.serie; break; } }
    }
    if (chapitre == null) chapitre = chapitreDansTextes([entree.h1, ...(entree.extras || [])]);
    if (chapitre == null || !(chapitre >= 0 && chapitre < 10000)) return null;
    let site, serie, slug;
    if (a) { site = a.site; slug = a.slug; serie = serieTitre || a.serie; }
    else if (serieTitre) {
      try { site = new URL(url).hostname.replace(/^(www|m)\./, ''); } catch (e) { return null; }
      serie = serieTitre; slug = serieTitre;
    } else return null;
    const noms = [...new Set([slug, serieTitre].filter(Boolean))];
    return { site, serie, slug, noms, chapitre, lien: url };
  }

  // Deux noms normalisés se ressemblent-ils ? (même tolérance que lien.js)
  function proche(x, y) {
    if (!x || !y) return false;
    if (x === y) return true;
    const c = x.length < y.length ? x : y, l = x.length < y.length ? y : x;
    return c.length >= 8 && l.includes(c) && c.length / l.length >= 0.7;
  }

  // Retrouve la série dans la bibliothèque (titre, slug de url_lecture, slug de source.url).
  function trouverTitre(titres, noms) {
    const cibles = noms.map(normaliser).filter(Boolean);
    const slugDe = lien => { const b = lien ? analyserLien(lien) : null; return b ? normaliser(b.slug) : ''; };
    return titres.find(t => cibles.some(c => proche(normaliser(t.titre), c) || proche(slugDe(t.url_lecture), c) || proche(slugDe(t.source && t.source.url), c))) || null;
  }

  // Identifiant unique en forme de slug.
  function idUnique(titres, serie) {
    const base = String(serie).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'serie';
    const pris = new Set(titres.map(t => t.id));
    let id = base, n = 2;
    while (pris.has(id)) id = base + '-' + (n++);
    return id;
  }

  // Lit la liste des chapitres de Scan-Manga (<select id="select_chapter">).
  // options = [{ texte: '100', valeur: '585005' }, ...]  ->  { ids: { '100': 585005, ... }, vf: 100 } ou null.
  // On ne garde que le numéro et l'id : rien d'autre (pas d'images).
  function lireListeChapitres(options) {
    const ids = {}; let vf = null, n = 0;
    for (const o of options || []) {
      const m = String(o.texte || '').trim().match(/^(?:chapitre\s*)?(\d+(?:[.,]\d+)?)$/i);
      const id = /^\d+$/.test(String(o.valeur || '').trim()) ? Number(o.valeur) : null;
      if (!m || !id) continue;
      const cle = String(Number(m[1].replace(',', '.')));   // « 065 » -> « 65 »
      ids[cle] = id; n++;
      if (vf == null || Number(cle) > vf) vf = Number(cle);
    }
    return n ? { ids, vf } : null;
  }

  // Recopie la table sm_ids / sm_slug / dernier_vf_site dans le titre. Renvoie true si quelque chose a changé.
  function noterSm(t, s, maintenant) {
    const sm = s.sm; if (!sm || !sm.ids) return false;
    let change = false;
    if (JSON.stringify(t.sm_ids || null) !== JSON.stringify(sm.ids)) { t.sm_ids = sm.ids; change = true; }
    if (s.slug && t.sm_slug !== s.slug) { t.sm_slug = s.slug; change = true; }
    if (sm.vf != null && !(Number(t.dernier_vf_site) >= sm.vf)) {   // la VF du site a augmenté (ou première fois)
      t.dernier_vf_site = sm.vf; t.date_vf_site = maintenant; change = true;
    }
    return change;
  }

  // Applique le suivi sur les données. Renvoie { modifie, message } (data est modifié sur place).
  function appliquer(data, s, maintenant) {
    if (!data || !Array.isArray(data.titres)) throw new Error('bibliotheque.json invalide');
    const t = trouverTitre(data.titres, s.noms);
    if (t) {
      // Table des chapitres Scan-Manga : écrite si elle (ou la dernière VF) a changé, même si le chapitre n'est pas nouveau.
      let change = noterSm(t, s, maintenant);
      const lu = t.lu == null ? null : Number(t.lu);
      if (lu == null || s.chapitre > lu) {   // jamais de retour en arrière sur lu
        t.lu = s.chapitre; t.url_lecture = s.lien; t.maj_lu = maintenant; change = true;
        return { modifie: true, message: 'Suivi auto : ' + t.titre + ' ch. ' + s.chapitre };
      }
      return change ? { modifie: true, message: 'Suivi auto : liste des chapitres de ' + t.titre } : { modifie: false, message: '' };
    }
    const neuf = { id: idUnique(data.titres, s.serie), titre: s.serie, url_lecture: s.lien, site: s.site, lu: s.chapitre,
      statut: 'en_cours', anilist_id: null, mangadex_id: null, couverture: null, genres: [], tags: [],
      ajoute: maintenant, maj_lu: maintenant, source: { type: 'auto', url: '' } };
    noterSm(neuf, s, maintenant);
    data.titres.push(neuf);
    return { modifie: true, message: 'Suivi auto : ' + s.serie + ' ch. ' + s.chapitre };
  }

  // Exposé pour les tests (node n'a pas de « document »).
  if (typeof document === 'undefined') {
    globalThis.SuiviAuto = { titreLisible, normaliser, analyserLien, analyserTitre, detecter, trouverTitre, appliquer, idUnique, lireListeChapitres };
    return;
  }

  // =====================================================================
  // PARTIE 2 : DANS LA PAGE (stockage, réseau, toast, surveillance)
  // =====================================================================

  const DELAI_LECTURE = 20000;   // 20 s sur la page avant d'enregistrer
  const FICHIER = 'bibliotheque.json';
  const GM_OK = typeof GM !== 'undefined' && GM;

  // --- Stockage : GM.* (asynchrone), repli localStorage ---
  async function lireVal(cle) {
    if (GM_OK && GM.getValue) return GM.getValue(cle, null);
    try { return JSON.parse(localStorage.getItem('suiviAuto.' + cle)); } catch (e) { return null; }
  }
  async function ecrireVal(cle, v) {
    if (GM_OK && GM.setValue) return GM.setValue(cle, v);
    localStorage.setItem('suiviAuto.' + cle, JSON.stringify(v));
  }
  async function effacerVal(cle) {
    if (GM_OK && GM.deleteValue) return GM.deleteValue(cle);
    localStorage.removeItem('suiviAuto.' + cle);
  }

  // --- Petit message discret en bas de page ---
  function toast(texte) {
    const d = document.createElement('div');
    d.textContent = texte;
    d.setAttribute('style', 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483647;' +
      'background:rgba(20,20,20,.9);color:#fff;font:13px/1.3 -apple-system,sans-serif;padding:8px 14px;border-radius:16px;' +
      'box-shadow:0 2px 8px rgba(0,0,0,.4);pointer-events:none;max-width:90vw;text-align:center');
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 3000);
  }

  // --- Jeton : demandé une seule fois, jamais affiché ---
  // Sur iPhone, Safari bloque une fenêtre « prompt » ouverte par un minuteur :
  // on affiche donc un bouton à toucher (geste de l'utilisateur) pour coller le jeton.
  function boutonJeton(apres) {
    if (document.getElementById('mes-scans-jeton')) return;
    const b = document.createElement('button');
    b.id = 'mes-scans-jeton';
    b.textContent = '📚 Mes scans : touche ici pour coller ton jeton';
    b.setAttribute('style', 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483647;' +
      'background:#7c5cff;color:#fff;font:15px/1.3 -apple-system,sans-serif;padding:12px 18px;border:0;border-radius:18px;' +
      'box-shadow:0 2px 10px rgba(0,0,0,.5);max-width:92vw');
    b.addEventListener('click', async () => {
      const jeton = (prompt('Mes scans : colle ton jeton GitHub (dépôt scans-data).') || '').trim();
      if (!jeton) return;
      await ecrireVal('config', { jeton, proprio: 'gailenguenec-alt', depot: 'scans-data' });
      b.remove();
      toast('Mes scans : jeton enregistré');
      if (apres) apres();
    });
    document.body.appendChild(b);
  }

  async function configuration(apres) {
    const c = await lireVal('config');
    if (c && c.jeton) return c;
    boutonJeton(apres);
    return null;
  }
  async function effacerJeton() { await effacerVal('config'); toast('Mes scans : jeton effacé'); }

  // --- Réseau : GM.xmlHttpRequest (contourne la CSP des sites), repli fetch ---
  function http(methode, url, entetes, corps) {
    const gmx = GM_OK && GM.xmlHttpRequest ? GM.xmlHttpRequest : (typeof GM_xmlhttpRequest !== 'undefined' ? GM_xmlhttpRequest : null);
    if (gmx) {
      return new Promise((ok, ko) => {
        let fini = false;
        const fin = (r) => { if (!fini) { fini = true; ok({ status: r.status, texte: r.responseText || '' }); } };
        const p = gmx({ method: methode, url, headers: entetes, data: corps, timeout: 20000,
          onload: fin, onerror: () => { if (!fini) { fini = true; ko(new Error('réseau')); } }, ontimeout: () => { if (!fini) { fini = true; ko(new Error('délai')); } } });
        if (p && typeof p.then === 'function') p.then(fin, e => { if (!fini) { fini = true; ko(e); } });   // GM.xmlHttpRequest renvoie parfois une promesse
      });
    }
    return fetch(url, { method: methode, headers: entetes, body: corps }).then(async r => ({ status: r.status, texte: await r.text() }));
  }

  const versBase64 = txt => { const o = new TextEncoder().encode(txt); let s = ''; o.forEach(b => s += String.fromCharCode(b)); return btoa(s); };
  const depuisBase64 = b64 => { const bin = atob(b64.replace(/\s/g, '')); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); };

  class ErreurJeton extends Error {}

  function api(c) {
    const base = `https://api.github.com/repos/${encodeURIComponent(c.proprio)}/${encodeURIComponent(c.depot)}/contents/${FICHIER}`;
    const ent = (accept) => ({ Authorization: 'Bearer ' + c.jeton, Accept: accept, 'X-GitHub-Api-Version': '2022-11-28' });
    return {
      // Lit le fichier : { data, sha }
      async lire() {
        const r = await http('GET', base, ent('application/vnd.github+json'));
        if (r.status === 401 || r.status === 403) throw new ErreurJeton();
        if (r.status !== 200) throw new Error('lecture ' + r.status);
        const j = JSON.parse(r.texte);
        if (!j.content || j.encoding === 'none') {   // fichier > 1 Mo : version « brute », sha gardé
          const b = await http('GET', base, ent('application/vnd.github.raw+json'));
          if (b.status !== 200) throw new Error('lecture brute ' + b.status);
          return { data: JSON.parse(b.texte), sha: j.sha };
        }
        return { data: JSON.parse(depuisBase64(j.content)), sha: j.sha };
      },
      // Écrit le fichier : renvoie le statut HTTP
      async ecrire(data, sha, message) {
        const corps = JSON.stringify({ message, sha, content: versBase64(JSON.stringify(data, null, 2) + '\n') });
        const r = await http('PUT', base, { ...ent('application/vnd.github+json'), 'Content-Type': 'application/json' }, corps);
        if (r.status === 401 || r.status === 403) throw new ErreurJeton();
        return r.status;
      },
    };
  }

  // --- Enregistre le suivi (relit et réessaie 2 fois en cas de conflit 409) ---
  async function enregistrer(s) {
    const c = await configuration(() => enregistrer(s).catch(e =>
      toast(e instanceof ErreurJeton ? 'Mes scans : jeton refusé' : 'Mes scans : erreur réseau')));
    if (!c) return;
    const gh = api(c);
    for (let essai = 0; essai < 3; essai++) {
      const { data, sha } = await gh.lire();
      const res = appliquer(data, s, new Date().toISOString());
      if (!res.modifie) return;
      const statut = await gh.ecrire(data, sha, res.message);
      if (statut === 200 || statut === 201) { toast('✓ Mes scans : ch. ' + s.chapitre); return; }
      if (statut !== 409 && statut !== 422) throw new Error('écriture ' + statut);
    }
    throw new Error('conflit répété');
  }

  // --- Lecture de la page (titre, H1, élément « chapitre courant » générique) ---
  function lirePage() {
    const h1 = (document.querySelector('h1') || {}).textContent || '';
    const extras = [];
    // Éléments « courants » fréquents sur les lecteurs (liste déroulante, lien actif…)
    const sels = ['select option:checked', '[aria-current="page"]', '[aria-current="true"]', '.chapter-title', '.current-chapter', '[class*="chapitre"][class*="actif"]'];
    for (const sel of sels) { const e = document.querySelector(sel); if (e && e.textContent) extras.push(e.textContent.trim().slice(0, 120)); }
    return { url: location.href, titreOnglet: document.title, h1: h1.trim().slice(0, 200), extras };
  }

  // --- Scan-Manga : liste des chapitres de la page (numéro + id seulement) ---
  function lireSm(s) {
    if (!s || s.site !== 'scan-manga.com') return null;
    const opts = Array.from(document.querySelectorAll('#select_chapter option')).map(o => ({ texte: o.textContent, valeur: o.value }));
    return lireListeChapitres(opts);
  }

  // --- Surveillance : 20 s sur le même chapitre avant d'enregistrer (marche aussi pour les SPA) ---
  let cleEnCours = '', minuteur = null, dejaFait = '';
  function verifier() {
    let s = null;
    try { s = detecter(lirePage()); } catch (e) { s = null; }
    const cle = s ? s.slug + '|' + s.chapitre + '|' + s.lien : '';
    if (cle === cleEnCours) return;          // rien n'a changé
    cleEnCours = cle;
    clearTimeout(minuteur);
    if (!s || cle === dejaFait) return;
    toast('📚 Mes scans : ch. ' + s.chapitre + ' détecté (noté dans 20 s)');
    minuteur = setTimeout(async () => {
      // On revérifie : on est toujours sur le même chapitre ?
      let s2 = null; try { s2 = detecter(lirePage()); } catch (e) {}
      if (!s2 || s2.slug + '|' + s2.chapitre + '|' + s2.lien !== cle) return;
      dejaFait = cle;
      s2.sm = lireSm(s2);
      try { await enregistrer(s2); }
      catch (e) {
        dejaFait = '';
        toast(e instanceof ErreurJeton ? 'Mes scans : jeton refusé' : 'Mes scans : erreur réseau');
      }
    }, DELAI_LECTURE);
  }

  // --- Démarrage ---
  // Effacer le jeton : menu du script, ou ouvrir n'importe quelle page du site avec #scans-effacer-jeton
  const reg = GM_OK && GM.registerMenuCommand ? GM.registerMenuCommand : (typeof GM_registerMenuCommand !== 'undefined' ? GM_registerMenuCommand : null);
  try { if (reg) reg('Mes scans : effacer le jeton', effacerJeton); } catch (e) {}
  if (location.hash === '#scans-effacer-jeton') { effacerJeton(); return; }

  verifier();
  setInterval(verifier, 2000);   // pages qui changent sans recharger (aniverse, anime-sama)
})();

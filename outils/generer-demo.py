"""Génère les icônes PNG (192/512) et les données d'essai du mode démo.
Lancer : python outils/generer-demo.py   (depuis le dossier app)
Aucune dépendance : seulement la bibliothèque standard de Python."""
import json, struct, zlib, base64, colorsys, os, urllib.parse

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------- Icônes PNG ----------
def png(taille, chemin):
    """Dessine un carré arrondi dégradé violet->rose avec un livre stylisé."""
    lignes = bytearray()
    r = taille * 0.22  # rayon des coins
    for y in range(taille):
        lignes.append(0)  # filtre PNG « aucun »
        for x in range(taille):
            # coins arrondis (transparent en dehors)
            cx = min(max(x, r), taille - r); cy = min(max(y, r), taille - r)
            if (x - cx) ** 2 + (y - cy) ** 2 > r * r:
                lignes += bytes((0, 0, 0, 0)); continue
            t = (x + y) / (2 * taille)
            rouge = int(124 + (255 - 124) * t); vert = int(92 + (92 - 92) * t); bleu = int(255 + (170 - 255) * t)
            # « livre » : deux pages claires au centre
            u = x / taille; v = y / taille
            if 0.26 < u < 0.74 and 0.28 < v < 0.72 and not (0.485 < u < 0.515):
                rouge, vert, bleu = 245, 242, 255
            lignes += bytes((rouge, vert, bleu, 255))
    def bloc(nom, data):
        c = struct.pack(">I", len(data)) + nom + data
        return c + struct.pack(">I", zlib.crc32(nom + data) & 0xffffffff)
    contenu = b"\x89PNG\r\n\x1a\n" + bloc(b"IHDR", struct.pack(">IIBBBBB", taille, taille, 8, 6, 0, 0, 0)) \
        + bloc(b"IDAT", zlib.compress(bytes(lignes), 9)) + bloc(b"IEND", b"")
    open(chemin, "wb").write(contenu)

for t in (192, 512):
    png(t, os.path.join(ICI, "icons", f"icone-{t}.png"))

# ---------- Couvertures SVG en data: ----------
def couv(titre, teinte):
    c1 = "#%02x%02x%02x" % tuple(int(v * 255) for v in colorsys.hsv_to_rgb(teinte, .65, .75))
    c2 = "#%02x%02x%02x" % tuple(int(v * 255) for v in colorsys.hsv_to_rgb((teinte + .12) % 1, .8, .30))
    mots = titre.split()[:3]
    texte = "".join(f'<text x="150" y="{200 + i * 38}" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="30" fill="#fff">{m}</text>' for i, m in enumerate(mots))
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 450"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
           f'<stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient></defs>'
           f'<rect width="300" height="450" fill="url(#g)"/><circle cx="240" cy="70" r="60" fill="#fff" opacity=".12"/>{texte}</svg>')
    return "data:image/svg+xml;base64," + base64.b64encode(svg.encode()).decode()

# (id, titre, site, lu, statut, anilist, genres, tags, dernier, jours, etat)
T = [
 ("t1", "Tour des Ombres", "exemple-scans.org", 118, "en_cours", 101, ["Action", "Fantasy"], ["Donjons", "Magie"], 121, 1, "ok"),
 ("t2", "Le Dernier Mage", "lecture-demo.net", 45, "en_cours", 102, ["Fantasy", "Aventure"], ["Réincarnation"], 45, 6, "ok"),
 ("t3", "Cœur de Verre", "exemple-scans.org", 30, "en_cours", 103, ["Romance", "Drame"], ["Lycée"], 32.5, 2, "ok"),
 ("t4", "Chasseur de Nuit", "manga-demo.com", 200, "en_cours", 104, ["Action", "Surnaturel"], ["Chasseurs"], 203, 0, "ok"),
 ("t5", "Cuisine du Roi", "lecture-demo.net", 12, "pause", 105, ["Comédie", "Slice of life"], ["Cuisine"], 15, 20, "ok"),
 ("t6", "Étoile Filante", "manga-demo.com", 88, "en_cours", 106, ["Science-fiction"], ["Espace"], 88, 12, "a_verifier"),
 ("t7", "Pacte des Lames", "exemple-scans.org", 150, "fini", 107, ["Action", "Historique"], ["Samouraï"], 150, 90, "ok"),
 ("t8", "Académie Zéro", "lecture-demo.net", None, "en_cours", 108, ["Fantasy", "École"], ["Magie", "Académie"], 10, 3, "a_verifier"),
]
import datetime
auj = datetime.date(2026, 12, 19)
bib, chap = [], {}
for i, (id_, titre, site, lu, st, al, g, tg, dern, j, etat) in enumerate(T):
    bib.append({"id": id_, "titre": titre, "url_lecture": f"https://{site}/serie/{id_}/chapitre-{lu or 1}", "site": site, "lu": lu,
                "statut": st, "anilist_id": al, "mangadex_id": None, "couverture": couv(titre, i / 8), "genres": g, "tags": tg,
                "ajoute": "2026-0%d-1%d" % (1 + i % 9, i), "source": {"type": "html", "url": f"https://{site}/serie/{id_}"}})
    chap[id_] = {"dernier": dern, "date_dernier": (auj - datetime.timedelta(days=j)).isoformat(),
                 "url_dernier": f"https://{site}/serie/{id_}/chapitre-{dern}", "etat": etat, "echecs": 3 if etat == "a_verifier" else 0, "methode": "html"}
# VF d'essai : t1 (VF en avance sur lu), t3 (VF rattrapée), t4 (VF en avance), t5 (pas de VF -> badge EN discret)
VF = {"t1": (120, 2), "t3": (30, 5), "t4": (201, 1)}
for id_, (n, j) in VF.items():
    chap[id_].update({"dernier_vf": n, "date_vf": (auj - datetime.timedelta(days=j)).isoformat(),
                      "url_vf": f"https://fr.exemple.org/{id_}/chapitre-{n}"})
# Titres de démo : t2 a un lien cassé (recherche Google) ; maj_lu pour le tri « Lu récemment »
for k, t in enumerate(bib):
    t["maj_lu"] = (datetime.datetime(2026, 12, 19, 8) - datetime.timedelta(days=k * 2)).isoformat() + "Z" if t["lu"] is not None else None
bib[1]["url_lecture"] = "https://www.google.com/search?q=Le+Dernier+Mage+scan-manga"
ecrire = lambda nom, d: open(os.path.join(ICI, "demo", nom), "w", encoding="utf-8").write(json.dumps(d, ensure_ascii=False, indent=1))
ecrire("bibliotheque.json", {"version": 1, "titres": bib})
ecrire("chapitres.json", {"maj": "2026-12-19T06:00:00Z", "titres": chap})
props = [("Lames du Crépuscule", 201, ["Action", "Fantasy"], 84, ["t1", "t4"]), ("Le Café des Esprits", 202, ["Comédie", "Slice of life"], 79, ["t5"]),
         ("Vol Orbital", 203, ["Science-fiction", "Drame"], 81, ["t6"]), ("Lycée des Sorciers", 204, ["Fantasy", "École"], 77, ["t8", "t2"])]
ecrire("propositions.json", {"maj": "2026-12-19T06:00:00Z", "liste": [
    {"anilist_id": a, "titre": t, "couverture": couv(t, .5 + k / 9), "genres": g, "score": s, "parce_que": p, "lien": f"https://anilist.co/manga/{a}"}
    for k, (t, a, g, s, p) in enumerate(props)]})
ecrire("webtoon.json", {"series": [{"id": "error", "titre": "ERROR : My Girl in My Head", "chapitres": [
    {"n": 1, "dossier": "ch01", "images": [f"ERROR_ch01_{i:03d}.jpg" for i in range(1, 7)]},
    {"n": 2, "dossier": "ch02", "images": [f"ERROR_ch02_{i:03d}.jpg" for i in range(1, 5)]}]}]})
print("OK : icônes et données d'essai écrites dans", ICI)

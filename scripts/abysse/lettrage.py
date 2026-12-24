"""Retrouve le tracé vectoriel des lettres d'une affiche à partir de leur couleur à plat.

  python scripts/abysse/lettrage.py 13 99a6d3 --tol 16 --sortie dossier
  python scripts/abysse/lettrage.py 13          (sans couleur : liste les aplats)

Écrit <affiche>.png (contrôle : tracés numérotés sur l'affiche) et <affiche>.json (un tracé par
morceau, en pixels 3840 × 2160). Une lettre coupée par le monument donne plusieurs morceaux, ou un
morceau incomplet : à compléter à la main, d'après une lettre jumelle ou la logique du dessin.
Dépendances : pip install numpy opencv-python-headless potracer
"""
import argparse, json, os
import cv2
import numpy as np
import potrace

ICI = os.path.join(os.path.dirname(__file__), '../../src/assets/lab/typographie')


def masque(im, hexa, tol, fermer=2):
    c = np.array([int(hexa[i:i + 2], 16) for i in (4, 2, 0)], np.float32)
    m = (np.abs(im.astype(np.float32) - c).max(axis=2) <= tol).astype(np.uint8)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * fermer + 1, 2 * fermer + 1))
    return cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_OPEN, k), cv2.MORPH_CLOSE, k)


def tracer(m, x0=0, y0=0, lisse=.95, ecart=1.6, flou=1.3):
    """Masque binaire vers tracé « M L C Z »."""
    f = lambda p: f'{p.x + x0:.0f} {p.y + y0:.0f}'
    out = []
    m = np.pad(m, 8); x0 -= 8; y0 -= 8
    m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), flou) > .5
    for c in potrace.Bitmap(~m).trace(turdsize=60, alphamax=lisse, opticurve=True, opttolerance=ecart):
        s = [f'M {f(c.start_point)}']
        for g in c.segments:
            s.append(f'L {f(g.c)} L {f(g.end_point)}' if g.is_corner else f'C {f(g.c1)} {f(g.c2)} {f(g.end_point)}')
        out.append(' '.join(s) + ' Z')
    return ' '.join(out)


def ecrire(ident, lettres):
    """[(caractère, masque plein cadre)] vers src/scripts/abysse/traces/<ident>.json, lu par la merveille."""
    k = np.ones((5, 5), np.uint8)
    r = [{'c': c, 'd': tracer(cv2.morphologyEx(q, cv2.MORPH_CLOSE, k))} for c, q in lettres]
    f = os.path.join(os.path.dirname(__file__), f'../../src/scripts/abysse/traces/{ident}.json')
    json.dump(r, open(f, 'w'), indent=0, ensure_ascii=False)
    print(ident, [(q['c'], len(q['d'])) for q in r])


def morceaux(m, aire=1500):
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    r = []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a >= aire:
            r.append(((x, y, w, h), (lab[y:y + h, x:x + w] == i).astype(np.uint8)))
    return sorted(r, key=lambda q: q[0][0])


def couleurs(im, n=6):
    """Aplats les plus présents : les lettres y figurent, avec les bandes de côté."""
    q = im.reshape(-1, 3).astype(np.int64) // 3
    v, c = np.unique(q[:, 0] * 10000 + q[:, 1] * 100 + q[:, 2], return_counts=True)
    for k in np.argsort(-c)[:n]:
        b, g, r = (int(v[k] // 10000) * 3 + 1, int(v[k] // 100 % 100) * 3 + 1, int(v[k] % 100) * 3 + 1)
        print(f'#{r:02x}{g:02x}{b:02x}', int(c[k]))


if __name__ == '__main__':
    a = argparse.ArgumentParser()
    a.add_argument('affiche'); a.add_argument('couleur', nargs='?'); a.add_argument('--tol', type=float, default=16)
    a.add_argument('--aire', type=int, default=1500); a.add_argument('--sortie', default='.')
    a.add_argument('--zone', help='x0,y0,x1,y1 en pixels', default=None)
    o = a.parse_args()
    im = cv2.imread(f'{ICI}/{o.affiche}.png')
    if not o.couleur:
        raise SystemExit(couleurs(im))
    m = masque(im, o.couleur.lstrip('#'), o.tol)
    if o.zone:
        x0, y0, x1, y1 = map(int, o.zone.split(','))
        z = np.zeros_like(m); z[y0:y1, x0:x1] = 1; m &= z
    ms, vue = [], (im * 0.45).astype(np.uint8)
    for i, ((x, y, w, h), q) in enumerate(morceaux(m, o.aire)):
        p = np.pad(q, 2)
        ms.append({'i': i, 'boite': [int(v) for v in (x, y, w, h)], 'd': tracer(p, x - 2, y - 2)})
        vue[y:y + h, x:x + w][q > 0] = (90 + 60 * (i % 3), 255 - 70 * (i % 4), 80 + 85 * (i % 3))
        cv2.putText(vue, str(i), (x + 4, y - 14), cv2.FONT_HERSHEY_SIMPLEX, 2.2, (255, 255, 255), 5)
        print(i, ms[-1]['boite'], len(ms[-1]['d']), 'signes')
    os.makedirs(o.sortie, exist_ok=True)
    cv2.imwrite(f'{o.sortie}/{o.affiche}.png', cv2.resize(vue, (1920, 1080), interpolation=cv2.INTER_AREA))
    json.dump(ms, open(f'{o.sortie}/{o.affiche}.json', 'w'))

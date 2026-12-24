"""Lettres dessinées au trait : on relève les points sur l'affiche agrandie, on écrit des arêtes nettes.

Un contour = texte de points « x,y » séparés par des espaces. Suffixes : aucun, angle vif ;
« s », point lisse d'une courbe ; « t », raccord entre une droite et une courbe.
"""
import json, os, re
import cv2
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
AFFICHES = f'{ICI}/../../../src/assets/lab/typographie'
TRACES = f'{ICI}/../../../src/scripts/abysse/traces'


def points(texte):
    return [(float(a), float(b), c) for a, b, c in re.findall(r'(-?[\d.]+),(-?[\d.]+)([st]?)', texte)]


def deplacer(contours, x0, vers, sx=1., dy=0.):
    """Lettre jumelle : élargie de sx, l'abscisse x0 amenée en `vers`."""
    return [[((x - x0) * sx + vers, y + dy, c) for x, y, c in k] for k in contours]


def _d(p):
    n = len(p); P = [np.array(q[:2]) for q in p]; G = [q[2] for q in p]
    droit = [G[i] != 's' and G[(i + 1) % n] != 's' for i in range(n)]
    T = []
    for i in range(n):
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]
        if G[i] == 's':
            u, v = b - a, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v)
            t = u / lu * lv + v / lv * lu
        elif G[i] == 't':
            t = b - a if droit[i - 1] else c - b
        else:
            T.append(None); continue
        T.append(t / np.linalg.norm(t))
    f = lambda q: f'{q[0]:.1f} {q[1]:.1f}'.replace('.0 ', ' ').removesuffix('.0')
    s = f'M {f(P[0])}'
    for i in range(n):
        j = (i + 1) % n; a, b = P[i], P[j]
        if droit[i]:
            s += f' L {f(b)}' if j else ''
            continue
        l = np.linalg.norm(b - a) * .36
        # Sans tangente (angle vif), la courbe part vers la poignée d'en face.
        ca = a + T[i] * l if T[i] is not None else None
        cb = b - T[j] * l if T[j] is not None else None
        ca = a + (cb - a) * .4 if ca is None else ca
        cb = b + (ca - b) * .4 if cb is None else cb
        s += f' C {f(ca)} {f(cb)} {f(b)}'
    return s + ' Z'


def ecrire(ident, lettres):
    r = [{'c': c, 'd': ' '.join(_d(k) for k in ks)} for c, ks in lettres]
    json.dump(r, open(f'{TRACES}/{ident}.json', 'w'), indent=0, ensure_ascii=False)
    print(ident, [(q['c'], len(q['d'])) for q in r])
    return r


def controle(r, affiche, fichier, zone, k=2):
    """Les contours en rose sur l'affiche agrandie."""
    x0, y0, x1, y1 = zone
    im = cv2.resize(cv2.imread(f'{AFFICHES}/{affiche}.png')[y0:y1, x0:x1], None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    for q in r:
        for c in q['d'].split('Z')[:-1]:
            j = re.findall(r'[MLC]|-?[\d.]+', c); P = []; a = 0; cmd = ''
            while a < len(j):
                if j[a] in 'MLC':
                    cmd = j[a]; a += 1
                n = 6 if cmd == 'C' else 2
                v = np.array([float(x) for x in j[a:a + n]]).reshape(-1, 2); a += n
                if cmd == 'C':
                    p0 = P[-1]; P += [(1 - t) ** 3 * p0 + 3 * t * (1 - t) ** 2 * v[0] + 3 * t * t * (1 - t) * v[1] + t ** 3 * v[2] for t in np.linspace(.1, 1, 10)]
                else:
                    P.append(v[0])
            cv2.polylines(im, [np.int32((np.array(P) - (x0, y0) + .5) * k * 8)], True, (255, 0, 255), 1, cv2.LINE_AA, 3)
    cv2.imwrite(fichier, im)

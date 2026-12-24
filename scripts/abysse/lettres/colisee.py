"""Affiche 07. Lettres complétées : le « O » refermé d'après ses deux arcs visibles, le pied du « I » d'après
sa tête retournée, celui du « É » d'après le « E » qui suit."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from lettrage import *
from scipy.optimize import least_squares

im = cv2.imread(f'{ICI}/07.png')
m = masque(im, 'fac291', 22, 0)


def zone(x0, y0, x1, y1, aire=150):
    k = np.zeros_like(m); k[y0:y1, x0:x1] = m[y0:y1, x0:x1]
    r = np.zeros_like(m)
    for (x, y, w, h), q in morceaux(k, aire):
        r[y:y + h, x:x + w] |= q
    return r


def plat(x0, y0, x1, y1, tol=9, r=3, lisse=3.):
    """Sur la pierre, de teinte voisine : on garde l'aplat franc, sans le grain, puis on adoucit le bord."""
    v = cv2.GaussianBlur(im[y0:y1, x0:x1], (0, 0), 1.2).astype(np.float32)
    q = (np.abs(v - np.array((145, 194, 250), np.float32)).max(2) <= tol).astype(np.uint8)
    e = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1))
    q = cv2.morphologyEx(q, cv2.MORPH_CLOSE, e(2)); q = cv2.morphologyEx(q, cv2.MORPH_OPEN, e(r))
    n, lab, st, _ = cv2.connectedComponentsWithStats(q); q = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)
    q = cv2.dilate(cv2.morphologyEx(q, cv2.MORPH_CLOSE, e(8)), e(1))
    k = np.zeros_like(m); k[y0:y1, x0:x1] = cv2.GaussianBlur(q.astype(np.float32), (0, 0), lisse) > .5
    return k


C = plat(550, 580, 1070, 1165)
L = zone(1590, 675, 1900, 1125, 20000); L[960:] = plat(1590, 675, 1900, 1130, r=2, lisse=1.5)[960:]
S = zone(2145, 670, 2410, 1140, 20000); S[960:] = plat(2140, 670, 2420, 1145, r=2, lisse=2)[960:]
E = zone(2785, 675, 3110, 1125, 20000)
# « O » : deux ellipses penchées, calées sur l'arc de droite et sur le bout vu dans l'arcade.
arc = m[:, 1440:1570]
dehors = [(np.nonzero(arc[y])[0].max() + 1440, y) for y in range(735, 960, 8)] + [(1120, 1010), (1124, 1018), (1129, 1025)]
# Bord intérieur relevé à la main : la pierre brouille la mesure automatique.
dedans = [(1463, 780), (1477, 800), (1487, 820), (1495, 840), (1505, 880), (1506, 915), (1505, 940), (1502, 960),
          (1137, 905), (1140, 935), (1144, 950), (1149, 965), (1154, 983)]
HAUT, BAS = 677, 1131


def ellipse(pts, b0, serre):
    P = np.array(pts, float)
    def f(p):
        x, y, a, b, t = p; dx, dy = P[:, 0] - x, P[:, 1] - y
        u, v = dx * np.cos(t) + dy * np.sin(t), dy * np.cos(t) - dx * np.sin(t)
        return np.r_[(np.hypot(u / a, v / b) - 1) * a, (y - (HAUT + BAS) / 2) * serre, (np.hypot(b * np.cos(t), a * np.sin(t)) - b0) * serre]
    r = least_squares(f, [1321, 904, 210, b0, 0], loss='soft_l1').x
    print('ellipse', np.round(r, 2), 'écart', np.median(np.abs(f(r)[:-2])).round(1))
    return r


O = np.zeros_like(m)
for r, c in ((ellipse(dehors, (BAS - HAUT) / 2, 3), 1), (ellipse(dedans, (BAS - HAUT) / 2 - 24, 2), 0)):
    t = np.linspace(0, 2 * np.pi, 400); x, y, a, b, w = r
    p = np.c_[x + a * np.cos(t) * np.cos(w) - b * np.sin(t) * np.sin(w), y + a * np.cos(t) * np.sin(w) + b * np.sin(t) * np.cos(w)]
    cv2.fillPoly(O, [np.round(p * 16).astype(np.int32)], c, shift=4)
# « I » : la tête, retournée au pied.
I = zone(1910, 675, 2130, 960, 8000)
bas = np.nonzero(E.any(1))[0].max(); tete = np.nonzero(I.any(1))[0].min()
fut = I[900]; I[900:bas - 59] = fut
I[bas - 59:bas + 1] = I[tete:tete + 60][::-1]
# « É » : la lettre jumelle, plus l'accent.
r = [np.roll(E, -d, 1) for d in range(340, 356)]
vu = zone(2430, 675, 2745, 960, 8000); vu[:, 2736:] = 0
k = min(range(16), key=lambda i: int((vu[675:950] ^ r[i][675:950]).sum())); print('décalage', 340 + k, int((vu[675:950] ^ r[k][675:950]).sum()))
A = r[k] | zone(2560, 515, 2680, 660, 2000)
M = [C, O, L, I, S, A, E]
ecrire('colisee', zip('COLISÉE', M))
if len(sys.argv) > 1:
    vue = (im * .45).astype(np.uint8)
    for i, q in enumerate(M):
        vue[q > 0] = vue[q > 0] // 3 + np.array((150, 110, 90) if i % 2 else (90, 140, 165), np.uint8)
    cv2.imwrite(sys.argv[1], cv2.resize(vue[480:1200, 540:3140], None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA))

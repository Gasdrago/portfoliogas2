"""Affiche 08. Lettres complétées derrière les colonnes : panses du « P » et du « R », bras du « E »,
jambe droite du « A ». Le dessin est géométrique : droites prolongées, courbes raccordées."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from lettrage import *

im = cv2.imread(f'{ICI}/08.png')
v = cv2.GaussianBlur(im, (0, 0), 1.5).astype(np.float32)
m = (np.abs(v - np.array((82, 115, 187), np.float32)).max(2) <= 13).astype(np.uint8)
e = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1))


chemins = []


def poly(*c):
    """Contours pleins ; un point est (x, y), une courbe ('C', p1, p2, p3). Le tracé exact est gardé dans `chemins`."""
    chemins.append(' '.join(('M' if i == 0 else 'L') + ' %d %d' % q if q[0] != 'C' else 'C ' + ' '.join('%d %d' % t for t in q[1:]) for i, q in enumerate(c)) + ' Z')
    k = np.zeros(im.shape[:2], np.uint8)
    pts = []
    for q in c:
        if q[0] == 'C':
            a, (b, d, f) = np.array(pts[-1], float), (np.array(t, float) for t in q[1:])
            t = np.linspace(0, 1, 60)[1:, None]
            pts += [tuple(p) for p in (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * d + t ** 3 * f]
        else:
            pts.append(q)
    cv2.fillPoly(k, [np.round(np.array(pts) * 16).astype(np.int32)], 1, shift=4, lineType=cv2.LINE_8)
    return k


HAUT, BAS = 892, 1427
P = poly((1098, HAUT), (1245, HAUT), ('C', (1322, HAUT), (1366, 945), (1357, 1030)), ('C', (1346, 1140), (1255, 1242), (1112, 1243)),
         (995, 1243), (898, BAS), (799, BAS)) & ~poly((1122, 976), (1212, 976), ('C', (1262, 976), (1283, 1022), (1272, 1062)), ('C', (1255, 1124), (1192, 1158), (1112, 1158)), (1032, 1158))
E = poly((1481, HAUT), (1741, HAUT), (1733, 974), (1524, 974), (1484, 1111), (1720, 1111), (1712, 1195), (1459, 1195), (1417, 1343), (1696, 1343), (1688, BAS), (1334, BAS))
T = poly((1786, 893), (2119, 893), (2119, 975), (1992, 975), (1981, 1426), (1885, 1426), (1913, 975), (1786, 975))
R = poly((2178, 892), (2325, 892), ('C', (2440, 892), (2540, 990), (2540, 1090)), ('C', (2540, 1150), (2508, 1190), (2454, 1214)), (2666, BAS), (2560, BAS), (2361, 1221), (2292, 1221), (2317, BAS), (2222, BAS)) \
    & ~poly((2262, 976), (2335, 976), ('C', (2405, 976), (2442, 1030), (2442, 1080)), ('C', (2442, 1120), (2410, 1150), (2372, 1150)), (2282, 1150))
A = poly((2751, 882), (3226, BAS), (3150, BAS), (3080, 1347), (2809, 1347), (2796, BAS), (2708, BAS)) & ~poly((2830, 1069), (3014, 1272), (2820, 1272))
M = [P, E, T, R, A]
for c, q in zip('PETRA', M):
    ys, xs = np.nonzero(q); z = m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    print(c, 'aplat hors du tracé :', int((z & (1 - q[ys.min():ys.max() + 1, xs.min():xs.max() + 1])).sum()), 'sur', int(z.sum()))
# Droites et courbes telles quelles : un tracé repris de l'image multiplie les points aux angles et bouche les contreformes.
d = [chemins[0] + ' ' + chemins[1], chemins[2], chemins[3], chemins[4] + ' ' + chemins[5], chemins[6] + ' ' + chemins[7]]
json.dump([{'c': c, 'd': t} for c, t in zip('PETRA', d)], open(os.path.join(os.path.dirname(__file__), '../../../src/scripts/abysse/traces/petra.json'), 'w'), indent=0, ensure_ascii=False)
if len(sys.argv) > 1:
    vue = (im * .8).astype(np.uint8)
    for q in M:
        c, _ = cv2.findContours(q, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); cv2.drawContours(vue, c, -1, (255, 255, 0), 2)
    cv2.imwrite(sys.argv[1], cv2.resize(vue[860:1460, 760:3280], None, fx=.7, fy=.7, interpolation=cv2.INTER_AREA))

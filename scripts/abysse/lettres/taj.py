"""Affiche 06. Les cyprès cachent des morceaux : le « A » est redessiné d'après ses trois exemplaires,
le bulbe du « J » par symétrie, sa boucle d'après la courbe visible à gauche."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from lettrage import *

im = cv2.imread(f'{ICI}/06.png')
m = masque(im, 'ca9158', 16)
S = 8  # suréchantillonnage : le bord des lettres redessinées reste lisse


def dessin(contours, dx=0):
    """Contours pleins (le premier) et évidés (les suivants), en pixels de l'affiche."""
    ox, l, y0, h = int(contours[0][0][0] + dx) - 400, 1200, 740, 560
    q = np.zeros((h * S, l * S), np.uint8)
    for i, c in enumerate(contours):
        cv2.fillPoly(q, [np.array([((x + dx - ox) * S, (y - y0) * S) for x, y in c]).round().astype(np.int32)], 0 if i else 1)
    r = np.zeros((2160, 3840 + 2 * l), np.uint8)
    r[y0:y0 + h, l + ox:2 * l + ox] = cv2.resize(q.astype(np.float32), (l, h), interpolation=cv2.INTER_AREA) > .5
    return r[:, l:l + 3840]


def courbe(*p, n=24):
    """Bézier cubique."""
    t = np.linspace(0, 1, n)[:, None]; a, b, c, d = (np.array(k, float) for k in p)
    return [tuple(k) for k in (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d]


def zone(x0, y0, x1, y1):
    k = np.zeros_like(m); k[y0:y1, x0:x1] = m[y0:y1, x0:x1]
    return k


A = [[(569, 1270)] + courbe((686, 822), (691, 801), (706, 789), (726, 789)) + [(825, 789), (945, 1270), (834, 1270), (809, 1150), (706, 1150), (680, 1270)],
     [(757.5, 868), (725, 1068), (792, 1068)]]
J = [[(1203, 789), (1308.5, 789), (1308.5, 1165)] + courbe((1308.5, 1165), (1308.5, 1232), (1254, 1270), (1186, 1270)) +
     courbe((1111, 1270), (1043, 1270), (988.5, 1232), (988.5, 1165)) + [(988.5, 1105), (1094, 1105), (1094, 1150)] +
     courbe((1094, 1150), (1094, 1180), (1112, 1196), (1148, 1196)) + courbe((1148, 1196), (1185, 1196), (1203, 1180), (1203, 1150))]
H = [[(2552.5, 790), (2647, 790), (2647, 985), (2781.5, 985), (2781.5, 790), (2874.5, 790), (2874.5, 1270), (2781.5, 1270), (2781.5, 1066), (2647, 1066), (2647, 1270), (2552.5, 1270)]]
M = [[(1602, 1270)] + courbe((1636, 828), (1638, 802), (1651, 789.5), (1676, 789.5)) + [(1781, 789.5), (1848, 1083)] +
     courbe((1905, 828), (1912, 802), (1922, 789.5), (1946, 789.5)) + [(2060.5, 789.5), (2092, 1270), (1986, 1270), (1966, 960), (1873, 1270), (1820, 1270), (1725.5, 953), (1710, 1270)]]
# Bulbe du « J » : la moitié visible, retournée.
b = zone(960, 1000, 1041, 1112); b |= np.roll(b[:, ::-1], 2 * 1040 - 3839, 1)
P = [('T', zone(180, 750, 560, 1285)), ('A', dessin(A)), ('J', dessin(J) | b), ('M', dessin(M)), ('A', dessin(A, 1555)),
     ('H', dessin(H) | zone(2750, 680, 2900, 830)), ('A', dessin(A, 2368)), ('L', zone(3350, 780, 3680, 1285))]
if __name__ == '__main__':
    ecrire('taj', P)
    vue = (im * .4).astype(np.uint8)
    for i, (c, q) in enumerate(P):
        vue[q > 0] = (255, 200, 150) if i % 2 else (150, 220, 255)
    vue[(m > 0) & (sum(q for _, q in P) == 0)] = (0, 0, 255)  # rouge : dessiné par Gaspard, absent d'ici
    cv2.imwrite(sys.argv[1], vue[660:1300, 120:3720])

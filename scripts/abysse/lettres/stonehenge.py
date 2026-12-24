"""Affiche 13. Lettres complétées : le premier « e » reprend son jumeau, le « h » le jambage du « n »."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from lettrage import *

im = cv2.imread(f'{ICI}/13.png')
m = masque(im, '8e9dc4', 16)
P = {}
z = lambda x0, y0, x1, y1: morceaux((lambda k: (k.__setitem__((slice(y0, y1), slice(x0, x1)), m[y0:y1, x0:x1]), k)[1])(np.zeros_like(m)))
cadre = lambda b, q: (lambda k: (k.__setitem__((slice(b[1], b[1] + b[3]), slice(b[0], b[0] + b[2])), q), k)[1])(np.zeros_like(m))
grands = [q for q in z(820, 1350, 3240, 1780) if q[0][3] > 150]
noms = 's t o n e h e n g e'.split()
print([b for b, _ in grands])
M = [cadre(b, q) for b, q in grands]


def caler(src, dst, dx, r=14):
    """Décalage qui superpose au mieux une lettre jumelle sur ce qu'on voit de l'autre."""
    ys, xs = np.nonzero(dst); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    best = None
    for ddx in range(dx - r, dx + r + 1):
        for ddy in range(-r, r + 1):
            t = np.roll(src, (ddy, ddx), (0, 1))[y0:y1, x0:x1]
            s = int((dst[y0:y1, x0:x1] & (1 - t)).sum())
            if best is None or s < best[0]:
                best = (s, ddx, ddy)
    print('calage', best, 'sur', int(dst.sum()))
    return np.roll(src, (best[2], best[1]), (0, 1))


# Premier « e » : le deuxième, décalé.
M[4] = caler(M[6], M[4], -462)
# « h » : jambage droit du premier « n ».
arche = M[5].copy(); arche[:, :2030] = 0; arche[:1436] = 0
n = M[3].copy(); n[:, :1560] = 0
M[5] = M[5] | caler(n, arche, 474, 24)
# « s » : boucle basse masquée par la pierre ; on la referme comme le haut, retourné.
s = M[0]; ys, xs = np.nonzero(s); cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
t = np.roll(np.rot90(s[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 2), 0)
k = np.zeros_like(s); k[ys.min():ys.max() + 1, xs.min() + 2:xs.max() + 3] = t
bas = k.copy(); bas[:1590] = 0; bas[:, 960:] = 0
M[0] = s | bas
ecrire('stonehenge', zip(noms, M))
vue = (im * .4).astype(np.uint8)
for i, q in enumerate(M):
    vue[q > 0] = (255, 200, 150) if i % 2 else (150, 220, 255)
cv2.imwrite(sys.argv[1], vue[1300:1760, 800:3260][::2, ::2])  # image de contrôle

"""Affiche 04, deux lignes : « jardin suspendus » et « de babylone ». Une barre continue relie les lettres
de chaque mot : chacune emporte le morceau de barre qui la couvre. Rien n'est caché ; la pierre claire du décor,
presque de la même couleur, est écartée."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from lettrage import *

im = cv2.imread(f'{ICI}/04.png')
X0, Y0 = 640, 820
m = masque(im, 'beb2b2', 10); z = np.zeros_like(m); z[Y0:1900, X0:2620] = m[Y0:1900, X0:2620]
# Le pied du « y » bave sur un pilastre clair.
for p in ([(1108, 250), (1130, 250), (1130, 271), (1108, 277)], [(944, 915), (1100, 905), (1100, 1060), (925, 1060), (925, 963)], [(760, 985), (795, 1000), (826, 1010), (826, 1060), (760, 1060)], [(958, 860), (985, 860), (985, 1000), (958, 1000)]):
    cv2.fillPoly(z, [np.array([(x + X0, y + Y0) for x, y in p], np.int32)], 0)
n, lab, st, _ = cv2.connectedComponentsWithStats(z, connectivity=8)


def mot(texte, graines, coupes):
    """graines : un point de chaque morceau du mot ; coupes : lignes brisées entre deux lettres, de haut en bas."""
    q = np.zeros_like(z)
    for x, y in graines:
        i = lab[y + Y0, x + X0]; assert i, (texte, x, y); q |= (lab == i).astype(np.uint8)
    yy = np.arange(2160); reste, r = q, []; xx = np.arange(3840)[None]
    for c, l in zip(texte, coupes + [[(4000, 0)]]):
        g = np.interp(yy, [p[1] + Y0 for p in l], [p[0] + X0 for p in l])[:, None]
        r.append((c, reste * (xx < g))); reste = reste * (xx >= g).astype(np.uint8)
    return r


v = lambda x: [(x, 0)]
P = mot('jardin', [(75, 585), (355, 475), (69, 556), (76, 640), (190, 630), (360, 590), (400, 580)], [v(103), v(170), v(242), [(362, 440), (340, 466), (340, 700)], v(384)])
P += mot('suspendus', [(700, 420), (932, 450), (1215, 350)], [v(668), v(786), v(904), v(1048), v(1190), v(1345), [(1580, 100), (1532, 145), (1532, 400)], v(1708)])
P += mot('de', [(270, 870)], [[(345, 800), (322, 830), (322, 1000)]])
P += mot('babylone', [(700, 800), (1205, 800)], [[(575, 760), (587, 800), (587, 1000)], v(690), [(790, 700), (806, 740), (806, 895), (772, 922), (772, 1060)], v(974), v(1036), v(1174), v(1334)])
if __name__ == '__main__':
    ecrire('babylone', P)
    vue = (im * .35).astype(np.uint8)
    for i, (c, q) in enumerate(P):
        vue[q > 0] = [(255, 200, 150), (150, 220, 255), (170, 255, 170)][i % 3]
    vue[(z > 0) & (sum(q.astype(int) for _, q in P) == 0)] = (0, 0, 255)
    cv2.imwrite(sys.argv[1], vue[Y0:1900, X0:2620])

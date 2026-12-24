"""Affiche 12. Un trait d'épaisseur constante qui finit en boucle. Le temple cache le bas du « n » et du « k »,
et presque toute la grande boucle du « o » : quatre de ses bords dépassent, ils tombent sur un même cercle."""
import sys, os, math
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from lettrage import *

im = cv2.imread(f'{ICI}/12.png')
m = masque(im, 'd08b40', 9)
Y, X = np.mgrid[0:2160, 0:3840]


def zone(x0, y0, x1, y1):
    k = np.zeros_like(m); k[y0:y1, x0:x1] = m[y0:y1, x0:x1]
    return k


def rect(q, x0, y0, x1, y1, v=1):
    q[y0:y1, x0:x1] = v


def boucle(q, cx, cy, R, r, plein=True):
    """Anneau ; le trou est toujours rouvert, même si la photo a bavé dedans."""
    d = np.hypot(X - cx, Y - cy)
    if plein:
        q[d <= R] = 1
    q[d <= r] = 0


def net(q, tiges=(), coins=(), trous=(), ferme=9, doux=5.5):
    """Le bord perd les bavures de la photo ; les tiges droites gardent leurs angles vifs."""
    q = (cv2.GaussianBlur(cv2.morphologyEx(q, cv2.MORPH_CLOSE, np.ones((ferme, ferme), np.uint8)).astype(np.float32), (0, 0), doux) > .5).astype(np.uint8)
    for t in tiges:
        rect(q, *t)
    for c in coins:
        cv2.fillPoly(q, [np.array(c, np.int32)], 1)
    for t in trous:
        boucle(q, t[0], t[1], 0, t[2], False)
    return q


# A : entier sur l'affiche.
A = zone(600, 510, 1200, 1060); boucle(A, 1089, 955, 0, 42, False); boucle(A, 882, 788, 0, 35, False)
A = net(A, [(708, 700, 776, 1052), (999, 650, 1066, 940)], [[(615, 820), (640, 866), (662, 838), (640, 798)]], [(1089, 955, 42)])
# n : la jambe droite finit en boucle, tournée vers la gauche ; le haut de la boucle se voit derrière le fronton.
n = zone(1230, 630, 1540, 880); rect(n, 1239, 640, 1307, 1052); rect(n, 1463, 790, 1531, 966); boucle(n, 1445, 966, 86, 40)
n = net(n, [(1239, 638, 1307, 1052), (1463, 800, 1531, 940)], trous=[(1445, 966, 40)])
# g : entier.
g = zone(1560, 680, 1945, 1185); boucle(g, 1855, 903, 0, 34, False); rect(g, 1880, 760, 1941, 890)
g = net(g, [(1612, 800, 1673, 950)], [[(1571, 1151), (1625, 1178), (1648, 1146), (1600, 1112)]], [(1855, 903, 34)])
# k : la jambe descend jusqu'à la ligne de base.
k = zone(2030, 515, 2340, 880); rect(k, 2041, 520, 2109, 1052); rect(k, 2265, 850, 2333, 1052)
k = net(k, [(2041, 520, 2109, 1052), (2265, 860, 2333, 1052)], [[(2250, 587), (2333, 587), (2298, 640), (2214, 640)]])
# o : grande boucle retrouvée (centre 2602, 865), ouverte en haut à droite, prolongée par la petite spirale.
o = zone(2390, 670, 2700, 960); boucle(o, 2613.5, 862, 0, 34, False)
d = np.hypot(X - 2602, Y - 865); a = np.degrees(np.arctan2(Y - 865, X - 2602))
o[(d <= 207) & (d >= 139) & ((a >= -61) | (a <= -172))] = 1
bout = (d <= 207) & (d >= 139) & (a >= -61) & (a <= -40)
o = net(o, ferme=3, doux=4); o[bout] = 1
# r : entier.
r = zone(2880, 660, 3200, 1060); boucle(r, 3111, 771, 0, 34, False)
r = net(r, [(2885, 669, 2953, 1052)])

P = list(zip('Angkor', (A, n, g, k, o, r)))
if __name__ == '__main__':
    ecrire('angkor', P)
    vue = (im * .4).astype(np.uint8)
    for i, (c, q) in enumerate(P):
        vue[q > 0] = (255, 200, 150) if i % 2 else (150, 220, 255)
    vue[(masque(im, 'd08b40', 12) > 0) & (sum(q for _, q in P) == 0)] = (0, 0, 255)
    cv2.imwrite(sys.argv[1], vue[480:1220, 580:3220])

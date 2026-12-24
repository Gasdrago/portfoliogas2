"""Affiche 02. Des lettres découpées droit : chaque lettre visible est ramenée à ses sommets. Le bas du « E » et du
« N » (cachés par le temple) et le pied gauche du « A » (caché par la pyramide) sont complétés par symétrie."""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from lettrage import *

im = cv2.imread(f'{ICI}/02.png')
blanc, ocre = masque(im, 'dcdfdf', 14), masque(im, 'a09752', 16)


def sommets(m, x0, y0, x1, y1, ecart=3.2):
    """Contours d'une lettre entière, réduits à leurs angles."""
    z = np.zeros_like(m); z[y0:y1, x0:x1] = m[y0:y1, x0:x1]
    z = cv2.morphologyEx(z, cv2.MORPH_OPEN, np.ones((13, 13), np.uint8))
    cs, _ = cv2.findContours(z, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    cs = [c for c in cs if cv2.contourArea(c) > (1500 if len(cs) else 0)]
    g = max(cs, key=cv2.contourArea)
    return [cv2.approxPolyDP(g, ecart, True)[:, 0]]


dec = lambda q, x, y: np.array(q) + (x, y)
E = dec([(1102, 29), (1325, 29), (1322, 90), (1348, 90), (1347, 112), (1257, 112), (1258, 91), (1291, 91), (1290, 71), (1184, 71), (1184, 148), (1219, 148),
         (1219, 118), (1244, 118), (1244, 213), (1219, 213), (1219, 185), (1184, 185), (1184, 259), (1296, 258), (1296, 238), (1265, 238), (1265, 211),
         (1346, 211), (1344, 238), (1322, 238), (1325, 300), (1100, 300), (1101, 271), (1135, 271), (1134, 58), (1102, 58)], 390, 260)
N = dec([(1342, 29), (1460, 29), (1460, 55), (1432, 55), (1535, 205), (1535, 55), (1506, 55), (1506, 29), (1628, 29), (1627, 55), (1586, 55), (1584, 300),
         (1552, 300), (1425, 113), (1426, 271), (1460, 271), (1460, 300), (1342, 300), (1342, 271), (1376, 271), (1377, 55), (1342, 55)], 390, 260)
A = [dec(q, 1980, 1180) for q in ([(1262, 176), (1523, 176), (1523, 232), (1470, 232), (1555, 581), (1614, 581), (1614, 636), (1426, 636), (1426, 581), (1475, 581),
     (1458, 487), (1327, 487), (1306, 581), (1355, 581), (1355, 636), (1167, 636), (1167, 581), (1230, 581), (1307, 232), (1262, 232)], [(1390, 245), (1336, 424), (1440, 421)])]
# Trois lettres que la couleur du ciel ou de l'herbe vient toucher : relevées sommet par sommet.
H2 = dec([(843, 29), (948, 29), (948, 58), (919, 58), (921, 146), (995, 146), (996, 58), (973, 58), (973, 29), (1076, 29), (1075, 58), (1047, 58), (1046, 273),
          (1075, 273), (1074, 300), (972, 300), (972, 272), (995, 272), (995, 188), (919, 188), (919, 272), (947, 272), (947, 300), (843, 300), (843, 272),
          (872, 272), (872, 58), (843, 58)], 390, 260)
T = dec([(382, 176), (707, 176), (710, 283), (753, 290), (753, 326), (596, 324), (600, 288), (650, 284), (650, 234), (581, 234), (581, 590), (643, 590), (643, 635),
         (422, 635), (424, 590), (489, 590), (503, 234), (433, 232), (433, 287), (474, 296), (468, 331), (328, 328), (329, 288), (377, 289)], 1980, 1180)
Z = dec([(835, 176), (1145, 176), (1143, 270), (902, 571), (1081, 567), (1083, 533), (1018, 528), (1018, 482), (1190, 480), (1190, 532), (1138, 534), (1134, 635),
         (817, 635), (818, 550), (1070, 241), (892, 241), (890, 273), (952, 276), (951, 323), (785, 323), (785, 281), (835, 273)], 1980, 1180)
L = [('C', sommets(blanc, 415, 280, 623, 566)), ('H', sommets(blanc, 623, 280, 866, 566)), ('I', sommets(blanc, 876, 280, 1012, 566)), ('C', sommets(blanc, 1022, 280, 1232, 566)),
     ('H', [H2]), ('E', [E]), ('N', [N]),
     ('I', sommets(ocre, 1990, 1190, 2290, 1822)), ('T', [T]), ('Z', [Z]), ('A', A)]
json.dump([{'c': c, 'd': ' '.join('M ' + ' L '.join(f'{x} {y}' for x, y in q) + ' Z' for q in p)} for c, p in L],
          open(f'{ICI}/../../../scripts/abysse/traces/chichen.json', 'w'), indent=0, ensure_ascii=False)
print([(c, sum(map(len, p))) for c, p in L])
if len(sys.argv) > 1:
    vue = (im * .4).astype(np.uint8); k = np.zeros(im.shape[:2], np.uint8)
    for i, (c, p) in enumerate(L):
        k[:] = 0; cv2.fillPoly(k, [np.array(q, np.int32) for q in p], 1); vu = blanc if i < 7 else ocre
        vue[k > 0] = (150, 220, 255); vue[(k > 0) & (vu == 0)] = (60, 60, 230)
    vue[((blanc | ocre) > 0) & (vue.sum(2) < 480)] = (60, 230, 60)
    cv2.imwrite(sys.argv[1], np.vstack([vue[260:600, 390:2050], cv2.resize(vue[1180:1840, 1980:3640], (1660, 660))]))

"""Affiche 11. « mausolee » puis « D'Halicarnasse ». Les statues et le grand guerrier cachent des morceaux :
les « a » reprennent le premier, seul entier ; le « D » et les jambages sont prolongés à la main."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from lettrage import *

im = cv2.imread(f'{ICI}/11.png')
v = cv2.GaussianBlur(im, (0, 0), 1.2).astype(np.float32)
m = (np.abs(v - np.array((0x76, 0x8e, 0xbe), np.float32)).max(2) <= 11).astype(np.uint8)
e = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1))
m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, e(2)), cv2.MORPH_OPEN, e(3))


def poly(*pts):
    k = np.zeros_like(m); cv2.fillPoly(k, [np.array(pts, np.int32)], 1); return k


def vu(*zone, aire=700):
    """Morceaux d'aplat dans une zone (rectangle x0, y0, x1, y1, ou contour)."""
    z = poly((zone[0], zone[1]), (zone[2], zone[1]), (zone[2], zone[3]), (zone[0], zone[3])) if len(zone) == 4 and not hasattr(zone[0], '__len__') else poly(*zone)
    r = np.zeros_like(m)
    for (x, y, w, h), q in morceaux(m & z, aire):
        r[y:y + h, x:x + w] |= q
    return r


def lisser(q):
    q = cv2.morphologyEx(q, cv2.MORPH_CLOSE, e(4))
    return (cv2.GaussianBlur(q.astype(np.float32), (0, 0), 2.6) > .5).astype(np.uint8)


# --- mausolee : tout est visible, il faut seulement séparer les lettres qui se touchent.
lm = vu((1590, 1150), (1770, 1130), (1794, 1180), (1794, 1345), (1590, 1385))
a1 = vu((1797, 1120), (1890, 1120), (1928, 1240), (1925, 1262), (1870, 1335), (1840, 1335), (1795, 1290))
u = vu(1928, 1080, 2062, 1320)
s1 = vu(2064, 1055, 2181, 1295)
o = vu((2178, 1130), (2250, 1030), (2310, 1030), (2359, 1118), (2359, 1135), (2290, 1265), (2260, 1265), (2178, 1160))
l1 = vu((2358, 905), (2420, 905), (2411, 1080), (2411, 1245), (2362, 1245), (2362, 1140), (2358, 1120))
e1 = vu((2412, 980), (2520, 980), (2562, 1035), (2556, 1096), (2530, 1230), (2470, 1230), (2412, 1110))
e2 = vu((2564, 1034), (2620, 950), (2735, 1010), (2735, 1040), (2660, 1200), (2620, 1210), (2558, 1096))

CLES = [(1863, 1126), (1923, 1250), (1850, 1329), (1795, 1262), (1803, 1190)]   # sommet, coin droit, pied, coin gauche, bras


def jumeau(cles, zone, base):
    """Le « a » entier, déformé sur celui-ci, n'est repris que là où une statue le cache."""
    A = np.array([(*c, 1) for c, k in zip(CLES, cles) if k], float); B = np.array([k for k in cles if k], float)
    M = np.linalg.lstsq(A, B, rcond=None)[0].T.astype(np.float32)
    t = (cv2.warpAffine(a1.astype(np.float32), M, m.shape[::-1], flags=cv2.INTER_LINEAR) > .5).astype(np.uint8)
    return base | (t & poly(*zone))


# --- D'Halicarnasse
D = poly((1384, 1552), (1392, 1542), (1406, 1541), (1433, 1574), (1452, 1580), (1470, 1604), (1481, 1624), (1500, 1632), (1514, 1650), (1500, 1668), (1478, 1698), (1450, 1732), (1420, 1766), (1400, 1784), (1386, 1782)) \
    & ~poly((1424, 1616), (1440, 1632), (1461, 1654), (1444, 1684), (1424, 1708))
D |= vu(1384, 1535, 1520, 1735, aire=200) & ~poly((1384, 1590), (1428, 1590), (1428, 1735), (1384, 1735))
apo = vu(1515, 1505, 1552, 1590)
H = vu(1555, 1500, 1697, 1775, aire=300) | poly((1656, 1650), (1690, 1650), (1690, 1690), (1688, 1758), (1680, 1769), (1664, 1770), (1656, 1762))
a2 = jumeau([(1757, 1570), (1816, 1702), (1736, 1772), (1694, 1692), (1701, 1614)], [(1708, 1625), (1770, 1640), (1800, 1700), (1790, 1735), (1760, 1790), (1715, 1790), (1722, 1730), (1716, 1690)], vu((1698, 1565), (1780, 1565), (1820, 1700), (1800, 1780), (1700, 1780), (1692, 1692), aire=200))
l2 = vu(1816, 1475, 1862, 1765) | poly((1826, 1730), (1857, 1730), (1857, 1746), (1848, 1758), (1830, 1760))
i = vu(1864, 1510, 1918, 1760, aire=300) | poly((1876, 1630), (1912, 1630), (1915, 1735), (1911, 1752), (1902, 1757), (1886, 1756), (1880, 1740))
c = vu(1920, 1535, 2048, 1760, aire=300) | poly((1932, 1656), (1974, 1648), (2024, 1694), (2044, 1716), (2042, 1750), (2020, 1752), (1994, 1730), (1950, 1685))
a3 = jumeau([(2127, 1531), (2197, 1668), (2112, 1748), (2049, 1670), (2057, 1580)], [(2095, 1640), (2150, 1600), (2185, 1650), (2196, 1668), (2176, 1702), (2150, 1760), (2110, 1760), (2110, 1690)], vu((2050, 1525), (2160, 1525), (2195, 1655), (2195, 1676), (2170, 1755), (2090, 1755), (2048, 1670), aire=200))
r = vu((2196, 1525), (2305, 1510), (2305, 1590), (2240, 1600), (2240, 1752), (2190, 1752), (2190, 1690), (2197, 1672))
n = vu((2308, 1495), (2440, 1495), (2466, 1560), (2466, 1735), (2308, 1740), aire=300) | poly((2312, 1560), (2350, 1560), (2350, 1728), (2322, 1731), (2316, 1722), (2312, 1660)) | poly((2430, 1575), (2462, 1575), (2461, 1650), (2458, 1722), (2430, 1724))
a4 = jumeau([(2550, 1486), None, (2540, 1727), (2478, 1648), (2468, 1545)], [(2585, 1560), (2680, 1560), (2680, 1720), (2575, 1720)], vu((2468, 1480), (2580, 1480), (2622, 1590), (2622, 1690), (2560, 1730), (2470, 1730), (2470, 1600), aire=300))
s2 = vu((2645, 1460), (2775, 1460), (2795, 1600), (2797, 1640), (2690, 1722), (2645, 1722))
s3 = vu(2803, 1440, 2966, 1715)
e3 = vu(2950, 1435, 3175, 1705)
M = [lisser(q) for q in (lm, a1, u, s1, o, l1, e1, e2, D, apo, H, a2, l2, i, c, a3, r, n, a4, s2, s3, e3)]
ecrire('mausolee', zip("mausoleeD'Halicarnasse", M))
if len(sys.argv) > 1:
    vue = (im * .6).astype(np.uint8)
    for j, q in enumerate(M):
        vue[q > 0] = vue[q > 0] // 2 + np.array(((120, 90, 40), (40, 110, 120), (110, 40, 110))[j % 3], np.uint8)
    cv2.imwrite(sys.argv[1], vue[880:1800, 1370:3190])

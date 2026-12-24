"""Affiche 01. Un dessin au compas : module de 366, fût de 102. On le redessine en arcs exacts, lettres
entières ; l'image de contrôle montre en rouge ce qui s'écarte de l'affiche.
Le fût du milieu du « m » passe devant la grande pyramide alors que ses voisins passent derrière :
le « m » est entier, derrière, et son fût central existe une seconde fois, devant (dernier tracé)."""
import json, math, os, sys
import cv2
import numpy as np

ICI = os.path.dirname(__file__)
R, r, F = 183, 81, 102
rad = math.radians


def arc(cx, cy, ray, a0, a1):
    """Arc en courbes de Bézier. Angles en degrés, 0 à droite, 90 en bas."""
    n = max(1, math.ceil(abs(a1 - a0) / 45)); s = ''
    for i in range(n):
        a, b = rad(a0 + (a1 - a0) * i / n), rad(a0 + (a1 - a0) * (i + 1) / n)
        k = 4 / 3 * math.tan((b - a) / 4) * ray
        p = [(cx + ray * math.cos(a) - k * math.sin(a), cy + ray * math.sin(a) + k * math.cos(a)),
             (cx + ray * math.cos(b) + k * math.sin(b), cy + ray * math.sin(b) - k * math.cos(b)),
             (cx + ray * math.cos(b), cy + ray * math.sin(b))]
        s += ' C ' + ' '.join(f'{x:.1f} {y:.1f}' for x, y in p)
    return s


def pts(*q): return ''.join(f' L {x} {y}' for x, y in q)
def dep(x, y): return f'M {x:.1f} {y:.1f}'
def pave(x0, y0, x1, y1): return dep(x0, y0) + pts((x1, y0), (x1, y1), (x0, y1)) + ' Z'
def rond(cx, cy, ray): return dep(cx + ray, cy) + arc(cx, cy, ray, 0, 360) + ' Z'


H, B = 1167, 1899                       # haut et bas du mot
j = math.degrees(math.acos(82 / R))     # où la panse rejoint le fût
i2 = math.degrees(math.acos(F / 264))
p = dep(180, H) + pts((282, H)) + arc(363, 1350, R, -180 + j, 180 - j) + pts((282, 1694), (180, 1694)) + ' Z ' + rond(363, 1350, r) + ' ' + pave(180, 1797, 546, B)
p = p.replace(f'L 282 {H} C', f'L 282 {H} L {363 - 82} {1350 - math.sqrt(R * R - 82 * 82):.1f} C')
y = (dep(634, H) + pts((736, H), (736, 1350)) + arc(817, 1350, r, 180, 0) + pts((898, H), (1000, H), (1000, 1533)) + arc(817, 1533, R, 0, 180)
     + pts((736, 1533)) + arc(817, 1533, r, 180, 0) + pts((898, 1514)) + arc(817, 1350, R, 63.7, 180) + ' Z ' + pave(634, 1797, 1000, B))
r_ = (dep(1090, B) + pts((1090, 1350)) + arc(1273, 1350, R, 180, 270) + pts((1456, H), (1456, 1441), (1354, 1441), (1354, H + F), (1273, H + F))
      + arc(1273, 1350, r, 270, 180) + pts((1192, B)) + ' Z')
a = (dep(1884, H) + pts((1884, B)) + arc(1884, 1533, 366, 90, 270) + ' Z ' + dep(1782, 1533 + 264 * math.sin(rad(i2)))
     + arc(1884, 1533, 264, 180 - i2, 180 + i2) + ' Z')
c = math.degrees(math.acos(132 / R))   # creux entre les deux arches
m = (dep(1987, B) + pts((1987, 1350)) + arc(2170, 1350, R, 180, 360 - c) + arc(2433, 1350, R, 180 + c, 360) + pts((2616, B), (2514, B), (2514, 1350))
     + arc(2433, 1350, r, 360, 180) + pts((2352, B), (2250, B), (2250, 1350)) + arc(2169, 1350, r, 360, 180) + pts((2088, B)) + ' Z')
i = pave(2700, H, 2802, H + F) + ' ' + pave(2700, 1349, 2802, B)
d = (dep(3158, H) + pts((3260, H), (3260, B), (3158, B)) + pts((3158, 1880)) + arc(3076, 1716, R, 63.4, 360 - 63.4) + ' Z ' + rond(3076, 1716, r))
k = math.degrees(math.asin(51 / 264))
e = (dep(3702, H) + pts((3702, 1584), (3443, 1584)) + arc(3702, 1533, 264, 180 - k, 90) + pts((3702, B)) + arc(3702, 1533, 366, 90, 270) + ' Z '
     + dep(3600, 1533 - 264 * math.sin(rad(i2))) + pts((3600, 1482), (3443, 1482)) + arc(3702, 1533, 264, 180 + k, 180 + i2) + ' Z')
fut = dep(2250, 1474) + pts((2352, 1566), (2352, B), (2250, B)) + ' Z'   # brisé selon l'arête de la pyramide : la couture s'y perd
L = list(zip('pyramide|', (p, y, r_, a, m, i, d, e, fut)))
json.dump([{'c': c, 'd': d} for c, d in L], open(f'{ICI}/../../../src/scripts/abysse/traces/pyramides.json', 'w'), indent=0, ensure_ascii=False)


def remplir(d):
    """Contrôle : le tracé peint en plein, trous compris."""
    t = d.split(); cs, q, n, cmd = [], [], 0, ''
    while n < len(t):
        if t[n].isalpha(): cmd = t[n]; n += 1
        if cmd == 'Z': cs.append(q); q = []; continue
        if cmd in 'ML': q.append((float(t[n]), float(t[n + 1]))); n += 2
        else:
            P = np.array([q[-1]] + [(float(t[n + 2 * u]), float(t[n + 2 * u + 1])) for u in range(3)]); n += 6
            for s in np.linspace(0, 1, 13)[1:]: q.append(tuple(P[0] * (1 - s) ** 3 + 3 * P[1] * s * (1 - s) ** 2 + 3 * P[2] * s * s * (1 - s) + P[3] * s ** 3))
    v = np.zeros((2160, 3840), np.uint8)
    cv2.fillPoly(v, [np.round(np.array(q)).astype(np.int32) for q in cs], 1)
    return v


if len(sys.argv) > 1:
    im = cv2.imread(f'{ICI}/../../../src/assets/lab/typographie/01.png')
    plat = (np.abs(im.astype(int) - (88, 154, 226)).max(2) <= 10)
    tout = np.zeros((2160, 3840), bool)
    for _, d in L: tout |= remplir(d) > 0
    vue = (im * .5).astype(np.uint8); vue[tout] = (150, 220, 255); vue[tout & ~plat] = (60, 60, 230)
    cv2.imwrite(sys.argv[1], vue[1130:1930, 120:3760][::2, ::2])

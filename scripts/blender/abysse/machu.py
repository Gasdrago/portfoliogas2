"""Machu Picchu, d'après l'affiche 03 : le Huayna Picchu en aiguille, l'éperon, les terrasses et la cité sans toits.

Le relief est un champ de hauteur tordu par un bruit dans l'espace (parois cannelées, surplombs), tiré en
volume puis allégé. Les terrasses suivent ses courbes de niveau, une marche tous les PAS mètres.
"""
from relief import *

OEIL = (0., -42., 13.); F = 3611.; PAS = .9
hasard = random.Random(3)
A = Grille(-36., 34., -32., 38., -2., 21.); XX, YY, G, bruit, lire = A.XX, A.YY, A.g, A.bruit, A.lire; X0, Y0, _ = A.o


def vers(px, py, d):
    """Point du monde sous un pixel de l'affiche, à la distance d de l'œil."""
    return np.array([(px - 1920) / F * d, OEIL[1] + d, OEIL[2] - (py - 1080) / F * d])


# --- Relief lisse -----------------------------------------------------------------------------
def crete(points, avant, arriere, rond=.5):
    """Ligne de crête donnée par des points de l'affiche (px, py, distance) : la silhouette tombe juste."""
    P = np.array([vers(*p) for p in points]); P = P[np.argsort(P[:, 0])]
    z = np.interp(XX, P[:, 0], P[:, 2]); y = np.interp(XX, P[:, 0], P[:, 1])
    bord = np.maximum(P[0, 0] - XX, XX - P[-1, 0]).clip(0)
    e = YY - y; e = np.where(e < 0, (np.sqrt(e * e + rond ** 2) - rond) * avant, (np.sqrt(e * e + rond ** 2) - rond) * arriere)
    return z - e - bord * 2.6


def dedans(poly):
    """Distance signée à un contour (négative dedans)."""
    n = len(poly); d = np.full(XX.shape, 1e9); c = np.zeros(XX.shape, bool)
    for i in range(n):
        (ax, ay), (bx, by) = poly[i - 1], poly[i]
        ux, uy = bx - ax, by - ay
        t = np.clip(((XX - ax) * ux + (YY - ay) * uy) / (ux * ux + uy * uy), 0, 1)
        d = np.minimum(d, np.hypot(XX - ax - ux * t, YY - ay - uy * t))
        c ^= ((ay > YY) != (by > YY)) & (XX < (bx - ax) * (YY - ay) / (by - ay + 1e-9) + ax)
    return np.where(c, -d, d)


PLATEAU = [(-19, -8), (-14, -14), (-6, -16), (2, -15.5), (7, -12), (10.5, -5), (12, 3), (11.5, 10), (7, 16), (-3, 15), (-9, 12.5), (-16, 11), (-20.5, 4)]
ville = lambda x, y: 8. + (y + 11) * .185 + .05 * np.maximum(-x - 6, 0) - .25 * np.maximum(x - 1, 0)
D = dedans(PLATEAU)
D = D + bruit(5, (9, 9)) * 1.1 + bruit(6, (4.5, 4.5), octaves=2) * .9 * adouci(1, 6, D)
ang = np.arctan2(YY - 0, XX + 3)  # direction depuis le milieu de la cité
# À droite et derrière, la paroi ; devant et à gauche, la pente douce des terrasses.
falaise = np.where(ang > -2.2, adouci(-.95, -.2, ang), 1 - adouci(-2.95, -2.5, ang))
pente = .78 + 1.3 * falaise * (ang > -1.6) + .25 * falaise * (ang < -1.6)
haut = np.minimum(ville(XX, YY), 12.4)
tombe = np.where(D > 0, D, 0) * pente
S = haut - tombe
S = np.where(S < 3, 3 - 4.6 * (1 - np.exp(-(3 - S) / 4.6 * .8)), S) - np.maximum(D - 11.5, 0) * .55  # pied évasé, noyé dans le sable

PIC = [(1600, 1130), (1645, 985), (1667, 955), (1715, 872), (1740, 825), (1755, 795), (1780, 762), (1815, 732), (1842, 708), (1866, 698), (1895, 700), (1920, 717),
       (1935, 745), (1950, 768), (1980, 805), (2010, 827), (2040, 870), (2080, 892), (2153, 927), (2233, 960), (2300, 972)]
EPAULE = [(2233, 966), (2310, 972), (2333, 972), (2355, 985), (2402, 1012), (2453, 1060), (2503, 1127), (2540, 1163), (2587, 1187), (2633, 1227), (2667, 1270),
          (2710, 1340), (2760, 1440), (2830, 1540), (2900, 1680)]
PETIT = [(1257, 1140), (1279, 1080), (1314, 1016), (1357, 950), (1396, 924), (1429, 937), (1461, 962), (1500, 1005), (1514, 1030), (1554, 1064), (1620, 1078), (1690, 1085), (1750, 1093), (1790, 1115), (1850, 1126)]
BUTTE = [(1540, 1040), (1557, 1016), (1571, 1001), (1600, 1006), (1643, 987), (1680, 965)]
pic = crete([(x, y, 65) for x, y in PIC], 2.5, 2.7)
epaule = crete([(x, y, 64 - i * .8) for i, (x, y) in enumerate(EPAULE)], 2., 2.4)
petit = crete([(x, y, 51.5) for x, y in PETIT], 1.75, 2.)
butte = crete([(x, y, 56) for x, y in BUTTE], 1.4, 1.6)
monts = np.maximum.reduce([pic, epaule, petit, butte])
roc = adouci(-.3, .5, monts - S)  # où la roche des pics l'emporte

# --- La cité : maisons posées à plat ----------------------------------------------------------
# x, y, angle (°), largeur, longueur, mur, pignon (0 : enclos), ton clair ou sombre
MAISONS = [
    # Rangée des trois portes, pignons vers l'œil, au bord de la place
    (-1.5, -11.6, -3, 2.3, 2.7, 1.4, 1.1, 0), (-1.7, -8.3, -3, 2.3, 2.6, 1.4, 0, 0), (-2., -5.1, -3, 2.3, 2.5, 1.4, 1.05, 0), (-2.3, -2., -4, 2.2, 2.4, 1.35, 1., 0), (-2.6, 1., -5, 2.2, 2.4, 1.3, 1., 0),
    # Deuxième rangée, une ruelle plus à gauche
    (-4.9, -11.9, 0, 2.5, 3., 1.45, 1.15, 0), (-5.1, -8.2, 0, 2.5, 2.8, 1.45, 0, 0), (-5.3, -4.8, 0, 2.4, 2.7, 1.4, 0, 0), (-5.6, -1.5, -1, 2.4, 2.5, 1.35, 0, 0), (-5.8, 1.6, -2, 2.3, 2.4, 1.3, 1., 0),
    # Quartier royal et temples, grands enclos ouverts à gauche
    (-8.6, -10.6, 5, 3., 3.4, 1.6, 0, 1), (-8.8, -6.3, 5, 3., 3.2, 1.5, 0, 1), (-9., -2.3, 4, 2.8, 3., 1.5, 1.1, 1), (-9.3, 1.5, 3, 2.7, 2.8, 1.4, 0, 1),
    (-12.6, -7.2, 9, 3., 3., 1.5, 0, 1), (-12.7, -3.2, 9, 2.9, 3., 1.5, 1.1, 1), (-12.9, .6, 8, 2.8, 2.8, 1.4, 0, 1), (-16.4, -4.2, 14, 2.6, 2.8, 1.4, 0, 1), (-16.6, -.4, 14, 2.5, 2.7, 1.35, 1., 1),
    # De l'autre côté de la place, le quartier serré, en quinconce
    (3.7, -9.8, -12, 2.1, 2.5, 1.3, 1., 2), (6.7, -8.2, -18, 2.1, 2.4, 1.3, 0, 2), (4.3, -5.8, -14, 2., 2.3, 1.3, 0, 2), (7.6, -4.7, -20, 2., 2.4, 1.25, .95, 2), (5.6, -2.3, -16, 2., 2.3, 1.25, .95, 2), (8.9, -1.1, -20, 1.9, 2.2, 1.25, 0, 2),
    (4.4, 1.3, -12, 2., 2.2, 1.25, 0, 2), (7.4, 1.8, -18, 1.9, 2.2, 1.2, .9, 2), (5.4, 4.9, -14, 1.9, 2.1, 1.2, .9, 2), (8.9, 5.2, -18, 1.9, 2., 1.2, 0, 2), (3.4, 8.2, -8, 1.9, 2.1, 1.2, .9, 2), (6.9, 8.4, -14, 1.8, 2., 1.2, 0, 2),
]
TOUR = (-12.6, -11.2, 1.5)
plats = [(x, y, r, w, l) for x, y, r, w, l, *_ in MAISONS] + [(TOUR[0], TOUR[1], 0, 3.2, 3.2)]
niveaux = []
for x, y, r, w, l in plats:
    k = math.floor(ville(x, y) / PAS); niveaux.append(k * PAS)
    a = math.radians(r); u = (XX - x) * math.cos(a) + (YY - y) * math.sin(a); v = -(XX - x) * math.sin(a) + (YY - y) * math.cos(a)
    e = np.hypot(np.maximum(np.abs(u) - w / 2 - .25, 0), np.maximum(np.abs(v) - l / 2 - .25, 0))
    m = 1 - adouci(0, .8, e); S = S * (1 - m) + (k + .5) * PAS * m
S = nd.gaussian_filter(S, .7)
ESCALIERS = [(-3.3, -30, -13.4, 1.3), (2.6, -30, -14.2, 1.)]
couloir, abord = np.zeros(XX.shape), np.zeros(XX.shape)
for x, a, b, w in ESCALIERS:
    dans = (YY > a) & (YY < b); couloir[(np.abs(XX - x) < w / 2 - .12) & dans] = 1
    abord = np.maximum(abord, (1 - adouci(w, w + 2, np.abs(XX - x))) * dans)
# Des échines de roche crèvent les terrasses : la montagne reste une montagne.
echine = adouci(.3, .62, bruit(31, (6.5, 6.5), octaves=2)) * adouci(1.2, 3., D) * (1 - abord)
S = S + echine * (.7 + 1.6 * (.6 - np.abs(bruit(33, (2.4, 2.4), octaves=2)))) * adouci(0, 2, S)

# --- Terrasses --------------------------------------------------------------------------------
bati = (1 - roc) * (1 - echine) * (1 - falaise * adouci(-.5, 1.2, D)) * adouci(.9, 2.2, S)
Se = S - .24 * np.hypot(*np.gradient(S, G))  # la marche de roche reste cachée sous le mur
Q = np.floor(Se / PAS) * PAS + .1 * (Se / PAS % 1)
T = S * (1 - bati) + Q * bati
T = np.where(couloir > 0, S - .4, T)
rude = np.clip(np.maximum(roc, 1 - bati), 0, 1)
T = np.maximum(T, monts)

# --- Volume -----------------------------------------------------------------------------------
vider()
relief = A.montagne(T, rude * (.75 + .25 * adouci(8, 12, T)), 20500, 1 - .5 * roc)
me = relief.data
P = np.array([p.co for p in me.vertices]); N = np.array([p.normal for p in me.vertices])
at = lambda ch: nd.map_coordinates(ch, [(P[:, 0] - X0) / G, (P[:, 1] - Y0) / G], order=1, mode='nearest')
herbe = (at(1 - rude) * adouci(.72, .93, N[:, 2]))[:, None]; herbe = np.round(herbe * 4) / 4; tache = np.round(at(bruit(21, (4, 4))) * 2)[:, None] / 2
peindre(relief, (np.array([.43, .42, .385]) * (1 + .16 * tache)) * (1 - herbe) + np.array([.33, .49, .17]) * (1 + .12 * tache) * herbe)

# --- Murs -------------------------------------------------------------------------------------
TONS = [(.74, .68, .56), (.82, .76, .64), (.54, .51, .44)]


TERRE = -.9  # les murs descendent sous le sol


def ruine(l, h, usure, g, gardes=()):
    """Haut de mur : assises qui manquent, par paliers, jamais au-dessus d'une porte."""
    r = random.Random(g); n = max(2, round(l / .42)); z = [h] * (n + 1)
    for i in range(n + 1): z[i] -= .22 * max(0, int(r.random() * 3.2 * usure)) * (not any(abs(-l / 2 + l * i / n - q) < .75 for q in gardes))
    p = []
    for i in range(n):
        x0, x1 = -l / 2 + l * i / n, -l / 2 + l * (i + 1) / n
        p += [(x1, z[n - 1 - i])] if False else [(x0, z[i]), (x1, z[i])]
    q = [p[0]]
    for a in p[1:]:
        if math.dist(a, q[-1]) > .02: q.append(a)
    return q[::-1]


def maison(i, x, y, rz, w, l, h, g, ton):
    z = niveaux[i]; rz = math.radians(rz); r = random.Random(i * 7 + 1); t = tuple(k * r.uniform(.92, 1.06) for k in TONS[ton]); ep = .3
    M = Matrix.Translation((x, y, z + .05)) @ Matrix.Rotation(rz, 4, 'Z')
    def met(o, a, dx, dy):
        o.matrix_world = M @ Matrix.Translation((dx, dy, 0)) @ Matrix.Rotation(a, 4, 'Z')
    porte = trapeze(0, 0, .72, .54, .9)
    for cote, a, dy in ((0, 0, -l / 2 + ep / 2), (1, math.pi, l / 2 - ep / 2)):
        if g:
            casse = r.random() < .3
            som = [(w / 2, h), (.12, h + g), (-.12, h + g), (-w / 2, h)] if not casse else [(w / 2, h), (w * .2, h + g * .6), (.1, h + g * .52), (-w * .12, h + g * .72), (-w / 2, h)]
        else:
            som = ruine(w, h, 1., i * 3 + cote, () if cote else (0,))
        ouvre = [trapeze(0, h - .12, .36, .28, .42)] if g and not casse else []
        if (cote == 0 and (i % 3 == 0 or not g)): ouvre = [porte]
        nic = [] if ouvre and ouvre[0] is porte else [trapeze(s * w * .25, .5, .32, .25, .4) for s in (-1, 1)]
        met(pan(f'p{i}{cote}', [(-w / 2, TERRE), (w / 2, TERRE)] + som, ouvre, nic, ep, teinte=t), a, 0, dy)
        if porte in ouvre:
            q = boite(f'lin{i}{cote}', 1., ep + .08, .18, 0, 1, mat='pierre', teinte=tuple(k * 1.08 for k in t)); q.matrix_world = M @ Matrix.Translation((0, dy, .9))
    lo = l - 2 * ep + .1
    for cote, a, dx in ((0, math.pi / 2, w / 2 - ep / 2), (1, -math.pi / 2, -w / 2 + ep / 2)):
        ou = () if cote != (0 if x < 0 else 1) else (-lo * .24, lo * .24) if lo > 2.05 else (0,)
        som = ruine(lo, h, .55 if g else .95, i * 5 + cote, ou)
        ouvre = [trapeze(q, 0, .6, .46, .82) for q in ou]
        nic = [] if ouvre else [trapeze((k - 1) * lo * .28, .5, .32, .25, .4) for k in range(3)]
        met(pan(f'l{i}{cote}', [(-lo / 2, TERRE), (lo / 2, TERRE)] + som, ouvre, nic, ep, teinte=t), a, dx, 0)


for i, m in enumerate(MAISONS):
    x, y, a, w, l, h, g, t = m; maison(i, x, y, a, w, l, h * .86, g * .8, t)

# Le temple du Soleil : un mur en demi-cercle, percé de fenêtres, autour de son rocher.
lt = TOUR[2] * math.radians(235)
o = pan('tour', [(-lt / 2, TERRE), (lt / 2, TERRE)] + ruine(lt, 1.9, .6, 77), [trapeze(k * 1.5, .7, .42, .33, .54) for k in (-1, 0, 1)], [trapeze(k * 1.5 + .75, .66, .32, .25, .4) for k in (-2, -1, 0, 1)], .32, courbe=TOUR[2], pas=.42, teinte=(.70, .65, .55))
poser(o, TOUR[0], TOUR[1] - TOUR[2], niveaux[-1] + .05, rz=.0)


caillou('sacre', TOUR[0], TOUR[1], niveaux[-1] + .2, (.8, .7, .5), 4, sub=4)

# L'Intihuatana : le pilier taillé dans la masse, sur sa butte, au pied du petit pic.
ix_, iy_ = -13., 6.2; iz = lire(T, ix_, iy_)
for w, h, dz in ((2.6, .7, -.3), (1.8, .4, .4), (1.1, .28, .8)):
    o = boite(f'inti{w}', w, w * .75, h, .08, 1, mat='pierre', teinte=(.6, .57, .5)); mailler(o, .7); poser(o, ix_, iy_, iz + dz, rz=.3); bpy.context.view_layer.update(); eroder(o, .06, .8, .05, 3)
o = boite('gnomon', .4, .34, 1., .06, 1, mat='pierre', teinte=(.64, .6, .52)); poser(o, ix_ + .1, iy_, iz + 1.05, rz=.5)

# --- Murs de soutènement, le long des courbes de niveau ----------------------------------------
masque = bati * (1 - couloir)
mur_n = 0
Sf = nd.gaussian_filter(S, .6); gx, gy = np.gradient(Sf, G)
for k in range(1, int(S.max() / PAS) + 1):
    for ligne in measure.find_contours(S, k * PAS):
        p = ligne * G + (X0, Y0); lon = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
        if lon[-1] < 2.2: continue
        n = max(3, int(lon[-1] / .95)); s = np.linspace(0, lon[-1], n + 1); p = np.stack([np.interp(s, lon, p[:, j]) for j in (0, 1)], 1)
        ok = [lire(masque, *q) > .62 and lire(monts, *q) < k * PAS - .2 for q in p]
        i = 0
        while i <= n:
            if not ok[i]: i += 1; continue
            j = i
            while j < n and ok[j + 1]: j += 1
            if j - i >= 2:
                bm = bmesh.new(); rang = []; U = bm.loops.layers.uv.new('UVMap'); V = {}
                for m in range(i, j + 1):
                    x, y = p[m]; g = np.array([-lire(gx, x, y), -lire(gy, x, y)]); g /= np.hypot(*g) + 1e-6
                    q = Vector((x, y, 0)); u = noise.noise(q * .45); chute = max(0, noise.noise(q * .16 + Vector((k * 3., 0, 0))) - .3) * 3.
                    zt = k * PAS + .09 + .05 * u - min(chute, .6)
                    pts = [(-.02, (k - 1) * PAS - .3, .13), (0, (k - .5) * PAS - .1, .07), (0, zt, .02), (0, zt, -.44), (0, zt - .35, -.46)]
                    rang.append([bm.verts.new((x + g[0] * e, y + g[1] * e, z)) for _, z, e in pts])
                    long = 0
                    for a, w in enumerate(rang[-1]):
                        long += (w.co - rang[-1][a - 1].co).length if a else 0; t = w.co * .8
                        V[w] = (s[m] / .52 + k * .4 + noise.noise(t) * .42, long / .3 + noise.noise(t + Vector((5, 9, 2))) * .27)
                sens = None
                for a, b in zip(rang, rang[1:]):
                    for r in range(4):
                        f_ = bm.faces.new((a[r], b[r], b[r + 1], a[r + 1]))
                        if sens is None:
                            f_.normal_update(); mil = (a[0].co + b[0].co) / 2; int_ = (a[3].co + b[3].co) / 2; sens = f_.normal.dot(mil - int_) > 0
                for r in (rang[0], rang[-1]): bm.faces.new(r)
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
                for q in bm.faces:
                    for l in q.loops: l[U].uv = V[l.vert]
                o = objet(f'mur{k}-{mur_n}', bm, 'appareil', tuple(q * hasard.uniform(.9, 1.06) for q in TONS[0 if k > 7 else 2])); mur_n += 1
                # Coque ouverte dessous : le dessus doit regarder le ciel.
                h_ = [q for q in o.data.polygons if abs(q.normal.z) > .8]
                if h_ and sum(q.normal.z for q in h_) < 0: o.data.flip_normals()
            i = j + 1

# --- Escaliers ----------------------------------------------------------------------------------
for e, (x, ya, yb, w) in enumerate(ESCALIERS):
    y, z, n = ya, .0, 0
    while y < yb:
        s = lire(S, x, y)
        if s >= z:
            o = boite(f'm{e}-{n}', w * hasard.uniform(.94, 1.04), .55, .45, 0, 1, mat='pierre', teinte=tuple(q * hasard.uniform(.88, 1.08) for q in (.62, .58, .49)))
            poser(o, x + hasard.uniform(-.04, .04), y + .2, z - .42, rz=hasard.uniform(-.02, .02)); z += .22; n += 1
        y += .02

# --- Éboulis : au pied des terrasses, dans les ruelles, sous le pic -----------------------------
r = random.Random(12); n = 0
while n < 46:
    x, y = r.uniform(-27, 16), r.uniform(-29, 10); s = lire(S, x, y); b = lire(bati, x, y)
    if s < -.4 or lire(couloir, x, y) or lire(monts, x, y) > s: continue
    if any(math.hypot(x - q[0], y - q[1]) < max(q[3], q[4]) * .78 for q in plats): continue
    g = r.choice((.16, .2, .26, .4)) * (1.7 if s < 2 else 1)
    caillou(f'e{n}', x, y, lire(T, x, y) + g * .25, (g * r.uniform(.9, 1.5), g, g * r.uniform(.6, .9)), n, 'pierre', (.56, .53, .45), 1); n += 1
for j, (px, py, d, s) in enumerate([(975, 1175, 48, 1.1), (1010, 1190, 47, .8), (700, 1235, 46, .9), (760, 1660, 29, .7)]):
    x, y, _ = vers(px, py, d); caillou(f'roc{j}', x, y, lire(T, x, y) + s * .4, (s * 1.2, s, s), 60 + j, sub=3)
alleger_uv()
finir('machu', angle=52, precision=12)

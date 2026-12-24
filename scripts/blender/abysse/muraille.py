"""La Grande Muraille, d'après l'affiche 05 : elle quitte la grosse tour, file au premier plan, tourne, grimpe
à la seconde tour et redescend à droite ; une autre crête monte derrière jusqu'à la tour du sommet. Devant
la grosse tour, elle plonge dans le vallon : un pan s'est écroulé, on passe à la nage, elle repart à droite.

Chaque tronçon est une ligne relevée sur l'affiche (pixel, pixel, distance à l'œil) au ras des créneaux.
"""
from relief import *

OEIL = Vector((0, -45, 17)); PLONGEE = math.radians(13); F = 1920 / math.tan(math.radians(30))
DEMI, PARAPET, HAUT = 1.55, .5, 1.22   # demi-largeur, muret, créneau compris
A = Grille(-43., 43., -42., 52., -2., 20.); XX, YY, lire, bruit = A.XX, A.YY, A.lire, A.bruit
hasard = random.Random(5)
CLAIR, BRIQUE, SOMBRE = (1.0, .70, .49), (.80, .57, .42), (.42, .33, .28)


def vers(px, py, d):
    """Point du monde sous un pixel de l'affiche, à la distance d de l'œil dans l'axe du regard."""
    X, Y = (px - 1920) / F, (1080 - py) / F; c, s = math.cos(PLONGEE), math.sin(PLONGEE)
    return OEIL + d * Vector((X, c + Y * s, Y * c - s))


def ligne(points, pas=.95, bas=HAUT, libres=()):
    """Courbe lisse par les points donnés, redécoupée ; z ramené au chemin de ronde."""
    P = [vers(*p) - Vector((0, 0, bas)) for p in points] + [Vector(p) for p in libres]
    Q = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(12):
            t = k / 12; Q.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    Q.append(P[-1]); Q = np.array(Q); l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q[:, :2], axis=0), axis=1))])
    n = max(2, round(l[-1] / pas)); s = np.linspace(0, l[-1], n + 1)
    R = np.stack([np.interp(s, l, Q[:, i]) for i in range(3)], 1)
    R[1:-1, 2] = nd.gaussian_filter1d(R[:, 2], 1.2, mode='nearest')[1:-1]
    return R


# --- Tracé --------------------------------------------------------------------------------------
TOUR1 = [vers(*p) for p in ((0, 1280, 22.9), (800, 1350, 21.4), (1060, 1020, 31.3), (370, 970, 33.7))]  # coins du sommet
L1, W1 = 10.4, 6.1
axe = (TOUR1[2] - TOUR1[1]).normalized(); gauche = Vector((-axe.y, axe.x, 0)).normalized()  # la face de droite, vue sur l'affiche, donne l'axe
cap1 = math.atan2(axe.y, axe.x) - math.pi / 2; H1 = sum(p.z for p in TOUR1) / 4
centre = (TOUR1[1] + TOUR1[2]) / 2 + gauche * (W1 / 2 + .15); centre.z = H1
devant = ligne([(930, 1200, 32.), (1090, 1160, 34.8), (1240, 1130, 36.4), (1400, 1108, 37.4), (1540, 1120, 37.9), (1700, 1146, 38.2), (1860, 1146, 38.6), (1970, 1130, 39.8),
                (2050, 1085, 42), (2075, 1025, 45), (2030, 970, 48), (1920, 935, 50.2), (1820, 890, 52), (1785, 835, 54), (1830, 782, 56), (1960, 712, 57.8), (2045, 655, 59.2)])
droite = ligne([(2140, 640, 60.5), (2240, 655, 61), (2360, 662, 60.5), (2480, 618, 60), (2650, 570, 59.5), (2850, 552, 59), (3050, 578, 58.4), (3250, 630, 57.6), (3450, 648, 56.6), (3650, 700, 55), (3840, 775, 53)], pas=1.3)
fond = ligne([(60, 900, 63), (170, 845, 64.5), (420, 700, 67), (640, 560, 69), (800, 512, 70), (960, 540, 70.8), (1120, 555, 71.2), (1300, 510, 71.8), (1480, 455, 72.5), (1600, 440, 73), (1665, 400, 74), (1650, 280, 75), (1625, 175, 76)], pas=1.3)
porte1 = centre - Vector((axe.x, axe.y, 0)).normalized() * (L1 / 2)
eperon = ligne([], libres=[(porte1.x - .2, porte1.y + .3, H1 - 2.75), (porte1.x + .9, porte1.y - 2, H1 - 3.3), (porte1.x + 3.4, porte1.y - 4., H1 - 4.6), (porte1.x + 6.6, porte1.y - 4.9, H1 - 6.), (porte1.x + 9., porte1.y - 5., H1 - 6.9)])
reprise = ligne([], libres=[(5., -26.8, 2.3), (7.4, -26., 3.9), (10., -24.6, 6.), (12.6, -22.6, 8.3), (15.6, -20., 9.6), (19.2, -17.4, 9.4), (22.6, -15.2, 8.2)])
TRONCONS = {'devant': (devant, 2.7, 0, 0), 'droite': (droite, 2.6, 0, 1), 'fond': (fond, 2.5, 1, 0), 'eperon': (eperon, 2.6, 0, 1), 'reprise': (reprise, 2.6, 1, 1)}  # hauteur sur la crête, bouts écroulés

# --- Relief : des crêtes sous la muraille, un vallon entre elles -------------------------------
S = np.full(XX.shape, -9.)
def sous(P, creux, plat=2.1, pente=.95):
    """La montagne monte jusqu'au pied du mur."""
    global S
    Q = np.array([tuple(p) for p in P]); f = np.linspace(0, len(Q) - 1, len(Q) * 3)
    Q = np.stack([np.interp(f, range(len(Q)), Q[:, i]) for i in range(3)], 1); H = np.full(XX.shape, -9.)
    for x, y, z in Q:
        d = np.hypot(XX - x, YY - y); e = np.maximum(d - plat, 0); H = np.maximum(H, z - creux - e * pente * (.72 + .28 * adouci(0, 5, e)))
    S = np.maximum(S, H)
for P, h, *_ in TRONCONS.values():
    sous(P, h)
t3 = vers(1615, 100, 77); sous([tuple(t3 - Vector((0, 0, 3.9)))] * 2, 0, plat=2.4)
sous([tuple(centre - Vector((0, 0, H1 - 3.6)))] * 2, 0, plat=5.2, pente=.9)
buttes = [(px, py, d) for px, py, d in ((1000, 830, 60), (1200, 765, 59.5), (1350, 725, 59), (1500, 703, 58.5), (1640, 700, 58.3), (1770, 702, 58.2), (1900, 705, 58.4))]
sous([tuple(vers(*b)) for b in buttes], 0, plat=.4, pente=.75)
S = nd.gaussian_filter(S, 1.3)
S = np.where(S < 2.4, 2.4 - 4.2 * (1 - np.exp(-(2.4 - S) / 4.2 * .8)), S)
pres = np.full(XX.shape, 99.)
for P, *_ in TRONCONS.values():
    for x, y, _z in P: pres = np.minimum(pres, np.hypot(XX - x, YY - y))
pres = np.minimum(pres, np.hypot(np.maximum(np.abs(XX - centre.x) - 3.5, 0), np.maximum(np.abs(YY - centre.y) - 5.5, 0)) + 1)
libre = adouci(2.2, 4.6, pres)
S = S + bruit(41, (6, 6)) * 1.1 * libre * adouci(-1, 2, S)
rocheux = adouci(-.2, .3, bruit(42, (7, 7), octaves=2)) * libre
S = S + rocheux * (.55 - np.abs(bruit(43, (2.6, 2.6), octaves=2))) * 1.5
bord = np.minimum(np.minimum(XX + 43, 43 - XX), np.minimum(YY + 42, 52 - YY))  # rien ne doit toucher le bord de la grille
S = np.minimum(S, bord * 1.5 - 3.5 + bruit(44, (3, 3)) * 1.2)
vider()
relief = A.montagne(S, libre * (.5 + .5 * rocheux), 14700)
me = relief.data; P = np.array([p.co for p in me.vertices]); N = np.array([p.normal for p in me.vertices])
vert = np.round(adouci(.45, .8, N[:, 2]) * (1 - .75 * lire(rocheux, P[:, 0], P[:, 1])) * 4)[:, None] / 4
tache = np.round(lire(bruit(21, (4, 4)), P[:, 0], P[:, 1]) * 2)[:, None] / 2
peindre(relief, np.array([.50, .43, .34]) * (1 + .14 * tache) * (1 - vert) + np.array([.21, .37, .10]) * (1 + .2 * tache) * vert)


# --- Appareil ------------------------------------------------------------------------------------
class Tas:
    """Beaucoup de petites pièces dans un seul maillage, uv en unités de pierre."""
    def __init__(s, nom, teinte, mat='appareil', l=.5, h=.17):
        s.nom, s.teinte, s.mat, s.l, s.h = nom, teinte, mat, l, h; s.bm = bmesh.new(); s.uv = s.bm.loops.layers.uv.new('UVMap')

    def face(s, pts, uv=None):
        try: f = s.bm.faces.new([s.bm.verts.new(p) for p in pts])
        except ValueError: return
        f.normal_update(); n = f.normal
        for l in f.loops:
            p = l.vert.co
            if uv: l[s.uv].uv = uv[list(f.loops).index(l)]; continue
            t = Vector((-n.y, n.x, 0)).normalized() if abs(n.z) < .7 else Vector((1, 0, 0))
            l[s.uv].uv = (p.dot(t) / s.l, p.z / s.h if abs(n.z) < .7 else p.y / s.l)

    def pave(s, M, l, p, h, haut=1., dessous=False, faces=((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7))):
        """Pavé posé sur z = 0 dans le repère M ; `haut` resserre le dessus."""
        a = [M @ Vector((x * l / 2, y * p / 2, 0)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        b = [M @ Vector((x * l / 2 * haut, y * p / 2 * haut, h)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        if s.mat == 'pierre':  # sans joints : sommets partagés
            v = {i: s.bm.verts.new((a + b)[i]) for i in {i for f in faces for i in f}}
            for k in list(faces) + ([(3, 2, 1, 0)] if dessous else []): s.bm.faces.new([v[i] for i in k])
            return
        for f in faces: s.face([(a + b)[i] for i in f])
        if dessous: s.face(a[::-1])

    def objet(s):
        return objet(s.nom, s.bm, s.mat, s.teinte)


gravats = Tas('gravats', (.62, .47, .36), 'pierre')
creneaux, chapeaux, marches = Tas('creneaux', BRIQUE), Tas('chapeaux', SOMBRE, 'pierre'), Tas('marches', (.52, .47, .41), 'pierre')


def creneau(M, l, h, simple=False, casse=1., perce=True):
    """Merlon : brique, meurtrière en creux côté ennemi (-y), dalle de couronnement."""
    if simple or casse < 1 or not perce:
        creneaux.pave(M, l, .3, h * casse, faces=((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7))[:4 if casse >= 1 else 5])  # le dessus est sous la dalle
    else:
        e, z0, z1, w = .15, .06, .30, .09
        co = lambda x, y, z: M @ Vector((x, y, z))
        # Devant : quatre bandes autour de la meurtrière, et son fond.
        for x0, x1, a, b in ((-l / 2, -w, 0, h), (w, l / 2, 0, h), (-w, w, 0, z0), (-w, w, z1, h)):
            creneaux.face((co(x0, -e, a), co(x1, -e, a), co(x1, -e, b), co(x0, -e, b)))
        k = [(-w, z0), (w, z0), (w, z1), (-w, z1)]
        for (xa, za), (xb, zb) in zip(k, k[1:] + k[:1]): creneaux.face((co(xa, -e, za), co(xb, -e, zb), co(xb, .02, zb), co(xa, .02, za)))
        creneaux.face([co(x, .02, z) for x, z in k])
        creneaux.face((co(l / 2, e, 0), co(-l / 2, e, 0), co(-l / 2, e, h), co(l / 2, e, h)))
        creneaux.face((co(-l / 2, e, 0), co(-l / 2, -e, 0), co(-l / 2, -e, h), co(-l / 2, e, h)))
        creneaux.face((co(l / 2, -e, 0), co(l / 2, e, 0), co(l / 2, e, h), co(l / 2, -e, h)))
    if casse >= 1:
        chapeaux.pave(M @ Matrix.Translation((0, 0, h)), *((l, .3, .13, .62) if simple else (l + .1, .42, .13, .62, True)))  # au loin, dalle à fleur


def repere(p, t, n):
    """Repère debout : x le long du mur, -y vers l'extérieur n."""
    t = Vector((t[0], t[1], 0)).normalized(); n = Vector((n[0], n[1], 0)).normalized()
    if t.cross(-n).z < 0: t = -t
    return Matrix.Translation(p) @ Matrix((t, -n, Vector((0, 0, 1)))).transposed().to_4x4()


COTE = {'devant': -1, 'eperon': -1, 'reprise': -1}  # face tournée vers l'œil : meurtrières


def muraille(nom, P, creux, casse0, casse1, graine, simple=False, perces=(-1, 1)):
    for bout, sens in ((casse0, 1), (casse1, -1)):  # le bout écroulé est découpé plus fin
        if bout:
            Q = P[::sens]; k = 4; f = np.concatenate([np.linspace(0, k, k * 3 + 1), np.arange(k + 1, len(Q))])
            P = np.stack([np.interp(f, range(len(Q)), Q[:, i]) for i in range(3)], 1)[::sens]
    n = len(P); T = np.gradient(P[:, :2], axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.stack([-T[:, 1], T[:, 0]], 1)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); r = random.Random(graine)
    # Bouts écroulés : le mur perd ses assises en quelques mètres.
    perte = np.zeros(n)
    for i in range(n):
        for bout, d in ((casse0, s[i]), (casse1, s[-1] - s[i])):
            if bout and d < 3.4: perte[i] = max(perte[i], round((3.4 - d) * .78 / .55 + r.uniform(-.5, .5)) * .55)
    bm = bmesh.new(); U = bm.loops.layers.uv.new('UVMap'); V = {}; rangs = []
    for i in range(n):
        x, y, z = P[i]; b = z - creux - 1.6; m = noise.noise(Vector((x, y, 0)) * .5) * .05; w = DEMI + .08 * noise.noise(Vector((x, y, 7)) * .3)
        demi = [(w + .34, b), (w + .17, (b + z) / 2), (w, z - .16), (w + .09, z - .13), (w + .09, z - .02), (w, z + .01), (w, z + PARAPET + m), (w - .3, z + PARAPET + m), (w - .3, z)]
        decale = r.choice((-.5, 0, .3)); prof = demi + [(-o, h) for o, h in demi[::-1]]; lim = z + PARAPET + .2 - perte[i]; rang = []; long = 0
        for k, (o, h) in enumerate(prof):
            casse = perte[i] > .3; ame = casse and 7 < k < 10; o += r.uniform(-.16, .16) if casse else 0
            v = bm.verts.new((x + N[i][0] * o, y + N[i][1] * o, min(h, lim + ((decale if k > 8 else -decale) * .6 + r.uniform(-.15, .15) - .35 * ame if casse else 0)))); long += min(math.dist(prof[k], prof[k - 1]), 9 if h < lim or prof[k - 1][1] < lim else .1) if k else 0
            q = v.co * .6; V[v] = (s[i] / .62 + noise.noise(q) * .12, long / .27 + noise.noise(q + Vector((3, 8, 1))) * .1); rang.append(v)
        rangs.append(rang)
    for a, b in zip(rangs, rangs[1:]):
        for k in range(len(a) - 1): bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
    bm.faces.new(rangs[0]); bm.faces.new(rangs[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.z * f.calc_area() for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    for f in bm.faces:
        for l in f.loops: l[U].uv = V[l.vert]
    objet(nom, bm, 'appareil', CLAIR)
    # Le blocage de moellons, mis à nu par l'éboulement.
    for i in range(n):
        if perte[i] > .3:
            for _ in range(3):
                o = r.uniform(-1.5, 1.5); t = r.uniform(.8, 1.8); z = P[i][2] + PARAPET + .1 - perte[i] - .3
                if z > P[i][2] - creux: gravats.pave(Matrix.Translation((P[i][0] + N[i][0] * o, P[i][1] + N[i][1] * o, min(z, P[i][2] - .12))) @ Matrix.Rotation(r.uniform(0, 6), 4, 'Z') @ Matrix.Rotation(r.uniform(-.35, .35), 4, 'X'), .52 * t, .36 * t, .34 * t, .8)
    # Marches, là où le chemin monte.
    f = lambda q: (np.interp(q, s, P[:, 0]), np.interp(q, s, P[:, 1]), np.interp(q, s, P[:, 2]))
    q = 0
    while q < s[-1] - .3:
        (x0, y0, z0), (x1, y1, z1) = f(q), f(q + .4); p = abs(z1 - z0) / .4
        if p < .24 or np.interp(q, s, perte) > .4: q += .3; continue
        pas = .2 / p; x, y, z = f(q + pas / 2); t = Vector((x1 - x0, y1 - y0, 0)).normalized()
        marches.pave(repere(Vector((x, y, z - .14)), t, Vector((-t.y, t.x, 0))), pas * 1.12, 2 * DEMI - .56, .24, faces=((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7))[1 if z1 > z0 else 3::9] + ((4, 5, 6, 7),)); q += pas
    # Créneaux des deux côtés.
    for c in (-1, 1):
        q = .5 + .2 * (c > 0)
        while q < s[-1] - .4:
            i = int(np.searchsorted(s, q)); x, y, z = f(q); k = min(i, n - 1); nn = N[k] * c; pt = np.interp(q, s, perte)
            pp = Vector((x + nn[0] * (DEMI - .15), y + nn[1] * (DEMI - .15), z + PARAPET - .04)); u = r.random()
            if pt < .15 and u > .05: creneau(repere(pp, T[k], nn), .8 + r.uniform(-.05, .05), HAUT - PARAPET - .06, simple, .45 if u < .12 else 1., c * COTE.get(nom, 1) in perces)
            q += 1.12


for i, (nom, (P, h, a, b)) in enumerate(TRONCONS.items()):
    muraille(nom, P, h, a, b, i + 3, simple=nom in ('fond', 'droite'), perces=(1,))


# --- Tours de guet --------------------------------------------------------------------------------
def arche(x, z, w, h, seg=6):
    return [(x + w / 2, z), (x + w / 2, z + h - w / 2)] + [(x + w / 2 * math.cos(math.pi * k / seg), z + h - w / 2 + w / 2 * math.sin(math.pi * k / seg)) for k in range(1, seg)] + [(x - w / 2, z + h - w / 2), (x - w / 2, z)]


def tour_guet(nom, x, y, rz, w, l, base, sol, toit, baies, portes, simple=False, puits=True):
    """w × l au sol. `sol` : niveau des portes ; `toit` : terrasse ; créneaux par-dessus. baies/portes : par face (devant, droite, derrière, gauche)."""
    M = Matrix.Translation((x, y, base)) @ Matrix.Rotation(rz, 4, 'Z'); h = toit - base + PARAPET; s = sol - base; ep = .5
    r = random.Random(len(nom))
    for c, (a, lo, d) in enumerate(((0, w, l / 2), (math.pi / 2, l, w / 2), (math.pi, w, l / 2), (-math.pi / 2, l, w / 2))):
        tr = [arche(q, s + .72, .62, 1.15) for q in baies[c]] + [arche(q, s + .02, 1.05, 1.9) for q in portes[c]]
        o = pan(f'{nom}{c}', [(-lo / 2, 0), (lo / 2, 0), (lo / 2, h), (-lo / 2, h)], tr, (), ep, fruit=0, pas=1.15 if not simple else 1.6, pierre=(.6, .22), teinte=tuple(k * (1.0 if c % 2 else .94) for k in CLAIR), onde=.1)
        for v in o.data.vertices:  # léger fruit : la tour s'élargit au pied
            e = (1 - v.co.z / h) * .28; v.co.x *= 1 + 2 * e / lo
            if v.co.y < 0: v.co.y -= e
        R = M @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -d + ep / 2, 0)); o.matrix_world = R
        # Cordon sous les créneaux, encadrement des baies, créneaux.
        for z, saillie, e in ((h - PARAPET - .12, .1, .13), (h - PARAPET - .42, .06, .1)):
            chapeaux.pave(R @ Matrix.Translation((0, -ep / 2 - saillie / 2 + .02, z)), lo + saillie * 2, saillie, e, dessous=True)
        for q in portes[c] + (() if simple else baies[c]):
            g = arche(q, s + (.02 if q in portes[c] else .72), 1.05 if q in portes[c] else .62, 1.9 if q in portes[c] else 1.15); g = g[1:-1]; m0 = (q, g[0][1])
            for p0, p1 in zip(g, g[1:]):  # claveaux
                e0, e1 = [(p[0] + (p[0] - m0[0]) / math.dist(p, m0) * .16, p[1] + (p[1] - m0[1]) / math.dist(p, m0) * .16) for p in (p0, p1)]
                k = [R @ Vector((a_[0], -ep / 2 - .07 - (1 - a_[1] / h) * .28, a_[1])) for a_ in (p0, e0, e1, p1)]; k2 = [v - R.to_3x3() @ Vector((0, -.12, 0)) for v in k]
                marches.face(k); marches.face((k[1], k2[1], k2[2], k[2])); marches.face((k[3], k2[3], k2[0], k[0]))
        n = max(2, round(lo / 1.15))
        for i in range(n):
            u = r.random(); q = -lo / 2 + lo * (i + .5) / n
            if u > .04: creneau(R @ Matrix.Translation((q, -ep / 2 + .15, h - .02)), lo / n * .72, HAUT - PARAPET - .04, simple, .5 if u < .1 else 1.)
    wi, li = w - .9, l - .9; trou = [[(-.95, -li * .12), (.95, -li * .12), (.95, li * .26), (-.95, li * .26)]] if puits else []
    for z, t in ((toit, trou), (sol, [])):
        o = pan(f'{nom}d{z:.1f}', [(-wi / 2, -li / 2), (wi / 2, -li / 2), (wi / 2, li / 2), (-wi / 2, li / 2)], t, (), .3, fruit=0, pas=1.1, pierre=(.5, .5), teinte=(.50, .44, .38), onde=.05)
        for v in o.data.vertices: v.co = (v.co.x, v.co.z, v.co.y)
        o.data.flip_normals(); o.matrix_world = M @ Matrix.Translation((0, 0, z - base - .15))
    if puits:  # la cage de l'escalier s'ouvre sur la terrasse
        for a, b in zip(trou[0], trou[0][1:] + trou[0][:1]):
            m = (Vector(a) + Vector(b)) / 2; t = Vector(b) - Vector(a)
            creneaux.pave(M @ Matrix.Translation((m.x, m.y, toit - base)) @ Matrix.Rotation(math.atan2(t.y, t.x), 4, 'Z'), t.length + .3, .3, .55 )


tour_guet('grosse', centre.x, centre.y, cap1, W1, L1, 2.6, H1 - 3.75, H1 - HAUT,
          [(-2.1, 2.1), (-3.6, -1.8, 0, 1.8), (-1.9, 0), (-3, 0, 3)], [(0,), (), (2.,), ()])
t2 = vers(2060, 595, 60); tour_guet('seconde', t2.x, t2.y, -.12, 4.2, 4.2, t2.z - 6.5, t2.z - 3.7, t2.z - HAUT, [(-1.2,), (), (-1.1, 1.1), ()], [(), (0,), (), (0,)], puits=False)
tour_guet('sommet', t3.x, t3.y, .5, 3.7, 3.7, t3.z - 5.4, t3.z - 3.4, t3.z - HAUT, [(), (-1, 1), (-1, 1), (-1, 1)], [(0,), (), (), ()], simple=True, puits=False)
for t in (creneaux, chapeaux, marches, gravats): t.objet()

# --- La brèche : blocs éboulés ----------------------------------------------------------------------
r = random.Random(9); a, b = Vector(eperon[-1]), Vector(reprise[0]); n = 0
for bout, m in ((a, 17), (b, 16), ((a + b) / 2, 9), (Vector(droite[-1]), 9), (Vector(fond[0]), 4), (Vector(reprise[-1]), 8)):
    for _ in range(m):
        x, y = bout.x + r.gauss(0, 1.5), bout.y + r.gauss(0, 1.6); t = r.uniform(.55, 1.25)
        o = boite(f'b{n}', .62 * t, .42 * t, .34 * t, 0, 1, mat='pierre', teinte=tuple(k * r.uniform(.8, 1.05) for k in CLAIR)); n += 1
        poser(o, x, y, max(lire(S, x, y), -.1) + r.uniform(-.1, .12), r.uniform(0, 6), r.uniform(-.5, .5), r.uniform(-.5, .5))
for i in range(16):
    x, y = r.uniform(-24, 26), r.uniform(-22, 12)
    if lire(pres, x, y) > 3.2: g = r.uniform(.4, 1.1); caillou(f'c{i}', x, y, lire(S, x, y) - g * .12, (g * 1.3, g, g * .8), i, teinte=(.5, .44, .36))
alleger_uv(16)
finir('muraille', angle=52, precision=12)

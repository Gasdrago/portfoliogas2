"""Les jardins suspendus de Babylone, d'après l'affiche 04 : cinq terrasses carrées, vues par l'angle, de bas en haut.
Travées, bastions, escaliers et plantes se répètent : une seule pièce de chaque dans le fichier, posée partout."""
from facades import *
import facades
facades.PAS_AO = 24

BRIQUE, ROUGE, FOND, BLANC, BLEU, OCRE, TERRE = (.66, .44, .37), (.50, .22, .15), (.20, .10, .08), (.80, .73, .66), (.05, .13, .42), (.66, .43, .18), (.30, .24, .15)
VERT, JEUNE, SOMBRE, TRONC = (.16, .44, .10), (.40, .62, .12), (.07, .27, .12), (.46, .36, .25)
vider(); rnd = random.Random(4)
TOUR = Matrix.Rotation(math.radians(39.4), 4, 'Z')     # l'angle du monument vers l'œil
#          demi-côté, sol, sommet, bastion, retrait des arcades, travées par face
TERRASSES = [(19.8, 0., 9.3, 4.5, .75, 11), (15.7, 9.3, 14.4, 3.7, .65, 9), (10.75, 14.4, 19.1, 3.0, .55, 6), (7.2, 19.1, 23.4, 2.4, .5, 4), (4.25, 23.4, 27.2, 1.9, .45, 2)]
COPIES, SEULS = [], []


def piece(*objs):
    """Réunit des morceaux de même matière en une pièce à répéter ; rend la liste des poses à remplir."""
    par = {}
    for o in objs:
        par.setdefault(o.data.materials[0].name, []).append(o)
    P = []; COPIES.append(([fondre(g) for g in par.values()], P)); return P


def balayer(p, chemin, profil, pas=1.6, arret=True):
    """Moulure le long d'un chemin (de gauche à droite, vu du dehors). profil : [(saillie, z)…] de bas en haut."""
    n = []
    for a, b in zip(chemin, chemin[1:]):
        t = (Vector(b) - Vector(a)).normalized(); n.append(Vector((t.y, -t.x)))
    N = [n[0]] + [a + b for a, b in zip(n, n[1:])] + [n[-1]]
    for i, (a, b) in enumerate(zip(chemin, chemin[1:])):
        k = max(1, round((Vector(b) - Vector(a)).length / pas)); g = []
        for s, z in profil:
            A, B = Vector(a) + N[i] * s, Vector(b) + N[i + 1] * s; g.append([(*A.lerp(B, j / k), z) for j in range(k + 1)])
        p.grille(g)


def pilastre(p, u, z0, z1, l0, l1, s0, s1, d=0., double=True):
    """Contrefort fuselé, plus large et plus saillant au pied ; deux bandeaux et une gorge."""
    F = [(-1, 0), (-1, 1), (-.18, 1), (-.12, .72), (.12, .72), (.18, 1), (1, 1), (1, 0)] if double else [(-1, 0), (-1, 1), (1, 1), (1, 0)]
    g = [[(u + x * l / 2, d - y * s, z) for x, y in F] for l, s, z in ((l0, s0, z0), (l0 + (l1 - l0) * .5, s0 + (s1 - s0) * .5, (z0 + z1) / 2), (l1, s1, z1))]
    p.grille(g)


def couronnement(h, e):
    """Du linteau au bord de terrasse : hauteurs et saillies, à l'échelle e."""
    return dict(linteau=[(0, h - 1.42 * e), (.12 * e, h - 1.40 * e), (.12 * e, h - 1.12 * e), (.04 * e, h - 1.10 * e)], bleu=[(.04 * e, h - 1.10 * e), (.04 * e, h - .56 * e)],
                filet=[(.04 * e, h - .56 * e), (.16 * e, h - .54 * e), (.16 * e, h - .42 * e)], bord=[(.16 * e, h - .42 * e), (.40 * e, h - .36 * e), (.46 * e, h - .20 * e), (.42 * e, h), (-.45, h), (-.45, h - .3)])


def dents(p, a, b, z0, z1, s, pas):
    """Frise de triangles blancs sur le bleu, d'un point à l'autre."""
    a, b = Vector(a), Vector(b); t = (b - a).normalized(); n = Vector((t.y, -t.x)) * s; k = max(1, round((b - a).length / pas))
    for i in range(k):
        q = [a.lerp(b, (i + c) / k) + n for c in (.06, .94, .5)]; p.f.append(((*q[0], z0), (*q[1], z0), (*q[2], z1)))


ARC = lambda a, naissance: arc_plein(a, naissance, 5, 1, 1.12)


def travee(w, h, e, pied, casse=False):
    """Une arcade, son contrefort à gauche, son couronnement."""
    m, r, f, b, bl, o, d = (Pan() for _ in range(7)); H = h - 1.42 * e; a = w * .30; nais = H - a * 1.12 - .42 * e
    arc = ARC(a, nais); m.autour(arc, -w / 2, w / 2, 0, H); prof = 1.5 * e
    R = arc; k = len(R)
    r.niche(arc, prof, fond=False, pas=1, m=1); f.niche(arc, 0, d=prof, fond=True, sol=False, m=1); f.f = f.f[k - 1:]
    for i in range(k - 1):   # cintre de brique, à peine saillant
        (u, z), (u2, z2) = arc[i], arc[i + 1]; q = lambda u, z: (u * (1 + .2 * e / a), -.03, max(z, nais) + (z - nais) * .2 * e / a if z > nais else z)
        r.f.append((q(u, z), (u, -.03, z), (u2, -.03, z2), q(u2, z2)))
    if pied:
        m.mur(-w / 2, w / 2, -pied, 0, 0, 3)
    pilastre(b, -w / 2, -pied, H if not casse else H * .56, .78 * e, .52 * e, .62 * e, .16 * e)
    C = couronnement(h, e); L = [(-w / 2, 0), (w / 2, 0)]
    if casse:   # le bord est tombé : reste l'arase, inégale
        n = 6; Z = [H + .1] + [H + rnd.uniform(.05, .75) * e for _ in range(n - 1)] + [H + .1]
        for i in range(n):
            u, v = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n
            m.f += [((u, 0, H), (v, 0, H), (v, 0, Z[i + 1]), (u, 0, Z[i])), ((u, 0, Z[i]), (v, 0, Z[i + 1]), (v, .22, Z[i + 1] + .12), (u, .22, Z[i] + .12)), ((u, .22, Z[i] + .12), (v, .22, Z[i + 1] + .12), (v, .55, h - .10), (u, .55, h - .10))]
        S = [(0, H)] + [(-q, z) for k_ in ('linteau', 'filet', 'bord') for q, z in C[k_][:4]] + [(.45, h), (.45, H)]   # la tranche des bords voisins
        m.f += [tuple((-w / 2 + .01, y, z) for y, z in S[::-1]), tuple((w / 2 - .01, y, z) for y, z in S)]
        l = .39 * e; b.f.append(((-w / 2 - l * .8, -.4 * e, H * .56), (-w / 2 + l * .8, -.4 * e, H * .56), (-w / 2, 0, H * .56 + .16 * e)))
        b.f += [((-w / 2 - l * .8, 0, H * .56), (-w / 2 - l * .8, -.4 * e, H * .56), (-w / 2, 0, H * .56 + .16 * e)), ((-w / 2 + l * .8, -.4 * e, H * .56), (-w / 2 + l * .8, 0, H * .56), (-w / 2, 0, H * .56 + .16 * e))]
    else:
        balayer(b, L, C['linteau'], 9); balayer(bl, L, C['bleu'], 9); balayer(b, L, C['filet'], 9); balayer(o, L, C['bord'], 9)
        dents(d, *L, h - 1.08 * e, h - .60 * e, .075 * e, .46 * e)
    M = [m.ranger('mur', mat='appareil', teinte=BRIQUE), r.ranger('intrados', mat='appareil', teinte=ROUGE), f.ranger('fond', mat='pierre', teinte=FOND), b.ranger('blanc', mat='pierre', teinte=BLANC)]
    if not casse:
        M += [bl.ranger('bleu', mat='pierre', teinte=BLEU), o.ranger('bord', mat='pierre', teinte=OCRE), d.ranger('dents', mat='pierre', teinte=BLANC)]
    for q in M[:2]:
        assises(q, .80, .30)
    return piece(*M)


# Silhouettes assyriennes, de profil (unités : hauteur 1).
ROI = [(-.13, 0), (.15, 0), (.17, .03), (.13, .10), (.14, .30), (.12, .46), (.14, .60), (.13, .72), (.09, .765), (.115, .78), (.10, .83), (.105, .86), (.085, .88), (.08, .93), (.05, 1.0), (-.02, 1.0), (-.055, .93), (-.06, .86), (-.085, .80), (-.12, .74), (-.16, .66), (-.15, .52), (-.12, .42), (-.14, .2)]
BRAS = [(-.09, .68), (.02, .70), (.06, .60), (.20, .56), (.31, .60), (.31, .645), (.20, .625), (.09, .665), (.03, .74), (-.07, .75)]
LANCE = [(.285, .02), (.315, .02), (.315, .92), (.335, .93), (.30, 1.06), (.265, .93), (.285, .92)]
FRANGE = [(-.12, .10), (.125, .10), (.13, .15), (-.125, .15)]
CEINTURE = [(-.145, .44), (.12, .44), (.125, .49), (-.15, .49)]


OURLET = [(-.125, .02), (.15, .02), (.145, .055), (-.13, .055)]
BARBE = [(.02, .70), (.09, .68), (.12, .76), (.085, .80), (.02, .80)]
TIARE = [(-.055, .875), (.08, .875), (.08, .905), (-.052, .905)]


def relief_plat(p, L, u, z, k, sens, mur, ep, biseau=.018):
    """Bas-relief : la silhouette soulevée du mur, bords biseautés. mur(z) : profondeur du mur, qui a du fruit."""
    P = [(u + sens * x * k, z + y * k) for x, y in L]
    if sens < 0:
        P = P[::-1]
    ar = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1]))
    if ar < 0:
        P = P[::-1]
    n = len(P); I = []
    for i in range(n):
        a, b, c = Vector(P[i - 1]), Vector(P[i]), Vector(P[(i + 1) % n]); t = ((b - a).normalized() + (c - b).normalized()).normalized(); I.append((b.x - t.y * biseau * k, b.y + t.x * biseau * k))
    for i in range(n):
        j = (i + 1) % n; p.f.append(((P[i][0], mur(P[i][1]), P[i][1]), (P[j][0], mur(P[j][1]), P[j][1]), (I[j][0], mur(I[j][1]) - ep, I[j][1]), (I[i][0], mur(I[i][1]) - ep, I[i][1])))
    p.f.append(tuple((x, mur(y) - ep, y) for x, y in I))


def bastion(wb, r, h, e, pied, figures):
    """Tour d'angle : deux faces sculptées entre contreforts, deux retours. L'angle est à l'origine."""
    m, b, bl, o, d, g = (Pan() for _ in range(6)); H = h - 1.42 * e; C = couronnement(h, e)
    K = [(r + .2, wb), (0, wb), (0, 0), (wb, 0), (wb, r + .2)]
    fruit = .30 * e; balayer(m, K, [(fruit * (1 + pied / H), -pied), (fruit * .5, H / 2), (0, H)] if pied else [(fruit, 0), (fruit * .5, H / 2), (0, H)], 2.3)
    balayer(b, K, C['linteau'], 9); balayer(bl, K, C['bleu'], 9); balayer(b, K, C['filet'], 9); balayer(o, K, C['bord'][:4], 1.2)
    for a_, b_ in zip(K[1:], K[2:-1]):
        dents(d, a_, b_, h - 1.08 * e, h - .60 * e, .075 * e, .46 * e)
    o.quad((-.42 * e, -.42 * e, h), (wb + .42 * e, -.42 * e, h), (wb + .42 * e, wb + .42 * e, h), (-.42 * e, wb + .42 * e, h), 2, 2)
    q = Pan(); l = .50 * e   # contreforts et figures d'une face, puis la même tournée
    for u in (l * .55, wb - l * .55):
        F = [(-1, .0), (-1, 1), (-.16, 1), (-.10, .7), (.10, .7), (.16, 1), (1, 1), (1, 0)]
        zz = [(-pied, fruit * (1 + pied / H)), (H / 2, fruit * .5), (H, 0)]
        q.grille([[(u + x * l * (.62 - .10 * (z / H)) - (.0), -f - y * (.24 - .10 * max(z, 0) / H) * e, z) for x, y in F] for z, f in zz])
    G = Pan(); k = H * (.50 if figures == 2 else .60); zf = H * (.20 if figures == 2 else .15); ep = .045 * k
    for i in range(figures):   # deux gardes en marche vers l'angle, ou un roi
        u = wb / 2 + (i - (figures - 1) / 2) * k * .44 + .06 * k; mur = lambda z, c=0.: -fruit * (1 - z / H) + .01 - c
        relief_plat(G, ROI, u, zf, k, -1, mur, ep); haut = lambda z: mur(z, ep * .85)
        relief_plat(G, BRAS, u, zf, k, -1, haut, ep * .6, .012)
        for L in (FRANGE, CEINTURE, OURLET, BARBE, TIARE):
            relief_plat(G, L, u, zf, k, -1, haut, ep * .4, .006)
        relief_plat(G, LANCE, u, zf, k, -1, mur, ep, .006)
    G.quad((l * 1.3, -fruit * (1 - zf / H) - .02, zf - .22 * e), (wb - l * 1.3, -fruit * (1 - zf / H) - .02, zf - .22 * e), (wb - l * 1.3, -fruit * (1 - zf / H) - .16 * e, zf), (l * 1.3, -fruit * (1 - zf / H) - .16 * e, zf)); G.quad((l * 1.3, -fruit * (1 - zf / H) - .16 * e, zf), (wb - l * 1.3, -fruit * (1 - zf / H) - .16 * e, zf), (wb - l * 1.3, 0, zf), (l * 1.3, 0, zf))
    T = Matrix.Translation((0, wb, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'Z')
    for src, dst in ((q, b), (G, g)):
        dst.f += src.f + [tuple(T @ Vector(v) for v in f) for f in src.f]
    M = [m.ranger('mur', mat='appareil', teinte=BRIQUE), b.ranger('blanc', mat='pierre', teinte=BLANC), bl.ranger('bleu', mat='pierre', teinte=BLEU), o.ranger('bord', mat='pierre', teinte=OCRE), d.ranger('dents', mat='pierre', teinte=BLANC), g.ranger('figures', mat='pierre', teinte=(.74, .48, .37))]
    assises(M[0], .80, .30); return piece(*M)


def escalier(w, h, long, e, pied=0., n=12):
    """Volée droite, perpendiculaire au mur, entre deux échiffres rampants."""
    s, m, b = Pan(), Pan(), Pan(); l = .5 * e; y0 = -long
    Z = lambda y: h * (y - y0) / long
    for i in range(n):
        y, y2 = y0 + long * i / n, y0 + long * (i + 1) / n; z, z2 = h * i / n, h * (i + 1) / n
        s.quad((-w / 2, y, z if i else -pied), (w / 2, y, z if i else -pied), (w / 2, y, z2), (-w / 2, y, z2)); s.quad((-w / 2, y, z2), (w / 2, y, z2), (w / 2, y2, z2), (-w / 2, y2, z2))
    k = 4; c = .75 * e
    for q in (-1, 1):
        x0, x1 = sorted((q * w / 2, q * (w / 2 + l)))
        for i in range(k):
            a, a2 = y0 - .5 * e + (long + .5 * e) * i / k, y0 - .5 * e + (long + .5 * e) * (i + 1) / k; z, z2 = max(.0, Z(a)) + c, Z(a2) + (c if i < k - 1 else .05)
            m.f += [((x1, a, -pied), (x1, a2, -pied), (x1, a2, z2), (x1, a, z)), ((x0, a2, -pied), (x0, a, -pied), (x0, a, z), (x0, a2, z2))]
            b.f += [((x0 - .08, a, z), (x1 + .08, a, z), (x1 + .08, a2, z2), (x0 - .08, a2, z2)), ((x1 + .08, a, z), (x1 + .08, a, z - .16 * e), (x1 + .08, a2, z2 - .16 * e), (x1 + .08, a2, z2)), ((x0 - .08, a, z - .22 * e), (x0 - .08, a, z), (x0 - .08, a2, z2), (x0 - .08, a2, z2 - .22 * e))]
        a = y0 - .5 * e; m.quad((x0, a, -pied), (x1, a, -pied), (x1, a, c), (x0, a, c))
    M = [m.ranger('echiffre', mat='appareil', teinte=BRIQUE), s.ranger('marches', mat='pierre', teinte=(.66, .54, .46)), b.ranger('rampe', mat='pierre', teinte=(.74, .60, .46))]
    assises(M[0], .80, .30); return piece(*M)


# ---------------------------------------------------------------- terrasses
for i, (a, z0, z1, wb, r, n) in enumerate(TERRASSES):
    h = z1 - z0; e = (1., .66, .60, .56, .52)[i]; pied = 1.6 if i == 0 else .2; w = (2 * a - 2 * wb) / n
    A = travee(w, h, e, pied); B_ = travee(w, h, e, pied, True) if i < 3 else None; T = bastion(wb, r, h, e, pied, 2 if i == 0 else 1)
    if i:
        depart = TERRASSES[i - 1][0] - a; long = depart - .5; E_ = escalier((3.0, 2.6, 2.1, 1.7)[i - 1], h, long + r, e, .2, 10)
    else:
        E_ = escalier(5., h, 9.5, 1., 1.6, 22)
    for k in range(4):
        R = TOUR @ Matrix.Rotation(k * math.pi / 2, 4, 'Z') @ Matrix.Translation((0, 0, z0)); T.append(R @ Matrix.Translation((-a, -a, 0)))
        for j in range(n):
            u = -a + wb + w * (j + .5); vu = k in (0, 3)   # les deux faces de l'affiche restent entières
            (B_ if B_ is not None and not vu and rnd.random() < .26 else A).append(R @ Matrix.Translation((u, -a + r, 0)))
        if k % 2 == i % 2:   # un escalier sur deux faces, en alternance d'un étage à l'autre
            E_.append(R @ Matrix.Translation((0, -a + r, 0)))
    # sol de la terrasse, jusque sous l'étage du dessus
    p = Pan(); c = a - r - .4; p.quad((-c, -c, z1 - .12), (c, -c, z1 - .12), (c, c, z1 - .12), (-c, c, z1 - .12), *([max(2, round(2 * c / 2.2))] * 2)); o = p.ranger('terre', [TOUR], 'pierre', TERRE)
    if i < 4:   # ce que l'étage du dessus recouvre ne sert à rien
        bm = bmesh.new(); bm.from_mesh(o.data); I = TOUR.inverted(); lim = TERRASSES[i + 1][0] - 1.5
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(max(abs((I @ v.co).x), abs((I @ v.co).y)) < lim for v in f.verts)], context='FACES'); bm.to_mesh(o.data); bm.free()
    SEULS.append(o)


# ---------------------------------------------------------------- plantes
def palme(p, a, l, dresse, tombe, n=7, larg=.34, base=(0, 0, 0), twist=0.):
    """Une palme : nervure en arc, folioles en triangles, plus courtes aux deux bouts."""
    e = Vector((math.cos(a), math.sin(a), 0)); f = Vector((-math.sin(a), math.cos(a), 0)); o = Vector(base); P = []
    for i in range(n + 1):
        t = i / n; P.append(o + e * l * (t * math.cos(dresse) + .06 * t * t) + Vector((0, 0, l * (t * math.sin(dresse) - tombe * t * t))) + f * twist * t * t * l)
    for i in range(n):
        t = (i + .5) / n; k = l * larg * (math.sin(math.pi * min(1, t * .82 + .16)) ** .7); d = (P[i + 1] - P[i]).normalized()
        for s in (-1, 1):
            b = P[i].lerp(P[i + 1], .62); c = P[i].lerp(P[i + 1], .0) + d * k * .85 + f * s * k + Vector((0, 0, -k * .32))
            p.f.append((P[i], b, c) if s < 0 else (P[i], c, b))
    p.f.append((P[n - 1] + f * .02, P[n - 1] - f * .02, P[n] + (P[n] - P[n - 1]) * .8))


def touffe(n, l, teinte, jeune, g):
    A, B_ = Pan(), Pan(); q = random.Random(g)
    for i in range(n):
        palme(A if i % 3 else B_, math.tau * i / n * 2.4 + q.uniform(-.2, .2), l * q.uniform(.75, 1.1), q.uniform(.75, 1.4), q.uniform(.35, .70), 8, .30, (0, 0, 0), q.uniform(-.12, .12))
    return piece(A.ranger('touffe', mat='marbre', teinte=teinte), B_.ranger('touffe', mat='marbre', teinte=jeune))


def palmier(h, l, n, courbe, g):
    A, B_, t = Pan(), Pan(), Pan(); q = random.Random(g); m = 6; S = []
    for i in range(m + 1):
        u = i / m; r = .17 * (1 - .45 * u) * (1.35 if i == 0 else 1) + (.05 if i == m else 0); S.append([(courbe * u * u + r * math.cos(j * math.tau / 6), r * math.sin(j * math.tau / 6), h * u) for j in range(7)])
    t.grille(S[::2]); c = (courbe, 0, h)
    for i in range(n):
        bas = i % 3 == 0; palme(A if i % 2 else B_, math.tau * i / n + q.uniform(-.15, .15), l * q.uniform(.85, 1.1), q.uniform(.1, .3) if bas else q.uniform(.45, .95), q.uniform(.55, .8), 8, .30, c, q.uniform(-.1, .1))
    return piece(t.ranger('tronc', mat='pierre', teinte=TRONC), A.ranger('palmes', mat='marbre', teinte=VERT), B_.ranger('palmes', mat='marbre', teinte=JEUNE))


def liane(larg, h, brins, g):
    """Rideau de feuilles qui déborde de la terrasse. Le bord est à l'origine, le vide vers -y."""
    p = Pan(); q = random.Random(g)
    for b in range(brins):
        u = larg * ((b + .5) / brins - .5) + q.uniform(-.1, .1); L = h * q.uniform(.45, 1.) * (1 - .5 * abs(2 * (b + .5) / brins - 1)); z, y = .12, .25; k = max(3, round(L / .30)); s = 1
        for i in range(k + 3):
            if i < 3:
                y = .25 - i * .3; z = .14
            else:
                z = .1 - (i - 2) * L / k; y = -.46 - q.uniform(0, .10)
            t = q.uniform(.15, .26) * (1 - .35 * i / (k + 3)); s = -s; x = u + s * .07; b_ = q.uniform(-.5, .5) * t
            p.f.append(((x, y + .03, z + t * .5), (x - t * .5 + b_ * .3, y - .05, z - t * .1), (x + b_, y - .04, z - t), (x + t * .5 + b_ * .3, y - .05, z - t * .1)))
    return piece(p.ranger('liane', mat='marbre', teinte=SOMBRE))


F = [touffe(9, 2.6, VERT, JEUNE, 1), touffe(7, 2.1, SOMBRE, VERT, 2), touffe(11, 3.2, VERT, JEUNE, 5)]
PALM = [palmier(4.2, 2.1, 12, .35, 1), palmier(3.2, 1.9, 11, -.3, 2)]; LI = [liane(2.2, 2.6, 7, 1), liane(1.4, 1.7, 5, 2)]
for i, (a, z0, z1, wb, r, n) in enumerate(TERRASSES):
    prof = a - TERRASSES[i + 1][0] if i < 4 else 3.; k_ = (1.15, 1.0, .82, .66, .60)[i]
    for k in range(4):
        R = TOUR @ Matrix.Rotation(k * math.pi / 2, 4, 'Z'); vu = k in (0, 3); u = -a + 1.9 * k_
        if vu or i % 2 == 0:   # une grande touffe à chaque angle
            F[2].append(R @ pose(-a + .9 * k_, -a + .9 * k_, z1 - .1, rnd.uniform(0, 6.28), k_ * (.95 if k == 0 else .8)))
        while u < a - 1.4 * k_:
            if abs(u) > (2.6, 2.4, 2.0, 1.7, 0)[i]:
                s = k_ * rnd.uniform(.7, 1.05); d = rnd.uniform(.35, .9) * k_; t = rnd.random()
                rnd.choice(F).append(R @ pose(u, -a + d + (r if abs(u) < a - wb else 0), z1 - .1, rnd.uniform(0, 6.28), s))
                if t < .20:
                    PALM[rnd.randrange(2)].append(R @ pose(u + .5, -a + min(prof * .6, d + .9), z1 - .15, rnd.uniform(0, 6.28), k_ * rnd.uniform(.72, .95) * (.8 if i > 2 else 1)))
                if .30 < t < .60:
                    LI[rnd.randrange(2)].append(R @ pose(u, -a + (r if abs(u) < a - wb else 0), z1, 0, (1., .75, .66, .6, .55)[i] * rnd.uniform(.8, 1.15)))
            u += rnd.uniform(2.2, 3.4) * k_ * (1 if vu else 3.4)

# ---------------------------------------------------------------- blocs tombés
B1 = boite('bloc', 1.3, .75, .6, mat='appareil', teinte=BRIQUE); assises(B1, .8, .3); B2 = boite('bloc', 1.5, .8, .42, mat='pierre', teinte=OCRE)
for q in (B1, B2):
    P = piece(q)
    for _ in range(9):
        k = rnd.choice((0, 1, 1, 2, 2, 3)); P.append(TOUR @ Matrix.Rotation(k * math.pi / 2, 4, 'Z') @ Matrix.Translation((rnd.uniform(-20, 20), -rnd.uniform(21.5, 25.5), -.12)) @ Matrix.Rotation(rnd.uniform(0, 6), 4, 'Z') @ Matrix.Rotation(rnd.uniform(-.4, .4), 4, 'X') @ Matrix.Scale(rnd.uniform(.7, 1.3), 4))
user(SEULS, .05, 1.2)


def exporter(ident, angle=40, precision=12):
    """Comme commun.finir, mais les pièces répétées restent des copies liées (EXT_mesh_gpu_instancing)."""
    t = time.time(); L = [(fondre(SEULS), [Matrix()])]
    for objs, P in COPIES:
        L += [(o, P) for o in objs if P]
        for o in objs:
            if not P:
                bpy.data.objects.remove(o)
    tous, cibles = [], []; tri = uniq = 0
    for o, P in L:
        commun._couleur(o)
        if o.data.materials[0].name != 'appareil':
            while o.data.uv_layers:
                o.data.uv_layers.remove(o.data.uv_layers[0])
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
        o.data.shade_smooth(); feuille = o.data.materials[0].name == 'marbre'; o.data.set_sharp_from_angle(angle=math.radians(180 if feuille else angle))
        m = o.modifiers.new('e', 'EDGE_SPLIT'); m.use_edge_angle = False; m.use_edge_sharp = True; commun._appliquer(o)
        tri += len(o.data.polygons) * len(P); uniq += len(o.data.vertices); o.matrix_world = P[0]; cibles.append(o); tous.append(o)
        for M in P[1:]:
            c = bpy.data.objects.new(o.name, o.data); bpy.context.scene.collection.objects.link(c); c.matrix_world = M; tous.append(c)
    alleger_uv(cibles); bpy.context.view_layer.update(); facades._occlusion_ronde(tous, 40, 9., True, cibles)
    brut = f'/tmp/{ident}-brut.glb'; sortie = f'{RACINE}/public/abysse/{ident}.glb'
    bpy.ops.export_scene.gltf(filepath=brut, export_format='GLB', export_yup=True, export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_materials='EXPORT', export_animations=False)
    subprocess.run(['npx', '--yes', 'gltfpack@1.3', '-i', brut, '-o', sortie, '-cc', '-km', '-kv', '-mi', '-vtf', '-vp', str(precision), '-vn', '8', '-vc', '8'], check=True, cwd=RACINE)
    print(f'{ident} : {tri} triangles, {uniq} sommets uniques, {os.path.getsize(sortie) / 1024:.0f} Ko, {time.time() - t:.0f} s')
    import collections
    C = collections.Counter()
    for o in tous:
        C[o.name.split('.')[0]] += len(o.data.polygons)
    print(C)


exporter('babylone')

"""Angkor Vat, d'après l'affiche 12 : la pyramide centrale et sa galerie basse, vues d'un peu haut.
La tour centrale est à l'origine. Les tours du fond et leurs toits sont tombés : l'affiche ne les montre pas,
et c'est par là qu'on aperçoit les lettres « k » et « o »."""
from facades import *
import facades
facades.PAS_AO = 16

F = 1920 / math.tan(math.radians(27)); PENTE = -.064; E = Vector((1.6, -64, 9.)); K = 3840 / 2576
X = lambda px, d: (px * K - 1920) / F * d + E.x
Z = lambda py, d: E.z + d * math.tan(math.atan((1080 - py * K) / F) + PENTE)
GRES, CLAIR, SOMBRE, TOIT, NOIR = (.60, .46, .32), (.70, .55, .38), (.42, .33, .25), (.38, .30, .24), (.12, .10, .09)
vider(); rnd = random.Random(12); T = []
PLAN = [(.34, 1.10), (.34, 1.0), (.58, 1.0), (.58, .88), (.75, .88), (.75, .75), (.88, .75), (.88, .58), (1., .58), (1., .34), (1.10, .34)]


PETIT = [(.40, 1.08), (.40, 1.0), (.70, 1.0), (.70, .72), (.97, .72), (.97, .40), (1.08, .40)]


def fut(p, u0, u1, d0, d1, z0, z1, dos=False, dessous=False):
    """Pilier : ni dessus ni pied, toujours pris dans la maçonnerie."""
    p.quad((u0, d0, z0), (u1, d0, z0), (u1, d0, z1), (u0, d0, z1)); p.quad((u0, d1, z0), (u0, d0, z0), (u0, d0, z1), (u0, d1, z1)); p.quad((u1, d0, z0), (u1, d1, z0), (u1, d1, z1), (u1, d0, z1))
    if dos:
        p.quad((u1, d1, z0), (u0, d1, z0), (u0, d1, z1), (u1, d1, z1))
    if dessous:
        p.quad((u0, d1, z0), (u1, d1, z0), (u1, d0, z0), (u0, d0, z0))


def plan(r, rond=0., P0=PLAN):
    """Carré à redents, arrondi vers le haut de la tour."""
    P = []
    for q in range(4):
        c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][q]
        for x, y in P0[::-1]:
            l = math.hypot(x, y); k = (1 - rond) + rond * 1.0 / l
            x, y = x * k * r, y * k * r; P.append((x * c - y * s, x * s + y * c))
    return P


def feuille(p, x, y, z, a, h, l, pli=.16, ouvre=.22, dos=True):
    """Antéfixe : une feuille dressée, nervurée, qui s'incline vers l'extérieur."""
    e = Vector((math.cos(a), math.sin(a), 0)); f = Vector((-math.sin(a), math.cos(a), 0)); o = Vector((x, y, z))
    if dos:
        B = [(-.42, 0), (-.62, .30), (-.30, .66), (0, 1), (.30, .66), (.62, .30), (.42, 0)]
    else:
        B = [(-.45, 0), (-.60, .36), (0, 1), (.60, .36), (.45, 0)]
    b = [o + f * u * l + Vector((0, 0, v * h)) + e * (ouvre * h * v * v) for u, v in B]; n = len(b)
    m0, m1 = o + e * pli * l * 1.6, o + Vector((0, 0, h * .42)) + e * (pli * l * 2.0 + ouvre * h * .2)
    p.f += [(b[0], m0, m1, b[1])] + [(b[i], m1, b[i + 1]) for i in range(1, n - 2)] + [(b[n - 2], m1, m0, b[n - 1])]
    if dos:
        p.f += [(b[0], b[1], b[5], b[6]), (b[1], b[2], b[4], b[5]), (b[2], b[3], b[4])]


FLAMMES = [(1.0, 0), (1.14, .03), (1.22, .16), (1.20, .36), (1.12, .43), (1.08, .28), (.98, .26), (.93, .40), (.83, .37), (.78, .52), (.67, .49), (.61, .65), (.49, .61), (.42, .76), (.30, .72), (.21, .89), (.12, .86), (0, 1.12)]
FLAMMES_PETIT = [(1.0, 0), (1.17, .10), (1.16, .40), (1.03, .25), (.86, .46), (.70, .47), (.55, .69), (.38, .70), (.20, .92), (0, 1.12)]
LOBES = [(.84, .04), (.86, .17), (.74, .27), (.62, .27), (.56, .42), (.40, .46), (.30, .60), (.14, .61), (0, .76)]


def fronton(p, w, h, ep=.22, M=Matrix(), simple=0):
    """Fronton khmer : arc polylobé bordé de flammes, nagas relevés aux deux bouts, tympan en creux."""
    G, H = (FLAMMES_PETIT, LOBES[::2]) if simple else (FLAMMES, LOBES)
    O, I = ([(-u * w / 2, z * h) for u, z in L] + [(u * w / 2, z * h) for u, z in L[-2::-1]] for L in (G, H))
    q = Pan(); n, m = len(O), len(I); c = .24 if not simple else .10
    J = [round(i * (m - 1) / (n - 1)) for i in range(n)]
    for i in range(n - 1):
        a, b = I[J[i]], I[J[i + 1]]
        f = [(a[0], 0, a[1]), (b[0], 0, b[1]), (O[i + 1][0], 0, O[i + 1][1]), (O[i][0], 0, O[i][1])]
        q.f.append(tuple(f if a != b else [f[0], f[2], f[3]]))
        q.f.append(((O[i][0], 0, O[i][1]), (O[i + 1][0], 0, O[i + 1][1]), (O[i + 1][0], ep, O[i + 1][1]), (O[i][0], ep, O[i][1])))
        if True:
            q.f.append(((0, ep, .02 * h), (O[i + 1][0], ep, O[i + 1][1]), (O[i][0], ep, O[i][1])))
    for a, b in zip(I, I[1:]):
        q.f.append(((a[0], 0, a[1]), (a[0], c, a[1]), (b[0], c, b[1]), (b[0], 0, b[1])))
        q.f.append(((0, c, .04 * h), (b[0], c, b[1]), (a[0], c, a[1])))
    if not simple:   # au tympan, une figure debout et deux orants, réduits à leurs masses
        for u, z, l, k in ((0, .10, .075, .44), (-.24, .08, .06, .24), (.24, .08, .06, .24)):
            P = [(u * w - l * w, z * h), (u * w + l * w, z * h), (u * w + l * w * .75, (z + k * .72) * h), (u * w, (z + k) * h), (u * w - l * w * .75, (z + k * .72) * h)]; o = (u * w, c - .15, (z + k * .5) * h)
            q.f += [((A[0], c, A[1]), (B[0], c, B[1]), o) for A, B in zip(P, P[1:] + P[:1])]
    p.f += [tuple(M @ Vector(v) for v in f) for f in q.f]


def orienter(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o


CORPS = [(1.02, 0), (1.02, .07), (.89, .15), (.89, .62), (.97, .69), (.94, .75), (1.08, .86), (1.09, .94), (.97, 1.0)]


LEGER = [(1.0, 0), (.90, .13), (.90, .66), (1.08, .88), (.97, 1.0)]


def etage(x, y, z, r, h, rond, feuilles, teinte, haut_r, creux=0., ferme=False):
    """Un étage : soubassement mouluré, corps, corniche débordante ; antéfixes aux redents, faux fronton par face."""
    bm = bmesh.new(); R = []; grand = x == 0; P0 = PLAN if grand else PETIT; np_ = len(P0)
    for k, t in (CORPS if grand else LEGER):
        R.append([bm.verts.new((px, py, z + h * t)) for px, py in plan(r * k, rond, P0)])
    R.append([bm.verts.new((px, py, z + h * 1.0)) for px, py in plan(haut_r * .92, rond, P0)])
    for a, b in zip(R, R[1:]):
        for i in range(len(a)):
            j = (i + 1) % len(a); bm.faces.new((a[i], a[j], b[j], b[i]))
    if ferme:
        bm.faces.new(R[-1])
    o = poser(objet('etage', bm, 'pierre', teinte), x, y); T.append(o)
    p = Pan(); P = plan(r * 1.05, rond, P0)
    for q in range(4):
        for i, s in ((1.5, .85), (3, 1.0), (5, 1.15), (7, 1.0), (8.5, .85)) if grand else ((1.5, .9), (3, 1.15), (4.5, .9)):
            if rnd.random() < creux:
                continue
            a_, b_ = P[q * np_ + int(i)], P[q * np_ + int(i + .5)]; u, v = (a_[0] + b_[0]) / 2, (a_[1] + b_[1]) / 2
            feuille(p, u * .985, v * .985, z + h * .97, math.atan2(v, u), feuilles * s * rnd.uniform(.85, 1.1), feuilles * .54 * s, dos=grand)
        a = q * math.pi / 2; e = Vector((math.cos(a), math.sin(a), 0))
        if rnd.random() > creux * .6:
            M = Matrix.Translation(e * r * 1.13 + Vector((0, 0, z + h * .55))) @ Matrix.Rotation(a + math.pi / 2, 4, 'Z'); w = r * .74; g = h * .74
            O = [(-u * w / 2, v * g) for u, v in FLAMMES_PETIT] + [(u * w / 2, v * g) for u, v in FLAMMES_PETIT[-2::-1]]; c = (0, -.10, .42 * g)
            for A, B in zip(O, O[1:]):
                p.f.append(tuple(M @ Vector(v) for v in ((A[0], 0, A[1]), c, (B[0], 0, B[1]))))
                if grand:
                    p.f.append(tuple(M @ Vector(v) for v in ((A[0], 0, A[1]), (B[0], 0, B[1]), (B[0], .2, B[1]), (A[0], .2, A[1]))))
        # fausse porte sous le fronton
        q2 = Pan(); fut(q2, -r * .30, -r * .20, -.10, .06, 0, h * .55); fut(q2, r * .20, r * .30, -.10, .06, 0, h * .55); q2.pave(-r * .32, r * .32, -.12, .1, h * .5, h * .6, 9)
        M = Matrix.Translation(e * r * 1.02 + Vector((0, 0, z + h * .06))) @ Matrix.Rotation(a + math.pi / 2, 4, 'Z'); p.f += [tuple(M @ Vector(v) for v in f) for f in q2.f]
    T.append(p.ranger('feuilles', [Matrix.Translation((x, y, 0))], 'pierre', tuple(c * 1.12 for c in teinte)))


def bouton(x, y, L, teinte, seg=16):
    """Le bouton de lotus : couronnes de pétales qui se referment, puis l'épi. L : [(rayon, z)…]."""
    bm = bmesh.new(); A = []
    for k, (r, z, pet) in enumerate(L):
        A.append([bm.verts.new((r * (1 + pet * (1 if i % 2 else -1)) * math.cos((i + .5) * math.tau / seg), r * (1 + pet * (1 if i % 2 else -1)) * math.sin((i + .5) * math.tau / seg), z + (r * pet * .9 if i % 2 else 0))) for i in range(seg)])
    for a, b in zip(A, A[1:]):
        for i in range(seg):
            bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.faces.new(A[-1]); T.append(poser(objet('bouton', bm, 'pierre', teinte), x, y))


def prasat(x, y, E_, L, feuilles, teinte, creux=.12):
    for i, (z, r, h) in enumerate(E_):
        hr = E_[i + 1][1] if i + 1 < len(E_) else L[0][0]
        etage(x, y, z, r, h, max(0, (i - 1) / len(E_)) * .7, feuilles * (r / E_[0][1]) ** .6, teinte, hr * 1.02, creux)
    bouton(x, y, L, teinte)


def couronnes(z, r, H):
    """Cinq couronnes de pétales de la hauteur H, au-dessus du dernier étage."""
    c = []
    for t, k in ((0, 1.), (.26, .74), (.50, .52), (.70, .36)):
        c += [(r * k * .80, z + H * t, 0), (r * k * .98, z + H * (t + .05), .02), (r * k * 1.12, z + H * (t + .115), .07), (r * k * .92, z + H * (t + .15), .03), (r * k * .74, z + H * (t + .19), 0)]
    return c + [(r * .30, z + H * .90, 0), (r * .28, z + H * .96, 0), (r * .15, z + H, 0)]


# ---------------------------------------------------------------- tours
prasat(0, 0, [(6.7, 3.18, 2.75), (9.45, 2.98, 2.2), (11.65, 2.80, 1.95), (13.6, 2.52, 1.75), (15.35, 2.12, 1.45), (16.8, 1.68, 1.1)], couronnes(17.85, 1.36, 3.2), .80, GRES, .1)
for s in (-1, 1):
    prasat(s * 13.55, -13.4, [(6.2, 1.62, 1.75), (7.95, 1.50, 1.35), (9.3, 1.30, 1.15), (10.45, 1.06, .95)], couronnes(11.38, .84, 2.3), .50, GRES, .12)
for sx in (-1, 1):
    for sy in (-1, 1):
        etage(sx * 13.55, sy * 13.4, 4.2, 1.95, 2.1, 0, .42, GRES, 1.65, .3)
for s, h in ((-1, 1), (1, 2)):  # tours du fond, écroulées
    x = s * 13.55
    
    for i in range(9):
        a = rnd.uniform(0, math.tau); q = rnd.uniform(.3, 1.5); b = boite('chute', rnd.uniform(.4, .9), rnd.uniform(.35, .7), rnd.uniform(.3, .5) , mat='pierre', teinte=GRES)
        T.append(poser(b, x + q * math.cos(a), 13.4 + q * math.sin(a), 6.45 + (1.5 - q) * .35, rz=a, rx=rnd.uniform(-.4, .4), ry=rnd.uniform(-.4, .4)))


# ---------------------------------------------------------------- galeries
def voute(L, z0, l, h, x0=0., pas=2., dedans=False):
    """Toit khmer : deux versants galbés jusqu'au faîte, tuiles de pierre ; l : demi-largeur."""
    p = Pan(); n = max(1, round(L / pas)); C = [(-l, 0), (-l * 1.0, .07 * h), (-l * .93, .30 * h), (-l * .74, .60 * h), (-l * .42, .86 * h), (-.09, .97 * h), (-.09, 1.05 * h)]
    C += [(-x, z) for x, z in C[::-1]]
    P = [[(-L / 2 + L * i / n, d, z0 + z) for i in range(n + 1)] for d, z in C]
    p.grille(P); return p


def faitage(L, z0, pas=.84):
    p = Pan(); n = round(L / pas)
    for i in range(n):
        if rnd.random() < .22:
            continue
        u = -L / 2 + L * (i + .5) / n; b = [(u - .15, -.06, z0), (u + .15, -.06, z0), (u, .08, z0)]; s = (u, 0, z0 + rnd.uniform(.28, .38))
        p.f += [(b[k], b[(k + 1) % 3], s) for k in range(3)]
    return p


def galerie(L, M, z0, h, l, hr, travee, portes=(), toit=1, bal=5, arriere=True, cadre=True):
    """Galerie droite. z0 : sol, h : jusqu'à l'avant-toit, l : demi-largeur, hr : hauteur du toit. portes : [(u, demi-largeur)] laissées libres."""
    a, b, c, t = Pan(), Pan(), Pan(), []
    a.pave(-L / 2, L / 2, -l - .16, l + .16, z0 - .22, z0 + .02, 2.6, True); n = round(L / travee); w = L / n
    a.pave(-L / 2, L / 2, -l - .02, -l + .22, z0 + h - .26, z0 + h - .04, 2.6); a.pave(-L / 2, L / 2, -l - .14, -l + .1, z0 + h - .06, z0 + h + .05, 2.6)
    if arriere:
        a.pave(-L / 2, L / 2, l - .22, l + .1, z0 + h - .26, z0 + h + .05, 2.6, True)
    for i in range(n):
        u = -L / 2 + w * (i + .5)
        if any(abs(u - q) < d for q, d in portes):
            continue
        fut(a, u - w / 2 - .13, u - w / 2 + .13, -l, -l + .24, z0, z0 + h - .24)
        fut(a, u - w / 2 - .18, u - w / 2 + .18, -l - .05, -l + .24, z0 + h - .42, z0 + h - .25, dessous=True)
        if i % 4 == 2 and rnd.random() < .8:  # une travée ouverte sur l'ombre
            c.mur(u - w / 2, u + w / 2, z0, z0 + h, l * .35, 9)
        else:                                 # fenêtre à balustres tournés
            g, d_, bz, hz = u - w * .30, u + w * .30, z0 + h * .24, z0 + h * .78
            for A_ in ((u - w / 2, g, z0, z0 + h - .2), (d_, u + w / 2, z0, z0 + h - .2), (g, d_, z0, bz), (g, d_, hz, z0 + h - .2)):
                a.mur(*A_, -l + .12, 9)
            if cadre:
                a.cadre(g - .05, d_ + .05, bz - .05, hz + .05, .06, .05, -l + .12)
            c.mur(g, d_, bz, hz, -l + .34, 9)
            for j in range(bal):
                if rnd.random() < .16:
                    continue
                x = g + (d_ - g) * (j + .5) / bal; r = (d_ - g) / bal * .34
                for (x0, y0), (x1, y1) in (((x - r, -l + .24), (x, -l + .16)), ((x, -l + .16), (x + r, -l + .24))):
                    b.f.append(((x0, y0, bz), (x1, y1, bz), (x1, y1, hz), (x0, y0, hz)))
    if arriere:
        q = Pan(); m = round(L / 3.0); v = L / m; A_ = [(-.42, 0), (-.42, h * .62), (0, h * .62), (.42, h * .62), (.42, 0)]
        for i in range(m):
            u = -L / 2 + v * (i + .5); q.autour(A_, u - v / 2, u + v / 2, z0, z0 + h, u, z0, -l); q.niche(A_, .4, u, z0, -l, m=1)
        R = Matrix.Rotation(math.pi, 4, 'Z'); a.f += [tuple(R @ Vector(k) for k in f) for f in q.f]
    t += [a.ranger('mur', [M], 'pierre', GRES), b.ranger('balustres', [M], 'pierre', CLAIR), c.ranger('ombre', [M], 'pierre', NOIR)]
    if toit:
        o = voute(L * toit, z0 + h, l + .16, hr).ranger('toit', [M], 'appareil', TOIT); assises(o, .75, .17); t.append(o)
        t.append(faitage(L * toit, z0 + h + hr * 1.04).ranger('faite', [M], 'pierre', GRES))
    T.extend(t); return t


def porche(M, z0, h, w, avance, double=True, f=1.):
    """Avant-corps : deux paires de piliers, linteau, toit en long et fronton double."""
    a, b, c = Pan(), Pan(), Pan(); e = w / 2
    for d in (-avance, -avance * .45):
        for s in (-1, 1):
            u = s * (e - .16); fut(a, u - .15, u + .15, d, d + .3, z0, z0 + h - .3, True); fut(a, u - .21, u + .21, d - .06, d + .36, z0 + h - .42, z0 + h - .26, True, True)
    a.pave(-e - .08, e + .08, -avance - .08, .2, z0 + h - .28, z0 + h - .02, 9, True); a.pave(-e - .18, e + .18, -avance - .4, .2, z0 - .5, z0, 1.6, True)
    c.mur(-e + .3, e - .3, z0, z0 + h - .28, .02, 9)
    R = Matrix.Translation((0, -avance / 2 + .2, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Z')
    o = voute(avance + .4, z0 + h - .02, e + .06, h * .52 * f, pas=.9).ranger('toit', [M @ R], 'appareil', TOIT); assises(o, .75, .17); T.append(o)
    fronton(b, w * 1.22, h * .92 * f, .34, Matrix.Translation((0, -avance - .12, z0 + h - .06)))
    if double:
        fronton(b, w * 1.42, h * 1.05 * f, .24, Matrix.Translation((0, -avance * .42, z0 + h + .10)), 1)
    T.extend([a.ranger('porche', [M], 'pierre', CLAIR), b.ranger('fronton', [M], 'pierre', CLAIR), c.ranger('ombre', [M], 'pierre', NOIR)])


Z1, HG, B = 4.35, 1.95, 13.4   # sol de la terrasse haute, hauteur des piliers, axe des galeries
COTES = [Matrix.Rotation(k * math.pi / 2, 4, 'Z') for k in range(4)]  # avant, droite, arrière, gauche
AX = (-7.35, 0, 7.35)
for k, R in enumerate(COTES):
    for s in (-1, 1):   # deux moitiés, pour que le toit puisse manquer
        u = s * 6.15
        toit = 1 if k == 0 else (0 if k == 2 else (1 if (s < 0) == (k == 1) else 0))
        galerie(11.6, R @ pose(u, -B, 0), Z1, HG, 1.02, .98, 1.16, portes=[(s * 7.35 - u, .9), (0 - u, 1.2)], toit=toit, cadre=k != 2)
    for x in AX:
        porche(R @ pose(x, -B - .95, 0), Z1, HG + (.25 if x == 0 else 0), 2.1 if x == 0 else 1.75, 1.5 if x == 0 else 1.25, f=(1.22 if x == 0 else 1.12) if k != 2 else .75, double=k != 2 and (x == 0 or k == 0 or (x < 0) == (k == 1)))
for k in range(4):   # galeries en croix, vers la tour
    galerie(8.2, COTES[k] @ Matrix.Rotation(math.pi / 2, 4, 'Z') @ pose(-8.0, 0, 0), Z1, HG, .95, .95, 1.4, bal=3, toit=1, cadre=False)
for R in COTES:      # avant-corps de la tour centrale
    porche(R @ pose(0, -3.0, 0), Z1, 3.1, 3.0, 1.35, f=.85)
c = boite('socle_tour', 7.4, 7.4, 2.5, .1, 1, mat='pierre', teinte=SOMBRE); T.append(poser(c, 0, 0, Z1 - .02))

# ---------------------------------------------------------------- soubassement et escaliers
MOUL = [(1.55, -1.2), (1.55, .55), (1.42, .62), (1.42, .86), (1.55, .95), (1.55, 1.1), (1.2, 1.2), (1.1, 1.45), (1.05, 1.9), (1.16, 2.0), (1.0, 2.1), (.86, 2.2), (.78, 2.55), (.72, 3.0), (.84, 3.12), (.62, 3.25), (.5, 3.4), (.42, 3.75), (.55, 3.88), (.62, 4.05), (.42, 4.2), (.42, Z1)]
p = Pan(); D = B + 1.35
for j in range(4):
    c_, s_ = [(1, 0), (0, 1), (-1, 0), (0, -1)][j]; g = []
    for e, z in MOUL:
        r = D + e; n = 8; g.append([((-r + 2 * r * i / n) * c_ + r * s_, (-r + 2 * r * i / n) * s_ - r * c_, z) for i in range(n + 1)])
    p.grille(g)
p.quad((-D - .42, -D - .42, Z1), (D + .42, -D - .42, Z1), (D + .42, D + .42, Z1), (-D - .42, D + .42, Z1), 15, 15)
T.append(p.ranger('pyramide', teinte=(.52, .40, .29), mat='pierre'))
es = Pan(); N = 12
for R in COTES:
    for x in AX:
        w = 1.0 if x == 0 else .8; q = Pan(); y0, y1 = -D - 2.75, -D - .35
        for i in range(N):
            y, z = y0 + (y1 - y0) * i / N, .1 + (Z1 - .1) * (i + 1) / N; y_, z_ = y0 + (y1 - y0) * (i + 1) / N, .1 + (Z1 - .1) * i / N
            q.quad((x - w, y, z_ if i else -1), (x + w, y, z_ if i else -1), (x + w, y, z), (x - w, y, z)); q.quad((x - w, y, z), (x + w, y, z), (x + w, y_, z), (x - w, y_, z))
        for s in (-1, 1):    # échiffres en trois gradins
            for i in range(3):
                a_, b_ = sorted((x + s * w, x + s * (w + .42))); q.pave(a_, b_, y0 + .1 + (y1 - y0) * i / 3, y1 + .3, -1 if i == 0 else 1.4 * i, 1.4 * (i + 1) + .1, 9)
        es.f += [tuple(R @ Vector(v) for v in f) for f in q.f]
T.append(es.ranger('escaliers', teinte=GRES, mat='pierre'))
p = Pan(); p.quad((-21, -18, .32), (21, -18, .32), (21, 20, .32), (-21, 20, .32), 18, 17); o = p.ranger('cour', teinte=(.46, .40, .32), mat='appareil'); assises(o, 1.2, 1.2); T.append(o)

# ---------------------------------------------------------------- galerie basse, ensablée
H0 = 1.25
for M, L, portes, t in ((pose(-12.2, -18.9, 0), 19.6, [], 1), (pose(12.2, -18.9, 0), 19.6, [], 1), (pose(22, .8, 0, math.pi / 2), 37.4, [(0, 1.2)], 1), (pose(-22, .8, 0, -math.pi / 2), 37.4, [(0, 1.2)], 1), (pose(-13, 20.5, 0, math.pi), 18, [], 1), (pose(12.4, 20.5, 0, math.pi), 12, [], 0)):
    galerie(L, M, .1, H0, 1.05, .95, 2.25, portes=portes, toit=t, bal=3, arriere=False, cadre=False)
for x, y in ((-22, -18.9), (22, -18.9), (-22, 20.5), (22, 20.5)):
    etage(x, y, -.2, 1.65, 2.0, 0, .34, SOMBRE, 1.2, .3); etage(x, y, 1.8, 1.15, 1.1, .2, .3, SOMBRE, .7, .4, True)
porche(pose(0, -19.4, 0), .1, 2.1, 2.7, 1.7, f=1.); porche(pose(0, -18.4, 0, math.pi), .1, 2.1, 2.7, 1.2, f=.9)
for s in (-1, 1):
    porche(pose(s * 2.55, -19.3, 0), .1, 1.5, 1.7, 1.1, f=.95)

# ---------------------------------------------------------------- chaussée et nagas
p = Pan(); p.pave(-2.2, 2.2, -36, -21.2, -1.4, .55, 1.8, True); p.pave(-4.4, 4.4, -30.5, -25.5, -1.4, .50, 1.8, True); o = p.ranger('chaussee', teinte=(.54, .44, .33), mat='appareil'); assises(o, 1.3, .5); T.append(o)
def naga(x, y0, y1, s=1):
    """Balustrade : corps du serpent sur ses dés, capuchon à sept têtes dressé au bout."""
    p = Pan(); n = max(2, round((y1 - y0) / 1.5)); m = 6
    g = [[(x + .15 * math.cos(a), y, .98 + .13 * math.sin(a)) for y in [y0 + (y1 - y0) * i / n for i in range(n + 1)]] for a in [-k * math.tau / m for k in range(m + 1)]]; p.grille(g)
    for i in range(n):
        y = y0 + (y1 - y0) * (i + .5) / n; p.f += Pan_boite(x, y, .24, .26, .5, .9)
    T.append(orienter(p.ranger('naga', teinte=CLAIR, mat='pierre')))
def Pan_boite(x, y, l, e, z0, z1):
    q = Pan(); q.pave(x - l / 2, x + l / 2, y - e / 2, y + e / 2, z0, z1, 9, True); return q.f
for s in (-1, 1):
    naga(s * 2.0, -36, -30.7); naga(s * 2.0, -25.3, -22.4)
# Blocs tombés au pied.
for i in range(20):
    a = rnd.uniform(0, math.tau); r = rnd.choice((rnd.uniform(16.8, 18), rnd.uniform(24, 27))); x, y = r * math.cos(a) * 1.05, r * math.sin(a)
    if abs(x) < 4 and y < 0:
        continue
    q = boite('bloc', rnd.uniform(.5, 1.2), rnd.uniform(.4, .8), rnd.uniform(.35, .6), mat='pierre', teinte=GRES); T.append(poser(q, x, y, .25 if r < 20 else -.1, rz=a, rx=rnd.uniform(-.3, .3), ry=rnd.uniform(-.3, .3)))
user([o for o in T if o.name.split('.')[0] in ('pyramide', 'bloc', 'chaussee')], .06, 1.1); alleger_uv(T)
finir('angkor', angle=62, precision=11)

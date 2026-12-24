"""Le Colisée, d'après l'affiche 07 : l'anneau extérieur haut à gauche, rompu en gradins, l'anneau intérieur à droite.

Tout est décrit en coordonnées d'anneau : phi (0 face à l'œil, positif à droite), retrait `o` depuis
la façade extérieure, hauteur z. Les mesures viennent d'un calage de la vue sur l'affiche.
"""
from commun import *
from mathutils.noise import noise_vector, noise as bruit

A, B, CY = 30.34, 29.61, 9.84          # demi-axes et recul de l'anneau
RET = 6.5                               # retrait de l'anneau intérieur
PAS = math.radians(360 / 54); PHI0 = math.radians(.5)
H1, H2, H3, H4 = 5.2, 11.45, 16.9, 24.5
TRAV, CLAIR, BRIQUE, OCRE = (.62, .54, .41), (.70, .63, .50), (.56, .33, .19), (.60, .42, .26)
rad = math.radians


def P(phi, o, z):
    return Vector(((A - o) * math.sin(phi), CY - (B - o) * math.cos(phi), z))


class Maille:
    """Maillage à sommets partagés, avec uv en unités de pierre tirées des coordonnées d'anneau."""

    def __init__(s, nom, mat, teinte, lp=1.35, hp=.62, usure=.05):
        s.nom, s.mat, s.teinte, s.lp, s.hp, s.usure = nom, mat, teinte, lp, hp, usure
        s.v, s.q, s.cle, s.f = [], [], {}, []

    def s_(s, c):
        k = (round(c[0] * 30, 3), round(c[1], 3), round(c[2], 3))
        if k not in s.cle:
            s.cle[k] = len(s.v); s.v.append(P(*c)); s.q.append(c)
        return s.cle[k]

    def face(s, *c):
        i = []
        for x in c:
            j = s.s_(x)
            if j not in i:
                i.append(j)
        if len(i) > 2:
            s.f.append(i)

    def nappe(s, f, us, vs, saute=None):
        for i in range(len(us) - 1):
            for j in range(len(vs) - 1):
                if saute and saute(i, j):
                    continue
                s.face(f(us[i], vs[j]), f(us[i + 1], vs[j]), f(us[i + 1], vs[j + 1]), f(us[i], vs[j + 1]))

    def pave(s, p0, p1, o0, o1, z0, z1, n=1, dos=False, faces='dhbgr'):
        """Pavé : devant en o0, fond en o1. `faces` : devant, haut, bas, gauche, droite ; les cachées coûtent."""
        ph = [p0 + (p1 - p0) * i / n for i in range(n + 1)]
        if 'd' in faces:
            s.nappe(lambda p, z: (p, o0, z), ph, (z0, z1))
        if 'h' in faces:
            s.nappe(lambda p, o: (p, o, z1), ph, (o0, o1))
        if 'b' in faces:
            s.nappe(lambda p, o: (p, o, z0), ph, (o1, o0))
        if 'g' in faces:
            s.face((p0, o1, z0), (p0, o0, z0), (p0, o0, z1), (p0, o1, z1))
        if 'r' in faces:
            s.face((p1, o0, z0), (p1, o1, z0), (p1, o1, z1), (p1, o0, z1))
        if dos:
            s.nappe(lambda p, z: (p, o1, z), ph[::-1], (z0, z1))

    def arcade(s, pc, hb, w, ep, o, z0, seuil, nais, z1, n=10, fond=True, bouts=(False, False), rx=1., fin=True):
        """Une travée : mur percé d'une arche. w : demi-ouverture en mètres."""
        R = A - o; dw = w / R; xl, xr = pc - dw, pc + dw
        arc = [(pc - dw * math.cos(math.pi * i / n), nais + w * rx * math.sin(math.pi * i / n)) for i in range(n + 1)]
        zs = [z0] + ([(z0 + seuil) / 2] if seuil - z0 > 1.9 else []) + ([seuil] if seuil > z0 else []) + ([(seuil + nais) / 2] if fin else []) + [nais, z1]
        for of, sens in ((o, 1), (o + ep, -1)) if fond else ((o, 1),):
            g = lambda a: a[::sens]
            s.nappe(lambda p, z: (p, of, z), g([pc - hb, xl]), zs)
            s.nappe(lambda p, z: (p, of, z), g([xr, pc + hb]), zs)
            if seuil > z0:
                s.nappe(lambda p, z: (p, of, z), g([xl, xr]), [z for z in zs if z <= seuil])
            for (a, za), (b, zb) in zip(arc, arc[1:]):
                q = [(a, of, za), (b, of, zb), (b, of, z1), (a, of, z1)]
                s.face(*(q if sens > 0 else q[::-1]))
        os_ = [o, o + ep]
        for (a, za), (b, zb) in zip(arc, arc[1:]):
            for u, v in zip(os_, os_[1:]):
                s.face((a, u, za), (a, v, za), (b, v, zb), (b, u, zb))
        zj = [z for z in zs if seuil <= z <= nais]
        s.nappe(lambda u, z: (xl, u, z), os_, zj); s.nappe(lambda u, z: (xr, u, z), os_[::-1], zj)
        s.nappe(lambda p, u: (p, u, seuil), [xl, xr], os_)
        for b, p in zip(bouts, (pc - hb, pc + hb)):
            if b:
                s.nappe(lambda u, z: (p, u, z), os_ if p > pc else os_[::-1], zs)

    def archivolte(s, pc, w, o, nais, larg=.27, sail=.09, n=10, imposte=.0, rx=1.):
        R = A - o; f = lambda r, t: (pc - r / R * math.cos(t), nais + r * (rx if r == w else 1 + (rx - 1) * .8) * math.sin(t))
        for i in range(n):
            a, b = math.pi * i / n, math.pi * (i + 1) / n
            (x0, y0), (x1, y1), (X0, Y0), (X1, Y1) = f(w, a), f(w, b), f(w + larg, a), f(w + larg, b)
            s.face((x0, o, y0), (x1, o, y1), (X1, o - sail, Y1), (X0, o - sail, Y0))
            s.face((X0, o - sail, Y0), (X1, o - sail, Y1), (X1, o + .02, Y1), (X0, o + .02, Y0))
        if imposte:
            for c in (-1, 1):
                p0, p1 = sorted((pc + c * (w - .06) / R, pc + c * (w + imposte) / R))
                s.pave(p0, p1, o - sail * 1.5, o + .5, nais - .2, nais, faces='db' + 'rg'[(c + 1) // 2])

    def corniche(s, p0, p1, n, o, z, profil, bouts=True, casse=0.):
        """Moulure balayée le long de l'anneau. profil : (saillie, hauteur relative) de bas en haut."""
        ph = [p0 + (p1 - p0) * i / n for i in range(n + 1)]
        def f(p, i):
            c = casse * max(0, bruit((p * 26, z, 3)) - .12) * 3
            return (p, o - profil[i][0] * max(.25, 1 - c), z + profil[i][1])
        s.nappe(f, ph, range(len(profil)))
        if bouts:
            for p, sens in ((p0, 1), (p1, -1)):
                c = [f(p, i) for i in range(len(profil))]
                s.face(*([(p, o, profil[-1][1] + z), (p, o, z)] + c)[::sens])

    def demi_colonne(s, p, o, z0, z1, r, ordre, seg=5, casse=None):
        """Demi-colonne engagée : base, fût galbé, chapiteau de l'ordre voulu."""
        R = A - o; h = z1 - z0
        hc = {0: .34, 1: .36, 2: .62}[ordre]
        prof = [(1.3, 0), (1.3, .13), (1., .25), (1.01, h * .4), (.87, h - hc)]
        prof += {0: [(1., h - hc + .06), (1.28, h - .12)], 1: [(1.12, h - .16)],
                 2: [(1., h - hc * .5), (1.36, h - .1)]}[ordre]
        if casse is not None:
            prof = [q for q in prof if q[1] < h * casse] + [(.95 - .5 * k, h * casse + .1 * k) for k in (0, 1)]
        f = lambda i, j: (p + r * prof[j][0] * math.sin(-math.pi / 2 + math.pi * i / seg) / R, o - r * prof[j][0] * math.cos(-math.pi / 2 + math.pi * i / seg), z0 + prof[j][1])
        s.nappe(f, range(seg + 1), range(len(prof)))
        if casse is not None:
            return
        e = r * 1.42
        s.pave(p - e / R, p + e / R, o - e, o + .02, z1 - .12, z1, faces='dbgr')
        if ordre == 1:   # volutes ioniques
            for c in (-1, 1):
                m = [(p + (c * r * 1.05 + .15 * math.cos(t)) / R, z1 - .24 + .15 * math.sin(t)) for t in [math.tau * k / 7 for k in range(7)]]
                s.face(*[(a, o - r * 1.36, b) for a, b in m])
                for (a, b), (d, g) in zip(m, m[1:] + m[:1]):
                    s.face((d, o - r * 1.36, g), (a, o - r * 1.36, b), (a, o, b), (d, o, g))
        if ordre == 2:   # deux rangs de feuilles recourbées
            for rang, (zz, hh, k) in enumerate(((z1 - .62, .24, 4), (z1 - .44, .27, 3))):
                for i in range(k):
                    t = -math.pi / 2 + math.pi * (i + .5) / k; l = .36
                    q = lambda dt, rr, z: (p + rr * math.sin(t + dt) / R, o - rr * math.cos(t + dt), z)
                    s.face(q(-l, r * 1.02, zz), q(l, r * 1.02, zz), q(l * .8, r * 1.22, zz + hh * .75), q(-l * .8, r * 1.22, zz + hh * .75))
                    s.face(q(-l * .8, r * 1.22, zz + hh * .75), q(l * .8, r * 1.22, zz + hh * .75), q(0, r * 1.5, zz + hh))

    def eperon(s, p, sens, o, ep, z0, z1, l0, l1, n=4, m=2):
        """Bout de mur rompu en biais : large de l0 en bas, l1 en haut (mètres)."""
        R = A - o; zs = [z0 + (z1 - z0) * j / n for j in range(n + 1)]
        larg = [l0 + (l1 - l0) * (j / n) + (.12 * bruit((p * 40, j * 1.7, 0)) if j else 0) for j in range(n + 1)]
        f = lambda i, j, of: (p + sens * larg[j] * i / m / R, of, zs[j])
        for of, d in ((o, 1), (o + ep, -1)):
            for i in range(m):
                for j in range(n):
                    q = [f(i, j, of), f(i + 1, j, of), f(i + 1, j + 1, of), f(i, j + 1, of)]
                    s.face(*(q if d * sens > 0 else q[::-1]))
        for j in range(n):
            q = [f(m, j, o), f(m, j, o + ep), f(m, j + 1, o + ep), f(m, j + 1, o)]
            s.face(*(q if sens > 0 else q[::-1]))
        for i in range(m):
            q = [f(i, n, o), f(i + 1, n, o), f(i + 1, n, o + ep), f(i, n, o + ep)]
            s.face(*(q if sens > 0 else q[::-1]))

    def finir(s):
        bm = bmesh.new(); vs = []
        for p, c in zip(s.v, s.q):
            u = s.usure
            d = noise_vector(p * .55) * u + noise_vector(p * 2.3 + Vector((5, 1, 8))) * u * .7
            vs.append(bm.verts.new(p + d))
        bm.verts.index_update(); uv = bm.loops.layers.uv.new('UVMap')
        for i in s.f:
            try:
                f = bm.faces.new([vs[j] for j in i])
            except ValueError:
                continue
            q = [s.q[j] for j in i]; f.normal_update(); c = f.calc_center_median() - Vector((0, CY, 0))
            n = f.normal; r = Vector((c.x, c.y, 0)).normalized()
            dz, dr, dt = abs(n.z), abs(n.dot(r)), abs(n.dot(Vector((-r.y, r.x, 0))))
            for l, (p, o, z) in zip(f.loops, q):
                t = (p * A / s.lp, z / s.hp) if dr >= max(dz, dt) else (o / s.lp, z / s.hp) if dt > dz else (p * A / s.lp, o / s.lp)
                l[uv].uv = [round(x * 4) / 4 for x in t]      # des uv ronds se compriment bien mieux
        o = objet(s.nom, bm, s.mat, s.teinte)
        return o


vider()
hz = random.Random(11)
mur = Maille('mur', 'appareil', (1., .87, .65))         # à l'ombre une bonne part du jour : pierre plus claire
orne = Maille('orne', 'pierre', (.98, .88, .70), usure=.035)
brique = Maille('brique', 'pierre', BRIQUE, usure=.07)
ocre = Maille('ocre', 'pierre', OCRE, usure=.05)
vieux = Maille('vieux', 'appareil', (.60, .47, .33), .8, .4, usure=.09)
quoin = Maille('quoin', 'pierre', CLAIR, usure=.05)
gradin = Maille('gradin', 'pierre', (.50, .42, .32), usure=.16)

# --- Anneau extérieur -------------------------------------------------------------------------
KG = -29                                 # dernière travée, au dos
FIN = {1: -1, 2: -2, 3: -3, 4: -4}      # l'anneau se rompt étage par étage, comme sur l'affiche
DEB = {1: KG, 2: KG + 1, 3: KG + 2, 4: KG + 3}
phi = lambda k: PHI0 + k * PAS
EP, HB, OUV = 1.7, PAS / 2, 1.08
CORN = [(.03, -.72), (.07, -.32), (.36, -.18), (.42, .02), (.0, .1)]
etages = [(-1.2, -1.2, 2.45, H1, 0, -.02), (H1, H1 + 1.0, H1 + 3.2, H2, 1, H1 + .98), (H2, H2 + .95, H2 + 2.75, H3, 2, H2 + .93)]
for e, (z0, seuil, nais, z1, ordre, pied) in enumerate(etages, 1):
    for k in range(DEB[e], FIN[e] + 1):
        c = phi(k)
        na = 10 if k > -12 else 8        # le dos se contente de moins
        mur.arcade(c, HB, OUV, EP, 0, z0, seuil, nais, z1, n=na, bouts=(k == DEB[e], k == FIN[e]))
        orne.archivolte(c, OUV, 0, nais, imposte=.3, n=na)
        cs = [c - HB] + ([c + HB - .3 / A] if k == FIN[e] else [])
        for p in cs:
            R = A
            if e > 1:                    # piédestal
                mur.pave(p - .44 / R, p + .44 / R, -.42, .05, z0 + .1, pied, faces='dhgr')
            brisee = None if hz.random() > .07 or -62 < math.degrees(p) < 0 else hz.uniform(.3, .8)
            orne.demi_colonne(p, 0, pied if e > 1 else -.6, z1 - .72, .30, ordre, casse=brisee)
    p0, p1 = phi(DEB[e]) - HB, phi(FIN[e]) + HB
    n = (FIN[e] - DEB[e] + 1) * 2
    orne.corniche(p0, p1 + .25 / A, n, 0, z1, CORN, casse=.5)
    # Dessus du mur, là où l'étage suivant manque ; dalle de la galerie.
    mur.nappe(lambda p, o: (p, o, z1 + .1), [p0 + (p1 - p0) * i / n for i in range(n + 1)], [0, EP])
    if e < 3:
        q = [phi(DEB[e]) - HB + i * PAS for i in range(FIN[e] - DEB[e] + 2)]
        ocre.nappe(lambda p, o: (p, o, z1), q, [EP - .1, 4., RET + .1])
        ocre.nappe(lambda p, o: (p, o, z1 - .55 + (.45 if o == 4. else 0)), q, [RET + .1, 4., EP - .1])
        for p, s in ((q[0], -1), (q[-1], 1)):
            f = [(p, EP - .1, z1 - .55), (p, 4., z1 - .1), (p, RET, z1 - .55), (p, RET, z1), (p, EP - .1, z1)]
            ocre.face(*(f if s > 0 else f[::-1]))
# Éperons de brique aux ruptures.
for e, (z0, z1, l0, l1) in {1: (-1.5, H1 - .4, .5, .35), 2: (H1, H2 - .6, 1.9, .3), 3: (H2, H3 - .5, 1.75, .35)}.items():
    if e > 1:
        brique.eperon(phi(FIN[e]) + HB, 1, .12, EP - .3, z0, z1, l0, l1)
    brique.eperon(phi(DEB[e]) - HB, -1, .15, EP - .3, z0, z1, 3.2 - e * .5, .5)
# Attique : mur plein, pilastres plats, fenêtres une travée sur deux, consoles des mâts, couronnement.
ZF, ZC = 19.0, 21.7
for k in range(DEB[4], FIN[4] + 1):
    c = phi(k); fen = k % 2 == 0; w = .42 / A
    us = [c - HB, c - w, c + w, c + HB]; zs = [H3, ZF, ZF + .95, ZC, H4 - .7]
    for of, s in ((.12, 1), (EP - .2, -1)):
        mur.nappe(lambda p, z: (p, of, z), us[::s], zs, saute=lambda i, j: fen and i == 1 and j == 1)
    if fen:
        a, b = c - w, c + w
        for q in (((a, ZF), (b, ZF)), ((b, ZF), (b, ZF + .95)), ((b, ZF + .95), (a, ZF + .95)), ((a, ZF + .95), (a, ZF))):
            (p, z), (r, y) = q
            mur.face((p, .12, z), (r, .12, y), (r, EP - .2, y), (p, EP - .2, z))
    elif k % 4 == 1:
        brique.pave(c - .3 / A, c + .3 / A, .08, .2, H3 + .9, H3 + 1.4)
    orne.pave(c - HB - .3 / A, c - HB + .3 / A, -.05, .14, H3 + .75, H4 - .75, faces='dgr')
    orne.pave(c - HB - .38 / A, c - HB + .38 / A, -.12, .14, H4 - 1.15, H4 - .75, faces='dbgr')
    mur.pave(c - HB - .42 / A, c - HB + .42 / A, -.16, .14, H3 + .1, H3 + .75, faces='dhgr')
    for d in (-1, 0, 1):
        if hz.random() < .8:             # consoles des mâts du velum
            orne.pave(c + d * PAS * .29 - .16 / A, c + d * PAS * .29 + .16 / A, -.42, .14, ZC, ZC + .36, faces='dhbgr')
    for d in range(3):                   # modillons
        if hz.random() < .8:
            p = c + (d - 1) * PAS / 3
            orne.pave(p - .15 / A, p + .15 / A, -.36, .14, H4 - .62, H4 - .3, faces='dbgr')
p0, p1 = phi(DEB[4]) - HB, phi(FIN[4]) + HB; n = (FIN[4] - DEB[4] + 1) * 2
orne.corniche(p0, p1, n, .12, H4, [(.0, -.75), (.13, -.32), (.5, -.3), (.56, .0), (.1, .08)], casse=.45)
ph = [p0 + (p1 - p0) * i / n for i in range(n + 1)]
mur.nappe(lambda p, o: (p, o, H4 + (.08 if o < 1 else -.7)), ph, [.02, .75, EP - .2])
orne.corniche(phi(DEB[4]) - HB, p1, n, .12, H3 + .1, [(.0, 0), (.2, 0), (.2, .22), (.05, .3), (.0, .3)])
brique.eperon(p1, 1, .16, EP - .4, H3 + 1.2, H4 - .05, 2.1, .15, n=6)
mur.pave(p1, p1 + 3.2 / A, .02, EP - .3, H3 + .1, H3 + 1.25, n=2, dos=True)
brique.eperon(p0, -1, .16, EP - .4, H3, H4 - .4, 3.2, .4, n=6)

# --- Le raccord de l'affiche : mur nu en brique au rez-de-chaussée, parapet, fin en biais ------
for k in (0, 1):
    c = phi(k) - (.005 if k else 0); h = HB - (.005 if k else 0)
    ocre.arcade(c, h, 1.0, 1.2, .12, -1.6, -1.6, 2.35, H1 - .1, bouts=(False, k == 1))
    ocre.archivolte(c, 1.0, .12, 2.35, .2, .05)
    if k:
        quoin.pave(c - h - .28 / A, c - h + .28 / A, -.02, .14, H1 - 1.15, H1 - .75)
fin = phi(1) + HB - .01
ocre.eperon(fin, 1, .14, 1.1, -1.6, H1 - .1, 1.75, .25, n=5)
quoin.corniche(phi(-1) + HB + .25 / A, phi(0) + HB * .5, 3, .12, H1, [(.0, -.3), (.14, -.2), (.2, -.1), (.2, 0), (0, .05)])
brique.pave(phi(-1) + HB + .02, phi(0) + HB * 1.1, .3, .95, H1, H1 + .95, n=3, dos=True)
brique.pave(phi(0) + HB * 1.1, fin - .03, .3, .95, H1 - .1, H1 + .32, n=2, dos=True)
quoin.pave(phi(0) - .75 / A, phi(0) + .75 / A, .06, .4, H1 - .95, H1 + .75)   # la plaque de marbre
ocre.nappe(lambda p, o: (p, o, H1), [phi(-1) + HB, phi(0), phi(0) + HB * .8], [.1, 3.4, RET + .1])
ocre.nappe(lambda p, o: (p, o, H1 - .5), [phi(-1) + HB, phi(0), phi(0) + HB * .8], [RET + .1, 3.4, .3])
b = phi(0) + HB * .8; ocre.face((b, .3, H1 - .5), (b, RET, H1 - .5), (b, RET, H1), (b, .3, H1))

# --- Anneau intérieur -------------------------------------------------------------------------
G1, G2, G3 = 4.45, 9.75, 11.4
bord = phi(1) + HB; tour_ = phi(KG) - HB + math.tau; ND = 27
travees = [(phi(k), HB, True) for k in range(KG, 2)] + [(bord + (tour_ - bord) * (i + .5) / ND, (tour_ - bord) / ND / 2, False) for i in range(ND)]
RI = A - RET
cime = lambda p: (13.62 if rad(3.5) < p < rad(118) else 12.5 if rad(-20) < p <= rad(3.5) else 11.9 if p <= rad(-20) else 13.6 - (p - rad(118)) * 3.2) + .22 * bruit((p * 9, 0, 4)) + .12 * bruit((p * 31, 2, 4))
for i, (c, hb, cache) in enumerate(travees):
    w = 1.0 if cache else .80
    vieux.arcade(c, hb, w, 1.3, RET, -1.6, -1.6, 2.25 if cache else 2.1, G1, n=7, fin=False)
    vieux.arcade(c, hb, w * (1. if not cache else 1.05), 1.3, RET, G1, G1 + .45, G1 + 2.95, G2, n=7, rx=1.08, fin=False)
    petite = not cache and i % 4 in (1, 2) and hz.random() < .75
    m = ocre if math.degrees(c) < 12 else brique
    if petite:
        m.arcade(c, hb, .5, 1.0, RET + .06, G2, G2 + .15, G2 + .75, G3, n=6)
    else:
        for of, s in ((RET + .06, 1), (RET + 1.06, -1)):
            m.nappe(lambda p, z: (p, of, z), [c - hb, c, c + hb][::s], [G2, G3])
    fen = math.degrees(c) > 3 and math.degrees(c) < 120 or hz.random() < .3
    fw = .33 / RI; us = [c - hb, c - fw, c + fw, c + hb]
    f = lambda of: lambda p, j: (p, of, (G3, G3 + .35, G3 + 1.45, max(cime(p), G3 + (1.7 if fen else .3)))[j])
    if not fen:
        f = lambda of: lambda p, j: (p, of, G3 + (max(cime(p), G3 + .3) - G3) * j / 3)
    F, D = f(RET + .06), f(RET + 1.06)
    m.nappe(F, us, range(4), saute=lambda a, b: fen and a == 1 and b == 1)
    m.nappe(D, us[::-1], range(4), saute=lambda a, b: fen and a == 1 and b == 1)
    for a, b in zip(us, us[1:]):
        m.face(F(a, 3), F(b, 3), D(b, 3), D(a, 3))
    if fen:
        a, b = us[1], us[2]
        for (p, j), (r, k) in (((a, 1), (b, 1)), ((b, 1), (b, 2)), ((b, 2), (a, 2)), ((a, 2), (a, 1))):
            m.face(F(p, j), F(r, k), D(r, k), D(p, j))
    # Chaînes de travertin arrachées, de part et d'autre des arches.
    if -.25 < c < rad(166):
        z = -.4; j = 0
        while z < G2 - .3:
            h = hz.uniform(.75, 1.25); l = (.6, .4)[j % 2] * hz.uniform(.8, 1.15); j += 1
            if hz.random() < .76 and abs(z + h / 2 - G1) > .5:
                quoin.pave(c - hb - l / 2 / RI, c - hb + l / 2 / RI, RET - hz.uniform(.04, .09), RET + .05, z + .02, z + h - .03, faces='dgr')
            z += h
orne.corniche(phi(-3), tour_, 74, RET, G1, [(0, -.35), (.09, -.14), (.22, -.05), (.22, .06), (0, .12)], casse=1.3)
quoin.corniche(bord - .1, rad(150), 44, RET + .06, G2, [(0, -.25), (.1, -.15), (.12, .02), (0, .08)], casse=1.6)

# --- Gradins effondrés, murs rayonnants, podium, arène ----------------------------------------
R0, NG = 12.4, 9                         # rayon de l'arène, nombre de gradins
o0 = A - R0
def profil(j, dessus):                   # j de 0 (podium) à NG (haut)
    o = o0 - (o0 - RET - 1.2) * j / NG
    return o, 1.9 + 7.2 * (j + (1 if dessus else 0)) / NG
portes = {0, 13, 14, 27, 40, 41}         # couloirs ouverts jusqu'à l'arène
sect = []
for i in range(54):
    c = PHI0 + i * PAS
    b = bruit((math.cos(c) * 1.7, math.sin(c) * 1.7, 9.3))
    sect.append(0 if i in portes else max(0, min(NG, round(6.5 + b * 9 + hz.uniform(-.7, .7)))))
for i in range(54):
    c = PHI0 + i * PAS; a, m_, b = c - HB, c, c + HB; n = sect[i]
    us = [a, b]
    if i not in portes:
        gradin.nappe(lambda p, z: (p, o0 + .1, z), us[::-1], [-1.4, .4, 1.9])     # podium
    for j in range(n):
        o, z = profil(j, True); o1, _ = profil(j + 1, True); zb = profil(j, False)[1]
        gradin.nappe(lambda p, y: (p, o + (.1 if j == 0 else 0), y), us[::-1], [zb, z])
        gradin.nappe(lambda p, q: (p, q + (.1 if j == 0 and q == o else 0), z), us, [o1, o])
    if n:                                # dessous de la voûte rampante et tranche du bout
        (oa, za), (ob, zb) = profil(0, False), profil(n, False)
        gradin.nappe(lambda p, q: (p, q, za - .5 + (zb - za) * (oa - q) / (oa - ob + 1e-6)), us, [oa, (oa + ob) / 2, ob])
        gradin.nappe(lambda p, y: (p, ob, y), us, [zb - .5, zb])
    for p, s, v in ((a, -1, (i - 1) % 54), (b, 1, (i + 1) % 54)):               # tranches visibles des secteurs plus hauts
        for j in range(sect[v], n):
            o, z = profil(j, True); o1, zb = profil(j + 1, False); g = profil(j, False)[1] - .5
            q = [(p, o, g), (p, o1, g + .8), (p, o1, z), (p, o, z)]
            gradin.face(*(q[::-1] if s > 0 else q))
    # Mur rayonnant à gauche de la travée : jusqu'à la hauteur du plus haut voisin, déchiqueté là où tout est tombé.
    v = max(n, sect[(i - 1) % 54]); ep = .32
    pts = []
    for j in (0, 2, 4, 6, NG):
        o, z = profil(j, False)
        h = z - .15 if j <= v and v else max(.5, z * hz.uniform(.35, .9) - .2)
        if j > v:
            h = min(h, z)
        pts.append((o if j else o0 + .05, h))
    if i % 2 and i not in portes and (i - 1) % 54 not in portes and v > 5:
        continue                         # un mur sur deux sous les gradins conservés : on circule dessous
    for d, s in ((-ep, 1), (ep, -1)):
        for (oa, ha), (ob, hb_) in zip(pts, pts[1:]):
            R = A - (oa + ob) / 2; q = lambda o, z: (a + d / (A - o), o, z)
            f = [q(oa, -1.2), q(ob, -1.2), q(ob, hb_), q(oa, ha)]
            gradin.face(*(f[::-1] if s > 0 else f))
    for (oa, ha), (ob, hb_) in zip(pts, pts[1:]):
        gradin.face((a - ep / (A - oa), oa, ha), (a - ep / (A - ob), ob, hb_), (a + ep / (A - ob), ob, hb_), (a + ep / (A - oa), oa, ha))
    oa, ha = pts[0]
    gradin.face((a + ep / (A - oa), oa, -1.4), (a - ep / (A - oa), oa, -1.4), (a - ep / (A - oa), oa, ha), (a + ep / (A - oa), oa, ha))
for m in (mur, orne, brique, ocre, vieux, quoin, gradin):
    m.finir(); print(m.nom, sum(len(f) - 2 for f in m.f))

# Les galeries sous l'arène : murs bas parallèles, à demi ensablés.
for i, x in enumerate((-7.6, -5.2, -2.6, 2.6, 5.2, 7.6)):
    l = 2 * (R0 - 1.6) * math.sqrt(max(.05, 1 - (x / (R0 - .6)) ** 2)) * .92
    o = boite(f'g{i}', .55, l, 2.6, .06, 1, mat='pierre', teinte=(.46, .39, .30)); mailler(o, 1.8)
    for v in o.data.vertices:
        if v.co.z > 1.5:
            v.co.z = 1.5 + max(.1, .55 + 1.5 * bruit((x, v.co.y * .28, 2)) + .5 * bruit((x, v.co.y * .9, 5)))
    poser(o, x, CY, -1.3); bpy.context.view_layer.update(); eroder(o, .1, 1., .05, i)
# Blocs tombés : au pied des ruptures et dans l'arène.
for i in range(30):
    if i < 14:
        p, o = phi(KG) - HB - rad(hz.uniform(1, 26)), hz.uniform(-3.5, 5)
    elif i < 24:
        p, o = rad(hz.uniform(10, 100)), hz.uniform(-1, 5)
    elif i < 27:
        p, o = rad(hz.uniform(-75, -10)), hz.uniform(-5, -2)
    else:
        p, o = rad(hz.uniform(0, 360)), hz.uniform(19.5, 26)
    t = hz.uniform(.45, 1.15)
    b = boite(f'b{i}', t * hz.uniform(1, 1.9), t * hz.uniform(.8, 1.2), t * hz.uniform(.6, 1), .05, 1, mat='pierre', teinte=(TRAV, CLAIR, OCRE)[i % 3]); mailler(b, 1.7)
    q = P(p, o, 0); poser(b, q.x, q.y, -.25 - hz.random() * .2, rz=hz.uniform(0, 3), rx=hz.uniform(-.35, .35), ry=hz.uniform(-.35, .35))
    bpy.context.view_layer.update(); eroder(b, .1, .8, .12, i)
finir('colisee', precision=12)
# Normales sur 5 bits : le relief de la matière les noie, et le fichier tient dans le budget.
brut = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'colisee-brut.glb'); sortie = f'{RACINE}/public/abysse/colisee.glb'
subprocess.run(['npx', '--yes', 'gltfpack@1.3', '-i', brut, '-o', sortie, '-cc', '-km', '-kv', '-vtf', '-vp', '11', '-vn', '5', '-vc', '6'], check=True, cwd=RACINE)
print(f'{os.path.getsize(sortie) / 1024:.0f} Ko')

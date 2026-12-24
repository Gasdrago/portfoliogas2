"""Sculpter un corps par champ de distance : os, muscles un à un, drapé, puis marching cubes.

Repère : celui de Blender (z en haut, façade vers -y), dans l'unité choisie par l'appelant.
Un muscle est un fuseau entre deux attaches ; `k` est la largeur du raccord avec ce qui existe déjà :
grand, la chair se fond ; petit, le sillon reste.
"""
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from skimage.measure import marching_cubes
import bpy
from commun import matiere, alleger

V = lambda *a: np.array(a, np.float64)
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-12)
mix = lambda a, b, t: np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t
LOIN = 60.


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25


smax = lambda a, b, k: -smin(-a, -b, k)


def repere(axe, avant):
    """Trois axes orthonormés (côté, avant, axe) : `avant` redressé pour être perpendiculaire à l'os."""
    w = unit(axe); f = np.asarray(avant, float); f = unit(f - w * np.dot(f, w))
    return np.cross(f, w), f, w


class Champ:
    def __init__(self, bas, haut, pas):
        self.o = np.asarray(bas, float); self.pas = pas
        n = np.ceil((np.asarray(haut, float) - self.o) / pas).astype(int) + 1
        self.D = np.full(n, LOIN, np.float32)
        self.ax = [(self.o[i] + np.arange(n[i]) * pas).astype(np.float32) for i in range(3)]

    def bloc(self, bas, haut, marge):
        s = []
        for i in range(3):
            a = int(np.floor((bas[i] - marge - self.o[i]) / self.pas)); b = int(np.ceil((haut[i] + marge - self.o[i]) / self.pas)) + 1
            s.append(slice(max(a, 0), min(max(b, 0), self.D.shape[i])))
        s = tuple(s)
        x, y, z = (self.ax[i][s[i]] for i in range(3))
        return s, x[:, None, None], y[None, :, None], z[None, None, :]

    def poser(self, f, bas, haut, k=0., mode='+', marge=14.):
        s, x, y, z = self.bloc(np.asarray(bas, float), np.asarray(haut, float), marge + k)
        if min(q.stop - q.start for q in s) <= 0:
            return self
        d = f(x, y, z)
        A = self.D[s]
        self.D[s] = smin(A, d, k) if mode == '+' else smax(A, -d, k) if mode == '-' else smax(A, d, k)
        return self

    # --- volumes -------------------------------------------------------------------------------
    def fuseau(self, a, b, ra, rb=None, r=None, pic=.45, k=6., plat=None, s=1., mode='+'):
        """De a à b. Sans `r` : cône arrondi. Avec `r` : muscle, plus épais au point `pic`.
        plat, s : direction dans laquelle la section est aplatie s fois."""
        a, b = np.asarray(a, float), np.asarray(b, float); rb = ra if rb is None else rb
        ba = b - a; L2 = float(ba @ ba) + 1e-9
        n = None if plat is None else unit(plat)
        e = np.log(.5) / np.log(pic)

        def f(x, y, z):
            px, py, pz = x - a[0], y - a[1], z - a[2]
            h = np.clip((px * ba[0] + py * ba[1] + pz * ba[2]) / L2, 0, 1)
            qx, qy, qz = px - h * ba[0], py - h * ba[1], pz - h * ba[2]
            d2 = qx * qx + qy * qy + qz * qz
            R = ra + (rb - ra) * h
            if r is not None:
                R = R + (r - (ra + (rb - ra) * pic)) * np.sin(np.pi * np.clip(h, 1e-6, 1) ** e) ** 1.3
            if n is not None:
                c = qx * n[0] + qy * n[1] + qz * n[2]
                d = np.sqrt(d2 + c * c * (s * s - 1)); lon = np.sqrt(d2) + 1e-6
                return (d - R) * np.clip(lon / (d + 1e-6), 1 / s, 1)
            return np.sqrt(d2) - R
        m = max(ra, rb, r or 0)
        return self.poser(f, np.minimum(a, b) - m, np.maximum(a, b) + m, k, mode)

    def ell(self, c, r, axes=None, k=6., mode='+'):
        """Ellipsoïde ; axes : trois vecteurs (côté, avant, haut) associés aux trois rayons."""
        c = np.asarray(c, float); r = np.asarray(r, float); M = np.eye(3) if axes is None else np.array(axes)

        def f(x, y, z):
            p = (x - c[0], y - c[1], z - c[2])
            q = [(M[i][0] * p[0] + M[i][1] * p[1] + M[i][2] * p[2]) / r[i] for i in range(3)]
            k0 = np.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2) + 1e-6
            k1 = np.sqrt((q[0] / r[0]) ** 2 + (q[1] / r[1]) ** 2 + (q[2] / r[2]) ** 2) + 1e-6
            return k0 * (k0 - 1) / k1
        e = np.sqrt(((M * r[:, None]) ** 2).sum(0))
        return self.poser(f, c - e, c + e, k, mode)

    def boite(self, c, r, axes=None, rond=2., k=3., mode='+'):
        c = np.asarray(c, float); r = np.asarray(r, float) - rond; M = np.eye(3) if axes is None else np.array(axes)

        def f(x, y, z):
            p = (x - c[0], y - c[1], z - c[2])
            q = [np.abs(M[i][0] * p[0] + M[i][1] * p[1] + M[i][2] * p[2]) - r[i] for i in range(3)]
            o = np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q))
            return o + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - rond
        e = (np.abs(M) * (r + rond)[:, None]).sum(0)
        return self.poser(f, c - e, c + e, k, mode)

    def chaine(self, pts, rayons, k=5., pas=4, mode='+', plat=None, s=1.):
        """Tube souple par des points (Catmull-Rom)."""
        P = np.array(pts, float); R = np.broadcast_to(np.asarray(rayons, float), len(P))
        Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
        c, rr = [], []
        for i in range(len(P) - 1):
            p0, p1, p2, p3 = Q[i:i + 4]
            for j in range(pas):
                t = j / pas
                c.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
                rr.append(R[i] * (1 - t) + R[i + 1] * t)
        c.append(P[-1]); rr.append(R[-1]); c = np.array(c); rr = np.array(rr)
        n = None if plat is None else unit(plat)

        def f(x, y, z):
            best = None
            for a, b, ra, rb in zip(c, c[1:], rr, rr[1:]):
                ba = b - a; L2 = float(ba @ ba) + 1e-9
                px, py, pz = x - a[0], y - a[1], z - a[2]
                h = np.clip((px * ba[0] + py * ba[1] + pz * ba[2]) / L2, 0, 1)
                qx, qy, qz = px - h * ba[0], py - h * ba[1], pz - h * ba[2]
                d2 = qx * qx + qy * qy + qz * qz
                if n is not None:
                    v = qx * n[0] + qy * n[1] + qz * n[2]; d2 = d2 + v * v * (s * s - 1)
                d = np.sqrt(d2) - (ra + (rb - ra) * h)
                best = d if best is None else np.minimum(best, d)
            return best
        m = rr.max()
        return self.poser(f, c.min(0) - m, c.max(0) + m, k, mode)

    def plaque(self, region, ep, bas, haut, k=0.):
        """Une pièce d'armure ou un linge posé sur la peau : épaissit de `ep` là où region(x, y, z) < 0."""
        s, x, y, z = self.bloc(np.asarray(bas, float), np.asarray(haut, float), 2)
        A = self.D[s]
        self.D[s] = smin(A, smax(A - ep, region(x, y, z), ep * .6), k)
        return self

    def union(self, autre, k=0.):
        assert autre.D.shape == self.D.shape
        self.D = smin(self.D, autre.D, k); return self

    # --- sortie --------------------------------------------------------------------------------
    def maillage(self, nom, triangles, mat, colorer, vers=lambda p: p, lisse=.6, courbe=3.):
        """vers : repère du champ vers mètres. colorer(points, courbure, normales) -> rgb linéaire."""
        D = gaussian_filter(self.D, lisse) if lisse else self.D
        D[0], D[-1], D[:, 0], D[:, -1], D[:, :, 0], D[:, :, -1] = (LOIN,) * 6
        v, f, _, _ = marching_cubes(D, 0.)
        me = bpy.data.meshes.new(nom)
        me.from_pydata(vers(v * self.pas + self.o).tolist(), [], f.tolist()); me.update()
        o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); me.materials.append(matiere(mat))
        if len(f) > triangles:
            alleger(o, triangles / len(f))
        self.flou = [gaussian_filter(D, courbe) - D, gaussian_filter(D, courbe * 2.2) - D]
        o['champ'] = 1
        me = o.data; p = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', p); p = p.reshape(-1, 3)
        n = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('normal', n); n = n.reshape(-1, 3)
        q = (self.inverse(p, vers) - self.o) / self.pas
        c = [map_coordinates(g, q.T, order=1, mode='nearest') / self.pas for g in self.flou]
        peindre(o, colorer(p, c[0], c[1], n))
        return o

    def inverse(self, p, vers):
        """Repère affine : on le retrouve sur quatre points."""
        o = vers(np.zeros((1, 3)))[0]; M = vers(np.eye(3)) - o
        return (p - o) @ np.linalg.inv(M)


def alleger_occlusion(module):
    """Occlusion adoucie d'un sommet à l'autre : moins de grain, et le fichier fond."""
    avant = module._occlusion

    def apres(objs, *a, **k):
        avant(objs, *a, **k)
        for o in objs:
            c = o.data.color_attributes['Col']; v = np.empty(len(o.data.vertices) * 4, np.float32); c.data.foreach_get('color', v)
            e = np.empty(len(o.data.edges) * 2, int); o.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); n = len(o.data.vertices)
            for _ in range(2):
                q = v[3::4]; t = np.bincount(e[:, 0], q[e[:, 1]], n) + np.bincount(e[:, 1], q[e[:, 0]], n); k = np.maximum(np.bincount(e.ravel(), minlength=n), 1)
                v[3::4] = .4 * q + .6 * t / k
            c.data.foreach_set('color', v)
    module._occlusion = apres


def peindre(o, rgb):
    me = o.data
    a = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    c = np.ones((len(me.vertices), 4), np.float32); c[:, :3] = rgb
    a.data.foreach_set('color', c.ravel())


def joints(o, longueur=1.2, hauteur=.6):
    """Comme assises(), mais chaque face prend l'un des quatre côtés de l'objet : des coutures seulement aux angles."""
    me = o.data; M = o.matrix_world
    uv = (me.uv_layers.active or me.uv_layers.new(name='UVMap')).data
    for f in me.polygons:
        n = f.normal; plat = abs(n.z) > .8; cote = abs(n.x) > abs(n.y)
        for li in f.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co; z = (M @ v).z
            uv[li].uv = (v.x / longueur, v.y / longueur) if plat else ((v.y if cote else v.x) / longueur + .37 * cote, z / hauteur)
    return o


# --- Anatomie. s : une unité de corps (tête casquée ≈ 200) ; cote : +1 si le dehors du membre est vers +x. ---

def jambe(C, h, g, c, avant, cote, s=1., genou=1.):
    """h hanche, g genou, c cheville."""
    h, g, c = map(lambda v: np.asarray(v, float), (h, g, c))
    e, f, w = repere(g - h, avant); e = e * np.sign(e[0] or 1) * cote  # e : dehors
    at = lambda t, dehors=0, dev=0: mix(h, g, t) + (e * dehors + f * dev) * s
    F = C.fuseau
    F(h, g, 50 * s, 36 * s, k=0)
    F(at(-.02, -30, 0), at(.72, -14, 4), 40 * s, 18 * s, r=50 * s, pic=.3, k=22 * s)       # adducteurs
    F(at(.02, -8, -34), at(.98, -20, -20), 30 * s, 13 * s, r=40 * s, pic=.42, k=16 * s)    # ischio-jambiers
    F(at(.02, 18, -34), at(.98, 22, -18), 28 * s, 12 * s, r=39 * s, pic=.42, k=10 * s)
    F(at(.0, 36, 2), at(.95, 24, 14), 32 * s, 15 * s, r=46 * s, pic=.5, k=5 * s)           # vaste externe
    F(at(.36, -26, 14), at(1., -24, 14), 18 * s, 15 * s, r=38 * s, pic=.68, k=5 * s)       # vaste interne
    F(at(-.02, 6, 30), at(.93, 2, 28), 24 * s, 13 * s, r=38 * s, pic=.45, k=4 * s)         # droit antérieur
    F(at(-.05, 40, 28), at(.95, -34, -4), 12 * s, 9 * s, k=9 * s)                          # couturier
    e2, f2, w2 = repere(c - g, avant); e2 = e2 * np.sign(e2 @ e)
    bt = lambda t, dehors=0, dev=0: mix(g, c, t) + (e2 * dehors + f2 * dev) * s
    F(g, c, 34 * s, 19 * s, k=16 * s)
    C.ell(g + (f * 30 - w * 4) * s, (21 * s, 15 * s, 25 * s), (e, f, w), k=8 * s)          # rotule
    F(bt(.04, 0, 30), bt(.2, -2, 24), 11 * s, 11 * s, k=8 * s)                             # tendon
    C.ell(bt(.0, -26, 8), (13 * s, 22 * s, 24 * s), (e2, f2, w2), k=14 * s)
    C.ell(bt(.0, 25, 8), (12 * s, 20 * s, 22 * s), (e2, f2, w2), k=14 * s)
    F(bt(.1, -6, 20), bt(.95, -2, 10), 15 * s, 10 * s, k=8 * s)                            # tibia, arête
    F(bt(.1, 16, 14), bt(.86, 4, 12), 15 * s, 8 * s, r=22 * s, pic=.35, k=7 * s)           # jambier
    F(bt(-.03, -20, -24), bt(.62, -10, -20), 16 * s, 9 * s, r=33 * s, pic=.46, k=8 * s)    # jumeaux
    F(bt(-.03, 18, -24), bt(.55, 10, -20), 15 * s, 9 * s, r=30 * s, pic=.46, k=6 * s)
    F(bt(.25, 0, -14), bt(.92, 0, -16), 20 * s, 10 * s, r=28 * s, pic=.4, k=9 * s)         # soléaire
    F(bt(.6, 0, -24), bt(1.06, 0, -24), 9 * s, 9 * s, k=10 * s)                            # tendon d'Achille
    C.ell(bt(.99, -17, 0), (8 * s, 11 * s, 12 * s), (e2, f2, w2), k=7 * s)                 # malléoles
    C.ell(bt(1.02, 17, -4), (8 * s, 10 * s, 12 * s), (e2, f2, w2), k=7 * s)


def pied(C, c, dir, cote, s=1., sol=None):
    """c cheville, dir vers les orteils (à plat). sol : hauteur de la plante."""
    c = np.asarray(c, float); f = unit([dir[0], dir[1], 0]); z = V(0, 0, 1); e = np.cross(f, z); e = e * np.sign(e[0] or 1) * cote
    sol = c[2] - 48 * s if sol is None else sol
    p = lambda av, dehors, h: V(c[0], c[1], sol) + (f * av + e * dehors) * s + z * h * s
    F = C.fuseau
    C.ell(p(-24, 0, 22), (24 * s, 30 * s, 24 * s), (e, f, z), k=14 * s)
    F(p(-4, 0, 44), p(76, -6, 20), 24 * s, 17 * s, k=16 * s)
    F(p(-16, 10, 20), p(88, 24, 13), 19 * s, 12 * s, k=12 * s)
    F(p(-10, -8, 24), p(90, -20, 16), 19 * s, 15 * s, k=12 * s)
    C.ell(p(92, 0, 14), (39 * s, 26 * s, 14 * s), (e, f, z), k=10 * s)
    for i, (x, l, r) in enumerate(((-24, 140, 12), (-6, 138, 8.5), (8, 131, 8), (20, 122, 7.5), (31, 112, 7.2))):
        C.chaine([p(96, x * .95, 15), p(mixf(96, l, .55), x, 17), p(l, x * 1.03, r * .95)], [r * s, r * .95 * s, r * s], k=2.4 * s, pas=2)


mixf = lambda a, b, t: a * (1 - t) + b * t


def bras(C, a, c, p, avant, s=1., epaule=True):
    """a épaule, c coude, p poignet. avant : côté du biceps."""
    a, c, p = map(lambda v: np.asarray(v, float), (a, c, p))
    e, f, w = repere(c - a, avant)
    at = lambda t, dehors=0, dev=0: mix(a, c, t) + (e * dehors + f * dev) * s
    F = C.fuseau
    F(a, c, 34 * s, 25 * s, k=12 * s)
    F(at(.08, 3, 14), at(.97, 0, 16), 17 * s, 9 * s, r=32 * s, pic=.56, k=7 * s)            # biceps
    F(at(.06, 14, -18), at(.92, 6, -18), 18 * s, 10 * s, r=31 * s, pic=.42, k=8 * s)        # triceps
    F(at(.06, -14, -18), at(.92, -8, -18), 18 * s, 10 * s, r=30 * s, pic=.5, k=6 * s)
    F(at(.45, 14, 2), at(1.05, 10, 8), 13 * s, 10 * s, r=20 * s, pic=.5, k=8 * s)           # brachial
    if epaule:
        for d, v, r in ((22, 0, 41), (6, 24, 37), (4, -24, 37)):                            # deltoïde, trois faisceaux
            F(at(-.12, d * .5, v), at(.55, d * .5, v * .2), 30 * s, 8 * s, r=r * s, pic=.32, k=8 * s)
    e2, f2, w2 = repere(p - c, f + .001 * e)
    bt = lambda t, dehors=0, dev=0: mix(c, p, t) + (e2 * dehors + f2 * dev) * s
    C.ell(c - f * 16 * s, (15 * s, 14 * s, 17 * s), (e, f, w), k=9 * s)                     # coude
    F(c, p, 25 * s, 17 * s, k=12 * s, plat=f2, s=1.12)
    F(bt(-.12, 15, 10), bt(.85, 8, 4), 14 * s, 9 * s, r=27 * s, pic=.36, k=8 * s)           # long supinateur
    F(bt(-.04, -14, 8), bt(.86, -8, 4), 14 * s, 9 * s, r=27 * s, pic=.34, k=7 * s)          # fléchisseurs
    F(bt(-.02, 6, -14), bt(.88, 4, -8), 13 * s, 9 * s, r=23 * s, pic=.36, k=6 * s)          # extenseurs
    C.ell(p - w2 * 4 * s, (21 * s, 15 * s, 14 * s), (e2, f2, w2), k=9 * s)


def poing(C, axe_c, axe, bras_dir, devant, rh, s=1., pouce=True):
    """Main fermée sur une hampe de rayon rh. axe_c : point de la hampe ; axe : vers l'index ;
    bras_dir : du poignet vers la main ; devant : côté où passent les doigts."""
    w = unit(axe); a = np.asarray(bras_dir, float); a = unit(a - w * (a @ w)); b = np.cross(w, a); b = b * np.sign(b @ np.asarray(devant, float) or 1)
    c = np.asarray(axe_c, float)
    pt = lambda ang, r, h: c + (-a * np.cos(ang) + b * np.sin(ang)) * r + w * h * s
    R = rh + 10 * s
    # Paume et dos de la main
    C.boite(c - a * (rh + 17 * s) + b * 2 * s, (36 * s, 24 * s, 13 * s), (w, b, a), rond=11 * s, k=4 * s)
    C.fuseau(c - a * (rh + 52 * s), c - a * (rh + 18 * s), 19 * s, 24 * s, k=14 * s, plat=b, s=1.15)
    C.fuseau(c - a * (rh + 22 * s) + b * 18 * s + w * 28 * s, c - a * (rh + 22 * s) + b * 18 * s - w * 26 * s, 12 * s, 11 * s, k=9 * s)
    for i, h in enumerate((29, 10, -9, -27)):
        r = (11, 11.4, 11, 9.6)[i] * s
        C.chaine([pt(.35, R + 14 * s, h * .97), pt(1.05, R + 9 * s, h), pt(1.75, R + 5 * s, h), pt(2.7, R + 2 * s, h), pt(3.6, R + 1 * s, h), pt(4.5, R, h)],
                 [r, r * 1.08, r * .96, r * 1.03, r * .92, r * .8], k=1.6 * s, pas=3)
    if pouce:
        C.chaine([c - a * (rh + 36 * s) - b * 14 * s + w * 14 * s, pt(-.75, R + 8 * s, 30), pt(-1.7, R + 4 * s, 34), pt(-2.7, R + 3 * s, 30)], [15 * s, 13 * s, 11.5 * s, 9 * s], k=5 * s, pas=3)


def torse(C, O, haut, avant, s=1., taille=1., abdos=1., k0=1.):
    """O : centre du bassin ; haut : vers la base du cou, à 370 s. Rend T(côté, hauteur, avant)."""
    e, f, w = repere(haut, avant); e = e * np.sign(e[0])
    O = np.asarray(O, float)
    T = lambda a, b, c: O + (e * a + w * b + f * c) * s
    A = (e, f, w); F = C.fuseau
    E = lambda c, r, k, axes=A: C.ell(T(*c), [v * s for v in r], axes, k=k * s)
    E((0, 12, 0), (104, 72, 78), 0)
    F(T(0, 40, 0), T(0, 200, 0), 78 * s * taille, 84 * s, k=30 * s, plat=f, s=1.32)
    E((0, 248, -4), (118, 80, 122), 34)
    for c in (-1, 1):
        F(T(70 * c, 95, -34), T(138 * c, 318, -22), 26 * s, 22 * s, r=47 * s, pic=.62, k=20 * s, plat=f, s=1.2)     # grand dorsal
        F(T(28 * c, 408, -22), T(148 * c, 346, -16), 30 * s, 26 * s, k=22 * s)                                        # trapèze
        F(T(20 * c, 340, -52), T(120 * c, 338, -40), 30 * s, 26 * s, k=20 * s)
        dos = unit(e * c * .8 - w * .6)
        F(T(48 * c, 306, -72), T(140 * c, 318, -34), 14 * s, 14 * s, r=25 * s, pic=.4, k=7 * s)                       # sous-épineux
        F(T(58 * c, 262, -72), T(140 * c, 300, -30), 12 * s, 12 * s, r=22 * s, pic=.4, k=6 * s)                       # grand rond
        F(T(26 * c, 70, -58), T(118 * c, 268, -46), 16 * s, 20 * s, r=42 * s, pic=.62, k=7 * s, plat=f, s=1.5)        # dorsal, nappe
        F(T(26 * c, 10, -54), T(24 * c, 330, -58), 22 * s, 18 * s, r=27 * s, pic=.3, k=12 * s)                        # lombaires
        pl = unit(f + e * c * .30)
        F(T(18 * c, 14, 50), T(26 * c, 214, 58), 26 * s, 30 * s, k=14 * s, plat=f, s=1.5)                             # gaine des abdominaux
        F(T(70 * c, 40, 16), T(80 * c, 170, 20), 22 * s, 14 * s, r=28 * s, pic=.35, k=12 * s)                         # oblique
        for i in range(4):                                                                                            # dentelé
            F(T((112 - i * 8) * c, 246 - i * 27, -4), T((82 - i * 5) * c, 208 - i * 27, 44), 9 * s, 7 * s, r=19 * s, pic=.55, k=7 * s)
        # Grand pectoral : deux faisceaux qui filent vers le bras.
        F(T(34 * c, 262, 70), T(140 * c, 306, 20), 32 * s, 22 * s, r=49 * s, pic=.32, k=4 * s, plat=pl, s=1.65)
        F(T(30 * c, 302, 62), T(142 * c, 332, 16), 26 * s, 20 * s, r=35 * s, pic=.4, k=6 * s, plat=pl, s=1.6)
        F(T(10 * c, 346, 56), T(142 * c, 360, 8), 8 * s, 10 * s, k=6 * s)                                             # clavicule
        F(T(96 * c, 34, 26), T(26 * c, -24, 56), 11 * s, 8 * s, k=9 * s)                                              # pli de l'aine
        for i, (b, l, h) in enumerate(((193, 27, 18), (156, 28, 18.5), (118, 27, 19), (72, 25, 31))):                   # grand droit
            E((28 * c, b, 68 - i * 1.5), (l + 3, 17 * abdos, h + 1), 8)
        F(T(62 * c, 344, -56), T(12 * c, 196, -78), 22 * s, 9 * s, r=30 * s, pic=.4, k=5 * s, plat=f, s=1.5)  # trapèze bas
        E((52 * c, -30, -50), (55, 50, 58), 16)                                                                       # fessier
    F(T(0, 205, 82), T(0, 40, 82), 4.5 * s, 4.5 * s, k=9 * s, mode='-')                                               # ligne blanche
    F(T(0, 330, 90), T(0, 240, 98), 7 * s, 7 * s, k=12 * s, mode='-')                                                  # sternum
    C.ell(T(0, 92, 80), (4.5 * s, 7 * s, 6 * s), A, k=4 * s, mode='-')                                                # nombril
    F(T(0, 350, -98), T(0, 40, -92), 9 * s, 9 * s, k=16 * s, mode='-')                                                # sillon du dos
    return T, A

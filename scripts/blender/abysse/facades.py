"""Façades : arcs, niches, encadrements et tours appareillées, en complément de commun.py.

Repère d'un pan de mur : u vers la droite, z vers le haut, d vers l'intérieur du mur (on regarde depuis d < 0).
C'est le repère de Blender vu de face (x, z, y) ; ranger() pose ensuite le pan où il faut.
"""
from commun import *


def arc_persan(a, naissance, fleche, n=9, m=3):
    """Arc brisé à quatre centres, du pied gauche au pied droit. a : demi-largeur."""
    g = [(-a, naissance * i / m) for i in range(m)]
    for i in range(n + 1):
        t = i / n; s = 1 - t
        g.append((-a * (s ** 3 + 3 * s * s * t + 3 * s * t * t * .56), naissance + fleche * (3 * s * s * t * .6 + 3 * s * t * t * .85 + t ** 3)))
    return g + [(-u, z) for u, z in g[-2::-1]]


def arc_plein(a, naissance, n=8, m=3, k=1.):
    """Plein cintre (k = 1) ou un peu surbaissé."""
    return [(-a, naissance * i / m) for i in range(m)] + [(-a * math.cos(math.pi * i / (2 * n)), naissance + a * k * math.sin(math.pi * i / (2 * n))) for i in range(2 * n + 1)] + [(a, naissance * (m - 1 - i) / m) for i in range(m)]


class Pan:
    """Faces accumulées, toujours tournées vers qui regarde ; ranger() en pose autant de copies qu'on veut."""
    def __init__(s):
        s.f = []

    def quad(s, a, b, c, d, nu=1, nv=1):
        a, b, c, d = map(Vector, (a, b, c, d))
        P = [[a.lerp(b, i / nu).lerp(d.lerp(c, i / nu), j / nv) for i in range(nu + 1)] for j in range(nv + 1)]
        s.grille(P)

    def grille(s, P):
        for A, B in zip(P, P[1:]):
            for i in range(len(A) - 1):
                s.f.append((A[i], A[i + 1], B[i + 1], B[i]))

    def mur(s, u0, u1, z0, z1, d=0., pas=1.):
        s.quad((u0, d, z0), (u1, d, z0), (u1, d, z1), (u0, d, z1), max(1, round((u1 - u0) / pas)), max(1, round((z1 - z0) / pas)))

    def pave(s, u0, u1, d0, d1, z0, z1, pas=2., dos=False):
        """Saillie : devant, côtés, dessus, dessous."""
        nu, nd, nz = (max(1, round(x / pas)) for x in (u1 - u0, d1 - d0, z1 - z0))
        s.quad((u0, d0, z0), (u1, d0, z0), (u1, d0, z1), (u0, d0, z1), nu, nz)
        s.quad((u0, d1, z0), (u0, d0, z0), (u0, d0, z1), (u0, d1, z1), nd, nz)
        s.quad((u1, d0, z0), (u1, d1, z0), (u1, d1, z1), (u1, d0, z1), nd, nz)
        s.quad((u0, d0, z1), (u1, d0, z1), (u1, d1, z1), (u0, d1, z1), nu, nd)
        s.quad((u0, d1, z0), (u1, d1, z0), (u1, d0, z0), (u0, d0, z0), nu, nd)
        if dos:
            s.quad((u1, d1, z0), (u0, d1, z0), (u0, d1, z1), (u1, d1, z1), nu, nz)

    def cadre(s, u0, u1, z0, z1, l, saillie, d=0., bas=True, pas=3.):
        """Encadrement saillant : la face et les deux chants, sans les bouts cachés."""
        e = d - saillie
        n = max(1, round((z1 - z0) / pas)); m = max(1, round((u1 - u0) / pas))
        for a, b in ((u0, u0 + l), (u1 - l, u1)):
            s.quad((a, e, z0), (b, e, z0), (b, e, z1), (a, e, z1), 1, n)
            s.quad((a, d, z0), (a, e, z0), (a, e, z1), (a, d, z1), 1, n); s.quad((b, e, z0), (b, d, z0), (b, d, z1), (b, e, z1), 1, n)
        for a, b in ((z1 - l, z1),) + (((z0, z0 + l),) if bas else ()):
            s.quad((u0 + l, e, a), (u1 - l, e, a), (u1 - l, e, b), (u0 + l, e, b), m)
            s.quad((u0 + l, e, b), (u1 - l, e, b), (u1 - l, d, b), (u0 + l, d, b), m); s.quad((u0 + l, d, a), (u1 - l, d, a), (u1 - l, e, a), (u0 + l, e, a), m)

    def autour(s, arc, u0, u1, z0, z1, uc=0., zc=0., d=0., k=1, dos=False):
        """Le mur autour d'un arc. (uc, zc) : pied de l'axe de l'arc."""
        A = [(u + uc, z + zc) for u, z in arc]; n = len(A); mi = n // 2
        zs = max(z for (u, z) in A if abs(abs(u - uc) - abs(A[0][0] - uc)) < 1e-4)
        B = []
        for i, (u, z) in enumerate(A):
            if z <= zs + 1e-6:
                B.append((u0 if i < mi else u1, z)); continue
            if i == mi:
                B.append((uc, z1)); continue
            bu = (u0 if i < mi else u1) - uc; t = min(bu / (u - uc) if abs(u - uc) > 1e-6 else 1e9, (z1 - zs) / (z - zs))
            B.append((uc + (u - uc) * t, zs + (z - zs) * t))
        for cote, x in ((range(mi), u0), (range(n - 1, mi, -1), u1)):
            j = min(cote, key=lambda i: math.hypot(B[i][0] - x, B[i][1] - z1)); B[j] = (x, z1)
        g = [[(b[0] + (a[0] - b[0]) * t / k, d, b[1] + (a[1] - b[1]) * t / k) for t in range(k + 1)] for a, b in zip(A, B)]
        for p, q in zip(g, g[1:]):
            for t in range(k):
                f = (p[t], p[t + 1], q[t + 1], q[t])
                s.f.append(f[::-1] if dos else f)
        if zc > z0 + 1e-6:
            f = ((u0, d, z0), (u1, d, z0), (u1, d, zc), (u0, d, zc)); s.quad(*(f if not dos else (f[1], f[0], f[3], f[2])), max(1, round(u1 - u0)))

    def niche(s, arc, prof, uc=0., zc=0., d=0., pas=1, sx=lambda t: 1., sz=lambda t: 1., fond=True, sol=True, m=2):
        """Creuse l'arc : intrados en `pas` tranches, resserrées par sx et sz, puis le fond."""
        R = [[(uc + u * sx(t), d + prof * t, zc + z * sz(t)) for u, z in arc] for t in [i / pas for i in range(pas + 1)]]
        for a, b in zip(R, R[1:]):
            for j in range(len(arc) - 1):
                s.f.append((a[j], b[j], b[j + 1], a[j + 1]))
            if sol:
                s.quad(a[0], a[-1], b[-1], b[0], m)
        if fond:
            b = R[-1]; n = len(b)
            for j in range(n // 2):
                if j == n // 2 - 1:
                    s.f.append((b[j], b[n - 1 - j], b[j + 1]))
                else:
                    s.quad(b[j], b[n - 1 - j], b[n - 2 - j], b[j + 1], m)
        return R[-1]

    def archivolte(s, arc, l, saillie, uc=0., zc=0., d=0., chant=False):
        """Moulure qui suit l'arc."""
        n = len(arc); E = []
        for j, (u, z) in enumerate(arc):
            a, b = arc[max(0, j - 1)], arc[min(n - 1, j + 1)]
            t = Vector((b[0] - a[0], b[1] - a[1])).normalized(); k = 1.35 if j == n // 2 else 1
            E.append((u - t.y * l * k, z + t.x * l * k) if j != n // 2 else (0., z + l * k))
        I = [(uc + u, d - saillie, zc + z) for u, z in arc]; I2 = [(uc + u, d, zc + z) for u, z in arc]
        O = [(uc + u, d - saillie, zc + z) for u, z in E]; O2 = [(uc + u, d, zc + z) for u, z in E]
        for j in range(n - 1):
            s.f.append((O[j], I[j], I[j + 1], O[j + 1])); s.f.append((I[j], I2[j], I2[j + 1], I[j + 1]))
            if chant:
                s.f.append((O2[j], O[j], O[j + 1], O2[j + 1]))

    def ranger(s, nom, poses=(Matrix(),), mat='marbre', teinte=(.6, .57, .5), soude=1e-4):
        bm = bmesh.new()
        for M in poses:
            for f in s.f:
                v = [bm.verts.new(M @ Vector(p)) for p in f]
                try:
                    bm.faces.new(v)
                except ValueError:
                    pass
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=soude)
        bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges)
        return objet(nom, bm, mat, teinte)


def pose(x=0, y=0, z=0, rz=0., s=1.):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(s, 4)


def tour_uv(o, autour, haut, oz=0.):
    """Pierres d'un solide de révolution : `autour` blocs par tour, assises de `haut` mètres (repère de l'objet)."""
    me = o.data; uv = (me.uv_layers.active or me.uv_layers.new(name='UVMap')).data
    for f in me.polygons:
        P = [me.vertices[me.loops[l].vertex_index].co for l in f.loop_indices]
        A = [math.atan2(p.y, p.x) / math.tau for p in P]; m = max(A)
        A = [a + 1 if m - a > .5 else a for a in A]
        bons = [a for a, p in zip(A, P) if math.hypot(p.x, p.y) > 1e-3]; moy = sum(bons) / max(1, len(bons))
        for l, a, p in zip(f.loop_indices, A, P):
            uv[l].uv = ((a if math.hypot(p.x, p.y) > 1e-3 else moy) * autour, p.z / haut + oz)
    return o


def user(objs, force=.03, echelle=1.6, graine=0.):
    """Usure sans fissure : le déplacement ne dépend que du lieu, deux pièces jointives restent jointives."""
    bpy.context.view_layer.update()
    for o in objs:
        M = o.matrix_world; I = M.inverted()
        for v in o.data.vertices:
            p = M @ v.co; q = p / echelle + Vector((graine, 3.1, 7.7))
            v.co = I @ (p + noise.noise_vector(q) * force + noise.noise_vector(q * 3.1) * force * .45)
    return objs


def alleger_uv(objs, pas=64):
    """Coordonnées de pierre arrondies au 1/64 : invisible, et le fichier se compresse bien mieux."""
    for o in objs:
        if o.data.uv_layers:
            d = o.data.uv_layers.active.data; a = np.empty(len(d) * 2, np.float32); d.foreach_get('uv', a); d.foreach_set('uv', np.round(a * pas) / pas)


import commun
PAS_AO = 40


def _occlusion_ronde(objs, rayons=40, portee=9., sol=True, cibles=None):
    """Occlusion mesurée un peu à l'intérieur des faces : un sommet posé sous une moulure assombrissait tout son mur.
    Arrondie au 1/40 : la différence ne se voit pas, le fichier y gagne un dixième."""
    V, F, base = [], [], 0
    for o in objs:
        M = np.array(o.matrix_world); v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', v)
        V.append(v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]); F += [[i + base for i in p.vertices] for p in o.data.polygons]; base += len(V[-1])
    P = np.concatenate(V + ([np.array([[-200, -200, 0], [200, -200, 0], [200, 200, 0], [-200, 200, 0]])] if sol else []))
    if sol:
        F.append([base, base + 1, base + 2, base + 3])
    arbre = BVHTree.FromPolygons(P.tolist(), F); g = (1 + 5 ** .5) / 2; D = []
    for i in range(rayons):
        r = ((i + .5) / rayons) ** .5; t = math.tau * i / g; D.append(Vector((r * math.cos(t), r * math.sin(t), (1 - r * r) ** .5)))
    for o, W in zip(objs, V):
        if cibles is not None and o not in cibles:
            continue
        me = o.data; N = o.matrix_world.to_3x3().inverted().transposed(); n_ = len(me.vertices); C = np.zeros((n_, 3)); k = np.zeros(n_)
        for p in me.polygons:
            c = W[list(p.vertices)].mean(0)
            for i in p.vertices:
                C[i] += c; k[i] += 1
        E = C / np.maximum(k, 1)[:, None] - W; l = np.linalg.norm(E, axis=1); E *= np.minimum(.4, .45 / np.maximum(l, 1e-6))[:, None]
        a = me.color_attributes['Col']; c = np.empty(n_ * 4, np.float32); a.data.foreach_get('color', c); c = c.reshape(-1, 4)
        for i, v in enumerate(me.vertices):
            n = (N @ v.normal).normalized(); p = Vector(W[i] + E[i]) + n * .03; q = Vector((0, 0, 1)).rotation_difference(n); s = 0.
            for d in D:
                h = arbre.ray_cast(p, q @ d, portee); s += 1 if h[0] is None else (h[3] / portee) ** 1.2 * .8
            c[i, 3] = round(min(1., .08 + .97 * s / rayons) * PAS_AO) / PAS_AO
        a.data.foreach_set('color', c.ravel())


commun._occlusion = _occlusion_ronde


def lisser(P, n):
    """Points d'un profil repris en courbe de Catmull-Rom."""
    P = [Vector(p) for p in P]; Q = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; r = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for k in range(n):
            t = k / n; r.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return r + [tuple(P[-1])]

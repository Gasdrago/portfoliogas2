"""Paysages bâtis (Machu Picchu, Grande Muraille) : montagne tirée d'un champ de hauteur, murs percés, rochers."""
import commun
from commun import *
from mathutils.geometry import delaunay_2d_cdt
from scipy import ndimage as nd
from skimage import measure


def adouci(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


class Grille:
    def __init__(s, x0, x1, y0, y1, z0, z1, g=.4):
        s.g, s.o = g, (x0, y0, z0); s.axes = [np.arange(a, b, g) for a, b in ((x0, x1), (y0, y1), (z0, z1))]
        s.XX, s.YY = np.meshgrid(*s.axes[:2], indexing='ij')

    def bruit(s, graine, pas, octaves=3):
        """Nappe de bruit régulière (2D, ou 3D si `pas` a trois valeurs), autour de 0."""
        r = np.random.default_rng(graine); axes = s.axes[:len(pas)]; t_ = 0; a = 1
        for _ in range(octaves):
            t = r.uniform(-1, 1, [int(np.ptp(q) / p) + 6 for q, p in zip(axes, pas)])
            c = np.meshgrid(*[(q - q[0]) / p + 1.5 for q, p in zip(axes, pas)], indexing='ij')
            t_ = t_ + a * nd.map_coordinates(t, c, order=2, mode='nearest'); a *= .5; pas = [p / 2.03 for p in pas]
        return t_

    def lire(s, champ, x, y):
        r = nd.map_coordinates(champ, [np.atleast_1d(x - s.o[0]) / s.g, np.atleast_1d(y - s.o[1]) / s.g], order=1, mode='nearest')
        return r if np.ndim(x) else r[0]

    def montagne(s, T, rude, triangles, dx=1.):
        """Hauteur T tordue par un bruit dans l'espace là où `rude` vaut 1 : parois cannelées, surplombs."""
        veine = lambda g: (.36 - np.abs(s.bruit(g, (3., 3., 14), octaves=2))) * 2.  # arêtes vives, creux larges
        w = [veine(11 + i) + s.bruit(13 + i, (8, 8, 1.6), octaves=2) * .4 + s.bruit(16 + i, (1.5, 1.5, 3), octaves=2) * .25 for i in (0, 1)]
        R = nd.gaussian_filter(rude, 1.)[..., None]; dx = np.asarray(dx)[..., None] if np.ndim(dx) else dx
        c = [(s.XX[..., None] + w[0] * R * dx - s.o[0]) / s.g, (s.YY[..., None] + w[1] * R - s.o[1]) / s.g]
        V = s.axes[2][None, None, :] - nd.map_coordinates(T, c, order=1, mode='nearest') + s.bruit(15, (3.2, 3.2, 3.2)) * (.05 + .22 * R)
        lab, _ = nd.label(V < 0); V[(V < 0) & (lab != np.bincount(lab[lab > 0]).argmax())] = .2  # pas d'îlot détaché
        v, f, _, _ = measure.marching_cubes(V.astype(np.float32), 0, spacing=(s.g,) * 3)
        bm = bmesh.new(); q = [bm.verts.new(p) for p in (v + s.o).tolist()]
        for t in f.tolist():
            try: bm.faces.new((q[t[0]], q[t[1]], q[t[2]]))
            except ValueError: pass
        bm.normal_update()
        if sum(x.normal.z for x in bm.faces) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        o = objet('relief', bm, 'roche')
        return alleger(o, triangles / len(o.data.polygons))


def peindre(o, c):
    """Teinte par sommet."""
    k = np.ones((len(o.data.vertices), 4), np.float32); k[:, :3] = c
    o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', k.ravel())
    return o


_occ = commun._occlusion


def _occlusion(*a, **k):
    # Occlusion au trente-deuxième : invisible, et le fichier y gagne.
    _occ(*a, **k)
    for o in a[0]:
        c = o.data.color_attributes['Col'].data; t = np.empty(len(c) * 4, np.float32); c.foreach_get('color', t)
        t[3::4] = np.round(t[3::4] * 32) / 32; c.foreach_set('color', t)


commun._occlusion = _occlusion


def lits(o, l=.44, h=.28, g=0., onde=.42):
    """uv en unités de pierre, communes aux faces voisines. Assises incas : les lits ondulent."""
    me = o.data; uv = me.uv_layers.new(name='UVMap').data
    for f in me.polygons:
        n = f.normal; q = 0 if abs(n.y) > .5 else 1 if abs(n.z) > .7 else 2
        for i in f.loop_indices:
            p = me.vertices[me.loops[i].vertex_index].co; a, b = ((p.x, p.z), (p.x, p.y), (p.y, p.z))[q]
            t = p * .8 + Vector((g * 3.7, g, 0))
            uv[i].uv = (a / l + g * .37 + noise.noise(t) * onde, b / h + noise.noise(t + Vector((5, 9, 2))) * onde * .64)
    return o


def lisiere(poly, pas):
    """Contour redécoupé en pas réguliers, coins gardés."""
    r = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        n = max(1, round(math.dist(a, b) / pas)); r += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
    return r


def _dans(p, poly):
    c = False
    for a, b in zip(poly, poly[1:] + poly[:1]):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]: c = not c
    return c


def pan(nom, contour, trous=(), niches=(), ep=.3, fruit=.05, pas=.66, courbe=0., pierre=(.44, .28), mat='appareil', teinte=(.7, .65, .55), onde=.42):
    """Mur debout dans le plan xz, extérieur vers -y. Trous de part en part, niches creusées côté intérieur."""
    bm = bmesh.new(); ext = lisiere(contour, pas); tr = [lisiere(t, pas) for t in trous]; ni = [lisiere(t, pas * 2) for t in niches]
    x0, x1 = min(p[0] for p in ext), max(p[0] for p in ext); z1 = max(p[1] for p in ext)

    lieu = lambda x, z, y: (x, y, z)

    def face(y, vides, sens):
        pts, ar = [], []
        for b in [ext] + vides:
            k = len(pts); pts += b; ar += [(k + i, k + (i + 1) % len(b)) for i in range(len(b))]
        bord = [Vector(p) for p in pts]
        x = x0 + pas * .5
        while x < x1:
            z = pas * .5
            while z < z1:
                p = (x + pas * .16 * math.sin(z * 9), z)
                if _dans(p, ext) and not any(_dans(p, t) for t in vides) and min((q - Vector(p)).length for q in bord) > pas * .5: pts.append(p)
                z += pas
            x += pas
        V, _, T, *_ = delaunay_2d_cdt([Vector(p) for p in pts], ar, [], 0, 1e-5)
        w = [bm.verts.new(lieu(p.x, p.y, y)) for p in V]
        for t in T:
            g = sum((V[i] for i in t), Vector((0, 0))) / 3
            if _dans(g, ext) and not any(_dans(g, b) for b in vides):
                s = (V[t[1]] - V[t[0]]).cross(V[t[2]] - V[t[0]])
                if abs(s) > 1e-6: bm.faces.new([w[i] for i in (t if (s > 0) == (sens > 0) else t[::-1])])

    def tranche(b, ya, yb, dehors):
        a = [bm.verts.new(lieu(x, z, ya)) for x, z in b]; c = [bm.verts.new(lieu(x, z, yb)) for x, z in b]
        aire = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(b, b[1:] + b[:1])); s = (aire > 0) == dehors
        for i in range(len(b)):
            j = (i + 1) % len(b); g = (a[i], a[j], c[j], c[i]); bm.faces.new(g if s else g[::-1])

    e = ep / 2; face(-e, tr, 1); face(e, tr + ni, -1); tranche(ext, -e, e, True)
    for t in tr: tranche(t, -e, e, False)
    for t in ni:
        tranche(t, e - .13, e, False); k = [bm.verts.new(lieu(x, z, e - .13)) for x, z in t]
        aire = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(t, t[1:] + t[:1])); bm.faces.new(k[::-1] if aire > 0 else k)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.004)
    o = lits(objet(nom, bm, mat, teinte), *pierre, g=len(bpy.data.objects), onde=onde)
    for v in o.data.vertices:
        x, y, z = v.co; y *= 1 - fruit * 2 * max(z, 0) / z1
        if courbe:
            a = x / courbe; x, y = (courbe - y) * math.sin(a), courbe - (courbe - y) * math.cos(a)
        v.co = (x, y, z)
    return o


trapeze = lambda x, z, bas, haut, h: [(x - bas / 2, z), (x + bas / 2, z), (x + haut / 2, z + h), (x - haut / 2, z + h)]
def caillou(nom, x, y, z, s, g, mat='roche', teinte=(.46, .45, .41), sub=2):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.5); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=sub, use_grid_fill=True)
    for v in bm.verts: v.co = v.co.lerp(v.co.normalized(), .55)
    o = objet(nom, bm, mat, teinte); r = random.Random(g)
    poser(o, x, y, z, r.uniform(0, 6), r.uniform(-.3, .3), r.uniform(-.3, .3), s); bpy.context.view_layer.update()
    k = max(s) if hasattr(s, '__len__') else s
    return eroder(o, .3, 1.1 * k, .1, g)


def alleger_uv(pas=16):
    """uv au seizième de pierre : même dessin, fichier plus léger."""
    for o in bpy.data.objects:
        for l in o.data.uv_layers:
            a = np.empty(len(l.data) * 2, np.float32); l.data.foreach_get('uv', a); l.data.foreach_set('uv', np.round(a * pas) / pas)

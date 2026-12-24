"""Stonehenge, d'après l'affiche 13 : le cercle vu du chemin, trilithes debout et pierres couchées."""
from commun import *

OEIL = Vector((0, -52, 2.6)); CHAMP = 58; F = 1920 / math.tan(math.radians(CHAMP / 2))
HAUT = math.atan2(11.4 - 2.6 + 0, 52)  # le regard monte : l'horizon est bas sur l'affiche


def sol(px, d):
    """Abscisse au sol d'une colonne de l'affiche, à la distance d."""
    return (px - 1920) / F * d


def haut(py, d):
    a = math.atan((1080 - py) / F) + HAUT
    return OEIL.z + d * math.tan(a)


def pierre(nom, px0, px1, py, d, ep=1.5, bascule=0., galbe=.12, cote=.42, tete=0., teinte=(.36, .36, .31)):
    x0, x1, h = sol(px0, d), sol(px1, d), haut(py, d)
    l = x1 - x0
    o = boite(nom, l, ep, h + 1.2, .22, 2, mat='pierre', teinte=teinte)
    mailler(o, cote)
    # Fruit, ventre et tête penchée : aucune de ces pierres n'est un pavé.
    s = hash(nom) % 97
    for v in o.data.vertices:
        t = v.co.z / (h + 1.2)
        k = 1 + galbe * math.sin(t * 2.6 + s) - .16 * t ** 2
        v.co.x *= k; v.co.y *= 1 + galbe * math.cos(t * 3.1 + s * 2) - .12 * t
        v.co.z += v.co.x * tete * t
    poser(o, (x0 + x1) / 2, OEIL.y + d, -1.2, ry=bascule, rz=(s % 7 - 3) * .03)
    bpy.context.view_layer.update()
    return eroder(o, .2, 1.5, .28, s % 13)


def linteau(nom, px0, px1, py0, py1, d, ep=1.7, pente=0., teinte=(.34, .34, .3)):
    x0, x1, z1, z0 = sol(px0, d), sol(px1, d), haut(py0, d), haut(py1, d)
    o = boite(nom, x1 - x0, ep, z1 - z0, .24, 2, mat='pierre', teinte=teinte)
    mailler(o, .42); poser(o, (x0 + x1) / 2, OEIL.y + d, z0 - .12, ry=pente)
    bpy.context.view_layer.update()
    return eroder(o, .17, 1.3, .3, hash(nom) % 11)


def bloc(nom, px0, px1, py, d, ep=2., teinte=(.42, .41, .35)):
    x0, x1, h = sol(px0, d), sol(px1, d), haut(py, d)
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
    o = objet(nom, bm, 'pierre', teinte)
    poser(o, (x0 + x1) / 2, OEIL.y + d, h * .1, s=((x1 - x0) / 2, ep / 2, max(h, .4)))
    bpy.context.view_layer.update()
    return eroder(o, .22, 1.1, 0, hash(nom) % 9)


os.environ.setdefault('PYTHONHASHSEED', '0')
vider()
X = lambda v: v * 2  # relevé fait sur l'affiche réduite de moitié ; y : +1060 de décalage
Y = lambda v: v * 2 + 1060
A = lambda n, a, b, h, d, **k: pierre(n, X(a), X(b), Y(h), d, **k)
T = lambda n, a, b, h, g, d, **k: linteau(n, X(a), X(b), Y(h), Y(g), d, **k)
C = lambda n, a, b, h, d, **k: bloc(n, X(a), X(b), Y(h), d, **k)
# De gauche à droite, puis du fond vers l'avant.
A('s1', 170, 254, 224, 49, tete=.16); A('s2', 397, 472, 252, 47, galbe=.18); A('s3', 474, 500, 340, 52)
A('p1', 531, 574, 86, 58, ep=1.6, galbe=.05); A('p2', 560, 652, 166, 50, ep=1.9, bascule=.04); A('p3', 610, 716, 136, 54, ep=2.1)
A('p4', 733, 838, 126, 53, ep=2.1); T('l1', 590, 836, 68, 134, 53.5, ep=2.3, pente=-.01)
A('p5', 836, 882, 172, 60); T('l2', 700, 868, 122, 172, 60.5, ep=1.8)
A('q1', 905, 978, 250, 60, ep=1.3); A('q2', 886, 922, 288, 55, ep=1.1); A('q3', 975, 1002, 276, 57, ep=1.)
A('r1', 1010, 1126, 136, 55, ep=2.2); A('r1b', 1180, 1262, 150, 58, ep=2.); T('l3', 1018, 1270, 84, 136, 56, ep=2.3)
A('r2', 1080, 1206, 166, 49.5, ep=2.); A('r3', 1250, 1374, 164, 49.5, ep=2., tete=-.08); T('l4', 1136, 1326, 127, 168, 50, ep=2.)
A('r4', 1218, 1246, 316, 54, ep=.9)
A('t1', 1388, 1424, 232, 58, ep=1.2); A('t2', 1422, 1534, 170, 50, ep=2.); A('t3', 1532, 1618, 176, 51, ep=2.); T('l5', 1462, 1594, 132, 174, 50.5, ep=1.9)
A('t4', 1616, 1698, 184, 52, ep=2.1); A('t5', 1684, 1744, 190, 55, ep=1.9); T('l6', 1650, 1732, 162, 206, 54, ep=1.8); T('l7', 1606, 1660, 178, 200, 57, ep=1.6)
C('b1', 135, 300, 386, 45, ep=2.4); C('b2', 280, 400, 372, 47.5); C('b3', 686, 800, 366, 45, ep=2.6); C('b4', 780, 812, 344, 49); C('b5', 918, 1012, 372, 45, ep=2.2); C('b6', 844, 888, 346, 54); C('b7', 1400, 1440, 374, 53)
# Le cercle continue derrière : on peut en faire le tour.
for i in range(13):
    a = math.radians(18 + i * 12); r = 21 + (i % 3) * .5
    if i in (3, 8, 11):
        continue
    x, y = r * math.cos(a), 6 + r * math.sin(a) * .95
    h = 6.2 + (i * 37 % 5) * .45
    o = boite(f'f{i}', 2.6, 1.5, h + 1.2, .22, 2, mat='pierre', teinte=(.33, .34, .3)); mailler(o, .55)
    poser(o, x, y, -1.2, rz=a + math.pi / 2, ry=(i % 4 - 1.5) * .03); bpy.context.view_layer.update(); eroder(o, .2, 1.5, .25, i)
    if i in (0, 4, 5, 9):
        b = math.radians(24 + i * 12); q = boite(f'g{i}', 5., 1.6, 1.25, .22, 2, mat='pierre', teinte=(.32, .33, .29)); mailler(q, .55)
        poser(q, r * math.cos(b), 6 + r * math.sin(b) * .95, 6.4, rz=b + math.pi / 2, ry=.03); bpy.context.view_layer.update(); eroder(q, .17, 1.3, .25, i + 20)
finir('stonehenge')

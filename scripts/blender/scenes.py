"""Images de l'interface : chaque équipement et chaque culture en situation.

python scenes.py <dossier> [noms…]
"""
import os
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from base import *
from plantes import *
from machines import *

dossier = sys.argv[1]
os.makedirs(dossier, exist_ok=True)
rnd = random.Random(2)


def rangs(src, xs, y0, y1, pas, jeu=0.02, tourne=True, e=(0.92, 1.12)):
    copies(src, [(x + rnd.uniform(-jeu, jeu), y0 + j * pas + rnd.uniform(-jeu, jeu), 0, rnd.random() * TAU if tourne else rnd.uniform(-0.1, 0.1), rnd.uniform(*e)) for x in xs for j in range(int((y1 - y0) / pas))])


def salades(xs, y0=-4, y1=22):
    rangs([salade(i) for i in range(6)], xs, y0, y1, 0.37)


def terre(pas=0.41, taille=14):
    sol(taille, pas, 0.05, div=420)
    fond_plat(300, "#6d7f3f", -0.12, 60)


def pre(n=2600, l=7, y0=-6, y1=16, vide=0):
    fond_plat(300, "#55752c", 0, 60)
    src = [herbe(i, 110, 0.2, 0.15, fleurs=2 if i in (3, 5) else 0) for i in range(7)]
    pl = [(rnd.uniform(-l, l), y0 + (y1 - y0) * rnd.random() ** 1.2, 0, rnd.random() * TAU, rnd.uniform(0.7, 1.35)) for _ in range(n)]
    copies(src, [p for p in pl if math.hypot(p[0], p[1]) > vide])


def champ_ble(l=5, y0=0, y1=14, n=3600, vide_x=None):
    fond_plat(300, "#b98f3f", 0, 60)
    src = [ble(i, 40, 0.13, 0.72) for i in range(6)]
    pl = []
    while len(pl) < n:
        x, y = rnd.uniform(-l, l), y0 + (y1 - y0) * rnd.random()
        if vide_x and any(a < x < b for a, b in vide_x):
            continue
        pl.append((x, y, 0, rnd.uniform(-0.5, 0.5), rnd.uniform(0.9, 1.12)))
    copies(src, pl)


def vignes(xs, y0=-4, y1=22):
    src = [vigne(i, 1.05, 260, 0.2) for i in range(5)]
    rangs(src, xs, y0, y1, 1.0, 0.02, False, (0.97, 1.06))


def s_tracteur():
    # Dans le blé, entre les deux passages de roues que la caméra suit.
    champ_ble(5.5, -2.6, 15, 3600, [(-1.35, -0.5), (0.5, 1.35)])
    poser(tracteur(), (0, 1.4, 0), (0, 0, 180))
    haie(26, 70, 3, ech=0.9)
    return ((-2.9, -4.6, 1.75), (0.0, 0.7, 1.28), 47)


def s_desherbeur():
    terre(0.45)
    salades([k * 0.45 for k in range(-9, 10)], -4, 16)
    poser(desherbeur(), (0, 0, 0), (0, 0, 180))
    haie(26, 70, 5, ech=0.9)
    return ((-1.75, -3.3, 1.75), (0, -0.05, 0.80), 50)


def s_enjambeur():
    pre(900, 5, -5, 12)
    vignes([-3.6, -1.8, 0, 1.8, 3.6], -1.5, 16)
    poser(enjambeur(), (0, -2.1, 0), (0, 0, 180))
    haie(30, 80, 5)
    return ((-2.0, -6.6, 1.65), (0.02, -2.0, 1.16), 50)


def troupeau(places):
    """Bêtes au pré, de profil ou de dos, tête dans l'herbe."""
    for i, (x, y, a) in enumerate(places):
        poser(vache((1, 4, 9, 13, 6)[i % 5]), (x, y, 0), (0, 0, a))


def s_traite():
    pre(2200, 6, -5, 14, 1.45)
    poser(traite(), (0.2, 0, 0), (0, 0, 24))
    troupeau([(3.6, 7.5, 80), (-3.2, 9.5, 285)])
    haie(28, 80, 5)
    return ((-2.6, -3.7, 1.75), (0.12, 0.05, 0.84), 46)


def s_collier():
    """Le collier seul, posé sur un piquet de clôture ; le troupeau au loin."""
    pre(1900, 6, -2, 15)
    bois = mat("bois", "#8a7355", 0.85, bosse=0.9, echelle=22)
    for x in (-2.6, 0, 2.6):
        cylindre("piquet", 0.075, 1.32, (x, 0.02, 0.62), bois, None, bis=0.018, r2=0.066)
    fil = mat("fil", "#9aa3a3", 0.4, 0.9)
    for z in (0.62, 0.98):
        tube("cloture", [(-6, 0.10, z), (-2.6, 0.10, z), (0, 0.10, z), (2.6, 0.10, z), (6, 0.10, z)], 0.006, fil, None, False)
    c = vide("collier")
    anneau_collier(c, 0.215, 0.066)
    poser(c, (0, -0.055, 1.075), (-9, 0, -14))
    c.scale = (0.92, 1, 1.12)
    troupeau([(-1.9, 6.6, 75), (1.7, 8.2, 268), (4.4, 11.5, 95)])
    haie(28, 80, 5)
    return ((-0.55, -1.50, 1.42), (0.02, 0, 1.12), 50)


def s_capteur():
    terre(0.45, 9)
    salades([k * 0.45 + 0.22 for k in range(-6, 6)], -2, 9)
    poser(capteur(), (0, 0, 0), (0, 0, 28))
    haie(26, 70, 5, ech=0.9)
    return ((-0.45, -1.75, 0.80), (0, 0, 0.50), 48)


def s_station():
    terre(0.45, 12)
    salades([k * 0.45 + 0.22 for k in range(-8, 8)], -3, 14)
    poser(station(), (0, 0, 0), (0, 0, 24))
    haie(26, 70, 5, ech=0.9)
    return ((-1.1, -4.1, 1.35), (0, 0, 1.12), 52)


def s_irrigation():
    terre(0.45)
    salades([k * 0.45 for k in range(-11, 12)], -4, 16)
    g = vide("ens")
    irrigation(6.75).parent = g
    e = eau(6.75, 2600)
    e.parent = g
    poser(g, (0.3, 1.2, 0), (0, 0, 14))
    haie(26, 70, 5, ech=0.9)
    return ((-1.7, -4.4, 1.5), (0.1, 0.9, 1.0), 38)


def c_salade():
    terre(0.45, 9)
    salades([k * 0.45 for k in range(-7, 8)], -2, 12)
    haie(24, 60, 5, ech=0.8)
    return ((0.12, -1.7, 0.62), (0, 0.1, 0.18), 44)


def c_ble():
    champ_ble(4, 0, 12, 2600)
    haie(24, 60, 5, ech=0.8)
    return ((0, -1.45, 0.98), (0, 0.6, 0.66), 44)


def c_herbe():
    pre(2300, 6, -3, 15)
    troupeau([(-0.35, 2.6, 78), (1.7, 6.0, 262), (-2.2, 7.6, 100), (0.6, 10.5, 285)])
    haie(28, 80, 5)
    return ((0.1, -3.2, 1.45), (0.1, 2.0, 0.95), 38)


def c_vigne():
    pre(1100, 4, -3, 14)
    vignes([-1.35, 1.35, -4, 4], -1.4, 16)
    haie(28, 80, 5)
    return ((0.05, -3.3, 1.15), (0.0, 0.8, 0.92), 40)


def c_accueil():
    terre(0.45, 12)
    salades([k * 0.45 for k in range(-10, 11)], -2, 20)
    haie(34, 90, 5)
    return ((0.225, -2.2, 0.95), (0.225, 1.2, 0.62), 30)


# Ce que voit la caméra : l'image, et la projection exacte de ce qu'elle suit.
def o_tracteur():
    champ_ble(6, 0, 17, 5200, [(-1.18, -0.66), (0.66, 1.18)])
    haie(30, 80, 5)
    traces = [[(x, y, 0.02) for y in (1.4, 3, 6, 10, 16)] for x in (-0.92, 0.92)]
    return ((0, -1.2, 2.5), (0, 4.6, 0.3), 30, traces, [])


def o_desherbeur():
    terre(0.45, 9)
    pts = [(k * 0.45, -0.6 + j * 0.42) for k in range(-6, 7) for j in range(12)]
    copies([salade(i) for i in range(6)], [(x + rnd.uniform(-0.03, 0.03), y + rnd.uniform(-0.03, 0.03), 0, rnd.random() * TAU, rnd.uniform(0.85, 1.05)) for x, y in pts])
    ad = [(-0.21, 0.42), (0.24, 0.98), (0.22, 0.12), (-0.24, 1.55), (0.68, 0.7), (-0.66, 0.2), (0.21, 1.9)]
    copies([herbe(i, 60, 0.06, 0.09) for i in range(3)], [(x, y, 0, rnd.random() * TAU, 1) for x, y in ad])
    return ((0, -0.75, 1.35), (0, 0.62, 0.05), 30, [], [(x, y, 0.05, 0.19, "plant") for x, y in pts] + [(x, y, 0.04, 0.09, "adventice") for x, y in ad])


def o_enjambeur():
    pre(1300, 4, -2, 14)
    vignes([-1.8, 0, 1.8, 3.6, -3.6], -1.0, 15)
    haie(30, 80, 5)
    traces = [[(x, y, 0.05) for y in (0.3, 2, 5, 9, 14)] for x in (-0.62, 0.62)]
    return ((0, -1.9, 2.55), (0, 2.6, 0.75), 30, traces, [])


def projeter(cam, chemin, traces, points):
    import json

    from bpy_extras.object_utils import world_to_camera_view as vers

    s = bpy.context.scene
    bpy.context.view_layer.update()
    p = lambda q: (lambda v: (round(v.x * 100, 2), round((1 - v.y) * 100, 2)))(vers(s, cam, Vector(q)))
    out = {"traces": [[p(q) for q in t] for t in traces], "points": []}
    for x, y, z, r, genre in points:
        a, b = p((x, y, z)), p((x + r, y, z))
        if 4 < a[0] < 96 and 6 < a[1] < 94:
            out["points"].append({"x": a[0], "y": a[1], "r": round(abs(b[0] - a[0]), 2), "genre": genre})
    json.dump(out, open(chemin, "w"), separators=(",", ":"))


# Sols vus du ciel, sous les cultures du champ interactif
def f_terre():
    sol(9, 0.41, 0.0, div=520, sillons=False, relief=0.03)
    return None


def f_pre():
    pre(2800, 4.2, -2.8, 2.8)
    return None


PAYSAGE = (960, 720)
PORTRAIT = (560, 640)
LISTE = {
    **{n: (globals()["s_" + n], PAYSAGE) for n in ("tracteur", "desherbeur", "enjambeur", "traite", "collier", "capteur", "station", "irrigation")},
    **{n: (globals()["c_" + n], PORTRAIT) for n in ("salade", "ble", "herbe", "vigne")},
    "accueil": (c_accueil, (760, 1200)),
    **{"oeil-" + n: (globals()["o_" + n], PAYSAGE) for n in ("tracteur", "desherbeur", "enjambeur")},
    "sol-terre": (f_terre, (1600, 1000)),
    "sol-pre": (f_pre, (1600, 1000)),
}
essai = os.environ.get("ESSAI")
for nom in sys.argv[2:] or list(LISTE):
    if os.path.exists(f"{dossier}/{nom}.jpg"):
        continue
    rnd.seed(2)
    s = vider()
    lumiere(4.6, elev=30, azim=-62, chaud="#ffdcae", ciel=1.05, haut="#6fa3d2", bas="#ffd6a0", angle=2)
    s.view_settings.exposure = 0.42
    f, (w, h) = LISTE[nom]
    vue = f()
    if vue is None:
        s.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.9
        c = camera((0, 0, 9), (0, 0, 0), ortho=7.6)
        c.rotation_euler = (0, 0, 0)
    else:
        pos, cible, focale = vue[:3]
        c = camera(pos, cible, focale, 3.2 if len(vue) == 3 else 11)
    c.data.sensor_fit = "HORIZONTAL"
    s.render.resolution_x, s.render.resolution_y = w, h
    if vue and len(vue) > 3:
        projeter(c, f"{dossier}/{nom}.json", vue[3], vue[4])
    if essai:
        w, h = w // 2, h // 2
    rendre(f"{dossier}/{nom}.jpg", w, h, 16 if essai else 56, qualite=94)

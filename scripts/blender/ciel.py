"""Vues du ciel détourées, ombre comprise, pour le champ de la solution.

python ciel.py <dossier> [noms…]
"""
import os
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from base import *
from plantes import *
from machines import *

dossier = sys.argv[1]
os.makedirs(dossier, exist_ok=True)


def tourne(o, a):
    o.rotation_euler.z = math.radians(a)
    return o


def touffe_ble(i):
    g = vide("touffe")
    rnd = random.Random(i)
    for k in range(5):
        poser(ble(i * 5 + k, 34, 0.12), (rnd.uniform(-0.16, 0.10), -0.24 + k * 0.12, 0)).parent = g
    return g


def recule(o, y):
    o.location.y = y
    return o


def tracteur_guide():
    """La caméra doit se lire aussi vue du ciel : dessus jaune."""
    g = tracteur()
    boite("dessus", (0.36, 0.32, 0.02), (0, 2.17, 2.08), matieres()["j"], g, 0.008)
    return recule(g, -0.42)


# nom : (fabrique, côté cadré en mètres, pixels)
QUOI = {
    **{f"salade-{i}": ((lambda i=i: tourne(salade(i if i < 7 else 20, i == 7), i * 47)), 0.46, 256) for i in range(8)},
    **{f"ble-{i}": ((lambda i=i: touffe_ble(i)), 1.1, 256) for i in range(4)},
    **{f"vigne-{i}": ((lambda i=i: vigne(i, 0.9, 260, 0.2, bois=False)), 1.4, 256) for i in range(4)},
    **{f"herbe-{i}": ((lambda i=i: herbe(i, 170, 0.17, 0.12, fleurs=1 if i == 3 else 0)), 0.52, 256) for i in range(4)},
    "vache-0": (lambda: recule(vache(1), -0.42), 3.1, 384),
    "vache-1": (lambda: recule(vache(4), -0.42), 3.1, 384),
    "vache-2": (lambda: recule(vache(9), -0.42), 3.1, 384),
    "collier": (lambda: recule(vache(1, True), -0.42), 3.1, 384),
    "tracteur": (tracteur_guide, 4.9, 512),
    "ancien": (lambda: recule(tracteur("#c8402c", False), -0.42), 4.9, 512),
    "desherbeur": (desherbeur, 2.6, 512),
    "enjambeur": (enjambeur, 2.6, 512),
    "traite": (traite, 3.4, 512),
    "etable": (etable, 4.0, 512),
    "capteur": (capteur, 0.62, 512),
    "station": (station, 1.5, 512),
    "irrigation": (lambda: irrigation(5.4), 6.2, 768),
}

noms = sys.argv[2:] or list(QUOI)
for nom in noms:
    fabrique, cote, px = QUOI[nom]
    if os.path.exists(f"{dossier}/{nom}.png"):
        continue
    s = vider()
    plante = nom.split("-")[0] in ("salade", "ble", "vigne", "herbe")
    lumiere(3.4, elev=52 if not plante else 48, azim=-50, chaud="#ffe6c4", ciel=1.05, haut="#c9dcea", bas="#e9e2d2", angle=4)
    s.view_settings.exposure = 0.25
    fabrique()
    z = 0.42 if nom.startswith("vigne") else 0.25 if nom.startswith("ble") else 0.0
    bpy.ops.mesh.primitive_plane_add(size=cote * 3, location=(0, 0, z))
    bpy.context.object.is_shadow_catcher = True
    camera((0, 0, 12), (0, 0, 0), ortho=cote)
    s.camera.rotation_euler = (0, 0, 0)
    rendre(f"{dossier}/{nom}.png", px, px, 40, transparent=True)

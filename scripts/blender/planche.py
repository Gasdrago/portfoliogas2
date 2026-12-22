"""Planche d'essai : plusieurs modèles côte à côte."""
import sys
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from base import *
from plantes import *
from machines import *
vider()
lumiere()
q, out = sys.argv[1], sys.argv[2]
if q == "betes":
    fond_plat(60, "#6b8a3e", 0)
    poser(vache(1, True), (-1.6, 0, 0), (0, 0, 215))
    poser(vache(4, False, False), (1.3, 0.4, 0), (0, 0, 150))
    poser(traite(), (4.9, 0.6, 0), (0, 0, 205))
    c = vide("c"); anneau_collier(c); poser(c, (-3.9, -0.8, 0.48), (0, 0, 25))
    camera((0.5, -9, 3.0), (0.6, 0, 0.75), 44)
elif q == "machines":
    fond_plat(60, "#5a4534", 0)
    poser(desherbeur(), (-3.6, 0, 0), (0, 0, 205))
    poser(enjambeur(), (-0.9, 0, 0), (0, 0, 205))
    poser(station(), (1.2, 0, 0), (0, 0, 200))
    poser(capteur(), (2.3, -1.6, 0), (0, 0, 20))
    poser(irrigation(4), (5, 2.0, 0), (0, 0, 20))
    camera((0.5, -9, 3.2), (0.6, 0, 0.95), 42)
elif q == "plantes":
    sol(5, 0.36, 0.03, div=240)
    for i in range(4):
        poser(salade(i, i == 3), (-1.35 + (i % 2) * 0.36, -0.8 + (i // 2) * 0.36, 0))
    for i in range(6):
        poser(ble(i), (-0.35 + (i % 3) * 0.2, -0.4 + (i // 3) * 0.2, 0))
    poser(vigne(1), (0.75, -0.2, 0))
    poser(herbe(1, fleurs=2), (-0.35, -1.0, 0)); poser(herbe(2), (-0.2, -0.95, 0))
    camera((-0.3, -2.7, 1.25), (-0.15, -0.3, 0.35), 40)
rendre(out, 1200, 620, 24)

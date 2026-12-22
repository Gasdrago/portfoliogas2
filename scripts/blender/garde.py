"""« Vous êtes de garde » : la baignade vide, les nageurs détourés, et leurs positions.

python garde.py <dossier> <fond-l|fond-p|nageurs|positions> [essai]
"""
import json
import os
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from plage import *
from bpy_extras.object_utils import world_to_camera_view

dossier, quoi = sys.argv[1], sys.argv[2]
essai = len(sys.argv) > 3
os.makedirs(dossier, exist_ok=True)

# Chaque nageur : pose, orientation, options
NAGEURS = [
    ("debout", 14, dict(peau=0, chev=1, haut=ROUGE, long=True)),
    ("debout", -38, dict(peau=2, chev=0)),
    ("debout", 30, dict(peau=3, chev=3, haut=JAUNE)),
    ("salut", 12, dict(peau=4, chev=4)),
    ("salut", -22, dict(peau=3, chev=0, haut=ORANGE)),
    ("crawl", 0, dict(peau=1, bonnet=ROUGE, visage=False)),
    ("crawl", 180, dict(peau=5, bonnet=JAUNE, visage=False)),
    ("planche", 24, dict(peau=0, chev=2, haut=TURQUOISE)),
    ("anneau", 10, dict(peau=1, chev=2)),
    ("anneau", -20, dict(peau=3, chev=3, haut=BLANC)),
    ("debout", 170, dict(peau=4, chev=5, haut=MARINE, long=True)),
    ("detresse", 16, dict(peau=1, chev=1)),
]
DETRESSE = len(NAGEURS) - 1
# Place dans l'eau : modèle, x, y
L = [(0, -8.6, 6.4), (1, -7.2, 6.9), (3, 3.4, 6.2), (2, 4.9, 6.8), (10, 9.6, 7.4), (8, -1.4, 8.6), (5, -4.8, 10.6), (9, 7.0, 10.4), (7, -11.6, 10.8), (4, 12.6, 11.4),
     (1, 1.6, 11.8), (6, -8.0, 14.2), (0, 5.2, 14.6), (10, -2.4, 14.8), (2, -14.0, 15.6), (5, 10.6, 16.0), (3, -5.6, 18.2), (9, 2.2, 17.6), (7, 15.4, 18.4), (1, -11.2, 20.4), (6, 5.8, 20.6), (0, -1.2, 21.4), (4, 12.0, 21.6), (11, 8.3, 18.9)]
P = [(0, -3.0, 5.2), (1, -1.9, 5.7), (3, 1.9, 5.4), (8, 0.2, 8.0), (5, 3.3, 8.8), (10, -3.6, 9.0), (2, 2.4, 11.6), (6, -2.2, 12.2), (9, 4.9, 13.4), (4, -5.6, 14.2), (7, 0.8, 15.2), (1, 3.6, 17.4), (0, -4.6, 18.6), (5, 0.6, 20.4), (3, 6.4, 20.8), (11, -2.5, 16.4)]
CAMS = dict(l=((0.6, -7.5, 7.4), (0.6, 10.5, 0), 27, 2200, 1240), p=((0.4, -7.0, 9.2), (0.4, 9.6, 0), 30, 1080, 1920))
COTE = 2.5  # largeur d'un nageur détouré, en mètres

s = vider()
if quoi.startswith("fond"):
    pos, vis, foc, w, h = CAMS[quoi[-1]]
    jour()
    sable()
    mer()
    estivants(vides=[(0.6, -8, 5)])
    flotteurs(ZONE)
    c = camera(pos, vis, foc)
    c.data.sensor_fit = "HORIZONTAL" if w > h else "VERTICAL"
    k = 3 if essai else 1
    rendre(f"{dossier}/{quoi}.jpg", w // k, h // k, 10 if essai else 40, qualite=93)

elif quoi == "positions":
    sortie = dict(detresse=DETRESSE)
    for f, liste in (("l", L), ("p", P)):
        pos, vis, foc, w, h = CAMS[f]
        s.render.resolution_x, s.render.resolution_y = w, h
        c = camera(pos, vis, foc)
        c.data.sensor_fit = "HORIZONTAL" if w > h else "VERTICAL"
        bpy.context.view_layer.update()
        r = []
        for m, x, y in sorted(liste, key=lambda q: -q[2]):
            a = world_to_camera_view(s, c, Vector((x, y, onde(x, y))))
            b = world_to_camera_view(s, c, Vector((x + COTE, y, onde(x, y))))
            r.append(dict(m=m, x=round(a.x * 100, 2), y=round((1 - a.y) * 100, 2), l=round((b.x - a.x) * 100, 2)))
        sortie[f] = r
    json.dump(sortie, open(f"{dossier}/positions.json", "w"), indent=1)

else:
    jour()
    # Au-dessus de l'eau seulement : un plan « réserve » cache ce qui est immergé
    res = bpy.data.materials.new("reserve")
    res.use_nodes = True
    n = res.node_tree.nodes
    h = n.new("ShaderNodeHoldout")
    res.node_tree.links.new(h.outputs[0], n["Material Output"].inputs["Surface"])
    plan = boite("eau", (30, 30, 0.002), (0, 0, 0), res, None, 0)
    a = math.radians(22)
    c = camera((0, -20 * math.cos(a), 0.18 + 20 * math.sin(a)), (0, 0, 0.18), 50, ortho=COTE)
    for i, (pose, rot, o) in enumerate(NAGEURS):
        g = baigneur(pose, o, i)
        g.rotation_euler.z = math.radians(rot)
        g.scale = (1.12,) * 3
        corps = [q for q in s.objects if q.type in ("MESH", "CURVE") and q is not plan]
        t = 200 if essai else 420
        plan.data.materials[0] = res
        plan.is_shadow_catcher = False
        rendre(f"{dossier}/n{i:02d}-a.png", t, t, 12 if essai else 48, True)
        plan.data.materials[0] = mat("neutre", "#ffffff", 0.9)
        plan.is_shadow_catcher = True
        for q in corps:
            q.visible_camera = False
        rendre(f"{dossier}/n{i:02d}-b.png", t, t, 12 if essai else 24, True)
        for q in list(g.children_recursive) + [g]:
            bpy.data.objects.remove(q)

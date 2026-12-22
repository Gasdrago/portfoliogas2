"""Les trois pistes de départ Mobotix, en volume : téléphone, mini-vigile, camouflage.

python pistes.py <dossier> [essai]
"""
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from plage import *

dossier = sys.argv[1]
essai = len(sys.argv) > 2


def telephone():
    g = vide("tel")
    n, v, o = mat("coque", MARINE, 0.35, 0, 0.5), mat("ecran", TURQUOISE, 0.25, 0, 0.6), mat("point", ORANGE, 0.35, 0, 0.6)
    boite("coque", (0.98, 0.13, 1.90), (0, 0, 0), n, g, 0.06)
    boite("ecran", (0.84, 0.02, 1.72), (0, -0.065, 0), v, g, 0.03)
    # Un repère de lieu, posé sur l'écran
    sphere("repere", 0.24, (0, -0.16, 0.16), o, g, seg=48)
    cylindre("pointe", 0.02, 0.36, (0, -0.16, -0.14), o, g, seg=48, r2=0.215)
    sphere("trou", 0.10, (0, -0.35, 0.18), mat("blanc-v", BLANC, 0.4, 0, 0.4), g, seg=32)
    g.rotation_euler = (math.radians(-8), 0, math.radians(-24))


def vigile():
    g = vide("vigile")
    b, n, o = mat("blanc-v", BLANC, 0.4, 0, 0.4), mat("visiere", "#0a1626", 0.08, 0, 1), mat("point", ORANGE, 0.35, 0, 0.6)
    y = mat("yeux", "#7df3ea", 0.4, emission=2.2)
    sphere("corps", 0.52, (0, 0, -0.45), b, g, (1, 0.9, 1.08), 64)
    sphere("tete", 0.50, (0, -0.02, 0.42), b, g, (1.12, 0.92, 0.84), 64)
    sphere("visiere", 0.42, (0, -0.14, 0.42), n, g, (1.06, 0.86, 0.70), 64)
    for s in (-1, 1):
        sphere("oeil", 0.062, (s * 0.16, -0.49, 0.45), y, g, (1, 0.4, 1.3), 24)
        sphere("oreille", 0.13, (s * 0.56, 0, 0.42), o, g, (0.6, 1, 1), 32)
        tube("bras", [(s * 0.46, -0.02, -0.26), (s * 0.70, -0.12, -0.46), (s * 0.60, -0.40, -0.50 if s > 0 else -0.62)], 0.10, b, g)
        sphere("main", 0.115, (s * 0.60, -0.40, -0.50 if s > 0 else -0.62), o, g, seg=24)
    tube("antenne", [(0, 0, 0.82), (0, 0, 1.02)], 0.022, o, g, False)
    sphere("bout", 0.075, (0, 0, 1.06), o, g, seg=24)
    a = anneau(0.20, 0.03, o, (0, -0.47, -0.42), g)
    a.rotation_euler.x = math.radians(-8)
    oeil(g, (0, -0.47, -0.42), 2.7)
    g.rotation_euler.z = math.radians(-16)


def camouflage():
    g = vide("camo")
    m = mat("camo", TURQUOISE, 0.45, 0, 0.3)
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    tc = n.new("ShaderNodeTexCoord")
    t = n.new("ShaderNodeTexNoise")
    t.inputs["Scale"].default_value = 2.3
    t.inputs["Detail"].default_value = 1
    t.inputs["Distortion"].default_value = 1.2
    r = n.new("ShaderNodeValToRGB")
    r.color_ramp.interpolation = "CONSTANT"
    e = r.color_ramp.elements
    e[0].color, e[0].position = rgb(MARINE), 0
    e[1].color, e[1].position = rgb(TURQUOISE), 0.45
    e.new(0.55).color = rgb(BLANC)
    l.new(tc.outputs["Object"], t.inputs["Vector"])
    l.new(t.outputs["Fac"], r.inputs["Fac"])
    l.new(r.outputs["Color"], n["Principled BSDF"].inputs["Base Color"])
    # Caméra dôme, repeinte
    cylindre("socle", 0.72, 0.26, (0, 0, 0.62), m, g, bis=0.06, seg=96)
    sphere("dome", 0.64, (0, 0, 0.46), m, g, (1, 1, 1.12), 96)
    a = anneau(0.40, 0.035, mat("inox", "#c9cdcd", 0.22, 1), (0, -0.50, 0.18), g)
    oeil(g, (0, -0.53, 0.18), 6.2)
    a.hide_render = True
    g.location.z = -0.30
    g.rotation_euler = (math.radians(6), 0, math.radians(-24))


for nom, f, d in (("telephone", telephone, 5.0), ("vigile", vigile, 5.0), ("camouflage", camouflage, 4.6)):
    vider()
    jour(-0.2, elev=50, azim=-38, soleil=3.6)
    f()
    camera((0, -d * 1.4, 0.55), (0, 0, 0.02), 95)
    t = 240 if essai else 720
    rendre(f"{dossier}/{nom}.png", t, t, 12 if essai else 48, True)

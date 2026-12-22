"""Images fixes Mobotix : écrans de l'application, couverture, montagne.

python vues.py <dossier> <nom> [essai]
"""
import os
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from plage import *

dossier, nom = sys.argv[1], sys.argv[2]
k, spp = (3, 10) if len(sys.argv) > 3 else (1, 32)
os.makedirs(dossier, exist_ok=True)
vider()


def vue(pos, vis, foc, w, h, ortho=None):
    c = camera(pos, vis, foc, ortho=ortho)
    c.data.sensor_fit = "HORIZONTAL" if w > h else "VERTICAL"
    c.data.clip_end = 600
    rendre(f"{dossier}/{nom}.jpg", w // k, h // k, spp, qualite=93)


def sapin(graine=0, h=5.0):
    g = vide("sapin")
    rnd = random.Random(graine)
    v, n = mat("sapin", "#1f5a49", 0.9, bosse=0.6, echelle=9), mat("neige-b", "#ffffff", 0.75, bosse=0.2, echelle=12)
    cylindre("tronc", 0.10 * h / 5, h * 0.3, (0, 0, h * 0.12), mat("tronc", "#5b3a26", 0.9), g)
    for i in range(5):
        u = i / 5
        r = (1.25 - u) * 0.27 * h * rnd.uniform(0.92, 1.08)
        z = h * (0.24 + u * 0.70)
        cylindre("jupe", r, h * 0.30, (0, 0, z), v, g, seg=28, bis=0.03, r2=0.02)
        cylindre("coiffe", r * 0.80, h * 0.235, (rnd.uniform(-0.04, 0.04), rnd.uniform(-0.04, 0.04), z + h * 0.040), n, g, seg=28, bis=0.05, r2=0.02)
    return g


def pente(x, y):
    z = 0.23 * (y + 8) if y > -8 else 0
    return z + 1.6 * noise.noise(Vector((x * 0.05, y * 0.045, 2))) + 0.05 * noise.noise(Vector((x * 0.8, y * 0.8, 5))) + max(0, abs(x) - 13) * 0.10


def neige():
    bm = bmesh.new()
    nx, ny = 260, 300
    v = []
    for j in range(ny + 1):
        y = -14 + 150 * (j / ny) ** 1.8
        v.append([bm.verts.new((x, y, pente(x, y) + (0.018 * math.sin(x * 26) if abs(x) < 11 else 0))) for x in [70 * (0.3 * u + 0.7 * u**3) for u in [i / nx * 2 - 1 for i in range(nx + 1)]]])
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((v[j][i], v[j][i + 1], v[j + 1][i + 1], v[j + 1][i]))
    me = bpy.data.meshes.new("neige")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat("neige", "#f6faff", 0.65, bosse=0.12, echelle=30))
    objet("neige", me)
    rnd = random.Random(3)
    src = [sapin(i, rnd.uniform(4.5, 6.5)) for i in range(4)]
    for i in range(150):
        s = rnd.choice((-1, 1))
        y = rnd.uniform(-2, 105)
        x = s * (rnd.uniform(9.5, 34) + y * 0.05)
        m = src[i % 4]
        g = vide("s")
        for q in m.children:
            d = q.copy()
            bpy.context.scene.collection.objects.link(d)
            d.parent = g
        poser(g, (x, y, pente(x, y) - 0.1), (0, 0, rnd.uniform(0, 360)), rnd.uniform(0.8, 1.25))
    for m in src:
        m.location.z = -60
    # Jalons de piste
    for i in range(14):
        for s in (-1, 1):
            y = i * 6.5
            cylindre("jalon", 0.05, 2.0, (s * 8.6, y, pente(s * 8.6, y) + 0.9), mat("jalon", ORANGE if s > 0 else MARINE, 0.5), None, seg=16)


def skieur(peau, haut, bas, bonnet, virage=0.0):
    g = humain(dict(tete=(0, -0.16, 1.32), cou=(0, -0.08, 1.14), bassin=(0, 0.14, 0.70), chausse=1, coude_g=(-0.34, -0.16, 0.92), main_g=(-0.36, -0.46, 0.90), coude_d=(0.34, -0.16, 0.92), main_d=(0.36, -0.46, 0.90),
        genou_g=(-0.12, -0.12, 0.42), pied_g=(-0.13, 0.05, 0.08), genou_d=(0.12, -0.12, 0.42), pied_d=(0.13, 0.05, 0.08)), peau=peau, haut=haut, bas=bas, bonnet=bonnet)
    m = mat("ski", JAUNE, 0.3, 0, 0.6)
    B = mat("bas" + bas, bas, 0.6)
    for s in (-1, 1):
        boite("ski", (0.10, 1.75, 0.025), (s * 0.14, -0.08, 0.015), m, g, 0.01)
        tube("pantalon", [(s * 0.10, 0.12, 0.66), (s * 0.12, -0.12, 0.42), (s * 0.13, 0.05, 0.12)], 0.088, B, g, False)
        tube("manche", [(s * 0.17, -0.06, 1.06), (s * 0.34, -0.16, 0.92), (s * 0.36, -0.42, 0.90)], 0.064, mat("haut" + haut, haut, 0.75), g, False)
        tube("baton", [(s * 0.36, -0.46, 0.96), (s * 0.44, 0.35, 0.10)], 0.012, mat("baton", "#22282c", 0.4), g, False)
    g.rotation_euler.y = virage
    return g


if nom.startswith("neige"):
    jour(-0.30, elev=36, azim=62, soleil=3.5, haut="#3f8fd6", bas="#e9f2f6")
    neige()
    for i, (x, y, a) in enumerate(((-2.2, 7, 24), (3.6, 13, -28), (-4.6, 21, -20), (1.2, 27, 30), (5.4, 34, 12), (-1.6, 42, -26), (-5.5, 52, 18), (3.0, 60, -18))):
        g = skieur(i % 6, (ROUGE, JAUNE, TURQUOISE, ORANGE, MARINE)[i % 5], (MARINE, "#22282c", ROUGE)[i % 3], (BLANC, ROUGE, JAUNE, TURQUOISE)[i % 4], math.radians(-a * 0.35))
        g.location = (x, y, pente(x, y))
        g.rotation_euler.z = math.radians(a)
        g.rotation_euler.x = math.radians(13)
    if nom == "neige-p":
        vue((0.6, -4.5, 5.0), (0.2, 22, 8.0), 30, 900, 1900)
    else:
        vue((0.6, -4.5, 5.0), (0.2, 22, 6.4), 25, 2200, 1240)

elif nom == "carte":
    jour()
    plage(n=22, zone=((-22, 22), (-12, -2.6)))
    poste()
    vue((0, 8, 60), (0, 8.001, 0), 50, 1100, 1300, ortho=36)

else:
    jour()
    plage(baign=nom != "alerte")
    poste()
    if nom == "couverture":
        vue((3.0, -4.35, 3.45), (-0.2, -5.45, 3.12), 32, 2100, 1400)
    elif nom == "vignette":
        vue((3.75, -4.30, 3.52), (0.36, -5.45, 3.10), 38, 1050, 1400)
    elif nom == "accueil":  # dans le dos du poste, face au large
        vue((1.4, -13.2, 3.4), (-1.55, 6, 4.9), 34, 900, 1900)
    elif nom == "louis":  # portrait du maître-nageur, ciel derrière
        vue((-1.25, -3.3, 3.12), (0.10, -5.9, 3.32), 62, 1200, 1500)
    elif nom == "direct":
        vue((0.68, -5.0, 3.9), (1.4, 14.0, 0.1), 30, 1500, 1000)
    elif nom == "alerte":
        g = baigneur("detresse", dict(peau=1, chev=1), 5)
        g.location = (1.0, 13.0, onde(1, 13) - 0.02)
        g.rotation_euler.z = math.radians(14)
        for i, (p, x, y, a, o) in enumerate((("salut", -1.0, 17.5, 10, dict(peau=3, chev=3, haut=JAUNE)), ("crawl", 2.6, 21.0, 0, dict(peau=2, bonnet=ROUGE, visage=False)), ("debout", -0.9, 8.2, 25, dict(peau=0, chev=1, haut=ROUGE, long=True)), ("anneau", 2.9, 16.6, 0, dict(peau=4, chev=2)))):
            q = baigneur(p, o, i)
            q.location = (x, y, onde(x, y) - 0.02)
            q.rotation_euler.z = math.radians(a)
        vue((0.7, -5.0, 5.4), (1.0, 13.2, -1.15), 74, 900, 1900)

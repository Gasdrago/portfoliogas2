"""Maquette EvoBIM : ossature fixe en bois, modules blancs qui coulissent.
usage : maq.py <vue> <sortie> <largeur> <ech>   vues : entier, change"""
import math, random, sys
import bpy
from mathutils import Vector

VUE, OUT, LARG, ECH = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
random.seed(4)

def mat(nom, rgb, rug=0.75, metal=0, trans=0, bosse=0, veine=None):
    m = bpy.data.materials.new(nom); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rug
    b.inputs["Metallic"].default_value = metal; b.inputs["Transmission Weight"].default_value = trans
    if veine:
        c = n.new("ShaderNodeTexCoord"); mp = n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = veine
        w = n.new("ShaderNodeTexNoise"); w.inputs["Scale"].default_value = 6; w.inputs["Detail"].default_value = 8
        r = n.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position = 0.32; r.color_ramp.elements[1].position = 0.7
        r.color_ramp.elements[0].color = (*[x * 0.72 for x in rgb], 1); r.color_ramp.elements[1].color = (*rgb, 1)
        l.new(c.outputs["Object"], mp.inputs[0]); l.new(mp.outputs[0], w.inputs[0]); l.new(w.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs["Base Color"])
    if bosse:
        t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = 240; t.inputs["Detail"].default_value = 5
        bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bosse; bp.inputs["Distance"].default_value = 0.002
        l.new(t.outputs[0], bp.inputs["Height"]); l.new(bp.outputs[0], b.inputs["Normal"])
    return m

CARTON = mat("carton", (0.86, 0.85, 0.82), 0.85, bosse=0.12)
BOIS = mat("bois", (0.72, 0.50, 0.30), 0.6, veine=(1, 1, 14))
BOISH = mat("boish", (0.72, 0.50, 0.30), 0.6, veine=(14, 1, 1))
SOL = mat("sol", (0.80, 0.79, 0.765), 0.95)
NOIR = mat("noir", (0.004, 0.004, 0.004), 1.0)
VERRE = mat("verre", (0.93, 0.96, 0.97), 0.06, trans=1)
TERRE = mat("terre", (0.62, 0.16, 0.06), 0.8, bosse=0.12)

def bloc(c, d, m, b=0.004, par=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c); o = bpy.context.object
    o.scale = d; bpy.ops.object.transform_apply(location=False, scale=True)
    if b:
        k = o.modifiers.new("b", "BEVEL"); k.width = b; k.segments = 2
    o.data.materials.append(m)
    if par: o.parent = par
    return o

# Trame : 5 travées, 3 niveaux
L, P, H = 1.0, 1.35, 0.78
NX, NZ = 5, 3
def x(i): return (i - NX / 2) * L

# Socle, ossature : ce qui reste
bloc((0, 0, -0.05), (NX * L + 1.6, P + 1.5, 0.10), CARTON, 0.008)
for k in range(NZ + 1):
    bloc((0, 0, k * H + 0.025), (NX * L + 0.14, P + 0.14, 0.05), BOISH, 0.004)
for i in range(NX + 1):
    for y in (-P / 2, P / 2):
        bloc((x(i), y, NZ * H / 2), (0.055, 0.055, NZ * H), BOIS, 0.004)
# Escalier dehors : le plan reste libre
ex = x(NX) + 0.42
for k in range(NZ):
    for t in range(9):
        u = t / 9
        yy = -P / 2 + 0.18 + (P - 0.36) * (u if k % 2 == 0 else 1 - u)
        bloc((ex, yy, k * H + 0.05 + u * H), (0.42, 0.13, 0.03), CARTON, 0.002)
    bloc((ex, 0.0 + (P / 2 - 0.1 if k % 2 == 0 else -P / 2 + 0.1), (k + 1) * H + 0.02), (0.56, 0.24, 0.035), CARTON, 0.002)
for yy in (-P / 2, P / 2):
    bloc((ex + 0.24, yy, NZ * H / 2 + 0.1), (0.035, 0.035, NZ * H + 0.2), BOIS, 0.003)
# Toit incliné, comme sur la couverture du projet
a = math.radians(9)
t = bloc((0.1, 0, NZ * H + 0.46), (NX * L + 0.75, P + 0.55, 0.05), CARTON, 0.004); t.rotation_euler = (0, a, 0)
for i in range(NX + 1):
    h = 0.42 - x(i) * math.tan(a)
    for y in (-P / 2, P / 2):
        bloc((x(i), y, NZ * H + h / 2 + 0.02), (0.04, 0.04, h), BOIS, 0.003)

def module(i, k, genre, sortie=0.0, m=CARTON):
    """Un module complet : boîte ouverte et sa façade, qui coulisse vers l'avant."""
    e = bpy.data.objects.new("m", None); bpy.context.collection.objects.link(e)
    e.location = (x(i) + L / 2, -sortie, k * H + 0.05)
    w, h, d, ep = L - 0.09, H - 0.08, P - 0.10, 0.022
    bloc((0, 0, ep / 2), (w, d, ep), m, 0.002, e)
    bloc((0, 0, h - ep / 2), (w, d, ep), m, 0.002, e)
    for sx in (-1, 1): bloc((sx * (w - ep) / 2, 0, h / 2), (ep, d, h), m, 0.002, e)
    bloc((0, d / 2 - ep / 2, h / 2), (w, ep, h), m, 0.002, e)
    f = -d / 2 + ep / 2
    if genre == "logement":  # mur percé et loggia
        bloc((-w * 0.33, f, h / 2), (w * 0.34, ep, h), m, 0.002, e)
        bloc((w * 0.42, f, h / 2), (w * 0.16, ep, h), m, 0.002, e)
        bloc((w * 0.09, f, h * 0.92), (w * 0.5, ep, h * 0.16), m, 0.002, e)
        bloc((w * 0.09, f - 0.12, 0.012), (w * 0.62, 0.24, 0.024), m, 0.002, e)
        for q in range(13): bloc((w * 0.09 - w * 0.30 + q * w * 0.05, f - 0.23, 0.10), (0.008, 0.008, 0.18), m, 0, e)
        bloc((w * 0.09, f - 0.23, 0.195), (w * 0.62, 0.014, 0.014), m, 0, e)
        bloc((w * 0.05, 0.25, 0.09), (0.42, 0.5, 0.11), m, 0.01, e)
        bloc((-w * 0.08, 0.25, h / 2), (0.018, d * 0.55, h), m, 0, e)
    elif genre == "bureau":  # vitrage toute hauteur, meneaux
        for q in range(6): bloc((-w / 2 + 0.012 + q * (w - 0.024) / 5, f, h / 2), (0.016, 0.03, h), m, 0, e)
        bloc((0, f, h * 0.72), (w, 0.02, 0.014), m, 0, e)
        bloc((0, f + 0.01, h / 2), (w - 0.03, 0.006, h - 0.05), VERRE, 0, e)
        for q in (-0.22, 0.2):
            bloc((q, 0.05, 0.19), (0.32, 0.62, 0.014), m, 0, e)
            for r in (-0.24, 0.34): bloc((q, r, 0.10), (0.28, 0.014, 0.17), m, 0, e)
    elif genre == "lieu":  # lames verticales, grande table
        for q in range(15): bloc((-w / 2 + 0.03 + q * (w - 0.06) / 14, f, h / 2), (0.012, 0.05, h), m, 0, e)
        bloc((0, 0.05, 0.2), (0.62, 0.34, 0.016), m, 0, e)
        for q in (-0.26, 0.26): bloc((q, 0.05, 0.11), (0.014, 0.28, 0.17), m, 0, e)
    return e

G = {"b": "bureau", "l": "logement", "t": "lieu"}
if VUE == "entier":
    plan = ["bbtbb", "bllbb", "llbbl"]; bouge = {}
else:
    plan = ["tbtbb", "lllbl", "lllll"]; bouge = {(1, 1): 0.95, (3, 2): 1.35, (4, 1): 0.55}
for k, ligne in enumerate(plan):
    for i, g in enumerate(ligne):
        d = bouge.get((i, k), 0)
        module(i, k, G[g], d, TERRE if d else CARTON)

# Silhouettes noires, à l'échelle
def gens(px, py, r=0):
    e = bpy.data.objects.new("p", None); bpy.context.collection.objects.link(e); e.location = (px, py, 0.0); e.rotation_euler = (0, 0, r); e.scale = (0.9,) * 3
    for sx in (-0.022, 0.024): bloc((sx, 0, 0.11), (0.032, 0.012, 0.22), NOIR, 0.004, e)
    bloc((0, 0, 0.30), (0.092, 0.012, 0.19), NOIR, 0.005, e)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.034, location=(0, 0, 0.445)); o = bpy.context.object; o.scale.y = 0.3; o.data.materials.append(NOIR); o.parent = e
for q in ((-2.1, -1.12, 0.2), (-1.86, -1.18, -0.1), (0.35, -1.25, 0.3), (2.55, -1.1, 0)): gens(*q)

# Fond de studio : le sol remonte en courbe, sans horizon
import bmesh
R, Y = 5.0, 5.5
prof = [(-30, -0.10), (Y, -0.10)] + [(Y + R * math.sin(q / 24 * math.pi / 2), -0.10 + R * (1 - math.cos(q / 24 * math.pi / 2))) for q in range(1, 25)] + [(Y + R, 40)]
bm = bmesh.new(); v = [[bm.verts.new((sx, y, z)) for y, z in prof] for sx in (-60, 60)]
for q in range(len(prof) - 1): bm.faces.new((v[0][q], v[1][q], v[1][q + 1], v[0][q + 1])).smooth = True
me = bpy.data.meshes.new("cyclo"); bm.to_mesh(me); o = bpy.data.objects.new("cyclo", me); bpy.context.collection.objects.link(o); me.materials.append(SOL)
if VUE == "entier":  # le soleil noir de la couverture
    bpy.ops.mesh.primitive_cylinder_add(radius=1.75, depth=0.05, vertices=160, location=(-1.3, 2.6, 2.75), rotation=(math.radians(90), 0, 0))
    bpy.context.object.data.materials.append(NOIR)

# Soleil bas : l'ombre fait le dessin
so = bpy.data.lights.new("s", "SUN"); so.energy = 5.0; so.angle = math.radians(0.7); so.color = (1, 0.945, 0.87)
o = bpy.data.objects.new("s", so); bpy.context.collection.objects.link(o)
o.rotation_euler = Vector((1.0, 0.50, -0.62) if VUE == "entier" else (0.95, 0.50, -0.72)).to_track_quat("-Z", "Y").to_euler()
w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.80, 0.87, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.36

cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); bpy.context.collection.objects.link(co); s.camera = co
pos, vers, cam.lens, cam.shift_x, cam.shift_y = ((-4.6, -15.5, 2.5), (0.2, 0, 1.45), 62, -0.175, 0.045) if VUE == "entier" else ((-7.2, -14.0, 5.6), (0.2, -0.2, 1.3), 62, -0.175, 0.0)
co.location = pos; co.rotation_euler = (Vector(vers) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()

s.render.engine = "CYCLES"; s.cycles.samples = ECH; s.cycles.use_denoising = True; s.cycles.max_bounces = 8
s.render.resolution_x, s.render.resolution_y = LARG, round(LARG * 9 / 16)
s.view_settings.view_transform = "Khronos PBR Neutral"; s.view_settings.exposure = -0.52
s.render.filepath = OUT; bpy.ops.render.render(write_still=True)

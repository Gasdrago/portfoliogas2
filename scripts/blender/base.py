"""Outils communs des rendus INRAE (Blender 5, module `bpy`, moteur Cycles)."""
import math
import random

import bpy
import bmesh
from mathutils import Matrix, Vector, noise

TAU = math.tau


def vider():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.use_denoising = True
    s.cycles.denoiser = "OPENIMAGEDENOISE"
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.07
    s.cycles.max_bounces = 4
    s.cycles.transparent_max_bounces = 4
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.render.use_persistent_data = True
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    return s


def rgb(h):
    """Couleur hexadécimale sRGB vers linéaire."""
    h = h.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i : i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1)


def mat(nom, couleur, rough=0.5, metal=0.0, vernis=0.0, emission=0.0, bosse=0.0, echelle=60):
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    n = m.node_tree.nodes
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(couleur)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = vernis
    b.inputs["Coat Roughness"].default_value = 0.08
    if emission:
        b.inputs["Emission Color"].default_value = rgb(couleur)
        b.inputs["Emission Strength"].default_value = emission
    if bosse:
        t = n.new("ShaderNodeTexNoise")
        t.inputs["Scale"].default_value = echelle
        t.inputs["Detail"].default_value = 4
        k = n.new("ShaderNodeBump")
        k.inputs["Strength"].default_value = bosse
        m.node_tree.links.new(t.outputs["Fac"], k.inputs["Height"])
        m.node_tree.links.new(k.outputs["Normal"], b.inputs["Normal"])
    return m


def mat_feuille(nom, bas, haut, trans=0.35, rough=0.42):
    """Feuille translucide : couleur en dégradé le long de l'attribut « t »."""
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    nt = m.node_tree
    n = nt.nodes
    b = n["Principled BSDF"]
    a = n.new("ShaderNodeAttribute")
    a.attribute_name = "t"
    r = n.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].color = rgb(bas)
    r.color_ramp.elements[0].position = 0.12
    r.color_ramp.elements[1].color = rgb(haut)
    r.color_ramp.elements[1].position = 0.95
    tx = n.new("ShaderNodeTexNoise")
    tx.inputs["Scale"].default_value = 14
    mx = n.new("ShaderNodeHueSaturation")
    mr = n.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.72
    mr.inputs["To Max"].default_value = 1.22
    nt.links.new(tx.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], mx.inputs["Value"])
    nt.links.new(a.outputs["Fac"], r.inputs["Fac"])
    nt.links.new(r.outputs["Color"], mx.inputs["Color"])
    nt.links.new(mx.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = 0.35
    tr = n.new("ShaderNodeBsdfTranslucent")
    nt.links.new(mx.outputs["Color"], tr.inputs["Color"])
    ms = n.new("ShaderNodeMixShader")
    ms.inputs["Fac"].default_value = trans
    nt.links.new(b.outputs["BSDF"], ms.inputs[1])
    nt.links.new(tr.outputs["BSDF"], ms.inputs[2])
    nt.links.new(ms.outputs["Shader"], n["Material Output"].inputs["Surface"])
    return m


def objet(nom, mesh, parent=None, lisse=True):
    o = bpy.data.objects.new(nom, mesh)
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    if lisse:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    return o


def vide(nom, parent=None):
    o = bpy.data.objects.new(nom, None)
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def poser(o, pos=(0, 0, 0), rot=(0, 0, 0), ech=1):
    o.location = pos
    o.rotation_euler = [math.radians(a) for a in rot]
    o.scale = (ech,) * 3 if isinstance(ech, (int, float)) else ech
    return o


def biseau(o, l, seg=3):
    b = o.modifiers.new("biseau", "BEVEL")
    b.width = l
    b.segments = seg
    b.limit_method = "ANGLE"
    b.angle_limit = math.radians(35)
    b.harden_normals = True
    return o


def boite(nom, taille, pos, m, parent=None, bis=0.02, rot=(0, 0, 0), effile=None):
    """Boîte biseautée. `effile` = (échelle x, échelle y, décalage y) de la face haute."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co.x *= taille[0]
        v.co.y *= taille[1]
        v.co.z *= taille[2]
        if effile and v.co.z > 0:
            v.co.x *= effile[0]
            v.co.y = v.co.y * effile[1] + effile[2]
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    o = objet(nom, me, parent)
    poser(o, pos, rot)
    if bis:
        biseau(o, min(bis, min(taille) * 0.45))
    return o


def cylindre(nom, r, h, pos, m, parent=None, axe="z", seg=48, bis=0.0, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    o = objet(nom, me, parent)
    rot = {"z": (0, 0, 0), "x": (0, 90, 0), "y": (90, 0, 0)}[axe]
    poser(o, pos, rot)
    biseau(o, bis or min(r, h) * 0.06, 2)
    return o


def sphere(nom, r, pos, m, parent=None, ech=(1, 1, 1), seg=32):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    o = objet(nom, me, parent)
    poser(o, pos, ech=ech)
    return o


def tube(nom, pts, r, m, parent=None, courbe=True):
    c = bpy.data.curves.new(nom, "CURVE")
    c.dimensions = "3D"
    c.bevel_depth = r
    c.bevel_resolution = 5
    if courbe:
        s = c.splines.new("BEZIER")
        s.bezier_points.add(len(pts) - 1)
        for p, q in zip(s.bezier_points, pts):
            p.co = q
            p.handle_left_type = p.handle_right_type = "AUTO"
    else:
        s = c.splines.new("POLY")
        s.points.add(len(pts) - 1)
        for p, q in zip(s.points, pts):
            p.co = (*q, 1)
    c.materials.append(m)
    o = bpy.data.objects.new(nom, c)
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def roue(nom, r, l, pos, parent, jante="#f4efe0", crampons=18):
    """Pneu agricole : carcasse arrondie, crampons en chevron, jante."""
    caout = mat("caoutchouc", "#17181a", 0.82, bosse=0.25, echelle=90)
    g = vide(nom, parent)
    g.location = pos
    # Profil du pneu, tourné autour de x
    prof = [(0.60, 0.40), (0.72, 0.50), (0.86, 0.50), (0.94, 0.44), (0.97, 0.25), (0.975, 0.0)]
    prof = prof + [(a, -b) for a, b in reversed(prof[:-1])]
    seg = 72
    bm = bmesh.new()
    rings = []
    for i in range(seg):
        an = i / seg * TAU
        rings.append([bm.verts.new((w * l, math.cos(an) * k * r, math.sin(an) * k * r)) for k, w in prof])
    for i in range(seg):
        a, b = rings[i], rings[(i + 1) % seg]
        for j in range(len(prof) - 1):
            bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nom + "-pneu")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(caout)
    objet(nom + "-pneu", me, g)
    # Crampons
    bm = bmesh.new()
    for i in range(crampons):
        for s in (-1, 1):
            an = (i + (0.5 if s > 0 else 0)) / crampons * TAU
            M = (
                Matrix.Rotation(an, 4, "X")
                @ Matrix.Translation((s * l * 0.245, 0, r * 0.985))
                @ Matrix.Rotation(s * math.radians(38), 4, "Z")
                @ Matrix.Diagonal((l * 0.64, r * 0.115, r * 0.09, 1))
            )
            bmesh.ops.create_cube(bm, size=1, matrix=M)
    me = bpy.data.meshes.new(nom + "-crampons")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(caout)
    o = objet(nom + "-crampons", me, g, lisse=False)
    biseau(o, r * 0.012, 2)
    # Jante
    p = mat("jante" + jante, jante, 0.35, vernis=0.5)
    ac = mat("acier", "#8d9696", 0.35, 0.9)
    cylindre(nom + "-voile", r * 0.60, l * 0.45, (0, 0, 0), p, g, "x", 64, r * 0.03)
    for s in (-1, 1):
        cylindre(nom + "-creux", r * 0.42, l * 0.06, (s * l * 0.235, 0, 0), mat("jante-ombre", "#c9c2ae", 0.5), g, "x", 48, r * 0.02)
        cylindre(nom + "-moyeu", r * 0.17, l * 0.16, (s * l * 0.27, 0, 0), ac, g, "x", 32, r * 0.02)
        for k in range(6):
            a = k / 6 * TAU
            cylindre(nom + "-ecrou", r * 0.03, l * 0.05, (s * l * 0.275, math.cos(a) * r * 0.29, math.sin(a) * r * 0.29), ac, g, "x", 6, 0.002)
    return g


def lumiere(soleil=4.2, elev=42, azim=-38, chaud="#ffe2b8", ciel=1.0, haut="#bcd6ea", bas="#efe6d2", angle=2.2):
    s = bpy.context.scene
    w = bpy.data.worlds.new("ciel")
    s.world = w
    w.use_nodes = True
    n = w.node_tree.nodes
    l = w.node_tree.links
    bg = n["Background"]
    tc = n.new("ShaderNodeTexCoord")
    sx = n.new("ShaderNodeSeparateXYZ")
    r = n.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].color = rgb(bas)
    r.color_ramp.elements[0].position = 0.50
    r.color_ramp.elements[1].color = rgb(haut)
    r.color_ramp.elements[1].position = 0.74
    mr = n.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = -1
    l.new(tc.outputs["Generated"], sx.inputs[0])
    l.new(sx.outputs["Z"], mr.inputs["Value"])
    l.new(mr.outputs["Result"], r.inputs["Fac"])
    # Voiles de nuages étirés
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.1, 1.1, 5.5)
    tn = n.new("ShaderNodeTexNoise")
    tn.inputs["Scale"].default_value = 2.1
    tn.inputs["Detail"].default_value = 7
    tn.inputs["Roughness"].default_value = 0.58
    nr = n.new("ShaderNodeMapRange")
    nr.inputs["From Min"].default_value = 0.48
    nr.inputs["From Max"].default_value = 0.78
    nr.inputs["To Max"].default_value = 0.75
    mx = n.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.inputs["B"].default_value = rgb("#fff3dd")
    l.new(tc.outputs["Generated"], mp.inputs[0])
    l.new(mp.outputs[0], tn.inputs["Vector"])
    l.new(tn.outputs["Fac"], nr.inputs["Value"])
    l.new(nr.outputs["Result"], mx.inputs["Factor"])
    l.new(r.outputs["Color"], mx.inputs["A"])
    l.new(mx.outputs["Result"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = ciel
    d = bpy.data.lights.new("soleil", "SUN")
    d.energy = soleil
    d.color = rgb(chaud)[:3]
    d.angle = math.radians(angle)
    o = bpy.data.objects.new("soleil", d)
    s.collection.objects.link(o)
    e, a = math.radians(elev), math.radians(azim)
    v = Vector((math.cos(e) * math.sin(a), -math.cos(e) * math.cos(a), math.sin(e)))
    o.rotation_euler = v.to_track_quat("Z", "Y").to_euler()
    return o


def camera(pos, cible, focale=50, ouverture=None, ortho=None):
    s = bpy.context.scene
    c = bpy.data.cameras.new("cam")
    o = bpy.data.objects.new("cam", c)
    s.collection.objects.link(o)
    s.camera = o
    c.lens = focale
    o.location = pos
    d = Vector(cible) - Vector(pos)
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    if ouverture:
        c.dof.use_dof = True
        c.dof.focus_distance = d.length
        c.dof.aperture_fstop = ouverture
    if ortho:
        c.type = "ORTHO"
        c.ortho_scale = ortho
    return o


def rendre(chemin, w, h, spp=64, transparent=False, qualite=90):
    s = bpy.context.scene
    s.render.resolution_x = w
    s.render.resolution_y = h
    s.cycles.samples = spp
    s.render.film_transparent = transparent
    f = s.render.image_settings
    if transparent:
        f.file_format = "PNG"
        f.color_mode = "RGBA"
    else:
        f.file_format = "JPEG"
        f.color_mode = "RGB"
        f.quality = qualite
    s.render.filepath = chemin
    bpy.ops.render.render(write_still=True)

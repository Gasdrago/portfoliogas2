"""La « fourmilière » : des lettres tombent en vrac (Blender, corps rigides).

Écrit un fichier binaire lu par src/scripts/pli/machine.ts :
Int16 [lettres, images], puis pour chaque image et chaque lettre 3 positions (×1000)
et 4 composantes de quaternion (×32767), dans le repère de three.js (y en haut).

    python scripts/pli/chute.py public/media/laposte/chute.bin
"""
import math
import random
import sys

import bpy
import numpy as np

N, DUREE, PAS = 112, 176, 2
L, H, E = 1.1, 0.58, 0.022
random.seed(11)

bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.frame_end = DUREE
s.render.fps = 30
bpy.ops.rigidbody.world_add()
w = s.rigidbody_world
w.substeps_per_frame = 24
w.solver_iterations = 30
w.point_cache.frame_end = DUREE


def corps(o, genre, friction):
    bpy.context.view_layer.objects.active = o
    bpy.ops.rigidbody.object_add(type=genre)
    r = o.rigid_body
    r.collision_shape = "BOX"
    r.friction = friction
    r.restitution = 0.02
    r.use_margin = True
    r.collision_margin = 0.004
    return r


bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -0.5))
bpy.context.object.scale = (40, 40, 1)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
corps(bpy.context.object, "PASSIVE", 0.8)

lettres = []
for i in range(N):
    a, r = random.uniform(0, math.tau), 1.0 * math.sqrt(random.random())
    bpy.ops.mesh.primitive_cube_add(
        size=1,
        location=(r * math.cos(a) * 1.25, r * math.sin(a), 2.0 + i * 0.23),
        rotation=(random.gauss(0, 0.16), random.gauss(0, 0.16), random.uniform(-1.1, 1.1)),
    )
    o = bpy.context.object
    o.scale = (L, H, E)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = corps(o, "ACTIVE", 0.95)
    b.mass = 0.05
    b.linear_damping = 0.78
    b.angular_damping = 0.6
    lettres.append(o)

images = []
for f in range(1, DUREE + 1):
    s.frame_set(f)
    if (f - 1) % PAS:
        continue
    d = bpy.context.evaluated_depsgraph_get()
    im = []
    for o in lettres:
        p, q, _ = o.evaluated_get(d).matrix_world.decompose()
        im.append([p.x, p.z, -p.y, q.x, q.z, -q.y, q.w])
    images.append(im)

t = np.array(images)
for k in range(1, len(t)):  # quaternions continus d'une image à l'autre
    t[k, (t[k, :, 3:] * t[k - 1, :, 3:]).sum(-1) < 0, 3:] *= -1
fin = t[-1]
print("dernier déplacement max", np.abs(t[-1, :, :3] - t[-6, :, :3]).max().round(4))
print("tas", fin[:, :3].min(0).round(2), fin[:, :3].max(0).round(2))
t[..., :3] = np.clip(t[..., :3], -32, 32) * 1000
t[..., 3:] *= 32767
np.concatenate([[N, len(t)], t.round().astype(np.int16).ravel()]).astype("<i2").tofile(sys.argv[1])

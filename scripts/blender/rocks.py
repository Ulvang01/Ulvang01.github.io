# Granite boulders and slabs for the breakwater and the bare rock round the harbour.
# Run inside Blender (the Blender MCP runs it with exec). It builds a few variants side by side
# and exports assets/models/rocks.glb; the pier scatters them as instances, so each variant is
# one draw call however many rocks there are.
#
# Each rock: a coarse sphere pushed about by noise, faceted (flat shading), with vertex colours
# for darker cracks and pale lichen. Its origin sits at its middle; the scene sinks it into the ground.
import importlib
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector, noise

REPO = os.environ.get("ULVANG_REPO", "D:/Code/Ulvang01.github.io")
OUT = os.path.join(REPO, "assets", "models", "rocks.glb")

# name, seed, size (x, y, z), roughness of the noise, subdivisions
VARIANTS = [
    ("boulder-0", 11, (1.0, 0.9, 0.75), 0.35, 2),
    ("boulder-1", 23, (1.1, 0.8, 0.7), 0.45, 2),
    ("boulder-2", 37, (0.9, 1.0, 0.85), 0.3, 2),
    ("boulder-3", 41, (1.2, 0.95, 0.6), 0.4, 2),
    ("boulder-4", 59, (0.85, 0.85, 0.9), 0.5, 2),
    ("slab-0", 67, (1.6, 1.1, 0.32), 0.3, 2),
    ("slab-1", 73, (1.3, 1.5, 0.28), 0.35, 2),
    ("slab-2", 89, (1.8, 0.9, 0.38), 0.4, 2),
]

GRANITE = (0.55, 0.54, 0.52)
DARK = (0.33, 0.33, 0.33)
LICHEN = (0.78, 0.76, 0.58)


sys.path.insert(0, os.path.join(REPO, "scripts", "blender"))
import parts  # noqa: E402
importlib.reload(parts)
parts.clear_scene()

mat = bpy.data.materials.new("granite")
mat.use_nodes = True
bsdf = mat.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (1, 1, 1, 1)   # the colour comes from the vertices
bsdf.inputs["Roughness"].default_value = 0.92
attr = mat.node_tree.nodes.new("ShaderNodeVertexColor")
attr.layer_name = "Col"
mat.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])

made = []
for i, (name, seed, size, rough, subdiv) in enumerate(VARIANTS):
    random.seed(seed)
    offset = Vector((random.uniform(-50, 50), random.uniform(-50, 50), random.uniform(-50, 50)))
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    # Granite splits along flat planes: a few random cuts give each rock its broken faces.
    cuts = []
    for _ in range(4):
        cn = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-0.3, 1))).normalized()
        cuts.append((cn, random.uniform(0.55, 0.8)))
    heights = []
    for v in bm.verts:
        n = v.co.normalized()
        # Big lumps, then a few sharp planes (granite breaks along flat faces), then grain.
        lump = noise.noise(n * 1.3 + offset) * rough
        grain = noise.noise(n * 4.0 + offset) * 0.08
        r = 1 + lump + grain
        p = Vector((n.x * size[0], n.y * size[1], n.z * size[2])) * r
        for cn, d in cuts:
            reach = Vector((cn.x * size[0], cn.y * size[1], cn.z * size[2])).length * d
            over = p.dot(cn) - reach
            if over > 0:
                p -= cn * over
        # Flatten the underside so the rock sits on the ground, and shave the top a little.
        p.z = max(p.z, -size[2] * 0.55)
        if p.z > size[2] * 0.75:
            p.z = size[2] * 0.75 + (p.z - size[2] * 0.75) * 0.4
        v.co = p
        heights.append(lump)
    bm.normal_update()
    colour = bm.loops.layers.color.new("Col")
    for f in bm.faces:
        up = max(0.0, f.normal.z)
        crack = min(1.0, max(0.0, 0.5 - f.calc_center_median().length / max(size) * 0.45))
        n = noise.noise(f.calc_center_median() * 2.2 + offset)
        base = [GRANITE[k] * (0.9 + 0.2 * n) for k in range(3)]
        base = [base[k] + (DARK[k] - base[k]) * crack * 0.8 for k in range(3)]
        if up > 0.7 and n > 0.45:          # a little lichen on the sunny tops
            base = [base[k] + (LICHEN[k] - base[k]) * 0.3 for k in range(3)]
        # A byte colour layer holds sRGB values; the exporter turns them linear itself.
        for loop in f.loops:
            loop[colour] = (*base, 1.0)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = False            # faceted: rock is a small hard thing (scene-art)
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = (i * 3.0, 0, 0)     # side by side in Blender; the scene ignores this
    bpy.context.scene.collection.objects.link(obj)
    made.append(obj)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True)
result = {"out": OUT, "variants": [o.name for o in made],
          "triangles": sum(len(o.data.polygons) for o in made)}

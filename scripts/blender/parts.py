# Shared helpers for the model scripts in scripts/blender/: materials, a fresh scene, and Part,
# which gathers boxes and cylinders of one material into one mesh (one draw call in the scene).
import math

import bpy
from mathutils import Matrix, Vector


def srgb(hex_):
    """A CSS hex colour as Blender's linear RGBA."""
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1]


def material(name, hex_, metal=0.0, rough=0.85):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb(hex_)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    return m


def clear_scene():
    # Not read_factory_settings: that would also unload the add-on that runs these scripts.
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for block in (bpy.data.meshes, bpy.data.materials):
        for item in list(block):
            block.remove(item)


class Part:
    """Collects boxes and cylinders of one material into one mesh."""

    def __init__(self, name, mat, smooth=False):
        self.name, self.mat, self.smooth = name, mat, smooth
        self.verts, self.faces = [], []

    def box(self, centre, size, frame=Matrix.Identity(4)):
        sx, sy, sz = (s / 2 for s in size)
        base = len(self.verts)
        for x in (-sx, sx):
            for y in (-sy, sy):
                for z in (-sz, sz):
                    self.verts.append(frame @ (Vector(centre) + Vector((x, y, z))))
        for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            self.faces.append(tuple(base + i for i in f))

    def cylinder(self, a, b, r, n=10, frame=Matrix.Identity(4)):
        a, b = Vector(a), Vector(b)
        axis = (b - a).normalized()
        side = axis.orthogonal().normalized()
        up = axis.cross(side)
        base = len(self.verts)
        for end in (a, b):
            for i in range(n):
                t = 2 * math.pi * i / n
                self.verts.append(frame @ (end + side * (r * math.cos(t)) + up * (r * math.sin(t))))
        for i in range(n):
            j = (i + 1) % n
            self.faces.append((base + i, base + j, base + n + j, base + n + i))
        self.faces.append(tuple(base + i for i in reversed(range(n))))
        self.faces.append(tuple(base + n + i for i in range(n)))

    def prism(self, points, depth_from, depth_to, frame=Matrix.Identity(4)):
        """A flat polygon in x/z (a gable end), extruded along y from depth_from to depth_to."""
        base = len(self.verts)
        n = len(points)
        for y in (depth_from, depth_to):
            for x, z in points:
                self.verts.append(frame @ Vector((x, y, z)))
        self.faces.append(tuple(base + i for i in range(n)))
        self.faces.append(tuple(base + n + i for i in reversed(range(n))))
        for i in range(n):
            j = (i + 1) % n
            self.faces.append((base + i, base + n + i, base + n + j, base + j))

    def build(self):
        if not self.verts:
            return None
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata([tuple(v) for v in self.verts], [], self.faces)
        mesh.update()
        mesh.validate()
        for p in mesh.polygons:
            p.use_smooth = self.smooth
        obj = bpy.data.objects.new(self.name, mesh)
        obj.data.materials.append(self.mat)
        bpy.context.scene.collection.objects.link(obj)
        return obj

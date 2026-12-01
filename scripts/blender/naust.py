# The red boathouses (naust) by the harbour, in two sizes: the big one in front of the cove, and the
# smaller one, which stands twice (the middle naust, and the naust at the back where the projects are).
# Run inside Blender (the Blender MCP runs it with exec); exports assets/models/naust.glb.
#
# Each size is an empty named naust-big / naust-small with the building as its children, built round
# the middle of its floor. Blender +y becomes the scene's local -z, the front: the gable with the boat
# doors, which faces the water. The two door leaves are their own empties (…-door-L, …-door-R) with
# their origin on the hinge, so the scene can swing them open. The small size must match the walker's
# numbers in pier/land.js (NAUST: width 4, length 7) and the wall and ridge heights in pier/pier.js.
import importlib
import math
import os
import sys

import bpy
from mathutils import Matrix

REPO = os.environ.get("ULVANG_REPO", "D:/Code/Ulvang01.github.io")
OUT = os.path.join(REPO, "assets", "models", "naust.glb")
sys.path.insert(0, os.path.join(REPO, "scripts", "blender"))
import parts  # noqa: E402
importlib.reload(parts)
from parts import Part, clear_scene, material  # noqa: E402

# name: width (x), length (y), wall height, ridge above the walls, door width, door height
SIZES = {
    "big": (6.0, 8.0, 2.8, 2.1, 3.4, 2.5),
    "small": (4.0, 7.0, 2.6, 1.5, 4.0, 2.2),
}

clear_scene()
mats = {
    "red": material("naust-red", "#b8322a"),
    "wood": material("wood", "#8b6a4c"),
    "trim": material("trim", "#f1ede4"),
    "roof": material("roof", "#2f2c2b", rough=0.95),
    "plinth": material("plinth", "#7d7a74", rough=0.95),
    "glass": material("glass", "#2a3238", rough=0.3),
}


def empty(name, parent=None, location=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.location = location
    e.parent = parent
    bpy.context.scene.collection.objects.link(e)
    return e


def adopt(parts_, parent):
    for p in parts_:
        obj = p.build()
        if obj:
            obj.parent = parent


def naust(key, offset_x):
    w, l, wall, ridge, door_w, door_h = SIZES[key]
    root = empty(f"naust-{key}", location=(offset_x, 0, 0))
    P = {k: Part(f"naust-{key}-{k}", m) for k, m in mats.items()}
    front, back = l / 2, -l / 2

    # Floor planks and a stone plinth down to the uneven rock.
    for i in range(int(l / 0.2)):
        y = back + 0.1 + i * 0.2
        P["wood"].box((0, y, -0.03), (w - 0.1, 0.18, 0.06))
    P["plinth"].box((0, 0, -0.4), (w + 0.16, l + 0.16, 0.74))

    # Walls of vertical boards, with a slight relief so the cladding reads.
    def boards(x0, x1, y, height, z0=0.0):
        n = max(1, round((x1 - x0) / 0.18))
        for i in range(n):
            x = x0 + (i + 0.5) * (x1 - x0) / n
            P["red"].box((x, y, z0 + height / 2), ((x1 - x0) / n - 0.02, 0.08, height))
        P["red"].box(((x0 + x1) / 2, y - 0.03 * (1 if y > 0 else -1), z0 + height / 2), (x1 - x0, 0.04, height))

    boards(-w / 2, w / 2, back + 0.04, wall)                        # back wall
    for side in (-1, 1):                                            # side walls
        n = round(l / 0.18)
        for i in range(n):
            y = back + (i + 0.5) * l / n
            P["red"].box((side * (w / 2 - 0.04), y, wall / 2), (0.08, l / n - 0.02, wall))
        P["red"].box((side * (w / 2 - 0.07), 0, wall / 2), (0.04, l, wall))
    # The front: wall either side of the doors (none when they fill it), a lintel over them.
    side_w = (w - door_w) / 2
    if side_w > 0.05:
        for side in (-1, 1):
            x0, x1 = sorted((side * door_w / 2, side * w / 2))
            boards(x0, x1, front - 0.04, wall)
    P["red"].box((0, front - 0.04, (door_h + wall) / 2), (w, 0.08, wall - door_h))
    # Gable ends, front and back.
    gable = [(-w / 2, wall), (w / 2, wall), (0, wall + ridge)]
    P["red"].prism(gable, back, back + 0.08)
    P["red"].prism(gable, front - 0.08, front)

    # White trim: corner boards, the door frame, barge boards along the gables.
    for sx in (-1, 1):
        for y in (back, front):
            P["trim"].box((sx * w / 2, y, wall / 2), (0.1, 0.1, wall))
        P["trim"].box((sx * (door_w / 2 + 0.03), front + 0.02, door_h / 2), (0.06, 0.05, door_h))
    P["trim"].box((0, front + 0.02, door_h + 0.03), (door_w + 0.12, 0.05, 0.06))

    # The roof: two tarred planes with an overhang, barge boards on the gables, a ridge board.
    slope = math.atan2(ridge, w / 2)
    rafter = math.hypot(ridge, w / 2) + 0.35
    for side in (-1, 1):
        frame = Matrix.Translation((side * (w / 4 + 0.08), 0, wall + ridge / 2 + 0.05)) @ Matrix.Rotation(side * slope, 4, "Y")
        P["roof"].box((0, 0, 0), (rafter, l + 0.6, 0.08), frame)
        for y in (back - 0.3, front + 0.3):
            f2 = Matrix.Translation((side * (w / 4 + 0.06), y, wall + ridge / 2)) @ Matrix.Rotation(side * slope, 4, "Y")
            P["trim"].box((0, 0, 0), (rafter, 0.05, 0.16), f2)
    P["roof"].box((0, 0, wall + ridge + 0.06), (0.16, l + 0.6, 0.1))

    # A small window on the east side.
    wz, wy = wall * 0.6, l * 0.15
    P["glass"].box((w / 2 + 0.005, wy, wz), (0.01, 0.6, 0.45))
    for dz in (-0.25, 0.25):
        P["trim"].box((w / 2 + 0.03, wy, wz + dz), (0.04, 0.72, 0.06))
    for dy in (-0.33, 0.33):
        P["trim"].box((w / 2 + 0.03, wy + dy, wz), (0.04, 0.06, 0.56))
    P["trim"].box((w / 2 + 0.035, wy, wz), (0.03, 0.04, 0.45))

    adopt(P.values(), root)

    # The two door leaves, each an empty on its hinge with the leaf and a white Z brace.
    for side, tag in ((-1, "L"), (1, "R")):
        hinge = empty(f"naust-{key}-door-{tag}", root, (side * door_w / 2, front, 0))
        leaf = Part(f"naust-{key}-door-{tag}-red", mats["red"])
        brace = Part(f"naust-{key}-door-{tag}-trim", mats["trim"])
        cx = -side * door_w / 4
        n = 5
        for i in range(n):
            x = cx + (i - (n - 1) / 2) * (door_w / 2) / n
            leaf.box((x, 0.03, door_h / 2), ((door_w / 2) / n - 0.015, 0.06, door_h - 0.04))
        for z in (0.35, door_h - 0.35):
            brace.box((cx, 0.075, z), (door_w / 2 - 0.12, 0.03, 0.1))
        diag = math.atan2(door_h - 0.7, door_w / 2 - 0.12)
        frame = Matrix.Translation((cx, 0.075, door_h / 2)) @ Matrix.Rotation(-side * diag, 4, "Y")
        brace.box((0, 0, 0), (math.hypot(door_h - 0.7, door_w / 2 - 0.12), 0.03, 0.09), frame)
        adopt([leaf, brace], hinge)
    return root


roots = [naust("big", 0.0), naust("small", 10.0)]
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True)
result = {"out": OUT, "objects": len(bpy.data.objects),
          "triangles": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")}

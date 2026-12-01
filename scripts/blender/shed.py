# The little red toolshed where the breakwater starts, its door towards the gangway's head, with a
# wooden deck on its left out onto the breakwater, a bench and a rack where fishing nets hang to dry.
# Run inside Blender (the Blender MCP runs it with exec); exports assets/models/shed.glb.
#
# Built around its own origin: the middle of the deck's surface. The scene places and turns it
# (SHED in pier/land.js). Blender +y becomes the scene's local -z, the front: the side with the
# shed's door. The deck lies on the shed's left (Blender -x). The sizes must match the walker's in
# pier/pier.js (SHED_DECK and the blockers after it).
import importlib
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

REPO = os.environ.get("ULVANG_REPO", "D:/Code/Ulvang01.github.io")
OUT = os.path.join(REPO, "assets", "models", "shed.glb")
sys.path.insert(0, os.path.join(REPO, "scripts", "blender"))
import parts  # noqa: E402
importlib.reload(parts)
from parts import Part, clear_scene, material  # noqa: E402

# ── Sizes (metres) ────────────────────────────────────────────────────
DECK = (3.2, 3.4)            # deck width (x) and depth (y), its surface at z = 0
SHED = (2.6, 2.2, 2.0)       # shed width, depth, wall height
SHED_X = DECK[0] / 2 + SHED[0] / 2      # the shed stands to the right of the deck
SHED_Y = 0.0
RIDGE = 0.95                 # roof ridge above the walls

clear_scene()
wood = Part("shed-wood", material("wood", "#8b6a4c"))
red = Part("shed-red", material("shed-red", "#b8322a"))
trim = Part("shed-trim", material("trim", "#f1ede4"))
roof = Part("shed-roof", material("roof", "#2f2c2b", rough=0.95))
plinth = Part("shed-plinth", material("plinth", "#7d7a74", rough=0.95))
net = Part("shed-net", material("net", "#2f5d50", rough=0.9))
floats = Part("shed-floats", material("float", "#e8742c", rough=0.6), smooth=True)
buoy = Part("shed-buoy", material("buoy", "#c0302a", rough=0.5), smooth=True)
crate = Part("shed-crate", material("crate", "#2d6fa3", rough=0.6))
rope = Part("shed-rope", material("rope", "#cbb994"), smooth=True)

# ── The deck: planks across on joists, legs down to the uneven rock ──
dw, dd = DECK
for i in range(int(dd / 0.15)):
    y = -dd / 2 + 0.075 + i * 0.15
    wood.box((0, y, -0.02), (dw, 0.13, 0.04))
for x in (-dw / 2 + 0.1, 0, dw / 2 - 0.1):
    wood.box((x, 0, -0.1), (0.08, dd, 0.12))
for x in (-dw / 2 + 0.1, dw / 2 - 0.1):
    for y in (-dd / 2 + 0.1, dd / 2 - 0.1):
        wood.box((x, y, -0.5), (0.1, 0.1, 0.8))

# ── The shed: red board walls on a stone plinth, white corners, a tarred gable roof ──
# Built round x = 0 and moved to its place beside the deck by this frame.
F = Matrix.Translation((SHED_X, 0, 0))
sw, sd, sh = SHED
plinth.box((0, SHED_Y, -0.35), (sw + 0.2, sd + 0.2, 0.7), F)
wood.box((0, SHED_Y, 0.02), (sw, sd, 0.04), F)
# Walls of vertical boards (a slight relief, so the cladding reads).
boards = int(sw / 0.16)
for i in range(boards):
    x = -sw / 2 + 0.08 + i * (sw - 0.16) / (boards - 1)
    red.box((x, SHED_Y - sd / 2 + 0.03, sh / 2), (0.14, 0.06, sh), F)  # back wall
for side in (-1, 1):
    for i in range(int(sd / 0.16)):
        y = SHED_Y - sd / 2 + 0.08 + i * 0.16
        red.box((side * (sw / 2 - 0.03), y, sh / 2), (0.06, 0.14, sh), F)  # side walls
# Front wall either side of the door, the door itself, and the gable ends.
door_w, door_h = 0.9, 1.85
front_y = SHED_Y + sd / 2 - 0.03
for side in (-1, 1):
    w = (sw - door_w) / 2
    red.box((side * (door_w / 2 + w / 2), front_y, sh / 2), (w, 0.06, sh), F)
red.box((0, front_y, (door_h + sh) / 2), (door_w, 0.06, sh - door_h), F)
red.box((0, front_y + 0.02, door_h / 2), (door_w - 0.06, 0.05, door_h - 0.04), F)  # the door
trim.box((0, front_y + 0.05, door_h + 0.03), (door_w + 0.12, 0.04, 0.06), F)
for side in (-1, 1):
    trim.box((side * (door_w / 2 + 0.03), front_y + 0.05, door_h / 2), (0.06, 0.04, door_h), F)
trim.box((0.28, front_y + 0.06, 1.0), (0.06, 0.04, 0.12), F)  # the door handle
gable = [(-sw / 2, sh), (sw / 2, sh), (0, sh + RIDGE)]
red.prism(gable, SHED_Y - sd / 2, SHED_Y - sd / 2 + 0.06, F)
red.prism(gable, SHED_Y + sd / 2 - 0.06, SHED_Y + sd / 2, F)
for side in (-1, 1):                                                             # white corner boards
    for y in (SHED_Y - sd / 2, SHED_Y + sd / 2):
        trim.box((side * sw / 2, y, sh / 2), (0.1, 0.1, sh), F)
# A small window on the east side, white frame and cross.
wy = SHED_Y + 0.1
trim.box((sw / 2 + 0.02, wy, 1.35), (0.04, 0.62, 0.06), F)
trim.box((sw / 2 + 0.02, wy, 0.85), (0.04, 0.62, 0.06), F)
trim.box((sw / 2 + 0.02, wy - 0.28, 1.1), (0.04, 0.06, 0.5), F)
trim.box((sw / 2 + 0.02, wy + 0.28, 1.1), (0.04, 0.06, 0.5), F)
trim.box((sw / 2 + 0.025, wy, 1.1), (0.03, 0.04, 0.5), F)
roof.box((sw / 2 + 0.005, wy, 1.1), (0.01, 0.52, 0.44), F)  # dark glass
# The roof: two sloped planes with an overhang, and white barge boards on the gables.
slope = math.atan2(RIDGE, sw / 2)
rafter = math.hypot(RIDGE, sw / 2) + 0.3
for side in (-1, 1):
    frame = F @ Matrix.Translation((side * (sw / 4 + 0.07), SHED_Y, sh + RIDGE / 2 + 0.04)) @ Matrix.Rotation(side * slope, 4, "Y")
    roof.box((0, 0, 0), (rafter, sd + 0.5, 0.07), frame)
    for y in (SHED_Y - sd / 2 - 0.25, SHED_Y + sd / 2 + 0.25):
        f2 = F @ Matrix.Translation((side * (sw / 4 + 0.05), y, sh + RIDGE / 2)) @ Matrix.Rotation(side * slope, 4, "Y")
        trim.box((0, 0, 0), (rafter, 0.04, 0.14), f2)

# ── A bench at the deck's outer edge, looking out over the breakwater and the bay ──
bx, by = -dw / 2 + 0.35, 0.3
wood.box((bx, by, 0.44), (0.38, 1.5, 0.05))
for y in (by - 0.6, by + 0.6):
    wood.box((bx, y, 0.21), (0.32, 0.06, 0.42))
    wood.box((bx + 0.2, y, 0.62), (0.05, 0.05, 0.4))
wood.box((bx + 0.21, by, 0.78), (0.04, 1.5, 0.16))                              # backrest

# ── The net rack along the deck's back edge: two posts and a bar, a net hung over it to dry ──
ry = -dd / 2 + 0.3
xa, xb = -dw / 2 + 0.35, dw / 2 - 0.35
for x in (xa, xb):
    wood.box((x, ry, 1.0), (0.1, 0.1, 2.0))
wood.box(((xa + xb) / 2, ry, 1.95), (xb - xa + 0.3, 0.08, 0.08))
# The net: mesh lines hanging in a gentle sag on both sides of the bar.
span = xb - xa - 0.2
cols, rows = 13, 9
for side in (-1, 1):
    def point(c, r):
        x = xa + 0.1 + span * c / cols
        drop = 1.55 * r / rows
        sag = 0.12 * math.sin(math.pi * c / cols) * (r / rows)
        out = side * (0.05 + 0.22 * (r / rows) ** 1.5)
        return Vector((x, ry + out, 1.93 - drop - sag))
    for c in range(cols + 1):
        for r in range(rows):
            net.cylinder(point(c, r), point(c, r + 1), 0.006, 4)
    for r in range(rows + 1):
        for c in range(cols):
            net.cylinder(point(c, r), point(c + 1, r), 0.006, 4)
for i in range(8):
    x = xa + 0.2 + i * (xb - xa - 0.4) / 7
    floats.cylinder((x, ry - 0.06, 2.03), (x, ry + 0.06, 2.03), 0.045, 10)
# A buoy hanging from the far post, a fish crate and a coil of rope on the deck.
buoy.cylinder((xa - 0.12, ry + 0.12, 1.15), (xa - 0.12, ry + 0.12, 1.55), 0.13, 14)
trim.cylinder((xa - 0.12, ry + 0.12, 1.3), (xa - 0.12, ry + 0.12, 1.4), 0.135, 14)
rope.cylinder((xa - 0.12, ry + 0.12, 1.55), (xa - 0.02, ry + 0.04, 1.85), 0.01, 6)
crate.box((0.9, dd / 2 - 0.45, 0.16), (0.7, 0.45, 0.32))
crate.box((0.9, dd / 2 - 0.45, 0.3), (0.62, 0.37, 0.02))
for i in range(4):
    r = 0.22 - i * 0.03
    n = 16
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        c = Vector((0.4, -0.3, 0.03 + i * 0.03))
        rope.cylinder(c + Vector((r * math.cos(a0), r * math.sin(a0), 0)), c + Vector((r * math.cos(a1), r * math.sin(a1), 0)), 0.022, 6)

for p in (wood, red, trim, roof, plinth, net, floats, buoy, crate, rope):
    p.build()

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True)
result = {"out": OUT, "triangles": sum(len(o.data.polygons) for o in bpy.data.objects) * 2}

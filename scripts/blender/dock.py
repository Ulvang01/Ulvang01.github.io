# The floating dock at the pier and the gangway down to it, modelled in Blender from code.
# Run inside Blender (the Blender MCP runs it with exec): it clears the scene, builds the
# model at its true place in the pier's coordinates and exports assets/models/dock.glb.
#
# Coordinates: Blender is Z-up. The glTF export turns Blender (x, y, z) into three.js
# (x, z, -y), so Blender +y is the pier's south (towards land) and z is height above the sea.
# The numbers must match GANGWAY in pier/land.js and DECK_Y in pier/pier.js.
import importlib
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

REPO = os.environ.get("ULVANG_REPO", "D:/Code/Ulvang01.github.io")
OUT = os.path.join(REPO, "assets", "models", "dock.glb")

# ── Sizes (metres) ────────────────────────────────────────────────────
DECK_TOP = 0.45                      # float deck surface above the sea
FLOAT_W = 2.4                        # float width
SECTIONS = [(0.6 + i * 3.82, 3.72) for i in range(3)]   # (shore end y, length) per pontoon
GANG_TOP = Vector((0, -6.5, 2.7))    # where the gangway hinges on the rock
GANG_BOTTOM = Vector((0, 0.6, DECK_TOP + 0.06))
GANG_HW = 0.55                       # half width of the walkway

sys.path.insert(0, os.path.join(REPO, "scripts", "blender"))
import parts  # noqa: E402
importlib.reload(parts)
from parts import Part, clear_scene, material  # noqa: E402

clear_scene()
wood = Part("dock-wood", material("wood", "#8b6a4c"))
pontoon = Part("dock-pontoon", material("pontoon", "#2f3336", rough=0.6))
# Metals stay mostly diffuse: the scene has no environment map, so a high metalness renders black.
alu = Part("dock-aluminium", material("aluminium", "#c4c9cd", metal=0.25, rough=0.45))
steel = Part("dock-steel", material("steel", "#a7acaf", metal=0.3, rough=0.45), smooth=True)
grate = Part("dock-grate", material("grate", "#7b8186", metal=0.3, rough=0.55))
rubber = Part("dock-rubber", material("rubber", "#1d1f21", rough=0.9))
concrete = Part("dock-concrete", material("concrete", "#a9a49b", rough=0.95))

# ── The float: three pontoons with plank decks, joined by hinge plates ──
hw = FLOAT_W / 2
for start, length in SECTIONS:
    mid = start + length / 2
    pontoon.box((0, mid, -0.01), (FLOAT_W - 0.1, length - 0.06, 0.68))        # the float body, mostly under water
    for side in (-1, 1):
        alu.box((side * (hw - 0.03), mid, 0.37), (0.06, length, 0.1))          # deck frame
        rubber.box((side * (hw + 0.03), mid, 0.3), (0.06, length - 0.1, 0.16))  # fender strip
    alu.box((0, start + 0.03, 0.37), (FLOAT_W, 0.06, 0.1))
    alu.box((0, start + length - 0.03, 0.37), (FLOAT_W, 0.06, 0.1))
    n = int(length / 0.16)
    for i in range(n):
        y = start + 0.08 + i * (length - 0.16) / (n - 1)
        wood.box((0, y, DECK_TOP - 0.02), (FLOAT_W - 0.14, 0.14, 0.04))       # planks run across
for i in range(len(SECTIONS) - 1):
    joint = SECTIONS[i][0] + SECTIONS[i][1] + 0.05
    for x in (-0.7, 0.7):
        alu.box((x, joint, DECK_TOP + 0.005), (0.34, 0.2, 0.012))              # hinge plate over the gap
# Mooring cleats on the boat side (east, +x), across from the boat's stern and bow cleats
# (the boat lies alongside the outer two pontoons; BOAT in pier/pier.js).
for y in (7.3, 11.3):
    alu.box((hw - 0.16, y, DECK_TOP + 0.04), (0.08, 0.3, 0.05))
    alu.box((hw - 0.16, y, DECK_TOP + 0.015), (0.06, 0.12, 0.03))
# Steel piles that hold the float in place, through guide brackets on the west side.
for y in (2.4, 9.9):
    steel.cylinder((-hw - 0.2, y, -2.5), (-hw - 0.2, y, 3.3), 0.11, 14)
    steel.cylinder((-hw - 0.2, y, 3.3), (-hw - 0.2, y, 3.36), 0.13, 14)
    alu.box((-hw - 0.08, y, 0.36), (0.3, 0.34, 0.1))

# ── The landing on the rock where the gangway hinges ──
concrete.box((0, GANG_TOP.y - 0.85, GANG_TOP.z - 0.09), (1.7, 1.9, 0.18))
alu.cylinder((-0.62, GANG_TOP.y, GANG_TOP.z + 0.02), (0.62, GANG_TOP.y, GANG_TOP.z + 0.02), 0.05, 12)

# ── The gangway: aluminium frame, wooden anti-slip treads, a steel grating down the middle ──
run = GANG_BOTTOM - GANG_TOP
L = run.length
slope = math.atan2(-run.z, run.y)
# Gangway frame: x across, y down the slope, z out of the walking surface.
frame = Matrix.Translation(GANG_TOP) @ Matrix.Rotation(-slope, 4, "X")
for side in (-1, 1):
    alu.box((side * (GANG_HW + 0.03), L / 2, -0.09), (0.06, L, 0.24), frame)       # side beams
alu.box((0, L / 2, -0.03), (GANG_HW * 2, L, 0.02), frame)                          # deck plate
# Grating: longitudinal bars and cross bars, a real open grid.
for i in range(9):
    x = -0.22 + i * 0.055
    grate.box((x, L / 2, 0.0), (0.012, L, 0.035), frame)
for i in range(int(L / 0.09)):
    grate.box((0, 0.05 + i * 0.09, 0.006), (0.45, 0.012, 0.024), frame)
for side in (-1, 1):
    alu.box((side * 0.235, L / 2, 0.0), (0.02, L, 0.04), frame)                    # grating edge
# Treads: wooden cleats across the outer strips, every 30 cm, the steps you climb on.
for i in range(int(L / 0.3)):
    y = 0.15 + i * 0.3
    for side in (-1, 1):
        wood.box((side * 0.395, y, 0.0), (0.3, 0.06, 0.04), frame)
# Handrails: posts square to the walkway, a top rail and a knee rail.
posts = int(L / 1.25) + 1
for side in (-1, 1):
    x = side * (GANG_HW + 0.03)
    for i in range(posts):
        y = 0.1 + i * (L - 0.2) / (posts - 1)
        alu.cylinder((x, y, 0.0), (x, y, 0.95), 0.022, 8, frame)
    alu.cylinder((x, 0.05, 0.95), (x, L - 0.05, 0.95), 0.025, 10, frame)
    alu.cylinder((x, 0.1, 0.5), (x, L - 0.1, 0.5), 0.018, 8, frame)
# Rollers at the foot, so the gangway rides on the float as it rises and falls.
for x in (-0.45, 0.45):
    rubber.cylinder((x - 0.05, L - 0.12, -0.17), (x + 0.05, L - 0.12, -0.17), 0.07, 12, frame)

for part in (wood, pontoon, alu, steel, grate, rubber, concrete):
    part.build()

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True)
result = {"out": OUT, "length": L, "slope_deg": math.degrees(slope),
          "triangles": sum(len(o.data.polygons) for o in bpy.data.objects) * 2}

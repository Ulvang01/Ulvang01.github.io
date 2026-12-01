# The boat moored alongside the pier: a small open centre-console boat. White hull with a dark band,
# a console with a windscreen and wheel, a seat with a bolster behind it, rails round the bow, and an
# outboard on the transom. Run inside Blender (the Blender MCP runs it with exec); exports
# assets/models/boat.glb.
#
# Built round its own origin, about the height of the gunwale amidships; Blender +y is the bow and
# becomes the scene's local -z, the way the boat points. The numbers the scene leans on must match
# pier/pier.js: the floor at FLOOR (where he lands stepping aboard, about 1.4 m aft of the middle),
# and the two cleats on the port side, stern and bow, which the mooring lines run to (CLEAT, BOW_CLEAT).
import importlib
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

REPO = os.environ.get("ULVANG_REPO", "D:/Code/Ulvang01.github.io")
OUT = os.path.join(REPO, "assets", "models", "boat.glb")
sys.path.insert(0, os.path.join(REPO, "scripts", "blender"))
import parts  # noqa: E402
importlib.reload(parts)
from parts import Part, clear_scene, material  # noqa: E402

STERN, BOW = -2.5, 2.7       # y of the transom and the stem
BEAM = 1.0                   # half the beam
FLOOR = -0.15                # the cockpit floor
CASTING = 0.06               # the raised deck in the bow
CASTING_FROM = 1.25
FORE = BOW - 0.95            # where the foredeck covers the bow
CLEAT = (-0.86, -2.15)       # x, y of the port stern cleat (see pier.js)
BOW_CLEAT = (-0.62, 1.9)     # x, y of the port bow cleat (see pier.js)

clear_scene()
white = Part("boat-white", material("hull-white", "#f2f1ec", rough=0.4))
band = Part("boat-band", material("hull-band", "#3b4146", rough=0.4))
liner = Part("boat-liner", material("liner", "#ebe9e3", rough=0.6))
floor = Part("boat-floor", material("floor", "#d6d3cc", rough=0.9))
steel = Part("boat-steel", material("steel", "#cfd4d8", metal=0.3, rough=0.3), smooth=True)
black = Part("boat-black", material("black", "#1e2023", rough=0.5))
cushion = Part("boat-cushion", material("cushion", "#2a2c2f", rough=0.8), smooth=True)
glass = Part("boat-glass", material("glass", "#b4c7d2", rough=0.08))
motor = Part("boat-motor", black.mat, smooth=True)   # the outboard's rounded cowling


def station(y):
    """Half beam, gunwale height and keel depth at y along the boat."""
    t = (y - STERN) / (BOW - STERN)
    fwd = max(0.0, (t - 0.55) / 0.45)
    b = BEAM * math.sqrt(max(0.0, 1 - fwd * fwd))
    g = 0.27 + 0.2 * fwd ** 2
    k = -0.55 + 0.42 * max(0.0, (t - 0.7) / 0.3) ** 1.5
    return max(b, 0.015), g, k


def section(y):
    b, g, k = station(y)
    chine = min(k + 0.17, g - 0.44)
    half = [(b, g), (b * 0.995, g - 0.18), (b * 0.97, g - 0.42), (b * 0.86, chine), (0.0, k)]
    return [(-x, z) for x, z in half] + [(x, z) for x, z in reversed(half[:-1])]


# The hull: a loft of sections from the transom to the stem, each band of faces in its colour.
N = 28
ys = sorted({round(STERN + (BOW - STERN) * (i / N) ** 0.9, 4) for i in range(N + 1)} | {FORE})
N = len(ys) - 1
rings = [section(y) for y in ys]
SEG_PART = [white, band, white, white, white, white, band, white]
for i in range(N):
    for j in range(len(rings[0]) - 1):
        (x0, z0), (x1, z1) = rings[i][j], rings[i][j + 1]
        (x2, z2), (x3, z3) = rings[i + 1][j + 1], rings[i + 1][j]
        p = SEG_PART[j]
        base = len(p.verts)
        p.verts += [Vector((x0, ys[i], z0)), Vector((x1, ys[i], z1)), Vector((x2, ys[i + 1], z2)), Vector((x3, ys[i + 1], z3))]
        p.faces.append((base, base + 3, base + 2, base + 1))
# The transom: a flat face closing the stern.
base = len(white.verts)
white.verts += [Vector((x, STERN, z)) for x, z in rings[0]]
white.faces.append(tuple(base + i for i in range(len(rings[0]))))

# Inside: the liner down from the gunwale to the floor, a cap along the gunwale, the floors.
for i in range(N):
    if ys[i + 1] > FORE + 1e-6:
        break
    seg = []
    for y in (ys[i], ys[i + 1]):
        b, g, _ = station(y)
        f = CASTING if y > CASTING_FROM else FLOOR
        seg.append((y, b, g, f))
    for side in (-1, 1):
        (ya, ba, ga, fa), (yb, bb, gb, fb) = seg
        pa = [Vector((side * ba, ya, ga)), Vector((side * (ba - 0.08), ya, ga - 0.02)), Vector((side * (ba - 0.1), ya, fa))]
        pb = [Vector((side * bb, yb, gb)), Vector((side * (bb - 0.08), yb, gb - 0.02)), Vector((side * (bb - 0.1), yb, fb))]
        for part, k in ((white, 0), (liner, 1)):
            base = len(part.verts)
            part.verts += [pa[k], pa[k + 1], pb[k + 1], pb[k]]
            part.faces.append((base, base + 1, base + 2, base + 3) if side > 0 else (base, base + 3, base + 2, base + 1))
    (ya, ba, _, fa), (yb, bb, _, fb) = seg
    base = len(floor.verts)
    floor.verts += [Vector((-(ba - 0.1), ya, fa)), Vector((ba - 0.1, ya, fa)), Vector((bb - 0.1, yb, fb)), Vector((-(bb - 0.1), yb, fb))]
    floor.faces.append((base, base + 1, base + 2, base + 3))
# The foredeck: a crowned cap over the bow from FORE to the stem, with a bulkhead below its edge.
for i in range(N):
    if ys[i] < FORE - 1e-6:
        continue
    a, c = station(ys[i]), station(ys[i + 1])
    pa = [Vector((-a[0], ys[i], a[1])), Vector((0, ys[i], a[1] + 0.04)), Vector((a[0], ys[i], a[1]))]
    pc = [Vector((-c[0], ys[i + 1], c[1])), Vector((0, ys[i + 1], c[1] + 0.04)), Vector((c[0], ys[i + 1], c[1]))]
    for k in range(2):
        base = len(white.verts)
        white.verts += [pa[k], pa[k + 1], pc[k + 1], pc[k]]
        white.faces.append((base, base + 1, base + 2, base + 3))
fb, fg, _ = station(FORE)
liner.box((0, FORE - 0.015, (CASTING + fg) / 2), (2 * (fb - 0.08), 0.03, fg - CASTING))
b, g, _ = station(CASTING_FROM)
liner.box((0, CASTING_FROM, (FLOOR + CASTING) / 2), (2 * (b - 0.1), 0.03, CASTING - FLOOR))      # the step up to the bow deck
liner.box((0, STERN + 0.08, (FLOOR + 0.27) / 2), (2 * (BEAM - 0.1), 0.1, 0.27 - FLOOR))          # inside of the transom
liner.box((0, STERN + 0.42, FLOOR + 0.16), (2 * (BEAM - 0.12), 0.5, 0.32))                         # the aft bench
liner.box((0, STERN + 0.42, FLOOR + 0.33), (2 * (BEAM - 0.14), 0.46, 0.03))

# The console: a white box with a dark dash, a windscreen in a steel frame, and the wheel.
CY, CW, CD, CH = 0.25, 0.66, 0.62, 0.95
liner.box((0, CY, FLOOR + CH / 2), (CW, CD, CH))
black.box((0, CY - 0.1, FLOOR + CH + 0.01), (CW - 0.06, 0.34, 0.02))
tilt = Matrix.Translation((0, CY + 0.18, FLOOR + CH + 0.22)) @ Matrix.Rotation(0.35, 4, "X")   # leans back
glass.box((0, 0, 0), (CW - 0.06, 0.015, 0.46), tilt)
for x in (-CW / 2, CW / 2):
    a = tilt @ Vector((x, 0, -0.23))
    c = tilt @ Vector((x, 0, 0.25))
    steel.cylinder(a, c, 0.014, 8)
    steel.cylinder(c, tilt @ Vector((x * 0.4, 0, 0.32)), 0.014, 8)
steel.cylinder(tilt @ Vector((-CW / 2 * 0.4, 0, 0.32)), tilt @ Vector((CW / 2 * 0.4, 0, 0.32)), 0.014, 8)
wheel_c = Vector((0.12, CY - CD / 2 - 0.1, FLOOR + CH - 0.1))
wheel = Matrix.Translation(wheel_c) @ Matrix.Rotation(-0.5, 4, "X")       # its top tipped towards the console
for k in range(14):
    a0, a1 = 2 * math.pi * k / 14, 2 * math.pi * (k + 1) / 14
    black.cylinder(wheel @ Vector((0.16 * math.cos(a0), 0, 0.16 * math.sin(a0))),
                   wheel @ Vector((0.16 * math.cos(a1), 0, 0.16 * math.sin(a1))), 0.016, 6)
black.cylinder(wheel @ Vector((0, 0, 0)), wheel @ Vector((0, 0.1, 0)), 0.03, 8)

# The seat behind the console: a white base, a dark cushion, a bolster to lean on.
SY = -0.55
liner.box((0, SY, FLOOR + 0.22), (0.6, 0.5, 0.44))
cushion.box((0, SY, FLOOR + 0.49), (0.6, 0.46, 0.1))
cushion.cylinder((-0.3, SY - 0.2, FLOOR + 0.92), (0.3, SY - 0.2, FLOOR + 0.92), 0.1, 14)
for x in (-0.18, 0.18):
    steel.cylinder((x, SY - 0.2, FLOOR + 0.5), (x, SY - 0.2, FLOOR + 0.82), 0.015, 8)

# Rails: round the bow (the pulpit) on posts, and short ones aft on either side.
RAIL = 0.26
def rail(y0, y1, n, close=False):
    pts = {side: [] for side in (-1, 1)}
    for i in range(n + 1):
        y = y0 + (y1 - y0) * i / n
        b, g, _ = station(y)
        for side in (-1, 1):
            pts[side].append(Vector((side * max(b - 0.05, 0.03), y, g + RAIL)))
    for side in (-1, 1):
        for a, c in zip(pts[side], pts[side][1:]):
            steel.cylinder(a, c, 0.014, 8)
        for i in range(0, n + 1, 2):
            if close and i == n:
                continue
            p = pts[side][i]
            steel.cylinder(p, p - Vector((0, 0, RAIL)), 0.012, 8)
    if close:
        steel.cylinder(pts[-1][-1], pts[1][-1], 0.014, 8)
        steel.cylinder((pts[-1][-1] + pts[1][-1]) / 2, (pts[-1][-1] + pts[1][-1]) / 2 - Vector((0, 0, RAIL)), 0.012, 8)
rail(0.7, BOW - 0.25, 8, close=True)
rail(-2.25, -1.3, 2)

# Cleats at the stern corners and on the bow.
for x, y in (CLEAT, (-CLEAT[0], CLEAT[1]), BOW_CLEAT, (-BOW_CLEAT[0], BOW_CLEAT[1])):
    _, g, _ = station(y)
    steel.box((x, y, g + 0.03), (0.04, 0.16, 0.04))

# The outboard on the transom: cowling, a leg down into the water, a cavitation plate, a propeller.
OY = STERN - 0.28
# The cowling: rounded, narrower at the top, a little longer than it is wide.
for z, r, ln in ((0.5, 0.17, 0.5), (0.62, 0.19, 0.54), (0.74, 0.18, 0.52), (0.84, 0.14, 0.46)):
    motor.cylinder((0, OY - ln / 2, z), (0, OY + ln / 2, z), r, 16)
black.box((0, OY + 0.03, 0.38), (0.24, 0.36, 0.16))                        # the lower cowl
black.box((0, STERN - 0.06, 0.3), (0.2, 0.14, 0.24))                       # the bracket on the transom
black.box((0, OY + 0.05, 0.05), (0.13, 0.24, 0.9))                         # the leg
black.box((0, OY + 0.05, -0.32), (0.3, 0.36, 0.025))                       # the plate
black.cylinder((0, OY - 0.08, -0.46), (0, OY + 0.18, -0.46), 0.06, 10)     # the gearcase
for k in range(3):
    a = 2 * math.pi * k / 3
    black.box((0.1 * math.cos(a), OY - 0.12, -0.46 + 0.1 * math.sin(a)), (0.16, 0.02, 0.07))

for p in (white, band, liner, floor, steel, black, cushion, glass, motor):
    p.build()

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True)
result = {"out": OUT, "triangles": sum(sum(len(f.vertices) - 2 for f in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")}

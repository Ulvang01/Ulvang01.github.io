---
name: scene-art
description: Art direction and performance budget for the 3D pier and world. Use when modelling, lighting, shading or optimising anything rendered with three.js, or reviewing how a scene looks or performs.
---

# Scene art

The pier and the world are one place: an invented, stylized version of the **cabin place** by the Ulvang fjord near Sandnessjøen. Reference photos live in `reference/`; look at them before modelling anything new.

## Look

- **Smooth low-poly**: low polygon counts with smooth shading, so silhouettes are simple but surfaces read soft. Faceted flat shading is reserved for small hard things (rocks, roofs) where a crisp edge is the point. Sharp creases come from split normals on purpose, never from leaving everything flat-shaded.
- **What the cabin place looks like**: deep blue fjord, bright meadow green and tall grass, rowan and birch, small red boathouses (naust), a stone breakwater of piled rock, a white house, granite mountains under big summer clouds. **Landmarks** on the horizon: Dønnamannen, Reinesaksla and the Seven Sisters.
- **Day and Night**: the scene follows the site's mood. Day is a clear midday; Night is a late-August night with warm pier lights and the breakwater as a dark silhouette. Lighting is live (not baked) so both moods come from one scene.
- **One light source** per mood, matching the UI's shadow direction (see `ui-craft`, solid drawing).
- Haze and fog do the work of distance: far land fades into silhouettes, which keeps draw distance cheap.

## The pier as built

The pier and the family land around it follow the real place: `pier/land.js` holds the shapes traced from `reference/cabin-place-family-land.webp` (coast, beach, breakwater, family land) and turns map pixels into metres. North is -z; the map is squeezed so pier to cabin is about 40 seconds at a jog. Reinesaksla stands to the north across Ulvangsfjorden, Dønnamannen to the west, the Seven Sisters far across the deep fjord to the south, low on the horizon (a long flat ridge, then seven jagged peaks to the west, faceted rock); the seated view looks north.

`pier/pier.js` composes the scene: palette read from the CSS tokens (so Day/Night come from `css/tokens.css`), smooth-shaded MeshStandardMaterial, faceted rocks, one shadow-casting light whose shadow follows the character. The laptop's screen is a hole in the WebGL picture (a `NoBlending` mesh with alpha 0) over a CSS3D iframe of `/simple/`, so the page on the screen is live. Choices are the real `<a>` links from the page, positioned over the laptop and the boat while seated, and tucked into the corner card while walking. Phones (portrait) get their own seated camera poses.

The pier is a floating dock of three pontoons with a gangway (wooden treads, a steel grating down the middle) from a concrete landing on the rock. Moored alongside the dock's outer end, against its fenders with a bow and a stern line, lies a small open centre-console boat (`boat.glb`): white hull with a dark band, a console with windscreen and wheel, a bolster seat, rails round the bow, an outboard on the transom. The table with the laptop stands partway out the dock, so from the bench the boat lies ahead and to the right. East of it lies a small harbour basin: a rock wall on its south side, a long point of bare rock (berg) that shelters it from the bay, and at its end a gentle gravel beach running down into the water. Past the point, the north shore is a tall bank of rock above the bay. The rock round the harbour and along the shore past the naust stands about 2.7 m above the sea with a short drop to the water; the breakwater is a 3 m ridge of granite boulders you can walk out on. Slabs break through the bare rock and boulders lie at the water's edge (scattered from `rocks.glb` as instances, one draw call per shape). Where the breakwater starts, just west of the gangway's head, stands a little red toolshed on a stone plinth, parallel to the breakwater's start with its door to the east, and a deck on its left running out along the breakwater, a bench looking out and a net rack. Three red naust stand along the shore (`naust.glb`, one script, a big and a small size): the big one and a small one behind the cove, closed: the big one set back into the rock with its doors to the gravel yard and the track up to the road, the small one with its doors to the cove beach; the third, further on, stands open with a slipway down the rock into the water, and holds the projects.

The county road Fv213 runs along the spine of the strip as on the map (asphalt, white edge lines), and a gravel track runs from it down to the gangway's head. Roads are flat strips cut into the height function at a smoothed height along their line, with the scene laying a mesh just above each; a later road takes an earlier one's height where they meet. Between the two lines Christoffer drew on the map, east of the harbour, the land climbs a gentle 4 m and stays up beyond; the shore keeps its own height.

**Models** come from Blender ([ADR 0003](../../../docs/adr/0003-models-built-in-blender-from-scripts.md)): each is a script in `scripts/blender/` that builds the model at its true place in the pier's coordinates and exports `assets/models/<name>.glb`. Run one through the Blender MCP with `exec(open(path).read())`; never reset Blender to factory settings from a script, which unloads the MCP add-on. Blender is Z-up: Blender (x, y, z) becomes three.js (x, z, -y), so Blender +y is south. Join parts by material (one mesh per material, one draw call each), name materials so code can swap them (`wood` follows the mood), and keep metalness at 0.3 or below: the scene has no environment map, so metal renders black. The naust's door leaves are their own nodes on their hinges, so the scene can swing them open. Scripts share their helpers (materials, `Part`, a fresh scene) through `scripts/blender/parts.py`. A model is built either at its true place (the dock) or round its own origin and placed by `pier/land.js` (the shed, `SHED`); repeated shapes (rocks) are exported side by side and instanced by the scene. Vertex colours go into a byte colour layer as sRGB values: the exporter makes them linear, so converting first darkens them twice. Numbers a model shares with the walker live once in `pier/land.js` (`GANGWAY`) and are copied into the script with a note.

Shared parts live in `js/scene/` for the world to reuse: the character rig, the walker (height function, platforms and 2D blockers instead of a physics engine; a jump may land on anything up to a step above the feet), input (keys, drag, thumb joystick) and finds (prompt, panel, find list). The sky and water still live in `pier.js`; they move to `js/scene/` when `/world/` needs them.

## Budget

Measured on the test scene (`prototypes/helgeland-test/`): about 11 draw calls and 140k triangles held 144fps on a desktop RTX 4070. Phones are untested; treat these as ceilings until they are:

- Under ~150 draw calls; repeated things (rocks, grass clumps, boathouses) are instanced.
- A few hundred thousand triangles at most.
- First frame fast, the **postcard** shown before it; heavy assets stream in after.
- Pixel ratio capped (1–2 by quality tier) and quality steps down automatically when frames run slow.
- Models as glTF from the Blender scripts; compress (Draco or meshopt, both in Blender's exporter) once they grow past a few hundred kB. Textures as KTX2. The site itself stays build-free.

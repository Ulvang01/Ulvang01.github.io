---
name: scene-art
description: Art direction and performance budget for the 3D pier and world. Use when modelling, lighting, shading or optimising anything rendered with three.js, or reviewing how a scene looks or performs.
---

# Scene art

The pier and the world are one place: an invented, stylized version of the **cabin place** by the Ulvang fjord near Sandnessjøen. Reference photos live in `reference/`; look at them before modelling anything new.

## Look

- **Smooth low-poly**: low polygon counts with smooth shading, so silhouettes are simple but surfaces read soft. Faceted flat shading is reserved for small hard things (rocks, roofs) where a crisp edge is the point. Sharp creases come from split normals on purpose, never from leaving everything flat-shaded.
- **What the cabin place looks like**: deep blue fjord, bright meadow green and tall grass, rowan and birch, small red boathouses (naust), a stone breakwater of piled rock, a white house, granite mountains under big summer clouds. **Landmarks** on the horizon: Dønnamannen and Reinesaksla.
- **Day and Night**: the scene follows the site's mood. Day is a clear midday; Night is a late-August night with warm pier lights and the breakwater as a dark silhouette. Lighting is live (not baked) so both moods come from one scene.
- **One light source** per mood, matching the UI's shadow direction (see `ui-craft`, solid drawing).
- Haze and fog do the work of distance: far land fades into silhouettes, which keeps draw distance cheap.

## The pier as built

The pier and the family land around it follow the real place: `pier/land.js` holds the shapes traced from `reference/cabin-place-family-land.webp` (coast, beach, breakwater, family land) and turns map pixels into metres. North is -z; the map is squeezed so pier to cabin is about 40 seconds at a jog. Reinesaksla stands to the north across Ulvangsfjorden, Dønnamannen to the west, mountains across the deep fjord to the south; the seated view looks north.

`pier/pier.js` composes the scene: palette read from the CSS tokens (so Day/Night come from `css/tokens.css`), smooth-shaded MeshStandardMaterial, faceted rocks, one shadow-casting light whose shadow follows the character. The laptop's screen is a hole in the WebGL picture (a `NoBlending` mesh with alpha 0) over a CSS3D iframe of `/simple/`, so the page on the screen is live. Choices are the real `<a>` links from the page, positioned over the laptop and the boat while seated, and tucked into the corner card while walking. Phones (portrait) get their own seated camera poses.

The pier is a floating dock of three pontoons with a gangway (wooden treads, a steel grating down the middle) from a concrete landing on the rock. The rock round the harbour stands about 2.7 m above the sea with a short drop to the water; the breakwater is a 3 m ridge you can walk out on.

**Models** come from Blender ([ADR 0003](../../../docs/adr/0003-models-built-in-blender-from-scripts.md)): each is a script in `scripts/blender/` that builds the model at its true place in the pier's coordinates and exports `assets/models/<name>.glb`. Run one through the Blender MCP with `exec(open(path).read())`; never reset Blender to factory settings from a script, which unloads the MCP add-on. Blender is Z-up: Blender (x, y, z) becomes three.js (x, z, -y), so Blender +y is south. Join parts by material (one mesh per material, one draw call each), name materials so code can swap them (`wood` follows the mood), and keep metalness at 0.3 or below: the scene has no environment map, so metal renders black. Numbers a model shares with the walker live once in `pier/land.js` (`GANGWAY`) and are copied into the script with a note.

Shared parts live in `js/scene/` for the world to reuse: the character rig, the walker (height function, platforms and 2D blockers instead of a physics engine), input (keys, drag, thumb joystick) and finds (prompt, panel, find list). The sky and water still live in `pier.js`; they move to `js/scene/` when `/world/` needs them.

## Budget

Measured on the test scene (`prototypes/helgeland-test/`): about 11 draw calls and 140k triangles held 144fps on a desktop RTX 4070. Phones are untested; treat these as ceilings until they are:

- Under ~150 draw calls; repeated things (rocks, grass clumps, boathouses) are instanced.
- A few hundred thousand triangles at most.
- First frame fast, the **postcard** shown before it; heavy assets stream in after.
- Pixel ratio capped (1–2 by quality tier) and quality steps down automatically when frames run slow.
- Models as glTF from the Blender scripts; compress (Draco or meshopt, both in Blender's exporter) once they grow past a few hundred kB. Textures as KTX2. The site itself stays build-free.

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

`pier/pier.js` is one module: palette read from the CSS tokens (so Day/Night come from `css/tokens.css`), smooth-shaded MeshStandardMaterial, faceted rocks, one shadow-casting light. The laptop's screen is a hole in the WebGL picture (a `NoBlending` mesh with alpha 0) over a CSS3D iframe of `/simple/`, so the page on the screen is live. Choices are the real `<a>` links from the page, positioned over the laptop and the boat each frame. Phones (portrait) get their own camera poses.

## Budget

Measured on the test scene (`prototypes/helgeland-test/`): about 11 draw calls and 140k triangles held 144fps on a desktop RTX 4070. Phones are untested; treat these as ceilings until they are:

- Under ~150 draw calls; repeated things (rocks, grass clumps, boathouses) are instanced.
- A few hundred thousand triangles at most.
- First frame fast, the **postcard** shown before it; heavy assets stream in after.
- Pixel ratio capped (1–2 by quality tier) and quality steps down automatically when frames run slow.
- Models as compressed glTF, textures as KTX2. Compression is a dev-time step; the site itself stays build-free.

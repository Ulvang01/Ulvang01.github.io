# The world: concept draft

Status: agreed 2026-11-30, with the decisions in section 8. Building in the order of section 7; step 1 is built. Words follow [GLOSSARY.md](../../GLOSSARY.md).

## 1. The core idea

The **pier** stops being a menu and becomes the first few metres of a place. The **visitor** still arrives seated at the laptop with the same two choices, but can now stand up and walk the **cabin place**: harbour, boathouse, road, meadow, cabin. The **content** is found there as ordinary things lying around. The boat then leads out to the **world**, a compressed Helgeland archipelago whose job is to be fun to sail and to show what a browser can do; it adds places and play, never content that exists nowhere else.

**Recommended structure: two 3D pages.**

- `/` is the pier *and* the land around it. First frame is today's view. **Sit down** and **set sail** stay as the two choices. Standing up is not a third choice: it is movement, offered by a quiet hint ("or stand up and look around") and triggered by any movement input.
- **Sit down** works from anywhere: the choice (or the bench, when near) walks the **character** back and plays the existing **step in**. The laptop keeps its live screen.
- **Set sail** is unchanged from the bench (the 4s walk). When already walking, stepping onto the boat plays only the boarding.
- The **postcard** is unchanged: same illustration, same two buttons.
- `/world/` is the archipelago, entered aboard the boat in the same harbour, seen from the water.

**Alternative, not recommended:** leave the pier as it is and make the land the first **zone** of `/world/`. It is less work on the pier, but it keeps the abrupt jump Christoffer wants gone, and puts walking behind a page load.

## 2. The land

*(Proposed term)* **Find**: a thing in the land or the world that holds one piece of content (a project, a role). *(Proposed term)* **Panel**: the calm HTML card that opens when a find is used.

### Layout

**Superseded by Christoffer's call:** the land follows the real shape of the **family land** (circled in `reference/cabin-place-family-land.webp`): a strip running south-west to north-east with the road along it, the pier and breakwater at the west end, the beach and tidal flats in the bay to the north-west, the meadow to the north-east, and the cabin just south-east of the road above the deep fjord. Every cabin and naust inside the line belongs to the family; that is where the walk is. Reinesaksla stands to the north across Ulvangsfjorden, and Dønnamannen is visible to the west, out the fjord. The world map (https://claude.ai/artifact/9rqPBJQxkPf5afZraQFt8s) draws both sheets. The sketch below is the first draft.

Mapped from the satellite view, north up, compressed to about 260 m × 110 m (the real distance from pier to cabin is about 450 m; here it is about 150 m, 40 seconds at a jog). The land is a strip of peninsula: shallow turquoise bay to the north, deep dark fjord to the south, the road along the spine.

```
 N        shallow bay (turquoise)          tidal flats   skerry
          ~~~~~~~~~~~~~~~~~~~~~~~~~~~~   . . . . . . . .  o
   breakwater ╮                        rocky shore
      pier ║  │ boathouse   white house        meadow + flagpole
   harbour ╚══╯ ▓ mailbox      ░
 ───bridge────────────road──────────┬─signpost──────────road ends in haze
   (closed, haze)      birch wood   │driveway
                                    ▓ cabin, woodpile, veranda
          rocky south shore, bench looking at the deep fjord
 S        deep fjord (dark blue), Dønnamannen across the water
```

Changes from the pier as built: the breakwater moves in to wrap the pier, as in reality (today it sits far out), and the land grows east and south. Edges are closed softly: the bridge to the west is fenced with a roadworks sign, the road east fades into fog, the woods thicken.

### What lives where

| Where | Content | Diegetic form |
|---|---|---|
| Pier | everything | The laptop (**sit down**). Unchanged. |
| Harbour | contact, links | A mailbox where the gravel track meets the pier. Contact lives at the **harbour** on the simple page too, so the word means the same thing in both places. |
| Boathouse | **projects** | Five objects on the workbench and walls, doors open to the water. Featured ones sit in the doorway light: *This site* is a small model of the pier in a bottle; *Color Ocean* a row of paint tins in a gradient; *Game finder* a stack of board games; *Wake Up* an old CRT with an alarm clock on top; *Hotline Fana* a red telephone. |
| Signpost at the driveway | **roles** | A road signpost with one arm per role, pointing the true compass direction: "Trondheim 63°26′N", "Mosjøen 65°50′N" (the data already has the coordinates). It also says, without a word of copy, that he is from Mosjøen and not from here. |
| Cabin veranda | **profile**, **education** | The *hyttebok* (cabin guest book) on the veranda table holds the about text, languages and merits. Three books on the windowsill are the three courses of study. No interior. |
| Woodpile by the cabin | **skill groups** | Five stacks of firewood under a lean-to, one per skill group; within a stack each skill is a column whose height is its level. A bar chart that belongs in a Norwegian yard. |
| Meadow, shores, wood | nothing | Space, grass in the wind, **secrets**. Not every metre should talk. |

Eleven finds in five clusters, which stays inside Miller's law per cluster.

### How text is shown

In-world text is limited to a name: a short label over the find (the same projected HTML label the choices use today, so it is real text). Everything longer goes in the panel: HTML rendered from `data/` through `js/content.js`, bottom sheet on phones, side card on desktop, in the simple page's type and tokens. The scene dims and holds still while it is open (staging). Each panel links to the same item on the simple page. No paragraphs on textures: they blur and no screen reader can read them.

## 3. Movement and camera

**Controls**

- Keyboard: WASD or arrows to move, Shift to sprint, Space to jump (or to stand up from the bench), E or Enter to use the nearest find, Esc to close a panel, C for **camera mode**, M to toggle mouse look.
- Mouse: drag to look. No pointer lock by default (it traps people); first person may request it on click and releases on Esc. Clicking a find walks the character to it and opens it.
- Touch: a thumb joystick that appears where the left thumb lands (pushed past its ring, it sprints), a jump button above the card on the right, drag anywhere else to turn the camera, and one large prompt button bottom-right when a find is in reach. Tapping a find walks there. Third person only, as today.

**Collision and terrain, kept simple.** No physics engine and no raycasts against meshes. The land is a height function `heightAt(x, z)`, the same one that builds the mesh, so the character's feet read it directly. Flat platforms (pier deck, veranda, boat deck) are rectangles that override the height. Blockers are 2D circles and oriented boxes (trees, rocks, walls), resolved by pushing the character out. Water is a blocker wherever the ground is below the waterline. The third-person camera sits on a spring behind the character and lifts if `heightAt` under it is higher than it is.

**Prompts.** One at a time (Hick's law): the nearest find within about 3 m shows its label and the key or button. Nothing else on the HUD except mood, camera mode, and the two choices tucked into a corner.

**Accessibility**

- *(Proposed term)* **Find list**: a real `<nav>` listing every find, reachable by Tab and from a visible button. Focusing an item turns the camera to it; Enter walks the character there and opens the panel. This makes the whole land usable with a keyboard or a screen reader without steering.
- Reduced motion: no head bob or camera sway, auto-walks become a short fade to the destination, the mood change cuts.
- "Simple page" is always one Tab and one tap away, in every state, on both 3D pages.
- Arrivals and finds are announced through the existing `role="status"` element.

## 4. The boat world

**What it is.** A Helgeland of the mind, about 2.5 km across (three minutes edge to edge at full throttle), with the real geography bent until every **landmark** is in sight of another: the cabin place and Dønnamannen at the centre; the Seven Sisters as a wall to the east; Vefsnfjorden cutting inland behind them to Mosjøen and the smelter; Torghatten alone to the south; a lighthouse on a skerry to the west with the open sea, Træna and Lovund as silhouettes beyond it; the Helgeland bridge as a gate you sail under.

**What you do.** Steer the boat. Each **zone** has a quay; coming alongside slows the boat, swings the camera round the place and offers its find. The zones tell *where*, not *what*: Mosjøen holds the two roles and the school that happened there, with the anode furnace glowing at Night; the southern sea mark points to Trondheim and holds the current role and NTNU; the lighthouse holds contact. All of it is also ashore and on the simple page.

*(Proposed term)* **Charting**: the world starts as an empty **chart** (the placeholder page already says "still being charted"). Each zone visited is inked onto a chart overlay in the simple page's style, kept in `localStorage`. It is the only goal, and it ties the two looks together.

**Worth doing in plain three.js**

- **Water with real shape.** Three or four summed Gerstner waves in the vertex shader, with the same function in JS so the boat floats on what you see: sample four hull points for heave, pitch and roll. This is the single biggest "this is a browser?" effect.
- **Turquoise shallows and shore foam** from one small baked depth texture per island chunk (rendered once from the height function). The bay's colour is the place's signature.
- **Wake.** A fading ribbon mesh behind the boat first; later a 256² ping-pong render target for foam that interacts with shores.
- **One wind.** A single wind uniform drives grass blades (instanced, bent in the vertex shader), flags, tree crowns and the chop direction. Cheap, and it makes everything feel like one weather.
- **Mood as a transition.** The switch becomes a two-second sunset: uniforms lerp, windows and the lighthouse come on, stars fade in.
- **The archipelago is code, not downloads.** Islands are height functions plus prop lists, a few kilobytes each. Far away an island is a fogged silhouette of a few hundred triangles; within range its full mesh and instances are generated in slices between frames (a module Worker if that is not enough). No loading screen after the first.
- **Instanced life.** Gulls, eiders, one sea eagle: instanced meshes with shader-animated wings.
- **Sound, opt-in.** Synthesized with Web Audio (filtered noise, an oscillator engine), so no audio files. Off until asked for.

**Avoid**

- Planar reflections and refraction passes (they draw the scene twice); the current fresnel sky tint is enough.
- A post-processing chain; at most a cheap bloom at Night on the high tier.
- A physics library, a weather system, WebGPU, multiplayer, heavy glTF assets, world-wide shadows (one small cascade follows the camera).
- Leaving the boat on islands in the first versions.

## 5. Fun things and secrets

1. **The tide follows the mood.** At Night the tide is out: the flats north-east of the harbour dry and the character can walk to a skerry that is water by Day. One uniform and one threshold in the walkable test.
2. **Torghatten's hole.** There is one spot on the water where the sun (the moon at Night) shines straight through the mountain. Sit in it and the beam lights the boat.
3. **The Seven Sisters answer.** Sound the horn in front of them and the seven peaks light up in turn, like an echo you can see.
4. **The minibank.** An ATM standing alone on a skerry, far from anything, as a nod to Tieto's Banktech ATM section. Using it gets "Out of service. The developer is at the cabin."
5. **The bricklaying robot.** On the quay at Mosjøen a small robot stacks anode-furnace bricks into a wall, takes it down, starts again.
6. **The CRT in the boathouse.** The *Wake Up* television shows static until Night, then a few seconds of something that looks back.
7. **Company.** Hold a steady course for twenty seconds and a porpoise surfaces alongside.

## 6. Technical sketch

```
js/scene/            shared by both 3D pages
  stage.js           renderer, resize, loop, quality tiers, mood → palette and light
  sky.js  water.js   sky dome and stars; wave shader plus the matching JS wave function
  noise.js           hash, fbm, smoothstep (today inside pier.js)
  character.js       the rig, sit/stand/walk/board poses (lifted from pier.js)
  input.js           keyboard, pointer, touch → one intent {move, look, use}
  walker.js          moves a character over a ground {heightAt, platforms, blockers}
  follow-camera.js   first and third person, spring, reduced-motion variant
  finds.js           find registry, nearest-find prompt, find list, panel (uses js/content.js)
pier/
  pier.js            composition and the two step ins
  land.js            height function and layout of the cabin place
  props.js           pier, boathouse, cabin, signpost, woodpile, trees, rocks, grass
  laptop.js          the CSS3D live screen
world/
  world.js  boat.js  islands.js  chunks.js  chart.js
```

- **Two pages, one place.** The world imports `land.js` too, so the cabin place seen from the sea is the same land at lower detail. The set-sail veil covers the navigation; world modules are preloaded once the visitor stands up.
- **Load order on `/`.** First frame is today's pier view, built from the near land only; the rest is generated in idle slices afterwards. The laptop's iframe is hidden beyond about 15 m.
- **Budgets** (ceilings, until phones are measured):

| | Draw calls | Triangles, desktop | Triangles, phone |
|---|---|---|---|
| Land | 80 | 200k | 80k |
| World | 120 | 300k | 120k |

- **Quality tiers** high / medium / low: pixel ratio 1.75 / 1.5 / 1; shadow map 2048 / 1024 / none (a blob under the character); grass blades 40k / 15k / 4k; water grid 180² / 128² / 64²; island detail radius shrinks. The tier starts from a guess (touch device, screen size) and steps down when frames average over 22 ms for two seconds.

## 7. Phased plan

1. **Stand up.** Split `pier.js` into the shared modules with no visible change, then: stand up, walk the pier and the harbour, breakwater in its real position, the boathouse with its five project finds, the panel, the joystick, the find list. Set sail still reaches the placeholder. Small, and already answers "can I wander?".
2. **The walk to the cabin.** The whole land: road, signpost, cabin veranda, woodpile, mailbox, grass and wind, tide by mood. All content is now findable ashore.
3. **Home waters.** `/world/` with boat handling, Gerstner water and buoyancy, wake, the cabin place from the sea, Dønnamannen, the lighthouse, the empty chart.
4. **The archipelago.** Chunked islands, Seven Sisters, Vefsnfjorden and Mosjøen, Torghatten, the bridge, the zone finds, charting, the secrets.
5. **Polish.** Opt-in sound, wildlife, the sunset transition, going ashore on one island.

## 8. Decisions (2026-11-30)

1. The visitor arrives **seated**, as before; walking is discovered by moving or by "Stand up and look around".
2. The land follows the **real shape of the family land**; the road and the bridge stay unnamed in the scene.
3. **Everything is findable ashore.** The world places some content and is otherwise for play.
4. The cabin has **no interior**; the veranda holds what it would.
5. Skill levels show as **woodpile heights, no numbers**.
6. The **tide follows the mood**: at Night the flats dry out to the skerry.
7. **Sound**: synthesized, off by default, last step.
8. **Boat**: the white boat stays unless Christoffer sends a photo of the real one.
9. **Words**: find, panel, find list, charting and family land are in the glossary; the pier includes the land around it.
10. **Distances ashore are squeezed** so pier to cabin is about 40 seconds at a jog; the shape stays true.

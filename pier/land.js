// The family land at the cabin place: its shape, its height and where things stand on it.
// Shapes are traced in pixels from the satellite view (reference/cabin-place-family-land.webp)
// and turned into metres by toWorld. North is -z, east is +x; the pier's root is near the origin.
// The map is squeezed (decision 10 in docs/world/concept-draft.md): pier to cabin is about
// 195 m, some 40 seconds at a jog, where the real walk is longer. Everything else is true to shape.
import { fbm, smooth } from "../js/scene/noise.js";

const METRES_PER_PX = 0.27;
export const toWorld = ([px, py]) => [(px - 209) * METRES_PER_PX, (py - 505) * METRES_PER_PX + 4];
const traced = (pts) => pts.map(toWorld);

// The shore: land is inside. Beyond the satellite frame the land carries on into the haze.
const COAST = traced([
  [-300, 560], [0, 548], [60, 546], [120, 547], [150, 540], [175, 532], [200, 520], [215, 505],
  [222, 490], [250, 488], [258, 470], [275, 456], [300, 452], [330, 452], [355, 448], [380, 424],
  [430, 402], [480, 382], [510, 370], [540, 350], [515, 310], [495, 250], [500, 190], [520, 150],
  [548, 122], [520, 108], [498, 92], [540, 74], [600, 66], [700, 62], [760, 60], [800, 68], [830, 66],
  [850, 45], [870, 18], [880, 0], [900, -200], [1800, -200], [1800, 300], [1371, 410], [1300, 438],
  [1240, 458], [1180, 478], [1120, 500], [1060, 522], [1000, 545], [940, 560], [880, 575], [820, 590],
  [760, 600], [700, 606], [640, 610], [590, 602], [550, 610], [500, 622], [460, 628], [420, 632],
  [380, 636], [340, 642], [310, 650], [280, 665], [262, 690], [250, 720], [240, 761], [200, 900], [-300, 900],
]);

// The beach and tidal flats in the bay, between the rocky point and the meadow.
const BEACH = traced([
  [540, 350], [515, 310], [495, 250], [500, 190], [520, 150], [548, 122], [600, 120], [680, 118],
  [760, 125], [800, 130], [830, 150], [835, 190], [832, 230], [820, 260], [790, 275], [730, 300],
  [640, 320], [580, 345],
]);

// The family land: where the visitor can walk (the dashed line on the map).
export const FAMILY_LAND = traced([
  [165, 605], [130, 590], [118, 560], [120, 470], [122, 400], [150, 330], [200, 280], [280, 200],
  [420, 110], [520, 70], [580, 40], [620, 18], [640, 15], [760, 18], [900, 28], [980, 45], [1080, 70],
  [1180, 120], [1230, 170], [1265, 205], [1280, 250], [1270, 290], [1250, 320], [1200, 360], [1130, 385],
  [1080, 400], [1000, 420], [930, 428], [880, 432], [830, 438], [790, 445], [700, 460], [620, 490],
  [570, 520], [540, 545], [500, 570], [430, 578], [340, 585], [250, 595],
]);

// The breakwater: a walkable ridge of piled rock curving round the harbour from the west.
export const BREAKWATER = traced([[165, 535], [150, 500], [150, 455], [165, 425], [190, 408], [215, 408]]);

// The naust on the shore, doors open to the water. rot turns its front (local -z) to face the bay.
const naustRot = 0.38;
const [nx, nz] = toWorld([476, 380]);
export const NAUST = {
  x: nx + 2.2 * Math.sin(naustRot), z: nz + 2.2 * Math.cos(naustRot), rot: naustRot,
  width: 4, length: 7, floor: 0.62,
};

// The gangway from the rock down to the floating dock (modelled in scripts/blender/dock.py,
// whose numbers must match): it runs north from its head on the rock to its foot on the float.
export const GANGWAY = { topZ: 6.5, topY: 2.7, bottomZ: -0.6, bottomY: 0.51, hw: 0.5 };
const gangwayY = (z) => GANGWAY.bottomY + ((z - GANGWAY.bottomZ) / (GANGWAY.topZ - GANGWAY.bottomZ)) * (GANGWAY.topY - GANGWAY.bottomY);

// Flat ground where things are built: the rock at the gangway's head and the naust's slip.
const PADS = [
  { x: 0, z: 7.8, r: 1.6, h: 2.55 },
  { x: NAUST.x, z: NAUST.z, r: 4.5, h: NAUST.floor - 0.02 },
];

// Far landmarks, true in direction: Reinesaksla across Ulvangsfjorden to the north, Dønnamannen
// out the fjord to the west, the mountains across the deep fjord to the south.
export const LANDMARKS = {
  reinesaksla: { x: 60, z: -470, rot: 0.47, length: 1100, width: 45, peaks: [[-420, 28], [-260, 46], [-110, 70], [20, 92], [120, 84], [260, 62], [420, 44]] },
  // A lying man seen from the east, head to the south: forehead, nose, chin, chest.
  donnamannen: { x: -820, z: -60, rot: Math.PI / 2 + 0.2, length: 700, width: 13, peaks: [[-160, 40], [-136, 50], [-118, 42], [-90, 34], [-55, 24], [40, 16], [130, 20]] },
  south: { x: 160, z: 560, rot: 0.47, length: 1400, width: 60, peaks: [[-500, 30], [-250, 52], [0, 40], [260, 64], [520, 38]] },
};

// ── Geometry helpers ─────────────────────────────────────────────────
export function inside(poly, x, z) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function segDist(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}
function edgeDist(poly, x, z, closed = true) {
  let d = Infinity;
  const n = closed ? poly.length : poly.length - 1;
  for (let i = 0; i < n; i++) d = Math.min(d, segDist(x, z, poly[i], poly[(i + 1) % poly.length]));
  return d;
}
// Positive inland, negative out at sea.
const signed = (poly, x, z) => (inside(poly, x, z) ? 1 : -1) * edgeDist(poly, x, z);

// ── Height ──────────────────────────────────────────────────────────
// Sea level is 0. The ground rises from a low rocky shore to the wooded spine of the strip.
export function ground(x, z) {
  const d = signed(COAST, x, z);
  let h;
  if (d >= 0) {
    const n = fbm(x * 0.05, z * 0.05);
    h = 0.35 + 1.3 * smooth(0, 5, d) + 6 * smooth(6, 70, d) * (0.6 + n * 0.8) + (n - 0.5) * 0.6 * smooth(1, 8, d);
  } else {
    h = -0.6 - Math.min(-d, 30) * 0.15;
  }
  // The beach lies low and nearly flat, sloping gently up into the land behind it.
  const b = signed(BEACH, x, z);
  const beach = b > 0 ? smooth(0, 10, b) : 0;
  if (beach > 0) h += (0.28 + b * 0.004 - h) * beach;
  // Round the harbour the shore is bare rock (berg) standing well above the sea, with a
  // short drop to the water; it eases back to the ordinary shore further away.
  const berg = 1 - smooth(30, 50, Math.hypot(x, z - 6));
  if (berg > 0 && d > -1) {
    const lumps = (fbm(x * 0.14, z * 0.14) - 0.5) * 1.8 + (fbm(x * 0.5 + 3, z * 0.5) - 0.5) * 0.5;
    const rock = 0.3 + 2.4 * smooth(0, 1.8, d) + 1.2 * smooth(3, 30, d) + lumps * smooth(1, 6, d);
    h += (Math.max(rock, h) - h) * berg;
  }
  // The breakwater: a tall ridge of piled rock you can walk out on.
  const w = edgeDist(BREAKWATER, x, z, false);
  h = Math.max(h, 3.0 - smooth(1.4, 4.6, w) * 4.6);
  for (const p of PADS) {
    const k = 1 - smooth(p.r, p.r + 3, Math.hypot(x - p.x, z - p.z));
    h += (p.h - h) * k;
  }
  // A notch in the rock for the gangway, so it lies on the landing instead of in the rock.
  if (Math.abs(x) < 1.8 && z > GANGWAY.bottomZ && z < GANGWAY.topZ + 0.4) {
    const cut = gangwayY(Math.min(z, GANGWAY.topZ)) - 0.3;
    h += (Math.min(h, cut) - h) * (1 - smooth(1.0, 1.8, Math.abs(x)));
  }
  return { h, coast: d, beach, breakwater: w, berg };
}
export const heightAt = (x, z) => ground(x, z).h;

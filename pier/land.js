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
// East of the pier it runs along the rock wall of the harbour basin, round the basin's end, back out
// along the rock point that shelters the basin, and on along the steep shore past the naust.
const COAST = traced([
  [-300, 560], [0, 548], [60, 546], [120, 547], [150, 540], [175, 532], [200, 520], [210, 513],
  [225, 510], [243, 503], [259, 494], [279, 487], [300, 485], [318, 481], [332, 474], [339, 464],
  [336, 454], [321, 449], [300, 448], [281, 453], [267, 460], [258, 462], [254, 455], [258, 442],
  [270, 430], [288, 418], [311, 408], [332, 400], [357, 392], [389, 379], [418, 370], [446, 363],
  [475, 358], [503, 352], [540, 350], [515, 310], [495, 250], [500, 190], [520, 150],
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
export const BREAKWATER = traced([[188, 532], [177, 507], [170, 475], [171, 447], [179, 426], [194, 413], [211, 407], [217, 407]]);

// The cove beach: at the end of the harbour basin the land runs down as a gentle gravel beach into
// the water, where boats are pulled up. It rises from below the water (from) to the gravel yard (to).
const [coveX, coveZ] = toWorld([339, 464]); // where the basin ends
export const COVE_BEACH = { from: [coveX - 3.5, coveZ], to: [coveX + 11.5, coveZ - 0.5], fromY: -0.5, toY: 2.6, hw: 3.5 };

// The naust (boathouses, scripts/blender/naust.py): x/z the middle of the floor, rot turns the front
// with the doors (local -z) the way it faces. Two stand behind the cove: the big one, nearest the pier,
// set back into the rock with its doors towards the gravel yard and the track up to the road; the
// smaller one with its doors towards the cove beach. The third stands further on, on the rock above
// the bay, with a slipway down into the water, and is where the projects are (NAUST). floor is the
// height of its floor.
const at = (px, rot, floor, model) => { const [x, z] = toWorld(px); return { x, z, rot, floor, model }; };
const facing = (px, [tx, tz]) => { const [x, z] = toWorld(px); return Math.atan2(-(tx - x), -(tz - z)); };
export const BOATHOUSES = [
  { ...at([394, 422], facing([394, 422], toWorld([404, 462])), 2.7, "big"), width: 6, length: 8 },
  { ...at([442, 438], facing([442, 438], COVE_BEACH.to), 3.1, "small"), width: 4, length: 7 },
];
export const NAUST = { ...at([473, 383], -0.905, 1.6, "small"), width: 4, length: 7 };
// The north shore past the rock point, between the cove and the open naust: a tall bank of bare
// rock above the bay. This line runs along its top, a few metres in from the water.
const NORTH_BANK = traced([[290, 425], [312, 415], [334, 407], [359, 399], [390, 387], [420, 378], [440, 373]]);
// The slipway from the naust's doors down the rock into the water.
const naustAt = (lz) => ({ x: NAUST.x + lz * Math.sin(NAUST.rot), z: NAUST.z + lz * Math.cos(NAUST.rot) });
const slipFrom = naustAt(-NAUST.length / 2), slipTo = naustAt(-NAUST.length / 2 - 11);
export const SLIPWAY = { from: [slipFrom.x, slipFrom.z], to: [slipTo.x, slipTo.z], fromY: NAUST.floor - 0.05, toY: -0.3, hw: 1.2 };

// The gangway from the rock down to the floating dock (modelled in scripts/blender/dock.py,
// whose numbers must match): it runs north from its head on the rock to its foot on the float.
export const GANGWAY = { topZ: 6.5, topY: 2.7, bottomZ: -0.6, bottomY: 0.51, hw: 0.5 };
const gangwayY = (z) => GANGWAY.bottomY + ((z - GANGWAY.bottomZ) / (GANGWAY.topZ - GANGWAY.bottomZ)) * (GANGWAY.topY - GANGWAY.bottomY);

// The little red toolshed where the breakwater starts, just west of the gangway's head
// (scripts/blender/shed.py). It stands parallel to the start of the breakwater, its door to the east
// (rot turns the front, local -z, that way), and its deck lies on its left, running out along the
// breakwater's start; x/z is the middle of the deck. The deck is level with the breakwater's top,
// so you walk straight from one onto the other.
const [shedX, shedZ] = toWorld([192, 532]); // the shed itself
const bwLen = Math.hypot(BREAKWATER[1][0] - BREAKWATER[0][0], BREAKWATER[1][1] - BREAKWATER[0][1]);
const bw = [(BREAKWATER[1][0] - BREAKWATER[0][0]) / bwLen, (BREAKWATER[1][1] - BREAKWATER[0][1]) / bwLen]; // out along it
export const SHED = {
  x: shedX + 2.9 * bw[0], z: shedZ + 2.9 * bw[1], rot: Math.atan2(bw[1], -bw[0]), floor: 3.0, shedX, shedZ,
};

// The rise: between these two lines (west and east edge, traced north to south) the land climbs
// gently, about 4 m, and stays up beyond the east line. The shore keeps its own height.
const RISE = 4;
const RISE_FROM = traced([[414, 348], [446, 381], [475, 423], [478, 445], [453, 480], [442, 509], [453, 537], [474, 566], [481, 612]]);
const RISE_TO = traced([[552, 340], [581, 374], [603, 424], [595, 467], [574, 502], [552, 523], [545, 552], [545, 580], [553, 609]]);

// The roads: the county road Fv213 along the spine of the strip, and the gravel track from it down
// to the harbour. Each is cut into the land as a flat strip that follows a smoothed line of the ground.
const ROAD_LINES = [
  { kind: "asphalt", halfW: 2.6, line: traced([[-60, 780], [30, 752], [100, 710], [200, 634], [300, 598], [400, 563], [480, 535],
    [560, 503], [640, 465], [700, 432], [760, 395], [820, 355], [880, 303], [960, 247], [1040, 192], [1105, 143],
    [1170, 95], [1250, 5], [1300, -40]]) },
  { kind: "gravel", halfW: 1.6, line: traced([[240, 525], [252, 531], [268, 545], [282, 570], [300, 596]]) },
  { kind: "gravel", halfW: 1.8, line: traced([[400, 455], [392, 484], [387, 512], [383, 540], [381, 551]]) },
];

// Flat ground where things are built: the rock at the gangway's head, under each naust and the shed,
// and the gravel yard behind the two naust by the cove.
const PADS = [
  { x: 0, z: 7.8, r: 1.6, h: 2.55 },
  ...[...BOATHOUSES, NAUST].map((b) => ({ x: b.x, z: b.z, r: b.length / 2 + 0.3, h: b.floor - 0.1 })),
  { x: SHED.shedX, z: SHED.shedZ, r: 1.8, h: SHED.floor - 0.12 },
  { ...((([x, z]) => ({ x, z }))(toWorld([404, 462]))), r: 6, h: 2.6 },
];

// Far landmarks, true in direction: Reinesaksla across Ulvangsfjorden to the north, Dønnamannen
// out the fjord to the west, the Seven Sisters (De syv søstre) across the deep fjord to the south.
// Each peak is [along the ridge, height, spread, sharpness]: spread defaults to the landmark's width,
// sharpness to 2 (a rounded top); lower is pointier. rough breaks the slopes up with noise, and
// faceted draws the landmark as flat-shaded rock.
export const LANDMARKS = {
  reinesaksla: { x: 60, z: -470, rot: 0.47, length: 1100, width: 45, peaks: [[-420, 28], [-260, 46], [-110, 70], [20, 92], [120, 84], [260, 62], [420, 44]] },
  // A lying man seen from the east, head to the south: forehead, nose, chin, chest.
  donnamannen: { x: -820, z: -60, rot: Math.PI / 2 + 0.2, length: 700, width: 13, peaks: [[-160, 40], [-136, 50], [-118, 42], [-90, 34], [-55, 24], [40, 16], [130, 20]] },
  // Seen from the north, far off and low on the horizon: a long, flat-topped ridge to the east
  // (left), a saddle, then the seven steep, pointed peaks in a row to the west, the tallest in the
  // middle, rising from one shoulder. Rough and faceted: bare rock, not rolling hills.
  sisters: { x: 100, z: 760, rot: 0.1, length: 1800, width: 80, rough: 0.22, faceted: true, peaks: [
    [560, 20, 112], [416, 28, 104], [264, 31, 92], [136, 26, 76], [48, 17, 56],
    [-336, 17, 192],
    [-40, 29, 29, 1.3], [-136, 38, 26, 1.2], [-228, 45, 22, 1.2], [-308, 40, 18, 1.25], [-352, 42, 15, 1.25],
    [-438, 37, 24, 1.2], [-552, 31, 32, 1.3],
  ] },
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

// x of a line traced north to south, at z; held at its ends beyond them.
function lineX(line, z) {
  if (z <= line[0][1]) return line[0][0];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i];
    if (z <= bz) return ax + ((z - az) / (bz - az)) * (bx - ax);
  }
  return line[line.length - 1][0];
}

// ── Height ──────────────────────────────────────────────────────────
// Sea level is 0. The ground rises from a low rocky shore to the wooded spine of the strip.
// shape() is everything but the roads; ground() cuts the roads into it.
function shape(x, z) {
  const d = signed(COAST, x, z);
  let h;
  if (d >= 0) {
    const n = fbm(x * 0.05, z * 0.05);
    h = 0.35 + 1.3 * smooth(0, 5, d) + 6 * smooth(6, 70, d) * (0.6 + n * 0.8) + (n - 0.5) * 0.6 * smooth(1, 8, d);
    // The rise between the two lines, eased so it starts and ends gently, and kept off the shore.
    const from = lineX(RISE_FROM, z), to = lineX(RISE_TO, z);
    h += RISE * smooth(-0.15, 1.15, (x - from) / (to - from)) * smooth(2, 30, d);
  } else {
    h = -0.6 - Math.min(-d, 30) * 0.15;
  }
  // The beach lies low and nearly flat, sloping gently up into the land behind it.
  const b = signed(BEACH, x, z);
  const beach = b > 0 ? smooth(0, 10, b) : 0;
  if (beach > 0) h += (0.28 + b * 0.004 - h) * beach;
  // Round the harbour and on along the shore past the naust, the shore is bare rock (berg)
  // standing well above the sea, with a short drop to the water; it eases back to the ordinary
  // shore further away.
  const berg = 1 - smooth(22, 40, segDist(x, z, [0, 6], [NAUST.x, NAUST.z]));
  if (berg > 0 && d > -1) {
    const lumps = (fbm(x * 0.14, z * 0.14) - 0.5) * 1.8 + (fbm(x * 0.5 + 3, z * 0.5) - 0.5) * 0.5;
    const rock = 0.3 + 2.4 * smooth(0, 1.8, d) + 1.2 * smooth(3, 30, d) + lumps * smooth(1, 6, d);
    h += (Math.max(rock, h) - h) * berg;
  }
  // The north bank: taller rock along the shore past the point, dropping steeply to the water.
  if (d > 0) h += 2.6 * (1 - smooth(1.5, 7, edgeDist(NORTH_BANK, x, z, false))) * smooth(0, 2.2, d);
  // The cove beach: a gentle slope from under the water up to the gravel yard, gravel underfoot.
  let cove = 0;
  {
    const [ax, az] = COVE_BEACH.from, [bx, bz] = COVE_BEACH.to, dx = bx - ax, dz = bz - az;
    const t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz);
    if (t > -0.4 && t < 1.3) {
      const across = segDist(x, z, COVE_BEACH.from, COVE_BEACH.to);
      cove = (1 - smooth(COVE_BEACH.hw, COVE_BEACH.hw + 3, across)) * (1 - smooth(1, 1.3, t)) * smooth(-0.4, -0.1, t);
      const y = COVE_BEACH.fromY + (COVE_BEACH.toY - COVE_BEACH.fromY) * Math.max(0, Math.min(1, t));
      h += (y - h) * cove;
    }
  }
  // The breakwater: a tall ridge of piled rock you can walk out on.
  const w = edgeDist(BREAKWATER, x, z, false);
  h = Math.max(h, 3.0 - smooth(1.4, 4.6, w) * 4.6);
  for (const p of PADS) {
    const k = 1 - smooth(p.r, p.r + 3, Math.hypot(x - p.x, z - p.z));
    h += (p.h - h) * k;
  }
  return { h, coast: d, beach, breakwater: w, berg: berg * (1 - cove), cove };
}

export function ground(x, z) {
  const g = shape(x, z);
  const { h, road } = cut(g.h, x, z, ROADS);
  // A notch in the rock for the gangway, so it lies on the landing instead of in the rock.
  let notched = h;
  if (Math.abs(x) < 1.8 && z > GANGWAY.bottomZ && z < GANGWAY.topZ + 0.4) {
    const c = gangwayY(Math.min(z, GANGWAY.topZ)) - 0.3;
    notched += (Math.min(h, c) - h) * (1 - smooth(1.0, 1.8, Math.abs(x)));
  }
  // A cutting in the rock for the slipway, so it lies on the rock instead of in it.
  const [sx, sz] = SLIPWAY.from, [tx, tz] = SLIPWAY.to;
  const along = ((x - sx) * (tx - sx) + (z - sz) * (tz - sz)) / ((tx - sx) ** 2 + (tz - sz) ** 2);
  if (along > -0.1 && along < 1.1) {
    const c = SLIPWAY.fromY + (SLIPWAY.toY - SLIPWAY.fromY) * Math.max(0, Math.min(1, along)) - 0.25;
    const k = 1 - smooth(SLIPWAY.hw, SLIPWAY.hw + 1, segDist(x, z, SLIPWAY.from, SLIPWAY.to));
    notched += (Math.min(notched, c) - notched) * k;
  }
  return { ...g, h: notched, road };
}
export const heightAt = (x, z) => ground(x, z).h;

// Each road: flat across and a little beyond its edges (wider than a cell of the land's mesh, so
// the ground never pokes up through it), at its own smoothed height, with a bank either side.
// road is how far (x, z) is from the nearest road's edge.
function cut(h, x, z, roads) {
  let road = Infinity;
  for (const r of roads) {
    if (edgeDist(r.coarse, x, z, false) > r.halfW + 6) continue;
    const { dist, y } = nearest(r, x, z);
    road = Math.min(road, dist - r.halfW);
    h += (y - h) * (1 - smooth(r.halfW + 1.6, r.halfW + 4.5, dist));
  }
  return { h, road };
}

// ── Roads ───────────────────────────────────────────────────────────
// Each road's line, cut into steps of about 2 m, with the ground's height along it smoothed so the
// road climbs evenly instead of following every bump. Where it meets a road laid before it, it
// takes that road's height, so a junction is level.
const STEP = 2;
function lay(laid, { kind, halfW, line }) {
  const points = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / STEP));
    for (let j = 0; j < n; j++) points.push([ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n]);
  }
  points.push(line[line.length - 1]);
  const raw = points.map(([x, z]) => cut(shape(x, z).h, x, z, laid));
  // Held to the earlier road's height near it, smoothed, then held again: it eases onto the junction.
  const hold = (y, i) => y + (raw[i].h - y) * (1 - smooth(1.6, 4, raw[i].road));
  let ys = raw.map((r) => r.h);
  for (let pass = 0; pass < 3; pass++) {
    const held = ys.map(hold);
    ys = held.map((_, i) => {
      let sum = 0, count = 0;
      for (let k = Math.max(0, i - 5); k <= Math.min(held.length - 1, i + 5); k++) { sum += held[k]; count++; }
      return sum / count;
    });
  }
  ys = ys.map(hold);
  laid.push({ kind, halfW, coarse: line, points: points.map(([x, z], i) => [x, ys[i], z]) });
  return laid;
}
function nearest({ points }, x, z) {
  let best = Infinity, y = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay, az] = points[i], [bx, by, bz] = points[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const dist = Math.hypot(x - ax - t * dx, z - az - t * dz);
    if (dist < best) { best = dist; y = ay + (by - ay) * t; }
  }
  return { dist: best, y };
}
// The roads as laid: kind, half width and the points [x, y, z] along the middle.
export const ROADS = ROAD_LINES.reduce(lay, []);

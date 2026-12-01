// Moves the character over a ground without a physics engine: the ground is a height function,
// platforms (a dock, a floor, a sloping gangway) override it, and blockers are 2D circles and boxes the
// character slides along. Water, steep steps and anything outside the bounds stop a move.

const RADIUS = 0.22;
const MAX_STEP = 0.55; // highest step up, in metres
const MAX_DROP = 0.9;  // highest step down: nobody walks off a rock face
const SHORE = 0.12;    // ground lower than this is the sea

// A platform or box blocker: centre, half width (x) and half depth (z) in its own frame, turned by rot.
const local = (b, x, z) => {
  const dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0);
  return [dx * c - dz * s, dx * s + dz * c];
};
// The platform's height at (x, z), or null when (x, z) is off it. A platform is flat (y) or sloped (yAt).
const platformY = (p, x, z) => {
  const [lx, lz] = local(p, x, z);
  if (Math.abs(lx) > p.hw || Math.abs(lz) > p.hd) return null;
  return p.yAt ? p.yAt(lx, lz) : p.y;
};

// How far a character at (x, z) presses into a blocker (0 when clear).
function press(b, x, z) {
  if (b.r != null) return Math.max(0, RADIUS + b.r - Math.hypot(x - b.x, z - b.z));
  const [lx, lz] = local(b, x, z);
  const qx = Math.abs(lx) - b.hw, qz = Math.abs(lz) - b.hd;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)), inner = Math.min(Math.max(qx, qz), 0);
  return Math.max(0, RADIUS - (outside + inner));
}

export function createWalker({ heightAt, platforms = [], blockers = [], bounds = null, inside = null }) {
  function floorAt(x, z) {
    let y = -Infinity;
    for (const p of platforms) { const py = platformY(p, x, z); if (py !== null) y = Math.max(y, py); }
    return y > -Infinity ? { y, platform: true } : { y: heightAt(x, z), platform: false };
  }
  function allowed(fromX, fromZ, x, z, fromY, lift) {
    const f = floorAt(x, z);
    if (!f.platform && f.y < SHORE) return false;
    if (f.y - (fromY + lift) > MAX_STEP || fromY - f.y > MAX_DROP) return false;
    if (bounds && !f.platform && !inside(bounds, x, z)) return false;
    // A blocker may be left but not entered: a move is fine if it presses no deeper than before.
    for (const b of blockers) {
      const now = press(b, x, z);
      if (now > 0 && now > press(b, fromX, fromZ) + 1e-6) return false;
    }
    return true;
  }
  // Try the whole move, then each axis alone, so the character slides along walls. `lift` is how
  // high he is off the floor (in a jump): he may land on anything up to a step above his feet.
  function move(pos, dx, dz, lift = 0) {
    const y = floorAt(pos.x, pos.z).y;
    for (const [mx, mz] of [[dx, dz], [dx, 0], [0, dz]]) {
      if ((mx || mz) && allowed(pos.x, pos.z, pos.x + mx, pos.z + mz, y, lift)) {
        pos.x += mx; pos.z += mz;
        return true;
      }
    }
    return false;
  }
  return { floorAt, move, blockers, platforms };
}

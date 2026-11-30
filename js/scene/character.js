// The character: Christoffer as a jointed figure that sits, stands, walks and steps aboard.
// Joints are groups; each limb hangs down (-y) from its joint, so a pose is a few rotations.
// Facing -z: a positive x-rotation swings a limb forward. The figure's origin is on the floor
// under him, so the same poses work on the pier, the land and the boat.
import * as THREE from "three";

export const THIGH = 0.44, SHIN = 0.44, FOOT = 0.06;
export const EYE = 0.71; // eye height above the pelvis when standing

export function createCharacter({ mat, shadowed, seatHeight }) {
  const skin = mat(0xe9c6a8), shirt = mat(0xa9c8e4), chinos = mat(0xcdb894), hair = mat(0xb99a5f), shoes = mat(0x5a3c28);
  const capsule = (r, len, material, y) => { const m = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), material)); m.position.y = y; return m; };
  const joint = (parent, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  const group = new THREE.Group();
  const pelvis = joint(group, 0, 0);
  pelvis.add(shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.14, 6, 12).rotateZ(Math.PI / 2), chinos)));
  const spine = joint(pelvis, 0, 0.05);
  spine.add(capsule(0.16, 0.3, shirt, 0.26));
  const neck = joint(spine, 0, 0.56);
  neck.add(shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), skin)).translateY(0.1));
  const hairCap = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.128, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair));
  hairCap.position.set(0, 0.115, 0.012); hairCap.rotation.x = -0.25; neck.add(hairCap);
  for (const x of [-0.04, 0.04]) neck.add(new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), mat(0x3d7fc4)).translateX(x).translateY(0.12).translateZ(-0.11));
  const limbs = { shoulders: [], elbows: [], hips: [], knees: [] };
  for (const side of [-1, 1]) {
    const shoulder = joint(spine, side * 0.21, 0.46);
    shoulder.add(capsule(0.052, 0.2, shirt, -0.13));
    const elbow = joint(shoulder, 0, -0.28);
    elbow.add(capsule(0.044, 0.19, skin, -0.12));
    elbow.add(shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), skin)).translateY(-0.27));
    const hip = joint(pelvis, side * 0.09, 0);
    hip.add(capsule(0.072, THIGH - 0.12, chinos, -THIGH / 2));
    const knee = joint(hip, 0, -THIGH);
    knee.add(capsule(0.062, SHIN - 0.1, chinos, -SHIN / 2));
    knee.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.1, FOOT, 0.25), shoes)).translateY(-SHIN - FOOT / 2 + 0.01).translateZ(-0.06));
    limbs.shoulders.push(shoulder); limbs.elbows.push(elbow); limbs.hips.push(hip); limbs.knees.push(knee);
  }

  // Two poses; standing up blends between them with a forward lean in the middle.
  // Heights are above the floor; z is how far the pelvis sits in front of the origin.
  const SIT = { y: seatHeight + 0.07, z: 0, spine: 0.08, hip: Math.PI / 2, knee: -Math.PI / 2, shoulder: 0.6, elbow: 0.97 };
  const STAND = { y: THIGH + SHIN + FOOT - 0.02, z: -0.3, spine: 0, hip: 0, knee: 0, shoulder: 0.06, elbow: 0.12 };

  function pose(k) { // 0 = sitting, 1 = standing
    const l = (a, b) => a + (b - a) * k;
    const rise = Math.min(1, Math.max(0, (k - 0.25) / 0.75)); // shift weight forward first, then rise
    pelvis.position.set(0, SIT.y + (STAND.y - SIT.y) * rise, l(SIT.z, STAND.z));
    spine.rotation.x = l(SIT.spine, STAND.spine) + 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.15));
    for (const hip of limbs.hips) hip.rotation.x = SIT.hip + (STAND.hip - SIT.hip) * rise;
    for (const knee of limbs.knees) knee.rotation.x = SIT.knee + (STAND.knee - SIT.knee) * rise;
    for (const sh of limbs.shoulders) sh.rotation.x = l(SIT.shoulder, STAND.shoulder);
    for (const el of limbs.elbows) el.rotation.x = l(SIT.elbow, STAND.elbow);
  }

  // A walk cycle: legs swing in opposition, the back knee bends, arms swing against the legs.
  // `amount` 0..1 fades it in and out; `stride` > 1 lengthens it into a jog.
  function walkPose(cycle, amount, stride = 1) {
    const sw = Math.sin(cycle) * amount;
    pelvis.position.set(0, STAND.y - Math.abs(Math.cos(cycle)) * 0.025 * amount * stride, 0);
    spine.rotation.x = 0.05 * amount * stride;
    limbs.hips[0].rotation.x = 0.42 * sw * stride;
    limbs.hips[1].rotation.x = -0.42 * sw * stride;
    limbs.knees[0].rotation.x = -0.6 * Math.max(0, -Math.sin(cycle)) * amount * stride;
    limbs.knees[1].rotation.x = -0.6 * Math.max(0, Math.sin(cycle)) * amount * stride;
    limbs.shoulders[0].rotation.x = STAND.shoulder - 0.35 * sw * stride;
    limbs.shoulders[1].rotation.x = STAND.shoulder + 0.35 * sw * stride;
    for (const el of limbs.elbows) el.rotation.x = STAND.elbow + 0.2 * amount * stride;
  }

  pose(0);
  return { group, pelvis, spine, limbs, SIT, STAND, pose, walkPose };
}

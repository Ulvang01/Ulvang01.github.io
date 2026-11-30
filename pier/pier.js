// The pier: a 3D scene at the cabin place by the Ulvang fjord. Two choices: sit down at the
// laptop (its screen is the live simple page) or set sail in the boat.
// Art direction and budget: the scene-art skill. Words: GLOSSARY.md.
import * as THREE from "three";
import { CSS3DRenderer, CSS3DObject } from "three/addons/renderers/CSS3DRenderer.js";
import { currentMood, setMood, onMoodChange } from "../js/mood.js";

const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const status = document.getElementById("status");
const choices = { sit: document.getElementById("choice-sit"), sail: document.getElementById("choice-sail") };

// ── Mood toggle (works on the postcard too) ─────────────────────────
const moodToggle = document.getElementById("mood-toggle");
const syncMoodLabel = () => moodToggle.setAttribute("aria-label", currentMood() === "night" ? "Switch to Day" : "Switch to Night");
moodToggle.addEventListener("click", () => setMood(currentMood() === "night" ? "day" : "night"));
onMoodChange(syncMoodLabel);
syncMoodLabel();

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

if (!webglAvailable()) {
  status.textContent = "This device can’t show the 3D pier, so here it is drawn. Pick a way in.";
} else {
  try {
    await start();
  } catch (err) {
    console.error(err);
    status.textContent = "The 3D pier didn’t load, so here it is drawn. Pick a way in.";
  }
}

async function start() {
  // ── Palette: read from the CSS tokens, so Day and Night have one source ──
  const token = (name) => new THREE.Color(getComputedStyle(root).getPropertyValue(name).trim());
  const palette = () => ({
    sky: token("--sky"), fjord: token("--fjord"), land: token("--land"), wood: token("--wood"),
    paper: token("--paper"), ink: token("--ink"), red: token("--flag-red"), accent: token("--accent"),
    night: currentMood() === "night",
  });
  let P = palette();

  // ── Renderer, camera, CSS layer for the laptop screen ──
  const host = document.getElementById("scene");
  const css = new CSS3DRenderer();
  css.domElement.className = "css3d";
  host.append(css.domElement);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.position = "absolute";
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const cssScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 900);
  scene.fog = new THREE.Fog(P.sky, 60, 420);

  // Smooth low-poly: few polygons, smooth shading (scene-art).
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...extra });
  const shadowed = (m) => { m.castShadow = m.receiveShadow = true; return m; };

  // ── Value noise for the land ──
  const hash = (ix, iz) => {
    let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const noise = (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  };
  const fbm = (x, z) => (noise(x, z) * 0.6 + noise(x * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, z * 4.3) * 0.1);
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

  // ── Sky dome: horizon to zenith, stars at night ──
  const skyUniforms = { uHorizon: { value: P.sky.clone() }, uZenith: { value: P.sky.clone().lerp(P.fjord, 0.6) } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 uHorizon, uZenith; varying vec3 vP;
      void main() {
        gl_FragColor = vec4(mix(uHorizon, uZenith, smoothstep(0.0, 0.55, vP.y)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);
  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  for (let i = 0; i < 700; i++) {
    const u = hash(i, 1), v = hash(i, 2);
    const theta = u * Math.PI * 2, phi = Math.acos(0.08 + v * 0.92);
    starPos.push(Math.sin(phi) * Math.cos(theta) * 550, Math.cos(phi) * 550, Math.sin(phi) * Math.sin(theta) * 550);
  }
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0 }));
  scene.add(stars);

  // ── Light: one sun (or moon), a sky fill, and the pier lamp ──
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(-30, 40, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 120 });
  sun.target.position.set(0, 0, -8);
  scene.add(hemi, sun, sun.target);

  // ── Water: the Ulvang fjord ──
  const waterU = {
    uTime: { value: 0 }, uDeep: { value: P.fjord.clone() }, uSky: { value: P.sky.clone() },
    uFog: { value: P.sky.clone() }, uSun: { value: new THREE.Vector3(-0.6, 0.5, -0.6).normalize() },
    uGlint: { value: 1 },
  };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 180, 180).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: waterU,
    vertexShader: `uniform float uTime; varying vec3 vW; varying vec3 vN;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float a = 0.06 * sin(0.35 * w.x + 0.21 * w.z + uTime * 0.9) + 0.04 * sin(-0.27 * w.x + 0.5 * w.z + uTime * 1.3);
        float gx = 0.06 * 0.35 * cos(0.35 * w.x + 0.21 * w.z + uTime * 0.9) - 0.04 * 0.27 * cos(-0.27 * w.x + 0.5 * w.z + uTime * 1.3);
        float gz = 0.06 * 0.21 * cos(0.35 * w.x + 0.21 * w.z + uTime * 0.9) + 0.04 * 0.5 * cos(-0.27 * w.x + 0.5 * w.z + uTime * 1.3);
        w.y += a; vW = w.xyz; vN = normalize(vec3(-gx, 1.0, -gz));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `uniform float uTime, uGlint; uniform vec3 uDeep, uSky, uFog, uSun; varying vec3 vW; varying vec3 vN;
      void main() {
        vec3 N = vN; vec2 p = vW.xz;
        N.x += 0.04 * sin(dot(p, vec2(1.3, 0.4)) + uTime * 2.1) + 0.03 * sin(dot(p, vec2(-0.6, 2.1)) - uTime * 1.6);
        N.z += 0.04 * sin(dot(p, vec2(0.4, 1.5)) + uTime * 1.9) + 0.03 * sin(dot(p, vec2(1.9, -0.8)) + uTime * 1.2);
        N = normalize(N);
        vec3 V = normalize(cameraPosition - vW);
        float fr = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec3 R = reflect(-V, N);
        vec3 col = mix(uDeep, uSky, fr);
        col += vec3(1.0, 0.95, 0.85) * pow(max(dot(R, uSun), 0.0), 220.0) * 2.5 * uGlint;
        float f = clamp((length(vW - cameraPosition) - 60.0) / 360.0, 0.0, 1.0);
        gl_FragColor = vec4(mix(col, uFog, f), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(water);

  // ── Land: the shore behind the pier and a headland to the left ──
  const landHeight = (x, z) => {
    const back = smooth(2, 9, z + 1.2 * Math.sin(x * 0.17));
    const left = smooth(-5, -11, x + 2 * Math.sin(z * 0.21)) * smooth(-40, -30, z);
    const mask = Math.max(back, left);
    const rise = 1.2 + fbm(x * 0.06, z * 0.06) * 3 + Math.max(0, -x - 14) * 0.22 + Math.max(0, z - 10) * 0.25;
    return mask * rise - 0.9 * (1 - mask) - 0.25;
  };
  const landGeo = new THREE.PlaneGeometry(180, 140, 90, 70).rotateX(-Math.PI / 2).translate(-20, 0, 10);
  const lp = landGeo.attributes.position, landColors = [];
  const grass = P.land.clone(), rock = new THREE.Color(0x8d8a85);
  for (let i = 0; i < lp.count; i++) {
    const y = landHeight(lp.getX(i), lp.getZ(i));
    lp.setY(i, y);
    const c = y < 0.45 ? rock : grass.clone().offsetHSL(0, 0, (fbm(lp.getX(i) * 0.3, lp.getZ(i) * 0.3) - 0.5) * 0.08);
    landColors.push(c.r, c.g, c.b);
  }
  landGeo.setAttribute("color", new THREE.Float32BufferAttribute(landColors, 3));
  landGeo.computeVertexNormals();
  const landMat = mat(0xffffff, { vertexColors: true });
  const land = new THREE.Mesh(landGeo, landMat);
  land.receiveShadow = true;
  scene.add(land);

  // ── The far side: Dønnamannen and the ridges across the fjord ──
  const ridgeGeo = new THREE.PlaneGeometry(700, 120, 140, 12).rotateX(-Math.PI / 2);
  const rp = ridgeGeo.attributes.position;
  // Dønnamannen: a lying man, head to the left (forehead, nose, chin, chest), then lower ridges.
  const peaks = [[-120, 26], [-104, 32], [-92, 27], [-74, 22], [-50, 15], [30, 12], [100, 16], [160, 10]];
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i), z = rp.getZ(i);
    let y = 2 + fbm(x * 0.03, 3) * 8;
    for (const [px, ph] of peaks) y += ph * Math.exp(-((x - px) ** 2) / (2 * 11 ** 2));
    rp.setY(i, y * Math.exp(-(z * z) / (2 * 30 ** 2)) - 4);
  }
  ridgeGeo.computeVertexNormals();
  const ridgeMat = mat(0x6d7a84);
  const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
  ridge.position.set(-10, 0, -320);
  scene.add(ridge);

  // ── The pier: planks on posts, from the shore out into the fjord ──
  const DECK_Y = 0.9, PIER_FROM = 4, PIER_TO = -12, PIER_W = 2.2;
  const plankLen = PIER_W, plankDepth = 0.28, plankCount = Math.round((PIER_FROM - PIER_TO) / (plankDepth + 0.03));
  const woodMat = mat(P.wood);
  const planks = new THREE.InstancedMesh(new THREE.BoxGeometry(plankLen, 0.08, plankDepth), woodMat, plankCount);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < plankCount; i++) {
    const z = PIER_FROM - i * (plankDepth + 0.03);
    m4.makeRotationY((hash(i, 9) - 0.5) * 0.02).setPosition((hash(i, 8) - 0.5) * 0.04, DECK_Y, z);
    planks.setMatrixAt(i, m4);
  }
  scene.add(shadowed(planks));
  const postGeo = new THREE.CylinderGeometry(0.12, 0.13, 2.4, 10);
  const postSpots = [];
  for (let z = PIER_FROM - 1; z >= PIER_TO; z -= 3) postSpots.push([-PIER_W / 2 + 0.1, z], [PIER_W / 2 - 0.1, z]);
  postSpots.push([-PIER_W / 2 + 0.1, PIER_TO + 0.15], [PIER_W / 2 - 0.1, PIER_TO + 0.15]);
  const posts = new THREE.InstancedMesh(postGeo, woodMat, postSpots.length);
  postSpots.forEach(([x, z], i) => posts.setMatrixAt(i, m4.makeTranslation(x, DECK_Y - 0.9, z)));
  scene.add(shadowed(posts));

  // ── Table, bench and the laptop at the end of the pier ──
  const TABLE_Z = -10.4, TOP_Y = DECK_Y + 0.76, SEAT_Z = -9.55, SEAT_Y = DECK_Y + 0.46;
  const table = new THREE.Group();
  table.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.8), woodMat)).translateY(TOP_Y - 0.025));
  for (const [x, z] of [[-0.55, -0.32], [0.55, -0.32], [-0.55, 0.32], [0.55, 0.32]]) {
    table.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.06), woodMat)).translateX(x).translateZ(z).translateY(DECK_Y + 0.38));
  }
  table.position.z = TABLE_Z;
  const bench = new THREE.Group();
  bench.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.36), woodMat)).translateY(SEAT_Y - 0.025));
  for (const x of [-0.45, 0.45]) bench.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.3), woodMat)).translateX(x).translateY(DECK_Y + 0.25));
  bench.position.z = SEAT_Z;
  scene.add(table, bench);

  const laptop = new THREE.Group();
  const shell = mat(0x3b4148, { roughness: 0.5, metalness: 0.3 });
  laptop.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.018, 0.24), shell)).translateY(0.009));
  const lid = new THREE.Group();
  lid.position.set(0, 0.018, -0.12);
  lid.rotation.x = -0.26;
  lid.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.225, 0.012), shell)).translateY(0.1125));
  // The display: a hole in the WebGL picture, so the live page in the CSS layer shows through.
  const SCREEN_W = 0.31, SCREEN_H = 0.19;
  const display = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H),
    new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, transparent: false, blending: THREE.NoBlending }));
  display.position.set(0, 0.115, 0.0065);
  lid.add(display);
  laptop.add(lid);
  laptop.position.set(0, TOP_Y, TABLE_Z + 0.08);
  scene.add(laptop);

  // ── The lamp at the end of the pier (lit at Night) ──
  const lamp = new THREE.Group();
  lamp.add(shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.3, 8), mat(0x2b2b30))).translateY(DECK_Y + 1.15));
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffc36b, emissiveIntensity: 0 });
  lamp.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), bulbMat).translateY(DECK_Y + 2.35));
  const lampLight = new THREE.PointLight(0xffc36b, 0, 18, 1.4);
  lampLight.position.y = DECK_Y + 2.3;
  lamp.add(lampLight);
  lamp.position.set(-PIER_W / 2 + 0.15, 0, -3.5);
  scene.add(lamp);

  // ── The boat, moored alongside ──
  const boat = new THREE.Group();
  const hull = shadowed(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xf2efe8, { side: THREE.DoubleSide })));
  hull.scale.set(0.95, 0.6, 2.5);
  boat.add(hull);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 32), mat(P.red));
  stripe.rotation.x = Math.PI / 2;
  stripe.scale.set(0.95, 2.5, 1);
  boat.add(stripe);
  boat.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 3.6), woodMat)).translateY(-0.18));
  boat.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.6), mat(0xe8e3d8))).translateY(0.08).translateZ(0.6));
  boat.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.68), mat(P.red))).translateY(0.33).translateZ(0.6));
  boat.position.set(PIER_W / 2 + 1.1, 0.25, -13.2);
  boat.rotation.y = 0.35;
  scene.add(boat);
  const rope = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xcbb994 }));
  scene.add(rope);
  const ropeEnds = [new THREE.Vector3(PIER_W / 2 - 0.1, DECK_Y + 0.25, PIER_TO + 0.15), new THREE.Vector3()];

  // ── Shore: the red boathouse, the white house, the breakwater and trees ──
  const gable = (w, h, d) => { // a gable roof as a triangular prism
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
  };
  const building = (w, hgt, d, wallColor, x, z, rotY) => {
    const g = new THREE.Group();
    g.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), mat(wallColor))).translateY(hgt / 2));
    g.add(shadowed(new THREE.Mesh(gable(w + 0.4, w * 0.45, d + 0.4), mat(0x2f2c2b))).translateY(hgt));
    g.position.set(x, landHeight(x, z) - 0.1, z);
    g.rotation.y = rotY;
    scene.add(g);
    return g;
  };
  const naust = building(4, 2.8, 6.5, P.red, -9.6, -13, Math.PI / 2 - 0.25);
  building(6, 3.4, 9, 0xf3f1ec, -19, -2, 0.3);

  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const breakwaterPts = [];
  for (let i = 0; i < 46; i++) {
    const t = i / 45;
    const x = -12 + t * 13 + Math.sin(t * 3) * 1.5, z = -30 - Math.sin(t * Math.PI) * 6 - t * 4;
    breakwaterPts.push([x + (hash(i, 3) - 0.5) * 1.2, z + (hash(i, 4) - 0.5) * 1.2, 0.45 + hash(i, 5) * 0.45]);
  }
  const rocks = new THREE.InstancedMesh(rockGeo, mat(0x77736e, { flatShading: true }), breakwaterPts.length);
  const q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  breakwaterPts.forEach(([x, z, r], i) => {
    q.setFromEuler(e.set(hash(i, 6) * 3, hash(i, 7) * 3, 0));
    rocks.setMatrixAt(i, m4.compose(p.set(x, r * 0.15, z), q, s.set(r * 1.3, r * 0.8, r * 1.1)));
  });
  scene.add(shadowed(rocks));

  const trunkGeo = new THREE.CylinderGeometry(0.1, 0.14, 2.4, 6).translate(0, 1.2, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1, 1).translate(0, 3, 0);
  const treeSpots = [];
  for (let i = 0; treeSpots.length < 22 && i < 400; i++) {
    const x = -40 + hash(i, 11) * 34, z = -26 + hash(i, 12) * 46;
    const y = landHeight(x, z);
    if (y < 1.2 || Math.hypot(x + 9.6, z + 13) < 5 || Math.hypot(x + 19, z + 2) < 7) continue;
    treeSpots.push([x, y, z, 0.8 + hash(i, 13) * 0.7]);
  }
  const trunks = new THREE.InstancedMesh(trunkGeo, mat(0xd9d4c8), treeSpots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, mat(P.land.clone().offsetHSL(0, 0.05, 0.06)), treeSpots.length);
  treeSpots.forEach(([x, y, z, k], i) => {
    m4.compose(p.set(x, y - 0.1, z), q.identity(), s.set(k, k, k));
    trunks.setMatrixAt(i, m4);
    crowns.setMatrixAt(i, m4);
  });
  scene.add(shadowed(trunks), shadowed(crowns));

  // ── The character: Christoffer, a jointed figure that sits at the laptop and stands up ──
  // Joints are groups; each limb hangs down (-y) from its joint, so a pose is a few rotations.
  // Facing -z: a positive x-rotation swings a limb forward.
  const skin = mat(0xe9c6a8), shirt = mat(0xa9c8e4), chinos = mat(0xcdb894), hair = mat(0xb99a5f), shoes = mat(0x5a3c28);
  const capsule = (r, len, material, y) => { const m = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), material)); m.position.y = y; return m; };
  const joint = (parent, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const THIGH = 0.44, SHIN = 0.44, FOOT = 0.06;

  const character = new THREE.Group();
  const pelvis = joint(character, 0, 0);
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
  // Two poses; the stand-up blends between them with a forward lean in the middle.
  const SIT = { y: SEAT_Y + 0.07, z: 0, spine: 0.08, hip: Math.PI / 2, knee: -Math.PI / 2, shoulder: 0.6, elbow: 0.97 };
  const STAND = { y: DECK_Y + THIGH + SHIN + FOOT - 0.02, z: -0.3, spine: 0, hip: 0, knee: 0, shoulder: 0.06, elbow: 0.12 };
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
  pose(0);
  character.position.z = SEAT_Z;
  scene.add(character);

  // ── Camera: first or third person, with a gentle idle sway ──
  const touch = matchMedia("(pointer: coarse)").matches;
  const CAM_KEY = "ulvang-camera";
  // Phones are always third person; desktop remembers the visitor's pick and starts in first.
  let mode = touch ? "third" : (() => { try { return localStorage.getItem(CAM_KEY); } catch { return null; } })() ?? "first";
  const poses = {
    first: { pos: new THREE.Vector3(0, SEAT_Y + 0.84, SEAT_Z - 0.05), look: new THREE.Vector3(0, DECK_Y + 0.55, -16) },
    third: { pos: new THREE.Vector3(1.4, SEAT_Y + 1.5, SEAT_Z + 3.2), look: new THREE.Vector3(0.3, DECK_Y + 0.6, -16) },
  };
  // Portrait screens: step back and centre between the laptop and the boat so both stay in frame.
  const narrowPoses = {
    first: { pos: new THREE.Vector3(0.3, SEAT_Y + 0.95, SEAT_Z + 0.4), look: new THREE.Vector3(1.2, DECK_Y + 0.2, -16) },
    third: { pos: new THREE.Vector3(1.1, SEAT_Y + 2.3, SEAT_Z + 5), look: new THREE.Vector3(1.1, DECK_Y + 0.2, -15) },
  };
  const poseFor = (m) => (camera.aspect < 0.8 ? narrowPoses : poses)[m];
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  const toggle = document.getElementById("camera-toggle");
  const syncToggle = () => {
    document.getElementById("camera-label").textContent = mode === "first" ? "First person" : "Third person";
    toggle.setAttribute("aria-label", `Camera: ${mode} person. Switch to ${mode === "first" ? "third" : "first"} person`);
    character.visible = mode === "third";
  };
  toggle.hidden = touch;
  toggle.addEventListener("click", () => {
    mode = mode === "first" ? "third" : "first";
    try { localStorage.setItem(CAM_KEY, mode); } catch { /* fine */ }
    syncToggle();
  });
  syncToggle();
  const pointer = { x: 0, y: 0 };
  addEventListener("pointermove", (ev) => {
    pointer.x = (ev.clientX / innerWidth) * 2 - 1;
    pointer.y = (ev.clientY / innerHeight) * 2 - 1;
  });

  // ── Mood: everything that changes between Day and Night ──
  function applyMood() {
    P = palette();
    const night = P.night;
    skyUniforms.uHorizon.value.copy(P.sky).lerp(new THREE.Color(night ? 0x24354f : 0xeaf2f7), night ? 0.25 : 0.35);
    skyUniforms.uZenith.value.copy(P.sky).lerp(P.fjord, night ? 0.5 : 0.75);
    scene.fog.color.copy(skyUniforms.uHorizon.value);
    waterU.uFog.value.copy(scene.fog.color);
    waterU.uSky.value.copy(skyUniforms.uHorizon.value);
    waterU.uDeep.value.copy(P.fjord);
    waterU.uGlint.value = night ? 0.15 : 1;
    stars.material.opacity = night ? 0.85 : 0;
    hemi.color.set(night ? 0x5a6f99 : 0xdfeaf5);
    hemi.groundColor.set(night ? 0x141a22 : 0x5b5a4f);
    hemi.intensity = night ? 0.55 : 1.3;
    sun.color.set(night ? 0x9fb6e0 : 0xfff2dd);
    sun.intensity = night ? 0.35 : 2.4;
    sun.position.set(night ? 25 : -30, night ? 30 : 40, night ? -40 : 20);
    waterU.uSun.value.copy(sun.position).normalize();
    lampLight.intensity = night ? 9 : 0;
    bulbMat.emissiveIntensity = night ? 3 : 0;
    woodMat.color.copy(P.wood);
    ridgeMat.color.set(night ? 0x26324a : 0x7b8893);
    landMat.color.set(night ? 0x5b6a78 : 0xffffff);
    renderer.toneMappingExposure = 1;
  }
  applyMood();
  onMoodChange(applyMood);

  // ── The laptop's live screen: the simple page in an iframe, in 3D ──
  const IFRAME_W = 1280, IFRAME_H = Math.round(IFRAME_W * SCREEN_H / SCREEN_W);
  const frame = document.createElement("div");
  frame.style.cssText = `width:${IFRAME_W}px;height:${IFRAME_H}px;background:#0b1320;overflow:hidden;`;
  const iframe = document.createElement("iframe");
  iframe.title = "The simple page, shown on the laptop";
  iframe.setAttribute("aria-hidden", "true");
  iframe.tabIndex = -1;
  iframe.style.cssText = `width:${IFRAME_W}px;height:${IFRAME_H}px;border:0;pointer-events:none;`;
  frame.append(iframe);
  const screenObj = new CSS3DObject(frame);
  scene.updateMatrixWorld(true);
  display.getWorldPosition(screenObj.position);
  display.getWorldQuaternion(screenObj.quaternion);
  screenObj.scale.setScalar(SCREEN_W / IFRAME_W);
  cssScene.add(screenObj);

  // ── Hotspots: the laptop and the boat carry the two choices ──
  const anchors = {
    sit: new THREE.Vector3(0, TOP_Y + 0.32, TABLE_Z),
    sail: new THREE.Vector3(boat.position.x, 1.5, boat.position.z),
  };
  const targets = { sit: laptop, sail: boat };
  const v = new THREE.Vector3();
  function placeChoices() {
    for (const key of ["sit", "sail"]) {
      v.copy(anchors[key]).project(camera);
      const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
      const el = choices[key];
      el.classList.toggle("is-offscreen", off);
      el.classList.add("is-placed");
      // Keep the whole label on screen, however close its object sits to the edge.
      const half = el.offsetWidth / 2 + 12;
      const x = Math.min(innerWidth - half, Math.max(half, ((v.x + 1) / 2) * innerWidth));
      el.style.setProperty("--x", `${x}px`);
      el.style.setProperty("--y", `${((1 - v.y) / 2) * innerHeight - 10}px`);
    }
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hit = (ev) => {
    ndc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const key of ["sit", "sail"]) if (ray.intersectObject(targets[key], true).length) return key;
    return null;
  };
  renderer.domElement.addEventListener("pointermove", (ev) => {
    const key = hit(ev);
    renderer.domElement.style.cursor = key ? "pointer" : "";
    for (const k of ["sit", "sail"]) choices[k].classList.toggle("is-hot", k === key);
  });
  renderer.domElement.addEventListener("click", (ev) => {
    const key = hit(ev);
    if (key) stepIn(key);
  });
  for (const key of ["sit", "sail"]) {
    choices[key].addEventListener("click", (ev) => { ev.preventDefault(); stepIn(key); });
  }

  // ── The step in and step out: the one long motion on the site (ui-craft) ──
  // sessionStorage remembers that the visitor sat down, so coming back to the pier (by the
  // simple page's shutdown button or the browser's back key) plays the step out.
  const STEP_KEY = "ulvang-step";
  const remember = (v) => { try { v ? sessionStorage.setItem(STEP_KEY, v) : sessionStorage.removeItem(STEP_KEY); } catch { /* fine */ } };
  const recall = () => { try { return sessionStorage.getItem(STEP_KEY); } catch { return null; } };
  let stepping = null;
  let boatDip = 0; // how far the boat is pressed down by someone stepping in
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const anticipate = (t) => (t < 0.18 ? -0.05 * Math.sin((Math.PI * t) / 0.18) : ease((t - 0.18) / 0.82));
  // The pose where the laptop's screen exactly fills the view.
  function screenPose() {
    const centre = display.getWorldPosition(new THREE.Vector3());
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(display.getWorldQuaternion(new THREE.Quaternion()));
    const fovV = THREE.MathUtils.degToRad(camera.fov);
    const fovH = 2 * Math.atan(Math.tan(fovV / 2) * camera.aspect);
    const dist = Math.min((SCREEN_H / 2) / Math.tan(fovV / 2), (SCREEN_W / 2) / Math.tan(fovH / 2)) * 0.97;
    return { pos: centre.clone().addScaledVector(normal, dist), look: centre };
  }
  const veilUp = () => {
    const veil = Object.assign(document.createElement("div"), { className: "veil" });
    document.body.append(veil);
    requestAnimationFrame(() => veil.classList.add("is-on"));
  };
  function stepIn(key) {
    if (stepping) return;
    const href = choices[key].href;
    const leave = () => { location.href = href; };
    if (key === "sit") remember("sat");
    root.classList.add("is-stepping");
    if (reduced.matches) { // a short crossfade instead of the flight
      veilUp();
      setTimeout(leave, 250);
      return;
    }
    const from = { pos: camera.position.clone(), look: camLook.clone() };
    if (key === "sail") {
      // Stand up, walk down the pier, step aboard, look out along the fjord (sailFrame).
      const to = { pos: new THREE.Vector3(boat.position.x - 0.3, 2.3, boat.position.z + 2.8), look: new THREE.Vector3(boat.position.x + 6, 0.8, -70) };
      stepping = { from, to, start: performance.now(), last: performance.now(), key, leave, walking: false };
      return;
    }
    // Fly into the screen until it fills the view, then the page itself takes over.
    const to = screenPose();
    const mid = from.pos.clone().lerp(to.pos, 0.5).add(new THREE.Vector3(0, 0.25, 0)); // an arc, not a line
    stepping = { from, to, mid, start: performance.now(), duration: 950, key, leave, curve: anticipate };
  }
  // The step out: from the screen filling the view, back to where the visitor sits.
  function stepOut(delay = 0) {
    remember(null);
    resetPier();
    if (reduced.matches) return;
    const from = screenPose(), to = poseFor(mode);
    const mid = from.pos.clone().lerp(to.pos, 0.5).add(new THREE.Vector3(0, 0.25, 0));
    character.visible = false;
    root.classList.add("is-stepping");
    camera.position.copy(from.pos);
    camLook.copy(from.look);
    stepping = { from, to, mid, start: performance.now() + delay, duration: 950, key: "out", curve: ease };
  }
  // Back to the pier as if just arrived: used when the browser restores this page from its cache.
  function resetPier() {
    stepping = null;
    root.classList.remove("is-stepping");
    document.querySelectorAll(".veil").forEach((n) => n.remove());
    character.rotation.y = 0;
    character.position.set(0, 0, SEAT_Z);
    boatDip = 0;
    pose(0);
    character.visible = mode === "third";
    camPos.copy(poseFor(mode).pos);
    camLook.copy(poseFor(mode).look);
  }
  // ── Set sail: stand up, walk to the boat, step aboard ──
  const SAIL = { stand: 650, walk: 1900, board: 1500, look: 600 };
  const SAIL_TOTAL = SAIL.stand + SAIL.walk + SAIL.board + SAIL.look;
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const smoothstep = (x) => x * x * (3 - 2 * x);
  const headingOf = (dx, dz) => Math.atan2(-dx, -dz); // the y-rotation that faces along (dx, dz)
  // The route: step out beside the table, then down the pier's free side to the boat.
  const LANE_X = PIER_W / 2 - 0.25;
  const walkFrom = new THREE.Vector3(), walkTo = new THREE.Vector3(LANE_X, 0, PIER_TO + 0.7);
  const route = [walkFrom, new THREE.Vector3(LANE_X, 0, SEAT_Z + STAND.z), walkTo];
  const routeLength = () => route[0].distanceTo(route[1]) + route[1].distanceTo(route[2]);
  function alongRoute(d, out) { // position at distance d, and the heading of that stretch
    const first = route[0].distanceTo(route[1]);
    const [a, b, t] = d < first ? [route[0], route[1], d / first] : [route[1], route[2], (d - first) / route[1].distanceTo(route[2])];
    out.copy(a).lerp(b, Math.min(1, t));
    return headingOf(b.x - a.x, b.z - a.z);
  }
  const STRIDE = 0.34; // metres per half step
  // A walk cycle: legs swing in opposition, the back knee bends, arms swing against the legs.
  function walkPose(cycle, amount) {
    const sw = Math.sin(cycle) * amount;
    pelvis.position.set(0, STAND.y - Math.abs(Math.cos(cycle)) * 0.025 * amount, 0);
    spine.rotation.x = 0.05 * amount;
    limbs.hips[0].rotation.x = 0.42 * sw;
    limbs.hips[1].rotation.x = -0.42 * sw;
    limbs.knees[0].rotation.x = -0.6 * Math.max(0, -Math.sin(cycle)) * amount;
    limbs.knees[1].rotation.x = -0.6 * Math.max(0, Math.sin(cycle)) * amount;
    limbs.shoulders[0].rotation.x = STAND.shoulder - 0.35 * sw;
    limbs.shoulders[1].rotation.x = STAND.shoulder + 0.35 * sw;
    for (const el of limbs.elbows) el.rotation.x = STAND.elbow + 0.2 * amount;
  }
  const head = new THREE.Vector3(), fwd = new THREE.Vector3(), want = new THREE.Vector3(), wantLook = new THREE.Vector3();

  // Stepping aboard: face the boat, crouch on the back leg while the front leg reaches down
  // onto the deck, shift the weight over, swing the back leg in over the gunwale, stand.
  // Keys: f = share of the way across, g = share of the drop, then joint angles (front, back).
  const ABOARD = [
    { t: 0.0, f: 0.0, g: 0.0, hipF: 0.0, kneeF: 0.0, hipB: 0.0, kneeB: 0.0, spine: 0.0, arms: 0.06 },
    { t: 0.22, f: 0.12, g: 0.18, hipF: 0.75, kneeF: -1.0, hipB: 0.45, kneeB: -0.8, spine: 0.3, arms: 0.4 },
    { t: 0.48, f: 0.42, g: 0.55, hipF: 0.35, kneeF: -0.15, hipB: 0.85, kneeB: -1.25, spine: 0.32, arms: 0.45 },
    { t: 0.74, f: 0.82, g: 0.95, hipF: 0.05, kneeF: -0.25, hipB: 1.05, kneeB: -1.45, spine: 0.15, arms: 0.25 },
    { t: 1.0, f: 1.0, g: 1.0, hipF: 0.0, kneeF: 0.0, hipB: 0.0, kneeB: 0.0, spine: 0.0, arms: 0.06 },
  ];
  function aboardAt(t) {
    let i = 0;
    while (i < ABOARD.length - 2 && t > ABOARD[i + 1].t) i++;
    const a = ABOARD[i], b = ABOARD[i + 1], u = smoothstep(clamp01((t - a.t) / (b.t - a.t)));
    const out = {};
    for (const key in a) out[key] = a[key] + (b[key] - a[key]) * u;
    return out;
  }
  const TURN_MS = 250;
  function boardFrame(ms) {
    // Land on the open deck behind the wheelhouse, on the side nearest the pier.
    const deck = boat.localToWorld(new THREE.Vector3(-0.3, -0.12, 1.4));
    const toBoat = headingOf(deck.x - walkTo.x, deck.z - walkTo.z);
    const step = clamp01((ms - TURN_MS) / (SAIL.board - 2 * TURN_MS));
    const settle = clamp01((ms - (SAIL.board - TURN_MS)) / TURN_MS);
    // Turn to the boat first; once aboard, turn to face the way it points.
    const turnIn = ease(clamp01(ms / TURN_MS));
    character.rotation.y = stepping.walkHeading + (toBoat - stepping.walkHeading) * turnIn + (boat.rotation.y - toBoat) * ease(settle);
    const k = aboardAt(step);
    const drop = DECK_Y - (deck.y + 0.02);
    character.position.set(walkTo.x + (deck.x - walkTo.x) * k.f, -drop * k.g, walkTo.z + (deck.z - walkTo.z) * k.f);
    walkPose(0, 0);
    // Bending both knees lowers the hips; keep the pelvis height consistent with the legs.
    pelvis.position.y = STAND.y - (1 - Math.cos(k.kneeB)) * 0.12;
    limbs.hips[1].rotation.x = k.hipF; limbs.knees[1].rotation.x = k.kneeF;
    limbs.hips[0].rotation.x = k.hipB; limbs.knees[0].rotation.x = k.kneeB;
    spine.rotation.x = k.spine;
    for (const sh of limbs.shoulders) sh.rotation.x = k.arms;
    // The boat dips a little as his weight comes aboard, then rides back up.
    boatDip = step > 0.45 ? 0.06 * Math.sin(Math.PI * clamp01((step - 0.45) / 0.55)) : 0;
  }
  function sailFrame(now) {
    const ms = now - stepping.start;
    const dt = Math.min(0.05, (now - stepping.last) / 1000);
    stepping.last = now;
    if (ms < SAIL.stand) {
      pose(ease(ms / SAIL.stand));
    } else {
      if (!stepping.walking) { // hand over from the stand-up: put the figure's origin under the pelvis
        stepping.walking = true;
        walkFrom.set(character.position.x, 0, character.position.z + STAND.z);
        character.position.copy(walkFrom);
        pelvis.position.z = 0;
        stepping.walkHeading = 0;
      }
      const w = ms - SAIL.stand;
      if (w < SAIL.walk) { // down the pier
        const s = w / SAIL.walk, d = smoothstep(s) * routeLength();
        const target = alongRoute(d, character.position);
        // Turn smoothly into each stretch of the route rather than snapping.
        let diff = target - stepping.walkHeading;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        stepping.walkHeading += diff * (1 - Math.exp(-10 * dt));
        character.rotation.y = stepping.walkHeading;
        const amount = clamp01(s * 6) * clamp01((1 - s) * 6);
        walkPose((d / STRIDE) * Math.PI, amount);
      } else {
        boardFrame(w - SAIL.walk);
      }
    }
    // The camera follows: over the shoulder in third person, through the eyes in first.
    const third = mode === "third";
    character.visible = third;
    head.copy(character.position).add(pelvis.position).y += 0.71;
    const r = character.rotation.y;
    fwd.set(-Math.sin(r), 0, -Math.cos(r));
    if (ms > SAIL.stand + SAIL.walk + SAIL.board * 0.75) {
      want.copy(stepping.to.pos);
      wantLook.copy(stepping.to.look);
    } else if (third) {
      want.copy(head).addScaledVector(fwd, -2.4).add(v.set(0.4, 0.7, 0));
      wantLook.copy(head).addScaledVector(fwd, 4).add(v.set(0, -0.5, 0));
    } else {
      want.copy(head).addScaledVector(fwd, 0.12);
      wantLook.copy(head).addScaledVector(fwd, 5).add(v.set(0, -0.4, 0));
    }
    const k = 1 - Math.exp(-(third ? 4 : 7) * dt);
    camera.position.lerp(want, k);
    camLook.lerp(wantLook, k);
    if (ms >= SAIL_TOTAL && !stepping.done) {
      stepping.done = true;
      veilUp();
      setTimeout(stepping.leave, 300);
    }
  }

  // A click or a key during a flight skips to its end (ui-craft: the step in is skippable).
  function skipFlight() {
    if (!stepping || stepping.done) return;
    if (stepping.key === "out") {
      stepping.start = -Infinity; // the next frame lands it
    } else {
      stepping.done = true;
      stepping.leave();
    }
  }
  addEventListener("pointerdown", skipFlight);
  addEventListener("keydown", (ev) => { if (["Escape", "Enter", " "].includes(ev.key)) skipFlight(); });

  function stepFrame(now) {
    if (stepping.key === "sail") return sailFrame(now);
    const { from, to, mid, start, duration, key, leave, curve } = stepping;
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    const k = curve(t);
    const a = from.pos.clone().lerp(mid, k), b = mid.clone().lerp(to.pos, k);
    camera.position.copy(a.lerp(b, k));
    camLook.copy(from.look).lerp(to.look, Math.min(1, Math.max(0, k)));
    if (key === "sit" && t > 0.35) character.visible = false;
    if (key === "out" && t > 0.55) character.visible = mode === "third";
    if (t < 1 || stepping.done) return;
    stepping.done = true;
    if (key === "out") { // arrived: hand the camera back to the idle pose
      camPos.copy(camera.position);
      stepping = null;
      root.classList.remove("is-stepping");
    } else {
      leave();
    }
  }
  // Coming back with the browser's back key restores this page from its cache, mid-flight.
  addEventListener("pageshow", (ev) => {
    if (!ev.persisted) return;
    if (recall()) stepOut();
    else resetPier();
  });

  // ── Size, loop, first frame ──
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h);
    css.setSize(w, h);
    camera.aspect = w / h;
    // A narrow phone needs a wider view to keep the laptop and the boat in frame.
    camera.fov = w / h < 0.8 ? 68 : 50;
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize);
  resize();
  camPos.copy(poseFor(mode).pos);
  camLook.copy(poseFor(mode).look);

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    waterU.uTime.value = t;
    const bob = reduced.matches ? 0 : Math.sin(t * 1.1) * 0.05;
    boat.position.y = 0.25 + bob - boatDip;
    boat.rotation.z = reduced.matches ? 0 : Math.sin(t * 0.8) * 0.03;
    boat.updateMatrixWorld();
    ropeEnds[1].set(boat.position.x - 0.55, boat.position.y + 0.15, boat.position.z + 2);
    rope.geometry.setFromPoints([ropeEnds[0], ropeEnds[0].clone().lerp(ropeEnds[1], 0.5).add(new THREE.Vector3(0, -0.25, 0)), ropeEnds[1]]);
    if (stepping) {
      stepFrame(performance.now());
    } else {
      const pose = poseFor(mode);
      const k = 1 - Math.exp(-6 * dt); // settle into a camera switch
      camPos.lerp(pose.pos, k);
      camLook.lerp(pose.look, k);
      const sway = reduced.matches ? 0 : 1;
      camera.position.copy(camPos).add(v.set(Math.sin(t * 0.5) * 0.01 * sway, Math.sin(t * 0.7) * 0.008 * sway, 0));
      const look = camLook.clone().add(v.set(pointer.x * 0.9 * sway, -pointer.y * 0.4 * sway, 0));
      camera.lookAt(look);
    }
    if (stepping) camera.lookAt(camLook);
    if (lampLight.intensity > 0 && !reduced.matches) lampLight.intensity = 9 + Math.sin(t * 13) * 0.25 + Math.sin(t * 7.3) * 0.2;
    sky.position.copy(camera.position);
    stars.position.copy(camera.position);
    renderer.render(scene, camera);
    css.render(cssScene, camera);
    if (!stepping) placeChoices();
  });

  // Arriving back from the simple page: start inside the screen and step out.
  const arriving = !!recall();
  // Hold on the screen until the scene has faded in (the postcard is up first), then pull back.
  if (arriving) { iframe.src = "simple/"; stepOut(450); }

  // First frame drawn: fade the postcard out, then load the laptop's page.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  root.classList.add("has-3d");
  if (!arriving) setTimeout(() => { iframe.src = "simple/"; }, 600);
}

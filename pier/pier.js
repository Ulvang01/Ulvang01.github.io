// The pier: a 3D scene at the cabin place by Ulvangsfjorden. The visitor arrives seated at the
// laptop with two choices, sit down (its screen is the live simple page) or set sail in the
// boat, and can stand up and walk the family land around it, where the content lies as finds.
// Art direction and budget: the scene-art skill. Words: GLOSSARY.md. Plan: docs/world/.
import * as THREE from "three";
import { CSS3DRenderer, CSS3DObject } from "three/addons/renderers/CSS3DRenderer.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { currentMood, setMood, onMoodChange } from "../js/mood.js";
import { load, el } from "../js/content.js";
import { hash, fbm, smooth, clamp01, ease } from "../js/scene/noise.js";
import { createCharacter, EYE } from "../js/scene/character.js";
import { createWalker } from "../js/scene/walker.js";
import { createInput } from "../js/scene/input.js";
import { createFinds } from "../js/scene/finds.js";
import { ground, inside, FAMILY_LAND, BREAKWATER, NAUST, BOATHOUSES, SLIPWAY, SHED, LANDMARKS, GANGWAY, ROADS } from "./land.js";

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
  renderer.domElement.style.touchAction = "none";
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const cssScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 3000);
  const FOG_NEAR = 150, FOG_FAR = 1300;
  scene.fog = new THREE.Fog(P.sky, FOG_NEAR, FOG_FAR);

  // Smooth low-poly: few polygons, smooth shading (scene-art).
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...extra });
  const shadowed = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const v = new THREE.Vector3();

  // ── Sky dome: horizon to zenith, stars at night ──
  const skyUniforms = { uHorizon: { value: P.sky.clone() }, uZenith: { value: P.sky.clone().lerp(P.fjord, 0.6) } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), new THREE.ShaderMaterial({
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
    const u = hash(i, 1), w = hash(i, 2);
    const theta = u * Math.PI * 2, phi = Math.acos(0.08 + w * 0.92);
    starPos.push(Math.sin(phi) * Math.cos(theta) * 1300, Math.cos(phi) * 1300, Math.sin(phi) * Math.sin(theta) * 1300);
  }
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0 }));
  scene.add(stars);

  // ── Light: one sun (or moon) whose shadow follows the character, a sky fill, the pier lamp ──
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  const sunOffset = new THREE.Vector3(-30, 40, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 140 });
  scene.add(hemi, sun, sun.target);

  // ── Water: Ulvangsfjorden and the deep fjord ──
  const waterU = {
    uTime: { value: 0 }, uDeep: { value: P.fjord.clone() }, uSky: { value: P.sky.clone() },
    uFog: { value: P.sky.clone() }, uSun: { value: sunOffset.clone().normalize() }, uGlint: { value: 1 },
  };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600, 220, 220).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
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
        float f = clamp((length(vW - cameraPosition) - ${FOG_NEAR.toFixed(1)}) / ${(FOG_FAR - FOG_NEAR).toFixed(1)}, 0.0, 1.0);
        gl_FragColor = vec4(mix(col, uFog, f), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(water);

  // ── The family land, its shape from pier/land.js ──
  const LAND_W = 420, LAND_D = 250, LAND_CX = 135, LAND_CZ = -30;
  const landGeo = new THREE.PlaneGeometry(LAND_W, LAND_D, LAND_W / 1.5, LAND_D / 1.5).rotateX(-Math.PI / 2).translate(LAND_CX, 0, LAND_CZ);
  const lp = landGeo.attributes.position, landColors = [];
  const grass = P.land.clone(), forest = P.land.clone().offsetHSL(0.02, -0.05, -0.08);
  const rockC = new THREE.Color(0x8d8a85), rockTint = new THREE.Color(), sand = new THREE.Color(0xd9cba6), gravel = new THREE.Color(0x9e9584), col = new THREE.Color();
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i), z = lp.getZ(i);
    const g = ground(x, z);
    lp.setY(i, g.h);
    const shade = (fbm(x * 0.3, z * 0.3) - 0.5) * 0.08;
    col.copy(grass).lerp(forest, smooth(0.45, 0.6, fbm(x * 0.03 + 7, z * 0.03)) * smooth(6, 14, g.coast)).offsetHSL(0, 0, shade);
    const rocky = Math.max(1 - smooth(0.3, 3.5, g.coast), 1 - smooth(2.5, 4.5, g.breakwater), g.berg * (1 - smooth(4, 14, g.coast)));
    // Granite in light and dark patches, with grass taking the hollows on the bare rock.
    const stone = rockTint.copy(rockC).offsetHSL(0, 0, (fbm(x * 0.35, z * 0.35) - 0.5) * 0.3 + (hash(i, 31) - 0.5) * 0.05);
    const tufts = smooth(0.55, 0.7, fbm(x * 0.2 + 11, z * 0.2)) * smooth(2, 6, g.coast);
    col.lerp(stone, rocky * (1 - g.beach) * (1 - tufts * 0.8)).lerp(sand, g.beach).lerp(gravel, Math.max(1 - smooth(0.2, 1.3, g.road), (g.cove || 0) * 0.85));
    landColors.push(col.r, col.g, col.b);
  }
  landGeo.setAttribute("color", new THREE.Float32BufferAttribute(landColors, 3));
  landGeo.computeVertexNormals();
  const landMat = mat(0xffffff, { vertexColors: true });
  const land = new THREE.Mesh(landGeo, landMat);
  land.receiveShadow = true;
  scene.add(land);

  // ── The roads: Fv213 in asphalt with white edge lines, and the gravel track down to the harbour ──
  // A strip laid just above the flat cut that land.js makes for each road.
  const strip = (points, from, to, lift) => {
    const pos = [], index = [];
    points.forEach(([x, y, z], i) => {
      const [ax, , az] = points[Math.max(0, i - 1)], [bx, , bz] = points[Math.min(points.length - 1, i + 1)];
      const len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len;
      pos.push(x + nx * from, y + lift, z + nz * from, x + nx * to, y + lift, z + nz * to);
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    });
    const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(index).computeVertexNormals();
    return geo;
  };
  const roadMats = { asphalt: mat(0x4d4f52, { roughness: 0.95 }), gravel: mat(0xa59c8a, { roughness: 1 }) };
  const edgeLine = mat(0xe9e6dc, { roughness: 0.9 });
  for (const { kind, halfW, points } of ROADS) {
    // The asphalt lies a hair above the gravel, so it wins where the track runs onto the road.
    const road = new THREE.Mesh(strip(points, -halfW, halfW, kind === "asphalt" ? 0.06 : 0.04), roadMats[kind]);
    road.receiveShadow = true;
    scene.add(road);
    if (kind !== "asphalt") continue;
    for (const side of [-1, 1]) {
      const edge = side * (halfW - 0.3);
      scene.add(new THREE.Mesh(strip(points, edge - 0.06, edge + 0.06, 0.07), edgeLine));
    }
  }

  // ── The far side: Reinesaksla to the north, Dønnamannen to the west, the Seven Sisters to the south ──
  const ridgeMat = mat(0x6d7a84), rockyRidgeMat = mat(0x6d7a84, { flatShading: true });
  for (const { x, z, rot, length, width, peaks, rough = 0, faceted = false } of Object.values(LANDMARKS)) {
    const depth = 180;
    const geo = new THREE.PlaneGeometry(length, depth, Math.round(length / (faceted ? 11 : 5)), faceted ? 10 : 14).rotateX(-Math.PI / 2);
    const rp = geo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const lx = rp.getX(i), lz = rp.getZ(i);
      let tall = 0;
      for (const [px, ph, pw = width, sharp = 2] of peaks) tall += ph * Math.exp(-((Math.abs(lx - px) / (pw * Math.SQRT2)) ** sharp));
      // Rough rock: the slopes broken into crags, more on the tall parts than in the saddles.
      if (rough) tall *= 1 + rough * ((fbm(lx * 0.035 + 11, lz * 0.06) - 0.5) * 2 + (fbm(lx * 0.12, lz * 0.15 + 4) - 0.5));
      const y = 2 + fbm(lx * 0.02, 3 + x * 0.01) * 10 + tall;
      rp.setY(i, y * Math.exp(-(lz * lz) / (2 * (depth * 0.2) ** 2)) - 4);
    }
    geo.computeVertexNormals();
    const ridge = new THREE.Mesh(geo, faceted ? rockyRidgeMat : ridgeMat);
    ridge.position.set(x, 0, z);
    ridge.rotation.y = rot;
    scene.add(ridge);
  }

  // ── The pier: a floating dock of three pontoons, and a gangway down to it from the rock ──
  // Modelled in Blender (scripts/blender/dock.py); these numbers and GANGWAY in land.js must match it.
  const DECK_Y = 0.45, PIER_FROM = -0.6, PIER_TO = -12, PIER_W = 2.4;
  const woodMat = mat(P.wood);
  // The models from Blender (ADR 0003), loaded together before the first frame.
  const loader = new GLTFLoader();
  const model = (name) => loader.loadAsync(new URL(`../assets/models/${name}.glb`, import.meta.url).href).then((g) => {
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      shadowed(o);
      if (o.material.name === "wood") o.material = woodMat; // the wood follows the mood
    });
    return g.scene;
  });
  const [dock, rockModels, shed, naustModels, boatModel] = await Promise.all([model("dock"), model("rocks"), model("shed"), model("naust"), model("boat")]);
  scene.add(dock);

  // ── Table, bench and the laptop at the end of the pier ──
  // The table stands partway out the dock, so the boat moored alongside the outer end lies ahead and to the right.
  const TABLE_Z = -5.6, TOP_Y = DECK_Y + 0.76, SEAT_Z = -4.75, SEAT_Y = DECK_Y + 0.46;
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

  // ── The lamp on the pier (lit at Night) ──
  const LAMP = { x: -PIER_W / 2 + 0.15, z: -3.5 };
  const lamp = new THREE.Group();
  lamp.add(shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.3, 8), mat(0x2b2b30))).translateY(DECK_Y + 1.15));
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffc36b, emissiveIntensity: 0 });
  lamp.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), bulbMat).translateY(DECK_Y + 2.35));
  const lampLight = new THREE.PointLight(0xffc36b, 0, 18, 1.4);
  lampLight.position.y = DECK_Y + 2.3;
  lamp.add(lampLight);
  lamp.position.set(LAMP.x, 0, LAMP.z);
  scene.add(lamp);

  // ── The boat: a small open centre-console boat from Blender (scripts/blender/boat.py), its bow at
  // local -z, moored alongside the dock's outer end against the fenders, bow out. A stern line and a
  // bow line run from its port cleats to the dock's cleats (dock.py). ──
  const boat = new THREE.Group();
  boat.add(boatModel);
  const BOAT = { x: PIER_W / 2 + 0.06 + 1.0 + 0.06, z: -9.4 }; // dock edge, fender, half the beam (boat.py)
  boat.position.set(BOAT.x, 0.25, BOAT.z);
  scene.add(boat);
  const ropeMat = new THREE.LineBasicMaterial({ color: 0xcbb994 });
  const lines = [
    { dock: new THREE.Vector3(PIER_W / 2 - 0.16, DECK_Y + 0.06, -7.3), cleat: new THREE.Vector3(-0.86, 0.3, 2.15) },  // stern: CLEAT
    { dock: new THREE.Vector3(PIER_W / 2 - 0.16, DECK_Y + 0.06, -11.3), cleat: new THREE.Vector3(-0.62, 0.39, -1.9) }, // bow: BOW_CLEAT
  ].map((l) => ({ ...l, at: new THREE.Vector3(), mesh: new THREE.Line(new THREE.BufferGeometry(), ropeMat) }));
  for (const l of lines) scene.add(l.mesh);

  // ── Rock: granite boulders and slabs from Blender, scattered as instances (one draw call a shape) ──
  const shapes = { boulder: [], slab: [] };
  rockModels.traverse((o) => { if (o.isMesh) shapes[o.name.split("-")[0]]?.push({ mesh: o, matrices: [] }); });
  const putRock = (kind, k, x, y, z, size, tilt = 0.25) => {
    const list = shapes[kind], shape = list[Math.floor(hash(k, 40) * list.length)];
    q.setFromEuler(e.set((hash(k, 41) - 0.5) * tilt, hash(k, 42) * Math.PI * 2, (hash(k, 43) - 0.5) * tilt));
    shape.matrices.push(new THREE.Matrix4().compose(p.set(x, y, z), q, s.set(size, size * (0.85 + hash(k, 44) * 0.3), size)));
  };
  // The breakwater: boulders piled along its ridge, the biggest on top.
  let rockCount = 0;
  // Where the shed and its deck stand on the breakwater's root, no boulder pokes through.
  const underShed = (x, z) => {
    const dx = x - SHED.x, dz = z - SHED.z, c = Math.cos(SHED.rot), sn = Math.sin(SHED.rot);
    const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
    return lx > -2.2 && lx < 4.5 && Math.abs(lz) < 2.3;
  };
  for (let i = 0; i < BREAKWATER.length - 1; i++) {
    const [ax, az] = BREAKWATER[i], [bx, bz] = BREAKWATER[i + 1];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.2);
    const nx = -(bz - az), nz = bx - ax, len = Math.hypot(nx, nz);
    for (let j = 0; j < n; j++) {
      const t = j / n;
      for (const side of [-2.6, -1.3, 0, 1.3, 2.6]) {
        const k = rockCount++;
        const x = ax + (bx - ax) * t + (nx / len) * side + (hash(k, 3) - 0.5) * 0.8;
        const z = az + (bz - az) * t + (nz / len) * side + (hash(k, 4) - 0.5) * 0.8;
        const size = (Math.abs(side) > 2 ? 0.85 : 1.1) + hash(k, 5) * 0.45;
        if (underShed(x, z)) continue;
        putRock("boulder", k, x, ground(x, z).h - size * 0.3, z, size, 0.8);
      }
    }
  }
  // The bare rock round the harbour: slabs breaking through, boulders at the water's edge.
  const nearSlipway = (x, z) => {
    const [ax, az] = SLIPWAY.from, [bx, bz] = SLIPWAY.to, dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - t * dx, z - az - t * dz) < SLIPWAY.hw + 1.5;
  };
  const keepClear = (x, z) => (Math.abs(x) < 3.2 && z > -1.5 && z < 11) || Math.hypot(x - SHED.x, z - SHED.z) < 6.5
    || [NAUST, ...BOATHOUSES].some((b) => Math.hypot(x - b.x, z - b.z) < b.length / 2 + 3.5) || nearSlipway(x, z)
    || edgeDistTo(x, z) < 4;
  const edgeDistTo = (x, z) => ground(x, z).breakwater;
  const rockBlockers = [];
  for (let i = 0, placed = 0; i < 7000 && placed < 170; i++) {
    const x = -45 + hash(i, 50) * 135, z = -50 + hash(i, 51) * 85;
    const g = ground(x, z);
    if (g.berg < 0.35 || g.road < 2.5 || keepClear(x, z)) continue;
    const k = 5000 + i;
    if (g.coast > -1.2 && g.coast < 0.9 && hash(i, 52) < 0.55) {           // at the water's edge
      const size = 0.6 + hash(i, 53) * 0.8;
      putRock("boulder", k, x, Math.max(g.h, -0.2) - size * 0.25, z, size, 0.6);
      placed++;
    } else if (g.coast > 1.5 && g.coast < 16 && hash(i, 54) < 0.15) {      // slabs on the rock
      const size = 0.7 + hash(i, 55) * 0.9;
      putRock("slab", k, x, g.h - size * 0.12, z, size, 0.2);
      placed++;
    } else if (g.coast > 2 && g.coast < 12 && hash(i, 56) < 0.06) {       // a lone boulder now and then
      const size = 0.5 + hash(i, 57) * 0.5;
      putRock("boulder", k, x, g.h - size * 0.3, z, size, 0.5);
      rockBlockers.push({ x, z, r: size * 0.75 });
      placed++;
    }
  }
  for (const list of Object.values(shapes)) {
    for (const { mesh, matrices } of list) {
      if (!matrices.length) continue;
      const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, matrices.length);
      matrices.forEach((m, i) => inst.setMatrixAt(i, m));
      inst.computeBoundingSphere();
      scene.add(shadowed(inst));
    }
  }

  // ── The toolshed where the breakwater starts, with its deck, bench and net rack ──
  // Modelled in Blender (scripts/blender/shed.py) round the middle of its deck.
  const SHED_DECK = { hw: 1.6, hd: 1.7 };
  shed.position.set(SHED.x, SHED.floor, SHED.z);
  shed.rotation.y = SHED.rot;
  scene.add(shed);
  const atShed = (lx, lz) => {
    const c = Math.cos(SHED.rot), sn = Math.sin(SHED.rot);
    return { x: SHED.x + lx * c + lz * sn, z: SHED.z - lx * sn + lz * c };
  };
  const shedBlock = (lx, lz, hw, hd) => rockBlockers.push({ ...atShed(lx, lz), hw, hd, rot: SHED.rot });

  // ── Things the character walks around and on ──
  const gangHd = (GANGWAY.topZ - GANGWAY.bottomZ) / 2;
  const platforms = [
    { x: 0, z: (PIER_FROM + PIER_TO) / 2, hw: PIER_W / 2, hd: (PIER_FROM - PIER_TO) / 2, y: DECK_Y },
    { // the gangway slopes from the float (north end) up to the rock (south end)
      x: 0, z: (GANGWAY.topZ + GANGWAY.bottomZ) / 2, hw: GANGWAY.hw, hd: gangHd,
      yAt: (lx, lz) => GANGWAY.bottomY + ((lz + gangHd) / (2 * gangHd)) * (GANGWAY.topY - GANGWAY.bottomY),
    },
    { x: 0, z: GANGWAY.topZ + 0.85, hw: 0.85, hd: 0.95, y: GANGWAY.topY }, // the concrete landing
    { x: SHED.x, z: SHED.z, hw: SHED_DECK.hw, hd: SHED_DECK.hd, rot: SHED.rot, y: SHED.floor }, // the shed's deck
  ];
  // The shed's deck, and what stands on it (in the shed's own frame: -z is the door's side, the
  // shed stands at +x, the deck's outer edge towards the breakwater at -x).
  shedBlock(2.9, 0, 1.4, 1.2);         // the shed
  shedBlock(-1.15, -0.3, 0.22, 0.75);  // the bench
  shedBlock(0, 1.4, 1.5, 0.35);        // the net rack and the net
  shedBlock(0.9, -1.25, 0.35, 0.23);   // the fish crate
  const blockers = [
    ...rockBlockers,
    { x: 0, z: TABLE_Z, hw: 0.65, hd: 0.4 },
    { x: 0, z: SEAT_Z, hw: 0.55, hd: 0.18 },
    { x: LAMP.x, z: LAMP.z, r: 0.08 },
  ];

  // ── The naust: red boathouses from Blender (scripts/blender/naust.py). Two stand closed by the
  // cove; the third, further back on the rock, stands open, and the projects live inside it ──
  const redWall = mat(P.red);
  const naustModel = (key) => {
    const m = naustModels.getObjectByName(`naust-${key}`).clone();
    m.position.set(0, 0, 0);
    m.traverse((o) => { if (o.isMesh && o.material.name === "naust-red") o.material = redWall; });
    return m;
  };
  for (const b of BOATHOUSES) {
    const house = naustModel(b.model);
    house.position.set(b.x, b.floor, b.z);
    house.rotation.y = b.rot;
    scene.add(house);
    blockers.push({ x: b.x, z: b.z, hw: b.width / 2 + 0.1, hd: b.length / 2 + 0.1, rot: b.rot });
  }
  const naust = naustModel(NAUST.model);
  const NW = NAUST.width, NL = NAUST.length;
  const box = (w, h, d, material, x, y, z) => { const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)); m.position.set(x, y, z); naust.add(m); return m; };
  // The two doors, swung wide open against the front.
  const DOOR_OPEN = 2.75;
  const doorLeaves = [-1, 1];
  for (const side of doorLeaves) naust.getObjectByName(`naust-${NAUST.model}-door-${side < 0 ? "L" : "R"}`).rotation.y = -side * DOOR_OPEN;
  // A workbench along the left wall, crates along the right.
  box(0.7, 0.86, 2.6, woodMat, -NW / 2 + 0.47, 0.43, -1.6);
  box(0.6, 0.55, 0.6, woodMat, NW / 2 - 0.45, 0.275, -2.75);
  box(0.6, 0.4, 0.6, woodMat, NW / 2 - 0.45, 0.2, -1.8);
  box(0.4, 0.5, 0.4, woodMat, NW / 2 - 0.45, 0.25, -0.85);
  naust.position.set(NAUST.x, NAUST.floor, NAUST.z);
  naust.rotation.y = NAUST.rot;
  scene.add(naust);
  naust.updateMatrixWorld(true);
  const naustLight = new THREE.PointLight(0xffc36b, 0, 9, 1.6);
  naustLight.position.set(0, 2.2, -1.5);
  naust.add(naustLight);
  // Naust-local (x, z) to world.
  const atNaust = (lx, lz) => {
    const c = Math.cos(NAUST.rot), sn = Math.sin(NAUST.rot);
    return { x: NAUST.x + lx * c + lz * sn, z: NAUST.z - lx * sn + lz * c };
  };
  const inNaust = (x, z) => {
    const dx = x - NAUST.x, dz = z - NAUST.z, c = Math.cos(NAUST.rot), sn = Math.sin(NAUST.rot);
    return [dx * c - dz * sn, dx * sn + dz * c];
  };
  const naustBlock = (lx, lz, hw, hd, rot = 0) => blockers.push({ ...atNaust(lx, lz), hw, hd, rot: NAUST.rot + rot });
  naustBlock(-NW / 2 + 0.06, 0, 0.08, NL / 2);
  naustBlock(NW / 2 - 0.06, 0, 0.08, NL / 2);
  naustBlock(0, NL / 2 - 0.06, NW / 2, 0.08);
  naustBlock(-NW / 2 + 0.47, -1.6, 0.35, 1.3);
  naustBlock(NW / 2 - 0.45, -2.75, 0.3, 0.3);
  naustBlock(NW / 2 - 0.45, -1.8, 0.3, 0.3);
  naustBlock(NW / 2 - 0.45, -0.85, 0.2, 0.2);
  for (const side of doorLeaves) { // each open leaf, from its hinge outwards
    const a = -side * DOOR_OPEN, dx = -side * Math.cos(a), dz = side * Math.sin(a);
    naustBlock(side * NW / 2 + dx * NW / 4, -NL / 2 + dz * NW / 4, NW / 4, 0.05, Math.atan2(-dz, dx));
  }
  platforms.push({ x: NAUST.x, z: NAUST.z, hw: NW / 2, hd: NL / 2, rot: NAUST.rot, y: NAUST.floor });
  // The slipway: planks on two runners from the doors down the rock into the water.
  {
    const [fx, fz] = SLIPWAY.from, [tx, tz] = SLIPWAY.to;
    const len = Math.hypot(tx - fx, tz - fz), drop = SLIPWAY.fromY - SLIPWAY.toY, tilt = Math.atan2(drop, len);
    const slipway = new THREE.Group();
    slipway.position.set((fx + tx) / 2, (SLIPWAY.fromY + SLIPWAY.toY) / 2, (fz + tz) / 2);
    slipway.rotation.order = "YXZ";
    slipway.rotation.set(-tilt, NAUST.rot, 0);
    const run = Math.hypot(len, drop);
    for (let i = 0, n = Math.floor(run / 0.32); i < n; i++) {
      const plank = shadowed(new THREE.Mesh(new THREE.BoxGeometry(SLIPWAY.hw * 2 - 0.3, 0.05, 0.2), woodMat));
      plank.position.set(0, 0.02, -run / 2 + 0.16 + i * 0.32);
      slipway.add(plank);
    }
    for (const side of [-1, 1]) {
      const runner = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, run), woodMat));
      runner.position.set(side * (SLIPWAY.hw - 0.25), -0.08, 0);
      slipway.add(runner);
    }
    scene.add(slipway);
    platforms.push({
      x: (fx + tx) / 2, z: (fz + tz) / 2, hw: SLIPWAY.hw - 0.1, hd: len / 2, rot: NAUST.rot,
      yAt: (lx, lz) => SLIPWAY.toY + ((lz + len / 2) / len) * drop + 0.045, // local -z runs down to the water
    });
  }

  // ── Trees: rowan and birch on the slopes, not on the shore, the beach or the paths ──
  const trunkGeo = new THREE.CylinderGeometry(0.1, 0.14, 2.4, 6).translate(0, 1.2, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1, 1).translate(0, 3, 0);
  const treeSpots = [];
  const clearOf = (x, z) => Math.hypot(x, z - 6) > 9 && Math.hypot(x - SHED.x, z - SHED.z) > 7
    && [NAUST, ...BOATHOUSES].every((b) => Math.hypot(x - b.x, z - b.z) > b.length / 2 + 4);
  for (let i = 0; treeSpots.length < 420 && i < 9000; i++) {
    const x = LAND_CX - LAND_W / 2 + hash(i, 11) * LAND_W, z = LAND_CZ - LAND_D / 2 + hash(i, 12) * LAND_D;
    const g = ground(x, z);
    if (g.coast < 5 || g.beach > 0.05 || g.breakwater < 4 || g.road < 3 || !clearOf(x, z)) continue;
    if (fbm(x * 0.03 + 7, z * 0.03) < 0.48 && hash(i, 14) > 0.15) continue; // woods, with a few lone trees
    treeSpots.push([x, g.h, z, 0.8 + hash(i, 13) * 0.7]);
  }
  const trunks = new THREE.InstancedMesh(trunkGeo, mat(0xd9d4c8), treeSpots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, mat(P.land.clone().offsetHSL(0, 0.05, 0.06)), treeSpots.length);
  treeSpots.forEach(([x, y, z, k], i) => {
    m4.compose(p.set(x, y - 0.1, z), q.identity(), s.set(k, k, k));
    trunks.setMatrixAt(i, m4);
    crowns.setMatrixAt(i, m4);
    blockers.push({ x, z, r: 0.18 * k });
  });
  scene.add(shadowed(trunks), shadowed(crowns));

  const walker = createWalker({ heightAt: (x, z) => ground(x, z).h, platforms, blockers, bounds: FAMILY_LAND, inside });

  // ── The character ──
  const character = createCharacter({ mat, shadowed, seatHeight: SEAT_Y - DECK_Y });
  const { group: figure, pelvis, spine, limbs, STAND, pose, walkPose } = character;
  figure.position.set(0, DECK_Y, SEAT_Z);
  scene.add(figure);

  // ── Camera: first or third person ──
  const touch = matchMedia("(pointer: coarse)").matches;
  const CAM_KEY = "ulvang-camera";
  // Phones are always third person; desktop remembers the visitor's pick and starts in first.
  let mode = touch ? "third" : (() => { try { return localStorage.getItem(CAM_KEY); } catch { return null; } })() ?? "first";
  const poses = { // seated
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
    figure.visible = mode === "third";
  };
  const switchMode = () => {
    if (touch) return;
    mode = mode === "first" ? "third" : "first";
    try { localStorage.setItem(CAM_KEY, mode); } catch { /* fine */ }
    syncToggle();
  };
  toggle.hidden = touch;
  toggle.addEventListener("click", switchMode);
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
    sunOffset.set(night ? 25 : -30, night ? 30 : 40, night ? -40 : 20);
    waterU.uSun.value.copy(sunOffset).normalize();
    lampLight.intensity = night ? 9 : 0;
    naustLight.intensity = night ? 6 : 0;
    bulbMat.emissiveIntensity = night ? 3 : 0;
    woodMat.color.copy(P.wood);
    ridgeMat.color.set(night ? 0x26324a : 0x7b8893);
    landMat.color.set(night ? 0x5b6a78 : 0xffffff);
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

  // ── State: seated at the laptop, or up and walking ──
  let state = "seated";
  let yaw = 0, pitch3 = 0.32, pitch1 = 0.08;           // where the walking camera looks
  let gait = 0, cycle = 0;                              // the walk animation
  const walkHint = document.getElementById("walk-hint");
  const standButton = document.getElementById("stand-up");
  const findToggle = document.getElementById("find-toggle");
  walkHint.textContent = touch
    ? "Drag on the left to walk (push past the ring to sprint), on the right to look around. The arrow button jumps."
    : "WASD or arrow keys to walk, Shift to sprint, Space to jump, drag to look around or press M for mouse look, E to use, C to switch camera.";
  standButton.hidden = false;
  findToggle.hidden = false;

  // ── Finds: the projects in the naust ──
  const finds = createFinds({ camera, status, listToggle: findToggle, onGo: goToFind,
    onOpen: () => { if (document.pointerLockElement) document.exitPointerLock(); } });
  const findObjects = [];
  load("projects").then((projects) => {
    for (const project of projects) addProjectFind(project);
  }).catch((err) => console.error(err));

  // Each project as a thing in the naust. Featured ones stand in the doorway light.
  const PROPS = {
    "This site": { at: [-1.45, -2.75], top: 0.86, build: bottledPier },
    "Color Ocean": { at: [1.55, -2.75], top: 0.55, build: paintTins },
    "Game finder": { at: [1.55, -1.8], top: 0.4, build: boardGames },
    "Wake Up": { at: [-1.45, -1.1], top: 0.86, build: crt },
    "Hotline Fana": { at: [1.55, -0.85], top: 0.5, build: telephone },
  };
  let spare = 0;
  function addProjectFind(project) {
    const spot = PROPS[project.title] ?? { at: [0.4 * (spare % 2 ? 1 : -1), 0.6 + spare++ * 0.8], top: 0, build: crate };
    const prop = spot.build();
    prop.position.set(spot.at[0], spot.top, spot.at[1]);
    naust.add(prop);
    naust.updateMatrixWorld(true);
    const position = prop.getWorldPosition(new THREE.Vector3()).add(v.set(0, 0.35, 0));
    const stand = atNaust(spot.at[0] * 0.3, spot.at[1] - 1.3); // towards the doors, looking in
    findObjects.push({ object: prop, find: null });
    const find = {
      name: project.title, where: "In the naust", position, object: prop,
      standAt: new THREE.Vector3(stand.x, NAUST.floor, stand.z),
      render: (titleId) => projectPanel(project, titleId),
    };
    findObjects.at(-1).find = find;
    finds.add(find);
  }
  function projectPanel(project, titleId) {
    return el("article", { class: "panel__content" },
      el("p", { class: "panel__kicker", text: `${project.kind} · ${project.year}` }),
      el("h2", { id: titleId, text: project.title }),
      el("p", { text: project.description }),
      el("ul", { class: "panel__tags", "aria-label": "Built with" }, ...project.technologies.map((t) => el("li", { text: t }))),
      project.password && el("p", { class: "panel__password" }, "Password ", el("code", { text: project.password })),
      el("p", { class: "panel__links" },
        el("a", { class: "panel__open", href: project.link, rel: "noopener", target: "_blank" }, `Open ${project.title}`),
        el("a", { href: "simple/#projects" }, "See it on the simple page")),
    );
  }
  function bottledPier() {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.26, 6, 16).rotateZ(Math.PI / 2),
      mat(0xcfe8e0, { transparent: true, opacity: 0.35, roughness: 0.1 }));
    glass.position.y = 0.1;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.1, 10).rotateZ(Math.PI / 2), mat(0x8fb8a8, { transparent: true, opacity: 0.5 }));
    neck.position.set(0.22, 0.1, 0);
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 8).rotateZ(Math.PI / 2), mat(0xb08a5a));
    cork.position.set(0.28, 0.1, 0);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.05), mat(P.wood));
    deck.position.set(-0.02, 0.06, 0);
    const tinyBoat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.025), mat(0xf2efe8));
    tinyBoat.position.set(0.06, 0.04, 0.045);
    g.add(glass, neck, cork, deck, tinyBoat);
    return g;
  }
  function paintTins() {
    const g = new THREE.Group();
    [0x1d5a8a, 0x2f8fa0, 0x4fb3a0, 0xe0c24f, 0xc0302a].forEach((c, i) => {
      const tin = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.13, 14), mat(c, { roughness: 0.5, metalness: 0.4 })));
      tin.position.set(((i % 3) - 1) * 0.17, 0.065 + (i > 2 ? 0.13 : 0), (i > 2 ? 0.08 : -0.08));
      g.add(tin);
    });
    return g;
  }
  function boardGames() {
    const g = new THREE.Group();
    [[0x3d7fc4, 0.44, 0.3], [0xe0c24f, 0.4, 0.28], [0x2f6a35, 0.42, 0.3], [0xc0302a, 0.36, 0.26]].forEach(([c, w, d], i) => {
      const b = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), mat(c)));
      b.position.set((hash(i, 21) - 0.5) * 0.05, 0.035 + i * 0.07, 0);
      b.rotation.y = (hash(i, 22) - 0.5) * 0.3;
      g.add(b);
    });
    return g;
  }
  function crt() {
    const g = new THREE.Group();
    const body = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.38), mat(0x3a3a3c)));
    body.position.y = 0.18;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.25), new THREE.MeshStandardMaterial({ color: 0x223040, emissive: 0x4a6a80, emissiveIntensity: 0.5 }));
    screen.position.set(0.215, 0.19, 0); screen.rotation.y = Math.PI / 2;
    const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 16).rotateX(Math.PI / 2), mat(0xc0302a, { metalness: 0.4, roughness: 0.4 }));
    clock.position.set(0, 0.43, 0); clock.rotation.y = Math.PI / 2;
    const bells = [-0.04, 0.04].map((z) => new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xd9c27a, { metalness: 0.6 })).translateY(0.49).translateZ(z));
    g.add(body, screen, clock, ...bells);
    return g;
  }
  function telephone() {
    const g = new THREE.Group();
    const red = mat(0xc0302a, { roughness: 0.4 });
    const base = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.17), red));
    base.position.y = 0.04;
    const handset = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.18, 4, 10).rotateX(Math.PI / 2), red));
    handset.position.set(0, 0.11, 0);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 16), mat(0xf1ede4));
    dial.position.set(-0.07, 0.085, 0); dial.rotation.z = Math.PI / 2 - 0.4;
    g.add(base, handset, dial);
    g.rotation.y = -Math.PI / 2;
    return g;
  }
  function crate() {
    const g = new THREE.Group();
    g.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.3), mat(0x9a7a5a))).translateY(0.15));
    return g;
  }

  // ── Choices and hotspots: the laptop and the boat ──
  const anchors = {
    sit: new THREE.Vector3(0, TOP_Y + 0.32, TABLE_Z),
    sail: new THREE.Vector3(boat.position.x, 1.5, boat.position.z),
  };
  const targets = { sit: laptop, sail: boat };
  function placeChoices() {
    for (const key of ["sit", "sail"]) {
      v.copy(anchors[key]).project(camera);
      const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
      const node = choices[key];
      node.classList.toggle("is-offscreen", off);
      node.classList.add("is-placed");
      // Keep the whole label on screen, however close its object sits to the edge.
      const half = node.offsetWidth / 2 + 12;
      const x = Math.min(innerWidth - half, Math.max(half, ((v.x + 1) / 2) * innerWidth));
      node.style.setProperty("--x", `${x}px`);
      node.style.setProperty("--y", `${((1 - v.y) / 2) * innerHeight - 10}px`);
    }
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const locked = () => document.pointerLockElement === renderer.domElement;
  const hit = (ev) => {
    // With mouse look on, the pointer is the crosshair in the middle of the view.
    if (locked()) ndc.set(0, 0);
    else ndc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const key of ["sit", "sail"]) if (ray.intersectObject(targets[key], true).length) return { key };
    if (state === "walking") {
      for (const { object, find } of findObjects) {
        if (ray.intersectObject(object, true).length && find.position.distanceTo(figure.position) < 6) return { find };
      }
    }
    return null;
  };
  renderer.domElement.addEventListener("pointermove", (ev) => {
    if (ev.buttons || locked()) return;
    const h = hit(ev);
    renderer.domElement.style.cursor = h ? "pointer" : "";
    for (const k of ["sit", "sail"]) choices[k].classList.toggle("is-hot", h?.key === k);
  });
  renderer.domElement.addEventListener("click", (ev) => {
    if (input.wasDrag() || finds.isOpen()) return;
    const h = hit(ev);
    if (h?.key) stepIn(h.key);
    else if (h?.find) finds.open(h.find);
    else if (locked()) finds.use(); // a click uses what is in reach, like E
  });
  for (const key of ["sit", "sail"]) {
    choices[key].addEventListener("click", (ev) => { ev.preventDefault(); stepIn(key); });
  }

  // ── Input ──
  const input = createInput(renderer.domElement, { enabled: () => !finds.isOpen() });
  // A button clicked with the mouse hands the keys back to the scene, so Space then jumps instead
  // of pressing that button again. Keyboard focus (Tab) stays where it is.
  addEventListener("click", (ev) => { if (ev.detail > 0) ev.target.closest?.("button")?.blur(); }, true);
  input.on("move", () => { if (state === "seated" && !stepping) standUp(); });
  input.on("use", () => { if (state === "walking" && !stepping) finds.use(); });
  input.on("jump", () => { if (state === "walking" && !stepping && !finds.isOpen()) jump(); });
  // On a touch screen the jump has its own button; pointerdown, so it answers at once.
  const jumpButton = document.getElementById("jump");
  jumpButton.hidden = !touch;
  jumpButton.addEventListener("pointerdown", (ev) => { ev.preventDefault(); input.press("jump"); });
  jumpButton.addEventListener("click", (ev) => { if (ev.detail === 0) input.press("jump"); }); // keyboard or switch access
  standButton.addEventListener("click", () => { if (state === "seated" && !stepping) standUp(); });

  // ── Mouse look: the view swallows the pointer and the mouse turns the head, as in a game.
  // Esc gives the pointer back; so does anything that needs it (a panel, the step in).
  const lookToggle = document.getElementById("look-toggle");
  lookToggle.hidden = touch || !renderer.domElement.requestPointerLock;
  const lockMouse = async () => {
    if (stepping) return;
    if (state === "seated") standUp();
    try {
      await renderer.domElement.requestPointerLock({ unadjustedMovement: true });
    } catch {
      try { await renderer.domElement.requestPointerLock(); } catch { status.textContent = "This browser won’t lend the mouse pointer. Drag to look around instead."; }
    }
  };
  lookToggle.addEventListener("click", lockMouse);
  document.addEventListener("pointerlockerror", () => {
    status.textContent = "This browser won’t lend the mouse pointer here. Drag to look around instead.";
  });
  document.addEventListener("pointerlockchange", () => {
    const on = locked();
    root.classList.toggle("is-locked", on);
    lookToggle.setAttribute("aria-pressed", String(on));
    status.textContent = on
      ? "Mouse look is on: move the mouse to look, click or press E to use what is in reach, M or Esc to get the pointer back."
      : "Mouse look is off.";
  });
  const releaseMouse = () => { if (locked()) document.exitPointerLock(); };
  // Space stands up from the bench. It runs before the skip-motion key handler, so the same
  // press doesn't also skip the stand-up it starts.
  addEventListener("keydown", (ev) => {
    const free = document.activeElement === document.body || document.activeElement === renderer.domElement;
    if (ev.code !== "Space" || !free || state !== "seated" || stepping || finds.isOpen()) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    standUp();
  });
  addEventListener("keydown", (ev) => {
    if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey || ev.target.closest?.("input, textarea") || finds.isOpen()) return;
    if (ev.code === "KeyC") switchMode();
    // M turns mouse look on and off (Esc also turns it off).
    if (ev.code === "KeyM" && !lookToggle.hidden) locked() ? releaseMouse() : lockMouse();
  });

  // ── Motions: the step in and step out, standing up, and the scripted walks ──
  // sessionStorage remembers that the visitor sat down, so coming back to the pier (by the
  // simple page's shutdown button or the browser's back key) plays the step out.
  const STEP_KEY = "ulvang-step";
  const remember = (val) => { try { val ? sessionStorage.setItem(STEP_KEY, val) : sessionStorage.removeItem(STEP_KEY); } catch { /* fine */ } };
  const recall = () => { try { return sessionStorage.getItem(STEP_KEY); } catch { return null; } };
  let stepping = null;
  let boatDip = 0; // how far the boat is pressed down by someone stepping in
  const anticipate = (t) => (t < 0.18 ? -0.05 * Math.sin((Math.PI * t) / 0.18) : ease((t - 0.18) / 0.82));
  const smoothstep = (x) => x * x * (3 - 2 * x);
  const headingOf = (dx, dz) => Math.atan2(-dx, -dz); // the y-rotation that faces along (dx, dz)
  const turnToward = (from, to, k) => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + d * k; };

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
    return veil;
  };
  const veilDown = (veil) => {
    veil.classList.remove("is-on");
    veil.addEventListener("transitionend", () => veil.remove(), { once: true });
    setTimeout(() => veil.remove(), 600);
  };

  function stepIn(key) {
    if (stepping) return;
    releaseMouse();
    finds.closePanel();
    finds.hideAll();
    const href = choices[key].href;
    const leave = () => { location.href = href; };
    if (key === "sit") remember("sat");
    root.classList.add("is-stepping");
    if (reduced.matches) { // a short crossfade instead of the flight
      veilUp();
      setTimeout(leave, 250);
      return;
    }
    if (state === "walking") return walkThere(key, leave);
    if (key === "sail") {
      stepping = { key, script: true, start: performance.now(), last: performance.now(), standMs: SAIL.stand, leave };
      return;
    }
    flyIntoScreen(leave);
  }
  // Fly into the screen until it fills the view, then the page itself takes over.
  function flyIntoScreen(leave) {
    const from = { pos: camera.position.clone(), look: camLook.clone() };
    const to = screenPose();
    const mid = from.pos.clone().lerp(to.pos, 0.5).add(new THREE.Vector3(0, 0.25, 0)); // an arc, not a line
    stepping = { from, to, mid, start: performance.now(), duration: 950, key: "sit", leave, curve: anticipate };
  }
  // The step out: from the screen filling the view, back to where the visitor sits.
  function stepOut(delay = 0) {
    remember(null);
    resetPier();
    if (reduced.matches) return;
    const from = screenPose(), to = poseFor(mode);
    const mid = from.pos.clone().lerp(to.pos, 0.5).add(new THREE.Vector3(0, 0.25, 0));
    figure.visible = false;
    root.classList.add("is-stepping");
    camera.position.copy(from.pos);
    camLook.copy(from.look);
    stepping = { from, to, mid, start: performance.now() + delay, duration: 950, key: "out", curve: ease };
  }
  // Back to the pier as if just arrived: used when the browser restores this page from its cache.
  function resetPier() {
    stepping = null;
    state = "seated";
    root.classList.remove("is-stepping", "is-walking");
    document.querySelectorAll(".veil").forEach((n) => n.remove());
    figure.rotation.y = 0;
    figure.position.set(0, DECK_Y, SEAT_Z);
    boatDip = 0;
    pose(0);
    figure.visible = mode === "third";
    camPos.copy(poseFor(mode).pos);
    camLook.copy(poseFor(mode).look);
    finds.closePanel();
    finds.hideAll();
  }

  // ── Standing up: from the bench to walking ──
  const STAND_MS = 650;
  function standUp(instant = false) {
    yaw = 0;
    if (instant || reduced.matches) { pose(1); return becomeWalker(); }
    root.classList.add("is-walking");
    stepping = { key: "stand", start: performance.now(), last: performance.now() };
  }
  function becomeWalker() {
    stepping = null;
    state = "walking";
    root.classList.add("is-walking");
    // Put the figure's origin under the pelvis, now that he stands.
    figure.position.set(figure.position.x, DECK_Y, SEAT_Z + STAND.z);
    walkPose(0, 0);
    gait = 0;
    status.textContent = touch
      ? "You stand up. Drag on the left to walk; the projects are in the open naust, furthest along the shore."
      : "You stand up. Walk with WASD or the arrow keys; the projects are in the open naust, furthest along the shore.";
  }
  function standFrame(now) {
    const t = clamp01((now - stepping.start) / STAND_MS);
    pose(ease(t));
    const dt = Math.min(0.05, (now - stepping.last) / 1000);
    stepping.last = now;
    trackHead(dt);
    figure.visible = mode === "third";
    followCamera(dt, 5);
    if (t >= 1) becomeWalker();
  }

  // ── Scripted walks: to the boat (set sail) or back to the bench (sit down) ──
  const SAIL = { stand: 650, board: 1500, look: 600 };
  const SIT_TURN = 250, SIT_DOWN = 650;
  const LANE_X = PIER_W / 2 - 0.25;
  const walkTo = new THREE.Vector3(LANE_X, 0, BOAT.z + 1.4); // across from where he steps aboard
  const seatSpot = new THREE.Vector3(0, 0, SEAT_Z + STAND.z);
  const PIER_ROOT = new THREE.Vector3(0, 0, GANGWAY.topZ + 0.8);   // on the rock, at the gangway's head
  const GANGWAY_FOOT = new THREE.Vector3(0, 0, PIER_FROM - 0.4);
  const onPier = (pos) => Math.abs(pos.x) <= PIER_W / 2 + 0.05 && pos.z <= PIER_FROM + 0.1 && pos.z >= PIER_TO;
  const onGangway = (pos) => Math.abs(pos.x) <= GANGWAY.hw + 0.05 && pos.z <= GANGWAY.topZ + 0.1 && pos.z >= GANGWAY.bottomZ;
  function routeFor(key, from) {
    const pts = [from.clone().setY(0)];
    if (!onPier(from)) {
      if (!onGangway(from)) pts.push(PIER_ROOT.clone());
      pts.push(GANGWAY_FOOT.clone());
    }
    const z = Math.min(PIER_FROM - 0.4, Math.max(PIER_TO + 0.7, pts.at(-1).z));
    pts.push(new THREE.Vector3(LANE_X, 0, z));
    if (key === "sail") pts.push(walkTo.clone());
    else pts.push(new THREE.Vector3(LANE_X, 0, seatSpot.z), seatSpot.clone());
    return pts.filter((pt, i) => i === 0 || pt.distanceTo(pts[i - 1]) > 0.05);
  }
  const routeLength = (pts) => pts.slice(1).reduce((sum, pt, i) => sum + pt.distanceTo(pts[i]), 0);
  function alongRoute(pts, d, out) { // position at distance d, and the heading of that stretch
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = a.distanceTo(b);
      if (d <= len || i === pts.length - 2) {
        out.copy(a).lerp(b, len ? Math.min(1, d / len) : 1);
        return headingOf(b.x - a.x, b.z - a.z);
      }
      d -= len;
    }
    return 0;
  }
  // From the land: a short fade to the pier's root first, then the walk.
  function walkThere(key, leave) {
    const begin = () => {
      stepping = { key, script: true, start: performance.now(), last: performance.now(), standMs: 0, leave };
    };
    if (onPier(figure.position) || onGangway(figure.position) || figure.position.distanceTo(v.set(PIER_ROOT.x, figure.position.y, PIER_ROOT.z)) < 10) return begin();
    stepping = { key: "wait" };
    const veil = veilUp();
    setTimeout(() => {
      figure.position.set(PIER_ROOT.x, GANGWAY.topY, PIER_ROOT.z + 0.6);
      figure.rotation.y = yaw = 0;
      snapCamera();
      veilDown(veil);
      begin();
    }, 380);
  }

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
    for (const k in a) out[k] = a[k] + (b[k] - a[k]) * u;
    return out;
  }
  const TURN_MS = 250;
  function boardFrame(ms) {
    // Land on the open deck behind the seat, on the side nearest the pier.
    const deck = boat.localToWorld(new THREE.Vector3(-0.3, -0.13, 1.4)); // the floor in boat.py is at -0.15
    const toBoat = headingOf(deck.x - walkTo.x, deck.z - walkTo.z);
    const step = clamp01((ms - TURN_MS) / (SAIL.board - 2 * TURN_MS));
    const settle = clamp01((ms - (SAIL.board - TURN_MS)) / TURN_MS);
    // Turn to the boat first; once aboard, turn to face the way it points.
    const turnIn = ease(clamp01(ms / TURN_MS));
    figure.rotation.y = stepping.walkHeading + (toBoat - stepping.walkHeading) * turnIn + (boat.rotation.y - toBoat) * ease(settle);
    const k = aboardAt(step);
    const drop = DECK_Y - (deck.y + 0.02);
    figure.position.set(walkTo.x + (deck.x - walkTo.x) * k.f, DECK_Y - drop * k.g, walkTo.z + (deck.z - walkTo.z) * k.f);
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
  // Sitting back down: turn to the table, then the stand-up played backwards.
  function sitFrame(ms) {
    if (ms < SIT_TURN) {
      figure.rotation.y = turnToward(stepping.walkHeading, 0, ease(ms / SIT_TURN));
      walkPose(0, 0);
      return;
    }
    if (!stepping.seated) {
      stepping.seated = true;
      figure.position.set(0, DECK_Y, SEAT_Z);
      figure.rotation.y = 0;
    }
    pose(1 - ease(clamp01((ms - SIT_TURN) / SIT_DOWN)));
  }
  const head = new THREE.Vector3(), fwd = new THREE.Vector3(), want = new THREE.Vector3(), wantLook = new THREE.Vector3();
  function scriptFrame(now) {
    const ms = now - stepping.start;
    const dt = Math.min(0.05, (now - stepping.last) / 1000);
    stepping.last = now;
    if (ms < stepping.standMs) {
      pose(ease(ms / stepping.standMs));
    } else {
      if (!stepping.route) { // hand over: put the figure's origin under the pelvis, plan the way
        if (stepping.standMs) figure.position.set(figure.position.x, DECK_Y, figure.position.z + STAND.z);
        pelvis.position.z = 0;
        stepping.route = routeFor(stepping.key, figure.position);
        stepping.length = routeLength(stepping.route);
        stepping.walkMs = Math.max(1700, (stepping.length / 3.4) * 1000);
        stepping.stride = Math.min(1.4, Math.max(1, stepping.length / stepping.walkMs * 1000 / 2.2));
        stepping.walkHeading = figure.rotation.y;
      }
      const w = ms - stepping.standMs;
      if (w < stepping.walkMs) {
        const t = w / stepping.walkMs, d = smoothstep(t) * stepping.length;
        const target = alongRoute(stepping.route, d, v);
        figure.position.x = v.x; figure.position.z = v.z;
        figure.position.y += (walker.floorAt(v.x, v.z).y - figure.position.y) * Math.min(1, dt * 12);
        stepping.walkHeading = turnToward(stepping.walkHeading, target, 1 - Math.exp(-10 * dt));
        figure.rotation.y = stepping.walkHeading;
        const amount = clamp01(t * 6) * clamp01((1 - t) * 6);
        walkPose((d / (0.34 * stepping.stride)) * Math.PI, amount, stepping.stride);
      } else if (stepping.key === "sail") {
        boardFrame(w - stepping.walkMs);
      } else {
        sitFrame(w - stepping.walkMs);
      }
    }
    // The camera follows: over the shoulder in third person, through the eyes in first.
    const third = mode === "third";
    figure.visible = third;
    trackHead(dt);
    const r = figure.rotation.y;
    fwd.set(-Math.sin(r), 0, -Math.cos(r));
    const after = ms - stepping.standMs - (stepping.walkMs ?? Infinity);
    if (stepping.key === "sail" && after > SAIL.board * 0.75) {
      want.set(boat.position.x - 0.3, 2.3, boat.position.z + 2.8);
      wantLook.set(boat.position.x + 6, 0.8, -70);
    } else if (stepping.key === "sit" && after > 0) {
      want.copy(poseFor(mode).pos);
      wantLook.copy(poseFor(mode).look);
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
    if (stepping.key === "sail" && after >= SAIL.board + SAIL.look && !stepping.done) {
      stepping.done = true;
      veilUp();
      setTimeout(stepping.leave, 300);
    }
    if (stepping.key === "sit" && after >= SIT_TURN + SIT_DOWN + 150) flyIntoScreen(stepping.leave);
  }

  // A click or a key during a motion skips to its end (ui-craft: the step in is skippable).
  function skipFlight() {
    if (!stepping || stepping.done || stepping.key === "wait") return;
    if (stepping.key === "out") {
      stepping.start = -Infinity; // the next frame lands it
    } else if (stepping.key === "stand") {
      pose(1);
      becomeWalker();
    } else {
      stepping.done = true;
      stepping.leave();
    }
  }
  addEventListener("pointerdown", skipFlight);
  addEventListener("keydown", (ev) => { if (["Escape", "Enter", " "].includes(ev.key)) skipFlight(); });

  function stepFrame(now) {
    if (stepping.key === "wait") return;
    if (stepping.key === "stand") return standFrame(now);
    if (stepping.script) return scriptFrame(now);
    const { from, to, mid, start, duration, key, leave, curve } = stepping;
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    const k = curve(t);
    const a = from.pos.clone().lerp(mid, k), b = mid.clone().lerp(to.pos, k);
    camera.position.copy(a.lerp(b, k));
    camLook.copy(from.look).lerp(to.look, Math.min(1, Math.max(0, k)));
    if (key === "sit" && t > 0.35) figure.visible = false;
    if (key === "out" && t > 0.55) figure.visible = mode === "third";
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

  // ── Walking: the visitor steers, the camera follows ──
  // The camera's eye height eases towards the figure's, so steps, stairs and crouches
  // never shake the view (motion sickness in first person).
  let eyeY = DECK_Y + STAND.y + EYE;
  function trackHead(dt, pelvisY = pelvis.position.y) {
    eyeY += (figure.position.y + pelvisY + EYE - eyeY) * Math.min(1, dt * 6);
    head.set(figure.position.x, eyeY, figure.position.z);
  }
  function followCamera(dt, rate = 10) {
    const third = mode === "third";
    const centre = head;
    if (third) {
      const dist = 3.6, behind = v.set(Math.sin(yaw), 0, Math.cos(yaw));
      want.copy(centre).addScaledVector(behind, dist * Math.cos(pitch3)).add(fwd.set(0, dist * Math.sin(pitch3) + 0.2, 0));
      const floor = walker.floorAt(want.x, want.z).y;
      want.y = Math.max(want.y, floor + 0.5);
      // Inside the naust the camera stays under its roof and between its walls.
      const [hx, hz] = inNaust(figure.position.x, figure.position.z);
      if (Math.abs(hx) < NW / 2 && Math.abs(hz) < NL / 2) {
        const [lx, lz] = inNaust(want.x, want.z);
        const w = atNaust(Math.max(-NW / 2 + 0.35, Math.min(NW / 2 - 0.35, lx)), Math.min(NL / 2 - 0.35, lz));
        want.x = w.x; want.z = w.z;
        want.y = Math.min(want.y, NAUST.floor + 2.3);
      }
      wantLook.copy(centre).add(fwd.set(-Math.sin(yaw) * 1.2, -0.15, -Math.cos(yaw) * 1.2));
    } else {
      want.copy(centre).add(fwd.set(-Math.sin(yaw) * 0.1, 0, -Math.cos(yaw) * 0.1));
      wantLook.copy(want).add(fwd.set(-Math.sin(yaw) * Math.cos(pitch1), -Math.sin(pitch1), -Math.cos(yaw) * Math.cos(pitch1)));
    }
    const k = 1 - Math.exp(-rate * dt);
    camera.position.lerp(want, third ? k : Math.max(k, 0.5));
    camLook.lerp(wantLook, third ? k : 1);
  }
  function snapCamera() {
    eyeY = figure.position.y + STAND.y + EYE;
    head.set(figure.position.x, eyeY, figure.position.z);
    followCamera(1, 100);
    camera.position.copy(want);
    camLook.copy(wantLook);
  }
  // A jog by default, a sprint with Shift. A jump is quick up and quicker down (games fall faster
  // than they rise, so a jump feels snappy, not floaty), and lets him land on anything up to a
  // step above his feet at the top of it: a boulder, the deck, the shed's plinth.
  const JOG = 4.4, SPRINT = 7.6;
  const JUMP = 5.2, RISE_G = 17, FALL_G = 30, BUFFER = 150; // m/s, m/s², m/s², ms
  let airborne = false, vy = 0, landing = 0, jumpAsked = -Infinity;
  const jump = () => { jumpAsked = performance.now(); }; // a press just before landing still counts
  const moveDir = new THREE.Vector3();
  function walkFrame(dt, intent) {
    yaw -= intent.lookX * 0.005;
    if (mode === "third") pitch3 = Math.min(1.1, Math.max(-0.1, pitch3 + intent.lookY * 0.004));
    else pitch1 = Math.min(1.2, Math.max(-1.0, pitch1 + intent.lookY * 0.004));
    if (!airborne && performance.now() - jumpAsked < BUFFER) {
      airborne = true; vy = JUMP; jumpAsked = -Infinity; landing = 0;
    }
    let moved = 0;
    const amount = Math.min(1, Math.hypot(intent.x, intent.z));
    if (amount > 0.05 && !finds.isOpen()) {
      // Forward is where the camera looks; the character turns to face the way he goes.
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      moveDir.set(fx * intent.z + rx * intent.x, 0, fz * intent.z + rz * intent.x).normalize();
      const speed = (intent.sprint ? SPRINT : JOG) * amount;
      const bx = figure.position.x, bz = figure.position.z;
      const lift = airborne ? Math.max(0, figure.position.y - walker.floorAt(bx, bz).y) : 0;
      walker.move(figure.position, moveDir.x * speed * dt, moveDir.z * speed * dt, lift);
      moved = Math.hypot(figure.position.x - bx, figure.position.z - bz);
      figure.rotation.y = turnToward(figure.rotation.y, headingOf(moveDir.x, moveDir.z), 1 - Math.exp(-12 * dt));
    }
    const floor = walker.floorAt(figure.position.x, figure.position.z).y;
    if (airborne) {
      vy -= (vy > 0 ? RISE_G : FALL_G) * dt;
      figure.position.y += vy * dt;
      if (figure.position.y <= floor && vy <= 0) { // touch down: the knees take the weight
        landing = Math.min(1, -vy / 6);
        figure.position.y = floor; airborne = false; vy = 0;
      } else figure.position.y = Math.max(figure.position.y, floor);
    } else {
      figure.position.y += (floor - figure.position.y) * Math.min(1, dt * 14);
    }
    landing = Math.max(0, landing - dt * 5);
    const sprinting = intent.sprint && moved > 0;
    gait += ((moved > 0 ? 1 : 0) - gait) * Math.min(1, dt * 8);
    const stride = sprinting ? 1.7 : 1.45;
    if (!airborne) cycle += (moved / (0.34 * stride)) * Math.PI;
    walkPose(cycle, gait * (airborne ? 0.35 : 1), stride);
    if (airborne) { // knees drawn up, arms up and forward: most tucked at the top of the arc
      const tuck = 1 - Math.min(1, Math.abs(vy) / JUMP) * 0.5;
      for (const hip of limbs.hips) hip.rotation.x += 0.55 * tuck;
      for (const knee of limbs.knees) knee.rotation.x -= 1.0 * tuck;
      for (const sh of limbs.shoulders) sh.rotation.x += 0.7 * tuck;
      for (const el of limbs.elbows) el.rotation.x += 0.4 * tuck;
    }
    const dip = Math.sin(Math.PI * Math.min(1, landing)) * 0.5 + landing * 0.5; // quick in, eased out
    if (dip > 0) {
      pelvis.position.y -= 0.16 * dip;
      for (const hip of limbs.hips) hip.rotation.x += 0.5 * dip;
      for (const knee of limbs.knees) knee.rotation.x -= 1.0 * dip;
      spine.rotation.x += 0.2 * dip;
    }
    // The eyes ride level on the stride but follow a jump closely, and sink a little on landing.
    // The third-person camera follows more loosely, so the jump shows against the view.
    trackHead(airborne ? dt * (mode === "third" ? 1.2 : 4) : dt, STAND.y - 0.08 * dip);
    followCamera(dt);
  }

  // The find list: fade to the find, face it, open its panel.
  function goToFind(find) {
    if (stepping) return;
    const arrive = () => {
      airborne = false; vy = 0; landing = 0;
      figure.position.copy(find.standAt);
      figure.rotation.y = yaw = headingOf(find.position.x - find.standAt.x, find.position.z - find.standAt.z);
      pitch3 = 0.32; pitch1 = 0.25;
      snapCamera();
      finds.open(find);
    };
    if (state === "seated") standUp(true);
    if (reduced.matches) return arrive();
    stepping = { key: "wait" };
    const veil = veilUp();
    setTimeout(() => { stepping = null; arrive(); veilDown(veil); }, 380);
  }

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
    const intent = input.read();
    waterU.uTime.value = t;
    const bob = reduced.matches ? 0 : Math.sin(t * 1.1) * 0.05;
    boat.position.y = 0.25 + bob - boatDip;
    boat.rotation.z = reduced.matches ? 0 : Math.sin(t * 0.8) * 0.015; // moored: it rolls only a little
    boat.updateMatrixWorld();
    for (const l of lines) { // each line sags a little between the dock and the boat
      boat.localToWorld(l.at.copy(l.cleat));
      l.mesh.geometry.setFromPoints([l.dock, l.dock.clone().lerp(l.at, 0.5).add(v.set(0, -0.12, 0)), l.at]);
    }
    if (stepping) {
      stepFrame(performance.now());
    } else if (state === "walking") {
      walkFrame(dt, intent);
    } else {
      const seated = poseFor(mode);
      const k = 1 - Math.exp(-6 * dt); // settle into a camera switch
      camPos.lerp(seated.pos, k);
      camLook.lerp(seated.look, k);
      const sway = reduced.matches ? 0 : 1;
      camera.position.copy(camPos).add(v.set(Math.sin(t * 0.5) * 0.01 * sway, Math.sin(t * 0.7) * 0.008 * sway, 0));
      camera.lookAt(want.copy(camLook).add(v.set(pointer.x * 0.9 * sway, -pointer.y * 0.4 * sway, 0)));
    }
    if (stepping || state === "walking") camera.lookAt(camLook);
    if (!stepping) figure.visible = mode === "third";
    if (lampLight.intensity > 0 && !reduced.matches) lampLight.intensity = 9 + Math.sin(t * 13) * 0.25 + Math.sin(t * 7.3) * 0.2;
    // The sun's shadow follows the character, so it falls wherever he walks.
    sun.target.position.set(figure.position.x, figure.position.y, figure.position.z);
    sun.position.copy(sun.target.position).add(sunOffset);
    sky.position.copy(camera.position);
    stars.position.copy(camera.position);
    renderer.render(scene, camera);
    css.render(cssScene, camera);
    if (state === "seated" && !stepping) placeChoices();
    finds.update(figure.position, state === "walking" && !stepping);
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

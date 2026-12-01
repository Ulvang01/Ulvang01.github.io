// Keyboard, mouse and touch turned into one intent: move (x right, z forward, -1..1), sprint,
// look (drag deltas in pixels), and the events use and jump. Touch gets a thumb joystick
// wherever the left thumb lands (pushed past its ring, it sprints); dragging anywhere else turns
// the camera.

const KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const JOY_RADIUS = 56;

export function createInput(surface, { enabled = () => true } = {}) {
  const held = new Set();
  let keySprint = false, joySprint = false;
  const intent = { x: 0, z: 0, sprint: false, lookX: 0, lookY: 0, dragging: false };
  const listeners = { move: [], use: [], jump: [] };
  const emit = (type) => listeners[type].forEach((fn) => fn());

  const typing = (ev) => ev.target.closest?.("input, textarea, select, [contenteditable]");
  addEventListener("keydown", (ev) => {
    if (!enabled() || typing(ev) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (KEYS[ev.code]) {
      held.add(ev.code);
      ev.preventDefault();
      emit("move");
    }
    if (ev.code === "ShiftLeft" || ev.code === "ShiftRight") keySprint = true;
    // E always uses; Enter and Space only when no control has focus (otherwise they press it).
    const free = document.activeElement === document.body || document.activeElement === surface ||
      document.pointerLockElement === surface;
    if (ev.code === "KeyE" || (ev.key === "Enter" && free)) emit("use");
    if (ev.code === "Space" && free) { ev.preventDefault(); if (!ev.repeat) emit("jump"); }
  });
  addEventListener("keyup", (ev) => {
    held.delete(ev.code);
    if (ev.code === "ShiftLeft" || ev.code === "ShiftRight") keySprint = false;
  });
  addEventListener("blur", () => { held.clear(); keySprint = false; });

  // ── Pointer: drag to look; on touch, the left half holds the joystick ──
  const joy = document.createElement("div");
  joy.className = "joystick";
  joy.innerHTML = '<span class="joystick__knob"></span>';
  joy.hidden = true;
  document.body.append(joy);
  const knob = joy.firstChild;
  let joyId = null, joyX = 0, joyY = 0, joyVec = [0, 0];
  let lookId = null, lastX = 0, lastY = 0, travelled = 0;

  surface.addEventListener("pointerdown", (ev) => {
    if (!enabled()) return;
    if (ev.pointerType === "touch" && ev.clientX < innerWidth / 2 && joyId === null) {
      joyId = ev.pointerId; joyX = ev.clientX; joyY = ev.clientY; joyVec = [0, 0];
      joy.style.translate = `${joyX}px ${joyY}px`;
      knob.style.translate = "0 0";
      joy.hidden = false;
    } else if (lookId === null) {
      lookId = ev.pointerId; lastX = ev.clientX; lastY = ev.clientY; travelled = 0;
    } else return;
    surface.setPointerCapture?.(ev.pointerId);
  });
  surface.addEventListener("pointermove", (ev) => {
    if (ev.pointerId === joyId) {
      let dx = ev.clientX - joyX, dy = ev.clientY - joyY;
      const len = Math.hypot(dx, dy);
      joySprint = len > JOY_RADIUS * 1.5;
      joy.classList.toggle("is-sprint", joySprint);
      if (len > JOY_RADIUS) { dx *= JOY_RADIUS / len; dy *= JOY_RADIUS / len; }
      knob.style.translate = `${dx}px ${dy}px`;
      joyVec = [dx / JOY_RADIUS, -dy / JOY_RADIUS];
      if (Math.hypot(...joyVec) > 0.2) emit("move");
    } else if (ev.pointerId === lookId) {
      const dx = ev.clientX - lastX, dy = ev.clientY - lastY;
      lastX = ev.clientX; lastY = ev.clientY;
      travelled += Math.abs(dx) + Math.abs(dy);
      if (travelled > 6) { intent.lookX += dx; intent.lookY += dy; intent.dragging = true; }
    }
  });
  const release = (ev) => {
    if (ev.pointerId === joyId) { joyId = null; joyVec = [0, 0]; joySprint = false; joy.hidden = true; }
    if (ev.pointerId === lookId) { lookId = null; setTimeout(() => { intent.dragging = false; }); }
  };
  surface.addEventListener("pointerup", release);
  surface.addEventListener("pointercancel", release);

  // Mouse look: while the view holds the pointer, every mouse movement turns the view.
  document.addEventListener("mousemove", (ev) => {
    if (document.pointerLockElement !== surface || !enabled()) return;
    if (Math.abs(ev.movementX) > 400 || Math.abs(ev.movementY) > 400) return; // drop the odd jump some browsers send
    intent.lookX += ev.movementX * 0.6;
    intent.lookY += ev.movementY * 0.6;
  });

  // Read once a frame: the move intent from keys or joystick, and the look drag since last time.
  function read() {
    let x = 0, z = 0;
    for (const code of held) { x += KEYS[code][0]; z += KEYS[code][1]; }
    const len = Math.hypot(x, z);
    if (len > 1) { x /= len; z /= len; }
    if (joyId !== null && Math.hypot(...joyVec) > 0.15) [x, z] = joyVec;
    intent.x = x; intent.z = z;
    intent.sprint = keySprint || (joyId !== null && joySprint);
    const look = { x: intent.lookX, y: intent.lookY };
    intent.lookX = intent.lookY = 0;
    return { ...intent, lookX: look.x, lookY: look.y };
  }
  // A drag that just ended should not also count as a click on what is under it.
  const wasDrag = () => intent.dragging;
  const on = (type, fn) => listeners[type].push(fn);
  // A touch control (the pier's jump button) can raise an event as a key would.
  const press = (type) => { if (enabled()) emit(type); };
  return { read, on, press, wasDrag, release: () => { held.clear(); joyId = null; joy.hidden = true; } };
}

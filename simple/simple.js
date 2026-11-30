import { currentMood, setMood, onMoodChange } from "../js/mood.js";

document.documentElement.classList.add("js");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const behavior = () => (reduced.matches ? "auto" : "smooth");

const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids.filter(Boolean));
  return n;
};
const svg = (tag, attrs = {}) => {
  const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

// ── Controls that need no content: wired first, so they work while data loads ──

// Mood toggle
const moodToggle = document.getElementById("mood-toggle");
const syncMoodLabel = () => moodToggle.setAttribute("aria-label", currentMood() === "night" ? "Switch to Day" : "Switch to Night");
moodToggle.addEventListener("click", () => setMood(currentMood() === "night" ? "day" : "night"));
onMoodChange(syncMoodLabel);
syncMoodLabel();

// Phone menu
const menuButton = document.getElementById("menu-button");
const navLinks = document.getElementById("nav-links");
const closeMenu = () => { navLinks.classList.remove("is-open"); menuButton.setAttribute("aria-expanded", "false"); };
menuButton.addEventListener("click", () => menuButton.setAttribute("aria-expanded", String(navLinks.classList.toggle("is-open"))));
navLinks.addEventListener("click", (e) => { if (e.target.closest("a")) closeMenu(); });
addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });

// Download CV: the ship unloads a container as the file goes
const ship = document.getElementById("cv-ship");
ship.addEventListener("click", () => {
  ship.classList.remove("is-unloading");
  void ship.offsetWidth; // restart the animation on repeat clicks
  ship.classList.add("is-unloading");
});
ship.addEventListener("animationend", (e) => { if (e.animationName === "unload") ship.classList.remove("is-unloading"); });

// Shutdown: the page steps back (CSS, tokened), then the pier loads
document.getElementById("shutdown").addEventListener("click", (e) => {
  if (reduced.matches) return;
  e.preventDefault();
  const href = e.currentTarget.href;
  const go = () => { location.href = href; };
  document.body.addEventListener("transitionend", (t) => { if (t.target === document.body) go(); });
  setTimeout(go, 600); // in case no transition runs
  document.body.classList.add("is-leaving");
});

// Entrances: each part rises in once, staggered within its parent
const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
}, { rootMargin: "0px 0px -8% 0px" });
const staggerCount = new Map();
function reveal(node) {
  const i = staggerCount.get(node.parentElement) ?? 0;
  staggerCount.set(node.parentElement, i + 1);
  node.style.setProperty("--delay", `${Math.min(i, 5) * 45}ms`);
  io.observe(node);
}
document.querySelectorAll(".reveal, .leg").forEach(reveal);

// ── The course: each leg runs from where the course is to the next waypoint ──
const exitPoint = document.getElementById("course-exit");
const legs = [...document.querySelectorAll(".leg")];
// Where a leg must arrive: the next waypoint's marker, or the harbour's anchor.
function targetOf(leg) {
  const next = leg.nextElementSibling;
  const heading = next?.querySelector(".waypoint h2");
  if (heading) return heading.getBoundingClientRect().left - 12 - 14; // gap, then the marker's centre
  const anchor = document.querySelector(".harbour__anchor").getBoundingClientRect();
  return anchor.left + anchor.width / 2;
}
// Where the course leaves a ports-of-call row: its right end when it runs across,
// its dashed line on the left when it runs down (phones).
function rowExit(leg) {
  const row = leg.previousElementSibling.querySelector(".course-row");
  const r = row.getBoundingClientRect();
  if (getComputedStyle(row).flexDirection === "column") return r.left + 14; // the marker centre, same as a waypoint
  return Math.min(r.right, leg.getBoundingClientRect().right) - 24;
}
function plotCourse() {
  let x = null;
  for (const leg of legs) {
    const box = leg.getBoundingClientRect();
    if (!box.width) continue;
    const pct = (px) => Math.min(98, Math.max(2, ((px - box.left) / box.width) * 100));
    const from = leg.dataset.from === "row" ? pct(rowExit(leg)) : x ?? pct(exitPoint.getBoundingClientRect().left);
    const to = pct(targetOf(leg));
    leg.querySelector("path").setAttribute("d", `M${from} 0 C${from} 55, ${to} 45, ${to} 100`);
    leg.querySelector("p").style.left = `${(from + to) / 2}%`;
    x = to;
  }
}

plotCourse(); // drawn now so the course is there even if the content fails to load

// ── Content ──
const load = (name) => fetch(`../data/${name}.json`).then((r) => {
  if (!r.ok) throw new Error(`${name}.json: ${r.status}`);
  return r.json();
});
const startYear = (item) => parseInt(item.year, 10) || 0;
const newestFirst = (a, b) => startYear(b) - startYear(a);

let projects = [], roles = [], skills = [], education = [];
try {
  [projects, roles, skills, education] = await Promise.all(["projects", "experience", "skills", "education"].map(load));
} catch {
  // Say so where the projects would be; the CV still has everything.
  document.querySelector("#projects .waypoint").after(el("p", { class: "load-error", role: "alert" },
    "The projects, work and skills didn’t load. Try reloading, or ", el("a", { href: "../cv.pdf" }, "download the CV"), "."));
}

// Projects: chart insets, newest first, each with its own bit of coast
function coastFor(i) {
  const a = 40 + ((i * 53) % 90), b = 30 + ((i * 37) % 60), x = 250 + ((i * 29) % 70);
  const map = svg("svg", { viewBox: "0 0 380 112", preserveAspectRatio: "none", "aria-hidden": "true" });
  const contours = svg("g", { class: "c-contour" });
  contours.append(
    svg("path", { d: `M380 0 H${x - 30} C${x - 60} ${b} ${x - 10} ${a} ${x - 40} 112` }),
    svg("path", { d: `M0 ${b + 40} C80 ${b} 140 ${a + 30} 210 ${a + 10}` }),
  );
  map.append(contours, svg("path", { class: "c-land", d: `M380 0 H${x} C${x - 30} ${a / 2} ${x + 20} ${a} ${x - 10} 112 H380 Z` }));
  return map;
}

// A project page behind a password shows it plainly, with a copy button.
function passwordRow(password) {
  const status = el("span", { class: "inset__copied", role: "status" });
  const copy = el("button", { class: "inset__copy", type: "button", "aria-label": "Copy the password" }, "Copy");
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(password);
      status.textContent = "Copied";
    } catch {
      status.textContent = "Select and copy it by hand";
    }
    setTimeout(() => { status.textContent = ""; }, 2000);
  });
  return el("p", { class: "inset__password" },
    el("span", { text: "Password" }),
    el("span", { class: "inset__secret", text: password }),
    copy,
    status,
  );
}

const track = document.getElementById("project-track");
const cards = [...projects].sort(newestFirst).map((p, i) =>
  el("li", { class: "inset" },
    el("article", { class: "inset__card" },
      el("div", { class: "inset__map" },
        coastFor(i),
        el("p", { class: "inset__tag inset__tag--kind", text: p.kind }),
        el("p", { class: "inset__tag inset__tag--year", text: p.year }),
      ),
      el("div", { class: "inset__body" },
        el("h3", { text: p.title }),
        el("p", { text: p.description }),
        el("p", { class: "inset__tech", text: p.technologies.join(", ") }),
        p.password && passwordRow(p.password),
        el("a", { class: "inset__link", href: p.link, rel: "noopener" }, `Open ${p.title}`),
      ),
    ),
  ));
// The row loops: the real set sits between two inert copies, and each set ends in a marked turn,
// so scrolling past the last project brings the first one round again, clearly separated.
const turn = () => el("li", { class: "track__turn", "aria-hidden": "true" },
  el("span", { class: "track__turn-mark" }),
  el("p", { text: "Round again: newest first" }));
const copySet = () => [...cards.map((c) => c.cloneNode(true)), turn()].map((n) => {
  n.setAttribute("inert", "");
  n.setAttribute("aria-hidden", "true");
  return n;
});
track.append(...copySet(), ...cards, turn(), ...copySet());

// Work and education: ports of call, newest first
const port = (when, title, where, what) => el("li", { class: "port reveal" },
  el("p", { class: "port__when", text: when }),
  el("h3", { text: title }),
  el("p", { class: "port__where", text: where }),
  el("p", { class: "port__what", text: what }),
);
document.getElementById("role-list").append(...[...roles].sort(newestFirst).map((r) =>
  port([r.year, r.coords].filter(Boolean).join(" · "), r.title, `${r.org} · ${r.location}`, r.description)));
document.getElementById("education-list").append(...[...education].sort(newestFirst).map((e) =>
  port(e.year, e.title, e.location, e.description)));

// Skills: soundings
document.getElementById("skill-groups").append(...skills.map((g) => el("div", { class: "reveal" },
  el("h3", { text: g.category }),
  el("ul", {}, ...g.skills.map((s) => el("li", { text: s.name }))),
)));

document.querySelectorAll(".port, .soundings > div").forEach(reveal);

// ── Project track: centred cards, looping ──
const scroller = document.getElementById("project-track-scroller");
const prev = document.getElementById("track-prev");
const next = document.getElementById("track-next");
const status = document.getElementById("track-status");
const allCards = [...track.querySelectorAll(".inset")];
let setWidth = 0;   // one full set of cards plus its turn; measured in layout()
let lastStatus = "";
const centreOf = (li) => li.offsetLeft + li.offsetWidth / 2;
const leftFor = (li) => centreOf(li) - scroller.clientWidth / 2;
function nearestCard(left = scroller.scrollLeft) {
  const mid = left + scroller.clientWidth / 2;
  return allCards.reduce((best, li) => (Math.abs(centreOf(li) - mid) < Math.abs(centreOf(best) - mid) ? li : best));
}
// Our own glide instead of native smooth scrolling: with mandatory snapping, native smooth scrolls
// across the row get cancelled by re-snapping. Snapping is paused while the glide runs.
let glide = 0;
function scrollToCard(li, smooth = true) {
  cancelAnimationFrame(glide);
  const from = scroller.scrollLeft, to = leftFor(li);
  if (!smooth || reduced.matches || Math.abs(to - from) < 1) {
    scroller.scrollLeft = to;
    return;
  }
  scroller.classList.add("is-gliding");
  const start = performance.now(), duration = 360;
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const frame = (now) => {
    const t = Math.min(1, (now - start) / duration);
    scroller.scrollLeft = from + (to - from) * ease(t);
    if (t < 1) glide = requestAnimationFrame(frame);
    else { scroller.classList.remove("is-gliding"); wrap(); syncTrack(); }
  };
  glide = requestAnimationFrame(frame);
}
// Keep the view inside the real set: once a move settles in a copy, jump by one set (invisible).
function wrap() {
  if (!setWidth || !cards.length) return;
  const home = leftFor(cards[0]);
  const left = scroller.scrollLeft;
  if (left < home - setWidth / 2) scroller.scrollLeft = left + setWidth;
  else if (left > home + setWidth / 2) scroller.scrollLeft = left - setWidth;
}
function syncTrack() {
  if (!cards.length) return;
  const i = allCards.indexOf(nearestCard()) % cards.length;
  const text = `${i + 1} of ${cards.length} projects · scroll sideways along the course`;
  if (text !== lastStatus) status.textContent = lastStatus = text;
}
// Wrap and update the counter only once a move has settled: changing layout mid-scroll
// (even the counter's text width) makes the browser re-snap and cancel a smooth scroll.
let settle = 0;
scroller.addEventListener("scroll", () => {
  clearTimeout(settle);
  settle = setTimeout(() => { if (!drag && !scroller.classList.contains("is-gliding")) { wrap(); syncTrack(); } }, 140);
}, { passive: true });
const go = (dir) => {
  if (!cards.length) return;
  scrollToCard(allCards[allCards.indexOf(nearestCard()) + dir] ?? nearestCard());
};
prev.addEventListener("click", () => go(-1));
next.addEventListener("click", () => go(1));

// Press and drag with a mouse; touch and trackpads already scroll natively.
// A short flick keeps going a little, then the row settles on the nearest card.
let drag = null;
let swallowClick = false;
scroller.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse" || e.button !== 0) return;
  drag = { id: e.pointerId, x: e.clientX, left: scroller.scrollLeft, moved: false, lastX: e.clientX, lastT: performance.now(), v: 0 };
});
scroller.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  if (!drag.moved && Math.abs(dx) > 5) {
    drag.moved = true;
    scroller.classList.add("is-dragging");
    scroller.setPointerCapture(e.pointerId);
  }
  if (!drag.moved) return;
  const now = performance.now();
  drag.v = (e.clientX - drag.lastX) / Math.max(1, now - drag.lastT); // px per ms
  drag.lastX = e.clientX; drag.lastT = now;
  scroller.scrollLeft = drag.left - dx;
});
function endDrag() {
  if (!drag) return;
  const { moved, v, lastT } = drag;
  drag = null;
  if (!moved) return;
  swallowClick = true;
  scroller.classList.remove("is-dragging");
  // A flick carries on by at most two cards; a hand that stopped before letting go carries nothing.
  const fresh = performance.now() - lastT < 80;
  const reach = 2 * (cards[0]?.offsetWidth ?? 380);
  const fling = reduced.matches || !fresh ? 0 : Math.max(-reach, Math.min(reach, -v * 220));
  scrollToCard(nearestCard(scroller.scrollLeft + fling));
}
scroller.addEventListener("pointerup", endDrag);
scroller.addEventListener("pointercancel", endDrag);
scroller.addEventListener("click", (e) => {
  if (swallowClick) { e.preventDefault(); e.stopPropagation(); swallowClick = false; }
}, true);

// ── Layout-dependent measurements: once now, then once per frame while resizing ──
function layout() {
  if (cards.length) {
    const current = setWidth ? nearestCard() : cards[0];
    setWidth = cards[0].offsetLeft - allCards[0].offsetLeft;
    scrollToCard(current, false);
    wrap();
  }
  syncTrack();
  plotCourse();
}
let layoutFrame = 0;
addEventListener("resize", () => {
  if (!layoutFrame) layoutFrame = requestAnimationFrame(() => { layoutFrame = 0; layout(); });
});
layout();
document.fonts?.ready.then(layout);

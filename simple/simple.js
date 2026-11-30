import { currentMood, setMood, onMoodChange } from "../js/mood.js";

document.documentElement.classList.add("js");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

const load = (name) => fetch(`../data/${name}.json`).then((r) => r.json());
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

// Real coordinates for the places in the content.
const COORDS = { Mosjøen: "65°50′N", Trondheim: "63°26′N", Bergen: "60°23′N" };
const coordsFor = (place) => Object.entries(COORDS).find(([name]) => place.includes(name))?.[1];
const startYear = (span) => parseInt(span, 10) || 0;

const [projects, roles, skills, education] = await Promise.all(
  ["projects", "experience", "skills", "education"].map(load),
);

// ── Projects: chart insets, newest first, each with its own bit of coast ──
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

const track = document.getElementById("project-track");
[...projects]
  .sort((p, q) => startYear(q.year) - startYear(p.year))
  .forEach((p, i) => {
    track.append(el("li", { class: "inset" },
      el("span", { class: "stop__mark", "aria-hidden": "true" }),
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
          el("a", { class: "inset__link", href: p.link, rel: "noopener" }, `Open ${p.title}`),
        ),
      ),
    ));
  });

// ── Work and education: ports of call, oldest first ──
function port(when, title, where, what) {
  return el("li", { class: "port reveal" },
    el("span", { class: "stop__mark", "aria-hidden": "true" }),
    el("p", { class: "port__when", text: when }),
    el("h3", { text: title }),
    el("p", { class: "port__where", text: where }),
    el("p", { class: "port__what", text: what }),
  );
}
document.getElementById("role-list").append(
  ...[...roles].sort((a, b) => startYear(a.year) - startYear(b.year)).map((r) =>
    port([r.year, coordsFor(r.location)].filter(Boolean).join(" · "), r.title, `${r.org} · ${r.location.replace(", Norway", "")}`, r.description),
  ),
);
document.getElementById("education-list").append(
  ...[...education].sort((a, b) => startYear(a.year) - startYear(b.year)).map((e) =>
    port(e.year.replace(" - ", " — "), e.title, e.location, e.description),
  ),
);

// ── Skills: soundings ──
document.getElementById("skill-groups").append(
  ...skills.map((g) => el("div", { class: "reveal" },
    el("h3", { text: g.category }),
    el("ul", {}, ...g.skills.map((s) => el("li", { text: s.name }))),
  )),
);

// ── Project track: buttons step one card; they go quiet at the ends ──
const scroller = document.getElementById("project-track-scroller");
const prev = document.getElementById("track-prev");
const next = document.getElementById("track-next");
const status = document.getElementById("track-status");
const step = () => (track.firstElementChild?.getBoundingClientRect().width ?? 380) + 32;
function syncTrack() {
  const max = scroller.scrollWidth - scroller.clientWidth - 2;
  prev.setAttribute("aria-disabled", String(scroller.scrollLeft <= 2));
  next.setAttribute("aria-disabled", String(scroller.scrollLeft >= max));
  const total = track.children.length;
  const shown = Math.min(total, Math.round((scroller.scrollLeft + scroller.clientWidth) / step()));
  status.textContent = max <= 0 ? `${total} projects` : `${shown} of ${total} projects · scroll sideways along the course`;
}
const go = (dir) => scroller.scrollBy({ left: dir * step(), behavior: reduced.matches ? "auto" : "smooth" });
prev.addEventListener("click", () => go(-1));
next.addEventListener("click", () => go(1));
scroller.addEventListener("scroll", syncTrack, { passive: true });
addEventListener("resize", syncTrack);
syncTrack();

// ── Mood toggle ──
const moodToggle = document.getElementById("mood-toggle");
const syncMoodLabel = () => moodToggle.setAttribute("aria-label", currentMood() === "night" ? "Switch to Day" : "Switch to Night");
moodToggle.addEventListener("click", () => setMood(currentMood() === "night" ? "day" : "night"));
onMoodChange(syncMoodLabel);
syncMoodLabel();

// ── Phone menu ──
const menuButton = document.getElementById("menu-button");
const navLinks = document.getElementById("nav-links");
const closeMenu = () => { navLinks.classList.remove("is-open"); menuButton.setAttribute("aria-expanded", "false"); };
menuButton.addEventListener("click", () => menuButton.setAttribute("aria-expanded", String(navLinks.classList.toggle("is-open"))));
navLinks.addEventListener("click", (e) => { if (e.target.closest("a")) closeMenu(); });
addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });

// ── Entrances: the parts of each section, staggered ──
const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
}, { rootMargin: "0px 0px -8% 0px" });
document.querySelectorAll(".section > .waypoint, .shallows, .track-controls").forEach((n) => n.classList.add("reveal"));
document.querySelectorAll(".reveal").forEach((n) => {
  const siblings = [...n.parentElement.children].filter((s) => s.classList.contains("reveal"));
  n.style.setProperty("--delay", `${Math.min(siblings.indexOf(n), 5) * 70}ms`);
  io.observe(n);
});

// ── Shutdown: step out to the pier ──
document.getElementById("shutdown").addEventListener("click", (e) => {
  if (reduced.matches) return;
  e.preventDefault();
  const href = e.currentTarget.href;
  document.body.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.96)" }], {
    duration: 320, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards",
  }).finished.then(() => { location.href = href; });
});

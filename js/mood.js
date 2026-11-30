// Mood (Day / Night), shared by every place.
// Default follows the system setting; a visitor's pick is remembered.

const KEY = "ulvang-mood";
const media = matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set();

function stored() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function currentMood() {
  return document.documentElement.dataset.mood || (media.matches ? "night" : "day");
}

export function setMood(mood) {
  document.documentElement.dataset.mood = mood;
  try { localStorage.setItem(KEY, mood); } catch { /* private mode: fine */ }
  listeners.forEach((fn) => fn(mood));
}

export function onMoodChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

media.addEventListener("change", () => {
  if (!stored()) listeners.forEach((fn) => fn(currentMood()));
});

// Applied before first paint by the inline snippet in each page's <head>:
// <script>try{const m=localStorage.getItem("ulvang-mood");if(m)document.documentElement.dataset.mood=m}catch{}</script>

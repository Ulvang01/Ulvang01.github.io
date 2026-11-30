// Mood (Day / Night), shared by every place.
// The <head> snippet always sets data-mood before first paint: a stored pick, else the system
// setting. This module switches it and follows the system while the visitor hasn't picked.
// Keep KEY in sync with that snippet.

const KEY = "ulvang-mood";
const media = matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set();

function stored() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function currentMood() {
  return document.documentElement.dataset.mood;
}

function apply(mood) {
  document.documentElement.dataset.mood = mood;
  listeners.forEach((fn) => fn(mood));
}

export function setMood(mood) {
  try { localStorage.setItem(KEY, mood); } catch { /* private mode: still switches */ }
  apply(mood);
}

export function onMoodChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

media.addEventListener("change", () => {
  if (!stored()) apply(media.matches ? "night" : "day");
});

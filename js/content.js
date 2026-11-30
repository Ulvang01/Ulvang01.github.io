// Shared by every place that renders the content in data/: loading it and building DOM from it.

export const load = (name) => fetch(new URL(`../data/${name}.json`, import.meta.url)).then((r) => {
  if (!r.ok) throw new Error(`${name}.json: ${r.status}`);
  return r.json();
});

// el("p", { class: "x", text: "Hi" }, child, ...) — falsy children are skipped.
export const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids.filter(Boolean));
  return n;
};

// Periods are written like "Mar 2022 — Jan 2025" or "2025 — present"; sort by the first year.
const startYear = (item) => +(item.year.match(/\d{4}/)?.[0] ?? 0);
export const newestFirst = (a, b) => startYear(b) - startYear(a);

// "https://www.linkedin.com/in/x/" → "linkedin.com/in/x", for printed links.
export const shortUrl = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

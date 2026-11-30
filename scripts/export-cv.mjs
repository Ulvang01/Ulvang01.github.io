// Exports /cv/ to cv.pdf at the repo root with headless Chrome (or Edge). Dev-only; no dependencies.
// Run after any change to data/ or cv/:   node scripts/export-cv.mjs
// Why a committed PDF: docs/adr/0002-cv-pdf-exported-from-page.md
//
// It serves the repo on a throwaway local port (the page fetches data/*.json, which file:// can't),
// prints the page, and checks the result is a real PDF.

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { extname, join, normalize, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "cv.pdf");

const browsers = [
  process.env.CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const browser = browsers.find((p) => existsSync(p));
if (!browser) {
  console.error("No Chrome or Edge found. Set CHROME=/path/to/chrome and run again.");
  process.exit(1);
}

const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml" };
const server = createServer(async (req, res) => {
  const path = normalize(join(root, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (!path.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    const file = (await stat(path)).isDirectory() ? join(path, "index.html") : path;
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const url = `http://127.0.0.1:${server.address().port}/cv/`;

try {
  await new Promise((ok, fail) => execFile(browser, [
    "--headless=new",
    "--disable-gpu",
    "--no-pdf-header-footer",
    "--virtual-time-budget=8000", // lets the fonts and data/*.json load before printing
    `--print-to-pdf=${out}`,
    url,
  ], { timeout: 60_000 }, (err) => (err ? fail(err) : ok())));
  const head = (await readFile(out)).subarray(0, 5).toString();
  if (head !== "%PDF-") throw new Error("the output is not a PDF");
  console.log(`Wrote ${out} (${Math.round((await stat(out)).size / 1024)} KB) from ${url}`);
} finally {
  server.close();
}

# Plain web platform, three.js by import map

The site is HTML, CSS and JavaScript modules served as-is by GitHub Pages: no framework, no bundler, no build step. The 3D pier and world need a real renderer, so three.js is the one exception, loaded from a pinned CDN version through an import map so it still needs no build. A throwaway test scene showed stylized 3D runs smoothly this way (numbers in the `scene-art` skill).

## Consequences

Development-only tools (asset compression, the CV export) may use Node, but nothing the visitor loads is ever built or transpiled. Every CDN library is pinned to an exact version.

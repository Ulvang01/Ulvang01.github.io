# Ulvang portfolio

Christoffer Ulvang's personal site, served by GitHub Pages. Use the words in [GLOSSARY.md](GLOSSARY.md) in code, docs and conversation; its terms are bold below. Add a term when a new concept gets a name.

## Working agreement

- **Claude owns the code.** Christoffer sets direction and reviews; Claude designs and writes the implementation. Nothing already in the repo is a rule: the old site is reference at most. Build what the design calls for and replace or delete existing code freely rather than fitting around it.
- **Never commit or push.** Christoffer verifies every change before it is committed. Leave work uncommitted and say what is ready for review.

## Purpose

Show who Christoffer is as a developer, in the feeling of his favourite place: the Helgeland coast, where his cabin is. He is from Mosjøen (inland Helgeland, not the coast), now lives in Trondheim; copy must say so correctly. Feel: adventurous, northern, a sunny boat day. Someone enjoying the sea; not fisherman heritage, not yacht-club polish.

| Place | Address | Status |
|---|---|---|
| **Pier** | `/` | walkable family land, step 1 of the world plan built, awaiting review |
| **Simple page** | `/simple/` | sea chart design built, awaiting review |
| **CV** | `/cv/`, exported to `cv.pdf` | design approved; more polish later |
| **World** | `/world/` | placeholder page; plan agreed in [docs/world/concept-draft.md](docs/world/concept-draft.md) |

Build order: design tokens → simple page → CV → pier → world. The old site is gone; git history has it.

The public CV and site never carry a home address, phone number or references' contact details; "References available on request" stands in.

## Principles

- **Plain web platform**: no framework, no build step, three.js by import map. Why: [ADR 0001](docs/adr/0001-plain-web-platform.md).
- **One content source**: the simple page, the CV and the world render from the same **content** in `data/`. Changing content never means touching markup. After a content change, rerun the CV export with `node scripts/export-cv.mjs` ([ADR 0002](docs/adr/0002-cv-pdf-exported-from-page.md)). Shared loading and DOM helpers live in `js/content.js`.
- **3D is optional**: the **postcard** stands in when 3D can't run, and all content is reachable on the simple page.

Run the site locally with `python scripts/serve.py` (port 8080): it turns browser caching off, so a plain reload runs the latest code.

Hard-to-reverse decisions live in [docs/adr/](docs/adr/). Reference photos of the **cabin place** are in `reference/` (local only, git-ignored).

## Keeping these docs alive

This file, the glossary, the ADRs and the skills in `.claude/skills/` are the project's memory. They are part of every change, not an afterthought:

- **Mutate in the same change.** When a decision is made, a convention changes, or something here turns out wrong, edit the doc in the same piece of work. Stale lines get deleted, not annotated.
- **Placement rule**: this file holds only what applies to *all* development here. Anything that applies to some kinds of work moves to a skill whose description names when to load it. When this file grows a section that only some tasks need, move it out.
- **One source of truth**: each fact lives in one place. Point to it; never copy it. Leave out what the repo already shows (file listings, config values, script contents).
- At the end of a task, ask: did this work teach anything a future session needs? If yes, write it into the right doc.

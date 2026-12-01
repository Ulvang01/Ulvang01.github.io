---
name: ui-craft
description: UI, motion and accessibility rules. Use when designing, building or reviewing anything on screen outside the 3D canvas, including the pier's controls and the step in.
---

# UI craft

Two lenses for every piece of UI: **motion** (animation principles adapted to interfaces) and **laws** (the UX laws). Apply both to everything you build or review, and name the principle when it drives a decision.

Motion and look come from `css/tokens.css`: durations, easings, the five type steps, and colour roles for **Day** and **Night**. Use the roles (`--paper`, `--ink`, `--fjord`, `--accent`…), never raw colours, so both moods work; a new token goes there, in both moods. The mood itself is switched by `js/mood.js`.

New page designs are explored as directions side by side on a Design artifact canvas (https://claude.ai/artifact/HFoegnLz3fsaCLKrMQtQYy holds the simple page's) before any code is written; Christoffer picks one. The `design-taste-frontend` inspector is useful for catching real bugs on a built page, but its house rules lose to Christoffer's calls: the chart's edge scale, the sideways-scrolling chart insets and a page without photos are deliberate.

Christoffer's calls on the pier: standing up is an obvious third way in, an outlined button with its key (Space), not a quiet link. Desktop has a Mouse look button (and the M key, which toggles it) that locks the pointer so the mouse turns the view like a first-person game; M, Esc, a panel or a step in gives the pointer back.

Christoffer's calls on the simple page: no found landscape photos, no live time or sun widget, no text on coloured fields that are hard to read (the old green section). Lists that grow (projects) scroll sideways instead of lengthening the page. Anything that takes the visitor off the site sails: outside links are small boats, and Download CV is a container ship that unloads a box when clicked. Links within the page fly the signal flag of their first letter (P, W, S, C).

DOM animation uses CSS transitions and keyframes. Animate only `transform` and `opacity` (plus colours for state changes); they stay smooth. Every motion respects `prefers-reduced-motion`: a global rule collapses durations, and transforms get an explicit reduced variant. 3D scenes read the same preference and calm their camera motion.

## Motion

- **Snappy timing**: micro-interactions (hover, press, toggle) take 100–150ms; small enter/leave 150–220ms; panels and dialogs 220–320ms; page-level 400ms max. A UI waits on nobody's animation.
- **The one exception**: the **step in** (and its reverse, the **step out**) runs 800–1000ms on a curved camera path with a slight anticipation pull-back. **Set sail** is the long form of it, by Christoffer's call: the character stands, walks to the boat and steps aboard (about 4s). Both are skipped to the end by a click or a key press; reduced motion turns them into a short crossfade. Nothing else gets this exception.
- **Slow in, slow out**: everything eases. Entering elements use `--ease-out-snappy` (fast start, soft landing); moves within the screen use `--ease-in-out-smooth`. Linear is only for progress bars and spinners.
- **Squash and stretch**: a press compresses slightly, `scale(0.97)` on `:active`. The squash is felt more than seen; keep it at 0.95 or above.
- **Anticipation**: a large move gets a tiny wind-up first (`--ease-anticipate`, a 2–4px pull back), so the eye knows where it's going. Small UI skips it.
- **Staging**: one focal motion at a time. When something important animates (a zone panel opens, a secret is found), everything else stays still or dims.
- **Pose to pose**: define the start and end states (two classes or keyframes) and let CSS interpolate. Hand-tuned middle frames are rarely needed.
- **Follow through**: things settle rather than stop dead. Use `--ease-overshoot` on small confirmations. Lists stagger in by 30–50ms per item, capped at about 6 items.
- **Secondary action**: supporting motion reinforces the primary one and stays smaller and later than it.
- **Arcs**: anything travelling a long distance across the screen moves on a curve; straight lines read as mechanical. The world camera follows the same rule.
- **Exaggerated feedback**: feedback scales with importance. A hover gets a colour shift; entering a zone or finding a secret gets motion, sound-free visual emphasis and an announced status (`role="status"`).
- **Solid drawing**: depth is consistent. There is one light source (shadows fall downward), and elevation means something: base surface → raised card → overlay. In the world, the same light direction drives shading. Elevation and shadow tokens are added together when they're needed.
- **Appeal**: the sum of the above. Calm, consistent, intentional; each animation has a purpose you can state.

## Laws

- **Fitts's law**: targets are big and close to where the eye and pointer already are. The primary action is the largest target in its area; related actions sit together.
- **Bigger hit areas**: every interactive target is at least **44×44px**. When the visual must be smaller, grow the hit area with padding or an inset `::before`.
- **Hick's law**: one primary action per screen. The pier offers exactly two choices (**sit down**, **set sail**); on the simple page the likely next step (contact, download the CV) is obvious; in the world, prompts offer one interaction at a time.
- **Miller's law**: chunk information into groups of about 5–9: navigation items, skill groups, projects per zone.
- **Doherty threshold**: respond within **400ms**. Give immediate visual feedback on every action. The world shows a loading state with `role="status"` and a first frame fast; heavy assets stream in after.
- **Postel's law**: liberal in what you accept, strict in what you show. Input accepts keyboard, mouse and touch; dates and names display in one canonical format.
- **Frequency of use**: the most frequent actions (moving in the world, jumping to contact, downloading the CV) are always reachable and early in tab order.
- **Jakob's law**: meet expectations. On the simple page, sections follow CV order, contact is easy to find, and **shutdown** sits top-right where windows close. In 3D, controls follow game conventions. Spend originality on look and feel, not on where things are.

## Accessibility floor

Every UI meets WCAG AA contrast, shows a visible `:focus-visible` ring, works by keyboard, and announces async results (`role="status"` / `role="alert"`). All content is also reachable on the simple page, so nothing exists only behind a canvas.

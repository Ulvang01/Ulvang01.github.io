// Finds: things in a 3D place that each hold one piece of content. The nearest one in reach
// offers itself (one prompt at a time); using it opens the panel. The find list reaches every
// find without steering, for keyboards, screen readers and the impatient.
import * as THREE from "three";
import { el } from "../content.js";

const REACH = 2.6;

export function createFinds({ camera, status, listToggle, onGo, onOpen = () => {} }) {
  const finds = [];
  let near = null, panelFind = null, returnFocus = null;

  // ── The prompt over the nearest find ──
  const prompt = el("button", { class: "find-prompt", type: "button", hidden: "" });
  document.body.append(prompt);
  prompt.addEventListener("click", () => near && open(near));

  // ── The panel ──
  const panelTitleId = "panel-title";
  const body = el("div", { class: "panel__body" });
  const close = el("button", { class: "panel__close icon-button", type: "button", "aria-label": "Close" }, "Close");
  const panel = el("aside", { class: "panel", role: "dialog", "aria-modal": "true", "aria-labelledby": panelTitleId, hidden: "" }, close, body);
  document.body.append(panel);
  close.addEventListener("click", () => closePanel());
  panel.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") { ev.stopPropagation(); closePanel(); }
    if (ev.key === "Tab") { // keep focus inside while it is open
      const items = [...panel.querySelectorAll("a, button")];
      const first = items[0], last = items.at(-1);
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    }
  });

  function open(find) {
    onOpen();
    panelFind = find;
    returnFocus = document.activeElement;
    body.replaceChildren(find.render(panelTitleId));
    panel.hidden = false;
    document.documentElement.classList.add("has-panel");
    prompt.hidden = true;
    requestAnimationFrame(() => close.focus());
    status.textContent = `Opened: ${find.name}`;
  }
  function closePanel() {
    if (!panelFind) return;
    panelFind = null;
    panel.hidden = true;
    document.documentElement.classList.remove("has-panel");
    (returnFocus && document.contains(returnFocus) ? returnFocus : document.body).focus?.();
  }

  // ── The find list ──
  const listId = "find-list";
  const items = el("ul", { class: "find-list__items" });
  const list = el("nav", { class: "find-list", id: listId, "aria-label": "Every find", hidden: "" },
    el("p", { class: "find-list__title", text: "Finds" }), items);
  document.body.append(list);
  listToggle.setAttribute("aria-controls", listId);
  listToggle.setAttribute("aria-expanded", "false");
  const showList = (on) => {
    list.hidden = !on;
    listToggle.setAttribute("aria-expanded", String(on));
    if (on) items.querySelector("button")?.focus();
  };
  listToggle.addEventListener("click", () => showList(list.hidden));
  list.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { showList(false); listToggle.focus(); } });

  function add(find) {
    finds.push(find);
    const button = el("button", { type: "button" }, el("span", { text: find.name }), el("span", { class: "find-list__where", text: find.where }));
    button.addEventListener("click", () => { showList(false); onGo(find); });
    items.append(el("li", {}, button));
  }

  // Each frame: which find is in reach of the character, and where its prompt sits on screen.
  const v = new THREE.Vector3();
  function update(position, active) {
    let best = null, bestD = REACH;
    if (active && !panelFind) {
      for (const f of finds) {
        const d = Math.hypot(f.position.x - position.x, f.position.z - position.z);
        if (d < bestD) { best = f; bestD = d; }
      }
    }
    if (best !== near) {
      near = best;
      prompt.replaceChildren(...(near ? [el("span", { text: near.name }), el("kbd", { text: "E" })] : []));
      if (near) prompt.setAttribute("aria-label", `Look at ${near.name}`);
    }
    if (!near) { prompt.hidden = true; return; }
    v.copy(near.position).project(camera);
    const off = v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1;
    prompt.hidden = off;
    const half = prompt.offsetWidth / 2 + 12;
    prompt.style.setProperty("--x", `${Math.min(innerWidth - half, Math.max(half, ((v.x + 1) / 2) * innerWidth))}px`);
    prompt.style.setProperty("--y", `${((1 - v.y) / 2) * innerHeight - 14}px`);
  }

  return {
    add, update, open, closePanel,
    use: () => { if (near && !panelFind) open(near); },
    isOpen: () => !!panelFind,
    hideAll: () => { prompt.hidden = true; showList(false); },
  };
}

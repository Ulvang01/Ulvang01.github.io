// The CV: the same content as the simple page, set for skim-reading and print.
import { load, el, newestFirst, shortUrl } from "../js/content.js";

const [profile, roles, education, skills, projects] = await Promise.all(
  ["profile", "experience", "education", "skills", "projects"].map(load),
);
const fill = (id, ...nodes) => document.getElementById(id).append(...nodes);
const pair = (label, ...value) => [el("dt", { text: label }), el("dd", {}, ...value)];
const link = (url, text = shortUrl(url)) => el("a", { href: url }, text);

// Head: name, what he does now, then every fact labelled.
const current = [...roles].sort(newestFirst)[0];
document.getElementById("name").textContent = profile.name;
document.getElementById("role").textContent = `${profile.title} at ${current.org.split(" · ")[0]}`;
fill("facts",
  ...pair("Email", link(`mailto:${profile.email}`, profile.email)),
  ...pair("Lives in", profile.location),
  ...profile.links.flatMap((l) => pair(l.label, link(l.url))),
  ...pair("From", profile.from),
);
document.getElementById("summary").textContent = profile.summary;

// A row: the left column says when, the right says what.
const row = ({ when, title, where, what, extra }) => el("article", { class: "row" },
  el("p", { class: "row__when", text: when ?? "" }),
  el("div", { class: "row__body" },
    el("h3", { text: title }),
    where && el("p", { class: "row__where", text: where }),
    what && el("p", { class: "row__what" }, what, ...(extra ?? [])),
  ),
);

fill("work", ...[...roles].sort(newestFirst).map((r) =>
  row({ when: r.year, title: r.title, where: `${r.org} · ${r.location}`, what: r.description })));
fill("education", ...[...education].sort(newestFirst).map((e) =>
  row({ when: e.year, title: e.title, where: e.location, what: e.description })));
fill("skills", ...skills.flatMap((g) => pair(g.category, g.skills.map((s) => s.name).join(", "))));
fill("projects", ...[...projects].sort(newestFirst).map((p) => row({
  when: p.year,
  title: p.title,
  where: `${p.kind} · ${p.technologies.join(", ")}`,
  what: p.description,
  extra: [" ", link(p.link), p.password && ` (password: ${p.password})`],
})));
fill("languages", ...profile.languages.flatMap((l) => pair(l.name, l.level)));
fill("languages", ...profile.merits.flatMap((m) => pair("Competitions", el("strong", { text: m.title }), el("br"), m.text)));

const site = profile.links.find((l) => l.label === "Website");
if (site) fill("online", "Projects and more: ", link(site.url));

document.getElementById("cv").removeAttribute("aria-busy");
document.documentElement.dataset.ready = "true"; // the PDF export prints once this is set

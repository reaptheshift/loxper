/* The person said yes to the style guide. The app's folder gets ready/: the parts it's made of, and its look as finished styles. A project
   also gets docs/design/style.json, and the rule for its agents, written by the workflow's own script */
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { projectOf, STUDIO } from "./app-folder.mjs";
import { chosenCss, namedIn } from "./chosen-css.mjs";
import { readJson } from "./requests.mjs";
import { styleGuideOf } from "./style-guide.mjs";
import { KINDS, lookOf } from "../look/look.mjs";
import { bitsCss, kitOf, partsOf } from "../look/parts.mjs";
import { valuesCss } from "../look/values.mjs";

const PARTS = path.join(STUDIO, "parts"), CHECK = path.join(".claude", "tooling", "design-check.mjs");
/* The inbox around an email is there only to show it */
const ONLY_IN_STUDIO = ["mail/inbox.tsx", "mail/icons.tsx"];
const read = (file) => { try { return fs.readFileSync(file, "utf8"); } catch { return ""; } };

/* Every part of the style guide, also one that no screen has yet: a yes was said to it too. And what they bring in themselves */
function partsFor(app, uses) {
  const found = new Set();
  const take = (file) => {
    if (found.has(file) || ONLY_IN_STUDIO.includes(file)) return;
    found.add(file);
    for (const [, asked] of read(path.join(PARTS, file)).matchAll(/from "@\/([^"]+)"/g)) { const f = [".tsx", ".ts"].map((end) => asked + end).find((x) => fs.existsSync(path.join(PARTS, x))); if (f) take(f); }
  };
  for (const file of [...partsOf(kitOf(app)).map((p) => p.file).filter(Boolean), ...uses]) take(file);
  return [...found].sort();
}
export const packagesIn = (source) => {
  const known = readJson(path.join(STUDIO, "package.json"), {}).dependencies, asked = [...source.matchAll(/from "((?:@[^/"]+\/)?[^@./"][^/"]*)[^"]*"/g)].map((m) => m[1]);
  return [...new Set(["react", "react-dom", "tailwindcss", "tw-animate-css", ...asked])].filter((n) => known[n]).sort().map((n) => `${n}@${known[n]}`);
};

export async function confirmGuide(folder, app, changed, uses) {
  const look = lookOf(app, changed), ways = [...KINDS, ...(app.own ?? []).map((o) => o.key).filter(Boolean)], ready = path.join(folder, "ready"), project = projectOf(folder);
  const parts = partsFor(app, uses), appCss = read(path.join(folder, "look.css"));
  const styles = {
    "values.css": `/* ${app.name}'s look, confirmed in Loxper Studio. Every color, size, letter, corner and time by its name */\n${valuesCss(app, look)}`,
    "theme.css": read(path.join(PARTS, "styles", "theme.css")),
    "parts.css": `/* How ${app.name}'s parts differ from the way their files draw them */\n${chosenCss(read(path.join(PARTS, "styles", "kinds.css")).replace(/\/\*[^]*?\*\//g, ""), look, ways).replace(/\n\s*\n/g, "\n")}${bitsCss(look)}`,
    /* Its fonts and pictures stay where they are, two folders up */
    "app.css": chosenCss(appCss, look, ways).replace(/(url\(["']?|@import\s+["'])\.\//g, "$1../../"),
  };
  styles["index.css"] = `@import "tailwindcss";\n@import "tw-animate-css";\n${["theme", "values", "parts", ...(appCss ? ["app"] : [])].map((n) => `@import "./${n}.css";`).join("\n")}\n`;
  if (!appCss) delete styles["app.css"];

  const at = project ? path.relative(project, ready).split(path.sep).join("/") : "ready", source = parts.map((f) => read(path.join(PARTS, f))).join("\n");
  const css = `${styles["parts.css"]}${styles["app.css"] ?? ""}${/shadow-over\b/.test(source) ? "a{box-shadow: var(--shadow-over)}" : ""}`;
  const guide = styleGuideOf(app, look, { css, appCss, named: namedIn(appCss), uses: parts, folder: at });
  guide.tokens = Object.keys(styles).map((n) => `${at}/styles/${n}`);
  try {
    /* Written beside it first, so a full disk never leaves half of it */
    const fresh = `${ready}.new`;
    fs.rmSync(fresh, { recursive: true, force: true });
    for (const [name, text] of Object.entries(styles)) write(path.join(fresh, "styles", name), text);
    for (const f of parts) write(path.join(fresh, f), read(path.join(PARTS, f)));
    write(path.join(fresh, "README.md"), readme(app, guide, packagesIn(source), look.dark));
    if (!project) write(path.join(fresh, "style.json"), JSON.stringify(guide, null, 2) + "\n");
    fs.rmSync(ready, { recursive: true, force: true }); fs.renameSync(fresh, ready);
    return project ? await tellProject(project, guide) : { ok: true };
  } catch (e) { return { error: `It couldn't be confirmed: ${e.message}` }; }
}
const write = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };

/* What a build added since the last yes stays: where the parts were moved to, new ones, and the ones that wait for a yes */
async function tellProject(project, guide) {
  const file = path.join(project, "docs", "design", "style.json"), was = readJson(file, null);
  if (was) {
    const before = Object.fromEntries((was.parts ?? []).map((p) => [p.name, p])), names = guide.parts.map((p) => p.name);
    Object.assign(guide, { tokens: was.tokens?.length ? was.tokens : guide.tokens, mails: was.mails ?? [], browser: was.browser ?? [], waiting: was.waiting ?? [], parts: [...guide.parts.map((p) => ({ ...p, file: before[p.name]?.file ?? p.file })), ...(was.parts ?? []).filter((p) => !names.includes(p.name))] });
  }
  write(file, JSON.stringify(guide, null, 2) + "\n");
  if (!fs.existsSync(path.join(project, CHECK))) return { ok: true };
  await promisify(execFile)(process.execPath, [CHECK, "confirm"], { cwd: project }).catch((e) => { throw new Error((e.stderr || e.message).trim()); });
  return { ok: true, rule: true };
}
const readme = (app, guide, packages, dark) => `# ${app.name}, ready to be built

Written by Loxper Studio when the style guide was confirmed. Don't change it here: it's written again with every yes.

- \`styles/index.css\` is the whole look: Tailwind, the values by their names, and how the parts look.
- \`components/\` and \`lib/\` are the parts the screens are made of, ${guide.parts.length} of them in the style guide. The build takes these files as they are. \`@/\` in them is this folder.
- The screens are one folder up. The build gives them real data instead of made-up data, and doesn't draw them again.
- \`lib/studio.ts\` stands in for two things the finished app has itself: its router (\`go\`, \`to\`) and its notifications (\`say\`).
- What they need from npm: ${packages.map((p) => `\`${p}\``).join(", ")}.
- For the dark version, \`dark\` stands as a class on \`<html>\`. ${dark ? "This app opens dark, so it stands there from the start." : "This app opens light, so without it."}
`;

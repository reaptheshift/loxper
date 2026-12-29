// Where Studio meets the workflow: a confirmed style guide is one its design-check takes, and ready/ is a whole look by itself
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { after, test } from "node:test";
import { compile } from "@tailwindcss/node";
import { readApp } from "../server/app-folder.mjs";
import { bundle } from "../server/bundle.mjs";
import { confirmGuide } from "../server/confirm.mjs";
import { cleanUp, CORE, projectWith, STUDIO } from "./help.mjs";

after(cleanUp);
const read = (...p) => readFileSync(join(...p), "utf8"), check = (project, ...args) => { const r = spawnSync(process.execPath, [join(".claude", "tooling", "design-check.mjs"), ...args], { cwd: project, encoding: "utf8" }); return { code: r.status, text: r.stdout + r.stderr }; };
const confirmed = async (name, changed = {}) => { const { project, folder } = projectWith(name, { workflow: true }), app = readApp(folder), { uses } = await bundle(folder), yes = () => confirmGuide(folder, app, changed, uses); assert.deepEqual(await yes(), { ok: true, rule: true }); return { project, folder, yes, style: () => JSON.parse(read(project, "docs/design/style.json")) }; };
const FORMAT = read(CORE, "skills/design-quality/references/style.md").match(/```json\n([^]*?)\n```/)[1];

for (const name of ["sample", "bisque"]) test(`${name}: the workflow takes the style guide, and its own check finds nothing in the parts`, async () => {
  const { project, style } = await confirmed(name), s = style();
  assert.deepEqual(Object.keys(s).sort(), Object.keys(JSON.parse(FORMAT)).sort(), "the same fields as in style.md");
  assert.ok(s.confirmed.on); assert.match(read(project, ".claude/rules/project/design.md"), new RegExp(`How ${s.name} looks`));
  const code = check(project, "code", ...readdirSync(join(project, "docs/design/studio/ready/components/ui")).map((f) => `docs/design/studio/ready/components/ui/${f}`));
  assert.equal(code.code, 0, code.text);
  for (const p of s.parts) assert.ok(existsSync(join(project, p.file)), p.file);
  for (const t of s.tokens) assert.ok(existsSync(join(project, t)), t);
  assert.doesNotMatch(JSON.stringify(s), /undefined|NaN|\[object/);
});
test("the finished styles are only the chosen look, and Tailwind takes them", async () => {
  const { folder } = await confirmed("sample", { dark: true, card: "line" }), styles = join(folder, "ready", "styles");
  assert.doesNotMatch(read(styles, "parts.css") + read(styles, "app.css"), /\[data-(card|table|button|crowd)=/); assert.match(read(styles, "parts.css"), /slot="card"\] \{[^}]*box-shadow: inset 0 0 0 1px/);
  assert.match(read(styles, "app.css"), /"\.\.\/\.\.\/fonts\.css"/, "its fonts stay where they are");
  const need = createRequire(join(STUDIO, "package.json")), css = read(styles, "index.css").replace('"tailwindcss"', `"${need.resolve("tailwindcss/index.css")}" source(none)`).replace('"tw-animate-css"', `"${need.resolve("tw-animate-css")}"`);
  const built = (await compile(css, { base: styles, onDependency() {} })).build(["bg-primary", "rounded-card", "text-h2"]);
  for (const cls of [".bg-primary", ".rounded-card", ".text-h2"]) assert.ok(built.includes(cls), cls);
  assert.match(read(folder, "ready", "README.md"), /opens dark/);
});
test("a second yes keeps what the build added, and a value changed without a yes is found", async () => {
  const { project, yes, style } = await confirmed("sample"), file = join(project, "docs/design/style.json"), s = style();
  Object.assign(s, { tokens: ["docs/design/studio/ready/styles/values.css"], waiting: [{ name: "Seat map", file: "a.tsx", from: "Card" }], parts: [...s.parts.map((p) => (p.name === "Button" ? { ...p, file: "src/ui/button.tsx" } : p)), { name: "Price", file: "src/price.tsx", use: "One" }] });
  writeFileSync(file, JSON.stringify(s)); await yes(); const now = style();
  assert.deepEqual([now.tokens, now.waiting.length, now.parts.find((p) => p.name === "Button").file, now.parts.at(-1).name], [s.tokens, 1, "src/ui/button.tsx", "Price"]);
  writeFileSync(file, JSON.stringify({ ...now, corners: [3] })); const caught = check(project, "code", "docs/design/studio/app.tsx");
  assert.equal(caught.code, 1); assert.match(caught.text, /value changed after the owner's yes/);
});
test("outside a project the style guide stays in ready/", async () => {
  const { folder } = projectWith("sample"), { cpSync, mkdtempSync, rmSync } = await import("node:fs"), { tmpdir } = await import("node:os"), alone = mkdtempSync(join(tmpdir(), "loxper-studio-alone-"));
  try { cpSync(folder, alone, { recursive: true }); assert.deepEqual(await confirmGuide(alone, readApp(alone), {}, []), { ok: true }); assert.equal(JSON.parse(read(alone, "ready", "style.json")).confirmed, null); } finally { rmSync(alone, { recursive: true, force: true }); }
});

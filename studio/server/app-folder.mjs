/* An app is a folder with a studio.json, an app.tsx and whatever they use. This finds the folder, reads it and says what's wrong with it
   in words somebody can act on */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const STUDIO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const IN_PROJECT = path.join("docs", "design", "studio");
export const DEVICES = ["desktop", "tablet", "phone"];

/* Asked for by name, or the project around this folder, or the sample that comes with Studio */
export function findApp(asked, from = process.cwd()) {
  if (asked) {
    const folder = path.resolve(from, asked);
    for (const at of [folder, path.join(folder, IN_PROJECT)]) if (fs.existsSync(path.join(at, "studio.json"))) return at;
    throw new Error(`There's no studio.json in ${folder}, and none in its ${IN_PROJECT}/.`);
  }
  for (let at = from; ; at = path.dirname(at)) {
    if (fs.existsSync(path.join(at, IN_PROJECT, "studio.json"))) return path.join(at, IN_PROJECT);
    if (at === path.dirname(at)) return path.join(STUDIO, "sample");
  }
}
/* The project the app's folder belongs to, if it's inside one */
export const projectOf = (folder) => (folder.endsWith(path.sep + IN_PROJECT) ? folder.slice(0, -IN_PROJECT.length - 1) : null);

export function readApp(folder) {
  let app;
  try { app = JSON.parse(fs.readFileSync(path.join(folder, "studio.json"), "utf8")); }
  catch (e) { throw new Error(`studio.json can't be read: ${e.message}`); }
  const wrong = mistakesIn(app);
  if (wrong.length) throw new Error(`studio.json isn't complete:\n${wrong.map((w) => "  - " + w).join("\n")}`);
  return app;
}
export function mistakesIn(app) {
  const wrong = [], text = (v) => typeof v === "string" && v.trim(), hex = (v) => /^#[0-9a-f]{6}$/i.test(v ?? "");
  if (!text(app.name)) wrong.push("name: what the app is called");
  if (!text(app.lang)) wrong.push("lang: the language of its words, for example en or sr-Latn");
  if (!Array.isArray(app.flows) || !app.flows.length) wrong.push("flows: at least one, each with its screens");
  if (!Array.isArray(app.fonts) || !app.fonts.length) wrong.push("fonts: at least one, with id, name, head and body");
  if (!Array.isArray(app.colors) || !app.colors.length) wrong.push("colors: at least one main color, as [\"#rrggbb\", \"its name\"]");
  for (const c of app.colors ?? []) if (!hex(c[0])) wrong.push(`colors: ${c[0]} isn't a color like #2275b5`);
  const routes = new Set();
  for (const flow of app.flows ?? []) {
    if (!text(flow.id) || !text(flow.name) || !text(flow.say)) wrong.push(`flows: ${flow.id || flow.name || "one of them"} needs an id, a name and one sentence (say)`);
    for (const [route, name] of flow.screens ?? []) {
      if (!text(route) || !text(name)) wrong.push(`flows: ${flow.id} has a screen without an address or a name`);
      else if (routes.has(route)) wrong.push(`flows: ${route} is there twice`);
      routes.add(route);
    }
  }
  for (const [from, , to] of app.links ?? []) for (const route of [from, to]) if (!routes.has(route)) wrong.push(`links: there's no screen ${route}`);
  for (const [route, parent] of Object.entries(app.under ?? {})) for (const r of [route, parent]) if (!routes.has(r)) wrong.push(`under: there's no screen ${r}`);
  return wrong;
}

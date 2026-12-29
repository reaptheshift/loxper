/* Which file every screen is drawn in, and which screens only stand in for what's still to come: the ones with <Coming> in them. Read from
   app.tsx and the screens' own files, so nobody has to keep a list. What can't be read that way counts as drawn */
import fs from "node:fs";
import path from "node:path";

const read = (file) => { try { return fs.readFileSync(file, "utf8"); } catch { return ""; } };
const bare = (code) => code.replace(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm, "");

/** Map of a screen's word in app.tsx → { file: "screens/today.tsx", name: "Today" } */
export function filesOf(folder) {
  const code = bare(read(path.join(folder, "app.tsx"))), from = new Map(), found = new Map();
  for (const [, one, many, asked] of code.matchAll(/import\s+(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*["']@\/([^"']+)["']/g)) {
    const file = ["", ".tsx", ".ts", "/index.tsx"].map((end) => asked + end).find((f) => /\.tsx?$/.test(f) && fs.existsSync(path.join(folder, f)));
    if (!file) continue;
    if (one) from.set(one, { file, name: "default" });
    for (const part of (many ?? "").split(",")) { const [name, as = name] = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/); if (name) from.set(as, { file, name }); }
  }
  const list = code.match(/^export const screens\b[^=]*=\s*\{([^}]*)\}/m)?.[1] ?? "";
  /* An email is often put together in app.tsx itself: then it's drawn in what of the app's own is used there */
  for (const [, name, body] of code.matchAll(/^(?:const|function) (\w+)\b([^]*?)(?=^(?:const|function|export|import)\b)/gm)) { const used = [...from].filter(([as]) => new RegExp(`\\b${as}\\b`).test(body)).map(([, one]) => one); if (used.length) from.set(name, { ...used[0], also: used.map((one) => one.file) }); }
  for (const [, quoted, word, name = word] of list.matchAll(/(?:["']([^"']+)["']|(\w+))\s*(?::\s*(\w+))?\s*(?:,|$)/g)) if (from.has(name)) found.set(quoted ?? word, from.get(name));
  return found;
}
/* loading/client/ana is the screen `client`, while it loads */
export const wordOf = (route) => route.replace(/^loading\//, "").split("/")[0];
export const routesOf = (app) => app.flows.flatMap((f) => (f.screens ?? []).map(([route]) => route));

/* One file may hold several screens, so only the screen's own part of it counts */
function isComing(folder, { file, name }) {
  const code = bare(read(path.join(folder, file))), at = name === "default" ? code.search(/^export default\b/m) : code.search(new RegExp(`^(?:export\\s+)?(?:function|const)\\s+${name}\\b`, "m"));
  if (at < 0) return false;
  const rest = code.slice(at), end = rest.slice(1).search(/^(?:export|function|const|type)\b/m);
  return /<Coming\b/.test(end < 0 ? rest : rest.slice(0, end + 1));
}
/** The addresses that aren't drawn yet, in the order of the flows */
export function comingIn(folder, app) {
  const files = filesOf(folder), known = new Map(), of = (word) => { if (!known.has(word)) known.set(word, files.has(word) && isComing(folder, files.get(word))); return known.get(word); };
  return routesOf(app).filter((route) => of(wordOf(route)));
}
/** The addresses that are drawn in this file */
export function drawnIn(folder, app, file) {
  const files = filesOf(folder), name = file.split(path.sep).join("/");
  return routesOf(app).filter((route) => files.get(wordOf(route))?.file === name);
}

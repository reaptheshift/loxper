#!/usr/bin/env node
// Checks the map of an app's screens (docs/design/app-map.html, made from the app-design skill's app-map.html):
// every button leads somewhere, every screen can be reached, every step of a job has a way to it.
// Usage: node .claude/tooling/app-map.mjs [file]. Exit code 0: fine (warnings allowed), 1: something to fix, 2: can't read it.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const file = process.argv[2] ?? "docs/design/app-map.html";
let map, found;
try {
  const html = readFileSync(file, "utf8");
  const part = (name) => {
    const m = html.match(new RegExp(`/\\* ${name}\\b[^]*?\\*/([^]*?)/\\* END ${name} \\*/`));
    if (!m) throw new Error(`the ${name} block is missing: copy app-map.html again`);
    return m[1];
  };
  [map, found] = runInNewContext(`${part("MAP")};${part("CHECK")};[MAP, readMap(MAP)]`, {}, { timeout: 2000 });
} catch (error) {
  console.error(`${file}: ${error.message}`);
  process.exit(2);
}
console.log(`${map.name}: ${map.screens.length} screens, ${map.jobs.length} jobs, ${map.approved ? `approved ${map.approved}` : "not approved yet"}`);
for (const p of found.problems) console.log(`FIX   ${p}`);
for (const w of found.warnings) console.log(`LOOK  ${w}`);
if (!found.problems.length) console.log("Every way leads somewhere.");
process.exit(found.problems.length ? 1 : 0);

// What npm would send out: everything Studio needs, and nothing of an app that isn't ours to give away
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { STUDIO } from "./help.mjs";

test("the package has all of Studio and only the sample app", () => {
  const packed = JSON.parse(execFileSync("npm", ["pack", "--dry-run", "--json"], { cwd: STUDIO, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], shell: process.platform === "win32" })), [{ files }] = Array.isArray(packed) ? packed : Object.values(packed), names = files.map((f) => f.path);
  for (const f of ["bin/loxper-studio.mjs", "server/server.mjs", "QUESTIONS.md", "app/questions.html", "app/questions/main.js", "app/questions/wall.js", "app/questions/steps.js", "app/questions/city.js", "app/questions/scenes.js", "app/questions/talks.js", "app/questions/services.js", "app/questions/brands.js", "server/build.mjs", "server/coming.mjs", "server/changed.mjs", "parts/components/coming.tsx", "server/ask-ai.mjs", "app/rich.js", "app/news.js", "app/voice.js", "app/css/wall.css", "server/wall.mjs", "server/places.mjs", "server/move.mjs", "server/compare.mjs", "server/png.mjs", "look/look.mjs", "app/index.html", "frame/start.tsx", "parts/components/ui/button.tsx", "parts/styles/kinds.css", "sample/studio.json", "sample/fonts/OFL.txt", "app/fonts/OFL.txt", "LICENSES.md", "FORMAT.md"]) assert.ok(names.includes(f), f);
  assert.deepEqual(names.filter((f) => /^(examples|test|scripts)\/|(look|notes)\.json$|\/ready\/|\.(jpg|png|webp)$/.test(f)), [], "no photographs and nothing from trying it");
  assert.ok(!names.includes("sample/look.json"), "what somebody chose while trying the sample");
});
test("every font that ships has its license next to it, by name", () => {
  for (const [folder, fonts] of [["app", ["Schibsted Grotesk"]], ["sample", ["Parkinsans", "Onest"]]]) { const text = readFileSync(join(STUDIO, folder, "fonts", "OFL.txt"), "utf8"); for (const f of fonts) assert.match(text, new RegExp(`^${f}: Copyright`, "m")); }
});
/* Two things with one name undo each other, and only the picture shows it: the waiting dots once shrank the colors to choose from */
test("no two style files of one page give the same name to different things", () => {
  for (const page of ["index.html", "questions.html"]) {
    const files = [...readFileSync(join(STUDIO, "app", page), "utf8").matchAll(/href="css\/([\w-]+)\.css"/g)].map((m) => m[1]), owner = {}; assert.ok(files.length > 2);
    for (const f of files) for (const [, name] of readFileSync(join(STUDIO, "app", "css", f + ".css"), "utf8").replace(/\/\*[^]*?\*\//g, "").replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "").matchAll(/(?<=^|\}\s*)\.([\w-]+) \{/g)) { owner[name] ??= f; assert.equal(owner[name], f, `${page}: .${name} is in ${owner[name]}.css and in ${f}.css`); }
  }
});

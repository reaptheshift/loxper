// After the yes the screens move into a Next.js app, and a program watches that they stay the design. The app itself is built for real in
// workflow/test/e2e.test.mjs; here it's only its folder
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { deflateSync } from "node:zlib";
import { readApp } from "../server/app-folder.mjs";
import { bundle } from "../server/bundle.mjs";
import { chosenCss } from "../server/chosen-css.mjs";
import { connected, report } from "../server/compare.mjs";
import { confirmGuide } from "../server/confirm.mjs";
import { moveApp, placeOf } from "../server/move.mjs";
import { difference } from "../server/png.mjs";
import { cleanUp, projectWith } from "./help.mjs";

after(cleanUp);
const git = (project, ...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: project, encoding: "utf8" });
const files = (at, start = "") => readdirSync(at, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(at, d.name), `${start}${d.name}/`) : [start + d.name]));
async function ready(name) {
  const { project, folder } = projectWith(name, { workflow: true }), app = readApp(folder), { uses } = await bundle(folder);
  await confirmGuide(folder, app, {}, uses);
  mkdirSync(join(project, "src", "app"), { recursive: true });
  writeFileSync(join(project, "package.json"), JSON.stringify({ dependencies: { next: "16", react: "19", "react-dom": "19" } }));
  writeFileSync(join(project, "src/app/page.tsx"), "To get started, edit the page.tsx file."); writeFileSync(join(project, "src/app/layout.tsx"), "geistSans");
  git(project, "init", "-q"); git(project, "add", "-A"); git(project, "commit", "-qm", "start");
  return { project, folder, app, read: (f) => readFileSync(join(project, f), "utf8"), move: (kept = { changed: {}, confirmed: {} }) => moveApp(folder, app, kept, project) };
}

for (const name of ["sample", "bisque"]) test(`${name}: every file finds what it asks for, and nothing leads to Studio's addresses`, async () => {
  const { project, app, read, move } = await ready(name), did = move(), all = files(join(project, "src")).filter((f) => /\.tsx?$/.test(f));
  assert.deepEqual(did.theirs, []); assert.ok(did.written.length > 60);
  for (const f of all) {
    const text = read(`src/${f}`);
    for (const [, asked] of text.matchAll(/(?:from|import) "((?:@\/|\.\.?\/)[^"]+)"/g)) {
      const at = asked.startsWith("@/") ? join(project, "src", asked.slice(2)) : join(project, "src", dirname(f), asked);
      assert.ok(["", ".ts", ".tsx"].some((e) => existsSync(at + e)), `${f} asks for ${asked}`);
    }
    if (!/letter\.ts$|shown\.tsx$/.test(f)) assert.doesNotMatch(text, /["`]#\//, `${f} still has an address of Studio's`);
    if (/\b(useState|useEffect|useApp|useRouter)\(/.test(text) && f.endsWith(".tsx")) assert.match(text, /^"use client"/, f);
    if (/\buseApp\(/.test(text) && f.endsWith(".tsx")) assert.match(text, /"use no memo"/, f);
  }
  for (const [, asked] of read("src/styles/globals.css").matchAll(/@import "\.\/([^"]+)"/g)) assert.ok(existsSync(join(project, "src/styles", asked)), asked);
  for (const [, asked] of read("src/styles/fonts.css").matchAll(/url\(\.\/([^)]+)\)/g)) assert.ok(existsSync(join(project, "src/styles", asked)), asked);
  assert.match(read("src/app/design/[[...address]]/page.tsx"), /production"\) notFound/, "nothing made up goes live");
  assert.match(read("src/app/layout.tsx"), new RegExp(`lang="${app.lang}"`)); assert.doesNotMatch(read("src/lib/words.ts") + read("src/components/ui/sonner.tsx"), /document\./);
  assert.deepEqual(did.install.map((p) => p.replace(/@[\d.]+$/, "")).filter((p) => /radix|sonner|clsx|merge/.test(p)).sort(), ["clsx", "radix-ui", "sonner", "tailwind-merge"]);
  /* The style guide names the app's own files from now on, and the workflow's check still takes it */
  const guide = JSON.parse(read("docs/design/style.json")); assert.ok(did.guide);
  for (const f of [...guide.tokens, ...guide.parts.map((p) => p.file).filter(Boolean)]) { assert.match(f, /^src\//); assert.ok(existsSync(join(project, f)), f); }
  assert.match(execFileSync(process.execPath, [".claude/tooling/design-check.mjs", "code"], { cwd: project, encoding: "utf8" }), /Everything is from the style guide/);
});
test("a second move takes only what changed in the design, and never writes over somebody's work", async () => {
  const { project, folder, read, move } = await ready("sample"); move();
  const again = move(); assert.deepEqual([again.written, again.theirs], [[], []]);
  const change = (f, from, to) => writeFileSync(join(folder, f), readFileSync(join(folder, f), "utf8").replace(from, to));
  writeFileSync(join(project, "src/components/screens/pay.tsx"), "// connected\n" + read("src/components/screens/pay.tsx"));
  change("screens/pay.tsx", /export function/, "/* new */ export function"); change("screens/help.tsx", "Before you come", "Before you go");
  const third = move(); assert.deepEqual(third.written, ["src/components/screens/help.tsx"]); assert.deepEqual(third.theirs, ["src/components/screens/pay.tsx"]);
  assert.match(read("src/components/screens/help.tsx"), /Before you go/); assert.match(read("src/components/screens/pay.tsx"), /^\/\/ connected/);
  assert.deepEqual(move().theirs, ["src/components/screens/pay.tsx"], "it's named until somebody brings the change in");
});
test("it doesn't move what has no yes, isn't saved in git, or has nowhere to go", async () => {
  const { project, move } = await ready("sample");
  assert.throws(() => move({ changed: {} }), /isn't confirmed yet/); assert.throws(() => move({ changed: { dark: false, color: "#aa0000" }, confirmed: {} }), /changed after the owner's yes/);
  writeFileSync(join(project, "src/app/layout.tsx"), "geistSans, and somebody's work"); assert.throws(() => move(), /aren't committed[^]*layout\.tsx/); git(project, "checkout", "-q", "src/app/layout.tsx");
  writeFileSync(join(project, "package.json"), "{}"); assert.throws(() => move(), /no Next\.js app/);
});
test("a page somebody already made stays", async () => {
  const { project, read, move } = await ready("sample"); writeFileSync(join(project, "src/app/page.tsx"), "export default function Home() {}"); git(project, "commit", "-qam", "mine");
  assert.deepEqual(move().theirs, ["src/app/page.tsx"]); assert.equal(read("src/app/page.tsx"), "export default function Home() {}");
});
test("which screens still have made-up data is read from what they bring in", async () => {
  const { project, move } = await ready("sample"); move(); const { all, waiting } = connected(project); assert.ok(all.length > 5 && waiting.length > 3);
  const one = waiting[0]; writeFileSync(join(project, "src", `${one}.tsx`), "export const Real = () => null"); assert.ok(!connected(project).waiting.includes(one));
});
test("where a file goes", () => {
  assert.deepEqual(["components/ui/button.tsx", "components/top-bar.tsx", "lib/studio.ts", "lib/utils.ts", "mail/letter.ts", "mail/inbox.tsx", "data/pots.ts", "state.ts", "screens/pay.tsx", "drawings/duck.svg"].map(placeOf),
    ["components/ui/button.tsx", "components/composites/top-bar.tsx", "lib/studio.tsx", "lib/utils.ts", "components/mail/letter.ts", "design/mail/inbox.tsx", "design/data/pots.ts", "design/state.ts", "components/screens/pay.tsx", "components/drawings/duck.svg"]);
});
test("a rule for two places at once keeps the chosen one", () => {
  const css = `:is([data-nav="brush"] [data-slot="top-bar"] nav, [data-nav="brush"] [data-slot="bottom-bar"]) [aria-current] { color: red; } :is([data-nav="line"] nav, [data-nav="brush"] a) b { color: blue; } [data-card="slab"] :is(p, h2) { color: green; }`;
  const out = chosenCss(css, { nav: "brush", card: "flat" }, ["nav", "card"]);
  assert.match(out, /:is\(:root \[data-slot="top-bar"\] nav, :root \[data-slot="bottom-bar"\]\) \[aria-current\]/); assert.match(out, /:is\(:root a\) b/); assert.doesNotMatch(out, /green|data-nav/);
});

/* A picture drawn by hand: gray, with one letter-like bar on it whose edges can stand between two pixels */
function picture(bar, ink = 20, ground = 220, [w, h] = [80, 40]) {
  const raw = Buffer.alloc((w * 3 + 1) * h), chunk = (name, data) => { const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); out.write(name, 4, "latin1"); data.copy(out, 8); return out; }, head = Buffer.alloc(13);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const covered = y > 8 && y < 30 ? Math.max(0, Math.min(x + 1, bar + 2) - Math.max(x, bar)) : 0; raw.fill(Math.round(ground + (ink - ground) * covered), y * (w * 3 + 1) + 1 + x * 3, y * (w * 3 + 1) + 4 + x * 3); }
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
test("a quarter of a pixel isn't a difference. One pixel, another gray and another height are", () => {
  const was = picture(30); assert.equal(difference(was, picture(30)).count, 0); assert.equal(difference(was, picture(30.25)).count, 0);
  assert.ok(difference(was, picture(31)).count > 20, "one pixel further"); assert.ok(difference(was, picture(30, 90)).count > 20, "a paler letter"); assert.ok(difference(was, picture(30, 20, 214)).count > 2000, "another ground");
  assert.ok(difference(was, picture(30, 20, 220, [80, 44])).count >= 320, "taller");
});

test("the comparison names a screen once, with all its sizes and the clearest pair of pictures", () => {
  const picture = (route, size, count) => ({ route, size, kind: "picture", count, what: `${count} pixels differ`, files: [`${size}.design.png`, `${size}.app.png`] });
  assert.equal(report([picture("shelf", "360", 12), picture("shelf", "1440 dark", 40), picture("shelf", "1440", 30), { route: "shelf", size: "360", kind: "words", what: "the design says “Pots”" }, { route: "kiln", size: "991", kind: "mistake", what: "doesn't open" }]), [
    "  - kiln (991): doesn't open", "  - shelf (360): the design says “Pots”", "  - shelf (1440 dark, 1440, 360): 40 pixels differ, on 1440 dark", "      1440 dark.design.png", "      1440 dark.app.png"].join("\n"));
});

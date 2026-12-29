// Studio's server: only this computer, only its own page, only what a browser has to see
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { findApp, IN_PROJECT, mistakesIn } from "../server/app-folder.mjs";
import { startServer } from "../server/server.mjs";
import { APPS, cleanUp, projectWith, STUDIO } from "./help.mjs";

let studio, at, folder, project;
before(async () => { ({ folder, project } = projectWith("sample")); studio = await startServer(folder, { quiet: true }); at = studio.address.slice(0, -1); });
after(() => { studio.close(); cleanUp(); });
const post = (way, body, headers = { origin: at }) => fetch(`${at}/api/${way}`, { method: "POST", headers, body: JSON.stringify(body) }).then(async (r) => ({ code: r.status, ...(await r.json()) }));
const raw = (path, headers = {}) => new Promise((ok) => http.get({ host: "127.0.0.1", port: studio.port, path, headers }, (r) => { r.resume(); ok(r.statusCode); }));
const agent = (...args) => new Promise((ok) => execFile(process.execPath, [join(STUDIO, "bin", "loxper-studio.mjs"), ...args, "--app", folder], (e, out, err) => ok({ code: e?.code ?? 0, out: out.trim(), err: err.trim() })));

test("the page, the app's screens and its pictures are there", async () => {
  for (const [path, kind] of [["/", "text/html"], ["/frame/frame.html", "text/html"], ["/built/app.js", "text/javascript"], ["/built/app.css", "text/css"], ["/look/look.mjs", "text/javascript"], ["/app/drawings/logo.svg", "image/svg+xml"]]) {
    const r = await fetch(at + path); assert.equal(r.status, 200, path); assert.ok(r.headers.get("content-type").startsWith(kind), path); assert.match(r.headers.get("content-security-policy"), /default-src 'self'/);
  }
  const { app, uses, sample } = await (await fetch(at + "/api/app")).json();
  assert.equal(app.name, "Stalls"); assert.ok(uses.includes("components/ui/button.tsx")); assert.equal(sample, false, "a copy in a project isn't the sample");
});
test("nothing else can be read, whatever the address says", async () => {
  for (const path of ["/app/studio.json", "/app/app.tsx", "/app/../../../package.json", "/app/%2e%2e/%2e%2e/%2e%2e/package.json", "/look/..%2fserver%2fserver.mjs", "/server/server.mjs", "/app/%00.svg", "/app/%zz", "/key.json"]) assert.ok((await raw(path)) >= 400, path);
  assert.equal(await raw("/", { host: "example.com" }), 403, "another name for this address (DNS rebinding)");
});
test("another site can't ask for anything, and the page can't speak as the agent", async () => {
  for (const headers of [{}, { origin: "http://example.com" }, { origin: "null" }]) assert.equal((await post("ask", { words: "x" }, headers)).code, 403);
  assert.equal((await fetch(`${at}/agent/wait`, { method: "POST" })).status, 403);
  assert.equal((await post("ask", { words: "x".repeat(90000) }).catch(() => ({ code: 400 }))).code, 400, "too long");
});
test("the chosen look is kept in the app's folder", async () => {
  assert.equal((await post("look", { changed: { text: 18 } })).code, 200); assert.equal((await post("look", { changed: [1] })).code, 409);
  const { kept } = await (await fetch(at + "/api/app")).json();
  assert.deepEqual(kept, { changed: { text: 18 }, confirmed: null }); assert.match(readFileSync(join(folder, "look.json"), "utf8"), /"text": 18/);
  await post("look", { changed: {} });
});
test("a whole request through the agent's commands: a mistake stays off the board, then it's shown", async () => {
  const waiting = agent("wait"), { id } = await post("ask", { words: "Warmer words here", where: { route: "help" } }), got = JSON.parse((await waiting).out);
  assert.equal(got.id, id); assert.equal(got.words, "Warmer words here");
  assert.equal((await agent("say", id, "Writing")).code, 0);
  const file = join(folder, "screens", "help.tsx"), was = readFileSync(file, "utf8"), whole = async () => (await (await fetch(at + "/built/app.js")).text()).length, size = await whole();
  writeFileSync(file, was + "\nconst x = ;"); const bad = await agent("done", id, "Done");
  assert.equal(bad.code, 1); assert.match(bad.err, /screens\/help\.tsx:\d+/); assert.equal(await whole(), size, "the last good version stays");
  writeFileSync(file, was.replace(/export function \w+|export const \w+/, (m) => `export const mark = "a new line for the test"\n${m}`)); const good = await agent("done", id, "It's there");
  assert.equal(good.code, 0, good.err); assert.match(good.out, /Changed: screens\/help\.tsx/);
  assert.equal((await post("undo", { id })).code, 200); assert.equal(readFileSync(file, "utf8"), was);
});
test("a closed Studio says how to open it", async () => {
  const other = projectWith("sample").folder, r = await new Promise((ok) => execFile(process.execPath, [join(STUDIO, "bin", "loxper-studio.mjs"), "wait", "--app", other], (e, out, err) => ok({ code: e?.code, err })));
  assert.equal(r.code, 1); assert.match(r.err, /isn't running\. Start it: loxper-studio/);
});
test("the app is found by its project, by its folder, from inside it, and otherwise it's the sample", () => {
  const here = join(project, IN_PROJECT);
  assert.equal(findApp(project), here); assert.equal(findApp(here), here); assert.equal(findApp(undefined, join(here, "screens")), here); assert.equal(findApp(undefined, join(project, "..")), APPS.sample);
  assert.throws(() => findApp(join(project, "..")), /no studio\.json/);
});
test("what's missing in studio.json is said in words", () => {
  const wrong = mistakesIn({ name: "A", lang: "en", fonts: [{}], colors: [["blue", "Blue"]], flows: [{ id: "a", name: "A", say: "A.", screens: [["one", "One"], ["one", "Two"]] }], links: [["one", "a", "two"]], under: { one: "three" } });
  assert.deepEqual(wrong, ["colors: blue isn't a color like #2275b5", "flows: one is there twice", "links: there's no screen two", "under: there's no screen three"]);
});
test("a wrong option is said in words, and --version is only the number", async () => {
  const run = (...args) => new Promise((ok) => execFile(process.execPath, [join(STUDIO, "bin", "loxper-studio.mjs"), ...args], (e, out, err) => ok({ code: e?.code ?? 0, out, err })));
  const wrong = await run("--nonsense"), version = await run("--version");
  assert.equal(wrong.code, 1); assert.match(wrong.err, /^loxper-studio: Unknown option '--nonsense'\. See loxper-studio --help\n$/);
  assert.equal(version.code, 0); assert.match(version.out, /^\d+\.\d+\.\d+\n$/);
});

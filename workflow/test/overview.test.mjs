// The plan overview every project gets (.claude/tooling/plan-view): a page, its own files, and the plan's Markdown.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import http from "node:http";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";

const TOOL = join(import.meta.dirname, "..", "packs", "core", "files", ".claude", "tooling", "plan-view");
let child;
let address;

before(async () => {
  child = spawn(process.execPath, [join(TOOL, "server.mjs"), "--example", "--port", String(20000 + Math.floor(Math.random() * 30000))], { stdio: ["ignore", "pipe", "pipe"] });
  address = await new Promise((resolve, reject) => {
    let text = "";
    const read = (data) => (text += data) && /http:\S+\/overview\n/.test(text) && resolve(new URL(text.match(/http:\S+/)[0]).origin);
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    child.once("exit", (code) => reject(new Error(`stopped with ${code}: ${text}`)));
  });
});
after(() => child.kill());

test("the page, at / and /overview, with every file it asks for", async () => {
  const page = await (await fetch(`${address}/overview`)).text();
  assert.equal(await (await fetch(address)).text(), page);
  assert.match(page, /id="game-link" href="\/" hidden/, "no link to a game this server doesn't have");
  const seen = new Set();
  const look = async (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    const response = await fetch(address + path);
    assert.equal(response.status, 200, path);
    if (path.endsWith(".js")) for (const [, next] of (await response.text()).matchAll(/from "\.\/([\w-]+\.js)"/g)) await look(`/${next}`);
  };
  for (const [, path] of page.matchAll(/(?:href|src)="(\/[\w-]+\.(?:js|css))"/g)) await look(path);
  assert.ok(seen.size >= 8, [...seen].join(" "));
});

test("the sample plan reads without a warning", async () => {
  const docs = await (await fetch(`${address}/docs.json`)).json();
  assert.deepEqual(docs.warnings, []);
  assert.equal(docs.game, undefined);
  const { buildOverviewModel } = await import(pathToFileURL(join(TOOL, "overview-model.js")).href);
  assert.ok(Object.keys(buildOverviewModel(docs.files)).length > 5);
});

test("only this page may read the plan, and the server's own code stays closed", async () => {
  const status = (path, headers = {}, method = "GET") =>
    new Promise((resolve, reject) => http.request(address + path, { headers, method }, (r) => (r.resume(), resolve(r.statusCode))).on("error", reject).end());
  assert.equal(await status("/docs.json"), 200);
  assert.equal(await status("/docs.json", { host: "evil.example" }), 403);
  assert.equal(await status("/docs.json", { "sec-fetch-site": "cross-site" }), 403);
  assert.equal(await status("/docs.json", {}, "POST"), 405);
  for (const path of ["/server.mjs", "/overview-docs.mjs", "/example/docs/plan/PLAN.md", "/../server.mjs", "/none.js"]) assert.equal(await status(path), 404, path);
});

test("a wrong option says so", () => {
  const res = spawnSync(process.execPath, [join(TOOL, "server.mjs"), "--port", "x"], { encoding: "utf8" });
  assert.equal(res.status, 2);
  assert.match(res.stderr, /--port needs a number/);
});

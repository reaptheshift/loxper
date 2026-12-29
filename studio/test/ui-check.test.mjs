// The checks a built app has to pass are the workflow's own (ui-check). A design that breaks them would have to change after the yes, so both
// apps pass them here, on all seven sizes. Needs a folder with @playwright/test and @axe-core/playwright: LOXPER_UI_CHECK=<its node_modules>
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, describe, test } from "node:test";
import { readApp } from "../server/app-folder.mjs";
import { startServer } from "../server/server.mjs";
import { STUDIO } from "./help.mjs";

const modules = process.env.LOXPER_UI_CHECK, tools = join(STUDIO, "../workflow/packs/core/files/.claude/tooling");
describe("the design passes the checks of the build", { skip: !modules && "LOXPER_UI_CHECK isn't set", concurrency: true }, () => {
  const folder = mkdtempSync(join(tmpdir(), "loxper-ui-check-"));
  after(() => rmSync(folder, { recursive: true, force: true }));
  if (modules) {
    mkdirSync(join(folder, "ui-check")); writeFileSync(join(folder, "package.json"), '{ "type": "module" }'); symlinkSync(modules, join(folder, "node_modules"), "junction");
    cpSync(join(tools, "ui-check.ts.txt"), join(folder, "ui-check.ts"));
    for (const f of readdirSync(join(tools, "ui-check")).filter((f) => f.endsWith(".ts.txt"))) cpSync(join(tools, "ui-check", f), join(folder, "ui-check", basename(f, ".txt")));
  }
  for (const [name, app] of [["Stalls", "sample"], ["Bisque", "examples/bisque"]]) test(name, async () => {
    const at = join(STUDIO, app), studio = await startServer(at, { quiet: true, agents: false }), routes = readApp(at).flows.flatMap((f) => f.screens.map(([r]) => `/${r}`)).filter((r) => !/^\/(loading|mail)\b/.test(r));
    try {
      const run = spawn(process.execPath, ["ui-check.ts", "--base-url", `${studio.address}frame/frame.html#`, "--routes", routes.join(","), "--out", join(folder, name)], { cwd: folder }); let said = "";
      for (const out of [run.stdout, run.stderr]) out.on("data", (d) => (said += d));
      await new Promise((ok) => run.on("close", ok));
      const report = (() => { try { return JSON.parse(readFileSync(join(folder, name, "report.json"), "utf8")); } catch { throw new Error(said); } })();
      const wrong = new Map();
      for (const { route, viewport, checks } of report.results) for (const c of checks) if (!c.pass) for (const line of c.details.split("\n").filter((l) => !/^(minor|skipped):/.test(l))) { const key = `${route} ${c.id}: ${line.replace(/\[x [^\]]*\]/g, "")}`; wrong.set(key, [...(wrong.get(key) ?? []), viewport.width]); }
      assert.equal(report.results.length, routes.length * 7);
      assert.deepEqual([...wrong].map(([what, sizes]) => `${what} (${sizes.join(", ")})`), []);
    } finally { studio.close(); }
  });
});

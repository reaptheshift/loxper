// What several tests need: the apps in this repository, copies of them in a project of their own, and a browser when there's one
import { cpSync, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { roomOf } from "../server/requests.mjs";

/* No test ever talks to the real Claude Code. A test that needs one puts a small script in its place */
process.env.LOXPER_CLAUDE ??= "loxper-no-claude-here";
export const STUDIO = join(import.meta.dirname, "..");
export const APPS = { sample: join(STUDIO, "sample"), bisque: join(STUDIO, "examples", "bisque") };
export const CORE = join(STUDIO, "..", "workflow", "packs", "core", "files", ".claude");

const made = [];
/** A project with the app in docs/design/studio/, without what somebody chose in it before */
export function projectWith(app, { workflow = false } = {}) {
  const project = realpathSync(mkdtempSync(join(tmpdir(), "loxper-studio-test-"))), folder = join(project, "docs", "design", "studio");
  mkdirSync(folder, { recursive: true });
  cpSync(APPS[app], folder, { recursive: true, filter: (f) => !/[\\/](ready|look\.json)$/.test(f) });
  if (workflow) for (const part of ["tooling", "skills"]) cpSync(join(CORE, part), join(project, ".claude", part), { recursive: true });
  made.push(project, roomOf(folder));
  return { project, folder };
}
export const cleanUp = () => made.splice(0).forEach((f) => rmSync(f, { recursive: true, force: true }));

/** The browser part runs with LOXPER_PLAYWRIGHT=<a node_modules folder that has playwright or playwright-core> */
export function browserOf() {
  const at = process.env.LOXPER_PLAYWRIGHT;
  if (!at) return null;
  const name = ["playwright", "playwright-core"].find((n) => existsSync(join(at, n)));
  return createRequire(join(at, "x.js"))(name).chromium;
}

#!/usr/bin/env node
// Copies the workflow's plan overview and sample plan into app/plan/, so the game shows the same page and reads the same
// Markdown. The workflow's folder is the source: never edit app/plan/ by hand. `--check` changes nothing and fails when
// the copy is out of date (test/contract.test.mjs does the same).
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const GAME = join(dirname(fileURLToPath(import.meta.url)), "..");
export const SOURCE = join(GAME, "..", "workflow", "packs", "core", "files", ".claude", "tooling", "plan-view");
export const COPY = join(GAME, "app", "plan");
/** The workflow's own server and guide: the game has its own. */
const NOT_COPIED = ["server.mjs", "README.md"];

function list(root) {
  if (!existsSync(root)) return [];
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.name === ".DS_Store" ? [] : e.isDirectory() ? walk(join(dir, e.name)) : [relative(root, join(dir, e.name)).split(sep).join("/")]));
  return walk(root).filter((file) => !NOT_COPIED.includes(file)).sort();
}

/** The files that differ: { write: new or changed in the workflow, remove: gone from it }. */
export function differences() {
  const [source, copy] = [list(SOURCE), list(COPY)];
  const write = source.filter((file) => !copy.includes(file) || !readFileSync(join(SOURCE, file)).equals(readFileSync(join(COPY, file))));
  return { write, remove: copy.filter((file) => !source.includes(file)) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (!existsSync(SOURCE)) {
    console.error(`There's no workflow folder next to the game (${SOURCE}).`);
    process.exit(1);
  }
  const { write, remove } = differences();
  if (process.argv.includes("--check")) {
    for (const file of [...write, ...remove]) console.error(`app/plan/${file} isn't the workflow's version`);
    if (write.length + remove.length) {
      console.error("Run: pnpm sync");
      process.exit(1);
    }
  } else {
    for (const file of write) {
      mkdirSync(dirname(join(COPY, file)), { recursive: true });
      writeFileSync(join(COPY, file), readFileSync(join(SOURCE, file)));
    }
    for (const file of remove) rmSync(join(COPY, file));
    console.log(write.length + remove.length ? `app/plan/: ${write.length} updated, ${remove.length} removed` : "app/plan/ is up to date");
  }
}

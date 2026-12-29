#!/usr/bin/env node
// Starts Loxper Studio for this project, or runs one of its commands. Studio is a package of its own (loxper-studio on npm):
// npx gets it the first time and keeps it. Node 20.12+, built-in modules only.
//
//   node .claude/tooling/studio.mjs            opens the app in docs/design/studio/; it prints its link
//   node .claude/tooling/studio.mjs ask        opens planning's questions in the browser
//   node .claude/tooling/studio.mjs plan       opens the plan: answers, documents, the design, milestones
//   node .claude/tooling/studio.mjs --help     its commands: format, check, pictures, note, notes, wait, say, done, ask, plan,
//                                              and for the build: move, compare, connected
//
// A copy on this computer comes first: the folder in LOXPER_STUDIO, or a `loxper-studio` command you installed or linked.

import { spawn } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { delimiter, isAbsolute, join, resolve } from "node:path";

/** The versions of Studio that write the style guide this project's design-check reads. */
const PACKAGE = "loxper-studio@0.2";
const WINDOWS = process.platform === "win32";

/** Studio's own script on this computer, or null. */
function localStudio() {
  if (process.env.LOXPER_STUDIO) {
    const script = join(resolve(process.env.LOXPER_STUDIO), "bin", "loxper-studio.mjs");
    if (existsSync(script)) return script;
    console.error(`LOXPER_STUDIO: Studio isn't in ${process.env.LOXPER_STUDIO}, so npx gets it.`);
  }
  if (WINDOWS) return null; // commands there are .cmd files, not the script itself
  const folders = (process.env.PATH ?? "").split(delimiter).filter(isAbsolute);
  const command = folders.map((folder) => join(folder, "loxper-studio")).find(existsSync);
  return command ? realpathSync(command) : null;
}

const given = process.argv.slice(2);
const script = localStudio();
// npx is a .cmd file on Windows and starts only through cmd.exe, which wants the quotes written out.
const quoted = (arg) => (/^[\w@+=:,./\\-]+$/.test(arg) ? arg : `"${arg.replace(/"/g, '""')}"`);
const child = script
  ? spawn(process.execPath, [script, ...given], { stdio: "inherit" })
  : spawn(WINDOWS ? "npx.cmd" : "npx", ["--yes", PACKAGE, ...(WINDOWS ? given.map(quoted) : given)], { stdio: "inherit", shell: WINDOWS });

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => child.kill(signal));
child.on("error", (error) => {
  console.error(`Studio didn't start: ${error.message}`);
  process.exit(1);
});
child.on("exit", (code, signal) => {
  // `check` and `compare` also end with 1 when they found something to fix
  if (!script && code && !["check", "compare"].includes(given[0])) console.error(`If npm couldn't get ${PACKAGE}, check the internet connection and try again. Without Studio, planning goes on: ${given[0] === "ask" ? "ask the questions in the chat" : "with the map of screens and three dashboards (design-quality skill, references/studio.md)"}.`);
  process.exit(signal ? 0 : (code ?? 0));
});

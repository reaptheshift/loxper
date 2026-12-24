#!/usr/bin/env node
// Starts the Loxper game for this project, or its blueprint tool. The game is a package of its own (loxper-game on npm):
// npx gets it the first time and keeps it. Node 20+, built-in modules only.
//
//   node .claude/tooling/game.mjs                      the game; it prints its link
//   node .claude/tooling/game.mjs blueprint <command>  the project's big build: guide, check, preview, list, random
//
// A copy on this computer comes first: the folder in LOXPER_GAME, or a `loxper-game` command you installed or linked.

import { spawn } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { delimiter, isAbsolute, join, resolve } from "node:path";

/** The versions of the game that read this project's plan. */
const PACKAGE = "loxper-game@0.1";
const WINDOWS = process.platform === "win32";

/** The game's own script on this computer, or null. */
function localGame() {
  if (process.env.LOXPER_GAME) {
    const script = join(resolve(process.env.LOXPER_GAME), "bin", "loxper-game.mjs");
    if (existsSync(script)) return script;
    console.error(`LOXPER_GAME: there's no game in ${process.env.LOXPER_GAME}, so npx gets it.`);
  }
  if (WINDOWS) return null; // commands there are .cmd files, not the script itself
  const folders = (process.env.PATH ?? "").split(delimiter).filter(isAbsolute);
  const command = folders.map((folder) => join(folder, "loxper-game")).find(existsSync);
  return command ? realpathSync(command) : null;
}

const given = process.argv.slice(2);
const script = localGame();
// npx is a .cmd file on Windows and starts only through cmd.exe, which wants the quotes written out.
const quoted = (arg) => (/^[\w@+=:,./\\-]+$/.test(arg) ? arg : `"${arg.replace(/"/g, '""')}"`);
const child = script
  ? spawn(process.execPath, [script, ...given], { stdio: "inherit" })
  : spawn(WINDOWS ? "npx.cmd" : "npx", ["--yes", PACKAGE, ...(WINDOWS ? given.map(quoted) : given)], { stdio: "inherit", shell: WINDOWS });

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => child.kill(signal));
child.on("error", (error) => {
  console.error(`The game didn't start: ${error.message}`);
  process.exit(1);
});
child.on("exit", (code, signal) => {
  if (!script && code) console.error(`If npm couldn't get ${PACKAGE}, check the internet connection and try again. The plan and the build don't need the game.`);
  process.exit(signal ? 0 : (code ?? 0));
});

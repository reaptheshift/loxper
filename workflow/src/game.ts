import { spawn } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import pc from "picocolors";
import { BRAND, LEGACY, RUN } from "./brand.js";
import { t } from "./i18n.js";
import { findProject, PACKAGE_ROOT, PACKS_DIR } from "./packs.js";
import { intro, printGame } from "./ui.js";
import { compareVersions } from "./version.js";

/** The launcher projects get with the game's pack: it knows how to find the game, here or on npm. */
const LAUNCHER = join(PACKS_DIR, "game/files/.claude/tooling/game.mjs");

/** The game next to the workflow, when this runs from Loxper's own repository. */
const CHECKOUT = join(PACKAGE_ROOT, "..", "game");

/** The project a folder is in: the folder itself, or the nearest one above it that has Loxper. */
export function projectAround(dir: string): string | null {
  for (let at = resolve(dir); ; at = dirname(at)) {
    if (findProject(at)) return at;
    if (dirname(at) === at) return null;
  }
}

/** Starts the game and prints its link. It runs until Ctrl+C. Without a project here, it's the sample one. */
export async function game(opts: { dir: string | undefined; example: boolean; version: string; animate: boolean; latest: Promise<string | null> }): Promise<void> {
  const dir = resolve(opts.dir ?? ".");
  if (!existsSync(dir) || !statSync(dir).isDirectory()) throw new GameError(t(`There's no folder ${opts.dir}.`, `Ne postoji folder ${opts.dir}.`));
  const root = opts.example ? null : projectAround(dir);
  const found = root && findProject(root);
  if (found && found.legacy) {
    throw new GameError(
      t(
        `This project was set up with ${LEGACY.brand} (${BRAND}'s earlier name). Bring it over first, then play: ${RUN} update`,
        `Ovaj projekat je napravljen kao ${LEGACY.brand} (tako se ${BRAND} ranije zvao). Prvo ga prebaci, pa igraj: ${RUN} update`,
      ),
    );
  }

  const link = await startGame(root);

  const sample = t("the sample project", "probni projekat");
  const place = root ? basename(root) : opts.example ? sample : `${sample} ${t("(there's no Loxper project in this folder)", "(u ovom folderu nema Loxper projekta)")}`;
  await intro(opts.version, t("Your project is a game", "Tvoj projekat je igra"), opts.animate, `${t("Playing:", "Igraš:")} ${place}`);
  const newest = await opts.latest;
  printGame(
    link,
    newest && compareVersions(newest, opts.version) > 0
      ? t(`${BRAND} ${newest} is out. To play the newest: ${RUN} game`, `Izašao je ${BRAND} ${newest}. Za najnoviju igru: ${RUN} game`)
      : null,
  );
}

/** Starts the game's own program and waits for its link. This process ends when the game does. */
function startGame(root: string | null): Promise<string> {
  const env = { ...process.env };
  if (!env.LOXPER_GAME && existsSync(join(CHECKOUT, "bin/loxper-game.mjs"))) env.LOXPER_GAME = CHECKOUT;
  const child = spawn(process.execPath, [LAUNCHER, ...(root ? ["--root", root] : ["--example"]), "--json"], { env, stdio: ["ignore", "pipe", "pipe"] });
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => child.kill(signal));

  // npx gets the game the first time, which takes a moment.
  const patience = setTimeout(() => console.log(pc.dim(t("  Getting the game…", "  Preuzimam igru…"))), 2000);
  return new Promise((done, failed) => {
    let printed = "";
    let problems = "";
    let link: string | null = null;
    child.stdout.on("data", (data) => {
      if (link) return;
      printed += data;
      const line = printed.split("\n").find((l) => l.startsWith('{"game"') && l.endsWith("}"));
      if (!line) return;
      clearTimeout(patience);
      link = JSON.parse(line).game as string;
      done(link);
    });
    child.stderr.on("data", (data) => (link ? process.stderr.write(data) : (problems += data)));
    child.on("error", (error) => failed(new GameError(error.message)));
    child.on("close", (code) => {
      clearTimeout(patience);
      if (link) process.exit(code ?? 0);
      // npm explains a package it can't get in ten lines; the launcher's own last line says what to do.
      const said = problems.split("\n").filter((line) => line.trim() && !/^npm (error|err!|warn|notice)/i.test(line));
      failed(new GameError([t("The game didn't start.", "Igra nije krenula."), ...said].join("\n")));
    });
  });
}

/** Something the owner can fix: shown as it is, without a stack. */
export class GameError extends Error {}

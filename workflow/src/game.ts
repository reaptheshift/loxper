import { existsSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { BRAND, LEGACY, RUN } from "./brand.js";
import { t } from "./i18n.js";
import { findProject, PACKS_DIR } from "./packs.js";
import { intro, printGame } from "./ui.js";
import { compareVersions } from "./version.js";

/** The server that ships with this version, so the game is always the newest, also in a project that hasn't been updated. */
const SERVER = join(PACKS_DIR, "core/files/.claude/tooling/plan-view/server.mjs");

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

  const { startServer } = await import(pathToFileURL(SERVER).href);
  const links: { game: string } = await startServer({ root, example: !root });

  const sample = t("the sample project", "probni projekat");
  const place = root ? basename(root) : opts.example ? sample : `${sample} ${t("(there's no Loxper project in this folder)", "(u ovom folderu nema Loxper projekta)")}`;
  await intro(opts.version, t("Your project is a game", "Tvoj projekat je igra"), opts.animate, `${t("Playing:", "Igraš:")} ${place}`);
  const newest = await opts.latest;
  printGame(
    links.game,
    newest && compareVersions(newest, opts.version) > 0
      ? t(`${BRAND} ${newest} is out. To play the newest: ${RUN} game`, `Izašao je ${BRAND} ${newest}. Za najnoviju igru: ${RUN} game`)
      : null,
  );
}

/** Something the owner can fix: shown as it is, without a stack. */
export class GameError extends Error {}

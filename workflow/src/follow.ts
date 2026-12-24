import { t } from "./i18n.js";

/**
 * How the owner follows a build: in the Loxper game (a package of its own, which npx gets when it's first opened), or in
 * the terminal. The plan, the agents and the checks are the same; the game's pack only adds what connects the two.
 */
export type Follow = "game" | "terminal";

/** Nothing extra unless it was chosen: also for --yes, and for projects set up before the question existed. */
export const DEFAULT_FOLLOW: Follow = "terminal";

export const isFollow = (value: unknown): value is Follow => value === "game" || value === "terminal";

export const followOptions = (): { value: Follow; label: string; hint: string }[] => [
  {
    value: "game",
    label: t("In the game", "U igri"),
    hint: t("your project as a pixel city in the browser: the crew at work, and a piece to put in place for every finished task", "tvoj projekat kao pikselizovan grad u browseru: ekipa na poslu, i po jedan deo da ga postaviš za svaki gotov zadatak"),
  },
  {
    value: "terminal",
    label: t("In the terminal", "U terminalu"),
    hint: t("everything in Claude Code; you can open the game any time you like", "sve u Claude Code-u; igru možeš da otvoriš kad god hoćeš"),
  },
];

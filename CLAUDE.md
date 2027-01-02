# Loxper: the workflow, the game and Studio

One repository, three packages. Read this first, then the `CLAUDE.md` of the part you're working on.

| Folder | npm package | What it is |
|---|---|---|
| `workflow/` | `create-loxper` | The CLI and the packs it copies into projects: agents, commands, skills, templates, the Plan overview. TypeScript and Markdown. `workflow/CLAUDE.md` |
| `game/` | `loxper-game` | The game: a local server and the page it serves. Plain JavaScript, no build step, no packages. `game/CLAUDE.md` |
| `studio/` | `loxper-studio` | Loxper Studio: planning's questions as a page, every screen of an app before it's built, one look for all, and the style guide. A local server, React and shadcn/ui. `studio/CLAUDE.md` |
| `.claude/commands/` | – | Commands for working on this repository, not shipped. `/visual-builder`: the builder where people find the look of their app |
| `notes/tasks.md` | – | **Open work for all, and the choices still open.** Tick a box when it's done and checked |

Owner: Mihajlo Andjelkovic (Miksadev). They're called **the Loxper game** and **the Loxper world**, never by the product's old name.

## Decided (the owner, 2026-12-24)

- **The workflow and the game are separate things.** The workflow never needs the game: no game file in `workflow/packs/core/`, and core texts mention it only as "when the `game` skill exists".
- **The person chooses** how to follow a build: `--follow game|terminal`, a question at setup, switched with `update --follow`. `--yes` means terminal. The plan, the agents and the checks are the same either way.
- **Studio is a thing of its own** (the owner, 2026-12-28): the workflow works without it. Since 2026-12-29 every project is offered it for planning's questions; only one with screens uses the rest.
- **It goes public** (the owner, 2026-12-29): a new repository, `reaptheshift/loxper`, and three packages on npm. The old one, `reaptheshift/specpilot`, stays as it is and points here (its push address in this clone is switched off). Push only when the owner asks; **the owner publishes on npm.**
- **Trials with Yeti's screens, photographs without a known origin and rules from somebody else's videos stay on the owner's computer** (`.gitignore`). They were taken out of the history before the first push: never add them with `-f`, and never push the branches from before (`backup/before-publishing`, `workflow/app-design`).

## How they meet

The game and Studio never touch each other, except for one link (point 8). There are only ten points, and tests watch each one. A change to one of them is one commit that changes both sides.

1. **The plan files** (`docs/plan/`, `.evidence/`, the agent files): the workflow writes them, the game reads them (`game/app/plan-state.mjs`). `game/test/contract.test.mjs` takes the workflow's own templates and reads them with the game.
2. **The Plan overview and the sample plan:** the source is `workflow/packs/core/files/.claude/tooling/plan-view/`, the game has a copy in `game/app/plan/`. After a change there: `pnpm sync`. The same test fails when the copy is old.
3. **The game's pack** (`workflow/packs/game/`): what a project gets when the game was chosen: a launcher (`.claude/tooling/game.mjs`) and the skills `game` and `project-build`.
4. **Starting it:** `create-loxper game` and the launcher look for the game in `LOXPER_GAME=<folder>`, then (the CLI, in this repository) in `game/`, then a linked or installed `loxper-game` command, then on npm. The launcher names the version it asks npm for (`PACKAGE`); `workflow/test/game.test.mjs` fails when `game/package.json` has moved past it.
5. **The style guide:** Studio writes `docs/design/style.json`, and the workflow's `design-check.mjs` checks it and writes the rule. The format is in the workflow (`design-quality` → `references/style.md`). `studio/test/confirm.test.mjs` takes the workflow's own files.
6. **Starting Studio:** the workflow's launcher (`.claude/tooling/studio.mjs`, in every project) looks for it in `LOXPER_STUDIO=<folder>`, then a linked or installed `loxper-studio` command, then on npm, in the version it names (`PACKAGE`). Bojan (`designer`) and `design-quality` → `studio.md` use its commands; `wait` gives every request a `desk` (a copy of the app's folder) that `done` brings to the board; `workflow/test/studio.test.mjs` fails when a command or the version isn't Studio's.
7. **Planning's questions:** the agent writes `docs/discovery/questions/<name>.json` (the format: `studio/QUESTIONS.md`), Studio writes the answers to `docs/discovery/<name>.md` in the format of `discovery-questions` → **Saving answers**. How the agent asks: `discovery-questions` → `references/studio.md`. `workflow/test/studio.test.mjs` reads the workflow's first round with Studio.
8. **The board beside the questions:** Studio reads the plan files and `docs/constitution/` too (`studio/server/wall.mjs`). `studio/test/wall.test.mjs` fills in the workflow's own templates and reads them. Its link to the game runs the project's launcher (`.claude/tooling/game.mjs --root <project> --json`) and uses only the address it prints; without the launcher there's no link.
9. **What's needed from the owner, and starting the build:** the workflow writes an item's steps with `→ you see:` and the `prerequisite-verifier` its **Checked** line (`prerequisites` → **The check**); Studio reads both (`studio/server/wall.mjs`) and shows them. **Start the build** runs the workflow's `/autopilot all` or `/autopilot Mxx` with `claude --bg` (`studio/server/build.mjs`). `workflow/test/studio.test.mjs` reads the workflow's own example with Studio and checks that the command is there.
10. **The design in the app:** after the yes, `loxper-studio move` writes into the project's `src/` (`studio/server/move.mjs`), and `compare` checks it against Studio at `/design/…`. The web app template knows the folders it uses: `design` in `eslint-boundaries.mjs`, the matcher in `scaffold/src/proxy.ts`, `src/design/` left out by `design-check.mjs`. `workflow/test/e2e.test.mjs` moves Studio's sample into a new project and runs every check.

## Commands

```sh
pnpm test                 # all three, one after the other
pnpm --filter create-loxper test     # only the workflow
pnpm --filter loxper-game test       # only the game
pnpm test:e2e             # real projects from the workflow (network, about 2 minutes)
pnpm game                 # the game from this folder: the sample project
pnpm studio               # Studio from this folder: its sample app
pnpm sync                 # the overview's copy in the game
pnpm film                 # the film in the READMEs, recorded again (Chrome, ffmpeg and img2webp; half a minute)
```

## Branches, commits, versions

- **One `main`,** always working. Branches are short and say which part: `workflow/…`, `game/…`, `studio/…`, or `both/…` when they meet.
- **Commits** say what changed for people, and touch one part unless the change is where they meet.
- **Each part has its own version and changelog.** Tags: `workflow-v0.6.0`, `game-v0.1.0`, `studio-v0.1.0`. (`v0.1.0` to `v0.5.0` are from before the split.)
- **Releasing:** when a workflow version needs a new game, the game is published first. The owner publishes.

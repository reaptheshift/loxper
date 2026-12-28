# Loxper: the workflow and the game

One repository, two packages. Read this first, then the `CLAUDE.md` of the part you're working on.

| Folder | npm package | What it is |
|---|---|---|
| `workflow/` | `create-loxper` | The CLI and the packs it copies into projects: agents, commands, skills, templates, the Plan overview. TypeScript and Markdown. `workflow/CLAUDE.md` |
| `game/` | `loxper-game` | The game: a local server and the page it serves. Plain JavaScript, no build step, no packages. `game/CLAUDE.md` |
| `.claude/commands/` | – | Commands for working on this repository, not shipped. `/visual-builder`: the builder where people find the look of their app |
| `notes/tasks.md` | – | **Open work for both, and the choices still open.** Tick a box when it's done and checked |

Owner: Mihajlo Andjelkovic (Miksadev). They're called **the Loxper game** and **the Loxper world**, never by the product's old name.

## Decided (the owner, 2026-12-24)

- **The workflow and the game are separate things.** The workflow never needs the game: no game file in `workflow/packs/core/`, and core texts mention it only as "when the `game` skill exists".
- **The person chooses** how to follow a build: `--follow game|terminal`, a question at setup, switched with `update --follow`. `--yes` means terminal. The plan, the agents and the checks are the same either way.
- **Nothing goes to GitHub or npm until the owner says so.** The push address of this clone is switched off on purpose. Don't push, and don't offer to.

## How the two meet

There are only four points, and tests watch each one. A change to one of them is one commit that changes both sides.

1. **The plan files** (`docs/plan/`, `.evidence/`, the agent files): the workflow writes them, the game reads them (`game/app/plan-state.mjs`). `game/test/contract.test.mjs` takes the workflow's own templates and reads them with the game.
2. **The Plan overview and the sample plan:** the source is `workflow/packs/core/files/.claude/tooling/plan-view/`, the game has a copy in `game/app/plan/`. After a change there: `pnpm sync`. The same test fails when the copy is old.
3. **The game's pack** (`workflow/packs/game/`): what a project gets when the game was chosen: a launcher (`.claude/tooling/game.mjs`) and the skills `game` and `project-build`.
4. **Starting it:** `create-loxper game` and the launcher look for the game in `LOXPER_GAME=<folder>`, then (the CLI, in this repository) in `game/`, then a linked or installed `loxper-game` command, then on npm. The launcher names the version it asks npm for (`PACKAGE`); `workflow/test/game.test.mjs` fails when `game/package.json` has moved past it.

## Commands

```sh
pnpm test                 # both parts, one after the other
pnpm --filter create-loxper test     # only the workflow
pnpm --filter loxper-game test       # only the game
pnpm test:e2e             # real projects from the workflow (network, about 2 minutes)
pnpm game                 # the game from this folder: the sample project
pnpm sync                 # the overview's copy in the game
```

## Branches, commits, versions

- **One `main`,** always working. Branches are short and say which part: `workflow/…`, `game/…`, or `both/…` when they meet.
- **Commits** say what changed for people, and touch one part unless the change is where they meet.
- **Each part has its own version and changelog.** Tags: `workflow-v0.6.0`, `game-v0.1.0`. (`v0.1.0` to `v0.5.0` are from before the split.)
- **Releasing:** when a workflow version needs a new game, the game is published first. The owner publishes.

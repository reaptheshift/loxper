# Working on the Loxper game

The npm package `loxper-game`. The root `CLAUDE.md` says how it meets the workflow; this file is about the game itself. Open work: `../notes/tasks.md`.

## Layout

```
bin/loxper-game.mjs     the command: the game, or `blueprint` for its drawing tool
app/                    everything that runs. Plain JavaScript modules, no build step, no packages, no sound files
  server.mjs            the local server and the command's options; only reads
  plan-state.mjs        reads docs/plan/, git and .evidence/ into /state.json
  game-*.mjs            the writing side: the save, uploads, the chat's tools (game-agents), the collection, songs
  world*.js, city-*, build-*, player-art.js, vehicles.js, traffic*, folk-*, townsfolk.js, animal*, sound-*   the page
  blueprint.mjs         checks, previews and makes blueprints (docs/plan/blueprint.json)
  plan/                 a copy of the workflow's Plan overview and sample plan. Never edit it here: `pnpm sync`
  sample-agents/        what the sample project's crew runs on
scripts/                sync-plan, run-tests, make-hero (draws the README's still picture, workflow/assets/loxper.png; the film is ../scripts/make-film.mjs)
assets/campfire.svg     the picture the robots' sprites were taken from
test/                   one file per area; contract.test.mjs holds the game and the workflow together
notes/                  game.md (decisions, contracts), connected-world.md, day-and-night.md, music.md, loxper-world.md
```

## Decisions (the owner's; don't reopen)

- **Everything fits its place.** For anything new (people, items, sounds, animals, lines), first ask how it differs in each of the nine places, then check it in pictures of all nine.
- **One command, one link.** It should feel like starting a game, not a server.
- **The 3D view is gone** and doesn't come back.
- **Playing never changes a project.** Only a message sent as **Work** and asking for a blueprint do.
- **Sveta is "he".** The build shows only in the place it's built in.
- **Songs aren't in the package.** Whether they may be handed out is an open question to Suno.

## Tests

- `pnpm test` here runs everything (about 50 s). One file: `node --test test/<file>`.
- **Never use the owner's own things:** set `LOXPER_BUILDS` to a scratch folder for any server you start (`~/.loxper/builds` is their real collection; `pnpm test` does it). Leave a game that's already running alone, port 4173 first of all, and stop the ones you start.
- Load a module in a test with `load("name.js")`: Windows refuses a plain path in `import()`.
- Anything that lives by the clock is tried over at least three days in a row. `?hour=`, `?day=` and `?pace=` in the address show any moment.

## Release

A line under `## Unreleased` in `CHANGELOG.md` for every change people notice. To release: rename it to the version and date, set `version`, `pnpm test`, commit; the owner publishes with `pnpm publish`, then tag `game-vx.y.z`. A new minor version also changes `PACKAGE` in `../workflow/packs/game/files/.claude/tooling/game.mjs`.

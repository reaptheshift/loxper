# plan-view

The game, and the plan as a page. A local server reads the plan files under `docs/plan/` and git, so it works in any project that uses the Loxper pack.

- **The game**, at `/`: the plan as a pixel city you play in, with the crew at work and one big thing you build piece by piece (see **World** below).
- **The plan overview**, at `/overview`: the whole plan drawn for the owner to review and approve (see **Plan overview** below). The game's menu leads to it.

## Start

```sh
npx create-loxper game
```

It finds the project you're in and prints one link. Open it and play; Ctrl+C stops the game. In a folder without a Loxper project it starts the sample one, and `--example` does that anywhere. Play often? `npm install -g create-loxper` once, then it's `loxper game`.

Agents start the copy in the project, which needs no internet:

```sh
node .claude/tooling/plan-view/server.mjs [--port 4173] [--root <repo root> | --example]
```

- Node 20 or later. No packages, no build step.
- Binds to `127.0.0.1` only. If the port is busy it takes the next free one. It prints the game's link, the overview's address and how to stop it.
- `--root` defaults to the git top level of the current directory.
- `--example` is the small sample plan in `example/` (14 tasks in 5 waves, up to 4 at once), opened straight into the simulated run. It reads nothing from git. Its `/overview` shows the sample's full plan docs.
- Reading the plan never changes anything. The game is saved in `.loxper/world/` (git ignores it); the only things that can change the project are the two you start yourself there: a message sent to a robot as **Work**, and asking for a blueprint (`docs/plan/blueprint.json`).

## Plan overview

`http://127.0.0.1:<port>/overview` draws the plan's Markdown as one page for the owner: what the product is, where it runs, every technology with its icon, the code layout, the environments, the database, the milestones, how the work runs, the prerequisites and the open questions. The Markdown stays the single source: the page only reads it, and redraws within 4 seconds when a file changes, so it follows the planner's edits while the owner reviews. A link leads to the game.

`GET /docs.json` returns `{ files: { "<path>": "<markdown>" | null }, warnings }`, rebuilt on every request, for `docs/plan/PLAN.md`, `docs/plan/PREREQUISITES.md`, `docs/plan/M*/MILESTONE.md`, `docs/discovery/foundation.md` and `docs/constitution/{PRD,Tech,DB}.md`. A missing file, a section that isn't written yet, or a file that is still the untouched template (`**Status:** 🟡 Template`) shows a short "Not written yet" note instead; nothing stops the page.

| Section | Read from |
| --- | --- |
| Header, approval hint | `PLAN.md`: `# Plan: <Project>`, `**Status:** … · **Default mode:** …`, the paragraph after it. An approved plan shows "approved" instead of the steps to approve |
| What we're building | `PRD.md`: `## 1. What we're building and why`, `## 2. Who it's for` (User · What they need · How they use it), `## Business model`, `## 3. Key features` (`### Live` / `### In progress` / `### Planned` tables: Area · What a user can do · Details; `### Core flow`), `## 4. Out of scope`, `## 5. How we measure success` |
| Surfaces and where it runs | `foundation.md`: `## In one paragraph` (with an optional `**Fit check:**` paragraph), `## Surfaces` (Surface · Who uses it · Device · Address), `## Where it runs` (a `mermaid` block and bullets) |
| Technology | `foundation.md` `## What it's made of` (Piece · What it does for you · Why this one · Cost · Status); versions from `Tech.md` `## 1. Tech stack and versions` (Piece · Choice · Version · Status · What for), which is also the fallback when there's no foundation yet |
| Code layout | `foundation.md` `## Code layout`: text and a fenced tree |
| Environments | `foundation.md` `## Environments`: a `mermaid` block and a table (Environment · Where · What it's for · Data · Outside systems) |
| Database | `DB.md`: the first `mermaid` block with `erDiagram`, the tables under `## 1. Tables and columns` (Table · What a row is · Owner / access) and `### Rules…`. Marked draft unless the status line says it's final (🟢, final, complete, live) |
| Milestones | `PLAN.md` `## Milestones` (ID · Milestone · Mode · Status · What it delivers · Depends on), the `Can be built at the same time:` line, `## Coverage` (PRD feature · Milestone); the goal and `## Includes` (or `## Objectives`) of each `MILESTONE.md`. The dependency graph is built from the "Depends on" column |
| How the work runs | Fixed steps (plan → set up → prepare → plan tasks → build → verify → your QA), plus `foundation.md` `## How we make sure it works` (What · Checked by · When) |
| Prerequisites | `PREREQUISITES.md`: `## Start now` bullets, then `## <Mxx> — <Name>` sections with `### P01 — <name>` items, their `- [x] Provided` box and `**Kind:**`, `**Who:**`, `**Needed by:**`, `**Lead time:**`. Without the file, the bullets of `foundation.md` `## What you'll need to provide` |
| Open questions | Every doc's `## Open questions` bullets, with the file they come from |

Diagrams are Mermaid (12.4.1), themed to the page in light and dark (`prefers-color-scheme`); Markdown is rendered with marked (18.4.1) and sanitized with DOMPurify (3.5.1). All three load from jsDelivr, so the browser needs internet access; without it the page shows plain text and each diagram's source.

**Icons.** Brand icons come from [Simple Icons](https://simpleicons.org) 16.40.0 (CC0-1.0) on jsDelivr, matched by name in `tech-icons.js` (`BRANDS`; every slug there was checked to exist in that version). A row that names several technologies ("pnpm, ESLint, Prettier") gets up to three. Simple Icons has no icon for some names (Postmark, Playwright, OpenAI): those, anything unknown, and every icon when the CDN can't be reached get a category icon drawn in `tech-icons.js` (database, hosting, email, payments, sign-in, storage, analytics, language, framework, UI, testing, tooling, AI, or a generic one), picked from keywords in the piece's name and what it's for. Only each icon's path data is used, inlined and filled with the text colour. Brand names and logos belong to their owners; they're shown only to name the technology.

**Files:** `overview.html`, `overview.css`, `overview.js` (fetch, poll, draw), `overview-model.js` (one reader per doc), `overview-parse.js` (Markdown sections, tables, bullets, fenced blocks; no browser APIs, so `node` can run it), `overview-product.js` and `overview-plan.js` (the sections), `overview-dom.js` (element helpers), `overview-diagrams.js` (Mermaid and the milestone graph), `tech-icons.js`.

## World

The first page (`/`, or `/world`) turns the plan into a small pixel city you play in. It needs no internet: no packages, no CDN.

### The game

Every project builds **one big thing** on the pedestal in the middle of its city: a locomotive, a walking house, a canal boat, a clockwork whale. Milestones are its major parts, objectives the parts inside them, tasks the small pieces.

1. A task that's verified and landed (`QA`, or `DONE`) leaves its piece on the bench of its workshop, under a glowing arrow.
2. Press **Space** to lift it over your head, carry it to the build, climb the scaffold and put it in its glowing place. Or drive the tractor past finished workshops, load up to 8 pieces on the trailer, and let the crane unload it in the marked bay.
3. A piece whose task still waits for your tour goes in as **primer**, paler. Your tour (`/qa`, then `DONE`) gives it its full paint and lights. When a task goes back to rework, its piece goes back to its workshop: the build never shows more than the plan can prove.

**What gets built** is in `docs/plan/blueprint.json`, designed by the project's own agents with the `project-build` skill, during `/plan-project` or when you ask Sveta for it at the build site. Without that file the world picks one of its 29 kinds of builds for this project. `node .claude/tooling/plan-view/blueprint.mjs` checks and previews a blueprint (`guide`, `check`, `preview`, `random`, `list`).

**The city** is laid out from the plan and different for every project, in one of nine places (river town, desert bazaar, mountain village, night city, foundry town, port, moon base, the underworld, the other side), each with its own houses and yards, workshops, street furniture, people, animals and vehicles. One district per milestone, one workshop per task, and round them a town and its land: farms, woods, graveyards, pyramids, a night stadium. The Archive (Charter = PRD, Works = Tech, Vault = DB, Cornerstone = foundation) is staked out until written. The Gate, Sveta's stand, the plan table, the notice board (everything waiting for you), the checkpoint (prerequisites), the depot (one crate per piece of technology) and the dock where idle robots wait are all there to walk up to. Without `docs/plan/PLAN.md` it's a clearing with the Gate and Sveta, who names `/plan-project`.

### Where you build

A project stands where its blueprint says (`scene`), or in a place picked by its title. **You choose:** the game asks once, before your first walk in, and you can go on from there.

**It's one world.** The nine places are connected, and each way is travelled in its own way: nobody goes to the moon on a motorbike.

| From | To | By |
| --- | --- | --- |
| River town | Night city | the highway |
| Foundry town | Desert bazaar | the desert road |
| River town | Mountain village | the mountain path |
| River town | The port | boat or ferry |
| The port | Desert bazaar | boat or ferry |
| Night city | Foundry town | the night train |
| Night city | Moon base | the rocket |
| Mountain village | The underworld | the ice cave |
| The underworld | Foundry town | the mine lift |

Two more ways are hidden, and they lead somewhere that isn't on the map until you've found it.

Walk, drive or sail to where a way begins and the game asks whether to go. The trip has its own scenery: the road with its cars and buses, the open sea, the window of the train, the Earth getting smaller below the rocket. You can also press Space at the signpost, pick a place on the map, press **P** anywhere, or choose **Go somewhere else** in the menu: a place further away takes several legs. Your build shows on the picture of the place where it stands, and your other projects live in the places where you build them.

- **Go there** takes you there for a visit, on what you're riding if it can go that way. It's a town of its own: no crew, no workshops and no build, only a free plot, and people who may have heard of yours. Your vehicles, your trailer's load and the pieces lying on the ground wait at home as you left them.
- **Go home** brings you back the same way.
- **Build here** makes it the project's place from now on. The choice is kept in `.loxper/world/place.json`, so it's yours only: git ignores it.

A build with its own drawing stays the same everywhere. One the world picked moves along when it suits the new place, or as soon as one piece of it is in; otherwise the new place gets something that belongs there. The agents who draw a blueprint are told which place you chose.

### What's out there

- **Vehicles of each place** stand about, ready to be ridden: a horse and a pickup in the river town, buggies and camels in the desert, dog sleds, hover cars, a steam car, water scooters, a moon rover, a giant beetle. They stay behind when you leave. Boats lie at the jetties. On the moon you hop, and on the other side you float.
- **Animals**, 74 species, only where they'd really live, each awake at its own hours: cows on the pasture, foxes in the wood, ibex on the rocks, seals by the port, bats in the caverns, and a few nobody has a name for.
- **Three building sites in the night city.** Anyone may help: take a load from the stack and carry it to the marked spot in front of the monument, or load the tractor's trailer with eight. The crane does the rest. The builders go on by themselves, slowly, and what stands is kept for the next time.

### Day and night

- **A day takes 24 minutes:** a second at the keyboard is a minute in the world. The clock runs only while you play, is saved with your game, and is the same everywhere. It starts on day 1 at 8:00.
- **The dial at the bottom left** shows the day, the time and the sky of the hours to come, and says how long until it's dark or light.
- **Every place has a sun of its own:** short days in the mountains, a siesta in the desert, a bright and smoggy day over the night city, the sun behind the Earth on the moon. Underground a bell rings and the lamps go down.
- **Everybody has a day of their own:** people sleep at home, go to work, to the market, home again. At night only a few are out, and other animals, vehicles and sights come instead. Knock on a door after dark and somebody in a nightcap answers.

### Learning it

On your first visit Sveta shows you round: walking, talking, a workshop, your first piece, the blueprint, the vehicles, what needs you, writing to the crew, your collection. Each step ends when you've done it, so there's nothing to read twice, and what you've already done isn't asked. When no task is finished yet, there's something to practise with, and it changes nothing in your project. **H** hides him and brings him back; the button is in the menu too.

### Your collection

**C** shows everything you've built, across all your projects: a finished build as a picture of the place it was made in, one that's still being built as its blueprint, as far as it is. **Enter** opens one: the dates, the milestones, who built it and on which models. There, **P** saves the picture as a PNG (without the project's name on it) and **X** takes the build out, after a question.

Projects come in by themselves, and stay when the project is deleted. They're kept once per computer in `~/.loxper/builds/` (another folder: `LOXPER_BUILDS=<folder>`), one `.json` for each project and a `.png` for each finished build, and nothing is sent anywhere. A project moved, renamed, cloned or copied is still one build. The Demo and the example add nothing.

### Screen, keys and sound

The game opens with its title. **Space** starts it, in full screen and with sound (browsers allow both only after a key press); **F** and **N** on the title turn them off, and the game remembers it. The world fills a window of any shape: a wider one shows more city.

| Key | Does |
| --- | --- |
| Arrows, WASD (Shift runs) | walk, climb, drive |
| Space | the main thing here: pick up, put in place, load, unload, ride, talk |
| E, Enter | talk to a robot or a townsperson, read a building, look at a task |
| T | write to the nearest robot (to Sveta when nobody is near) |
| R · V | get on or off · call your motorbike (twice: the tractor) |
| X | put the piece down |
| B · M or 1 · 2 · 3 | the blueprint · the map · one district's tasks · back to walking |
| Z | on the map: nearer or further |
| P | where to? Visit a place, go home, or build there |
| C · H | your collection · how to play |
| F · N | full screen · sound |
| G | follow the work |
| Tab · Esc | the menu · close what's open, then leave full screen |

The browser owns Esc: Chrome and Edge let the game use it, others leave full screen at once. Then the window you had open is closed, and the next key goes back in.

**Sounds** are made in code: footsteps in time with your feet (nine for each kind of ground), an engine of its own for every vehicle, with gears, throttle and slowing down, pieces, a voice for each robot, a slightly different one for every townsperson, animals, and the air of each place and each way between them. The menu has a volume for each of effects, robots, city and music.

**Songs** aren't included. Put your own in `~/.loxper/music/`, once for all projects, named for when they play: `title-1.mp3`, `finale-1.mp3`, `<environment>-calm-1.mp3` and `<environment>-work-1.mp3` (more with `-2`, `-3`; also `.m4a`, `.ogg`, `.opus`). Calm plays while nobody works, work while the crew builds, the finale once when the whole build is in place. Another folder: `LOXPER_MUSIC=<folder>`. Songs with other names are left alone.

### Talking to the crew

The crew are the five robots of the README picture: Sveta (orchestrator), Rade (implementer), Toma (verifier), Vida (QA agent), Spasa (reworker). A task in flight has its robot at its workshop; several of one kind carry numbers (Rade 1, Rade 2, in task-ID order). Over their heads they say only what the repo says.

**T** (or "Write to …" in a conversation) opens a window where you type to one of them, in his own voice, about the thing you're standing at. Drop, paste or pick images and documents (8 a message, 20 MB each). Two ways to send:

- **Talk**, the default: the robot reads the project and answers. It can't change anything.
- **Work**: the robot may edit the project, under the rules of your own tool. Nothing is committed for you.

The answers come from the coding tools on this computer, signed in as you: Claude Code, Codex, Cursor's agent (untested so far). Each robot can run on a different one: pick the tool and the model in the window or in the menu under **Who runs on what**. A small mark and the model's name show next to every robot. Without a tool, the window hands you the prompt to paste instead. This choice is for the conversations; `/autopilot` keeps running its builds the way it always did, and the view shows other models at work when `.evidence/agents.json` names them.

### The townspeople

Up to 380 people live in the night city, 110 to 190 in the other places, fewer in a small one, and they belong to the place: thick coats and fur hats in the snow, long robes in the desert, spacesuits on the moon, where every step floats. Their work shows in what they wear and carry, and they talk about what goes on there. They walk the pavements, stop to talk when they meet, jump aside when you ride at them and cheer when a piece goes in. Come close and press **Space** or **E** to talk. Everything they say is written in the game and filled in with what's true in your project; nothing is sent anywhere.

**Free talk** (in the menu, off until you turn it on) lets you type your own words to them, in your language. A small model on this computer answers, through [Ollama](https://ollama.com), when it's running there and has one (0.5 to 8.5 GB, for example `gemma3`). The game never downloads a model, never uses Ollama's cloud models and only asks this computer. To choose the model: `LOXPER_FOLK_MODEL=<name>`. It takes about as much memory as its size while you talk and for five minutes after. Small models make mistakes: ask Sveta when it matters.

### You

On the first visit a card asks who's walking in. Add a photo and one of your tools draws your character from it (the card says which company sees the picture before you send it), or take only the photo's colours, which sends nothing, or pick everything by hand.

You dress for the place you're in, a coat in the snow, a spacesuit on the moon, and your face and hair stay yours. The menu has a switch for it.

### Live and Demo

Live polls every 3 seconds, and your game is saved. Demo plays the simulated run over the real plan, with a badge, its own game that's never saved, and stand-in tasks for milestones that have none; `--example` opens in Demo. What waits for you always comes from the real repo, also in Demo. `prefers-reduced-motion` turns off walking animations, beams and particles.

### Where things are

| In the project | What |
| --- | --- |
| `docs/plan/blueprint.json` | what's being built; part of the plan, committed |
| `.loxper/world/` | your game, character, uploads, conversations and who runs on what. The folder ignores itself in git; delete it to start over |

**Your key.** The game's link ends in `#k=…`. That key lets your browser, and nobody else on the computer, save the game and write to the robots; the browser remembers it, so later the address without it will do. Opened without it, the city still shows the plan, but nothing is saved and nobody answers. It stays the same for a project (`.loxper/world/key`; delete that file for a new one).

The rest of the writing side is just as closed: other websites can't read or send anything, uploads are never served as pages, a robot in **Talk** can only read (no hooks, no outside servers, not your `.env` files when it runs on Claude Code), and your words reach the tools as input, never as part of a command.

**Files.** Page: `world.html`, `world.css`, `world-ui.css`, `world.js` (loop, input, camera, menu), `world-screen.js` (how much a window shows, full screen, the title), `world-hud.js`, `world-yard.js`, `world-chat.js`, `world-card.js`, `world-collection.js` (your collection), `world-howto.js` (Sveta's round), `world-places.js` (where to? and the window it opens in), `world-walk.js` (steps, hops, floating), `world-ways.js` (the ways out: who asks, who comes along), `world-guest.js` (your other projects, in their places), `world-day.js` (the clock, and the sun of every place), `world-light.js` (paints the dark over the picture, and the lamps into it), `world-dial.js` (the day and night dial), `journey.js` and `journey-light.js` (the trip between two places, at any hour), `traffic.js`, `traffic-net.js` and `traffic-day.js` (who else drives in the streets, and when), `animals.js` and `animal-night.js` (who lives where, and when they're awake), `monument.js` (the building sites), `sound-recipes.js` (short sounds as data, which song when), `sound-synth.js` (footsteps and engines, computed), `sound-voice.js` (a voice for everybody), `sound-calls.js` (animals), `sound-hours.js` (the air by day and by night, bells and sirens), `sound-worker.js` (computes off the page's own thread) and `world-sound.js` (plays them). Rules: `key.js`, `game-state.js` (what fits where, the save), `world-play.js` (your moves), `world-map.js` (the nine places and the ways between them), `world-model.js` and `city-plan.js` (the plan → the town), with `city-board.js`, `city-streets.js`, `city-homes.js` (yards and houses) and `city-cut.js`, `land-plan.js` and `land-scenes.js` (the land round it), `world-sim.js` (the Demo), `world-voice.js` (every line the robots say), `townsfolk.js` (how the townspeople live), `folk-day.js` and `folk-home.js` (their hours, their homes and doors), `folk-names.js`, `folk-wear.js` (what they wear and carry in each place), `folk-voice.js` and `folk-lines.js` (what they say), `world-folk.js` (both on the page). Art: `city-kit.js` (sizes and colours), `pixel-kit.js`, `city-ground.js` with the `ground-*.js` files, `city-map.js` with `map-signs.js` and `map-land.js` (the map), `city-houses.js`, `city-props.js`, `tree-art.js`, `yard-art.js`, `sight-art.js`, `sight-kit.js` and `beyond-art.js` (what stands on the land), `city-lights.js` (what shines, and the light it throws), `night-dress.js` and `night-art.js` (what's only there at night), `city-things.js` with `things-kit.js`, `cave-things.js`, `rift-things.js` and `passage-art.js` (stations, piers, portals), `animal-art.js`, `monument-art.js`, `journey-art.js`, `atlas-art.js`, `atlas-light.js` (the map after dark), `ride-art.js`, `player-art.js`, `vehicles.js` (yours), `traffic-art.js`, `traffic-models.js` and `traffic-night.js` (everyone else's), `vehicle-solids.js` (draws both from small solid models), `world-art.js`, `world-sprites.js`, `model-badges.js`. The build: `build-blueprint.js`, `build-library.js`, `build-scenes.js` (the places behind a finished one), `blueprint.mjs`. Server: `game-server.mjs`, `game-agents.mjs`, `game-music.mjs`, `game-folk.mjs` (free talk), `game-builds.mjs` (the collection's files). Everything but the page's own files runs in Node.

**For screenshots:** `?mode=live|demo`, `?ff=<seconds>` (fast-forward the Demo), `?at=<robot, building, site, road or task ID>`, `?talk=<…>`, `?chat=<robot>`, `?view=1|2|3|4|5` (5 is the collection), `?howto=<step>|off` (Sveta's round), `?biome=meadow|sand|snow|neon|rust|harbor|orbit|cave|rift` (a visit there, without the build), `?home=<the same>` (the place it's built in), `?build=<kind>`, `?placed=<n>|all`, `?hold=1`, `?load=<n>`, `?ride=bike|hauler`, `?hour=<0–24>` (it stays that late), `?day=<n>` (with it: some animals come only every few nights) and `?pace=<n>` (or the day goes by that many times faster from there), `?folk=<how many>` (0 for none; `?talk=folk` speaks to one), `?title` (with any of these the title is skipped, unless you ask for it), `?notitle`, `?nocard=1`, `?nosound=1`. Those that move pieces or vehicles work in the Demo only.

## What it reads

`GET /state.json` is rebuilt on every request from:

| Source | Used for |
| --- | --- |
| `docs/plan/PLAN.md` | plan title and status |
| `docs/plan/M*/MILESTONE.md` | milestone title (`# ` line), status and mode (`**Status:** … · **Mode:** …`) |
| `docs/plan/Mxx_*/Oyy_*/OBJECTIVE.md` | objectives (full mode); light mode keeps tasks in the milestone folder |
| `T<3 digits>_<slug>.<STATUS>.md` | tasks: title (first `# ` line), status (file suffix), `**Depends on:**`, whether item 10 `Touches` mentions a migration (`schemaChange`), the task's `kind` (below), and whether it has a `## QA findings` section (`qaFindings`) |
| `.evidence/*/<milestone>/qa/` | the QA agent's work on a milestone, per milestone as `qa` (see **The QA agent** below) |
| `git worktree list --porcelain` | tasks in flight: a worktree on `task/<ID>` is that task's copy; its status is the suffix of its task file inside the copy |
| `.evidence/agents.json` | agents in the shared checkout, written by `/autopilot`: `{ "agents": [{ "task": "T004", "role": "implementer" }] }`, roles `implementer`, `verifier`, `reworker`; optional `provider` (`claude`, `codex`…) and `model`, shown over the robot. Ignored after 3 hours without a change; a task's own copy wins |

`Depends on` entries are separated by commas or ` | ` and can be a task (`T023`), an objective (`M01/O05`: every task in it), a milestone (`M01`), or `—`. Text in brackets after an entry (`T021 (the order's closed state)`) is a note for people. Objective and milestone references resolve to their tasks. A task that waits for another milestone says so when you look at it. Anything it can't read is skipped and reported in `warnings` (shown under "Parser warnings" in the game's menu); it does not stop the server.

Each task also gets a `kind`: `schema` when it changes the schema, `ui` when its header says `**UI task:** yes`, `research` when its title starts with "Research", otherwise `piece`.

Per milestone it computes what waits for what, the **waves** (longest-path layering: wave 1 has no dependency inside the milestone; a yard's workshops stand in this order), the widest wave, and the longest chain. A yard's sign tells you the last two.

## The QA agent

The QA agent (`qa-tester`) works on a whole milestone, not on a task copy: once every task of a milestone is built, the milestone check runs the milestone verifier and then the QA agent, which walks the milestone's QA flows like real users and tries to break them.

**Live signal.** It works in `.evidence/<run ID>/<milestone>/qa/`: the folder fills with its scripts and evidence while it walks, and `QA.md` is the last thing it writes. Per milestone, `/state.json` has `qa`: the newest such folder decides it, `{ state: "working", runId }` while there's no `QA.md`, `{ state: "done", runId, findings }` once there is (`findings` counts the finding IDs, `Q01`…, on lines of `QA.md` that say "fix in the run"), or `null`. A folder without `QA.md` that hasn't changed for 3 hours (`QA_STALE_MS`) is a stopped run and isn't shown. The tasks it sent back carry `qaFindings: true` (their file has `## QA findings`).

## Limits

- In the shared checkout, workers come from `.evidence/agents.json`, which `/autopilot` keeps up to date. A run by hand (`/implement`) doesn't write it, so its tasks only get their status colour.
- Plans are expected to be small (tens of tasks per milestone).

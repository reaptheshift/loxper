# plan-view

A local server with three pages about your plan. It reads the plan files under `docs/plan/` and git, so it works in any project that uses the Loxper pack.

- **The world**, at `/world`: the plan as a pixel city you play in, with the crew at work and one big thing you build piece by piece (see **World** below). It's the first address the server prints, and its menu leads to the other two.
- **The plan overview**, at `/overview`: the whole plan drawn for the owner to review and approve (see **Plan overview** below).
- **The task graph in 3D**, at `/`: a milestone's tasks, drawn the way `/autopilot` builds them: which can run together (waves), what waits for what, and which agent is working on which task right now.

## Start

```sh
node .claude/tooling/plan-view/server.mjs [--port 4173] [--root <repo root> | --example]
```

- Node 20 or later. No packages, no build step. The page loads three.js 0.160.0 from jsDelivr through an import map, so the browser needs internet access.
- Binds to `127.0.0.1` only. If the port is busy it takes the next free one and prints the URL.
- `--root` defaults to the git top level of the current directory.
- `--example` shows the small example plan in `example/` (14 tasks in 5 waves, up to 4 at once) and opens straight into the simulated run. Use it to see how a parallel run looks without a project of your own. It reads nothing from git. Its `/overview` shows the example's full plan docs.
- Reading the plan never changes anything. The world keeps your game in `.loxper/world/` (git ignores it); the only things that can change the project are the two you start yourself there: a message sent to a robot as **Work**, and asking for a blueprint (`docs/plan/blueprint.json`).
- Stop it with Ctrl+C, or `kill <pid>` (it prints its PID).

## Plan overview

`http://127.0.0.1:<port>/overview` draws the plan's Markdown as one page for the owner: what the product is, where it runs, every technology with its icon, the code layout, the environments, the database, the milestones, how the work runs, the prerequisites and the open questions. The Markdown stays the single source: the page only reads it, and redraws within 4 seconds when a file changes, so it follows the planner's edits while the owner reviews. A link joins it to the 3D page.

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

`http://127.0.0.1:<port>/world` turns the plan into a small pixel city you play in. Same server and data as the other pages (`/state.json`, `/docs.json`), and the page itself needs no internet: no packages, no CDN.

### The game

Every project builds **one big thing** on the pedestal in the middle of its city: a locomotive, a walking house, a canal boat, a clockwork whale. Milestones are its major parts, objectives the parts inside them, tasks the small pieces.

1. A task that's verified and landed (`QA`, or `DONE`) leaves its piece on the bench of its workshop, under a glowing arrow.
2. Press **Space** to lift it over your head, carry it to the build, climb the scaffold and put it in its glowing place. Or drive the tractor past finished workshops, load up to 8 pieces on the trailer, and let the crane unload it in the marked bay.
3. A piece whose task still waits for your tour goes in as **primer**, paler. Your tour (`/qa`, then `DONE`) gives it its full paint and lights. When a task goes back to rework, its piece goes back to its workshop: the build never shows more than the plan can prove.

**What gets built** is in `docs/plan/blueprint.json`, designed by the project's own agents with the `project-build` skill, during `/plan-project` or when you ask Sveta for it at the build site. Without that file the world picks one of its 29 kinds of builds for this project. `node .claude/tooling/plan-view/blueprint.mjs` checks and previews a blueprint (`guide`, `check`, `preview`, `random`, `list`).

**The city** is laid out from the plan and different for every project, in one of seven environments (meadow, desert town, winter village, neon city, rust works, harbor, moon base), each with its own houses, workshops, street furniture and vehicles. One district per milestone, one workshop per task. The Archive (Charter = PRD, Works = Tech, Vault = DB, Cornerstone = foundation) is staked out until written. The Gate, Sveta's stand, the plan table, the notice board (everything waiting for you), the checkpoint (prerequisites), the depot (one crate per piece of technology) and the dock where idle robots wait are all there to walk up to. Without `docs/plan/PLAN.md` it's a clearing with the Gate and Sveta, who names `/plan-project`.

### Screen, keys and sound

The game opens with its title. **Space** starts it, in full screen and with sound (browsers allow both only after a key press); **F** and **N** on the title turn them off, and the game remembers it. The world fills a window of any shape: a wider one shows more city.

| Key | Does |
| --- | --- |
| Arrows, WASD (Shift runs) | walk, climb, drive |
| Space | the main thing here: pick up, put in place, load, unload, ride, talk |
| E, Enter | talk to a robot, read a building, look at a task |
| T | write to the nearest robot (to Sveta when nobody is near) |
| R · V | get on or off · call your motorbike (twice: the tractor) |
| X | put the piece down |
| B · M or 1 · 2 · 3 | the blueprint · the map · one district's tasks · back to walking |
| F · N | full screen · sound |
| G | follow the work |
| Tab · Esc | the menu · close what's open, then leave full screen |

The browser owns Esc: Chrome and Edge let the game use it, others leave full screen at once. Then the window you had open is closed, and the next key goes back in.

**Sounds** are made in code: steps by surface, engines that follow the speed, pieces, a voice for each robot, and the air of each environment. The menu has a volume for each of effects, robots, city and music.

**Songs** aren't included. Put your own in `~/.loxper/music/`, once for all projects, named for when they play: `title-1.mp3`, `finale-1.mp3`, `<environment>-calm-1.mp3` and `<environment>-work-1.mp3` (more with `-2`, `-3`; also `.m4a`, `.ogg`, `.opus`). Calm plays while nobody works, work while the crew builds, the finale once when the whole build is in place. Another folder: `LOXPER_MUSIC=<folder>`. Songs with other names are left alone.

### Talking to the crew

The crew are the five robots of the README picture: Sveta (orchestrator), Rade (implementer), Toma (verifier), Vida (QA agent), Spasa (reworker). A task in flight has its robot at its workshop; several of one kind carry numbers (Rade 1, Rade 2, in task-ID order). Over their heads they say only what the repo says.

**T** (or "Write to …" in a conversation) opens a window where you type to one of them, in his own voice, about the thing you're standing at. Drop, paste or pick images and documents (8 a message, 20 MB each). Two ways to send:

- **Talk**, the default: the robot reads the project and answers. It can't change anything.
- **Work**: the robot may edit the project, under the rules of your own tool. Nothing is committed for you.

The answers come from the coding tools on this computer, signed in as you: Claude Code, Codex, Cursor's agent (untested so far). Each robot can run on a different one: pick the tool and the model in the window or in the menu under **Who runs on what**. A small mark and the model's name show next to every robot. Without a tool, the window hands you the prompt to paste instead. This choice is for the conversations; `/autopilot` keeps running its builds the way it always did, and the view shows other models at work when `.evidence/agents.json` names them.

### You

On the first visit a card asks who's walking in. Add a photo and one of your tools draws your character from it (the card says which company sees the picture before you send it), or take only the photo's colours, which sends nothing, or pick everything by hand.

### Live and Demo

Live polls every 3 seconds, and your game is saved. Demo plays the simulated run over the real plan, with a badge, its own game that's never saved, and stand-in tasks for milestones that have none; `--example` opens in Demo. What waits for you always comes from the real repo, also in Demo. `prefers-reduced-motion` turns off walking animations, beams and particles.

### Where things are

| In the project | What |
| --- | --- |
| `docs/plan/blueprint.json` | what's being built; part of the plan, committed |
| `.loxper/world/` | your game, character, uploads, conversations and who runs on what. The folder ignores itself in git; delete it to start over |

**Your key.** The addresses the server prints end in `#k=…`. That key lets your browser, and nobody else on the computer, save the game and write to the robots; the browser remembers it, so later the address without it will do. Opened without it, the city still shows the plan, but nothing is saved and nobody answers. It stays the same for a project (`.loxper/world/key`; delete that file for a new one).

The rest of the writing side is just as closed: other websites can't read or send anything, uploads are never served as pages, a robot in **Talk** can only read (no hooks, no outside servers, not your `.env` files when it runs on Claude Code), and your words reach the tools as input, never as part of a command.

**Files.** Page: `world.html`, `world.css`, `world-ui.css`, `world.js` (loop, input, camera, menu), `world-screen.js` (how much a window shows, full screen, the title), `world-hud.js`, `world-yard.js`, `world-chat.js`, `world-card.js`, `sound-recipes.js` (every sound as data, which song when) and `world-sound.js` (plays them). Rules: `key.js`, `game-state.js` (what fits where, the save), `world-play.js` (your moves), `world-model.js` and `city-plan.js` (the plan → the city), `world-sim.js` (the Demo), `world-voice.js` (every line the robots say). Art: `city-kit.js` (sizes and colours), `city-ground.js`, `city-things.js`, `player-art.js`, `vehicles.js`, `world-art.js`, `world-sprites.js`, `model-badges.js`. The build: `build-blueprint.js`, `build-library.js`, `blueprint.mjs`. Server: `game-server.mjs`, `game-agents.mjs`, `game-music.mjs`. Everything but the page's own files runs in Node.

**For screenshots:** `?mode=live|demo`, `?ff=<seconds>` (fast-forward the Demo), `?at=<robot, building, site or task ID>`, `?talk=<…>`, `?chat=<robot>`, `?view=1|2|3|4`, `?biome=meadow|sand|snow|neon|rust|harbor|orbit`, `?build=<kind>`, `?placed=<n>|all`, `?hold=1`, `?load=<n>`, `?ride=bike|hauler`, `?title` (with any of these the title is skipped, unless you ask for it), `?notitle`, `?nocard=1`, `?nosound=1`. Those that move pieces or vehicles work in the Demo only.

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
| `git rev-parse`, `git log -15` | current branch and last commits |
| `assets/*.glb` | figure models (see below) |

`Depends on` entries are separated by commas or ` | ` and can be a task (`T023`), an objective (`M01/O05`: every task in it), a milestone (`M01`), or `—`. Text in brackets after an entry (`T021 (the order's closed state)`) becomes the edge label. Objective and milestone references resolve to their tasks. References to other milestones are listed in the task details but not drawn. Anything it can't read is skipped and reported in `warnings` (shown under "Parser warnings" in the panel); it does not stop the server.

Each task also gets a `kind`, which picks the family of its shape: `schema` when it changes the schema, `ui` when its header says `**UI task:** yes`, `research` when its title starts with "Research", otherwise `piece`.

Per milestone it computes the edges, the **waves** (longest-path layering: wave 1 has no dependency inside the milestone), the widest wave, and the longest chain. An edge that is implied by a longer path (for example `T022 → T023` when T023 depends on all of `M01/O05`) is marked `redundant`: it is hidden until one of its ends is selected, so the graph shows the build order without clutter.

## What the page shows

- Waves run left to right, one lane per objective. Each task is a shape (below); a node's colour is its status.
- Status colours: to do slate, being built amber, in review teal, rework coral, QA violet, done green, blocked red.
- Figures: the orchestrator on its platform; an **implementer** at a task in a copy with status `TODO`, a **verifier** at `REVIEW`, a **reworker** at `REWORK`; a small marker beside a task that is `QA` or `DONE` in its copy (verified, waiting to land). A dashed beam runs from the orchestrator to each worker. A worker stands in the corridor to the left of its task, facing it, below the task's label.
- Panel: milestone picker, counts per status, widest wave, longest chain, what is in flight (task, role, branch), task details (shape, depends on with what is used, used by), last commits, parser warnings, legend.
- Labels change with zoom: titles when there is room, IDs when zoomed out, tiny IDs for the whole milestone. The first view frames the work: a window of waves from the work in flight (or the first wave to do) and, when the lanes are deep, only the lanes down to that work; **Fit** (or `F`) shows the whole milestone. `Esc` clears the selection. Clicking a node selects it and highlights what it depends on (light) and what uses it (blue).

**Follow.** A camera that follows the work, on by default in Demo (and so in `--example`), off in Live. The **Follow** button next to Fit turns it on and off; any orbit, pan or zoom by hand, **Fit**, `F`, or picking a task turns it off. In Demo a move by hand only interrupts it: following comes back 8 seconds after the last drag or zoom (`FOLLOW.resumeAfter`), while **Fit**, `F`, picking a task and the button itself keep it off. The rule: it stays with one worker while that worker's moment lasts (its summon, jump and run; a builder's first blows; a verifier's whole scan and verdict; a reworker's repair), then picks the worker with the newest event (a summon, an arrival at a task, a verdict), passing over workers it showed in the last few seconds. A run opens on the platform at once, with no glide in from the overview. It frames workers close (a worker is about 110 px or more tall at 1440×900), from the front right and lower than the overview: workers face their task from its left, so this shows their front, and workers stacked in one lane stand apart on screen instead of one behind the other. It glides between shots on a damped spring with a speed cap, looks ahead of a leap towards the landing spot so the fall stays in frame, and holds still during work. With nothing to follow it shows the whole milestone, from the overview's angle. With `prefers-reduced-motion` it does not glide: the camera is placed on each new shot. The constants are `FOLLOW` in `app.js`: `direction` (the angle of followed shots), `smoothTime` (0.9 s), `maxSpeed` (11 units/s), `platformDistance` (13), `travelDistance` (14), `workDistance` (12.5), `workHold` (6.5 s on a builder), `reworkHold` (5.5 s), `scanMax` (12 s), `revisitAfter` (18 s); and the scores `STATE_WEIGHT` and `WORK_WEIGHT` that rank candidates.

**Labels yield.** A task's label never covers the piece or the worker of another task that is being worked on: in a lane that stacks tasks, such a label drops its title and keeps its ID, and fades if the ID would still cover them. The selected task's label always stays.

**Live** polls `/state.json` every 3 seconds. A node that changes status pulses. Workers for tasks already in flight when the page opens stand at their tasks; a worker for a task that goes in flight later goes through the whole life cycle.

**Demo** plays a simulated run over the real graph, with a "DEMO: simulated run" badge and a dashed frame around the view. It is never mixed with repo state; switching back to Live shows the real state at once. The simulation follows the pack's rules: a task starts when its dependencies are done, up to the "Agents at once" limit (1 to 10); only one schema-changing task runs at a time; about one task in five fails its first check and goes through one rework round; a verified task lands and ends at `QA` in full mode (autopilot treats a QA dependency as met) or `DONE` in light mode. A step's clock starts when its worker reaches the task: building takes 6 to 9 seconds, a check about 4, a rework about 4 (at 1×; the speed control scales the whole film). It restarts when every task has finished.

### Worker life cycle

`summoned` → `stepping out` → `crouching` → `jumping` → `landing` → `running` → `working` → (`verdict`) → `leaving` → `dissolving`.

- **summoned**: the orchestrator casts; a column of light with motes rises at a spot beside it on the platform and the worker fades and scales in inside it, lit from within. The platform's rim, glow and light pulse. One worker appears at a time (the next starts 0.75 s later).
- **stepping out**, **crouching**, **jumping**, **landing**: a few steps to the platform's edge, a short wind-up, then a leap: it rises above the platform and falls to the ground well clear of it, on the path of a thrown body, with a squash on landing. While it gets up it takes its tools. The constants are in `LIFE` in `app.js` (`crouch`, `jump`, `jumpRise`, `land`) and `PLATFORM.landingReach`.
- **running**: along the corridor between waves to its spot beside the task, in a lane that passes behind the workers already standing at their tasks.
- **working**: the implementer hammers (every blow throws sparks and knocks one or more fragments of rock off the task as chips); the verifier holds up its light, a plane sweeps over the task with a ruler whose ticks light as it passes, and a band glows where the plane cuts the piece; the reworker (smaller) kneels at the flaw and works on it with its hands, with coral sparks.
- **verdict** (verifier only): when its task passes it nods and a check mark drops onto the task; when it fails it shakes its head, a cross shows for a moment, the flaw appears, and the verifier waits beside the task while a reworker is summoned. When the task is back in review the waiting verifier walks back and checks again.
- **leaving**, **dissolving**: a few steps away, then it dissolves upward in a thin column of its role's light.

A status change swaps the role: the builder leaves and a verifier is summoned, and so on. `prefers-reduced-motion` turns off summoning, running, jumping, particles, chips, sweeps, pulses, the moving beam dashes and camera glides: workers stand at their tasks, states switch, and the shapes show their status directly.

### Task shapes

Every task is a finished piece hidden in rough rock. The same task ID always gives the same shape (a small PRNG seeded with the ID picks the piece and its proportions).

| Kind | Pieces |
| --- | --- |
| `schema` | stacked discs on a core (a database) |
| `ui` | a framed screen on a stand, or a propped tablet, with content blocks on the glass |
| `research` | a lens in a ring on a stem, or a prism |
| `piece` | gem, gear (sometimes with a second gear), arch, stepped or plain pyramid, knot, crystal cluster, twisted tower |

The rock is 16 seeded faceted fragments around the piece. By status: **to do** is rough rock in slate; **being built** is amber and loses its rock as it is built (Demo: from the simulation's progress; Live: it approaches about 90% while a builder works and the rest comes off when the status moves on); **in review** is the bare piece, matte, teal; **rework** shows a glowing seam in coral that fades as the reworker repairs it; **QA** and **done** are the polished piece (a restrained reflection) in violet and green with the check mark above it; **blocked** stays red with a brace across it. A ring on the floor shows how far the current step is.

## The QA agent

The QA agent (`qa-tester`) works on a whole milestone, not on a task copy: once every task of a milestone is built, the milestone check runs the milestone verifier and then the QA agent, which walks the milestone's QA flows like real users and tries to break them.

**Live signal.** It works in `.evidence/<run ID>/<milestone>/qa/`: the folder fills with its scripts and evidence while it walks, and `QA.md` is the last thing it writes. Per milestone, `/state.json` has `qa`: the newest such folder decides it, `{ state: "working", runId }` while there's no `QA.md`, `{ state: "done", runId, findings }` once there is (`findings` counts the finding IDs, `Q01`…, on lines of `QA.md` that say "fix in the run"), or `null`. A folder without `QA.md` that hasn't changed for 3 hours (`QA_STALE_MS`) is a stopped run and isn't shown. The tasks it sent back carry `qaFindings: true` (their file has `## QA findings`).

**In the scene.** While a milestone's QA run works, one QA agent is summoned like the others and walks the milestone's tasks in build order (wave by wave), standing to the front right of each: it plays `work` (inspecting through the magnifier, at least one pass of its own clip), with a violet scan on the task and a glint in the lens at the closest point of each look (`HIT_TIMING.qa.clipHitAt`). At a task that got QA findings it plays `alert`, puts a coral marker over the task, then `reject` (the finger wag) as the task goes back to rework. It walks lap after lap until `QA.md` is written, then plays `approve` once and leaves; its markers go with it. The "In flight" list shows it on a row of its own, with the milestone and its evidence folder. The constants are `QA_SPOT` and `QA_LOOK` in `app.js`.

**Its antenna.** The lime ball on top of its head glows while it works: a steady soft pulse while it inspects, a fast blink when it finds something (and at a failed verdict), off while it walks or runs. The glow (an additive sprite and a small point light) is placed every frame at the ball's centre in the `Head` bone's space, measured once from the model (its highest point in the rest pose), so it stays on the ball through every clip; the primitive robot gets it on its antenna tip. The constants are `ANTENNA` in `figures.js`.

**What it tries.** While it inspects a task it throws the inputs it tries at it: small cards from its clipboard hand, one every 0.85 s (at most 4 per task and 6 in the air), each with an edge case on it (`""`, `" "`, `200 chars`, `ćžš`, `🙂`, `<script>`, `'; --`, `-1`, `0`, `2×click`, `back ←`, `offline`, `📱 375px`). A card that is handled bounces off with a small lime spark; at a task with a QA finding the last card sticks, turns coral and sparks before the alert. The labels illustrate the kind of testing it does; live, the card that sticks says only `✕ finding`, because the page knows that there is a finding, not what it was. The constants are `THROWS` and `TRY_INPUTS` in `app.js`; reduced motion shows no cards.

**Demo: the milestone check.** The simulated run follows AGENTS.md § 3, **Who verifies what**: only tasks marked `**Verify:** yes` (read from the task header; a plan without the line counts as yes in full mode, no in light mode) get a verifier when they're built; every other task is committed and shows as **in review** until the milestone check. When every task is built, the check starts: one verifier walks the milestone once (a short look at every task, `CHECK_LOOK`), the committed tasks pass to QA, and then the QA agent walks it. At one task (picked between a third and two thirds of the way along) it finds something, the task goes back to rework, the reworker fixes it and the verifier rechecks it, and the QA agent approves; the run starts again 6 seconds later. The example marks T001, T002, T003 and T011 Verify: yes (the schema tasks, sign-in, and the shell others build on). "Agents at once" starts at 10, like a new project's limit.

## Talk

Short lines over the figures show what the agents say to each other ("Show talk" in the panel, on by default). A line lasts 2.5 seconds; a newer line from the same figure replaces it, at most 6 are on screen, and a line that would cover a newer one is lifted above it (or hidden when there's no room). With reduced motion they appear and disappear without fading.

| Who | When | What |
|-----|------|------|
| Orchestrator | it summons a worker; a task lands | `T004, you're up` · `Verifier, check T004` · `Reworker, fix T004` · `QA, walk M01` · `Landing T004` |
| Implementer | it starts; it leaves | `Building: <task title>` · `Checks pass ✓` (or `Blocked: needs you`) |
| Verifier | it starts; its verdict | `Checking T004` (demo: `Checking AC1–AC5`) · `Pass ✓` · `T004 fails ✕` (demo: `AC3 fails ✕`) |
| Reworker | it starts; it leaves | `Fixing T004` (demo: `Fixing AC3`) · `Fixed, recheck please` |
| Milestone verifier (demo) | each task; the end | `Checking T004` · `Milestone checks out ✓` |
| QA agent | live: the first task; demo: a card it throws; a finding; the end | `Walking M01` · `Trying 200 chars…` · `Found one in T004` (demo: `Found one: <title>`) · `All good ✓` (live: `Done: 2 to fix in the run`) |

Live lines use only what the plan and the repo say (task IDs and titles, status changes, the QA run and its finding count); criteria numbers and the inputs tried appear only in the demo, which is labelled simulated. The constants are `TALK` in `app.js`.

## Figure models

`assets/` holds one model per role: `orchestrator.glb`, `implementer.glb`, `verifier.glb`, `reworker.glb` and `qa.glb`. The server lists them in `state.assets`; the page loads them with `GLTFLoader` and scales each to its role's height, measured from the posed (idle) vertices, because a skinned model's plain bounding box can be far off. A role without a file falls back to the built-in primitive robot, so the page also works with an empty `assets/`.

**Animation clips.** When a model has a skeleton, the page plays its clips with an `AnimationMixer` and short crossfades (each figure is cloned with `SkeletonUtils.clone`). Clip names are matched without regard to case or separators (`Armature|Run` reads as `run`), with a few aliases:

| Action | Clip names |
| --- | --- |
| idle | `idle` |
| run | `run`, `running` (walking uses `walk` or, without it, `run` slowed down) |
| jump | `jump` (a jump on the spot or a "jump down" clip: the page plays its lead-in as the crouch, takeoff to landing over its own arc, then the recovery while landing) |
| work | `work`, `hammer`, `punch`, `attack`, `scan`, `fix` |
| summon (orchestrator) | `summon`, `cast` |
| approve (verifier, QA agent) | `approve`, `thumbsup`, `yes`, `nod` |
| alert (QA agent: found something) | `alert`, `alarm`, `surprised`, `found`, `shocked` |
| refuse (a failed check; the QA agent's "no") | `reject`, `refuse`, `no`, `wag`, `fingerwag`, `shake`, `headshake` |

The page drives the figures' positions itself, so the horizontal part of each clip's `Hips` track is pinned to the rest pose, and the jump clip's own height is taken out: the rise of a jump on the spot, or the drop of a "jump down" clip from its ledge. The crouch, takeoff and landing times are read from that track. A squash and stretch on the whole body (crouch, push-off, landing) is added on top of the clip. The verifier's and the QA agent's `work` clips look around; their average gaze (measured from the head bones) is turned back onto the task.

**Procedural stand-ins** play for any action a model has no clip for, for static models and for the primitive robot: a hopping run with lean and squash, a wind-up with the arms swung back, a jump with raised arms, a rhythmic forward strike (builder), quick crouched taps with a twist (reworker), the scanner held up with a sway (verifier), the magnifier held to the visor with a slow sweep and a lean (QA agent), a start with the magnifier raised (alert), raised arms (summon), a nod or a head shake, and a slow bob for idle.

**Hit timing.** Sparks, chips and the shake fire when the work cycle passes a fixed fraction, so effects stay in step with the motion. The constants are `HIT_TIMING` in `figures.js`: `clipHitAt` while the model's own `work` clip plays (implementer 0.84: the motion-captured hammer swing of 1.79 s lands there; QA agent 0.79: the lowest, closest point of its 5.83 s crouch-and-look), `hitAt` and `cycleSeconds` for the procedural strike, `clipSpeed` to play a work clip faster or slower, and `clipBeats` for a clip that holds several cycles (the reworker's 6.9 s of kneeling work counts as eight taps). Retune `clipHitAt` and `clipBeats` after replacing a model.

**`qa.glb`, the QA agent.** Made 2026-12-11 from the owner's character image (Meshy v7 through Higgsfield, rigged on the same 24-bone skeleton as the others), with the magnifying glass and the clipboard skinned to its hands. A stocky low-poly robot in violet (`#8E4FC4`) and cream with dark plum joints, a lime antenna ball, a cyan visor and a check-mark plate on the chest. Its clips come from Meshy's motion-capture library: `idle`, `run`, `jump`, `work` (crouches and looks around closely), `approve` (thumbs up), `alert`, `reject` (a finger wag). The other figures' clips were replaced the same way (implementer: a heavy hammer swing; verifier: walks slowly and looks around, agrees; orchestrator: a charged spell cast, hands highest at 0.72, `SUMMON_PEAK`). The reworker is unchanged.

The models are made separately: a character image, turned into a textured mesh, rigged on a humanoid skeleton with these clips, about 12,000 triangles and one 1024 px texture each. Keep the file names; reload the page after changing one.

## Limits

- In the shared checkout, workers come from `.evidence/agents.json`, which `/autopilot` keeps up to date. A run by hand (`/implement`) doesn't write it, so its tasks only get their status colour.
- Plans are expected to be small (tens of tasks per milestone). The rock fragments are instanced per task, chips share one instanced mesh and all sparks and motes one capped point cloud (900); removed figures, rigs and their skeletons are disposed.
- The first view in Live frames the work but can still be wide when a lane stacks tasks; Follow or zoom in to watch a worker.
- The follow camera switches to a newly summoned worker only when the current worker's moment ends, so a summon far from the current shot can be reached late.
- A long chain makes a wide graph. That is the real shape of the plan, not a layout bug.

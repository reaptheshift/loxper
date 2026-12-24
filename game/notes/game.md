# Notes: the game (design and contracts)

Working note (2026-12-22). Not shipped. The owner described the game on 2026-12-22; this is that idea turned into rules, decisions and the interfaces the parts are built against. Branch `game` (its own worktree, `../loxper-game`). Since 2026-12-23 the places are one connected world, much larger: `notes/connected-world.md` has its rules, contracts and files, and wins where the two differ.

**Since 2026-12-24** the game is on `main`, in `game/`, as the package `loxper-game`. The branches and folders this note names (`game`, `connected-world`, `../loxper-game`, `../loxper-world`) are history. Open work: `../../notes/tasks.md`.

## The idea, in the owner's words

- Every project builds one big thing (an engine, a vehicle, a house…) on a pedestal in its world. Milestones are its major parts, objectives the parts inside them, tasks the small pieces.
- When a task is **really finished**, you pick its piece up with Space, carry it above your head and put it where it belongs. At the end the whole thing stands there, and it's a different, random thing for every project.
- What gets built is decided by the project's own agents: you get a blueprint and see exactly what you're building.
- You talk to the agents inside the game: type, attach images and documents. Each has its own personality.
- Agents won't always be Claude (Codex, other models): show which model each one runs on, with a small mark and the model's name.
- You upload a photo and the agent draws your 2D character from it.
- Vehicles: a motorbike to get around, a tractor with a trailer (*prikolica*) to haul many pieces at once.
- The world is too symmetrical. It must look like a city, and everything you can interact with must look different in each environment.

## Decisions (made while building; the owner can change any of them)

| Question | Decision |
|---|---|
| The world, or a second thing? | The world grows into the game. One page, the first one (`/`). |
| Stack | Same as before: plain files served by plan-view, no packages, no build step, no CDN. |
| When is a piece ready? | When its task is verified and landed (status QA or DONE, nobody working on it). A piece whose task is only QA is placed in **primer** (paler); your tour (DONE) gives it its full paint and turns its lights on. |
| A placed piece's task goes back to rework? | The piece comes off the build and returns to its workshop. The build never claims more than the plan. |
| Does the game change the project? | Playing never does. Writing to an agent can, only when you switch that message to **Work**; **Talk** is read-only. |
| Where is the game saved? | `.loxper/world/` in the project, ignored by git (the folder ignores itself). The blueprint is part of the plan: `docs/plan/blueprint.json`, committed. |
| Who may write to the server? | Whoever has the address it printed: it ends in `#k=<key>`, and the browser remembers it. Another account or a container on the computer reaches the port, but not the key. |
| Demo | The simulated run is playable too, with its own save that is never written to disk. |

## Controls

| Key | Does |
|---|---|
| Arrows, WASD (Shift runs) | walk, drive |
| Space | the main thing here: pick up, put in place, load, unload, ride, talk |
| E, Enter | talk, read |
| T | write to the nearest robot (to Sveta when nobody is near) |
| R | ride / get off · V | call your bike |
| X | put the piece down |
| B | the blueprint · M or 1 map · 2 yard · 3 walk |
| F | full screen · N sound · G follow the work · Tab the menu · Esc closes what's open, then leaves full screen |

## Files and who owns them

All in `app/` (since 2026-12-24; before that in the workflow's `plan-view`). Browser modules, pure where it says pure (no DOM, no network, deterministic, run in Node for tests).

| File | Job |
|---|---|
| `city-kit.js` | shared sizes, places, palettes (**done; read it first**) |
| `build-blueprint.js` | pure: the blueprint format, checking, drawing, cutting it into pieces |
| `build-library.js` | pure: random builds, one generator per kind |
| `blueprint.mjs` | command line: `check`, `preview`, `random`, `list` |
| `city-plan.js` | pure: the city's layout |
| `world-model.js` | pure: state + docs → world (uses `city-plan.js`) |
| `city-ground.js` | pure painting: ground, roads, water, props, houses, the map view |
| `city-things.js` | pure painting: the things you interact with, workshops, the site, in every environment |
| `player-art.js` | pure: the character format, its painting, its portrait |
| `vehicles.js` | pure: vehicles, their look per environment, their movement |
| `game-state.js` | pure: the rules (who holds what, what fits where, what's saved) |
| `model-badges.js` | which model an agent runs on: name, colour, mark (pixels and SVG) |
| `world-screen.js` | pure: `fitView` (a window → the view, whole pixels), `paintTitle`; browser: `createFullScreen` |
| `sound-recipes.js` | pure: the short sounds as data, everyone's voices, each environment's air, which song comes next |
| `sound-synth.js` | pure: footsteps and engines computed sample by sample, and what an engine does while you drive (revs, gears, throttle) |
| `world-sound.js` | the browser's audio: plays the recipes, the computed sounds, the air and the songs through four volumes |
| `townsfolk.js`, `folk-wear.js`, `folk-voice.js` | pure: how the townspeople live (ways, meetings, jumping aside), what they wear and carry in each environment, and who they are and what they say |
| `world-folk.js` | the townspeople on the page: drawn, heard, spoken to |
| `game-folk.mjs` | the server's side of free talk: a small model in Ollama on this computer, never another one |
| `game-builds.mjs` | the server's side of the collection: one record per project in `~/.loxper/builds`, and the PNG |
| `world-collection.js`, `build-scenes.js` | the collection's screen, its pictures, and the nine places behind a finished build |
| `world-places.js` | the window with the nine places and their words (the trip between them is `journey.js`) |
| `traffic.js`, `traffic-art.js`, `vehicle-solids.js` | pure: who drives on the road out, what they look like in each place, and the drawing of every vehicle from small solids |
| `world-howto.js` | Sveta's round: the steps, what to practise with, the card |
| `game-music.mjs` | the server's side of the songs folder (`~/.loxper/music` or `LOXPER_MUSIC`): lists and sends, never writes |
| `world-chat.js`, `world-card.js` | DOM: the chat, the character card, the crew's models |
| `game-server.mjs`, `game-agents.mjs` | the server's writing side: session, save, uploads, chat, character, blueprint |
| `world.js`, `world.html`, `world.css`, `world-art.js`, `server.mjs` | the page: loop, input, camera, HUD, dialogue; existing server |

Drawing: every painter draws on a Surface (`{ w, h, px(x,y,color), rect(x,y,w,h,color) }`, `gridSurface(w,h)` in memory, `canvasSurface(ctx)` in the browser; colours `#rrggbb` or `#rrggbbaa`). Helpers in `world-art.js`: `box hline vline dither mask sprite text textWidth outlinedText mix shade withAlpha noise hashString createRandom offsetSurface`, `OUTLINE` (`#16121f`, the one outline colour). Pixels are 1:1; the page scales them up by a whole number. `VIEW` (`world-art.js`) is the size of the view now, about 480×270 of the game's pixels in the window's own shape: read it every time, never keep it. The look to match: the crew's sprites in `world-sprites.js` (dark one-pixel outline, 3-tone shading, light from the top left).

A **drawable** is `{ key, x, y, w, h, sortY, layer, paint(s) }`: `paint` draws at (0,0) of a w×h picture, `key` names the picture so the page keeps it as an image (same key, same picture, always; put everything the picture depends on into it), `key: null` means "paint straight onto the frame at world coordinates". `sortY` is where its feet stand. Layers: 0 flat on the ground · 0.5 the build · 0.55 the scaffold and ground lines · 0.6 workshops' benches · 1 everything that stands (sorted by feet) · 2 above everything.

## Contracts

### build-blueprint.js

```
Blueprint = {
  version: 1, name, what, why?, scene? (a BIOME_NAMES entry), kind?,
  size: [w, h],                       // 96–224 × 72–144 px; the build stands on the bottom edge, facing the viewer (side view)
  palette?: { name: "#rrggbb" },      // shapes may use a palette name or a colour
  parts: [{ id, name, milestone? ("M01"), shapes: [Shape] }]   // in assembly order: later parts cover earlier ones
}
Shape = { type: "rect"|"ellipse"|"poly"|"line"|"ring"|"arc"|"pixels", …, color, shade?: "flat"|"lit"|"round"|"metal"|"glass", outline?: true|false,
          light?: true (glows when the piece is finished), cut?: true (removes from this part), repeat?: { dx, dy, count }, mirror?: cx }
validateBlueprint(value) → { ok, errors: [string], blueprint }     // plain messages an agent can act on: "parts[3].shapes[0]: …"
rasterize(blueprint) → { w, h, layers: [{ partIndex, id, name, cells: Uint32Array(w*h) (RGBA as gridSurface; 0 empty), lights: Uint8Array(w*h) }] }
cutPieces(blueprint, plan) → {
  w, h, pieces: Map<taskId, Piece>, zones: [{ milestoneId, title, parts: [names], bounds, taskIds, objectives: [{ key, title, bounds, taskIds }] }] }
  plan = [{ id, title, objectives: [{ key, title, taskIds }], taskIds }]  (planOf(state) makes it)
  Piece = { taskId, milestoneId, objectiveKey, part (name), x, y, w, h (its box in the build), cx, cy, layerIndex, picture: { w, h, data: Uint32Array } , outline picture for carrying }
paintBuild(s, cut, { status(taskId) → "missing"|"primer"|"done", highlight: taskId|null, t, scale? })   // the ghost (blueprint lines) under what isn't there
paintPiece(s, piece, x, y, { scale? , primer?, max? })     // the loose piece with an outline; max: shrink to fit
paintBlueprintSheet(s, blueprint, cut, { x, y, w, h, status, cursor (milestone index), t })  // the plan on blue paper: outline drawing, one colour per milestone, callouts with part names, placed/total
```
Rules: every task gets a piece with pixels (even 300 tasks); pieces of a task hang together where the shape allows; a milestone's zone doesn't change when another milestone gets its tasks; milestones without tasks own a zone too (shown as ghost, no pieces yet); same input, same output.

### build-library.js

`BUILD_KINDS` (id → { label, scenes: [biomes it suits] }), `randomBlueprint(seed, { kind?, scene? }) → Blueprint` (valid, richly drawn, very different from seed to seed: kind, proportions, colours, extras).

### city-plan.js / world-model.js

`buildWorld(state, docsModel, { seed, biome, blueprint, visit }) → world`, same function as today plus:

```
world = { seed, biome, empty, tilesW, tilesH, w, h, spawn, solid: Uint8Array, signature, stand, dock, things, yards,
  surface: Uint8Array(tilesW*tilesH)  (SURFACE codes),
  streets: [{ name, points: [[x,y]…], width }],   // for signs and tests
  props: [{ kind, x, y, w, h, variant, seed, flip }], buildings: [{ id, kind, x, y, w, h, floors, variant, seed }],
  site: { x, y, ...SITE places in world px } | null,
  parking: { bike: {x,y,dir}, hauler: {x,y,dir} },
  wayout: { ring, out, stop, ask, arrive }, plot (on a visit), planned, visit }
yard (a district, one per milestone) = { milestoneId, title, status, stage, mode, rect, sign, staked, waves,
  lanes: [{ id, key, title, x, y, w, h, taskIds }], lots: [{ taskId, x, y, wave, lane, laneKey, row, seed }] }
```
things: `{ id, kind, x, y, w, h, state, title, ref, extra, solids }`. Everything reachable on foot from `spawn`, every workshop and the bay reachable by the hauler.

### city-ground.js

`paintCityChunk(s, world, cx, cy)` (paints chunk (cx,cy), CHUNK px square, at 0,0: ground, roads, sidewalks, water, plazas, yard floors, street markings, flat decoration) · `propDrawable(prop, world, t)`, `buildingDrawable(building, world, t, { faded })` → drawable · `paintCityMap(s, world, info)` (view 1, the whole `VIEW`).

### city-things.js

`thingDrawable(thing, world, { state, t, extra })` · `lotDrawables(lot, world, look, t)` · `siteDrawables(world, look, t)` → drawables. `paintThingIcon(s, thing, biome, x, y)` for the dialogue box (32×32).
`look` of a lot: `{ status, kind, schemaChange, inFlight, progress, landing, finding, crossAt, highlight, piece: Piece|null, at: "none"|"bench"|"away"|"placed" }`. `look` of the site: `{ crane: { t: 0–1, carrying: Piece|null, tx, ty }|null, complete, name, placed, total }`.

### player-art.js

```
Character = { version: 1, skin, eyes, hair: { style, color }, beard: { style, color }, glasses: { style, color }, hat: { style, color }, top: { style, color, accent }, bottom: { style, color }, shoes, build, extras: [..] }
CHARACTER_OPTIONS (every allowed style per slot, for the card and for the agent's prompt) · normalizeCharacter(any) → Character · randomCharacter(seed)
paintCharacter(s, character, { dir: "down"|"up"|"left"|"right", pose: "stand"|"walk"|"carry"|"carrywalk"|"climb"|"ride"|"cheer", step: 0–3 }, x, y)   // PERSON box, feet at the bottom centre
paintCharacterPortrait(s, character, x, y, size 24|32)
```

### vehicles.js

```
createVehicle(kind "bike"|"hauler", { x, y, dir }) → Vehicle { kind, x, y, vx, vy, heading (0–7, 0 = east, clockwise), wheel, trailer?: { x, y, heading } }
stepVehicle(vehicle, { dx, dy, boost }, dt, blocked(x, y, radius)) → vehicle   · vehicleSkin(biome, kind) → { name, … }
vehicleDrawables(vehicle, { biome, t, rider: Character|null, load: [Piece], piece: Piece|null }) → drawables
seat(vehicle), hitch(vehicle), trailerCentre(vehicle)
```

### game-state.js

`newSave()`, `readSave(any)`, `reconcile(save, state) → events`, and the moves `pickUp dropDown place load unload craneUnload` that return `{ ok, why?, events }`. Positions of pieces: `placed` (on the build), `hand`, `trailer: []`, `ground: { taskId: {x,y} }`, otherwise at the workshop once ready.

### game-server.mjs, game-agents.mjs

Every `/api/` request: Host is 127.0.0.1 or localhost with our port, Origin (when sent) is ours, and the header `x-loxper-token` holds the session's token (except `GET /api/session`, which gives it). 403 otherwise.

| Request | Does |
|---|---|
| `GET /api/session` | `{ token, project, example, providers: [{ id, label, installed, version, models: [{ id, label }], images, note }], crew: { mira: { provider, model, source }, … }, character, save }` |
| `PUT /api/save` | the game's save (JSON, 1 MB at most) |
| `PUT /api/character` | the character (JSON) |
| `PUT /api/crew` | `{ mira: { provider, model }, … }`: who runs on what, for the chat |
| `POST /api/uploads?name=…` | the file as the body, 20 MB at most → `{ id, name, type, size }` |
| `GET /api/uploads/<id>` | the file, as what it is (images inline, the rest as a download, never as a page) |
| `POST /api/chat` | `{ who, text, attachments: [id], mode: "talk"|"work", about: { taskId?, milestoneId?, thing? } }` → NDJSON lines: `{type:"start",provider,model}` `{type:"text",delta}` `{type:"tool",label}` `{type:"done",text}` `{type:"error",message,hint}` |
| `POST /api/chat/stop` | `{ who }` |
| `GET /api/chat/<who>` · `DELETE /api/chat/<who>` | the conversation so far · start a new one |
| `POST /api/character/draw` | `{ upload }` → NDJSON as chat, last line `{type:"character",character}` |
| `POST /api/blueprint/draw` | `{ wish? }` → NDJSON, last line `{type:"blueprint",blueprint}`; writes `docs/plan/blueprint.json` |
| `GET /blueprint.json` | `{ blueprint|null, errors }` from `docs/plan/blueprint.json` |

`/state.json` gains `crew: { bram: { provider, model }, … }` (from the agent files' `model:` and the saved crew), and an entry in flight may carry `provider`, `model` (from `.evidence/agents.json`).

### model-badges.js

`modelOf({ provider, model }) → { id, maker, label ("Opus 5.6"), short ("OPUS 5.6", ≤ 12 characters), color, glyph (9 rows of 9), svg }`. Known makers: Claude, OpenAI (Codex), Gemini, Cursor, Grok, Mistral, DeepSeek, Llama, Qwen, local; anything else gets a chip.
`paintBadge(s, model, x, y)` (9×9) · `badgeElement(model)` (DOM).

## Where it stands (2026-12-22)

Built, reviewed twice (a security review of the server, a bug hunt in the page; every finding that loses work or opens a door is fixed, with tests) and played through. `pnpm test` 224 pass, `pnpm test:e2e` 21 pass. Tried with the real Claude Code and Codex on the owner's Mac: talking, a character from a (made-up) portrait, a blueprint.

**Not tried:** Cursor's agent, Codex in Work, Windows, Safari, Firefox, a real `/plan-project` run that designs the build.

**Known limits**

- `/autopilot` still runs its builds in Claude Code only. Which model a robot runs on can be chosen for conversations; other models at work are shown when `.evidence/agents.json` names them.
- A new task cuts its own milestone's part of the build again, also the pieces already placed (they stay placed, their shapes change). Other milestones don't move.
- Codex in Talk can't change anything, but its sandbox can probably read files outside the project, `.env` files included (not checked). Claude Code in Talk can't read `.env` files.
- A server killed with `kill -9` leaves a robot at work until it finishes.
- Work can run next to an `/autopilot` run and touch the same files: nothing stops the owner.
- The overview still loads marked, DOMPurify and mermaid from jsDelivr; it can't reach `/api/*`.

## Screen and sound (2026-12-23)

Tasks 3 and 4 of `notes/tasks.md`. The songs and their prompts: `notes/music.md`.

- **Measured, not heard:** every sound was rendered and checked for loudness, clipping and clean starts and ends; the live mix too. A song mastered at -14 dB plays around -33 dB, engines about 5 dB over it, the air 2 to 9 dB under it (measured with the real songs). How it sounds is for the owner's ears.
- **Loudness lives in two places:** `g` in a recipe (one sound against another) and `BUS` in `world-sound.js` (effects, voices, air and music against each other).
- **Full screen** was tested in Chromium's headless shell, also the case where the browser takes Esc for itself. Not tried in Safari, Firefox or on Windows.
- Chrome's new headless mode refuses full screen ("not granted"); the older headless shell allows it.

## Footsteps, engines, townspeople (2026-12-23)

- **A step belongs to the picture:** `walkOn()` in `player-art.js` moves the legs and says which foot came down (pictures 1 and 3; on the scaffold 0 and 2). The sound follows that and nothing else. `PACE` is how many px one picture lasts.
- **Footsteps:** 7 grounds × 3 gaits (walk, run, something in the hands) × 9. Heel, sole and push-off are separate touches; each board, plate and stone has its own pitch. Computed when first needed (about 1 ms each), never one of the last four.
- **Engines:** 14, one for each vehicle, from how it fires (a V-twin's 315/405°, a tractor's three cylinders, a single's thump). Each has recordings at four speeds, pulling and let go, mixed by revs and throttle. `stepEngine()` reads the throttle from what the vehicle does. Measured: idle around the music's loudness, pulling 8 to 15 dB above idle.
- **Driving changed with it:** pulling away takes about a second (it was half), and letting go coasts (`coast` in `DRIVE`); the other way still brakes hard.
- **How many people:** the town costs 0.004 ms a frame for 50 people; drawing 279 instead of none adds 0.4 ms of the 16 a frame has. The limit is how full the streets look: one for every 18 street tiles, at most 130 (`FOLK`).
- **Every environment has its own people** (the owner, 2026-12-23): clothes and things in the hand (`WARDROBE`, `TRADE` and `HELD` in `folk-wear.js`), pace, floating and breath (`MANNERS` in `townsfolk.js`), jobs, talk, calls and what life is like there (`JOBS`, `LOCAL`, `LOCAL_CALLS`, `LIFE` in `folk-voice.js`). A new environment needs an entry in each; the tests fail without one. A place decides the clothes, never faces, skin or names.
- **New clothes** go into `CHARACTER_OPTIONS`, so the owner can wear them too, but never into `EVERYDAY` in `player-art.js`: a character that comes from a name would turn into another person.
- **The small model, tried** on an M3 Pro with `gemma3` (4B, 3.3 GB): the first answer takes 1.5 to 4 s (it loads), later ones 0.6 to 1.2 s; it stays in character and says when it doesn't know. `mistral` (4.4 GB) takes about 1.2 s, `qwen3.5` (6.6 GB) about 1.9 s. Its Serbian has mistakes.
- **Not for people talking to each other:** the model took 3 s for four lines, repeated the examples it was given and got a number wrong. The written lines are quicker, funnier and always true.
- **Nobody has listened yet** except through measurements and spectrograms: how it sounds is for the owner's ears.

## Collection and how to play (2026-12-23)

- **Which record is a project's** (`matchProject`): its id in `.loxper/world/build.json`, else the same first commit and name, else the same folder and name. A copied folder that got another name is a new project; while both copies exist, a renamed original is taken for a new one too.
- **The page only says which build it draws.** What's placed and planned is read on the server from `save.json` and the plan, so a page can't put a finished build in. It's sent after the save it's based on, once per change.
- **Finished means every milestone has tasks and every piece is in.** 14 of 14 with two milestones still unplanned stays on paper, and the screen says why. A finished build whose plan grows keeps its picture and its date; the picture changes when the bigger one is complete.
- **A record holds the whole blueprint,** so a picture can be drawn again, bigger or in a new style, and task 6 can compare builds by kind (`kind` is in the list). Two versions of Loxper share the folder: a record that can't be read is left alone.
- **The saved picture has no project name on it:** it may be a client's.
- **How to play ends steps by doing.** A new step is one entry in `STEPS`; with `If` for what the city must have. It never touches the save: the practice thing lives in `world-howto.js` only. A new environment needs its own thing in `PRACTICE` (a test fails without one), a scene in `build-scenes.js`, and clothes in `folk-wear.js`.
- **How far the owner is** is kept by the browser (`loxper.world.howto`), for every project on the same port.
- **Sveta's stand is Sveta:** walking up to its front used to open the stand, not him.

## Places (the owner, 2026-12-23)

- **The owner chooses where the project is built:** `.loxper/world/place.json` = `{ place, build }`. It wins over the blueprint's `scene`; without it nothing changes (`ownPlace` in `world-model.js`). `build` is only there when pieces were in at the move: the kind that moved along.
- **Every place is another city,** so positions of one mean nothing in another. On a visit the save forgets them (`setAside`) and everything sent to the server has the ones from home (`toKeep`, `bringBack`); what's in the hands and on the trailer comes along and goes back. Closing the page on a visit brings you home at the next start.
- **A visit is never recorded in the collection.** `?biome=` is a visit too, and going anywhere takes it out of the address.
- **What stands at home after a move:** `kindFor` keeps the project's own kind when the new place suits it. The same seed and kind give the same build to the last pixel in every place, its name included.
- **The ride** (2.4 s, Space skips it) covers the moment the new city is made (about 0.3 s with 130 people). With reduced motion it's a still picture, 1.1 s.
- **A new environment** also needs a line in `ABOUT` in `world-places.js` (a test fails without one), and cars in `traffic-art.js`.

## The road between places (the owner, 2026-12-23)

- **In the owner's words:** a road on every map that leads to a different place; drive there and it asks where to go, with a waypoint you can click; cars, buses and motorbikes on the way ("really, really important"). The ride feels "perfectly good": its length stays.
- **The build is shown only where it's built** (the owner). A visit (`buildWorld(…, { visit: true })`) has no site, crew, workshops or archive: a free plot with a sign, and the townspeople, who have only heard of the build (`away` in `folk-voice.js`). `planned` in the world says whether a plan exists at all.
- **Another build in another place** is an idea for later, not a decision: `notes/tasks.md`, task 16.
- **`layWayOut`** in `city-plan.js` lays the roundabout and the road right after the entrance square, so nothing ever stands in its way. `world.wayout` = `{ ring, out, stop, ask, arrive }`: `ask` is where the game asks, `arrive` where one comes in, always outside `ask`. Tested in every environment with the tractor's real body, all the way round.
- **`traffic.js`** is pure: `createTraffic(world, { still })` → `{ all, lane, step(dt, others) → events, hits(x, y, radius, from), drawables(t, near) }`. They drive on the right and keep their distance. Whoever stands in the way hears the horn, and they drive round when the other lane is free. The bus stops at its stop. They're solid for the owner, who can always back out.
- **Each place has its own kinds** (`TRAFFIC_KINDS` in `traffic-art.js`), horns (`hornOf`) and passing sounds (`passing` in `sound-recipes.js`).
- **`vehicle-solids.js`** draws every vehicle from boxes, wheels and cylinders at 16 angles; a picture is made once per angle and kept.
- **It asks once** per arrival at the road's end: leave the zone and come back to be asked again. Closing the window leaves you where you are.

## Joining `main`

Done 2026-12-23: `main` is merged into `game`, `/plan-project` designs the build after setup (step 7), and the README, CHANGELOG, `CLAUDE.md` and the in-project guide describe the game. What's left before `game` goes into `main` is in `notes/tasks.md`, tasks 3 to 8.

- `src/` speaks English and Serbian (`t(en, sr)` in `src/i18n.ts`, checked by a test). This branch doesn't touch `src/`.
- A project's language is `language` in `.loxper/manifest.json` (`en`, `sr`, or missing in older projects). The CLI's Serbian words: milestone = etapa, task = zadatak.
- If 0.6.0 is published from `main` first, move the changelog's game lines to the next version when joining.

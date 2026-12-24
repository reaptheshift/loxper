# Notes: one connected world (design and contracts)

Working note (2026-12-23). Not shipped. The owner asked for this on 2026-12-23; this turns it into rules, decisions and the interfaces the parts are built against. In `game` since the evening of 2026-12-23; day and night goes on in the branch `connected-world` (worktree `../loxper-world`): `notes/day-and-night.md`. Read `notes/game.md` first: everything there still holds unless this note says otherwise.

**Since 2026-12-24** the game is on `main`, in `game/`, as the package `loxper-game`. The branches and folders this note names (`game`, `connected-world`, `../loxper-game`, `../loxper-world`) are history. Open work: `../../notes/tasks.md`.

## The idea, in the owner's words

- "It doesn't make a lot of sense to travel to the moon with a motorbike." The places become **one world**: from the meadows down to the sea, a small port, take a boat, drive it to the port town. Up the mountain past old houses into the snow. From the night city a rocket to orbit. The desert by sea. All connected, "they need to live in a map".
- **Every place is a different project** you're working on. When you start another one, another place is made for it.
- New places: **the underworld** (people live in caves, in cave houses) and **a dimension totally out of this world**, through a portal hidden on the mountain.
- **Every place at least 4 times as big**, and really a town: yards (*dvorište*) with houses, streets between the houses, houses that differ, realistic placing, hitboxes that are right, more people, traffic.
- **More to find:** graveyards, woods, tombs, pyramids in the sand, more in the night city and in orbit. Later mini games are built on these.
- **Animals:** 10 to 20 species or more, only where they would really live.
- **Vehicles of their own** for every place: buggies in the desert and so on. In orbit you move differently.
- **The way changes the scenery:** flying to orbit you see the Earth below, other rockets, maybe aliens.
- **The night city** really cyberpunk: many more people, cars, buildings, and construction sites where you work on a monument.
- **Voices:** every robot and every townsperson sounds a little different. Names fit the person (women's names for women, men's for men), a real mix: Slavic, German and others.

## Rules that never bend

- **Every place in its own way.** For anything new: how does it look, sound and move in each of the nine places? Then look at pictures of all nine.
- Plain files, browser modules, no packages, no build, no CDN, no downloads, no new images: everything is painted by code. Pure modules stay pure (no DOM, no network, deterministic: same input, same output) and run in Node.
- The look: `world-art.js` helpers, one dark outline (`OUTLINE`), three tones, light from the top left, 16 px tiles, pixels 1:1. Compare your pictures with what is there (`city-houses.js`, `city-props.js`): the new things must look like the same game, and as rich.
- Nothing ever blocks a way: everything on foot reachable from `world.spawn`.
- The owner's build stands in **one** place, the one they chose. On a visit it isn't shown.
- User-facing text in plain, short English. Names stay: Loxper; Sveta (he), Rade, Toma, Vida, Spasa.
- Never write into the real `~/.loxper`: tests and servers set `LOXPER_BUILDS` (and `LOXPER_MUSIC` when they write) to a scratch folder. Port 4173 is the owner's running game: never touch it.

## The nine places and the ways (`world-map.js`, done)

| Place | Id | Ways out (side it leaves by) |
|---|---|---|
| River town | `meadow` | road E → neon · mountain path N → snow · sea S → harbor |
| Mountain village | `snow` | path S → meadow · ice cave E → cave · hidden portal N → rift |
| Night city | `neon` | road W → meadow · train E → rust · rocket N → orbit |
| Foundry town | `rust` | train W → neon · mine N → cave · desert road S → sand |
| The port | `harbor` | sea W → meadow · sea E → sand |
| Desert bazaar | `sand` | road N → rust · sea W → harbor |
| Moon base | `orbit` | rocket W → neon · black stone E → rift |
| The underworld | `cave` | ice cave W → snow · mine lift E → rust |
| The other side | `rift` | portal W → snow · portal E → orbit |

`ROUTES`, `routesFrom(place)`, `routeBetween`, `pathBetween` (legs for a longer trip), `GATE_SIDE` (which side a town's Gate faces), `THING_OF_ROUTE`.

## Files and who owns them

All in `app/`. **Only the owner of a file edits it.** Need something from another one? Say so in your report, or message its owner. `city-kit.js` and `world-map.js` are the lead's: ask before changing anything there (adding a line you need is fine, tell the lead).

| Owner | Files | Tests |
|---|---|---|
| lead | `city-kit.js`, `world-map.js`, `world.js`, `world-play.js`, `game-state.js`, `world-hud.js`, `world-model.js`, `world.css`, `world.html`, docs | `game-state`, `world`, `game-world` |
| town | `city-plan.js`, `city-board.js`, `city-homes.js` (new) | `game-city` |
| land | `land-plan.js` (new) | `game-land` (new) |
| ground | `city-ground.js`, `city-map.js`, `pixel-kit.js` | `game-ground` |
| houses | `city-houses.js` | `game-houses` (new) |
| props | `city-props.js`, `sight-art.js` (new), `sight-kit.js` | `game-props` (new) |
| things | `city-things.js`, `passage-art.js` (new), `build-scenes.js`, `build-library.js`, `world-howto.js`, `build-blueprint.js` | `game-things`, `game-howto`, `game-build` |
| vehicles | `vehicles.js`, `vehicle-solids.js`, `traffic.js`, `traffic-art.js` | `game-traffic`, `game-player` (vehicles) |
| journeys | `journey.js`, `journey-art.js` (new), `world-places.js`, `world-ui.css`, `game-builds.mjs`, `game-server.mjs`, `world-collection.js` | `game-places`, `game-journey` (new), `game-collection`, `game-server` |
| folk | `townsfolk.js`, `folk-wear.js`, `folk-voice.js`, `world-folk.js`, `game-folk.mjs`, `player-art.js` | `game-folk` |
| sound | `sound-recipes.js`, `sound-synth.js`, `world-sound.js`, `game-music.mjs` | `game-sound` |
| animals | `animals.js`, `animal-art.js`, `monument.js` (all new) | `game-animals`, `game-monument` (new) |

## What a world has now (`buildWorld` in `world-model.js`, made by `planCity`)

Everything from before (`tilesW, tilesH, surface, solid, props, buildings, things, yards, streets, site, plot, parking, spawn…`), with these changes and additions. All positions in px from the world's corner.

```
mask:   Uint8Array(tilesW*4 × tilesH*4)   what nobody walks through, in cells of 4 px: from the real solid boxes, so a wall
                                          stops you where you see it. `solid` (one per tile) stays, for finding ways; a tile
                                          is solid there when a person can't stand in its middle.
sea:    Uint8Array(tilesW × tilesH)       1 where a boat can go (open water, not under a bridge, no tiny ponds)
wayout: { ring }                          the roundabout with the signpost before the Gate (every place has one)
exits:  [{ route, kind, to, side, name, verb, thing, at: {x,y}, ask: {x,y,w,h}, arrive: {x,y,dir}, boat: {x,y,dir}|null, out: [[x,y]…]|null }]
          one for each of the place's ways. ask: whoever is in this box is asked whether to go (at a road: its end; at sea: the
          strip of open sea at the world's edge, to be sailed into; else right before the thing). arrive: where one comes in (on foot or on
          the bike), outside ask. boat: where the boat lies when one comes by sea or leaves. out: the road's middle line to
          past the world's edge (roads only; traffic comes from there). thing: the ID of its thing
          (`exit:<route>`; kinds roadsign, trailhead, pier, station, launch, cavemouth, minelift, portal)
drive:  { nodes: [{x,y}], edges: [{ a, b, width, points: [[x,y]…], kind }] }
          the streets cars use, as a graph: every street ≥ 3 tiles wide, in town and on the land; roads that leave the world end in a node
          with `out: route`. Cars keep to the right, a lane is LANE px off the middle.
stops:  [{ x, y }]                        bus stops beside those streets
spots:  [{ id, kind, name, x, y, w, h }]  places with a name: graveyard, pyramids, woods, farm, port, castle, square… (map labels, later mini games)
habitats: [{ kind, x, y, w, h }]          where animals live: wood, pasture, field, shore, sea, pond, river, peak, rocks, dune, oasis, graves,
                                          street, yard, roof, scrap, crater, cavern, cavelake, crystal, float, void. Boxes; what the tile really is
                                          still has to be checked.
rides:  [{ id, kind, x, y, dir }]         what stands about to be ridden (RIDES in city-kit.js): the place's own, two or three of each,
                                          near the square, at the port, at outlying spots. Boats lie in `sea`.
worksites: [{ id, x, y, w, h, drop: {x,y}, stack: {x,y} }]   neon only: 3 pads of 14 × 10 tiles where a monument grows, each with its
                                          `worksign` and `materials` thing
plot:   on a visit 18 × 12 tiles, open and paved: another project's build may stand on it
```

Buildings: `{ id, kind, x, y, w, h, floors, variant, seed, yard: {x,y,w,h}|null }`, kinds as in `BUILDING_KINDS`. `houseFoot(building, biome)` in `city-houses.js` says what of its box is wall (default: `buildingSolid`); the planner uses it for `mask`.

**Size:** each place at least 4 times the area it has now, about 260–320 × 170–230 tiles, made in under 700 ms (a journey covers it). Town ≈ 40 % of it, land the rest.

### Between the modules

```
city-homes.js     homesPiece(seed, key, style, { houses, shape: "rows"|"hamlet"|"farm"|"ring" }) → piece     houses with their yards along small streets
land-plan.js      landFrame({ biome, seed }) → { w, h, … }   how big the board must be, which side is what
                  layLand(town, { biome, seed, style, visit, door, frame }) → { exits, spots, habitats, rides, stops, high }     called by growCity after the town's
                  streets and houses stand and before the wild is planted
city-props.js     propDrawable(prop, world, t): asks sight-art.js for YARD_PROPS and SIGHTS
sight-art.js      sightPicture(kind, { biome, variant, seed, frame }) … as propDrawable needs it
city-things.js    thingDrawable(thing, world, look): asks passage-art.js for the ways' things
vehicles.js       createVehicle(kind, …), stepVehicle, vehicleDrawables, seat, getOffSpot, DRIVE for every kind in RIDES too;
                  rideSkin(kind, biome) → { name }
traffic.js        createTraffic(world, { still, density }) as before, on `world.drive`; plus what flies and sails (all: also `layer: "air"|"sea"`)
animals.js        createAnimals(world, { count, still }) → { all: [{ id, species, name, x, y, … }], step(dt, { player, people, vehicles }) → events
                  [{ type: "call"|"flee"|"splash", species, x, y }], drawables(near, t), near(x, y, reach) → an animal or null, pet(id) → event }
animal-art.js     SPECIES = { id: { name, places, habitats, … } } and their pictures
monument.js       createMonuments(world, kept, { still }) → { sites, near(x, y) → { action: "take"|"build", label, site }|null, take(site) → load, build(site, load) → events,
                  step(dt) → events, drawables(near, t), progress(), keep() → JSON }     loads can also go on the trailer
journey.js        createJourney({ legs: [{ route, from, to }], w, h, rider, vehicle, load, seed, still, full }) → {
                    place (where the current leg ends), leg, legs, kind, lasts, age(), over(), skip(), opening(),
                    steers: bool, step(dt, { dx, dy, boost }) → events [{ type, … }],
                    layers(): [{ key, x, y, w, h, paint(g) }]  pictures the page keeps by key and draws at (x, y), back to front,
                    drawables(t), words(): { title, sub }, sound(): { engine, speed, air }|null }
                  full: the owner went there and got in: the whole crossing, steered. Otherwise (picked on the map) each leg is short.
sound-recipes.js  AIR for nine places; folkVoice({ seed, woman, age, biome, job }); VOICES; animalSound(species) → effect name; hornOf, passing for the new kinds
sound-synth.js    ENGINES for every kind in RIDES, and for journeys: "ferry", "train", "rocket", "lift", "portal"
folk-voice.js     personality(biome, i, seed) → { name, woman, origin, job, … }: the look and the voice follow
world-places.js   createPlaces(root, hooks): the window with the world's map; open({ first, route })
```

`stepVehicle(vehicle, input, dt, blocked)`: the page passes the right `blocked` for what the vehicle goes on (`RIDES[kind].on`).

## How to work

- Your scratch folder: `/private/tmp/claude-501/s/808081062757/scratchpad/<your name>/`. Never leave a server running; use a port of your own from the list in your brief.
- **Look at what you make.** Render pictures (Node → PNG, or the real page in the headless browser) for all nine places, look at them with Read, and improve until it's good, not until it's there. The lead looks too.
- Run your own test files after each step (`node --test test/<file>`); add tests for what you promise above. Tests in `node:test`, plain names. Keep each of your test files under about 20 s.
- Other files change under you: agents work at the same time in this folder. If something outside your files breaks, wait a minute and try again before you say so. Never `git add`, commit, stash, checkout or reset: the lead commits.
- English comments in the style of the files: short, say why, no history.
- Report at the end (under 400 words): what's done, what isn't, what other owners must know, how you checked it, the paths of 2–4 pictures worth looking at.

# Notes: day and night (design and contracts)

Working note (2026-12-23). Not shipped. The owner asked for this on 2026-12-23. Branch `connected-world`. `notes/connected-world.md` still holds, its rules first of all.

**Since 2026-12-24** the game is on `main`, in `game/`, as the package `loxper-game`. The branches and folders this note names (`game`, `connected-world`, `../loxper-game`, `../loxper-world`) are history. Open work: `../../notes/tasks.md`.

## In the owner's words

"I want you to add day and night mechanism… and a day and night clock, so we know when it's going to go dark, when it's going to be light… the traffic, people, and all the things need to [follow] that, like daily schedules. They need to go to their houses, only a few people are left, new creatures and new things appear in the night… different cars… we need to inject more life… and maybe a day counter."

## The clock (done, `world-day.js`)

- One clock for the world, saved with the game (`save.clock`, minutes). A day takes 24 minutes at the keyboard: one second is one minute. It starts on day 1 at 8:00.
- Every place has its own sun (`SUNS`): short days in the snow, early ones in the desert. Hours are the same everywhere.
- The page keeps the moment in **`world.time = { clock, day, hour (0 to 24, with fractions), text, dark (0 day … 1 night, smooth), phase ("dawn" | "day" | "dusk" | "night") }`**, new every frame. **It can be missing** (tests, the map, old callers): then it's an ordinary day, and everything looks and behaves exactly as before.
- `?hour=22` stops the clock at that hour, for pictures: `page.sh <name> <picture> "biome=snow&hour=22&notitle=1" …`.

## The light (done, `world-light.js`)

The scene is painted as always, then darkened by the hour's colour; pools of light are cut into that; what shines by itself comes on top, still behind whatever stands in front of it. **So nobody paints a second, dark version of anything.** Any drawable may carry two more fields, looked at only while `dark > 0`:

```
glow:  { key, paint }                      only what shines of it (a lit window, a lamp's glass, a headlight), in the drawable's own
                                           box; key: like the drawable's key, a new one for every different picture
light: [{ x, y, r, color, power }]         pools of light on the ground, px in the world; r 12 to 110; power 0 to 1; color "#rrggbb"
```

- Something that should shine through a whole crowd of others: keep it few. At most about 40 pools and 60 glows in one picture (480 × 270), more only in the night city.
- `city-lights.js` has `shining()` and `withGlow()`: they take the light-coloured pixels out of an existing picture, so many things need no painting at all.
- What only exists at night gets its drawable only then; fade in and out with `alpha` from `dark`, in steps of a quarter, never a sudden pop in the middle of the picture.
- Reduced motion: no flicker, no twinkle, a still aurora.

## What a night is like, place by place (the rule: it must fit)

| Place | Day | Night |
|---|---|---|
| River town | markets, farms, children, washing | warm windows, a pub that's open, a watchman with a lantern, fireflies over the meadow, an owl, foxes and hedgehogs in the gardens, frogs louder |
| Desert bazaar | siesta from 13 to 16: streets nearly empty | the bazaar wakes at sunset: lanterns, tea, music until 23; then campfires at the caravans, jerboas, fennecs, stargazers |
| Mountain village | short: 8 to 17 | aurora over the snow, smoke from every chimney, skiers down with torches, wolves far off, owls, eyes in the wood |
| Night city | bright, smoggy, violet; rush hours at 8 and 17; signs mostly off, cleaning robots, delivery | the busiest hours: clubs, night market, holograms, drones, taxis; never empty, least at 5 in the morning |
| Foundry town | three shifts: 6, 14 and 22, with a stream of workers each time | furnaces glow all night, sparks, night shift with helmet lamps, rats |
| The port | boats out and in, the fish market from 5 | the lighthouse beam turns, boats carry lamps, fishers leave at 4, plankton glows in the waves, a sailors' pub |
| Moon base | the sun is on the grey ground | the sun goes behind the Earth: beacons blink, lamps, stargazing domes, peepers come out, meteors |
| The underworld | no sun: the lamps are up | the bell rings and the lamps go down: mushrooms and crystals glow stronger, glowworms, the bats leave, the night miners |
| The other side | lilac | the floor fills with stars, everything outlined in light, the day people swap places with their shadows, star deer |

Only a few people are out at night (about one in eight; night city and foundry differ, see above). They really **walk home**: to a door, in, gone; and out of a door in the morning.

## Files and owners

Everyone keeps the files they had (`connected-world.md`), and adds:

| Owner | Does |
|---|---|
| lead | `world-day.js`, `world-light.js`, `world.js`, HUD (sun and moon dial, day counter), save, map |
| houses | windows, signs and lamps of every building: `glow`, `light`, by hour (who's still up, shops shut, clubs open), chimney smoke in the evening |
| props | `city-lights.js`; `glow` and `light` for props, yards, trees, sights and beyond; what appears only at night (`night-art.js`, new): lanterns, campfires, night market, aurora, lighthouse beam, glowing plankton, holograms, meteors; and the things (`city-things.js` and friends) as far as `withGlow` isn't enough |
| folk | a day plan for everybody: sleep, home, work, shifts, market, pub, siesta; who is out at night and how they look (lantern, helmet lamp, party clothes); what they say about the hour |
| animals | who is awake when; how each one sleeps and where; at least a dozen new night creatures, each where it would live |
| vehicles | how much drives at which hour, other kinds at night (night bus, sweeper, milk cart at dawn…), head and tail lights, the owner's own lights, boats with lamps |
| sound | the air of the night in every place, dawn and dusk, bells and shift sirens, crickets, the owl, music calmer at night (only songs that are there) |
| journeys | every crossing by the hour it's made in: the sky, the lights, who else is under way |

## Done when

- Pictures of all nine places at noon, dusk, night and dawn look like the same game and as rich as by day.
- A whole day can be watched: people leave their homes, work, go home; windows light up and go out; nobody is stuck in a door or at a wall.
- Without `world.time` nothing changed; all older tests still pass.
- 60 frames a second in the night city at night, with everything on.

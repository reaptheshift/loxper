// Day and night: one clock for the world, a sun of its own in every place, the dial that shows how far off the dark is.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { DAY, HOUR, MORNING, SUNS, darkAt, gradeAt, momentOf, nextChange, phaseAt, timeOf } = await load("world-day.js");
const { DIAL, paintDial } = await load("world-dial.js");
const { newSave, readSave } = await load("game-state.js");
const { gridSurface } = await load("world-art.js");
const { lampsAt } = await load("ground-edge.js");
const { paintCityRect } = await load("city-ground.js");
const { buildWorld } = await load("world-model.js");
const PLACES = ["meadow", "sand", "snow", "neon", "rust", "harbor", "orbit", "cave", "rift"];
const hours = Array.from({ length: 24 * 20 }, (_, i) => i / 20);

test("the world starts in the morning of day 1, and the days count up", () => {
  assert.deepEqual(timeOf(newSave().clock), { clock: MORNING, day: 1, hour: 8, text: "08:00" });
  assert.equal(timeOf(DAY - 1).text, "23:59");
  assert.equal(timeOf(DAY).day, 2);
  assert.equal(timeOf(2 * DAY + 17.5 * HOUR).text, "17:30");
  for (const nonsense of [undefined, null, NaN, -5]) assert.ok(timeOf(nonsense).day >= 1);
});

test("the clock is saved with the game, and a game from before there were days starts in the morning", () => {
  assert.equal(readSave({ ...newSave(), clock: 5000.5 }).clock, 5000.5);
  const { clock, ...old } = newSave();
  assert.equal(readSave(old).clock, MORNING);
  for (const bad of ["late", -1, NaN, null, {}]) assert.equal(readSave({ ...old, clock: bad }).clock, MORNING, String(bad));
});

test("every place has its own sun, and neither the light nor the colour ever jumps", () => {
  assert.deepEqual(Object.keys(SUNS).sort(), [...PLACES].sort());
  for (const place of PLACES) {
    assert.equal(darkAt(place, 12), 0, place);
    assert.equal(darkAt(place, 0), 1, place);
    let was = { dark: darkAt(place, 23.95), grade: gradeAt(place, 23.95) };
    for (const hour of hours) {
      const [dark, grade] = [darkAt(place, hour), gradeAt(place, hour)];
      assert.ok(Math.abs(dark - was.dark) <= 0.1, `${place} ${hour}: the dark jumps`);
      for (const part of ["multiply", "haze", "sun"]) grade[part].forEach((v, c) => {
        assert.ok(v >= 0 && v <= 255, `${place} ${hour} ${part}`);
        assert.ok(Math.abs(v - was.grade[part][c]) <= 16, `${place} ${hour} ${part}: the colour jumps`);
      });
      was = { dark, grade };
    }
  }
  assert.ok(darkAt("snow", 17) > 0.5 && darkAt("meadow", 17) === 0, "it's dark early in the mountains");
});

test("dawn, day, dusk and night follow each other, and fit the light", () => {
  for (const place of PLACES) {
    const seen = [];
    for (const hour of hours) {
      const phase = phaseAt(place, hour);
      if (seen.at(-1) !== phase) seen.push(phase);
      const dark = darkAt(place, hour);
      if (phase === "day") assert.ok(dark < 0.02, `${place} ${hour}`);
      if (phase === "night") assert.ok(dark > 0.98, `${place} ${hour}`);
    }
    assert.deepEqual(seen, ["night", "dawn", "day", "dusk", "night"], place);
  }
  assert.deepEqual(momentOf(MORNING, "meadow"), { clock: MORNING, day: 1, hour: 8, text: "08:00", dark: 0, phase: "day" });
});

test("what the dial says comes true", () => {
  for (const place of PLACES) for (const hour of hours) {
    const { to, hours: left } = nextChange(place, hour);
    assert.ok(left >= 0 && left < 24, `${place} ${hour}`);
    const then = darkAt(place, (hour + left + 0.3) % 24);
    assert.ok(to === "dark" ? then > 0.5 : then < 0.5, `${place} ${hour}: ${to} in ${left}`);
    const before = darkAt(place, (hour + Math.max(0, left - 0.3)) % 24);
    if (left > 0.3) assert.ok(to === "dark" ? before < 0.5 : before > 0.5, `${place} ${hour}: it had already changed`);
  }
});

test("the dial draws every place at every hour, inside its panel", () => {
  for (const place of PLACES) for (const hour of [0, 5.5, 8, 12, 17, 19.5, 23.9]) for (const day of [1, 4, 128]) {
    const w = DIAL.w + 20;
    const s = gridSurface(w, DIAL.h + 20);
    paintDial(s, momentOf((day - 1) * DAY + hour * HOUR, place), place, 10, 10);
    assert.notEqual(s.data[(10 + DIAL.h / 2) * w + 10 + DIAL.w / 2], 0, "nothing painted");
    for (let y = 0; y < DIAL.h + 20; y += 1) for (let x = 0; x < w; x += 1) if (x < 10 || y < 10 || x >= 10 + DIAL.w || y >= 10 + DIAL.h) assert.equal(s.data[y * w + x], 0, `${place} ${hour} day ${day}: paints outside at ${x},${y}`);
  }
});

test("the lamps' light on the ground comes with the dark, and in the caves it goes", () => {
  assert.deepEqual([lampsAt("neon", 0), lampsAt("neon", 1), lampsAt("cave", 0), lampsAt("cave", 1)], [0, 1, 1, 0]);
  assert.equal(lampsAt("meadow", 0.4), 1, "no lamps in its ground, so nothing to fade");
  for (const biome of ["neon", "cave"]) {
    const world = buildWorld({ plan: { title: "Anywhere" }, milestones: [] }, null, { biome, seed: 5, visit: true });
    const at = (options) => {
      const s = gridSurface(400, 260);
      paintCityRect(s, world, world.spawn.x - 200, world.spawn.y - 130, 400, 260, options);
      return s.data;
    };
    const [as, lit, out] = [at(), at({ lamps: true }), at({ lamps: false })];
    assert.deepEqual(as, lit, `${biome}: without a word about lamps they burn, as always`);
    assert.ok(out.some((v, i) => v !== lit[i]), `${biome}: nothing changes when they're out`);
  }
});

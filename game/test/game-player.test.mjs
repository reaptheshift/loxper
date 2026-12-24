// The game's player: the character format and its painting (player-art.js), the vehicles and how they drive (vehicles.js).
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { gridSurface, OUTLINE } = await load("world-art.js");
const { BIOME_NAMES, PERSON, RIDES, TRAILER_CAPACITY, VEHICLE_RADIUS, ridesOf } = await load("city-kit.js");
const player = await load("player-art.js");
const vehicles = await load("vehicles.js");
const { momentOf } = await load("world-day.js");

const DIRS = ["down", "up", "left", "right"];
const POSES = ["stand", "walk", "carry", "carrywalk", "climb", "ride", "cheer", "sit", "warm", "bow", "work", "sweep", "wave", "hang", "dance", "sleepwalk"];
const COLOR = /^#[0-9a-f]{6}([0-9a-f]{2})?$/;

// Paints on a surface that refuses anything outside w×h, and returns the picture as text.
function picture(w, h, paint, name = "picture") {
  const s = gridSurface(w, h);
  const guard = (x, y, color) => {
    assert.ok(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < w && y < h, `${name}: (${x}, ${y}) is outside ${w}×${h}`);
    assert.match(color, COLOR, `${name}: ${color}`);
  };
  paint({ w, h, px: (x, y, c) => (guard(x, y, c), s.px(x, y, c)), rect: (x, y, rw, rh, c) => (guard(x, y, c), guard(x + rw - 1, y + rh - 1, c), s.rect(x, y, rw, rh, c)) });
  return s;
}
const pixels = (s) => Buffer.from(s.bytes).toString("base64");
const person = (character, options, name) => picture(PERSON.w, PERSON.h, (s) => player.paintCharacter(s, character, options, 0, 0), name);

// One character per option of every slot, the rest plain.
function everyOption() {
  const out = [];
  for (const [slot, options] of Object.entries(player.CHARACTER_OPTIONS))
    for (const style of Object.keys(options)) {
      const value = slot === "extras" ? [style] : slot === "build" ? style : { style, color: "#b5482a", accent: "#f2c53d" };
      out.push([`${slot} ${style}`, player.normalizeCharacter({ [slot]: value })]);
    }
  return out;
}

// ---------------------------------------------------------------- the character

test("there is enough to choose from, and every option says what it is", () => {
  const { hair, beard, glasses, hat, top, bottom, build, extras } = player.CHARACTER_OPTIONS;
  assert.ok(Object.keys(hair).length >= 16);
  assert.ok(Object.keys(beard).length >= 6);
  for (const style of ["none", "headscarf", "turban", "hardhat", "helmet", "crown"]) assert.ok(hat[style], style);
  for (const slot of [hair, beard, glasses, hat, top, bottom, build, extras]) for (const [style, words] of Object.entries(slot)) assert.ok(words.length > 3 && words.length < 70, style);
});

test("every option paints inside the box in every pose, direction and step", () => {
  for (const [name, character] of everyOption())
    for (const pose of POSES)
      for (const dir of DIRS)
        for (let step = 0; step < 4; step += 1) {
          const s = person(character, { dir, pose, step }, `${name}, ${pose} ${dir} ${step}`);
          const painted = s.data.reduce((n, cell) => n + (cell ? 1 : 0), 0);
          assert.ok(painted > 130, `${name}, ${pose} ${dir} ${step}: only ${painted} pixels`);
        }
});

test("every option of a slot can be told from the others, on the map and in the portrait", () => {
  for (const slot of ["hair", "beard", "glasses", "hat", "top", "bottom", "build", "extras"]) {
    const [small, big] = [new Map(), new Map()];
    for (const [name, character] of everyOption().filter(([n]) => n.startsWith(`${slot} `))) {
      const map = DIRS.map((dir) => pixels(person(character, { dir }))).join();
      assert.ok(!small.has(map), `${name} looks like ${small.get(map)}`);
      small.set(map, name);
      if (slot === "bottom") continue; // a bust ends above the trousers
      const face = pixels(picture(32, 32, (s) => player.paintCharacterPortrait(s, character, 0, 0, 32), name));
      assert.ok(!big.has(face), `${name}'s portrait looks like ${big.get(face)}`);
      big.set(face, name);
    }
  }
});

test("the portrait fills 32×32 and 24×24 for anyone", () => {
  for (const [name, character] of [...everyOption(), ...Array.from({ length: 60 }, (_, i) => [`random ${i}`, player.randomCharacter(i)])])
    for (const size of [32, 24]) {
      const s = picture(size, size, (surface) => player.paintCharacterPortrait(surface, character, 0, 0, size), `${name} at ${size}`);
      assert.ok(s.data.reduce((n, cell) => n + (cell ? 1 : 0), 0) > size * size * 0.4, name);
    }
});

test("the poses do what they say", () => {
  const character = player.normalizeCharacter({ hair: { style: "bald" }, top: { style: "tank" }, skin: "#00ff00" });
  const rows = (s, from, to) => {
    let n = 0;
    for (let y = from; y < to; y += 1) for (let x = 0; x < s.w; x += 1) if (s.get(x, y)) n += 1;
    return n;
  };
  const stand = person(character, { pose: "stand" });
  const carry = person(character, { pose: "carry" });
  assert.equal(rows(stand, 0, 1), 0, "a bald head leaves the top row free");
  assert.ok(rows(carry, 0, 2) > 4, "the hands reach the top of the box");
  assert.ok(rows(person(character, { pose: "cheer", step: 2 }), 21, 24) === 0, "a jump leaves the ground");
  assert.notEqual(pixels(person(character, { pose: "climb", step: 0 })), pixels(person(character, { pose: "climb", step: 2 })), "hands alternate");
  assert.equal(pixels(person(character, { pose: "climb", dir: "down" })), pixels(person(character, { pose: "climb", dir: "up" })), "a climber is seen from behind");
  assert.notEqual(pixels(person(character, { step: 3 })), pixels(person(character, { step: 0 })), "a blink");
  const walk = [0, 1, 2, 3].map((step) => pixels(person(character, { pose: "walk", dir: "right", step })));
  assert.equal(new Set([walk[0], walk[1], walk[3]]).size, 3);
  const [left, right] = ["left", "right"].map((dir) => person(character, { pose: "walk", dir, step: 1 }));
  for (let y = 0; y < PERSON.h; y += 1) for (let x = 0; x < PERSON.w; x += 1) assert.equal(left.get(x, y), right.get(PERSON.w - 1 - x, y));
  assert.equal(player.carryPoint(100, 200).y, 200 - PERSON.h + 1);
  const eyesOpen = (pose) => new Set(["#0000ff", "#00a000"].map((eyes) => pixels(person(player.normalizeCharacter({ ...character, eyes }), { pose })))).size > 1;
  assert.ok(eyesOpen("walk") && !eyesOpen("sleepwalk"), "whoever walks in their sleep has their eyes shut");
});

test("what the townspeople do can be told apart, and moves", () => {
  const character = player.normalizeCharacter({ hair: { style: "short" }, top: { style: "shirt", color: "#b5482a" } });
  for (const dir of ["down", "right"]) {
    const seen = new Map();
    for (const pose of POSES) {
      const steps = [0, 1, 2, 3].map((step) => pixels(person(character, { dir, pose, step })));
      assert.ok(new Set(steps).size > 1, `${pose}, ${dir}: nothing moves`);
      const all = steps.join();
      assert.ok(!seen.has(all), `${pose} looks like ${seen.get(all)}, ${dir}`);
      seen.set(all, pose);
    }
  }
});

test("a child is shorter and an old one isn't a child; whatever they wear, they stay in their box", () => {
  const top = (s) => {
    for (let y = 0; y < s.h; y += 1) for (let x = 0; x < s.w; x += 1) if (s.get(x, y)) return y;
    return s.h;
  };
  for (const [name, character] of everyOption()) {
    const [grown, child, old] = [undefined, "child", "old"].map((age) => player.normalizeCharacter({ ...character, age }));
    assert.deepEqual([grown.age, child.age, old.age], [undefined, "child", "old"], name);
    for (const dir of DIRS) {
      const [big, small, bent] = [grown, child, old].map((c) => person(c, { dir }, `${name}, ${c.age}`));
      assert.ok(top(small) - top(big) === player.CHILD.rows.length, `${name}, ${dir}: ${top(small) - top(big)} px shorter`);
      assert.ok(top(bent) - top(big) <= 1, name);
    }
    for (const pose of POSES) for (const step of [0, 2]) person(child, { pose, step }, `${name}, child, ${pose}`);
  }
  assert.equal(player.normalizeCharacter({ age: "ancient" }).age, undefined);
});

test("normalizeCharacter makes a person of anything", () => {
  const junk = [undefined, null, 7, "a man", [], [1], {}, { hair: 5 }, { hair: { style: {} } }, { hair: [], hat: [] }, { extras: "backpack, tie" }, { extras: [null, 4, {}, "hat"] }, { skin: { color: 5 } }, { top: { style: "__proto__", color: "constructor" } }, { hair: "constructor" }, { build: "toString" }, { skin: "javascript:alert(1)" }, { glasses: true }, { hat: null }, { beard: false }, JSON.parse('{"__proto__": {"hair": "afro"}, "eyes": "#12"}')];
  const check = (character) => {
    assert.equal(character.version, 1);
    for (const color of [character.skin, character.eyes, character.shoes, ...["hair", "beard", "glasses", "hat", "top", "bottom"].map((slot) => character[slot].color), character.top.accent]) assert.match(color, /^#[0-9a-f]{6}$/);
    for (const slot of ["hair", "beard", "glasses", "hat", "top", "bottom"]) assert.ok(Object.hasOwn(player.CHARACTER_OPTIONS[slot], character[slot].style), `${slot}: ${character[slot].style}`);
    assert.ok(Object.hasOwn(player.CHARACTER_OPTIONS.build, character.build));
    for (const extra of character.extras) assert.ok(Object.hasOwn(player.CHARACTER_OPTIONS.extras, extra));
    assert.deepEqual(player.normalizeCharacter(character), character, "a clean character stays as it is");
    person(character, {});
  };
  for (const value of junk) check(player.normalizeCharacter(value));
  for (let i = 0; i < 200; i += 1) check(player.randomCharacter(i));
});

test("an agent's loose words become the right styles", () => {
  const c = player.normalizeCharacter({ skin: "#EAB68C", eyes: "brown", hair: "long red wavy", beard: "Full beard", glasses: { style: "sunglasses", color: "#000" }, hat: "none", top: { style: "T-shirt", color: "black" }, bottom: { style: "blue jeans", color: "navy" }, build: "athletic", extras: ["Headset", "gold earrings"] });
  assert.equal(c.skin, "#eab68c");
  assert.deepEqual([c.hair.style, c.beard.style, c.glasses.style, c.hat.style, c.top.style, c.bottom.style, c.build], ["long", "full", "sun", "none", "tee", "trousers", "broad"]);
  assert.equal(c.glasses.color, "#000000");
  assert.deepEqual(c.extras, ["headphones", "earrings"]);
  const covered = player.normalizeCharacter({ hair: { style: "hijab", color: "#336699" } });
  assert.deepEqual([covered.hat.style, covered.hat.color], ["headscarf", "#336699"]);
});

test("the first version's five colours become a character", () => {
  const c = player.characterFromLook({ hair: "#111111", skin: "#c68642", shirt: "#e2443f", pants: "#2b2b36", shoe: "#7a4a26" });
  assert.deepEqual([c.hair.color, c.skin, c.top.color, c.bottom.color, c.shoes], ["#111111", "#c68642", "#e2443f", "#2b2b36", "#7a4a26"]);
  assert.deepEqual(player.characterFromLook(null), player.normalizeCharacter({}));
});

test("a character made by chance wears everyday clothes: nobody in a meadow is an astronaut", () => {
  const seen = { top: new Set(), hat: new Set(), glasses: new Set() };
  for (let i = 0; i < 3000; i += 1) for (const [slot, styles] of Object.entries(seen)) styles.add(player.randomCharacter(i)[slot].style);
  assert.deepEqual([seen.top.size, seen.hat.size, seen.glasses.size], [11, 10, 5]);
  for (const style of ["parka", "robe", "raincoat", "glowjacket", "spacesuit"]) assert.ok(!seen.top.has(style) && player.CHARACTER_OPTIONS.top[style], style);
});

test("the same seed is the same person; a black shirt is not the outline", () => {
  assert.deepEqual(player.randomCharacter(12), player.randomCharacter(12));
  assert.ok(new Set(Array.from({ length: 50 }, (_, i) => JSON.stringify(player.randomCharacter(i)))).size > 48);
  const s = person(player.normalizeCharacter({ top: { style: "tee", color: "#000000" } }), {});
  assert.notEqual(s.get(6, 15), OUTLINE);
});

// ---------------------------------------------------------------- the vehicles

const rider = player.randomCharacter(3);
const piece = (id, color = 0xff3344aa) => ({ taskId: id, picture: { w: 9, h: 11, data: new Uint32Array(99).fill(color) }, carry: { w: 11, h: 13, data: new Uint32Array(143).fill(color) }, lights: new Uint8Array(99) });
const pieces = Array.from({ length: TRAILER_CAPACITY }, (_, i) => piece(`T${i}`, 0xff000000 + i * 90123));

test("every vehicle has its own look and name in every environment", () => {
  for (const kind of ["bike", "hauler"]) {
    const names = BIOME_NAMES.map((biome) => vehicles.vehicleSkin(biome, kind).name);
    assert.equal(new Set(names).size, BIOME_NAMES.length);
    const looks = BIOME_NAMES.map((biome) => {
      const [body] = vehicles.vehicleDrawables(vehicles.createVehicle(kind, {}), { biome, night: false });
      return pixels(picture(body.w, body.h, body.paint, `${kind} ${biome}`));
    });
    assert.equal(new Set(looks).size, BIOME_NAMES.length);
  }
  assert.doesNotThrow(() => vehicles.vehicleSkin("nowhere", "bike"));
});

test("vehicles stay inside their pictures, and a key names one picture", () => {
  const byKey = new Map();
  const byPicture = new Map();
  for (const biome of BIOME_NAMES)
    for (const kind of ["bike", "hauler"])
      for (let dir = 0; dir < 16; dir += 1)
        for (let k = 0; k < 6; k += 1) {
          const vehicle = { ...vehicles.createVehicle(kind, { x: 200, y: 200, dir: dir / 2 }), speed: k * 30, wheel: k * 2.6 };
          const loaded = { biome, t: k / 3, rider: k % 2 ? rider : null, load: pieces.slice(0, k * 2), piece: k > 2 ? pieces[k] : null, step: k };
          for (const d of vehicles.vehicleDrawables(vehicle, loaded)) {
            assert.ok(Number.isFinite(d.sortY) && [0, 1].includes(d.layer));
            if (d.key === null) {
              d.paint(gridSurface(400, 400));
              continue;
            }
            const s = picture(d.w, d.h, d.paint, d.key);
            for (let i = 0; i < d.w; i += 1) assert.ok(!s.get(i, 0) && !s.get(i, d.h - 1), `${d.key} touches its box`);
            for (let i = 0; i < d.h; i += 1) assert.ok(!s.get(0, i) && !s.get(d.w - 1, i), `${d.key} touches its box`);
            const seen = `${d.w}x${d.h}:${pixels(s)}`;
            if (byKey.has(d.key)) assert.equal(seen, byKey.get(d.key), `${d.key} is two pictures`);
            byKey.set(d.key, seen);
            if (byPicture.has(seen)) assert.equal(d.key, byPicture.get(seen), "one picture under two keys");
            byPicture.set(seen, d.key);
          }
        }
  assert.ok(byKey.size > 500);
});

test("the owner sits on it, the load shows, and a changed piece changes the key", () => {
  const bike = vehicles.createVehicle("bike", { dir: 0 });
  const body = (options) => vehicles.vehicleDrawables(bike, { night: false, ...options })[0];
  const count = (d) => picture(d.w, d.h, d.paint).data.reduce((n, cell) => n + (cell ? 1 : 0), 0);
  assert.ok(count(body({ rider })) > count(body({})) + 100);
  assert.ok(count(body({ piece: pieces[0] })) > count(body({})) + 60);
  assert.notEqual(body({ piece: piece("T1", 0xff112233) }).key, body({ piece: piece("T1", 0xff445566) }).key);
  assert.doesNotThrow(() => count(body({ piece: { taskId: "T9" } })), "a piece without a picture travels as a crate");
  const hauler = vehicles.createVehicle("hauler", { dir: 0 });
  const trailer = (load) => vehicles.vehicleDrawables(hauler, { load, night: false }).find((d) => d.key?.startsWith("trailer"));
  assert.ok(count(trailer(pieces)) > count(trailer([])) + 100);
});

test("every place has its own rides, each a thing you know at once, from every side and inside its picture", () => {
  for (const biome of BIOME_NAMES) assert.ok(ridesOf(biome).length >= 2, `${biome}: ${ridesOf(biome)}`);
  for (const [kind, { places }] of Object.entries(RIDES)) for (const biome of places) {
    const byKey = new Map();
    const sides = new Set();
    let shown = 0;
    for (let view = 0; view < 16; view += 1) for (const k of [0, 1, 2]) {
      const vehicle = { ...vehicles.createVehicle(kind, { x: 200, y: 200, dir: view / 2 }), speed: k * 90, wheel: k * 9.4 };
      for (const d of vehicles.vehicleDrawables(vehicle, { biome, t: k / 3, rider: k ? rider : null, step: k, piece: k > 1 ? pieces[0] : null })) {
        assert.ok([d.x, d.y, d.w, d.h, d.sortY].every(Number.isFinite), `${kind} in ${biome}`);
        if (d.key === null) {
          d.paint(gridSurface(400, 400));
          continue;
        }
        const s = picture(d.w, d.h, d.paint, d.key);
        for (let i = 0; i < d.w; i += 1) assert.ok(!s.get(i, 0) && !s.get(i, d.h - 1), `${d.key} touches its box`);
        for (let i = 0; i < d.h; i += 1) assert.ok(!s.get(0, i) && !s.get(d.w - 1, i), `${d.key} touches its box`);
        const seen = pixels(s);
        if (byKey.has(d.key)) assert.equal(seen, byKey.get(d.key), `${d.key} is two pictures`);
        byKey.set(d.key, seen);
        if (k === 0) sides.add(seen);
      }
      if (k) continue;
      const seenWith = (who) => vehicles.vehicleDrawables(vehicle, { biome, rider: who, night: false }).find((d) => d.key && d.layer === 1);
      const [empty, full] = [seenWith(null), seenWith(rider)].map((d) => ({ d, s: picture(d.w, d.h, d.paint, d.key) }));
      for (let y = 0; y < full.d.h; y += 1) for (let x = 0; x < full.d.w; x += 1) if (full.s.get(x, y) !== empty.s.get(x + full.d.x - empty.d.x, y + full.d.y - empty.d.y)) shown += 1;
    }
    assert.ok(sides.size >= 14, `${kind} in ${biome}: ${sides.size} sides`);
    assert.ok(shown > 16 * 50, `${kind} in ${biome}: the owner is seen on it, ${shown / 16} px`);
    const skin = vehicles.rideSkin(kind, biome);
    assert.ok(typeof skin.name === "string" && skin.name.length > 3, `${kind} in ${biome} has a name`);
  }
});

test("after dark every ride has its lights on: two pools at most, one faint one where it's parked, none by day", () => {
  const all = [...BIOME_NAMES.flatMap((biome) => [["bike", biome], ["hauler", biome]]), ...Object.entries(RIDES).flatMap(([kind, { places }]) => places.map((biome) => [kind, biome]))];
  for (const [kind, biome] of all) {
    const [noon, night] = [momentOf(12 * 60, biome), momentOf(23 * 60, biome)];
    const byKey = new Map();
    let shines = 0;
    for (let view = 0; view < 16; view += 1) {
      const vehicle = { ...vehicles.createVehicle(kind, { x: 200, y: 200, dir: view / 2 }), speed: 90, wheel: view * 5 };
      const label = `${kind} in ${biome} from side ${view}`;
      for (const time of [null, noon]) assert.ok(vehicles.vehicleDrawables(vehicle, { biome, rider, time }).every((d) => !d.glow && !d.light), `${label}: no lights by day`);
      const lit = (options) => vehicles.vehicleDrawables(vehicle, { biome, time: night, ...options });
      const driven = lit({ rider });
      const pools = driven.flatMap((d) => d.light ?? []);
      assert.ok(pools.length >= 1 && pools.length <= 2, `${label}: ${pools.length} pools`);
      for (const p of pools) assert.ok(p.r >= 12 && p.r <= 110 && p.power > 0 && p.power <= 1 && /^#[0-9a-f]{6}$/.test(p.color) && Math.hypot(p.x - 200, p.y - 200) < 100, `${label}: ${JSON.stringify(p)}`);
      const parked = lit({ rider: null }).flatMap((d) => d.light ?? []);
      assert.ok(parked.length <= 1 && parked.every((p) => p.power < 0.5), `${label}: parked`);
      for (const d of driven) if (d.glow) {
        const s = picture(d.w, d.h, d.glow.paint, `glow ${d.glow.key}`);
        const seen = pixels(s);
        assert.equal(byKey.get(d.glow.key) ?? seen, seen, `${d.glow.key} is two pictures`);
        byKey.set(d.glow.key, seen);
        for (let y = 0; y < d.h; y += 1) for (let x = 0; x < d.w; x += 1) if (s.get(x, y)) shines += 1;
      }
    }
    assert.ok(shines > 100, `${kind} in ${biome}: ${shines} px shine`);
  }
});

test("legs move with the ground they cover, and stand when it stands", () => {
  const walkers = Object.keys(RIDES).filter((kind) => vehicles.GAITS[kind]);
  assert.ok(walkers.length >= 4, `${walkers}`);
  for (const kind of walkers) {
    const biome = RIDES[kind].places[0];
    const look = (v) => vehicles.vehicleDrawables(v, { biome, t: 0 }).filter((d) => d.key).map((d) => d.key).join(" ");
    let v = run(vehicles.createVehicle(kind, { x: 0, y: 0 }), { dx: 1, dy: 0 }, 1);
    const steps = new Set();
    for (let i = 0; i < 60; i += 1) {
      v = vehicles.stepVehicle(v, { dx: 1, dy: 0 }, 1 / 60);
      steps.add(look(v));
    }
    assert.ok(steps.size >= 4, `${kind}: ${steps.size} pictures in a second`);
    const still = run(v, {}, 3);
    assert.equal(look(still), look(run(still, {}, 1)), `${kind} stands`);
  }
});

test("every ride reaches its speed and stops; one gets off beside it, or not at all", () => {
  for (const kind of Object.keys(RIDES)) {
    const { top, boost } = vehicles.DRIVE[kind];
    const start = vehicles.createVehicle(kind, { x: 0, y: 0, dir: 0 });
    const plain = run(start, { dx: 1, dy: 0 }, 4);
    assert.ok(Math.abs(plain.speed - top) < top * 0.05, `${kind}: ${plain.speed} of ${top}`);
    assert.ok(run(start, { dx: 1, dy: 0, boost: true }, 4).speed > top * 1.05 && boost > top, `${kind} goes faster with Shift`);
    assert.ok(run(plain, {}, 3.5).speed < 1, `${kind} stops`);
    const place = vehicles.seat(start, RIDES[kind].places[0]);
    assert.ok(Object.values(place).every(Number.isFinite) && place.top < place.y, `${kind} has a seat`);

    const here = { ...start, x: 300, y: 300 };
    const spot = vehicles.getOffSpot(here);
    assert.ok(Math.hypot(spot.x - 300, spot.y - 300) >= VEHICLE_RADIUS[kind], `${kind}: beside it`);
    assert.equal(vehicles.getOffSpot(here, () => true), null, `${kind}: nowhere to stand`);
    // from the water one reaches a jetty up to 40 px away
    const jetty = (far) => vehicles.getOffSpot(here, (x) => x < 300 + far);
    if (RIDES[kind].on === "water") assert.ok(jetty(34)?.x >= 334, `${kind}: onto the jetty`);
    assert.equal(jetty(60), null, `${kind}: too far`);
  }
});

const run = (vehicle, input, seconds, blocked, options) => {
  let v = vehicle;
  for (let i = 0; i < seconds * 60; i += 1) v = vehicles.stepVehicle(v, input, 1 / 60, blocked, options);
  return v;
};

test("they reach their speed, slower with a load, and stop", () => {
  for (const [kind, top, boost] of [["bike", 230, 300], ["hauler", 140, 170]]) {
    const start = vehicles.createVehicle(kind, { x: 0, y: 0, dir: 0 });
    const plain = run(start, { dx: 1, dy: 0 }, 2);
    assert.ok(Math.abs(plain.speed - top) < 2, `${kind}: ${plain.speed}`);
    assert.ok(Math.abs(run(start, { dx: 1, dy: 0, boost: true }, 2).speed - boost) < 2);
    const loaded = run(start, { dx: 1, dy: 0 }, 2, undefined, { load: 8 }).speed;
    assert.ok(loaded < top && loaded > top * 0.6);
    const stopped = run(plain, {}, 1);
    assert.equal(stopped.speed, 0);
    assert.ok(stopped.x - plain.x < 80);
    assert.equal(run(stopped, { dx: 0, dy: 1 }, 0.6).heading, 2);
    assert.equal(run(stopped, { dx: -1, dy: -1 }, 1).heading, 5);
    assert.deepEqual(start, vehicles.createVehicle(kind, { x: 0, y: 0, dir: 0 }), "the old vehicle is untouched");
  }
});

// A field of 16 px walls; circles against tiles, like the game's own test.
const TILE = 16;
const SIZE = 48;
function maze(seed) {
  let state = seed;
  const random = () => (state = (state * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const solid = Array.from({ length: SIZE * SIZE }, (_, i) => {
    const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
    if (Math.abs(x - 24) < 3 && Math.abs(y - 24) < 3) return false;
    return !x || !y || x === SIZE - 1 || y === SIZE - 1 || random() < 0.17;
  });
  const blocked = (x, y, r) => {
    for (let ty = Math.floor((y - r) / TILE); ty <= Math.floor((y + r) / TILE); ty += 1)
      for (let tx = Math.floor((x - r) / TILE); tx <= Math.floor((x + r) / TILE); tx += 1) {
        const inside = tx >= 0 && ty >= 0 && tx < SIZE && ty < SIZE;
        if (inside && !solid[ty * SIZE + tx]) continue;
        const cx = Math.max(tx * TILE, Math.min(x, (tx + 1) * TILE));
        const cy = Math.max(ty * TILE, Math.min(y, (ty + 1) * TILE));
        if ((cx - x) ** 2 + (cy - y) ** 2 < r * r) return true;
      }
    return false;
  };
  return { blocked, random };
}

test("in a maze they never enter a wall, never jump, never get stuck, and the trailer stays on its bar", () => {
  for (let seed = 1; seed <= 8; seed += 1)
    for (const kind of ["bike", "hauler", ...(seed < 3 ? Object.keys(RIDES) : [])]) {
      const { blocked, random } = maze(seed * 31);
      let v = vehicles.createVehicle(kind, { x: 24.5 * TILE, y: 24.5 * TILE, dir: seed % 8 });
      const bar = (vehicle) => {
        const [hook, cart] = [vehicles.hitch(vehicle), vehicles.trailerCentre(vehicle)];
        return Math.hypot(hook.x - cart.x, (hook.y - cart.y) / 0.55);
      };
      const length = kind === "hauler" ? bar(v) : 0;
      let keys = { dx: 1, dy: 0 };
      for (let i = 0; i < 2500; i += 1) {
        if (i % 20 === 0) keys = { dx: Math.floor(random() * 3) - 1, dy: Math.floor(random() * 3) - 1, boost: random() < 0.4 };
        const dt = [1 / 60, 1 / 30, 0.1, 0.002][Math.floor(random() * 4)];
        const next = vehicles.stepVehicle(v, keys, dt, blocked);
        assert.ok(!blocked(next.x, next.y, VEHICLE_RADIUS[kind]), `${kind} in a wall at ${next.x}, ${next.y}`);
        assert.ok(Math.hypot(next.x - v.x, next.y - v.y) <= vehicles.DRIVE[kind].boost * (1 + (vehicles.DRIVE[kind].lurch ?? 0)) * dt * 1.02 + 0.01, `${kind}: no jump`);
        for (const value of [next.x, next.y, next.vx, next.vy, next.angle, next.speed, next.wheel]) assert.ok(Number.isFinite(value));
        assert.ok(Number.isInteger(next.heading) && next.heading >= 0 && next.heading < 8);
        if (kind === "hauler") {
          assert.ok(Math.abs(bar(next) - length) < 0.01, "the bar has one length");
          assert.ok(next.trailer.heading >= 0 && next.trailer.heading < 8 && Number.isFinite(next.trailer.angle));
        }
        v = next;
      }
      const ways = Array.from({ length: 8 }, (_, h) => run(v, { dx: Math.round(Math.cos((h * Math.PI) / 4)), dy: Math.round(Math.sin((h * Math.PI) / 4)) }, 1, blocked));
      assert.ok(ways.some((w) => Math.hypot(w.x - v.x, w.y - v.y) > 6), `${kind} can always drive on`);
    }
});

test("walls are slid along, corners are rounded, junk input is survived", () => {
  const floor = (x, y, r) => y + r > 100;
  const slid = run(vehicles.createVehicle("bike", { x: 0, y: 80 }), { dx: 1, dy: 1 }, 1, floor);
  assert.ok(slid.x > 120 && slid.y > 88, `slides: ${slid.x}, ${slid.y}`);
  const post = (x, y, r) => (Math.max(100, Math.min(x, 116)) - x) ** 2 + (Math.max(0, Math.min(y, 16)) - y) ** 2 < r * r;
  assert.ok(run(vehicles.createVehicle("bike", { x: 40, y: 14 }), { dx: 1, dy: 0 }, 2, post).x > 130, "past the corner of a post");
  const head = run(vehicles.createVehicle("hauler", { x: 0, y: 0 }), { dx: 1, dy: 0 }, 2, (x, y, r) => x + r > 60);
  assert.ok(head.speed < 30 && head.x <= 50);
  const freed = vehicles.stepVehicle(vehicles.createVehicle("bike", { x: 0, y: 0 }), {}, 1 / 60, (x, y, r) => Math.hypot(x, y) < 20 + r);
  assert.ok(Math.hypot(freed.x, freed.y) >= 27, "a vehicle caught in a new wall is put beside it");
  const odd = vehicles.stepVehicle({ kind: "bike", x: NaN, y: 4, heading: 3 }, { dx: NaN, dy: Infinity }, NaN);
  assert.ok(Number.isFinite(odd.x) && Number.isFinite(odd.angle) && odd.heading === 3);
});

test("the places on a vehicle are where the pictures show them", () => {
  const v = vehicles.createVehicle("hauler", { x: 100, y: 100, dir: "up" });
  assert.ok(vehicles.trailerCentre(v).y > 110 && Math.abs(vehicles.trailerCentre(v).x - 100) < 0.01);
  assert.ok(vehicles.hitch(v).y > 100 && vehicles.hitch(v).y < vehicles.trailerCentre(v).y);
  assert.ok(vehicles.seat(v).top < vehicles.seat(v).y - 20);
  assert.equal(vehicles.trailerCentre(vehicles.createVehicle("bike", {})), null);
  const spot = vehicles.getOffSpot(v, (x) => x < 110);
  assert.ok(spot.x >= 110);
});

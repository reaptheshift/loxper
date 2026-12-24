// The collection: what's kept on the computer (one file per project, never two), the pictures, and the screen's keys.
// Everything here writes to a scratch folder: LOXPER_BUILDS is set for every server.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import zlib from "node:zlib";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { buildsFolder, createBuilds, encodePng, isBuildId, matchProject, nextRecord, readRecord, summaryOf } = await load("game-builds.mjs");
const { buildersOf, createCollection, dateText, daysText, drawingOf, inOrder } = await load("world-collection.js");
const { paintPaper, paintPlinth, paintScene } = await load("build-scenes.js");
const { buildPicture, cutPieces, finishedPicture, fitPicture, planOf, validateBlueprint } = await load("build-blueprint.js");
const { randomBlueprint } = await load("build-library.js");
const { BIOME_NAMES, VIEW, gridSurface } = await load("world-art.js");
const { randomCharacter } = await load("player-art.js");

const scratch = mkdtempSync(join(tmpdir(), "loxper-collection-test-"));
const children = new Set();
after(async () => {
  await Promise.all([...children].map((child) => child.exitCode ?? new Promise((resolve) => (child.once("exit", resolve), child.kill()))));
  rmSync(scratch, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

// ---------------------------------------------------------------- made-up builds

const milestones = (counts) => {
  let n = 0;
  return counts.map((many, m) => ({ id: `M0${m + 1}`, title: `Part ${m + 1}`, mode: "light", tasks: Array.from({ length: many }, () => ({ id: `T${String(++n).padStart(3, "0")}`, title: "x", status: "DONE" })) }));
};
function snapshotOf({ seed = 3, counts = [3, 4], placed = Infinity, biome = "meadow" } = {}) {
  const { blueprint } = validateBlueprint(randomBlueprint(seed, { scene: biome }));
  const plan = planOf({ milestones: milestones(counts) });
  const ids = plan.flatMap((m) => m.taskIds);
  const pieces = Object.fromEntries(ids.slice(0, placed).map((id) => [id, "d"]));
  return { blueprint, biome, plan, pieces, placed: Object.keys(pieces).length, total: ids.length, since: "2026-12-01T10:00:00.000Z", milestones: plan.map((m) => ({ id: m.id, title: m.title, placed: m.taskIds.filter((id) => pieces[id]).length, total: m.taskIds.length, at: null })) };
}
const factsOf = (more = {}, snapshot = snapshotOf()) => ({ id: "one", project: "One", commit: "abc", folder: "/one", owner: { name: "Ana", character: randomCharacter(5) }, crew: { bram: { seen: [{ provider: "claude", model: "opus" }], set: null } }, snapshot, complete: snapshot.placed === snapshot.total, at: "2026-12-10T10:00:00.000Z", ...more });
const recordOf = (more, snapshot) => nextRecord(null, factsOf(more, snapshot)).record;

// ---------------------------------------------------------------- which file is a project's

test("a project finds its own record: by its id, its first commit, its folder", () => {
  const records = [{ id: "a", project: "Shop", commit: "c1", folder: "/work/shop" }, { id: "b", project: "Blog", commit: null, folder: "/work/blog" }];
  const at = (here, copied) => matchProject(records, { id: null, commit: null, project: "Shop", folder: "/elsewhere", ...here }, copied);
  assert.equal(at({ id: "a", project: "Shop, renamed", folder: "/moved" }), "a", "renamed or moved, it's still itself");
  assert.equal(at({ commit: "c1" }), "a", "a clone without the id");
  assert.equal(at({ commit: "c1", project: "Another app" }), null, "another project started from the same repository");
  assert.equal(at({ project: "Blog", folder: "/work/blog" }), "b", "no git and no id: the folder");
  assert.equal(at({ commit: "c9", folder: "/work/shop" }), null, "a new project in an old one's folder");
  assert.equal(at({ id: "a", project: "Shop two", commit: "c2" }, true), null, "a copied folder that became another project gets its own");
  assert.equal(at({ id: "gone" }), "gone", "taken out and still being built: back under its own name");
});

test("a finished build stays as it was finished, also when its plan grows", () => {
  const half = nextRecord(null, factsOf({}, snapshotOf({ placed: 3 })));
  assert.equal(half.record.finished, null);
  assert.equal(half.record.startedAt, "2026-12-01T10:00:00.000Z", "it started with its first piece");
  assert.equal(half.fresh, false);

  const done = nextRecord(half.record, factsOf({ at: "2026-12-12T10:00:00.000Z" }));
  assert.equal(done.fresh, true, "new in the collection, once");
  assert.equal(done.record.finished.at, "2026-12-12T10:00:00.000Z");
  assert.equal(done.record.now, null);

  const again = nextRecord(done.record, factsOf({ at: "2026-12-13T10:00:00.000Z" }));
  assert.deepEqual([again.changed, again.fresh], [false, false], "nothing new: nothing written");

  const grown = nextRecord(done.record, factsOf({ at: "2026-12-14T10:00:00.000Z" }, snapshotOf({ counts: [3, 4, 5], placed: 8 })));
  assert.equal(grown.record.finished.total, 7, "the picture it was finished with");
  assert.equal(grown.record.now.total, 12);
  assert.equal(summaryOf(grown.record).finishedAt, "2026-12-12T10:00:00.000Z");
  const bigger = nextRecord(grown.record, factsOf({ at: "2026-12-20T10:00:00.000Z" }, snapshotOf({ counts: [3, 4, 5] })));
  assert.equal(bigger.fresh, false, "it was already in the collection");
  assert.deepEqual([bigger.record.finished.at, bigger.record.finished.grewAt, bigger.record.finished.total], ["2026-12-12T10:00:00.000Z", "2026-12-20T10:00:00.000Z", 12]);
});

test("the models seen at work add up", () => {
  const first = recordOf();
  const { record } = nextRecord(first, factsOf({ crew: { bram: { seen: [{ provider: "codex", model: "gpt-6-codex" }, { provider: "claude", model: "opus" }], set: null }, toma: { seen: [], set: { provider: "claude", model: "sonnet" } } } }));
  const by = Object.fromEntries(buildersOf(record).map((b) => [b.who, b.models.map((m) => m.label)]));
  assert.deepEqual(by.bram, ["Opus", "GPT-6 Codex"]);
  assert.deepEqual(by.toma, ["Sonnet"], "nobody was seen: what its file says");
  assert.deepEqual(by.mira, []);
});

test("a build knows its place, also one from before the places were connected", () => {
  const there = recordOf({ place: "harbor" }, snapshotOf({ biome: "sand", placed: 2 }));
  assert.equal(there.place, "harbor", "where the project is, whatever it was drawn for");
  assert.deepEqual([summaryOf(there).place, summaryOf(there).biome], ["harbor", "harbor"]);
  assert.equal(drawingOf(there).place, "harbor");
  assert.equal(recordOf({}, snapshotOf({ biome: "sand" })).place, "sand", "nobody said: the place in the drawing");

  const { place: _, ...old } = recordOf({}, snapshotOf({ biome: "snow" }));
  const read = readRecord(JSON.stringify(old), "one");
  assert.deepEqual([read.place, summaryOf(read).place, drawingOf(read).place], ["snow", "snow", "snow"]);
  for (const place of ["../x", "Sand", "", 7, null, {}]) assert.equal(readRecord(JSON.stringify({ ...old, place }), "one").place, "snow", `${place} isn't a place`);
  assert.equal(drawingOf({ ...old, place: "constructor" }).place, "snow", "nor is a word that only looks like one");

  const moved = nextRecord(there, factsOf({ place: "orbit" }, snapshotOf({ biome: "sand", placed: 2 })));
  assert.deepEqual([moved.changed, moved.record.place], [true, "orbit"], "a project that moves takes its build along");
});

test("a build is drawn as far as it is, and one that can't be read isn't", () => {
  const [half, whole] = [drawingOf(recordOf({}, snapshotOf({ placed: 3 }))), drawingOf(recordOf())];
  assert.deepEqual([half.finished, whole.finished], [false, true]);
  assert.deepEqual([half.picture.w, half.picture.h], [whole.picture.w, whole.picture.h]);
  assert.notDeepEqual(half.picture.data, whole.picture.data);
  assert.equal(drawingOf(null), null);
  assert.equal(drawingOf({ ...recordOf(), finished: { ...snapshotOf(), blueprint: { name: "no" } } }), null);
});

test("a file somebody broke isn't a build", () => {
  const good = JSON.stringify(recordOf());
  assert.ok(readRecord(good, "one"));
  for (const bad of ["", "{", "null", "[]", good.replace('"version":1', '"version":2'), good.replace('"project":"One"', '"project":4'), JSON.stringify({ ...JSON.parse(good), finished: { blueprint: 1 } })]) assert.equal(readRecord(bad, "one"), null);
  assert.equal(readRecord(good, "two"), null, "the name and the id go together");
  for (const id of ["a", "beta-books-042bd75b"]) assert.ok(isBuildId(id));
  for (const id of ["", "../x", "A", "a/b", "-a", "a".repeat(65), null]) assert.ok(!isBuildId(id));
  assert.equal(buildsFolder({ LOXPER_BUILDS: scratch }), scratch);
});

// ---------------------------------------------------------------- the folder

function projectIn(folder, root, { commit = null } = {}) {
  mkdirSync(join(root, ".loxper", "world"), { recursive: true });
  const file = join(root, ".loxper", "world", "build.json");
  return createBuilds({
    folder,
    root,
    firstCommit: async () => commit,
    writeAtomic: async (to, data) => (mkdirSync(dirname(to), { recursive: true }), writeFileSync(`${to}.tmp`, data), renameSync(`${to}.tmp`, to)),
    readId: async () => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).id : null),
    writeId: async (id) => writeFileSync(file, JSON.stringify({ id })),
  });
}
const factsFor = (project, more, snapshot) => {
  const { id, commit, folder, at, ...facts } = factsOf({ project, ...more }, snapshot);
  return facts;
};

test("every project is in the collection once: from elsewhere, copied, cloned, renamed, deleted", async () => {
  const folder = join(scratch, "kept");
  const roots = ["shop", "blog", "shop-copy", "shop-clone"].map((name) => join(scratch, "work", name));
  const picture = () => finishedPicture(snapshotOf().blueprint);
  const shop = projectIn(folder, roots[0], { commit: "c1" });
  assert.equal(await shop.get("nothing"), null);
  assert.deepEqual((await shop.list("Shop")).builds, [], "no folder yet, and no error");
  const first = await shop.record(factsFor("Shop", {}, snapshotOf({ placed: 2 })), picture);
  assert.deepEqual([first.finished, first.fresh], [false, false]);
  assert.deepEqual(readdirSync(folder), [`${first.id}.json`], "no picture before it's finished");
  // two windows of the game at the same moment
  const both = await Promise.all([shop.record(factsFor("Shop"), picture), shop.record(factsFor("Shop"), picture)]);
  assert.deepEqual(both.map((r) => r.fresh), [true, false], "it arrives once");
  assert.deepEqual(readFileSync(join(folder, `${first.id}.png`)).subarray(1, 4).toString(), "PNG");

  const blog = projectIn(folder, roots[1], { commit: "c2" });
  const other = await blog.record(factsFor("Blog", {}, snapshotOf({ seed: 9, placed: 1 })), picture);
  const seen = (await blog.list("Blog")).builds;
  assert.deepEqual(seen.map((b) => [b.project, Boolean(b.finishedAt), b.here]).sort(), [["Blog", false, true], ["Shop", true, false]]);

  cpSync(roots[0], roots[2], { recursive: true }); // the whole folder, with its id
  assert.equal((await projectIn(folder, roots[2], { commit: "c1" }).record(factsFor("Shop"), picture)).id, first.id);
  assert.equal((await projectIn(folder, roots[3], { commit: "c1" }).record(factsFor("Shop"), picture)).id, first.id, "a clone");
  for (const root of roots.slice(2)) rmSync(root, { recursive: true });
  assert.equal((await projectIn(folder, roots[0], { commit: "c1" }).record(factsFor("Shop, renamed"), picture)).id, first.id);
  assert.equal(readdirSync(folder).filter((name) => name.endsWith(".json")).length, 2);

  rmSync(roots[0], { recursive: true });
  const left = await blog.get(first.id);
  assert.equal(left.finished.total, 7, "its project is deleted, the build is here");
  assert.equal(left.gone, true);
  assert.ok(!("folder" in left) && !("commit" in left), "where it was stays on the server");

  assert.equal(await blog.remove(other.id), "here", "the one you're in would come straight back");
  assert.equal(await blog.remove("../../etc"), "unknown");
  assert.equal(await blog.remove(first.id), "gone");
  assert.deepEqual(readdirSync(folder), [`${other.id}.json`]);
});

test("files that don't belong don't stop the collection", async () => {
  const folder = join(scratch, "messy");
  mkdirSync(folder);
  writeFileSync(join(folder, "broken.json"), "{");
  writeFileSync(join(folder, "Notes of mine.json"), "{}");
  mkdirSync(join(folder, "folder.json"));
  const here = projectIn(folder, join(scratch, "work", "messy"));
  const { id } = await here.record(factsFor("Messy"), () => finishedPicture(snapshotOf().blueprint));
  assert.deepEqual((await here.list("Messy")).builds.map((b) => b.id), [id]);
});

// ---------------------------------------------------------------- pictures

test("the PNG holds exactly the picture's pixels", () => {
  const data = new Uint32Array([0xff0000ff, 0xff00ff00, 0x00000000, 0xffff0000, 0x80ffffff, 0xff123456]);
  const png = encodePng({ w: 3, h: 2, data }, 2);
  const chunks = {};
  for (let at = 8; at < png.length; ) {
    const size = png.readUInt32BE(at);
    const type = png.toString("latin1", at + 4, at + 8);
    chunks[type] = png.subarray(at + 8, at + 8 + size);
    let c = 0xffffffff;
    for (const byte of png.subarray(at + 4, at + 8 + size)) for (let k = 0, x = (c ^ byte) & 255; k < 8; k += 1) (x = x & 1 ? 0xedb88320 ^ (x >>> 1) : x >>> 1), k === 7 && (c = x ^ (c >>> 8));
    assert.equal(png.readUInt32BE(at + 8 + size), (c ^ 0xffffffff) >>> 0, `${type}'s checksum`);
    at += size + 12;
  }
  assert.deepEqual([chunks.IHDR.readUInt32BE(0), chunks.IHDR.readUInt32BE(4)], [6, 4]);
  const raw = zlib.inflateSync(chunks.IDAT);
  for (let y = 0; y < 4; y += 1) for (let x = 0; x < 6; x += 1) assert.equal(raw.readUInt32LE(y * 25 + 1 + x * 4), data[(y >> 1) * 3 + (x >> 1)] >>> 0);
});

test("a picture is made smaller by whole steps, and keeps its lines", () => {
  const { blueprint } = validateBlueprint(randomBlueprint(4));
  const cut = cutPieces(blueprint, planOf({ milestones: milestones([4, 4]) }));
  const ghost = buildPicture(cut, { status: () => "missing" });
  for (const [w, h] of [[400, 300], [130, 90], [60, 40]]) {
    const small = fitPicture(ghost, w, h);
    assert.ok(small.w <= w && small.h <= h && small.w > 0, `${w}×${h}: ${small.w}×${small.h}`);
    const lines = small.data.filter((c) => c).length;
    assert.ok(lines > small.w, "the drawing is still there");
  }
  assert.equal(fitPicture(ghost, 400, 300).w, ghost.w, "never bigger than it is");
});

test("a build stands in the place it was made in: nine places, all different", () => {
  const seen = new Set();
  for (const biome of BIOME_NAMES) for (const [w, h] of [[118, 78], [320, 184], [640, 360]]) {
    const s = gridSurface(w, h);
    paintScene(s, biome, h - 20);
    assert.ok(s.data.every((c) => c >>> 24 === 255), `${biome} ${w}×${h}: no holes`);
    paintPlinth(s, biome, w / 2, h - 20, w / 2, 4);
    if (w === 320) seen.add(Buffer.from(s.data.buffer).toString("base64"));
  }
  assert.equal(seen.size, 9);
  const s = gridSurface(100, 60);
  paintScene(s, "nowhere", 50);
  paintPaper(s);
  assert.ok(s.data.every((c) => c >>> 24 === 255));
});

// ---------------------------------------------------------------- the screen

const wait = () => new Promise((resolve) => setImmediate(resolve));
async function screen(records, { reduced = false, fail = null } = {}) {
  const kept = new Map(records.map((r) => [r.id, r]));
  const log = { said: [], sounds: [], files: [], removed: [] };
  let t = 0;
  const collection = createCollection({
    api: {
      builds: async () => {
        if (fail) throw fail;
        return { builds: [...kept.values()].map((r) => summaryOf(r, "here")), folder: "~/x" };
      },
      build: async (id) => kept.get(id) ?? null,
      removeBuild: async (id) => (log.removed.push(id), kept.delete(id)),
    },
    biome: () => "neon",
    time: () => t,
    reduced: () => reduced,
    sound: (name) => log.sounds.push(name),
    say: (text) => log.said.push(text),
    saveFile: async (surface, scale, name) => log.files.push([surface.w * scale, surface.h * scale, name]),
  });
  const surface = gridSurface(VIEW.w, VIEW.h);
  const paint = async (frames = 1) => {
    for (let i = 0; i < frames; i += 1) {
      surface.data.fill(0);
      collection.paint(surface, (t += 0.1));
      await wait();
    }
    return surface;
  };
  return { collection, log, paint, surface, kept, at: (time) => (t = time) };
}
const some = () => [
  recordOf({ id: "old", project: "Old", at: "2026-10-01T10:00:00.000Z" }),
  recordOf({ id: "here", project: "This one" }, snapshotOf({ seed: 8, placed: 2, counts: [2, 2, 0], biome: "orbit" })),
  recordOf({ id: "new", project: "New", at: "2026-12-05T10:00:00.000Z" }, snapshotOf({ seed: 12, biome: "snow" })),
  recordOf({ id: "third", project: "Third", at: "2026-11-05T10:00:00.000Z" }, snapshotOf({ seed: 14, biome: "rust" })),
];

test("the finished ones hang first, the newest in front, then what's still on paper", () => {
  assert.deepEqual(inOrder(some().map((r) => summaryOf(r))).map((b) => b.id), ["new", "third", "old", "here"]);
  assert.equal(summaryOf(some()[1]).unplanned, 1, "a milestone without tasks: why 4 of 4 isn't finished");
  assert.equal(dateText("2026-12-05T10:00:00.000Z"), "5 Dec 2026");
  for (const nothing of [null, undefined, "", "soon"]) assert.equal(dateText(nothing), "", "no date, no 1970");
  assert.equal(daysText("2026-12-05T10:00:00.000Z", "2026-12-05T18:00:00.000Z"), "one day");
  assert.equal(daysText("2026-12-05T10:00:00.000Z", "2026-12-08T09:00:00.000Z"), "4 days");
});

test("the keys walk the wall, open a build, save it and take it out only after a yes", async () => {
  const { collection, log, paint } = await screen(some());
  const { view, key } = collection;
  collection.open();
  await wait();
  await paint(8);
  assert.equal(view.builds.length, 4);
  assert.ok(key("ArrowRight") && view.cursor === 1);
  key("ArrowLeft"), key("ArrowLeft");
  assert.equal(view.cursor, 0, "it stops at the wall's end");
  key("Enter");
  assert.equal(view.open, "new");
  await paint(3);
  key("KeyP");
  await wait(), await wait();
  assert.equal(log.files.length, 1);
  assert.match(log.files[0][2], /^[a-z0-9-]+\.png$/);
  assert.ok(log.files[0][0] >= 1000, "big enough to send to somebody");
  assert.doesNotMatch(log.files[0][2], /new/, "the project's name isn't in the file's name");
  key("KeyX");
  assert.ok(view.asking);
  key("KeyP");
  assert.deepEqual([view.asking, log.files.length], [true, 1], "nothing else happens while it asks");
  assert.ok(collection.back() && !view.asking && view.open, "Esc keeps it");
  key("KeyX"), key("Enter");
  await wait(), await wait(), await wait();
  assert.deepEqual([log.removed, view.open, view.builds.length], [["new"], null, 3]);
  view.cursor = view.builds.findIndex((b) => b.here);
  key("Enter"), key("KeyX");
  assert.ok(!view.asking, "the project you're in stays");
  assert.ok(collection.back() && !collection.back(), "Esc: back to the wall, then out of it");
});

test("every state of the screen fills the picture, in every shape of window", async () => {
  const before = { ...VIEW };
  try {
    for (const [w, h] of [[427, 240], [350, 500], [280, 210], [640, 270]]) {
      Object.assign(VIEW, { w, h });
      for (const [records, options] of [[some(), {}], [[], {}], [some(), { fail: Object.assign(new Error("x"), { kind: "locked" }) }]]) {
        const { collection, paint, surface } = await screen(records, options);
        await paint();
        collection.open();
        await wait();
        await paint(6);
        const full = () => assert.ok(surface.data.every((c) => c >>> 24 === 255), `${w}×${h}: ${collection.view.status} ${collection.view.open}`);
        full();
        for (const at of collection.view.builds.keys()) {
          Object.assign(collection.view, { cursor: at, open: collection.view.builds[at].id });
          await paint(2);
          full();
        }
      }
    }
  } finally {
    Object.assign(VIEW, before);
  }
});

test("a drawing this version can't read is still a build in the list", async () => {
  const odd = recordOf({ id: "odd", project: "From tomorrow" });
  odd.finished.blueprint = { version: 99, name: "Tomorrow's" };
  const { collection, paint } = await screen([odd]);
  collection.open();
  await wait();
  await paint(3);
  collection.key("Enter");
  await paint(3);
  collection.key("KeyP");
  await wait();
  assert.equal(collection.view.builds[0].name, "Tomorrow's");
});

test("a finished build flies in once, when nothing else is on the screen", async () => {
  for (const reduced of [false, true]) {
    const { collection, log, surface, at } = await screen(some(), { reduced });
    const show = (t, free) => (at(t), collection.paintArrival(surface, t, free));
    await collection.arrive("nobody");
    show(0, true);
    assert.equal(collection.arriving(), false);
    await collection.arrive("new");
    show(1, false);
    await wait();
    show(2, false);
    assert.equal(collection.arriving(), false, "it waits for the banner");
    for (let t = 3; t < 7.5; t += 0.05) show(t, true);
    assert.equal(collection.arriving(), false, "and then it's gone");
    assert.deepEqual(log.sounds, ["collect"]);
    assert.equal(log.said.length, 1);
  }
});

// ---------------------------------------------------------------- the real server

async function serve(args, builds) {
  const child = spawn(process.execPath, [join(APP, "server.mjs"), ...args, "--port", String(20000 + Math.floor(Math.random() * 30000))], { env: { ...process.env, LOXPER_BUILDS: builds }, stdio: ["ignore", "pipe", "pipe"] });
  children.add(child);
  let out = "";
  const [, port, key] = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no address: ${out}`)), 8000);
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (data) => {
      out += data;
      const found = /127\.0\.0\.1:(\d+)\/#k=([\w-]+)/.exec(out);
      if (found) (clearTimeout(timer), resolve(found));
    });
  });
  const url = `http://127.0.0.1:${port}`;
  const { token } = await (await fetch(`${url}/api/session`, { headers: { "x-loxper-key": key } })).json();
  const call = async (method, path, body, headers = { "x-loxper-key": key, "x-loxper-token": token }) => {
    const response = await fetch(url + path, { method, headers, body: body && JSON.stringify(body) });
    return { status: response.status, body: await response.json().catch(() => null) };
  };
  return { call };
}

test("the server keeps a real project's build and nothing from the example", async () => {
  const builds = join(scratch, "served");
  const root = join(scratch, "work", "served");
  cpSync(join(APP, "plan", "example"), root, { recursive: true });
  try {
    execFileSync("git", ["init", "-q", root]);
  } catch {
    // without git the project is known by its id and its folder
  }
  const [live, example] = await Promise.all([serve(["--root", root], builds), serve(["--example"], builds)]);
  const blueprint = randomBlueprint(6);
  for (const headers of [{}, { "x-loxper-token": "wrong" }]) for (const [method, path] of [["GET", "/api/builds"], ["PUT", "/api/builds"], ["GET", "/api/builds/one"], ["DELETE", "/api/builds/one"]]) assert.equal((await live.call(method, path, method === "PUT" ? {} : undefined, headers)).status, 403, `${method} ${path}`);

  assert.deepEqual((await example.call("PUT", "/api/builds", { blueprint, biome: "sand" })).body, { ok: true, kept: false });
  assert.ok(!existsSync(builds), "the example leaves nothing behind");
  assert.equal((await live.call("PUT", "/api/builds", { blueprint: { name: "no" } })).status, 400);

  const { body: kept } = await live.call("PUT", "/api/builds", { blueprint, biome: "sand", placed: 99, complete: true });
  assert.deepEqual([kept.kept, kept.finished, kept.fresh], [true, false, false], "how far it is comes from the project, not from the page");
  const { body: list } = await example.call("GET", "/api/builds");
  assert.deepEqual(list.builds.map((b) => [b.id, b.placed, b.here]), [[kept.id, 0, false]], "seen from another project");
  const { body: whole } = await example.call("GET", `/api/builds/${kept.id}`);
  assert.equal(whole.now.blueprint.name, blueprint.name);
  assert.deepEqual([list.builds[0].place, whole.place], ["sand", "sand"], "nobody chose: where the page says it stands");
  for (const answer of [list.builds[0], whole]) assert.ok(!("folder" in answer) && !("commit" in answer) && !JSON.stringify(answer).includes(root), "where it is on the disk stays here");
  assert.equal((await live.call("PUT", "/api/place", { place: "harbor" })).status, 200);
  assert.equal((await live.call("PUT", "/api/builds", { blueprint, biome: "sand" })).body.id, kept.id);
  assert.equal((await example.call("GET", "/api/builds")).body.builds[0].place, "harbor", "the owner's choice wins, and the others see it moved");
  assert.equal((await live.call("DELETE", `/api/builds/${kept.id}`)).status, 409);
  assert.equal((await example.call("DELETE", `/api/builds/${kept.id}`)).status, 200);
  assert.equal((await example.call("GET", `/api/builds/${kept.id}`)).status, 404);
  assert.deepEqual(readdirSync(builds), []);
});

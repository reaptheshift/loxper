// Loxper world: the collection. What you built, across projects, lives once per computer in ~/.loxper/builds (or where
// LOXPER_BUILDS says), so it's there from every project and stays when a project is deleted. One project is one file,
// <id>.json, and a finished one also has its picture, <id>.png. A project that isn't finished keeps how far it is. `place`
// is where in the world it's built: every place can be another project's home.
//
// Which file is this project's: the id it was given (.loxper/world/build.json), else the same first commit and name (a
// clone, or a second copy of the folder), else the same folder and name. So no project is in here twice.

import { randomBytes } from "node:crypto";
import { mkdir, readFile, readdir, realpath, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";

export const buildsFolder = (env = process.env) => (env.LOXPER_BUILDS ? path.resolve(env.LOXPER_BUILDS) : path.join(os.homedir(), ".loxper", "builds"));
export const isBuildId = (id) => typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id);

const MOST = 500; // files read; nobody has that many projects
const BIGGEST = 6 * 1024 * 1024;
const PICTURE_SCALE = 4;
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isDate = (value) => typeof value === "string" && !Number.isNaN(Date.parse(value));

// ---------------------------------------------------------------- one record

const cleanSnapshot = (value) => (isObject(value) && isObject(value.blueprint) && Array.isArray(value.plan) && isObject(value.pieces) && Number.isInteger(value.placed) && Number.isInteger(value.total) && Array.isArray(value.milestones) ? value : null);

// Where it's built now. Records from before the places were connected only know it from their drawings; the page checks
// that there is such a place.
const isPlace = (value) => typeof value === "string" && /^[a-z]{2,20}$/.test(value);
const placeOf = ({ place, now, finished }) => [place, now?.biome, finished?.biome].find(isPlace) ?? null;

// A file's text → its record, or null. Another version of Loxper, or a hand, may have written it.
export function readRecord(text, id) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(value) || value.version !== 1 || value.id !== id || typeof value.project !== "string") return null;
  const finished = cleanSnapshot(value.finished);
  const now = cleanSnapshot(value.now);
  if (!finished && !now) return null;
  return { ...value, place: placeOf({ place: value.place, now, finished }), finished: finished && { ...finished, at: isDate(finished.at) ? finished.at : value.updatedAt }, now, crew: isObject(value.crew) ? value.crew : {} };
}

// Which record is this project's? here: { id, commit, project, folder }. copied: another folder still has the same id.
export function matchProject(records, here, copied = false) {
  const own = here.id ? records.find((r) => r.id === here.id) : null;
  if (own && !(copied && own.project !== here.project)) return own.id;
  const same = (r) => r.project === here.project;
  const twin = records.find((r) => here.commit && r.commit === here.commit && same(r)) ?? records.find((r) => r.folder === here.folder && same(r) && !(r.commit && here.commit));
  if (twin) return twin.id;
  return own ? null : here.id ?? null; // taken out of the collection: it comes back under its own name
}

// Every tool and model seen at work, per robot, the newest last; `set` is what the agent files say.
function mergeCrew(before, crew) {
  const out = {};
  for (const who of new Set([...Object.keys(before ?? {}), ...Object.keys(crew)])) {
    const seen = [...(Array.isArray(before?.[who]?.seen) ? before[who].seen : [])];
    for (const one of crew[who]?.seen ?? []) if (!seen.some((s) => s.provider === one.provider && s.model === one.model)) seen.push({ provider: one.provider, model: one.model ?? null });
    out[who] = { seen: seen.slice(-5), set: crew[who]?.set ?? before?.[who]?.set ?? null };
  }
  return out;
}

// The record after what's true now. A finished build stays as it was finished, also when the plan grows after it; it
// changes only when every piece of the bigger plan is in place again.
export function nextRecord(before, { id, project, commit, folder, place = null, owner, crew, snapshot, complete, at }) {
  const record = {
    version: 1,
    id,
    project,
    commit: commit ?? before?.commit ?? null,
    folder,
    place: isPlace(place) ? place : placeOf({ now: snapshot }) ?? before?.place ?? null,
    owner: owner ?? before?.owner ?? null,
    crew: mergeCrew(before?.crew, crew),
    startedAt: before?.startedAt ?? snapshot.since ?? at,
    updatedAt: at,
    finished: before?.finished ?? null,
    now: complete ? null : snapshot,
  };
  if (complete) {
    const grew = before?.finished && snapshot.total > before.finished.total;
    record.finished = { ...snapshot, at: before?.finished?.at ?? at, ...(grew ? { grewAt: at } : before?.finished?.grewAt ? { grewAt: before.finished.grewAt } : {}) };
  }
  const same = before && JSON.stringify({ ...before, updatedAt: "" }) === JSON.stringify({ ...record, updatedAt: "" });
  return { record: same ? before : record, changed: !same, fresh: complete && !before?.finished };
}

// What the page's list needs, without the drawing.
export function summaryOf(record, here = null) {
  const shown = record.finished ?? record.now;
  const { blueprint } = shown;
  return {
    id: record.id,
    project: record.project,
    name: String(blueprint.name ?? "The build").slice(0, 48),
    what: String(blueprint.what ?? "").slice(0, 160),
    kind: blueprint.kind ?? null,
    place: placeOf(record),
    biome: placeOf(record), // the same: what the page asked for before there was a place
    startedAt: record.startedAt,
    updatedAt: record.updatedAt,
    finishedAt: record.finished?.at ?? null,
    placed: (record.now ?? shown).placed,
    total: (record.now ?? shown).total,
    milestones: shown.milestones.length,
    unplanned: record.finished ? 0 : shown.milestones.filter((m) => !m.total).length,
    here: record.id === here,
  };
}

// ---------------------------------------------------------------- the picture

// { w, h, data } with one 0xAABBGGRR number per pixel (as gridSurface packs them) → a PNG, every pixel `scale` big.
export function encodePng({ w, h, data }, scale = 1) {
  const wide = w * scale;
  const rows = [];
  for (let y = 0; y < h; y += 1) {
    const row = Buffer.alloc(wide * 4 + 1);
    for (let x = 0; x < w; x += 1) for (let k = 0; k < scale; k += 1) row.writeUInt32LE(data[y * w + x] >>> 0, 1 + (x * scale + k) * 4);
    for (let k = 0; k < scale; k += 1) rows.push(row);
  }
  const chunk = (type, body) => {
    const named = Buffer.concat([Buffer.from(type, "latin1"), body]);
    const out = Buffer.alloc(named.length + 8);
    out.writeUInt32BE(body.length, 0);
    named.copy(out, 4);
    out.writeUInt32BE(sum(named), named.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(wide, 0);
  head.writeUInt32BE(h * scale, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}
// zlib.crc32 is newer than the oldest Node this runs on
function sum(data) {
  if (zlib.crc32) return zlib.crc32(data);
  let c = 0xffffffff;
  for (const byte of data) {
    c ^= byte;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

// ---------------------------------------------------------------- the folder

// writeAtomic(filePath, data, mode): a temp file and a rename. readId/writeId: this project's id. firstCommit(): the
// repository's first commit, or null.
export function createBuilds({ folder = buildsFolder(), root, writeAtomic, readId, writeId, firstCommit = async () => null }) {
  const known = new Map(); // file → { stamp, record }: only what changed is read again
  let mine; // this project's id, once it's known
  let queue = Promise.resolve();
  let commit;
  const shortFolder = folder.startsWith(os.homedir()) ? folder.replace(os.homedir(), "~") : folder;

  async function readAll() {
    let names = [];
    try {
      names = (await readdir(folder)).filter((name) => name.endsWith(".json") && isBuildId(name.slice(0, -5))).sort().slice(0, MOST);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    for (const name of known.keys()) if (!names.includes(name)) known.delete(name);
    await Promise.all(names.map(async (name) => {
      const filePath = path.join(folder, name);
      const info = await stat(filePath).catch(() => null);
      const stamp = info?.isFile() && info.size <= BIGGEST ? `${info.mtimeMs}:${info.size}` : null;
      if (!stamp) return void known.delete(name);
      if (known.get(name)?.stamp === stamp) return;
      known.set(name, { stamp, record: readRecord(await readFile(filePath, "utf8").catch(() => ""), name.slice(0, -5)) });
    }));
    return names.map((name) => known.get(name)?.record).filter(Boolean);
  }

  const exists = async (target) => Boolean(await stat(target).catch(() => null));

  async function whoIsHere(records, project) {
    const [real, id] = [await realpath(root).catch(() => root), await readId()];
    commit ??= (await firstCommit().catch(() => null)) ?? null;
    const here = { id: isBuildId(id) ? id : null, commit, project, folder: real };
    const own = records.find((r) => r.id === here.id);
    let copied = false;
    if (own && own.folder !== real && typeof own.folder === "string") {
      const other = await readFile(path.join(own.folder, ".loxper", "world", "build.json"), "utf8").catch(() => "");
      copied = other.includes(`"${own.id}"`);
    }
    return { here, id: matchProject(records, here, copied) };
  }

  const inOrder = (job) => {
    const next = queue.then(job, job);
    queue = next.catch(() => {});
    return next;
  };

  return {
    folder,
    async list(project) {
      const records = await readAll();
      mine ??= (await whoIsHere(records, project)).id;
      const builds = records.map((record) => summaryOf(record, mine));
      return { builds, folder: shortFolder };
    },
    async get(id) {
      const record = isBuildId(id) ? (await readAll()).find((r) => r.id === id) : null;
      if (!record) return null;
      const { commit: _, folder: where, ...open } = record; // where it was on the disk is nobody's business
      return { ...open, gone: !(await exists(where)) };
    },
    // facts: { project, place, owner, crew, snapshot, complete } → { id, finished, fresh }
    record: (facts, picture) => inOrder(async () => {
      const records = await readAll();
      const { here, id: found } = await whoIsHere(records, facts.project);
      const slug = facts.project.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
      const id = found ?? `${slug || "build"}-${randomBytes(4).toString("hex")}`;
      const before = records.find((r) => r.id === id) ?? null;
      const { record, changed, fresh } = nextRecord(before, { ...facts, id, commit: here.commit, folder: here.folder, at: new Date().toISOString() });
      if (changed) {
        await mkdir(folder, { recursive: true, mode: 0o700 });
        const file = path.join(folder, `${id}.json`);
        await writeAtomic(file, JSON.stringify(record), 0o600);
        const image = path.join(folder, `${id}.png`);
        const repainted = JSON.stringify(record.finished?.blueprint) !== JSON.stringify(before?.finished?.blueprint);
        if (record.finished && picture && (repainted || !(await exists(image)))) await writeAtomic(image, encodePng(picture(), PICTURE_SCALE), 0o600);
      }
      if (id !== here.id) await writeId(id).catch(() => {}); // a project we can't write to is found by its commit or folder
      mine = id;
      return { id, finished: Boolean(record.finished) && !record.now, fresh };
    }),
    // Takes one out. The project we're in would come back at once, so it stays.
    remove: (id) => inOrder(async () => {
      if (id === mine) return "here";
      if (!isBuildId(id) || !(await exists(path.join(folder, `${id}.json`)))) return "unknown";
      await rm(path.join(folder, `${id}.json`), { force: true });
      await rm(path.join(folder, `${id}.png`), { force: true });
      return "gone";
    }),
  };
}

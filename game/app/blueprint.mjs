#!/usr/bin/env node
// The project's big build, for the agents that draw it: checks docs/plan/blueprint.json, makes a picture of it, shows
// the format and makes random ones. Node 20 or newer, built-in modules only.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { BIOMES, BIOME_NAMES } from "./city-kit.js";
import { gridSurface } from "./world-art.js";
import { BLUEPRINT_GUIDE, blueprintText, cutPieces, paintBlueprintSheet, paintBuild, planOf, validateBlueprint } from "./build-blueprint.js";
import { BUILD_KINDS, randomBlueprint } from "./build-library.js";

const DEFAULT_FILE = "docs/plan/blueprint.json";
const HELP = `The project's big build (${DEFAULT_FILE}).

  loxper-game blueprint guide                                 the format, with an example
  loxper-game blueprint check [file]                          what's wrong with it, or "ok" (exit code 1 on errors)
  loxper-game blueprint preview [file] --out x.png [--scale 3]  a picture of the finished build
  loxper-game blueprint preview [file] --out x.png --sheet    the blueprint sheet: each milestone's part of it
  loxper-game blueprint list                                  the kinds the world can make by itself
  loxper-game blueprint random [--seed n] [--kind k] [--scene s]  one of those, as JSON
`;

class Problem extends Error {}

const { values, positionals } = (() => {
  try {
    return parseArgs({
      allowPositionals: true,
      options: { out: { type: "string" }, scale: { type: "string" }, sheet: { type: "boolean" }, seed: { type: "string" }, kind: { type: "string" }, scene: { type: "string" }, help: { type: "boolean", short: "h" } },
    });
  } catch (error) {
    console.error(`${error.message}\n\n${HELP}`);
    process.exit(2);
  }
})();

const whole = (name, fallback, min, max) => {
  if (values[name] === undefined) return fallback;
  const n = Number(values[name]);
  if (!Number.isInteger(n) || n < min || n > max) throw new Problem(`--${name}: a whole number from ${min} to ${max}`);
  return n;
};

async function readBlueprint(file) {
  let source;
  try {
    source = await readFile(path.resolve(file), "utf8");
  } catch (error) {
    throw new Problem(error.code === "ENOENT" ? `${file} doesn't exist. \`guide\` explains how to write one.` : `${file} can't be read (${error.code ?? error.message})`);
  }
  return validateBlueprint(source);
}

// The project's plan, when the command runs inside one: which milestones need a part.
async function readPlan() {
  try {
    const { buildState } = await import("./plan-state.mjs");
    const state = await buildState(process.cwd());
    return planOf(state);
  } catch {
    return [];
  }
}
// Where the owner chose to build, in the game's menu; null when they haven't.
async function chosenPlace() {
  try {
    const { place } = JSON.parse(await readFile(path.join(process.cwd(), ".loxper", "world", "place.json"), "utf8"));
    return BIOME_NAMES.includes(place) ? place : null;
  } catch {
    return null;
  }
}
// Without a plan: the milestones the drawing itself names, so the sheet still shows who builds what.
const planFromParts = (blueprint) => [...new Set(blueprint.parts.map((part) => part.milestone).filter(Boolean))].sort().map((id) => ({ id, title: blueprint.parts.find((part) => part.milestone === id).name, objectives: [], taskIds: [] }));

async function check(file) {
  const { ok, errors, warnings, blueprint } = await readBlueprint(file);
  const plan = await readPlan();
  const known = new Set(plan.map((milestone) => milestone.id.toUpperCase()));
  const used = new Set((blueprint?.parts ?? []).map((part) => part.milestone).filter(Boolean));
  if (known.size) {
    for (const id of used) if (!known.has(id)) warnings.push(`${id} is not in the plan (it has ${[...known].join(", ")}): its parts go to another milestone.`);
    for (const id of known) if (!used.has(id)) warnings.push(`${id} has no part of its own: the world gives it a share of the others. Set "milestone": "${id}" on at least one part.`);
  }
  const place = await chosenPlace();
  if (blueprint && place && blueprint.scene !== place) warnings.push(`The owner chose to build in "${place}" (${BIOMES[place].label}): set "scene": "${place}".`);
  for (const error of errors) console.error(`error: ${error}`);
  for (const warning of warnings) console.log(`look at this: ${warning}`);
  if (!ok) {
    console.error(`\n${errors.length} error${errors.length === 1 ? "" : "s"} in ${file}`);
    process.exitCode = 1;
    return;
  }
  console.log(`ok: "${blueprint.name}", ${blueprint.what}, ${blueprint.size.join("×")}, ${blueprint.parts.length} parts`);
  const owners = [...new Set([...known, ...used])].sort();
  for (const id of owners) {
    const parts = blueprint.parts.filter((part) => part.milestone === id).map((part) => part.name);
    console.log(`  ${id}: ${parts.join(", ") || "no part yet"}`);
  }
  const free = blueprint.parts.filter((part) => !part.milestone).map((part) => part.name);
  if (free.length) console.log(`  no milestone: ${free.join(", ")}`);
}

async function preview(file) {
  if (!values.out) throw new Problem("preview needs --out <file.png>");
  const { errors, blueprint } = await readBlueprint(file);
  if (!blueprint) throw new Problem(`Nothing to draw:\n${errors.join("\n")}`);
  const plan = await readPlan();
  const scale = whole("scale", values.sheet ? 2 : 3, 1, 8);
  let surface;
  if (values.sheet) {
    surface = gridSurface(480, 270);
    paintBlueprintSheet(surface, blueprint, cutPieces(blueprint, plan.length ? plan : planFromParts(blueprint)), { status: () => "missing" });
  } else {
    // On its own ground, with a little air around it.
    const [w, h] = blueprint.size;
    const biome = BIOMES[blueprint.scene] ?? BIOMES.meadow;
    surface = gridSurface(w + 24, h + 24);
    surface.rect(0, 0, w + 24, h + 24, biome.ground[0]);
    surface.rect(0, h + 10, w + 24, 14, biome.plaza[0]);
    surface.rect(0, h + 10, w + 24, 1, biome.plaza[2]);
    const all = cutPieces(blueprint, [{ id: "all", title: "all", objectives: [], taskIds: ["all"] }]);
    const picture = gridSurface(w, h);
    paintBuild(picture, all, { status: () => "done", t: 0.6 });
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const color = picture.get(x, y);
      if (color) surface.px(x + 12, y + 12, color);
    }
  }
  const out = path.resolve(values.out);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, surface.toPNG(scale));
  if (errors.length) console.log(`Drawn without what's wrong in it (${errors.length} error${errors.length === 1 ? "" : "s"}, see \`check\`).`);
  console.log(`${values.out}: ${surface.w * scale}×${surface.h * scale}`);
}

function random() {
  if (values.kind !== undefined && !BUILD_KINDS[values.kind]) throw new Problem(`--kind: "${values.kind}" is not one of ${Object.keys(BUILD_KINDS).join(", ")}`);
  if (values.scene !== undefined && !BIOME_NAMES.includes(values.scene)) throw new Problem(`--scene: "${values.scene}" is not one of ${BIOME_NAMES.join(", ")}`);
  const seed = whole("seed", Math.floor(Math.random() * 1e9), 0, 4294967295);
  process.stdout.write(blueprintText(randomBlueprint(seed, { kind: values.kind, scene: values.scene })));
}

const [command, file = DEFAULT_FILE] = positionals;
try {
  if (values.help || !command) console.log(HELP);
  else if (command === "guide") {
    const place = await chosenPlace();
    console.log(BLUEPRINT_GUIDE);
    if (place) console.log(`\nThe owner chose where it's built: ${BIOMES[place].label}. Draw something that belongs there, with "scene": "${place}".`);
  }
  else if (command === "check") await check(file);
  else if (command === "preview") await preview(file);
  else if (command === "random") random();
  else if (command === "list") for (const [id, { label, scenes }] of Object.entries(BUILD_KINDS)) console.log(`${id.padEnd(12)} ${label.padEnd(18)} ${scenes.join(", ")}`);
  else throw new Problem(`"${command}" is not a command.\n\n${HELP}`);
} catch (error) {
  if (!(error instanceof Problem)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}

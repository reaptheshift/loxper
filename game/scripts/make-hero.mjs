// The README hero (../workflow/assets/loxper.png): a real corner of the game, with the example plan, a build that's
// half done, the crew at work and the owner bringing the next piece. Everything is drawn by the page's own painters.
// Run: node scripts/make-hero.mjs [environment] [build]
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const APP = fileURLToPath(new URL("../app/", import.meta.url));
const load = (name) => import(pathToFileURL(APP + name));
const A = await load("world-art.js");
const { buildWorld } = await load("world-model.js");
const { paintCityRect } = await load("city-ground.js");
const { propDrawable } = await load("city-props.js");
const { buildingDrawable } = await load("city-houses.js");
const { siteDrawables, thingDrawable, lotDrawables } = await load("city-things.js");
const { cutPieces, planOf, paintBuild, paintPiece, paintBuildOverlay } = await load("build-blueprint.js");
const { randomBlueprint } = await load("build-library.js");
const { paintCharacter, paintCharacterPortrait, normalizeCharacter, carryPoint } = await load("player-art.js");
const { createVehicle, vehicleDrawables } = await load("vehicles.js");
const { buildState } = await load("plan-state.mjs");
const { withDemoTasks } = await load("world-sim.js");
const HERE = dirname(fileURLToPath(import.meta.url));

const [biome = "neon", kind = "locomotive", out_] = process.argv.slice(2);
const W = 600, H = 372, SKY = 62, T = 1.3;
const state = withDemoTasks(await buildState(join(APP, "plan", "example"), { example: true }));
const world = buildWorld(state, null, { biome });
const { site } = world;
const blueprint = randomBlueprint(11, { kind, scene: biome });
const cut = cutPieces(blueprint, planOf(state));
const order = [...cut.pieces.values()].sort((a, b) => b.cy - a.cy).map((p) => p.taskId);
const done = new Set(order.slice(0, Math.floor(order.length * 0.64)));
const next = order[done.size];
const status = (id) => (done.has(id) ? "done" : "missing");

// where the picture is taken: the site a little left of the middle
const cx = Math.round(site.x + site.w / 2 - W / 2) + 6;
const cy = Math.round(site.y + site.h - H + 58);
const s = A.gridSurface(W, H);
paintCityRect(s, world, cx, cy, W, H);

const out = [];
const add = (d) => d && (Array.isArray(d) ? d.forEach(add) : out.push(d));
for (const p of world.props) add(propDrawable(p, world, T));
for (const b of world.buildings) add(buildingDrawable(b, world, T));
for (const thing of world.things) add(thingDrawable(thing, world, { t: T }));
for (const yard of world.yards) for (const lot of yard.lots) add(lotDrawables(lot, world, { status: "DONE", kind: "piece", piece: cut.pieces.get(lot.taskId), at: "placed" }, T));
add(siteDrawables(world, { crane: null, complete: false, name: blueprint.name, placed: done.size, total: order.length }, T));
const bx = site.build.x + Math.round((site.build.w - cut.w) / 2);
const by = site.build.y + site.build.h - cut.h;
out.push({ key: null, x: bx - 8, y: by - 8, w: cut.w + 16, h: cut.h + 16, sortY: 0, layer: 0.5, paint: (g) => paintBuild(A.offsetSurface(g, bx, by), cut, { status, highlight: null, t: T }) });
out.push({ key: null, x: bx - 8, y: by - 8, w: cut.w + 16, h: cut.h + 16, sortY: 0, layer: 0.52, paint: (g) => paintBuildOverlay(A.offsetSurface(g, bx, by), cut, { status, highlight: next, close: true, t: T }) });

// the people in it: feet in site px
const apron = site.y + site.h - 34;
const tags = [];
const robot = (key, frame, x, y, label, color, flipX = false) => {
  const r = A.ROBOTS[key];
  out.push({ key: null, x: x - r.w, y: y - r.h, w: r.w * 2, h: r.h + 2, sortY: y, layer: 1, paint: (g) => {
    g.rect(x - Math.floor(r.w / 2) + 2, y - 1, r.w - 4, 2, A.withAlpha(A.OUTLINE, 0.35));
    A.paintRobot(g, key, frame, x - Math.floor(r.w / 2), y - r.h, { flipX });
  } });
  tags.push([x, y - r.h - 10, label, color]);
};
const owner = normalizeCharacter({ skin: "#d9a074", eyes: "#4a3426", hair: { style: "short", color: "#3a2416" }, beard: { style: "trimmed", color: "#3a2416" }, top: { style: "hoodie", color: "#3d7bd9", accent: "#ffffff" }, bottom: { style: "trousers", color: "#2b2b36" }, shoes: "#f6e6c8" });
const you = { x: site.x + 146, y: apron - 2 };
const piece = cut.pieces.get(next);
out.push({ key: null, x: you.x - 40, y: you.y - 96, w: 80, h: 100, sortY: you.y, layer: 1.2, paint: (g) => {
  g.rect(you.x - 5, you.y - 1, 10, 2, A.withAlpha(A.OUTLINE, 0.35));
  paintCharacter(g, owner, { pose: "carry", dir: "down", step: 0 }, you.x - 8, you.y - 24);
  const at = carryPoint(you.x, you.y);
  const k = Math.min(1, 40 / Math.max(piece.w, piece.h));
  paintPiece(g, piece, Math.round(at.x - (piece.w * k) / 2), Math.round(at.y - piece.h * k), { max: 40 });
} });
tags.push([you.x + 22, you.y - 12, "YOU", "#f6e6c8"]);
robot("bram", "work", site.x + 34, apron + 2, "RADE", "#ff9a1a");
robot("toma", "work", site.x + 214, apron + 2, "TOMA", "#2DD4BF");
robot("nixie", "work", site.x + 92, apron + 24, "VIDA", "#b48ae6");
robot("mendel", "work", site.x + 262, apron + 24, "SPASA", "#e2443f", true);
const hauler = createVehicle("hauler", { x: site.x + site.bay?.w ? site.bay.x + 58 : site.x + 330, y: site.bay.y + 26, dir: 0 });
add(vehicleDrawables(hauler, { biome, t: T, rider: null, load: order.slice(done.size + 1, done.size + 5).map((id) => cut.pieces.get(id)), piece: null }));

out.sort((a, b) => a.layer - b.layer || a.sortY - b.sortY);
const view = A.offsetSurface(s, -cx, -cy);
for (const d of out) {
  if (d.x > cx + W || d.y > cy + H || d.x + d.w < cx || d.y + d.h < cy) continue;
  d.paint(d.key === null ? view : A.offsetSurface(s, d.x - cx, d.y - cy));
}

// ---- the title in the dark above the roofs, lit from the top like the CLI's
for (let y = 0; y < SKY + 26; y += 1) {
  const k = y < SKY ? 1 : 1 - (y - SKY) / 26;
  for (let x = 0; x < W; x += 1) if (k >= 1 || ((x * 7 + y * 13) % 16) / 16 < k) s.px(x, y, y < SKY - 8 ? "#16121f" : "#16121fdd");
}
const G = {
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
};
const TCOL = ["#fff1a8", "#ffe07a", "#ffcf4d", "#f5b53a", "#e89b2c", "#d4801f", "#b8661a"];
const C = 5;
const word = "LOXPER";
const tx0 = Math.round((W - (word.length * 6 - 1) * C) / 2), ty0 = 8;
const cells = [];
[...word].forEach((ch, i) => G[ch].forEach((line, r) => [...line].forEach((v, c) => v === "#" && cells.push([tx0 + (i * 6 + c) * C, ty0 + r * C, r]))));
for (const [x, y] of cells) s.rect(x + C, y + C, C, C, "#2a1408");
for (const [x, y] of cells) s.rect(x, y + C, C, C, "#5a2e0c");
for (const [x, y, r] of cells) s.rect(x, y, C, C, TCOL[r]);
const sub = "spec-driven agentic development";
A.text(s, sub, Math.round((W - A.textWidth(sub)) / 2), ty0 + 7 * C + 9, "#b9a7d9", { shadow: "#16121f" });

for (const [x, y, label, color] of tags) A.paintTag(s, x - cx, y - cy, label, color);
const say = (key, text, color, options) => {
  const [x, y] = tags.find((t) => t[2] === key);
  A.paintBubble(s, x - cx, y - cy - 3, text, color, options);
};
say("RADE", "Built.", "#ff9a1a");
say("TOMA", "Seen. It holds.", "#2DD4BF");

// ---- the talk bar: Sveta to you
A.box(s, 8, H - 46, W - 16, 40, "#16121f", "#f6e6c8");
A.box(s, 13, H - 42, 32, 32, "#2b2b36", "#d9a13a");
A.sprite({ px: (x, y, c) => s.rect(14 + x * 2, H - 41 + y * 2, 2, 2, c), rect: () => {} }, A.portrait("mira").slice(0, 15), A.ROBOTS.mira.colors, 0, 0);
A.text(s, "SVETA", 54, H - 40, "#d9a13a", { font: "3x5" });
A.text(s, `${blueprint.name}: ${done.size} of ${order.length} pieces in place. The next one is in your hands.`, 54, H - 30, "#f6e6c8", { maxWidth: W - 120 });
A.box(s, W - 45, H - 42, 32, 32, "#2b2b36", "#93a1b2");
paintCharacterPortrait(A.offsetSurface(s, W - 45, H - 42), owner, 0, 0, 32);

const file = out_ ?? join(HERE, "..", "..", "workflow", "assets", "loxper.png");
writeFileSync(file, s.toPNG(3));
console.log(`wrote ${file}`);

// Loxper world: the collection (C): everything you've built, across projects, as pictures on a wall. A finished build
// stands in the place it was made in; one that isn't finished hangs as its blueprint, as far as it is. The server keeps
// them (game-builds.mjs). Painting and state only: the page hands in what it needs (hooks).

import { VIEW, OUTLINE, INK, BIOMES, ROBOTS, box, gridSurface, hashString, mix, noise, outlinedText, paintRobot, sprite, text, textWidth, withAlpha, wrapText } from "./world-art.js";
import { buildPicture, cutPieces, finishedPicture, fitPicture, paintPicture, paintBuildOverlay, validateBlueprint } from "./build-blueprint.js";
import { paintPaper, paintPlinth, paintScene } from "./build-scenes.js";
import { lightIn, litPicture, sceneByHour } from "./atlas-light.js";
import { softer } from "./journey-light.js";
import { modelOf } from "./model-badges.js";
import { idleStep, paintCharacter } from "./player-art.js";
import { dressFor } from "./folk-wear.js";

const GOLD = "#ffcf4d";
const DIM = "#93a1b2";
const LINE = "#8fb8ea";
const SMALL = { font: "3x5" };
const CARD = { w: 148, h: 110 }; // the one that flies in; on the wall they are as big as fits (wallOf)
const LEAST = { w: 126, h: 104 }; // a build of the usual size then still shows at half its size
const PLATE = 22; // the frame's name and date
const GAP = 6;
const TOP = 23;
const PANEL = 172;
const NAMES = { bram: "Rade", toma: "Toma", mira: "Sveta", nixie: "Vida", mendel: "Spasa" };
const ROW = ["bram", "toma", "mira", "you", "nixie", "mendel"];
const PERSON = { rows: ["..kkkkk..", ".kaaaaak.", ".kaaaaak.", ".kaaaaak.", "..kaaak..", ".kaaaaak.", "kaaaaaaak", "kaaaaaaak", "kkkkkkkkk"], colors: { k: OUTLINE, a: "#fff1a8" } };
const POSTER = { w: 320, h: 212, ground: 152 };

// ---------------------------------------------------------------- words

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function dateText(iso) {
  const d = new Date(iso ?? NaN);
  return Number.isNaN(d.getTime()) ? "" : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
export function daysText(from, to) {
  const day = (iso) => Math.floor(new Date(iso).setHours(12, 0, 0, 0) / 86400000);
  const n = day(to) - day(from) + 1;
  return n > 1 ? `${n} days` : "one day";
}
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// What fits in `most` px, with "…" for the rest.
function short(str, most, font = "5x7") {
  if (textWidth(str, font) <= most) return str;
  let out = str;
  while (out && textWidth(`${out}…`, font) > most) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}
// The finished ones first, the newest in front; then the ones still being built, the last touched in front.
export const inOrder = (builds) => [...builds].sort((a, b) => Boolean(b.finishedAt) - Boolean(a.finishedAt) || String(b.finishedAt ?? b.updatedAt).localeCompare(String(a.finishedAt ?? a.updatedAt)));

// Who built it, on what: what was seen at work, else what the agent files say. → [{ who, models: [modelOf()…] }]
export function buildersOf(record) {
  return ["mira", "bram", "toma", "nixie", "mendel"].map((who) => {
    const { seen = [], set = null } = record.crew?.[who] ?? {};
    const models = (seen.length ? seen : set ? [set] : []).map((m) => modelOf(m));
    return { who, models: models.filter((m, i) => models.findIndex((o) => o.label === m.label && o.tool === m.tool) === i) };
  });
}

// ---------------------------------------------------------------- pictures

const shownOf = (record) => record.finished ?? record.now;
const placeOf = (record, snapshot) => [record.place, snapshot.biome].find((place) => Object.hasOwn(BIOMES, place ?? "")) ?? "meadow";

// What's needed to draw a record, worked out once: { finished, blueprint, place, picture, cut, status } or null when this
// version can't read the drawing. The page puts another project's build on the free plot with it.
export function drawingOf(record) {
  if (!record || !shownOf(record)) return null;
  const snapshot = shownOf(record);
  const { blueprint, errors } = validateBlueprint(snapshot.blueprint);
  if (!blueprint || errors.length) return null;
  const finished = Boolean(record.finished);
  if (finished) return { finished, blueprint, place: placeOf(record, snapshot), picture: finishedPicture(blueprint) };
  const cut = cutPieces(blueprint, snapshot.plan);
  const status = (id) => ({ d: "done", p: "primer" })[snapshot.pieces[id]] ?? "missing";
  return { finished, blueprint, place: placeOf(record, snapshot), picture: buildPicture(cut, { status }), cut, status };
}

// A frame's inside: the build in its place (or the place alone, without a picture), or its blueprint. floor: how much
// ground is seen; hour: in the light of that hour there, else as by day.
export function paintSmall(drawing, w, h, floor = 6, hour = null) {
  const g = gridSurface(w, h);
  const ground = h - floor;
  if (!drawing) {
    paintPaper(g);
    return g;
  }
  const scene = () => (hour === null ? paintScene(g, drawing.place, ground) : sceneByHour(g, drawing.place, hour, (s) => paintScene(s, drawing.place, ground)));
  if (!drawing.picture) {
    scene();
    return g;
  }
  let picture = fitPicture(drawing.picture, w - 6, ground);
  const x = Math.round((w - picture.w) / 2);
  if (drawing.finished) {
    scene();
    const stone = hour === null ? g : gridSurface(w, h);
    paintPlinth(stone, drawing.place, w / 2, ground, Math.min(w - 4, picture.w + 10), 3);
    if (stone !== g) {
      const light = lightIn(drawing.place, hour);
      light.grade = softer(light.grade, 0.4 * light.dark); // somebody has put a lamp in front of it
      litPicture(stone, light).data.forEach((value, i) => value && (g.data[i] = value));
      picture = litPicture(picture, light);
    }
    paintPicture(g, picture, x, ground - picture.h);
  } else {
    paintPaper(g);
    paintPicture(g, picture, x, Math.round((h - picture.h) / 2));
  }
  return g;
}

function paintCard(build, drawing, { w: wide, h: high } = CARD) {
  const g = gridSurface(wide, high);
  const done = Boolean(build.finishedAt);
  const rim = done ? GOLD : LINE;
  g.rect(0, 0, wide, high, OUTLINE);
  g.rect(1, 1, wide - 2, high - 2, rim);
  g.rect(1, high - 2, wide - 2, 1, mix(rim, "#5a3a12", 0.5));
  g.rect(wide - 2, 1, 1, high - 2, mix(rim, "#5a3a12", 0.4));
  g.rect(3, 3, wide - 6, high - 6, OUTLINE);
  const y = high - PLATE - 4;
  paintPicture(g, paintSmall(drawing, wide - 8, y - 5), 4, 4);
  g.rect(4, y, wide - 8, PLATE, done ? "#2a2130" : "#16294f");
  text(g, short(build.name, wide - 16), 8, y + 3, done ? "#fff1a8" : "#dbeeff");
  const right = done ? dateText(build.finishedAt).toUpperCase() : `${build.placed}/${build.total}${build.unplanned ? "+" : ""}`;
  text(g, right, wide - 8 - textWidth(right, "3x5"), y + 14, done ? GOLD : "#6ff0dc", SMALL);
  text(g, short(build.project.toUpperCase(), wide - 24 - textWidth(right, "3x5"), "3x5"), 8, y + 14, DIM, SMALL);
  if (build.here) {
    const w = textWidth("YOU ARE HERE", "3x5") + 6;
    box(g, 6, 6, w, 9, "#fff1a8", OUTLINE);
    text(g, "YOU ARE HERE", 9, 8, OUTLINE, SMALL);
  }
  return g;
}

// The wall they hang on, in the colours of the place the owner is in: boards, a rail, the floor.
function paintWall(s, biome) {
  const { wall, plaza, accent, night } = BIOMES[biome] ?? BIOMES.meadow;
  const base = mix(wall[1], "#1a1424", night ? 0.45 : 0.66);
  s.rect(0, 0, s.w, s.h, base);
  for (let x = 0; x < s.w; x += 24) {
    s.rect(x, 0, 1, s.h, mix(base, "#000000", 0.26));
    s.rect(x + 1, 0, 1, s.h, mix(base, "#ffffff", 0.06));
  }
  for (let i = 0; i < s.w / 3; i += 1) s.rect(Math.floor(noise(i, 2, 4) * s.w), Math.floor(noise(i, 5, 6) * s.h), 1, 2 + Math.floor(noise(i, 7, 1) * 9), mix(base, "#000000", 0.14));
  s.rect(0, TOP - 5, s.w, 2, mix(base, "#000000", 0.4));
  s.rect(0, TOP - 5, s.w, 1, mix(accent, base, 0.35));
  s.rect(0, s.h - 9, s.w, 9, mix(plaza[1], "#1a1424", 0.6));
  s.rect(0, s.h - 9, s.w, 1, mix(plaza[0], "#1a1424", 0.3));
}

// ---------------------------------------------------------------- small pieces of the screen

// [["P", "save the picture"], …] in one line from x; answers how wide it is.
function keysLine(s, keys, x, y, paint = true) {
  const x0 = x;
  for (const [key, label] of keys) {
    const w = textWidth(key, "3x5") + 6;
    if (paint) {
      box(s, x, y, w, 9, "#fff1a8", OUTLINE);
      text(s, key, x + 3, y + 2, OUTLINE, SMALL);
      text(s, label.toUpperCase(), x + w + 3, y + 2, INK, SMALL);
    }
    x += w + 3 + textWidth(label.toUpperCase(), "3x5") + 8;
  }
  return x - x0 - 8;
}
function tick(s, x, y, color = "#4ADE80") {
  for (const [dx, dy] of [[0, 2], [1, 3], [2, 4], [3, 3], [4, 2], [5, 1]]) s.rect(x + dx, y + dy - 1, 1, 2, color);
}

// The owner and the crew in front of the build. `still`: nobody moves.
function paintCrew(s, record, place, cx, floor, t, still) {
  const step = 25;
  ROW.forEach((who, i) => {
    const x = Math.round(cx + (i - (ROW.length - 1) / 2) * step);
    const beat = still ? 0 : t + i * 1.7;
    s.rect(x - 6, floor - 1, 12, 2, withAlpha(OUTLINE, 0.45));
    if (who === "you") return paintCharacter(s, dressFor(place, record.owner?.character), { dir: "down", pose: still || beat % 9 > 1.2 ? "stand" : "cheer", step: still ? 0 : idleStep(beat) }, x - 8, floor - 24);
    const robot = ROBOTS[who];
    paintRobot(s, who, still ? "rest" : beat % 5 < 0.15 ? "blink" : Math.floor(beat * 1.1) % 2 ? "breathe" : "rest", Math.round(x - robot.w / 2), floor - robot.h, {});
  });
}

// ---------------------------------------------------------------- the screen

// hooks: api { builds, build, removeBuild } · biome() · demo() · time() · reduced() · sound(name) · say(text): for screen
// readers · saveFile(surface, scale, name) → a promise
export function createCollection(hooks) {
  const view = { status: "new", builds: [], folder: "", error: "", cursor: 0, open: null, asking: false, note: null };
  const records = new Map(); // id → { updatedAt, record, drawing, card } | { updatedAt, loading | failed }
  let still = null; // { key, picture }: the screen without what moves
  let arrival = null; // { build, born }: a finished build on its way in

  // How many frames fit, and how big they are then.
  function wallOf() {
    const fit = (room, least, most) => {
      const n = Math.max(1, Math.floor((room + GAP) / (least + GAP)));
      return [n, Math.min(most, Math.floor((room - (n - 1) * GAP) / n))];
    };
    const [cols, w] = fit(VIEW.w - 14, LEAST.w, 160);
    const [rows, h] = fit(VIEW.h - TOP - 2, LEAST.h, 118);
    return { cols, rows, w, h };
  }
  const current = () => view.builds[view.cursor] ?? null;
  const tell = (what, tone = "good") => {
    view.note = { text: what, tone, born: hooks.time() };
    hooks.say(what);
  };

  async function refresh() {
    try {
      const { builds = [], folder = "" } = (await hooks.api.builds()) ?? {};
      const at = current()?.id;
      Object.assign(view, { status: "ready", builds: inOrder(builds), folder });
      const again = view.builds.findIndex((b) => b.id === at);
      view.cursor = again >= 0 ? again : Math.max(0, Math.min(view.cursor, view.builds.length - 1));
      if (view.open && !view.builds.some((b) => b.id === view.open)) view.open = null;
    } catch (error) {
      Object.assign(view, { status: "error", error: error?.kind === "locked" ? "Open the game with the address in your terminal, the one that ends in #k=…, to see your collection." : "The server didn't answer, so I can't show your collection right now." });
    }
  }

  function open() {
    Object.assign(view, { open: null, asking: false, note: null });
    void refresh().then(() => hooks.say(view.builds.length ? `Your collection: ${count(view.builds.length, "build")}.` : "Your collection is empty."));
  }

  // One whole record, asked for once and again when it changed.
  function recordFor(build) {
    let kept = records.get(build.id);
    if (kept?.updatedAt !== build.updatedAt) {
      kept = { updatedAt: build.updatedAt, loading: true };
      records.set(build.id, kept);
      hooks.api.build(build.id).then(
        (record) => Object.assign(kept, { loading: false, record: record && shownOf(record) ? record : null, failed: !record }),
        () => Object.assign(kept, { loading: false, failed: true }),
      );
    }
    return kept;
  }
  const known = (kept) => {
    if (kept.record && kept.drawing === undefined) kept.drawing = drawingOf(kept.record);
    return kept;
  };

  // -------------------------------------------------------------- keys; true when the key was for this screen

  function back() {
    if (view.asking) view.asking = false;
    else if (view.open) view.open = null;
    else return false;
    hooks.sound("back");
    return true;
  }

  function key(code) {
    const n = view.builds.length;
    const turn = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: view.open ? -1 : -wallOf().cols, ArrowDown: view.open ? 1 : wallOf().cols }[code];
    if (view.asking) {
      if (code === "Enter" || code === "Space") void takeOut();
      else if (code === "KeyX" || turn) view.asking = false;
      return true;
    }
    if (turn && n) {
      const to = view.cursor + turn;
      if (view.open) view.cursor = (to + n) % n;
      else if (to >= 0 && to < n) view.cursor = to;
      else if (turn > 1 && Math.floor(view.cursor / turn) < Math.floor((n - 1) / turn)) view.cursor = n - 1;
      if (view.open) view.open = current().id;
      hooks.say(`${current().name}, ${current().project}`);
      return true;
    }
    if (code === "Enter" || code === "Space") {
      if (!n) return true;
      if (view.open) back();
      else {
        view.open = current().id;
        hooks.sound("open");
      }
      return true;
    }
    if (code === "KeyP" && view.open) return void savePicture(), true;
    if (code === "KeyX" && view.open) {
      if (current().here) tell("That's the project you're in, so it stays.", "warn");
      else view.asking = true;
      return true;
    }
    return false;
  }

  async function takeOut() {
    const build = current();
    view.asking = false;
    try {
      await hooks.api.removeBuild(build.id);
      records.delete(build.id);
      view.open = null;
      hooks.sound("drop");
      await refresh();
      tell(`${build.name} is out of your collection.`, "warn");
    } catch (error) {
      tell(error?.message || "That didn't work. Try again.", "warn");
    }
  }

  async function savePicture() {
    const kept = known(recordFor(current()));
    if (!kept.drawing) return;
    const { name, project } = current();
    const slug = name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "build";
    try {
      await hooks.saveFile(poster(kept.record, kept.drawing), 4, `${slug}.png`);
      hooks.sound("place");
      tell(`Saved as ${slug}.png, in your downloads.${project ? " The project's name isn't on it." : ""}`);
    } catch {
      tell("The browser didn't let me save the picture.", "warn");
    }
  }

  // -------------------------------------------------------------- painting

  function paintGrid(s, t) {
    const { cols, rows, ...size } = wallOf();
    const wide = cols * size.w + (cols - 1) * GAP;
    const left = Math.round((s.w - wide) / 2);
    const row = Math.floor(view.cursor / cols);
    const from = Math.max(0, Math.min(row - Math.floor(rows / 2), Math.ceil(view.builds.length / cols) - rows));
    const seen = view.builds.slice(from * cols, (from + rows + 1) * cols);
    // one drawing a frame: a wall full of new ones never holds the picture up
    let drew = false;
    const cards = seen.map((build) => {
      const kept = recordFor(build);
      const face = JSON.stringify([build, size]);
      if (!kept.loading && kept.face !== face && !drew) {
        drew = true;
        Object.assign(known(kept), { face, card: paintCard(build, kept.drawing, size) });
      }
      return kept.card?.w === size.w && kept.card.h === size.h ? kept.card : null;
    });
    const key = `${s.w}x${s.h}:${hooks.biome()}:${from}:${cards.map((c, i) => (c ? `${seen[i].id}${records.get(seen[i].id).face.length}${seen[i].updatedAt}` : "-")).join()}:${hashString(JSON.stringify(view.builds)).toString(36)}`;
    if (still?.key !== key) {
      const g = gridSurface(s.w, s.h);
      paintWall(g, hooks.biome());
      outlinedText(g, "Your collection", 9, 6, "#fff1a8", OUTLINE);
      const done = view.builds.filter((b) => b.finishedAt);
      const sum = [count(done.length, "build"), done.length && count(done.reduce((n, b) => n + b.milestones, 0), "milestone"), done.length && count(done.reduce((n, b) => n + b.total, 0), "piece"), view.builds.length > done.length && `${view.builds.length - done.length} on paper`].filter(Boolean).join(" · ").toUpperCase();
      const help = [["ENTER", "closer"], ["C", "back"]];
      const helpWide = keysLine(g, help, 0, 0, false);
      keysLine(g, help, s.w - 8 - helpWide, 5);
      if (view.builds.length) text(g, short(sum, s.w - 130 - helpWide, "3x5"), 20 + textWidth("Your collection"), 8, INK, SMALL);
      seen.forEach((build, i) => {
        const x = left + (i % cols) * (size.w + GAP);
        const y = TOP + Math.floor(i / cols) * (size.h + GAP);
        g.rect(x + 2, y + 2, size.w, size.h, withAlpha("#000000", 0.34));
        if (cards[i]) paintPicture(g, cards[i], x, y);
        else {
          box(g, x, y, size.w, size.h, "#1b1730", OUTLINE);
          text(g, short(build.name, size.w - 16), x + 8, y + size.h - PLATE - 1, DIM);
        }
      });
      still = { key, picture: g };
    }
    s.data.set(still.picture.data);
    const x = left + (view.cursor % cols) * (size.w + GAP);
    const y = TOP + (row - from) * (size.h + GAP);
    const glow = hooks.reduced() || Math.floor(t * 3) % 2 ? "#ffffff" : "#fff1a8";
    for (const [rx, ry, rw, rh] of [[-2, -2, size.w + 4, 2], [-2, size.h, size.w + 4, 2], [-2, 0, 2, size.h], [size.w, 0, 2, size.h]]) s.rect(x + rx, y + ry, rw, rh, glow);
    for (const [on, ay, dy] of [[from > 0, TOP - 1, -1], [(from + rows) * cols < view.builds.length, s.h - 6, 1]]) if (on) for (let k = 0; k < 4; k += 1) s.rect(Math.round(s.w / 2) - 3 + k, ay + dy * k, 7 - k * 2, 1, "#fff1a8");
  }

  function paintEmpty(s) {
    paintWall(s, hooks.biome());
    outlinedText(s, "Your collection", 9, 6, "#fff1a8", OUTLINE);
    const wide = keysLine(s, [["C", "back"]], 0, 0, false);
    keysLine(s, [["C", "back"]], s.w - 8 - wide, 5);
    const w = Math.min(s.w - 24, 260);
    const y = Math.round(s.h / 2) - 52;
    const frame = gridSurface(CARD.w, 84);
    paintPaper(frame);
    const fx = Math.round((s.w - CARD.w) / 2);
    if (view.status !== "new") {
      box(s, fx - 3, y - 3, CARD.w + 6, 90, LINE);
      paintPicture(s, frame, fx, y);
      outlinedText(s, "?", Math.round(s.w / 2) - 2, y + 38, "#dbeeff", OUTLINE);
    }
    const words = { new: "One moment…", error: view.error, ready: "Nothing here yet. Projects come here by themselves: as a blueprint while you build, as a finished picture when every piece is in place. They stay, also when a project is deleted." }[view.status];
    let ty = y + 96;
    for (const line of wrapText(words, "5x7", w)) {
      outlinedText(s, line, Math.round((s.w - textWidth(line)) / 2), ty, INK, OUTLINE);
      ty += 11;
    }
  }

  // The closer look: the build at its full size, and everything about it beside or under it.
  function layout(s) {
    const wide = s.w >= 420;
    const scene = wide ? { w: s.w - PANEL, h: s.h } : { w: s.w, h: Math.max(176, s.h - 156) };
    return { wide, scene, ground: scene.h - (wide ? 58 : 34), panel: wide ? { x: s.w - PANEL, y: 0, w: PANEL, h: s.h } : { x: 0, y: scene.h, w: s.w, h: s.h - scene.h } };
  }

  function paintCloser(s, t) {
    const build = current();
    const kept = known(recordFor(build));
    const { wide, scene, ground, panel } = layout(s);
    const { record, drawing } = kept;
    const key = `closer:${build.id}:${JSON.stringify(build)}:${s.w}x${s.h}:${Boolean(drawing)}`;
    if (still?.key !== key) {
      const g = gridSurface(s.w, s.h);
      const area = gridSurface(scene.w, scene.h);
      if (!drawing || !drawing.finished) paintPaper(area);
      else paintScene(area, drawing.place, ground);
      if (drawing) {
        const { picture } = drawing;
        const x = Math.round((scene.w - picture.w) / 2);
        if (drawing.finished) paintPlinth(area, drawing.place, scene.w / 2, ground, Math.min(scene.w - 6, picture.w + 18), 8);
        paintPicture(area, picture, x, ground - picture.h);
        if (!drawing.finished) area.rect(x - 8, ground, picture.w + 16, 1, "#dbeeff");
      } else text(area, kept.loading ? "One moment…" : "This drawing can't be read here.", 20, Math.round(scene.h / 2), "#dbeeff");
      paintPicture(g, area, 0, 0);
      paintFacts(g, build, record, panel, wide);
      still = { key, picture: g };
    }
    s.data.set(still.picture.data);
    if (drawing?.finished) paintCrew(s, record, drawing.place, scene.w / 2, ground + (wide ? 36 : 28), t, hooks.reduced());
    else if (drawing) {
      const x = Math.round((scene.w - drawing.picture.w) / 2);
      const { cut, status } = drawing;
      const shifted = { ...s, w: s.w, h: s.h, px: (px, py, c) => s.px(px + x, py + ground - cut.h, c), rect: (px, py, w, h, c) => s.rect(px + x, py + ground - cut.h, w, h, c) };
      paintBuildOverlay(shifted, cut, { status, t: hooks.reduced() ? 0.25 : t });
      const bar = Math.min(200, scene.w - 40);
      const bx = Math.round((scene.w - bar) / 2);
      const { placed, total } = record.now;
      const more = build.unplanned ? `, ${count(build.unplanned, "MILESTONE")} STILL WITHOUT TASKS` : "";
      const label = `${placed} OF ${count(total, "PIECE")} IN PLACE${more}`.toUpperCase();
      text(s, label, Math.round((scene.w - textWidth(label, "3x5")) / 2), ground + 9, "#dbeeff", SMALL);
      s.rect(bx, ground + 17, bar, 3, "#0f2550");
      s.rect(bx, ground + 17, Math.round((bar * placed) / Math.max(1, total)), 3, "#6ff0dc");
    }
    const keys = view.asking ? [["ENTER", "yes, take it out"], ["ESC", "keep it"]] : [["P", "save the picture"], ...(build.here ? [] : [["X", "take out"]]), ...(view.builds.length > 1 ? [["← →", "next"]] : []), ["ESC", "back"]];
    if (view.asking) {
      const ask = `Take ${short(build.name, 120)} out for good?`;
      const w = textWidth(ask) + 16;
      const ax = Math.round((scene.w - w) / 2);
      box(s, ax, 8, w, 17, "#16121f", "#ffb54d");
      text(s, ask, ax + 8, 13, "#fff1a8");
    }
    const kw = keysLine(s, keys, 0, 0, false);
    const kx = Math.max(4, Math.round((scene.w - kw) / 2));
    const ky = wide ? s.h - 14 : 5;
    s.rect(kx - 4, ky - 3, kw + 8, 15, withAlpha(OUTLINE, 0.72));
    keysLine(s, keys, kx, ky);
  }

  function paintFacts(g, build, record, area, wide) {
    g.rect(area.x, area.y, area.w, area.h, "#1a1426");
    if (wide) g.rect(area.x, 0, 1, area.h, build.finishedAt ? GOLD : LINE);
    else g.rect(0, area.y, area.w, 1, build.finishedAt ? GOLD : LINE);
    const x = area.x + 9;
    const w = (wide ? area.w : Math.floor(area.w * 0.56)) - 17;
    let y = area.y + 9;
    for (const line of wrapText(build.name, "5x7", w).slice(0, 2)) text(g, line, x, y, "#fff1a8"), (y += 10);
    for (const line of wrapText(build.what, "5x7", w).slice(0, 2)) text(g, line, x, y, "#c3b5de"), (y += 10);
    y += 4;
    const fact = (name, value, color = INK) => {
      if (!value) return;
      text(g, name, x, y + 2, DIM, SMALL);
      text(g, short(String(value), w - 42), x + 42, y, color);
      y += 10;
    };
    fact("PROJECT", build.project);
    fact("STARTED", dateText(build.startedAt));
    if (build.finishedAt) fact("FINISHED", dateText(build.finishedAt), GOLD);
    if (record?.finished?.grewAt) fact("GREW", dateText(record.finished.grewAt));
    if (build.finishedAt) fact("IT TOOK", daysText(build.startedAt, record?.finished?.grewAt ?? build.finishedAt));
    else fact("LAST SEEN", dateText(build.updatedAt));
    fact("SIZE", `${count(shownOf(record ?? {})?.total ?? build.total, "piece")}, ${count(build.milestones, "milestone")}`);
    if (record?.finished && record.now) fact("NOW", `${record.now.placed} of ${record.now.total} in place`, "#6ff0dc");
    if (!record) return;

    const builders = buildersOf(record);
    const crewHigh = 12 + (builders.length + 1) * 11;
    const milestones = shownOf(record).milestones;
    if (wide) {
      const room = Math.floor((area.h - y - crewHigh - 22) / 9);
      const list = milestones.length > room ? milestones.slice(0, Math.max(0, room - 1)) : milestones;
      if (room > 1) {
        y += 5;
        for (const m of list) {
          if (m.total && m.placed === m.total) tick(g, x, y);
          else g.rect(x + 1, y + 2, 3, 1, DIM);
          const n = m.total ? `${m.placed}/${m.total}` : "NO TASKS YET";
          text(g, short(`${m.id} ${m.title}`.toUpperCase(), w - 14 - textWidth(n, "3x5"), "3x5"), x + 9, y, INK, SMALL);
          text(g, n, x + w - textWidth(n, "3x5"), y, DIM, SMALL);
          y += 9;
        }
        if (list.length < milestones.length) text(g, `AND ${milestones.length - list.length} MORE`, x + 9, y, DIM, SMALL);
      }
    }
    // who built it, on what
    const cx = wide ? x : area.x + Math.floor(area.w * 0.56);
    const cw = wide ? w : area.w - Math.floor(area.w * 0.56) - 8;
    let cy = wide ? area.h - crewHigh - 4 : area.y + 9;
    text(g, "BUILT BY", cx, cy, DIM, SMALL);
    cy += 10;
    text(g, short(record.owner?.name ?? "You", cw - 14), cx + 13, cy, "#fff1a8");
    sprite(g, PERSON.rows, PERSON.colors, cx, cy - 1);
    cy += 11;
    for (const { who, models } of builders) {
      if (models[0]) sprite(g, models[0].glyph, models[0].colors, cx, cy - 1);
      text(g, NAMES[who], cx + 13, cy, INK);
      const on = models.length ? models.map((m) => m.label).join(", ") : who === "mira" ? "your main session" : "";
      text(g, short(on.toUpperCase(), cw - 13 - 36, "3x5"), cx + 13 + 36, cy + 2, DIM, SMALL);
      cy += 11;
    }
  }

  // The file somebody keeps or shows to others: the build in its place with the crew, its name and the day. Not the
  // project's name: that may be a client's.
  function poster(record, drawing) {
    const g = gridSurface(POSTER.w, POSTER.h);
    const { picture } = drawing;
    const x = Math.round((POSTER.w - picture.w) / 2);
    const scene = gridSurface(POSTER.w, POSTER.h - 28);
    if (drawing.finished) {
      paintScene(scene, drawing.place, POSTER.ground);
      paintPlinth(scene, drawing.place, POSTER.w / 2, POSTER.ground, picture.w + 16, 6);
    } else {
      paintPaper(scene);
      scene.rect(x - 8, POSTER.ground, picture.w + 16, 1, "#dbeeff");
    }
    paintPicture(scene, picture, x, POSTER.ground - picture.h);
    if (drawing.finished) paintCrew(scene, record, drawing.place, POSTER.w / 2, POSTER.h - 31, 0, true);
    paintPicture(g, scene, 0, 0);
    const y = POSTER.h - 28;
    const rim = drawing.finished ? GOLD : LINE;
    g.rect(0, y, POSTER.w, 28, "#1a1426");
    g.rect(0, y, POSTER.w, 1, rim);
    text(g, short(drawing.blueprint.name, POSTER.w - 90), 9, y + 6, "#fff1a8");
    const snapshot = shownOf(record);
    const under = drawing.finished ? `${dateText(snapshot.at)} · ${count(snapshot.total, "piece")} · ${count(snapshot.milestones.length, "milestone")}` : `${snapshot.placed} of ${snapshot.total} pieces in place`;
    text(g, under.toUpperCase(), 9, y + 17, DIM, SMALL);
    const by = "BUILT WITH LOXPER";
    text(g, by, POSTER.w - 9 - textWidth(by, "3x5"), y + 17, rim, SMALL);
    return g;
  }

  function paint(s, t) {
    if (view.status !== "ready" || !view.builds.length) paintEmpty(s);
    else if (view.open) paintCloser(s, t);
    else paintGrid(s, t);
    if (view.note && t - view.note.born > 5) view.note = null;
    if (view.note) {
      const lines = wrapText(view.note.text, "5x7", Math.min(250, s.w - 40));
      const w = Math.max(...lines.map((line) => textWidth(line))) + 14;
      const x = view.open && s.w >= 420 ? Math.round((s.w - PANEL - w) / 2) : Math.round((s.w - w) / 2);
      const y = view.open ? 26 : s.h - 14 - lines.length * 10;
      box(s, x, y, w, lines.length * 10 + 6, "#16121f", view.note.tone === "warn" ? "#ffb54d" : "#4ADE80");
      lines.forEach((line, i) => text(s, line, x + 7, y + 4 + i * 10, INK));
    }
  }

  // -------------------------------------------------------------- a build that has just been finished

  // id: the record the server has just made. It's shown when nothing else is on the screen (see `next`).
  async function arrive(id) {
    await refresh();
    const build = view.builds.find((b) => b.id === id);
    if (build) arrival = { build, born: null };
  }

  // Every frame of the walk: `free` when nothing else covers the picture.
  function paintArrival(s, t, free) {
    if (!arrival) return;
    const kept = recordFor(arrival.build);
    if (kept.failed) arrival = null;
    if (!arrival || kept.loading) return;
    if (arrival.born === null) {
      if (!free) return;
      arrival.born = t;
      known(kept);
      arrival.card = paintCard({ ...arrival.build, here: false }, kept.drawing);
      hooks.sound("collect");
      hooks.say(`${arrival.build.name} is in your collection. C shows it.`);
    }
    const still = hooks.reduced();
    const age = t - arrival.born;
    const [land, stay, gone] = [0.5, 3.1, 3.9];
    if (age > gone) {
      arrival = null;
      return;
    }
    const cx = s.w / 2;
    const cy = s.h / 2 - 10;
    const drop = still ? 1 : Math.min(1, age / land);
    const ease = 1 - (1 - drop) ** 3;
    const leave = still ? 0 : Math.max(0, Math.min(1, (age - stay) / (gone - stay)));
    const k = (1 - leave) ** 1.6;
    // to the "C COLLECTION" at the top right
    const x = cx + (s.w - 24 - cx) * leave * leave;
    const y = -CARD.h + (cy + CARD.h) * ease + (9 - cy) * leave * leave;
    const veil = 0.55 * Math.min(1, age * 4) * (1 - leave);
    if (veil > 0.02) s.rect(0, 0, s.w, s.h, withAlpha("#0b0a12", veil));
    if (age > land && !leave) {
      const pulse = still ? 1 : 0.6 + 0.4 * Math.sin(age * 5);
      for (let r = 1; r <= 5; r += 1) for (const [rx, ry, rw, rh] of [[-r, -r, CARD.w + r * 2, 1], [-r, CARD.h + r - 1, CARD.w + r * 2, 1], [-r, 0, 1, CARD.h], [CARD.w + r - 1, 0, 1, CARD.h]]) s.rect(Math.round(x - CARD.w / 2) + rx, Math.round(y - CARD.h / 2) + ry, rw, rh, withAlpha(GOLD, (0.5 - r * 0.09) * pulse));
      const label = "NEW IN YOUR COLLECTION";
      outlinedText(s, label, Math.round(cx - textWidth(label) / 2), Math.round(cy + CARD.h / 2 + 11), "#fff1a8");
      if (!still) for (let i = 0; i < 22; i += 1) {
        const a = noise(i, 3, 5) * Math.PI * 2;
        const far = 60 + ((age - land) * (30 + noise(i, 5, 2) * 40)) % 70;
        s.rect(Math.round(cx + Math.cos(a) * far * 1.4), Math.round(cy + Math.sin(a) * far), i % 3 ? 1 : 2, i % 3 ? 1 : 2, withAlpha([GOLD, "#ff5fa2", "#6ff0dc", "#4ADE80"][i % 4], 0.9 * (1 - (far - 60) / 70)));
      }
    }
    paintScaled(s, arrival.card, x, y, k);
  }

  return { view, open, key, back, paint, refresh, arrive, paintArrival, arriving: () => Boolean(arrival && arrival.born !== null), poster: (record) => poster(record, drawingOf(record)) };
}

// A picture around (cx, cy), k of its size, in whole pixels.
function paintScaled(s, picture, cx, cy, k) {
  const w = Math.round(picture.w * k);
  const h = Math.round(picture.h * k);
  const x0 = Math.round(cx - w / 2);
  const y0 = Math.round(cy - h / 2);
  for (let y = Math.max(0, -y0); y < h && y0 + y < s.h; y += 1) for (let x = Math.max(0, -x0); x < w && x0 + x < s.w; x += 1) {
    const color = picture.data[Math.floor(y / k) * picture.w + Math.floor(x / k)];
    if (color) s.data[(y0 + y) * s.w + x0 + x] = color;
  }
}

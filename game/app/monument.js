// Loxper world: the monuments that grow in the night city. Three pads, on each a design of its own, piece by piece from
// the ground up: somebody brings a load from the stack to the front of the pad, the crane lifts it, and it clicks into
// place. The crew goes on slowly by itself, the owner makes it quick. Finished, its lamps come on from the foot to the
// top, and the next time there's a new one to build. Pure: no DOM; what they look like: monument-art.js.

import { TILE } from "./city-kit.js";
import { createRandom, hashString, OUTLINE, withAlpha } from "./world-art.js";
import { blit } from "./pixel-kit.js";
import { CRANE, designsOf, FLOOD, FLOOR, glowsOf, LOADS, paintArc, paintArm, paintArmLamps, paintBeam, paintBuilder, paintFlooded, paintFloodlight, paintGlow, paintHook, paintMast, paintMonument, paintPlanks, paintTower, paintTowerLamps, partPicture, partReady, SHEET, topOf } from "./monument-art.js";

export const TRAILER = 8; // loads that go on a trailer
const REACH = 36; // px: how near one has to be to the stack or the front of the pad
const LIFT = 6.5; // seconds from the ground to its place
const CREW = [150, 260]; // seconds between two parts the crew brings by itself
const LAST = 900; // seconds they leave the last piece to the owner
const FIRST = [14, 7, 20]; // how far the three are when one comes there for the first time
const LIGHTS = 7; // seconds until all lamps are on
const ENJOY = 300; // seconds a finished one is looked at before the next one may begin (on the next visit)
const CELL = 4;
// The crew works in three shifts, three to each. Hours of the clock: when a shift starts, and its break. The old ones climb
// down and go in the last SWAP hours, the new ones come in the first.
const SHIFTS = [{ from: 6, rest: 10 }, { from: 14, rest: 18 }, { from: 22, rest: 2 }];
const SWAP = 0.35;
const REST = 0.5;

const clamp = (value, least, most) => Math.max(least, Math.min(most, value));
const ease = (k) => k * k * (3 - 2 * k);
const part = (k, from, to) => ease(clamp((k - from) / (to - from), 0, 1));

/** Who works at that hour: { shift 0-2, k: 0 (not there yet, or gone) to 1 (at work), rest }. No hour: the first, at work. */
export function shiftAt(hour) {
  if (!Number.isFinite(hour)) return { shift: 0, k: 1, rest: false };
  const shift = hour < SHIFTS[0].from || hour >= SHIFTS[2].from ? 2 : hour < SHIFTS[1].from ? 0 : 1;
  const since = (hour - SHIFTS[shift].from + 24) % 24;
  const resting = (hour - SHIFTS[shift].rest + 24) % 24 < REST;
  return { shift, k: clamp(Math.min(since, 8 - since) / SWAP, 0, 1), rest: resting };
}

/**
 * createMonuments(world, kept, { still, designs }) → { sites, carrying, near, take, build, load, unload, step, drawables, progress, watch, keep }.
 * kept: what keep() gave last time; anything that isn't understood starts from the ground. An event:
 * { type: "take" | "load" | "lift" | "place" | "weld" | "finished", x, y, text?, title?, sub? }.
 */
export function createMonuments(world, kept = null, { still = false, designs = designsOf(world.biome) } = {}) {
  const random = createRandom(hashString(`${world.seed}|monuments`));
  const built = (Array.isArray(kept?.built) ? kept.built : []).filter((id) => designs.some((d) => d.id === id)).slice(-60);
  const time = { t: 0 };
  const dark = () => world.time?.dark ?? 0; // 0 without a clock: an ordinary day
  const crewNow = () => {
    const now = shiftAt(world.time?.hour);
    return still ? { ...now, k: 1 } : now;
  };
  let player = null;
  let hand = null; // what the owner carries: { site, kind }
  let hinted = false;

  // ---------------------------------------------------------------- the three sites

  const sites = (designs.length ? world.worksites ?? [] : []).map((pad, index) => ({
    id: pad.id, index, pad, x: pad.x + (pad.w - SHEET.w) / 2, y: pad.y + pad.h - 22 - SHEET.ground, foot: pad.y + pad.h - 22, // the sheet's corner, and where it stands
    design: null, placed: 0, queue: [], away: 0, lift: null, clicked: null, done: 0, told: false, crewIn: 20 + index * 45 + random() * 40, bringing: null, weldIn: 3, waits: false, high: null, fade: 1, spark: 0,
  }));
  // The design nobody builds just now and that was built least often, the first of those.
  function nextDesign() {
    const busy = (d) => sites.some((s) => s.design === d);
    const times = (d) => built.filter((id) => id === d.id).length;
    return [...designs].sort((a, b) => busy(a) - busy(b) || times(a) - times(b))[0];
  }
  for (const site of sites) {
    const was = kept?.sites?.[site.id];
    const design = designs.find((d) => d.id === was?.design);
    if (!design || !Number.isInteger(was.placed) || was.placed < 0 || was.placed > design.parts.length || sites.some((s) => s.design === design)) continue;
    const done = Number.isFinite(was.done) ? Math.max(0, was.done) : 0;
    // looked at long enough: its pad is free again (it's in `built` since it was finished)
    if (was.placed < design.parts.length || done <= ENJOY) Object.assign(site, { design, placed: was.placed, done, told: done > LIGHTS });
  }
  const known = sites.some((s) => s.design) || built.length > 0;
  for (const site of sites) if (!site.design) {
    site.design = nextDesign();
    site.placed = known ? 0 : Math.min(FIRST[site.index % FIRST.length], site.design.parts.length - 8);
  }
  for (const site of sites) solidFoot(site);

  // Nobody walks through its foot: not the owner (the mask), and the townspeople, who go by whole tiles, walk round it.
  function solidFoot({ pad, foot }) {
    const fill = (cells, size, value) => {
      const across = world.tilesW * (TILE / size);
      for (let y = Math.ceil((foot - 46) / size); (y + 1) * size <= foot; y += 1) for (let x = Math.ceil((pad.x + 18) / size); (x + 1) * size <= pad.x + pad.w - 18; x += 1) cells[y * across + x] = value;
    };
    if (world.mask) fill(world.mask, CELL, 1);
    if (world.solid) fill(world.solid, TILE, 1);
  }

  const total = (site) => site.design.parts.length;
  const finished = (site) => site.placed >= total(site);
  // What isn't there yet and nobody is on the way with.
  const open = (site) => total(site) - site.placed - site.queue.length - (site.lift ? 1 : 0) - (site.bringing ? 1 : 0) - site.away - (hand?.site === site.id ? 1 : 0);
  const kindAt = (site, ahead) => site.design.parts[clamp(total(site) - open(site) + ahead, 0, total(site) - 1)].kind;
  const byId = (id) => sites.find((s) => s.id === id) ?? null;
  const at = (site, extra) => ({ x: Math.round(site.pad.drop.x), y: Math.round(site.pad.drop.y), ...extra });

  // ---------------------------------------------------------------- what the owner does

  /** What Space does at (x, y): { action: "take" | "build", label, site } or null. */
  function near(x, y) {
    for (const site of sites) {
      const { drop, stack } = site.pad;
      if (hand) {
        if (hand.site === site.id && Math.hypot(x - drop.x, y - drop.y) < REACH) return { action: "build", label: hand.kind === "beam" ? "hand the beam to the crane" : `hand ${LOADS[hand.kind].label.replace(/^an? /, "the ")} to the crane`, site: site.id };
      } else if (open(site) > 0 && Math.hypot(x - stack.x, y - stack.y) < REACH) return { action: "take", label: `take ${LOADS[kindAt(site, 0)].label}`, site: site.id };
    }
    return null;
  }
  function take(id) {
    const site = byId(id);
    if (hand || !site || open(site) < 1) return [];
    hand = { site: id, kind: kindAt(site, 0) };
    const hint = hinted ? {} : { text: "Bring it to the marked spot in front of the monument." };
    hinted = true;
    return [{ type: "take", x: site.pad.stack.x, y: site.pad.stack.y, ...hint }];
  }
  function build(id) {
    const site = byId(id);
    if (!site || hand?.site !== id) return [];
    site.queue.push({ kind: hand.kind, own: true });
    hand = null;
    return [at(site, { type: "load" })];
  }
  /** With a trailer: up to `room` loads at once. Answers { loads: [kind…], events }; bring the same number to unload(). */
  function load(id, room = TRAILER) {
    const site = byId(id);
    const n = site ? clamp(Math.min(room, open(site)), 0, TRAILER) : 0;
    if (!n) return { loads: [], events: [] };
    const loads = Array.from({ length: n }, (_, i) => kindAt(site, i));
    site.away += n;
    return { loads, events: [{ type: "take", x: site.pad.stack.x, y: site.pad.stack.y }] };
  }
  function unload(id, loads) {
    const site = byId(id);
    const list = (loads ?? []).slice(0, site?.away ?? 0);
    if (!list.length) return [];
    site.away -= list.length;
    site.queue.push(...list.map((kind) => ({ kind, own: true })));
    return [at(site, { type: "load" })];
  }

  // ---------------------------------------------------------------- a moment

  function place(site, events) {
    const { own } = site.lift;
    const p = partPicture(site.design, site.placed);
    Object.assign(site, { placed: site.placed + 1, lift: null, spark: 3.4, clicked: { t: time.t, x: p.x + p.w / 2, y: p.y + p.h, w: p.w } });
    events.push({ type: "place", x: Math.round(site.x + p.x + p.w / 2), y: Math.round(site.foot), ...(own ? { text: finished(site) ? "The last piece is in." : `${site.design.name}: ${site.placed} of ${total(site)}` } : {}) });
    if (finished(site)) built.push(site.design.id);
  }

  function step(dt, { player: who = player } = {}) {
    const events = [];
    if (!(dt > 0)) return events;
    dt = Math.min(0.25, dt);
    time.t += dt;
    player = who;
    for (const site of sites) work(site, dt, events);
    return events;
  }
  function work(site, dt, events) {
    const behind = player && player.y < site.foot - 2 && player.y > site.y + topOf(site.design, site.placed) && Math.abs(player.x - site.pad.x - site.pad.w / 2) < 116;
    site.fade += clamp((behind ? 0.5 : 1) - site.fade, -dt * 2.5, dt * 2.5);
    site.spark = Math.max(0, site.spark - dt);
    if (finished(site)) {
      site.done += dt;
      if (site.told || site.done < LIGHTS) return;
      site.told = true;
      events.push({ type: "finished", x: Math.round(site.pad.x + site.pad.w / 2), y: Math.round(site.foot), title: site.design.name, sub: site.design.sub, site: site.id });
      return;
    }
    // the pictures of what comes next are painted ahead, one at a time
    const soon = site.placed + site.queue.length;
    if (soon < total(site) && !partReady(site.design, soon)) partPicture(site.design, soon);
    if (site.lift) {
      site.lift.k += still ? 1 : dt / LIFT;
      if (site.lift.k >= 1) place(site, events);
    } else if (site.queue.length) {
      site.lift = { ...site.queue.shift(), k: 0 };
      events.push(at(site, { type: "lift" }));
    }
    if (site.bringing !== null) {
      site.bringing += dt / 5.5;
      if (site.bringing >= 1) {
        site.queue.push({ kind: kindAt({ ...site, bringing: null }, 0), own: false });
        site.bringing = null;
      }
    } else if (!site.queue.length && !site.away && hand?.site !== site.id) {
      // the crew waits as long as somebody is on the way with a load
      if (open(site) === 1 && !site.waits) Object.assign(site, { waits: true, crewIn: LAST });
      site.crewIn -= dt;
      if (site.crewIn < 0 && open(site) > 0) Object.assign(site, { bringing: 0, crewIn: CREW[0] + random() * (CREW[1] - CREW[0]) });
    }
    site.weldIn -= dt;
    if (site.weldIn < 0) {
      const crew = crewNow();
      Object.assign(site, { weldIn: 6 + random() * 12, spark: Math.max(site.spark, 1.2 + random() * 1.4) });
      if (crew.k < 1 || crew.rest) return void (site.spark = 0); // nobody there to weld
      const seam = seamOf(site);
      if (player && Math.hypot(player.x - site.pad.x - site.pad.w / 2, player.y - site.foot) < 300) events.push({ type: "weld", x: Math.round(site.x + seam.x), y: Math.round(site.foot) });
    }
  }
  // Where the last part went in: that's where they weld.
  const seamOf = (site) => {
    if (!site.placed) return { x: SHEET.middle, y: SHEET.ground - 6 };
    const p = partPicture(site.design, site.placed - 1);
    return { x: clamp(p.x + p.w * (site.index % 2 ? 0.8 : 0.2), 16, SHEET.w - 16), y: p.y + p.h - 2 };
  };

  // ---------------------------------------------------------------- what's told and kept

  /** The one nearest to the owner, or the one asked for: { share, stage, stages, name, sub, finished, built }. */
  function progress(id = null) {
    const far = (s) => (player ? Math.hypot(player.x - s.pad.x - s.pad.w / 2, player.y - s.foot) : s.index);
    const site = byId(id) ?? [...sites].sort((a, b) => far(a) - far(b))[0];
    if (!site) return { share: 0, stage: 0, stages: 0, name: "", sub: "", finished: false, built: 0 };
    return { share: site.placed / total(site), stage: site.placed, stages: total(site), name: site.design.name, sub: site.design.sub, finished: finished(site), built: built.length };
  }
  /** Where the piece the owner brought hangs just now, { x, y }, or null: for a camera that wants to look up at it. */
  function watch() {
    const site = sites.find((s) => s.lift?.own);
    if (!site) return null;
    const hook = hookOf(site, Math.round(site.high ?? 0));
    return { x: Math.round(site.x + hook.x), y: Math.round(site.y + hook.y + hook.load.h / 2) };
  }
  // What was handed over counts as built: nothing that was brought is ever lost.
  const keep = () => ({ v: 1, built: [...built], sites: Object.fromEntries(sites.map((s) => [s.id, { design: s.design.id, placed: Math.min(total(s), s.placed + s.queue.length + (s.lift ? 1 : 0)), done: Math.round(s.done) }])) });

  // ---------------------------------------------------------------- on the screen

  function drawables(inView = () => true, t = time.t) {
    const out = [];
    for (const site of sites) if (inView({ x: site.pad.x - 40, y: site.y - 90, w: site.pad.w + 80, h: SHEET.h + 160 })) drawSite(out, site, still ? 0 : t);
    if (hand && player) out.push({ key: `monument-load:${hand.kind}`, x: Math.round(player.x) - 12, y: Math.round(player.y - (player.walk?.z ?? 0)) - 42, w: 24, h: 18, sortY: player.y + 0.6, layer: 1, paint: LOADS[hand.kind].paint });
    return out;
  }

  function drawSite(out, site, t) {
    const { design, placed, x, y, foot, pad, done } = site;
    const alpha = Math.round(site.fade * 10) / 10;
    const seen = alpha < 1 ? { alpha } : {};
    const add = (key, dx, dy, w, h, sortY, paint, more = {}) => out.push({ key, x: Math.round(x + dx), y: Math.round(y + dy), w, h, sortY, layer: 1, paint, ...more });
    const top = topOf(design, placed);
    const all = finished(site);
    const night = dark();
    const shine = (key, paint) => (night > 0 ? { glow: { key, paint } } : {});
    const left = clamp(1 - (done - LIGHTS) / 5, 0, 1); // how much of the scaffolding and the crane is still there

    if (!all || left > 0) drawPad(out, site, t);
    if (all && done > 1) {
      const strength = clamp(done / LIGHTS, 0, 1);
      add(`monument-pool:${design.id}`, -20, SHEET.ground - 42, 256, 84, foot, (s) => paintPool(s, design.accent), { layer: 0.46, ...shine(`monument-pool:${design.id}`, (s) => paintPool(s, design.accent)), alpha: Math.round(strength * (0.82 + (still ? 0 : Math.sin(t * 0.8) * 0.12)) * 20) / 20 });
    }

    // what the floodlights throw on the square: nothing by day, and it comes with the dark
    if (!all && night > 0) add("monument-work", -20, SHEET.ground - 42, 256, 84, foot, () => {}, { layer: 0.46, alpha: Math.ceil(night * 4) / 4, ...shine("monument-work", (s) => paintPool(s, "#ffe2b0")) });

    // behind it: the crane, and the planks across
    const floors = Math.max(1, Math.ceil((SHEET.ground - top + 14) / FLOOR));
    const stand = Math.round(floors * left);
    const right = pad.stack.x < pad.x; // the crane keeps clear of the stack
    if (left > 0) drawCrane(out, site, { top, right, left, seen, t });
    if (stand) add(`monument-planks:${stand}`, 0, SHEET.ground - stand * FLOOR - 4, 228, stand * FLOOR + 4, foot - 3, (s) => paintPlanks(s, stand), seen);

    // the monument, lit from its foot up once it's finished
    const lit = all ? Math.max(0, SHEET.h - Math.round((clamp(done / LIGHTS, 0, 1) * SHEET.h) / 8) * 8) : SHEET.h;
    const pools = night > 0 ? poolsOf(site, { all, stand, top }) : [];
    const from = all && left <= 0 ? "foot" : "top";
    const on = Math.ceil(lit / 24) * 24; // coarser than the lamps themselves: a floodlit picture is a big one
    if (placed) add(`monument:${design.id}:${placed}:${lit}`, 0, 0, SHEET.w, SHEET.h, foot, (s) => paintMonument(s, design, placed, lit), { ...seen, ...shine(`monument-flooded:${design.id}:${placed}:${on}:${from}`, (s) => paintFlooded(s, design, placed, on, from)), ...(pools.length ? { light: pools } : {}) });
    if (all) {
      for (const glow of glowsOf(design)) {
        if (glow.y < lit) continue;
        // a slow wave of light goes up through it
        const beat = still ? 0.8 : 0.72 + 0.28 * Math.sin(t * 1.5 + glow.y * 0.024);
        const r = Math.round(glow.glow);
        add(`monument-glow:${r}:${glow.color}`, glow.x + glow.w / 2 - r, glow.y + glow.h / 2 - r, r * 2, r * 2, foot + 0.5, (s) => paintGlow(s, r, glow.color), { ...shine(`monument-glow:${r}:${glow.color}`, (s) => paintGlow(s, r, glow.color)), alpha: Math.round(beat * alpha * 20) / 20 });
      }
      if (!lit && !still) out.push({ key: null, x: x - 30, y: y - 10, w: SHEET.w + 60, h: SHEET.h + 20, sortY: foot + 0.6, layer: 1, paint: (s) => design.live?.(s, Math.round(x), Math.round(y), t) });
      if (done > LIGHTS - 1 && done < LIGHTS + 14 && !still) out.push({ key: null, x: x - 60, y: y - 80, w: SHEET.w + 120, h: 220, sortY: foot + 0.7, layer: 2, paint: (s) => fireworks(s, x + SHEET.middle, y + 40, done - LIGHTS + 1) });
    }

    // in front: the towers of the scaffolding, the crew, and what hangs on the hook
    if (stand) for (const side of [0, 1]) add(`monument-tower:${stand}:${side}`, side ? 200 : -12, SHEET.ground - stand * FLOOR - 10, 28, stand * FLOOR + 18, foot + 1, (s) => paintTower(s, stand, side === 1), { ...seen, ...shine(`monument-tower:${stand}:${side}`, (s) => paintTowerLamps(s, stand, side === 1)) });
    if (stand && world.time) for (const side of [0, 1]) {
      const turned = (paint) => (side ? (s) => paintFlipped(s, FLOOD.w, FLOOD.h, paint) : paint);
      add(`monument-flood:${side}`, side ? 224 - FLOOD.w : -8, SHEET.ground - stand * FLOOR - 26, FLOOD.w, FLOOD.h, foot + 1.1, turned(paintFloodlight), { ...seen, ...shine(`monument-beam:${side}`, turned(paintBeam)) });
    }
    drawCrew(out, site, { add, stand, all, t });
    if (!still && site.spark > 0) {
      const seam = seamOf(site);
      if (night > 0) {
        const frame = Math.floor((Math.sin(time.t * 31) + Math.sin(time.t * 47) + 2) * 0.74) % 3;
        const at = { x: x + seam.x, y: y + seam.y };
        add(`monument-arc:${frame}`, seam.x - 24, seam.y - 24, 48, 48, foot + 1.35, () => {}, { ...shine(`monument-arc:${frame}`, (s) => paintArc(s, frame)), light: [{ ...at, r: 84, color: "#a8dcff", power: [0.95, 0.5, 0.75][frame] }] });
      }
      out.push({ key: null, x: x + seam.x - 24, y: y + seam.y - 24, w: 48, h: 60, sortY: foot + 1.4, layer: 1, paint: (s) => sparks(s, x + seam.x, y + seam.y, time.t) });
    }
    if (!still && site.clicked && time.t - site.clicked.t < 0.6) {
      const { clicked } = site;
      out.push({ key: null, x: x + clicked.x - clicked.w, y: y + clicked.y - 20, w: clicked.w * 2, h: 30, sortY: foot + 1.5, layer: 1, paint: (s) => dust(s, x + clicked.x, y + clicked.y, clicked.w, (time.t - clicked.t) / 0.6) });
    }
  }

  // The pools of light on it and around it: the floodlights and the marked spot; the finished one throws its own.
  function poolsOf(site, { all, stand, top }) {
    const { x, y, foot, pad, design, done } = site;
    const middle = x + SHEET.middle;
    if (all && done > 1) {
      const power = Math.round(clamp(done / LIGHTS, 0, 1) * 10) / 10;
      return [{ x: middle, y: foot + 6, r: 110, color: design.accent, power: power * 0.7 }, { x: middle, y: y + (top + SHEET.ground) / 2, r: 100, color: design.accent, power: power * 0.4 }];
    }
    if (!stand) return [];
    const warm = "#ffe2b0";
    return [
      { x: middle, y: foot, r: 110, color: warm, power: 0.8 },
      { x: middle, y: y + SHEET.ground - Math.max(0, stand - 1) * FLOOR - 10, r: 90, color: warm, power: 0.5 },
      { x: pad.drop.x, y: pad.drop.y, r: 44, color: warm, power: 0.6 },
      { x: pad.stack.x, y: pad.stack.y - 8, r: 48, color: warm, power: 0.55 },
    ];
  }

  // What lies on the ground: the shade of it all, the marked spot, and what waits there for the crane.
  function drawPad(out, site, t) {
    const { pad, foot } = site;
    const { drop } = pad;
    out.push({ key: "monument-shade", x: pad.x + 8, y: Math.round(foot) - 34, w: 212, h: 44, sortY: foot - 40, layer: 0.44, paint: paintShade });
    const here = hand?.site === site.id;
    const on = here && Math.floor(t * 3) % 2 ? 1 : 0;
    const spot = (s) => paintSpot(s, here ? (on ? "#fff2b0" : "#ffcf3f") : "#a98a3a");
    const key = `monument-spot:${here ? 1 : 0}:${on}`;
    out.push({ key, x: Math.round(drop.x) - 26, y: Math.round(drop.y) - 13, w: 52, h: 24, sortY: drop.y - 20, layer: 0.45, paint: spot, ...(dark() > 0 && here ? { glow: { key, paint: spot } } : {}) });
    site.queue.slice(0, 6).forEach(({ kind }, i) => out.push({ key: `monument-load:${kind}`, x: Math.round(drop.x) - 34 + (i % 3) * 22, y: Math.round(drop.y) - 16 - (i > 2 ? 9 : 0), w: 24, h: 18, sortY: drop.y - 1 + i * 0.01, layer: 1, paint: LOADS[kind].paint }));
  }

  // Where the hook is, on the sheet: down to the marked spot, up with it, across, and down into its place.
  function hookOf(site, jib) {
    const spot = { x: site.pad.drop.x - site.x, y: site.pad.drop.y - site.y };
    const rest = { x: 60, y: jib + 26 };
    if (!site.lift) return { ...rest, load: null };
    const { k } = site.lift;
    const p = partPicture(site.design, site.placed);
    const goal = { x: p.x + p.w / 2, y: p.y };
    const high = Math.min(goal.y - 18, jib + 30);
    const ground = spot.y - p.h; // it stands there, held at its top
    if (k < 0.14) return { x: rest.x + (spot.x - rest.x) * part(k, 0, 0.08), y: rest.y + (ground - rest.y) * part(k, 0.03, 0.14), load: p, held: false, ground };
    if (k < 0.52) return { x: spot.x, y: ground + (high - ground) * part(k, 0.14, 0.52), load: p, held: true };
    return { x: spot.x + (goal.x - spot.x) * part(k, 0.5, 0.74), y: high + (goal.y - high) * part(k, 0.72, 1), load: p, held: true };
  }

  function drawCrane(out, site, { top, right, left, seen, t }) {
    const { x, y, foot, design } = site;
    const dusk = left < 1 ? { alpha: Math.round(left * (seen.alpha ?? 1) * 10) / 10 } : seen;
    // it grows with what it builds, always a good bit higher
    const want = clamp(top - 74, -86, SHEET.ground - 170);
    site.high ??= want;
    if (Math.abs(site.high - want) > 0.5 && !site.lift) site.high += Math.sign(want - site.high) * Math.min(0.4, Math.abs(want - site.high));
    const jib = Math.round(site.high);
    const mast = Math.ceil((SHEET.ground - 40 - jib) / 12) * 12;
    const mastX = right ? 186 : 12;
    const push = (key, dx, dy, w, h, sortY, paint, more) => out.push({ key, x: Math.round(x + dx), y: Math.round(y + dy), w, h, sortY, layer: 1, paint, ...more });
    push(`monument-mast:${mast}`, mastX, SHEET.ground - 40 - mast, 18, mast, foot - 6, (s) => paintMast(s, mast), dusk);
    const wide = CRANE.arm + CRANE.back;
    push(`monument-arm:${right ? 0 : 1}`, right ? mastX + 9 - CRANE.arm : mastX + 9 - CRANE.back, jib - 20, wide, CRANE.tall, foot - 5, (s) => (right ? paintArm(s) : paintFlipped(s, wide, CRANE.tall, paintArm)), { ...dusk, ...(dark() > 0 ? { glow: { key: `monument-arm:${right ? 0 : 1}`, paint: (s) => (right ? paintArmLamps(s) : paintFlipped(s, wide, CRANE.tall, paintArmLamps)) } } : {}) });
    if (left < 1) return;
    const hook = hookOf(site, jib);
    const [hx, hy] = [Math.round(x + hook.x), Math.round(y + hook.y)];
    if (hook.load) {
      const p = hook.load;
      const swing = still ? 0 : Math.round(Math.sin(time.t * 2.2) * (hook.held ? 1 : 0));
      out.push({ key: `monument-part:${design.id}:${site.placed}`, x: hx - Math.floor(p.w / 2) + swing, y: hook.held ? hy : Math.round(y + hook.ground), w: p.w, h: p.h, sortY: foot + 2, layer: 1, paint: (s) => blit(s, p.data, p.w, p.h, 0, 0), ...(dark() > 0 ? { light: [{ x: hx, y: (hook.held ? hy : y + hook.ground) + p.h / 2, r: clamp(p.w * 0.8, 40, 90), color: "#ffe9b0", power: 0.6 }] } : {}) }); // the crane's lamp follows it
    }
    const from = Math.round(y + jib + 3);
    out.push({ key: null, x: hx - 6, y: Math.min(from, hy) - 8, w: 12, h: Math.abs(hy - from) + 20, sortY: foot + 2.1, layer: 1, ...seen, paint(s) {
      s.rect(hx - 4, from - 1, 8, 3, OUTLINE); // the trolley, the rope
      s.rect(hx, from, 1, Math.max(0, hy - from - 8), "#c9cfdb");
    } });
    out.push({ key: "monument-hook", x: hx - 4, y: hy - 8, w: 9, h: 8, sortY: foot + 2.2, layer: 1, paint: paintHook });
    const beacon = (s) => {
      paintGlow(s, 9, "#ff5a5a");
      s.rect(8, 8, 2, 2, "#ff9a8a");
    };
    if (Math.floor(t * 1.2) % 2 === 0) push("monument-beacon", (right ? mastX + 9 - CRANE.arm : mastX + 7 + CRANE.arm) - 7, jib - 9, 18, 18, foot - 4, beacon, { ...seen, ...(dark() > 0 ? { glow: { key: "monument-beacon", paint: beacon } } : {}) });
  }

  // Three of them: one welds, one is up on the planks with the hammer, one brings and waves the crane in. By the clock they
  // come and go in shifts, sit down for a break, and nobody hammers at night.
  function drawCrew(out, site, { add, stand, all, t }) {
    const { foot, pad, done, index } = site;
    const { stack, drop } = pad;
    const { shift, k: there, rest } = crewNow();
    const own = (k) => t + k * 3.1 + index * 1.7;
    const show = (who, pose, frame, wx, wy, sortY, flip = false, more = {}) => {
      const id = who + shift * 3;
      out.push({ key: `monument-crew:${id}:${pose}:${frame}:${flip ? 1 : 0}`, x: Math.round(wx) - 9, y: Math.round(wy) - 22, w: 18, h: 24, sortY, layer: 1, paint: (s) => paintBuilder(s, id, pose, frame, flip), ...more });
    };
    if (all) {
      if (done > LIGHTS + 25) return;
      for (let k = 0; k < 3; k += 1) show(k, done > LIGHTS - 1 && !still ? "cheer" : "stand", Math.floor(own(k) * 4) % 2, pad.x + 40 + k * 66, foot + 13, foot + 13);
      return;
    }
    const level = site.y + SHEET.ground - Math.max(1, stand - (index % 2)) * FLOOR + 1;
    const lampPaint = (s) => paintGlow(s, 12, "#ffe9b0");
    const lamp = (wx, wy, more = {}) => add("monument-lamp", wx - site.x - 12, wy - site.y - 28, 24, 24, foot + 1.3, lampPaint, { ...(dark() > 0 ? { glow: { key: "monument-lamp", paint: lampPaint } } : {}), ...more });
    // From behind the stack along the foot to the tower, and up: k 0 to 1. Going home is the same way back.
    const comes = (who, tower, k) => {
      const [sx, sy] = [stack.x, stack.y - 4];
      const [walk, climb] = [clamp(k * 2, 0, 1), clamp(k * 2 - 1, 0, 1)];
      const wx = sx + (tower - sx) * walk;
      const wy = climb ? foot + 4 + (level - foot - 4) * climb : sy + (foot + 13 - sy) * Math.min(1, walk * 4);
      const more = { alpha: Math.round(clamp(k * 12, 0, 1) * 4) / 4 };
      if (!more.alpha) return;
      show(who, "walk", Math.floor(own(who) * 6) % 2, wx, wy, climb ? foot + 1.2 : wy, tower < sx, more);
      if (dark() > 0) lamp(wx, wy, { ...more, sortY: (climb ? foot + 1.2 : wy) + 0.1 });
    };
    const spread = (who) => clamp(there * 1.5 - who * 0.25, 0, 1); // not all three on the same rung
    if (there < 1 && spread(0) < 1) comes(0, site.x + 6, spread(0));
    else {
      show(0, site.spark > 0 ? "weld" : rest ? "sit" : "stand", 0, site.x + 6, level, foot + 1.2);
      lamp(site.x + 6, level);
    }
    if (there < 1 && spread(1) < 1) comes(1, site.x + 209, spread(1));
    else if (rest) {
      show(1, "sit", 0, site.x + 209, level, foot + 1.2, true);
      lamp(site.x + 209, level);
    } else {
      const beat = own(1) % 11;
      const walks = beat > 7;
      const away = walks ? Math.sin(((beat - 7) / 4) * Math.PI) * 9 : 0;
      show(1, walks ? "walk" : shift === 2 ? "stand" : "hammer", shift === 2 && !walks ? 0 : Math.floor(own(1) * (walks ? 6 : 3)) % 2, site.x + 209 - away, level, foot + 1.2, beat < 9);
      lamp(site.x + 209 - away, level);
    }
    if (site.bringing !== null) {
      const k = clamp(site.bringing, 0, 1);
      const [wx, wy] = [stack.x + (drop.x - stack.x) * k, stack.y + 10 + (drop.y + 6 - stack.y - 10) * Math.min(1, k * 1.8)];
      show(2, "carry", Math.floor(t * 7) % 2, wx, wy, wy, drop.x < stack.x);
      const kind = kindAt({ ...site, bringing: null }, 0);
      out.push({ key: `monument-load:${kind}`, x: Math.round(wx) - 12, y: Math.round(wy) - 37, w: 24, h: 18, sortY: wy + 0.5, layer: 1, paint: LOADS[kind].paint });
    } else {
      const side = drop.x < stack.x ? 1 : -1;
      const post = drop.x + side * 74;
      if (there < 1) {
        const k = spread(2);
        const alpha = Math.round(clamp(k * 12, 0, 1) * 4) / 4;
        const wy = stack.y - 4 + (foot + 16 - stack.y) * Math.min(1, k * 4);
        if (alpha) show(2, k < 1 ? "walk" : "stand", k < 1 ? Math.floor(own(2) * 6) % 2 : 0, stack.x + (post - stack.x) * k, wy, wy, post < stack.x, { alpha });
      } else show(2, site.lift ? "wave" : "stand", Math.floor(t * 4) % 2, post, foot + 12, foot + 12, side > 0);
    }
  }

  return { sites, carrying: () => hand, setCarrier(who) { player = typeof who === "function" ? who() : who; }, near, take, build, load, unload, step, drawables, progress, watch, keep };
}

// ---------------------------------------------------------------- small painters

// A picture the other way round.
function paintFlipped(s, w, h, paint) {
  paint({ w, h, rect: (x, y, rw, rh, color) => s.rect(w - x - rw, y, rw, rh, color), px: (x, y, color) => s.rect(w - 1 - x, y, 1, 1, color) });
}
function paintShade(s) {
  for (let y = 0; y < 44; y += 1) {
    const wide = Math.round(212 * Math.sqrt(Math.max(0, 1 - ((y - 22) / 22) ** 2)));
    s.rect(106 - (wide >> 1), y, wide, 1, withAlpha(OUTLINE, 0.3));
  }
}
// The marked spot in front of the pad: corners and an arrow, painted on the ground.
function paintSpot(s, color) {
  const c = withAlpha(color, 0.85);
  for (const [x, y] of [[0, 0], [42, 0], [0, 22], [42, 22]]) s.rect(x, y, 10, 2, c);
  for (const [x, y] of [[0, 2], [50, 2], [0, 16], [50, 16]]) s.rect(x, y, 2, 6, c);
  for (let k = 0; k < 6; k += 1) s.rect(25 - k, 6 + k, 2 + k * 2, 1, c);
  s.rect(24, 12, 4, 5, c);
}
// The light it throws on the square.
function paintPool(s, color) {
  for (let y = 0; y < 84; y += 2) for (let x = 0; x < 256; x += 2) {
    const d = Math.hypot((x - 128) / 128, (y - 42) / 42);
    const step = Math.floor((1 - d) * 5 + (((x >> 1) + (y >> 1)) % 2) * 0.5);
    if (step > 0) s.rect(x, y, 2, 2, withAlpha(color, step * 0.075));
  }
}
function sparks(s, x, y, t) {
  const on = Math.sin(t * 31) + Math.sin(t * 47) > -0.6;
  if (on) {
    s.rect(Math.round(x) - 2, Math.round(y) - 2, 4, 4, "#ffffff");
    s.rect(Math.round(x) - 4, Math.round(y) - 1, 8, 2, withAlpha("#9fe8ff", 0.7));
    s.rect(Math.round(x) - 1, Math.round(y) - 4, 2, 8, withAlpha("#9fe8ff", 0.7));
  }
  for (let i = 0; i < 9; i += 1) {
    const k = (t * 1.7 + i * 0.37) % 1;
    const way = Math.sin(i * 7.3) * 20;
    s.rect(Math.round(x + way * k), Math.round(y - 10 * k + 34 * k * k), 1, k < 0.4 ? 2 : 1, k < 0.35 ? "#fff6d8" : k < 0.7 ? "#ffd27a" : "#ff8a4a");
  }
}
function dust(s, x, y, w, k) {
  for (let i = 0; i < 10; i += 1) {
    const side = i % 2 ? 1 : -1;
    s.rect(Math.round(x + side * (w / 2 + k * (4 + i))), Math.round(y - 1 - (i % 4) * 2 - k * 3), 2, 2, withAlpha("#d8d2e8", 0.8 * (1 - k)));
  }
  s.rect(Math.round(x - w / 2), Math.round(y), w, 1, withAlpha("#ffffff", 0.9 * (1 - k)));
}
function fireworks(s, x, y, t) {
  for (let i = 0; i < 7; i += 1) {
    const age = t - i * 1.9;
    if (age < 0 || age > 2.6) continue;
    const [bx, by] = [x + Math.sin(i * 2.7) * 92, y - 20 - (i % 3) * 26];
    if (age < 0.6) {
      s.rect(Math.round(bx), Math.round(by + (0.6 - age) * 190), 1, 5, "#fff6d8");
      continue;
    }
    const k = (age - 0.6) / 2;
    const color = ["#ffd27a", "#ff77b4", "#6ff4ea", "#b79bff"][i % 4];
    for (let j = 0; j < 26; j += 1) {
      const turn = j * 2.4;
      const r = (14 + (j % 3) * 13) * (1 - (1 - k) ** 3);
      if (k > 0.65 && (j + Math.floor(t * 12)) % 3 === 0) continue;
      s.rect(Math.round(bx + Math.cos(turn) * r), Math.round(by + Math.sin(turn) * r + k * k * 22), k < 0.4 ? 2 : 1, k < 0.4 ? 2 : 1, withAlpha(j % 5 ? color : "#ffffff", Math.min(1, (1 - k) * 1.8)));
    }
  }
}

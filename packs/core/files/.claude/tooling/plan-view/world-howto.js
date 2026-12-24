// Loxper world: how to play. Sveta shows the owner round, one thing at a time, on a small card; each step is over when
// it's been done, in any order, never by reading about it. Nothing here touches the real game: when no task is finished
// yet, there's a thing to practise with, another one in every place. H hides it and brings it back. No DOM (hooks).

import { VIEW, OUTLINE, INK, ROBOTS, box, hashString, hline, mix, outlinedText, portrait, sprite, text, textWidth, vline, withAlpha, wrapText } from "./world-art.js";
import { SITE } from "./city-kit.js";
import { vehicleSkin } from "./vehicles.js";

const REACH = 28; // px: from here the practice thing is picked up, and put on its mark
const TYPING = 70; // letters a second, as in the dialogues
const DONE_FOR = 0.9; // s: the tick stays before the next step
const GOLD = "#ffcf4d";
const DIM = "#93a1b2";
const SMALL = { font: "3x5" };

// ---------------------------------------------------------------- what to practise with, by place

const planks = (s, x, y, w, h, color) => {
  s.rect(x, y, w, h, OUTLINE);
  s.rect(x + 1, y + 1, w - 2, h - 2, color);
  for (let i = y + 4; i < y + h - 1; i += 4) hline(s, x + 1, i, w - 2, mix(color, "#000000", 0.28));
  hline(s, x + 1, y + 1, w - 2, mix(color, "#ffffff", 0.3));
  for (const px of [x + 2, x + w - 4]) vline(s, px, y + 1, h - 2, mix(color, "#000000", 0.36));
};
// name: as in "pick up the …"; paint: 20 × 16, standing on the bottom edge
export const PRACTICE = {
  meadow: { name: "hay bale", paint(s) {
    s.rect(1, 4, 18, 12, OUTLINE);
    s.rect(2, 5, 16, 10, "#dcb24a");
    hline(s, 2, 5, 16, "#f3d77c");
    hline(s, 2, 14, 16, "#a97a28");
    for (let i = 0; i < 16; i += 1) s.rect(2 + ((i * 7) % 15), 6 + ((i * 5) % 8), 2, 1, i % 2 ? "#f3d77c" : "#b98a30");
    for (const x of [6, 13]) vline(s, x, 5, 10, "#8c4f2a");
    for (const [x, y] of [[0, 9], [19, 7], [4, 3], [15, 3]]) s.rect(x, y, 1, 1, "#dcb24a");
  } },
  sand: { name: "clay jar", paint(s) {
    const rows = [[7, 6], [6, 8], [7, 6], [5, 10], [4, 12], [3, 14], [3, 14], [3, 14], [4, 12], [4, 12], [5, 10], [6, 8], [7, 6]];
    rows.forEach(([x, w], i) => {
      s.rect(x - 1, 3 + i, w + 2, 1, OUTLINE);
      s.rect(x, 3 + i, w, 1, i === 5 || i === 7 ? "#f0d8a0" : "#c4683a");
      s.rect(x + 1, 3 + i, 2, 1, i === 5 || i === 7 ? "#fff0c8" : "#e08a54");
      s.rect(x + w - 2, 3 + i, 2, 1, i === 5 || i === 7 ? "#c9a86a" : "#8f4426");
    });
    hline(s, 7, 2, 6, OUTLINE);
    for (let x = 4; x < 16; x += 3) s.rect(x, 9, 1, 1, "#2f7f8f");
  } },
  snow: { name: "bundle of firewood", paint(s) {
    for (const [x, y] of [[1, 9], [7, 9], [13, 9], [4, 4], [10, 4]]) {
      s.rect(x, y, 7, 7, OUTLINE);
      s.rect(x + 1, y + 1, 5, 5, "#8a5a34");
      s.rect(x + 2, y + 2, 3, 3, "#e3bd84");
      s.rect(x + 3, y + 3, 1, 1, "#a8743c");
    }
    for (const x of [5, 11]) hline(s, x, 4, 5, "#ffffff");
    hline(s, 2, 10, 3, "#e8f2fa");
    vline(s, 9, 3, 13, "#c0392b");
  } },
  neon: { name: "box of neon tubes", paint(s) {
    ["#ff4fa3", "#4ff0e0", "#ffe14f", "#a06bff"].forEach((c, i) => {
      s.rect(3 + i * 4, 1 + (i % 2) * 2, 3, 8, OUTLINE);
      s.rect(4 + i * 4, 2 + (i % 2) * 2, 1, 7, c);
    });
    s.rect(1, 7, 18, 9, OUTLINE);
    s.rect(2, 8, 16, 7, "#2b2f52");
    hline(s, 2, 8, 16, "#565d94");
    hline(s, 4, 12, 12, "#4ff0e0");
    s.rect(4, 10, 3, 1, "#ff4fa3");
  } },
  rust: { name: "oil drum", paint(s) {
    s.rect(3, 1, 14, 15, OUTLINE);
    s.rect(4, 2, 12, 13, "#b5562c");
    vline(s, 5, 2, 13, "#dd8650");
    vline(s, 6, 2, 13, "#cc6e3c");
    for (const x of [13, 14, 15]) vline(s, x, 2, 13, "#7a3418");
    for (const y of [5, 10]) hline(s, 3, y, 14, "#4a2414");
    hline(s, 4, 2, 12, "#e8a470");
    s.rect(8, 7, 4, 2, "#f0c040");
    s.rect(9, 12, 2, 1, "#5a2a14");
  } },
  harbor: { name: "crate of fish", paint(s) {
    for (const [x, y] of [[3, 3], [9, 2], [13, 4]]) {
      s.rect(x - 1, y, 6, 5, OUTLINE);
      s.rect(x, y + 1, 4, 3, "#9fc4d6");
      hline(s, x, y + 1, 4, "#e2f2f8");
      s.rect(x + 1, y + 2, 1, 1, OUTLINE);
    }
    planks(s, 1, 7, 18, 9, "#c28a4e");
  } },
  orbit: { name: "box of moon rocks", paint(s) {
    for (const [x, y, w] of [[3, 4, 6], [8, 2, 7], [12, 5, 5]]) {
      s.rect(x, y, w, 6, OUTLINE);
      s.rect(x + 1, y + 1, w - 2, 5, "#a9aebc");
      hline(s, x + 1, y + 1, w - 3, "#dfe3ec");
      s.rect(x + w - 3, y + 3, 1, 1, "#737a8c");
    }
    s.rect(1, 7, 18, 9, OUTLINE);
    s.rect(2, 8, 16, 7, "#e8ebf2");
    hline(s, 2, 14, 16, "#a4abbd");
    s.rect(2, 10, 16, 2, "#ff8a3c");
    s.rect(9, 9, 2, 4, "#3a4358");
  } },
  cave: { name: "basket of crystals", paint(s) {
    for (const [x, y, w, c, light] of [[3, 3, 4, "#4fd8c8", "#d4fff6"], [7, 1, 5, "#a77bff", "#ecdcff"], [12, 3, 4, "#4fd8c8", "#d4fff6"]]) {
      s.rect(x + 1, y - 1, w - 2, 1, OUTLINE);
      s.rect(x, y, w, 8, OUTLINE);
      s.rect(x + 1, y, w - 2, 8, c);
      vline(s, x + 1, y + 1, 7, light);
    }
    s.rect(1, 8, 18, 2, OUTLINE);
    s.rect(2, 9, 16, 7, OUTLINE);
    s.rect(3, 9, 14, 6, "#b07c44");
    for (let y = 9; y < 15; y += 1) for (let x = 3; x < 17; x += 1) if ((x + (y >> 1) * 2) % 4 === 0) s.rect(x, y, 1, 1, y % 2 ? "#7d5228" : "#dcab6c");
    hline(s, 2, 8, 16, "#e6bc80");
  } },
  rift: { name: "jar of echoes", paint(s) {
    s.rect(6, 0, 8, 3, OUTLINE);
    s.rect(7, 1, 6, 2, "#ffcf4d");
    hline(s, 7, 1, 4, "#fff2b0");
    s.rect(3, 4, 14, 11, OUTLINE);
    s.rect(4, 3, 12, 13, OUTLINE);
    s.rect(5, 4, 10, 11, "#5a35a8");
    s.rect(4, 5, 12, 9, "#5a35a8");
    // three rings of light, one in the other
    for (const [x, y, w, h, c] of [[5, 6, 10, 7, "#a77bff"], [7, 7, 6, 5, "#ff8ad8"], [9, 8, 2, 3, "#ffffff"]]) {
      hline(s, x + 1, y, w - 2, c);
      hline(s, x + 1, y + h - 1, w - 2, c);
      vline(s, x, y + 1, h - 2, c);
      vline(s, x + w - 1, y + 1, h - 2, c);
    }
    vline(s, 5, 5, 4, "#e6daff");
    s.rect(5, 10, 1, 1, "#e6daff");
    for (const [x, y] of [[1, 3], [18, 7], [2, 12]]) s.rect(x, y, 1, 1, "#8affea");
  } },
};
const THING = { w: 20, h: 16 };

// ---------------------------------------------------------------- the steps

// f: what's true right now (the page's facts() and what this file adds: carrying, thing, bike, hauler, prikolica).
// If: the city has what the step is about · done: it has just been done · at: where the arrow points · text, keys: what
// the card says · read: nothing to do, Space goes on
export const STEPS = [
  {
    id: "hello",
    title: "Welcome",
    read: true,
    text: (f) => (f.plan ? `Welcome, ${f.owner}. The crew builds your project in Claude Code, and you put it together here. I'll show you how: two minutes.` : `Welcome, ${f.owner}. No plan yet, so the city is small. I'll show you round: a minute.`),
    keys: () => [["SPACE", "show me"]],
  },
  { id: "walk", title: "Walking", text: () => "Walk around a little. With Shift you run.", keys: () => [["ARROWS", "walk"], ["SHIFT", "run"]], done: (f) => f.walked > 90 },
  { id: "talk", title: "Talking", text: () => "I'm by my stand. Come and say hello. Everybody in the city talks, the townspeople too.", keys: () => [["SPACE", "talk"]], at: (f) => f.sveta, done: (f) => f.talking === "robot" },
  {
    id: "shop",
    title: "A workshop",
    If: (f) => f.workshops,
    text: () => "Every task in your plan has its workshop. A robot builds there while the task is built. Look at one.",
    keys: (f) => [[f.hand ? "E" : "SPACE", "look"]],
    at: (f) => {
      const lots = f.lots();
      return nearest(f, lots.some((l) => l.ready) ? lots.filter((l) => l.ready) : lots);
    },
    done: (f) => f.talking === "lot",
  },
  {
    id: "pick",
    title: "Picking up",
    If: (f) => Boolean(f.site && f.build),
    text: (f) => (f.ready ? "A finished task leaves its piece on the workbench. Follow the arrow and pick it up." : `When a task is finished, its piece lies on the workbench. None is yet, so practise with this ${f.thing.name}.`),
    keys: () => [["SPACE", "pick up"]],
    at: (f) => (f.ready ? null : f.thing.at),
  },
  {
    id: "place",
    title: "Your first piece",
    If: (f) => Boolean(f.site && f.build),
    text: (f) => {
      if (f.thing.held) return `Take it to the building site, in the middle of the city, and put it on the mark. A real piece has its own place on ${f.build.name}.`;
      if (f.riding === "hauler" || (!f.hand && f.trailer)) return "Drive to the building site and stop on the marked bay. The crane does the rest.";
      return `Take it to the building site. Its place on ${f.build.name} glows: walk up, line it up, and put it in.`;
    },
    keys: (f) => [["SPACE", f.riding === "hauler" ? "crane" : "put it in"], ...(f.riding ? [] : [["X", "put down"]])],
    at: (f) => (f.thing.held ? f.mark : null),
    done: (f) => f.placedNow || f.thing.placed,
  },
  { id: "blueprint", title: "The blueprint", If: (f) => Boolean(f.build), text: (f) => `That's how ${f.build.name} gets built: ${f.build.total ? `${f.build.total} piece${f.build.total === 1 ? "" : "s"}, one for each task` : "one piece for each task"}. The blueprint shows which is which.`, keys: () => [["B", "open, and back"]], done: (f) => f.view === 4 },
  {
    id: "ride",
    title: "Riding",
    If: (f) => f.vehicles,
    text: (f) => (f.riding ? "Take a turn. With Shift you go faster." : `Too far to walk? V calls your ${f.bike}, wherever you are. Get on and take a turn.`),
    keys: (f) => (f.riding ? [["ARROWS", "drive"], ["R", "get off"]] : [["V", "call it"], ["SPACE", "get on"]]),
    done: (f) => f.rode > 160,
  },
  {
    id: "trailer",
    title: "The trailer",
    If: (f) => f.vehicles,
    text: (f) => (f.riding === "bike" ? `Now something bigger. Get off, then press V twice: that calls the ${f.hauler}.` : `V twice calls the ${f.hauler} with its ${f.prikolica}. It takes 8 pieces at once, and at the site the crane unloads them. Get on.`),
    keys: (f) => (f.riding === "bike" ? [["R", "get off"]] : [["V V", "call it"], ["SPACE", "get on"]]),
    done: (f) => f.riding === "hauler",
  },
  {
    id: "other-ride",
    title: "Something else to ride",
    If: (f) => f.vehicles && f.rides?.().length > 0,
    text: (f) => (f.riding ? `Every place has rides of its own. Get off this one and try the ${lowerFirst(nearest(f, f.rides()).name)}.` : `Every place has rides of its own. Here there's the ${lowerFirst(nearest(f, f.rides()).name)}. Follow the arrow and get on.`),
    keys: (f) => (f.riding ? [["R", "get off"]] : [["SPACE", "get on"]]),
    at: (f) => nearest(f, f.rides()),
    done: (f) => Boolean(f.riding) && !["bike", "hauler"].includes(f.riding),
  },
  { id: "ways", title: "Other places", If: (f) => f.ways > 0, text: (f) => `This isn't the only place. ${f.ways === 1 ? "One way leads" : `${f.ways} ways lead`} out of it, and all the places hang together. The map shows them.`, keys: () => [["P", "map, and back"]], done: (f) => f.map },
  { id: "needs", title: "What needs you", text: () => "What needs you turns yellow. The menu has the list, with the words to type in Claude Code. The keys are in there too.", keys: () => [["TAB", "menu, and back"]], done: (f) => f.panel },
  { id: "write", title: "Writing to the crew", If: (f) => !f.locked, text: () => "You can write to any of us, also with pictures and files. We know your plan and answer for real.", keys: () => [["T", "write"], ["ESC", "close"]], done: (f) => f.chat },
  { id: "collection", title: "Your collection", text: () => "When every piece is in, the build goes into your collection. It stays there, across all your projects.", keys: () => [["C", "open, and back"]], done: (f) => f.view === 5 },
  { id: "plan", title: "The plan", read: true, If: (f) => !f.plan, text: () => "Now the plan. Type /plan-project in Claude Code and tell me what you want to make. The city grows from it.", keys: () => [["SPACE", "I will"]] },
  { id: "bye", title: "That's all", read: true, text: () => "That's all you need. The rest you'll find by walking around. H brings me back.", keys: () => [["SPACE", "play"]] },
];
const lowerFirst = (name) => name.charAt(0).toLowerCase() + name.slice(1);
const nearest = (f, spots) => [...spots].sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0] ?? null;

// Anything → { done: [ids], off }: what the browser remembered.
export function readKept(value) {
  let kept = value;
  try {
    if (typeof value === "string") kept = JSON.parse(value);
  } catch {
    kept = null;
  }
  const done = Array.isArray(kept?.done) ? STEPS.map((s) => s.id).filter((id) => kept.done.includes(id)) : [];
  return { done, off: kept?.off === true };
}

// ---------------------------------------------------------------- the guide

// hooks: facts() (see STEPS, without what's added here; `save` is the save in use) · world() · blocked(x, y) · time() ·
//        reduced() · sound(name) · speak(text) · say(text): for screen readers · keep(state) · fx(…) · note(text)
export function createHowTo(hooks, kept = readKept(null)) {
  const own = { done: new Set(kept.done), off: kept.off, asleep: true, walked: 0, rode: 0, last: null, save: null, placed: 0, shown: null, tick: null, right: false };
  const thing = { at: null, held: false, placed: false, world: null };
  let f = null;

  const on = () => !own.off && !own.asleep;
  const keep = () => hooks.keep({ done: [...own.done], off: own.off });
  const all = (facts) => STEPS.filter((s) => !s.If || s.If(facts));
  // Picking up belongs to the first piece: it's asked for as long as that isn't in and the hands are empty.
  const step = () => (on() && f ? all(f).find((s) => (s.id === "pick" ? !own.done.has("place") && !f.carrying : !own.done.has(s.id))) ?? null : null);

  function look() {
    const facts = hooks.facts();
    if (!facts) return null;
    const world = hooks.world();
    const biome = Object.hasOwn(PRACTICE, world.biome) ? world.biome : "meadow";
    const site = world.site;
    const hauler = vehicleSkin(biome, "hauler");
    return {
      ...facts,
      biome,
      site,
      mark: site ? { x: site.x + SITE.w / 2 - 12, y: site.y + SITE.apron.y + 26 } : null,
      thing: { ...thing, name: PRACTICE[biome].name },
      carrying: Boolean(facts.hand || facts.trailer || thing.held),
      bike: lowerFirst(vehicleSkin(biome, "bike").name),
      hauler: lowerFirst(hauler.name),
      prikolica: lowerFirst(hauler.trailer),
      walked: own.walked,
      rode: own.rode,
    };
  }

  // A spot beside the owner that they can walk straight to; up and to the right first, where the card never covers it.
  function spotFor(x, y) {
    const clear = (tx, ty) => {
      for (let k = 1; k <= 8; k += 1) if (hooks.blocked(x + ((tx - x) * k) / 8, y + ((ty - y) * k) / 8)) return false;
      return true;
    };
    for (const far of [48, 34, 22]) for (let i = 0; i < 16; i += 1) {
      const a = -0.6 + (((i % 2 ? -1 : 1) * Math.ceil(i / 2)) / 16) * Math.PI * 2;
      const at = { x: Math.round(x + Math.cos(a) * far), y: Math.round(y + Math.sin(a) * far) };
      if (clear(at.x, at.y)) return at;
    }
    return { x: Math.round(x), y: Math.round(y) };
  }

  function finish(id) {
    if (own.done.has(id)) return;
    const was = own.shown?.id;
    own.done.add(id);
    keep();
    if (was !== id && !(id === "place" && was === "pick")) return; // done before it was asked: it just won't be asked
    const { title, read } = STEPS.find((s) => s.id === id);
    if (!read) own.tick = { title, born: hooks.time() };
    hooks.sound(id === "bye" ? "part" : read ? "choose" : "learned");
  }

  // Every frame, also when the card can't be seen: things get done in the other views and windows.
  function update() {
    if (!on()) return;
    const facts = hooks.facts();
    if (!facts) {
      // not in the city it's about: the card is away, and so is what there was to practise with
      f = null;
      own.last = null;
      Object.assign(thing, { at: null, held: false, placed: false });
      return;
    }
    const moved = own.last && !own.last.riding === !facts.riding ? Math.hypot(facts.x - own.last.x, facts.y - own.last.y) : 0;
    if (moved > 0 && moved < 24) own[facts.riding ? "rode" : "walked"] += moved; // more is a jump across the city
    own.last = { x: facts.x, y: facts.y, riding: facts.riding };
    const placedNow = own.save === facts.save && facts.placed > own.placed;
    Object.assign(own, { save: facts.save, placed: facts.placed });
    // a real piece is always better, and nobody carries two things or rides with this one
    if (thing.held && (facts.hand || facts.riding)) Object.assign(thing, { held: false, at: { x: Math.round(facts.x), y: Math.round(facts.y) } });
    if (thing.at && !thing.held && !thing.placed && (facts.ready || facts.hand)) thing.at = null;
    if (thing.world !== hooks.world()) {
      // the city has changed: what lay there may be under a house now
      if (thing.placed || (thing.at && hooks.blocked(thing.at.x, thing.at.y))) thing.at = null;
      thing.world = hooks.world();
    }
    f = look();
    f.placedNow = placedNow;
    for (const s of all(f)) if (s.done && !own.done.has(s.id) && s.done(f)) finish(s.id);
    if (thing.placed && own.done.has("place")) thing.placed = false; // it stays where it stands, as a thing of the city
    const next = step();
    if (next?.id === "pick" && !f.ready && !thing.held && (!thing.at || Math.hypot(thing.at.x - f.x, thing.at.y - f.y) > 900)) {
      thing.at = spotFor(f.x, f.y);
      f = look();
      if (!hooks.reduced()) hooks.fx({ kind: "smoke", x: thing.at.x, y: thing.at.y, life: 0.7 });
    }
    if (own.tick && hooks.time() - own.tick.born > DONE_FOR) own.tick = null;
    if (!next) {
      own.shown = null;
      if (all(f).every((s) => own.done.has(s.id) || s.id === "pick")) thing.at = null;
      return;
    }
    const words = next.text(f);
    if (own.shown?.id !== next.id || own.shown.words !== words) {
      const same = own.shown?.id === next.id;
      own.shown = { id: next.id, words, born: null, moved: !same };
      hooks.say(`${words} ${next.keys(f).map(([key, what]) => `${key}: ${what}`).join(", ")}`);
    }
  }

  // ---------------------------------------------------------------- what the keys do

  const near = (at) => at && f && Math.hypot(at.x - f.x, at.y - f.y) < REACH;
  // What Space does here before anything else: { label, run } | null. `quiet`: the card says it already.
  function action() {
    const next = step();
    if (next?.read) return own.shown && !own.tick ? { label: "go on", quiet: true, run: () => finish(next.id) } : null;
    if (!next || f.riding) return null;
    const { name } = PRACTICE[f.biome];
    if (thing.held) return near(f.mark) ? { label: `put the ${name} on the mark`, run: putOnMark } : null;
    if (next.id === "pick" && !f.ready && near(thing.at)) return { label: `pick up the ${name}`, run: take };
    return null;
  }
  function take() {
    Object.assign(thing, { held: true, at: null });
    hooks.sound("pick");
  }
  function putOnMark() {
    Object.assign(thing, { held: false, placed: true, at: { ...f.mark } });
    hooks.sound("place");
    for (const [dx, dy] of [[0, 0], [-10, -8], [10, -8]]) hooks.fx({ kind: "spark", x: f.mark.x + dx, y: f.mark.y - 6 + dy, color: GOLD, life: 0.7 });
  }
  function drop() {
    if (!thing.held || !f) return false;
    Object.assign(thing, { held: false, at: { x: Math.round(f.x), y: Math.round(f.y + 4) } });
    hooks.sound("drop");
    return true;
  }

  // H, and the button in the menu. Hidden: it goes on where it was. All done: from the start.
  function toggle() {
    const hide = Boolean(step());
    Object.assign(own, { off: hide, asleep: false, shown: null, tick: null });
    if (hide) {
      Object.assign(thing, { at: null, held: false, placed: false });
      hooks.note("H brings Sveta back whenever you want.");
    } else {
      f = look();
      if (!step()) Object.assign(own, { done: new Set(), walked: 0, rode: 0 });
      update();
    }
    hooks.sound(hide ? "back" : "open");
    keep();
    return !hide;
  }

  // The first moment in the city; `at`: a step to begin with (for trying things out).
  function wake(at = null) {
    own.asleep = false;
    const from = STEPS.findIndex((s) => s.id === at);
    if (at !== null) Object.assign(own, { off: false, done: new Set(STEPS.slice(0, Math.max(0, from)).map((s) => s.id)) });
    update();
  }

  const progress = () => {
    const steps = f ? all(f).filter((s) => s.id !== "pick") : [];
    return { on: on() && Boolean(step()), done: steps.filter((s) => own.done.has(s.id)).length, total: steps.length };
  };

  // Where the arrow points: { x, y, label, up } | null. null: the game's own arrow (the next piece, its place).
  function target() {
    const next = own.tick ? null : step();
    const at = next?.at?.(f);
    if (!at || Math.hypot(at.x - f.x, at.y - f.y) < 44) return null; // there already: the line with the keys says the rest
    const label = { talk: "SVETA", shop: "WORKSHOP", pick: f.thing.name.toUpperCase(), place: "SITE", "other-ride": at.name?.toUpperCase() }[next.id];
    return { x: at.x, y: at.y, kind: next.id === "place" ? "place" : "piece", label, up: { talk: 66, shop: 66, pick: 24, place: 22, "other-ride": 40 }[next.id] ?? 24 };
  }

  // ---------------------------------------------------------------- what's drawn

  const picture = (biome) => (s) => PRACTICE[biome].paint(s);
  // The practice thing and its mark, as the city's pictures are drawn.
  function drawables(t) {
    if (!f || (!thing.at && !thing.held)) return [];
    const out = [];
    const key = `practice:${f.biome}`;
    if (thing.held) {
      const { x, y } = hooks.facts();
      out.push({ key, x: Math.round(x) - THING.w / 2, y: Math.round(y) - 32 - THING.h + 3, ...THING, sortY: y + 0.5, layer: 1, paint: picture(f.biome) });
      if (f.mark) {
        const k = hooks.reduced() ? 0.75 : 0.6 + 0.4 * Math.sin(t * 5);
        out.push({ key: null, x: f.mark.x - 16, y: f.mark.y - 11, w: 32, h: 18, sortY: f.mark.y - 11, layer: 0.6, paint: (s) => paintMark(s, f.mark.x, f.mark.y - 3, withAlpha("#6ff0dc", k)) });
      }
    } else out.push({ key, x: Math.round(thing.at.x) - THING.w / 2, y: Math.round(thing.at.y) - THING.h + 1, ...THING, sortY: thing.at.y, layer: 1, paint: picture(f.biome) });
    return out;
  }

  // The card, above the line with the keys: at the left, or at the right while the place to go to is under it.
  // cam: the picture's corner in the city.
  function paint(s, t, cam) {
    const next = step();
    if (!next || !own.shown) return;
    const w = Math.min(232, s.w - 8);
    const steps = all(f).filter((x) => x.id !== "pick");
    const at = Math.max(0, steps.findIndex((x) => x.id === (next.id === "pick" ? "place" : next.id)));
    const lines = wrapText(own.shown.words, "5x7", w - 38);
    const h = 17 + lines.length * 10 + 17;
    const spot = next.at?.(f);
    if (spot && cam && s.w >= w * 1.6) {
      const [sx, sy] = [spot.x - cam.x, spot.y - cam.y];
      if (sy > s.h - 25 - h - 12 && sy < s.h + 40) own.right = own.right ? sx < s.w - w - 24 : sx > -20 && sx < w + 24;
    }
    const x = own.right && s.w >= w * 1.6 ? s.w - 4 - w : 4;
    if (own.tick) {
      // what was done, for a moment, before the next thing
      const label = own.tick.title;
      const wide = textWidth(label) + 26;
      const y = s.h - 25 - 17;
      const left = own.right ? s.w - 4 - wide : x;
      box(s, left, y, wide, 17, "#16121ff0", "#4ADE80");
      for (const [dx, dy] of [[0, 3], [1, 4], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1]]) s.rect(left + 7 + dx, y + 4 + dy, 1, 2, "#4ADE80");
      text(s, label, left + 19, y + 5, "#d8ffe6");
      return;
    }
    if (own.shown.born === null) {
      own.shown.born = t;
      if (own.shown.moved) hooks.speak(own.shown.words);
    }
    const age = t - own.shown.born;
    const still = hooks.reduced();
    const y = s.h - 25 - h + (still || !own.shown.moved ? 0 : Math.round((1 - Math.min(1, age * 6)) * 8));
    box(s, x, y, w, h, "#16121ff0", GOLD);
    // Sveta, and how far the owner is
    const face = portrait("mira");
    const tx = x + 31;
    box(s, x + 5, y + 5, 20, 20, "#2a2130", ROBOTS.mira.color);
    sprite(s, face, ROBOTS.mira.colors, x + 7, y + 8);
    text(s, "SVETA", tx, y + 6, GOLD, SMALL);
    text(s, next.title.toUpperCase(), tx + textWidth("SVETA", "3x5") + 6, y + 6, DIM, SMALL);
    const count = `${at + 1}/${steps.length}`;
    text(s, count, x + w - 6 - textWidth(count, "3x5"), y + 6, DIM, SMALL);
    let left = still ? Infinity : Math.floor(age * TYPING);
    lines.forEach((line, i) => {
      if (left > 0) text(s, line.slice(0, left), tx, y + 15 + i * 10, INK);
      left -= line.length;
    });
    let kx = tx;
    const ky = y + h - 13;
    for (const [key, label] of next.keys(f)) {
      const kw = textWidth(key, "3x5") + 6;
      box(s, kx, ky, kw, 9, "#fff1a8", OUTLINE);
      text(s, key, kx + 3, ky + 2, OUTLINE, SMALL);
      text(s, label.toUpperCase(), kx + kw + 3, ky + 2, INK, SMALL);
      kx += kw + textWidth(label.toUpperCase(), "3x5") + 10;
    }
    const hide = "HIDE";
    const hx = x + w - 6 - textWidth(hide, "3x5");
    text(s, hide, hx, ky + 2, DIM, SMALL);
    box(s, hx - 12, ky, 9, 9, DIM, OUTLINE);
    text(s, "H", hx - 9, ky + 2, OUTLINE, SMALL);
  }

  return { update, wake, toggle, step, action, drop, target, drawables, paint, progress, covers: () => ["pick", "place", "ride"].includes(step()?.id), holding: () => thing.held };
}

function paintMark(s, x, y, color) {
  for (let i = 0; i < 7; i += 1) for (const [dx, dy] of [[i - 3, Math.round((i - 3) * 0.6)], [3 - i, Math.round((i - 3) * 0.6)]]) s.rect(x + dx * 2 - 1, y + dy * 2, 3, 2, color);
  for (const [cx, cy, sx, sy] of [[-15, -8, 1, 1], [14, -8, -1, 1], [-15, 7, 1, -1], [14, 7, -1, -1]]) {
    s.rect(x + (sx > 0 ? cx : cx - 5), y + cy, 6, 1, color);
    s.rect(x + cx, y + (sy > 0 ? cy : cy - 3), 1, 4, color);
  }
}

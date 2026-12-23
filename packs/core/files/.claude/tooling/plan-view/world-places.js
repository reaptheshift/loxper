// Loxper world: where the project is built. createPlaces() is the window with the seven places, each as a picture with
// the build standing in it: go there for a look, or build there from now on. createJourney() is the ride between two of
// them, which also covers the moment the new city is made in. What moving does to the game is in world.js.

import { BIOMES, BIOME_NAMES } from "./city-kit.js";
import { OUTLINE, gridSurface, mix, noise } from "./world-art.js";
import { paintScene } from "./build-scenes.js";
import { finishedPicture } from "./build-blueprint.js";
import { paintSmall } from "./world-collection.js";
import { DRIVE, createVehicle, stepVehicle, vehicleDrawables, vehicleSkin } from "./vehicles.js";
import { describeError, fill, h, hintNodes, pixelIcon, pixelText, trapFocus } from "./world-chat.js";

// ================================================================ pure: words

const ABOUT = {
  meadow: "Green meadows, a mill and orchards. Everyone knows everyone.",
  sand: "Dunes, domes and market stalls. People wear long robes and look for shade.",
  snow: "Deep snow and warm windows. People wear thick coats and fur hats.",
  neon: "Always night, always lit. Nobody goes to bed.",
  rust: "Steam, pipes and old iron. Nothing is ever thrown away.",
  harbor: "Boats, gulls and a lighthouse. The sea decides what kind of day it is.",
  orbit: "A base on the moon, with the Earth in the sky. Nobody goes out without a suit.",
};
const lower = (name) => name.charAt(0).toLowerCase() + name.slice(1);

/** "sand" → "Desert bazaar", and inside a sentence "the desert bazaar", "in the desert bazaar". */
export const placeTitle = (place) => BIOMES[place].label;
export const placeName = (place) => `the ${lower(BIOMES[place].label.replace(/^The /, ""))}`;
export const inPlace = (place) => `${["harbor", "orbit"].includes(place) ? "at" : "in"} ${placeName(place)}`;

/** What a place is like, and what you'd ride there. */
export function placeWords(place) {
  const hauler = vehicleSkin(place, "hauler");
  return { about: ABOUT[place], ride: `Yours to ride: ${lower(vehicleSkin(place, "bike").name)}, and ${lower(hauler.name)} with ${lower(hauler.trailer)}.` };
}

/**
 * What can be done with the selected place. here: where the owner is; home: where the project is built; first: the
 * question before the first walk in. → { go, stay } (labels, or null) and which of them Enter means.
 */
export function choicesFor({ selected, here, home, first = false }) {
  if (first) return { go: null, stay: "Build here", main: "stay" };
  const go = selected === here ? null : selected === home ? "Go home" : "Look round";
  const stay = selected === home ? null : "Build here";
  return { go, stay, main: go ? "go" : stay ? "stay" : null };
}

// ================================================================ the ride

const LASTS = 2.4;
const OPENS = 0.35; // s: at its end the picture opens like blinds
const SLAT = 16;

/** The view of a place from the road, as big as the screen. */
export function journeyScene(place, w, height) {
  const g = gridSurface(w, height);
  const ground = roadOf(height);
  paintScene(g, place, ground);
  const [a, b, edge] = BIOMES[place].road;
  g.rect(0, ground + 8, w, 26, a);
  g.rect(0, ground + 7, w, 1, mix(edge, OUTLINE, 0.3));
  g.rect(0, ground + 34, w, 1, mix(edge, OUTLINE, 0.3));
  for (let y = ground + 9; y < ground + 33; y += 1) for (let x = 0; x < w; x += 1) if (noise(x >> 2, y, 9) > 0.86) g.px(x, y, b);
  for (let x = 6; x < w; x += 34) g.rect(x, ground + 20, 14, 2, edge);
  return g;
}
const roadOf = (height) => Math.round(height * 0.66);

/** rider: the character, dressed for the place · still: nothing moves, and it's shorter. */
export function createJourney({ place, w, h: height, rider, still = false }) {
  const lasts = still ? 1.1 : LASTS;
  let bike = createVehicle("bike", { x: still ? Math.round(w / 2) : -24, y: roadOf(height) + 26, dir: 0 });
  let age = 0;
  return {
    place,
    lasts,
    step(dt) {
      age += dt;
      if (!still) bike = stepVehicle(bike, { dx: 1, dy: 0, boost: w > 520 }, dt, () => false, {});
    },
    // to its end; only the blinds are left
    skip: () => (age = Math.max(age, lasts - OPENS)),
    age: () => age,
    // the engine, as world-sound.js wants it: 0 to 1
    speed: () => (still || age > lasts - OPENS ? null : Math.min(1, Math.hypot(bike.vx ?? 0, bike.vy ?? 0) / DRIVE.bike.top)),
    over: () => age >= lasts,
    // 0: the picture covers everything · up to 1: the city is seen
    opening: () => (still ? 0 : Math.max(0, Math.min(1, 1 - (lasts - age) / OPENS))),
    slats(open) {
      const wide = Math.ceil(SLAT * (1 - open));
      return Array.from({ length: Math.ceil(w / SLAT) }, (_, i) => ({ x: i * SLAT, w: wide }));
    },
    drawables: (t) => vehicleDrawables(bike, { biome: place, t, rider: rider(), reducedMotion: still }),
  };
}

// ================================================================ the window

const PICTURE = { w: 104, h: 70 };

/**
 * createPlaces(root, hooks) → { open({ first }), close(), isOpen() }
 * hooks: here() · home() · preview(place) → the blueprint that would stand there, or null · locked() → why nothing can
 * be kept, or null · note() → what's said under the pictures, or "" · go(place) · stay(place) → a promise · sound(name) ·
 * onClose()
 */
export function createPlaces(root, hooks) {
  let selected = null;
  let first = false;
  let trap = null;
  let painting = 0; // counts the openings: a painting that is no longer asked for stops
  let busy = false;

  const uid = `lx-places-${Math.random().toString(36).slice(2, 7)}`;
  const heading = h("h2", { id: `${uid}-title` }, pixelText("Where do we build?", { scale: 3 }));
  const closeButton = h("button", { type: "button", class: "lx-icon-button", "aria-label": "Close", title: "Close (Esc)", onclick: () => close() }, pixelIcon("close"));
  const about = h("div", { class: "lx-place-about", "aria-live": "polite" });
  const problem = h("p", { class: "lx-field-error", role: "alert" });
  const note = h("p", { class: "lx-note" });
  const goButton = h("button", { type: "button", class: "lx-button is-big", onclick: () => run("go") });
  const stayButton = h("button", { type: "button", class: "lx-button is-big", onclick: () => run("stay") });
  const cards = new Map(BIOME_NAMES.map((place) => {
    const input = h("input", { type: "radio", name: uid, value: place });
    const canvas = h("canvas", { width: PICTURE.w, height: PICTURE.h, "aria-hidden": "true" });
    const tag = h("span", { class: "lx-place-tag" });
    input.addEventListener("change", () => select(place));
    const card = h("label", { class: "lx-place" }, input, canvas, h("span", { class: "lx-place-name" }, pixelText(placeTitle(place), { scale: 2 })), tag);
    card.addEventListener("dblclick", () => run(choices().main));
    return [place, { card, input, canvas, tag }];
  }));
  const form = h(
    "form",
    { class: "lx-card lx-places", role: "dialog", "aria-modal": "true", "aria-labelledby": `${uid}-title`, novalidate: true },
    h(
      "div",
      { class: "lx-frame" },
      h("header", { class: "lx-card-head" }, heading, closeButton),
      h("div", { class: "lx-places-body" }, h("div", { class: "lx-places-grid", role: "radiogroup", "aria-labelledby": `${uid}-title` }, [...cards.values()].map((c) => c.card), about)),
      h("footer", { class: "lx-card-foot" }, h("div", { class: "lx-places-words" }, problem, note), h("div", { class: "lx-row" }, goButton, stayButton)),
    ),
  );
  const layer = h("div", { class: "lx-layer is-card", hidden: true }, form);
  root.append(layer);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    run(choices().main);
  });
  // Enter on a picture does what the bright button says.
  form.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.target.type !== "radio") return;
    event.preventDefault();
    run(choices().main);
  });

  const choices = () => choicesFor({ selected, here: hooks.here(), home: hooks.home(), first });

  function select(place) {
    selected = place;
    problem.textContent = "";
    render();
  }

  function render() {
    const [here, home] = [hooks.here(), hooks.home()];
    for (const [place, { card, input, tag }] of cards) {
      input.checked = place === selected;
      card.classList.toggle("is-on", place === selected);
      const label = first ? (place === home ? "Suggested" : "") : place === home ? "Your build is here" : place === here ? "You are here" : "";
      fill(tag, label ? pixelText(label.toUpperCase(), { scale: 2, small: true }) : "");
      tag.hidden = !label;
    }
    const words = placeWords(selected);
    const blueprint = hooks.preview(selected);
    fill(
      about,
      h("strong", { text: placeTitle(selected) }),
      h("p", { text: words.about }),
      blueprint ? h("p", { text: `What stands there: ${blueprint.name}, ${blueprint.what}.` }) : null,
      h("p", { class: "lx-note", text: words.ride }),
    );
    const { go, stay, main } = choices();
    const locked = hooks.locked();
    for (const [button, label, id] of [[goButton, go, "go"], [stayButton, stay, "stay"]]) {
      button.hidden = !label;
      if (label) fill(button, pixelText(label, { scale: 2 }));
      button.classList.toggle("is-primary", main === id);
      button.disabled = busy || (id === "stay" && Boolean(locked));
    }
    note.textContent = first ? "You can change it at any time, in the menu." : !go && !stay ? "This is where you are, and where you build." : stay && locked ? locked : hooks.note();
  }

  async function run(what) {
    if (!what || busy) return;
    const place = selected;
    if (what === "go") {
      close();
      return hooks.go(place);
    }
    if (hooks.locked()) return;
    busy = true;
    render();
    try {
      await hooks.stay(place);
      busy = false;
      close();
    } catch (error) {
      busy = false;
      render();
      const said = describeError(error);
      fill(problem, `That couldn't be saved. ${said.title}. `, hintNodes(said.body));
    }
  }

  // One picture a frame, so the window is there at once.
  function paint(turn, list = [...BIOME_NAMES]) {
    const place = list.shift();
    if (!place || turn !== painting) return;
    const blueprint = hooks.preview(place);
    const g = paintSmall(blueprint ? { finished: true, place, picture: finishedPicture(blueprint) } : { finished: true, place, picture: null }, PICTURE.w, PICTURE.h, 9);
    cards.get(place).canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(g.data.buffer), g.w, g.h), 0, 0);
    requestAnimationFrame(() => paint(turn, list));
  }

  function open(options = {}) {
    if (!layer.hidden) return;
    first = Boolean(options.first);
    busy = false;
    problem.textContent = "";
    selected = hooks.here();
    layer.hidden = false;
    render();
    painting += 1;
    paint(painting, [selected, ...BIOME_NAMES.filter((place) => place !== selected)]);
    trap = trapFocus(form, { onEscape: () => close() });
    cards.get(selected).input.focus();
    hooks.sound("open");
  }

  function close() {
    if (layer.hidden || busy) return;
    painting += 1;
    layer.hidden = true;
    trap?.release();
    hooks.onClose();
  }

  return { open, close, isOpen: () => !layer.hidden };
}

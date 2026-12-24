// Loxper world: "Who's walking in?" createCard() makes the owner's character: the crew draws it from a photo, or it is
// put together by hand. createCrewSettings() lists the five robots with their tool and model, for the page's Tab panel.
// The colours of a photo are read in the browser (pure functions below, tested in Node); a photo is sent only when the
// owner presses "Let the crew draw me", smaller and without its metadata.

import { CREW } from "./world-voice.js";
import { canvasSurface, createRandom, hashString, mix, paintRobot, text } from "./world-art.js";
import { CHARACTER_COLORS, CHARACTER_OPTIONS, normalizeCharacter, paintCharacter, paintCharacterPortrait, randomCharacter } from "./player-art.js";
import { badgeElement, modelOf } from "./model-badges.js";
import { CHAT_ONLY_NOTE, CREW_ORDER, FACE, createApi, createModelPicker, describeError, fill, h, hintNodes, installedProviders, paintFace, pixelIcon, pixelText, reducedMotion, settingFor, trapFocus } from "./world-chat.js";

// ================================================================ pure: words

const NAMES = {
  hair: { buzz: "Buzz cut", sidepart: "Side part", longcurly: "Long curls", mohawk: "Mohawk", receding: "High hairline", balding: "Bald on top" },
  beard: { none: "No beard", short: "Trimmed", full: "Full beard", long: "Long beard" },
  glasses: { none: "No glasses", sun: "Sunglasses", aviator: "Aviators" },
  hat: { none: "No hat", sunhat: "Straw hat", hardhat: "Hard hat", helmet: "Motorbike helmet", furhat: "Fur hat", flatcap: "Flat cap", bowler: "Bowler hat", souwester: "Rain hat", bubble: "Glass helmet" },
  top: { tee: "T-shirt", tank: "Tank top", striped: "Stripes", vest: "Work vest", parka: "Winter coat", glowjacket: "Light jacket" },
  bottom: { longskirt: "Long skirt" },
  build: { regular: "Average" },
};
/** An option's name for people: styleName("hair", "sidepart") → "Side part". */
export const styleName = (slot, style) => NAMES[slot]?.[style] ?? `${style.charAt(0).toUpperCase()}${style.slice(1)}`;

/** What a top's second colour is on: "jacket" → "the shirt under it"; null when it has none. */
export const accentOf = (top) => /accent: ([^)]+)\)/.exec(CHARACTER_OPTIONS.top[top] ?? "")?.[1] ?? null;

/** Who would look at the photo: the same choice the server makes (Sveta's tool if it can see images, else the first that can). */
export function drawerOf(session) {
  const able = installedProviders(session).filter((p) => p.images !== false);
  const sveta = session?.crew?.mira;
  const provider = able.find((p) => p.id === sveta?.provider) ?? able[0];
  if (!provider) return null;
  const model = modelOf({ provider: provider.id, model: provider.id === sveta?.provider ? sveta.model : null });
  return { id: provider.id, label: provider.label || model.tool, company: model.company, model };
}

/** Where the photo goes, before it goes anywhere. */
export function photoNote(session) {
  const drawer = drawerOf(session);
  if (!drawer) return "No agent tool here can look at a photo, so your colours are read from it in this browser. It isn't sent or saved anywhere.";
  const where = session?.saving?.kept === false ? "in a temporary folder that is deleted when the server stops" : "in this project's `.loxper/world/` folder, which git ignores";
  const seenBy = drawer.company ? `shown to ${drawer.label}, so ${drawer.company === drawer.label ? "to the company behind it" : `to ${drawer.company}`}` : `shown to ${drawer.label} on this computer`;
  return `If the crew draws you, a smaller copy of the photo is saved ${where}, and ${seenBy}. It goes nowhere else.`;
}

// Nothing here is a fact about the photo: it's what five robots sound like around one easel.
export const DRAWING_LINES = [
  ["bram", "Hold still. Building a nose."],
  ["toma", "Two ears. Seen."],
  ["nixie", "What if the hat falls off?"],
  ["mendel", "A little off on the left. Mending."],
  ["mira", "One at a time, please."],
  ["bram", "Hair next. Need a smaller hammer."],
  ["nixie", "Does it still look like you upside down?"],
  ["toma", "The chin is not seen yet."],
  ["mendel", "Only what's in the photo. Not a hair more."],
];

// ================================================================ pure: colours from a photo

const distance = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const toHex = (c) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;

/**
 * k-means: [[r, g, b], …] → { centres, labels }. The same picture always gives the same colours: it starts from the
 * middle pixel, and every next start is the pixel furthest from the ones before it, so a small shirt isn't lost in a big wall.
 */
export function clusterColors(pixels, count = 8, rounds = 10) {
  let centres = [pixels[Math.floor(pixels.length / 2)].slice()];
  const nearest = pixels.map((p) => distance(p, centres[0]));
  while (centres.length < count) {
    const far = nearest.reduce((best, d, i) => (d > nearest[best] ? i : best), 0);
    centres.push(pixels[far].slice());
    pixels.forEach((p, i) => (nearest[i] = Math.min(nearest[i], distance(p, pixels[far]))));
  }
  let labels = new Array(pixels.length).fill(0);
  for (let round = 0; round < rounds; round += 1) {
    labels = pixels.map((p) => centres.reduce((best, c, k) => (distance(p, c) < distance(p, centres[best]) ? k : best), 0));
    centres = centres.map((c, k) => {
      const members = pixels.filter((_, i) => labels[i] === k);
      return members.length ? [0, 1, 2].map((ch) => members.reduce((sum, p) => sum + p[ch], 0) / members.length) : c;
    });
  }
  return { centres, labels };
}

const looksLikeSkin = ([r, g, b]) => r > 55 && r > g && g >= b * 0.82 && r - b > 12 && r - b < 150 && r - g < 95;

/**
 * Skin, hair and clothes from a square photo of a person (RGBA bytes, w×h): the face is expected around the middle, the
 * hair above it, the clothes at the bottom. What the edges are made of counts as background and is never the hair.
 * → { skin, hair, top } as "#rrggbb"
 */
export function samplePhoto(data, w, height) {
  const pixels = [];
  for (let i = 0; i < w * height; i += 1) pixels.push([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]);
  const { centres, labels } = clusterColors(pixels);
  const count = (x0, y0, x1, y1) => {
    const seen = new Array(centres.length).fill(0);
    for (let y = Math.floor(y0 * height); y < Math.ceil(y1 * height); y += 1) for (let x = Math.floor(x0 * w); x < Math.ceil(x1 * w); x += 1) seen[labels[y * w + x]] += 1;
    return seen;
  };
  const most = (seen, allowed = () => true) => seen.map((n, k) => [n, k]).filter(([n, k]) => n > 0 && allowed(k)).sort((a, b) => b[0] - a[0])[0]?.[1];
  const centre = count(0.36, 0.36, 0.64, 0.62);
  const skin = most(centre, (k) => looksLikeSkin(centres[k])) ?? most(centre);
  const left = count(0, 0, 0.1, 0.5);
  const right = count(0.9, 0, 1, 0.5);
  const background = most(left.map((n, k) => n + right[k]));
  const near = (k, other) => other != null && distance(centres[k], centres[other]) < 900;
  const above = count(0.3, 0.06, 0.7, 0.34);
  const hair = most(above, (k) => !near(k, skin) && !near(k, background)) ?? most(above, (k) => !near(k, skin)) ?? skin;
  const below = count(0.25, 0.86, 0.75, 1);
  const top = most(below, (k) => !near(k, skin) && !near(k, background)) ?? most(below, (k) => !near(k, skin)) ?? most(below);
  return { skin: toHex(centres[skin]), hair: toHex(centres[hair]), top: toHex(centres[top]) };
}

/** The character with a photo's colours: the styles stay as they are. */
export function withPhotoColors(character, { skin, hair, top }) {
  const c = normalizeCharacter(character);
  return normalizeCharacter({ ...c, skin, hair: { ...c.hair, color: hair }, beard: { ...c.beard, color: hair }, top: { ...c.top, color: top } });
}

// ================================================================ the photo in the browser

async function openPhoto(file) {
  try {
    return await createImageBitmap(file);
  } catch {
    throw new Error("This browser can't open that picture. Try a PNG or a JPG.");
  }
}

// Smaller, and drawn anew: where and when it was taken stays behind.
async function smallCopy(bitmap, most = 1024) {
  const scale = Math.min(1, most / Math.max(bitmap.width, bitmap.height));
  const canvas = h("canvas", { width: Math.max(1, Math.round(bitmap.width * scale)), height: Math.max(1, Math.round(bitmap.height * scale)) });
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture couldn't be made smaller."))), "image/jpeg", 0.9));
}

function squarePixels(bitmap, size) {
  const canvas = h("canvas", { width: size, height: size });
  const g = canvas.getContext("2d", { willReadFrequently: true });
  const side = Math.min(bitmap.width, bitmap.height);
  // people hold a phone upright: in a tall photo the face is above the middle
  g.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) * 0.35, side, side, 0, 0, size, size);
  return g.getImageData(0, 0, size, size).data;
}

// ================================================================ the card

const STAGE = { w: 88, h: 76 };
const SLOTS = [
  { slot: "hair", label: "Hair", colors: "hair" },
  { slot: "beard", label: "Beard", colors: "hair" },
  { slot: "glasses", label: "Glasses", colors: "cloth" },
  { slot: "hat", label: "Hat", colors: "cloth" },
  { slot: "top", label: "Top", colors: "cloth" },
  { slot: "bottom", label: "Legs", colors: "cloth" },
];
const COLORLESS = new Set(["none", "bald"]);

/**
 * createCard(root, options) → { open(character | null) → Promise<{ name, character, saved } | null>, close(), isOpen(), setSession(session), destroy() }
 * options: { api = createApi(), session, onSave({ name, character, saved }), onClose() }
 * Without a session it uses the one the API client read last.
 * open() takes what /api/session gave as `character` (its `name` with it), or { name, character } as onSave gives it. Esc and ✕ resolve to null: nothing changed.
 */
export function createCard(root, { api = createApi(), session: given = null, onSave = () => {}, onClose = () => {} } = {}) {
  let session = given;
  let current = null;
  let photo = null; // { file, bitmap, url }
  let drawing = null; // { stop, label, since, pixels }
  let cheer = 0;
  let trap = null;
  let settle = null;
  let timer = null;
  let beat = 0;
  let touched = false; // the owner chose something: the name no longer picks the character
  let drawn = false; // the crew has drawn this photo

  const uid = `lx-card-${Math.random().toString(36).slice(2, 7)}`;
  const stage = h("canvas", { class: "lx-stage", width: STAGE.w, height: STAGE.h, role: "img", "aria-label": "Your character" });
  const face = h("canvas", { class: "lx-you-face", width: 32, height: 32, "aria-hidden": "true" });
  const plate = h("div", { class: "lx-you-name" });
  const name = h("input", { type: "text", id: `${uid}-name`, class: "lx-input", maxlength: "24", autocomplete: "nickname", spellcheck: "false" });
  const picking = h("input", { type: "file", accept: "image/*", hidden: true, tabindex: "-1" });
  const photoBox = h("div", { class: "lx-photo" });
  const status = h("div", { class: "lx-drawing", hidden: true });
  const problem = h("p", { class: "lx-field-error", role: "alert" });
  const rows = h("div", { class: "lx-slots" });
  const live = h("p", { class: "lx-sr", "aria-live": "polite" });
  const dice = h("button", { type: "button", class: "lx-button" }, pixelIcon("dice"), h("span", { text: "Surprise me" }));
  const walkIn = h("button", { type: "submit", class: "lx-button is-primary is-big" }, pixelText("Walk in", { scale: 2 }));
  const closeButton = h("button", { type: "button", class: "lx-icon-button", "aria-label": "Close without changing anything", title: "Close (Esc)" }, pixelIcon("close"));
  const form = h(
    "form",
    { class: "lx-card", role: "dialog", "aria-modal": "true", "aria-labelledby": `${uid}-title`, novalidate: true },
    h(
      "div",
      { class: "lx-frame" },
      h("header", { class: "lx-card-head" }, h("h2", { id: `${uid}-title` }, pixelText("Who's walking in?", { scale: 3 })), closeButton),
      h(
        "div",
        { class: "lx-card-body" },
        h("div", { class: "lx-card-stage" }, h("div", { class: "lx-stage-box" }, stage, h("div", { class: "lx-you" }, face, plate)), status),
        h("div", { class: "lx-card-form" }, h("div", { class: "lx-field" }, h("label", { class: "lx-label", for: `${uid}-name`, text: "Your name" }), name), photoBox, problem, rows),
      ),
      h("footer", { class: "lx-card-foot" }, dice, walkIn),
    ),
    picking,
    live,
  );
  const layer = h("div", { class: "lx-layer is-card", hidden: true }, form);
  root.append(layer);

  const say = (message) => (problem.textContent = message);
  const ownerName = () => name.value.trim().slice(0, 24) || "Owner";

  // ---------------------------------------------------------------- the stage

  const WALK = ["down", "down", "right", "up", "left"]; // twice towards you: that's the side people look at
  function paintStage() {
    const s = canvasSurface(stage.getContext("2d"));
    s.rect(0, 0, STAGE.w, STAGE.h, "#1f1a3a");
    const horizon = 50;
    for (let i = 0; i < 26; i += 1) {
      const random = createRandom(i * 97 + 11);
      const x = Math.floor(random() * STAGE.w);
      const y = Math.floor(random() * (horizon - 6));
      s.px(x, y, Math.floor(beat / 6 + i) % 9 ? "#4a4270" : "#f6e6c8");
    }
    s.rect(0, horizon, STAGE.w, STAGE.h - horizon, "#3a3266");
    s.rect(0, horizon, STAGE.w, 1, "#5d5488");
    if (drawing) return paintEasel(s);
    // tiles slide towards you while the character walks in place
    const roll = reducedMotion() ? 0 : beat % 8;
    for (let y = horizon + 2 + (roll >> 1); y < STAGE.h; y += 6) s.rect(0, y, STAGE.w, 1, "#443d72");
    const scale = 2;
    const x = Math.round(STAGE.w / 2 - 8 * scale);
    const y = STAGE.h - 8 - 24 * scale;
    for (let i = 0; i < 3; i += 1) s.rect(x + 2 + i * 2, y + 24 * scale - 2 + i, 28 - i * 4, 1, "#2a2450");
    const big = { w: 16, h: 24, px: (px, py, c) => px >= 0 && py >= 0 && px < 16 && py < 24 && s.rect(x + px * scale, y + py * scale, scale, scale, c), rect: (rx, ry, rw, rh, c) => s.rect(x + rx * scale, y + ry * scale, rw * scale, rh * scale, c) };
    const still = reducedMotion();
    if (cheer > beat) paintCharacter(big, current, { dir: "down", pose: "cheer", step: Math.floor(beat / 2) % 4 }, 0, 0);
    else paintCharacter(big, current, { dir: still ? "down" : WALK[Math.floor(beat / 16) % WALK.length], pose: still ? "stand" : "walk", step: Math.floor(beat / 2) % 4 }, 0, 0);
  }

  // Rade at the easel: the photo appears in big pixels, one dab at a time, and never quite finishes before the answer.
  function paintEasel(s) {
    const side = 32;
    const x0 = 42;
    const y0 = 14;
    for (const [lx, w] of [[x0 - 1, 2], [x0 + side - 1, 2], [x0 + side / 2 - 1, 2]]) s.rect(lx, y0 + side, w, 22, "#5a341a");
    s.rect(x0 - 3, y0 - 3, side + 6, side + 6, "#16121f");
    s.rect(x0 - 2, y0 - 2, side + 4, side + 4, "#7a4a26");
    s.rect(x0, y0, side, side, "#f6e6c8");
    const cells = 16;
    const age = beat - drawing.since;
    const shown = Math.floor(cells * cells * 0.94 * (1 - Math.exp(-age / 90)));
    for (let i = 0; i < shown; i += 1) {
      const at = drawing.order[i];
      const [cx, cy] = [at % cells, Math.floor(at / cells)];
      s.rect(x0 + cx * 2, y0 + cy * 2, 2, 2, drawing.pixels[at]);
    }
    const last = drawing.order[Math.max(0, shown - 1)];
    s.rect(x0 + (last % cells) * 2, y0 + Math.floor(last / cells) * 2, 2, 2, "#fff1a8");
    const still = reducedMotion();
    const frame = still ? "rest" : ["work", "work2"][Math.floor(beat / 3) % 2];
    paintRobot(s, "bram", frame, 20, 46);
    paintRobot(s, "nixie", still ? "rest" : ["rest", "tap"][Math.floor(beat / 5) % 2], 3, 42);
  }

  function tick() {
    beat += 1;
    paintStage();
    if (drawing && beat % 36 === 0) sayLine();
  }
  function redraw() {
    fill(plate, pixelText(ownerName(), { scale: 2 }));
    const g = face.getContext("2d");
    g.clearRect(0, 0, 32, 32);
    const s = canvasSurface(g);
    // while the crew draws, nobody knows yet who it will be
    if (drawing) text({ px: (x, y, c) => s.rect(8 + x * 3, 6 + y * 3, 3, 3, c), rect: () => {} }, "?", 0, 0, "#8b7fc0");
    else paintCharacterPortrait(s, current, 0, 0, 32);
    paintStage();
  }

  // ---------------------------------------------------------------- the photo

  function photoRow() {
    const drawer = drawerOf(session);
    const choose = h("button", { type: "button", class: "lx-photo-drop", onclick: () => picking.click() }, photo ? h("img", { src: photo.url, alt: "Your photo" }) : pixelIcon("camera", 3), h("span", {}, h("strong", { text: photo ? "Another photo" : "Add a photo" }), h("small", { text: photo ? photo.file.name : "Click, paste or drop it here. Or skip it." })));
    fill(
      photoBox,
      choose,
      photo
        ? h(
            "div",
            { class: "lx-row" },
            drawer ? h("button", { type: "button", class: `lx-button${drawn ? "" : " is-primary"}`, onclick: letThemDraw }, drawn ? "Draw me again" : "Let the crew draw me") : null,
            h("button", { type: "button", class: `lx-button${drawer ? "" : " is-primary"}`, onclick: takeColors }, drawer ? "Just take its colours" : "Take its colours"),
          )
        : null,
      photo ? h("p", { class: "lx-note" }, hintNodes(photoNote(session)), drawer ? " Taking its colours sends nothing." : null) : null,
    );
  }

  async function usePhoto(file) {
    if (!file || drawing) return;
    say("");
    if (!/^image\/(?!svg)/.test(file.type)) return say(`${file.name || "That"} isn't a picture. A PNG or a JPG works.`);
    try {
      const bitmap = await openPhoto(file);
      if (photo) URL.revokeObjectURL(photo.url);
      photo = { file, bitmap, url: URL.createObjectURL(file) };
      drawn = false;
      photoRow();
      photoBox.querySelector(".lx-button")?.focus();
    } catch (error) {
      say(error.message);
    }
  }
  picking.addEventListener("change", () => {
    usePhoto(picking.files[0]);
    picking.value = "";
  });
  layer.addEventListener("paste", (event) => {
    const file = [...(event.clipboardData?.files ?? [])][0];
    if (!file) return;
    event.preventDefault();
    usePhoto(file);
  });
  layer.addEventListener("dragover", (event) => {
    event.preventDefault();
    form.classList.add("is-dropping");
  });
  layer.addEventListener("dragleave", (event) => !event.relatedTarget && form.classList.remove("is-dropping"));
  layer.addEventListener("drop", (event) => {
    event.preventDefault();
    form.classList.remove("is-dropping");
    usePhoto(event.dataTransfer?.files?.[0]);
  });

  function takeColors() {
    if (!photo) return;
    current = withPhotoColors(current, samplePhoto(squarePixels(photo.bitmap, 48), 48, 48));
    touched = true;
    cheer = beat + 10;
    redraw();
    drawRows();
    live.textContent = "Your colours are in. Choose the rest by hand.";
  }

  async function letThemDraw() {
    if (!photo || drawing) return;
    say("");
    const drawer = drawerOf(session);
    const stop = new AbortController();
    const cells = 16;
    const data = squarePixels(photo.bitmap, cells);
    const pixels = Array.from({ length: cells * cells }, (_, i) => toHex([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]));
    const random = createRandom(hashString(photo.file.name));
    // dabs go roughly from the middle outwards: the face first
    const rank = pixels.map((_, i) => Math.hypot((i % cells) - 7.5, Math.floor(i / cells) - 7) + random() * 5);
    const order = pixels.map((_, i) => i).sort((a, b) => rank[a] - rank[b]);
    drawing = { stop, since: beat, pixels, order, line: 0 };
    setBusy(true);
    const label = h("strong", { text: "Sending your photo" });
    const said = h("p", { class: "lx-drawing-line" });
    fill(status, label, said, h("button", { type: "button", class: "lx-button", onclick: () => stop.abort() }, "Stop"));
    drawing.said = said;
    sayLine();
    status.querySelector("button").focus();
    live.textContent = `The crew is drawing you, with ${drawer.label}.`;
    let failure = null;
    try {
      const saved = await api.upload(new File([await smallCopy(photo.bitmap)], "photo.jpg", { type: "image/jpeg" }), { signal: stop.signal });
      const last = await api.drawCharacter(saved.id, (event) => {
        if (event.type === "tool" && event.label) label.textContent = String(event.label).replace(/^./, (first) => first.toUpperCase());
      }, stop.signal);
      if (last.type === "character") current = normalizeCharacter(last.character);
      else if (last.type === "error") failure = { kind: "agent", code: last.code, detail: String(last.message ?? ""), hint: String(last.hint ?? "") };
    } catch (error) {
      if (error?.name === "AbortError") api.stopChat("character").catch(() => {}); // the drawing is a turn like any other
      else failure = error;
    }
    drawing = null;
    setBusy(false);
    if (failure) {
      const described = describeError(failure, { provider: drawer.id });
      fill(problem, `${described.title}. `, hintNodes(described.body), " Or take its colours and choose the rest by hand.");
    } else if (!stop.signal.aborted) {
      touched = true;
      cheer = beat + 24;
      drawn = true;
      photoRow();
      live.textContent = "That's you. Change anything you like.";
      drawRows();
    }
    redraw();
    (failure || stop.signal.aborted ? photoBox.querySelector(".lx-button") : walkIn)?.focus();
  }
  function sayLine() {
    const [who, words] = DRAWING_LINES[drawing.line % DRAWING_LINES.length];
    drawing.line += 1;
    fill(drawing.said, h("span", { style: { color: mix(CREW[who].color, "#ffffff", 0.3) }, text: `${CREW[who].name}: ` }), words);
  }
  function setBusy(on) {
    status.hidden = !on;
    form.classList.toggle("is-drawing", on);
    for (const element of [photoBox, rows, dice, walkIn]) element.inert = on;
    if (current) redraw();
  }

  // ---------------------------------------------------------------- by hand

  function swatches(label, options, value, onPick) {
    const group = `${uid}-${Math.random().toString(36).slice(2, 7)}`;
    const known = options.includes(value);
    const custom = h("input", { type: "color", value, "aria-label": `${label}: your own colour`, title: "Your own colour" });
    const wrap = h("label", { class: `lx-swatch is-custom${known ? "" : " is-on"}`, style: { "--c": known ? "transparent" : value } }, custom);
    const inputs = options.map((color, i) => {
      const input = h("input", { type: "radio", name: group, value: color, checked: color === value, "aria-label": `${label}: colour ${i + 1}` });
      input.addEventListener("change", () => {
        wrap.classList.remove("is-on");
        onPick(color);
      });
      return h("label", { class: "lx-swatch", style: { "--c": color } }, input);
    });
    custom.addEventListener("input", () => {
      for (const label of inputs) label.firstChild.checked = false;
      wrap.classList.add("is-on");
      wrap.style.setProperty("--c", custom.value);
      onPick(custom.value);
    });
    return h("div", { class: "lx-swatches", role: "radiogroup", "aria-label": `${label}, colour` }, inputs, wrap);
  }

  function change(patch, { rebuild = false } = {}) {
    current = normalizeCharacter({ ...current, ...patch });
    touched = true;
    redraw();
    if (rebuild) drawRows();
  }

  // ◀ and ▶ are for the mouse; the keyboard and screen readers have the list between them.
  function stepper(slot, label, value, onPick) {
    const styles = Object.keys(CHARACTER_OPTIONS[slot]);
    const select = h("select", { class: "lx-step-select", "aria-label": label, "data-slot": slot }, styles.map((style) => h("option", { value: style, selected: style === value, text: styleName(slot, style) })));
    select.addEventListener("change", () => onPick(select.value));
    const turn = (by) => onPick(styles[(styles.indexOf(value) + by + styles.length) % styles.length]);
    const arrow = (icon, by) => h("button", { type: "button", class: "lx-step-arrow", tabindex: "-1", "aria-hidden": "true", onclick: () => turn(by) }, pixelIcon(icon));
    return h("div", { class: "lx-stepper" }, arrow("left", -1), select, arrow("right", 1));
  }

  function drawRows() {
    const c = current;
    const focused = rows.contains(document.activeElement) ? document.activeElement.dataset.slot : null;
    const row = (label, control, colors) => h("div", { class: "lx-slot" }, h("span", { class: "lx-label", "aria-hidden": "true", text: label }), control, colors);
    fill(
      rows,
      row("Skin", null, swatches("Skin", CHARACTER_COLORS.skin, c.skin, (skin) => change({ skin }))),
      row("Eyes", null, swatches("Eyes", CHARACTER_COLORS.eyes, c.eyes, (eyes) => change({ eyes }))),
      SLOTS.flatMap(({ slot, label, colors }) => {
        const accent = slot === "top" ? accentOf(c.top.style) : null;
        return [
          row(
            label,
            // a style that has no colour (or another accent) changes the row itself
            stepper(slot, label, c[slot].style, (style) => change({ [slot]: { ...current[slot], style } }, { rebuild: true })),
            COLORLESS.has(c[slot].style) ? null : swatches(label, CHARACTER_COLORS[colors], c[slot].color, (color) => change({ [slot]: { ...current[slot], color } })),
          ),
          accent ? row("", h("span", { class: "lx-accent", text: accent }), swatches(`Top, ${accent}`, CHARACTER_COLORS.cloth, c.top.accent, (value) => change({ top: { ...current.top, accent: value } }))) : null,
        ];
      }),
      row("Shoes", null, swatches("Shoes", CHARACTER_COLORS.cloth, c.shoes, (shoes) => change({ shoes }))),
      row("Build", stepper("build", "Build", c.build, (build) => change({ build }, { rebuild: true })), null),
      h(
        "div",
        { class: "lx-slot" },
        h("span", { class: "lx-label", "aria-hidden": "true", text: "Extras" }),
        h(
          "div",
          { class: "lx-chips", role: "group", "aria-label": "Extras" },
          Object.keys(CHARACTER_OPTIONS.extras).map((extra) => {
            const input = h("input", { type: "checkbox", checked: c.extras.includes(extra) });
            input.addEventListener("change", () => change({ extras: input.checked ? [...current.extras, extra] : current.extras.filter((e) => e !== extra) }));
            return h("label", { class: "lx-chip" }, input, h("span", { text: styleName("extras", extra) }));
          }),
        ),
      ),
    );
    if (focused) rows.querySelector(`[data-slot="${focused}"]`)?.focus();
  }

  dice.addEventListener("click", () => {
    current = randomCharacter(Math.floor(Math.random() * 1e9));
    touched = true;
    cheer = beat + 8;
    redraw();
    drawRows();
  });
  name.addEventListener("input", () => {
    // until something is chosen, the name decides who shows up
    if (!touched) {
      current = randomCharacter(hashString(ownerName().toLowerCase()));
      drawRows();
    }
    redraw();
  });

  // ---------------------------------------------------------------- walking in

  let withoutSaving = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (drawing) return;
    const result = { name: ownerName(), character: current, saved: false };
    if (session && !withoutSaving) {
      walkIn.disabled = true;
      say("");
      try {
        await api.saveCharacter({ ...current, name: result.name });
        result.saved = true;
      } catch (error) {
        const said = describeError(error);
        fill(problem, `Your character couldn't be saved. ${said.title}. `, hintNodes(said.body));
        fill(walkIn, pixelText("Walk in anyway", { scale: 2 }));
        withoutSaving = true;
        return;
      } finally {
        walkIn.disabled = false;
      }
    }
    finish(result);
  });

  function finish(result) {
    if (layer.hidden) return;
    drawing?.stop.abort();
    layer.hidden = true;
    clearInterval(timer);
    trap?.release();
    if (photo) URL.revokeObjectURL(photo.url);
    photo = null;
    const done = settle;
    settle = null;
    if (result) onSave(result);
    onClose();
    done?.(result);
  }
  closeButton.addEventListener("click", () => finish(null));

  function open(character = null) {
    if (!layer.hidden) finish(null);
    session ??= api.current?.() ?? null;
    withoutSaving = false;
    touched = Boolean(character);
    name.value = character?.name ?? "";
    current = character ? normalizeCharacter(character.character ?? character) : randomCharacter(hashString(ownerName().toLowerCase()));
    say("");
    setBusy(false);
    fill(walkIn, pixelText("Walk in", { scale: 2 }));
    layer.hidden = false;
    photoRow();
    drawRows();
    redraw();
    trap = trapFocus(form, { onEscape: () => (drawing ? drawing.stop.abort() : finish(null)) });
    timer = setInterval(tick, 90);
    name.focus();
    form.querySelector(".lx-card-body").scrollTop = 0;
    return new Promise((resolve) => (settle = resolve));
  }

  return {
    open,
    close: () => finish(null),
    isOpen: () => !layer.hidden,
    setSession(value) {
      session = value;
      if (!layer.hidden && !drawing) photoRow();
    },
    destroy() {
      finish(null);
      layer.remove();
    },
  };
}

// ================================================================ the crew's tools and models, in one list

/**
 * createCrewSettings(root, options) → { element, setSession(session) (render does the same), destroy() }
 * options: { api = createApi(), session, crew = CREW, portrait(canvas, who, mood), onChange(crew) }
 * onChange gets the whole crew: { mira: { provider, model, source }, … }.
 */
export function createCrewSettings(root, { api = createApi(), session = null, crew = CREW, portrait = paintFace, onChange = () => {} } = {}) {
  let openFor = null; // a robot's key, "all", or null
  let sessionError = null;
  const element = h("div", { class: "lx-crew" });
  root.append(element);
  // Typing and choosing here is not walking: only Esc goes on to the page, and not while a row is open.
  element.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return event.stopPropagation();
    if (!openFor) return;
    event.preventDefault();
    event.stopPropagation();
    show(null);
  });

  async function save(who, value) {
    const targets = who === "all" ? CREW_ORDER : [who];
    const saved = await api.saveCrew(Object.fromEntries(targets.map((key) => [key, value])));
    session.crew = saved?.crew ?? { ...session.crew, ...Object.fromEntries(targets.map((key) => [key, value])) };
    onChange(session.crew);
    show(null);
  }

  function show(who, { focus = true } = {}) {
    const before = openFor;
    openFor = who;
    draw();
    if (focus) element.querySelector(who ? ".lx-picker input:checked, .lx-picker input" : `[data-for="${before}"]`)?.focus();
  }

  function pickerFor(who) {
    const setting = settingFor(session, who === "all" ? "mira" : who);
    const name = who === "all" ? "the whole crew" : crew[who].name;
    return createModelPicker({
      session,
      value: setting,
      title: who === "all" ? "Everyone answers with" : `${name} answers with`,
      submitLabel: "Use it",
      onSave: (value) => save(who, value),
      onReset: who === "all" || setting?.source === "saved" ? () => save(who, null).catch(() => {}) : null,
      onCancel: () => show(null),
    }).element;
  }

  function draw() {
    if (!session && sessionError?.kind === "locked") return fill(element, h("p", { class: "lx-note", text: describeError(sessionError).body }));
    if (!session) return fill(element, h("p", { class: "lx-note", text: "This server is older than the game: it can't say which tools are here. Update Loxper in this project and start it again." }));
    const button = (who, label, text) => h("button", { type: "button", class: "lx-crew-change", "data-for": who, "aria-label": label, "aria-expanded": String(openFor === who), onclick: () => show(openFor === who ? null : who) }, text);
    fill(
      element,
      h(
        "ul",
        { class: "lx-crew-list" },
        CREW_ORDER.map((who) => {
          const canvas = h("canvas", { class: "lx-tab-face", width: FACE.w, height: FACE.h, "aria-hidden": "true" });
          portrait(canvas, who, "rest");
          const setting = settingFor(session, who);
          const model = modelOf(setting);
          const missing = (session.providers ?? []).find((p) => p.id === setting.provider)?.installed === false;
          return h(
            "li",
            { style: { "--who": crew[who].color } },
            h("div", { class: "lx-crew-row" }, canvas, h("div", { class: "lx-crew-text" }, h("strong", { text: crew[who].name }), badgeElement(model, { detail: true }), missing ? h("small", { class: "is-bad", text: "not installed here" }) : model.isDefault || !model.tool ? null : h("small", { text: `in ${model.tool}` })), button(who, `Change what ${crew[who].name} runs on`, "Change")),
            openFor === who ? pickerFor(who) : null,
          );
        }),
      ),
      openFor === "all" ? h("div", { class: "lx-crew-all" }, pickerFor("all")) : button("all", "Set all five at once", "Set all five at once"),
      h("p", { class: "lx-note", text: CHAT_ONLY_NOTE }),
    );
  }

  draw();
  function setSession(value, { error = null } = {}) {
    session = value;
    sessionError = error;
    if (!openFor) draw(); // an open row keeps what's being chosen
  }
  return {
    element,
    setSession,
    render: setSession,
    destroy: () => element.remove(),
  };
}

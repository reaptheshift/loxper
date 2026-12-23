// Loxper city: the owner's character. A character is a small JSON of features (what an agent sees in a photo, or what
// the owner picks in the card), and this file turns it into a person: 16×24 px in every pose and direction, and a bust
// portrait for the dialogue box. Pure: no DOM, no network, same JSON → same pixels.

import { PERSON } from "./city-kit.js";
import { OUTLINE, createRandom, mix, noise, parseColor } from "./world-art.js";

const W = PERSON.w;
const H = PERSON.h;

// ---------------------------------------------------------------- what a character can be

// Every slot's styles with a short description: the card shows them, and the agent that looks at the photo reads them.
export const CHARACTER_OPTIONS = {
  hair: {
    bald: "no hair at all",
    buzz: "shaved very short, the scalp shows",
    short: "short all around, a small fringe",
    sidepart: "short, parted on one side and combed over",
    quiff: "short sides, the front brushed up and back",
    undercut: "shaved sides, longer top swept to one side",
    spiky: "short, standing up in spikes",
    curly: "short to medium curls",
    afro: "big round afro",
    receding: "short, the hairline high at the temples",
    balding: "bald on top, hair on the sides and back",
    mohawk: "a tall strip in the middle, shaved sides",
    bob: "straight to the chin, with a fringe",
    wavy: "shoulder length, wavy, parted",
    long: "straight and long, past the shoulders",
    longcurly: "long, full curls past the shoulders",
    ponytail: "pulled back into a ponytail",
    bun: "pulled up into a bun on top",
    braids: "two braids over the shoulders",
    dreads: "dreadlocks to the shoulders",
  },
  beard: {
    none: "clean shaven",
    stubble: "a few days of stubble",
    moustache: "moustache only",
    goatee: "moustache and chin, bare cheeks",
    short: "short trimmed full beard",
    full: "thick full beard",
    long: "long beard down to the chest",
  },
  glasses: {
    none: "no glasses",
    round: "round thin frames",
    square: "square or thick frames",
    sun: "dark sunglasses",
    aviator: "big tinted aviators, thin metal frame",
    visor: "a glowing strip across both eyes",
  },
  hat: {
    none: "nothing on the head",
    cap: "baseball cap",
    beanie: "knitted beanie",
    fedora: "fedora with a band",
    sunhat: "wide straw hat",
    hardhat: "builder's hard hat",
    helmet: "motorbike helmet, visor up",
    crown: "a golden crown",
    headscarf: "headscarf (hijab): covers the hair and neck",
    turban: "wrapped turban: covers the hair",
    furhat: "winter hat with fur and ear flaps",
    flatcap: "flat tweed cap",
    bowler: "round bowler hat with a band",
    souwester: "rain hat, the brim long at the back",
    goggles: "work goggles pushed up on the forehead",
    bubble: "a spacesuit's glass helmet, the head shows through",
  },
  top: {
    tee: "T-shirt",
    shirt: "buttoned shirt with a collar",
    hoodie: "hoodie with a pocket (accent: the strings)",
    jacket: "open jacket (accent: the shirt under it)",
    suit: "suit jacket, white shirt (accent: the tie)",
    sweater: "knitted sweater (accent: the pattern)",
    tank: "sleeveless top",
    dress: "dress to the knee (accent: the belt)",
    overalls: "overalls over a shirt (accent: the shirt)",
    striped: "striped long-sleeved top (accent: the stripes)",
    vest: "work vest with bright strips (accent: the shirt under it)",
    parka: "padded winter coat (accent: the fur and the mittens)",
    robe: "long loose robe to the ankles (accent: the sash)",
    raincoat: "oilskin raincoat to the knee (accent: the clasps)",
    glowjacket: "dark jacket with strips of light (accent: the light)",
    spacesuit: "spacesuit with a pack on the back (accent: the stripes)",
  },
  bottom: {
    trousers: "long trousers or jeans",
    shorts: "shorts to the knee",
    skirt: "skirt to the knee",
    longskirt: "skirt to the ankles",
  },
  build: {
    slim: "slim",
    regular: "average",
    broad: "broad or heavy",
  },
  extras: {
    headphones: "big headphones over the head",
    scarf: "scarf around the neck (in the top's accent colour)",
    tie: "a tie (in the top's accent colour)",
    backpack: "a backpack",
    earrings: "earrings",
    apron: "a work apron",
  },
};

// What a character made by chance may wear. The rest belongs to a place (folk-wear.js) or is picked by hand. Don't add to
// these lists: someone who never chose a character gets theirs from their name, and it would become another person.
const EVERYDAY = {
  glasses: ["round", "square", "sun", "aviator"],
  hat: ["cap", "beanie", "fedora", "sunhat", "hardhat", "helmet", "crown", "headscarf", "turban"],
  top: ["tee", "shirt", "hoodie", "jacket", "suit", "sweater", "tank", "dress", "overalls", "striped", "vest"],
};

// The colours the card offers first; any #rrggbb is fine.
export const CHARACTER_COLORS = {
  skin: ["#ffe0c4", "#f6cba4", "#eab68c", "#d59b6c", "#b97a4b", "#94592f", "#6f3f22", "#4d2b1a"],
  eyes: ["#4a2e1a", "#7a5230", "#3f7a4a", "#3d6fb0", "#6b7f92", "#2b2430"],
  hair: ["#1f1a22", "#3b2419", "#5e3a20", "#8a5a2c", "#b9803a", "#e3bd62", "#b5482a", "#8f8f98", "#e8e6e2", "#7a4fc0", "#e2609a", "#2fa89a"],
  cloth: ["#e2443f", "#ff9a1a", "#f2c53d", "#4aa84e", "#1f8f80", "#3d7bd9", "#2c3e73", "#8b55c9", "#e2609a", "#f2ede2", "#8d93a3", "#2b2a36"],
};

const DEFAULTS = {
  skin: "#eab68c",
  eyes: "#4a2e1a",
  hair: { style: "short", color: "#5e3a20" },
  beard: { style: "none", color: "#5e3a20" },
  glasses: { style: "none", color: "#2b2a36" },
  hat: { style: "none", color: "#e2443f" },
  top: { style: "tee", color: "#3d7bd9", accent: "#f2ede2" },
  bottom: { style: "trousers", color: "#3b4468" },
  shoes: "#6b4226",
  build: "regular",
};
const COVERINGS = new Set(["headscarf", "turban"]); // worn for more than the weather: they come off for nothing
const HAT_COLOR = { crown: "#f2c53d", hardhat: "#f7b928", sunhat: "#e6c878", fedora: "#7a5a3c", headscarf: "#1f8f80", turban: "#e07a2a", beanie: "#8b55c9", helmet: "#e2443f", cap: "#e2443f", furhat: "#7a4a2c", flatcap: "#7d7360", bowler: "#33303c", souwester: "#f2b92e", goggles: "#6b4a30", bubble: "#c9d2de" };

// What an agent may write instead of our words.
const SAME = {
  hair: { none: "bald", shaved: "bald", crewcut: "buzz", crew: "buzz", buzzcut: "buzz", pompadour: "quiff", slicked: "quiff", slickedback: "quiff", combover: "sidepart", parted: "sidepart", fade: "undercut", spikes: "spiky", messy: "spiky", straight: "long", medium: "wavy", shoulder: "wavy", pixie: "short", locs: "dreads", dreadlocks: "dreads", plaits: "braids", pigtails: "braids", topknot: "bun", curls: "curly", coily: "afro", thinning: "receding" },
  beard: { no: "none", clean: "none", shaven: "none", cleanshaven: "none", mustache: "moustache", trimmed: "short", thick: "full", big: "full", shadow: "stubble", light: "stubble", vandyke: "goatee" },
  glasses: { no: "none", sunglasses: "sun", shades: "sun", dark: "sun", thick: "square", rectangular: "square", hornrimmed: "square", thin: "round", wire: "round", oval: "round", yes: "square", true: "square", cyber: "visor", glowing: "visor" },
  hat: { no: "none", baseball: "cap", baseballcap: "cap", snapback: "cap", knit: "beanie", wool: "beanie", trilby: "fedora", cowboy: "fedora", straw: "sunhat", bucket: "sunhat", helmethard: "hardhat", hard: "hardhat", construction: "hardhat", hijab: "headscarf", scarf: "headscarf", veil: "headscarf", dastar: "turban", motorbike: "helmet", ushanka: "furhat", fur: "furhat", trapper: "furhat", newsboy: "flatcap", tweed: "flatcap", derby: "bowler", rainhat: "souwester", space: "bubble", astronaut: "bubble" },
  top: { tshirt: "tee", polo: "shirt", blouse: "shirt", buttondown: "shirt", button: "shirt", sweatshirt: "hoodie", coat: "jacket", leather: "jacket", denim: "jacket", blazer: "suit", tuxedo: "suit", jumper: "sweater", pullover: "sweater", turtleneck: "sweater", cardigan: "jacket", sleeveless: "tank", singlet: "tank", gown: "dress", dungarees: "overalls", stripes: "striped", stripy: "striped", hivis: "vest", waistcoat: "vest", puffer: "parka", anorak: "parka", winter: "parka", kaftan: "robe", caftan: "robe", djellaba: "robe", thobe: "robe", oilskin: "raincoat", rain: "raincoat", space: "spacesuit", astronaut: "spacesuit" },
  bottom: { jeans: "trousers", pants: "trousers", chinos: "trousers", leggings: "trousers", short: "shorts", miniskirt: "skirt", maxi: "longskirt" },
  build: { thin: "slim", skinny: "slim", slender: "slim", petite: "slim", average: "regular", normal: "regular", medium: "regular", athletic: "broad", muscular: "broad", stocky: "broad", heavy: "broad", large: "broad", big: "broad" },
  extras: { headphone: "headphones", headset: "headphones", necktie: "tie", bag: "backpack", rucksack: "backpack", earring: "earrings", hoops: "earrings", scarves: "scarf" },
};
const NAMED = { black: "#1f1a22", white: "#f2ede2", grey: "#8d93a3", gray: "#8d93a3", silver: "#b9bec8", brown: "#5e3a20", blond: "#e3bd62", blonde: "#e3bd62", ginger: "#b5482a", red: "#d63f38", orange: "#ff9a1a", yellow: "#f2c53d", gold: "#e0b040", green: "#4aa84e", teal: "#1f8f80", blue: "#3d7bd9", navy: "#2c3e73", purple: "#8b55c9", violet: "#8b55c9", pink: "#e2609a", beige: "#d9c4a0", cream: "#f2ede2", hazel: "#7a5230" };

function cleanColor(value, fallback) {
  if (typeof value !== "string") return fallback;
  const text = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(text)) return text;
  if (/^#[0-9a-f]{3}$/.test(text)) return `#${[...text.slice(1)].map((c) => c + c).join("")}`;
  if (/^#[0-9a-f]{8}$/.test(text)) return text.slice(0, 7);
  for (const word of text.split(/[^a-z]+/).reverse()) if (Object.hasOwn(NAMED, word)) return NAMED[word];
  return fallback;
}

function cleanStyle(slot, value, fallback) {
  if (value === null || value === false) return Object.hasOwn(CHARACTER_OPTIONS[slot], "none") ? "none" : fallback;
  if (typeof value !== "string" && value !== true) return fallback;
  const words = String(value).toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const known = (word) => {
    if (Object.hasOwn(CHARACTER_OPTIONS[slot], word)) return word;
    return Object.hasOwn(SAME[slot] ?? {}, word) ? SAME[slot][word] : null;
  };
  // "long curly hair" → the two words together, then the whole text as one word, then word by word
  if (slot === "hair" && words.includes("long") && (words.includes("curly") || words.includes("curls"))) return "longcurly";
  if (slot === "bottom" && words.includes("long") && words.includes("skirt")) return "longskirt";
  return known(words.join("")) ?? words.map(known).find(Boolean) ?? fallback;
}

// Anything in, a whole character out: unknown styles, missing slots, strings instead of objects, bad colours. Never throws.
export function normalizeCharacter(any) {
  const from = any && typeof any === "object" && !Array.isArray(any) ? any : {};
  const slot = (name) => {
    const value = from[name];
    if (value && typeof value === "object" && !Array.isArray(value)) return value;
    if (typeof value === "string" || value === null || typeof value === "boolean") return { style: value, color: value };
    return {};
  };
  const skin = cleanColor(from.skin?.color ?? from.skin, DEFAULTS.skin);
  const hairIn = slot("hair");
  const hatIn = slot("hat");
  const hair = { style: cleanStyle("hair", hairIn.style, DEFAULTS.hair.style), color: cleanColor(hairIn.color, DEFAULTS.hair.color) };
  const hat = { style: cleanStyle("hat", hatIn.style, "none"), color: DEFAULTS.hat.color };
  hat.color = cleanColor(hatIn.color, HAT_COLOR[hat.style] ?? DEFAULTS.hat.color);
  if (hatIn.glass === true && COVERINGS.has(hat.style)) hat.glass = true; // a spacesuit's helmet over it
  // a head covering named as the hair is a head covering
  const covering = typeof hairIn.style === "string" ? /hijab|headscarf|turban|dastar/i.exec(hairIn.style)?.[0].toLowerCase() : null;
  if (covering && hat.style === "none") {
    hat.style = cleanStyle("hat", covering, "none");
    hat.color = cleanColor(hairIn.color, HAT_COLOR[hat.style]);
    hair.color = DEFAULTS.hair.color;
  }
  const beardIn = slot("beard");
  const glassesIn = slot("glasses");
  const topIn = slot("top");
  const bottomIn = slot("bottom");
  const top = { style: cleanStyle("top", topIn.style, DEFAULTS.top.style), color: cleanColor(topIn.color, DEFAULTS.top.color), accent: DEFAULTS.top.accent };
  top.accent = cleanColor(topIn.accent, top.style === "suit" ? "#b5342f" : luminance(top.color) > 190 ? "#3d7bd9" : "#f2ede2");
  const extrasIn = Array.isArray(from.extras) ? from.extras : typeof from.extras === "string" ? from.extras.split(",") : [];
  const picked = new Set(extrasIn.map((value) => cleanStyle("extras", typeof value === "string" ? value : value?.style, null)).filter(Boolean));
  return {
    version: 1,
    skin,
    eyes: cleanColor(from.eyes?.color ?? from.eyes, DEFAULTS.eyes),
    hair,
    beard: { style: cleanStyle("beard", beardIn.style, "none"), color: cleanColor(beardIn.color, hair.color) },
    glasses: { style: cleanStyle("glasses", glassesIn.style, "none"), color: cleanColor(glassesIn.color, DEFAULTS.glasses.color) },
    hat,
    top,
    bottom: { style: cleanStyle("bottom", bottomIn.style, DEFAULTS.bottom.style), color: cleanColor(bottomIn.color, DEFAULTS.bottom.color) },
    shoes: cleanColor(from.shoes?.color ?? from.shoes, DEFAULTS.shoes),
    build: cleanStyle("build", from.build, DEFAULTS.build),
    extras: Object.keys(CHARACTER_OPTIONS.extras).filter((name) => picked.has(name)),
  };
}

export function randomCharacter(seed = 0) {
  const random = createRandom((Number(seed) || 0) + 77);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const often = (chance, list, otherwise) => (random() < chance ? pick(list) : otherwise);
  const C = CHARACTER_COLORS;
  const hairStyle = pick(Object.keys(CHARACTER_OPTIONS.hair));
  const longHair = ["bob", "wavy", "long", "longcurly", "ponytail", "bun", "braids"].includes(hairStyle);
  const natural = C.hair.slice(0, 9);
  const hairColor = random() < 0.12 ? pick(C.hair.slice(9)) : pick(natural);
  const color = pick(C.cloth);
  return normalizeCharacter({
    skin: pick(C.skin),
    eyes: pick(C.eyes),
    hair: { style: hairStyle, color: hairColor },
    beard: { style: longHair ? "none" : often(0.55, Object.keys(CHARACTER_OPTIONS.beard).slice(1), "none"), color: hairColor },
    glasses: { style: often(0.3, EVERYDAY.glasses, "none"), color: pick(["#2b2a36", "#7a4a26", "#b5342f", "#c9a44a"]) },
    hat: { style: often(0.22, EVERYDAY.hat, "none") },
    top: { style: pick(EVERYDAY.top), color, accent: pick(C.cloth.filter((c) => c !== color)) },
    bottom: { style: longHair ? pick(["trousers", "trousers", "shorts", "skirt", "longskirt"]) : pick(["trousers", "trousers", "trousers", "shorts"]), color: pick(["#3b4468", "#2b2a36", "#5b6478", "#7a5a3c", "#8d8468", "#4a3a5a", "#3f5a48"]) },
    shoes: pick(["#6b4226", "#2b2a36", "#c0392f", "#e8e2d6", "#3d6fb0"]),
    build: pick(["slim", "regular", "regular", "broad"]),
    extras: Object.keys(CHARACTER_OPTIONS.extras).filter(() => random() < 0.09),
  });
}

// The first version kept five colours: { hair, skin, shirt, pants, shoe }.
export function characterFromLook(look) {
  const from = look && typeof look === "object" ? look : {};
  return normalizeCharacter({
    skin: from.skin,
    hair: { style: "short", color: from.hair },
    top: { style: "tee", color: from.shirt },
    bottom: { style: "trousers", color: from.pants },
    shoes: from.shoe,
  });
}

// ---------------------------------------------------------------- colours

function luminance(color) {
  const [r, g, b] = parseColor(color);
  return r * 0.299 + g * 0.587 + b * 0.114;
}

// Five tones of a colour, 1 the darkest: shadows lean to violet, lights to warm cream. A near-black is lifted a little,
// or a black shirt would melt into the outline.
export function ramp(color, shadow = "#2a1650", light = "#fff3d0") {
  const lum = luminance(color);
  const base = lum < 46 ? mix(color, "#6a6884", ((46 - lum) / 46) * 0.42) : color;
  return { 1: mix(base, shadow, 0.58), 2: mix(base, shadow, 0.32), 3: base, 4: mix(base, light, lum < 60 ? 0.17 : 0.3), 5: mix(base, "#ffffff", 0.6) };
}
const skinRamp = (color) => ({ ...ramp(color, "#6e2238", "#fff0d8"), 2: mix(color, "#7a2a34", 0.26) });

// ---------------------------------------------------------------- a small picture made of parts

// A part is a set of cells laid on the picture with a dark ring around it: over nothing the ring is the outline, over
// other parts it is a deep shade of what is under it. That one rule gives every combination the same drawn look.
const newPart = (w = W, h = H) => Object.assign(new Map(), { w, h });
function put(part, x, y, color) {
  if (color && x >= 0 && y >= 0 && x < part.w && y < part.h) part.set(y * part.w + x, color);
}
function fill(part, x, y, w, h, color) {
  for (let yy = y; yy < y + h; yy += 1) for (let xx = x; xx < x + w; xx += 1) put(part, xx, yy, color);
}
// from: no ring above this row (a skirt must not cut the belt off, a beard must not darken the eyes).
function lay(pic, part, soft = 0.72, from = 0) {
  const { w, h } = part;
  if (soft) {
    const ring = new Set();
    for (const at of part.keys()) {
      const x = at % w;
      if (x > 0 && !part.has(at - 1)) ring.add(at - 1);
      if (x < w - 1 && !part.has(at + 1)) ring.add(at + 1);
      if (at >= w && !part.has(at - w)) ring.add(at - w);
      if (at < w * (h - 1) && !part.has(at + w)) ring.add(at + w);
    }
    for (const at of ring) if (at >= from * w) pic[at] = pic[at] && pic[at] !== OUTLINE ? mix(pic[at], OUTLINE, soft) : OUTLINE;
  }
  for (const [at, color] of part) pic[at] = color;
}
function blit(s, pic, w, x, y, { flip = false, crop = null } = {}) {
  for (let at = 0; at < pic.length; at += 1) {
    if (!pic[at]) continue;
    const px = at % w;
    const py = Math.floor(at / w);
    if (crop && (px < crop.x || py < crop.y || px >= crop.x + crop.w || py >= crop.y + crop.h)) continue;
    s.px(x + (flip ? w - 1 - px : px) - (crop?.x ?? 0), y + py - (crop?.y ?? 0), pic[at]);
  }
}

// Rows of a drawing → a part. A digit is a tone of `tones`; "H" picks its own tone (light on the top left edge, dark on
// the bottom right one), so a hairstyle can be drawn as a shape and only its strands need digits.
function drawing(rows, x, y, tones, extra = {}) {
  const part = newPart();
  const has = (cx, cy) => {
    const ch = rows[cy]?.[cx];
    return ch !== undefined && ch !== "." && ch !== " ";
  };
  for (let ry = 0; ry < rows.length; ry += 1)
    for (let rx = 0; rx < rows[ry].length; rx += 1) {
      const ch = rows[ry][rx];
      if (ch === "." || ch === " ") continue;
      let color = extra[ch] ?? tones[ch];
      if (ch === "H") color = tones[!has(rx + 1, ry) || !has(rx, ry + 1) ? 2 : !has(rx, ry - 1) || !has(rx - 1, ry - 1) ? 4 : 3];
      put(part, x + rx, y + ry, color);
    }
  return part;
}

// ---------------------------------------------------------------- the head

// All drawings below are 16 wide (the whole box) and start at the row given; the side ones look to the right.
const SKULL = {
  front: [
    "......4433......",
    ".....443333.....",
    "....44333333....",
    "....43333333....",
    "...3333333332...",
    "...2333333332...",
    "....33333332....",
    "....33333332....",
    ".....333222.....",
  ],
  side: [
    "......44433.....",
    ".....4433333....",
    "....443333333...",
    "....433333333...",
    "....333333333...",
    "....3333333333..",
    "....2333333332..",
    ".....22333333...",
    ".......33322....",
  ],
};

// Hair, from row 1. front, back, side; `under` hangs behind the shoulders (front view).
const HAIR = {
  bald: {},
  buzz: {
    scalp: 0.55,
    front: ["", "", "......HHHH......", ".....HHHHHH.....", "....HHHHHHHH....", "....2......2....", "................"],
    back: ["", "", "......HHHH......", ".....HHHHHH.....", "....HHHHHHHH....", "....HHHHHHHH....", "....HHHHHHHH....", "....HHHHHHHH....", ".....222222....."],
    side: ["", "", "......HHHHH.....", ".....HHHHHHH....", "....HHHHHHHH....", "....HHHHHH......", "....HHHH........", "....HHH.........", ".....22........."],
  },
  short: {
    front: ["", ".....HHHHHH.....", "....HHHHHHHH....", "...HH43HHHHHH...", "...HHHHHHHHHH...", "...H.33.32..2...", "...2........2..."],
    back: ["", ".....HHHHHH.....", "....HHHHHHHH....", "...HHHHHHHHHH...", "...HHHHHHHHHH...", "...HHHHHHHHHH...", "....HHHHHHHH....", "....HHHHHHHH....", "....HHHHHHHH....", ".....2.22.2....."],
    side: ["", ".....HHHHHH.....", "....HHHHHHHH....", "...HHHHHHHHHH...", "...HHHHHHHHHH...", "...HHHHHH..32...", "...HHHHH........", "...HHHH.........", "....HH.........."],
  },
  sidepart: {
    front: ["", "....HHHHHHH.....", "...HH14444333...", "...H143333333...", "...2133333332...", "...2....33332...", "...2.......22..."],
    back: ["", ".....HHHHHH.....", "....HHHHHHHH....", "...HHHHHHHHHH...", "...HHHHHHHHHH...", "...HHHHHHHHHH...", "....HHHHHHHH....", "....HHHHHHHH....", ".....HHHHHH.....", "......2222......"],
    side: ["", ".....HHHHHHH....", "....H444443HH...", "...H433333333...", "...H333333333...", "...HHHHH.2222...", "...HHHHH........", "...HHHH.........", "....22.........."],
  },
  quiff: {
    front: ["......HHHHH.....", "....HHHHHHHHH...", "...HH4443333H...", "...H343433332...", "...2223232322...", "...2........2...", "................"],
    back: ["......HHHH......", "....HHHHHHHH....", "...HHHHHHHHHH...", "...HHHHHHHHHH...", "...HHHHHHHHHH...", "....HHHHHHHH....", "....HHHHHHHH....", "....HHHHHHHH....", ".....222222....."],
    side: [".......HHHHHH...", ".....HHHHHHHHH..", "....HHH443333H..", "...HHH4333322...", "...HHHHH322.....", "...HHHHH........", "....HHHH........", "....HHH.........", ".....2.........."],
  },
  undercut: {
    front: ["....HHHHHH......", "...HH444333H....", "...H44333333H...", "...H433333333H..", "...a..3333333H..", "...a.....33332..", "...a.......32...", "............2..."],
    back: [".....HHHHH......", "....HHHHHHHH....", "...HHHHHHHHHH...", "...HHHHHHHHHHH..", "...2222222222...", "....aaaaaaaa....", "....aaaaaaaa....", "....aaaaaaaa....", ".....aaaaaa....."],
    side: [".....HHHHHH.....", "....H4444433H...", "...HH43333333H..", "...HH33333333H..", "...a2222233332..", "...aaaaa...32...", "....aaaa........", "....aaa.........", ".....a.........."],
  },
  spiky: {
    front: ["....H..H..H.....", "..H.HH.HH.HH.H..", "...HHHHHHHHHH...", "..HHH4HH4HHHHH..", "...HH3HH3HHHH...", "...H.2H.32.H2...", "...2........2..."],
    back: ["....H..H..H.....", "..H.HH.HH.HH.H..", "...HHHHHHHHHH...", "..HHHHHHHHHHHH..", "...HHHHHHHHHH...", "..HHHHHHHHHHHH..", "...HHHHHHHHHH...", "....HHHHHHHH....", "....H.HH.HH....."],
    side: ["....H..H..H..H..", "...HH.HH.HH.HH..", "..HHHHHHHHHHH...", "...HHHHHHHHHHH..", "..HHHHHHHHHHH...", "...HHHHHH..32...", "..HHHHHH........", "...HHHH.........", "....2.2........."],
  },
  curly: {
    front: [".....HH..HH.....", "...HHHHHHHHHH...", "..H44H343H3HHH..", "..HH343343343H..", "..H3H33H23H2HH..", "..HH.2H..2.HH2..", "..H3........32..", "...2........2..."],
    back: [".....HH..HH.....", "...HHHHHHHHHH...", "..H44H343H3HHH..", "..HH343343343H..", "..H343H33H33HH..", "..HH33433433H2..", "..H3H33H33H3H2..", "...HH3H33H3H2...", "....2H2HH2H2...."],
    side: [".....HH..HH.....", "...HHHHHHHHHH...", "..H44H343H3HHH..", "..HH343343343H..", "..H343H33H2H2H..", "..HH3343H2.32...", "..H3H33H........", "...HH3H2........", "....2H2........."],
  },
  afro: {
    front: ["....HHHHHHHH....", "..HHH443443HHH..", ".HH4443343343HH.", ".H443433333433H.", ".H434333333343H.", ".H3433....33H3H.", ".H343......33H2.", ".HH33......3HH2.", "..H33......3H2..", "...H3......32..."],
    back: ["....HHHHHHHH....", "..HHH443443HHH..", ".HH4443343343HH.", ".H443433333433H.", ".H434334343343H.", ".H343343333433H.", ".H343433343343H.", ".HH3334333333H2.", "..H3433343332H..", "...HH333333HH...", ".....222222....."],
    side: ["....HHHHHHHH....", "..HHH443443HHH..", ".HH4443343343HH.", ".H443433333433H.", ".H4343333333H32.", ".H34333333..32..", ".H343433H.......", ".HH33333H.......", "..H34333........", "...HH3H........."],
  },
  receding: {
    front: ["", "......HHHH......", "....HHH43HHH....", "...HH.H33H.HH...", "...HH..32..HH...", "...H........2...", "...2........2..."],
    back: ["", "......HHHH......", "....HHHHHHHH....", "...HHHHHHHHHH...", "...HHHHHHHHHH...", "...HHHHHHHHHH...", "....HHHHHHHH....", "....HHHHHHHH....", ".....HHHHHH.....", "......2222......"],
    side: ["", ".....HHHHH......", "....HHHHHHHH....", "...HHHHHHHH.....", "...HHHHHHH......", "...HHHHH........", "...HHHHH........", "...HHHH.........", "....22.........."],
  },
  balding: {
    front: ["", "", "", "................", "...HH......HH...", "...HH......HH...", "...H........2...", "................"],
    back: ["", "", "", "................", "...HH......HH...", "...HHHHHHHHHH...", "...HHHHHHHHHH...", "....HHHHHHHH....", ".....HHHHHH.....", "......2222......"],
    side: ["", "", "", "................", "...HHHHH........", "...HHHHHH.......", "...HHHHH........", "...HHHH.........", "....HH.........."],
  },
  mohawk: {
    front: ["......HHHH......", "......H44H......", "......H43H......", "......H43H......", "....a.H33H.a....", "....a..32..a....", "................"],
    back: ["......HHHH......", "......H44H......", "......H43H......", ".....aH43Ha.....", "....aaH33Haa....", "....aaH33Haa....", "....aaH33Haa....", "....aaH33Haa....", ".....a.22.a....."],
    side: ["....HHHHHHHH....", "...HH4H44H43H...", "..HH43343333H...", "..HH333HHHHH2...", "..H33aaaaaa.....", "..H33aaaa.......", "..HH.aaa........", "...2.aa.........", "................"],
  },
  bob: {
    front: ["", ".....HHHHHH.....", "....HH444HHH....", "...HH44333HHH...", "..HH4333333HHH..", "..H33333333232..", "..H3H......3H2..", "..H3........H2..", "..H3........H2..", "..HH3......3H2..", "...22......22..."],
    back: ["", ".....HHHHHH.....", "....HH444HHH....", "...HH44333HHH...", "..HH4433333HHH..", "..H44333333332..", "..H43333333332..", "..H33333333332..", "..H33323332332..", "..HH3323332322..", "...2222222222..."],
    side: ["", ".....HHHHHH.....", "....HH4443HH....", "...HH44333333...", "..HH443333333H..", "..H443333333H2..", "..H4333333......", "..H3333332......", "..H3323332......", "..HH332332......", "...2222222......"],
  },
  wavy: {
    under: ["", "", "", "", "", "", "", "..22222222222...", "..222222222222..", ".22222222222222.", ".22222222222222.", "..222222222222..", "..22.222222.22.."],
    front: ["", ".....HHHHHH.....", "....HH4H1HHH....", "...HH4431433H...", "..HH4431.3433H..", "..H4331...343H..", "..H33......33H..", "..HH3......3HH..", ".HH3........3HH.", ".H33........33H.", ".HH2........2HH.", "..H3........32..", "..22........22.."],
    back: ["", ".....HHHHHH.....", "....HH444HHH....", "...HH44334HHH...", "..HH4433343HHH..", "..H44333433332..", "..H43334333332..", "..HH3343333H2...", ".HH33433333H3H..", ".H433433343332H.", ".HH33343334332..", "..H3333433433H..", "..HH3333333H2...", "...2H22H22H2...."],
    side: ["", ".....HHHHHH.....", "....HH4443HH....", "...HH44333333...", "..HH443343333H..", "..H4433433.332..", "..H433433..32...", ".HH33433........", ".H433433........", ".HH33343........", "..H33433........", ".HH3334.........", ".H33H32.........", "..22.2.........."],
  },
  long: {
    under: ["", "", "", "", "", "", "", "..222222222222..", "..222222222222..", "..222222222222..", "..222222222222..", "..222222222222..", "..222222222222..", "..222222222222..", "..22.222222.22.."],
    front: ["", ".....HHHHHH.....", "....HH4H1HHH....", "...HH44314HHH...", "..HH4433.433HH..", "..H443....433H..", "..H43......33H..", "..H43......33H..", "..H43......33H..", "..H43......33H..", "..H33......32H..", "..H33......32H..", "..H33......322..", "..HH2......2H2..", "..2..........2.."],
    back: ["", ".....HHHHHH.....", "....HH444HHH....", "...HH44334HHH...", "..HH4433343HHH..", "..H44333433332..", "..H44333433332..", "..H43334333332..", "..H43334333332..", "..H43334333322..", "..H43334333322..", "..H33334333322..", "..H33343333322..", "..H33343323322..", "..HH3332332322..", "...2H232232H2..."],
    side: ["", ".....HHHHHH.....", "....HH4443HH....", "...HH44333333...", "..HH443333333H..", "..H4433333.332..", "..H4433333..2...", "..H433333.......", "..H433333.......", "..H433333.......", "..H43333........", "..H33332........", "..H33332........", "..HH3322........", "..H2332.........", "...2.2.........."],
  },
  longcurly: {
    under: ["", "", "", "", "", "", ".22222222222222.", ".22222222222222.", ".22222222222222.", ".22222222222222.", ".22222222222222.", ".22222222222222.", ".22222222222222.", "..2222222222222.", "..2.22.22.22.2.."],
    front: ["....HHH..HHH....", "..HH44HHH43HHH..", "..H4434334334H..", ".HH434334334H3H.", ".H4343H22H343H2.", ".HH34......33HH.", ".H434......343H.", ".H34........43H.", ".HH43......34H2.", ".H343......343H.", ".H34........43H.", ".HH43......34H2.", ".H34........4H2.", ".HH3........3H..", "..2H........22.."],
    back: ["....HHH..HHH....", "..HH44HHH43HHH..", "..H4434334334H..", ".HH434334334H3H.", ".H434334343343H.", ".H343433433434H.", ".HH34343343343H.", ".H434334334334H.", ".H343433433433H.", ".HH4343343343H2.", ".H434334334334H.", ".H343433433433H.", ".HH34334334334H.", "..H343343343H2..", "..H2H3H33H3H22..", "....2.22.22....."],
    side: ["....HHH..HHH....", "..HH44HHH43HHH..", "..H4434334334H..", ".HH434334334332.", ".H4343343.2H32..", ".H34343343.22...", ".HH4343343......", ".H434334H.......", ".H34343343......", ".HH434334H......", ".H434334H.......", ".H34343H........", ".HH4343H........", "..H34HH2........", "..2H2.2........."],
  },
  ponytail: {
    front: ["", ".....HHHHHH.....", "....HH444HHH....", "...HH43433HHH...", "...H4343332H2...", "...H3......32...", "...2........2..."],
    under: ["", "", "", "", "", "", "", "...........222..", "...........2222.", "............222.", "............222.", "............22.."],
    back: ["", ".....HHHHHH.....", "....HHHHHHHH....", "...HH44333HHH...", "...HHH333HHHH...", "...HHHHBBHHHH...", "....HHH44HHH....", "....HHH43HHH....", ".....2H43H2.....", "......H43H......", "......H43H......", "......H33H......", ".......H2.......", ".......2........"],
    side: ["", ".....HHHHHH.....", "...HHH4443HHH...", "..HHH44443333...", ".H4BH333332222..", ".H43HHHH...2....", ".H4H.HHH........", ".H3H.HH.........", ".H3H............", ".H32............", ".H3H............", "..H2............", "..2............."],
  },
  bun: {
    front: ["......HHHH......", ".....H4433H.....", "....HHBBBBHH....", "...HH43433HHH...", "...H4343332H2...", "...H........2...", "...2........2..."],
    back: ["......HHHH......", ".....H4433H.....", "....HHBBBBHH....", "...HHH4433HHH...", "...HH343333HH...", "...HH33433HHH...", "....HH33HHHH....", "....HHHHHHHH....", ".....2H22H2....."],
    side: ["....HHHH........", "...H4433H.......", "...HHBBHHHHH....", "...HHH4433333...", "...HH43433222...", "...HHHHHH..2....", "...HHHHH........", "....HHH.........", ".....2.........."],
  },
  braids: {
    front: ["", ".....HHHHHH.....", "....HH4H1HHH....", "...HH4431433H...", "...H443..433H...", "...H4......3H...", "...HH......HH...", "..HH........HH..", "..H4........4H..", "..32........32..", "..H4........4H..", "..32........32..", "..H4........4H..", "..BB........BB..", "..H2........H2.."],
    back: ["", ".....HHHHHH.....", "....HH4H1HHH....", "...HH4431433H...", "...H4431433HH...", "...H4431433HH...", "...HH431433HH...", "..HH3H31H33HHH..", "..H4.H221H..4H..", "..32........32..", "..H4........4H..", "..32........32..", "..H4........4H..", "..BB........BB..", "..H2........H2.."],
    side: ["", ".....HHHHHH.....", "....HH4443HH....", "...HH44333333...", "...H444333332...", "...HH4333..22...", "...HHH433.......", "...HHHH43.......", "....HHH4H.......", ".....2.32.......", "......H4H.......", ".......32.......", "......H4H.......", "......BBB.......", ".......2........"],
  },
  dreads: {
    under: ["", "", "", "", "", "", "..222222222222..", "..222222222222..", "..222222222222..", "..222222222222..", "..222222222222..", "..222222222222..", "...2.2.22.2.2..."],
    front: ["......H.HH......", "....HH4HH4HH....", "...H42H42H42H...", "..H42H42H42H42..", "..4242H242424H..", "..42.2.2.2..42..", ".H42........42H.", ".42..........42.", ".42H........H42.", ".H42........42H.", "..42........42..", "..42........42..", "..2..........2.."],
    back: ["......H.HH......", "....HH4HH4HH....", "...H42H42H42H...", "..H42H42H42H42..", "..424242424242..", "..424242424242..", ".H424242424242H.", ".42424242424242.", ".42424242424242.", ".H424242424242H.", "..424242424242..", "..42424242424...", "...2.2.2.2.2...."],
    side: ["......H.HH......", "....HH4HH4HH....", "...H42H42H42H...", "..H4H42H42H42H..", "..42H42H42.242..", "..42424242..2...", ".H42424242......", ".4242424........", ".42424242.......", ".H4242424.......", "..424242........", "..42424.........", "...2.2.........."],
  },
};

// Beards, from row 8 (the cheeks).
const BEARD = {
  front: {
    moustache: ["", "......3333......", ".....3....2....."],
    goatee: ["", "......3333......", "......3..2......", "......3332......"],
    stubble: ["....3......3....", "....33333333....", "....333..333....", ".....333333....."],
    short: ["....3......2....", "....33333332....", "....333..332....", ".....333332....."],
    full: ["...3........2...", "...33.4433.32...", "...3333..3332...", "....33333332....", ".....333222....."],
    long: ["...3........2...", "...33.4433.32...", "...3333..3332...", "....33333332....", "....43333322....", ".....433322.....", ".....33332......", "......332......."],
  },
  side: {
    moustache: ["", "..........333...", "..........2....."],
    goatee: ["", "..........333...", ".........33.2...", ".........332...."],
    stubble: ["......3.........", "......3333333...", "......33333.3...", ".......33333...."],
    short: ["......3.........", "......3333332...", "......33333.2...", ".......33332...."],
    full: ["......3.........", "......33.3443...", "......33333.32..", ".......333332...", "........3322...."],
    long: ["......3.........", "......33.3443...", "......33333.32..", ".......333332...", "........43332...", "........4332....", ".........332....", ".........32....."],
  },
};

// Hats, from row 1. `cut`: hair above this row is under the hat (99: all of it).
const HATS = {
  cap: {
    cut: 6,
    front: ["", ".....HHHHHH.....", "....H444HHHH....", "...H444333333...", "...H433333332...", "...1555555551..."],
    back: ["", ".....HHHHHH.....", "....H444HHHH....", "...H443333332...", "...H433333332...", "...H311111132...", "...22......22..."],
    side: ["", ".....HHHHHH.....", "....H4443HHH....", "...H444333333...", "...H433333333...", "...22222555555H.", ".........11111.."],
  },
  beanie: {
    cut: 6,
    front: ["......5445......", ".....HHHHHH.....", "....H443433H....", "...H44343433H...", "...4242424242...", "...3232323232..."],
    back: ["......5445......", ".....HHHHHH.....", "....H443433H....", "...H44343433H...", "...4242424242...", "...3232323232..."],
    side: [".....5445.......", ".....HHHHHH.....", "....H443433H....", "...H44343433H...", "...4242424242...", "...3232323232..."],
  },
  fedora: {
    cut: 6,
    front: [".....HH..HH.....", "....H44HH33H....", "....H433333H....", "....AAAAAAAA....", ".44433333333222.", "...1111111111..."],
    back: [".....HH..HH.....", "....H44HH33H....", "....H433333H....", "....AAAAAAAA....", ".44433333333222.", "...1111111111..."],
    side: [".....HHHHHH.....", "....H4443333H...", "....H433333H....", "....AAAAAAAA....", ".4443333333333..", "...11111111111.."],
  },
  sunhat: {
    cut: 6,
    front: ["......HHHH......", ".....H4443H.....", "....H443333H....", "....AAAAAAAA....", ".44444333333332.", "4433343334333322"],
    back: ["......HHHH......", ".....H4443H.....", "....H443333H....", "....AAAAAAAA....", ".44444333333332.", "4433343334333322"],
    side: ["......HHHH......", ".....H4443H.....", "....H443333H....", "....AAAAAAAA....", ".44444333333332.", "4433343334333322"],
  },
  hardhat: {
    cut: 6,
    front: ["......4553......", ".....H4553H.....", "....H445533H....", "...H44355332H...", "...H43355332H...", "..544443333322.."],
    back: ["......4553......", ".....H4553H.....", "....H445533H....", "...H44355332H...", "...H43355332H...", "...4444333322..."],
    side: [".....45553......", "....H55553HH....", "...H444555533...", "...H433333352...", "...H433333332...", "...444433333332."],
  },
  helmet: {
    cut: 99,
    front: ["", ".....HHHHHH.....", "....H455333H....", "...H45533333H...", "..H4AAAAAAAA2H..", "..H3BBBBBBBB2H..", "..H3........2H..", "..H3........2H..", "..H33......32H..", "..HH3......3H2..", "...H3......32...", "....22222222...."],
    back: ["", ".....HHHHHH.....", "....H455333H....", "...H45533333H...", "..H4533333332H..", "..H4333333332H..", "..H4333333332H..", "..H1111111111H..", "..H3333333322H..", "..HH333333322H..", "...H3333332H....", "....22222222...."],
    side: ["", ".....HHHHHH.....", "....H455333H....", "...H455333333H..", "..H4533333AAAA..", "..H4333333BBBB..", "..H433333.......", "..H433333.......", "..H433333.......", "..HH333333......", "...H33333322....", "....222222......"],
  },
  crown: {
    cut: 0,
    front: ["...5..5..5..5...", "...4H44HH4H42...", "...4R4433R332...", "...2222222222..."],
    back: ["...5..5..5..5...", "...4H44HH4H42...", "...4344333332...", "...2222222222..."],
    side: ["...5..5..5..5...", "...4H44HH4H42...", "...443R433R32...", "...2222222222..."],
  },
  headscarf: {
    cut: 99,
    front: ["", ".....HHHHHH.....", "....H444333H....", "...H44443333H...", "...H33222233H...", "...H4......2H...", "...H........H...", "...H........H...", "...H........H...", "...H4......2H...", "..HH4......32H..", "..H4433333322H..", "..H443333H322H..", "...233H32222...."],
    back: ["", ".....HHHHHH.....", "....H444333H....", "...H44443333H...", "...H44333333H...", "...H43333333H...", "...H433333332...", "...H433343332...", "...H433433332...", "..HH434333332H..", "..H4343333322H..", "..H4333343322H..", "..HH334333222...", "...HH3333332H...", ".....222222....."],
    side: ["", ".....HHHHHH.....", "....H444333H....", "...H4444333333..", "...H44433322....", "...H444332......", "...H44333.......", "...H43333.......", "...H433332......", "...H4433332.....", "..HH43333332....", "..H43333333322..", "..H4333333322...", "...H33333322...."],
  },
  turban: {
    cut: 99,
    front: [".....HHHHHH.....", "...HH444H333H...", "..H444423333HH..", "..H4442433333H..", "..H442443323332.", "...H.2244332.2..", "...2........2..."],
    back: [".....HHHHHH.....", "...HH444H333H...", "..H444433333HH..", "..H4244333233H..", "..H4422332233H2.", "...H444223332...", "...2H3333332....", "....22222222...."],
    side: [".....HHHHHH.....", "...HH444H333H...", "..H444433233HH..", "..H4442333233H..", "..H4423344233H2.", "...H32344332.2..", "...HH2H........."],
  },
  furhat: {
    cut: 6,
    front: ["", ".....HHHHHH.....", "....H444HHHH....", "...ABABABABAB...", "...AAAAAAAAAA...", "...BB......BB...", "...AA......AA...", "...BA......AB...", "....B......B...."],
    back: ["", ".....HHHHHH.....", "....H444HHHH....", "...HHHHHHHHHH...", "...ABABABABAB...", "...AAAAAAAAAA...", "...BABABABABA...", "....AAAAAAAA...."],
    side: ["", ".....HHHHHH.....", "....H444HHHHH...", "...HHHABABABA...", "...BABAAAAAAA...", "...AAAAA........", "...ABABB........", "....AAA........."],
  },
  flatcap: {
    cut: 6,
    front: ["", "", "....HHHHHHHH....", "...H434343432...", "...4343434342...", "....11111111...."],
    back: ["", "", "....HHHHHHHH....", "...H434343432...", "...4343434342...", "...2222222222..."],
    side: ["", "", ".....HHHHHHH....", "...H43434343H...", "...434343434332.", "...2222...11111."],
  },
  bowler: {
    cut: 6,
    front: ["", ".....HHHHHH.....", "....H455333H....", "....H453333H....", "....AAAAAAAA....", "..444333333322.."],
    back: ["", ".....HHHHHH.....", "....H444333H....", "....H433333H....", "....AAAAAAAA....", "..444333333322.."],
    side: ["", ".....HHHHHH.....", "....H4553333H...", "....H4533333H...", "....AAAAAAAAA...", "..4443333333322."],
  },
  souwester: {
    cut: 6,
    front: ["", ".....HHHHHH.....", "....H455333H....", "...H45333333H...", "...1111111111...", "..444333333322..", "..2..........2.."],
    back: ["", ".....HHHHHH.....", "....H455333H....", "...H45333333H...", "...1111111111...", "..443333333322..", "..443333333322..", "...4433333322...", "....22222222...."],
    side: ["", ".....HHHHHH.....", "....H455333H....", "...H45333333H...", "...1111111111...", "..44333333333H..", ".4433.......2...", ".433............", "..2............."],
  },
  goggles: {
    cut: 0,
    front: ["", "", "", "...1344134421...", "...13BA13BA21...", "....222..222...."],
    back: ["", "", "", "", "...3222222222..."],
    side: ["", "", "", ".........3442...", "...222223BAA2...", ".........222...."],
  },
  bubble: { cut: 0, front: [], back: [], side: [] }, // glass: paintGlass
};

const COVERS_HAIR = new Set([...COVERINGS, "helmet"]);

// The colours of everything on one person, worked out once.
const LOOKS = new Map();
function lookOf(character) {
  const key = JSON.stringify(character);
  let look = LOOKS.get(key);
  if (look) return look;
  const c = normalizeCharacter(character);
  const skin = skinRamp(c.skin);
  const hair = ramp(c.hair.color);
  const beard = ramp(c.beard.color);
  look = {
    c,
    skin,
    hair,
    scalp: Object.fromEntries([1, 2, 3, 4, 5].map((n) => [n, mix(skin[n], hair[Math.min(3, n)], 0.55)])),
    beard,
    stubble: { 3: mix(skin[3], beard[2], 0.38), 2: mix(skin[2], beard[2], 0.42) },
    hat: ramp(c.hat.color),
    top: ramp(c.top.color),
    accent: ramp(c.top.accent),
    bottom: ramp(c.top.style === "overalls" ? c.top.color : c.bottom.color),
    shoes: ramp(c.shoes),
    // mittens and gloves; the pack of a spacesuit, or a backpack
    hands: c.top.style === "parka" || c.top.style === "spacesuit" ? ramp(c.top.accent) : skin,
    pack: c.top.style === "spacesuit" ? ramp(mix(c.top.color, "#8d95a8", 0.45)) : c.extras.includes("backpack") ? ramp("#8a5a34") : null,
    glass: c.glasses.color,
    helmet: c.hat.style === "bubble" || c.hat.glass === true,
    collar: ramp(c.hat.glass ? HAT_COLOR.bubble : c.hat.color), // of the glass helmet
    has: (extra) => c.extras.includes(extra),
  };
  if (LOOKS.size > 400) LOOKS.clear();
  LOOKS.set(key, look);
  return look;
}

const pad = (n) => Array.from({ length: n }, () => "");

function hairPart(look, view, dy, cut) {
  const { c } = look;
  const style = HAIR[c.hair.style];
  const rows = style[view];
  if (!rows || COVERS_HAIR.has(c.hat.style)) return null;
  const part = drawing(rows, 0, 1, style.scalp ? look.scalp : look.hair, { a: look.scalp[3], B: look.accent[3] });
  const out = newPart();
  for (const [at, color] of part) if (Math.floor(at / W) >= cut && (!look.helmet || Math.floor(at / W) < 11)) put(out, at % W, Math.floor(at / W) + dy, color);
  return out;
}

function paintHead(pic, look, view, dy, { blink = false, open = false } = {}) {
  const { c, skin } = look;
  const hatArt = HATS[c.hat.style];
  const cut = hatArt?.cut ?? 0;
  const side = view === "side";
  lay(pic, drawing(SKULL[side ? "side" : "front"], 0, 3 + dy, skin));
  if (view !== "back") {
    const face = newPart();
    const dark = mix(c.eyes, OUTLINE, 0.72);
    const iris = mix(c.eyes, OUTLINE, 0.3);
    const brow = mix(skin[2], look.hair[1], c.hair.style === "bald" ? 0.35 : 0.6);
    const lip = mix(skin[1], "#8a2434", 0.35);
    for (const x of side ? [11] : [6, 9]) {
      if (blink) put(face, x, 8 + dy, mix(skin[1], OUTLINE, 0.4));
      else {
        put(face, x, 7 + dy, dark);
        put(face, x, 8 + dy, iris);
        // the white of the eye: a hint on a pale face, needed on a dark one
        const white = mix(skin[3], "#ffffff", 0.35 + 0.35 * (1 - luminance(c.skin) / 255));
        for (const y of [7, 8]) put(face, side ? 10 : x === 6 ? 5 : 10, y + dy, white);
      }
    }
    if (side) {
      fill(face, 10, 6 + dy, 2, 1, brow);
      put(face, 7, 8 + dy, skin[2]);
      put(face, 7, 9 + dy, skin[1]);
      put(face, 9, 9 + dy, mix(skin[3], "#e2564a", 0.24));
      put(face, 12, 10 + dy, null);
      put(face, 11, 10 + dy, open ? "#7a1f2a" : lip);
      if (open) put(face, 10, 10 + dy, "#7a1f2a");
    } else {
      fill(face, 5, 6 + dy, 2, 1, brow);
      fill(face, 9, 6 + dy, 2, 1, brow);
      put(face, 4, 9 + dy, mix(skin[3], "#e2564a", 0.24));
      put(face, 11, 9 + dy, mix(skin[2], "#e2564a", 0.24));
      fill(face, 7, 10 + dy, 2, 1, open ? "#7a1f2a" : lip);
      if (open) fill(face, 7, 9 + dy, 2, 1, "#ffffff");
    }
    lay(pic, face, 0);
    const beard = BEARD[side ? "side" : "front"][c.beard.style];
    if (beard) lay(pic, drawing(beard, 0, 8 + dy, c.beard.style === "stubble" ? look.stubble : look.beard), c.beard.style === "full" || c.beard.style === "long" ? 0.5 : 0, 11 + dy);
  }
  if (look.has("earrings") && view !== "back" && c.hat.style !== "headscarf") {
    const gold = newPart();
    for (const x of side ? [7] : [3, 12]) put(gold, x, (side ? 10 : 9) + dy, "#f7cf4a");
    lay(pic, gold, 0);
  }
  const hair = hairPart(look, view, dy, cut);
  if (hair) lay(pic, hair, 0.5);
  if (view !== "back") paintGlasses(pic, look, side, dy);
  if (hatArt) {
    const band = { helmet: "#9fd8ea", sunhat: "#c0392f", furhat: "#efe2cc", goggles: "#ffb03a" }[c.hat.style] ?? mix(look.hat[1], OUTLINE, 0.35);
    lay(pic, drawing(hatArt[view], 0, 1 + dy, look.hat, { A: band, B: c.hat.style === "goggles" ? "#ffe9b0" : mix(band, OUTLINE, 0.25), R: "#e2443f" }), c.hat.style === "headscarf" ? 0.34 : 0.6);
  }
  if (look.helmet) paintGlass(pic, look, dy);
  if (look.has("headphones") && c.hat.style !== "helmet" && !look.helmet) {
    const phones = newPart();
    const cup = look.accent;
    const top = hatArt ? 1 : 1;
    if (side) {
      fill(phones, 7, top + dy, 2, 6, "#3a3a4a");
      fill(phones, 6, 7 + dy, 4, 3, cup[3]);
      fill(phones, 6, 7 + dy, 3, 1, cup[4]);
      put(phones, 9, 9 + dy, cup[2]);
    } else {
      fill(phones, 5, top + dy, 6, 1, "#4a4a5c");
      fill(phones, 3, top + 1 + dy, 2, 1, "#3a3a4a");
      fill(phones, 11, top + 1 + dy, 2, 1, "#3a3a4a");
      fill(phones, 2, top + 2 + dy, 1, 4, "#3a3a4a");
      fill(phones, 13, top + 2 + dy, 1, 4, "#3a3a4a");
      fill(phones, 2, 7 + dy, 2, 3, cup[3]);
      fill(phones, 12, 7 + dy, 2, 3, cup[2]);
      put(phones, 2, 7 + dy, cup[4]);
    }
    lay(pic, phones, 0.6);
  }
}

// A spacesuit's helmet: a ring of glass around the head, a light on it, the metal collar below. Whatever stands out of it
// (big hair) is inside now.
const GLASS = [[5, 10], [3, 12], [2, 13], [1, 14], [1, 14], [1, 14], [1, 14], [1, 14], [1, 14], [2, 13], [3, 12]]; // rows 1–11: from, to
function paintGlass(pic, look, dy) {
  GLASS.forEach(([from, to], i) => {
    const y = i + 1 + dy;
    const wider = i === 0 ? null : GLASS[i - 1];
    for (let x = 0; x < W; x += 1) {
      const at = y * W + x;
      const next = GLASS[i + 1];
      const rim = x === from || x === to || (i === 0 && x > from && x < to) || (wider && i < 5 && ((x > from && x < wider[0]) || (x < to && x > wider[1]))) || (next && i > 5 && ((x > from && x < next[0]) || (x < to && x > next[1])));
      if (x < from || x > to) pic[at] = x === from - 1 || x === to + 1 ? OUTLINE : null;
      else if (rim) pic[at] = x > 8 && i > 2 ? "#86b4cc" : i > 8 ? "#a9cfdf" : "#d3effa";
      else if (pic[at]) pic[at] = mix(pic[at], "#a8dcf4", 0.13);
    }
  });
  for (let x = GLASS[0][0]; x <= GLASS[0][1]; x += 1) if (dy >= 0) pic[dy * W + x] = OUTLINE;
  for (const [x, y] of [[4, 3], [3, 4], [3, 5]]) pic[(y + dy) * W + x] = mix(pic[(y + dy) * W + x] ?? "#bfe6f5", "#ffffff", 0.78);
  const collar = newPart();
  const metal = look.collar;
  for (let x = 4; x < 12; x += 1) put(collar, x, 12 + dy, metal[x < 6 ? 5 : x > 9 ? 2 : 4]);
  lay(pic, collar, 0.6, 12 + dy);
}

function paintGlasses(pic, look, side, dy) {
  const { style } = look.c.glasses;
  if (style === "none") return;
  const part = newPart();
  if (style === "visor") {
    const glow = ramp(look.glass);
    for (let x = side ? 8 : 4; x < 12; x += 1) for (const y of [7, 8]) put(part, x, y + dy, y === 7 ? (x === (side ? 10 : 6) ? "#ffffff" : glow[5]) : glow[x > 9 ? 3 : 4]);
    if (side) fill(part, 5, 7 + dy, 3, 1, "#2b2a36");
    lay(pic, part, 0.45);
    return;
  }
  const frame = luminance(look.glass) < 40 ? mix(look.glass, OUTLINE, 0.2) : look.glass;
  const dark = style === "sun" || style === "aviator";
  const lens = style === "aviator" ? "#43263a" : "#23212f";
  const at = (x, y, color) => put(part, x, y + dy, color);
  // one lens: x is its left edge, `flip` puts the bridge on the other side
  const lensAt = (x, flip) => {
    const col = (i) => x + (flip ? 3 - i : i);
    if (dark) {
      if (style === "sun") for (let i = 0; i < 4; i += 1) at(col(i), 6, frame);
      else at(col(3), 7, "#e0b85a");
      for (let i = 0; i < 3; i += 1) for (const y of [7, 8]) at(col(i), y, y === 8 && style === "aviator" ? "#a8603f" : lens);
      if (style === "aviator") at(col(1), 9, "#c07a48");
      at(flip ? col(2) : col(0), 7, style === "aviator" ? "#d89a58" : "#8fa3c4");
      return;
    }
    const square = style === "square";
    for (const y of [7, 8]) at(col(0), y, frame);
    at(col(3), 7, frame);
    for (const i of [1, 2]) for (const y of [6, 9]) at(col(i), y, frame);
    if (square) for (const y of [6, 9]) at(col(0), y, frame);
    for (const y of [7, 8]) at(col(1), y, mix(look.skin[4], "#e4f6fa", y === 7 ? 0.7 : 0.4));
  };
  if (side) lensAt(10, true);
  else {
    lensAt(4, false);
    lensAt(8, true);
  }
  if (side) fill(part, 7, 7 + dy, 3, 1, frame);
  lay(pic, part, 0);
}

// ---------------------------------------------------------------- the body

const BUILD = {
  slim: { armL: 3, armW: 2, torso: 5, w: 6, legL: 5, legW: 2, legR: 9, sideX: 6, sideW: 5 },
  regular: { armL: 2, armW: 2, torso: 4, w: 8, legL: 4, legW: 3, legR: 9, sideX: 5, sideW: 6 },
  broad: { armL: 1, armW: 2, torso: 3, w: 10, legL: 3, legW: 4, legR: 9, sideX: 4, sideW: 8 },
};
const SLEEVE = { tee: 2, tank: 0, dress: 2, overalls: 2 }; // rows of cloth on the arm; anything else is a long sleeve

// The colour of one torso cell: u across (0…w-1), v down (0…5).
function torsoCell(look, view, u, v, w) {
  const { c, top, accent, skin } = look;
  const tone = v >= 5 || u >= w - 1 ? 2 : u === 0 || v === 1 ? 4 : 3;
  const mid = u === w / 2 - 1 || u === w / 2;
  const near = Math.min(Math.abs(u - (w / 2 - 1)), Math.abs(u - w / 2)); // 0 in the two middle columns
  const front = view === "front";
  const base = top[tone];
  switch (c.top.style) {
    case "tee":
      return front && v === 0 && near <= 1 ? skin[2] : base;
    case "shirt":
      if (!front) return v === 0 ? top[4] : base;
      if (v <= 1 && near === 1 + v - 1) return top[5];
      if (mid) return v === 0 ? skin[2] : u === w / 2 - 1 ? (v % 2 ? top[2] : top[5]) : base;
      return base;
    case "hoodie":
      if (!front) return v <= 2 && near <= 2 - Math.max(0, v - 1) ? top[v === 2 ? 1 : 2] : base;
      if (v === 0) return top[2];
      if (v <= 2 && near === 0) return v === 1 ? top[1] : accent[3];
      if (v === 4 && near <= 1) return top[2];
      return base;
    case "jacket":
      if (!front) return v === 0 ? top[2] : base;
      if (near === 0) return v === 0 ? skin[2] : accent[v >= 5 ? 2 : u === w / 2 ? 3 : 4];
      if (near === 1) return v <= 2 ? top[5] : top[1];
      return base;
    case "suit":
      if (!front) return v === 0 ? "#f2ede2" : u === w / 2 && v >= 3 ? top[1] : base;
      if (mid && v <= 3) return u === w / 2 - 1 ? accent[3] : accent[2];
      if (near === 1 && v <= 1) return v === 0 ? "#ffffff" : "#e4dfd6";
      if (near === 1 && v === 2) return top[5];
      if (mid) return v === 4 ? top[1] : base;
      return near === 2 && v <= 1 ? top[4] : base;
    case "sweater":
      if (v === 0) return top[2];
      if (v === 5) return top[(u % 2) + 1];
      if (v === 2) return accent[u % 2 ? 3 : 4];
      if (v === 3) return u % 2 ? base : accent[3];
      return base;
    case "tank":
      if (v <= 1 && near >= w / 2 - 2 + (v === 0 ? 0 : 1)) return skin[u === 0 ? 4 : 2];
      return front && v === 0 && near <= 0 ? skin[2] : front && v <= 1 && near === 0 ? skin[2] : base;
    case "dress":
      if (front && v === 0 && near <= 1) return skin[2];
      return v === 4 ? accent[mid ? 4 : 3] : base;
    case "overalls": {
      const strap = near === w / 2 - 2;
      if (v >= 2 && near <= w / 2 - 2) return front && v === 2 && strap ? "#f7cf4a" : front && v === 4 && near <= 1 ? top[2] : top[v >= 5 ? 2 : u <= 1 ? 4 : 3];
      return strap ? top[2] : v === 0 && front && near <= 0 ? skin[2] : accent[tone];
    }
    case "striped":
      if (front && v === 0 && near <= 0) return skin[2];
      return v % 2 ? accent[tone === 4 ? 3 : tone] : base;
    case "vest":
      if (front && near === 0) return v === 0 ? skin[2] : accent[u === w / 2 ? 2 : 3];
      if (v === 3) return "#fff6c8";
      return near === w / 2 - 2 && v < 3 ? "#fff6c8" : base;
    case "parka":
      if (v === 0) return accent[u % 2 ? 5 : 3];
      if (front && u === w / 2 - 1) return top[1];
      return v === 2 || v === 4 ? top[tone === 2 ? 1 : 2] : top[u === 0 || v % 2 ? Math.min(4, tone + 1) : tone];
    case "robe":
      if (front && v === 0 && near === 0) return skin[2];
      if (v === 4) return accent[u < 2 ? 4 : u >= w - 1 ? 2 : 3];
      if (front && v < 4 && near === 1) return top[v === 0 ? 5 : 2];
      return u === 1 && v > 1 ? top[4] : base;
    case "raincoat":
      if (v === 0) return top[near <= 1 ? 2 : 5];
      if (front && near === 0) return v % 2 ? accent[u === w / 2 ? 2 : 4] : top[1];
      return u === 1 && v < 4 ? top[5] : base;
    case "glowjacket":
      if (v === 0) return top[near <= 1 ? 1 : 4];
      if (v === 3) return accent[near > 1 || !front ? 5 : 3];
      if (front && near === 0) return u === w / 2 ? top[1] : accent[4];
      return base;
    case "spacesuit":
      if (v === 5) return top[1];
      if (front && v >= 2 && v <= 3 && near <= 1) return v === 2 ? (u === w / 2 ? "#ff6a5a" : u === w / 2 - 1 ? "#7df0c0" : "#39405a") : near === 1 ? "#39405a" : "#8fd0e6";
      if (v === 1 && near >= w / 2 - 2) return accent[u < w / 2 ? 4 : 3];
      return base;
    default:
      return base;
  }
}

function sleeveTone(look, row, near) {
  const { c, top, accent, skin } = look;
  const style = c.top.style;
  const rows = SLEEVE[style] ?? 9;
  const n = near ? 3 : 2;
  if (row >= rows) return skin[n];
  if (style === "overalls" || style === "vest") return accent[n];
  if (style === "striped") return row % 2 ? accent[n] : top[n];
  if (style === "sweater" && row === 2) return accent[n];
  if (style === "suit" && row === 3) return "#e4dfd6";
  if (style === "glowjacket" && row === 2) return accent[near ? 5 : 4];
  if (style === "spacesuit" && row === 1) return accent[n];
  if (style === "robe" && row === 3) return accent[n];
  if (style === "parka" && row === 2) return top[n - 1];
  return row === 0 && near ? top[4] : top[n];
}

// One leg's cell: r is the row on the picture without the bob, so shorts end at the same height in every step.
function legTone(look, r, dark) {
  const { c, bottom, skin } = look;
  if (c.top.style === "spacesuit") return r === 19 ? look.accent[dark ? 2 : 3] : look.top[dark ? 2 : 3];
  if (c.top.style === "robe") return look.top[2];
  const bare = c.top.style === "dress" || c.bottom.style === "skirt" || c.bottom.style === "longskirt" || (c.bottom.style === "shorts" && c.top.style !== "overalls" && r >= 20);
  return (bare && c.top.style !== "overalls" ? skin : bottom)[dark ? 2 : 3];
}

// The skirt of a dress or a skirt, front and back: a trapezoid from the waist.
function skirtPart({ rows, tones }, x, w, y, swing) {
  const part = newPart();
  for (let r = 0; r < rows; r += 1) {
    const grow = Math.min(1, r);
    const from = x - grow;
    const width = w + grow * 2;
    for (let i = 0; i < width; i += 1) {
      const fold = r > 0 && (i === Math.floor(width / 3) + (swing ? 1 : 0) || i === Math.floor((width * 2) / 3));
      put(part, from + i, y + r, tones[r === rows - 1 || fold || i === width - 1 ? 2 : i === 0 ? 4 : 3]);
    }
  }
  return part;
}

// What hangs from the waist: rows of cloth, their colour, and whether the legs under it are bare.
const HEM = { dress: 3, parka: 2, raincoat: 3, robe: 5 };
function skirtOf(look) {
  const { top, bottom } = look.c;
  if (HEM[top.style]) return { rows: HEM[top.style], tones: look.top, bare: top.style === "dress" };
  if (top.style === "overalls" || top.style === "spacesuit" || !bottom.style.endsWith("skirt")) return null;
  return { rows: bottom.style === "longskirt" ? 5 : 3, tones: look.bottom, bare: true };
}

function armDown(pic, look, x, y0, len, near) {
  const part = newPart();
  for (let r = 0; r < len; r += 1) {
    const hand = r >= len - 1;
    for (let i = 0; i < 2; i += 1) put(part, x + i, y0 + r, hand ? look.hands[near ? (i ? 3 : 4) : 2] : sleeveTone(look, r, near && i === 0) );
  }
  lay(pic, part, 0.6);
}

// An arm straight up, from the shoulder row to the hand at `top`.
function armUp(pic, look, x, from, top, near) {
  const part = newPart();
  for (let y = from; y >= top; y -= 1) {
    const r = from - y;
    const hand = y <= top + 1;
    for (let i = 0; i < 2; i += 1) put(part, x + i, y, hand ? look.hands[i ? 3 : 4] : sleeveTone(look, r >= 9 ? 8 : r, near && i === 0));
  }
  lay(pic, part, 0.85);
}

function paintFrontOrBack(pic, look, view, st) {
  const { c } = look;
  const b = BUILD[c.build];
  const front = view === "front";
  const dy = st.bob;
  if (front) {
    const under = HAIR[c.hair.style].under;
    if (under && !look.helmet && !COVERS_HAIR.has(c.hat.style)) lay(pic, drawing(under, 0, 1 + dy, look.hair));
    if (look.pack) lay(pic, drawing(["..222222222222..", "..222222222222..", "..222222222222..", "..222222222222.."], 0, 13 + dy, look.pack));
  }
  // legs
  const skirt = skirtOf(look);
  for (const which of [0, 1]) {
    const x = which ? b.legR : b.legL;
    const lift = st.lift[which];
    const dark = which === 1 || lift > 0;
    const leg = newPart();
    const end = 22 - lift;
    for (let y = 17 + dy; y <= end - 2; y += 1) for (let i = 0; i < b.legW; i += 1) put(leg, x + i, y, legTone(look, y, dark || i === b.legW - 1));
    const out = which ? 1 : -1;
    for (let i = 0; i < b.legW; i += 1) {
      put(leg, x + i, end - 1, look.shoes[dark ? 2 : 3]);
      put(leg, x + i, end, look.shoes[2]);
    }
    if (front && lift === 0) put(leg, which ? x + b.legW : x - 1, end, look.shoes[2]);
    else if (lift === 0) put(leg, x + (out > 0 ? b.legW - 1 : 0), end, look.shoes[1]);
    lay(pic, leg);
  }
  if (st.sit) {
    // the thighs come towards you: knees out to the sides
    const knees = newPart();
    for (const [x, tone] of [[b.legL - 1, 4], [b.legR + b.legW - 2, 3]]) fill(knees, x, 17 + dy, 3, 2, skirt?.bare ? look.skin[3] : (skirt && skirt.rows > 2 ? skirt.tones : look.c.top.style === "spacesuit" ? look.top : look.bottom)[tone]);
    lay(pic, knees);
  }
  // torso
  const torso = newPart();
  for (let v = 0; v < 6; v += 1) for (let u = 0; u < b.w; u += 1) if (v || (u > 0 && u < b.w - 1) || b.w < 8) put(torso, b.torso + u, 12 + v + dy, torsoCell(look, view, u, v, b.w));
  if (look.has("tie") && front && c.top.style !== "suit") for (let v = 1; v < 5; v += 1) for (const u of [b.w / 2 - 1, b.w / 2]) put(torso, b.torso + u, 12 + v + dy, look.accent[u === b.w / 2 ? 2 : 3]);
  if (look.has("backpack") && front) for (let v = 0; v < 5; v += 1) for (const u of [1, b.w - 2]) put(torso, b.torso + u, 12 + v + dy, "#8a5a34");
  lay(pic, torso);
  if (skirt) lay(pic, skirtPart(skirt, b.torso, b.w, 17 + dy, st.step === 1 || st.step === 3), 0.6, 18 + dy);
  if (look.has("apron")) {
    const apron = newPart();
    const tones = ramp("#d9b98a");
    if (front) {
      fill(apron, b.torso + 2, 13 + dy, b.w - 4, 2, tones[4]);
      fill(apron, b.torso + 1, 15 + dy, b.w - 2, 4, tones[3]);
      fill(apron, b.torso + b.w - 2, 15 + dy, 1, 4, tones[2]);
      fill(apron, b.torso + 2, 17 + dy, b.w - 4, 1, tones[2]);
    } else fill(apron, b.torso, 15 + dy, b.w, 1, tones[3]);
    lay(pic, apron, front ? 0.45 : 0);
  }
  if (look.pack && !front) lay(pic, drawing(["....H444333H....", "....H433333H....", "....11111111....", "....H4H33H3H....", "....H432233H....", "....22222222...."], 0, 12 + dy, look.pack));
  // arms that hang or hold a bar
  const [al, ar] = st.arms;
  const right = 15 - b.armL - 1;
  if (al === "down") armDown(pic, look, b.armL, 13 + dy, 5 + st.swing[0], true);
  if (ar === "down") armDown(pic, look, right, 13 + dy, 5 + st.swing[1], false);
  if (al === "hold") {
    for (const [x, near] of [[Math.max(1, b.armL - 1), true], [Math.min(13, right + 1), false]]) {
      const part = newPart();
      fill(part, x, 12 + dy + 1, 2, 3, sleeveTone(look, 1, near));
      put(part, x + (near ? 1 : 0), 12 + dy, sleeveTone(look, 0, near));
      fill(part, x, 16 + dy, 2, 1, look.hands[near ? 4 : 3]);
      lay(pic, part, 0.6);
    }
  }
  if (look.has("scarf") && c.hat.style !== "headscarf") {
    const scarf = newPart();
    fill(scarf, 4, 12 + dy, 8, 2, look.accent[3]);
    fill(scarf, 4, 12 + dy, 2, 2, look.accent[4]);
    fill(scarf, 11, 12 + dy, 1, 2, look.accent[2]);
    fill(scarf, front ? 9 : 5, 14 + dy, 2, 3, look.accent[3]);
    fill(scarf, front ? 9 : 5, 16 + dy, 2, 1, look.accent[2]);
    lay(pic, scarf, 0.6);
  }
  const climbing = st.arms[0] === "climb";
  paintHead(pic, look, view, dy, st);
  if (al === "up" || climbing) {
    for (const which of [0, 1]) {
      const x = which ? 13 : 1;
      const shoulder = newPart();
      fill(shoulder, which ? 15 - b.torso : 2, 12 + dy, b.torso - 1, 2, sleeveTone(look, 0, !which));
      if (b.torso > 3) lay(pic, shoulder, 0.6);
      armUp(pic, look, x, 13 + dy, st.reach[which], !which);
    }
  }
}

// Legs seen from the side, from row 17: N/n the near leg and its shade, F the far one, B/b the shoes.
const SIDE_LEGS = {
  stand: { far: [], near: [".....NNNNn......", ".....NNNNn......", ".....NNNNn......", ".....NNNNn......", ".....BBBBB......", ".....BBBBBB....."] },
  pass: { far: ["......FFF.......", ".....FFF........", "....FFF.........", "....bbb.........", "....bb.........."], near: ["......NNNn......", "......NNNn......", "......NNNn......", "......NNNn......", "......BBBB......", "......BBBBB....."] },
  stride: { far: ["......FFF.......", ".....FFF........", "....FFF.........", "...bbb..........", "...bbb.........."], near: ["......NNNn......", "......NNNNn.....", ".......NNNn.....", "........NNNn....", ".........BBB....", ".........BBBB..."] },
  other: { far: ["......FFFF......", ".......FFFF.....", "........FFF.....", ".........FFF....", ".........bbb....", ".........bbbb..."], near: [".....NNNN.......", ".....NNNn.......", "....NNNn........", "...NNNn.........", "...BBB..........", "...BB..........."] },
  sit: { far: [], near: ["......NNNNNN....", "......NNNNNNn...", ".........NNNn...", ".........NNn....", ".........BBBB...", ".........BBBBB.."] },
  tuck: { far: [".......FFFF.....", ".........FFF....", ".........bbb...."], near: ["......NNNNN.....", ".....NNNNNn.....", "....NNNn........", "....BBB.........", "....BB.........."] },
};

function sideLeg(look, rows, y0, far) {
  const part = newPart();
  rows.forEach((row, r) => {
    for (let x = 0; x < row.length; x += 1) {
      const ch = row[x];
      if (ch === ".") continue;
      const shoe = ch === "B" || ch === "b";
      const dark = far || ch === "n";
      put(part, x, y0 + r, shoe ? look.shoes[far || row[x + 1] === "." || r === rows.length - 1 ? 2 : 3] : legTone(look, y0 + r, dark));
    }
  });
  return part;
}

const SIDE_ARM = {
  rest: [[7, 13], [8, 13], [7, 14], [8, 14], [7, 15], [8, 15], [7, 16], [8, 16], [7, 17, 1], [8, 17, 1]],
  fwd: [[7, 13], [8, 13], [8, 14], [9, 14], [8, 15], [9, 15], [9, 16], [10, 16], [10, 17, 1], [11, 17, 1], [11, 16, 1]],
  back: [[7, 13], [8, 13], [6, 14], [7, 14], [5, 15], [6, 15], [5, 16], [6, 16], [4, 17, 1], [5, 17, 1], [4, 16, 1]],
  hold: [[7, 13], [8, 13], [8, 14], [9, 14], [9, 15], [10, 15], [11, 15], [10, 14], [12, 15, 1], [13, 15, 1], [12, 14, 1], [13, 14, 1]],
};
function sideArm(pic, look, name, dy, near) {
  const part = newPart();
  for (const [x, y, hand] of SIDE_ARM[name]) put(part, x, y + dy, hand ? look.hands[near ? 3 : 2] : sleeveTone(look, Math.max(0, y - 13), near));
  lay(pic, part, 0.42);
}

function paintSide(pic, look, st) {
  const { c } = look;
  const b = BUILD[c.build];
  const dy = st.bob;
  if (st.arms[1] === "up") armUp(pic, look, 10, 13 + dy, st.reach[1], false);
  else if (st.sideArms[1]) sideArm(pic, look, st.sideArms[1], dy, false);
  if (look.pack) lay(pic, drawing([".HHH", "H443", "H433", "1111", "H433", ".222"], Math.max(1, b.sideX - 3), 12 + dy, look.pack));
  const legs = SIDE_LEGS[st.sideLegs];
  const skirt = skirtOf(look);
  if (legs.far.length) lay(pic, sideLeg(look, legs.far, 17 + (st.sideLegs === "tuck" ? 0 : 0), true));
  lay(pic, sideLeg(look, legs.near, 17, false));
  const torso = newPart();
  for (let v = 0; v < 6; v += 1)
    for (let u = 0; u < b.sideW; u += 1) {
      if (v === 0 && (u === 0 || u === b.sideW - 1)) continue;
      put(torso, b.sideX + u, 12 + v + dy, sideTorsoCell(look, u, v, b.sideW));
    }
  lay(pic, torso);
  if (skirt) lay(pic, skirtPart(st.sit ? { ...skirt, rows: Math.min(3, skirt.rows) } : skirt, b.sideX, b.sideW, 17 + dy, st.step === 1 || st.step === 3), 0.6, 18 + dy);
  if (look.has("apron")) {
    const apron = newPart();
    fill(apron, b.sideX + b.sideW - 3, 13 + dy, 3, 6, "#d9b98a");
    fill(apron, b.sideX, 15 + dy, b.sideW - 3, 1, "#b8986c");
    lay(pic, apron, 0.45);
  }
  if (look.has("scarf") && c.hat.style !== "headscarf") {
    const scarf = newPart();
    fill(scarf, 5, 12 + dy, 7, 2, look.accent[3]);
    fill(scarf, 5, 13 + dy, 7, 1, look.accent[2]);
    fill(scarf, 2, 13 + dy, 3, 2, look.accent[3]);
    fill(scarf, 2, 15 + dy, 2, 1, look.accent[2]);
    lay(pic, scarf, 0.6);
  }
  if (st.arms[0] !== "up" && st.sideArms[0]) sideArm(pic, look, st.sideArms[0], dy, true);
  paintHead(pic, look, "side", dy, st);
  if (st.arms[0] === "up") armUp(pic, look, 6, 13 + dy, st.reach[0], true);
}

function sideTorsoCell(look, u, v, w) {
  const { c, top, accent, skin } = look;
  const tone = v >= 5 || u >= w - 1 ? 2 : u === 0 || v === 1 ? 4 : 3;
  switch (c.top.style) {
    case "hoodie":
      return u <= 1 && v <= 1 ? top[2] : u === w - 1 && v === 2 ? accent[3] : top[tone];
    case "jacket":
      return u >= w - 1 && v > 0 ? accent[3] : u === w - 2 ? top[5] : top[tone];
    case "suit":
      return u >= w - 1 && v <= 2 ? (v ? accent[3] : "#ffffff") : u === w - 2 && v <= 2 ? top[5] : top[tone];
    case "shirt":
      return u >= w - 2 && v === 0 ? top[5] : top[tone];
    case "sweater":
      return v === 2 ? accent[u % 2 ? 3 : 4] : v === 3 && u % 2 === 0 ? accent[3] : v === 5 ? top[(u % 2) + 1] : top[tone];
    case "tank":
      return v === 0 ? skin[3] : top[tone];
    case "dress":
      return v === 4 ? accent[3] : top[tone];
    case "overalls":
      return v >= 2 && u >= 1 ? (u === w - 1 && v === 2 ? "#f7cf4a" : top[tone]) : v < 2 && (u === 1 || u === w - 2) ? top[2] : accent[tone];
    case "striped":
      return v % 2 ? accent[tone === 4 ? 3 : tone] : top[tone];
    case "vest":
      return v === 3 ? "#fff6c8" : u >= w - 1 ? accent[2] : top[tone];
    case "parka":
      return v === 0 ? accent[u % 2 ? 5 : 3] : v === 2 || v === 4 ? top[tone === 2 ? 1 : 2] : top[u && v === 1 ? 4 : tone];
    case "robe":
      return v === 4 ? accent[tone] : v === 0 && u >= w - 2 ? top[5] : top[tone];
    case "raincoat":
      return v === 0 ? top[5] : u === w - 1 ? accent[v % 2 ? 3 : 2] : u === 1 && v < 4 ? top[5] : top[tone];
    case "glowjacket":
      return v === 0 ? top[1] : v === 3 ? accent[5] : top[tone];
    case "spacesuit":
      return v === 5 ? top[1] : u === w - 1 && v >= 2 && v <= 3 ? (v === 2 ? "#7df0c0" : "#39405a") : v === 1 ? accent[tone] : top[tone];
    default:
      return top[tone];
  }
}

// ---------------------------------------------------------------- poses

// What each step of each pose does to the body. bob: the upper body one pixel lower. lift: how high each foot is.
function poseState(pose, step) {
  const s = ((Math.floor(step) % 4) + 4) % 4;
  const st = { step: s, bob: 0, lift: [0, 0], swing: [0, 0], arms: ["down", "down"], sideArms: ["rest", null], reach: [1, 1], sideLegs: "stand", blink: false, open: false, sit: false };
  const walk = pose === "walk" || pose === "carrywalk";
  if (walk) {
    st.bob = s % 2;
    st.lift = s === 1 ? [0, 2] : s === 3 ? [2, 0] : [0, 0];
    st.swing = s === 1 ? [-1, 0] : s === 3 ? [0, -1] : [0, 0];
    st.sideLegs = ["pass", "stride", "pass", "other"][s];
    st.sideArms = [["rest", null], ["back", "fwd"], ["rest", null], ["fwd", "back"]][s];
  }
  if (pose === "stand" || pose === "carry") {
    st.bob = s === 1 ? 1 : 0;
    st.blink = s === 3;
  }
  if (pose === "carry" || pose === "carrywalk") {
    st.arms = ["up", "up"];
    st.reach = [1 + st.bob, 1 + st.bob];
  }
  if (pose === "climb") {
    st.arms = ["climb", "climb"];
    st.reach = [[1, 7], [4, 4], [7, 1], [4, 4]][s];
    st.lift = [[0, 3], [1, 1], [3, 0], [1, 1]][s];
  }
  if (pose === "ride") {
    st.sit = true;
    st.arms = ["hold", "hold"];
    st.sideArms = ["hold", null];
    st.sideLegs = "sit";
    st.blink = s === 3;
    st.lift = [1, 1];
  }
  if (pose === "cheer") {
    st.arms = ["up", "up"];
    st.open = true;
    st.bob = s === 0 ? 1 : 0;
    st.reach = [[5, 5], [1, 2], [1, 1], [2, 1]][s];
    st.lift = [[0, 0], [2, 3], [3, 3], [3, 2]][s];
    st.sideLegs = s === 0 ? "stand" : "tuck";
  }
  return st;
}

// The person in the 16×24 box at (x, y), feet at the bottom centre. A climber is always seen from behind.
export function paintCharacter(s, character, { dir = "down", pose = "stand", step = 0 } = {}, x = 0, y = 0) {
  const look = lookOf(character);
  const st = poseState(pose, step);
  const pic = new Array(W * H).fill(null);
  const view = pose === "climb" || dir === "up" ? "back" : dir === "left" || dir === "right" ? "side" : "front";
  if (view === "side") paintSide(pic, look, st);
  else paintFrontOrBack(pic, look, view, st);
  blit(s, pic, W, x, y, { flip: view === "side" && dir === "left" });
}

// ---------------------------------------------------------------- the portrait: a bust, 32×32

const PW = 32;
// The face is 14 wide, centred on x = 16; the eyes sit on row 15, the chin on row 23.

// Shapes, measured in pixels (a pixel is in when its centre is): ["e", cx, cy, rx, ry], ["p", x, y, x, y, …], and the
// same with "-" in front to cut out.
function insidePolygon(points, x, y) {
  let inside = false;
  for (let i = 1, j = points.length - 2; i < points.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [points[i], points[i + 1], points[j], points[j + 1]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function insideShape(shape, x, y) {
  if (shape[0].endsWith("e")) return ((x - shape[1]) / shape[3]) ** 2 + ((y - shape[2]) / shape[4]) ** 2 <= 1;
  return insidePolygon(shape, x, y);
}
function area(shapes) {
  const cells = new Set();
  for (let y = 0; y < PW; y += 1)
    for (let x = 0; x < PW; x += 1) {
      let on = false;
      for (const shape of shapes) if (insideShape(shape, x + 0.5, y + 0.5)) on = shape[0][0] !== "-";
      if (on) cells.add(y * PW + x);
    }
  return cells;
}
// Cells → a part, coloured by tone(x, y, edges): edges say which neighbours are missing.
function paintArea(cells, tone) {
  const part = newPart(PW, PW);
  for (const at of cells) {
    const x = at % PW;
    const y = Math.floor(at / PW);
    const edge = { up: !cells.has(at - PW), left: x === 0 || !cells.has(at - 1), down: y < PW - 1 && !cells.has(at + PW), right: x < PW - 1 && !cells.has(at + 1) };
    put(part, x, y, tone(x, y, edge));
  }
  return part;
}

const ring = (count, cx, cy, rx, ry, r, from = 0, to = 1) => Array.from({ length: count }, (_, i) => {
  const a = (from + ((to - from) * i) / (count - 1)) * Math.PI * 2;
  return ["e", cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, r, r];
});
const both = (shape) => [shape, shape[0].endsWith("e") ? [shape[0], 32 - shape[1], shape[2], shape[3], shape[4]] : shape.map((v, i) => (i && i % 2 ? 32 - v : v))];

const CAP = ["e", 16, 12, 8.6, 8.4];
const CAP_SIDE = ["p", 7.5, 12, 24.5, 12, 24.2, 17, 7.8, 17];
const FACE_CUT = (points) => ["-p", 9.6, 32, ...points, 22.4, 32];

// front: over the face · back: behind the head and the shoulders · way: how the strands run
const PORTRAIT_HAIR = {
  bald: {},
  buzz: { scalp: true, way: "none", front: [["e", 16, 13.2, 7.7, 7.6], ["-p", 9, 32, 9, 14.5, 10.6, 11, 13, 9.6, 19, 9.6, 21.4, 11, 23, 14.5, 23, 32]] },
  short: { way: "down", front: [CAP, CAP_SIDE, FACE_CUT([9.6, 13, 10.6, 11.4, 12.2, 12.8, 13.6, 10.8, 15.6, 12.4, 17.4, 10.8, 19, 12.8, 20.6, 11, 22.4, 13.4])] },
  sidepart: { way: "right", part: [12, 9], front: [CAP, CAP_SIDE, ["e", 17, 8.6, 8.4, 5.4], FACE_CUT([9.6, 13.4, 10.4, 10.6, 12.2, 9.2, 15, 10.6, 18, 11.4, 20.4, 12.6, 22.4, 15])] },
  quiff: { way: "up", front: [CAP, CAP_SIDE, ["e", 16.6, 6.4, 8.6, 5], ["e", 21, 6, 4.6, 4], FACE_CUT([9.6, 13, 10.4, 10.4, 13, 9.4, 19, 9.2, 21.6, 10.4, 22.4, 13])] },
  undercut: { way: "right", sides: [["e", 16, 13, 7.8, 7.8], ["p", 8, 12, 24, 12, 23.8, 17, 8.2, 17], FACE_CUT([9.6, 13, 10.4, 10, 21.6, 10, 22.4, 13])], front: [["e", 16, 8, 8.4, 5.4], ["p", 14, 5, 23, 5, 26, 10, 25.6, 15, 23, 17, 22, 13.4, 18, 11.8, 12, 10, 8, 10]] },
  spiky: { way: "up", front: [CAP, CAP_SIDE, ["p", 7.6, 13, 4.6, 8.4, 8.6, 8.6, 7, 3.4, 11.4, 5.4, 12.2, 1, 15.6, 4.2, 18, 0.6, 19.8, 4.4, 24.4, 2.4, 23.2, 7.4, 27.2, 7.6, 24.2, 12.6], FACE_CUT([9.6, 13.4, 11, 10.4, 12, 13, 13.8, 10.2, 15.4, 13.4, 17.2, 10.2, 19.4, 13, 20.6, 10.4, 22.4, 13.4])] },
  curly: { way: "curl", front: [CAP, ...ring(12, 16, 11, 8, 7.4, 2.7, 0.44, 1.06), FACE_CUT([9.6, 15, 9.8, 12, 12, 13, 13.6, 11, 16, 12.4, 18.4, 11, 20, 13, 22.2, 12, 22.4, 15])] },
  afro: { way: "curl", back: [["e", 16, 12.6, 14, 11.8], ...ring(16, 16, 12.6, 12.4, 10.4, 2.6, 0.4, 1.1)], front: [["e", 16, 9.6, 12, 8.6], ["-p", 9.2, 32, 9.2, 15, 10.6, 11.8, 13, 10.6, 19, 10.6, 21.4, 11.8, 22.8, 15, 22.8, 32]] },
  receding: { way: "back", front: [["e", 16, 12.4, 8.1, 8], CAP_SIDE, FACE_CUT([9.6, 13.4, 10, 10.2, 11.8, 7.2, 13.8, 8.2, 16, 9.8, 18.2, 8.2, 20.2, 7.2, 22, 10.2, 22.4, 13.4])] },
  balding: { way: "down", front: [...both(["e", 8.8, 14.4, 1.9, 4.2])] },
  mohawk: { way: "up", sides: [["e", 16, 13, 7.6, 7.6], FACE_CUT([9.6, 14, 10.4, 10.6, 13, 9.4, 19, 9.4, 21.6, 10.6, 22.4, 14])], front: [["p", 13, 11, 12, 4, 13.4, 0.4, 16, 1.2, 18.6, 0.4, 20, 4, 19, 11, 17.4, 9.8, 16, 12, 14.6, 9.8]] },
  bob: { way: "down", back: [["e", 16, 13, 10.6, 10], ["p", 5.4, 13, 26.6, 13, 27, 23, 24, 25.4, 8, 25.4, 5, 23]], front: [["e", 16, 12, 10.2, 9.4], ["p", 5.8, 12, 26.2, 12, 26.6, 23.4, 23, 25, 9, 25, 5.4, 23.4], ["-p", 9.6, 32, 9.6, 12.8, 22.4, 12.8, 22.4, 32]] },
  wavy: { way: "wave", part: [16, 7], back: [["e", 16, 13, 11, 10.4], ["p", 5, 13, 27, 13, 28.4, 18, 27.2, 22, 29, 27, 26.6, 30.4, 5.4, 30.4, 3, 27, 4.8, 22, 3.6, 18]], front: [["e", 16, 11.6, 9.8, 9.2], ["p", 6, 11, 26, 11, 27.6, 18, 26, 22, 27.6, 27, 24.6, 29.6, 22.4, 26, 23.6, 21, 22.2, 17, 9.8, 17, 8.4, 21, 9.6, 26, 7.4, 29.6, 4.4, 27, 6, 22, 4.4, 18], ["-p", 9.8, 32, 9.8, 16, 11.4, 12.4, 14, 9.6, 16, 8, 18, 9.6, 20.6, 12.4, 22.2, 16, 22.2, 32]] },
  long: { way: "down", part: [16, 7], back: [["e", 16, 13, 10.8, 10.4], ["p", 5.2, 13, 26.8, 13, 27.4, 32, 4.6, 32]], front: [["e", 16, 11.6, 9.8, 9.2], ["p", 6.2, 11, 25.8, 11, 26.6, 31, 22.8, 31, 22.4, 17, 9.6, 17, 9.2, 31, 5.4, 31], ["-p", 9.8, 32, 9.8, 15.4, 11.2, 12, 14, 9.4, 16, 7.8, 18, 9.4, 20.8, 12, 22.2, 15.4, 22.2, 32]] },
  longcurly: { way: "curl", back: [["e", 16, 13, 12.6, 11.4], ["p", 3.4, 14, 28.6, 14, 29.6, 30, 2.4, 30], ...ring(14, 16, 12.6, 11.4, 10.4, 2.8, 0.42, 1.08)], front: [["e", 16, 10.4, 11, 8.6], ["e", 6, 17, 3.6, 4], ["e", 26, 17, 3.6, 4], ["e", 5.4, 23, 3.6, 4], ["e", 26.6, 23, 3.6, 4], ["e", 6, 28, 3.6, 3], ["e", 26, 28, 3.6, 3], ["-p", 9.6, 32, 9.6, 15, 11, 12, 13.6, 10.4, 16, 9, 18.4, 11.4, 21, 12, 22.4, 15, 22.4, 32]] },
  ponytail: { way: "back", tie: [24.6, 9.4], back: [["e", 26, 12.6, 3.8, 4], ["p", 23.4, 11, 29.6, 12, 30, 20, 27.6, 26.6, 25.6, 21, 24.2, 16]], front: [["e", 16, 12, 8.4, 8.4], CAP_SIDE, FACE_CUT([9.6, 14, 10.4, 11.4, 13, 9.4, 16.6, 9, 20, 10.2, 21.6, 12, 22.4, 14.4])] },
  bun: { way: "back", tie: [16, 5.4], front: [["e", 16, 3.6, 4.4, 3.4], ["e", 16, 12.4, 8.4, 8], CAP_SIDE, FACE_CUT([9.6, 14, 10.4, 11.4, 13, 9.8, 19, 9.8, 21.6, 11.4, 22.4, 14])] },
  braids: { way: "down", part: [16, 7], braid: true, front: [["e", 16, 12, 9.2, 8.8], ["p", 7, 12, 25, 12, 24.8, 18, 7.2, 18], ["-p", 9.8, 32, 9.8, 15, 11.4, 12, 14, 9.6, 16, 8, 18, 9.6, 20.6, 12, 22.2, 15, 22.2, 32], ...both(["e", 7.4, 19, 2.2, 2.2]), ...both(["e", 6.8, 22.4, 2.2, 2.2]), ...both(["e", 6.8, 25.8, 2.2, 2.2]), ...both(["e", 7, 29.4, 1.8, 2.2])] },
  dreads: { way: "rope", back: [["e", 16, 13, 11, 10.4], ["p", 5, 13, 27, 13, 27.6, 28, 4.4, 28]], front: [["e", 16, 11, 10, 9], ["p", 6, 11, 26, 11, 27, 27, 22.6, 27, 22.4, 15, 9.6, 15, 9.4, 27, 5, 27], ["-p", 9.8, 32, 9.8, 13.6, 22.2, 13.6, 22.2, 32]] },
};

const CURLS = [["3443", "4322", "3213", "3332"], ["3344", "3432", "4321", "2333"], ["4433", "2343", "1234", "3323"], ["3333", "3443", "4224", "3322"]];

// How light a cell of hair is: a band of light that follows the top of the head, strands, and dark lower edges.
function hairTone(way, shape) {
  const [px, py] = shape.part ?? [null, null];
  return (x, y, edge) => {
    const lx = x + 0.5 - 16;
    const depth = Math.hypot(lx / 9, (y + 0.5 - 13) / 9.4); // about 1 on the outside of the head
    if (px !== null && y >= 3 && y < py + 1 && x === Math.round(px)) return 1;
    if (way === "curl") {
      // little round curls in staggered rows, each with a light and a dark side; no two neighbours the same
      const row = Math.floor(y / 4);
      const gx = x + (row % 2 ? 2 : 0);
      const curl = CURLS[Math.floor(noise(Math.floor(gx / 4), row, 5) * CURLS.length)];
      const n = Number(curl[y % 4][((gx % 4) + 4) % 4]);
      return Math.max(1, Math.min(n, lx > 5 || y > 22 ? 3 : 4) - ((edge.right || edge.down) && n > 2 ? 1 : 0));
    }
    if (way === "rope") {
      const rope = Math.floor((x + 1) / 3);
      const u = (x + 1) % 3;
      if (u === 2) return 1;
      if ((y + rope * 3 + u) % 5 === 0) return 2;
      return u === 0 && lx < 6 ? 4 : lx > 6 ? 2 : 3;
    }
    const strand = way === "down" ? Math.round(x - lx * 0.12 * Math.min(1, y / 14)) : way === "wave" ? Math.round(x + Math.sin(y * 0.8) * 1.1) : way === "right" ? Math.round(x * 0.35 - y) : way === "up" ? Math.round(x + (y - 6) * 0.35 * Math.sign(lx)) : Math.round(Math.atan2(y - 16, lx) * 7);
    const s = ((strand % 4) + 4) % 4;
    if (edge.down && y < 17) return 2;
    if (depth > 0.62 && depth < 0.82 && y < 11 && lx < 5 && s !== 0) return lx < 1 && s === 2 ? 5 : 4;
    if (edge.right || lx > 7.4) return s === 1 ? 1 : 2;
    if (edge.left) return 4;
    if (s === 0) return 2;
    return y > 20 && s === 1 ? 2 : 3;
  };
}

// Hats over the portrait. `cut`: hair above this row is under the hat.
const PORTRAIT_HATS = {
  cap: { cut: 10, shapes: [["e", 16, 10, 9.2, 8], ["-p", 0, 10.6, 32, 10.6, 32, 32, 0, 32]], over: [["p", 6.4, 10, 25.6, 10, 27, 13, 22, 12, 16, 11.6, 10, 12, 5, 13]] },
  beanie: { cut: 11, shapes: [["e", 16, 9.6, 9.2, 8.2], ["-p", 0, 8.4, 32, 8.4, 32, 32, 0, 32], ["e", 16, 1.6, 2.4, 2]], over: [["p", 6.6, 7.6, 25.4, 7.6, 25.8, 12, 6.2, 12]] },
  fedora: { cut: 10, shapes: [["p", 8.6, 9.6, 9.4, 3, 12, 1, 15, 2.4, 17, 2.4, 20, 1, 22.6, 3, 23.4, 9.6]], over: [["e", 16, 10.4, 14, 2.3]] },
  sunhat: { cut: 10, shapes: [["e", 16, 8, 8, 6.6], ["-p", 0, 9.4, 32, 9.4, 32, 32, 0, 32]], over: [["e", 16, 10.4, 16, 2.8]] },
  hardhat: { cut: 10, shapes: [["e", 16, 10, 9.6, 8.6], ["-p", 0, 10, 32, 10, 32, 32, 0, 32]], over: [["p", 5.4, 9.2, 26.6, 9.2, 27.6, 12, 4.4, 12]] },
  helmet: { cut: 99, shapes: [["e", 16, 13.4, 11.4, 12.2], ["p", 5, 14, 27, 14, 25, 25, 7, 25], ["-p", 9.2, 32, 8.6, 13, 23.4, 13, 22.8, 32], ["p", 9, 23, 11.4, 24.6, 20.6, 24.6, 23, 23, 22, 27, 10, 27]], over: [["p", 7, 8, 25, 8, 25.4, 13, 6.6, 13]] },
  crown: { cut: 0, shapes: [["p", 8, 8.6, 7.4, 0.6, 11, 4, 13, 0.4, 16, 3.8, 19, 0.4, 21, 4, 24.6, 0.6, 24, 8.6]], over: [["p", 7.8, 6.6, 24.2, 6.6, 24.2, 9.6, 7.8, 9.6]] },
  headscarf: { cut: 99, shapes: [["e", 16, 13, 10.4, 11], ["p", 5.6, 13, 26.4, 13, 27.6, 25, 30, 32, 2, 32, 4.4, 25], ["-e", 16, 16.4, 6.9, 7.8]], over: [] },
  turban: { cut: 99, shapes: [["e", 16, 8, 11.6, 7.8], ["-p", 0, 32, 0, 12.6, 7.6, 12.6, 12, 11.2, 16, 9.8, 20, 11.2, 24.4, 12.6, 32, 12.6, 32, 32]], over: [] },
  furhat: { cut: 10, shapes: [["e", 16, 8.6, 9.4, 7.8], ["-p", 0, 8.4, 32, 8.4, 32, 32, 0, 32]], over: [["p", 6, 6.8, 26, 6.8, 26.8, 11.6, 5.2, 11.6], ...both(["e", 7, 16, 2.7, 6.2])] },
  flatcap: { cut: 10, shapes: [["e", 15.4, 8.6, 10.6, 5.8], ["-p", 0, 10.6, 32, 10.6, 32, 32, 0, 32]], over: [["p", 7, 9.4, 25, 9.4, 27, 12.6, 21, 11.6, 14, 11.6, 6.4, 12.6]] },
  bowler: { cut: 10, shapes: [["e", 16, 8, 8, 7], ["-p", 0, 9.8, 32, 9.8, 32, 32, 0, 32]], over: [["e", 16, 10.4, 11.6, 1.9]] },
  souwester: { cut: 10, shapes: [["e", 16, 9.4, 9.2, 8.4], ["-p", 0, 9.6, 32, 9.6, 32, 32, 0, 32]], over: [["p", 6.6, 8.8, 25.4, 8.8, 29, 14.4, 26, 14.8, 22, 11.8, 10, 11.8, 6, 14.8, 3, 14.4]] },
  goggles: { cut: 0, shapes: [["p", 7.2, 7.8, 24.8, 7.8, 25, 10.2, 7, 10.2]], over: [...both(["e", 11.7, 8.8, 4.2, 3.2])] },
};
// The glass helmet: everything of the head is inside it.
const DOME = { x: 16, y: 14.4, rx: 11.6, ry: 11.4 };
const inDome = (x, y, grow = 0) => ((x + 0.5 - DOME.x) / (DOME.rx + grow)) ** 2 + ((y + 0.5 - DOME.y) / (DOME.ry + grow)) ** 2 <= 1;
function portraitGlass(pic, look) {
  for (let y = 0; y < 25; y += 1)
    for (let x = 0; x < PW; x += 1) {
      const at = y * PW + x;
      if (!inDome(x, y, 1)) pic[at] = null;
      else if (!inDome(x, y)) pic[at] = OUTLINE;
      else if (!inDome(x, y, -1.2)) pic[at] = x > 20 ? "#86b4cc" : y > 18 ? "#a9cfdf" : "#d3effa";
      else pic[at] = pic[at] ? mix(pic[at], "#a8dcf4", 0.12) : mix("#2b3a52", "#a8dcf4", x + y < 22 ? 0.3 : 0.12);
    }
  for (const [x, y] of [[9, 7], [8, 8], [8, 9], [7, 10], [7, 11], [10, 6], [24, 19], [23, 20]]) pic[y * PW + x] = mix(pic[y * PW + x] ?? "#a8dcf4", "#ffffff", 0.72);
  const metal = look.collar;
  lay(pic, paintArea(area([["p", 7.6, 24, 24.4, 24, 25.4, 27, 6.6, 27]]), (x, y, edge) => metal[edge.up ? 5 : edge.down || x > 21 ? 2 : x < 11 ? 4 : 3]), 0.62);
}

function portraitHat(pic, look) {
  const { style } = look.c.hat;
  const art = PORTRAIT_HATS[style];
  if (!art) return;
  const tones = look.hat;
  const lit = (x, y, edge) => (edge.right || x > 22 ? 2 : edge.down ? 2 : x < 12 && y < 7 ? 4 : edge.left || edge.up ? 4 : 3);
  const paints = {
    beanie: (x, y, edge) => tones[(x + 32) % 3 === 2 ? 2 : lit(x, y, edge)],
    fedora: (x, y, edge) => (y >= 7 ? mix(tones[1], OUTLINE, 0.35) : tones[x === 16 && y < 6 ? 2 : lit(x, y, edge)]),
    sunhat: (x, y, edge) => (y >= 7 ? (x > 20 ? "#96281c" : "#c0392f") : tones[(x + y) % 4 === 0 ? 2 : lit(x, y, edge)]),
    hardhat: (x, y, edge) => tones[x === 15 || x === 16 ? 5 : x === 12 || x === 19 ? 2 : lit(x, y, edge)],
    crown: (x, y, edge) => tones[edge.up ? 5 : lit(x, y, edge)],
    flatcap: (x, y, edge) => tones[x % 4 === 0 || y % 4 === 1 ? 2 : lit(x, y, edge)],
    bowler: (x, y, edge) => (y >= 7 ? mix(tones[1], OUTLINE, 0.45) : tones[(x === 11 || x === 12) && y > 2 && y < 6 ? 5 : lit(x, y, edge)]),
    souwester: (x, y, edge) => tones[(x === 10 || x === 11) && y > 2 && y < 8 ? 5 : x === 16 ? 2 : lit(x, y, edge)],
    goggles: (x, y, edge) => tones[edge.up ? 3 : 2],
    cap: (x, y, edge) => tones[(x === 11 || x === 20) && y > 3 ? 2 : x >= 14 && x <= 17 && y >= 5 && y <= 8 ? 5 : lit(x, y, edge)],
    helmet: (x, y, edge) => tones[(x === 10 || x === 11) && y > 2 && y < 6 ? 5 : lit(x, y, edge)],
    turban: (x, y, edge) => {
      const fold = (Math.floor(y - Math.abs(x - 15.5) * 0.45 + 40) % 4 + 4) % 4;
      const n = lit(x, y, edge);
      return tones[fold === 0 ? Math.max(1, n - 1) : fold === 1 && x < 20 ? 4 : n];
    },
    headscarf: (x, y, edge) => {
      if (y > 23) return tones[(x * 0.6 + y) % 5 < 1.2 ? 2 : lit(x, 10, edge)];
      const d = Math.hypot((x - 15.5) / 6.9, (y - 16) / 7.8);
      return tones[d < 1.2 ? (x < 16 ? 3 : 2) : d < 1.34 && x < 18 ? 5 : lit(x, y, edge)];
    },
  };
  const paint = paints[style] ?? ((x, y, edge) => tones[lit(x, y, edge)]);
  lay(pic, paintArea(area(art.shapes), paint), 0.62);
  if (!art.over.length) return;
  const overs = {
    cap: (x, y, edge) => tones[edge.up ? 5 : edge.down ? 1 : x > 22 ? 2 : 3],
    beanie: (x) => tones[x % 2 ? (x > 20 ? 2 : 3) : x > 22 ? 1 : x < 12 ? 4 : 2],
    fedora: (x, y, edge) => tones[edge.up ? 4 : edge.down || x > 22 ? 2 : 3],
    sunhat: (x, y, edge) => tones[edge.up ? 5 : edge.down ? 2 : (x * 2 + y) % 5 === 0 ? 2 : x > 22 ? 2 : 3],
    hardhat: (x, y, edge) => tones[edge.up ? 5 : edge.down || x > 23 ? 2 : 3],
    helmet: (x, y, edge) => (edge.up ? "#e4f6fa" : x - y > 0 && x - y < 4 ? "#ffffff" : x > 20 ? "#5fa3bd" : "#8fd0e6"),
    furhat: (x, y, edge) => ["#c9b797", "#efe2cc", "#fffaf0", "#dfcdb0"][(x * 3 + y * 5 + (x * y) % 3) % 4 && !edge.down && x < 25 ? 1 + ((x * 7 + y * 3) % 3) : 0],
    flatcap: (x, y, edge) => tones[edge.up ? 4 : 1],
    bowler: (x, y, edge) => tones[edge.up ? 5 : edge.down || x > 22 ? 2 : 3],
    souwester: (x, y, edge) => tones[edge.up ? 1 : edge.down ? 2 : x < 10 ? 4 : x > 23 ? 2 : 3],
    goggles: (x, y, edge) => (edge.up || edge.left ? tones[5] : edge.down || edge.right ? tones[1] : (x < 16 ? x - 10 : x - 18) + (y - 8) <= 0 ? "#fff0c0" : y > 9 ? "#d9761e" : "#ffb03a"),
    crown: (x, y, edge) => ((x === 11 || x === 20) && y === 8 ? "#3d7bd9" : (x === 15 || x === 16) && y >= 7 && y <= 8 ? "#e2443f" : tones[edge.up ? 5 : edge.down ? 1 : x > 20 ? 2 : 3]),
  };
  lay(pic, paintArea(area(art.over), overs[style]), 0.62);
}

function portraitBody(pic, look) {
  const { c, top, accent, skin } = look;
  const wide = { slim: 9.6, regular: 11.6, broad: 13.8 }[c.build];
  const neck = { slim: 3.2, regular: 3.8, broad: 4.8 }[c.build];
  // neck first: the clothes go around it
  lay(pic, paintArea(area([["p", 16 - neck, 20, 16 + neck, 20, 16 + neck, 28, 16 - neck, 28]]), (x, y) => skin[y < 26 ? (x < 14 ? 2 : 1) : x < 15 ? 3 : 2]));
  const style = c.top.style;
  const bare = style === "tank" || style === "dress";
  const shoulders = [["p", 16 - neck - 1, 25, 16 + neck + 1, 25, 16 + wide - 2, 27, 16 + wide, 29.4, 16 + wide + 0.4, 32, 16 - wide - 0.4, 32, 16 - wide, 29.4, 16 - wide + 2, 27]];
  const cells = area(shoulders);
  const from = Math.round(16 - wide);
  const to = Math.round(16 + wide);
  const tone = (x, y, edge) => (edge.up && x < 16 ? 4 : x > to - 5 || edge.right ? 2 : x < from + 3 ? 4 : 3);
  const arm = (x) => x < from + 4 || x > to - 5;
  const v = (x, y) => Math.abs(x - 15.5) - 0.5; // 0 in the two middle columns
  const necks = { tee: 4, striped: 4, sweater: 0, hoodie: 0, tank: 5, dress: 5, overalls: 4, vest: 3, shirt: 3, jacket: 4, suit: 3, robe: 3 };
  const open = necks[style] ?? 3;
  lay(pic, paintArea(cells, (x, y, edge) => {
    const n = tone(x, y, edge);
    const m = v(x, y);
    const inNeck = m <= open - (y - 25) * (open > 3 ? 1.4 : 1) && open > 0;
    const seam = (arm(x) && (x === from + 4 || x === to - 5)) ? 1 : 0;
    if (style === "shirt") {
      if (m <= 2 - (y - 25) * 0.9) return skin[x < 16 ? 2 : 1];
      if (m <= 5 - (y - 25) * 1.1 && y < 29) return top[5];
      if (m <= 6 - (y - 25) * 1.1 && y < 29) return top[1];
      if (m === 0) return x === 15 ? top[1] : y % 3 === 0 ? top[1] : top[4];
      return top[n];
    }
    if (style === "suit") {
      if (m <= 1.2 && y >= 26) return accent[x === 15 ? 3 : 2];
      if (m <= 4.6 - (y - 25) * 0.8) return y <= 26 && m > 2 ? "#ffffff" : "#ebe6dc";
      if (m <= 6.6 - (y - 25) * 0.8) return top[4];
      if (m <= 7.6 - (y - 25) * 0.8) return top[1];
      return top[n];
    }
    if (style === "jacket") {
      if (inNeck && m <= 3 - (y - 25)) return skin[x < 16 ? 2 : 1];
      if (m <= 3) return accent[x < 16 ? 3 : 2];
      if (m <= 5) return top[x < 16 ? 5 : 4];
      if (m <= 6) return top[1];
      return top[n];
    }
    if (style === "hoodie") {
      if (y <= 26 && m <= 8) return m <= 3 ? top[1] : top[y === 25 ? 4 : 3];
      if (y === 27 && m <= 9) return top[1];
      if (m === 2 && y >= 28 && y <= 30) return accent[y === 30 ? 2 : 4];
      return top[n];
    }
    if (style === "sweater") {
      if (y <= 26 && m <= 5) return top[x % 2 ? 2 : 4];
      if (y === 27 && m <= 5) return top[1];
      if (y === 29) return accent[x % 2 ? 3 : 4];
      if (y === 30 && x % 2) return accent[2];
      return top[seam ? 2 : n];
    }
    if (bare) {
      const strap = m >= open && m <= open + 2;
      if (y < 29 && !strap && (m < open || m > open + 2)) return skin[m > open ? n : x < 16 ? 3 : 2];
      if (y === 29 && m > open + 2 && arm(x)) return skin[n];
      if (arm(x)) return skin[n];
      if (style === "dress" && y === 31) return accent[x < 16 ? 3 : 2];
      return top[y === 29 ? 4 : n];
    }
    if (style === "parka") {
      if (y <= 27 && m <= 9 - (y === 25 ? 2 : 0)) return accent[(x * 3 + y * 5) % 4 === 0 ? 2 : (x + y) % 3 ? 4 : 5];
      if (y === 28 && m <= 10) return top[1];
      if (m === 0) return top[x === 15 ? 1 : 4];
      return top[(y === 30 && !edge.up) || seam ? Math.max(1, n - 1) : n];
    }
    if (style === "raincoat") {
      if (y <= 26 && m <= 7) return top[m <= 3 ? 1 : 5];
      if (y === 27 && m <= 8) return top[1];
      if (m <= 1 && y % 3 === 2) return accent[x < 16 ? 4 : 2];
      if (m === 0) return top[x === 15 ? 1 : 3];
      return top[x === from + 5 || x === from + 6 ? 5 : seam ? 2 : n];
    }
    if (style === "glowjacket") {
      if (y <= 27 && m <= 6) return top[m <= 3 ? 1 : y === 25 ? 5 : 3];
      if (y === 27 && m === 7) return top[1];
      if (m === 0 && x === 15) return accent[5];
      if (y === 30) return accent[m > 2 ? 5 : 3];
      return top[seam ? 1 : n];
    }
    if (style === "spacesuit") {
      if (y >= 29 && m <= 5) return y === 29 ? top[1] : m === 5 ? top[1] : y === 30 && x === 12 ? "#7df0c0" : y === 30 && x === 14 ? "#ffd35a" : y === 30 && x === 16 ? "#ff6a5a" : "#39405a";
      if (arm(x) && y >= 28 && y <= 29) return accent[n];
      return top[seam ? 1 : n];
    }
    if (style === "robe") {
      if (m <= 2 - (y - 25) * 0.6) return skin[x < 16 ? 2 : 1];
      if (m <= 4 - (y - 25) * 0.6) return accent[x < 16 ? 4 : 2];
      if (m === 0 && y > 28) return accent[y % 2 ? 3 : 2];
      return top[(x + 40) % 5 === 0 && y > 27 ? 2 : n];
    }
    if (inNeck) return skin[x < 16 ? (y > 26 ? 3 : 2) : 2];
    if (style === "overalls") {
      if (m >= 5 && m <= 6) return y === 30 ? "#f7cf4a" : top[x < 16 ? 4 : 2];
      if (y >= 30 && m < 5) return top[y === 30 ? 4 : 3];
      return accent[n];
    }
    if (style === "vest") {
      if (m <= 1) return accent[x < 16 ? 3 : 2];
      if (arm(x)) return accent[n];
      if (y === 30 || m === 5) return "#fff6c8";
      return top[n];
    }
    if (style === "striped") return (y % 4 < 2 ? accent : top)[n];
    const collar = m <= open + 1 - (y - 25) * 1.4 + 0.6;
    return top[collar ? 2 : seam && y > 28 ? 2 : n];
  }));
  if (look.has("tie") && style !== "suit") lay(pic, paintArea(area([["p", 14, 26, 18, 26, 17.4, 28, 18, 32, 14, 32, 14.6, 28]]), (x) => accent[x < 16 ? 3 : 2]), 0.5);
  if (look.has("apron")) lay(pic, paintArea(area([["p", 9.6, 25, 11, 25, 12, 29, 20, 29, 21, 25, 22.4, 25, 22, 32, 10, 32]]), (x, y) => (x > 18 ? "#b8986c" : y === 29 ? "#f0d8ae" : "#d9b98a")), 0.5);
  if (look.has("backpack")) lay(pic, paintArea(area([...both(["p", 8.4, 25.6, 10.6, 25, 11, 32, 8.4, 32])]), (x, y, edge) => (edge.left ? "#b07a4a" : "#8a5a34")), 0.5);
}

function portraitFace(pic, look) {
  const { c, skin } = look;
  const jaw = { slim: -0.6, regular: 0, broad: 0.8 }[c.build];
  const covered = c.hat.style === "headscarf";
  // ears
  if (!covered && c.hat.style !== "helmet") lay(pic, paintArea(area([...both(["e", 8.6, 16.6, 1.6, 2.4])]), (x, y) => skin[x < 16 ? (x === 8 && y > 15 ? 2 : 3) : 2]));
  const face = area([["e", 16, 12.6, 7.4 + jaw * 0.5, 7], ["p", 8.7 - jaw * 0.4, 12, 23.3 + jaw * 0.4, 12, 23 + jaw * 0.5, 18, 21.6 + jaw, 21.4, 18.8 + jaw * 0.6, 23.8, 13.2 - jaw * 0.6, 23.8, 10.4 - jaw, 21.4, 9 - jaw * 0.5, 18]]);
  lay(pic, paintArea(face, (x, y, edge) => {
    if (edge.right || x + (y > 18 ? (y - 18) * 0.8 : 0) > 21.4) return skin[2];
    if (edge.down || y >= 23) return skin[2];
    if (y >= 8 && y <= 10 && x >= 11 && x <= 14) return skin[4];
    if (y >= 17 && y <= 18 && x >= 10 && x <= 11) return skin[4];
    return skin[3];
  }));
  const at = newPart(PW, PW);
  const dark = mix(c.eyes, OUTLINE, 0.8);
  const white = mix(skin[4], "#ffffff", 0.8);
  const browColor = c.hair.style === "bald" ? mix(skin[1], look.beard[1], 0.55) : mix(look.hair[2], look.hair[1], 0.5);
  const brow = luminance(browColor) > luminance(skin[2]) - 14 ? mix(browColor, skin[1], 0.55) : browColor;
  const blush = (tone) => mix(skin[tone], "#e2564a", 0.22);
  for (const [x, step] of [[11, 1], [20, -1]]) {
    const px = (i) => x + i * step; // 0 on the outside of the face
    const right = step < 0;
    put(at, px(0), 14, mix(dark, skin[2], 0.35));
    put(at, px(1), 14, dark);
    put(at, px(2), 14, dark);
    // looking a little to the viewer's right: the same side of both eyes is white
    put(at, right ? px(2) : px(0), 15, white);
    put(at, px(1), 15, dark);
    put(at, right ? px(0) : px(2), 15, right ? mix(white, skin[2], 0.25) : c.eyes);
    if (right) put(at, px(1), 15, dark), put(at, px(0), 15, mix(white, skin[2], 0.3));
    else put(at, px(2), 15, mix(white, skin[3], 0.2));
    put(at, px(0), 16, mix(white, skin[2], 0.35));
    put(at, px(1), 16, mix(c.eyes, "#ffffff", 0.18));
    put(at, px(2), 16, mix(white, skin[2], 0.35));
    put(at, px(1), 17, mix(skin[2], skin[1], 0.4));
    for (const i of [0, 1, 2]) put(at, px(i), i === 0 ? 13 : 12, brow);
    put(at, px(3), 12, mix(brow, skin[3], 0.5));
    put(at, px(-1), 19, blush(right ? 2 : 3));
    put(at, px(0), 19, blush(3));
    put(at, px(0), 18, blush(right ? 3 : 4));
  }
  // nose and mouth
  put(at, 15, 17, skin[4]);
  put(at, 15, 18, skin[5]);
  put(at, 16, 17, skin[2]);
  put(at, 16, 18, skin[2]);
  put(at, 15, 19, skin[1]);
  put(at, 16, 19, skin[1]);
  put(at, 17, 18, skin[2]);
  const lip = mix(skin[1], "#8a2434", 0.45);
  for (const x of [14, 15, 16, 17]) put(at, x, 21, lip);
  put(at, 18, 20, mix(skin[2], lip, 0.5));
  put(at, 13, 20, mix(skin[2], lip, 0.35));
  put(at, 15, 22, mix(skin[3], "#d9605a", 0.4));
  put(at, 16, 22, mix(skin[2], "#d9605a", 0.35));
  lay(pic, at, 0);
}

const PORTRAIT_BEARDS = {
  moustache: [["p", 12, 21, 13, 19.6, 16, 19.4, 19, 19.6, 20, 21, 19.4, 22, 18, 20.9, 14, 20.9, 12.6, 22]],
  goatee: [["p", 12.6, 24, 12.4, 20.4, 14, 19.4, 18, 19.4, 19.6, 20.4, 19.4, 24, 17.6, 25.4, 14.4, 25.4], ["-p", 13.8, 21, 18.2, 21, 18.2, 22.8, 13.8, 22.8]],
  stubble: [["p", 9, 17, 10, 19, 13, 19.4, 19, 19.4, 22, 19, 23, 17, 23, 21, 19.4, 24, 12.6, 24, 9, 21], ["-p", 13.8, 21, 18.2, 21, 18.2, 22, 13.8, 22]],
  short: [["p", 8.6, 14.6, 9.8, 14.6, 10.6, 19, 13, 19.4, 19, 19.4, 21.4, 19, 22.2, 14.6, 23.4, 14.6, 23.2, 19.6, 21.6, 22.8, 18.6, 24.6, 13.4, 24.6, 10.4, 22.8, 8.8, 19.6], ["-p", 13.8, 21, 18.2, 21, 18.2, 22.6, 13.8, 22.6]],
  full: [["p", 8, 14.4, 9.8, 14.4, 10.8, 18.4, 13, 19.2, 16, 19, 19, 19.2, 21.2, 18.4, 22.2, 14.4, 24, 14.4, 24.2, 20, 22.6, 24.4, 19, 27.4, 13, 27.4, 9.4, 24.4, 7.8, 20], ["-p", 13.8, 21, 18.2, 21, 18.2, 22.4, 13.8, 22.4]],
  long: [["p", 8, 14.4, 9.8, 14.4, 10.8, 18.4, 13, 19.2, 16, 19, 19, 19.2, 21.2, 18.4, 22.2, 14.4, 24, 14.4, 24.4, 21, 23, 27, 20, 32, 12, 32, 9, 27, 7.6, 21], ["-p", 13.8, 21, 18.2, 21, 18.2, 22.4, 13.8, 22.4]],
};
function portraitBeard(pic, look) {
  const { style } = look.c.beard;
  const shapes = PORTRAIT_BEARDS[style];
  if (!shapes) return;
  if (style === "stubble") {
    lay(pic, paintArea(area(shapes), (x, y, edge) => ((x + y) % 2 || edge.up ? look.stubble[x > 20 ? 2 : 3] : mix(look.stubble[3], look.beard[2], 0.3))), 0);
    return;
  }
  const tones = look.beard;
  const thick = style === "full" || style === "long";
  lay(pic, paintArea(area(shapes), (x, y, edge) => {
    const strand = (x + Math.floor(y / 2) * (x < 16 ? 1 : -1) + 40) % 4;
    if (y === 19 || y === 20) return tones[x < 16 ? 4 : 3];
    if (edge.right || x > 20) return tones[strand === 0 ? 1 : 2];
    if (edge.down) return tones[2];
    if (thick && strand === 0) return tones[2];
    return tones[edge.left || (thick && strand === 2 && x < 15 && y > 21) ? 4 : 3];
  }), thick ? 0.55 : 0.18, thick ? 22 : 0);
}

function portraitGlasses(pic, look) {
  const { style } = look.c.glasses;
  if (style === "none") return;
  const frame = luminance(look.glass) < 40 ? mix(look.glass, "#4a4860", 0.25) : look.glass;
  const part = newPart(PW, PW);
  if (style === "visor") {
    const glow = ramp(look.glass);
    const strip = area([["p", 7.6, 13, 24.4, 13, 24, 17.6, 18, 17.6, 16, 16.4, 14, 17.6, 8, 17.6]]);
    lay(pic, paintArea(strip, (x, y, edge) => (y === 14 && x > 9 && x < 14 ? "#ffffff" : edge.up ? glow[5] : edge.down ? glow[2] : x > 19 ? glow[3] : glow[4])), 0.5);
    return;
  }
  const dark = style === "sun" || style === "aviator";
  for (const left of [9, 18]) {
    // each lens is a 5×5 box from row 13, the frame on its rim
    for (let y = 0; y < 5; y += 1)
      for (let x = 0; x < 5; x += 1) {
        const corner = (x === 0 || x === 4) && (y === 0 || y === 4);
        const rim = x === 0 || x === 4 || y === 0 || y === 4;
        if (corner && (style === "round" || (dark && y === 4))) continue;
        const color = dark ? (y === 0 && style === "sun" ? frame : style === "aviator" ? ["#d9ae52", "#5a3040", "#7a4448", "#a8603f", "#b8743f"][y] : "#23212f") : rim ? frame : null;
        if (color) put(part, left + x, 13 + y, color);
      }
    if (dark) put(part, left + 1, 14, style === "sun" ? "#8fa3c4" : "#e8b07a"), put(part, left + 2, 14, style === "sun" ? "#54627e" : null);
    else put(part, left + (left === 9 ? 3 : 3), 14, "#f4fcff");
    if (style === "square") for (let x = 0; x < 5; x += 1) put(part, left + x, 13, frame);
  }
  const bridge = style === "aviator" ? "#e0b85a" : frame;
  for (let x = 14; x < 18; x += 1) put(part, x, 14, bridge);
  put(part, 8, 14, bridge);
  put(part, 23, 14, bridge);
  lay(pic, part, 0);
}

// The owner's face in the dialogue box: 32×32, or the same portrait cut closer for 24.
export function paintCharacterPortrait(s, character, x = 0, y = 0, size = 32) {
  const look = lookOf(character);
  const { c } = look;
  const pic = new Array(PW * PW).fill(null);
  const art = PORTRAIT_HAIR[c.hair.style];
  const hat = PORTRAIT_HATS[c.hat.style];
  const covered = COVERS_HAIR.has(c.hat.style);
  const cut = hat?.cut ?? 0;
  const under = (cells) => new Set([...cells].filter((at) => Math.floor(at / PW) >= cut && (!look.helmet || inDome(at % PW, Math.floor(at / PW)))));
  if (art.back && !covered) lay(pic, paintArea(under(area(art.back)), art.way === "curl" ? (px, py, edge) => look.hair[Math.max(1, hairTone("curl", art)(px, py, edge) - 1)] : (px, py) => look.hair[(px + 40) % 4 === 0 || py > 20 ? 1 : 2]));
  portraitBody(pic, look);
  if (look.has("scarf") && c.hat.style !== "headscarf") lay(pic, paintArea(area([["p", 9, 24, 23, 24, 24, 28, 20, 29.4, 8, 28.6], ["p", 18, 27, 23, 27, 23.4, 32, 18, 32]]), (px, py, edge) => look.accent[edge.up || (px + py) % 5 === 0 ? 4 : px > 19 || edge.down ? 2 : 3]), 0.62);
  portraitFace(pic, look);
  portraitBeard(pic, look);
  if (look.has("earrings") && !covered) {
    const gold = newPart(PW, PW);
    for (const ex of [8, 23]) put(gold, ex, 19, "#f7cf4a"), put(gold, ex, 20, "#c9922a");
    lay(pic, gold, 0);
  }
  if (!covered) {
    if (art.sides) lay(pic, paintArea(under(area(art.sides)), (px, py) => look.scalp[px > 20 ? 2 : (px + py) % 2 ? 3 : 2]), 0.2);
    if (art.front) {
      const tones = art.scalp ? look.scalp : look.hair;
      const tone = art.scalp ? (px, py, edge) => (px > 20 ? 2 : (px + py) % 2 && !edge.up ? 2 : py < 9 && px < 15 ? 4 : 3) : hairTone(art.way, art);
      const part = paintArea(under(area(art.front)), (px, py, edge) => tones[tone(px, py, edge)]);
      if (art.braid) for (const at of [...part.keys()]) if (Math.floor(at / PW) === 28) part.set(at, look.accent[at % PW > 16 ? 2 : 3]);
      lay(pic, part, art.scalp ? 0.2 : 0.42);
    }
    if (art.tie && !hat) lay(pic, paintArea(area([["e", art.tie[0], art.tie[1], 2, 1.2]]), () => look.accent[3]), 0.6);
  }
  if (c.hair.style === "bald" && !hat) lay(pic, paintArea(area([["e", 13, 8.4, 1.8, 1.2]]), () => look.skin[5]), 0);
  portraitGlasses(pic, look);
  portraitHat(pic, look);
  if (look.helmet) portraitGlass(pic, look);
  if (look.has("headphones") && c.hat.style !== "helmet" && !look.helmet) {
    const band = area([["e", 16, 12, 11, 11.4], ["-e", 16, 12.6, 9.4, 10.2], ["-p", 0, 13, 32, 13, 32, 32, 0, 32]]);
    lay(pic, paintArea(band, (px, py) => (px < 12 && py < 6 ? "#7a7a90" : "#3f3f50")), 0.6);
    lay(pic, paintArea(area([...both(["e", 6.6, 16, 2.8, 3.8])]), (px, py, edge) => look.accent[edge.left ? 4 : px > 16 || edge.down ? 2 : 3]), 0.62);
  }
  const small = size < 32;
  blit(s, pic, PW, x, y, { crop: small ? { x: 4, y: 3, w: 24, h: 24 } : null });
}

// ---------------------------------------------------------------- where things go

// The point of the "ride" picture that sits on a seat, inside the 16×24 box.
export const RIDE_SEAT = { x: 8, y: 19 };

// Where a carried piece rests on the raised hands, for a person whose feet are at (x, y): its bottom centre.
export function carryPoint(x, y, pose = "carry", step = 0) {
  return { x, y: y - H + 1 + poseState(pose, step).bob };
}

// The step of a standing pose at time t: a slow breath, a blink now and then.
export function idleStep(t) {
  const cycle = ((t % 7.4) + 7.4) % 7.4;
  if ((cycle > 3.1 && cycle < 3.24) || (cycle > 6.6 && cycle < 6.72)) return 3;
  return Math.floor(cycle / 0.9) % 2 ? 1 : 0;
}

// Walking, as the feet do it. px for each of the four pictures of a stride; two of them are a foot coming down: on the
// ground as the body drops (the second and the fourth), on the scaffold as the next rung is reached (the first and third).
export const PACE = { walk: 10, run: 14, carry: 9, climb: 7 };
export const newGait = () => ({ at: 0.6, step: 0, foot: null });
// foot: the one that came down just now (0 or 1), or null.
export function walkOn(gait, px, how = "walk") {
  const at = gait.at + px / (PACE[how] ?? PACE.walk);
  const lands = how === "climb" ? 0 : 1;
  let foot = null;
  for (let i = Math.floor(gait.at) + 1; i <= Math.floor(at); i += 1) if (i % 2 === lands) foot = (i % 4) >> 1;
  return { at: at % 4, step: Math.floor(at) % 4, foot };
}
// Standing still: a foot in the air comes down, and the next walk starts with the other one.
export function standStill(gait) {
  const step = Math.floor(gait.at) % 4;
  return { at: (step & 2) + 0.6, step: 0, foot: step % 2 ? (step >> 1) ^ 1 : null };
}

// Loxper world: what the townspeople wear and carry. The place decides first (a coat in the snow, a spacesuit in orbit),
// then the work (an apron, a hard hat, a fishing rod). Faces, skin and names are never tied to a place: everyone can live
// anywhere. Pure: no DOM, the same person is always dressed the same.

import { CHARACTER_COLORS, normalizeCharacter, randomCharacter } from "./player-art.js";
import { OUTLINE, createRandom, hashString, mix } from "./world-art.js";

// ---------------------------------------------------------------- the wardrobe of each place

// top, hat, bottom, glasses: { style: how often }. cloth: colours of the top; accent: of what goes with it.
// outdoors: nobody goes out without it, whatever their work is. extras: { name: chance }.
const WARDROBE = {
  meadow: {
    top: { shirt: 4, overalls: 4, dress: 3, tee: 2, striped: 1.5, sweater: 1.5, jacket: 1 },
    hat: { none: 6, sunhat: 4, flatcap: 2, headscarf: 0.7, turban: 0.4 },
    bottom: { trousers: 5, shorts: 2, skirt: 2, longskirt: 1.5 },
    glasses: { none: 9, round: 1, square: 1 },
    cloth: ["#4f8f4a", "#e9c25a", "#d9604a", "#6fa8d6", "#f2ede2", "#b56ab0", "#3f6f9a", "#e08a4a"],
    accent: ["#f2ede2", "#f6e3a0", "#c0392f", "#9fd08a", "#ffffff"],
    legs: ["#5b6f9a", "#7a5a3c", "#4a5a3a", "#8d8468", "#3b4468"],
    shoes: ["#6b4226", "#4a6b3a", "#8a5a34"],
    hats: { sunhat: ["#e6c878", "#d9b860"], flatcap: ["#7d7360", "#5f6b52"], headscarf: ["#d9604a", "#4f8f4a", "#e9c25a"], turban: ["#e08a4a", "#3f6f9a"] },
    extras: { scarf: 0.05, earrings: 0.1 },
  },
  sand: {
    top: { robe: 7, shirt: 2, dress: 1.5, tee: 0.6 },
    hat: { none: 2.5, turban: 3.5, headscarf: 3.5, sunhat: 1.5 },
    bottom: { trousers: 4, longskirt: 2, shorts: 0.6 },
    glasses: { none: 8, sun: 1.6, round: 0.7 },
    cloth: ["#f4ead2", "#e3d3ad", "#ffffff", "#2f6f9a", "#c4622d", "#1f7f78", "#7a3b5a", "#d9a441"],
    accent: ["#c0392f", "#e0a93a", "#1f7f78", "#5a3a7a", "#2f4f8a"],
    legs: ["#c9b48a", "#8a6a48", "#e6dabd", "#4a5a78"],
    shoes: ["#a8713f", "#8a5a34", "#5e3a20"],
    hats: { turban: ["#f4ead2", "#c4622d", "#2f6f9a", "#d9a441", "#8a2f3f"], headscarf: ["#f4ead2", "#1f7f78", "#c4622d", "#7a3b5a", "#e3b95a"], sunhat: ["#e6c878"] },
    extras: { earrings: 0.22 },
  },
  snow: {
    top: { parka: 1 },
    outdoors: true,
    hat: { furhat: 4, beanie: 5, headscarf: 0.8, turban: 0.4 },
    bottom: { trousers: 1 },
    glasses: { none: 9, round: 1, square: 0.8 },
    cloth: ["#c0392f", "#2f5fa8", "#1f7f78", "#d9952f", "#6b3f7f", "#e8e4da", "#3f6b45", "#b0476a", "#46506b"],
    accent: ["#f4ecdc", "#e6d3b0", "#ffffff", "#d9c2a0"],
    legs: ["#3b4468", "#2f3344", "#5a4a42", "#46506b"],
    shoes: ["#4a3426", "#2b2a36", "#7a4a2c"],
    hats: { furhat: ["#7a4a2c", "#4a3a38", "#8a2f2a", "#3f4f6b"], beanie: ["#e2443f", "#f2b92e", "#3f8fbf", "#f2ede2", "#5f9a5a", "#b0476a"], headscarf: ["#8a2f3f", "#2f5fa8"], turban: ["#2f5fa8", "#d9952f"] },
    extras: { scarf: 0.34 },
  },
  neon: {
    top: { glowjacket: 6, hoodie: 2.5, jacket: 1.5, tee: 1, tank: 0.6 },
    hat: { none: 8, cap: 2, beanie: 1.4, headscarf: 0.7, turban: 0.4 },
    bottom: { trousers: 6, shorts: 1.2, skirt: 1.6 },
    glasses: { none: 5, visor: 3.2, sun: 1.2, round: 0.8 },
    cloth: ["#2b2a40", "#1f2236", "#3a2350", "#24404f", "#40283a", "#565a78"],
    accent: ["#ff4fd8", "#3ff0ff", "#b6ff4a", "#ffb02e", "#a77bff", "#ff5a6a"],
    legs: ["#23222f", "#2f3050", "#3a2a48", "#1f3040"],
    shoes: ["#f2ede2", "#ff4fd8", "#3ff0ff", "#2b2a36"],
    hats: { cap: ["#ff4fd8", "#2b2a40", "#3ff0ff"], beanie: ["#b6ff4a", "#a77bff", "#ff5a6a"], headscarf: ["#a77bff", "#24404f"], turban: ["#ff4fd8", "#2f3050"] },
    hair: { chance: 0.55, colors: ["#ff5fb8", "#39d6e8", "#9d6bff", "#8ae04a", "#f2f0ff", "#ff7a3a"] },
    extras: { headphones: 0.24, earrings: 0.2, backpack: 0.1 },
  },
  rust: {
    top: { overalls: 4, vest: 2.4, shirt: 2.4, jacket: 2, suit: 1, tank: 0.8 },
    hat: { goggles: 4, flatcap: 3.4, bowler: 1.6, hardhat: 1.6, none: 1.4, headscarf: 0.6, turban: 0.4 },
    bottom: { trousers: 6, longskirt: 1 },
    glasses: { none: 8, round: 1.4, square: 0.6 },
    cloth: ["#8a4a2c", "#6b5a44", "#4f4a4a", "#a8713f", "#5a5f45", "#7a3a32", "#3f4a5a", "#b58a4a"],
    accent: ["#e0a24a", "#d9c4a0", "#b5542f", "#8f9a9a", "#f0e2c0"],
    legs: ["#4a3a30", "#3a3838", "#5a5040", "#6b4a34"],
    shoes: ["#3a2a22", "#2b2a2e", "#5e3a20"],
    hats: { goggles: ["#6b4a30", "#8a5a2c", "#3f3a3a"], flatcap: ["#7d6a50", "#5a5040", "#6b4238"], bowler: ["#33303c", "#4a3226"], hardhat: ["#e0a24a", "#c9582f"], headscarf: ["#b5542f", "#5a5f45"], turban: ["#8a4a2c", "#4f4a4a"] },
    extras: { apron: 0.22, scarf: 0.12 },
  },
  harbor: {
    top: { raincoat: 4, striped: 4, sweater: 3, overalls: 1.2, jacket: 1 },
    hat: { none: 3, beanie: 3, souwester: 1.4, cap: 1.6, headscarf: 0.7, turban: 0.4 },
    bottom: { trousers: 7, longskirt: 0.8, shorts: 0.7 },
    glasses: { none: 9, round: 1, square: 1 },
    cloth: ["#f2b92e", "#2c3e73", "#1f7f8f", "#c0392f", "#f2ede2", "#3f6b5a", "#e8932f"],
    accent: ["#f2ede2", "#2c3e73", "#c0392f", "#ffffff", "#f2c53d"],
    legs: ["#2c3e60", "#3b4468", "#5b6478", "#6b5a44"],
    shoes: ["#f2c53d", "#2f5f4a", "#2b2a36", "#6b4226"], // rubber boots
    hats: { beanie: ["#2c3e73", "#c0392f", "#f2ede2", "#e8932f"], souwester: ["#f2b92e", "#e8932f"], cap: ["#2c3e73", "#f2ede2"], headscarf: ["#1f7f8f", "#c0392f"], turban: ["#2c3e73", "#f2b92e"] },
    extras: { scarf: 0.16 },
  },
  orbit: {
    top: { spacesuit: 1 },
    outdoors: true,
    hat: { bubble: 1 },
    bottom: { trousers: 1 },
    glasses: { none: 9, round: 1, square: 1 },
    cloth: ["#f4f6fa", "#e8ecf2", "#f6ead2", "#cfe0ee", "#f0a45a", "#dcd3ea"],
    accent: ["#e2443f", "#3d7bd9", "#ff9a1a", "#2fa89a", "#8b55c9", "#f2c53d", "#e2609a"],
    legs: ["#d5dbe6"],
    shoes: ["#8d95a8", "#5b6478", "#c9582f"],
    hats: { bubble: ["#c9d2de", "#e0b85a", "#9aa6b8"] },
    extras: {},
  },
};

// ---------------------------------------------------------------- the clothes of each trade

// Over the place's clothes: top, hat, bottom, glasses, cloth, accent, extras, and what's in the hand (HELD). In a place
// where nobody goes out without the coat or the suit, only its colours and the things in the hand change.
const TRADE = {
  teacher: { glasses: "round", holds: "books" },
  postman: { top: "shirt", hat: "cap", cloth: "#2f5fa8", accent: "#f2c53d", hatColor: "#2f5fa8", extras: ["backpack"], holds: "letter" },
  student: { extras: ["backpack"], holds: "books" },
  barber: { top: "shirt", cloth: "#f2f4f6", accent: "#c0392f" },
  musician: { holds: "accordion" },
  tailor: { top: "suit", accent: "#e0a93a", holds: "cloth" },
  doctor: { top: "jacket", cloth: "#f7f9fb", accent: "#7fc4d6", holds: "bag" },
  librarian: { glasses: "round", top: "sweater", holds: "books" },
  photographer: { holds: "camera" },
  pensioner: { hair: "#d9d6d0", glasses: "square", holds: "cane" },
  // meadow
  baker: { top: "shirt", cloth: "#f7f2e6", extras: ["apron"], holds: "bread" },
  beekeeper: { top: "overalls", cloth: "#f0e6c8", accent: "#ffffff", hat: "sunhat", holds: "honey" },
  gardener: { top: "overalls", cloth: "#4f7a4a", hat: "sunhat", holds: "flowers" },
  miller: { top: "shirt", cloth: "#efe6d2", hat: "flatcap", extras: ["apron"], holds: "sack" },
  shepherd: { top: "jacket", cloth: "#7d6a50", hat: "fedora", holds: "crook" },
  carpenter: { top: "overalls", cloth: "#3f6f9a", hat: "flatcap", holds: "toolbox" },
  florist: { extras: ["apron"], holds: "flowers" },
  // sand
  "tea seller": { top: "robe", extras: ["apron"], holds: "teapot" },
  weaver: { top: "robe", holds: "carpet" },
  "well keeper": { holds: "bucket" },
  potter: { extras: ["apron"], holds: "jar" },
  "date farmer": { hat: "sunhat", holds: "basket" },
  "camel driver": { top: "robe", hat: "turban", holds: "crook" },
  mapmaker: { glasses: "round", holds: "scroll" },
  // snow
  "ski teacher": { cloth: "#e2443f", hat: "beanie", hatColor: "#f2f4f6", glasses: "sun", holds: "skis" },
  "stove fitter": { cloth: "#46506b", holds: "toolbox" },
  "bun baker": { cloth: "#e8e4da", extras: ["apron"], holds: "bread" },
  "ice fisher": { cloth: "#3f6b45", hat: "furhat", holds: "rod" },
  "dog trainer": { cloth: "#d9952f", holds: "rope" },
  woodcutter: { cloth: "#b0342c", accent: "#d9c2a0", holds: "logs" },
  knitter: { extras: ["scarf"], holds: "basket" },
  // neon
  "noodle cook": { top: "tee", cloth: "#f2f0ff", extras: ["apron"], holds: "bowl" },
  "night DJ": { top: "glowjacket", glasses: "visor", hat: "none", extras: ["headphones"], holds: "record" },
  "sign fitter": { top: "vest", cloth: "#ffb02e", hat: "hardhat", holds: "toolbox" },
  courier: { top: "glowjacket", hat: "cap", extras: ["backpack"], holds: "parcel" },
  "arcade owner": { top: "glowjacket", accent: "#ff4fd8" },
  "taxi driver": { top: "jacket", hat: "cap", hatColor: "#f2c53d" },
  repairer: { hat: "goggles", hatColor: "#565a78", holds: "toolbox" },
  // rust
  "scrap dealer": { top: "jacket", holds: "sack" },
  welder: { top: "overalls", hat: "goggles", extras: ["apron"], holds: "toolbox" },
  "crane driver": { top: "vest", cloth: "#e8932f", hat: "hardhat", hatColor: "#f7c92e", holds: "lunch" },
  inventor: { top: "suit", hat: "bowler", glasses: "round", holds: "scroll" },
  mechanic: { top: "overalls", cloth: "#3f4a5a", hat: "goggles", holds: "wrench" },
  "pigeon keeper": { hat: "flatcap", holds: "pigeon" },
  stoker: { top: "tank", cloth: "#4f4a4a", hat: "flatcap", holds: "shovel" },
  // harbor
  fisher: { top: "raincoat", cloth: "#f2b92e", hat: "souwester", hatColor: "#f2b92e", holds: "rod" },
  "net mender": { top: "sweater", holds: "rope" },
  "lighthouse keeper": { top: "sweater", cloth: "#2c3e73", accent: "#f2ede2", hat: "cap", hatColor: "#2c3e73", holds: "lantern" },
  "ferry captain": { top: "suit", cloth: "#26345e", accent: "#e0b040", hat: "cap", hatColor: "#f7f4ea" },
  fishmonger: { top: "striped", extras: ["apron"], holds: "fish" },
  "boat builder": { top: "overalls", cloth: "#1f7f8f", holds: "toolbox" },
  "dock worker": { top: "vest", cloth: "#e8932f", hat: "beanie", holds: "parcel" },
  // orbit: the stripes say what someone does
  "oxygen gardener": { accent: "#4aa84e", holds: "plant" },
  geologist: { accent: "#b5662f", holds: "rock" },
  "radio operator": { accent: "#3d7bd9", holds: "radio" },
  "rover mechanic": { accent: "#f2b92e", holds: "wrench" },
  "star mapper": { accent: "#8b55c9", holds: "scroll" },
  cook: { accent: "#e2443f", holds: "bowl" },
  "suit tailor": { accent: "#e2609a", holds: "cloth" },
};

const NATURAL = CHARACTER_COLORS.hair.slice(0, 9); // the dyed ones belong to the neon city
const weighted = (random, list) => {
  const all = Object.entries(list);
  let at = random() * all.reduce((sum, [, n]) => sum + n, 0);
  return (all.find(([, n]) => (at -= n) < 0) ?? all[0])[0];
};

// Someone of this place and this work: { character (as in player-art.js), holds: a name in HELD | null }.
export function dress(biome, job, seed) {
  const place = WARDROBE[biome] ?? WARDROBE.meadow;
  const trade = TRADE[job] ?? {};
  const random = createRandom(hashString(`${biome}:${job}:${seed}:wear`));
  const pick = (list) => list[Math.floor(random() * list.length)];
  const born = randomCharacter(seed); // the face, the hair, the build
  const top = place.outdoors ? weighted(random, place.top) : trade.top ?? weighted(random, place.top);
  const cloth = trade.cloth ?? pick(place.cloth);
  let hat = trade.hat && (!place.outdoors || place.hat[trade.hat]) ? trade.hat : weighted(random, place.hat);
  if (hat === "souwester" && top !== "raincoat") hat = "beanie";
  if (hat === "bowler" && !["suit", "shirt", "jacket"].includes(top)) hat = "flatcap";
  const extras = new Set([...(trade.extras ?? []), ...Object.entries(place.extras).filter(([, chance]) => random() < chance).map(([name]) => name)]);
  if (biome === "orbit") extras.clear();
  if (top === "robe" || top === "raincoat" || top === "glowjacket") extras.delete("scarf");
  const dyed = place.hair && random() < place.hair.chance ? pick(place.hair.colors) : null;
  const natural = NATURAL.includes(born.hair.color) ? born.hair.color : pick(NATURAL);
  const hair = trade.hair ?? dyed ?? natural;
  const character = normalizeCharacter({
    ...born,
    hair: { ...born.hair, color: hair },
    beard: { ...born.beard, color: trade.hair ?? natural },
    glasses: { style: trade.glasses ?? weighted(random, place.glasses), color: born.glasses.color },
    hat: { style: hat, color: (hat === trade.hat || hat === "beanie" ? trade.hatColor : null) ?? (place.hats[hat] ? pick(place.hats[hat]) : undefined) },
    top: { style: top, color: cloth, accent: trade.accent ?? pick(place.accent.filter((c) => c !== cloth)) },
    bottom: { style: trade.bottom ?? (["bob", "wavy", "long", "longcurly", "ponytail", "bun", "braids"].includes(born.hair.style) ? weighted(random, place.bottom) : random() < 0.12 && place.bottom.shorts ? "shorts" : "trousers"), color: pick(place.legs) },
    shoes: pick(place.shoes),
    extras: [...extras],
  });
  if (character.glasses.style === "visor") character.glasses.color = pick(place.accent);
  return { character, holds: trade.holds ?? null };
}

// ---------------------------------------------------------------- the owner's clothes

// What the owner puts on in a place, over the character they made. Their colours go with them, so it's still them. top: the
// coat, the robe, the suit; hat: when theirs doesn't suit the place. The meadow is where they wear their own things.
const OUTFIT = {
  sand: { top: "robe", hat: "sunhat", drop: ["scarf", "headphones"] },
  snow: { top: "parka", hat: "beanie", legs: "#3b4468", shoes: "#4a3426", accent: "#f4ecdc", drop: ["headphones", "apron"] },
  neon: { top: "glowjacket", hat: "none", legs: "#2f3050", drop: ["scarf", "apron"] },
  rust: { top: "overalls", hat: "goggles", shoes: "#3a2a22", drop: [] },
  harbor: { top: "raincoat", hat: "none", shoes: "#f2c53d", drop: ["scarf", "apron"] },
  orbit: { top: "spacesuit", hat: "bubble", legs: "#d5dbe6", shoes: "#8d95a8", drop: ["scarf", "headphones", "backpack", "tie", "apron"] },
};
const COVERS = ["headscarf", "turban"];
const lightness = (color) => [1, 3, 5].reduce((sum, i, k) => sum + parseInt(color.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0);

// The owner's character as it goes out in this place: the face, the hair, the beard, the glasses and the build stay.
export function dressFor(biome, character) {
  const own = normalizeCharacter(character);
  const outfit = OUTFIT[biome];
  if (!outfit) return own;
  const color = own.top.color;
  const top = { style: outfit.top, color, accent: outfit.accent ?? own.top.accent };
  if (own.top.style !== outfit.top) {
    if (biome === "neon") Object.assign(top, { color: mix(color, "#1b1a2c", 0.78), accent: glowOf(color) });
    if (biome === "rust") Object.assign(top, { color: "#5a4a3c", accent: color });
    if (biome === "orbit") Object.assign(top, { color: "#f4f6fa", accent: lightness(color) > 200 ? "#ff9a1a" : color });
  } else top.accent = own.top.accent;
  const suits = own.hat.style !== "none" && (WARDROBE[biome].hat[own.hat.style] || (own.hat.style === "crown" && biome !== "orbit"));
  let hat = suits ? own.hat : { style: outfit.hat };
  if (!suits && outfit.hat === "beanie") hat = { style: "beanie", color: lightness(own.top.accent) > 215 || own.top.accent === color ? "#f2b92e" : own.top.accent };
  if (biome === "orbit" && COVERS.includes(own.hat.style)) hat = { ...own.hat, glass: true };
  const bare = own.bottom.style === "shorts" || own.bottom.style === "skirt";
  return normalizeCharacter({
    ...own,
    top,
    hat,
    bottom: WARDROBE[biome].outdoors ? { style: "trousers", color: outfit.legs } : biome === "neon" ? { ...own.bottom, color: mix(own.bottom.color, outfit.legs, 0.5) } : biome === "sand" && bare ? { ...own.bottom, style: "trousers" } : own.bottom,
    shoes: outfit.shoes ?? own.shoes,
    extras: own.extras.filter((name) => !outfit.drop.includes(name)),
  });
}

// The light on a night jacket that's nearest to a colour of the owner's.
function glowOf(color) {
  const hue = (c) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    return Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b);
  };
  const apart = (c) => Math.abs(Math.atan2(Math.sin(hue(c) - hue(color)), Math.cos(hue(c) - hue(color))));
  return [...WARDROBE.neon.accent].sort((a, b) => apart(a) - apart(b))[0];
}

// ---------------------------------------------------------------- what's in the hand

// Small drawings: a letter is a colour, "." is nothing. grip: the cell the hand holds. The outline is drawn around them.
const HUES = { b: "#8a5a34", B: "#6b4226", w: "#f7f2e6", W: "#d9cfba", y: "#f2c53d", Y: "#c9922a", r: "#d63f38", R: "#96281c", g: "#5aa84e", G: "#3a7a3a", s: "#c3cad6", S: "#8d95a8", k: "#3a3a4a", K: "#25242f", o: "#e8932f", O: "#b5662f", c: "#8fd0e6", C: "#4f9ab8", p: "#e2609a", v: "#8b55c9", t: "#d9b98a", T: "#b8986c", l: "#fff6c8" };
export const HELD = {
  books: { rows: ["rrrr", "wwww", "gggg", "wwww"], grip: [2, 0] },
  letter: { rows: ["wwwww", "wWwWw", "wwrww"], grip: [2, 0] },
  accordion: { rows: ["rkwkwr", "rkwkwr", "RkwkwR", "RkwkwR"], grip: [2, 0] },
  cloth: { rows: ["vvvv", "vppv", "vvvv", ".vv."], grip: [2, 0] },
  bag: { rows: [".kk.", "BBBB", "BwrB", "BBBB"], grip: [2, 0] },
  camera: { rows: [".kk..", "kkckk", "kcCck", "kkkkk"], grip: [2, 0] },
  cane: { rows: ["bb", ".b", ".b", ".b", ".b", ".b", ".b"], grip: [1, 1] },
  bread: { rows: ["..t..", "tottO", "bbbbb", ".BbB."], grip: [2, 0] },
  honey: { rows: [".ww.", "yyyy", "yYyy", "yyyy"], grip: [2, 0] },
  flowers: { rows: ["r.y.p", "ryypp", ".gGg.", "..g..", "..g.."], grip: [2, 3] },
  sack: { rows: [".tt..", ".tT..", "ttttt", "tttTt", ".TTT."], grip: [1, 0] },
  crook: { rows: [".bb", "b.b", "..b", "..b", "..b", "..b", "..b", "..b", "..b", "..b", "..b", "..b"], grip: [2, 6] },
  toolbox: { rows: [".sss.", "rs.sr", "rrrrr", "RRyRR"], grip: [2, 0] },
  teapot: { rows: ["..y..", ".yyy.", "yyyyY", ".yYY."], grip: [2, 0] },
  carpet: { rows: ["rr", "yy", "rr", "CC", "rr", "yy", "rr"], grip: [0, 2] },
  bucket: { rows: [".S.S.", "S...S", "scccs", "sssSs", ".sSs."], grip: [2, 0] },
  jar: { rows: [".OO.", "oooO", "oOoO", "oooO", ".OO."], grip: [2, 0] },
  basket: { rows: [".bbb.", "b...b", "rOyro", "tTtTt", ".TtT."], grip: [2, 0] },
  scroll: { rows: ["wwwwww", "WrrwwW"], grip: [2, 0] },
  skis: { rows: [".o.o", "o.o.", "o.o.", "o.o.", "o.o.", "o.o.", "kkkk", "o.o.", "o.o.", "o.o.", "o.o.", "o.o.", "o.o."], grip: [2, 7] },
  rod: { rows: ["....bb", "...b.s", "...b.s", "..b..s", "..b..s", ".b...s", ".b...y", "b.....", "b....."], grip: [0, 8] },
  rope: { rows: [".tT.", "t..T", "T..t", ".tT."], grip: [2, 0] },
  logs: { rows: ["bbbbt", "BBBBT", "bbbbt"], grip: [2, 0] },
  bowl: { rows: [".w.w.", "yyyyy", "rwwwr", ".rrr."], grip: [2, 2] },
  record: { rows: [".kkk.", "kKkKk", "kkpkk", "kKkKk", ".kkk."], grip: [2, 0] },
  parcel: { rows: ["ttrtt", "ttrtt", "rrrrr", "TTrTT"], grip: [2, 0] },
  lunch: { rows: [".kk.", "yyyy", "YYYY"], grip: [2, 0] },
  wrench: { rows: ["s.s", "sss", ".S.", ".S.", ".S."], grip: [1, 4] },
  pigeon: { rows: [".SS..", "oSS..", ".SssS", "..ssS", "..o.."], grip: [2, 3] },
  shovel: { rows: ["bbb", ".b.", ".b.", ".b.", ".b.", ".b.", "sss", "sSs", ".s."], grip: [1, 2] },
  lantern: { rows: [".kk.", "kkkk", "klyk", "kylk", "kkkk"], grip: [2, 0] },
  fish: { rows: ["C.C", ".C.", "cCc", "cCc", "cwc", ".c."], grip: [1, 0] },
  plant: { rows: [".g.g.", "gGgGg", ".gGg.", ".ooo.", ".oOo."], grip: [2, 3] },
  rock: { rows: [".SS.", "SsvS", "SSsS"], grip: [2, 0] },
  radio: { rows: ["s...", "s...", "kkkk", "kckr", "kkkk"], grip: [2, 2] },
};

// Where the hand is in the 16×24 box: the same hand in every view, so it changes sides when someone turns around.
const HAND = { down: [2, 17], up: [13, 17], right: [9, 17], left: [6, 17] };
// What someone carries, for a person drawn with paintCharacter at the same x, y. Not while the arms are up.
export function paintHeld(s, name, { dir = "down", pose = "stand", step = 0 } = {}, x = 0, y = 0) {
  const thing = HELD[name];
  if (!thing || !(pose === "stand" || pose === "walk")) return;
  const flip = dir === "left" || dir === "down";
  const [hx, hy] = HAND[dir] ?? HAND.down;
  const swing = pose === "walk" && (dir === "left" || dir === "right") ? [0, -1, 0, 1][step % 4] * (dir === "left" ? -1 : 1) : 0;
  const bob = pose === "walk" ? step % 2 : step === 1 ? 1 : 0;
  const cells = new Map();
  thing.rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx += 1) {
      if (row[rx] === ".") continue;
      const cx = flip ? thing.grip[0] - rx : rx - thing.grip[0];
      cells.set(`${x + hx + swing + cx},${y + hy + bob + ry - thing.grip[1]}`, HUES[row[rx]]);
    }
  });
  const rim = mix(OUTLINE, "#3a2a48", 0.2);
  for (const at of cells.keys()) {
    const [cx, cy] = at.split(",").map(Number);
    for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) if (!cells.has(`${nx},${ny}`)) inside(s, nx, ny, rim);
  }
  for (const [at, color] of cells) inside(s, ...at.split(",").map(Number), color);
}
const inside = (s, x, y, color) => x >= 0 && y >= 0 && x < s.w && y < s.h && s.px(x, y, color);

export const DYED = new Set(WARDROBE.neon.hair.colors);
export const PLACES = Object.keys(WARDROBE);
export const TRADES = Object.keys(TRADE);

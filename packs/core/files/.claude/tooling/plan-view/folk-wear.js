// Loxper world: what the townspeople wear and carry. The place decides first (a coat in the snow, a spacesuit in orbit),
// then who it is (a woman or a man, a child or somebody old: one look has to be enough, also under a hat), then the work
// (an apron, a hard hat, a fishing rod). Faces, skin and names are never tied to a place: everyone can live anywhere.
// Pure: no DOM, the same person is always dressed the same.

import { CHARACTER_COLORS, normalizeCharacter, randomCharacter } from "./player-art.js";
import { OUTLINE, createRandom, hashString, mix, withAlpha } from "./world-art.js";

// ---------------------------------------------------------------- the wardrobe of each place

// top, hat, bottom, glasses: { style: how often }; her and his: the same, for what women and men here wear instead.
// cloth: colours of the top; accent: of what goes with it. outdoors: nobody goes out without it, whatever their work is.
// extras: { name: chance }.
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
    hats: { sunhat: ["#e6c878", "#d9b860"], flatcap: ["#7d7360", "#5f6b52"], headscarf: ["#d9604a", "#4f8f4a", "#e9c25a"], turban: ["#e08a4a", "#3f6f9a"], kerchief: ["#c8402e", "#3f6f9a", "#e9c25a", "#f2ede2"] },
    extras: { scarf: 0.05, earrings: 0.1 },
    her: { top: { dress: 5, pinafore: 4, shirt: 2.4, overalls: 2.2, sweater: 1.4, striped: 1, tee: 1 }, hat: { none: 8, sunhat: 4, kerchief: 2.6, wreath: 0.9, headscarf: 0.8 }, bottom: { longskirt: 3, skirt: 3, trousers: 3 } },
    his: { top: { shirt: 4, overalls: 5, tee: 2, striped: 1.4, sweater: 1.5, vest: 0.8, jacket: 1.2 }, hat: { none: 5, sunhat: 4, flatcap: 3, turban: 0.5 }, bottom: { trousers: 6, shorts: 1.6 } },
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
    hats: { turban: ["#f4ead2", "#c4622d", "#2f6f9a", "#d9a441", "#8a2f3f"], headscarf: ["#f4ead2", "#1f7f78", "#c4622d", "#7a3b5a", "#e3b95a"], sunhat: ["#e6c878"], kerchief: ["#c4622d", "#1f7f78", "#f4ead2"] },
    extras: { earrings: 0.22 },
    her: { top: { robe: 6, dress: 2.6, shirt: 1.4 }, hat: { none: 3, headscarf: 5, kerchief: 0.8, sunhat: 1.2 }, bottom: { longskirt: 4, trousers: 2 } },
    his: { top: { robe: 7, shirt: 2, tee: 0.6 }, hat: { none: 2.4, turban: 6, sunhat: 1.5 }, bottom: { trousers: 5, shorts: 0.6 } },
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
    hats: { furhat: ["#7a4a2c", "#4a3a38", "#8a2f2a", "#3f4f6b"], beanie: ["#e2443f", "#f2b92e", "#3f8fbf", "#f2ede2", "#5f9a5a", "#b0476a"], headscarf: ["#8a2f3f", "#2f5fa8"], turban: ["#2f5fa8", "#d9952f"], kerchief: ["#c0392f", "#2f5fa8", "#f2ede2"] },
    extras: { scarf: 0.34 },
    her: { top: { parka: 3, longcoat: 4 }, hat: { furhat: 3, beanie: 5, headscarf: 0.9, kerchief: 0.8 } },
    his: { top: { parka: 1 }, hat: { furhat: 5, beanie: 5, turban: 0.5 } },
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
    her: { hat: { none: 9, cap: 1.4, beanie: 1, headscarf: 0.8 }, bottom: { trousers: 4, skirt: 3.4, shorts: 1.4 } },
    his: { hat: { none: 7, cap: 2.4, beanie: 1.6, turban: 0.5 }, bottom: { trousers: 7, shorts: 1 } },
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
    hats: { goggles: ["#6b4a30", "#8a5a2c", "#3f3a3a"], flatcap: ["#7d6a50", "#5a5040", "#6b4238"], bowler: ["#33303c", "#4a3226"], hardhat: ["#e0a24a", "#c9582f"], headscarf: ["#b5542f", "#5a5f45"], turban: ["#8a4a2c", "#4f4a4a"], kerchief: ["#b5542f", "#8f3a30", "#c9a05a"] },
    extras: { apron: 0.22, scarf: 0.12 },
    her: { top: { overalls: 5, vest: 1.6, shirt: 2, jacket: 1.6, pinafore: 2 }, hat: { goggles: 4, none: 2, kerchief: 2.6, bowler: 1, hardhat: 1, headscarf: 0.8 }, bottom: { trousers: 4, longskirt: 4 } },
    his: { hat: { goggles: 4, flatcap: 4.4, bowler: 1.8, hardhat: 1.6, none: 1, turban: 0.5 }, bottom: { trousers: 1 } },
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
    hats: { beanie: ["#2c3e73", "#c0392f", "#f2ede2", "#e8932f"], souwester: ["#f2b92e", "#e8932f"], cap: ["#2c3e73", "#f2ede2"], headscarf: ["#1f7f8f", "#c0392f"], turban: ["#2c3e73", "#f2b92e"], kerchief: ["#c0392f", "#2c3e73", "#f2ede2"] },
    extras: { scarf: 0.16 },
    her: { top: { raincoat: 4, striped: 4, sweater: 3, overalls: 1, pinafore: 1.2 }, hat: { none: 4, beanie: 3, souwester: 1, kerchief: 1.6, headscarf: 0.8 }, bottom: { trousers: 4, longskirt: 2.4, skirt: 1.4 } },
    his: { hat: { none: 2, beanie: 3.4, souwester: 1.6, cap: 2.4, turban: 0.5 }, bottom: { trousers: 7, shorts: 0.7 } },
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
  // the underworld: thick cloth against the damp, a lamp on the forehead, and a colour one can find somebody by
  cave: {
    top: { cloak: 4, overalls: 3, vest: 2, sweater: 1.6, shirt: 1 },
    hat: { headlamp: 5, hood: 3, none: 2 },
    bottom: { trousers: 1 },
    glasses: { none: 8, round: 1.6, square: 0.6 },
    cloth: ["#5a4a6e", "#3f5e5a", "#7a5a3a", "#6b3f4a", "#4a5a7a", "#8a7440", "#59633f", "#8a5236"],
    accent: ["#7ff0c8", "#f2c060", "#c9a0ff", "#d9cfc0", "#ff9f5a"],
    legs: ["#3a3444", "#4a3f38", "#38424a", "#544838"],
    shoes: ["#2f2a33", "#4a3428", "#5a4a3a"],
    hats: { headlamp: ["#e8b04a", "#c9603a", "#7a8a9a"], hood: ["#4a3f5e", "#3f544f", "#6b4236"], kerchief: ["#b0553a", "#4f7a6e", "#c9a05a"], turban: ["#8a7440", "#5a4a6e"], headscarf: ["#6b3f4a", "#3f5e5a", "#8a7440"] },
    extras: { scarf: 0.22, backpack: 0.08 },
    her: { top: { cloak: 4, overalls: 2, sweater: 1.4, pinafore: 3 }, hat: { headlamp: 4, hood: 2.4, none: 2.6, kerchief: 1.6, headscarf: 0.6 }, bottom: { trousers: 3, longskirt: 4 } },
    his: { hat: { headlamp: 5.4, hood: 2.6, none: 2, turban: 0.5 } },
  },
  // the other side: clothes made of light, and something small about each of them that isn't quite right
  rift: {
    top: { lightrobe: 8, cloak: 1.4, suit: 0.5 },
    hat: { none: 3, halo: 4, antennae: 3, hood: 1.4 },
    bottom: { trousers: 1 },
    glasses: { none: 9, round: 1, visor: 0.6 },
    cloth: ["#8fe6f0", "#c9a8ff", "#ffb0dc", "#a8f0c0", "#ffe08a", "#9fb8ff", "#f0f0ff", "#ff9f9a"],
    accent: ["#ffffff", "#fff1a8", "#b8fff0", "#ffc8f0", "#d0c8ff"],
    legs: ["#5a5490", "#3f4a8a", "#6a4a90"],
    shoes: ["#e8e4ff", "#ffe9a8", "#b8f0ff"],
    hats: { halo: ["#fff1a8", "#b8fff0", "#ffc8f0"], antennae: ["#8affea", "#ff9fe0", "#ffe36a"], hood: ["#6a5ab0", "#3f6a9a", "#9a4f90"], headscarf: ["#c9a8ff", "#8fe6f0", "#ffe08a"], turban: ["#ffe08a", "#8fe6f0"] },
    hair: { chance: 0.8, colors: ["#e6dcff", "#a8f0ea", "#ffd0ee", "#b8ccff", "#fff0b8", "#ffffff"] },
    eyes: ["#2fd6e0", "#c05aff", "#ff5ab0", "#ffb52e", "#3fd07a"],
    extras: { earrings: 0.16 },
    her: { hat: { none: 3, halo: 4, antennae: 3, hood: 1, headscarf: 0.5 } },
    his: { hat: { none: 3, halo: 3.4, antennae: 3, hood: 2, turban: 0.5 } },
  },
};

// ---------------------------------------------------------------- the clothes of each trade

// Over the place's clothes: top, hat, bottom, glasses, cloth, accent, extras, and what's in the hand (HELD). In a place
// where nobody goes out without the coat or the suit, only its colours and the things in the hand change.
const TRADE = {
  teacher: { glasses: "round", holds: "books" },
  neighbour: {},
  postman: { top: "shirt", hat: "cap", cloth: "#2f5fa8", accent: "#f2c53d", hatColor: "#2f5fa8", extras: ["backpack"], holds: "letter" },
  student: { extras: ["backpack"], holds: "books" },
  barber: { top: "shirt", cloth: "#f2f4f6", accent: "#c0392f" },
  musician: { holds: "accordion" },
  tailor: { top: "suit", accent: "#e0a93a", holds: "cloth" },
  doctor: { top: "jacket", cloth: "#f7f9fb", accent: "#7fc4d6", holds: "bag" },
  librarian: { glasses: "round", top: "sweater", holds: "books" },
  photographer: { holds: "camera" },
  // meadow
  baker: { top: "shirt", cloth: "#f7f2e6", extras: ["apron"], holds: "bread" },
  beekeeper: { top: "overalls", cloth: "#f0e6c8", accent: "#ffffff", hat: "sunhat", holds: "honey" },
  gardener: { top: "overalls", cloth: "#4f7a4a", hat: "sunhat", holds: "flowers" },
  miller: { top: "shirt", cloth: "#efe6d2", hat: "flatcap", extras: ["apron"], holds: "sack" },
  shepherd: { top: "jacket", cloth: "#7d6a50", hat: "fedora", holds: "crook" },
  carpenter: { top: "overalls", cloth: "#3f6f9a", hat: "flatcap", holds: "toolbox" },
  florist: { extras: ["apron"], holds: "flowers" },
  farmer: { top: "overalls", cloth: "#6b7a4a", hat: "sunhat", holds: "basket" },
  angler: { hat: "sunhat", holds: "rod" },
  // sand
  "tea seller": { top: "robe", extras: ["apron"], holds: "teapot" },
  weaver: { top: "robe", holds: "carpet" },
  "well keeper": { holds: "bucket" },
  potter: { extras: ["apron"], holds: "jar" },
  "date farmer": { hat: "sunhat", holds: "basket" },
  "camel driver": { top: "robe", hat: "turban", holds: "crook" },
  mapmaker: { glasses: "round", holds: "scroll" },
  "tomb guide": { hat: "sunhat", holds: "lantern" },
  // snow
  "ski teacher": { cloth: "#e2443f", hat: "beanie", hatColor: "#f2f4f6", glasses: "sun", holds: "skis" },
  "stove fitter": { cloth: "#46506b", holds: "toolbox" },
  "bun baker": { cloth: "#e8e4da", extras: ["apron"], holds: "bread" },
  "ice fisher": { cloth: "#3f6b45", hat: "furhat", holds: "rod" },
  "dog trainer": { cloth: "#d9952f", holds: "rope" },
  woodcutter: { cloth: "#b0342c", accent: "#d9c2a0", holds: "logs" },
  knitter: { extras: ["scarf"], holds: "yarn" },
  "mountain guide": { cloth: "#d9952f", accent: "#ffffff", hat: "beanie", hatColor: "#c0392f", extras: ["backpack"], holds: "rope" },
  // neon
  "noodle cook": { top: "tee", cloth: "#f2f0ff", extras: ["apron"], holds: "bowl" },
  "night DJ": { top: "glowjacket", glasses: "visor", hat: "none", extras: ["headphones"], holds: "record" },
  "sign fitter": { top: "vest", cloth: "#ffb02e", hat: "hardhat", holds: "toolbox" },
  courier: { top: "glowjacket", hat: "cap", extras: ["backpack"], holds: "parcel" },
  "arcade owner": { top: "glowjacket", accent: "#ff4fd8" },
  "taxi driver": { top: "jacket", hat: "cap", hatColor: "#f2c53d" },
  repairer: { hat: "goggles", hatColor: "#565a78", holds: "toolbox" },
  "street dancer": { top: "hoodie", extras: ["headphones"], hat: "none" },
  "shrine keeper": { top: "robe", cloth: "#3a2350", hat: "none", holds: "broom" },
  "monument builder": { top: "vest", cloth: "#ffb02e", accent: "#f2f4f6", hat: "hardhat", hatColor: "#f7c92e", holds: "brick" },
  // rust
  "scrap dealer": { top: "jacket", holds: "sack" },
  welder: { top: "overalls", hat: "goggles", extras: ["apron"], holds: "toolbox" },
  "crane driver": { top: "vest", cloth: "#e8932f", hat: "hardhat", hatColor: "#f7c92e", holds: "lunch" },
  inventor: { top: "suit", hat: "bowler", glasses: "round", holds: "scroll" },
  mechanic: { top: "overalls", cloth: "#3f4a5a", hat: "goggles", holds: "wrench" },
  "pigeon keeper": { hat: "flatcap", holds: "pigeon" },
  stoker: { top: "tank", cloth: "#4f4a4a", hat: "flatcap", holds: "shovel" },
  "train driver": { top: "suit", cloth: "#2f3a55", accent: "#e0a24a", hat: "cap", hatColor: "#2f3a55", holds: "flag" },
  // harbor
  fisher: { top: "raincoat", cloth: "#f2b92e", hat: "souwester", hatColor: "#f2b92e", holds: "rod" },
  "net mender": { top: "sweater", holds: "rope" },
  "lighthouse keeper": { top: "sweater", cloth: "#2c3e73", accent: "#f2ede2", hat: "cap", hatColor: "#2c3e73", holds: "lantern" },
  "ferry captain": { top: "suit", cloth: "#26345e", accent: "#e0b040", hat: "cap", hatColor: "#f7f4ea" },
  fishmonger: { top: "striped", extras: ["apron"], holds: "fish" },
  "boat builder": { top: "overalls", cloth: "#1f7f8f", holds: "toolbox" },
  "dock worker": { top: "vest", cloth: "#e8932f", hat: "beanie", holds: "parcel" },
  sailor: { top: "striped", cloth: "#f2ede2", accent: "#2c3e73", hat: "beanie", hatColor: "#2c3e73", holds: "bag" },
  // orbit: the stripes say what someone does
  "oxygen gardener": { accent: "#4aa84e", holds: "plant" },
  geologist: { accent: "#b5662f", holds: "rock" },
  "radio operator": { accent: "#3d7bd9", holds: "radio" },
  "rover mechanic": { accent: "#f2b92e", holds: "wrench" },
  "star mapper": { accent: "#8b55c9", holds: "scroll" },
  cook: { accent: "#e2443f", holds: "bowl" },
  "suit tailor": { accent: "#e2609a", holds: "cloth" },
  "rocket pilot": { cloth: "#f0a45a", accent: "#2c3e73", holds: "scroll" },
  // cave
  miner: { top: "overalls", hat: "headlamp", holds: "pick" },
  "mushroom grower": { extras: ["apron"], hat: "none", holds: "mushrooms" },
  "lamp keeper": { top: "cloak", hat: "hood", holds: "lantern" },
  "bat herder": { top: "cloak", hat: "hood", holds: "bat" },
  "crystal cutter": { top: "vest", hat: "headlamp", glasses: "round", holds: "crystal" },
  "lift keeper": { top: "suit", cloth: "#6b3f4a", accent: "#f2c060", hat: "cap", hatColor: "#6b3f4a", holds: "keys" },
  "door carver": { top: "shirt", extras: ["apron"], hat: "none", holds: "mallet" },
  newcomer: { top: "jacket", cloth: "#d9604a", accent: "#f2ede2", hat: "sunhat", extras: ["backpack"], holds: "camera" },
  "lake fisher": { top: "cloak", hat: "headlamp", holds: "rod" },
  // rift
  "gravity clerk": { top: "suit", cloth: "#9fb8ff", accent: "#fff1a8", holds: "weight" },
  "echo collector": { top: "lightrobe", holds: "echo" },
  "clock feeder": { top: "lightrobe", holds: "clock" },
  "stair builder": { top: "lightrobe", holds: "steps" },
  "colour sorter": { top: "lightrobe", holds: "colours" },
  "shadow tailor": { top: "cloak", cloth: "#4a4478", holds: "shadow" },
  "nothing keeper": { top: "lightrobe", cloth: "#f0f0ff", holds: "nothing" },
  "moment gardener": { top: "lightrobe", cloth: "#a8f0c0", holds: "can" },
  "star fisher": { top: "lightrobe", holds: "rod" },
  // who is out when the others sleep
  "night watch": { top: "jacket", cloth: "#2c3350", accent: "#f2c53d", hat: "cap", hatColor: "#2c3350", holds: "lantern" },
  stargazer: { night: true, extras: ["scarf"], holds: "spyglass" },
  "frog counter": { top: "raincoat", cloth: "#4f7a4a", hat: "souwester", hatColor: "#4f7a4a", holds: "openbook" },
  "night owl": { night: true },
  "night baker": { night: true, top: "shirt", cloth: "#f7f2e6", extras: ["apron"], holds: "bread" },
  sleepwalker: { top: "robe", cloth: "#eceffa", accent: "#6f86cf", hat: "nightcap" },
  "fire keeper": { night: true, holds: "logs" },
  "torch skier": { cloth: "#e2443f", hat: "beanie", hatColor: "#f2f4f6", holds: "torch" },
  "stove keeper": { night: true, cloth: "#46506b", holds: "logs" },
  "shore sailor": { top: "striped", cloth: "#f2ede2", accent: "#2c3e73", hat: "beanie", hatColor: "#2c3e73", holds: "mug" },
  "night angler": { top: "raincoat", cloth: "#3f5a6b", hat: "headlamp", holds: "rod" },
  "night gardener": { accent: "#4aa84e", holds: "can" },
  "night miner": { top: "overalls", hat: "headlamp", holds: "pick" },
  "dream collector": { top: "lightrobe", holds: "net" },
  // children, and those who have done their share
  "kite flyer": { holds: "kite" },
  goalkeeper: { hat: "cap", holds: "ball" },
  explorer: { extras: ["backpack"], holds: "scroll" },
  detective: { hat: "flatcap", holds: "lens" },
  pupil: { extras: ["backpack"], holds: "books" },
  "future grown-up": { top: "suit", holds: "bag" },
  "frog catcher": { holds: "net" },
  "dune slider": { holds: "tray" },
  "snowball expert": { holds: "snowball" },
  "arcade champion": { hat: "cap", holds: "gamepad" },
  "spring collector": { hat: "goggles", holds: "spring" },
  pirate: { top: "striped", accent: "#c0392f", hat: "kerchief", hatColor: "#c0392f", holds: "sword" },
  "jump champion": { accent: "#f2c53d", holds: "flag" },
  "echo tester": { hat: "headlamp", holds: "lantern" },
  youngest: { holds: "star" },
  pensioner: { holds: "cane" },
  "chess player": { glasses: "round", holds: "chess" },
  storyteller: { holds: "openbook" },
  grandparent: { glasses: "round", holds: "yarn" },
  "card player": { holds: "cards" },
};
// The same work, another word (CALLED in folk-lines.js).
Object.assign(TRADE, { postwoman: TRADE.postman, grandmother: TRADE.grandparent, grandfather: { ...TRADE.grandparent, holds: "cane" } });
delete TRADE.grandparent;

// ---------------------------------------------------------------- who it is

// How often each hair style is worn. under: those that still show when a hat is on; men with long hair always have a beard.
const HAIR = {
  her: { wavy: 4, long: 4, longcurly: 3, bob: 2.6, curlybob: 2.4, fringe: 2.6, ponytail: 3, bun: 1.6, braids: 2, sidebraid: 2.4, crownbraid: 1.2, chignon: 1.4, puffs: 1.2, buns: 0.5, afro: 0.7 },
  his: { short: 4, sidepart: 3, quiff: 2, undercut: 2, spiky: 1.6, curly: 2, buzz: 2, receding: 1.4, balding: 0.8, bald: 1, slick: 2, mop: 1, mohawk: 0.3, cornrows: 0.8, afro: 0.6, mullet: 0.6, dreads: 0.7, topknot: 0.7, ponytail: 0.3 },
  girl: { pigtails: 4, braids: 3, buns: 2, puffs: 2, ponytail: 2, long: 1.6, curlybob: 1.4, fringe: 1.4 },
  boy: { mop: 4, short: 3, spiky: 2, curly: 2, buzz: 1, cornrows: 0.7, sidepart: 1 },
  oldHer: { chignon: 4, bun: 3, crownbraid: 1.6, curlybob: 3, bob: 1.6, sidebraid: 1 },
  oldHis: { balding: 4, bald: 1.6, receding: 2.4, short: 1.6, sidepart: 1.6, slick: 0.8 },
};
const SHOWS = ["wavy", "long", "longcurly", "bob", "curlybob", "fringe", "braids", "sidebraid", "pigtails", "ponytail", "puffs"];
const OPEN = ["none", "goggles", "wreath", "halo", "antennae", "bubble"]; // the hair is seen as it is
const BEARDED = ["dreads", "topknot", "ponytail", "mullet", "afro"];
const BEARD = { full: 3, long: 0.8, short: 3, goatee: 1.4, moustache: 2, stubble: 1.4 };
const OLD_BEARD = { full: 4, long: 2, short: 1.4, moustache: 2.6, goatee: 0.6 };
const GREY = ["#e8e6e2", "#d9d6d0", "#c4c2c4", "#a9a8b0"];
// On the other head these would be read wrongly at a glance.
const HERS = { turban: "headscarf", flatcap: "kerchief" };
const HIS = { headscarf: "turban", kerchief: "flatcap", wreath: "sunhat" };
// What children wear when nobody makes them wear the coat or the suit.
const CHILD_TOP = { tee: 3, striped: 3, overalls: 2.4, hoodie: 1.4, sweater: 1 };
const FOR_CHILDREN = ["tee", "striped", "overalls", "hoodie", "sweater", "shirt", "dress", "pinafore", "robe", "raincoat", "glowjacket", "cloak", "lightrobe"];
const CHILD_CLOTH = ["#e2443f", "#f2b92e", "#4aa84e", "#3d7bd9", "#e8932f", "#c0568f", "#2fa89a"];

const NATURAL = CHARACTER_COLORS.hair.slice(0, 7); // the dyed ones belong to the neon city, the grey ones to the old
const weighted = (random, list) => {
  const all = Object.entries(list);
  let at = random() * all.reduce((sum, [, n]) => sum + n, 0);
  return (all.find(([, n]) => (at -= n) < 0) ?? all[0])[0];
};
const only = (list, names) => Object.fromEntries(Object.entries(list).filter(([name]) => names.includes(name)));

/**
 * Someone of this place and this work: { character (as in player-art.js), holds: a name in HELD | null }.
 * woman and age ("child" | "grown" | "old") come from the person; without them the seed decides.
 */
export function dress(biome, job, seed, { woman = hashString(`${seed}:she`) % 2 === 0, age = "grown" } = {}) {
  const place = WARDROBE[biome] ?? WARDROBE.meadow;
  const here = { ...place, ...(woman ? place.her : place.his) };
  const trade = TRADE[job] ?? {};
  const random = createRandom(hashString(`${biome}:${job}:${seed}:wear`));
  const pick = (list) => list[Math.floor(random() * list.length)];
  const born = randomCharacter(seed); // the skin, the eyes
  const [child, old] = [age === "child", age === "old"];

  const tops = child && !place.outdoors ? { ...(random() < 0.55 ? only(here.top, FOR_CHILDREN) : {}), ...(random() < 0.6 ? CHILD_TOP : {}), ...(woman && biome !== "rift" ? { dress: 3 } : {}) } : here.top;
  const top = place.outdoors ? weighted(random, here.top) : trade.top ?? weighted(random, Object.keys(tops).length ? tops : CHILD_TOP);
  const cloth = trade.cloth ?? (child && random() < 0.6 && !place.outdoors && biome !== "rift" ? pick(CHILD_CLOTH) : pick(place.cloth));

  const wanted = trade.hat && ((woman ? HERS : HIS)[trade.hat] ?? trade.hat);
  let hat = wanted && (!place.outdoors || place.hat[wanted] || here.hat[wanted]) ? wanted : weighted(random, here.hat);
  if (hat === "souwester" && top !== "raincoat") hat = "beanie";
  if (hat === "bowler" && !["suit", "shirt", "jacket"].includes(top)) hat = woman ? "kerchief" : "flatcap";
  if (child && !place.outdoors && !trade.hat && random() < 0.5) hat = "none";
  if (hat === "hood" && ["suit", "tank"].includes(top)) hat = "none";
  if (trade.night && hat === "sunhat") hat = "none"; // not at this hour

  const extras = new Set([...(trade.extras ?? []), ...Object.entries(place.extras).filter(([, chance]) => random() < chance).map(([name]) => name)]);
  extras.delete("earrings");
  if (woman && !child) {
    extras.add("lashes");
    if (random() < 0.3) extras.add("earrings");
  }
  if (child) extras.delete("apron");
  if (["robe", "raincoat", "glowjacket", "lightrobe", "longcoat"].includes(top)) extras.delete("scarf");

  // hair: what shows under the hat has to say enough
  const styles = HAIR[child ? (woman ? "girl" : "boy") : old ? (woman ? "oldHer" : "oldHis") : woman ? "her" : "his"];
  const covered = !OPEN.includes(hat);
  const style = weighted(random, !covered ? styles : woman ? { ...only(styles, SHOWS), ...(old ? { wavy: 1, braids: 0.6 } : {}) } : only(styles, Object.keys(styles).filter((name) => !BEARDED.includes(name))));
  if (style === "afro" && woman) extras.add("earrings");
  if (biome === "orbit") for (const name of [...extras]) if (name !== "lashes") extras.delete(name);
  const dyed = place.hair && random() < place.hair.chance * (old ? 0.4 : 1) ? pick(place.hair.colors) : null;
  const natural = old ? pick(GREY) : NATURAL.includes(born.hair.color) ? born.hair.color : pick(NATURAL);
  const color = dyed ?? natural;
  const shaven = random() > (old ? 0.72 : BEARDED.includes(style) ? 1 : covered || top === "robe" || top === "lightrobe" ? 0.78 : 0.6);
  const beard = woman || child || shaven ? "none" : weighted(random, old ? OLD_BEARD : BEARD);
  const bottoms = child ? (woman ? { trousers: 2, skirt: 3, shorts: 1.4 } : { trousers: 3, shorts: 3 }) : here.bottom;

  const character = normalizeCharacter({
    skin: born.skin,
    eyes: place.eyes ? pick(place.eyes) : born.eyes,
    hair: { style, color },
    beard: { style: beard, color: biome === "rift" ? color : natural },
    glasses: { style: trade.glasses ?? (old && random() < 0.45 ? pick(["round", "square"]) : child ? (random() < 0.12 ? "round" : "none") : weighted(random, place.glasses)), color: born.glasses.color },
    hat: { style: hat, color: (hat === trade.hat || hat === "beanie" ? trade.hatColor : null) ?? (place.hats[hat] ? pick(place.hats[hat]) : undefined) },
    top: { style: top, color: cloth, accent: trade.accent ?? pick(place.accent.filter((c) => c !== cloth)) },
    bottom: { style: trade.bottom ?? (place.outdoors ? "trousers" : weighted(random, bottoms)), color: pick(place.legs) },
    shoes: pick(place.shoes),
    build: child ? "slim" : weighted(random, woman ? { slim: 4, regular: 4, broad: 0.8 } : { slim: 0.8, regular: 3.4, broad: 3 }),
    extras: [...extras],
    ...(child || old ? { age } : {}),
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
  cave: { top: "cloak", hat: "headlamp", shoes: "#2f2a33", drop: ["headphones", "apron"] },
  rift: { top: "lightrobe", hat: "halo", shoes: "#e8e4ff", drop: ["scarf", "headphones", "backpack", "tie", "apron"] },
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
    if (biome === "cave") Object.assign(top, { color: mix(color, "#3a3444", 0.45), accent: color });
    if (biome === "rift") Object.assign(top, { color: mix(color, "#ffffff", 0.45), accent: "#ffffff" });
    if (biome === "orbit") Object.assign(top, { color: "#f4f6fa", accent: lightness(color) > 200 ? "#ff9a1a" : color });
  } else top.accent = own.top.accent;
  const suits = own.hat.style !== "none" && ([WARDROBE[biome], WARDROBE[biome].her, WARDROBE[biome].his].some((who) => who?.hat?.[own.hat.style]) || (own.hat.style === "crown" && biome !== "orbit"));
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
  yarn: { rows: ["s...s", ".s.s.", ".rrr.", "rprpr", "rrprr", ".rRr."], grip: [2, 2] },
  broom: { rows: [".b.", ".b.", ".b.", ".b.", ".b.", ".b.", ".b.", ".b.", ".r.", "yYy", "yYy", "Y.Y"], grip: [1, 4] },
  brick: { rows: ["oOoo", "OOOO", "ooOo", "OOOO"], grip: [2, 0] },
  flag: { rows: ["brrr", "bryr", "brrr", "b...", "b...", "b..."], grip: [0, 4] },
  pick: { rows: ["..sss..", ".sSbSs.", "sS.b.Ss", "...b...", "...b...", "...b...", "...b...", "...b..."], grip: [3, 5] },
  mushrooms: { rows: [".cc..", "cwcp.", ".wppp", "btwtb", "tTtTt", ".TtT."], grip: [2, 0] },
  bat: { rows: ["v.k.v", "vkkkv", ".krk.", "..k.."], grip: [2, 3] },
  crystal: { rows: ["..c..", ".cwc.", ".cwC.", "ccwCC", ".cCC."], grip: [2, 3] },
  keys: { rows: [".yy.", "y..y", ".yy.", ".y..", ".yy.", ".y.."], grip: [1, 0] },
  mallet: { rows: ["bbbb", "BBBB", ".tt.", ".tt.", ".tt."], grip: [1, 4] },
  // from the other side
  weight: { rows: [".s.", "s.s", "yyy", "yly", "yYy"], grip: [1, 0] },
  echo: { rows: [".cc.", "c..c", "c.wc", "c..c", ".cc."], grip: [1, 0] },
  clock: { rows: [".yyy.", "ywkwy", "ywkky", "ywwwy", ".yyy."], grip: [2, 0] },
  steps: { rows: ["w....", "ww...", "Www..", "WWww.", "WWWww"], grip: [1, 0] },
  colours: { rows: ["rroo", "yygg", "ccvv"], grip: [2, 0] },
  shadow: { rows: ["KKKK", "KvKK", "KKKv", ".KK.", "..K."], grip: [2, 0] },
  nothing: { rows: ["yyyyy", "y...y", "y...y", "y...y", "yyyyy"], grip: [2, 0] },
  can: { rows: ["..ccc.", "c.CcCc", ".cccc.", "..ccc."], grip: [3, 0] },
  star: { rows: ["..y..", "yylyy", ".yly.", ".y.y."], grip: [2, 1] },
  // for the night
  mug: { rows: [".www.", "oooo.", "oOoOo", "oOoOo", "oooo."], grip: [2, 3] },
  torch: { rows: ["..y..", ".yly.", ".oyo.", "..r..", ".kbk.", "..b..", "..b..", "..b..", "..b.."], grip: [2, 6] },
  spyglass: { rows: ["....yy", "..bbyy", "ybbb..", "yy...."], grip: [2, 3] },
  // children's
  kite: { rows: ["....r..", "...rry.", "..rryyy", "...yyr.", "....r..", "...w...", "..pw...", ".w.....", "w......"], grip: [0, 8] },
  ball: { rows: [".ww.", "wkww", "wwkw", ".ww."], grip: [2, 0] },
  lens: { rows: [".kkk.", "kcccK", "kclck", ".kkk.", "..b..", "..b.."], grip: [2, 5] },
  net: { rows: [".www.", "wWwWw", "wwWww", ".www.", "..b..", "..b..", "..b..", "..b..", "..b.."], grip: [2, 7] },
  tray: { rows: ["sssss", "sSSSs", "sSSSs", "sSSSs", "sssss"], grip: [2, 0] },
  snowball: { rows: [".ww.", "wwwW", "wwWW", ".WW."], grip: [2, 0] },
  gamepad: { rows: [".kkkkk.", "krkkkck", "kk...kk"], grip: [3, 0] },
  spring: { rows: ["ssS", "S..", "ssS", "S..", "ssS"], grip: [1, 0] },
  sword: { rows: ["..t", "..t", "..t", "..t", ".tt", "bbb", ".b."], grip: [1, 6] },
  // for a quiet hour
  chess: { rows: [".w.", "www", ".w.", ".w.", "www"], grip: [1, 1] },
  openbook: { rows: ["ww.ww", "wWrWw", "wwrww", "rrRrr"], grip: [2, 1] },
  cards: { rows: ["ww.ww", "wrwkw", "wwwww", ".www."], grip: [2, 3] },
};

// Where the hand is in the 16×24 box: the same hand in every view, so it changes sides when someone turns around.
const HAND = { down: [2, 17], up: [13, 17], right: [9, 17], left: [6, 17] };
const LAP = { down: [8, 17], up: [8, 17], right: [12, 16], left: [3, 16] };
const FOR_LAP = new Set(["books", "letter", "accordion", "cloth", "bag", "camera", "bread", "flowers", "basket", "scroll", "bowl", "record", "parcel", "lunch", "pigeon", "fish", "plant", "rock", "yarn", "crystal", "bat", "clock", "echo", "star", "ball", "gamepad", "cards", "openbook", "mushrooms", "colours", "shadow", "nothing", "lens", "chess"]);
// A child is four pixels shorter, from the shoulders down (CHILD in player-art.js).
const CHILD_HAND = 1;

// What someone carries, for a person drawn with paintCharacter at the same x, y. Not while the arms are up.
export function paintHeld(s, name, { dir = "down", pose = "stand", step = 0, child = false } = {}, x = 0, y = 0) {
  if (TOOLS[name] && (pose === "work" || pose === "sweep")) return paintTool(s, TOOLS[name], { dir, pose, step }, x, y + (child ? CHILD_HAND : 0));
  if (pose === "hang") return paintWashing(s, step, x, y);
  const thing = HELD[name];
  const lap = pose === "sit" || pose === "bow";
  if (!thing || !(pose === "stand" || pose === "walk" || lap)) return;
  if (lap && (dir === "up" || !FOR_LAP.has(name))) return;
  const flip = dir === "left" || dir === "down";
  const [hx, hy] = (lap ? LAP : HAND)[dir] ?? HAND.down;
  const swing = pose === "walk" && (dir === "left" || dir === "right") ? [0, -1, 0, 1][step % 4] * (dir === "left" ? -1 : 1) : 0;
  const bob = (pose === "walk" ? step % 2 : step === 1 && !lap ? 1 : 0) + (child ? CHILD_HAND : 0);
  // in the lap it's held in the middle, not by its handle
  const grip = lap ? [Math.floor(thing.rows[0].length / 2), Math.floor(thing.rows.length / 2)] : thing.grip;
  const cells = new Map();
  thing.rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx += 1) {
      if (row[rx] === ".") continue;
      const cx = flip ? grip[0] - rx : rx - grip[0];
      cells.set(`${x + hx + swing + cx},${y + hy + bob + ry - grip[1]}`, HUES[row[rx]]);
    }
  });
  outlined(s, cells);
}

function outlined(s, cells) {
  const rim = mix(OUTLINE, "#3a2a48", 0.2);
  for (const at of cells.keys()) {
    const [cx, cy] = at.split(",").map(Number);
    for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) if (!cells.has(`${nx},${ny}`)) inside(s, nx, ny, rim);
  }
  for (const [at, color] of cells) inside(s, ...at.split(",").map(Number), color);
}

// Tools at work: a handle from both hands and a head at its end. head: cells beyond the end, along (u) and across (v).
const TOOLS = {
  broom: { long: 7, head: [[1, -1, "y"], [1, 0, "Y"], [1, 1, "y"], [2, -1, "y"], [2, 0, "y"], [2, 1, "Y"], [0, 0, "r"]] },
  hoe: { long: 7, head: [[0, 0, "S"], [0, 1, "s"], [0, 2, "s"]] },
  pick: { long: 6, head: [[0, -2, "s"], [0, -1, "s"], [0, 0, "S"], [0, 1, "s"], [0, 2, "s"]] },
  hammer: { long: 4, head: [[0, -1, "S"], [0, 0, "s"], [0, 1, "s"], [1, -1, "S"], [1, 0, "S"], [1, 1, "s"]] },
  wrench: { long: 4, head: [[0, -1, "s"], [0, 1, "s"], [0, 0, "S"], [1, -1, "s"], [1, 1, "s"]] },
};
export const TOOL_NAMES = Object.keys(TOOLS);

function paintTool(s, { long, head }, { dir, pose, step }, x, y) {
  const at = ((step % 4) + 4) % 4;
  if (dir === "up" && at) return; // their back hides it
  const side = dir === "left" ? -1 : 1;
  const facing = dir === "left" || dir === "right";
  // the hands, and which way the tool points from them
  let hand, way;
  if (pose === "sweep") {
    const sway = [-1, 0, 1, 0][at];
    hand = facing ? [12, 15] : [8 + sway, 15];
    way = facing ? [0.45 + sway * 0.3, 1] : [sway * 0.55, 1];
  } else {
    hand = facing ? [[14, 8], [13, 13], [12, 17], [13, 14]][at] : [[8, 4], [8, 13], [8, 16], [8, 14]][at];
    way = facing ? [[-0.25, -1], [1, -0.7], [1, 0.5], [1, -0.2]][at] : [[0.3, -1], [0.5, -0.8], [0.2, 1], [0.5, 0.6]][at];
  }
  const length = Math.hypot(...way);
  const [ux, uy] = [(way[0] / length) * side, way[1] / length];
  const bx = facing ? (side < 0 ? 15 - hand[0] : hand[0]) : hand[0];
  const cells = new Map();
  const put = (cx, cy, hue) => cells.set(`${x + Math.round(cx)},${y + Math.round(cy)}`, HUES[hue]);
  for (let i = pose === "sweep" && facing ? -4 : -1; i <= long; i += 1) put(bx + ux * i, hand[1] + uy * i, "b");
  const reach = pose === "sweep" ? Math.min(long, (21 - hand[1]) / uy) : long;
  for (const [u, v, hue] of head) put(bx + ux * (reach + u) - uy * v * side, hand[1] + uy * (reach + u) + ux * v * side, hue);
  outlined(s, cells);
}

// Something white between two raised hands.
function paintWashing(s, step, x, y) {
  const cells = new Map();
  for (let cy = 0; cy < 6; cy += 1) for (let cx = 0; cx < 8; cx += 1) cells.set(`${x + 4 + cx},${y - 1 + cy + (step % 2)}`, cx === 7 || cy === 5 ? HUES.W : (cx + (step % 2)) % 4 === 3 ? "#e6e9ef" : "#ffffff");
  outlined(s, cells);
}

// A fishing rod held out over the water, the line and the float: drawn beside the person, at their feet (x, y).
// far: how far out the float is. Returns nothing; needs 2 × ROD.w by ROD.h of room.
export const ROD = { w: 34, up: 30, down: 22 };
export function paintRod(s, { dir = "down", bite = false, dip = 0 } = {}, x = 0, y = 0) {
  const [hx, hy, tx, ty, fx, fy] = { right: [5, -8, 19, -20, 25, 3], left: [-6, -8, -20, -20, -26, 3], down: [4, -7, 11, -13, 12, 15], up: [6, -9, 12, -26, 13, -14] }[dir] ?? [5, -8, 19, -20, 25, 3];
  const steps = 16;
  const pull = bite ? 2 : 0;
  for (const [ox, oy, color] of [[0, 1, OUTLINE], [1, 0, OUTLINE], [0, 0, null]])
    for (let i = 0; i <= steps; i += 1) s.px(x + Math.round(hx + ((tx - hx) * i) / steps) + ox, y + Math.round(hy + ((ty + pull - hy) * i) / steps - Math.sin((Math.PI * i) / steps) * 1.4) + oy, color ?? (i < 4 ? HUES.B : HUES.t));
  for (let i = 1; i < 12; i += 1) s.px(x + Math.round(tx + ((fx - tx) * i) / 12), y + Math.round(ty + pull + ((fy - ty - pull) * i) / 12 + Math.sin((Math.PI * i) / 12) * 2), "#e8eef4");
  s.rect(x + fx - 1, y + fy + dip, 3, 1, "#ffffff");
  s.rect(x + fx, y + fy - 1 + dip, 1, 1, HUES.r);
  if (!bite) s.rect(x + fx - 3, y + fy + 2, 7, 1, withAlpha("#ffffff", 0.35));
}
const inside = (s, x, y, color) => x >= 0 && y >= 0 && x < s.w && y < s.h && s.px(x, y, color);

export const DYED = new Set(WARDROBE.neon.hair.colors);
export const PLACES = Object.keys(WARDROBE);
export const TRADES = Object.keys(TRADE).filter((name) => name !== "neighbour");

// ---------------------------------------------------------------- at night

const NIGHTWEAR = ["#eceffa", "#f6e9d2", "#d9e6f2", "#f2dbe0", "#dcebd8"];
const CAPS = ["#6f86cf", "#c2554f", "#5aa07a", "#8b6fc0", "#c98a3a"];
const [inBed, onNightShift, atNight] = [new WeakMap(), new WeakMap(), new WeakMap()];
/** The same person, got out of bed: a nightcap and something long and light. On the moon they answer in the suit. */
export function forBed(character, seed = 0) {
  if (character.top.style === "spacesuit" || character.hat.style === "bubble") return character;
  if (!inBed.has(character)) inBed.set(character, normalizeCharacter({
    ...character,
    hat: { style: "nightcap", color: CAPS[seed % CAPS.length] }, top: { style: "robe", color: NIGHTWEAR[seed % NIGHTWEAR.length], accent: CAPS[seed % CAPS.length] },
    glasses: { ...character.glasses, style: "none" }, shoes: "#b98a68", extras: character.extras.filter((name) => name === "lashes"),
  }));
  return inBed.get(character);
}

/** The same person at work in the dark: a lamp on the head. */
export function forNightShift(character) {
  if (!onNightShift.has(character)) onNightShift.set(character, normalizeCharacter({ ...character, hat: { style: "headlamp" } }));
  return onNightShift.get(character);
}

// What of what they carry gives light: the colours that shine, and the pool it makes on the ground.
export const HELD_LIGHT = {
  lantern: { shines: ["l", "y"], pool: { r: 38, color: "#ffc66e", power: 0.8 } },
  torch: { shines: ["l", "y", "o"], pool: { r: 44, color: "#ff9a4a", power: 0.85 } },
};
/** Only what shines of it, drawn where paintHeld() draws it. */
export function paintHeldLight(s, name, look, x = 0, y = 0) {
  const shines = HELD_LIGHT[name].shines.map((c) => HUES[c]);
  paintHeld({ w: s.w, h: s.h, rect: (px, py, w, h, color) => shines.includes(color) && s.rect(px, py, w, h, color), px: (px, py, color) => shines.includes(color) && s.px(px, py, color) }, name, look, x, y);
}

// And what of what they wear: the colours that shine by themselves, or null.
export function glowsOf(character) {
  if (!atNight.has(character)) {
    const { hat, top, glasses } = character;
    const colors = [
      ...(hat.style === "headlamp" || hat.style === "antennae" ? ["#fff6c8"] : []), ...(hat.style === "antennae" || hat.style === "halo" ? [hat.color, "#ffffff"] : []),
      ...(["glowjacket", "lightrobe"].includes(top.style) ? [top.accent] : []), ...(glasses.style === "visor" ? [glasses.color] : []),
    ].filter(Boolean);
    atNight.set(character, colors.length ? colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))) : null);
  }
  return atNight.get(character);
}

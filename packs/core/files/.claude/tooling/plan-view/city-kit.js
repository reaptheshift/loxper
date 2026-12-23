// Loxper city: the shared kit. Sizes, places and palettes that the layout (city-plan.js), the painting (city-ground.js,
// city-things.js), the build (build-blueprint.js), the vehicles and the game all agree on. Data only: no DOM, no drawing.

export const TILE = 16;
// The ground is painted in square pieces of this many px, on demand (a big plan makes a big city).
export const CHUNK = 256;

// ---------------------------------------------------------------- environments

// One per project: the blueprint's `scene`, or picked from the plan title's hash.
// ground: [base, alt, dark, light] · road: [a, b, edge] · walk: [a, b, joint] (sidewalk) · plaza: [a, b, joint] ·
// park: [base, alt, dark, light] · water: [base, light, deep, bank] · dirt: [a, b] · wall/roof/trim/door/glass/sign:
// what buildings are made of · ink: text on the ground · glow: lit windows and lamps · accent: the place's own colour.
export const BIOMES = {
  meadow: {
    name: "meadow", label: "River town", roofs: "gable",
    ground: ["#4f8f3a", "#58993f", "#447e34", "#73b352"], road: ["#b9a184", "#ab9376", "#7d6850"], walk: ["#cdb898", "#c2ac8b", "#9d8768"], plaza: ["#d3c0a0", "#c7b392", "#a38e6e"],
    park: ["#5f9f45", "#68aa4b", "#4a8636", "#8cc665"], water: ["#4a8fc4", "#7db8e0", "#346f9f", "#8c6a3c"], dirt: ["#a8875a", "#9a7a50"],
    wall: ["#f0e2c4", "#d9c7a2", "#fff4dc"], roof: ["#b5482f", "#8f3524", "#cf6548"], roof2: ["#5f7d8c", "#4a6472", "#7c9aa8"], trim: "#6b4226", door: "#5a7a3a", glass: "#ffe07a", sign: "#8a5a30",
    lot: "#a89470", ink: "#16121f", glow: "#fff1a8", accent: "#e2443f", sky: "#9fd3f0", night: false,
    yard: ["#5f9a44", "#68a24a", "#b89a62"], deco: ["tuft", "flower", "stone", "tuft", "bush"],
  },
  sand: {
    name: "sand", label: "Desert bazaar", roofs: "dome",
    ground: ["#e1c07d", "#d8b470", "#c9a160", "#efd49a"], road: ["#c79f63", "#bb9257", "#8f6a3c"], walk: ["#d9b97e", "#cfae72", "#ad8b54"], plaza: ["#e6cd9a", "#d9bd86", "#b8965f"],
    park: ["#b9b05a", "#a9a14e", "#8d8740", "#d2c878"], water: ["#3fa7a0", "#7fd6cc", "#2c7f7a", "#a8875a"], dirt: ["#c99f5e", "#bd9354"],
    wall: ["#ecd3a4", "#d4b782", "#f8e6c2"], roof: ["#3d8fa0", "#2d6f7e", "#5fb2c2"], roof2: ["#c8663a", "#a34f2a", "#e08455"], trim: "#7a4a26", door: "#2d6f7e", glass: "#ffcf6b", sign: "#a3502a",
    lot: "#9c7c52", ink: "#16121f", glow: "#ffe2a0", accent: "#c8663a", sky: "#f5d7a0", night: false,
    yard: ["#c99f5e", "#d1aa68", "#a8875a"], deco: ["pebble", "cactus", "pebble", "bones"],
  },
  snow: {
    name: "snow", label: "Mountain village", roofs: "snowgable",
    ground: ["#e7edf5", "#dde5ef", "#c9d4e3", "#ffffff"], road: ["#a9b4c4", "#9ca8b9", "#6d7a8e"], walk: ["#c8d1de", "#bcc6d5", "#98a4b6"], plaza: ["#d2dae6", "#c4cedc", "#9fabbd"],
    park: ["#d5e0ec", "#cbd7e5", "#b3c2d4", "#f4f8fc"], water: ["#9cc9e4", "#d3ecf8", "#78a9c8", "#8fa0b4"], dirt: ["#b9bfca", "#adb4c0"],
    wall: ["#8a5a34", "#6e4526", "#a87146"], roof: ["#f4f8fc", "#cfdbe8", "#ffffff"], roof2: ["#f4f8fc", "#cfdbe8", "#ffffff"], trim: "#4a2e1a", door: "#b5402f", glass: "#ffd873", sign: "#6e4526",
    lot: "#b8c4d4", ink: "#16121f", glow: "#ffe9a8", accent: "#3d6aa8", sky: "#c9dcf0", night: false,
    yard: ["#d6e0ec", "#dee7f1", "#a3b0c2"], deco: ["drift", "pine", "stone", "drift"],
  },
  neon: {
    name: "neon", label: "Night city", roofs: "flat",
    ground: ["#1f1a3a", "#231d42", "#18142e", "#2e2858"], road: ["#2b2b36", "#33334a", "#6b6390"], walk: ["#443d68", "#4c4574", "#352f54"], plaza: ["#3a3266", "#433a74", "#2a2450"],
    park: ["#1d3a44", "#22444e", "#162d36", "#2f6a6a"], water: ["#15245a", "#3d6ad9", "#0f1a40", "#4a4270"], dirt: ["#352d5c", "#2f2852"],
    wall: ["#3b3460", "#2c2749", "#544b86"], roof: ["#2a2546", "#1e1a35", "#3f3868"], roof2: ["#33254f", "#261b3c", "#4d3a74"], trim: "#6ff0dc", door: "#ff5fa2", glass: "#ffe07a", sign: "#ff5fa2",
    lot: "#4a4270", ink: "#f6e6c8", glow: "#fff1a8", accent: "#6ff0dc", sky: "#12162a", night: true,
    yard: ["#251f47", "#2a234f", "#3a3266"], deco: ["crystal", "lamp", "cable", "crystal", "tuft"],
  },
  rust: {
    name: "rust", label: "Foundry town", roofs: "sawtooth",
    ground: ["#7a4a26", "#71431f", "#5a341a", "#8a5630"], road: ["#3d2a1e", "#47321f", "#93602f"], walk: ["#8a6a4a", "#7e5f41", "#624830"], plaza: ["#94714e", "#876544", "#694d32"],
    park: ["#6a5a2a", "#746332", "#54471f", "#8e7b42"], water: ["#4d5a3a", "#7f8f55", "#38432a", "#5a341a"], dirt: ["#6b4022", "#603819"],
    wall: ["#9a5a38", "#7d4629", "#b8734c"], roof: ["#6b7079", "#50545c", "#8b919b"], roof2: ["#a8501e", "#843c14", "#c96a30"], trim: "#3a3f47", door: "#3a3f47", glass: "#ffb54d", sign: "#ffcf4d",
    lot: "#8a6a4a", ink: "#f6e6c8", glow: "#ffcf4d", accent: "#ffcf4d", sky: "#2a1408", night: false,
    yard: ["#6b4022", "#734626", "#9a6a3a"], deco: ["bolt", "scrap", "pipe", "bolt"],
  },
  harbor: {
    name: "harbor", label: "The port", roofs: "shed",
    ground: ["#8fa3a0", "#879b98", "#748886", "#a9bab7"], road: ["#59636e", "#515b66", "#3d4650"], walk: ["#b3bcbc", "#a7b1b1", "#879292"], plaza: ["#bcc4c0", "#aeb8b3", "#8d9893"],
    park: ["#6f9a62", "#78a56a", "#58804e", "#97c084"], water: ["#1f6f8f", "#58b0c8", "#154f69", "#6b7079"], dirt: ["#a08c6c", "#94815f"],
    wall: ["#d5dde0", "#b4c0c5", "#f2f7f8"], roof: ["#2f5fb3", "#234a8e", "#4f80d6"], roof2: ["#c8402e", "#9c2f22", "#e2604d"], trim: "#f2f7f8", door: "#c8402e", glass: "#bfe6f5", sign: "#ffcf4d",
    lot: "#9aa6a4", ink: "#16121f", glow: "#fff1a8", accent: "#ff9a1a", sky: "#a8d8ea", night: false,
    yard: ["#97aaa7", "#9fb2af", "#7f918f"], deco: ["pebble", "rope", "shell", "pebble"],
  },
  orbit: {
    name: "orbit", label: "Moon base", roofs: "module",
    ground: ["#8b8f9c", "#838794", "#6d717e", "#a6aab6"], road: ["#4b4f5e", "#535767", "#7dd3fc"], walk: ["#b9bdc9", "#adb1be", "#8a8e9c"], plaza: ["#c6cad5", "#b8bcc8", "#9195a3"],
    park: ["#3f8a6a", "#489a77", "#2f6d53", "#6cc49c"], water: ["#3b2f6b", "#8b6fe0", "#291f4e", "#5d6170"], dirt: ["#757987", "#6b6f7d"],
    wall: ["#e8ebf2", "#c3c8d4", "#ffffff"], roof: ["#d4d8e2", "#aab0be", "#f4f6fb"], roof2: ["#f08a3c", "#c46a24", "#ffab6b"], trim: "#3d7bd9", door: "#3d7bd9", glass: "#8fe3ff", sign: "#3d7bd9",
    lot: "#9a9eac", ink: "#16121f", glow: "#c8f4ff", accent: "#f08a3c", sky: "#07070f", night: true,
    yard: ["#7f8391", "#878b99", "#6b6f7d"], deco: ["crater", "stone", "crater", "crystal"],
  },
};
export const BIOME_NAMES = Object.keys(BIOMES);

// ---------------------------------------------------------------- the ground, one code per tile (world.surface)

export const SURFACE = { GROUND: 0, ROAD: 1, WALK: 2, PLAZA: 3, PARK: 4, WATER: 5, LOT: 6, ALLEY: 7, BRIDGE: 8, CROSSING: 9, SITE: 10, EDGE: 11 };

// ---------------------------------------------------------------- the things you can talk to: size and what blocks the way

// w, h: the picture's box (its bottom edge stands on the ground). solids: where nobody can walk, inside the box.
export const THING_SIZES = {
  gate: { w: 64, h: 64, solids: [{ x: 2, y: 40, w: 14, h: 22 }, { x: 48, y: 40, w: 14, h: 22 }] },
  stand: { w: 64, h: 48, solids: [{ x: 10, y: 22, w: 44, h: 22 }] },
  plantable: { w: 48, h: 32, solids: [{ x: 2, y: 12, w: 44, h: 18 }] },
  board: { w: 48, h: 40, solids: [{ x: 4, y: 26, w: 40, h: 12 }] },
  checkpoint: { w: 64, h: 48, solids: [{ x: 2, y: 18, w: 26, h: 28 }] },
  depot: { w: 96, h: 64, solids: [{ x: 2, y: 20, w: 92, h: 42 }] },
  dock: { w: 96, h: 48, solids: [{ x: 0, y: 12, w: 96, h: 20 }] },
  charter: { w: 112, h: 96, solids: [{ x: 4, y: 34, w: 104, h: 58 }] },
  works: { w: 112, h: 96, solids: [{ x: 4, y: 34, w: 104, h: 58 }] },
  vault: { w: 96, h: 80, solids: [{ x: 4, y: 28, w: 88, h: 48 }] },
  cornerstone: { w: 64, h: 80, solids: [{ x: 6, y: 40, w: 52, h: 36 }] },
  yardsign: { w: 48, h: 40, solids: [{ x: 6, y: 30, w: 36, h: 8 }] },
  lanesign: { w: 32, h: 24, solids: [{ x: 13, y: 18, w: 6, h: 5 }] },
  wayout: { w: 64, h: 72, solids: [{ x: 4, y: 26, w: 56, h: 26 }, { x: 20, y: 10, w: 24, h: 58 }] }, // the signpost to the other places, on its island in the roundabout
  busstop: { w: 40, h: 40, solids: [{ x: 3, y: 26, w: 34, h: 11 }] },
  plotsign: { w: 48, h: 40, solids: [{ x: 6, y: 30, w: 36, h: 8 }] }, // the free plot in a place the owner only visits
};

// ---------------------------------------------------------------- a task's workshop

// One plot per task. The shed stands at the back, the bench with the task's part in front of it; people and robots
// walk along the front (y ≥ 52) and at both sides.
export const LOT = {
  w: 64,
  h: 64,
  solids: [{ x: 6, y: 6, w: 52, h: 22 }, { x: 18, y: 32, w: 28, h: 14 }],
  bench: { x: 16, y: 18, w: 32, h: 26 }, // where the part is drawn (centred, bottom aligned), over the shed's open front
  work: { x: 11, y: 50 }, // the robot at work (feet), faces right
  wait: { x: 54, y: 50 }, // a second robot
  look: { x: 32, y: 60 }, // who looks at it from the front; also where the owner picks the part up
};

// ---------------------------------------------------------------- the project's site: the pedestal and the big build

export const SITE = {
  w: 384,
  h: 288,
  build: { x: 64, y: 40, w: 224, h: 144 }, // the biggest build; a smaller one is centred and stands on the bottom edge
  pedestal: { x: 44, y: 184, w: 264, h: 32 }, // the stone base the build stands on, steps in front; you walk over it
  climb: { x: 44, y: 60, w: 264, h: 156 }, // the scaffold in front of the build: you can walk up here to reach a high spot
  apron: { x: 16, y: 216, w: 352, h: 64 }, // the open floor in front
  crane: { x: 324, y: 48, w: 32, h: 128, solid: { x: 326, y: 140, w: 28, h: 32 } }, // its jib reaches over the build
  lever: { x: 340, y: 186 }, // where you stand to work the crane
  bay: { x: 300, y: 212, w: 72, h: 60 }, // where a loaded trailer stops
  plans: { x: 12, y: 176, w: 32, h: 36, solid: { x: 14, y: 200, w: 28, h: 10 } }, // the blueprint stand
  solids: [{ x: 44, y: 24, w: 264, h: 20 }],
};

// ---------------------------------------------------------------- street furniture (world.props) and houses (world.buildings)

// w, h: the picture's box; solid: where nobody walks (null: you walk past or over it). Every environment draws its own
// version of each (a tree is a palm, a pine, a lit holo-tree…); the names say the role, not the look.
export const PROPS = {
  tree: { w: 32, h: 40, solid: { x: 12, y: 30, w: 8, h: 8 } },
  bigtree: { w: 48, h: 56, solid: { x: 18, y: 44, w: 12, h: 10 } },
  bush: { w: 16, h: 16, solid: { x: 2, y: 8, w: 12, h: 6 } },
  rock: { w: 16, h: 16, solid: { x: 2, y: 6, w: 12, h: 8 } },
  flowers: { w: 16, h: 16, solid: null },
  lamp: { w: 16, h: 32, solid: { x: 6, y: 26, w: 4, h: 5 } },
  bench: { w: 24, h: 16, solid: { x: 2, y: 6, w: 20, h: 8 } },
  bin: { w: 16, h: 16, solid: { x: 4, y: 6, w: 8, h: 8 } },
  crate: { w: 16, h: 16, solid: { x: 1, y: 4, w: 14, h: 11 } },
  crates: { w: 32, h: 32, solid: { x: 1, y: 12, w: 30, h: 18 } },
  barrel: { w: 16, h: 16, solid: { x: 3, y: 5, w: 10, h: 9 } },
  hydrant: { w: 16, h: 16, solid: { x: 5, y: 7, w: 6, h: 7 } },
  planter: { w: 32, h: 16, solid: { x: 1, y: 5, w: 30, h: 10 } },
  stall: { w: 48, h: 40, solid: { x: 2, y: 18, w: 44, h: 20 } }, // a market stall
  fountain: { w: 64, h: 64, solid: { x: 4, y: 20, w: 56, h: 40 } }, // the middle of a square
  statue: { w: 32, h: 48, solid: { x: 4, y: 30, w: 24, h: 16 } },
  parked: { w: 48, h: 32, solid: { x: 2, y: 12, w: 44, h: 18 } }, // a parked car, cart, sled, pod…
  fence: { w: 16, h: 16, solid: { x: 0, y: 8, w: 16, h: 5 } }, // runs west to east
  fencev: { w: 16, h: 16, solid: { x: 6, y: 0, w: 4, h: 16 } }, // runs north to south
  billboard: { w: 64, h: 56, solid: { x: 6, y: 46, w: 52, h: 8 } },
  landmark: { w: 64, h: 96, solid: { x: 8, y: 60, w: 48, h: 34 } }, // one or two per city: windmill, minaret, ski lift, holo tower, chimney, lighthouse, dish
  boat: { w: 64, h: 40, solid: null }, // on water only
  bollard: { w: 16, h: 16, solid: { x: 6, y: 8, w: 4, h: 5 } },
};

// kind: house (32-64 wide, 48-72 high) · shop (48-80, 48-72) · tower (48-64, 96-160) · hall (80-128, 64-96).
// A house's box is its whole picture; people walk behind its top ROOF_CLEAR px and nowhere else.
export const BUILDING_KINDS = ["house", "shop", "tower", "hall"];
export const ROOF_CLEAR = 20;
export const buildingSolid = (b) => ({ x: b.x + 2, y: b.y + ROOF_CLEAR, w: b.w - 4, h: b.h - ROOF_CLEAR - 2 });

// ---------------------------------------------------------------- the owner and the vehicles

export const PERSON = { w: 16, h: 24 }; // feet at the bottom centre
export const TRAILER_CAPACITY = 8;
export const VEHICLE_RADIUS = { bike: 7, hauler: 10 };

// Loxper city: the sizes of what stands in a house's yard and of the sights out on the land. Data only. Kept apart from
// city-kit.js because there are many; the kit puts them into PROPS, so a planner sets one down like any other piece of
// furniture. Their pictures: yard-art.js and sight-art.js.
//
// w, h: the picture's box, its bottom edge on the ground · solid: where nobody walks (null: you walk past or over it) ·
// solids: the same in several boxes, where one can walk through between them (solid is then the box around all of them).
// Hedges and fences find their neighbours in world.props by themselves (16 px away, any mix of the two directions) and
// join up, corners included; `variant` only picks the look, so give one yard one variant.

// What people have around their houses. The names say the role; every place has its own version (a shed is a cellar
// door in the caves and an airlock locker on the moon).
export const YARD_PROPS = {
  shed: { w: 32, h: 32, solid: { x: 2, y: 14, w: 28, h: 16 } },
  bed: { w: 32, h: 16, solid: null }, // vegetables, herbs, a tray of algae
  line: { w: 32, h: 24, solid: null }, // washing on a line
  kennel: { w: 16, h: 16, solid: { x: 2, y: 5, w: 12, h: 10 } },
  well: { w: 32, h: 32, solid: { x: 6, y: 16, w: 20, h: 14 } },
  pile: { w: 32, h: 16, solid: { x: 2, y: 5, w: 28, h: 10 } }, // firewood, stones, scrap
  hedge: { w: 16, h: 16, solid: { x: 0, y: 6, w: 16, h: 8 } }, // the yard's border, running west to east
  hedgev: { w: 16, h: 16, solid: { x: 4, y: 0, w: 8, h: 16 } }, // the same, north to south
  gatepost: { w: 16, h: 16, solid: { x: 6, y: 8, w: 4, h: 6 } }, // where the path comes in
  play: { w: 32, h: 32, solid: { x: 6, y: 22, w: 20, h: 6 } }, // a swing, a slide, a hoop
  table: { w: 32, h: 16, solid: { x: 6, y: 5, w: 20, h: 9 } }, // to sit at in the evening
  post: { w: 16, h: 16, solid: { x: 6, y: 9, w: 4, h: 5 } }, // the letter box
  pot: { w: 16, h: 16, solid: null },
  grave: { w: 16, h: 16, solid: { x: 3, y: 8, w: 10, h: 6 } },
  crypt: { w: 48, h: 48, solid: { x: 3, y: 18, w: 42, h: 28 } },
};

// One of a kind, or nearly: each belongs to the places it names and is drawn for them only. `name`: what the map and the
// sign call a spot where it's the main thing (more than one: picked by seed).
export const SIGHTS = {
  // the river town and its hills
  barn: { places: ["meadow"], w: 112, h: 88, solid: { x: 4, y: 42, w: 104, h: 44 }, name: ["The old barn", "Miller's farm"] },
  chapel: { places: ["meadow", "snow"], w: 64, h: 96, solid: { x: 6, y: 50, w: 52, h: 44 }, name: ["The chapel", "St. Elijah's"] },
  menhir: { places: ["meadow"], w: 16, h: 32, solid: { x: 2, y: 20, w: 12, h: 10 }, name: ["The stone circle"] },
  haystack: { places: ["meadow"], w: 32, h: 32, solid: { x: 3, y: 16, w: 26, h: 14 } },
  scarecrow: { places: ["meadow"], w: 32, h: 32, solid: { x: 14, y: 26, w: 4, h: 4 } },
  hive: { places: ["meadow"], w: 16, h: 16, solid: { x: 3, y: 6, w: 10, h: 9 } },
  oldhouse: { places: ["meadow", "snow"], w: 64, h: 56, solid: { x: 3, y: 22, w: 58, h: 32 }, name: ["The empty houses"] }, // on the way up the mountain
  keep: { places: ["meadow"], w: 160, h: 120, solid: { x: 6, y: 60, w: 148, h: 58 }, name: ["The old castle"] },
  watermill: { places: ["meadow"], w: 96, h: 80, solid: { x: 4, y: 40, w: 88, h: 38 }, name: ["The watermill"] }, // its wheel hangs on the left, over the water
  treehouse: { places: ["meadow"], w: 64, h: 88, solid: { x: 22, y: 72, w: 20, h: 14 }, name: ["The tree house"] },
  // the desert
  pyramid: { places: ["sand"], w: 256, h: 152, solid: { x: 12, y: 76, w: 234, h: 74 }, name: ["The great pyramid"] },
  smallpyramid: { places: ["sand"], w: 96, h: 64, solid: { x: 5, y: 24, w: 85, h: 38 } },
  sphinx: { places: ["sand"], w: 128, h: 80, solid: { x: 4, y: 40, w: 120, h: 38 }, name: ["The sleeping lion"] },
  obelisk: { places: ["sand"], w: 32, h: 80, solid: { x: 8, y: 62, w: 16, h: 16 } },
  tomb: { places: ["sand"], w: 64, h: 48, solid: { x: 3, y: 16, w: 58, h: 30 }, name: ["The king's tombs"] },
  tent: { places: ["sand"], w: 48, h: 40, solid: { x: 4, y: 18, w: 40, h: 20 }, name: ["The caravan camp"] },
  columns: { places: ["sand"], w: 112, h: 80, solid: { x: 5, y: 44, w: 102, h: 34 }, name: ["The sunken temple"] },
  ribs: { places: ["sand", "rift"], w: 80, h: 48, solid: { x: 5, y: 34, w: 71, h: 10 }, name: ["The giant's bones"] },
  // the mountain
  cabin: { places: ["snow"], w: 64, h: 56, solid: { x: 4, y: 24, w: 56, h: 30 }, name: ["The woodcutter's cabin"] },
  pylon: { places: ["snow"], w: 32, h: 80, solid: { x: 10, y: 66, w: 12, h: 12 }, name: ["The ski lift"] },
  icefall: { places: ["snow"], w: 96, h: 96, solid: { x: 2, y: 46, w: 92, h: 47 }, name: ["The frozen waterfall"] },
  monastery: { places: ["snow"], w: 176, h: 128, solid: { x: 5, y: 66, w: 166, h: 60 }, name: ["The monastery"] },
  snowman: { places: ["snow"], w: 16, h: 24, solid: { x: 3, y: 14, w: 11, h: 8 } },
  igloo: { places: ["snow"], w: 48, h: 32, solid: { x: 3, y: 10, w: 42, h: 20 } },
  observatory: { places: ["snow"], w: 80, h: 88, solid: { x: 9, y: 50, w: 63, h: 36 }, name: ["The observatory"] },
  // the night city
  holo: { places: ["neon"], w: 80, h: 112, solid: { x: 16, y: 92, w: 48, h: 18 }, name: ["Hologram square"] },
  arcade: { places: ["neon"], w: 112, h: 80, solid: { x: 3, y: 24, w: 106, h: 54 }, name: ["The arcade"] },
  stadium: { places: ["neon"], w: 208, h: 144, solid: { x: 6, y: 40, w: 196, h: 100 }, name: ["The night stadium"] },
  serverfarm: { places: ["neon"], w: 112, h: 72, solid: { x: 3, y: 28, w: 106, h: 42 }, name: ["The cold servers"] },
  shrine: { places: ["neon"], w: 64, h: 64, solid: { x: 5, y: 32, w: 54, h: 30 }, name: ["The small shrine"] },
  scrapheap: { places: ["neon", "rust"], w: 64, h: 48, solid: { x: 3, y: 18, w: 58, h: 28 }, name: ["The scrapyard"] },
  vending: { places: ["neon"], w: 16, h: 32, solid: { x: 1, y: 18, w: 14, h: 12 } },
  tramstop: { places: ["neon"], w: 64, h: 48, solid: { x: 4, y: 34, w: 56, h: 8 } },
  ferris: { places: ["neon"], w: 112, h: 128, solid: { x: 14, y: 104, w: 84, h: 22 }, name: ["The night wheel"] },
  // the foundry town
  slagheap: { places: ["rust"], w: 112, h: 72, solid: { x: 6, y: 26, w: 100, h: 44 }, name: ["The slag heaps"] },
  gantry: { places: ["rust", "harbor"], w: 128, h: 112, solid: { x: 4, y: 88, w: 120, h: 22 }, solids: [{ x: 4, y: 88, w: 18, h: 22 }, { x: 106, y: 88, w: 18, h: 22 }], name: ["The crane yard"] },
  oldtrain: { places: ["rust"], w: 128, h: 48, solid: { x: 2, y: 20, w: 124, h: 26 }, name: ["Where trains sleep"] },
  furnace: { places: ["rust"], w: 96, h: 128, solid: { x: 5, y: 66, w: 86, h: 60 }, name: ["The great furnace"] },
  pitwheel: { places: ["rust"], w: 80, h: 112, solid: { x: 6, y: 72, w: 68, h: 38 }, name: ["The old pit"] },
  tanks: { places: ["rust", "harbor"], w: 80, h: 64, solid: { x: 3, y: 22, w: 74, h: 40 } },
  digger: { places: ["rust"], w: 176, h: 112, solid: { x: 48, y: 76, w: 88, h: 34 }, name: ["The great digger"] },
  // the port
  lighthouse: { places: ["harbor", "meadow"], w: 48, h: 128, solid: { x: 6, y: 100, w: 36, h: 26 }, name: ["The lighthouse"] },
  wreck: { places: ["harbor", "sand"], w: 144, h: 88, solid: { x: 7, y: 50, w: 130, h: 36 }, name: ["The wreck"] },
  containers: { places: ["harbor"], w: 96, h: 72, solid: { x: 2, y: 34, w: 92, h: 36 }, name: ["The container yard"] },
  fishracks: { places: ["harbor"], w: 48, h: 32, solid: { x: 2, y: 20, w: 44, h: 9 } },
  drydock: { places: ["harbor"], w: 176, h: 112, solid: { x: 4, y: 48, w: 168, h: 62 }, name: ["The dry dock"] },
  buoy: { places: ["harbor", "meadow", "sand"], w: 16, h: 24, solid: null }, // on the water
  // the moon
  lander: { places: ["orbit"], w: 64, h: 64, solid: { x: 5, y: 36, w: 54, h: 26 }, name: ["The first landing"] },
  crashed: { places: ["orbit"], w: 144, h: 64, solid: { x: 5, y: 24, w: 135, h: 38 }, name: ["The crash site"] },
  bigdish: { places: ["orbit"], w: 96, h: 96, solid: { x: 24, y: 70, w: 50, h: 24 }, name: ["The big ear"] },
  solar: { places: ["orbit"], w: 64, h: 32, solid: { x: 4, y: 18, w: 57, h: 10 }, name: ["The solar field"] },
  greenhouse: { places: ["orbit"], w: 96, h: 64, solid: { x: 3, y: 20, w: 90, h: 42 }, name: ["The greenhouse"] },
  monolith: { places: ["orbit", "rift"], w: 32, h: 80, solid: { x: 5, y: 64, w: 22, h: 14 }, name: ["The black stone"] },
  moonflag: { places: ["orbit"], w: 16, h: 32, solid: { x: 6, y: 27, w: 4, h: 4 } },
  drill: { places: ["orbit"], w: 64, h: 96, solid: { x: 8, y: 68, w: 48, h: 26 }, name: ["The deep drill"] },
  oldrover: { places: ["orbit"], w: 48, h: 40, solid: { x: 4, y: 22, w: 40, h: 16 }, name: ["The rover that stayed"] },
  // under the mountain
  stalagmite: { places: ["cave"], w: 16, h: 32, solid: { x: 3, y: 22, w: 10, h: 8 } },
  bigcrystal: { places: ["cave", "rift"], w: 48, h: 64, solid: { x: 5, y: 42, w: 38, h: 20 }, name: ["The crystal hall"] },
  glowshroom: { places: ["cave", "rift"], w: 32, h: 40, solid: { x: 11, y: 30, w: 12, h: 8 } },
  giantshroom: { places: ["cave"], w: 64, h: 80, solid: { x: 22, y: 64, w: 20, h: 14 }, name: ["The mushroom wood"] },
  idol: { places: ["cave", "sand"], w: 56, h: 72, solid: { x: 5, y: 46, w: 46, h: 24 }, name: ["The old idol"] },
  orecart: { places: ["cave", "rust"], w: 32, h: 24, solid: { x: 2, y: 10, w: 28, h: 12 } },
  wallgraves: { places: ["cave"], w: 96, h: 64, solid: { x: 3, y: 26, w: 90, h: 36 }, name: ["The sleeping wall"] },
  deeptemple: { places: ["cave"], w: 144, h: 112, solid: { x: 4, y: 58, w: 136, h: 52 }, name: ["The deep temple"] },
  // the other side
  floater: { places: ["rift"], w: 64, h: 80, solid: { x: 14, y: 66, w: 36, h: 10 } }, // a rock that hangs in the air
  eye: { places: ["rift"], w: 80, h: 80, solid: { x: 18, y: 60, w: 44, h: 18 }, name: ["The one who watches"] },
  arch: { places: ["rift", "sand"], w: 112, h: 96, solid: { x: 5, y: 72, w: 102, h: 22 }, solids: [{ x: 5, y: 72, w: 26, h: 22 }, { x: 81, y: 72, w: 26, h: 22 }], name: ["The gate to nowhere"] },
  mirror: { places: ["rift"], w: 32, h: 48, solid: { x: 4, y: 36, w: 24, h: 10 }, name: ["The mirrors"] },
  tendril: { places: ["rift"], w: 32, h: 64, solid: { x: 11, y: 52, w: 10, h: 10 } },
  stairs: { places: ["rift"], w: 80, h: 112, solid: { x: 8, y: 76, w: 64, h: 34 }, name: ["The stairs that stop"] },
  clockface: { places: ["rift"], w: 64, h: 64, solid: { x: 12, y: 50, w: 40, h: 12 }, name: ["The late clock"] },
  door: { places: ["rift"], w: 32, h: 48, solid: { x: 4, y: 38, w: 24, h: 8 }, name: ["The doors"] }, // it opens onto somewhere else
};

// Loxper world: the animals by the hour. Who is awake when and where each one sleeps (DAYS), the species that come only at
// night with their pictures, and what of an animal shines in the dark (GLOWS). animal-art.js puts it all together with the
// others; animals.js lives by it. Pure: no DOM.

import { OUTLINE, withAlpha } from "./world-art.js";
import { BAYER, halo, hash8, smooth } from "./pixel-kit.js";

// ---------------------------------------------------------------- who is awake when

// awake: day · night · edge (dusk and dawn) · always · nap (on and off, round the clock) · hall (bats in a cave: they hang by
// day, a few fly, at the evening bell all of them leave). The hours come from the sun of the place; every single one has its
// own few minutes on top. early: hours before the others. rest: [from, to], a pause by the clock.
// pose: how it sleeps, when it isn't lying down with its eyes shut.
// bed: huddle (they lie down close together) · here (where it happens to be) · shed · kennel · hole · roof · tree · water ·
// crack (under a stone, out of sight) · leaf (sits down and is gone from sight) · air (hangs low, eyes shut) · hang.
const day = (bed, more) => ({ awake: "day", bed, ...more });
const night = (bed, more) => ({ awake: "night", bed, ...more });
const edge = (bed, more) => ({ awake: "edge", bed, ...more });
const always = (more) => ({ awake: "always", bed: "here", ...more });
export const DAYS = {
  sheep: day("huddle"), cow: day("huddle"), goat: day("huddle"), camel: day("huddle"), ibex: day("huddle"), chamois: edge("huddle"), moonhen: day("huddle"),
  hen: day("shed"), rooster: day("shed", { early: 0.7, crows: true }), duck: day("water"), dog: day("kennel"), husky: day("kennel"), butterfly: day("leaf"),
  crow: day("tree"), pigeon: day("roof"), gull: day("roof", { early: 1.6 }), vulture: day("tree"), pelican: day("huddle"), seal: day("here"), crab: day("crack"), lizard: day("crack"), marmot: day("hole"),
  deer: edge("huddle"), hare: night("here"), cat: { awake: "nap", bed: "here" }, fox: night("here"), fennec: night("here"), wolf: night("here"), owl: night("here"), snake: night("here"), scorpion: night("crack"), rat: night("hole"), moth: night("leaf"),
  robodog: always({ rest: [3, 6] }), drone: always({ rest: [3, 5.6] }), frog: always(), dolphin: always(),
  peeper: night("hole"), drifter: always(), bat: { awake: "hall", bed: "hang" }, glowworm: always(), olm: always(), spider: night("here"), mole: night("hole"), beetle: day("here"),
  gazer: day("air"), skyeel: always(), stardeer: night("huddle"), clocksnail: day("here", { pose: "hidden" }), paperbird: day("huddle"),
};
// In the desert nobody who can help it does anything from 13 to 16.
export const SIESTA = { sand: { from: 13, to: 16, who: ["goat", "camel", "dog", "vulture"] } };

/** Is one of this kind up at this hour? sun: { up, down } · own: its few minutes, in hours · i: which one of its group · lot: 0 to 1, new every few hours. */
export function wakes(species, place, hour, { up, down }, own = 0, i = 0, lot = 0) {
  const { awake, early = 0, rest } = DAYS[species] ?? DAYS.frog;
  if (rest && hour > rest[0] + own && hour < rest[1] + own) return false;
  const siesta = SIESTA[place];
  if (siesta?.who.includes(species) && hour > siesta.from + own && hour < siesta.to + own) return false;
  const light = hour > up - early + own && hour < down + own;
  if (awake === "day") return light;
  if (awake === "night") return !(hour > up - 0.2 + own && hour < down - 0.4 + own);
  if (awake === "edge") return (hour > up - 1.8 + own && hour < up + 2.6 + own) || (hour > down - 2.6 + own && hour < down + 2 + own);
  if (awake === "hall") return i % 3 === 0 ? light : hour > down - 1.2 + own * 0.5 && hour < down + own;
  if (awake === "nap") return lot > (light ? 0.55 : 0.3);
  return true;
}

// ---------------------------------------------------------------- what shines of them

// Letters of the drawing that shine, and in which colour. eyes: only while it looks towards you, the way eyes do. body: always
// in the dark. all: the whole picture, this strong. light: a pool on the ground, { r, color, power }, only: one for the group.
const EYES = { amber: "#ffd96a", green: "#a8ff9a", red: "#ff8a5c", blue: "#a8e0ff" };
const eyes = (color, letters = "e") => ({ eyes: Object.fromEntries([...letters].map((c) => [c, color])) });
export const GLOWS = {
  cat: eyes(EYES.green, "E"), fox: eyes(EYES.green), deer: eyes(EYES.green), owl: eyes(EYES.amber, "E"), wolf: eyes(EYES.amber, "E"), fennec: eyes(EYES.green), husky: eyes(EYES.blue, "I"), dog: eyes(EYES.green), rat: eyes(EYES.red),
  sheep: eyes(EYES.green), goat: eyes(EYES.green), hare: eyes(EYES.red), chamois: eyes(EYES.green), frog: eyes(EYES.amber),
  peeper: { body: { w: "#ffffff" } }, spider: { body: { r: "#ff6a5a" } }, bat: eyes(EYES.amber, "r"), beetle: { body: { C: "#a8fff0", n: "#ffcf8a" } },
  scorpion: { body: { A: "#4fe0c8", a: "#2fa89a", r: "#b8fff0" } }, // under the moon a scorpion really does shine
  robodog: { body: { S: null } }, drone: { body: { S: null, x: null } }, moth: { all: 0.5 },
  glowworm: { all: 1, light: { r: 34, color: "#7be05a", power: 0.55, only: true } }, drifter: { all: 0.85, light: { r: 34, color: "#8fe3ff", power: 0.45 } }, gazer: { all: 0.8, light: { r: 26, color: "#ff9ad0", power: 0.35 } },
  stardeer: { all: 0.9, light: { r: 26, color: "#8a9aff", power: 0.4 } }, clocksnail: { body: { s: null, t: null }, all: 0.45 }, paperbird: { all: 0.35 },
  dolphin: { body: { w: "#6ff0ff" } }, // the plankton lights up where it goes

  hedgehog: eyes(EYES.amber), badger: eyes(EYES.green), toad: eyes(EYES.amber), whitestag: { all: 0.55, light: { r: 40, color: "#dfe8ff", power: 0.45 } }, firefly: { fly: "#e8ff7a" }, lampmoth: { all: 0.6 },
  jerboa: eyes(EYES.red), sandcat: eyes(EYES.green, "E"), nightjar: eyes(EYES.red), arcticfox: eyes(EYES.green), stoat: eyes(EYES.green), lynx: eyes(EYES.amber, "E"),
  raccoon: eyes(EYES.green, "E"), fixbot: { body: { S: null, R: null } }, foundrybat: eyes(EYES.red, "r"), barnowl: { ...eyes(EYES.amber), all: 0.3 }, ghostcrab: { body: { w: "#dffcff" }, all: 0.3 },
  jellyfish: { all: 0.95, light: { r: 24, color: "#7ad8ff", power: 0.5 } }, moonmoth: { all: 0.8 }, dustbunny: { body: { E: "#d9f4ff" } },
  lanternfish: { body: { y: "#fff7b0", s: "#8ff4ff" }, light: { r: 16, color: "#ffe98a", power: 0.55 } }, newt: { all: 0.3 },
  wisp: { all: 1, light: { r: 26, color: "#ff9ae0", power: 0.5 } }, dreamwhale: { all: 0.9 },
};
/** Eyes at the edge of the wood that belong to nobody you'll ever see: beside what they are, and in which colour. */
export const WATCHERS = {
  meadow: { beside: ["tree", "bigtree", "bush"], homes: ["wood"], colors: [EYES.amber, EYES.green] },
  snow: { beside: ["tree", "bigtree"], homes: ["wood"], colors: [EYES.amber, EYES.amber, EYES.blue] },
  harbor: { beside: ["tree", "bigtree"], homes: ["wood"], colors: [EYES.green, EYES.amber] },
  sand: { beside: ["rock", "bush"], homes: ["rocks", "dune"], colors: [EYES.green] },
  rust: { beside: ["crates", "barrel", "scrapheap", "bush"], homes: ["scrap", "field"], colors: [EYES.red, EYES.green] },
  neon: { beside: ["crates", "bin", "barrel"], homes: ["scrap", "street"], colors: [EYES.red, EYES.green] },
  cave: { beside: ["stalagmite", "rock", "giantshroom"], homes: ["cavern"], colors: [EYES.red, "#c8a8ff"] },
  rift: { beside: ["tendril", "mirror", "tree"], homes: ["void", "float", "crystal"], colors: ["#ffb0f0", "#8affea"] },
};

// ---------------------------------------------------------------- the species of the night

// Built from somebody the day already knows. kits: animal-art.js's KITS, stag: its stag.
export const nightKits = ({ cat, fox, wolf }, stag) => ({
  whitestag: stag,
  arcticfox: { ...fox, head: ["........", ".k..k...", "aAaaAa..", "aAAAeAa.", "AAAAAAAk", ".wwwww.."], front: { ...fox.front, head: [".......", ".k...k.", "aAAAAAa", "aeAAAea", "AAAAAAA", ".wwkww."] } },
  sandcat: { ...cat, w: 22, head: ["k......k", "aa....aa", "aqa..aqa", ".aAAAAa.", "aAEAAEAa", "wAAwpAAw", "..wwww.."], high: [5, -5], low: [6, -1],
    tail: ["kk.", ".a.", "a..", "k..", ".a."], wag: [["kk.", ".a.", "a..", "k..", ".a."], ["k..", "ka.", ".a.", ".k.", ".a."]],
    poses: { ...cat.poses, sit: ["k......k..", "aa....aa..", "aqa..aqa..", ".aAAAAa...", "aAEAAEAa..", "wAAwpAAw..", "..wwww....", ".aAAAAa...", ".aAwwAAa..", ".aAwwAAa.k", ".kAwwAkaaa", ".ww..wwaa."] },
    front: { ...cat.front, head: ["k......k", "aa....aa", "aqa..aqa", ".aAAAAa.", "aAEAAEAa", "wAAwpAAw", "..wwww.."], at: [0, -5] }, back: { ...cat.back, head: ["k......k", "aa....aa", "aaa..aaa", ".aAAAAa.", "aAAAAAAa"], at: [0, -4] } },
  stoat: { w: 24, h: 15, shadow: 12, x: 6,
    body: [".AAAAAAAAA.", "AAAAAAAAAAA", "aAAAAAAAAAa", ".bbbbbbbbb."],
    legs: { hind: 0, fore: 8, len: 2, step: 2, wide: 2, gap: 1 }, tail: ["k.....", "kka...", ".kAAAA"], tailAt: [-5, -1], wag: [["k.....", "kka...", ".kAAAA"], ["......", "kkka..", "..kAAA"]],
    head: [".a..a.", "aAAAA.", "AAeAAk", ".AAAw."], high: [8, -3], low: [9, 0], lie: [8, 0], eye: [2, 1],
    poses: { alert: ["...a.a..", "..aAAAa.", "..AAeAAk", "...AAAw.", "...AAA..", "..aAAAb.", "..aAAAbb", "..aAAAb.", "..aAAAAa", "k.aAAAAa", "kkAAAAAa", "..bb.bb."] } },
  lynx: { w: 32, h: 28, shadow: 18, x: 7,
    body: ["..aaaaaaaaaa..", ".aAsAAsAAsAAa.", "aAAAsAAsAAAAAa", "aAsAAsAAAsAAAa", "aAAAsAAsAAAAwa", "baAAAAAAAAwwab", ".bbaaaaaawwbb."],
    legs: { hind: 1, fore: 9, len: 7, step: 3, wide: 3 }, tail: ["kka", ".aa"], tailAt: [-2, 0],
    head: ["k....k...", "k....k...", "aa..aa...", "aAaaAa...", "aAEAEAa..", "wAAAAAk..", "wwAwwww..", "wakwwk...", "w.w......"], high: [9, -6], low: [11, 2], lie: [10, -2], eye: [4, 4],
    front: { legs: 1, body: wolf.front.body, head: ["k.....k", "k.....k", "aa...aa", "aAaaaAa", "aEAAAEa", "wAAkAAw", "wwwwwww", "wkwwwkw", "w.w.w.w"], at: [1, -7] }, back: { legs: 1, body: wolf.back.body, head: ["k.....k", "k.....k", "aa...aa", "aAaaaAa", "aAAAAAa", "wAAAAAw"], at: [1, -6] } },
  badger: { w: 32, h: 19, shadow: 18, x: 4,
    body: ["....aaaaaaa....", "..aaAAAAAAAaa..", ".aAAAAAAAAAAAa.", "aAAAAAAAAAAAAAa", "aAAAAAAAAAAAAAa", "abbbbbbbbbbbbbb", ".kkkkkkkkkkkkk."],
    legs: { hind: 1, fore: 9, len: 3, step: 1, wide: 3 }, tail: ["wa", "wa", ".w"], tailAt: [-2, 3],
    head: [".kw.......", "wkwwww....", "wwkkkkww..", "wwwkekwwww", ".wwwwwwwwk", "..kkkkk..."], high: [11, -1], low: [12, 2], lie: [11, 0], eye: [4, 3],
    front: { legs: 1, body: ["...aaaaa...", ".aaAAAAAaa.", "aAAAAAAAAAa", "aAAAAAAAAAa", "abbbbbbbbba", ".kkkkkkkkk."], head: ["k.....k", "wwwwwww", "wkwwwkw", "wewwwew", "wkwwwkw", ".wwwww.", "..wkw.."], at: [2, -2], dip: 2 },
    back: { legs: 1, body: ["...aaaaa...", ".aaAAAAAaa.", "aAAAAAAAAAa", "aAAAwwAAAAa", "abbbwwbbbba", ".kkkkkkkkk."], head: ["k.....k", "wAAAAAw"], at: [2, -1] } },
  raccoon: { w: 28, h: 21, shadow: 13, x: 9,
    body: ["....aaaaa...", "..aaAAAAAaa.", ".aAAAAAAAAAa", "aAAAAAAAAAAa", "aAAAAAAAAAAb", ".bAAAAAAAbb.", "..bbbbbbb..."],
    legs: { hind: 1, fore: 8, len: 3, step: 1, wide: 2 }, tail: [".kk......", "kAAkkk...", "kAkAAkk..", ".kkAkkAAa", "...kkkkAa"], tailAt: [-8, 0],
    head: [".a...a...", "aAa.aAa..", "aAAAAAAa.", "wwwAAwww.", "kkEkkEkk.", "wkkwwkwwk", ".wwwwww.."], high: [7, -3], low: [8, 1], lie: [7, 0], eye: [2, 4],
    poses: { sit: [["....a...a..", "...aAa.aAa.", "...aAAAAAAa", "...wwwAAwww", "...kkEkkEkk", "...wkkwwkww", "....wwwkww.", "...aAAwwa..", "..aAAAwwaka", "..aAAAwwkka", "kkaAAAAwwa.", "AAkaAAAwwa.", "kkAkbbbbkk."], ["....a...a..", "...aAa.aAa.", "...aAAAAAAa", "...wwwAAwww", "...kkEkkEkk", "...wkkwwkww", "....wwwkww.", "...aAAwwka.", "..aAAAwwkka", "..aAAAwwaa.", "kkaAAAAwwa.", "AAkaAAAwwa.", "kkAkbbbbkk."]] } },
});

const OWLET = (eyesRow) => ["..aaaaa..", ".awwawwa.", "awwwwwwwa", eyesRow, "awwwowwwa", ".awwowwa.", ".aawwwaa.", "aAwwwwwAa", "aAswwwsAa", "aBAwwwABa", ".bBwwwBb.", "..bwwwb..", "..yy.yy.."];
export const nightBirds = ({ owl }) => ({
  barnowl: { ...owl, fly: ["...aaaaaawww.", "aaaAAAAAwwew.", "bbAAsAAAwwwoo", "..bbbbbwwww.."], poses: { stand: ["awewwwewa", "awwewwwea", "aewwwewwa", "awkwwwkwa"].map(OWLET), sleep: OWLET("awkwwwkwa") } },
  nightjar: {
    w: 26, h: 17, shadow: 13, fly: ["..........aaaa.", "aaaaaAsAsAAAeAk", "xxxAsAsAsAAwww.", "...bbbbbbbb...."], wing: "large", wingAt: [9, 1],
    poses: { stand: ["............aaa.", ".......aaaaaAAea", "...aaaAsAsAsAAAk", "xaaAsAsBsAsAswww", "xxsBsBsBsAsAww..", "..xxbbbbbbbbb..."], sleep: ["............aaa.", ".......aaaaaAAka", "...aaaAsAsAsAAAk", "xaaAsAsBsAsAswww", "xxsBsBsBsAsAww..", "..xxbbbbbbbbb..."] },
  },
});

const legs = (rows, ...feet) => feet.map((f) => [...rows, ...f]);
export const nightCreatures = ({ bat, moth }) => ({
  foundrybat: bat, lampmoth: moth,
  hedgehog: { w: 20, h: 14, shadow: 12, poses: {
    stand: ["....B.B.B......", "..BsBsBsBsB....", ".BsBsBsBsBsBa..", "BsBsBsBsBsBaAa.", "sBsBsBsBsBsAAeA", "BsBsBsBsBsBAAAAk", ".BsBsBsBsAAAAa.", "..aaAAAAAaaa...", "...kk....kk...."],
    walk: legs(["....B.B.B......", "..BsBsBsBsB....", ".BsBsBsBsBsBa..", "BsBsBsBsBsBaAa.", "sBsBsBsBsBsAAeA", "BsBsBsBsBsBAAAAk", ".BsBsBsBsAAAAa.", "..aaAAAAAaaa..."], ["...kk....kk...."], ["..kk....kk....."], ["...kk....kk...."], ["....kk....kk..."]),
    hidden: ["...B.B.B...", ".BsBsBsBsB.", "BsBsBsBsBsB", "sBsBsBsBsBs", "BsBsBsBsBsB", "sBsBsBAsBsB", ".BsBsAkAsB.", "..bBbBbBb.."],
  } },
  toad: { w: 18, h: 14, shadow: 11, poses: {
    stand: [["...e...e...", "..AeA.AeA..", ".AAAAAAAAA.", "aAsAAAsAAsa", "aAwwwwwwwAa", "aaAAAAAAAaa", "ba.a...a.ab"], ["...e...e...", "..AeA.AeA..", ".AAAAAAAAA.", "aAsAAAsAAsa", "aAAAAAAAAAa", "aawwwwwwwaa", "ba.awwwa.ab"]],
    walk: [["......e.e...", ".....AeAeA..", "..aAAAAAAAA.", ".aAsAAsAAAAA", ".aAAsAAAwww.", "aa.bbbbbaa..", "a...........", "............"], [".......e.e..", "......AeAeA.", "..aaAAAAAAAA", ".aAAsAAsAwww", "aaAAAsAAaa..", "b.bb.bb...a.", "............"]],
  } },
  firefly: { w: 11, h: 11, poses: { fly: [["w...w", ".wbw.", "..b..", ".bbb.", ".aAa.", "..a.."], [".w.w.", ".wbw.", "..b..", ".bbb.", ".aAa.", "..a.."]] } },
  jerboa: { w: 24, h: 22, shadow: 9, poses: {
    stand: ["kw.........aa.aa.", "wkb........ap.ap.", "..b........ap.ap.", "..b.........aAAa.", "..b........aAAeAp", "...b......aAAAAw.", "...b.....aAAAwwp.", "....b...aAAAAwwp.", "....b..aAAAAAww..", ".....b.aAAAAww...", "......baAAAAa....", ".......aaaAAa....", ".........b.a.....", ".........b.a.....", "........aaaaa...."],
    eat: [["...........aa....", "...........apaa..", "kw.........apap..", "wkb.........aAAa.", "..b.....aaaaAAeAp", "..b....aAAAAAAAw.", "...b..aAAAAAwwpp.", "....b.aAAAAAww...", ".....baAAAAAa....", "......aaaaAAa....", ".......aaaaa....."], ["...........aa....", "...........apaa..", "kw.........apap..", "wkb.........aAAa.", "..b.....aaaaAAeAp", "..b....aAAAAAAAwp", "...b..aAAAAAwwp..", "....b.aAAAAAww...", ".....baAAAAAa....", "......aaaaAAa....", ".......aaaaa....."]],
    walk: ["kw..........aa.aa", "wkbb........ap.ap", "...bb.......aAAa.", ".....bb..aaaAAeAp", ".......baAAAAAww.", "......aAAAAAAwwp.", ".....aaaAAAwwwp..", "....aa..aaa......", "...aa............", "..a.............."],
    sleep: ["...aaaaaa..", "..aAAAAAAa.", ".aAAAAAAapa", "aAAAAAAAapa", "aAAAAAAkAAp", "bbbbbbbwkww"],
  } },
  fixbot: { w: 24, h: 22, poses: {
    fly: [["wwwww....wwwww", "..k........k..", "..baaaaaaaab..", ".bAAAAAAAAAAb.", ".bASSAAAARAAb.", ".bAAAAAAAAAAb.", "..ykykykykyk..", "...bk....kb...", "...k......k...", "...kk....kk...", "....k....y...."], [".www......www.", "..k........k..", "..baaaaaaaab..", ".bAAAAAAAAAAb.", ".bASSAAAARAAb.", ".bAAAAAAAAAAb.", "..ykykykykyk..", "...bk....kb...", "...k......k...", "...kk....kk...", "....k....y...."]],
    stand: ["..k........k..", "..baaaaaaaab..", ".bAAAAAAAAAAb.", ".bASSAAAARAAb.", ".bAAAAAAAAAAb.", "..ykykykykyk..", "..kk......kk.."],
  } },
  ghostcrab: { w: 20, h: 15, shadow: 11, poses: {
    stand: ["...w.....w...", "...k.....k...", "A..a.....a..A", "aA.aAAAAAa.Aa", ".aaAAAAAAAaa.", "..aAAAAAAAa..", ".b.baaaaab.b.", "b.b.b...b.b.b", "b..b.....b..b"],
    walk: [["...w.....w...", "...k.....k...", "A..a.....a..A", "aA.aAAAAAa.Aa", ".aaAAAAAAAaa.", "..aAAAAAAAa..", ".b.baaaaab.b.", "b.b.b...b.b.b", "b..b.....b..b"], ["...w.....w...", "...k.....k...", "A..a.....a..A", "aA.aAAAAAa.Aa", ".aaAAAAAAAaa.", "..aAAAAAAAa..", "..bbaaaaabb..", ".b.b.....b.b.", ".b..b...b..b."]],
    alert: [["AA.........AA", "A.Aw.....wA.A", ".aAk.....kAa.", "..aa.....aa..", "...aAAAAAa...", "..AAAAAAAAA..", "..aAAAAAAAa..", ".b.baaaaab.b.", "b..b.....b..b"], ["A.A.......A.A", "AA.w.....w.AA", ".aAk.....kAa.", "..aa.....aa..", "...aAAAAAa...", "..AAAAAAAAA..", "..aAAAAAAAa..", ".b.baaaaab.b.", "b..b.....b..b"]],
  } },
  moonmoth: { w: 19, h: 20, poses: {
    fly: [["bbb.......bbb", "AAAAa...aAAAA", "aAAqAa.aAqAAa", ".aAAAAwAAAAa.", "..aaAAwAAaa..", ".aAAAaaaAAAa.", ".aAqa...aqAa.", "..aAa...aAa..", "...Aa...aA...", "...a.....a...", "...a.....a...", "..a.......a..", "..a.......a.."], ["..bb.....bb..", "..AAa...aAA..", "..aqAa.aAqa..", "..aAAAwAAAa..", "...aAAwAAa...", "...aAaaaAa...", "...aqa.aqa...", "...aAa.aAa...", "....Aa.aA....", "....a...a....", "....a...a....", "....a...a....", "...a.....a..."], ["....b...b....", "....Aa.aA....", "....aA.Aa....", "....aAwAa....", "....aAwAa....", "....aAaAa....", ".....a.a.....", ".....A.A.....", ".....a.a.....", ".....a.a.....", ".....a.a....."], ["..bb.....bb..", "..AAa...aAA..", "..aqAa.aAqa..", "..aAAAwAAAa..", "...aAAwAAa...", "...aAaaaAa...", "...aqa.aqa...", "...aAa.aAa...", "....Aa.aA....", "....a...a....", "....a...a....", "....a...a....", "...a.....a..."]],
  } },
  dustbunny: { w: 18, h: 17, shadow: 11, poses: {
    stand: [["..aA....Aa..", "..aAa..aAa..", "..aAAaaAAa..", ".aAAAAAAAAa.", "aAAEEAAEEAAa", "AAAEEAAEEAAA", "aAAAAqqAAAAa", "bAAAAAAAAAAb", ".baAAAAAAab.", "..b.bbbb.b.."], ["..aA....Aa..", "..aAa..aAa..", "..aAAaaAAa..", ".aAAAAAAAAa.", "aAAAAAAAAAAa", "AAAkkAAkkAAA", "aAAAAqqAAAAa", "bAAAAAAAAAAb", ".baAAAAAAab.", "..b.bbbb.b.."]],
    walk: [["..aA....Aa..", "..aAa..aAa..", "..aAAaaAAa..", ".aAAAAAAAAa.", "aAAEEAAEEAAa", "AAAEEAAEEAAA", "aAAAAqqAAAAa", "bAAAAAAAAAAb", ".baAAAAAAab.", "..b.bbbb.b.."], ["..Aa....aA..", "..aAa..aAa..", "..aAAaaAAa..", ".aAAEEAEEAa.", ".aAAEEAEEAa.", ".aAAAAqAAAa.", ".aAAAAAAAAa.", ".bAAAAAAAAb.", "..baAAAAab..", "...bb..bb..."]],
  } },
  lanternfish: { w: 24, h: 16, poses: {
    swim: [["......bb....yy", ".....bab....yy", "A....aaaaa.b..", "aA.aaAAAAAab..", ".AaAAAAAAAeAa.", "aA.aAsAsAsAAA.", "A...aawwwww...", "......b......."], ["......bb....yy", ".....bab....yy", ".A...aaaaa.b..", ".A.aaAAAAAab..", ".AaAAAAAAAeAa.", ".A.aAsAsAsAAA.", ".A..aawwwww...", "......b......."]],
  } },
  newt: { w: 24, h: 12, shadow: 14, poses: {
    stand: ["............r.r...", ".............aAAa.", "aa...aaaaaaraAAAAa", ".aaaaAAAAAAAAAAAAa", "..aaaaaaaaaaraaaa.", "...bb......bb....."],
    walk: legs(["............r.r...", ".............aAAa.", "aa...aaaaaaraAAAAa", ".aaaaAAAAAAAAAAAAa", "..aaaaaaaaaaraaaa."], ["...bb......bb....."], ["..bb........bb...."], ["...bb......bb....."], ["....bb....bb......"]),
  } },
});

const coat = (A, a, b, more = {}) => ({ A, a, b, l: a, L: b, ...more });
export const nightLooks = {
  whitestag: [coat("#ffffff", "#e2e8f6", "#a9b4d2", { h: "#5a6484", H: "#48506c", s: "#ffffff", n: "#fff6da", m: "#d9cfae", w: "#ffffff" })],
  arcticfox: [coat("#ffffff", "#dfe8f3", "#94a4bd", { w: "#ffffff", k: "#5d6a82", l: "#c4d0e0", L: "#93a2ba" }), coat("#e4e9f2", "#b9c4d6", "#76849e", { w: "#ffffff", k: "#4a566c", l: "#a3afc4", L: "#7a88a0" })],
  sandcat: [coat("#f4d9a4", "#dcb676", "#9d7843", { w: "#fff6e2", E: "#cfe05a", k: "#5a4030", q: "#c98a6a" })],
  stoat: [coat("#ffffff", "#dfe6f0", "#9aa6bc", { w: "#ffffff", l: "#e9eef6", L: "#b9c4d6", k: "#2b2734" })],
  lynx: [coat("#d8b48a", "#b08a62", "#73563e", { w: "#f4ead9", E: "#ffd34d", k: "#2b2536", s: "#7a5a42", l: "#c09a70", L: "#8a6a4c" })],
  badger: [coat("#a9a6ae", "#827e8a", "#57535f", { w: "#f6f2ec", l: "#2b2734", L: "#1f1c27", k: "#2b2734" })],
  raccoon: [coat("#b3acb0", "#8b8489", "#5c565e", { w: "#efeaea", E: "#fdf6d8", k: "#2f2a36", l: "#3a3440", L: "#2a2530" }), coat("#c0a890", "#96806c", "#65544a", { w: "#f4eadc", E: "#fdf6d8", k: "#33272a", l: "#42343a", L: "#2e2428" })],
  barnowl: [coat("#e8bf82", "#c4925a", "#8a6038", { B: "#d3a468", s: "#8a6038", x: "#9a7044", w: "#fffaf0", y: "#d9b48a", o: "#e8a58a" })],
  nightjar: [coat("#b59468", "#8a6c4a", "#5a4532", { B: "#7a5d40", s: "#e0c496", x: "#4a392c", w: "#d9c09a", k: "#3a2e2a" })],
  foundrybat: [coat("#6a5a5c", "#433739", "#2c2428", { r: "#ff7a3a", w: "#e8d8d0" })],
  lampmoth: [coat("#e8d8ba", "#bfa680", "#86704f"), coat("#cfc4c8", "#9d9098", "#675c68"), coat("#f0e0a8", "#d0b468", "#8f7838")],
  hedgehog: [{ A: "#e8c79c", a: "#c39a6c", b: "#6a4c38", B: "#4f3b2e", s: "#a98a68", k: "#33262a" }],
  toad: [coat("#a88a58", "#7f6640", "#54422c", { w: "#e6d6a8", s: "#5f4a30" }), coat("#8f9a5a", "#69743c", "#454d2a", { w: "#e3e0a8", s: "#4a522c" })],
  firefly: [{ A: "#e8ff7a", a: "#b9cf4a", b: "#3a2f3a", w: withAlpha("#d9e8f0", 0.6) }],
  jerboa: [coat("#f0cc92", "#d0a264", "#94703f", { w: "#fff6e4", p: "#f0b09a", k: "#33272a" })],
  fixbot: [coat("#f2f4f8", "#b9c2d2", "#6e788e", { w: "#c8d4e8", S: "#8ff4ff", R: "#ff5a4a", y: "#ffcf4d", k: "#33303f" }), coat("#ff9a4a", "#d96f2a", "#8f4418", { w: "#e8d8c8", S: "#fff1a8", R: "#7dff8a", y: "#fff1c8", k: "#33303f" })],
  ghostcrab: [coat("#f6efdc", "#d8ccb0", "#a3957a", { k: "#6a5f54" }), coat("#e9f0ea", "#c2cfc8", "#8c9c98", { k: "#5a6664" })],
  jellyfish: [{ A: "#bfeaff", a: "#6fb8f0", b: "#3f78c0", c: "#ff9ae0" }, { A: "#ffd0f0", a: "#d987d0", b: "#8a4aa0", c: "#fff1a8" }, { A: "#c8fff0", a: "#62d6c0", b: "#2f8a8a", c: "#ffffff" }],
  moonmoth: [{ A: "#d8ffd8", a: "#8fdcb0", b: "#e07ab8", w: "#ffffff", q: "#ff9ad0" }, { A: "#e0f0ff", a: "#96b8f0", b: "#c89aff", w: "#ffffff", q: "#ffe08a" }],
  dustbunny: [coat("#d4d8e2", "#a9afbf", "#747b90", { E: "#1d1a2b", q: "#ff9ab8", k: "#4a4e60" }), coat("#e6dcd0", "#bdb0a4", "#837a78", { E: "#1d1a2b", q: "#ff9ab8", k: "#5a5250" })],
  lanternfish: [{ A: "#5a78a8", a: "#3a5484", b: "#22345c", w: "#9ab8d8", s: "#8ff4ff", y: "#fff3a0", e: "#eafcff" }, { A: "#8a68a8", a: "#604a84", b: "#3a2a5c", w: "#c8b0e0", s: "#ffb0f0", y: "#ffe08a", e: "#fff4ff" }],
  newt: [coat("#fff0ec", "#f0c8c8", "#b88a96", { r: "#ff5f7e" }), coat("#f4f0fa", "#d0c4e0", "#948aae", { r: "#ff7ad0" })],
  wisp: [{ A: "#ffffff", a: "#ff9ae0", b: "#c85ac8" }, { A: "#ffffff", a: "#8affea", b: "#3fb0c8" }, { A: "#ffffff", a: "#ffe08a", b: "#e09a4a" }],
  dreamwhale: [{ A: "#8affea", a: "#3a2a86", b: "#1c1450", c: "#ffb0f0" }],
};

// ---------------------------------------------------------------- those that are painted

/** Sizes of the painted ones. */
export const NIGHT_SIZES = { jellyfish: [22, 21], wisp: [15, 19], dreamwhale: [170, 76] };
export const NIGHT_PAINTERS = {
  // A moon jelly from above: a disc that opens and closes, a clover in the middle, and a fringe that trails behind.
  jellyfish(g, pal, { frame }) {
    const beat = [0, 1, 2, 1][frame % 4];
    const [rx, ry] = [8.4 - beat * 0.9, 6.6 - beat * 0.6];
    halo(g, 11, 10, 10, pal.a, 0.16);
    for (let k = 0; k < 14; k += 1) {
      const turn = (k / 14) * Math.PI * 2;
      const [x, y] = [11 + Math.cos(turn) * (rx + 1.4), 10 + Math.sin(turn) * (ry + 1.4)];
      g.px(Math.floor(x), Math.floor(y), withAlpha(pal.A, 0.6));
    }
    g.part((l) => {
      for (let y = 0; y < 21; y += 1) for (let x = 0; x < 22; x += 1) {
        const d = ((x + 0.5 - 11) / rx) ** 2 + ((y + 0.5 - 10) / ry) ** 2;
        if (d <= 1) l.px(x, y, d > 0.7 ? pal.A : d > 0.45 ? pal.a : withAlpha(pal.a, 0.86));
      }
    }, { outline: pal.b });
    ["cc...cc", "c.c.c.c", ".cc.cc.", "...A...", ".cc.cc.", "c.c.c.c", "cc...cc"].forEach((row, y) => [...row].forEach((c, x) => c !== "." && g.px(8 + x, 6 + y, pal[c])));
    g.rect(6, 5 + (beat >> 1), 2, 1, "#ffffff");
  },
  // A small flame that burns nothing.
  wisp(g, pal, { frame }) {
    const lean = [0, 1, 0, -1][frame % 4];
    halo(g, 7, 11, 8, pal.a, 0.26);
    const wide = [1, 1, 1, 2, 2, 3, 3, 4, 4, 4, 3, 2];
    wide.forEach((w, y) => {
      const x = 7 + Math.round((lean * (6 - y)) / 5);
      g.rect(x - w + 1, 3 + y, w * 2 - 1, 1, pal.b);
      if (w > 1) g.rect(x - w + 2, 3 + y, w * 2 - 3, 1, pal.a);
      if (w > 2) g.rect(x - w + 3, 3 + y, w * 2 - 5, 1, pal.A);
    });
    g.px(6, 11, OUTLINE);
    g.px(9, 11, OUTLINE);
  },
  // A whale of night sky: its edge a line of light, stars inside that go on and off, a slow beat of the tail.
  dreamwhale(g, pal, { frame }) {
    const wave = Math.sin((frame / 8) * Math.PI * 2);
    const [x0, x1, mid] = [30, 160, 38];
    const bend = (x) => (x < 78 ? ((78 - x) / 48) ** 2 * wave * 11 : 0) + Math.sin((x - 40) / 46) * 1.6;
    const thick = (x) => {
      const k = (x - x0) / (x1 - x0);
      return k < 0.36 ? 2.5 + 17 * (k / 0.36) ** 1.35 : k < 0.8 ? 19.5 + Math.sin(((k - 0.36) / 0.44) * Math.PI) * 3.2 : 19.5 * Math.sqrt(Math.max(0, 1 - ((k - 0.8) / 0.2) ** 2.4));
    };
    const inside = new Uint8Array(g.w * g.h);
    const put = (x, y) => { if (x >= 1 && y >= 1 && x < g.w - 1 && y < g.h - 1) inside[Math.round(y) * g.w + Math.round(x)] = 1; };
    for (let x = x0; x <= x1; x += 1) for (let y = -thick(x) * 0.82; y <= thick(x); y += 0.5) put(x, mid + bend(x) + y);
    // the flukes, seen a little from above, and the long fin at its side
    for (const side of [-1, 1]) for (let k = 0; k <= 1; k += 0.01) for (let w = 0; w < 11 * (1 - k * 0.7); w += 0.5) put(x0 + 4 - k * 24 + w - (1 - k) * 2, mid + bend(x0) + side * k ** 0.8 * 15 - wave * k * 5);
    for (let k = 0; k <= 1; k += 0.008) for (let w = 0; w < 13 * (1 - k * 0.72); w += 0.5) put(118 - k * 34 - w * 0.6 + 6, mid + 15 + k * 20 + wave * k * 5);
    const line = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let y = 0; y < g.h; y += 1) for (let x = 0; x < g.w; x += 1) {
      if (!inside[y * g.w + x]) continue;
      const low = y - mid - bend(x);
      if (line.some(([dx, dy]) => !inside[(y + dy) * g.w + x + dx])) g.px(x, y, low > 9 ? pal.c : pal.A);
      else {
        const star = hash8(x, y - Math.round(bend(x)), 23);
        const belly = low > 6 && x > 84 && (Math.round(low) % 4 === 0);
        const cloud = smooth(x + low, low * 2 + 40, 15, 5) + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.16 - low * 0.008;
        g.px(x, y, star > 246 && (star + frame) % 5 ? (star % 2 ? "#ffffff" : "#ffd98a") : belly ? "#5a48b0" : cloud > 0.78 ? "#8a4ac8" : cloud > 0.6 ? "#5a35a8" : cloud > 0.4 ? pal.a : pal.b);
      }
    }
    // an eye that has seen everything, and a mouth
    const ey = Math.round(mid + 5);
    g.rect(143, ey, 3, 2, "#ffffff");
    g.px(144, ey + 1, OUTLINE);
    for (let i = 0; i < 24; i += 1) g.px(158 - i, Math.round(mid + 9 + Math.sin(i / 8) * 2), "#7a68d8");
    halo(g, 96, mid, 36, "#8a7aff", 0.05);
  },
};

/** The light of a firefly: how bright, 0 to 2. */
export function paintSpark(s, color, bright, x = 5, y = 6) {
  if (bright > 1) {
    for (let j = -4; j <= 4; j += 1) for (let i = -4; i <= 4; i += 1) if (i * i + j * j <= 17) s.px(x + i, y + j, withAlpha(color, i * i + j * j <= 6 ? 0.4 : 0.16));
  } else for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) s.px(x + i, y + j, withAlpha(color, 0.35));
  s.rect(x - (bright > 1 ? 1 : 0), y, bright > 1 ? 3 : 1, 1, color);
  if (bright > 1) {
    s.rect(x, y - 1, 1, 3, color);
    s.px(x, y, "#ffffff");
  }
}

// ---------------------------------------------------------------- where they live and how

// The same fields as in animal-art.js. nightly: only there while it's dark. some: only every so many nights.
export const nightSpecies = (kind) => {
  const by = (name, places, habitats, more) => kind(name, places, habitats, { nightly: true, friendly: true, ...more });
  return {
    hedgehog: by("Hedgehog", ["meadow"], ["yard", "flowers", "wood"], { mind: "crawl", ground: "town", group: [1, 3], groups: 4, size: 5, space: 26, pace: 9, shy: 24, shell: true, snuffles: true }),
    badger: by("Badger", ["meadow"], ["wood", "graves", "field"], { mind: "prowl", group: [1, 2], groups: 2, size: 8, space: 26, shy: 66, pace: 19, run: 82, eats: true, hunts: ["hedgehog", "hen"] }),
    toad: by("Toad", ["meadow"], ["yard", "street", "square"], { mind: "crawl", ground: "town", group: [1, 2], groups: 4, size: 4, space: 30, pace: 6 }),
    firefly: by("Firefly", ["meadow"], ["pond", "wood", "pasture", "field", "flowers"], { mind: "flutter", ground: "air", group: [9, 13], groups: 6, size: 2, height: [5, 30], reach: 84, pace: 10, silent: true, friendly: false, blinks: true }),
    whitestag: by("White stag", ["meadow"], ["wood", "graves"], { mind: "herd", group: [1, 1], groups: 1, size: 9, space: 20, shy: 118, pace: 16, run: 138, some: 4 }),
    lampmoth: by("Moth", ["meadow", "sand", "harbor", "rust"], ["lamps"], { mind: "flutter", ground: "air", group: [2, 3], groups: 7, size: 2, height: [18, 30], reach: 12, pace: 32, silent: true, friendly: false }),

    jerboa: by("Jerboa", ["sand"], ["dune", "camp", "rocks"], { mind: "prowl", group: [2, 4], groups: 3, size: 4, space: 26, shy: 50, pace: 46, run: 150, hops: 10, eats: true }),
    sandcat: by("Sand cat", ["sand"], ["rocks", "dune", "graves"], { mind: "prowl", group: [1, 1], groups: 2, size: 5, shy: 74, pace: 26, run: 120, naps: 0.15, hunts: ["jerboa", "lizard", "scorpion"] }),
    nightjar: by("Nightjar", ["sand"], ["oasis", "camp", "field"], { mind: "flock", group: [1, 2], groups: 3, size: 5, space: 34, shy: 26, pace: 0, height: 30, roofs: 0, restless: true }),

    arcticfox: by("Arctic fox", ["snow"], ["field", "wood", "pasture", "rocks"], { mind: "prowl", group: [1, 2], groups: 3, size: 7, shy: 72, pace: 28, run: 130, pounces: true, hunts: ["hare", "marmot", "wolf"] }),
    stoat: by("Stoat", ["snow"], ["rocks", "yard", "field", "graves"], { mind: "dart", group: [1, 2], groups: 4, size: 4, space: 24, shy: 46, pace: 70, run: 140, hops: 3, alert: 70 }),
    lynx: by("Lynx", ["snow"], ["wood", "rocks", "peak"], { mind: "prowl", group: [1, 1], groups: 1, size: 8, shy: 120, pace: 22, run: 134, wary: true, some: 3, hunts: ["hare", "chamois", "marmot", "wolf"] }),

    raccoon: by("Raccoon", ["neon"], ["bins", "street", "yard"], { mind: "prowl", ground: "town", group: [1, 3], groups: 4, size: 6, space: 22, shy: 40, pace: 26, run: 96, naps: 0.2, eats: true }),
    fixbot: by("Repair drone", ["neon"], ["street", "square"], { mind: "mend", ground: "air", group: [1, 1], groups: 6, size: 6, height: [26, 36], reach: 260, pace: 46, friendly: false }),

    foundrybat: by("Foundry bat", ["rust"], ["lamps", "scrap", "roof"], { mind: "circle", ground: "air", group: [4, 7], groups: 3, size: 5, pace: 64, height: [30, 58], reach: 60, wild: true, grounded: 0, friendly: false }),
    barnowl: by("Barn owl", ["rust"], ["scrap", "roof", "field"], { mind: "perch", ground: "air", group: [1, 1], groups: 2, size: 5, shy: 40, pace: 80, roofs: 1, hunts: ["rat"] }),

    ghostcrab: by("Ghost crab", ["harbor"], ["shore"], { mind: "crab", group: [4, 7], groups: 4, size: 4, space: 24, shy: 40, pace: 34, run: 120, silent: true, alert: 62, friendly: false }),
    jellyfish: by("Moon jelly", ["harbor"], ["sea", "river"], { mind: "swim", ground: "sea", group: [4, 7], groups: 5, size: 6, space: 34, pace: 4, silent: true, friendly: false }),

    moonmoth: by("Moon moth", ["orbit"], ["lamps", "field", "yard"], { mind: "flutter", ground: "air", group: [2, 4], groups: 6, size: 3, height: [16, 32], reach: 28, pace: 22, silent: true, friendly: false }),
    dustbunny: by("Dust bunny", ["orbit"], ["crater", "rocks", "peak"], { mind: "herd", group: [3, 6], groups: 4, size: 5, space: 20, shy: 30, pace: 18, run: 66, hops: 9, rests: 0.1 }),

    lanternfish: by("Lantern fish", ["cave"], ["cavelake", "pond"], { mind: "swim", ground: "water", group: [4, 7], groups: 3, size: 4, space: 22, pace: 14, silent: true, friendly: false }),
    newt: by("Blind newt", ["cave"], ["cavelake", "pond", "cavern"], { mind: "crawl", group: [2, 4], groups: 4, size: 5, space: 24, pace: 7, silent: true }),

    wisp: by("Wisp", ["rift"], ["float", "crystal", "void"], { mind: "flutter", ground: "air", group: [2, 3], groups: 5, size: 4, height: [6, 18], reach: 40, pace: 14, friendly: false, leads: true }),
    dreamwhale: by("Dream whale", ["rift"], ["void", "float"], { mind: "whale", ground: "air", group: [1, 1], groups: 1, size: 14, height: [70, 70], reach: 700, pace: 17, friendly: false, some: 2 }),
  };
};
// Those the day knows too, where they go only at night: the fox into the gardens, the fennec to what the camp has left over.
export const VISITS = [
  { id: "fox", place: "meadow", homes: ["yard"], groups: 2, ground: "town" }, { id: "fennec", place: "sand", homes: ["camp", "yard"], groups: 2 }, { id: "rat", place: "rust", homes: ["square", "street"], groups: 3 }, { id: "rat", place: "neon", homes: ["square", "yard"], groups: 2 },
  { id: "owl", place: "meadow", homes: ["yard", "graves"], groups: 2 }, { id: "owl", place: "snow", homes: ["graves", "wood"], groups: 2 }, { id: "hare", place: "snow", homes: ["yard", "field", "graves"], groups: 3 }, { id: "peeper", place: "orbit", homes: ["crater", "rocks"], groups: 4 }, { id: "glowworm", place: "cave", homes: ["cavern", "graves"], groups: 4 }, { id: "stardeer", place: "rift", homes: ["float", "graves"], groups: 1 },
];

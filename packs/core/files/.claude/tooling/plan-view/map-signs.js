// Loxper city: the small signs on the map. One for every kind of named place (world.spots) and one for every kind of way
// out (world.exits). Rows of characters, a colour each; the dark outline is drawn around them. Pure painting, no DOM.

import { OUTLINE } from "./world-art.js";

const INKS = {
  k: "#16121f", w: "#f6ecd8", W: "#ffffff", g: "#b4b1c0", G: "#777389", s: "#f0d49a", S: "#b98a4a",
  r: "#e2513f", R: "#93271f", o: "#ff9a3c", y: "#ffcf4d", Y: "#c8842a", b: "#a56a3a", B: "#63391f",
  n: "#62b34c", l: "#b0e07c", N: "#2f6f3a", t: "#6ff0dc", T: "#1f8f8c", u: "#5fb4e8", U: "#2c6fae",
  p: "#ff8ac6", P: "#b0468a", v: "#a98cf0", V: "#5f43a8",
};

const ROWS = {
  star: "....y..../....y..../.yyyyyyy./..yyyyy../..yyyyy../.yy...yy.",
  hamlet: "..r......./.rrr...y../rrrrr.yyy./wwwww.www./wBwuw.wBw./wBwww.wBw.",
  castle: "r.......r/gwg.g.gwg/ggg.g.ggg/ggggggggg/gGggggGgg/gggkkkggg/gGgkkkgGg",
  farm: "...rrr.../..rrrrr../.rrRrRrr./rrwwwwwrr/.rwRrRwr./.rwRrRwr./.rwRrRwr.",
  woods: "..nn....../.nlnn.nn../.nnnnlnnn./nnnnnnnNn./.nNNnnnnnn/..BB..NN../..BB..BB..",
  graveyard: "..g....../.ggg..gg./..g..gggg/..g..gGGg/..g..gggg/.ggg.gGGg/nnnnnnnnn",
  port: "...www.../...w.w.../...www.../.wwwwwww./....w..../w...w...w/ww..w..ww/.wwwwwww./...www...",
  lighthouse: "...yyy.../y..yWy..y/...yyy.../..RRRRR../...www.../...rrr.../..wwwww../..rrrrr../.ggggggg.",
  mill: "....rrr../...rrrrr./.bbbwwuw./b.b.bwww./bbBbbwBw./b.b.bwBw./.bbbuuuuu",
  island: "...nn.nn./..nnnnnnn/.nn.nb.nn/....bb.../....b..../..sssss../.sssssss./uuuuuuuuu",
  stones: "..ggggg../.ggggggG./.gG...gG./.gG.g.gG./.gG.gGgG./.gG.gGgG./nnnnnnnnn",
  ruins: ".gggg..../gG..gg.../gG...g.../gG......./gG....gG./gG.g..gG./ggggg.ggg",
  pass: "....W..../...WWG.../..WWgGG../..ggWGG../.ggggGGG./ggggggGGG",
  orchard: "..nnnn../.nnrnnn./nrnnnnrn/nnnnrnnN/.nnrnnN./...BB.../...BB.../.nnnnnn.",
  pyramids: "....s....../...ssS...../..sssSS..s./.ssssSSSssS/sssssSSSSSS/sssssSSSSSS",
  oasis: "..nn.nn../.nnnnnnn./nn.nb.nn./....bb.../....b..../.uuuuuuu./uuuUUuuuu/.uuuuuuu.",
  camp: "....b..../....rr.../...wrrw../..rwrrwr./..rwkkwr./.rrwkkwrr/.rrwkkwrr",
  bones: ".wwwwww./wwwwwwww/wkkwwkkw/wkkwwkkw/wwwkkwww/.wwwwww./.w.ww.w.",
  wreck: "....b..../.ww.b..../.wwwb..../..w.b.b../b...b.bb./bbbbbbbb./.BbbbBb../uuuuuuuuu",
  statue: "..ggg../..gkg../..ggg../.ggggg./.g.g.g./..ggg../..ggg../.GGGGG.",
  cave: "...ggggg../..gggggGg./.ggkkkkgGg/ggkkkkkkgG/ggkkkkkkgG/gGkkkkkkGG",
  observatory: "..www.yy/.wwwwky./wwwwwkw./wwwwwww./GGGGGGG./gwgwgwg./ggggggg.",
  waterfall: "gggWWWggg/gGGuuuGGg/.gGuWuGg./.gGuuuGg./.gGWuWGg./..WWWWW../.uuuuuuu.",
  ski: "r.......u/rr.....uu/.rr...uu./..rr.uu../...rru.../...uurr../..uu.rr../.uu...rr./uu.....rr",
  lake: "...sssss.../.ssuuuuuss./suuuWuuuuus/suuuuuuWuus/.ssuuuuuss./...sssss...",
  cabin: "...BB..g./..BbbBgg./.BbbbbBg./BbbbbbbB./.byybkb../.byybkb../.bbbbkb..",
  chapel: "...y..../..yyy.../...y..../..rrr.../.rrrrr../.wwuwwrr/.wwwwwww/.wkkwwww",
  market: "rwrwrwrwr/rwrwrwrwr/r.w.r.w.r/b.......b/bnyrsonyb/bbbbbbbbb/b.......b",
  park: "...nnn.../..nnnnn../..nNnnn../...nNn.../....b.y../.r..b.n../.nnnnnnn.",
  holo: "....t..../...ttt.../..tWttT../.tWttTTT./..ttTTT../...TTT.../....T....",
  arcade: "..ppppp../.ppppppp./ppWkpWkpp/ppWWpWWpp/ppppppppp/ppppppppp/p.pp.pp.p",
  ferris: "...pyp.../.py.t.yp./.p..t..p./y...t...y/ptttwtttp/y...t...y/.p.gtg.p./.pygtgyp./..gpypg../.gg...gg.",
  shrine: "r.......r/rrrrrrrrr/.R.....R./.rrrrrrr./.r.....r./.r.....r./.r.....r.",
  servers: "GGGG.GGGG/GtGG.GtGG/GGGG.GGGG/GpGG.GtGG/GGGG.GGGG/GtGG.GpGG/GGGG.GGGG",
  train: ".GG....ggg./.GG..rrrrr./.rrrrrrurr./rrrrrrrrrr./rRRRRRRRRr./.kk.kk.kk..",
  rocket: "...r.../..www../..wuw../..www../..www../.rwwwr./rrwwwrr/..yoy../...y...",
  stadium: "..ggggggg../.gnnnnnnng./gnnnnWnnnng/gnnnWnWnnng/gnnnnWnnnng/.gnnnnnnng./..GGGGGGG..",
  gear: "...g.g.../.ggggggg./.gg...gg./ggg...ggg/.gg...gg./.ggggggg./...g.g...",
  flats: ".GGGG..../.GyGy..../.GGGGvvvv/.GyGGvyvv/.GGGyvvyv/.GyGGvyvv/.GGGGvvvv",
  square: "..ggggg../.gw...wg./gw..y..wg/g..yyy..g/gw..y..wg/.gw...wg./..ggggg..",
  furnace: "....o..../...oo..../..oyo.o../.ooyyoo../.oyyWyo../.oyWWyo../..oyyo.../RRRRRRRR.",
  tanks: ".ggggg../gWwwwgG./gwwwggG./ggggggG./gwwwggG./gwwwggG./.GGGGG..",
  crane: "yyyyyyyyyy/.y..k...y./.y..k...y./.y.rrr..y./.y.rRr..y./.y......y./YY.....YY.",
  containers: ".....rrrrr/.....rRrRr/uuuuurrrrr/uUuUuyyyyy/uuuuuyYyYy",
  pick: "...ggggg./.....bbgg/.....b.Gg/....b...g/...b....g/..b....../.b.......",
  slag: "....G..../...GGG.../..GGoGG../.GGGGGGG./GGoGGGoGG",
  digger: ".....yy.../....yyyy../ggg.yyyy../g.gyyyyyy./ggg...yyuy/....yyyyyy/....kkkkk.",
  greenhouse: "..ttttt../.tntntnt./tnntnntnt/tntnntnnt/ttttttttt/GGGGGGGGG",
  solar: "UuUuUuUuU/uUuUuUuUu/UuUuUuUuU/....g..../...ggg...",
  crash: ".....g..../...g..g.../....wwg.../...wwwww../..rwwkwww./.rr.wwwww./GGGGGGGGGG",
  dish: "w......ww/ww...rrww/.www..www/.wwwwwww./..wwwww../...ggg.../..ggggg..",
  landing: "g......./grrrrr../grrrrrr./grrrrr../g......./g......./GGGGG...",
  drill: "...y.../..yyy../..ygy../.y.g.y./.ygggy./y..g..y/yyyGyyy/...G...",
  crystal: "....t..../...tWt.../.v.tWt.p./vWvtWtpWp/vWvtWtpWp/.vvtttpp./..vtTtp..",
  shroom: "..ppppp../.ppWpppp./pWppppWpp/ppppppppp/...www.../...wsw.../..wwwww..",
  temple: "....s..../..sssss../sssssssss/.s.s.s.s./.s.s.s.s./.s.s.s.s./sssssssss",
  eye: "..wwwww../.wwvvvww./wwvkkkvww/wwvkkkvww/wwvkkkvww/.wwvvvww./..wwwww..",
  clock: "..yyyyy../.ywwkwwy./ywwwkwwwy/ywwwkkkwy/ywwwwwwwy/.ywwwwwy./..yyyyy..",
  stairs: "......www/......wGG/....wwwG./....wGG../..wwwG.../..wGG..../wwwG...../wGG......",
  mirror: ".yyyyy./yWuuuuy/yuWuuuy/yuuuuWy/yuuuWuy/yuuuuuy/.yyyyy./..y.y..",
  gate: "..ggggg../.ggGGGgg./ggG...Ggg/gG.....gG/gG.....gG/gG.....gG/ggg...ggg",
  works: "y..y..y../yyyyyyy../y..y..y../yyyyyyyoo/y..y..yoo/yyyyyyy../y..y..y..",
  crater: "..ggggg../.gGGGGGg./gGkkkkkGg/gGkkkkkGg/.gGGGGGg./..ggggg..",
  // the ways out
  road: "...wyw.../..wkkkw../..wkykw../.wkkykkw./.wkkkkkw./wkkkykkkw/wkkkykkkw",
  boat: "....w..../....ww.../....www../....wwww./....w..../bbbbbbbbb/.BBBBBBB./u.uu.uu.u",
  lift: "...ggg.../..g.g.g../....g..../.yyyyyyy./.y.y.y.y./.y.y.y.y./.yyyyyyy./..k...k..",
  portal: "..ttttt../.tvvvvvt./tvvpppvvt/tvppWpvvt/tvpWppvvt/tvvpppvvt/.tvvvvvt./..ttttt..",
};
const pictures = Object.fromEntries(Object.entries(ROWS).map(([name, rows]) => {
  const list = rows.split("/");
  return [name, { rows: list, w: Math.max(...list.map((row) => row.length)), h: list.length }];
}));

// Which sign a kind of place wears, when it has none of its own name.
const OF_KIND = {
  mountain: "pass", monastery: "chapel", idol: "statue", menhir: "stones", oldhouse: "ruins", keep: "castle", watermill: "mill", treehouse: "woods",
  barn: "farm", pyramid: "pyramids", sphinx: "statue", tomb: "graveyard", tent: "camp", columns: "temple", ribs: "bones", pylon: "ski", icefall: "waterfall",
  serverfarm: "servers", scrap: "gear", scrapheap: "gear", fair: "ferris", station: "train", trains: "train", oldtrain: "train", spaceport: "rocket",
  slagheap: "slag", gantry: "crane", dock: "crane", drydock: "crane", pitwheel: "lift", mine: "pick", quarry: "pick", lander: "landing", crashed: "crash",
  bigdish: "dish", monolith: "stones", oldrover: "gear", bigcrystal: "crystal", crystals: "crystal", giantshroom: "shroom", wallgraves: "graveyard",
  deeptemple: "temple", arch: "gate", mirrors: "mirror", clockface: "clock", door: "gate", worksite: "works", garden: "park", pond: "lake", shell: "crystal",
};
// The wood under the mountain is one of mushrooms; a way under the ice looks the same from both sides.
const IN_PLACE = { cave: { woods: "shroom", farm: "shroom" }, neon: { hamlet: "flats", graveyard: "shrine" }, rust: { hamlet: "hamlet" } };

export const signOf = (kind, biome) => IN_PLACE[biome]?.[kind] ?? (pictures[kind] ? kind : OF_KIND[kind] ?? "star");
export const WAY_SIGNS = { road: "road", climb: "pass", sea: "boat", rail: "train", rocket: "rocket", cave: "cave", mine: "lift", portal: "portal" };
export const WAY_COLORS = { road: "#4a5a86", climb: "#4f7d5c", sea: "#2c6fae", rail: "#8a4636", rocket: "#5f43a8", cave: "#3b6f86", mine: "#7a5a34", portal: "#7a2f86" };
export const signSize = (name) => pictures[name];

/** One sign, its middle at (cx, cy). rim: the outline's colour, null for none. */
export function paintSign(s, name, cx, cy, { rim = OUTLINE } = {}) {
  const { rows, w, h } = pictures[name] ?? pictures.star;
  const [x0, y0] = [cx - (w >> 1), cy - (h >> 1)];
  const on = (x, y) => rows[y]?.[x] !== undefined && rows[y][x] !== ".";
  if (rim) for (let y = -1; y <= h; y += 1) for (let x = -1; x <= w; x += 1) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) s.px(x0 + x, y0 + y, rim);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < rows[y].length; x += 1) if (on(x, y)) s.px(x0 + x, y0 + y, INKS[rows[y][x]]);
}

/** A way out: its sign on a coloured badge of 15 × 15, its middle at (cx, cy). */
export function paintWay(s, kind, cx, cy, { chosen = false } = {}) {
  const color = WAY_COLORS[kind] ?? WAY_COLORS.road;
  const [x, y] = [cx - 7, cy - 7];
  s.rect(x + 1, y - 1, 13, 17, OUTLINE);
  s.rect(x - 1, y + 1, 17, 13, OUTLINE);
  s.rect(x, y, 15, 15, chosen ? "#ffffff" : "#ffcf4d");
  s.rect(x + 1, y + 1, 13, 13, color);
  for (const [px, py] of [[0, 0], [14, 0], [0, 14], [14, 14]]) s.px(x + px, y + py, OUTLINE);
  paintSign(s, WAY_SIGNS[kind] ?? "road", cx, cy, { rim: kind === "portal" ? null : OUTLINE });
}
export const SIGN_NAMES = Object.keys(pictures);

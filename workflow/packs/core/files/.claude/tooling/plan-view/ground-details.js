// Loxper city: what lies on the ground and what's painted on it. Tufts and stones, puddles and gratings, the marks of a
// street, the railway's sleepers and rails, the workshops' plots. Everything draws through a pen (city-ground.js) that takes
// world pixels and knows the surface under them. Pure.

import { SITE, SURFACE } from "./city-kit.js";
import { mix, OUTLINE, shade } from "./world-art.js";
import { BAYER, BLACK, NEIGHBOURS, P, blend, hash8, smooth, tones } from "./pixel-kit.js";
import { between, CODES } from "./ground-facts.js";
import { WHITE } from "./ground-water.js";

const { GROUND, ROAD, WALK, PLAZA, PARK, WATER, LOT, ALLEY, BRIDGE, CROSSING, CLIFF, SITE: SLAB, EDGE, BEACH, HIGH, SNOWCAP, RAIL, FIELD, GARDEN, PATH } = SURFACE;
const flags = (...codes) => {
  const list = new Uint8Array(CODES);
  for (const c of codes) list[c] = 1;
  return list;
};
export const RAISED = flags(WALK, PLAZA);
export const DRIVEN = flags(ROAD, CROSSING, BRIDGE);
// earth, grass, snow: no kerb between two of them
export const SOFT = flags(GROUND, PARK, LOT, ALLEY, EDGE, BEACH, HIGH, SNOWCAP, FIELD, GARDEN, PATH);

// ---------------------------------------------------------------- small flat things on the ground

// ASCII pictures: "." is nothing, every other character a colour of that environment's list. Shared letters:
// k outline-dark, d ground dark, l ground light. Each environment has what lies around there.
const DECALS = {
  meadow: {
    colors: { r: "#e2443f", y: "#ffcf4d", w: "#fff6dc", v: "#b9a7d9", s: "#9aa0a8", t: "#c9ced4", b: "#b5742f", g: "#3a6f2c", h: "#8cc665" },
    ground: [
      ["l..l", ".ll.", ".d.."],
      ["..l..", "l.l.l", ".lll.", "..d.."],
      [".w...", "wyw.w", ".w.wy", ".g..g"],
      ["r..r.", "g.rg.", "..g.."],
      [".ts.", "tsss", "dddd"],
      ["h.h.h", ".hgh.", "hghgh", "..d.."],
      [".rw.", "rrwr", ".ww.", ".dd."],
      ["l.l....", ".d..l.l", ".....d."],
    ],
    park: [["y.y", ".g."], [".w.", "wyw", ".w."], ["v.v.v", "gvgvg", ".g.g."], ["r.y.r", ".g.g.", "g...."], ["l..l", ".dd."]],
    lot: [["bbb", ".d."], ["b....", ".bb..", "...bb"], [".ts", "ddd"], ["b.b", ".b."]],
  },
  sand: {
    colors: { s: "#a8875a", t: "#f4dfb0", w: "#f8ecd0", c: "#5f8f4a", e: "#3f6b34", b: "#8f6a3c", o: "#c8663a", p: "#e08fa0" },
    ground: [
      [".tt.", "tsss", ".ddd"],
      ["ts..", "dd.ts", "...dd"],
      [".www...", "wkwkw..", ".wwwwww", "..w.w.w"],
      ["b..b.b", ".bb.b.", "..bb..", "..dd.."],
      ["..p..", "c.c..", "ecc.c", ".eccc", "..ee.", ".dddd"],
      ["llll....", "...dllll", "......dd"],
      [".oo.", "o.do", ".dd."],
      ["d..d..", ".dd.dd", "..d..."],
    ],
    park: [["l.l.l", ".ccc.", "..e.."], ["c.c", ".e."], [".p.", "pcp", ".e."], ["ll..ll", ".d...d"]],
    lot: [["b...", ".bb.", "...b"], [".ts", "ddd"], ["o.o", ".d."]],
  },
  snow: {
    colors: { w: "#ffffff", s: "#8b95a5", t: "#b3bccb", b: "#6e5640", e: "#a9bbd0", r: "#c0392f", g: "#5f7d6a" },
    ground: [
      ["..www...", ".wwwwww.", "wwwwwwww", ".eeeeee."],
      ["ww....", "wwwww.", ".eeee."],
      ["e.e....", ".......", "...e.e.", ".......", "......e"],
      [".ww.", "wwts", "tsss", ".ee."],
      ["b..b", ".bb.", ".e.."],
      ["b.b.b", ".b.b.", "..e.."],
      ["r.r", ".g.", ".e."],
      ["ee.....", "...ee..", "......e"],
    ],
    park: [["..ww..", "wwwwww", ".eeee."], ["b.b", ".b."], ["r.r", ".g."], ["w.w", ".e."]],
    lot: [["b..", ".bb"], ["bbb.", ".bbb"], ["ee..", ".eee"], [".ts", "eee"]],
  },
  neon: {
    colors: { c: "#6ff0dc", m: "#2a8f88", p: "#ff5fa2", q: "#8f2f62", y: "#ffe07a", s: "#5b5290", n: "#14102a", w: "#b9a7d9", v: "#8b55c9" },
    ground: [
      [".c.", "mcm", "mcm", ".n."],
      ["nnnnnnnn", "ns.ns.ns", "ns.ns.ns", "nnnnnnnn"],
      ["n....nn", ".nnnn..", "......c"],
      [".y.", "y.y"],
      ["s.w.", ".n.s"],
      ["ppp.p", "..p.p", "ppp.p"],
      ["c.....", "m.c...", ".mm.mc"],
      ["..v..", ".vvv.", "v.n.v"],
      ["wwww", "wsn.", "nnnn"],
    ],
    park: [[".c.", "mcm", ".m."], ["p.p", ".q.", ".m."], ["m..m", ".mm."], [".v.v", "vv.v", ".mm."]],
    lot: [["n..n", ".nn."], ["nnnnn", "....c"], ["y.y.y", ".y.y."], ["s.s", ".n."]],
  },
  rust: {
    colors: { a: "#aab1ba", m: "#6b7079", n: "#3a3f47", o: "#c96a30", u: "#8f4a1c", y: "#ffcf4d", b: "#2b1c12", w: "#a08a4a" },
    ground: [
      [".aa.", "am.m", "m..m", ".mm."],
      ["ooooo.", "uooouu", ".uuuu."],
      ["aaaaaaa", "mmmmmmm", "nnnnnnn"],
      [".bbbb...", "bbbbbbb.", ".bbbbbbb", "..bbb..."],
      ["aa", "am", ".n"],
      ["w.w.w", ".w.w.", "..b.."],
      ["n.n.", ".n.n", "n..n"],
      ["oo...", "uoo.a", ".uu.m"],
      ["y.y.y", "bybyb"],
    ],
    park: [["w..w", ".ww.", ".b.."], ["w.w.w", ".www.", "..b.."], ["oo.", "uuo"], ["aa", "mn"]],
    lot: [["aa", "am"], [".bbb.", "bbbbb", ".bbb."], ["oo..", ".uuo"], ["n.n", ".n."]],
  },
  harbor: {
    colors: { r: "#c8a46a", q: "#8f6f3f", w: "#f2f7f8", o: "#ff9a1a", s: "#6b757a", g: "#5f8f56", h: "#8cb878", t: "#4c565c", b: "#2f5fb3", y: "#ffcf4d" },
    ground: [
      [".rrrr.", "rqqqqr", "rq..qr", "rqqqqr", ".rrrr.", "..qq.."],
      ["g.h", ".g."],
      ["h....g", ".gh.g.", "...g.."],
      [".ww.", "wwww", "w.w.", ".s.."],
      ["o.o", ".o.", "ooo", "o.o"],
      ["tttttt.", "ttttttt", ".tttttt"],
      ["w.wwww.w", "wwswwsww", "w.wwww.."],
      ["y.y.y", ".y.y."],
      ["....rr", "rrrr..", ".qqqqq"],
    ],
    park: [["w.w", ".g."], ["y.y.y", "ghghg"], ["l..l", ".dd."], [".w.", "wyw", ".w."]],
    lot: [["r...", ".rrr"], ["ttt", ".tt"], [".ww", "ww."], ["rr.rr", ".qqq."]],
  },
  orbit: {
    colors: { w: "#c3c7d3", n: "#5a5e6c", m: "#6d717e", c: "#8fe3ff", b: "#3d7bd9", v: "#8b6fe0", u: "#5c46a0", o: "#f08a3c" },
    ground: [
      ["..nnnnn...", ".nnnnnnnn.", "nnmmmmmnnw", "nmmmmmmmmw", ".mmmmmmmww", "..wwwwww.."],
      [".nnn.", "nnnnw", "nmmmw", ".www."],
      [".nn.", "nmmw", ".ww."],
      [".ww.", "wwmm", "mmnn", ".nn."],
      ["nn..nn...", "nn..nn...", ".........", "...nn..nn", "...nn..nn"],
      ["..v..", ".vvu.", "vvuuu", ".nnn."],
      ["n.n.n.n.n", ".........", "n.n.n.n.n"],
      ["o......", "ob.....", ".bbbb.b"],
    ],
    park: [["c.c", ".m."], ["v.v", ".u."], ["l..l", ".dd."], ["o.o.o", ".d.d."]],
    lot: [["n.n.n", ".n.n."], [".ww", "mmn"], ["oo", "nn"], ["b....", ".bbbb"]],
  },
  cave: {
    colors: { s: "#7a6a86", t: "#a592b4", c: "#5fe0d0", m: "#2f8f88", w: "#d8fff6", o: "#c98a3a", y: "#ffd28a", b: "#8a7a68", e: "#5a4a40", r: "#b0622e" },
    ground: [
      [".ts.", "tsss", ".ddd"],
      ["ts..ts", "ss..dd", "d....."],
      ["..c..", ".cmc.", ".cmm.", "cmmmc", ".ddd."],
      [".oo...", "oyoo..", ".b..o.", ".b..b."],
      ["....t...", "..tsss..", ".sssssd.", "..dddd.."],
      ["b..bb", ".bb.b", "..d.."],
      ["d..d...", ".dd.dd.", "...d..d"],
      ["o..", ".y.", "..o"],
      [".w.", "cmc", ".b."],
    ],
    park: [[".c.", "cwc", ".b."], ["c.c", ".m."], [".oo.", "oyyo", ".bb."], ["m.m.m", ".mcm.", "..m.."]],
    lot: [["b..", ".bb"], [".ts", "ddd"], ["ee.e", ".ee."], ["r.r", ".d."]],
  },
  rift: {
    colors: { p: "#ff8ad8", q: "#c2559e", c: "#8affea", t: "#3fd6c8", w: "#ffffff", v: "#c9a8f4", u: "#8a62d0", y: "#ffcf4d" },
    ground: [
      ["..w..", ".wvu.", ".vuu.", "vvuuu", ".ddd."],
      ["w..", "vu.", "vu.", "ddd"],
      ["c...c", ".t.t.", "..t..", "..d.."],
      [".y.", "ywy", ".y.", "...", ".d."],
      ["p.p.", ".q.p", ".qq.", "..d."],
      ["..vvvv..", ".v....v.", "v......v", ".v....v.", "..vvvv.."],
      ["v.v", ".u.", "v.v"],
      ["wc..", "ttc.", ".ddd"],
    ],
    park: [["p.p", ".q."], [".w.", "wyw", ".w."], ["c.c.c", ".c.c."], ["v.v", ".v."]],
    lot: [["v.v", ".u."], ["w..", ".vv"], ["y", "d"]],
  },
};

// Out in the country, the same letters: what the tide leaves, what lies up in the hills.
const FARTHER = {
  meadow: {
    colors: { s: "#8d897e", t: "#c4c0b2", w: "#fff6ea", o: "#e8895a", b: "#8a6238", k: "#5d5a50", g: "#4f7f38", v: "#b06fc0", d: "#a08a5c" },
    beach: [[".w.", "wtw", "ddd"], ["o.o", ".o.", "o.o"], ["bbbbb.", "...bbb", ".dddd."], ["w.", ".w"], [".ts", "tss", "ddd"], [".g..g", "gg.g.", ".ggg."]],
    high: [[".tt.", "tsss", "kkkk"], ["v.v.v", "gvgvg", ".ggg."], ["g.g", ".g."], ["tts...", "ssskts", "kk.kkk"], ["w.w", ".g."]],
  },
  sand: {
    colors: { s: "#a87a4c", t: "#efd0a0", w: "#ffffff", o: "#e8705a", b: "#8a5f38", k: "#7a4a2c", g: "#7a8f4a", p: "#f0a8b8", d: "#b8986a" },
    beach: [[".p.", "pwp", "ddd"], ["o.o", ".o.", "o.o"], ["w.w", ".t."], ["bbbb..", "..bbbb", ".ddddd"], [".tw", "tts", "ddd"]],
    high: [[".tt.", "tsss", "kkkk"], ["ts..t", "kk.ts", "...kk"], ["g.g", ".g.", ".k."], ["....tt", ".ttsss", "ssskkk", "kkk..."]],
  },
  snow: {
    colors: { s: "#66758b", t: "#a9b7c9", w: "#ffffff", b: "#6e5640", k: "#46546a", g: "#5f7d6a", d: "#98a6b6", i: "#cfe6f5" },
    beach: [[".ts", "tss", "ddd"], ["iww", ".iw", ".dd"], ["bbbb", ".bb."], ["t..t", ".d.."]],
    high: [[".ww.", "wtss", "kkkk"], ["ts..w", "kk.ts", "...kk"], ["g.g", ".g."], ["..ww...", ".wtsss.", "tsskkkk", "kkk...."]],
  },
  neon: {
    colors: { s: "#3a3570", t: "#6a62b0", c: "#6ff0dc", p: "#ff5fa2", k: "#14112a", y: "#ffe07a", d: "#1d1a3a" },
    beach: [["t.t", ".s."], ["ccc", "s.s"], ["ssss", "tttt", "kkkk"], [".p.", "pkp"]],
    high: [["tttt", "ssss", "kkkk"], [".c.", "csc", "kkk"], ["y", "k"], ["ts.t", "kkkk"]],
  },
  rust: {
    colors: { s: "#5f4a3b", t: "#93765c", o: "#c96a30", k: "#2e211a", a: "#8b919b", d: "#3f2c1e", w: "#c9a06a" },
    beach: [["oo.o", ".ook"], ["aaa", "akk"], [".ts", "sss", "ddd"], ["d.d.d", ".ddd."]],
    high: [[".tt.", "tsss", "kkkk"], ["oo..", "sook", "kkkk"], ["w.w.w", ".w.w.", "..k.."], ["ts..t", "kk.ts", "...kk"]],
  },
  harbor: {
    colors: { s: "#677272", t: "#b4bfbd", w: "#ffffff", o: "#ff9a5a", b: "#8a6b45", k: "#46504f", g: "#4f7f56", d: "#a99c7a", p: "#f0c0c8" },
    beach: [[".w.", "wpw", "ddd"], ["o.o", ".o.", "o.o"], ["bbbbb..", "..bbbbb", ".ddddd."], ["g.g.g", ".gg.."], ["w.", ".w"], [".ts", "tss", "ddd"]],
    high: [[".tt.", "tsss", "kkkk"], ["g.g", ".g."], ["w.w", ".g."], ["ts..t", "kk.ts", "...kk"], ["o.o.o", "gogog"]],
  },
  orbit: {
    colors: { s: "#6d7180", t: "#c3c7d3", v: "#a88be8", u: "#6a54ae", k: "#3f4350", w: "#f0f2f7", d: "#565a68" },
    beach: [["v.v", ".u."], [".ts", "tss", "ddd"], ["vvv.", ".uvv"], ["w.", ".v"]],
    high: [[".tt.", "tsss", "kkkk"], [".kkk.", "kssst", "ksssw", ".ttt."], ["ts..t", "kk.ts", "...kk"], ["w.", ".k"]],
  },
  cave: {
    colors: { s: "#5a5068", t: "#8f82a0", c: "#5fe0d0", m: "#2f8f88", w: "#d8fff6", o: "#c98a3a", k: "#1b1622", d: "#2a2333" },
    beach: [["c.c", ".m."], [".ts", "tss", "ddd"], [".c.", "cwc", ".m."], ["m.m", "mcm", ".m."]],
    high: [[".tt.", "tsss", "kkkk"], ["..t..", ".tst.", ".tss.", "tssss", ".kkk."], ["c.c", "mcm", "kkk"], ["ts..t", "kk.ts", "...kk"], [".oo.", "o..o"]],
  },
  rift: {
    colors: { v: "#c9a8f4", u: "#8a62d0", w: "#ffffff", p: "#ff8ad8", c: "#8affea", y: "#ffcf4d", k: "#3a2270", d: "#4f3494" },
    beach: [["w.", "vu", "dd"], [".c.", "cwc", ".d."], ["v.v", ".u."], ["p.p", ".p."]],
    high: [["..w..", ".wvu.", "vvuuu", "kkkkk"], [".y.", "ywy", ".y."], ["c.c", "vcv", "kkk"], ["w..w.", "vuvu.", "kkkkk"]],
  },
};

const decalCache = new Map();
// A list of [dx, dy, packed colour] per picture, centred.
function decalsOf(biome, where) {
  const key = `${biome.name}:${where}`;
  let list = decalCache.get(key);
  if (list) return list;
  const set = where === "beach" || where === "high" ? FARTHER[biome.name] : DECALS[biome.name];
  const base = where === "park" ? biome.park : where === "lot" ? biome.dirt : biome.ground;
  const colors = { ...set.colors, k: OUTLINE, d: where === "lot" ? shade(base[1], -0.22) : mix(base[2], "#000000", 0.12), l: base[3] ?? base[0] };
  list = set[where].map((rows) => {
    const cells = [];
    const width = Math.max(...rows.map((r) => r.length));
    rows.forEach((row, y) => [...row].forEach((ch, x) => colors[ch] && cells.push([x - (width >> 1), y - (rows.length >> 1), P(colors[ch])])));
    return cells;
  });
  decalCache.set(key, list);
  return list;
}

// Walks the cells of a grid that can reach this piece: fn(x, y, a, b) with a point inside the cell and two hashes.
function cells(pen, size, reach, salt, fn) {
  const gx0 = Math.floor((pen.x0 - reach) / size);
  const gx1 = Math.floor((pen.x0 + pen.w + reach) / size);
  const gy0 = Math.floor((pen.y0 - reach) / size);
  const gy1 = Math.floor((pen.y0 + pen.h + reach) / size);
  for (let gy = gy0; gy <= gy1; gy += 1)
    for (let gx = gx0; gx <= gx1; gx += 1) {
      const a = hash8(gx, gy, pen.seed + salt);
      const b = hash8(gy, gx, pen.seed + salt + 1);
      const jx = hash8(gx, gy, pen.seed + salt + 2);
      const jy = hash8(gx, gy, pen.seed + salt + 3);
      fn(gx * size + Math.floor((jx * size) / 256), gy * size + Math.floor((jy * size) / 256), a, b);
    }
}
const stamp = (pen, list, x, y) => {
  for (const [dx, dy, color] of list) pen.px(x + dx, y + dy, color);
};
const sameAround = (pen, x, y, reach, c) => pen.at(x, y) === c && pen.at(x - reach, y) === c && pen.at(x + reach, y) === c && pen.at(x, y - reach) === c && pen.at(x, y + reach) === c;

// ---------------------------------------------------------------- what's painted along a street, and the railway

// rut: how dark where the wheels go · rails: the tram's, let into the street · line: the middle, dashes of `on` px with `off`
// between them · edge: a line along both sides · stop: the bar one waits behind, `arrow` the sign before it.
const MARKS = {
  meadow: { rut: 0.13 },
  sand: { rut: 0.15 },
  snow: { rut: 0.2 },
  neon: { rut: 0, line: { on: 14, off: 10, color: "#6ff0dc", halo: 0.3 }, edge: { color: "#ff5fa2", halo: 0.26 }, stop: "#d8f6ff", arrow: "#8fe9ff" },
  rust: { rut: 0, rails: true, stop: "#a88a5c" },
  harbor: { rut: 0.1, line: { on: 12, off: 10, color: "#e9c04a", halo: 0 }, edge: { color: "#d8dedd", halo: 0 }, stop: "#e8edec", arrow: "#e8edec" },
  orbit: { rut: 0, line: { on: 3, off: 13, color: "#8fe3ff", halo: 0.34 }, stop: "#f08a3c", arrow: "#8fe3ff" },
  cave: { rut: 0.2 },
  rift: { rut: 0, line: { on: 6, off: 12, color: "#ff8ad8", halo: 0.3 }, edge: { color: "#3fd6c8", halo: 0.22 } },
};
const IRONWAY = tones("#3a3f47", "#9aa0a8", "#2a1c12");

// Every point of a line that can be seen here: fn(i).
function along(pen, line, margin, fn) {
  for (const part of line.parts) {
    if (part.x1 < pen.x0 - margin || part.y1 < pen.y0 - margin || part.x0 > pen.x0 + pen.w + margin || part.y0 > pen.y0 + pen.h + margin) continue;
    for (let i = part.from; i < part.to; i += 1) if (line.x[i] > pen.x0 - margin && line.y[i] > pen.y0 - margin && line.x[i] < pen.x0 + pen.w + margin && line.y[i] < pen.y0 + pen.h + margin) fn(i);
  }
}

export function paintStreetMarks(pen) {
  const { facts, look } = pen;
  const style = MARKS[facts.biome.name];
  let lx = 0;
  let ly = 0;
  // the pixel `off` to the right of point i, when it's street
  const onRoad = (line, i, off) => {
    lx = Math.floor(line.x[i] + line.nx[i] * off);
    ly = Math.floor(line.y[i] + line.ny[i] * off);
    return pen.at(lx, ly) === ROAD;
  };
  const glow = (line, i, off, color, halo) => {
    if (!onRoad(line, i, off)) return;
    if (hash8(lx, ly, 9) > 22) pen.px(lx, ly, color);
    if (!halo) return;
    for (const [d, k] of [[-2, 0.4], [-1, 1], [1, 1], [2, 0.4]]) if (onRoad(line, i, off + d)) pen.wash(lx, ly, color, halo * k);
  };
  for (const line of facts.lines) {
    const wide = line.width >= 44;
    const half = line.width / 2;
    const middle = style.line && wide ? P(style.line.color) : 0;
    const side = style.edge && wide ? P(style.edge.color) : 0;
    const wheels = wide ? [-half + 11, -half + 21, half - 21, half - 11] : [-4, 4];
    along(pen, line, half + 8, (i) => {
      const open = line.open[i];
      if (style.rut) for (const off of wheels) if (onRoad(line, i, off + Math.sin(i / 47) * 1.3) && hash8(i >> 2, off, 3) > 60) pen.wash(lx, ly, look.soot, style.rut * (open ? 1 : 0.6));
      if (style.rails && wide) {
        // the tram runs in the middle of the street
        for (const off of [-6, 6]) if (onRoad(line, i, off)) {
          pen.px(lx, ly, IRONWAY[1]);
          if (onRoad(line, i, off + 1)) pen.px(lx, ly, IRONWAY[0]);
        }
        if (i % 7 < 2) for (let off = -9; off <= 9; off += 1) if (Math.abs(Math.abs(off) - 6) > 1 && onRoad(line, i, off)) pen.wash(lx, ly, IRONWAY[2], 0.55);
      }
      if (!open) return;
      if (middle && i % (style.line.on + style.line.off) < style.line.on) {
        glow(line, i, 0, middle, style.line.halo);
        if (style.line.on > 5 && onRoad(line, i, 1)) pen.px(lx, ly, middle);
      }
      if (side) for (const off of [-half + 4, half - 4]) glow(line, i, off, side, style.edge.halo);
    });
    if (!style.stop || !wide) continue;
    // where one waits, and which way one goes
    for (const { at, way, long } of line.stops) {
      if (!pen.near(line.x[at] - 80, line.y[at] - 80, 160, 160)) continue;
      const bar = P(style.stop);
      for (let i = Math.max(0, at - 1); i <= Math.min(line.n - 1, at + 1); i += 1) for (let off = 3; off < half - 5; off += 0.5) if (onRoad(line, i, off * way) && hash8(lx, ly, 13) > 26) pen.px(lx, ly, bar);
      if (!style.arrow || long < 130) continue;
      const sign = P(style.arrow);
      const lane = (half / 2) * way;
      for (let k = 0; k < 19; k += 1) {
        const i = at - way * (12 + k);
        if (i < 0 || i >= line.n) break;
        const reach = k < 7 ? k * 0.75 + 0.5 : 1;
        for (let off = -reach; off <= reach; off += 0.5) if (onRoad(line, i, lane + off) && hash8(lx, ly, 14) > 30) pen.px(lx, ly, sign);
      }
    }
  }
}

// The railway: sleepers across the bed, two rails that shine; over a street they're let into it.
const SLEEPERS = {
  meadow: ["#6b4a30", "#8a6442", "#3f2a1a"], sand: ["#7a5636", "#987048", "#54381f"], snow: ["#5a4636", "#8a7462", "#3a2c22"], neon: ["#3a3a66", "#5658a0", "#14142a"], rust: ["#33241a", "#4f3a2a", "#1c120c"],
  harbor: ["#6b5640", "#8a7256", "#40321f"], orbit: ["#c3c8d6", "#e8ebf2", "#6a6f80"], cave: ["#54402e", "#745a42", "#2a1e16"], rift: ["#e4d8fb", "#ffffff", "#7a5cb8"],
};
const RAILS = {
  neon: ["#c8ffff", "#3f9ab0", "#101026"], orbit: ["#ffffff", "#8fb4d8", "#3f4350"], rift: ["#fff4c0", "#e0a83a", "#5a3c94"], rust: ["#c9ad92", "#8a5a3c", "#1c120c"],
};
const RAILS_PLAIN = ["#d8dde4", "#8b929c", "#2f2a2a"];
// A street over the rails: planks along the track, worn light in the middle.
function paintBoards(pen, boarded, [dark, plain, light]) {
  for (let y = pen.y0; y < pen.y0 + pen.h; y += 1)
    for (let x = pen.x0; x < pen.x0 + pen.w; x += 1) {
      const way = boarded(x, y);
      if (!way || pen.at(x, y) !== RAIL) continue;
      const [along_, across] = way === 1 ? [x, y] : [y, x];
      const board = Math.floor(across / 5);
      const inBoard = across - board * 5;
      const cut = (along_ + (hash8(board, 7, pen.seed) & 31)) % 32;
      const h = hash8(along_ >> 2, across, pen.seed + 17);
      pen.px(x, y, inBoard === 4 || cut === 0 ? dark : inBoard === 0 || h > 214 ? light : h < 26 ? dark : plain);
    }
}
const BUFFER = tones("#d8453a", "#f6ecd8");
export function paintRails(pen) {
  const { facts } = pen;
  if (!facts.rails.length) return;
  const name = facts.biome.name;
  const [wood, woodLight, woodDark] = tones(...SLEEPERS[name]);
  const [shine, steel, under] = tones(...(RAILS[name] ?? RAILS_PLAIN));
  const boarded = (x, y) => facts.boards?.[Math.floor(y / 16) * facts.w + Math.floor(x / 16)] ?? 0;
  if (facts.boards) paintBoards(pen, boarded, [woodDark, wood, woodLight]);
  const put = (line, i, off, color, bedOnly = false) => {
    const x = Math.floor(line.x[i] + line.nx[i] * off);
    const y = Math.floor(line.y[i] + line.ny[i] * off);
    if (bedOnly && facts.boards && boarded(x, y)) return;
    const c = pen.at(x, y);
    if (c === RAIL || (!bedOnly && (DRIVEN[c] || c === PATH || RAISED[c]))) pen.px(x, y, color);
  };
  for (const line of facts.rails) {
    along(pen, line, 24, (i) => {
      const k = i % 9;
      if (k < 4) for (let off = -11; off <= 11; off += 0.5) put(line, i, off, k === 0 ? woodLight : k === 3 ? woodDark : hash8(i >> 2, Math.round(off) >> 2, 15) > 200 ? woodLight : wood, true);
    });
    along(pen, line, 24, (i) => {
      for (const off of [-7, 6]) {
        put(line, i, off, shine);
        put(line, i, off + 1, steel);
        put(line, i, off + 2, under);
      }
    });
    // where the track ends, a buffer stop: a beam in red and white on two posts
    for (const [i, way] of [[0, 1], [line.n - 1, -1]]) {
      const [x, y] = [line.x[i], line.y[i]];
      if (x < 8 || y < 8 || x > facts.w * 16 - 8 || y > facts.h * 16 - 8 || !pen.near(x - 24, y - 24, 48, 48)) continue;
      const [ax, ay] = [line.ny[i] * way, -line.nx[i] * way];
      for (let deep = 0; deep < 9; deep += 0.5) for (let off = -11; off <= 11; off += 0.5) {
        const [px, py] = [Math.floor(x + line.nx[i] * off + ax * deep), Math.floor(y + line.ny[i] * off + ay * deep)];
        const post = deep > 5 && Math.abs(Math.abs(off) - 6) < 1.6;
        if (deep > 5 && !post) continue;
        const rim = deep < 1 || (deep > 4 && !post) || Math.abs(off) > 10;
        pen.px(px, py, rim ? P(OUTLINE) : post ? steel : (Math.floor((off + 11) / 4) & 1) === 0 ? BUFFER[0] : BUFFER[1]);
      }
    }
  }
}

// ---------------------------------------------------------------- things on the ground

const DECAL_CHANCE = { meadow: 158, sand: 104, snow: 100, neon: 90, rust: 128, harbor: 74, orbit: 118, cave: 132, rift: 124 };

// The parks' footpaths: trodden earth, gravel, lit slabs.
const TROD = { meadow: "#b89a68", sand: "#dcc08a", snow: "#b9c6d6", neon: "#33507a", rust: "#8f6c48", harbor: "#cdc4a8", orbit: "#c3c8d4", cave: "#7d6a58", rift: "#d8ccf4" };
function paintFootpaths(pen) {
  const { facts, look, seed } = pen;
  const name = facts.biome.name;
  const color = P(TROD[name]);
  for (const path of facts.paths) {
    if (!pen.near(path.x0 - 8, path.y0 - 8, path.w + 16, path.h + 16)) continue;
    const dots = new Set(); // every pixel once, however often the line passes it
    for (const line of [path.points, path.way]) for (let i = 0; i + 1 < line.length; i += 1) {
      const [[ax, ay], [bx, by]] = [line[i], line[i + 1]];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 1.5);
      for (let k = 0; k <= steps; k += 1) {
        const x = ax + ((bx - ax) * k) / steps;
        const y = ay + ((by - ay) * k) / steps;
        if (!pen.near(x - 5, y - 5, 10, 10)) continue;
        for (let dy = -4; dy <= 4; dy += 1) for (let dx = -4; dx <= 4; dx += 1) {
          const [px, py] = [Math.floor(x) + dx, Math.floor(y) + dy];
          if ((px + 0.5 - x) ** 2 + (py + 0.5 - y) ** 2 < 7 + smooth(px, py, 6, seed + 91) * 9 && pen.near(px, py, 1, 1)) dots.add(py * 65536 + px);
        }
      }
    }
    for (const at of dots) {
      const y = Math.floor(at / 65536);
      const x = at - y * 65536;
      if (pen.at(x, y) !== PARK) continue;
      const n = hash8(x, y, seed + 92);
      pen.wash(x, y, color, n > 200 ? 0.62 : 0.84);
      if (n < 9) pen.wash(x, y, look.parkEdge, 0.5);
    }
  }
}

// A river's first yards: out of a hole in the rock and down its face, white where it lands.
function paintSprings(pen) {
  const { facts, look, seed } = pen;
  for (const { x, y, wide } of facts.springs) {
    if (!pen.near(x - 48, y - 110, 96, 150)) continue;
    const [deep, light] = [P(mix(facts.biome.water[0], facts.biome.name === "rust" ? "#2a2419" : "#1d4f86", 0.25)), P(facts.biome.water[1])];
    const cave = look.land.rock[0];
    // the foot of the rock under each column, then its brink above
    const foots = [];
    for (let dx = -wide - 3; dx <= wide + 3; dx += 1) {
      let foot = y + 40;
      while (foot > y - 40 && !(pen.at(x + dx, foot) === WATER && pen.at(x + dx, foot - 1) === CLIFF)) foot -= 1;
      foots.push(foot > y - 40 ? foot : null);
    }
    const known = foots.filter((foot) => foot !== null);
    if (known.length < wide) continue;
    let brink = Math.min(...known) - 1;
    while (brink > y - 100 && pen.at(x, brink) === CLIFF) brink -= 1;
    const mouth = brink + 9; // the top of the hole
    foots.forEach((foot, k) => {
      if (foot === null) return;
      const dx = k - wide - 3;
      const round = Math.abs(dx) / (wide + 3);
      const top = mouth + Math.round(round ** 2.4 * 12);
      for (let py = top; py < foot + 5; py += 1) {
        if (py < foot && pen.at(x + dx, py) !== CLIFF) continue;
        const fall = Math.abs(dx) <= wide;
        if (py < mouth + 9 || !fall) {
          if (py < foot) pen.px(x + dx, py, py < top + 1 ? cave : BLACK);
          continue;
        }
        const strand = hash8(x + dx + Math.round(Math.sin(py * 0.16 + dx) * 0.7), (py + hash8(dx, 3, seed) * 3) >> 3, seed + 91);
        const near = foot - py;
        pen.px(x + dx, py, near < 3 + (hash8(dx, 5, seed) & 3) ? WHITE : strand > 200 ? WHITE : strand > 120 ? light : strand > 40 ? blend(deep, light, 0.5) : deep);
      }
    });
    // foam and rings where it lands
    for (let dy = -3; dy < 15; dy += 1) for (let dx = -wide - 12; dx <= wide + 12; dx += 1) {
      const foot = foots[dx + wide + 3] ?? known[dx < 0 ? 0 : known.length - 1];
      const [px, py] = [x + dx, foot + 4 + dy];
      if (pen.at(px, py) !== WATER) continue;
      const d = Math.hypot(dx / (wide + 9), dy / 12);
      const h = hash8(px >> 1, py >> 1, seed + 93) / 255;
      if (d < 1 && h > 0.25 + d * 0.72) pen.px(px, py, h > 0.6 + d * 0.3 ? WHITE : light);
    }
  }
}

export function paintGroundDetails(pen) {
  paintFootpaths(pen);
  if (pen.facts.springs.length) paintSprings(pen);
  const { facts, look, seed } = pen;
  const { has } = facts;
  const name = facts.biome.name;
  const sets = Object.fromEntries(["ground", "park", "lot", "beach", "high"].map((where) => [where, decalsOf(facts.biome, where)]));
  const night = name === "neon";
  const built = night || name === "harbor" || name === "rust";
  const wild = (x, y) => facts.paved && pen.at(x, y) === GROUND && between(facts, facts.paved, x, y) > 2.4;
  // puddles and patches first: things lie on them
  if (built || name === "cave") cells(pen, night ? 58 : 72, 26, 201, (x, y, a, b) => {
    const c = pen.at(x, y);
    const wet = night ? 120 : name === "cave" ? 96 : 76;
    if (a < wet && !(b & 1 && wild(x, y)) && (c === ROAD || c === ALLEY || c === GROUND) && sameAround(pen, x, y, 7, c)) paintPuddle(pen, x, y, (night ? 9 : 7) + (b & 7), (night ? 4 : 3) + (b >> 6), c, b);
    if (built && a > 200 && c === ROAD) paintPatch(pen, x, y, 8 + (b & 7), 5 + (b >> 6), c);
  });
  if (built || name === "orbit") cells(pen, 84, 20, 231, (x, y, a, b) => {
    const c = pen.at(x, y);
    if (a < 110 && !wild(x, y) && (c === ROAD || c === GROUND || c === SLAB)) paintCrack(pen, x, y, c, b);
  });
  // tufts, stones, flowers, bolts: a few, never on a border. Out in the country the same few keep together, so one
  // meadow is full of poppies and the next of daisies.
  cells(pen, 25, 16, 261, (x, y, a, b) => {
    const c = pen.at(x, y);
    if (c === GROUND) {
      if (a >= DECAL_CHANCE[name] || !sameAround(pen, x, y, 6, GROUND)) return;
      if (facts.paved && between(facts, facts.paved, x, y) > 4.4) return void stamp(pen, sets.high[b % sets.high.length], x, y);
      const part = Math.floor(smooth(x, y, 210, seed + 47) * 7);
      stamp(pen, sets.ground[(b < 150 ? part + (b % 3) : b) % sets.ground.length], x, y);
    } else if (c === PARK && a < 128 && sameAround(pen, x, y, 5, PARK)) stamp(pen, sets.park[b % sets.park.length], x, y);
    else if ((c === LOT || c === ALLEY) && a < 84 && sameAround(pen, x, y, 5, c)) stamp(pen, sets.lot[b % sets.lot.length], x, y);
    else if (c === BEACH && a < 92 && sameAround(pen, x, y, 5, BEACH)) stamp(pen, sets.beach[b % sets.beach.length], x, y);
    else if ((c === HIGH || c === SNOWCAP) && a < (c === HIGH ? 130 : 40) && sameAround(pen, x, y, 6, c)) stamp(pen, sets.high[b % sets.high.length], x, y);
  });
  // slabs of rock lie flat in the hills
  if (has[HIGH] || has[SNOWCAP]) cells(pen, 41, 24, 421, (x, y, a, b) => {
    const c = pen.at(x, y);
    if ((c !== HIGH && c !== SNOWCAP) || a > (c === HIGH ? 150 : 84)) return;
    paintSlab(pen, x, y, 4 + (b & 7), 3 + (b >> 6), c);
    if (b & 8) paintSlab(pen, x + 9 + (a & 3), y + 4, 3 + (a & 3), 2 + (a & 1), c);
  });
  // grass blades: short light and dark strokes that make a lawn read as grass
  if (name === "meadow" || name === "harbor") cells(pen, 9, 3, 291, (x, y, a) => {
    if (a > 130) return;
    const c = pen.at(x, y);
    if ((c !== GROUND && c !== PARK && c !== HIGH) || (name === "harbor" && c === GROUND && between(facts, facts.paved, x, y) < 5)) return;
    const tint = a & 1 ? look.parkLip : look.grassEdge;
    pen.wash(x, y, tint, 0.55);
    pen.wash(x, y + 1, tint, 0.35);
    if (a & 2) pen.wash(x + 1, y + 1, tint, 0.3);
  });
  paintManholes(pen);
  if (built) paintGrates(pen);
  if (has[WATER]) paintShoreLife(pen);
  // weeds in the joints where a street meets the grass
  if (name === "meadow" || name === "harbor" || name === "sand") cells(pen, 13, 12, 321, (x, y, a, b) => {
    if (a > 150) return;
    const c = pen.at(x, y);
    if (!DRIVEN[c] && !RAISED[c]) return;
    if (c === BRIDGE || c === CROSSING) return;
    if (!SOFT[pen.at(x - 3, y)] && !SOFT[pen.at(x + 3, y)] && !SOFT[pen.at(x, y - 3)] && !SOFT[pen.at(x, y + 3)]) return;
    const tint = b & 1 ? look.parkLip : look.grassEdge;
    if (name === "sand") {
      pen.px(x, y, look.kerb[1]);
      pen.px(x + 1, y, look.kerb[0]);
      pen.px(x + 1, y + 1, look.kerb[2]);
      return;
    }
    pen.px(x, y, tint);
    pen.px(x + 2, y, tint);
    pen.px(x + 1, y + 1, look.grassEdge);
    pen.px(x + 1, y - (b & 1), tint);
  });
  // snow heaped along the cleared streets, and the paths
  if (name === "snow") cells(pen, 11, 14, 341, (x, y, a, b) => {
    if (a > 210) return;
    const c = pen.at(x, y);
    if (!SOFT[c] || c === PATH) return;
    const cleared = (at) => DRIVEN[at] || RAISED[at] || at === PATH || at === RAIL;
    if (!cleared(pen.at(x, y + 5)) && !cleared(pen.at(x, y - 4)) && !cleared(pen.at(x - 5, y)) && !cleared(pen.at(x + 5, y))) return;
    const rx = 4 + (b & 3);
    const ry = 2 + (b >> 7);
    for (let dy = -ry; dy <= ry; dy += 1)
      for (let dx = -rx; dx <= rx; dx += 1) {
        const d = (dx / (rx + 0.4)) ** 2 + (dy / (ry + 0.4)) ** 2;
        if (d > 1) continue;
        const tint = dy === ry || (dy > 0 && d > 0.7) ? HEAP[2] : dy < 0 || dx < -1 ? HEAP[0] : HEAP[1];
        pen.px(x + dx, y + dy, tint);
      }
  });
}
const HEAP = tones("#ffffff", "#eaf0f7", "#b3c4d8");

function paintSlab(pen, x, y, rx, ry, c) {
  const { rock, lip } = pen.look.land;
  const inside = (dx, dy) => (dx / rx) ** 2 + (dy / ry) ** 2 + (hash8((x + dx) >> 2, (y + dy) >> 1, 23) / 255 - 0.5) * 0.7 < 1;
  for (let dy = -ry - 1; dy <= ry + 2; dy += 1)
    for (let dx = -rx - 1; dx <= rx + 1; dx += 1) {
      if (pen.at(x + dx, y + dy) !== c) continue;
      if (!inside(dx, dy)) {
        if (inside(dx - 1, dy - 1) || inside(dx, dy - 1)) pen.wash(x + dx, y + dy, BLACK, 0.3);
        continue;
      }
      const lit = !inside(dx, dy - 1) || !inside(dx - 1, dy);
      const low = !inside(dx, dy + 1) || !inside(dx + 1, dy);
      pen.px(x + dx, y + dy, lit ? (hash8(x + dx, y, 24) > 90 ? lip : rock[4]) : low ? rock[1] : hash8((x + dx) >> 1, y + dy, 25) > 200 ? rock[2] : rock[3]);
    }
}

// Iron gratings in the street, warm air rising from some of them.
function paintGrates(pen) {
  const { facts, seed } = pen;
  const night = facts.biome.name === "neon";
  const iron = night ? tones("#0d0b1c", "#565c9c", "#8a92d8") : facts.biome.name === "rust" ? tones("#1a1210", "#6b7079", "#8b919b") : tones("#20262c", "#7f888e", "#a8b0b4");
  const steam = night ? P("#b9c4ff") : P("#e8e2d8");
  cells(pen, 108, 40, 401, (x, y, a, b) => {
    if (a > (night ? 150 : 70)) return;
    const c = pen.at(x, y);
    if ((c !== ROAD && c !== WALK && c !== GROUND) || !sameAround(pen, x, y, 9, c)) return;
    if (facts.paved && c === GROUND && between(facts, facts.paved, x, y) > 1.6) return;
    for (let dy = -3; dy <= 3; dy += 1) for (let dx = -8; dx <= 8; dx += 1) pen.px(x + dx, y + dy, Math.abs(dy) === 3 || Math.abs(dx) === 8 ? (dy === -3 || dx === -8 ? iron[2] : iron[1]) : (dx + 20) % 3 === 0 ? iron[1] : iron[0]);
    if (b > (night ? 170 : 90)) return;
    // steam: thin at the foot, wide and torn at the top
    for (let k = 0; k < 30; k += 1) {
      const wide = 5 + k * 0.32;
      const sway = Math.sin(k / 6 + a) * (k / 7);
      for (let dx = -Math.ceil(wide); dx <= wide; dx += 1) {
        const [px, py] = [Math.round(x + dx + sway), y - 1 - k];
        const much = (1 - Math.abs(dx) / wide) * (1 - k / 30) * 0.5 + (smooth(px, py + b, 7, seed + 93) - 0.55) * 0.5;
        const step = Math.floor((much + (BAYER[(py & 3) * 4 + (px & 3)] - 7.5) / 90) * 9) / 9;
        if (step > 0) pen.wash(px, py, steam, Math.min(0.34, step));
      }
    }
  });
}

// A flat pool. At night it holds the lights of the city.
function paintPuddle(pen, x, y, rx, ry, c, b) {
  const { look, facts } = pen;
  const name = facts.biome.name;
  const night = name === "neon";
  const cave = name === "cave";
  const water = night ? P("#1a2458") : name === "rust" ? P("#2a2119") : cave ? P("#1d4a56") : blend(P(facts.biome.water[0]), look.soot, 0.3);
  const color = night ? NEON_LIGHTS[b & 3] : 0;
  for (let dy = -ry - 1; dy <= ry + 1; dy += 1)
    for (let dx = -rx - 2; dx <= rx + 2; dx += 1) {
      const wob = (smooth(x + dx, y + dy, 6, pen.seed + 55) - 0.5) * 0.7;
      const d = (dx / rx) ** 2 + (dy / ry) ** 2 + wob;
      if (d > 1 || pen.at(x + dx, y + dy) !== c) continue;
      if (night) {
        // black water, flat; the lights above lie in it as broken stripes
        const off = Math.abs(dx + 0.5 - rx * 0.1);
        pen.wash(x + dx, y + dy, water, d > 0.8 ? 0.4 : 0.8);
        if (d < 0.8 && (y + dy) % 3 !== 0 && off < rx * (0.18 + 0.1 * ((y + dy) % 2)) + 1) pen.wash(x + dx, y + dy, color, off < rx * 0.14 ? 0.62 : 0.32);
        continue;
      }
      if (d > 0.78) pen.wash(x + dx, y + dy, dy < 0 ? BLACK : WHITE, dy < 0 ? 0.35 : 0.16);
      else {
        pen.wash(x + dx, y + dy, water, 0.6);
        if (cave && Math.abs(d - 0.34) < 0.09) pen.wash(x + dx, y + dy, DRIP, 0.4); // a drop has just fallen
        else if (dy === -Math.floor(ry / 2) && dx > -rx / 2 && dx < rx / 4) pen.wash(x + dx, y + dy, WHITE, 0.45);
      }
    }
}

const DRIP = P("#8af5e4");

// Mended asphalt: a darker square with a bright seam.
function paintPatch(pen, x, y, rx, ry, c) {
  for (let dy = -ry; dy <= ry; dy += 1)
    for (let dx = -rx; dx <= rx; dx += 1) {
      if (pen.at(x + dx, y + dy) !== c) continue;
      const seam = Math.abs(dx) === rx || Math.abs(dy) === ry;
      pen.wash(x + dx, y + dy, seam ? BLACK : pen.look.soot, seam ? 0.3 : 0.28);
    }
}

function paintCrack(pen, x, y, c, b) {
  let cx = x;
  let cy = y;
  const steps = 8 + (b & 15);
  for (let i = 0; i < steps; i += 1) {
    const h = hash8(x + i, y - i, pen.seed + 7);
    cx += b & 16 ? (h & 3 ? 1 : 0) : (h & 3) - 1 > 0 ? 1 : 0;
    cy += h & 4 ? 1 : h & 8 ? 0 : b & 32 ? 1 : -1;
    if (pen.at(cx, cy) !== c) return;
    pen.wash(cx, cy, BLACK, 0.4);
    if (h & 16) pen.wash(cx + 1, cy, BLACK, 0.2);
    if (!(h & 224)) pen.wash(cx, cy + 1, WHITE, 0.12);
  }
}

// Iron covers in the street, one in a while.
function paintManholes(pen) {
  const name = pen.facts.biome.name;
  if (!["neon", "harbor", "rust", "orbit"].includes(name)) return;
  const iron = name === "orbit" ? tones("#2c2f3c", "#6d7286", "#8f95aa") : name === "neon" ? tones("#14121f", "#45435a", "#5d5a78") : tones("#1e1a1c", "#5a5a60", "#7a7b82");
  for (const line of pen.facts.lines) {
    const offset = hash8(line.n, 5, pen.seed);
    for (let i = 60 + offset; i < line.n; i += 260) {
      if (!line.open[i] || !pen.near(line.x[i] - 40, line.y[i] - 40, 80, 80) || line.stops.some((stop) => Math.abs(stop.at - i) < 44)) continue;
      const side = (i >> 3) & 1 ? 1 : -1;
      const x = Math.floor(line.x[i] + (line.nx[i] * line.width * side) / 4);
      const y = Math.floor(line.y[i] + (line.ny[i] * line.width * side) / 4);
      if (!pen.near(x - 6, y - 5, 12, 10) || !sameAround(pen, x, y, 6, ROAD)) continue;
      for (let dy = -4; dy <= 4; dy += 1)
        for (let dx = -5; dx <= 5; dx += 1) {
          const d = (dx / 5.4) ** 2 + (dy / 4.4) ** 2;
          if (d > 1) continue;
          pen.px(x + dx, y + dy, d > 0.68 ? (dy > 1 ? iron[2] : iron[0]) : (dx + 20) % 3 === 0 || (dy + 20) % 3 === 0 ? iron[0] : iron[1]);
        }
    }
  }
}

// Reeds and lilies in the river, weed at the quay, lights in the canal.
function paintShoreLife(pen) {
  const { facts, look } = pen;
  const { depth, sandy } = facts;
  const name = facts.biome.name;
  const tileAt = (field, x, y) => field[Math.max(0, Math.min(facts.h - 1, Math.floor(y / 16))) * facts.w + Math.max(0, Math.min(facts.w - 1, Math.floor(x / 16)))];
  if (name === "meadow" || name === "sand") cells(pen, 15, 14, 361, (x, y, a, b) => {
    if (a >= 92 && a <= 212) return;
    if (pen.at(x, y) !== WATER || tileAt(depth, x, y) > 3 || (sandy && tileAt(sandy, x, y) < 3) || pen.at(x, y - 9) !== WATER) return;
    const deep = between(facts, depth, x, y) / 3.2;
    if (deep < 0.3 && a < 92 && pen.at(x, y + 6) !== WATER) {
      // a clump of reeds
      for (let i = 0; i < 4; i += 1) {
        const tall = 5 + ((b >> i) & 3);
        for (let k = 0; k < tall; k += 1) pen.px(x + i * 2 - 3 + (k > 4 ? (i & 1) * 1 : 0), y + 3 - k, k > tall - 3 && i % 2 === 0 ? REED[2] : REED[(i + (k >> 1)) & 1]);
      }
    } else if (name === "meadow" && deep > 0.16 && deep < 0.6 && a > 212 && sameAround(pen, x, y, 6, WATER)) {
      for (let dy = -2; dy <= 2; dy += 1) for (let dx = -3; dx <= 3; dx += 1) if ((dx / 3.4) ** 2 + (dy / 2.3) ** 2 <= 1 && !(dx > 0 && dy === 0)) pen.px(x + dx, y + dy, dy > 0 ? LILY[1] : LILY[0]);
      if (b & 1) {
        pen.px(x - 1, y - 1, LILY[2]);
        pen.px(x, y - 1, LILY[3]);
        pen.px(x, y - 2, LILY[2]);
      }
    }
  });
  // the lights of the city in the canal
  if (name === "neon") cells(pen, 17, 16, 381, (x, y, a, b) => {
    if (a > 150 || pen.at(x, y) !== WATER || tileAt(depth, x, y) > 5) return;
    const color = NEON_LIGHTS[b & 3];
    const tall = 8 + (b >> 4);
    for (let k = 0; k < tall; k += 1) {
      if (hash8(k, b, 3) < 80) continue;
      const reach = 1 + ((hash8(k, a, 4) >> 5) & 1);
      for (let dx = -reach; dx <= reach; dx += 1) if (pen.at(x + dx, y + k) === WATER && pen.at(x + dx, y + k - 9) === WATER) pen.wash(x + dx, y + k, color, 0.5 * (1 - k / tall) * (dx ? 0.6 : 1));
    }
  });
  // small lights in the violet and in the glowing lake
  if (name === "orbit" || name === "cave") cells(pen, name === "cave" ? 37 : 23, 14, 391, (x, y, a) => {
    if (a > 150 || !sameAround(pen, x, y, 5, WATER)) return;
    pen.px(x, y, look.foam);
    for (const [dx, dy] of NEIGHBOURS) pen.wash(x + dx, y + dy, look.glint, 0.6);
  });
  // splinters that drift beside the islands, and bigger stars
  if (name === "rift") cells(pen, 46, 18, 391, (x, y, a, b) => {
    if (pen.at(x, y) !== WATER || !sameAround(pen, x, y, 7, WATER)) return;
    if (tileAt(depth, x, y) < 6 && a < 110) {
      const tall = 3 + (b & 3);
      for (let k = 0; k < tall * 2; k += 1) {
        const wide = k < tall ? Math.ceil((k + 1) / 2) : Math.ceil((tall * 2 - k) / 2.6);
        for (let dx = -wide; dx <= wide; dx += 1) pen.px(x + dx, y + k - tall, Math.abs(dx) === wide ? SHARD[0] : dx < 0 ? SHARD[3] : k > tall ? SHARD[1] : SHARD[2]);
      }
      pen.wash(x, y + tall + 3, SHARD[0], 0.4);
    } else if (a > 190) {
      const color = SHARD[4 + (b & 1)];
      pen.px(x, y, SHARD[5]);
      for (const [dx, dy] of NEIGHBOURS) {
        pen.wash(x + dx, y + dy, color, 0.8);
        if (b > 120) pen.wash(x + dx * 2, y + dy * 2, color, 0.4);
      }
    }
  });
}
const REED = tones("#4a7a34", "#6f9c48", "#7a4a26");
const LILY = tones("#5f9f45", "#3f7a34", "#f6c6d8", "#ffe07a");
const NEON_LIGHTS = tones("#ff5fa2", "#6ff0dc", "#ffe07a", "#8b6fe0");
const SHARD = tones("#1d1046", "#5a37a4", "#8c66dc", "#d9c4ff", "#ff9ad8", "#ffffff");

// ---------------------------------------------------------------- the plots: workshops, staked districts, the site's bay

export function paintPlots(pen) {
  const { facts, look, world } = pen;
  const name = facts.biome.name;
  for (const yard of world.yards ?? []) {
    for (const lot of yard.lots ?? []) {
      if (!pen.near(lot.x - 2, lot.y - 2, 68, 68)) continue;
      paintLotFloor(pen, lot, name, look);
    }
    for (const plot of yard.plots ?? []) if (pen.near(plot.x - 4, plot.y - 12, 76, 84)) paintStakedPlot(pen, plot);
  }
  if (world.site) paintSiteLines(pen, world.site);
}

// A workshop's floor: worn pale in front of the bench where everybody stands, its corners marked in the local way.
function paintLotFloor(pen, lot, name, look) {
  const worn = name === "neon" || name === "orbit" ? look.kerb[1] : look.paint;
  for (let dy = 26; dy < 64; dy += 1)
    for (let dx = 2; dx < 62; dx += 1) {
      const d = ((dx - 32) / 29) ** 2 + ((dy - 50) / 13) ** 2 + (smooth(lot.x + dx, lot.y + dy, 7, pen.seed + 3) - 0.5) * 0.5;
      if (d < 1 && BAYER[((lot.y + dy) & 3) * 4 + ((lot.x + dx) & 3)] < (1 - d) * 22) pen.wash(lot.x + dx, lot.y + dy, worn, 0.13);
    }
  const mark = (x, y, color) => pen.px(lot.x + x, lot.y + y, color);
  for (const [cx, cy, sx, sy] of [[1, 1, 1, 1], [62, 1, -1, 1], [1, 62, 1, -1], [62, 62, -1, -1]]) {
    if (name === "neon" || name === "orbit" || name === "harbor") {
      const color = name === "neon" ? look.neonLine : name === "orbit" ? P("#3d7bd9") : P("#e9c04a");
      for (let k = 0; k < 8; k += 1) {
        mark(cx + sx * k, cy, color);
        mark(cx, cy + sy * k, color);
      }
    } else {
      // corner stones
      for (let k = 0; k < 3; k += 1) {
        const at = (dx, dy) => {
          mark(cx + sx * dx, cy + sy * dy, look.kerb[0]);
          mark(cx + sx * dx + 1, cy + sy * dy, look.kerb[0]);
          mark(cx + sx * dx, cy + sy * dy + 1, look.kerb[2]);
          mark(cx + sx * dx + 1, cy + sy * dy + 1, look.kerb[2]);
          mark(cx + sx * dx, cy + sy * dy, look.kerb[1]);
        };
        at(k * 4, 0);
        if (k) at(0, k * 4);
      }
    }
  }
}

// A district without tasks yet: every plot measured out, with pegs at its corners and a string between them.
function paintStakedPlot(pen, plot) {
  const string = P("#f6e6c8");
  const [x0, y0, x1, y1] = [plot.x + 3, plot.y + 5, plot.x + (plot.w || 64) - 4, plot.y + (plot.h || 64) - 4];
  for (let k = -6; k <= 6; k += 1) for (const s of [1, -1]) for (const wide of [0, 1]) pen.wash(((x0 + x1) >> 1) + k + wide, ((y0 + y1) >> 1) + k * s, string, hash8(k, s, 9) > 70 ? 0.5 : 0.2);
  const rope = (x, y) => {
    pen.wash(x, y + 2, BLACK, 0.24);
    pen.px(x, y, string);
  };
  for (let x = x0; x <= x1; x += 1) for (const y of [y0, y1]) rope(x, y - 3 + Math.round(Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * 2));
  for (let y = y0; y <= y1; y += 1) for (const x of [x0, x1]) rope(x, y - 3);
  let i = 0;
  for (const y of [y0, y1]) for (const x of [x0, x1]) {
    for (let k = -6; k <= 1; k += 1) for (let dx = -1; dx <= 2; dx += 1) pen.px(x + dx, y + k, dx < 0 || dx > 1 ? OUTLINE_P : k < -3 ? PEG[2 + (i & 1)] : PEG[dx]);
    for (const dx of [0, 1]) { pen.px(x + dx, y - 7, OUTLINE_P); pen.px(x + dx, y + 2, OUTLINE_P); }
    i += 1;
  }
}
const OUTLINE_P = P(OUTLINE);
const PEG = tones("#a8703a", "#7a4a26", "#e2443f", "#f6e6c8");

// Where a loaded trailer stops, and the way from there to the steps.
function paintSiteLines(pen, site) {
  const bay = { x: site.x + SITE.bay.x, y: site.y + SITE.bay.y, w: SITE.bay.w, h: SITE.bay.h };
  if (!pen.near(site.x, site.y, SITE.w, SITE.h)) return;
  const warn = pen.look.floor[3];
  for (let dy = 0; dy < bay.h; dy += 1)
    for (let dx = 0; dx < bay.w; dx += 1) {
      const x = bay.x + dx;
      const y = bay.y + dy;
      if (pen.at(x, y) !== SLAB) continue;
      const edge = Math.min(dx, dy, bay.w - 1 - dx, bay.h - 1 - dy);
      const corner = (dx < 16 || dx > bay.w - 17) && (dy < 16 || dy > bay.h - 17);
      if (edge < 2 && (corner || ((dx + dy) >> 2) & 1)) pen.wash(x, y, warn, hash8(x, y, 5) < 40 ? 0.45 : 0.9);
      else if (edge >= 5 && edge < 9 && !corner) continue;
      else if (edge >= 6 && (((x + y) % 14) + 14) % 14 < 3) pen.wash(x, y, warn, 0.16);
    }
}

// Loxper world: what the animals look like. Every species is a few small pixel drawings (from the side, looking right; the
// big ones also from the front and from behind), put together into poses: legs that walk, a head that goes down to the
// grass, wings. SPECIES also says where each one lives and how it behaves; animals.js reads that. Pure: no DOM.

import { OUTLINE, withAlpha } from "./world-art.js";
import { ball, halo, hash8, picture, poly, ramp } from "./pixel-kit.js";
import { GLOWS, NIGHT_PAINTERS, NIGHT_SIZES, nightBirds, nightCreatures, nightKits, nightLooks, nightSpecies, paintSpark } from "./animal-night.js";

// ---------------------------------------------------------------- the sprite kit

// Letters that mean the same everywhere; an animal's own colours come on top.
const BASE = { e: "#16121f", w: "#ffffff", p: "#ef9aa4", q: "#c96f80", k: "#2b2536", o: "#f2a23a", r: "#d8382f", y: "#f5cf4a", g: "#5fae4a" };

// Rows of letters → pixels; a letter without a colour (".") is air.
function stamp(l, rows, pal, x, y) {
  for (let j = 0; j < rows.length; j += 1)
    for (let i = 0; i < rows[j].length; i += 1) {
      const color = pal[rows[j][i]];
      if (color) l.px(x + i, y + j, color);
    }
}
const wideOf = (rows) => Math.max(...rows.map((row) => row.length));

// One leg: hip, a knee that bends a little, a hoof or paw at the end.
function leg(l, x, y, len, swing, lift, wide, color, hoof) {
  const reach = len - lift;
  for (let k = 0; k < reach; k += 1) l.rect(x + Math.round(swing * (k / Math.max(1, len - 1)) ** 1.2), y + k, wide, 1, k === reach - 1 ? hoof : color);
}
// Four pictures of a walk: how far forward a leg is, and whether it's off the ground. The other pair is half a turn on.
const SWING = [1, 0, -1, 0];
const LIFT = [0, 0, 0, 1];
const RUN_SWING = [1.7, 0.5, -1.7, -0.5];

// What stands in for a pose somebody has no picture of.
const INSTEAD = { run: "walk", sleep: "rest", rest: "sit" };

/**
 * A four-legged animal. Everything is measured from the body's top left corner; the legs begin in its last row.
 * k: { w, h, x (of the body), body, head, high, low, lie: where the head is, legs: { hind, fore, len, wide, step, gap }, tail, tailAt,
 * wag: [tail, tail], neck: [x, y, thick, thin], joined, asleep, eye, poses: { sit: rows, … }, front, back }.
 */
function quad(g, k, pal, { pose, frame, view }) {
  if (!k.head) while (!k.poses[pose]) pose = INSTEAD[pose] ?? "stand";
  if (k.poses?.[pose]) return whole(g, k, pal, k.poses[pose], frame);
  if (view !== "side" && k[view]) return facing(g, k, pal, { pose, frame, view });
  const down = pose === "rest" || pose === "sleep";
  const run = pose === "run";
  const moving = pose === "walk" || run;
  const { hind, fore, len, wide = 2, step = 2, gap = 2 } = k.legs;
  const top = k.h - 2 - len;
  const x = k.x;
  // the body sinks to the ground to lie, and rides up a pixel in the middle of a step
  const y = top - k.body.length + 1 + (down ? len - 1 : moving && frame % 2 ? -1 : 0);
  const swing = (phase) => (moving ? Math.round((run ? RUN_SWING : SWING)[(frame + phase) % 4] * step) : 0);
  const lift = (phase) => (moving ? LIFT[(frame + phase) % 4] + (run && frame % 2 ? 1 : 0) : 0);
  const [near, far] = [pal.l ?? pal.a, pal.L ?? pal.b];
  if (!down) g.part((l) => {
    leg(l, x + hind + gap, top, len, swing(2), lift(2), wide, far, pal.H ?? far);
    leg(l, x + fore + gap, top, len, swing(run ? 1 : 0), lift(run ? 1 : 0), wide, far, pal.H ?? far);
  });
  const eats = pose === "eat" && k.low;
  const head = (pose === "sleep" && k.asleep) || (eats && k.headLow) || k.head;
  const [ax, ay] = eats ? [k.low[0], k.low[1] + (frame % 2)] : pose === "sleep" ? k.lie ?? [k.high[0], k.high[1] + 2] : k.high;
  const [hx, hy] = [x + ax, y + ay];
  g.part((l) => {
    const tail = k.wag && (pose === "wag" || moving) ? k.wag[frame % k.wag.length] : k.tail;
    if (tail) stamp(l, tail, pal, x + k.tailAt[0], y + k.tailAt[1]);
    if (k.neck) {
      const [nx, ny, thick, thin = thick - 1] = k.neck;
      const [tx, ty] = [hx + (k.nape?.[0] ?? 1), hy + (k.nape?.[1] ?? 2)];
      const steps = Math.max(Math.abs(tx - x - nx), Math.abs(ty - y - ny), 1);
      for (let i = 0; i <= steps; i += 1) {
        const wideAt = Math.round(thick - (thick - thin) * (i / steps));
        const [px, py] = [Math.round(x + nx + ((tx - x - nx) * i) / steps), Math.round(y + ny + ((ty - y - ny) * i) / steps)];
        l.rect(px, py, wideAt, 2, pal.a);
        l.rect(px, py, 1, 2, pal.A ?? pal.a);
      }
    }
    if (k.joined) stamp(l, head, pal, hx, hy);
    stamp(l, k.body, pal, x, y);
    if (!down) {
      leg(l, x + hind, top, len, swing(0), lift(0), wide, near, pal.h ?? near);
      leg(l, x + fore, top, len, swing(run ? 3 : 2), lift(run ? 3 : 2), wide, near, pal.h ?? near);
    } else {
      l.rect(x + fore, k.h - 3, 4, 1, near); // folded under the chest
      l.px(x + fore + 4, k.h - 3, pal.h ?? near);
    }
  });
  if (!k.joined) g.part((l) => stamp(l, head, pal, hx, hy));
  if (k.crown && !(pose === "sleep" && k.asleep)) g.part((l) => stamp(l, k.crown, pal, hx + k.crownAt[0], hy + k.crownAt[1]));
  if (pose === "sleep" && k.eye) {
    g.px(hx + k.eye[0], hy + k.eye[1], pal.F ?? pal.A);
    g.px(hx + k.eye[0], hy + k.eye[1] + 1, OUTLINE);
  }
}

// The same animal from the front or from behind: one drawing on four legs that take turns.
function facing(g, k, pal, { pose, frame, view }) {
  const f = k[view];
  const down = pose === "rest" || pose === "sleep";
  const moving = pose === "walk" || pose === "run";
  const { len, wide = 2 } = k.legs;
  const top = k.h - 2 - len;
  const wideBody = wideOf(f.body);
  const x = Math.floor((k.w - wideBody) / 2);
  const y = top - f.body.length + 1 + (down ? len - 1 : moving && frame % 2 ? -1 : 0);
  const left = x + f.legs;
  const right = x + wideBody - f.legs - wide;
  const up = (turn) => (moving && frame === turn ? 1 : 0);
  const [near, far] = [pal.l ?? pal.a, pal.L ?? pal.b];
  const head = () => f.head && g.part((l) => stamp(l, f.head, pal, x + f.at[0], y + f.at[1] + (view === "back" ? 0 : pose === "eat" ? f.dip ?? 4 : pose === "sleep" ? 2 : 0) + (pose === "eat" ? frame % 2 : 0)));
  if (!down) g.part((l) => {
    leg(l, left + 1, top - 1, len, 0, up(3), wide, far, pal.H ?? far);
    leg(l, right - 1, top - 1, len, 0, up(1), wide, far, pal.H ?? far);
  });
  if (view === "back" && pose !== "eat") head();
  g.part((l) => {
    if (!down) {
      leg(l, left, top, len, 0, up(1), wide, near, pal.h ?? near);
      leg(l, right, top, len, 0, up(3), wide, near, pal.h ?? near);
    }
    stamp(l, f.body, pal, x, y);
  });
  if (view === "front") head();
}

// A pose drawn as one picture (or a few that follow each other): feet at the bottom, in the middle.
function whole(g, k, pal, rows, frame) {
  const list = Array.isArray(rows[0]) ? rows : [rows];
  const now = list[frame % list.length];
  g.part((l) => stamp(l, now, pal, Math.floor((k.w - wideOf(now)) / 2) + (k.shift ?? 0), k.h - 2 - now.length - (k.up ?? 0)));
}

// A soft shadow under the feet: a flat oval.
function shade(g, cx, y, wide) {
  const c = withAlpha(OUTLINE, 0.28);
  g.rect(cx - Math.floor(wide / 2), y, wide, 1, c);
  if (wide > 5) g.rect(cx - Math.floor(wide / 2) + 1, y + 1, wide - 2, 1, c);
}

// ---------------------------------------------------------------- on four legs

// The tones of a coat: light, middle, shade; the legs are darker on the far side.
const coat = (A, a, b, more = {}) => ({ A, a, b, l: a, L: b, ...more });

const HOOFED = {
  body: ["..aaaaaaaaaa..", ".aAAAAAAAAAAa.", "aAAAAAAAAAAAAa", "aAAAAAAAAAAAAa", "baAAAAAAAAAAab", ".baaaaaaaaaab.", "..bbbbbbbbbb.."],
  legs: { hind: 2, fore: 9, len: 6, step: 2 }, x: 5, w: 30, h: 28, shadow: 16,
  tail: ["a.", "aa", ".a"], tailAt: [-1, 0], joined: true, neck: [10, 1, 4, 3], nape: [1, 2],
};

const KITS = {
  sheep: {
    w: 26, h: 20, shadow: 15, x: 3,
    body: ["...AAA..AAA...", ".AAAAAAAAAAAA.", "AAAaAAAAaAAAAa", "AAaAAAAaAAAAAa", "aAAAAaAAAAAaAa", "aaAAAAAAAaAAab", "baaaAaaAaaaab.", ".bbbbbbbbbbb.."],
    legs: { hind: 3, fore: 9, len: 4, step: 1 },
    head: [".AAAA..", "fAAAFf.", "ffFFFFf", ".fFeFFF", "..FFFFf", "...fff."], high: [10, -1], low: [11, 6], lie: [11, 2], eye: [3, 3],
    front: { legs: 2, body: ["...AAAAAAA...", ".AAAAAAAAAAA.", "AAAaAAAAAaAAA", "AAAAAAAAAAAAa", "aAAaAAAAAaAAa", "aAAAAAAAAAAAa", "baaAAaAAaAaab", ".bbbbbbbbbbb."], head: ["..AAAAA..", "ffAAAAAff", ".fFFFFFf.", "..eFFFe..", "..FFFFF..", "..fFpFf..", "...fff..."], at: [2, 0] },
    back: { legs: 2, body: ["...AAAAAAA...", ".AAAAAAAAAAA.", "AAAaAAAAAaAAA", "AAAAAAAAAAAAa", "aAAaAAAAAaAAa", "aAAAAaaaAAAAa", "baaAAAaAAAaab", ".bbbbbabbbbb."], head: ["..AAAAA..", "ffAAAAAff", "..AAAAA.."], at: [2, -2] },
  },
  cow: {
    w: 36, h: 27, shadow: 22, x: 4,
    body: [".aaaaaaaaaaaaaaaaa..", "aAAAAAAAAAAAAAAAAAa.", "aAACCCAAAAAACCCAAAAa", "aACCCCCAAAACCCCCAAAa", "aACCCCCAAAACCCCcAAAa", "aAACCccAAAAAcccAAAAa", "aAAAAAAAAAAAAAAAAAab", "aaAAAAAAAAAAAAAAAAab", ".baaaaaaaaaaaaaaabb.", "..bbbbpppbbbbbbbb..."],
    legs: { hind: 3, fore: 14, len: 6, step: 2, wide: 3 },
    tail: ["aa.", "a..", "a..", "a..", "a..", "c..", "cc.", "c.."], tailAt: [-2, 1], wag: [["aa.", "a..", "a..", "a..", "a..", "c..", "cc.", "c.."], ["aa.", "a..", "a..", ".a.", ".a.", ".c.", ".cc", ".c."]],
    head: ["..n...n...", "..nnAnn...", "cCCAAACc..", ".cCAAAAA..", "..CAeAAAA.", "..CAAAAPPP", "...AAAPPkP", "....appPP."], high: [16, -4], low: [17, 7], lie: [16, 0], eye: [4, 4],
    front: { legs: 1, body: ["...aaaaaaaaa...", ".aAAAAAAAAAAAa.", "aAACCAAAAAACCAa", "aACCCAAAAAACCCa", "aACCCAAAAAACCCa", "aAACCAAAAAAACAa", "aAAAAAAAAAAAAAa", "bAAAAAAAAAAAAAb", "baAAAAAAAAAAAab", ".bbaaaaaaaaabb."], head: ["n.......n", "nn.....nn", ".nAAAAAn.", "cCCAAACCc", ".cCeAeCc.", "..CAAAC..", "..AAAAA..", "..PPPPP..", "..PkPkP..", "...ppp..."], at: [3, -3], dip: 7 },
    back: { legs: 1, body: ["...aaaaaaaaa...", ".aAAAAAaAAAAAa.", "aAACCAAaAAACCAa", "aACCCAAaAAACCCa", "aACCCAAaAAACCCa", "aAACCAAaAAAACAa", "aAAAAAAaAAAAAAa", "bAAAAAAcAAAAAAb", "baAAAAccAAAAAab", ".bbaaappaaaabb."], head: ["n.......n", "nn.....nn", ".nCAAACn.", "cCCAAACCc"], at: [3, -3] },
  },
  goat: {
    ...HOOFED, w: 28, h: 24, legs: { hind: 2, fore: 9, len: 5, step: 2 },
    head: [".n.n....", ".nn.n...", "..nn....", "bbAAAa..", ".aAAeAA.", ".aAAAAAk", "..aAAAa.", "....wa.."], high: [10, -6], low: [13, 3], lie: [10, -3], eye: [4, 4], nape: [1, 5],
    front: { legs: 1, body: ["..aaaaaaa..", ".aAAAAAAAa.", "aAAAAAAAAAa", "aAAAAAAAAAa", "aAAAAAAAAAb", "baAAAAAAAab", ".bbaaaaabb."], head: ["n.....n", "nn...nn", ".n.n.n.", ".nAAAn.", "bbAAAbb", ".eAAAe.", "..AAA..", "..AkA..", "...w...", "...w..."], at: [2, -6], dip: 5 },
    back: { legs: 1, body: ["..aaaaaaa..", ".aAAAAAAAa.", "aAAAaaAAAAa", "aAAAAaAAAAa", "aAAAAaAAAAb", "baAAAAAAAab", ".bbaaaaabb."], head: ["n.....n", "nn...nn", ".n...n.", "bbAAAbb", ".aAAAa.", ".aAAAa."], at: [2, -5] },
  },
  deer: {
    ...HOOFED, w: 32, h: 36, legs: { hind: 2, fore: 10, len: 9, step: 3 },
    body: ["..aaaaaaaaaa..", ".aAAAAAAAAAAa.", "wAAsAAsAAAAAAa", "wAAAsAAsAAAAAa", "baAAAAAAAAAAab", ".bbaaaaaaaabb.", "..w......bb..."],
    tail: ["b.", "bw", ".w"], tailAt: [-1, 0], neck: [10, 1, 4, 3],
    head: ["bb.aaa..", ".baAAAa.", "..aAAeAa", "..aAAAAk", "...aaww."], high: [13, -8], low: [14, 8], lie: [12, -4], eye: [5, 2], nape: [1, 3],
    front: { legs: 1, body: ["..aaaaa..", ".aAAAAAa.", "aAAAAAAAa", "aAAAAAAAa", "aAAwwwAAb", "baAwwwAab", ".bbaaabb."], head: ["bb.....bb", ".baAAAab.", "..eAAAe..", "..aAAAa..", "...AkA...", "...www...", "...aaa...", "...AAa...", "...AAa..."], at: [0, -8], dip: 7 },
    back: { legs: 1, body: ["..aaaaa..", ".aAAAAAa.", "aAAAAAAAa", "aAAbbbAAa", "aAAwbwAAb", "baAwwwAab", ".bbawabb."], head: ["bb.....bb", ".baAAAab.", "..aAAAa..", "..aAAAa..", "...AAa...", "...AAa...", "...AAa..."], at: [0, -7] },
  },
  ibex: {
    ...HOOFED, w: 32, h: 30,
    body: ["..aaaaaaaaaa..", ".aAAAAAAAAAAa.", "aAAAAAAAAAAAAa", "aAAAAAAAAAAAAa", "baAAAAAAAAAAab", ".baaaaaaaaaab.", "..wwwwwwwwbb.."],
    head: ["bbAAAa..", ".aAAeAA.", ".aAAAAAk", "..aAAAa.", "....ba.."], high: [11, -5], low: [13, 4], lie: [10, -2], eye: [4, 1], nape: [1, 2],
    crown: ["....nnn...", "..nnmnmn..", ".nm....nn.", "nm......n.", "n......nn.", "n......n.."], crownAt: [-4, -6],
    front: { legs: 1, body: ["..aaaaaaa..", ".aAAAAAAAa.", "aAAAAAAAAAa", "aAAAAAAAAAa", "aAAAwwAAAAb", "baAAwwAAAab", ".bbaaaaabb."], head: ["n.......n", "nn.....nn", ".n.....n.", ".mn...nm.", "..n...n..", "..mnAnm..", ".bbAAAbb.", "..eAAAe..", "...AAA...", "...AkA...", "...bbb..."], at: [1, -8], dip: 5 },
    back: { legs: 1, body: ["..aaaaaaa..", ".aAAAAAAAa.", "aAAAbbAAAAa", "aAAAAAAAAAa", "aAAAwwAAAAb", "baAAwwAAAab", ".bbaaaaabb."], head: ["n.......n", "nn.....nn", ".n.....n.", ".mn...nm.", "..n...n..", "..mnAnm..", ".bbAAAbb.", "...AAA..."], at: [1, -7] },
  },
  chamois: {
    ...HOOFED, w: 28, h: 26, legs: { hind: 2, fore: 9, len: 7, step: 2 },
    body: ["..bbbbbbbbbb..", ".aAAAAAAAAAAa.", "aAAAAAAAAAAAAa", "aAAAAAAAAAAAAb", "baAAAAAAAAAab.", ".bbaaaaaaabb.."],
    head: ["..nn....", "...n....", "bbwwwa..", ".bwwewA.", ".awbbwwk", "..awwwa."], high: [10, -6], low: [13, 5], lie: [10, -3], eye: [4, 3], nape: [1, 3],
    front: { legs: 1, body: ["..bbbbb..", ".aAAAAAa.", "aAAAAAAAa", "aAAAAAAAb", "baAAAAAab", ".bbaaabb."], head: ["n...n", "nn.nn", ".n.n.", "bwwwb", "bwwwb", "ebwbe", ".bwb.", ".wkw."], at: [2, -6], dip: 5 },
    back: { legs: 1, body: ["..bbbbb..", ".aAAbAAa.", "aAAAbAAAa", "aAAwwwAAb", "baAwwwAab", ".bbaaabb."], head: ["n...n", "nn.nn", ".n.n.", "bAAAb", "bAAAb", ".AAA."], at: [2, -5] },
  },
  camel: {
    w: 44, h: 41, shadow: 26, x: 5,
    body: ["........aAAa.........", "......aAAAAAAa.......", "....aAAAAAAAAAAa.....", "..aAAAAAAAAAAAAAAa...", ".aAAAAAAAAAAAAAAAAAa.", "aAAAAAAAAAAAAAAAAAAAa", "aAAaAAAAAAAAAAAaAAAAa", "bAAAAAAAAAAAAAAAAAAAa", "baAAAAAAAAAAAAAAAAAab", ".bbaaaaaaaaaaaaaaabb.", "...bbbbbbbbbbbbbbb..."],
    legs: { hind: 3, fore: 15, len: 12, step: 3, gap: 2 }, joined: true, lie: [17, -3],
    tail: ["a.", "a.", "a.", "a.", "b.", "bb"], tailAt: [-1, 5],
    head: ["...bbb....", "..bAAAa...", "..aAAeAAa.", "...aAAAAAa", "...aAAAkk.", "...aAa....", "...aAa....", "...aAa....", "...aAa....", "..aAAa....", "..aAAa....", ".aAAAa....", ".AAAAb....", "AAAAb....."], high: [17, -7], nape: [1, 2], eye: [5, 2],
    headLow: ["aa...........", "AAaa.........", "bAAAa........", ".bAAAa.......", "...bAAa......", "....aAAa.....", "....aAAa.....", ".....aAAa....", ".....aAAa....", "......aAAbb..", "......aAAAAa.", ".......aAeAAa", "........aAAAk", ".........aak."], low: [18, 5],
    front: { legs: 1, body: [".....aAAa.....", "....aAAAAa....", "..aAAAAAAAAa..", ".aAAAAAAAAAAa.", "aAAAAAAAAAAAAa", "aAAAAAAAAAAAAa", "aAAAAAAAAAAAAa", "bAAAAAAAAAAAAb", "baAAAAAAAAAAab", ".bbaaaaaaaabb."], head: ["...bbb...", "b.bAAAb.b", ".aAAAAAa.", ".eAAAAAe.", ".aAAAAAa.", "..AkAkA..", "..aAAAa..", "...aaa...", "...AAa...", "...AAa...", "...AAa...", "...AAa...", "..aAAAa..", "..aAAAa.."], at: [3, -7], dip: 12 },
    back: { legs: 1, body: [".....aAAa.....", "....aAAAAa....", "..aAAAAAAAAa..", ".aAAAAAAAAAAa.", "aAAAAAaaAAAAAa", "aAAAAAabAAAAAa", "aAAAAAabAAAAAa", "bAAAAAabAAAAAb", "baAAAAabAAAAab", ".bbaaabbaaabb."], head: ["...bbb...", "b.bbbbb.b", ".aAAAAAa.", ".aAAAAAa.", ".aAAAAAa.", "..aAAAa..", "...AAa...", "...AAa..."], at: [3, -8] },
  },
  cat: {
    w: 20, h: 18, shadow: 10, x: 4,
    body: [".abaabaa.", "aAAaAAaAa", "aAAAAAAAa", ".awwwwaa."],
    legs: { hind: 0, fore: 6, len: 3, step: 1, wide: 2, gap: 1 },
    tail: [".a.", "a..", "a..", "a..", ".a."], tailAt: [-2, -4], wag: [[".a.", "a..", "a..", "a..", ".a."], ["a..", "a..", ".a.", ".a.", ".a."]],
    head: ["a...a.", "aa.aa.", "ababab", "aAEAEa", "aAwpwa", ".wwww."], high: [6, -4], low: [7, 0],
    poses: {
      sit: [["a...a...", "ab.ba...", "aabaa...", "EaAEa...", "wApAw...", ".www....", "aAAAa...", "aAwAAa..", "aAwAAba.", "aAwAAAaa", "aAwwAAba", ".ww.waa."], ["a...a....", "ab.ba....", "aabaa....", "EaAEa....", "wApAw....", ".www.....", "aAAAa....", "aAwAAa..a", "aAwAAba.a", "aAwAAAa.a", "aAwwAAbaa", ".ww.waaa."]],
      sleep: ["..a.a......", "..aaabaaa..", ".aAAAAbAAba", "aAkAkAAbAAa", "awwwwAAAAba", ".aaabaaaab."],
    },
    front: { legs: 1, body: [".aaaaa.", "aAAAAAa", "aAwwwAa", ".awwwa."], head: ["a.....a", "aa...aa", "abababa", "aEAAAEa", "aAwpwAa", ".wwwww."], at: [0, -4] },
    back: { legs: 1, body: [".aabaa.", "aAAbAAa", "aAAAAAa", ".aaaaa."], head: ["...a...", "a..a..a", "aa.a.aa", "abaabaa", "aAAbAAa"], at: [0, -4] },
  },
  dog: {
    w: 26, h: 20, shadow: 14, x: 4,
    body: [".aaaaaaaaaa.", "aAAAAAAAAAAa", "aAAAAAAAAwAa", "baAAAAAAwwab", ".bbaaaawwwb."],
    legs: { hind: 1, fore: 8, len: 5, step: 2, wide: 2 },
    tail: ["a...", "aa..", ".aa.", "..aa"], tailAt: [-3, -2], wag: [["a...", "aa..", ".aa.", "..aa"], [".a..", ".aa.", ".aa.", "..aa"], ["..a.", "..a.", "..aa", "..aa"], [".a..", ".aa.", ".aa.", "..aa"]],
    head: [".aaaaa..", "daAAAAa.", "ddAAeAA.", "ddAAAAww", ".dwwwwwk", "..rwwww."], high: [8, -4], low: [10, 2], lie: [9, 0], eye: [4, 2],
    poses: { sit: [["...aaaaa..", "..daAAAAa.", "..ddAAeAA.", "..ddAAAAww", "...dwwwwwk", "...rrwww..", "..aAAww...", ".aAAAww...", ".aAAAww...", "aaAAAaw...", "aaAAAaa...", "aabaawaww."], ["..........", "...aaaaa..", "..daAAAAa.", "..ddAAeAA.", "..ddAAAAww", "...dwwwwwk", "...rrwwp..", ".aAAAww...", ".aAAAww...", "aaAAAaw...", "aaAAAaa...", "aabaawaww."]] },
    front: { legs: 1, body: [".aaaaaaa.", "aAAAAAAAa", "aAAwwwAAa", "bAAwwwAAb", ".bawwwab."], head: [".aaaaaaa.", "daAAAAAad", "ddeAAAedd", "ddAwwwAdd", "d.wwkww.d", "..wwwww..", "...ppp..."], at: [0, -4] },
    back: { legs: 1, body: [".aaaaaaa.", "aAAAaAAAa", "aAAAaAAAa", "bAAAAAAAb", ".baaaaab."], head: ["....a....", ".aaaaaaa.", "daAAAAAad", "ddAAAAAdd", "ddAAAAAdd"], at: [0, -4] },
  },
  husky: {
    w: 28, h: 22, shadow: 15, x: 5,
    body: [".bbbbbbbbbbb.", "bAAAAAAAAAAAa", "aAAAAAAAAwwAa", "awwAAAAwwwwwa", "wwwwwwwwwwww.", ".wwwwwwwwww.."],
    legs: { hind: 1, fore: 9, len: 5, step: 2, wide: 2 },
    tail: [".bbb.", "bAwwb", "bA.wb", ".bA..", "..bA."], tailAt: [-3, -4], wag: [[".bbb.", "bAwwb", "bA.wb", ".bA..", "..bA."], ["bbb..", "Awwb.", "bA.b.", ".bA..", "..bA."]],
    head: ["b...b...", "bp.bb...", "bAAAAb..", "bAwAwAb.", "AAwIwwww", "Awwwwwwk", ".wwwwww.", "...rr..."], high: [8, -6], low: [10, 1], lie: [9, -1], eye: [3, 4],
    poses: { sit: [["....b...b.", "....bp.bb.", "....bAAAAb", "....bwAwAb", "...AAwIwwww", "...Awwwwwwk", "...AAwwww..", "..bAAwww...", ".bAAAwww...", ".bAAAAww...", "bAAAAAww...", "bAAwAAww...", "wwwwwaaww.."]] },
    front: { legs: 1, body: [".bbbbbbb.", "bAAAAAAAb", "bAwwwwwAb", "awwwwwwwa", ".wwwwwww.", "..wwwww.."], head: ["b.....b", "bp...pb", "bAAbAAb", "bwAbAwb", "AIwbwIA", "Awwkwwa", ".wwrww."], at: [1, -6] },
    back: { legs: 1, body: [".bbbwwbb.", "bAAbwwbAb", "bAAAbbAAb", "bAAAAAAAb", "aAAAAAAAa", ".wwAAAww."], head: ["b.....b", "bb...bb", "bAAAAAb", "bAAAAAb", "AAAAAAA"], at: [1, -5] },
  },
  wolf: {
    w: 32, h: 24, shadow: 18, x: 7,
    body: [".bbbbbbbbbbbb.", "bAAAAAAAAAAAab", "aAAAAAAAAAAAAa", "aAAAAAAAAAAwAa", "baAAAAAAaawwab", ".bbaaaaaawwb.."],
    legs: { hind: 1, fore: 10, len: 6, step: 3, wide: 2 },
    tail: ["....bb", "...bAa", "..bAa.", ".bAa..", "bAa...", "bb...."], tailAt: [-5, 1],
    head: ["b..b.....", "ba.ba....", "bAAAAb...", "bAAAEAa..", "aAAAAAAAk", "awwwwwww.", ".awwww..."], high: [9, -4], low: [11, 3], lie: [10, 0], eye: [4, 3],
    front: { legs: 1, body: [".bbbbbbb.", "bAAAAAAAb", "aAAwwwAAa", "aAAwwwAAa", "baAwwwAab", ".bbaaabb."], head: ["b.....b", "ba...ab", "bAAAAAb", "bEAAAEb", "aAAAAAa", ".wAkAw.", "..www.."], at: [1, -5] },
    back: { legs: 1, body: [".bbbbbbb.", "bAAAbAAAb", "aAAAbAAAa", "aAAbabAAa", "baAbabAab", ".bbbabbb."], head: ["b.....b", "bb...bb", "bAAAAAb", "bAAAAAb", "aAAAAAa"], at: [1, -5] },
  },
  fox: {
    w: 30, h: 18, shadow: 15, x: 9,
    body: [".aaaaaaaaa.", "aAAAAAAAAAa", "aAAAAAAAAwa", "baaaaaaawwb"],
    legs: { hind: 1, fore: 7, len: 4, step: 2, wide: 2 },
    tail: [".aaa....", "aAAAaa..", "wwAAAAaa", "wwwAAAAA", ".wwwaaa."], tailAt: [-7, -1], wag: [[".aaa....", "aAAAaa..", "wwAAAAaa", "wwwAAAAA", ".wwwaaa."], ["........", ".aaaaa..", "wAAAAAaa", "wwwAAAAA", "wwwaaaa."]],
    head: ["k...k...", "kk.ka...", "aAAAAa..", "aAAAeAa.", "wwAAAAAk", ".wwwww.."], high: [7, -4], low: [9, 0], lie: [8, -1], eye: [4, 3],
    poses: { sit: ["........k..k.", "........ka.ka", "........aAAAa", "........aeAea", "........wAAAw", ".........wkw.", "........aAwA.", "......aaAAwA.", "aaa..aAAAwwA.", "AAAaaAAAAwwa.", "wwAAAAAAAaka.", ".wwwaaaakkk.."], sleep: ["....aaaaaa...", "..aaAAAAAAaa.", ".aAAAAAAAAAAa", "akAkAAAAAAAAa", "aAAAAawwAAAAa", ".kwwaawwwAaa."] },
    front: { legs: 1, body: [".aaaaa.", "aAAAAAa", "aAwwwAa", ".awwwa."], head: ["k.....k", "ka...ak", "aAAAAAa", "aeAAAea", "wwAAAww", ".wwkww."], at: [0, -4] },
    back: { legs: 1, body: [".aaaaa.", "aAAAAAa", "aAAAAAa", ".aAAAa.", "..AAA..", "..www..", "...w..."], head: ["k.....k", "ka...ak", "aAAAAAa", "aAAAAAa"], at: [0, -3] },
  },
  fennec: {
    w: 24, h: 18, shadow: 11, x: 7,
    body: [".aaaaaaa.", "aAAAAAAAa", "aAAAAAwwa", ".bwwwwwb."],
    legs: { hind: 0, fore: 6, len: 3, step: 1, wide: 2, gap: 1 },
    tail: [".aa...", "aAAa..", "kAAAaa", "kkAAAA", ".aaa.."], tailAt: [-5, -1],
    head: ["a.....a.", "ap...pa.", "app.ppa.", ".appppa.", ".aAAAAa.", ".aeAeAA.", ".wwwwwwk", "..wwww.."], high: [5, -6], low: [7, -3],
    poses: { sit: ["a.....a", "ap...pa", "app.ppa", ".apppa.", ".aAAAa.", ".eAAAe.", ".wwkww.", "..www..", ".aAwAa.", ".aAwAaa", "aAAwAAa", "aAwwwAk", ".ww.wwk"], sleep: ["..aa.......", ".appaaaaa..", "apaAAAAAAa.", "aAkAAAAAAAa", "wwwwaaaAAAk", ".aaaaaaakk."] },
  },
  hare: {
    w: 20, h: 18, shadow: 10, x: 4,
    body: [], legs: { len: 3 },
    poses: {
      stand: ["......bb.bb.", "......bA.bA.", "......bA.bA.", "......aA.aA.", "......aAAAa.", "..aaa.aAAeA.", ".aAAAaAAAAAp", "aAAAAAAAwww.", "wAAAAAAAww..", "wwaAAAAwaa..", ".aaaa..aaa.."],
      eat: [["....bb......", "....bAbb....", "....aAbAa...", "..aaaaAAA...", ".aAAAAAAAAa.", "aAAAAAAAAeA.", "wAAAAAAAAAAp", "wwaAAAAwwww.", ".aaaa..aaa.."], ["....bb......", "....bAbb....", "....aAbAa...", "..aaaaAAA...", ".aAAAAAAAAa.", "aAAAAAAAeAA.", "wAAAAAAAAAp.", "wwaAAAAwwww.", ".aaaa..aaa.."]],
      walk: [["....bb......", "....bAbb....", "....aAbAa...", "..aaaaAAA...", ".aAAAAAAAAa.", "aAAAAAAAAeA.", "wAAAAAAAAAAp", "wwaAAAAwwww.", ".aaaa..aaa.."], ["....bbb......", ".....bAbbb...", "..aaaaaAAAa..", ".aAAAAAAAAeA.", "wAAAAAAAAAAAp", "wwAAAAAAwwww.", ".aaa.....aaa.", "aa.........aa", "............."]],
      sleep: ["..bbbbb.....", ".aaabbbbaa..", "aAAAAAAAAAa.", "aAAAAAAAAkA.", "wwAAAAAwwwwp", ".aaaaaaaaa.."],
    },
  },
  marmot: {
    w: 22, h: 20, shadow: 12, x: 3,
    body: ["...aaaaaa...", ".aaAAAAAAaa.", "aAAAAAAAAAAa", "aAAAAAAAAAAa", "bAAAAAAAAAab", ".bbooooobbb."],
    legs: { hind: 1, fore: 8, len: 2, step: 1, wide: 3, gap: 1 },
    tail: ["bb.", "abb", ".aa"], tailAt: [-2, 3],
    head: [".b.....", "bAAAAa.", "AAAeAAa", "aAAAAAk", ".wwwww."], high: [9, -2], low: [9, 2],
    poses: { alert: ["..b.b...", ".aAAAa..", ".aAeAAk.", ".aAAwww.", "..aAww..", ".aAAooo.", "aAAAook.", "aAAAooo.", "aAAAAoo.", "aAAAAoo.", "bAAAAAa.", ".bbaakk."], peek: ["..b.b...", ".aAAAa..", ".aAeAAk.", ".aAAwww.", "kkkkkkkk"] },
  },
  rat: {
    w: 20, h: 12, shadow: 8, x: 8,
    body: ["..aaaa..", ".aAAAAaa", "aAAAAAAa", ".bbbbbb."],
    legs: { hind: 0, fore: 5, len: 2, step: 1, wide: 1, gap: 2 },
    tail: ["p.....", ".p....", "..pppp"], tailAt: [-6, 0], wag: [["p.....", ".p....", "..pppp"], ["......", "pp....", "..pppp"]],
    head: [".pa..", "ppAAa.", "aAAeAp", ".aaaa."], high: [6, -1], low: [6, 0],
  },
  robodog: {
    w: 26, h: 20, shadow: 14, x: 5,
    body: [".AAAAAAAAAA.", "aAAAAAAAAAAa", "aaSSaaaaSSaa", "bbbbbbbbbbbb"],
    legs: { hind: 0, fore: 8, len: 6, step: 2, wide: 2 },
    tail: ["S.", "a.", "a.", ".a"], tailAt: [-2, -3], wag: [["S..", "a..", ".a.", ".a."], [".S.", ".a.", ".a.", ".a."], ["..S", "..a", ".a.", ".a."], [".S.", ".a.", ".a.", ".a."]],
    head: ["..a..a..", "..aAAa..", ".aAAAAAA", ".aASSSSS", ".aAAAAAa", "..bbbbb."], high: [8, -5], low: [9, 2], lie: [9, -1],
    poses: { sit: ["....a..a..", "....aAAa..", "...aAAAAAA", "...aASSSSS", "...aAAAAAa", "....bbbbb.", "...aAAa...", "..aAAAa...", "S.aASAAa..", "a.aASAba..", ".aaAAAba..", "..aaaabbb."] },
    front: { legs: 1, body: [".AAAAAAA.", "AAAAAAAAa", "aSSaaaSSa", "bbbbbbbbb"], head: ["a.....a", "aAAAAAa", "AAAAAAA", "ASSSSSa", "aAAAAAa", ".bbbbb."], at: [1, -4] },
    back: { legs: 1, body: [".AAASAAA.", "AAAAaAAAa", "aSSaaaSSa", "bbbbbbbbb"], head: ["a.....a", "aAAAAAa", "AAAAAAA", "AAAAAAa"], at: [1, -4] },
  },
};

// Some of a kind are built differently: a stag, a fawn, a lamb, a camel that carries something.
const small = (kit, more) => ({ ...kit, ...more });
const KINDS = {
  sheep: { lamb: small(KITS.sheep, {
    w: 18, h: 15, shadow: 10, x: 3, body: ["..AAA.A..", ".AAAAAAA.", "AAaAAAAAa", "aAAAAaAAb", ".baaaaab."], legs: { hind: 1, fore: 6, len: 4, step: 1, wide: 1, gap: 1 },
    head: [".AAA.", "ffFFF", ".FeFF", ".FFFf"], high: [7, -2], low: [7, 4], lie: [7, 0], eye: [2, 1], front: null, back: null,
  }) },
  deer: {
    stag: small(KITS.deer, { h: 42, crown: [".n...n..n", ".n.n.n.n.", ".nn..nnn.", "..n..nn..", "..nnnn...", "...mn...."], crownAt: [-2, -6],
      front: { ...KITS.deer.front, head: ["n.n.....n.n", "n.n.....n.n", ".nn.....nn.", "..n.n.n.n..", "..nn...nn..", "...m...m...", ".bb.....bb.", "..baAAAab..", "...eAAAe...", "...aAAAa...", "....AkA....", "....www....", "....aaa....", "....AAa....", "....AAa...."], at: [-1, -14] },
      back: { ...KITS.deer.back, head: ["n.n.....n.n", "n.n.....n.n", ".nn.....nn.", "..n.n.n.n..", "..nn...nn..", "...m...m...", ".bb.....bb.", "..baAAAab..", "...aAAAa...", "...aAAAa...", "....AAa....", "....AAa...."], at: [-1, -12] } }),
    fawn: small(KITS.deer, {
      w: 24, h: 26, shadow: 11, x: 5, body: ["..aaaaaaa.", ".aAsAsAAAa", "wAAAsAsAAa", "waAAAAAAAb", ".bbaaaabb."], legs: { hind: 1, fore: 7, len: 7, step: 2, wide: 1, gap: 1 }, tailAt: [-1, 0],
      neck: [7, 1, 3, 2], head: ["b.aa...", "baAAAa.", ".aAeAA.", ".aAAAAk", "..aww.."], high: [8, -6], low: [9, 6], lie: [8, -3], eye: [3, 1], front: null, back: null,
    }),
  },
  camel: { saddled: small(KITS.camel, {
    body: ["........TTTT.........", "......TSSSSSST.......", "....aTSUSSSUSSTa.....", "..aAATSSUSUSSSTAAa...", ".aAAATSSSUSSSsTAAAAa.", "aAAAAATsUSUssTAAAAAAa", "aAAaAATssssssTAaAAAAa", "bAAAAATATATATAAAAAAAa", "baAAAAAAAAAAAAAAAAAab", ".bbaaaaaaaaaaaaaaabb.", "...bbbbbbbbbbbbbbb..."],
  }) },
};

// ---------------------------------------------------------------- the coats

const LOOKS = {
  sheep: [
    coat("#fbf6ea", "#e2d8c6", "#b3a793", { F: "#4a4250", f: "#322b3a", l: "#3a3342", L: "#28222f" }),
    coat("#fffdf6", "#e9e1d2", "#bdb2a0", { F: "#f1dcc8", f: "#c9a98e", l: "#e0c8b0", L: "#b39a84", k: "#7a5a50" }),
    coat("#6d5a50", "#53433c", "#382c2b", { F: "#3a2f33", f: "#251d24", l: "#2f262a", L: "#1f191f" }),
    coat("#fffdf6", "#e9e1d2", "#b3a793", { F: "#4a4250", f: "#322b3a", l: "#3a3342", L: "#28222f", kit: "lamb" }),
  ],
  cow: [
    coat("#fbf4e8", "#ded2c2", "#a99a8c", { C: "#3f3846", c: "#2a2431", P: "#f0b0a8", n: "#d9cba6", h: "#3a3036", H: "#2a2229" }),
    coat("#fbf0dc", "#e0ccb0", "#ab937a", { C: "#b86a35", c: "#8c4a24", P: "#f0b8a8", n: "#d9cba6", h: "#4a3428", H: "#33241e" }),
    coat("#c98a50", "#a8693a", "#744426", { C: "#c98a50", c: "#a8693a", P: "#ecc0a0", n: "#efe2c0", h: "#3a2a26", H: "#2a1e1c" }),
  ],
  goat: [
    coat("#fbf7ee", "#ddd4c6", "#a89d90", { n: "#8a7a62", h: "#4a4048", H: "#332c36" }),
    coat("#a8744a", "#855636", "#583723", { n: "#5a4a3c", w: "#f0e2cc", h: "#2f2628", H: "#221b1f" }),
    coat("#5f5560", "#453d49", "#2d2733", { n: "#9a8a72", w: "#cfc4b8", h: "#221d28", H: "#19151e" }),
  ],
  deer: [
    coat("#c98d55", "#a66c3c", "#744627", { h: "#33262a", H: "#251b20", s: "#c98d55" }),
    coat("#b87b48", "#935d34", "#653b22", { h: "#33262a", H: "#251b20", s: "#b87b48", n: "#e6d3ac", m: "#b39b74", kit: "stag" }),
    coat("#d9a066", "#b57b48", "#80502d", { h: "#33262a", H: "#251b20", s: "#fff3dc", kit: "fawn" }),
  ],
  ibex: [coat("#b59a7c", "#8f755c", "#5f4c40", { n: "#7a6a5a", m: "#4f4340", l: "#6b5646", L: "#4a3b36", h: "#2b2229" })],
  chamois: [coat("#a8845a", "#83623f", "#4f3828", { w: "#f3e8d6", n: "#2f2830", l: "#4a3529", L: "#35261f", h: "#221a1e" })],
  camel: [
    coat("#e8c084", "#cc9d5f", "#93693c", { k: "#5a3d28", h: "#7a5433", H: "#5a3d28" }),
    coat("#f2d8a8", "#d9b67c", "#a17f4e", { k: "#5a3d28", h: "#7a5433", H: "#5a3d28", S: "#c8402e", s: "#8f2a24", T: "#ffcf4d", U: "#3d8fa0", kit: "saddled" }),
    coat("#b98656", "#94653c", "#633f26", { k: "#3f2a20", h: "#4a3224", H: "#33231c", S: "#3d7bd9", s: "#28549c", T: "#fff1c8", U: "#f08a3c", kit: "saddled" }),
  ],
  cat: [
    coat("#f2a550", "#db8234", "#a8561f", { w: "#fff3e0", E: "#5fae4a" }),
    coat("#4a4352", "#332d3c", "#221d2a", { w: "#4a4352", E: "#f5cf4a" }),
    coat("#ffffff", "#e6e0e4", "#b5abb5", { E: "#5aa9e0" }),
    coat("#a9a7b0", "#85828f", "#5b5866", { w: "#efeef2", E: "#8fce5a" }),
    coat("#453e4d", "#2f2938", "#201b28", { E: "#8fce5a" }),
    coat("#f7ead6", "#e09a55", "#5a4238", { E: "#f5cf4a" }),
    coat("#f2e4cc", "#d8c0a0", "#5e4538", { E: "#6fb8f0", w: "#e2cfb2" }),
  ],
  dog: [
    coat("#c08850", "#9c683a", "#694325", { d: "#6d4527", w: "#fbf2e2" }),
    coat("#544b58", "#3b3441", "#26212d", { d: "#2a2430", w: "#c98a4a" }),
    coat("#f0c47c", "#d6a257", "#a0733a", { d: "#b98242", w: "#fbeccb" }),
    coat("#fbf6ec", "#dcd2c6", "#a89e95", { d: "#6a4a38", w: "#ffffff" }),
  ],
  husky: [
    coat("#8d95a6", "#6b7386", "#474d60", { I: "#6fc8ff", l: "#e6ebf2", L: "#aab4c4" }),
    coat("#54505f", "#3d3947", "#2a2632", { I: "#6fc8ff", l: "#e6ebf2", L: "#aab4c4" }),
    coat("#c08a5a", "#9a6840", "#6b442b", { I: "#6b4a2a", l: "#f2e6d6", L: "#bfa890" }),
  ],
  wolf: [coat("#a3a6b2", "#7d8090", "#4e5060", { w: "#e2e4ea", E: "#ffd34d" })],
  fox: [coat("#f08a3c", "#d06a24", "#964416", { w: "#fff3e4", l: "#3a2a30", L: "#281d24" })],
  fennec: [coat("#f7dcaa", "#e0b878", "#ae8248", { w: "#fff6e4", p: "#eba890", k: "#4a3428" })],
  hare: [coat("#ffffff", "#e3eaf3", "#5a6478", { w: "#ffffff", p: "#ef9aa4" })],
  marmot: [coat("#b98a5c", "#946840", "#614129", { o: "#d99a55", w: "#e6d2b4" })],
  rat: [coat("#8f8794", "#6f6876", "#4a4452"), coat("#7a6654", "#5e4d40", "#40342e")],
  robodog: [
    coat("#e6ecf4", "#aab4c6", "#6a7388", { S: "#6ff0dc", l: "#59627a", L: "#3d4458", h: "#2a2f40" }),
    coat("#ffcf4d", "#dba02a", "#96651c", { S: "#ff5fa2", l: "#4a4560", L: "#332f46", h: "#231f33" }),
  ],
};


// ---------------------------------------------------------------- birds

// A wing in three pictures (up, level, down), drawn back from where it joins the body.
const WINGS = {
  small: [["x.....", "xx....", "xBx...", ".BBx..", ".xBBBx", "..xBBB"], ["xxxBBBB", ".xxBBBx", "...xx.."], ["..xBBB", ".xBBBx", ".BBx..", "xBx...", "xx....", "x....."]],
  large: [["x.......", "xx......", "xxx.....", ".xBx....", ".xBBx...", "..BBBx..", "..xBBBBx", "...xBBBB"], ["xxxBBBBBBB", ".xxxBBBBBx", "....xxxx.."], ["...xBBBB", "..xBBBBx", "..BBBx..", ".xBBx...", ".xBx....", "xxx.....", "xx......", "x......."]],
};
const WING_TURN = [0, 1, 2, 1];

/**
 * A bird. k: { w, h, x, body, head, high, low, legs: [x, x], len, fly: rows (the body in the air), wing: "small" | "large", wingAt }.
 * In the air (pose "fly", "glide") there's no shadow in the picture: animals.js puts it on the ground.
 */
function bird(g, k, pal, { pose, frame, view }) {
  if (k.poses?.[pose]) return whole(g, k, pal, k.poses[pose], frame);
  if (pose === "glide" && k.span) return soar(g, k, pal, view, frame);
  if (pose === "fly" || pose === "glide") {
    const turn = pose === "glide" ? 1 : WING_TURN[frame % 4];
    const wing = WINGS[k.wing][turn];
    const x = Math.floor((k.w - wideOf(k.fly)) / 2);
    const y = Math.floor(k.h / 2) - Math.floor(k.fly.length / 2) + (turn === 2 ? -1 : turn === 0 ? 1 : 0);
    const at = [x + k.wingAt[0] - wideOf(wing) + 1, y + k.wingAt[1] - (turn === 0 ? wing.length - 1 : 0)];
    g.part((l) => stamp(l, wing, { ...pal, B: pal.x, x: pal.b }, at[0] + 3, at[1] - 1));
    g.part((l) => stamp(l, k.fly, pal, x, y));
    return g.part((l) => stamp(l, wing, pal, at[0], at[1]));
  }
  if (k.poses?.stand) return whole(g, k, pal, k.poses.stand, frame);
  const moving = pose === "walk" || pose === "run";
  const swims = pose === "swim" || pose === "doze"; // doze: asleep on the water
  const sits = swims || pose === "rest" || pose === "sleep";
  const { len } = k;
  const top = k.h - 2 - len;
  const y = top - k.body.length + 1 + (sits ? len - 1 : 0);
  if (!sits) g.part((l) => k.legs.forEach((x, i) => {
    const forward = moving ? [1, 0, -1, 0][(frame + i * 2) % 4] : 0;
    const up = moving && (frame + i * 2) % 4 === 3 ? 1 : 0;
    leg(l, k.x + x, top, len, forward, up, 1, pal.y, pal.y);
    if (!up) l.px(k.x + x + forward + 1, top + len - 1, pal.y);
  }));
  g.part((l) => stamp(l, k.body, pal, k.x, y));
  const [hx, hy] = pose === "eat" && frame % 2 === 0 ? k.low : k.high;
  // a walking bird's head goes back and forth; asleep it's drawn in
  const [nx, ny] = moving ? [frame % 2, 0] : pose === "sleep" || pose === "doze" ? [-2, 2] : [0, 0];
  g.part((l) => stamp(l, k.head, pal, k.x + hx + nx, y + hy + ny));
  if (!swims) return;
  // the water closes over its belly, with a small wake
  const line = k.h - 2;
  g.data.fill(0, line * k.w);
  const wide = wideOf(k.body);
  const c = withAlpha("#e8f7ff", 0.8);
  g.rect(k.x - 2 - (frame % 2), line, 5, 1, c);
  g.rect(k.x + wide - 3 + (frame % 2), line, 5, 1, c);
  g.rect(k.x + 3, line + 1, wide - 6, 1, withAlpha("#e8f7ff", 0.45));
}

// Wings held still, seen from above: along the picture both wings reach up and down in it, towards us or away they span
// from side to side. frame 1 leans into the turn.
function soar(g, k, pal, view, frame) {
  const [cx, cy] = [Math.floor(k.w / 2), Math.floor(k.h / 2)];
  const { span, chord, neck } = k.span;
  const lean = frame % 2;
  const tone = (part) => (part > 0.72 ? pal.x : part > 0.35 ? pal.a : pal.B);
  if (view === "side") {
    const reach = [Math.round(span * 0.52) - lean * 2, Math.round(span * 0.52) + lean];
    for (const [side, long] of [[-1, reach[0]], [1, reach[1]]]) g.part((l) => {
      for (let i = 0; i <= long; i += 1) {
        const part = i / long;
        const wide = Math.max(2, Math.round(chord * (1 - part * 0.55)));
        const back = Math.round(part * part * chord * 0.7) - Math.round(Math.sin(part * Math.PI) * 1.5);
        for (let x = 0; x < wide; x += 1) l.px(cx + 2 - back - x, cy + side * i, x > wide * 0.62 ? pal.z ?? pal.x : tone(part));
      }
    });
    g.part((l) => {
      l.rect(cx - 7, cy - 1, 13, 3, pal.A);
      l.rect(cx - 7, cy + 1, 13, 1, pal.b);
      l.rect(cx - 9, cy - 1, 3, 3, pal.x);
      stamp(l, neck, pal, cx + 5, cy - 1);
    });
    return g;
  }
  g.part((l) => {
    for (const side of [-1, 1]) for (let i = 0; i <= span; i += 1) {
      const part = i / span;
      const lift = Math.round(part * k.span.up - Math.sin(part * Math.PI) * k.span.bend) + (lean ? side : 0);
      const thick = part > 0.8 ? 1 : part > 0.45 ? 2 : 3;
      for (let y = 0; y < thick; y += 1) l.px(cx + side * i, cy - lift + y, y === thick - 1 && thick > 1 ? pal.z ?? pal.x : tone(part));
    }
  });
  const away = view === "back";
  g.part((l) => {
    l.rect(cx - 2, cy - 1, 5, 4, pal.A);
    l.rect(cx - 1, cy + 3, 3, away ? 2 : 1, away ? pal.x : pal.b);
  });
  g.part((l) => stamp(l, k.span.face, away ? { ...pal, y: pal.w, e: pal.w, k: pal.p === BASE.p ? pal.w : pal.p, o: pal.w, r: pal.w } : pal, cx - 1, away ? cy - 3 : cy + 1));
  return g;
}

const BIRDS = {
  hen: {
    w: 18, h: 17, x: 3, shadow: 8, len: 4, legs: [3, 5],
    body: ["a........", "aa...aa..", "aAaaaAAa.", "aAABBBAAa", "baABBAAa.", ".bbaaab.."], head: [".rr..", "rAAA.", ".AeAo", ".AAAo", ".aAr."], high: [6, -4], low: [8, 3],
    fly: ["aa......rr.", "aAaaaaaAAA.", ".bAAAAAAeAo", "..bbbbbaAr."], wing: "small", wingAt: [6, 1],
  },
  rooster: {
    w: 24, h: 23, x: 4, shadow: 10, len: 5, legs: [6, 8],
    body: [".GG.........", "GggG........", "Gg.gG...nn..", "g..ggGaannaa", "g...gaaannAA", "....baBBBnAA", "....bbBBaaa.", ".....bbbbb.."], head: [".r.r..", ".rrrr.", ".nnnn.", ".nneno", "nnnnoo", "nnnrr.", ".nnr.."], high: [7, -4], low: [10, 3],
    fly: ["gG......rr.", "GggaaannnN.", ".baaaannneo", "..bbbbb.rr."], wing: "small", wingAt: [7, 1],
    poses: { call: [["...............", ".GG......r.r.oo", "GggG.....rrrroo", "Gg.gG....nneno.", "g..ggG..nnnnrr.", "g...gaaannnnr..", "....baBBBnna...", "....bbBBaaa....", ".....bbbbb.....", "......y.y......", "......y.y......", "......yyyy....."]] },
  },
  duck: {
    w: 20, h: 17, x: 3, shadow: 9, len: 3, legs: [4, 6],
    body: ["a.........", "Aa..aaaaa.", "aAaaBBBaAc", "baABBBBAAc", ".bAAAAAAa.", "..bbbbbb.."], head: [".HHH..", "HHHHH.", "HHeHoo", ".HHHo.", ".www.."], high: [7, -4], low: [9, 2],
    fly: ["a........HHH.", "AaaaaaaawHeHo", ".aAAAAAawHHoo", "..bbbbbb....."], wing: "small", wingAt: [7, 1],
  },
  crow: {
    w: 22, h: 19, x: 3, shadow: 9, len: 4, legs: [5, 7],
    body: [".......aaa", "....aaAAAa", "..aaBBAAAa", ".aBBBBBAa.", "aaBBBBaa..", "xxxaabb...", "xx........"], head: [".aaa..", "aAAAa.", "aAeAkk", "aAAakk", ".aa..."], high: [6, -4], low: [8, 4],
    fly: ["........aaa..", "aaaaaaaAAeAkk", "xaAAAAAAAAakk", "xx.bbbbbbb..."], wing: "small", wingAt: [8, 1],
  },
  pigeon: {
    w: 20, h: 17, x: 3, shadow: 8, len: 3, legs: [4, 6],
    body: ["......aAa", "...aAAAAa", ".aAAAAAAa", "xaBkBBAa.", "xxxkBaa..", "...bbb..."], head: [".cc..", "cCCc.", "cCrCo", ".GVc.", ".VG.."], high: [5, -3], low: [7, 2],
    fly: [".......cCc.", "xxaaaaAGrCo", ".xaAAAAVcc.", "...bbbb...."], wing: "small", wingAt: [6, 1],
  },
  gull: {
    w: 28, h: 21, x: 5, shadow: 10, len: 4, legs: [5, 7],
    body: [".......www.", "...aaawwww.", ".aaBBBBwwww", "kxBBBBBwww.", "kkxBBwwwb..", "....bbbb..."], head: [".www...", "wwwww..", "wwewyyy", ".wwwyr."], high: [6, -3], low: [8, 3],
    fly: [".........www..", "wwwwwwwwwwwewyy", ".wwwwwwwwwwwr.", "...bbbbbbb...."], wing: "large", wingAt: [9, 1],
    poses: { call: [["......yyr..", ".....wyyy..", "....wewyr..", "....wwww...", "....www....", ".aaBBwww...", "kxBBBwww...", "kkxBwwwb...", "...bbbb....", "....y.y....", "....y.y....", "....yyyy..."]] },
    span: { span: 12, chord: 5, up: 1, bend: -3, neck: ["www..", "wewyy", "www.."], face: ["www", "ewe", ".y."] },
  },
  pelican: {
    w: 36, h: 27, x: 5, shadow: 14, len: 4, legs: [6, 9],
    body: ["....aawww....", "..aaBBBwwww..", ".aBBBBBBwwwww", "kxBBBBBBBwwww", "kkxxBBBBwwwb.", ".kk.xxwwwwb..", "....bbbbbb..."], head: ["..ww........", ".wwww.......", ".wewyyyyyy..", ".wwwoooooooo", "..ww.OOOOO..", "..www.OOO...", "..aww.......", "..aww.......", ".awww......."], high: [8, -7], low: [11, 1],
    fly: ["...........www......", "wwwwwwwwwwwwewyyyyy.", "xwwwwwwwwwwwwwoooooo", "..bbbbbbbb....OOO..."], wing: "large", wingAt: [11, 1],
    span: { span: 16, chord: 7, up: 3, bend: 0, neck: ["ww......", "wewyyyyy", "wwoooo.."], face: ["www", "ewe", "yoy", ".o."] },
  },
  owl: {
    w: 26, h: 20, shadow: 9,
    fly: ["...aaaaaaww.", "aaaAAAAAwEkw", "bbAAsAAAwwow", "..bbbbbaaww."], wing: "large", wingAt: [8, 1],
    poses: { stand: [["wEewEew", "wEewEew"], ["EewwEew", "EewwEew"], ["wEewwEe", "wEewwEe"], ["wwwwwww", "keewkee"]].map((eyes) => [".a.....a.", "aaa...aaa", "aAAAaAAAa", `a${eyes[0]}a`, `a${eyes[1]}a`, "aawwowwaa", "aAwwwwwAa", "aBAsAsABa", "aBsAsAsBa", "bBAsAsABb", "bBAAsAABb", ".bbbbbbb.", "..yy.yy.."]),
      sleep: ["aaa...aaa", "aAAAaAAAa", "aAAAAAAAa", "akkwAwkka", "aawwowwaa", "aAwwwwwAa", "aBAsAsABa", "aBsAsAsBa", "bBAsAsABb", ".bbbbbbb.", "..yy.yy.."] },
  },
  vulture: {
    w: 38, h: 26, x: 10, shadow: 13, len: 4, legs: [6, 9],
    body: [".....aaaaa...", "...aaBBBBAa..", ".aaBBBBBBBAa.", "aBBBBBBBBBAa.", "xxBBBBBBBAa..", ".xxxxBBBaa...", "...xxbbbb...."], head: ["..ppp...", ".ppeppkk", ".pppppk.", ".pp.....", "wwww....", "wwwww..."], high: [8, -4], low: [10, 2],
    fly: ["..........pp.", "xxaaaaaaawpek", "xxaBBBBBaww.k", "...bbbbbb...."], wing: "large", wingAt: [8, 1],
    span: { span: 17, chord: 8, up: 5, bend: 0, neck: ["ww.p..", "wwpepk", "ww.p.."], face: ["www", "ppp", "pkp"] },
  },
};
BIRDS.moonhen = { ...BIRDS.hen, w: 22, h: 21, x: 4, high: [6, -5], low: [8, 2] };

// ---------------------------------------------------------------- the small, the wet and the strange

// Poses drawn whole, one picture or several in turn.
const CREATURES = {
  frog: {
    w: 16, h: 14, shadow: 8, poses: {
      stand: [["..e..e..", ".AeAAeA.", ".AAAAAA.", "aAwwwwAa", "aaAAAAaa", "ba....ab"], ["..e..e..", ".AeAAeA.", ".AAAAAA.", "aAAAAAAa", "aawwwwaa", "ba.ww.ab"]],
      walk: [["..e..e..", ".AeAAeA.", ".AAAAAA.", "aAwwwwAa", "aaAAAAaa", "ba....ab"], ["......ee..", "....AAeeA.", "..aAAAAAA.", ".aAAAAww..", "aa.aa..aa.", "a..........", "...........", "..........."]],
      swim: [["e..e", "AAAA"]],
    },
  },
  butterfly: { w: 11, h: 11, poses: { fly: [["Aa...aA", "aAa.aAa", ".aAkAa.", "..bkb..", ".bb.bb."], [".Aa.aA.", ".aAkAa.", "..akb..", "..bkb.."], ["..Aa...", "..aAk..", "...ak..", "..bbk.."], [".Aa.aA.", ".aAkAa.", "..akb..", "..bkb.."]], stand: [["..Aa.", ".aAa.", "..ak.", ".bbk."], ["Aa.aA", "aAkAa", ".bkb."]] } },
  moth: { w: 13, h: 12, poses: { fly: [["AA.....AA", "aAAa.aAAa", ".aAAkAAa.", "..bakab..", "...b.b..."], [".AA...AA.", ".aAA.AAa.", "..aAkAa..", "..bakab.."], ["..AA.AA..", "..aAkAa..", "..aAkAa..", "...bkb..."], [".AA...AA.", ".aAA.AAa.", "..aAkAa..", "..bakab.."]], stand: [["...a.a...", "...bkb...", ".aAAkAAa.", "aAAakaAAa", "bAa.k.aAb"]] } },
  lizard: {
    w: 24, h: 13, shadow: 12, poses: {
      stand: ["............aa..", "...........aAea.", "aa..aaaaaaaAAAAa", ".aaaAsAsAsAaaww.", "...bb.bbbb.bb..."],
      walk: [["............aa..", ".a.........aAea.", "a...aaaaaaaAAAAa", "aaaaAsAsAsAaaww.", "..bb.bbbbb..bb.."], ["............aa..", "a..........aAea.", "aa..aaaaaaaAAAAa", ".aaaAsAsAsAaaww.", "....bbbbb.bb...."]],
      alert: ["............aa.", "...........aAea", "...........AAAa", "..........aAAa.", "aa..aaaaaaAAa..", ".aaaAsAsAsAa...", "...bb.bbb.bb..."],
    },
  },
  scorpion: {
    w: 22, h: 15, shadow: 12, poses: {
      stand: ["..aa..........", ".a..ar........", "aA............", "aA.........aa.", "aAaaaaaaa.a.Aa", ".aAAAAAAAaa.a.", ".b.b.b.baaaa..", "b..b.b..b....."],
      walk: [["..aa..........", ".a..ar........", "aA............", "aA.........aa.", "aAaaaaaaa.a.Aa", ".aAAAAAAAaa.a.", ".b.b.b.baaaa..", "b..b.b..b....."], ["..aa..........", ".a..ar........", "aA............", "aA.........aa.", "aAaaaaaaa.a.Aa", ".aAAAAAAAaa.a.", "..b.b.b.aaaa..", ".b.b...b......"]],
      alert: ["...aaa.......aa.", "..a...r.....a..A", ".aA.........aa.a", ".aA..........aa.", ".aAaaaaaaa..aa..", "..aAAAAAAAaaa...", "..b.b.b.baaaaa..", ".b..b.b..b...Aa."],
    },
  },
  crab: {
    w: 22, h: 15, shadow: 12, poses: {
      stand: ["A...........A", "aA..w...w..Aa", ".a..a...a..a.", ".aaaAAAAAaaa.", "..aAAAAAAAa..", "..baaaaaaab..", ".b.b.b.b.b.b.", "b..b.....b..b"],
      walk: [["A...........A", "aA..w...w..Aa", ".a..a...a..a.", ".aaaAAAAAaaa.", "..aAAAAAAAa..", "..baaaaaaab..", ".b.b.b.b.b.b.", "b..b.....b..b"], ["A...........A", "aA..w...w..Aa", ".a..a...a..a.", ".aaaAAAAAaaa.", "..aAAAAAAAa..", "..baaaaaaab..", "b.b.b...b.b.b", "..b..b.b..b.."]],
      alert: [["AA.........AA", "A.A.......A.A", "aAa.w...w.aAa", ".a..a...a..a.", ".aaaAAAAAaaa.", "..aAAAAAAAa..", "..baaaaaaab..", ".b.b.b.b.b.b."], ["A.A.......A.A", "AAA.......AAA", "aAa.w...w.aAa", ".a..a...a..a.", ".aaaAAAAAaaa.", "..aAAAAAAAa..", "..baaaaaaab..", ".b.b.b.b.b.b."]],
    },
  },
  spider: {
    w: 24, h: 15, shadow: 13, poses: {
      stand: ["..b..b.....b..b..", ".b.bb.b...b.bb.b.", "b...b.baaab.b...b", "..b..baAAAab..b..", ".b.bbaAAAAAabb.b.", "b.b..aAAAAAa..b.b", "..b.b.ArArA.b.b..", ".b.b...aaa...b.b.", "b..b..b...b..b..b"],
      walk: [["..b..b.....b..b..", ".b.bb.b...b.bb.b.", "b...b.baaab.b...b", "..b..baAAAab..b..", ".b.bbaAAAAAabb.b.", "b.b..aAAAAAa..b.b", "..b.b.ArArA.b.b..", ".b.b...aaa...b.b.", "b..b..b...b..b..b"], [".b...b.....b...b.", ".b.bb.b...b.bb.b.", ".b..b.baaab.b..b.", ".bb..baAAAab..bb.", "b..bbaAAAAAabb..b", "b.b..aAAAAAa..b.b", "bb..b.ArArA.b..bb", "..b.b..aaa..b.b..", ".b..b.b...b.b..b."]],
    },
  },
  beetle: {
    w: 34, h: 23, shadow: 22, poses: {
      stand: ["......................n.", ".....................nn.", ".......aaaaaa.......nn..", "....aaaACCAAaaaa...nn...", "...aAACCAAAAbAAAaannn.nn", "..aAACAAAAAAbAAAAannnnn.", ".aAAAAAAAAAAbAAAAaeann..", ".aAAAAAAAAAbAAAAAaaaa...", ".baaaaaaaaabaaaaabaa....", "..bbbbbbbbbbbbbbbb.b....", "...k...k.k....k..k......", "..kk..k...k..k....kk....", "..k...k....k.k.....k...."],
      sleep: [".......aaaaaa...........", "....aaaACCAAaaaa........", "...aAACCAAAAbAAAaa......", "..aAACAAAAAAbAAAAan.....", ".aAAAAAAAAAAbAAAAann....", ".aAAAAAAAAAbAAAAAannn...", ".baaaaaaaaabaaaaabbn....", "..bbbbbbbbbbbbbbbb......"],
      walk: [["......................n.", ".....................nn.", ".......aaaaaa.......nn..", "....aaaACCAAaaaa...nn...", "...aAACCAAAAbAAAaannn.nn", "..aAACAAAAAAbAAAAannnnn.", ".aAAAAAAAAAAbAAAAaeann..", ".aAAAAAAAAAbAAAAAaaaa...", ".baaaaaaaaabaaaaabaa....", "..bbbbbbbbbbbbbbbb.b....", "...k...k.k....k..k......", "..kk..k...k..k....kk....", "..k...k....k.k.....k...."], ["......................n.", ".....................nn.", ".......aaaaaa.......nn..", "....aaaACCAAaaaa...nn...", "...aAACCAAAAbAAAaannn.nn", "..aAACAAAAAAbAAAAannnnn.", ".aAAAAAAAAAAbAAAAaeann..", ".aAAAAAAAAAbAAAAAaaaa...", ".baaaaaaaaabaaaaabaa....", "..bbbbbbbbbbbbbbbb.b....", "....k..k..k..k...k......", "...k....k.k...k..k......", "...k....k..k..k..kk....."]],
    },
  },
  mole: {
    w: 20, h: 15, shadow: 11, poses: {
      stand: ["...aaaaaa....", ".aaAAAAAAaa..", "aAAAAAAAAAea.", "aAAAAAAAAAApp", "baAAAAAAAAap.", ".bpp.bbbpppb."],
      walk: [["...aaaaaa....", ".aaAAAAAAaa..", "aAAAAAAAAAea.", "aAAAAAAAAAApp", "baAAAAAAAAap.", ".bpp.bbbpppb."], [".............", "...aaaaaa....", ".aaAAAAAAaaa.", "aAAAAAAAAAeap", "aAAAAAAAAAApp", "bpp.bbbb.ppp."]],
      peek: [["....aaaa....", "...aAAAAa...", "...AeAAeA...", "...AAppAA...", "..ppappapp..", ".sSspssSpss.", "sSSSSSsSSSSs"], ["............", "............", "....aaaa....", "...aAAAAa...", "...AeAAeA...", ".sSsAppAsss.", "sSSSSSsSSSSs"]],
      hidden: ["....ss......", "..sSSSss....", ".sSSsSSSSss.", "sSSSSSsSSSSs"],
    },
  },
  glowworm: { w: 22, h: 12, poses: { stand: [["......aa", "GGgaaaae", "gggbbbb."], ["......aa", "Gggaaaae", "gggbbbb."]], walk: [["......aa", "GGgaaaae", "gggbbbb."], ["...aa...", "..aaaaaa", "GGgb.aae", "ggg..bb."]] } },
  olm: { w: 28, h: 13, poses: {} },
  snake: { w: 30, h: 19, shadow: 0, poses: { alert: ["......aAAAa.....", ".....aAwAwAa....", ".....aAAAAea....", "....aaAAAAAar...", "....asAyyAsa....", ".....aAyyAa.....", "......ayya......", "......aAAa......", "...aaaaAAaaaa...", ".aaAAsAAAsAAAaa.", "aAAsAAaaaaAsAAAa", "baaAAAAsAAAAAaab", ".bbbbbbbbbbbbbb."], sleep: ["......aaaa......", "...aaaAAAAaaa...", ".aaAAsaaaaAsAea.", "aAAsAAAAsAAAAAAr", "baaAAAsAAAAAaab.", ".bbbbbbbbbbbbb.."] } },
  seal: {
    w: 34, h: 20, shadow: 22, poses: {
      stand: [["................aaaa..", "...............aAAAAa.", "..............aAAAeAAa", "..............aAAAAAAk", "........aaaaaaAAAAAww.", ".a..aaaaAAAAAAAAAAaa..", ".aaaAAAsAAAsAAAAAAa...", "aaAAAAAAAsAAAAsAAAb...", ".abbaaaaaaaaaaaAAb....", "a...bbbbbbbbbbaaa.b...", "...............aaaa..."]],
      rest: ["......................", "........aaaaaa..aaaa..", ".a..aaaaAAAAAAaaAAAAa.", ".aaaAAAsAAAsAAAAAAeAAa", "aaAAAAAAAsAAAAsAAAAAAk", ".abbaaaaaaaaaaaaaAAww.", "a...bbbbbbbbbbbaaaaa.."],
      call: [["................aaaaa.", "...............aAAeAAk", "..............aAAAAArr", "..............aAAAAww.", "........aaaaaaAAAAA...", ".a..aaaaAAAAAAAAAAa...", ".aaaAAAsAAAsAAAAAAa...", "aaAAAAAAAsAAAAsAAAb...", ".abbaaaaaaaaaaaAAb....", "a...bbbbbbbbbbaaa.b...", "...............aaaa..."], ["................aaaa..", "...............aAAAAa.", "..............aAAAeAAa", "..............aAAAAAAk", "........aaaaaaAAAAAww.", ".a..aaaaAAAAAAAAAAaa..", ".aaaAAAsAAAsAAAAAAa...", "aaAAAAAAAsAAAAsAAAb...", ".abbaaaaaaaaaaaAAb....", "a...bbbbbbbbbbaaa.b...", "...............aaaa..."]],
      swim: [["...aaaa...", "..aAAAAa..", "..AeAAeA..", "..AAkkAA..", ".wwwwwwww."], ["..........", "...aaaa...", "..aAAAAa..", "..AeAAeA..", "wwAAkkAAww"]],
    },
  },
  dolphin: {
    w: 38, h: 28, poses: {
      swim: [["....aa....", "...aAa....", "..aAAaa...", "wwAAAAAAww", ".wwwwwwww."], ["..........", "....aa....", "...aAAa...", "wwwAAAAwww", ".wwwwwwww."]],
    },
  },
  bat: {
    w: 24, h: 18, poses: {
      fly: [["a...............a", "aa.............aa", "aba...b...b...aba", ".abba.bA.Ab.abba.", ".abbbaaAAAaabbba.", "..a.abreAerba.a..", "......aAwAa......", ".......aaa......."], ["......b...b......", ".aaaa.bA.Ab.aaaa.", "abbbbaaAAAaabbbba", "abbbbbreAerbbbbba", "a.a.abaAwAaba.a.a", ".......aaa......."], ["......b...b......", "......bA.Ab......", "...aaaaAAAaaaa...", "..abbbreAerbbba..", ".abbabaAwAababba.", ".aba...aaa...aba.", ".aa...........aa.", ".a.............a."], ["......b...b......", ".aaaa.bA.Ab.aaaa.", "abbbbaaAAAaabbbba", "abbbbbreAerbbbbba", "a.a.abaAwAaba.a.a", ".......aaa......."]],
      hang: [["..k.k..", ".ababa.", ".abbba.", "aabbbaa", "aabbbaa", ".aAAAa.", ".eAAAe.", ".aAwAa.", "..b.b.."]],
    },
  },
  drone: {
    w: 24, h: 20, poses: { fly: [["wwwww....wwwww", "..k........k..", "..bAAAAAAAAb..", "..aASSaaSSAa..", "...aAAAAAAa...", "....k.cc.k....", "...cCCCCCCc...", "...cCCxxCCc...", "...cCCxxCCc...", "....cccccc...."], [".www......www.", "..k........k..", "..bAAAAAAAAb..", "..aASSaaSSAa..", "...aAAAAAAa...", "....k.cc.k....", "...cCCCCCCc...", "...cCCxxCCc...", "...cCCxxCCc...", "....cccccc...."]], stand: [["..k........k..", "..bAAAAAAAAb..", "..aASSaaSSAa..", "...aAAAAAAa...", "...k..kk..k..."]] },
  },
  peeper: {
    w: 26, h: 24, shadow: 0, poses: {
      hidden: ["....................", "....vvvvvvvvvvvv....", "..vvVVVVVVVVVVVVvv..", ".vVVVkkkkkkkkkkVVVv.", ".vVkkkkkkkkkkkkkkVv.", "..vvVkkkkkkkkkkVvv..", "....vvvvvvvvvvvv...."],
      peek: [["......ww....ww......", ".....wEww..wwEw.....", ".....wEww..wwEw.....", "......wwa..aww......", "....vvvaavvaavvv....", "..vvVVVaaAAaaVVVvv..", ".vVVVkaAAAAAAakVVVv.", ".vVkkkAAAAAAAAkkkVv.", "..vvVkkkkkkkkkkVvv..", "....vvvvvvvvvvvv...."], ["......ww....ww......", ".....wwEw..wEww.....", ".....wwEw..wEww.....", "......wwa..aww......", "....vvvaavvaavvv....", "..vvVVVaaAAaaVVVvv..", ".vVVVkaAAAAAAakVVVv.", ".vVkkkAAAAAAAAkkkVv.", "..vvVkkkkkkkkkkVvv..", "....vvvvvvvvvvvv...."]],
      stand: [["...ww....ww...", "..wEww..wwEw..", "..wEww..wwEw..", "...wwa..aww...", "....a....a....", "...aaaaaaaa...", "..aAAAAAAAAa..", ".aAAsAAAAsAAa.", ".aAAAAAAAAAAa.", ".aAAAkkkkAAAa.", ".aaAAApqAAAaa.", "..baAAAAAAab..", "...bbbbbbbb...", "...aa....aa..."], ["..............", "...ww....ww...", "..wwEw..wEww..", "..wwEw..wEww..", "...wwa..aww...", "...aaaaaaaa...", "..aAAAAAAAAa..", ".aAAsAAAAsAAa.", ".aAAAAAAAAAAa.", ".aAAAkkkkAAAa.", ".aaAAAAAAAAaa.", "..baAAAAAAab..", "...bbbbbbbb...", "...aa....aa..."]],
    },
  },
};
CREATURES.peeper.poses.walk = CREATURES.peeper.poses.stand;
Object.assign(KITS, nightKits(KITS, KINDS.deer.stag));
Object.assign(BIRDS, nightBirds(BIRDS));
Object.assign(CREATURES, nightCreatures(CREATURES));

// A body along a wave, thick in the middle: the snake on the sand, the olm in its lake.
function wave(l, { x, y, long, tall, turn, thick, head }, color) {
  for (let i = 0; i <= long; i += 1) {
    const k = i / long;
    const wide = Math.max(1, Math.round(thick * Math.min(1, k * 3.2) * (k > 0.86 ? 0.8 : 1)));
    const yy = y + Math.round(Math.sin(k * 8 - (turn * Math.PI) / 2) * tall * (1 - k * 0.45));
    l.rect(x + i, yy - Math.floor(wide / 2), 1, wide, color(i, k));
    if (i === long) head?.(x + i, yy);
  }
}
function paintSnake(g, pal, frame) {
  g.part((l) => wave(l, { x: 2, y: 12, long: 21, tall: 3, turn: frame, thick: 3, head: (x, y) => stamp(l, [".aaa.", "aAAea", "aAAAAr", ".bbb."], pal, x - 1, y - 2) }, (i) => (i % 5 < 2 ? pal.s : pal.A)));
}
function paintOlm(g, pal, frame) {
  g.part((l) => {
    wave(l, { x: 2, y: 6, long: 17, tall: 1.6, turn: frame, thick: 3, head: (x, y) => {
      stamp(l, ["r.r...", "rrAAA.", "aAAAAA", "rrAAA.", "r.r..."], pal, x - 1, y - 2);
    } }, (i) => (i % 6 === 0 ? pal.a : pal.A));
    l.rect(7, 8 + (frame % 2), 1, 2, pal.a);
    l.rect(15, 8 + ((frame + 1) % 2), 1, 2, pal.a);
  }, { outline: "#7a3f58" });
}

// Out of the water in an arc: rising, over the top, going in. The back is dark, the belly light.
function paintDolphin(g, pal, frame) {
  const turn = [-0.75, 0, 0.75][frame % 3];
  const [n, bend] = [30, 0.85];
  const line = [];
  let [x, y] = [0, 0];
  for (let i = 0; i <= n; i += 1) {
    const angle = turn + bend * (i / n - 0.5);
    line.push([x, y, angle]);
    x += Math.cos(angle) * 0.92;
    y += Math.sin(angle) * 0.92;
  }
  const [mx, my] = line[n / 2];
  const at = (i, up = 0) => [19 + line[i][0] - mx + Math.sin(line[i][2]) * up, 14 + line[i][1] - my - Math.cos(line[i][2]) * up];
  g.part((l) => {
    poly(l, [at(17, 3), at(11, 7.5), at(12, 2)], pal.a); // the fin on its back
    poly(l, [at(3), at(0, 4.5), at(1, 0), at(0, -4.5)], pal.a); // the tail
    poly(l, [at(21, -2), at(16, -6.5), at(18, -1.5)], pal.a);
    for (let i = 2; i <= n; i += 0.5) {
      const k = i / n;
      const thick = k > 0.93 ? 1 : 3.9 * Math.sin(Math.PI * Math.min(1, 0.08 + k * 0.86)) ** 0.75;
      for (let up = -thick; up <= thick; up += 0.5) {
        const [px, py] = at(Math.floor(i), up);
        l.px(Math.round(px), Math.round(py), up < -thick * 0.25 ? pal.w : up > thick * 0.55 ? pal.A : pal.a);
      }
    }
  });
  const [ex, ey] = at(26, 0.8);
  g.px(Math.round(ex), Math.round(ey), OUTLINE);
}

// The jelly that floats over the moon: a bell of light with something slowly beating in it, and long threads.
function paintDrifter(g, pal, frame) {
  const beat = [0, 1, 2, 1][frame % 4];
  halo(g, 12, 9, 9, pal.A, 0.2);
  const [rx, ry] = [6.5 + beat * 0.5, 6 - beat * 0.5];
  for (let k = 0; k < 5; k += 1) for (let y = 0; y < 11 - Math.abs(k - 2) * 2; y += 1) g.rect(8 + k * 2 + Math.round(Math.sin(y * 0.7 + frame * 1.57 + k) * 1.2), 12 + y, 1, 1, withAlpha(k % 2 ? pal.A : pal.a, 0.85 - y * 0.06));
  g.part((l) => {
    for (let y = 2; y <= 12; y += 1) for (let x = 3; x <= 21; x += 1) {
      const [dx, dy] = [(x + 0.5 - 12.5) / rx, (y + 0.5 - 9.5) / ry];
      if (dx * dx + dy * dy > 1 || y > 11 + ((x + frame) % 3 === 0 ? 1 : 0)) continue;
      l.px(x, y, dx + dy < -0.7 ? pal.w : dx * dx + dy * dy < 0.3 ? pal.c : dy > 0.05 ? pal.a : pal.A);
    }
  }, { outline: pal.b });
}

// An eye that floats. look: where the pupil sits, 0-8 as on a clock without a middle (0 is straight ahead); 9 shut.
function paintGazer(g, pal, frame, look) {
  const flap = frame % 2;
  halo(g, 11, 11, 11, pal.A, 0.16);
  for (const side of [-1, 1]) g.part((l) => stamp(l, side < 0 ? (flap ? ["bb...", "abb..", ".aab.", "...a."] : ["...a.", ".aab.", "abb..", "bb..."]) : flap ? ["...bb", "..bba", ".baa.", ".a..."] : [".a...", ".baa.", "..bba", "...bb"], pal, side < 0 ? 1 : 16, flap ? 7 : 10));
  g.part((l) => ball(l, 11, 11, 6, 6, ["#c9b4e6", "#f4eaff", "#ffffff"]));
  if (look === 9) {
    for (let x = 6; x <= 15; x += 1) for (let y = 6; y <= 15; y += 1) if ((x - 10.5) ** 2 + (y - 10.5) ** 2 <= 30) g.px(x, y, y < 11 ? pal.a : pal.A);
    return g.rect(6, 11, 10, 1, OUTLINE);
  }
  const a = ((look - 1) * Math.PI) / 4;
  const [cx, cy] = look ? [11 + Math.round(Math.cos(a) * 2.4), 11 + Math.round(Math.sin(a) * 2.4)] : [11, 11];
  ball(g, cx, cy, 3, 3, [pal.i, pal.I, pal.I]);
  g.rect(cx - 1, cy - 1, 2, 2, OUTLINE);
  return g.px(cx - 2, cy - 2, "#ffffff");
}

// A snail that carries the time, a little wrong. frame: where the hands are, 0-11.
function paintClocksnail(g, pal, pose, frame) {
  const hides = pose === "hidden";
  if (!hides) g.part((l) => stamp(l, ["................E..E", "................a..a", "................aaaa", "...............aAAAa", "a.............aAAAAk", "aaa.aaaaaaaaaaAAAAa.", ".aaAAAAAAAAAAAAAAa..", "..bbbbbbbbbbbbbbb..."], pal, 3 + (pose === "walk" ? Math.floor(frame / 2) % 2 : 0), 11));
  const [x, y] = [11, hides ? 12 : 9];
  g.part((l) => ball(l, x, y, 7, 7, ramp(pal.s)));
  g.part((l) => ball(l, x, y, 5, 5, ["#d9cdf0", "#f7f0ff", "#ffffff"]), { outline: pal.t });
  for (const [dx, dy] of [[0, -4], [3, 0], [0, 3], [-4, 0]]) g.px(x + dx, y + dy, pal.t);
  const hand = (turn, long, color) => { for (let k = 0; k <= long; k += 0.5) g.px(x - 0.5 + Math.sin(turn) * k, y - 0.5 - Math.cos(turn) * k, color); };
  hand(-(frame * Math.PI) / 6, 3, OUTLINE);
  hand(-(frame * Math.PI) / 72 + 1, 2, pal.r);
}

// A crane folded from one sheet of paper: it stands, or beats two stiff wings.
function paintPaperbird(g, pal, pose, frame) {
  const flat = (points, color) => g.part((l) => poly(l, points, color));
  if (pose === "sleep") {
    flat([[3, 17], [13, 9], [23, 17]], pal.a);
    flat([[3, 17], [13, 9], [13, 17]], pal.A);
    return flat([[13, 13], [19, 17], [13, 17]], pal.b);
  }
  if (pose === "stand" || pose === "eat" || pose === "rest") {
    const low = pose === "eat" && frame % 2 === 0 ? 5 : 0;
    flat([[3, 6], [10, 15], [5, 17]], pal.b);
    flat([[17, 5 + low], [22, 8 + low], [14, 16], [12, 13]], pal.a);
    flat([[17, 5 + low], [22, 8 + low], [18, 8 + low]], pal.r);
    flat([[8, 5], [16, 14], [9, 18], [6, 14]], pal.A);
    return flat([[8, 5], [16, 14], [9, 18]], pal.a);
  }
  const up = [-9, -3, 5, -3][frame % 4];
  flat([[1, 9], [10, 11], [5, 14]], pal.b);
  flat([[9, 12], [15, 12 + up], [16, 12]], pal.b);
  flat([[12, 12], [21, 7], [16, 14]], pal.a);
  flat([[20, 7], [25, 9], [20, 9]], pal.r);
  flat([[7, 11], [17, 12], [11, 16]], pal.A);
  return flat([[7, 12], [10, 13 + up], [16, 13]], pal.A);
}

// The night sky on four legs: the stag's shape, filled with stars that go on and off, its edge a line of light.
function paintStardeer(g, look, how) {
  const kit = look === 1 ? KITS.deer : KINDS.deer.stag;
  const from = picture(kit.w, kit.h);
  quad(from, kit, { ...BASE, ...LOOKS.deer[1], kit: null }, how);
  const line = parse(look === 1 ? "#ff9ae0" : "#8affea");
  for (let y = 0; y < kit.h; y += 1) for (let x = 0; x < kit.w; x += 1) {
    const i = y * kit.w + x;
    const value = from.data[i];
    if (value >>> 24 < 200) continue;
    const edge = value === parse(OUTLINE) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => x + dx < 0 || x + dx >= kit.w || y + dy < 0 || y + dy >= kit.h || from.data[(y + dy) * kit.w + x + dx] >>> 24 < 200);
    if (edge) g.data[i] = line;
    else {
      const star = hash8(x, y, 7 + look);
      const on = star > 238 && (star + how.frame * 3) % 4 < 3;
      g.px(x, y, on ? (star % 2 ? "#ffffff" : "#ffd98a") : hash8(x >> 2, y >> 2, 3) > 150 ? "#3a1d6e" : y > kit.h * 0.55 ? "#160c33" : "#241150");
    }
  }
  halo(g, Math.floor(kit.w / 2), Math.floor(kit.h * 0.6), 13, look === 1 ? "#ff9ae0" : "#8affea", 0.1);
}
function parse(color) {
  const value = Number.parseInt(color.slice(1), 16);
  return ((255 << 24) | ((value & 255) << 16) | (value & 0xff00) | (value >>> 16)) >>> 0;
}

Object.assign(LOOKS, nightLooks, {
  hen: [
    coat("#fffaf0", "#e8dccb", "#b3a291", { B: "#d6c6b2" }), coat("#d98a4a", "#b3632c", "#74401f", { B: "#8f4c22" }), coat("#5f5563", "#443b49", "#2b2530", { B: "#7a6f7e" }), coat("#f0cf8c", "#d4aa5c", "#96733a", { B: "#b98d48" }),
  ],
  rooster: [coat("#f08a3a", "#c75a22", "#7f3517", { n: "#f5b84a", N: "#f5b84a", B: "#8f3a1a", G: "#3fae8c", g: "#1f6f66", x: "#5c2a18" }), coat("#ffffff", "#e6ddd2", "#b0a497", { n: "#fff6e2", N: "#fff6e2", B: "#cfc2b2", G: "#4a5f9c", g: "#2a3a66", x: "#9c8f82" })],
  duck: [
    coat("#cfc6bd", "#a89e98", "#746b6c", { B: "#8f8486", H: "#2fa36b", c: "#7a4a30", o: "#f5cf4a", x: "#4a4350", y: "#f08a3c" }),
    coat("#c99f6e", "#a47a4c", "#6f4f32", { B: "#875f3a", H: "#b58a5a", c: "#8f6840", w: "#a47a4c", x: "#5c4028", y: "#f08a3c" }),
    coat("#ffffff", "#ece6de", "#bdb4ab", { B: "#ded6cc", H: "#ffffff", c: "#ece6de", x: "#c9c0b6", y: "#f08a3c" }),
    coat("#ffe27a", "#f0c044", "#b98a2a", { H: "#ffe27a", o: "#e8833a", y: "#e8833a", kit: "duckling" }),
  ],
  crow: [coat("#5a5a86", "#38364f", "#23212f", { B: "#46446a", x: "#1b1926", y: "#5a5564", k: "#6b6676", o: "#6b6676", e: "#f4f1ff" })],
  pigeon: [
    coat("#a9b3c9", "#7f8aa6", "#565f7a", { B: "#c4ccdc", x: "#454c64", k: "#3a3f55", c: "#5a6580", C: "#7683a3", G: "#3fae8c", V: "#a85ab8", y: "#e8706a", r: "#ff8a3c", o: "#d9d3dc" }),
    coat("#ffffff", "#dfe0e8", "#a4a7b8", { B: "#ffffff", x: "#b9bccb", k: "#8a8fa6", c: "#cfd1dc", C: "#ffffff", G: "#a7d9c6", V: "#d9b3e0", y: "#e8706a", r: "#c9402e", o: "#f0c8a8" }),
    coat("#c08a72", "#9a6652", "#69433a", { B: "#d6a68e", x: "#4f332e", k: "#3f2a28", c: "#7a4f44", C: "#a56f5c", G: "#6f9a6a", V: "#b56a8a", y: "#e8706a", r: "#ff8a3c", o: "#e8d3c8" }),
  ],
  gull: [coat("#ffffff", "#cdd7e4", "#8b95a8", { z: "#9aa6ba", B: "#bcc7d8", x: "#3a3f4e", k: "#23252f", y: "#ffb52e", r: "#e2443f" }), coat("#d9c9b8", "#a8967f", "#7d6e5e", { B: "#bfae98", w: "#ede3d6", x: "#574b42", k: "#3a322e", y: "#c98f5a", r: "#8f4a3a" })],
  pelican: [coat("#ffffff", "#e6dfe0", "#b0a4ac", { z: "#6b6472", B: "#fff3ea", x: "#3f3a48", k: "#2a2633", y: "#f7c04a", o: "#f08a3c", O: "#ffb871" })],
  owl: [coat("#f4f6fb", "#c7cedd", "#8a93a8", { B: "#dfe5ef", s: "#7d879e", x: "#9aa4b8", w: "#ffffff", E: "#ffc83d", k: "#ffb21f", y: "#7d879e" }), coat("#b98a5c", "#8a6038", "#573a22", { B: "#a07246", s: "#ead2ac", x: "#5c3f27", w: "#f2e2c4", k: "#ffb21f", E: "#ffb21f", y: "#e0a030" })],
  vulture: [coat("#7a5f52", "#57423a", "#362826", { B: "#6a5046", x: "#2c2224", p: "#e8938a", w: "#efe4d2", k: "#3a3036", y: "#b08a6a" })],
  moonhen: [coat("#ffffff", "#dfe4f0", "#a5adc2", { B: "#c6cede", r: "#ff6fae", y: "#f08a3c" }), coat("#bfe8f7", "#8fc2da", "#5b86a0", { B: "#74a8c4", r: "#ff6fae", y: "#f08a3c" })],
  frog: [coat("#8fd05a", "#5fa23c", "#3a6b2a", { w: "#e6f2b0" }), coat("#c9b04a", "#9a8430", "#615320", { w: "#f2e6b0" })],
  butterfly: [["#ffb03a", "#e8702a"], ["#7fb8ff", "#3f78d9"], ["#ffffff", "#e2dcef"], ["#ffe45a", "#e2b32a"], ["#ff8ac0", "#cf4a90"]].map(([A, a]) => coat(A, a, "#8a3f2a", { b: a })),
  moth: [coat("#f2e6d0", "#c9b498", "#8f7c68"), coat("#a8fff0", "#58c9c0", "#2f7f86"), coat("#ffb8e0", "#d977b0", "#8f4a7c")],
  lizard: [coat("#a9c95a", "#7a9c3a", "#4f6a2a", { s: "#e0b84a", w: "#e8eec0" }), coat("#e0a45a", "#b87838", "#7a4a24", { s: "#7a4a24", w: "#f7e0b8" }), coat("#6fc9d0", "#3f94a3", "#2a6070", { s: "#f08a3c", w: "#d5f2ef" })],
  scorpion: [coat("#6a4a5c", "#4a3042", "#2f1e2c", { r: "#ff8a3c" }), coat("#e0a850", "#b57c30", "#7a4f20", { r: "#c8402e" })],
  snake: [coat("#d9a85a", "#b07f3a", "#745024", { s: "#8a4f2a", y: "#f7e3b0", w: "#fff4dc" }), coat("#8f9a5a", "#69743c", "#434b28", { s: "#3a4028", y: "#e3e0a8", w: "#fff4dc" })],
  crab: [coat("#ff7a4a", "#d94a2a", "#93291c"), coat("#6fa8d9", "#4478ad", "#2b4c74"), coat("#e8b06a", "#c08040", "#7f5028")],
  spider: [coat("#f4ecf2", "#cdbfcf", "#94839c", { r: "#e2443f" }), coat("#d9f2ea", "#a5cfc4", "#6d978f", { r: "#ff5fa2" })],
  beetle: [coat("#3fbfa8", "#22806f", "#12463f", { C: "#a8fff0", n: "#4a3a34", k: "#6a5262" }), coat("#b56ae0", "#7a3aa8", "#431d63", { C: "#f0c8ff", n: "#4a3a34", k: "#6a5262" }), coat("#e0964a", "#a85f24", "#643513", { C: "#ffe0a8", n: "#4a3a34", k: "#6a5262" })],
  mole: [coat("#6a6078", "#4b4358", "#302a3b", { s: "#5a4a40", S: "#7d685a" })],
  glowworm: [coat("#d9e8b0", "#a8b878", "#6c7a4a", { G: "#d8ff9a", g: "#7be05a" }), coat("#c8e4f0", "#90b4c8", "#5a7a90", { G: "#b8fff4", g: "#3fd9d0" })],
  olm: [coat("#ffd9d2", "#eeb0ac", "#b87a80", { r: "#ff5f6e" })],
  seal: [coat("#a5adbb", "#7a8294", "#4f5567", { s: "#59607a", w: "#dfe4ea", r: "#b5404a" }), coat("#8a7568", "#64534a", "#40342f", { s: "#4a3c36", w: "#d9cabb", r: "#b5404a" }), coat("#ffffff", "#e3e6ee", "#acb3c4", { s: "#e3e6ee", w: "#ffffff", r: "#b5404a" })],
  dolphin: [coat("#7fa0c4", "#567699", "#38516f", { w: "#dfeaf4" })],
  bat: [coat("#8a6f94", "#5c4668", "#3f2f4a", { r: "#ffb54d", w: "#f4e8f2" }), coat("#b08a76", "#7a5a4c", "#543c34", { r: "#ffb54d", w: "#f7ead8" })],
  drone: [coat("#e6ecf4", "#aab4c6", "#6a7388", { w: "#c8d4e8", S: "#6ff0dc", c: "#a8713a", C: "#d9a05c", x: "#ff5fa2" }), coat("#ffcf4d", "#d99a2a", "#8f621c", { w: "#f0e6c8", S: "#ff5fa2", c: "#5a7fb0", C: "#8fb4e0", x: "#ffffff" }), coat("#5a5478", "#403b5c", "#2a2640", { w: "#8a84b0", S: "#fff1a8", c: "#a83a4a", C: "#e0606a", x: "#ffe07a" })],
  peeper: [coat("#c9a8f0", "#9a78cc", "#644a93", { s: "#e8d4ff", v: "#7d8190", V: "#b4b8c4", E: "#16121f", k: "#2b2536" }), coat("#8fe0c0", "#5bb394", "#357a66", { s: "#d0ffe8", v: "#7d8190", V: "#b4b8c4", E: "#16121f", k: "#2b2536" })],
  drifter: [{ A: "#8fe3ff", a: "#4fa8e0", b: "#2f5fa8", c: "#e6fbff" }, { A: "#ffb0e8", a: "#d070c8", b: "#7a3a90", c: "#fff0fc" }, { A: "#b8ffb0", a: "#62cf8a", b: "#2f7f60", c: "#f2fff0" }],
  gazer: [{ A: "#ff9ad0", a: "#d8559e", b: "#ffd0ea", I: "#3fd6c8", i: "#1f8f8a" }, { A: "#8af5ea", a: "#3fb8b0", b: "#d5fffa", I: "#ff9a3c", i: "#c05a1a" }, { A: "#ffe08a", a: "#d9a23a", b: "#fff4cc", I: "#9a6af0", i: "#5f3ab8" }],
  skyeel: [{ A: "#6ff0dc", a: "#27a89e", b: "#ff7ac0", c: "#e6fffb" }, { A: "#ffb0e0", a: "#d8559e", b: "#ffcf4d", c: "#fff0fa" }],
  stardeer: [{}, {}],
  clocksnail: [coat("#ffd0ea", "#e08ac0", "#93508a", { E: "#16121f", s: "#3fb8b0", t: "#1f6f7a" }), coat("#c8fff4", "#7ad0c4", "#3f8a86", { E: "#16121f", s: "#e0963a", t: "#8a4a1c" })],
  paperbird: [{ A: "#ffffff", a: "#e6dcf7", b: "#b8a5dc", r: "#ff7ac0" }, { A: "#fff1a8", a: "#f0cc62", b: "#c0903a", r: "#e2443f" }, { A: "#a8fff4", a: "#5fd6cc", b: "#2f8f93", r: "#ffffff" }],
});
KINDS.duck = { duckling: { ...BIRDS.duck, w: 14, h: 12, x: 3, shadow: 6, len: 2, legs: [2, 4], body: ["a..aa..", "AaAAAa.", "bAAAAa.", ".bbbb.."], head: [".HH.", "HHHH", "HeHoo", ".HH."], high: [3, -3], low: [5, 1] } };

// ---------------------------------------------------------------- one picture

const TINY = { snake: [30, 19], olm: [28, 13], drifter: [25, 26], gazer: [22, 22], clocksnail: [28, 21], paperbird: [27, 24], ...NIGHT_SIZES };
export const EEL = { long: 24, gap: 4 }; // how many joints a sky eel has, and how far apart (px)

export const looksOf = (species) => LOOKS[species].length;

// The picture of an animal, looking right: { look, pose, frame, view: "side" | "front" | "back", gaze (gazer), helmet (a cat on the moon) }.
// Its feet are in the middle, two rows above the bottom.
export function animalPicture(species, how = {}) {
  const { look = 0 } = how;
  return draw(species, { ...BASE, ...LOOKS[species][look % LOOKS[species].length] }, how);
}
function draw(species, pal, { look = 0, pose = "stand", frame = 0, view = "side", gaze = 0, helmet = false } = {}) {
  const kit = (pal.kit && KINDS[species][pal.kit]) || KITS[species] || BIRDS[species] || CREATURES[species];
  if (species === "stardeer") {
    const size = look === 1 ? KITS.deer : KINDS.deer.stag;
    const g = picture(size.w, size.h);
    paintStardeer(g, look % 2, { pose, frame, view });
    return g;
  }
  const [w, h] = TINY[species] ?? [kit.w, kit.h];
  const g = picture(w, h);
  if (NIGHT_PAINTERS[species]) {
    NIGHT_PAINTERS[species](g, pal, { pose, frame });
    return g;
  }
  const aloft = ["fly", "glide", "soar", "hang", "swim", "doze", "leap"].includes(pose);
  if (kit?.shadow && !aloft) shade(g, Math.floor(w / 2), h - 2, kit.shadow);
  if (species === "snake" && !kit.poses[pose]) paintSnake(g, pal, pose === "walk" || pose === "run" ? frame % 4 : 0);
  else if (species === "dolphin" && pose !== "swim") paintDolphin(g, pal, frame);
  else if (species === "olm") paintOlm(g, pal, frame % 4);
  else if (species === "drifter") paintDrifter(g, pal, frame);
  else if (species === "gazer") paintGazer(g, pal, frame, gaze);
  else if (species === "clocksnail") {
    shade(g, 13, h - 2, 20);
    paintClocksnail(g, pal, pose, frame % 12);
  } else if (species === "paperbird") paintPaperbird(g, pal, pose, frame);
  else if (KITS[species]) quad(g, kit, pal, { pose, frame, view });
  else if (BIRDS[species]) bird(g, kit, pal, { pose, frame, view });
  else whole(g, kit, pal, kit.poses[pose] ?? kit.poses[INSTEAD[pose]] ?? kit.poses.stand ?? Object.values(kit.poses)[0], frame);
  if (species === "moonhen" && pose !== "fly") bubble(g, pose === "eat" && frame % 2 === 0 ? [14, 14] : pose === "sleep" ? [10, 13] : [12 + (pose === "walk" ? frame % 2 : 0), pose === "rest" ? 12 : 9], 5);
  if (species === "cat" && helmet) bubble(g, pose === "sit" ? [8, 8] : pose === "sleep" ? [7, 13] : view === "side" ? [13, pose === "eat" ? 12 : pose === "rest" ? 11 : 9] : [10, 9], 6);
  if (species === "glowworm") for (let y = -4; y <= 3; y += 1) for (let x = -7; x <= 7; x += 1) {
    const d = Math.hypot(x / 7.5, y / 4.5);
    if (d < 1) g.px(9 + x, h - 5 + y, withAlpha(pal.g, d < 0.5 ? 0.4 : 0.2));
  }
  if (species === "drone" && pose === "fly") g.px(6 + (frame % 2) * 11, 6, frame % 2 ? "#ff4b3a" : "#7dff8a");
  return g;
}

/**
 * What shines of that picture in the dark, in the same box, or null. The letters that shine are painted in a colour nothing
 * else has and picked out again, so whatever lies over them still does. seen: it looks towards you, so its eyes shine too.
 */
export function animalGlow(species, how = {}, { seen = false, bright = 2 } = {}) {
  const { fly, all, body, eyes } = GLOWS[species] ?? {};
  if (fly) {
    const g = picture(CREATURES[species].w, CREATURES[species].h);
    if (bright) paintSpark(g, fly, bright);
    return bright ? g : null;
  }
  const own = { ...BASE, ...LOOKS[species][(how.look ?? 0) % LOOKS[species].length] };
  const letters = Object.entries({ ...body, ...(seen ? eyes : null) }).filter(([letter]) => own[letter]);
  if (!all && !letters.length) return null;
  const marks = letters.map(([letter, color], i) => ({ letter, color: parse(color ?? own[letter].slice(0, 7)), mark: `#fe${(i + 1).toString(16).padStart(2, "0")}fd` }));
  const from = draw(species, letters.length ? { ...own, ...Object.fromEntries(marks.map((m) => [m.letter, m.mark])) } : own, how);
  const g = picture(from.w, from.h);
  let any = 0;
  for (let i = 0; i < from.data.length; i += 1) {
    const value = from.data[i];
    if (!(value >>> 24)) continue;
    const mark = marks.find((m) => parse(m.mark) === value);
    if (mark) g.data[i] = mark.color;
    else if (all && value !== parse(OUTLINE)) g.data[i] = ((Math.round((value >>> 24) * all) << 24) | (value & 0xffffff)) >>> 0;
    else continue;
    any += 1;
  }
  return any ? g : null;
}
// A round helmet of glass, with a glint.
function bubble(g, [x, y], r) {
  for (let j = -r; j <= r; j += 1) for (let i = -r; i <= r; i += 1) {
    const d = Math.hypot(i, j);
    if (d <= r - 0.6) g.px(x + i, y + j, withAlpha("#8fe3ff", 0.22));
    else if (d <= r + 0.35) g.px(x + i, y + j, "#d9f6ff");
  }
  g.rect(x - r + 2, y - r + 2, 2, 1, "#ffffff");
  g.px(x - r + 2, y - r + 3, "#ffffff");
}

// ---------------------------------------------------------------- the species

// places: where in the world. habitats: which of world.habitats (and what animals.js finds itself: bins, lamps, flowers,
// bones, racks, camp, square), best first; by place when they differ. group: how many together. groups: how many such groups at most.
// mind: how it lives (animals.js). ground: wild (never on paving) · town · street (roads too) · water · air. shy: how near
// somebody walking may come, px. pace, run: px a second. space: px between two of a herd. friendly: can be petted (a shy
// one has to be won over first). hunts: never put next to each other. silent: has no voice of its own.
const wild = { ground: "wild", group: [1, 2], groups: 2, size: 5, space: 16, shy: 0, pace: 16, run: 70, hunts: [] };
const kind = (name, places, habitats, more) => ({ name, places, habitats, ...wild, ...more });
export const SPECIES = {
  sheep: kind("Sheep", ["meadow"], ["pasture", "field"], { mind: "herd", group: [7, 11], size: 8, space: 19, shy: 26, pace: 13, friendly: true, looks: [0, 0, 0, 1, 3, 2, 0, 3] }),
  cow: kind("Cow", ["meadow"], ["pasture", "field"], { mind: "herd", group: [3, 5], size: 11, space: 34, pace: 10, run: 44, friendly: true }),
  hen: kind("Hen", ["meadow"], ["yard"], { mind: "herd", group: [3, 5], groups: 4, size: 4, space: 13, shy: 20, pace: 17, run: 62, pecks: true, friendly: true }),
  rooster: kind("Rooster", ["meadow"], ["yard"], { mind: "herd", with: "hen", group: [1, 1], groups: 4, size: 5, shy: 14, pace: 18, run: 60, pecks: true, calls: "call" }),
  duck: kind("Duck", ["meadow"], ["pond", "river"], { mind: "paddle", ground: "water", group: [4, 6], groups: 3, size: 5, shy: 34, pace: 15, run: 40, friendly: true, looks: [0, 1, 3, 3, 3, 3] }),
  deer: kind("Deer", ["meadow"], ["wood"], { mind: "herd", group: [3, 5], size: 9, space: 30, shy: 104, pace: 18, run: 138, friendly: true, looks: [1, 0, 0, 2, 2] }),
  fox: kind("Fox", ["meadow"], ["graves", "wood"], { mind: "prowl", group: [1, 1], groups: 2, size: 7, shy: 78, pace: 26, run: 128, friendly: true, naps: 0.4, hunts: ["hen", "rooster", "duck", "hare"] }),
  frog: kind("Frog", ["meadow"], ["pond", "river"], { mind: "frog", group: [2, 4], groups: 3, size: 3, space: 20, shy: 30, pace: 40, friendly: true }),
  butterfly: kind("Butterfly", ["meadow"], ["flowers", "field", "pasture"], { mind: "flutter", ground: "air", group: [2, 4], groups: 5, size: 2, height: [6, 16], reach: 34, pace: 24, silent: true, lands: true }),
  cat: kind("Cat", ["meadow", "sand", "neon", "harbor", "rust", "orbit"], { harbor: ["racks", "street", "yard"], neon: ["street", "yard", "square"], any: ["yard", "street", "square"] }, { mind: "cat", ground: "town", group: [1, 2], groups: 4, size: 4, pace: 24, run: 92, friendly: true, naps: 0.5, hunts: ["rat", "pigeon"] }),
  dog: kind("Dog", ["meadow", "rust", "harbor"], { rust: ["scrap", "yard", "street"], any: ["yard", "street"] }, { mind: "friend", ground: "street", group: [1, 1], groups: 3, size: 6, pace: 34, run: 96, friendly: true, naps: 0.5 }),
  crow: kind("Crow", ["meadow", "rust", "snow"], { meadow: ["graves", "field"], rust: ["scrap", "roof", "square"], any: ["field", "wood", "graves", "rocks"] }, { mind: "flock", ground: "town", group: [3, 6], size: 4, space: 18, shy: 62, pace: 15, height: 46, roofs: 0.3 }),
  goat: kind("Goat", ["sand", "rust"], { sand: ["oasis", "camp", "dune"], rust: ["scrap", "field"], any: ["pasture"] }, { mind: "herd", group: [4, 7], size: 7, space: 22, shy: 16, pace: 17, run: 84, friendly: true }),
  pigeon: kind("Pigeon", ["neon", "rust"], ["square", "street"], { mind: "flock", ground: "street", group: [7, 13], groups: 4, size: 3, space: 12, shy: 42, pace: 16, height: 58, roofs: 0.35 }),
  rat: kind("Rat", ["neon", "rust"], ["bins", "street", "scrap"], { mind: "hole", ground: "town", group: [2, 3], groups: 4, size: 3, shy: 66, pace: 42, run: 118, friendly: true, hole: null, out: 0.55 }),

  camel: kind("Camel", ["sand"], ["camp", "oasis", "dune"], { mind: "herd", group: [3, 6], size: 12, space: 42, pace: 13, run: 50, friendly: true, rests: 0.55, looks: [1, 0, 2, 0, 1] }),
  fennec: kind("Fennec", ["sand"], ["dune"], { mind: "prowl", group: [1, 2], groups: 3, size: 5, shy: 70, pace: 28, run: 122, friendly: true, naps: 0.3, hunts: ["lizard", "scorpion"] }),
  lizard: kind("Lizard", ["sand"], ["rocks", "oasis", "dune"], { mind: "dart", group: [2, 3], groups: 3, size: 4, shy: 40, pace: 74, run: 130, friendly: true, silent: true, alert: 60 }),
  vulture: kind("Vulture", ["sand"], ["bones", "dune"], { mind: "circle", ground: "air", group: [4, 6], groups: 1, size: 8, shy: 80, pace: 40, height: [74, 104], reach: 92, grounded: 0.34 }),
  scorpion: kind("Scorpion", ["sand"], ["dune", "graves"], { mind: "dart", group: [1, 2], groups: 3, size: 4, shy: 17, pace: 17, run: 46, silent: true, alert: 46 }),
  snake: kind("Snake", ["sand"], ["graves", "rocks", "dune"], { mind: "dart", group: [1, 1], groups: 3, size: 6, shy: 15, pace: 20, run: 60, alert: 44, naps: 0.4, hunts: ["lizard"] }),

  ibex: kind("Ibex", ["snow"], ["peak", "rocks"], { mind: "herd", group: [3, 6], size: 9, space: 28, shy: 74, pace: 16, run: 110, friendly: true }),
  chamois: kind("Chamois", ["snow"], ["rocks", "peak"], { mind: "herd", group: [4, 6], size: 7, space: 26, shy: 96, pace: 18, run: 140, friendly: true }),
  wolf: kind("Wolf", ["snow"], ["wood", "peak"], { mind: "prowl", group: [1, 2], groups: 1, size: 8, shy: 170, pace: 26, run: 104, wary: true, naps: 0.2, hunts: ["hare", "ibex", "chamois", "marmot", "husky"] }),
  hare: kind("Snow hare", ["snow"], ["field", "pasture", "wood"], { mind: "prowl", group: [2, 3], groups: 3, size: 4, shy: 64, pace: 46, run: 150, friendly: true, eats: true, naps: 0.25 }),
  owl: kind("Owl", ["snow", "meadow"], ["wood", "peak"], { mind: "perch", ground: "air", group: [1, 1], groups: 3, size: 5, shy: 46, pace: 84, friendly: true, looks: { meadow: [1], any: [0] }, hunts: ["hare", "marmot"] }),
  husky: kind("Sled dog", ["snow"], ["yard", "street", "field"], { mind: "friend", ground: "street", group: [4, 6], groups: 1, size: 7, space: 24, pace: 40, run: 112, friendly: true, naps: 0.6 }),
  marmot: kind("Marmot", ["snow"], ["rocks", "pasture", "field"], { mind: "hole", group: [3, 5], groups: 2, size: 5, space: 40, shy: 72, pace: 22, run: 92, friendly: true, hole: "burrow", out: 0.8, alert: 130, calls: "alert" }),

  robodog: kind("Robot dog", ["neon"], ["street", "square"], { mind: "prowl", ground: "town", group: [1, 1], groups: 3, size: 6, pace: 34, run: 60, friendly: true, naps: 0.15 }),
  moth: kind("Moth", ["neon"], ["lamps", "street"], { mind: "flutter", ground: "air", group: [2, 4], groups: 6, size: 2, height: [18, 32], reach: 13, pace: 34, silent: true }),
  drone: kind("Delivery drone", ["neon"], ["roof", "square", "street"], { mind: "flock", ground: "town", group: [2, 4], groups: 3, size: 6, space: 24, shy: 30, pace: 0, height: 64, roofs: 0.8, restless: true, friendly: true }),

  gull: kind("Gull", ["harbor"], ["shore", "square", "racks"], { mind: "flock", ground: "town", group: [5, 8], groups: 3, size: 5, space: 18, shy: 44, pace: 18, height: 60, roofs: 0.35, soars: true, calls: "call", hunts: ["crab"], looks: [0, 0, 0, 1] }),
  seal: kind("Seal", ["harbor"], ["shore"], { mind: "bask", group: [3, 5], size: 9, space: 30, shy: 34, pace: 9, run: 30, friendly: true, calls: "call", looks: [0, 1, 0, 2] }),
  crab: kind("Crab", ["harbor"], ["shore"], { mind: "crab", group: [3, 5], groups: 3, size: 4, space: 26, shy: 27, pace: 20, run: 70, silent: true, alert: 48 }),
  pelican: kind("Pelican", ["harbor"], ["shore", "racks"], { mind: "flock", ground: "town", group: [2, 3], groups: 2, size: 8, space: 30, shy: 32, pace: 12, height: 40, roofs: 0, soars: true, friendly: true }),
  dolphin: kind("Dolphin", ["harbor", "sand"], ["sea"], { mind: "pod", ground: "sea", group: [2, 4], groups: 2, size: 10, space: 30, pace: 44, run: 96 }),

  peeper: kind("Peeper", ["orbit"], ["crater"], { mind: "hole", group: [1, 3], groups: 5, size: 6, space: 46, shy: 60, pace: 15, run: 66, friendly: true, hole: "crater", out: 0.45 }),
  drifter: kind("Drifter", ["orbit"], ["float", "crater"], { mind: "flutter", ground: "air", group: [2, 4], groups: 4, size: 7, height: [16, 34], reach: 78, pace: 9, friendly: true, glows: "#8fe3ff" }),
  moonhen: kind("Moon hen", ["orbit"], ["yard", "crater", "street"], { mind: "herd", ground: "town", group: [4, 6], groups: 3, size: 7, space: 24, shy: 20, pace: 15, run: 46, pecks: true, hops: 7, friendly: true }),

  bat: kind("Bat", ["cave"], ["cavern"], { mind: "circle", ground: "air", group: [6, 9], groups: 3, size: 5, shy: 56, pace: 62, height: [34, 62], reach: 54, wild: true, grounded: 0 }),
  glowworm: kind("Glow worm", ["cave"], ["crystal", "cavern"], { mind: "crawl", group: [4, 7], groups: 4, size: 3, space: 17, pace: 3, silent: true, friendly: true }),
  olm: kind("Olm", ["cave"], ["cavelake"], { mind: "swim", ground: "water", group: [3, 5], groups: 2, size: 6, space: 34, pace: 11, run: 30, silent: true }),
  spider: kind("Pale spider", ["cave"], ["cavern", "crystal"], { mind: "dart", group: [1, 3], groups: 3, size: 5, shy: 32, pace: 52, run: 104, silent: true }),
  mole: kind("Mole", ["cave"], ["cavern"], { mind: "hole", group: [2, 3], groups: 3, size: 5, space: 36, shy: 46, pace: 15, run: 48, friendly: true, hole: "mound", out: 0.4 }),
  beetle: kind("Giant beetle", ["cave"], ["cavern", "crystal"], { mind: "crawl", group: [2, 3], groups: 3, size: 10, space: 36, pace: 13, friendly: true }),

  gazer: kind("Gazer", ["rift"], ["float", "void", "crystal"], { mind: "flutter", ground: "air", group: [3, 6], groups: 3, size: 7, height: [14, 34], reach: 60, pace: 13, friendly: true, stares: true, glows: "#ff9ad0" }),
  skyeel: kind("Sky eel", ["rift"], ["void", "float"], { mind: "eel", ground: "air", group: [1, 2], groups: 3, size: 6, height: [26, 40], reach: 150, pace: 40 }),
  stardeer: kind("Star deer", ["rift"], ["float", "crystal", "wood"], { mind: "herd", group: [3, 5], groups: 2, size: 9, space: 32, shy: 92, pace: 16, run: 90, friendly: true, vanishes: true, looks: [0, 1, 1, 0, 1] }),
  clocksnail: kind("Clock snail", ["rift"], ["crystal", "float"], { mind: "crawl", group: [1, 3], groups: 4, size: 8, space: 40, pace: 3, shy: 22, friendly: true, shell: true }),
  paperbird: kind("Paper bird", ["rift"], ["float", "crystal"], { mind: "flock", ground: "town", group: [4, 7], groups: 3, size: 6, space: 22, shy: 50, pace: 10, height: 44, roofs: 0, friendly: true }),
};
Object.assign(SPECIES, nightSpecies(kind));
for (const [id, s] of Object.entries(SPECIES)) s.id = id;
/** Who lives there; nightly: those who come only when it's dark. */
export const speciesIn = (place, nightly = false) => Object.values(SPECIES).filter((s) => s.places.includes(place) && Boolean(s.nightly) === nightly);
export const homesOf = (species, place) => (Array.isArray(species.habitats) ? species.habitats : species.habitats[place] ?? species.habitats.any);

// The sky eel, straight onto the frame: joints from head to tail, [x, y, z]. First the dark edge of all of it, then the
// colour, so it's one ribbon and not a string of beads.
export function paintEel(s, joints, look, t = 0) {
  const pal = LOOKS.skyeel[look % LOOKS.skyeel.length];
  const n = joints.length;
  const thick = (i) => (i === 0 ? 4 : Math.max(1, Math.round(4.4 * Math.sin(Math.PI * (0.28 + (i / n) * 0.68)))));
  const dot = (x, y, r, color) => {
    s.rect(x - r, y - r + 1, r * 2 + 1, r * 2 - 1, color);
    if (r > 1) s.rect(x - r + 1, y - r, r * 2 - 1, r * 2 + 1, color);
  };
  const at = (i) => [Math.round(joints[i][0]), Math.round(joints[i][1] - joints[i][2])];
  for (let i = n - 1; i >= 0; i -= 1) dot(...at(i), thick(i) + 1, OUTLINE);
  for (let i = n - 1; i >= 0; i -= 1) {
    const [x, y] = at(i);
    const r = thick(i);
    dot(x, y, r, i % 4 === 2 ? pal.b : pal.a);
    s.rect(x - r + 1, y - r, Math.max(1, r * 2 - 2), Math.max(1, r - 1), i % 4 === 2 ? pal.c : pal.A);
  }
  // fins that beat in turn, and a face
  for (let i = 3; i < n - 2; i += 4) {
    const [x, y] = at(i);
    const beat = Math.round(Math.sin(t * 5 - i) * 2);
    s.rect(x - 1, y - thick(i) - 3 - beat, 1, 3 + beat, pal.b);
    s.rect(x, y - thick(i) - 4 - beat, 1, 4 + beat, pal.c);
  }
  const [hx, hy] = at(0);
  const left = joints[2] && joints[2][0] > joints[0][0];
  const ex = hx + (left ? -2 : 1);
  s.rect(ex, hy - 2, 2, 2, "#ffffff");
  s.rect(ex + (left ? 0 : 1), hy - 2, 1, 2, OUTLINE);
  s.rect(hx + (left ? -6 : 4), hy + 1 + Math.round(Math.sin(t * 3)), 3, 1, pal.b); // whiskers
}

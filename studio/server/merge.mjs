/* Two people changed the same file since the same beginning: one file with both changes. Where they changed the same lines, nobody but them can
   say what's right, so both versions stay there with marks around them, and the file can't be shown before somebody chose */
export const MARKED = /^(?:<{7}|>{7}) /m;
const MOST = 4e6;

/* Which line of a is which line of b: the longest row of lines that are in both, in the same order */
function same(a, b) {
  const pairs = new Map(); let from = 0, endA = a.length, endB = b.length;
  while (from < endA && from < endB && a[from] === b[from]) pairs.set(from, from++);
  while (endA > from && endB > from && a[endA - 1] === b[endB - 1]) pairs.set(--endA, --endB);
  const h = endA - from, w = endB - from;
  if (!h || !w || h * w > MOST) return pairs;
  const best = Array.from({ length: h + 1 }, () => new Uint32Array(w + 1));
  for (let i = h - 1; i >= 0; i--) for (let j = w - 1; j >= 0; j--) best[i][j] = a[from + i] === b[from + j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  for (let i = 0, j = 0; i < h && j < w; ) if (a[from + i] === b[from + j]) pairs.set(from + i++, from + j++); else if (best[i + 1][j] >= best[i][j + 1]) i++; else j++;
  return pairs;
}
const equal = (a, b) => a.length === b.length && a.every((line, i) => line === b[i]);

/** { text, clash }: clash is true when they changed the same lines. `theirs` is what the board has, `mine` what comes to it */
export function merge(base, theirs, mine, { css = false } = {}) {
  if (theirs === mine || mine === base) return { text: theirs, clash: false };
  if (theirs === base) return { text: mine, clash: false };
  const o = base.split("\n"), a = theirs.split("\n"), b = mine.split("\n"), inA = same(o, a), inB = same(o, b), out = [];
  let clash = false, i = 0, x = 0, y = 0;
  for (let s = 0; s <= o.length; s++) {
    const end = s === o.length, toA = end ? a.length : inA.get(s), toB = end ? b.length : inB.get(s);
    if (toA === undefined || toB === undefined) continue;
    const was = o.slice(i, s), one = a.slice(x, toA), two = b.slice(y, toB);
    /* Both added something at the same place: new styles and new imports can simply stand under each other */
    const both = !was.length && [...one, ...two].every((line) => css || /^import\b/.test(line));
    if (equal(one, was) || equal(one, two)) out.push(...two); else if (equal(two, was)) out.push(...one); else if (both) out.push(...one, ...two);
    else { clash = true; out.push("<<<<<<< on the board now", ...one, "=======", ...two, ">>>>>>> your change"); }
    if (!end) out.push(o[s]);
    i = s + 1; x = toA + 1; y = toB + 1;
  }
  return { text: out.join("\n"), clash };
}

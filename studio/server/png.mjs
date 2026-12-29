/* Just enough of a PNG reader for the pictures Chrome makes: 8 bits a color, nothing interlaced. Always gives four numbers a pixel */
import { inflateSync } from "node:zlib";

export function readPng(bytes) {
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20), n = bytes[25] === 6 ? 4 : 3, parts = [];
  for (let at = 8; at < bytes.length; ) { const size = bytes.readUInt32BE(at); if (bytes.toString("latin1", at + 4, at + 8) === "IDAT") parts.push(bytes.subarray(at + 8, at + 8 + size)); at += size + 12; }
  const raw = inflateSync(Buffer.concat(parts)), row = width * n, flat = Buffer.alloc(row * height), data = Buffer.alloc(width * height * 4, 255);
  for (let y = 0; y < height; y++) {
    const way = raw[y * (row + 1)], from = y * (row + 1) + 1, to = y * row;
    for (let x = 0; x < row; x++) {
      const left = x >= n ? flat[to + x - n] : 0, up = y ? flat[to - row + x] : 0;
      let guess = 0;
      if (way === 1) guess = left; else if (way === 2) guess = up; else if (way === 3) guess = (left + up) >> 1;
      else if (way === 4) { const both = y && x >= n ? flat[to - row + x - n] : 0, p = left + up - both, a = Math.abs(p - left), b = Math.abs(p - up), c = Math.abs(p - both); guess = a <= b && a <= c ? left : b <= c ? up : both; }
      flat[to + x] = raw[from + x] + guess;
    }
  }
  for (let i = 0; i < width * height; i++) flat.copy(data, i * 4, i * n, i * n + 3);
  return { width, height, data };
}

/** How many pixels are different, and where: the smallest box around them. Two things nobody can see don't count: a step of 2 in 255, and
 *  a letter that stands a quarter of a pixel further, which Chrome draws now this way and now that. Such a letter differs only along its
 *  edges, by less than half of their contrast, and has as much ink as before: what one side loses the other gets. Another color has more
 *  ink or less, and a letter one pixel further differs by all of its contrast */
export function difference(a, b, step = 2, soft = 0.45) {
  const [one, two] = [readPng(a), readPng(b)], height = Math.min(one.height, two.height), width = Math.min(one.width, two.width), box = [width, height, 0, 0], NEAR = 16, near = new Map();
  const edge = (x, y, c) => { let low = 255, high = 0; for (const p of [one, two]) for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++) { const n = p.data[(v * p.width + u) * 4 + c]; if (n < low) low = n; if (n > high) high = n; } return high - low; };
  let count = Math.abs(one.height - two.height) * width;
  const add = (x, y) => { count++; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * one.width + x) * 4, j = (y * two.width + x) * 4, off = [0, 1, 2].map((c) => two.data[j + c] - one.data[i + c]);
    if (off.every((n) => Math.abs(n) <= step)) continue;
    if (!off.every((n, c) => Math.abs(n) <= step || Math.abs(n) <= soft * edge(x, y, c))) { add(x, y); continue; }
    const at = Math.floor(y / NEAR) * 1e5 + Math.floor(x / NEAR); near.set(at, [...(near.get(at) ?? []), [x, y, off[0] + off[1] + off[2]]]);
  }
  /* What stands together is judged together: a letter, or a word */
  for (const [start] of near) {
    const spots = [], left = [start];
    while (left.length) { const at = left.pop(), here = near.get(at); if (!here) continue; near.delete(at); spots.push(...here); for (const dy of [-1e5, 0, 1e5]) for (const dx of [-1, 0, 1]) left.push(at + dy + dx); }
    const ink = Math.abs(spots.reduce((n, [, , off]) => n + off, 0)), moved = spots.reduce((n, [, , off]) => n + Math.abs(off), 0);
    if (spots.length >= 6 && ink > moved * 0.5) for (const [x, y] of spots) add(x, y);
  }
  return { count, heights: [one.height, two.height], box: box[2] >= box[0] ? { x: box[0], y: box[1], width: box[2] - box[0] + 1, height: box[3] - box[1] + 1 } : null };
}

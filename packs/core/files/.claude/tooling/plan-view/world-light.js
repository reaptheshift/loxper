// Loxper world: the light of the hour over the picture. The scene is painted as always; then it's darkened by the hour,
// lamps cut their pools into the dark, and what shines by itself (a lit window, a sign, a headlight) comes on top, still
// behind whatever stands in front of it. Needs the page (canvas); the pools themselves are painted in pixels.
//
// Any drawable can carry
//   glow:  { key, paint }                     what shines of it, in its own box (nothing else is painted)
//   light: [{ x, y, r, color, power }]        pools of light on the ground, px in the world; power 0 to 1

const STEPS = [1, 0.78, 0.55, 0.34, 0.16]; // a pool is five rings, dithered into each other: light drawn in pixels
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function createLight(toCanvas, gridSurface) {
  const make = () => {
    const canvas = document.createElement("canvas");
    return { canvas, g: canvas.getContext("2d") };
  };
  const dark = make(); // the hour's colour with the pools in it
  const shine = make(); // what shines by itself
  const pools = new Map();

  // A pool on the ground, seen from above at a slant: wider than deep.
  function pool(r, color) {
    const key = `${r}:${color}`;
    let image = pools.get(key);
    if (image) return image;
    const [w, h] = [r * 2, Math.round(r * 1.5)];
    const s = gridSurface(w, h);
    const [cr, cg, cb] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const far = Math.hypot((x + 0.5 - w / 2) / (w / 2), (y + 0.5 - h / 2) / (h / 2));
      if (far >= 1) continue;
      const at = far * STEPS.length + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.9;
      const k = STEPS[Math.max(0, Math.min(STEPS.length - 1, Math.floor(at)))];
      if (at < STEPS.length) s.data[y * w + x] = ((Math.round(k * 255) << 24) | (cb << 16) | (cg << 8) | cr) >>> 0;
    }
    image = toCanvas(s);
    if (pools.size > 160) pools.delete(pools.keys().next().value);
    pools.set(key, image);
    return image;
  }

  /**
   * Over the finished scene in `ctx`. drawables: in the order they were painted; picture(d) and glowOf(d) → their images.
   * grade: gradeAt(…) · dark: 0 to 1, how much the lamps matter · cam: { x, y } · view: { w, h }.
   */
  function over(ctx, { drawables, lights, picture, glowOf, grade, darkness, cam, view }) {
    const [mr, mg, mb] = grade.multiply;
    if (mr + mg + mb < 765 || darkness > 0) {
      for (const { canvas } of [dark, shine]) if (canvas.width !== view.w || canvas.height !== view.h) Object.assign(canvas, { width: view.w, height: view.h });
      const { g } = dark;
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.fillStyle = `rgb(${mr},${mg},${mb})`;
      g.fillRect(0, 0, view.w, view.h);
      if (darkness > 0) {
        g.globalCompositeOperation = "lighter";
        for (const { x, y, r, color, power = 1 } of lights) {
          const [px, py] = [Math.round(x - cam.x), Math.round(y - cam.y)];
          if (px + r < 0 || py + r < 0 || px - r > view.w || py - r > view.h) continue;
          g.globalAlpha = Math.min(1, power * darkness);
          g.drawImage(pool(Math.round(r), color), px - Math.round(r), py - Math.round(r * 0.75));
        }
      }
      ctx.globalCompositeOperation = "multiply";
      ctx.drawImage(dark.canvas, 0, 0);
      ctx.globalCompositeOperation = "source-over";
    }
    for (const [how, color] of [["color-dodge", grade.sun], ["screen", grade.haze]]) if (color.some(Boolean)) {
      ctx.globalCompositeOperation = how;
      ctx.fillStyle = `rgb(${color.join(",")})`;
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.globalCompositeOperation = "source-over";
    }
    if (darkness <= 0) return;
    const { g } = shine;
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, view.w, view.h);
    const boxes = [];
    for (const d of drawables) {
      if (d.alpha === 0) continue;
      const [x, y] = [d.x - cam.x, d.y - cam.y];
      const covers = boxes.some((b) => x < b.x + b.w && x + d.w > b.x && y < b.y + b.h && y + d.h > b.y);
      if (covers && !d.show && d.layer < 2) {
        const image = picture(d);
        if (image) {
          g.globalCompositeOperation = "destination-out";
          g.globalAlpha = d.alpha ?? 1;
          g.drawImage(image, x, y);
          g.globalCompositeOperation = "source-over";
        }
      }
      if (!d.glow) continue;
      g.globalAlpha = d.alpha ?? 1;
      g.drawImage(glowOf(d), x, y);
      boxes.push({ x, y, w: d.w, h: d.h });
    }
    ctx.globalAlpha = Math.min(1, darkness * 1.15);
    ctx.drawImage(shine.canvas, 0, 0);
    ctx.globalAlpha = 1;
  }
  return { over };
}

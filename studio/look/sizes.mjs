/* The sizes a design is seen and checked on, from the largest to the smallest. The board, the pictures and the build's checks all have
   exactly these (the owner, 2026-12-29). `like` says how one stands on the board: alone, or in the edge of a tablet or a phone */
export const DEVICES = {
  wide: { name: "Big desktop", like: "desktop", w: 1920, h: 1080 },
  desktop: { name: "Desktop", like: "desktop", w: 1440, h: 900 },
  laptop: { name: "Laptop", like: "desktop", w: 1240, h: 780 },
  side: { name: "Tablet on its side", like: "tablet", w: 991, h: 744 },
  tablet: { name: "Tablet", like: "tablet", w: 768, h: 1024 },
  large: { name: "Large phone", like: "phone", w: 486, h: 900 },
  phone: { name: "Phone", like: "phone", w: 360, h: 800 },
};
/* Letters and the space around things grow with the window, between these two widths, and stand still outside them. Every size has a clamp of
   its own, as in Timothy Ricks' Lumos. Its rem part keeps the browser's zoom and somebody's own letter size working, and the largest is
   never more than 2.5 times the smallest, or 200% zoom wouldn't reach 200% */
export const FLUID = [360, 1440], MOST = 2.5;
const short = (n) => +n.toFixed(4);
export function fluid(small, large) {
  const from = Math.max(small, large / MOST), slope = (large - from) / (FLUID[1] - FLUID[0]);
  return from === large ? `${short(large / 16)}rem` : `clamp(${short(Math.min(from, large) / 16)}rem, ${short((from - slope * FLUID[0]) / 16)}rem + ${short(slope * 100)}vw, ${short(Math.max(from, large) / 16)}rem)`;
}
/* The same in pixels, in a window this wide */
export const fluidAt = (small, large, width) => { const from = Math.max(small, large / MOST); return from + (large - from) * Math.min(1, Math.max(0, (width - FLUID[0]) / (FLUID[1] - FLUID[0]))); };
export const likeOf = (device) => DEVICES[device]?.like ?? "desktop";

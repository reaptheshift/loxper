/* Small drawings for the choices that aren't a part you could show: where a message stands, how fast things move, how grays differ. They're
   made of the look's own values, like the samples (samples.js) */
import { tokens } from "/look/palette.mjs";
import { CORNERS } from "/look/look.mjs";

/* A small window of the app, on a ground a step darker than its page */
const window_ = (inner, ground = "var(--background)") => `<svg class="window" viewBox="0 0 120 64"><rect x="10" y="4" width="100" height="56" rx="3" fill="${ground}"/>${inner}</svg>`;
const SPOT = { bottom: [39, 44], right: [62, 44], top: [39, 10] }, VEILS = { dark: "#4b5963", color: "color-mix(in srgb, var(--primary-deep) 70%, #fff)", blur: "var(--selected)" };
export const PREVIEWS = {
  tone: (v, look) => { const t = tokens({ main: look.color, second: look.second, tone: v }, look.dark); return `<span class="tones">${["sub", "step", "rim", "soft", "ink"].map((n) => `<b style="background:${t[n]}"></b>`).join("")}</span>`; },
  ratio: (v) => `<span class="grows">${[0, 1, 2].map((n) => `<b style="font-size:${15 * v ** (n * 2)}px">A</b>`).join("")}</span>`,
  shape: (v) => `<span class="cornered" style="border-radius:${CORNERS[v] * 1.3}px 0 0 0"></span>`,
  place: (v) => window_(`<rect x="${SPOT[v][0]}" y="${SPOT[v][1]}" width="42" height="10" rx="2" fill="var(--foreground)"/>`),
  veil: (v) => window_(`<rect x="38" y="17" width="44" height="30" rx="3" fill="var(--popover)"/>`, VEILS[v]),
  panel: (v) => window_(`<path d="${v === "edge" ? "M70 4h37a3 3 0 0 1 3 3v50a3 3 0 0 1-3 3H70z" : "M74 9h28a3 3 0 0 1 3 3v40a3 3 0 0 1-3 3H74a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3z"}" fill="var(--popover)"/>`, "#7d8a94"),
  modal: (v) => `<span class="lines ${v}"><b></b><b></b><b></b></span>`,
  wait: (v) => `<span class="bones ${v}"><b></b><b></b><b></b></span>`,
  scroll: (v) => `<span class="scroller ${v}"></span>`, scrollc: (v) => `<span class="scroller wide ${v}"></span>`,
  speed: (v) => `<span class="ball ${v}"></span>`,
};
export const PREVIEW_CSS = `
  :host { display: block; pointer-events: none; }
  .root { min-height: 88px; display: flex; align-items: center; justify-content: center; gap: 12px; padding: 12px 10px; overflow: hidden; background: var(--background); color: var(--foreground); font: 400 15px/1.4 var(--family); text-align: left; }
  .root * { max-width: 100%; }
  .root:has(> .window) { background: color-mix(in srgb, var(--foreground) 14%, var(--background)); }
  .root.fill { display: block; padding: 0; min-height: 0; } .root.wide { padding: 12px; }
  svg:not([data-slot], [data-slot] *) { width: 120px; height: auto; }
  .tones { display: flex; width: 100%; height: 44px; } .tones b { flex: 1; }
  .grows { display: flex; align-items: baseline; gap: 6px; } .grows b { line-height: 1; font-family: var(--family-head); font-weight: var(--weight-heading); }
  .cornered { align-self: flex-end; width: 62px; height: 60px; margin-bottom: -12px; background: var(--primary); }
  .lines { display: grid; gap: 7px; width: 84px; } .lines b { height: 7px; background: var(--switch-off); } .lines b:first-child { background: var(--foreground); width: 60%; } .lines b:last-child { width: 76%; } .lines.center { justify-items: center; }
  .bones { display: grid; gap: 7px; width: 84px; } .bones b { height: 10px; background: var(--switch-off); border-radius: 4px; } .bones b:last-child { width: 60%; }
  .bones.breathe { animation: breathe 1.1s ease-in-out infinite alternate; } .bones.wave { mask: linear-gradient(105deg, #000 42%, rgb(0 0 0 / .35) 50%, #000 58%) 100% 0 / 260% 100%; animation: wave 1.7s linear infinite; }
  @keyframes breathe { to { opacity: .4; } } @keyframes wave { from { mask-position: 100% 0; } to { mask-position: 0 0; } }
  .scroller { position: relative; width: 60px; height: 62px; background: var(--card); } .scroller::after { content: ""; position: absolute; right: 5px; top: 8px; width: 6px; height: 26px; border-radius: 6px; background: var(--switch-off); } .scroller.wide::after { width: 12px; } .scroller.quiet::after { opacity: .3; } .scroller.main::after { background: var(--primary); }
  .ball { width: 22px; height: 22px; background: var(--primary); animation: across 1.8s infinite alternate cubic-bezier(.2, .7, .3, 1); } .ball.quick { animation-duration: .9s; } .ball.calm { animation-duration: 3s; } .ball.off { animation: none; }
  @keyframes across { 0%, 30% { transform: translateX(-26px); } 70%, 100% { transform: translateX(26px); } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
`;

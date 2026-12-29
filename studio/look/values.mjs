/* The look as CSS: every color, size, letter, corner and time by its name. The screens wear exactly this, and when the style guide is
   confirmed the project gets the same text as a file */
import { colorsOf, cornersOf, fontOf, isText, lineOf, shadeOf, SIZES, sizeOf, SPEEDS, trackOf } from "./look.mjs";
import { fluid } from "./sizes.mjs";

const px = (n) => `${n}px`, rows = (o, pad = "  ") => Object.entries(o).map(([k, v]) => `${pad}--${k}: ${v};`).join("\n");
const typeScale = (look) => Object.assign({}, ...SIZES.map((name) => {
  const large = sizeOf(look, name), small = sizeOf(look, name, true);
  return { [`size-${name}`]: fluid(small, large), [`size-${name}-line`]: isText(name) ? look.line : fluid(lineOf(small), lineOf(large)), [`size-${name}-track`]: isText(name) ? "0em" : trackOf(look, large) };
}));
const sign = (box, attrs, inner) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='${box}' ${attrs}>${inner}</svg>`).replaceAll("%20", " ").replaceAll("%3D", "=").replaceAll("%2F", "/").replaceAll("%3A", ":").replaceAll("'", "%27")}")`;
const TICK = sign("0 0 24 24", "fill='none' stroke='#000' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'", "<path d='M5 12.5l4.5 4.5L19 7.5'/>");
const PLUS = sign("0 0 16 16", "stroke='#000' stroke-width='2.4'", "<path d='M8 0v16M0 8h16'/>"), ARROW = sign("0 0 16 16", "fill='none' stroke='#000' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'", "<path d='M3 5.5l5 5 5-5'/>");
const STEP = sign("0 0 7 16", "preserveAspectRatio='none'", "<rect width='5' height='16' rx='2'/>");

export function values(app, look) {
  const font = fontOf(app, look), corner = cornersOf(look), speed = SPEEDS[look.speed] ?? 1, ms = (n) => `${Math.round(n * speed)}ms`, shade = shadeOf(look);
  return {
    family: `${font.body}, system-ui, sans-serif`, "family-head": `${font.head}, system-ui, sans-serif`,
    "weight-words": 500, "weight-medium": 560, "weight-label": 600, "weight-semibold": 640, "weight-current": 660, "weight-bold": 700, "weight-heading": look.hw, "weight-brand": Math.min(900, look.hw + 180),
    radius: px(corner.control), "radius-row": px(corner.row), "radius-box": px(corner.box), "radius-tool": px(corner.tool), "radius-card": px(corner.card),
    space: `${+((4 * look.space) / 100).toFixed(3)}px`, "card-x": fluid(16, 24), "card-y": fluid(20, 24), "work-x": fluid(12, 40), "work-y": fluid(20, 32),
    control: px(look.bh), "control-x": px(look.bpad), "control-quiet": px(look.bh - 4), "control-quiet-x": px(look.bpad - 4), "field-height": px(look.fh), tap: "44px",
    icon: "22px", "icon-small": "18px", "icon-line": look.icon, box: "28px", "check-size": "18px", "switch-width": "50px", "switch-height": "30px", "switch-knob": "22px",
    avatar: "44px", "avatar-small": "40px", "avatar-large": "56px", progress: "150px", "progress-height": "10px", step: "5px", "step-gap": "2px", "step-height": "16px",
    row: "62px", wide: px(look.wide), side: "252px", aside: "340px", dialog: "420px", sheet: "460px", toast: "356px", "toast-away": "26px", film: "380px",
    "ring-width": "3px", "ring-away": "3px", "time-press": ms(120), "time-show": ms(180), "time-travel": ms(280), "ease-out": "cubic-bezier(.2, .7, .3, 1)", "press-scale": ".97",
    "shadow-over": `0 18px 44px -14px rgb(${shade} / .42)`, "shadow-lift": `0 18px 40px -22px rgb(${shade} / .5), 0 1px 5px rgb(${shade} / .1)`,
    "shape-tick": TICK, "shape-plus": PLUS, "shape-arrow": ARROW, "step-shape": STEP,
  };
}

/* root is ":root" in a screen, and ".root" around one of the panel's small samples */
export function valuesCss(app, look, root = ":root") {
  const light = colorsOf({ ...look, dark: false }), dark = colorsOf({ ...look, dark: true }), night = ":root.dark, .dark";
  return `${root} {
  color-scheme: light;
${rows(light)}

${rows(values(app, look))}

${rows(typeScale(look))}
}
${night} {
  color-scheme: dark;
${rows(dark)}
}
@media (max-width: 1100px) {
  ${root} { --side: 212px; }
}
/* Letters and spaces grow with the window by themselves. On a phone only the notifications move, over the bar at the bottom */
@media (max-width: 760px) {
  ${root} { --toast-away: 84px; }
}
`;
}

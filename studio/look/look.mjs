/* A look is one flat list of choices. DEFAULTS is what Studio starts with; an app's own pick (studio.json) goes over it, and what the
   person changes goes over that. A size of 0 comes from the scale. Numbers are pixels, except: ratio (each size is that many times the
   one below), track (hundredths of a letter), line and icon (as written), space (percent) */
import { contrast, mixed, tokens } from "./palette.mjs";

export const DEFAULTS = {
  color: "#2f5fd0", second: "#e0672f", tone: "cool", tok: "", dark: false, font: "", shape: "mid",
  ratio: 1.2, huge: 0, big: 0, h1: 0, h2: 0, h3: 0, h4: 0, h5: 0, h6: 0, small: 0, tiny: 0, hw: 700, track: -1.2, text: 17, line: 1.5,
  space: 100, wide: 1240, icon: 1.9, bh: 52, bpad: 24, fh: 50, bits: "", rules: "", norules: "",
  button: "plain", btn2: "fill", link: "line", high: "main", field: "line", check: "box", radio: "tick", switch: "fill", drop: "fill",
  nav: "pill", bar: "plain", side: "tint", tabs: "pill", foot: "row", card: "fill", table: "lines", tag: "soft", ava: "round",
  prog: "bar", faq: "lines", faqi: "plus", toast: "dark", place: "bottom", modal: "left", veil: "dark", panel: "edge", tip: "dark",
  scroll: "thin", scrollc: "gray", ring: "main", speed: "normal", wait: "wave", busy: "ring",
};
/* These change how a part is drawn, so they stand on <html> as data-… and the styles of the parts answer to them */
export const KINDS = "button btn2 link high field check radio switch drop nav bar side tabs foot card table tag ava prog faq faqi toast place modal veil panel tip scroll scrollc ring wait busy".split(" ");
export const CORNERS = { sharp: 4, mid: 12, round: 26 };
export const SPEEDS = { quick: 0.6, normal: 1, calm: 1.6, off: 0 };
export const STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 24];

/* The look as it is now: Studio's start, the app's pick, and what the person changed. Anything unknown, or of another kind, is left out */
export function lookOf(app, changed = {}) {
  const pick = pickOf(app), look = { ...pick };
  for (const [k, v] of Object.entries(changed)) if (k in pick && typeof v === typeof pick[k]) look[k] = v;
  return look;
}
export const pickOf = (app) => ({ ...DEFAULTS, font: app.fonts?.[0]?.id ?? "", ...Object.fromEntries((app.own ?? []).filter((o) => o.key).map((o) => [o.key, o.list[0][0]])), ...app.look });
export const changesOf = (app, look) => { const pick = pickOf(app); return Object.fromEntries(Object.keys(pick).filter((k) => look[k] !== pick[k]).map((k) => [k, look[k]])); };

/* ---- Colors ---- */

/* Colors someone picked one by one: "foreground=#123456,dark foreground=#abcdef". The rest is still worked out */
export const ownColors = (look) => Object.fromEntries((look.tok || "").split(",").filter(Boolean).map((x) => x.split("=")));
export function withOwnColor(look, name, hex) {
  const own = ownColors(look);
  if (hex) own[name] = hex; else delete own[name];
  return Object.entries(own).map((x) => x.join("=")).join();
}
/* What lies over the page behind a panel, and the shadow under one, are as warm as the grays */
const VEILS = { cool: "rgb(6 20 32 / .55)", pure: "rgb(14 14 14 / .55)", warm: "rgb(22 16 11 / .58)" }, SHADES = { cool: "10 40 70", pure: "20 20 20", warm: "44 30 18" };
export const shadeOf = (look) => SHADES[look.tone] ?? SHADES.cool;
/* Every color by its name. The names are shadcn's own, and a few more that an app needs */
export function colorsOf(look) {
  const t = tokens({ main: look.color, second: look.second, tone: look.tone }, look.dark), dark = look.dark;
  const named = {
    background: t.page, foreground: t.ink, card: t.sub, "card-foreground": t.ink, popover: dark ? t.step : t.page, "popover-foreground": t.ink,
    primary: t.accent, "primary-foreground": t.on, "primary-hover": t.pressed, "primary-deep": t.deep,
    secondary: t.step, "secondary-foreground": t.ink, "secondary-hover": t.tint2, "ghost-hover": t.hover,
    muted: t.sub, "muted-foreground": t.soft, accent: dark ? t.tint2 : t.tint, "accent-foreground": t.ink,
    tint: t.tint, selected: t.tint2, link: t.read, second: look.second, "second-foreground": "",
    border: t.line, input: t.line2, "switch-off": t.rim, ring: t.accent,
    success: t.green, "success-soft": t.greenbg, warning: t.amber, "warning-soft": t.amberbg, destructive: t.red, "destructive-fill": t.redbtn,
    knob: "#ffffff", overlay: VEILS[look.tone] ?? VEILS.cool,
  };
  const own = ownColors(look), pre = dark ? "dark " : "";
  for (const name of Object.keys(named)) if (/^#[0-9a-f]{6}$/i.test(own[pre + name] ?? "")) named[name] = own[pre + name];
  named["second-foreground"] = contrast(named.second, "#1b0d06") >= contrast(named.second, "#ffffff") ? "#1b0d06" : "#ffffff";
  /* Fields and quiet buttons inside a panel or a dialog. In the dark a panel is as light as they are, so there they go one step further */
  const over = (part, name) => (dark ? mixed(named.foreground, named.popover, part, "oklab") : named[name]);
  return { ...named, raised: over(0.13, "secondary"), "raised-hover": over(0.2, "secondary-hover"), "raised-off": over(0.34, "switch-off") };
}

/* ---- Sizes ---- */

/* Text is the base, and every step up is the same number of times bigger: H5 is as big as text, then H4, H3, H2, H1. "big" is two steps
   above H1. Small is half a step down and tiny a whole one, and nothing is ever smaller than 14. On a phone the steps are smaller */
export const SIZES = ["huge", "big", "h1", "h2", "h3", "h4", "h5", "h6", "text", "small", "tiny"];
const UP = { huge: 8, big: 6, h1: 4, h2: 3, h3: 2, h4: 1, h5: 0, text: 0, h6: -0.5, small: -0.5, tiny: -1 };
const fromScale = (look, name, phone) => {
  const ratio = phone ? 1 + (look.ratio - 1) * 0.8 : look.ratio, base = phone ? Math.max(16, look.text - 1) : look.text;
  return Math.max(14, Math[UP[name] < 0 ? "floor" : "round"](base * ratio ** UP[name]));
};
export function sizeOf(look, name, phone = false) {
  const own = name === "text" ? 0 : look[name];
  if (!own) return fromScale(look, name, phone);
  return phone ? Math.max(14, Math.round((own * fromScale(look, name, true)) / fromScale(look, name))) : own;
}
/* Bigger letters need less room between lines. Always an even number of pixels */
export const lineOf = (px) => 2 * Math.round((px * (1.3 - 0.5 * Math.log10(px / 20))) / 2);
export const trackOf = (look, px) => ((look.track / 100) * Math.min(1.5, px / 35)).toFixed(4) + "em";
export const isText = (name) => ["text", "small", "tiny"].includes(name);
/* Buttons and fields, rows, cards */
export function cornersOf(look) {
  const n = CORNERS[look.shape] ?? 12;
  return { control: Math.min(n, 27), row: n, box: Math.min(n, 9), tool: Math.min(n, 10), card: n === 4 ? 6 : n === 12 ? 22 : 34 };
}
export const spacesOf = (look) => STEPS.map((n) => Math.round((n * 4 * look.space) / 100));
export const fontOf = (app, look) => app.fonts?.find((f) => f.id === look.font) ?? app.fonts?.[0] ?? { id: "", name: "System", head: "system-ui", body: "system-ui" };

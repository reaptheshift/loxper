/* The confirmed look as docs/design/style.json, the format the workflow's design-check reads (its design-quality skill, style.md) */
import { colorsOf, cornersOf, fontOf, SIZES, sizeOf, spacesOf } from "../look/look.mjs";
import { FLUID, fluidAt } from "../look/sizes.mjs";
import { mixed } from "../look/palette.mjs";
import { kitOf, partsOf, SWATCHES } from "../look/parts.mjs";
import { allRules, ownRules, takenAway } from "../look/rules.mjs";
import { values } from "../look/values.mjs";

const FOR = { ...Object.fromEntries(SWATCHES.flatMap(([, list]) => list).map(([id, , use]) => [id, use])),
  "card-foreground": "Words on a card", popover: "Dialogs, panels, lists that open", "popover-foreground": "Words on them", "primary-hover": "The main button under the mouse", "primary-deep": "The main color, a step darker",
  "secondary-foreground": "Words on a quiet button", "secondary-hover": "A quiet button under the mouse", "ghost-hover": "Rows and signs under the mouse", muted: "A quiet ground", accent: "What's chosen in a list that opens", "accent-foreground": "Words on it",
  "second-foreground": "Words on the second color", "switch-off": "A switch that's off", raised: "A field or a quiet button in a panel or a dialog. It takes this by itself", "raised-hover": "The same under the mouse", "raised-off": "A switch that's off in there", overlay: "Over the page, behind a panel or a dialog", ring: "Where the keyboard is", "destructive-fill": "A button that removes something", knob: "The knob of a switch", photo: "Next to photographs and videos", "photo-foreground": "Words on them" };
/* The workflow's own rule already says these (design-check.mjs), in its own words */
const SAID = ["parts", "names", "one", "states", "waits", "new", "dividers", "effects", "edges", "icons", "browser"];

const hexOf = (value, names) => {
  let text = value;
  for (let n = 0; n < 12 && /var\(/.test(text); n++) text = text.replace(/var\(--([\w-]+)(?:,\s*[^()]*)?\)/g, (all, name) => names[name] ?? all);
  for (let n = 0; n < 6; n++) text = text.replace(/color-mix\(in (srgb|oklab),\s*(#[0-9a-f]{6})\s+([\d.]+)%,\s*(#[0-9a-f]{6})\)/gi, (_, space, a, part, b) => mixed(a, b, part / 100, space));
  return /^#[0-9a-f]{6}$/i.test(text) ? text.toLowerCase() : null;
};
/* The app's own colors, like the snow and the hill of a mountain: what its look.css adds to @theme */
function ownColorsIn(css, named, light, dark) {
  const found = {};
  for (const [, name, from] of css.matchAll(/--color-([\w-]+)\s*:\s*var\(--([\w-]+)\)/g)) {
    const pair = [hexOf(`var(--${from})`, { ...light, ...named.light }), hexOf(`var(--${from})`, { ...dark, ...named.dark })];
    if (pair.every(Boolean)) found[name] = { light: pair[0], dark: pair[1], for: "The app's own" };
  }
  return found;
}
const layers = (text) => text.split(/,(?![^(]*\))/).map((x) => x.trim());
/* A shadow that only draws an edge (0 0 0 …) isn't one */
function shadowsIn(css, known) {
  const all = [...css.matchAll(/box-shadow\s*:\s*([^;}]+)/g)].flatMap(([, v]) => layers(v.replace("!important", "").trim().replace(/var\(--(shadow-[\w-]+)\)/g, (all, name) => known[name] ?? all)));
  return [...new Set(all.filter((v) => /\d/.test(v) && !/^(?:inset )?0 0 0(?!\d*px)/.test(v)))];
}

/* Corners that grow with the thing, like an eased avatar: a circle is "round" already */
const sharesIn = (css) => [...new Set([...css.matchAll(/border-radius\s*:\s*([\d.]+%)/g)].map(([, v]) => v))].filter((v) => parseFloat(v) < 50);

/* css: what the finished app wears. appCss, named: the app's own part of it. uses: the parts it's made of. folder: where they are in the project */
export function styleGuideOf(app, look, { css, appCss, named, uses, folder }) {
  const light = colorsOf({ ...look, dark: false }), dark = colorsOf({ ...look, dark: true }), known = values(app, look), font = fontOf(app, look), corner = cornersOf(look), first = (f) => f.split(",")[0].replace(/["']/g, "").trim();
  const colors = Object.fromEntries(Object.keys(light).filter((n) => /^(?:#|rgb)/.test(light[n])).map((n) => [n, { light: light[n], dark: dark[n], for: FOR[n] ?? "" }]));
  Object.assign(colors, { photo: { light: "#15181c", dark: "#15181c", for: FOR.photo }, "photo-foreground": { light: "#ffffff", dark: "#ffffff", for: FOR["photo-foreground"] } }, ownColorsIn(appCss, named, light, dark));
  const rules = allRules(app, look), off = takenAway(app, look), isOff = (id) => off.some((r) => r.id === id), added = (kind) => rules.filter((r) => r.kind === kind && !isOff(r.id) && (!SAID.includes(r.id) || app.rules?.some((o) => o.id === r.id))).map((r) => (r.why ? `${r.rule}. ${r.why}` : r.rule));
  return {
    name: app.name, confirmed: null, tokens: [], mails: [], dark: "class", colors,
    fonts: [...new Set([first(font.body), first(font.head)])],
    sizes: Object.fromEntries(SIZES.map((n) => [n, [sizeOf(look, n), +fluidAt(sizeOf(look, n, true), sizeOf(look, n), FLUID[0]).toFixed(1)]])), fluid: FLUID,
    spaces: [...new Set(spacesOf(look))], corners: [...new Set([corner.control, corner.row, corner.box, corner.tool, corner.card])].sort((a, b) => a - b).concat("round", sharesIn(css)),
    shadows: shadowsIn(css, known), gradients: isOff("effects"), blur: isOff("effects") || look.veil === "blur",
    lines: isOff("dividers") ? ["*"] : [look.table === "lines" && "[data-slot=table]", look.faq === "lines" && "[data-slot=accordion]", look.tabs === "under" && "[data-slot=tabs-list]", ...(app.own ?? []).filter((o) => o.lines).map((o) => o.sel)].filter(Boolean), browser: [],
    always: added("always"), never: added("never"),
    own: [`It opens in its ${look.dark ? "dark" : "light"} version. The other one has to work too.`, ...ownRules(look), ...off.filter((r) => !["dividers", "effects"].includes(r.id)).map((r) => `This doesn't hold here: ${r.rule}`)],
    parts: partsOf(kitOf(app)).filter((p) => p.file && uses.includes(p.file)).map((p) => ({ name: p.name, file: `${folder}/${p.file}`, use: p.say })), waiting: [],
  };
}

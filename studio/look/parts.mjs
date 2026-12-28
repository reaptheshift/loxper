/* Every part an app is made of: its name, its file among the parts, where it is on a screen (sel), and what can be changed. The style guide, Studio's panel and the
   screens all read this list, so a part has one name everywhere.
   A control is ["pick", key, title, [[value, name, note]…], size?], ["slide", key, title, min, max, step, unit] or the name of one that
   Studio draws in its own way. An app adds its own ways and its own parts in studio.json (kinds, own) */
const s = (name) => `[data-slot="${name}"]`;
const FIELD = [["pick", "field", "Design", [["line", "Outlined"], ["fill", "Filled"], ["under", "Underlined"]]], ["slide", "fh", "Height", 44, 64, 1, "px"]];
const VEIL = ["pick", "veil", "Behind it", [["dark", "Dark"], ["color", "Main color"], ["blur", "Blurred"]]];
const BAR = ["pick", "bar", "The bar", [["plain", "Plain"], ["tint", "Tinted"], ["main", "Main color"]], "wide"];
const BASE = [
  { group: "Basics", list: [
    { id: "color", name: "Colors", say: "One main color, and the rest is worked out from it. Press any of them to choose it yourself.", everywhere: "Everywhere", ctl: [["colors"], ["pick", "tone", "Grays", [["cool", "Cool"], ["pure", "Neutral"], ["warm", "Warm"]]]] },
    { id: "font", name: "Type scale", say: "Every size in the app is one of these. H1 is the name of a page, H2 a part of it, and so on down.", sel: `h1, h2, h3, h4, h5, h6, legend, th, ${s("field-label")}`, ctl: [["pick", "ratio", "How fast it grows", [[1.125, "Quiet"], [1.2, "Clear"], [1.25, "Loud"]]], ["fonts"], ["slide", "hw", "How bold the headings are", 500, 900, 10, ""], ["slide", "track", "Room between letters", -5, 4, 0.2, ""]] },
    { id: "text", name: "Text", say: "What people read the most.", sel: "p, li, dd", ctl: [["slide", "text", "Size", 15, 20, 1, "px"], ["slide", "line", "Room between lines", 1.3, 1.8, 0.05, ""]] },
    { id: "links", name: "Links", say: "Words that lead somewhere.", sel: s("link"), ctl: [["pick", "link", "Design", [["line", "Underlined"], ["color", "Only color"], ["quiet", "Quiet"]]]] },
    { id: "space", name: "Spacing", say: "Eleven steps. Every distance in the app is one of them.", everywhere: "Everywhere", ctl: [["slide", "space", "Room between things", 70, 140, 5, "%"]] },
    { id: "shape", name: "Corners", say: "Small things get the first, cards get the big one.", sel: `${s("card")}, ${s("button")}, ${s("input")}, ${s("hero")}`, ctl: [["pick", "shape", "Corners", [["sharp", "Sharp"], ["mid", "Eased"], ["round", "Round"]]]] },
    { id: "wide", name: "Containers", say: "How wide a page gets on a big screen.", sel: "main", ctl: [["slide", "wide", "Widest page", 960, 1440, 20, "px"]] },
    { id: "icons", name: "Icons", say: "All drawn with the same line.", sel: s("icon"), ctl: [["slide", "icon", "Line", 1.2, 2.8, 0.1, ""]] },
  ] },
  { group: "Buttons and forms", list: [
    { id: "button", file: "components/ui/button.tsx", name: "Button", say: "One main button on a screen. The others stay quiet.", sel: s("button"), ctl: [["pick", "button", "The main one", [["plain", "Plain", "Flat and quiet"], ["soft", "Soft", "A soft shadow lifts it"], ["key", "Key", "Goes down like a real key"]]], ["pick", "btn2", "The others", [["fill", "Filled"], ["line", "Outlined"], ["text", "Only text"]]], ["slide", "bh", "Height", 44, 64, 1, "px"], ["slide", "bpad", "Room at the sides", 14, 40, 1, "px"]] },
    { id: "input", file: "components/ui/input.tsx", name: "Text field", say: "One line: a name, an email, a password.", sel: s("input"), ctl: FIELD },
    { id: "area", file: "components/ui/textarea.tsx", name: "Text area", say: "For more than one line.", sel: s("textarea"), ctl: FIELD },
    { id: "select", file: "components/ui/select.tsx", name: "Select", say: "One choice from a list.", sel: s("select-trigger"), ctl: FIELD },
    { id: "checks", file: "components/ui/checkbox.tsx", name: "Checkbox", say: "For things that can be done, or chosen together.", sel: s("checkbox"), ctl: [["pick", "check", "Design", [["box", "Tick"], ["round", "Round"]]]] },
    { id: "radios", file: "components/ui/radio-group.tsx", name: "Radio button", say: "For one choice out of a few.", sel: s("radio-group"), ctl: [["pick", "radio", "Design", [["tick", "Tick"], ["dot", "Dot"], ["ring", "Ring"]]]] },
    { id: "switches", file: "components/ui/switch.tsx", name: "Switch", say: "On or off, at once.", sel: s("switch"), ctl: [["pick", "switch", "Design", [["fill", "Filled"], ["slim", "Slim"]]]] },
    { id: "drops", file: "components/upload.tsx", name: "File upload", say: "Press it, or drop a file in.", sel: s("upload"), ctl: [["pick", "drop", "Design", [["fill", "Filled"], ["dash", "Dashed"]]]] },
  ] },
  { group: "Navigation", list: [
    { id: "navs", file: "components/top-bar.tsx", name: "Top bar", say: "What people see over every page.", sel: s("top-bar"), ctl: [["pick", "nav", "Where you are", [["pill", "In a block"], ["under", "Underlined"], ["bold", "Colored"]], "wide"], BAR] },
    { id: "sides", file: "components/side-menu.tsx", name: "Side menu", say: "For people who work in the app all day. On a phone it moves to the top.", sel: s("side-menu"), ctl: [["pick", "side", "Where you are", [["tint", "Tinted"], ["solid", "Main color"], ["plain", "Only text"]], "wide"], BAR] },
    { id: "tabs", file: "components/ui/tabs.tsx", name: "Tabs", say: "Parts of one page.", sel: s("tabs-list"), ctl: [["pick", "tabs", "Design", [["pill", "In a block"], ["under", "Underlined"], ["joined", "Joined"]], "wide"]] },
    { id: "foots", file: "components/page-footer.tsx", name: "Footer", say: "The end of a page, with what people rarely need.", sel: s("page-footer"), ctl: [["pick", "foot", "Design", [["row", "One row"], ["block", "A block"]], "wide"]] },
  ] },
  { group: "Content", list: [
    { id: "cards", file: "components/ui/card.tsx", name: "Card", say: "They hold what belongs together.", sel: s("card"), ctl: [["pick", "card", "Design", [["fill", "Filled"], ["line", "Outlined"], ["lift", "Lifted"]]]] },
    { id: "tables", file: "components/ui/table.tsx", name: "Table", say: "For many things of the same kind.", sel: s("table"), ctl: [["pick", "table", "Rows", [["lines", "Lines"], ["stripes", "Stripes"], ["rows", "Blocks"]], "wide"]] },
    { id: "tags", file: "components/ui/badge.tsx", name: "Tag", say: "A state in one or two words.", sel: s("badge"), ctl: [["pick", "tag", "Design", [["soft", "Soft"], ["solid", "Strong"], ["dot", "With a dot"]]]] },
    { id: "faces", file: "components/ui/avatar.tsx", name: "Avatar", say: "A photograph, or the first letters.", sel: s("avatar"), ctl: [["pick", "ava", "Shape", [["round", "Round"], ["soft", "Eased"]]]] },
    { id: "progs", file: "components/ui/progress.tsx", name: "Progress", say: "How far someone has come.", sel: s("progress"), ctl: [["pick", "prog", "Design", [["bar", "Bar"], ["steps", "Steps"]]]] },
    { id: "faqs", file: "components/ui/accordion.tsx", name: "Accordion", say: "Long things that stay closed until someone needs them.", sel: s("accordion"), ctl: [["pick", "faq", "Design", [["lines", "Lines"], ["cards", "Cards"], ["plain", "Plain"]], "wide"], ["pick", "faqi", "The sign", [["plus", "Plus"], ["arrow", "Arrow"]]]] },
    { id: "empties", file: "components/ui/empty.tsx", name: "Empty page", say: "It says what comes next, never just that it's empty.", sel: s("empty"), ctl: [] },
  ] },
  { group: "Messages", list: [
    { id: "toasts", file: "components/ui/sonner.tsx", name: "Notification", say: "Something is done. It leaves by itself.", everywhere: "After something is done", sel: "[data-sonner-toast]", ctl: [["pick", "toast", "Design", [["dark", "Dark"], ["light", "Light"], ["main", "Main color"]]], ["pick", "place", "Where", [["bottom", "Below"], ["right", "In the corner"], ["top", "Above"]]]] },
    { id: "modals", file: "components/ui/dialog.tsx", name: "Dialog", say: "Only before something that's hard to take back.", everywhere: "Before something is removed", sel: s("dialog-content"), ctl: [["pick", "modal", "Text", [["left", "On the left"], ["center", "In the middle"]]], VEIL] },
    { id: "panels", file: "components/ui/sheet.tsx", name: "Side panel", say: "For details and short forms, without leaving the page.", sel: s("sheet-content"), ctl: [["pick", "panel", "Design", [["edge", "To the edge"], ["float", "Floating"]]], VEIL] },
    { id: "waits", name: "Loading", say: "Gray shapes exactly where the content will be, and a button that answers at once. Only after 0.3 seconds, and once for each page.", everywhere: "On every screen with data", ctl: [["pick", "wait", "The gray shapes", [["breathe", "Breathing"], ["wave", "A wave"], ["still", "Still"]]], ["pick", "busy", "A working button", [["ring", "Ring"]]]] },
    { id: "tips", file: "components/ui/tooltip.tsx", name: "Tooltip", say: "What a button without words does.", sel: s("tooltip-content"), ctl: [["pick", "tip", "Design", [["dark", "Dark"], ["light", "Light"], ["main", "Main color"]]]] },
  ] },
  { group: "Details", list: [
    { id: "scrolls", name: "Scroll bar", say: "Next to anything longer than its place.", everywhere: "Everywhere", ctl: [["pick", "scroll", "Design", [["thin", "Thin"], ["wide", "Wide"], ["quiet", "On hover"]]], ["pick", "scrollc", "Color", [["gray", "Gray"], ["main", "Main color"]]]] },
    { id: "marks", name: "Selected text", say: "Drag over words anywhere in the app.", everywhere: "Everywhere", ctl: [["pick", "high", "Color", [["main", "Main color"], ["second", "Second color"], ["soft", "Soft"]]]] },
    { id: "rings", name: "Focus", say: "Shows where you are when you use the keyboard.", everywhere: "Everywhere", ctl: [["pick", "ring", "Color", [["main", "Main color"], ["ink", "Dark"], ["second", "Second color"]]]] },
    { id: "moves", name: "Movement", say: "How fast things answer. For anything special, ask {who}.", everywhere: "Everywhere", ctl: [["pick", "speed", "Speed", [["quick", "Quick"], ["normal", "Normal"], ["calm", "Calm"], ["off", "None"]]]] },
  ] },
  { group: "For the agents", list: [
    { id: "rules", name: "Rules", say: "What an agent reads before it builds any screen. Add your own on the right.", everywhere: "For every screen", ctl: [["rules"]] },
  ] },
];

/* The list for one app: its own ways come first in a control, and its own parts at the end of the group they name */
export function kitOf(app) {
  const kit = structuredClone(BASE);
  for (const part of kit.flatMap((g) => g.list)) for (const c of part.ctl) if (c[0] === "pick" && app.kinds?.[c[1]]) c[3] = [...app.kinds[c[1]], ...c[3]];
  for (const own of app.own ?? []) {
    const group = kit.find((g) => g.group === own.group) ?? kit[0], ctl = own.key ? [["pick", own.key, own.title ?? "Design", own.list, own.size ?? "wide"]] : (own.ctl ?? []);
    group.list.push({ id: own.id, name: own.name, say: own.say, sel: own.sel, ctl, own: true, everywhere: own.everywhere });
    /* What the app's character or idea changes on an empty page is changed there too */
    for (const id of own.also ?? []) kit.flatMap((g) => g.list).find((p) => p.id === id)?.ctl.push(...ctl);
  }
  return kit;
}
export const partsOf = (kit) => kit.flatMap((g) => g.list);

/* The smaller pieces inside a part: [name, where, kind]. A changed piece is kept in the look as "button.main.size=h4", and only steps of
   the scale and named colors can be put there */
const SHEET = s("sheet-content"), DIALOG = s("dialog-content");
export const BITS = {
  button: { main: ["Main words", `${s("button")}[data-variant="default"]`, "words"], words: ["Other words", `${s("button")}[data-variant="secondary"]`, "words"], sign: ["Icons", `${s("button")} ${s("icon")}`, "sign"] },
  input: { label: ["Its name", s("field-label"), "words"], value: ["What's written", s("input"), "words"], error: ["What's wrong", s("field-error"), "words"] },
  area: { value: ["What's written", s("textarea"), "words"] },
  select: { value: ["What's chosen", `${s("select-trigger")} ${s("select-value")}`, "words"], sign: ["The arrow", `${s("select-trigger")} ${s("icon")}`, "sign"], item: ["The list", s("select-item"), "words"] },
  drops: { name: ["First line", s("upload-title"), "words"], words: ["Second line", s("upload-note"), "words"], sign: ["Icon", `${s("upload")} ${s("icon")}`, "sign"] },
  navs: { name: ["Name of the app", `${s("top-bar")} ${s("brand")}`, "words"], links: ["Links", `${s("top-bar")} nav a`, "words"] },
  sides: { name: ["Name at the top", `${s("side-menu")} ${s("brand")}`, "words"], links: ["Links", `${s("side-menu")} nav a > span:not(${s("badge")})`, "words"], sign: ["Icons", `${s("side-menu")} nav ${s("icon")}`, "sign"], count: ["The number", `${s("side-menu")} ${s("badge")}`, "words"] },
  tabs: { words: ["Words", s("tabs-trigger"), "words"] }, foots: { name: ["Name of the app", `${s("page-footer")} ${s("brand")}`, "words"], links: ["Links", `${s("page-footer")} nav a`, "words"] },
  cards: { name: ["Its name", s("card-title"), "words"], words: ["Text", s("card-description"), "words"] }, tables: { cols: ["Names of columns", s("table-head"), "words"], words: ["Text", s("table-cell"), "words"] },
  tags: { words: ["Word", `${s("badge")}:not([data-variant="count"])`, "words"] }, faces: { words: ["First letters", s("avatar-fallback"), "words"] },
  faqs: { name: ["The question", s("accordion-trigger"), "words"], words: ["The answer", `${s("accordion-content")} > div`, "words"] }, empties: { name: ["Its name", s("empty-title"), "words"], words: ["Text", s("empty-description"), "words"] },
  toasts: { words: ["Text", ":is([data-sonner-toast] [data-title], [data-slot=\"toast\"] > span)", "words"] }, modals: { name: ["The question", `${DIALOG} ${s("dialog-title")}`, "words"], words: ["Text", `${DIALOG} ${s("dialog-description")}`, "words"] },
  panels: { name: ["Its name", `${SHEET} ${s("sheet-title")}`, "words"], cols: ["Quiet words", `${SHEET} dt`, "words"], words: ["Text", `${SHEET} dd`, "words"] }, tips: { words: ["Words", s("tooltip-content"), "words"] },
};
export const BIT_SIZES = ["tiny", "small", "text", "h4", "h3", "h2"], BIT_COLORS = ["foreground", "muted-foreground", "link", "second", "primary-foreground", "success", "destructive"], WEIGHTS = [[400, "Regular"], [560, "Medium"], [700, "Bold"]], SIGN_SIZES = [16, 20, 24, 28];
export const bitsOf = (look) => Object.fromEntries((look.bits || "").split(",").filter(Boolean).map((x) => x.split("=")));
export function withBit(look, path, value) { const bits = bitsOf(look); if (value) bits[path] = value; else delete bits[path]; return Object.entries(bits).map((x) => x.join("=")).join(); }
export function bitsCss(look) {
  return Object.entries(bitsOf(look)).map(([path, value]) => {
    const [part, piece, what] = path.split("."), bit = Object.hasOwn(BITS, part) && Object.hasOwn(BITS[part], piece) && BITS[part][piece];
    if (!bit) return "";
    const css = what === "color" && BIT_COLORS.includes(value) ? `color: var(--${value}) !important`
      : what === "weight" && WEIGHTS.some(([w]) => String(w) === value) ? `font-weight: ${value} !important`
      : what === "size" && bit[2] === "words" && BIT_SIZES.includes(value) ? `font-size: var(--size-${value}) !important`
      : what === "size" && bit[2] === "sign" && SIGN_SIZES.includes(+value) ? `width: ${value}px !important; height: ${value}px !important` : "";
    return css && `${bit[1]} { ${css}; }\n`;
  }).join("");
}

/* The colors by name: [name in the code, name for people, what it's for, what it has to be read on, how strongly] */
export const SWATCHES = [
  ["The main ones", [["primary", "Main", "Buttons and what matters most"], ["second", "Second", "One thing that has to stand out"], ["primary-foreground", "On main", "Words on a button", "primary", 4.2], ["link", "Links", "Links and signs", "tint", 4.5]]],
  ["What things stand on", [["background", "Page", "Behind everything"], ["card", "Card", "What's grouped"], ["secondary", "Quiet button", "Buttons and tags"], ["tint", "Tint", "A quiet part in the main color"], ["selected", "Strong tint", "What's chosen"]]],
  ["Words and lines", [["foreground", "Words", "All text", "background", 7], ["muted-foreground", "Quiet words", "What's less important", "background", 4.5], ["border", "Line", "Between rows"], ["input", "Edge", "Around a field", "background", 3]]],
  ["What it means", [["success", "Good", "It went well", "success-soft", 4.5], ["success-soft", "Behind it", "Under the word"], ["warning", "Careful", "It needs a look", "warning-soft", 4.5], ["warning-soft", "Behind it", "Under the word"], ["destructive", "Wrong", "What has to be fixed", "background", 4.5]]],
];

/* What someone is pointing at, in plain words */
export const TAGS = { H1: "Heading 1", H2: "Heading 2", H3: "Heading 3", H4: "Heading 4", P: "Text", IMG: "Picture", LI: "Line in a list", UL: "List", OL: "List", TR: "Row", TD: "Cell", TH: "Name of a column", LABEL: "Field with its name", NAV: "Menu", HEADER: "Top part", FOOTER: "Bottom part", MAIN: "The whole page", FORM: "Form", ASIDE: "Side part", SECTION: "Part of the page", ARTICLE: "Card", TABLE: "Table", A: "Link", BUTTON: "Button", INPUT: "Field", TEXTAREA: "Field", B: "Text", SMALL: "Small text", FIELDSET: "Choices" };

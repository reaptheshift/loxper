#!/usr/bin/env node
// The style guide's guard. The values live in docs/design/style.json (the format: design-quality skill, references/style.md).
//   confirm                       after the owner's yes: seals the values and writes .claude/rules/project/design.md
//   rule                          writes the rule again, after a part was added. Refuses when a value changed
//   code  [--since <rev>] [files] the code: colors, sizes, corners, shadows and gradients that aren't in the style guide
//   pages --base-url <url> --routes </a,/b> --out <folder> [--storage-state <file>]
//                                 the finished pages, in light and dark, on a phone and a desktop (needs the project's Playwright)
//   mails <files>                 emails: only what mail programs can show
//   words [--since <rev>] [files or folders]
//                                 what people read: phrases that say nothing, and text somebody forgot to write (copywriting skill, 4)
// Exit code 0: fine, 1: something to fix, 2: can't check (the reason is printed). No packages of its own.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, join, resolve } from "node:path";

const STYLE = "docs/design/style.json", RULE = ".claude/rules/project/design.md", ME = "node .claude/tooling/design-check.mjs";
class Stop extends Error {}
const stop = (message) => { throw new Stop(message); };

/* ---------- the style guide ---------- */
const list = (x) => (Array.isArray(x) ? x : x === undefined ? [] : [x]);
const pair = (x) => (x && typeof x === "object" && !Array.isArray(x) ? [x.light, x.dark ?? x.light] : [x, x]);
function readStyle() {
  if (!existsSync(STYLE)) stop(`${STYLE} doesn't exist, so there's no style guide to check against`);
  let s;
  try { s = JSON.parse(readFileSync(STYLE, "utf8")); } catch (error) { stop(`${STYLE} isn't valid JSON: ${error.message}`); }
  const wrong = [];
  if (!s.name) wrong.push("name");
  if (!s.colors || !Object.keys(s.colors).length) wrong.push("colors");
  for (const [name, c] of Object.entries(s.colors ?? {})) if (pair(c).some((v) => typeof v !== "string" || !v)) wrong.push(`colors.${name}`);
  if (!list(s.fonts).length) wrong.push("fonts");
  if (!s.sizes || !Object.keys(s.sizes).length) wrong.push("sizes");
  for (const [name, v] of Object.entries(s.sizes ?? {})) if (!list(v).length || list(v).some((n) => typeof n !== "number")) wrong.push(`sizes.${name}`);
  if (!Array.isArray(s.corners)) wrong.push("corners");
  if (s.fluid !== undefined && !(Array.isArray(s.fluid) && s.fluid.length === 2 && s.fluid[0] < s.fluid[1])) wrong.push("fluid (two widths, like [360, 1440])");
  if (wrong.length) stop(`${STYLE} is missing or has wrong: ${wrong.join(", ")}`);
  return s;
}
/** What the owner said yes to. Parts can be added during a build, these can't change. */
const SEALED = ["colors", "fonts", "sizes", "fluid", "spaces", "corners", "shadows", "gradients", "blur", "lines", "browser", "always", "never", "own"];
const seal = (s) => createHash("sha256").update(JSON.stringify(SEALED.filter((k) => k !== "fluid" || s.fluid).map((k) => s[k] ?? null))).digest("hex").slice(0, 12);
const darkOf = (s) => Object.values(s.colors).some((c) => c && typeof c === "object" && c.dark);

const ALWAYS = [
  "Build every screen from the parts below. If one is missing, make it from these, and add it here before you use it",
  "Use colors, sizes, corners and shadows by their names. A number written inside a screen is a mistake, even when it's the right one",
  "One main button on a screen",
  "Draw the loading, the empty and the failed state of every screen, not only the full one",
  "While content loads, gray shapes stand exactly where it will be: after 0.3 seconds, never for what was already seen",
];
function never(s) {
  const lines = list(s.lines), own = list(s.browser);
  return [
    "No new color, letter, size, corner or shadow. Not even a slightly lighter blue",
    lines.includes("*") ? "" : `No dividers. Empty space separates things${lines.length ? `. Only these have lines: ${lines.map((l) => `\`${l}\``).join(", ")}` : ""}`,
    s.gradients ? "" : "No gradients",
    s.blur ? "" : "No glass and no blur behind things",
    list(s.shadows).length ? "No shadow except the ones below" : "No shadows",
    "No line around something that already has a color, and no card inside a card",
    `Nothing the browser draws by itself: lists, checkboxes and date fields are ours${own.length ? ` (except: ${own.join(", ")})` : ""}`,
    "No icons just to fill a space, and no emoji as icons",
  ].filter(Boolean);
}
/** "fluid": [360, 1440]: a size grows from its phone value to its computer value between these two widths. How big it is in a window this wide */
const sizesAt = (s, width) => Object.values(s.sizes).flatMap((v) => { const [large, small = large] = list(v); return s.fluid ? [small + (large - small) * Math.min(1, Math.max(0, (width - s.fluid[0]) / (s.fluid[1] - s.fluid[0])))] : [large, small]; });
const line = (t) => String(t).replace(/\s+/g, " ").trim();
function ruleText(s) {
  const dark = darkOf(s), point = (t) => `- ${line(t).replace(/\.$/, "")}.`, cell = (t) => line(t).replaceAll("|", "\\|"), own = list(s.own), waiting = list(s.waiting), parts = list(s.parts);
  return `---
description: How ${line(s.name)} looks, confirmed by the owner. Every value by its name, and what is never done. For everything people look at
---

# How ${line(s.name)} looks

Written from \`${STYLE}\` (\`${ME} rule\`). **Don't edit this file, and don't go around it.** It wins over general design advice and over a template, never over \`.claude/rules/general/interface.md\`.

**A screen needs something that isn't here?** Make it from what is here: the closest part's color, corner and letters. Add it to \`waiting\` in \`${STYLE}\`, write this rule again, and go on. The owner sees it at the end of the milestone. **A new color, font, size, corner or shadow is never added that way:** choose the closest one, and say so in your report.
${own.length ? `\n## The owner's own rules\n\nThese win over the ones below.\n\n${own.map(point).join("\n")}\n` : ""}
## Always

${[...ALWAYS, ...list(s.always)].map(point).join("\n")}

## Never

${[...never(s), ...list(s.never)].map(point).join("\n")}

## Colors

| Name | ${dark ? "Light | Dark" : "Value"} | For |
|---|---|${dark ? "---|" : ""}---|
${Object.entries(s.colors).map(([name, c]) => `| \`${name}\` | ${dark ? pair(c).map(cell).join(" | ") : cell(pair(c)[0])} | ${cell(c?.for ?? "")} |`).join("\n")}

## Letters

${list(s.fonts).join(", ")}. The size on a computer, and on a phone${s.fluid ? `. From ${s.fluid[0]} to ${s.fluid[1]} px wide it grows by itself, so no screen gives letters a size of its own at a breakpoint` : ""}:

| Name | Computer | Phone |
|---|---|---|
${Object.entries(s.sizes).map(([name, v]) => `| ${name} | ${list(v)[0]} px | ${list(v).at(-1)} px |`).join("\n")}

## Shapes

${[
    list(s.spaces).length ? `- Distances: ${s.spaces.join(", ")} px, and nothing in between.` : "",
    `- Corners: ${s.corners.length ? s.corners.map((c) => (c === "round" ? "fully round" : typeof c === "number" ? `${c} px` : `${c} of its size`)).join(", ") : "square, all of them"}.`,
    ...list(s.shadows).map((x) => `- Shadow: \`${line(x)}\`.`),
  ].filter(Boolean).join("\n")}
${parts.length ? `\n## Parts\n\n${parts.map((p) => `- **${line(p.name)}**${p.file ? ` (\`${p.file}\`)` : ""}: ${line(p.use ?? "")}`).join("\n")}\n` : ""}${waiting.length ? `\n## Made during the build, waiting for the owner's yes\n\nUse them as they are.\n\n${waiting.map((p) => `- **${line(p.name)}**${p.file ? ` (\`${p.file}\`)` : ""}: made from ${line(p.from ?? "?")}${p.task ? `, ${p.task}` : ""}`).join("\n")}\n` : ""}`;
}
function writeRule(s) { mkdirSync(dirname(RULE), { recursive: true }); writeFileSync(RULE, ruleText(s)); }
/** Things wrong with the style guide itself: they hold for every check. */
function guard(s) {
  const out = [];
  if (!s.confirmed?.on) return out;
  if (s.confirmed.values !== seal(s)) out.push({ kind: "changed", where: STYLE, what: "a value changed after the owner's yes. Put it back, or ask the owner and run `confirm`" });
  else if (!existsSync(RULE) || readFileSync(RULE, "utf8").replaceAll("\r\n", "\n") !== ruleText(s)) out.push({ kind: "old rule", where: RULE, what: `doesn't say what ${STYLE} says. Run \`${ME} rule\`` });
  return out;
}

/* ---------- the code ---------- */
const CODE = new Set([".css", ".scss", ".sass", ".less", ".tsx", ".jsx", ".ts", ".js", ".mjs", ".vue", ".svelte", ".astro", ".html"]), CSS = new Set([".css", ".scss", ".sass", ".less"]);
const NOT_OURS = /^src\/design\/|(^|\/)(node_modules|dist|build|out|coverage|\.[^/]+|docs|scripts|public|e2e|tests?|__tests__|supabase|migrations)\/|\.(test|spec|config|stories|d|min)\.[a-z]+$/;
const git = (...a) => execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 }).split("\0").filter(Boolean);
function walk(dir, out = []) {
  for (const e of readdirSync(dir || ".", { withFileTypes: true })) {
    const p = dir ? `${dir}/${e.name}` : e.name;
    if (NOT_OURS.test(e.isDirectory() ? `${p}/` : p)) continue;
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
function codeFiles(since) {
  if (since) {
    try { return [...new Set([...git("diff", "--name-only", "-z", "--diff-filter=d", "--relative", since, "--"), ...git("ls-files", "-o", "-z", "--exclude-standard")])]; } catch { stop(`git doesn't know the revision ${since}`); }
  }
  try { return git("ls-files", "-c", "-o", "-z", "--exclude-standard"); } catch { return walk(""); }
}
const PALETTE = "slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const NAMED = "white|black|red|green|blue|yellow|orange|purple|pink|gray|grey|navy|teal|gold|tomato|crimson|coral|silver|lime|aqua|indigo|violet|brown|beige|ivory";
const PAINT = "bg|text|border|border-[trblxyse]|ring|ring-offset|outline|fill|stroke|from|via|to|shadow|inset-shadow|divide|accent|caret|decoration|placeholder";
const blank = (m) => m.replace(/[^\n]/g, " ");
function codeFindings(file, raw) {
  const css = CSS.has(extname(file)), out = [], lines = raw.split("\n"), seen = new Set();
  const text = raw.replace(/\/\*[^]*?\*\//g, blank).replace(/<!--[^]*?-->/g, blank).replace(/(^|[\s;{}])\/\/[^\n]*/g, (m, a) => a + blank(m.slice(a.length)));
  const add = (at, kind, what) => {
    const n = text.slice(0, at).split("\n").length, key = `${n}|${kind}|${what}`;
    if (seen.has(key)) return;
    seen.add(key);
    const why = [lines[n - 1], lines[n - 2]].map((l) => l?.match(/design-ok:\s*([^*\n}]*[^*\s}/>-])/)?.[1]).find(Boolean);
    out.push({ kind, where: `${file}:${n}`, what, ...(why ? { why: why.trim() } : {}) });
  };
  const each = (re, f) => { for (const m of text.matchAll(re)) f(m, m.index); };
  /** In CSS: is this place the value of a declaration, and of which one? */
  const declared = (at) => text.slice(Math.max(text.lastIndexOf("{", at), text.lastIndexOf(";", at), text.lastIndexOf("}", at)) + 1, at).match(/^\s*([\w-]+|--[\w-]+)\s*:/)?.[1];

  each(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/gi, (m, at) => {
    const before = text.slice(Math.max(0, at - 40), at), after = text.slice(at + m[0].length, at + m[0].length + 12);
    if (/[\w&/]$/.test(before) || /(?:\b(?:href|to|id|hash|key|htmlFor|for|name|action)\s*[=:]\s*\{?\s*["'`]?|url\(\s*["']?|(?:querySelector(?:All)?|closest|matches|getElementById|locator|\$\$?)\(\s*["'`][^"'`]*)$/i.test(before)) return;
    if (css ? !declared(at) : /^\s*[.\w>:[\]="', -]*\{/.test(after) && /(^|\n)\s*$/.test(before)) return;
    add(at, "color", m[0]);
  });
  each(/\b(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab|color)\(\s*[\d.][^)]*\)/gi, (m, at) => add(at, "color", m[0]));
  each(new RegExp(`(?<![\\w-])(?:${PAINT})-(?:(?:${PALETTE})-\\d{2,3}|white|black)(?:/[\\w.[\\]%]+)?(?![\\w-])`, "g"), (m, at) => add(at, "color", m[0]));
  each(new RegExp(`(?<![\\w-])(?:color|background(?:-color)?|border(?:-[a-z]+)*|outline(?:-color)?|fill|stroke|caret-color|accent-color)\\s*:\\s*["']?[^;}"'\\n]*?(?<![\\w-])(${NAMED})(?![\\w-])`, "gi"), (m, at) => add(at + m[0].length - 1, "color", m[1]));
  each(/(?:repeating-)?(?:linear|radial|conic)-gradient\(|(?<![\w-])bg-(?:gradient-to|linear|radial|conic)(?:-[\w[\]]+)?/g, (m, at) => add(at, "gradient", m[0].replace("(", "")));
  each(/(?<![\w-])(text|rounded(?:-[a-z]{1,2})?|shadow|drop-shadow|font|blur|backdrop-blur)-\[([^\]]+)\]/g, (m, at) => {
    if (/var\(|^--|^(?:color|length|family-name|shadow):/.test(m[2]) || /#|\b(?:rgb|hsl|okl)/.test(m[2]) || /^[\d.]*(?:em|%)$/.test(m[2])) return;
    add(at, m[1].startsWith("rounded") ? "corner" : /shadow/.test(m[1]) ? "shadow" : /blur/.test(m[1]) ? "blur" : m[1] === "font" && /[a-z]{3}/i.test(m[2]) ? "font" : "size", m[0]);
  });
  const plain = /var\(|inherit|initial|unset|revert|none|\$|theme\(|token\(/;
  each(/(?<![\w-])(font-size|border(?:-[a-z]+){0,2}-radius|box-shadow|text-shadow|font-family)\s*:\s*([^;}\n]+)/g, (m, at) => {
    const v = m[2].trim();
    if (plain.test(v) || /^[\d.]+(?:em|%)$/.test(v)) return;
    if (m[1].endsWith("radius") && /^(?:0(?:px)?|50%|100%|9{3,}px)$/.test(v)) return;
    if (m[1] === "box-shadow" && /^(?:inset\s+)?0(?:px)? 0(?:px)? 0(?:px)? /.test(v)) return;
    add(at, m[1] === "font-size" ? "size" : m[1] === "font-family" ? "font" : m[1].endsWith("radius") ? "corner" : "shadow", `${m[1]}: ${v}`);
  });
  if (!css) each(/\b(fontSize|borderRadius)\s*:\s*(["'`]?[\d.]+(?:px|rem)?["'`]?)(?=\s*[,}\n])/g, (m, at) => { if (!/^["'`]?0/.test(m[2])) add(at, m[1] === "fontSize" ? "size" : "corner", `${m[1]}: ${m[2]}`); });
  return out;
}
function checkCode(s, args) {
  const at = args.indexOf("--since"), since = at < 0 ? "" : args[at + 1] ?? stop("--since needs a revision"), named = args.filter((_, i) => at < 0 || (i !== at && i !== at + 1)), tokens = new Set(list(s.tokens)), skip = list(s.mails), out = guard(s);
  for (const t of tokens) if (!existsSync(t)) out.push({ kind: "tokens", where: STYLE, what: `${t} doesn't exist` });
  const files = (named.length ? named : codeFiles(since)).map((f) => f.replaceAll("\\", "/")).filter((f) => CODE.has(extname(f)) && (named.length || !NOT_OURS.test(f)) && !tokens.has(f) && !skip.some((m) => f.startsWith(m)) && existsSync(f));
  for (const f of files) out.push(...codeFindings(f, readFileSync(f, "utf8")));
  console.log(`${s.name}: ${files.length} ${files.length === 1 ? "file" : "files"} read${since ? `, changed since ${since}` : ""}`);
  return out;
}

/* ---------- the finished pages ---------- */
/** Runs inside the page. Everything it needs comes in `s`. */
function look(s) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }), c2 = canvas.getContext("2d", { willReadFrequently: true }), known = new Map();
  const colorOf = (text) => {
    if (known.has(text)) return known.get(text);
    let a = 1, solid = text;
    const old = text.match(/^rgba\((.+),\s*([\d.]+)\)$/), now = text.match(/^(.+?)\s*\/\s*([\d.]+)(%?)\s*\)$/);
    if (old) { a = +old[2]; solid = `rgb(${old[1]})`; } else if (now) { a = +now[2] / (now[3] ? 100 : 1); solid = `${now[1]})`; } else if (text === "transparent") a = 0;
    c2.clearRect(0, 0, 1, 1); c2.fillStyle = "#000"; c2.fillStyle = solid; c2.fillRect(0, 0, 1, 1);
    const [r, g, b] = c2.getImageData(0, 0, 1, 1).data, v = { r, g, b, a };
    known.set(text, v);
    return v;
  };
  const layers = (t) => (t === "none" ? [] : t.split(/,(?![^(]*\))/).map((x) => x.trim()));
  const allowedIn = (values, className) => {
    const room = document.body.appendChild(Object.assign(document.createElement("div"), { className })), probe = room.appendChild(document.createElement("i")), computed = (k, v) => { probe.style[k] = ""; probe.style[k] = v; return getComputedStyle(probe)[k]; };
    const allowed = { colors: values.map((v) => colorOf(computed("color", v))), shadows: new Set(s.shadows.flatMap((v) => layers(computed("boxShadow", v)))) };
    room.remove();
    return allowed;
  };
  /* A part of a light page can stay dark, with a class "dark" of its own: there the dark values hold */
  const onPage = allowedIn(s.colors, ""), inDark = s.darkColors ? allowedIn(s.darkColors, "dark") : onPage;
  let here = onPage;
  const near = (v) => { const c = colorOf(v); return c.a === 0 || here.colors.some((k) => Math.abs(k.r - c.r) <= 2 && Math.abs(k.g - c.g) <= 2 && Math.abs(k.b - c.b) <= 2); };
  const show = (v) => { const c = colorOf(v), h = [c.r, c.g, c.b].map((n) => n.toString(16).padStart(2, "0")).join(""); return `#${h}${c.a < 1 ? ` at ${Math.round(c.a * 100)}%` : ""}`; };
  const px = (v) => parseFloat(v) || 0, font = (v) => v.split(",")[0].trim().replace(/^["']|["']$/g, "").replace(/^__(.+?)_[0-9a-f]{6}$/i, "$1").replace(/[_ ]Fallback.*$/, "").replaceAll("_", " ").toLowerCase(), fonts = s.fonts.map((f) => f.toLowerCase());
  const found = [], marks = [], excused = [];
  const nameOf = (el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${[...el.classList].slice(0, 2).map((c) => `.${c}`).join("")}`;
  const add = (el, kind, what) => { found.push({ kind, where: nameOf(el), text: (el.innerText || el.getAttribute("aria-label") || el.placeholder || "").replace(/\s+/g, " ").trim().slice(0, 40), what }); marks.push([el, kind === "shadow" ? "a shadow" : what]); };
  const paint = (el, c, where) => {
    if (!near(c.backgroundColor)) add(el, "color", `${show(c.backgroundColor)} behind${where}`);
    if (/gradient\(/.test(c.backgroundImage) && !s.gradients) add(el, "gradient", `a gradient${where}`);
    for (const l of layers(c.boxShadow)) {
      const color = l.match(/^[a-z]+\([^)]*\)|^\S+/i)[0], [x, y, blur] = l.slice(color.length).trim().split(/\s+/).map(px);
      if (colorOf(color).a === 0) continue;
      if (!x && !y && !blur) { if (!near(color)) add(el, "color", `${show(color)} in a ring${where}`); } else if (!here.shadows.has(l)) add(el, "shadow", `${l}${where}`);
    }
    if (/blur\(/.test(`${c.backdropFilter ?? ""}${c.webkitBackdropFilter ?? ""}`) && !s.blur) add(el, "blur", `glass${where}`);
  };
  for (const el of document.querySelectorAll("body, body *")) {
    const excuse = el.closest("[data-design-ok]");
    if (excuse) { if (excuse === el) { const why = el.dataset.designOk.trim(); why ? excused.push({ where: nameOf(el), why }) : add(el, "no reason", "data-design-ok has to say why"); } continue; }
    const inSvg = el.closest("svg"), r = el.getBoundingClientRect();
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || r.width < 1 || r.height < 1 || (r.width <= 1 && r.height <= 1) || /^(SCRIPT|STYLE|BR|OPTION|IFRAME|VIDEO|CANVAS)$/.test(el.tagName)) continue;
    const c = getComputedStyle(el);
    here = el.closest(".dark") ? inDark : onPage;
    if (inSvg) {
      const box = inSvg.getBoundingClientRect();
      if (el === inSvg || Math.max(box.width, box.height) > 40 || !(el instanceof SVGGeometryElement)) continue;
      for (const k of ["fill", "stroke"]) if (c[k] !== "none" && !c[k].startsWith("url") && !near(c[k])) add(inSvg, "color", `${show(c[k])} in an icon`);
      continue;
    }
    const field = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName), type = (el.type ?? "").toLowerCase(), words = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || (field && (el.value || el.placeholder));
    if (words) {
      if (!near(c.color)) add(el, "color", `${show(c.color)} in words`);
      if (!s.sizes.some((n) => Math.abs(n - px(c.fontSize)) < 0.51)) add(el, "size", `${+px(c.fontSize).toFixed(1)} px letters`);
      if (!fonts.includes(font(c.fontFamily))) add(el, "font", font(c.fontFamily));
      if (c.textShadow !== "none") add(el, "shadow", "behind words");
    }
    paint(el, c, "");
    for (const side of ["::before", "::after"]) { const p = getComputedStyle(el, side); if (p.content !== "none" && p.content !== "normal" && p.display !== "none") paint(el, p, ` (${side})`); }
    const sides = ["Top", "Right", "Bottom", "Left"].map((k) => px(c[`border${k}Width`]) > 0 && c[`border${k}Style`] !== "none" && colorOf(c[`border${k}Color`]).a > 0), drawn = sides.some(Boolean);
    ["Top", "Right", "Bottom", "Left"].forEach((k, i) => { if (sides[i] && !near(c[`border${k}Color`]) && !sides.slice(0, i).some((v, j) => v && c[`border${["Top", "Right", "Bottom", "Left"][j]}Color`] === c[`border${k}Color`])) add(el, "color", `${show(c[`border${k}Color`])} in a line`); });
    const allowed = s.lines.some((l) => l === "*" || el.closest(l)), thin = (r.height <= 2 && r.width >= 40) || (r.width <= 2 && r.height >= 24), flat = colorOf(c.backgroundColor).a > 0;
    if (!allowed && !field && !el.closest("button, a, [role=tab], [role=progressbar]") && ((drawn && sides.filter(Boolean).length < 3 && !(sides[0] && sides[1]) && !(sides[1] && sides[2])) || (thin && flat))) add(el, "divider", "a line between things");
    if (flat || sides.every(Boolean) || /^(IMG|VIDEO)$/.test(el.tagName) || (c.backgroundImage !== "none")) {
      const odd = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"].map((k) => c[`border${k}Radius`].split(" ")[0]).find((v) => { const n = v.endsWith("%") ? (px(v) / 100) * r.width : px(v); if (n === 0 || s.corners.includes(v) || s.corners.some((k) => typeof k === "number" && Math.abs(k - n) < 0.51)) return false; return !(n >= Math.min(r.width, r.height) / 2 - 0.51 && s.corners.includes("round")); });
      if (odd) add(el, "corner", `${odd.endsWith("%") ? odd : `${+px(odd).toFixed(1)} px`}`);
    }
    const kind = el.tagName === "SELECT" ? "select" : el.tagName === "INPUT" ? type : "";
    if (!s.browser.includes(kind) && (/^(select|date|time|month|week|datetime-local|color|file)$/.test(kind) || (/^(checkbox|radio|range)$/.test(kind) && c.appearance !== "none"))) add(el, "browser", `the browser draws this ${kind === "select" ? "list" : kind}`);
  }
  window.__designMarks = marks;
  return { found, excused };
}
/** Draws what was found on the page, for the picture. */
function draw() {
  const layer = document.body.appendChild(document.createElement("div")), W = document.documentElement.clientWidth;
  layer.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none";
  const said = new Map();
  for (const [el, words] of window.__designMarks) said.set(el, [...(said.get(el) ?? []), words]);
  for (const [el, all] of [...said].slice(0, 80)) {
    const r = el.getBoundingClientRect(), box = layer.appendChild(document.createElement("div")), tag = box.appendChild(document.createElement("b")), y = r.top + scrollY;
    box.style.cssText = `position:absolute;left:${r.left + scrollX - 3}px;top:${y - 3}px;width:${r.width + 6}px;height:${r.height + 6}px;box-sizing:border-box;border:2px solid #d2352b;border-radius:4px`;
    tag.textContent = all.join(" · ");
    tag.style.cssText = `position:absolute;${r.left > W / 2 ? "right" : "left"}:-2px;${y < 24 ? "top:100%" : "bottom:100%"};background:#d2352b;color:#fff;font:600 12px/1.6 system-ui,sans-serif;padding:0 6px;border-radius:4px;white-space:nowrap;letter-spacing:0;text-transform:none`;
  }
}
async function checkPages(s, args) {
  const opt = {};
  for (let i = 0; i < args.length; i += 2) { const k = args[i]; if (!["--base-url", "--routes", "--out", "--storage-state"].includes(k) || args[i + 1] === undefined) stop(`pages takes --base-url, --routes, --out and --storage-state, each with a value. Not: ${k}`); opt[k] = args[i + 1]; }
  for (const k of ["--base-url", "--routes", "--out"]) if (!opt[k]) stop(`${k} is missing`);
  if (!/^https?:\/\//.test(opt["--base-url"])) stop("--base-url has to start with http:// or https://");
  const base = opt["--base-url"].replace(/\/+$/, ""), routes = [...new Set(opt["--routes"].split(",").map((r) => r.trim()))], out = resolve(opt["--out"]), need = createRequire(resolve("package.json"));
  if (routes.some((r) => !r.startsWith("/"))) stop("every route has to start with /");
  let chromium;
  for (const name of ["@playwright/test", "playwright", "playwright-core"]) try { ({ chromium } = need(name)); break; } catch { /* the next one */ }
  if (!chromium) stop("Playwright isn't in this folder's packages. Run this where the UI check is installed (.claude/tooling/README.md)");
  const browser = await chromium.launch().catch((e) => stop(`Chromium doesn't start: ${e.message.split("\n")[0]}`)), all = guard(s), excused = new Map(), pages = [], dark = darkOf(s), corners = s.corners;
  const jobs = [[1440, 900], [360, 800]].flatMap((size) => (dark ? ["light", "dark"] : ["light"]).flatMap((mode) => routes.map((route) => ({ size, mode, route }))));
  mkdirSync(out, { recursive: true });
  const one = async ({ size: [width, height], mode, route }) => {
    const phone = width < 800, context = await browser.newContext({ viewport: { width, height }, colorScheme: mode, reducedMotion: "reduce", isMobile: phone, hasTouch: phone, ...(opt["--storage-state"] ? { storageState: opt["--storage-state"] } : {}) });
    try {
      const page = await context.newPage(), label = `${route} (${phone ? "phone" : "desktop"}${dark ? `, ${mode}` : ""})`;
      let answer;
      try { answer = await page.goto(base + route, { waitUntil: "load", timeout: 15000 }); } catch (e) { stop(`can't open ${base + route}: ${e.message.split("\n")[0]}`); }
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      const there = new URL(page.url()).pathname.replace(/\/+$/, ""), asked = new URL(base + route).pathname.replace(/\/+$/, "");
      if (answer && answer.status() >= 400 && route !== "/404") return all.push({ kind: "page", where: label, what: `answers ${answer.status()}, so it wasn't checked` });
      if (there !== asked) return all.push({ kind: "page", where: label, what: `leads to ${there || "/"}, so it wasn't checked. Behind a sign-in: --storage-state` });
      if (dark && (s.dark ?? "class") === "class") await page.evaluate((on) => document.documentElement.classList.toggle("dark", on), mode === "dark");
      await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight && y < 20000; y += innerHeight) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
      await page.waitForTimeout(350);
      const seen = await page.evaluate(look, { colors: Object.values(s.colors).map((c) => pair(c)[mode === "dark" ? 1 : 0]), sizes: sizesAt(s, width), fonts: list(s.fonts), darkColors: dark && (s.dark ?? "class") === "class" ? Object.values(s.colors).map((c) => pair(c)[1]) : null, corners, shadows: list(s.shadows).flatMap((x) => pair(x)), lines: list(s.lines), browser: list(s.browser), gradients: !!s.gradients, blur: !!s.blur });
      const slug = route === "/" ? "home" : route.slice(1).replace(/[^\w-]+/g, "-");
      let picture = null;
      if (seen.found.length) { picture = `design-${slug}@${width}${mode === "dark" ? "-dark" : ""}.png`; await page.evaluate(draw); await page.screenshot({ path: join(out, picture), fullPage: true }); }
      pages.push({ route, width, mode, found: seen.found.length, picture });
      for (const e of seen.excused) excused.set(`${route} ${e.where}`, { kind: "excused", where: `${route} ${e.where}`, why: e.why });
      all.push(...seen.found.map((f) => ({ ...f, where: `${route} ${f.where}`, on: `${phone ? "phone" : "desktop"}${mode === "dark" ? " dark" : ""}` })));
    } finally { await context.close(); }
  };
  try { const line_ = [...jobs]; await Promise.all(Array.from({ length: 4 }, async () => { while (line_.length) await one(line_.shift()); })); } finally { await browser.close(); }
  /* The same thing on several sizes is one finding */
  const joined = new Map();
  for (const f of all) { const k = [f.kind, f.where, f.what].join("|"), was = joined.get(k); if (was) { was.times++; if (f.on && !was.on.includes(f.on)) was.on.push(f.on); } else joined.set(k, { ...f, on: f.on ? [f.on] : [], times: 1 }); }
  const result = [...joined.values(), ...excused.values()];
  writeFileSync(join(out, "design.json"), `${JSON.stringify({ baseUrl: base, pages, findings: result }, null, 2)}\n`);
  console.log(`${s.name}: ${routes.length} ${routes.length === 1 ? "page" : "pages"}, ${jobs.length} times. ${join(opt["--out"], "design.json")}`);
  return result;
}

/* ---------- the emails ---------- */
function checkMails(s, files) {
  if (!files.length) stop("mails needs the finished HTML files");
  const out = guard(s), values = Object.values(s.colors).flatMap(pair).map((v) => v.toLowerCase()), hexes = values.every((v) => /^#[0-9a-f]{6}$/.test(v)) ? new Set(values) : null;
  for (const file of files) {
    if (!existsSync(file)) stop(`${file} doesn't exist`);
    const raw = readFileSync(file, "utf8"), text = raw.replace(/<!--\[if [^]*?<!\[endif\]-->/g, blank).replace(/<!--[^]*?-->/g, blank), body = text.replace(/<style[^]*?<\/style>/gi, blank);
    const add = (at, what) => out.push({ kind: "email", where: `${file}:${text.slice(0, at).split("\n").length}`, what }), first = (re, what, t = body) => { const m = t.match(re); if (m) add(m.index, what); };
    first(/<svg\b/i, "SVG: Gmail and Outlook leave it out. Use a PNG or JPG");
    first(/<img\b[^>]*src=["'](?:data:|[^"']*\.(?:svg|webp|avif)(?=["'?]))/i, "a picture mail programs may not show. Use a PNG or JPG with an address");
    first(/<img\b(?![^>]*\balt=)[^>]*>/i, "a picture without alt: many people see only those words");
    first(/\bvar\(/i, "a variable: Gmail and Outlook drop it. Write the value", text);
    first(/display\s*:\s*(?:inline-)?(?:flex|grid)/i, "flex or grid: Outlook doesn't know it. Use tables");
    first(/position\s*:\s*(?:absolute|fixed|sticky|relative)/i, "position: mail programs drop it");
    first(/gradient\(/i, "a gradient: Outlook doesn't show it");
    first(/<(?:button|form|input|select|textarea)\b/i, "a button or a form element: use a link inside a table cell with a color");
    first(/<script\b/i, "a script: mail programs never run one");
    first(/<a\b[^>]*href=["'](?!https?:|mailto:|tel:|\{|#\{|\$\{|%)[^"']*["']/i, "a link without a full address (https://…)");
    if (Buffer.byteLength(raw) > 102 * 1024) add(0, `${Math.round(Buffer.byteLength(raw) / 1024)} KB: Gmail cuts it off after 102`);
    if (hexes) for (const m of body.matchAll(/(?<=[\s:"'])#[0-9a-f]{6}\b/gi)) if (!hexes.has(m[0].toLowerCase()) && !out.some((f) => f.where.startsWith(`${file}:`) && f.what.startsWith(m[0]))) add(m.index, `${m[0]} isn't a color of the style guide`);
  }
  console.log(`${s.name}: ${files.length} ${files.length === 1 ? "email" : "emails"} read`);
  return out;
}

/* ---------- the words ---------- */
/** Only what is never right. How a text sounds is for a person. English, except the first three */
const PHRASES = [
  [/\blorem ipsum\b|\bdolor sit amet\b/i, "text that was never written"],
  [/\b(?:john|jane) doe\b|\bacme\b/i, "a made-up name from a template"],
  [/\[(?:(?:your|insert|company|client|customer) [\w ]{2,40}|todo|tbd)\](?!\()/i, "a hole somebody forgot to fill"],
  [/(?<!\w )\bsomething went wrong\b|\ban (?:unknown |unexpected )?error (?:has )?occurred\b|\boops\b/i, "say what happened and what to do now"],
  [/>\s*(?:submit|click here|learn more)\s*</i, "a button or link says what it does"],
  [/\b(?:supercharge|game[- ]chang(?:er|ing)|cutting[- ]edge|state[- ]of[- ]the[- ]art|seamless(?:ly)?|effortless(?:ly)?|reimagined|revolutioni[sz]e|next-level|to the next level|all-in-one|elevate your|unlock (?:your|the|new) (?:\w+ )?(?:potential|power|possibilit\w+|growth))\b/i, "a phrase that fits any product. Say the fact"],
  [/\bsay (?:goodbye|hello) to\b|\btake your [\w ]{2,24} to the next\b/i, "a phrase that fits any product. Say the fact"],
  [/\bin today's (?:\w+[- ]){0,3}(?:world|age|landscape|market)\b|\bwhether you're (?:an? )?[\w ]{2,30} or (?:an? )?\w+|\bhere's the (?:thing|catch)\b/i, "start with the subject"],
  [/\b(?:it's|it is|this is|we're|we are) not (?:just|only|about)\b|\bisn't (?:just|only) (?:an? |about )/i, "say what it is"],
  [/\bstudies show\b|\bexperts agree\b|\btrusted by thousands\b/i, "name them, or leave it out"],
];
const READ = new Set([".tsx", ".jsx", ".ts", ".js", ".mjs", ".astro", ".html", ".vue", ".svelte", ".md", ".mdx", ".json"]), SHOWN = /^(?:(?:apps|packages)\/[^/]+\/)?(?:src|app|pages|content|emails)\//, TESTS = /\.(?:test|spec)\.|(?:^|\/)(?:tests?|__tests__|e2e|fixtures)\//;
const inside = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.name === "node_modules" || e.name.startsWith(".") ? [] : e.isDirectory() ? inside(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
function checkWords(args) {
  const at = args.indexOf("--since"), since = at < 0 ? "" : args[at + 1] ?? stop("--since needs a revision"), named = args.filter((_, i) => at < 0 || (i !== at && i !== at + 1)), out = [];
  for (const f of named) if (!existsSync(f)) stop(`${f} doesn't exist`);
  const files = (named.length ? named.flatMap((f) => (statSync(f).isDirectory() ? inside(f.replace(/[\\/]+$/, "")) : [f])) : codeFiles(since).filter((f) => SHOWN.test(f.replaceAll("\\", "/")))).map((f) => f.replaceAll("\\", "/")).filter((f) => READ.has(extname(f)) && !TESTS.test(f) && existsSync(f));
  for (const file of files) {
    const raw = readFileSync(file, "utf8"), lines = raw.split("\n"), text = /\.(?:md|mdx|json)$/.test(file) ? raw : raw.replace(/\/\*[^]*?\*\//g, blank).replace(/<!--[^]*?-->/g, blank).replace(/(^|[\s;{}])\/\/[^\n]*/g, (m, a) => a + blank(m.slice(a.length)));
    const add = (index, what) => { const n = text.slice(0, index).split("\n").length, why = [lines[n - 1], lines[n - 2]].map((l) => l?.match(/words-ok:\s*([^*\n}]*[^*\s}/>-])/)?.[1]).find(Boolean); out.push({ kind: "words", where: `${file}:${n}`, what, ...(why ? { why: why.trim() } : {}) }); };
    /* A straight and a curly apostrophe are the same word */
    const plain = text.replace(/[\u2018\u2019]/g, "'");
    for (const [re, why] of PHRASES) for (const m of plain.matchAll(new RegExp(re.source, "gi"))) add(m.index, `“${line(m[0].replace(/[<>]/g, ""))}”: ${why}`);
    /* A long dash in a short English text. Other languages have their own rules for it */
    if (!/\.mdx?$/.test(file)) for (const m of plain.matchAll(/["'`>]([^"'`<>{}\n]*\w ?\u2014 ?\w[^"'`<>{}\n]*)["'`<]/g)) if (m[1].length <= 120 && /\b(?:the|and|your|you|with|for)\b/i.test(m[1])) add(m.index + 1, `a long dash in “${line(m[1]).slice(0, 60)}”: a period, a comma or a colon`);
  }
  /* A check that read nothing never says that everything is fine. After --since it's an answer: nothing people read was changed */
  if (!files.length && !since) stop(named.length ? `there's no text people read in ${named.join(", ")}, so nothing was checked` : `there's no file here yet with text people read (src, app, pages, content, emails), so nothing was checked.${existsSync("docs/design/studio/studio.json") ? ` The design: ${ME} words docs/design/studio` : " Name a file or a folder"}`);
  console.log(`${files.length} ${files.length === 1 ? "file" : "files"} read`);
  return files.length ? out : null;
}

/* ---------- */
function tell(found, fineWords = "Everything is from the style guide.") {
  const bad = found.filter((f) => !f.why), fine = found.filter((f) => f.why), groups = new Map();
  for (const f of bad) { const k = `${f.kind}|${f.what}`; groups.set(k, [...(groups.get(k) ?? []), f]); }
  /* One mistake in twenty places is one line: usually it's one value in one shared part */
  for (const same of [...groups.values()].slice(0, 60)) {
    const [f] = same, places = same.slice(0, 3).map((x) => `${x.where}${x.text ? ` “${x.text}”` : ""}`).join(", ");
    console.log(`FIX   ${f.kind.padEnd(9)} ${f.what}  ${places}${same.length > 3 ? `, and ${same.length - 3} more` : ""}${same.every((x) => x.on?.length && x.on.every((o) => o.endsWith("dark"))) ? "  (only in the dark)" : ""}`);
  }
  if (groups.size > 60) console.log(`      and ${groups.size - 60} more`);
  for (const f of fine) console.log(`OK    ${f.kind.padEnd(9)} ${f.where}  ${f.why}`);
  console.log(bad.length ? `${groups.size} to fix, in ${bad.length} ${bad.length === 1 ? "place" : "places"}.` : fineWords);
  return bad.length ? 1 : 0;
}
async function main([job, ...args]) {
  if (!["confirm", "rule", "code", "pages", "mails", "words"].includes(job)) stop("say what to do: confirm, rule, code, pages, mails or words");
  if (job === "words") { const found = checkWords(args); if (!found) return console.log("No text people read was changed."), 0; return tell(found, "No empty phrases."); } // needs no style guide
  const s = readStyle();
  if (job === "confirm") {
    const d = new Date(), on = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
    s.confirmed = { on, values: seal(s) };
    writeFileSync(STYLE, `${JSON.stringify(s, null, 2)}\n`);
    writeRule(s);
    console.log(`Confirmed on ${on}. Every agent has it now: ${RULE}`);
    return 0;
  }
  if (job === "rule") {
    if (!s.confirmed?.on) stop("the owner hasn't confirmed the style guide yet. After their yes: confirm");
    if (s.confirmed.values !== seal(s)) stop("a value changed after the owner's yes. Put it back, or ask the owner and run confirm");
    writeRule(s);
    console.log(`Written: ${RULE}`);
    return 0;
  }
  return tell(await (job === "code" ? checkCode : job === "pages" ? checkPages : checkMails)(s, args));
}
try { process.exitCode = await main(process.argv.slice(2)); } catch (error) {
  if (!(error instanceof Stop)) throw error;
  console.error(`design-check: ${error.message}`);
  process.exitCode = 2;
}

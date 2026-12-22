// Loxper world: which model an agent runs on. Pure, except badgeElement (DOM).
// Every maker has a name, a colour, a 9×9 pixel mark for the canvas and a small drawing for the page. The marks are our
// own simple drawings (a burst, a knot, a spark, a cube…), not logo files. A model nobody here has heard of still gets
// a chip and its own name, tidied: new models come out every week, and a wrong guess is worse than a plain name.

import { OUTLINE, box, hline, sprite, text, textWidth } from "./world-art.js";

// ---------------------------------------------------------------- the marks

// 7×7 drawings; the dark outline is added around them, which makes 9×9. "." is empty, k is the outline.
const MARKS = {
  claude: { colors: { a: "#e8835c", b: "#ffb596" }, rows: ["a..a..a", ".a.a.a.", "..aba..", "aabbbaa", "..aba..", ".a.a.a.", "a..a..a"] },
  openai: { colors: { a: "#4fe3b4", b: "#1fa27b" }, rows: ["..aaa..", "aab.aaa", "a..b..a", "ab...ba", "a..b..a", "aaa.baa", "..aaa.."] },
  gemini: { colors: { a: "#6fb1ff", b: "#a78bfa" }, rows: ["...a...", "...a...", "..aaa..", "aaaabbb", "..abb..", "...b...", "...b..."] },
  cursor: { colors: { a: "#ffffff", b: "#aab1ba", c: "#6b7079" }, rows: ["..aaa..", "aaaaaaa", "baaaaac", "bbbaccc", "bbbbccc", "bbbbccc", "..bbc.."] },
  grok: { colors: { a: "#e6e9f2" }, rows: ["..aaa.a", ".a...a.", "a...a.a", "a..a..a", "a.a...a", ".a...a.", "a.aaa.."] },
  mistral: { colors: { a: "#ffd23f", b: "#ff9a2e", c: "#f0452b" }, rows: ["a.....a", "aa...aa", "bbb.bbb", "bbbbbbb", "cc.c.cc", "cc...cc", "cc...cc"] },
  deepseek: { colors: { a: "#5b7cff", b: "#ffffff", c: "#a9bbff" }, rows: ["a.a....", "aaa....", ".a.aaa.", ".aaaaaa", ".aaaaba", "..acccc", "...ccc."] },
  llama: { colors: { a: "#ecd2a0", b: "#c79a62", c: "#2b2b36" }, rows: ["a.a....", "aaa....", "aca....", "aaa..b.", ".aaaaab", ".aaaaa.", ".b.b.b."] },
  qwen: { colors: { a: "#9d7bff", b: "#dccfff" }, rows: [".aaaa..", "aa..aa.", "a....a.", "a..b.a.", "aa..bb.", ".aaaabb", "......b"] },
  local: { colors: { a: "#ff7a6b", b: "#f6e6c8", c: "#6ff0dc" }, rows: ["...a...", "..aaa..", ".aaaaa.", "aaaaaaa", ".bbbbb.", ".bccbb.", ".bccbb."] },
  other: { colors: { a: "#8f98a8", b: "#ffcf4d" }, rows: [".a.a.a.", "aaaaaaa", ".abbba.", "aabbbaa", ".abbba.", "aaaaaaa", ".a.a.a."] },
};

// Every empty pixel that touches a drawn one becomes outline: the mark reads on snow and at night alike.
function outlined(rows) {
  const at = (x, y) => rows[y]?.[x] ?? ".";
  const out = [];
  for (let y = -1; y <= 7; y += 1) {
    let row = "";
    for (let x = -1; x <= 7; x += 1) {
      const own = at(x, y);
      if (own !== ".") row += own;
      else row += [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => at(x + dx, y + dy) !== ".") ? "k" : ".";
    }
    out.push(row);
  }
  return out;
}

const rays = (count, long, short) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    const reach = i % 2 ? short : long;
    const at = (r) => `${(12 + Math.cos(angle) * r).toFixed(1)} ${(12 + Math.sin(angle) * r).toFixed(1)}`;
    return `M${at(2)}L${at(reach)}`;
  }).join("");

// 24×24 drawings for the page. Constant strings: nothing from outside is ever put into them.
const DRAWINGS = {
  claude: (c) => `<path d="${rays(12, 10, 8.4)}" fill="none" stroke="${c}" stroke-width="2.3" stroke-linecap="round"/>`,
  openai: (c) => `<g fill="none" stroke="${c}" stroke-width="1.7">${[0, 60, 120, 180, 240, 300].map((a) => `<path d="M8.3 12.2V6.4a3.7 3.7 0 0 1 7.4 0v3.4" transform="rotate(${a} 12 12)"/>`).join("")}</g>`,
  gemini: (c) => `<path fill="${c}" d="M12 1.5c.9 6.6 3.9 9.6 10.5 10.5-6.6.9-9.6 3.9-10.5 10.5-.9-6.6-3.9-9.6-10.5-10.5 6.6-.9 9.6-3.9 10.5-10.5Z"/>`,
  cursor: () => '<path fill="#fff" d="M12 2 21 7l-9 5-9-5Z"/><path fill="#aab1ba" d="M3 7l9 5v10l-9-5Z"/><path fill="#6b7079" d="M21 7l-9 5v10l9-5Z"/>',
  grok: (c) => `<g fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="square"><path d="M16.7 6.1A7.5 7.5 0 0 0 6 16.5"/><path d="M8 18.3A7.5 7.5 0 0 0 18.3 8.1"/><path d="M4.5 20.5 20 4"/></g>`,
  mistral: () => '<path fill="#ffd23f" d="M3 3h4v4H3zM17 3h4v4h-4z"/><path fill="#ffb133" d="M3 7h8v4H3zM13 7h8v4h-8z"/><path fill="#ff8a2b" d="M3 11h18v3.5H3z"/><path fill="#f0452b" d="M3 14.5h4V21H3zM10 14.5h4V18h-4zM17 14.5h4V21h-4z"/>',
  deepseek: (c) => `<path fill="${c}" d="M2 5.5c1.8 0 3 .7 3.7 2.1C6.3 6 7.5 5 9.2 4.7c.1 2-.7 3.5-2.2 4.4 1-1 3-1.6 5.5-1.6 5.6 0 9.5 3 9.5 6.7 0 3.5-3.5 6.3-8.5 6.3-5.7 0-9.3-3.3-9.3-8.3 0-1 .1-1.9.4-2.7C3 8.8 2 7.4 2 5.5Z"/><circle cx="17.2" cy="12.8" r="1.3" fill="#fff"/>`,
  llama: (c) => `<path fill="${c}" d="M5 2.5 6.6 5h1.8L10 2.5l.6 4.5v5h7.2c2 0 3.2 1.4 3.2 3.3V21.5h-2.7v-4h-1.8v4h-2.7v-4h-1.6v4H9.5v-4.3C6.3 16.6 5 14.6 5 11.7V9.5L3.5 8.7V7.2L5 6.5Z"/><circle cx="7.3" cy="7.6" r="1" fill="#2b2b36"/>`,
  qwen: (c) => `<circle cx="11" cy="11" r="7.6" fill="none" stroke="${c}" stroke-width="3"/><path d="m13 13 7.5 7.5" stroke="#dccfff" stroke-width="3" stroke-linecap="round"/>`,
  local: () => '<path fill="#ff7a6b" d="M12 2 23 12h-3.5L12 5.5 4.5 12H1Z"/><path fill="#f6e6c8" d="M12 7.3 19 13.3V22H5v-8.7Z"/><path fill="#1f8f80" d="M9.5 14h5v5h-5z"/>',
  other: (c) => `<path d="M8 2v3M12 2v3M16 2v3M8 19v3M12 19v3M16 19v3M2 8h3M2 12h3M2 16h3M19 8h3M19 12h3M19 16h3" stroke="${c}" stroke-width="1.8"/><rect x="5" y="5" width="14" height="14" fill="${c}"/><rect x="8.5" y="8.5" width="7" height="7" fill="#ffcf4d"/>`,
};

export const MAKERS = Object.fromEntries(
  [
    ["claude", "Claude", "Anthropic", "#e8835c"],
    ["openai", "OpenAI", "OpenAI", "#4fe3b4"],
    ["gemini", "Gemini", "Google", "#7fb4ff"],
    ["cursor", "Cursor", "Cursor", "#c9ced8"],
    ["grok", "Grok", "xAI", "#e6e9f2"],
    ["mistral", "Mistral", "Mistral", "#ff9a2e"],
    ["deepseek", "DeepSeek", "DeepSeek", "#6f8cff"],
    ["llama", "Llama", "Meta", "#ecd2a0"],
    ["qwen", "Qwen", "Alibaba", "#a98bff"],
    ["local", "Local", null, "#ff8d80"],
    ["other", "Other", null, "#a3adbd"],
  ].map(([id, name, company, color]) => [
    id,
    {
      id,
      name,
      company, // who gets what you send ("Claude Code, so Anthropic"); null: nobody, or unknown
      color,
      glyph: outlined(MARKS[id].rows),
      glyphColors: { k: OUTLINE, ...MARKS[id].colors },
      svg: `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">${DRAWINGS[id](color)}</svg>`,
    },
  ]),
);

// ---------------------------------------------------------------- names

// The tools an agent can run in: what to call them, and whose model answers when none is named.
const TOOLS = [
  [/^(claude([-_ ]?code)?|anthropic)$/i, "Claude Code", "claude"],
  [/^(codex([-_ ]?cli)?|openai|chatgpt)$/i, "Codex", "openai"],
  [/^(gemini([-_ ]?cli)?|google|antigravity)$/i, "Gemini CLI", "gemini"],
  [/^cursor([-_ ]?(agent|cli))?$/i, "Cursor", "cursor"],
  [/^(grok([-_ ]?(cli|build))?|xai)$/i, "Grok", "grok"],
  [/^(mistral|vibe|le[-_ ]?chat)$/i, "Mistral", "mistral"],
  [/^deepseek$/i, "DeepSeek", "deepseek"],
  [/^qwen([-_ ]?code)?$/i, "Qwen Code", "qwen"],
  [/^ollama$/i, "Ollama", "local"],
  [/^(lm[-_ ]?studio)$/i, "LM Studio", "local"],
  [/^(local|llama[-_.]?cpp|vllm)$/i, "Local model", "local"],
  [/^opencode$/i, "OpenCode", "other"],
  [/^(github[-_ ]?)?copilot([-_ ]?cli)?$/i, "Copilot", "other"],
];

export function toolOf(provider) {
  const id = String(provider ?? "").trim();
  const known = TOOLS.find(([pattern]) => pattern.test(id));
  if (known) return { id, label: known[1], maker: known[2] };
  return { id, label: id ? words(id) : "", maker: "other" };
}

const FAMILY = [
  ["claude", /claude|(^|[^a-z])(opus|sonnet|haiku|fable)(plan)?([^a-z]|$)/i],
  ["openai", /(^|[^a-z])(gpt|chatgpt|codex|davinci|o[1-9])([^a-z]|$)|^o\d/i],
  ["gemini", /gemini|gemma/i],
  ["cursor", /(^|[^a-z])(composer|cursor)([^a-z]|$)/i],
  ["grok", /grok/i],
  ["mistral", /mistral|mixtral|codestral|devstral|magistral|ministral|pixtral/i],
  ["deepseek", /deepseek/i],
  ["qwen", /qwen|qwq/i],
  ["llama", /llama/i],
];

const UPPER = new Set(["gpt", "oss", "glm", "ai", "vl", "moe", "r1", "v2", "v3", "v4", "k2", "it", "xl"]);
const TYPOS = { deepseek: "DeepSeek", qwen: "Qwen", llama: "Llama", codellama: "Code Llama", openai: "OpenAI", chatgpt: "ChatGPT", minimax: "MiniMax", starcoder: "StarCoder" };

function word(raw) {
  const w = raw.toLowerCase();
  if (TYPOS[w]) return TYPOS[w];
  if (UPPER.has(w)) return w.toUpperCase();
  if (/^\d+(\.\d+)?[bmk]$/.test(w)) return w.toUpperCase(); // 70b, 1.5b: sizes
  if (/^v\d/.test(w)) return w.toUpperCase();
  const glued = /^([a-z]{3,})(\d[\d.]*)$/.exec(w); // qwen3, llama3.3
  if (glued) return `${word(glued[1])} ${glued[2]}`;
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}
const words = (value) => value.split(/[-_\s:/]+/).filter(Boolean).map(word).join(" ");

// Dates, "latest" and channel names say nothing to a person who wants to know who's answering.
function trimmed(id) {
  return id
    .replace(/\[[^\]]*\]$/, "")
    .replace(/^.*\//, "") // openrouter's "anthropic/…", a model's path
    .replace(/^([a-z]{2,4}\.)?(anthropic|meta|mistral|amazon|deepseek|qwen|openai)\./i, "") // Bedrock
    .replace(/-v\d+:\d+$/i, "")
    .replace(/@.*$/, "")
    .replace(/[-_]?(20\d{6}|20\d{2}-\d{2}-\d{2})$/, "")
    .replace(/:(latest|cloud)$/i, "")
    .replace(/[-_](latest|preview|exp|experimental)([-_]\d{2}[-_]\d{2,4})?$/i, "")
    .replace(/[-_]?(20\d{6}|20\d{2}-\d{2}-\d{2})$/, "");
}

function claudeName(id) {
  const m = /(opus|sonnet|haiku|fable|instant)/i.exec(id);
  if (!m) return words(id.replace(/^claude-?/i, "")) ? `Claude ${words(id.replace(/^claude-?/i, ""))}` : "Claude";
  const family = word(m[1]);
  const version = /^[-_](\d{1,2})(?:[-_.](\d{1,2}))?(?![\d])/.exec(id.slice(m.index + m[1].length)) ?? /(\d{1,2})(?:[-_.](\d{1,2}))?[-_]$/.exec(id.slice(0, m.index));
  const plan = /plan$/i.test(id) ? " Plan" : "";
  return `${family}${version ? ` ${version[1]}${version[2] ? `.${version[2]}` : ""}` : ""}${plan}`;
}

function openaiName(id) {
  const o = /^o(\d)(?:-(.+))?$/i.exec(id);
  if (o) return `o${o[1]}${o[2] ? `-${o[2].toLowerCase()}` : ""}`;
  const g = /^gpt-?(oss|\d+(?:\.\d+)?o?)(?:-(.+))?$/i.exec(id);
  if (g) return `GPT-${g[1].toLowerCase() === "oss" ? "OSS" : g[1].toLowerCase()}${g[2] ? ` ${words(g[2])}` : ""}`;
  return words(id);
}

function modelName(maker, id) {
  if (maker === "claude") return claudeName(id);
  if (maker === "openai") return openaiName(id);
  return words(id);
}

// At most 12 characters for the 3×5 font: the mark already says who made it, so the maker's name goes first.
function shorten(label, maker) {
  const tries = [label, label.replace(/^GPT-/, "GPT"), label.replace(new RegExp(`^(${MAKERS[maker].name}|GPT-?) ?`, "i"), "")];
  const cut = (value) => {
    let out = value;
    while (out.length > 12 && out.includes(" ")) out = out.slice(0, out.lastIndexOf(" "));
    return out;
  };
  const whole = tries.slice(0, 2).find((name) => name.length <= 12);
  if (whole) return whole.toUpperCase();
  const last = /\d/.test(cut(label)) ? cut(label) : cut(tries[2] || label); // "LLAMA 3.3" says more than "3.3 70B"
  return (last.length > 12 ? `${last.slice(0, 11)}…` : last).toUpperCase();
}

/**
 * Which model an agent runs on, ready to show.
 * → { id, maker, label ("Opus 5.6"), short ("OPUS 5.6", ≤ 12), color, glyph (9 rows of 9), svg,
 *     colors (of the glyph), tool ("Claude Code"), company ("Anthropic" | null), isDefault, detail ("1M context" | "") }
 */
export function modelOf({ provider = null, model = null } = {}) {
  const tool = toolOf(provider);
  const raw = String(model ?? "").trim();
  const unnamed = !raw || /^(default|inherit|auto)$/i.test(raw);
  const id = trimmed(raw) || raw;
  // The name decides (Ollama can run Qwen); a name that says nothing leaves it to the tool.
  const makerId = unnamed ? tool.maker : FAMILY.find(([, pattern]) => pattern.test(id))?.[0] ?? (tool.maker === "local" || tool.maker === "cursor" ? tool.maker : "other");
  const maker = MAKERS[makerId];
  const name = unnamed ? tool.label || "Unknown model" : modelName(makerId, id).slice(0, 40);
  const onlyDefault = unnamed && Boolean(tool.label);
  return {
    id: raw || null,
    provider: tool.id || null,
    maker: makerId,
    label: onlyDefault ? `${name} · default` : name,
    short: shorten(name, makerId),
    color: maker.color,
    glyph: maker.glyph,
    colors: maker.glyphColors,
    svg: maker.svg,
    tool: tool.label,
    company: tool.maker === "local" ? null : MAKERS[tool.maker]?.company ?? maker.company,
    isDefault: unnamed,
    detail: /\[1m\]$/i.test(raw) ? "1M context" : "",
  };
}

// ---------------------------------------------------------------- the canvas

const asModel = (value) => (value?.glyph ? value : modelOf(value ?? {}));

export function paintBadge(s, model, x, y) {
  const m = asModel(model);
  sprite(s, m.glyph, m.colors, x, y);
}

/** The mark and the short name on one small tag, centred on cx (it goes under a robot's name tag). → { x, y, w, h } */
export function paintModelTag(s, cx, y, model) {
  const m = asModel(model);
  const w = 9 + 2 + textWidth(m.short, "3x5") + 3;
  const x = Math.round(cx - w / 2);
  box(s, x, y + 1, w, 8, OUTLINE, null);
  hline(s, x + 10, y + 8, w - 11, m.color);
  sprite(s, m.glyph, m.colors, x, y);
  text(s, m.short, x + 11, y + 2, "#f6e6c8", { font: "3x5" });
  return { x, y, w, h: 9 };
}

// ---------------------------------------------------------------- the page

/** The mark and the name as an element: <span class="model-badge">. label: false leaves only the mark (named for screen readers). */
export function badgeElement(model, { label = true, detail = false } = {}) {
  const m = asModel(model);
  const element = document.createElement("span");
  element.className = "model-badge";
  element.dataset.maker = m.maker;
  element.style.setProperty("--maker", m.color);
  const mark = document.createElement("span");
  mark.className = "model-badge-mark";
  mark.innerHTML = m.svg; // one of the constant drawings above
  element.append(mark);
  if (label) {
    const name = document.createElement("span");
    name.className = "model-badge-name";
    name.textContent = m.label;
    element.append(name);
    if (detail && m.detail) {
      const extra = document.createElement("span");
      extra.className = "model-badge-detail";
      extra.textContent = m.detail;
      element.append(extra);
    }
  } else {
    element.setAttribute("role", "img");
    element.setAttribute("aria-label", m.label);
    element.title = m.label;
  }
  return element;
}

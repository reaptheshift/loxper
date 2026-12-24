// Loxper world: talking to the crew. createChat() is the window you write in, createApi() the client for the server's
// /api/ requests, and the window pieces at the bottom are shared with world-card.js.
// Everything an agent, a file name or the owner writes becomes text nodes: never innerHTML. The first half is pure
// (no DOM) and tested in Node; nothing touches the page until createChat() is called.

import { CREW } from "./world-voice.js";
import { canvasSurface, hashString, mix, paintRobot, parseColor, text, textWidth } from "./world-art.js";
import { badgeElement, modelOf, paintModelTag, toolOf } from "./model-badges.js";
import { keys as storedKeys, remember as rememberKey } from "./key.js";

export const CREW_ORDER = ["mira", "bram", "toma", "nixie", "mendel"];
export const MAX_UPLOAD = 20 * 1024 * 1024;
export const MAX_FILES = 8;
export const MAX_TEXT = 20000;

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ================================================================ pure: what they say

const JOB = {
  mira: "Plans with you and decides who goes next",
  bram: "Builds one task exactly as it's written",
  toma: "Believes only what he has seen",
  nixie: "Tries to break it before people do",
  mendel: "Mends what came back, nothing more",
};
export const jobLine = (who) => JOB[who] ?? "";

// While nothing has come back yet. In character, and it claims nothing.
const WAITING = {
  mira: ["One moment.", "Let me look at the whole floor."],
  bram: ["On it.", "Reading first."],
  toma: ["Looking.", "Let me see it."],
  nixie: ["Ooh. Hang on.", "Poking at it."],
  mendel: ["Let's have a look.", "Patience. Looking."],
};
export const waitingLine = (who, seed = 0) => {
  const lines = WAITING[who] ?? ["Thinking."];
  return lines[Math.abs(seed) % lines.length];
};

// about: { taskId?, milestoneId?, thing?, title? }, what the owner stands at.
export function subjectOf(about) {
  if (about?.taskId) return { kind: "task", id: about.taskId, label: `${about.taskId}${about.title ? ` ${about.title}` : ""}` };
  if (about?.milestoneId) return { kind: "milestone", id: about.milestoneId, label: `${about.milestoneId}${about.title ? ` ${about.title}` : ""}` };
  if (about?.thing) return { kind: "thing", id: about.thing, label: about.title || THING_NAME[about.thing] || String(about.thing) };
  return null;
}

const THING_NAME = {
  gate: "the Gate", stand: "Sveta's stand", plantable: "the plan table", board: "the board", checkpoint: "the checkpoint", depot: "the depot", dock: "the dock",
  charter: "the Charter", works: "the Works", vault: "the Vault", cornerstone: "the Cornerstone", yardsign: "this district", lanesign: "this street", pad: "the big build", site: "the big build", plans: "the blueprint",
};

const GREETING = {
  mira: {
    any: "{owner}I see the whole floor from here. Ask me what needs you, what comes next, or why the plan is in this order.",
    task: "{owner}You're standing at {id}. Ask me why it comes now, or what waits for it.",
    milestone: "{owner}This is {id}. Ask me what's left in it, or what it needs from you.",
    thing: "{owner}You're at {thing}. Ask me what it means for the plan.",
  },
  bram: {
    any: "Rade. Ask. I read the task first, then I answer. I build what it says, not what was meant.",
    task: "{id}. Ask. I'll tell you what it says and what's left to build.",
    milestone: "{id}. Pick a task and ask. I build them one at a time.",
    thing: "Rade. Ask about {thing}. If I haven't read it, I'll read it.",
  },
  toma: {
    any: "Toma. Ask me what's proven. I'll show you where to look, or I'll say: not seen.",
    task: "{id}. Not proven until seen. Ask, and I'll open the evidence.",
    milestone: "{id}. Ask me what's been seen here and what hasn't.",
    thing: "Toma. Ask about {thing}. I'll tell you what I can open, not what I believe.",
  },
  nixie: {
    any: "Vida! What if it's empty? What if it's twice? Show me a screen and I'll look for the crack.",
    task: "{id}! What would a person in a hurry do to it? Ask, or drop a screenshot on me.",
    milestone: "{id}! Tell me who uses it, and I'll tell you how they'd break it.",
    thing: "Vida! So this is {thing}. Ask me what nobody wrote down about it.",
  },
  mendel: {
    any: "Spasa, at the bench. Tell me what came back broken and we'll have a look at it together.",
    task: "{id}, is it? Let's have a look. Ask me what came back and how big the mend is.",
    milestone: "{id}. Ask me what came back here. I mend what's on the list, not a screw more.",
    thing: "Spasa, at your service. Ask about {thing}, and take your time.",
  },
};

export function greeting(who, about = null, { owner = "" } = {}) {
  const lines = GREETING[who];
  if (!lines) return "";
  const subject = subjectOf(about);
  return lines[subject?.kind ?? "any"]
    .replace("{owner}", owner ? `${owner}. ` : "")
    .replaceAll("{id}", subject?.id ?? "")
    .replaceAll("{thing}", subject?.label ?? "");
}

const ASKS = {
  mira: {
    any: ["What needs me right now?", "What comes next, and why that?", "How far are we, in tasks?"],
    task: ["Why does {id} come now?", "What waits for {id}?", "Does {id} need anything from me?"],
    milestone: ["What's left in {id}?", "What can run side by side in {id}?", "What does {id} need from me?"],
  },
  bram: {
    any: ["Which task is next to build?", "What was built last?", "Is anything stuck?"],
    task: ["What does {id} do?", "What's left before {id} is finished?", "Which files does {id} touch?"],
    milestone: ["Which task in {id} is next?", "What's the hardest task in {id}?", "Is anything stuck in {id}?"],
  },
  toma: {
    any: ["What's proven so far?", "What hasn't been seen yet?", "Do all the checks pass?"],
    task: ["What's proven for {id}?", "Which criteria of {id} are not seen yet?", "How would you check {id}?"],
    milestone: ["What's been seen in {id}?", "What still needs a person in {id}?", "What would fail {id}?"],
  },
  nixie: {
    any: ["What would break first?", "What did nobody write down?", "What should I try on my phone?"],
    task: ["How would you break {id}?", "What would a person in a hurry do to {id}?", "What does {id} forget to say?"],
    milestone: ["What did you find in {id}?", "How would you walk through {id}?", "What would break first in {id}?"],
  },
  mendel: {
    any: ["What came back broken?", "What was the last mend?", "Is anything on its third round?"],
    task: ["What came back on {id}?", "How big is the mend on {id}?", "Was the finding on {id} right?"],
    milestone: ["What came back in {id}?", "What's still on the bench in {id}?", "Which task in {id} came back most?"],
  },
};
// What a place holds, asked the way that place is asked about; the third question is the robot's own.
const THING_ASKS = {
  charter: ["What are we building, in two sentences?", "Who is it for?"],
  works: ["Why this stack?", "How do the checks run?"],
  vault: ["What do we store, table by table?", "Who is allowed to read what?"],
  cornerstone: ["Which decisions are fixed?", "What would be hard to change later?"],
  checkpoint: ["Which prerequisites are still missing?", "How do I get the first one?"],
  board: ["What needs me first?", "What happens if I wait?"],
  depot: ["What is each piece here for?", "Could we do with fewer?"],
  plantable: ["Walk me through the plan.", "Which milestone carries the most risk?"],
  dock: ["Who is working on what?", "What are you all waiting for?"],
  stand: ["What needs me right now?", "What comes next, and why that?"],
  gate: ["What is this project, in short?", "Where do I start?"],
  site: ["What are we building here, piece by piece?", "Which piece is next?"],
  pad: ["What are we building here, piece by piece?", "Which piece is next?"],
  plans: ["What does the blueprint show?", "Why this build for this project?"],
};

/** Three short things to ask this robot here. */
export function suggestions(who, about = null) {
  const asks = ASKS[who] ?? ASKS.mira;
  const subject = subjectOf(about);
  if (subject?.kind === "thing") {
    const own = asks.any.find((ask) => !(THING_ASKS[subject.id] ?? []).includes(ask)) ?? asks.any[0];
    return THING_ASKS[subject.id] ? [...THING_ASKS[subject.id], own] : asks.any;
  }
  return (asks[subject?.kind ?? "any"] ?? asks.any).map((ask) => ask.replaceAll("{id}", subject?.id ?? ""));
}

/** The old way: a prompt that carries the same question to an agent outside the game. */
export function promptFor(who, message, { about = null, mode = "talk", files = [] } = {}) {
  const crew = CREW[who];
  const subject = subjectOf(about);
  const parts = [`Answer as ${crew.name}, the ${crew.role === "qa" ? "QA agent" : crew.role} (.claude/skills/crew/SKILL.md).`];
  if (subject) parts.push(`I'm asking about ${subject.label}.`);
  parts.push(mode === "work" ? "You may edit the project, under its own rules." : "Look, but change nothing.");
  if (files.length) parts.push(`Files I'll attach: ${files.join(", ")}.`);
  return `${parts.join(" ")}\n\n${String(message ?? "").trim() || suggestions(who, about)[0]}`;
}

/** How an answer starts, plain, short enough for a bubble over a robot's head: whole sentences while they fit. */
export function bubbleLine(answer, max = 88) {
  const block = parseMarkdown(answer).find((b) => b.type === "p" || b.type === "heading" || b.type === "list");
  const inlines = block?.type === "list" ? block.items[0].inlines : block?.inlines;
  const plain = plainText(inlines ?? []).replace(/\s+/g, " ").trim();
  // "Built." alone says little, so sentences are added while they fit
  let line = "";
  for (const [sentence] of plain.matchAll(/.+?(?:[.!?…](?=\s|$)|$)\s*/g)) {
    if (line && (line + sentence).trimEnd().length > max) break;
    line += sentence;
  }
  line = line.trimEnd();
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

// ================================================================ pure: errors

export class ApiError extends Error {
  constructor(kind, { status = 0, code = "", message = "", hint = "", data = null } = {}) {
    super(message || kind);
    this.name = "ApiError";
    this.kind = kind; // network | locked | stale | busy | old | big | refused | server | cut | agent
    this.status = status;
    this.code = code; // the server's own word for what a tool said: "signed-out", "limit", "model"…
    this.detail = message;
    this.hint = hint;
    this.data = data; // the whole answer
  }
}

export const kindOfStatus = (status) => ({ 401: "locked", 403: "stale", 404: "old", 405: "old", 409: "busy", 413: "big", 429: "busy", 501: "old" })[status] ?? (status >= 500 ? "server" : "refused");

/** An error as something a person can act on. → { title, body, action: "reload" | "retry" | "model" | null } */
export function describeError(error, { who = "mira", provider = null } = {}) {
  const name = CREW[who]?.name ?? "The crew";
  const tool = toolOf(provider).label || "the tool";
  const detail = error?.detail || (error instanceof ApiError ? "" : error?.message) || "";
  const hint = error?.hint || "";
  const said = [detail, hint].filter(Boolean).join(" ");
  switch (error?.kind) {
    case "network":
      return { title: "The server doesn't answer", body: "The game isn't running any more, or it restarted. Start it again (npx create-loxper game), then send this once more. Your text is still here.", action: "retry" };
    case "locked":
      return { title: "This window doesn't have your key yet", body: "Open the game with the link from the terminal: it ends in #k=… and only you can see it. This browser remembers it from then on.", action: null };
    case "stale":
      return { title: "This page is older than the server", body: "The server restarted since you opened it. Reload the page; what you've written to the crew is kept.", action: "reload" };
    case "busy":
      return { title: `${name} is still busy`, body: said || "One message at a time: wait for the answer, or stop it first.", action: "retry" };
    case "old":
      return { title: "This server can't pass messages", body: "It's an older version of the game. Update Loxper in this project and start it again.", action: null };
    case "big":
      return { title: "Too big to send", body: said || "20 MB for one file at most.", action: null };
    case "cut":
      return { title: "The answer broke off", body: "The connection ended before the answer did. What came through is above.", action: "retry" };
    case "agent":
      // the server already says it in plain words: what happened, then what to do
      return {
        title: detail.replace(/\.$/, "") || `${tool} stopped without an answer`,
        body: hint || (error.code === "not-installed" ? `Install ${tool}, or pick another tool for ${name}.` : "Try again. If it keeps happening, pick another model."),
        action: ["not-installed", "model", "limit"].includes(error.code) ? "model" : error.code === "no-git" ? null : "retry",
      };
    default:
      return { title: "That didn't go through", body: said || "The server refused it.", action: "retry" };
  }
}

// ================================================================ pure: the stream

/** Text in pieces → one call per finished line of JSON. A broken line is skipped: the ones after it still count. */
export function createLineReader(onValue) {
  let buffer = "";
  const take = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let value;
    try {
      value = JSON.parse(trimmed);
    } catch {
      return;
    }
    if (value && typeof value === "object") onValue(value);
  };
  return {
    push(chunk) {
      buffer += chunk;
      let at;
      while ((at = buffer.indexOf("\n")) >= 0) {
        take(buffer.slice(0, at));
        buffer = buffer.slice(at + 1);
      }
    },
    end() {
      take(buffer);
      buffer = "";
    },
  };
}

const readFiles = (list) => (Array.isArray(list) ? list : []).filter((a) => a && typeof a === "object").map((a) => ({ id: a.id, name: String(a.name ?? "file"), type: String(a.type ?? ""), size: Number(a.size) || 0 }));

/** What the server keeps of a conversation → { messages: [{ role: "owner" | "robot", text, … }], running: null | { text, tools, model } } */
export function readHistory(value) {
  const list = Array.isArray(value) ? value : value?.messages;
  const messages = (Array.isArray(list) ? list : [])
    .filter((m) => m && typeof m === "object")
    .map((m) => ({
      role: /^(owner|user)$/i.test(m.from ?? m.role ?? "") ? "owner" : "robot",
      text: String(m.text ?? ""),
      attachments: readFiles(m.attachments),
      tools: (Array.isArray(m.tools) ? m.tools : []).map(String),
      model: m.provider || m.model ? { provider: m.provider ?? null, model: m.model ?? null } : null,
      mode: m.mode === "work" ? "work" : "talk",
      stopped: Boolean(m.stopped),
      error: m.error ? new ApiError("agent", { code: String(m.error.code ?? ""), message: String(m.error.message ?? m.error), hint: String(m.error.hint ?? "") }) : null,
    }))
    .filter((m) => m.text || m.attachments.length || m.error || m.stopped);
  const now = value?.running ? value.current ?? {} : null;
  return { messages, running: now && { text: String(now.text ?? ""), tools: (now.tools ?? []).map(String), model: now.provider ? { provider: now.provider, model: now.model ?? null } : null } };
}

// ================================================================ pure: files

export function fileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

export function fileKind(name = "", type = "") {
  const ext = /\.([a-z0-9]{1,5})$/i.exec(name)?.[1]?.toUpperCase();
  if (ext) return ext;
  return type.split("/").pop()?.split(/[+.;]/).pop()?.slice(0, 5).toUpperCase() || "FILE";
}
// SVG isn't one: opened in a tab of its own, a picture that can hold scripts would run them as this page.
export const isImage = (file) => /^image\/(png|jpe?g|gif|webp|avif|bmp)$/i.test(file?.type ?? "");

/** Which of these files can go, and why the others can't. */
export function sortFiles(files, already = 0) {
  const ok = [];
  const refused = [];
  for (const file of files) {
    if (already + ok.length >= MAX_FILES) refused.push(`${file.name}: ${MAX_FILES} files at once is the most.`);
    else if (file.size > MAX_UPLOAD) refused.push(`${file.name} is ${fileSize(file.size)}; 20 MB is the most.`);
    else if (file.size === 0) refused.push(`${file.name} is empty (a folder can't be sent, only files).`);
    else ok.push(file);
  }
  return { ok, refused };
}

// ================================================================ pure: Markdown → tokens

const SAFE_URL = /^https?:\/\/[^\s<>"']+$/i;
export const safeUrl = (url) => {
  if (!SAFE_URL.test(url)) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
};

const isWord = (ch) => ch != null && /[\p{L}\p{N}]/u.test(ch);

/**
 * One line's worth of text → [{ type: "text" | "code" | "strong" | "em" | "link" | "br", … }].
 * open: the text is still being written, so a mark that isn't closed yet already counts (no "**" flickering by).
 */
export function parseInline(source, { open = false, depth = 0 } = {}) {
  const out = [];
  let plain = "";
  const flush = () => {
    if (plain) out.push({ type: "text", text: plain });
    plain = "";
  };
  const inner = (value, isOpen) => (depth < 4 ? parseInline(value, { open: isOpen, depth: depth + 1 }) : [{ type: "text", text: value }]);
  const never = new Set(); // marks that don't close any more from here on: looked for once, not at every one of them
  const closing = (mark, from) => {
    const at = never.has(mark) ? -1 : source.indexOf(mark, from);
    if (at < 0) never.add(mark);
    return at;
  };
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "\\" && /[\\`*_{}[\]()#+\-.!<>|~]/.test(source[i + 1] ?? "")) {
      plain += source[i + 1];
      i += 2;
      continue;
    }
    if (ch === "\n") {
      flush();
      out.push({ type: "br" });
      i += 1;
      continue;
    }
    if (ch === "`") {
      let ticks = 1;
      while (source[i + ticks] === "`") ticks += 1;
      const fence = "`".repeat(ticks);
      const end = closing(fence, i + ticks);
      if (end > 0 || (open && i + ticks < source.length)) {
        flush();
        out.push({ type: "code", text: source.slice(i + ticks, end > 0 ? end : undefined).replace(/^ (.+) $/, "$1") });
        i = end > 0 ? end + ticks : source.length;
        continue;
      }
      if (open) break;
    }
    if ((ch === "*" || ch === "_") && source[i + 1] === ch) {
      const end = closing(ch + ch, i + 2);
      const starts = source[i + 2] && !/\s/.test(source[i + 2]) && (ch === "*" || !isWord(source[i - 1]));
      if (starts && (end > i + 2 || (end < 0 && open))) {
        flush();
        out.push({ type: "strong", children: inner(source.slice(i + 2, end > 0 ? end : undefined), end < 0) });
        i = end > 0 ? end + 2 : source.length;
        continue;
      }
      if (open && i + 2 >= source.length) break;
      plain += ch + ch;
      i += 2;
      continue;
    }
    if ((ch === "*" || ch === "_") && source[i + 1] && !/\s/.test(source[i + 1]) && !isWord(source[i - 1])) {
      let end = i + 1;
      do end = closing(ch, end + 1);
      while (end > 0 && (/\s/.test(source[end - 1]) || source[end + 1] === ch || (ch === "_" && isWord(source[end + 1]))));
      if (end > 0) {
        flush();
        out.push({ type: "em", children: inner(source.slice(i + 1, end), false) });
        i = end + 1;
        continue;
      }
    }
    if (ch === "[") {
      const link = /^\[([^\]\n]{1,400})\]\(\s*<?([^\s)>]{1,2000})>?(?:\s+"[^"]*")?\s*\)/.exec(source.slice(i, i + 2500));
      if (link) {
        flush();
        const href = safeUrl(link[2]);
        if (href) out.push({ type: "link", href, children: inner(link[1], false) });
        else if (/^[\w./#@~+-]+$/.test(link[2])) out.push({ type: "code", text: link[2] }); // a file in the project: its path says more than a dead link
        else out.push({ type: "text", text: link[1] });
        i += link[0].length;
        continue;
      }
    }
    if ((ch === "h" || ch === "<") && !isWord(source[i - 1])) {
      const url = /^<?(https?:\/\/[^\s<>"'`]+)>?/i.exec(source.slice(i, i + 2100));
      if (url) {
        // the full stop after an address belongs to the sentence
        let address = url[1];
        while (/[.,;:!?*_]$/.test(address) || (address.endsWith(")") && !address.includes("("))) address = address.slice(0, -1);
        const href = safeUrl(address);
        if (href) {
          flush();
          out.push({ type: "link", href, children: [{ type: "text", text: address }] });
          i += source[i] === "<" ? url[0].length : address.length;
          continue;
        }
      }
    }
    plain += ch;
    i += 1;
  }
  flush();
  return out;
}

export function plainText(inlines) {
  return inlines.map((t) => (t.type === "br" ? "\n" : t.children ? plainText(t.children) : t.text)).join("");
}

const FENCE = /^\s{0,8}(`{3,}|~{3,})\s*([\w+#.-]*)[^`]*$/;
const ITEM = /^(\s*)([-*+•]|\d{1,4}[.)])\s+(.*)$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const splitRow = (line) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));

/**
 * Markdown → blocks: { type: "p" | "heading" | "code" | "list" | "quote" | "table" | "rule", … }.
 * Only what agents write in a conversation; everything else stays the text it is.
 */
export function parseMarkdown(source, { open = false } = {}) {
  const lines = String(source ?? "").replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  const startsBlock = (line) => !line.trim() || FENCE.test(line) || /^\s{0,3}#{1,6}\s/.test(line) || RULE.test(line) || ITEM.test(line) || /^\s{0,3}>/.test(line);
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence) {
      const indent = /^\s*/.exec(line)[0].length;
      const body = [];
      i += 1;
      while (i < lines.length && !(lines[i].trim().startsWith(fence[1]) && !lines[i].trim().slice(fence[1].length).trim())) body.push(lines[i++].replace(new RegExp(`^\\s{0,${indent}}`), ""));
      blocks.push({ type: "code", lang: fence[2] || "", text: body.join("\n"), closed: i < lines.length });
      i += 1;
      continue;
    }
    const heading = /^\s{0,3}(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      let title = heading[2].trimEnd();
      while (title.endsWith("#")) title = title.slice(0, -1);
      blocks.push({ type: "heading", level: heading[1].length, source: title.trimEnd() });
      i += 1;
      continue;
    }
    if (RULE.test(line)) {
      blocks.push({ type: "rule" });
      i += 1;
      continue;
    }
    if (/^\s{0,3}>/.test(line)) {
      const body = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) body.push(lines[i++].replace(/^\s{0,3}>\s?/, ""));
      blocks.push({ type: "quote", source: body.join("\n").trim() });
      continue;
    }
    if (ITEM.test(line)) {
      const first = ITEM.exec(line);
      const list = { type: "list", ordered: /\d/.test(first[2]), start: Number.parseInt(first[2], 10) || 1, items: [] };
      const indents = [];
      while (i < lines.length) {
        const item = ITEM.exec(lines[i]);
        if (item) {
          const indent = item[1].replace(/\t/g, "    ").length;
          if (!indent && list.items.length && /\d/.test(item[2]) !== list.ordered) break; // another kind of list starts here
          while (indents.length && indents[indents.length - 1] > indent) indents.pop();
          if (!indents.length || indents[indents.length - 1] < indent) indents.push(indent);
          const box = /^\[([ xX])\]\s+(.*)$/.exec(item[3]);
          list.items.push({ depth: Math.min(3, indents.length - 1), ordered: /\d/.test(item[2]), marker: item[2], checked: box ? box[1] !== " " : null, source: box ? box[2] : item[3] });
          i += 1;
        } else if (lines[i].trim() && /^\s{2,}/.test(lines[i]) && !FENCE.test(lines[i])) {
          list.items[list.items.length - 1].source += ` ${lines[i].trim()}`;
          i += 1;
        } else if (!lines[i].trim() && ITEM.test(lines[i + 1] ?? "")) i += 1;
        else break;
      }
      blocks.push(list);
      continue;
    }
    if (line.includes("|") && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1] ?? "")) {
      const head = splitRow(line);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(splitRow(lines[i++]).slice(0, head.length));
      blocks.push({ type: "table", head, rows });
      continue;
    }
    const body = [line.trim()];
    i += 1;
    while (i < lines.length && !startsBlock(lines[i])) body.push(lines[i++].trim());
    blocks.push({ type: "p", source: body.join("\n") });
  }
  blocks.forEach((block, index) => {
    const last = open && index === blocks.length - 1;
    const inline = (value, isLast = last) => parseInline(value, { open: isLast });
    if (block.type === "list") block.items.forEach((item, k) => (item.inlines = inline(item.source, last && k === block.items.length - 1)));
    else if (block.type === "table") {
      block.headInlines = block.head.map((cell) => inline(cell, false));
      block.rowInlines = block.rows.map((row) => row.map((cell) => inline(cell, false)));
    } else if (block.source != null) block.inlines = inline(block.source);
  });
  return blocks;
}

// ================================================================ the server's client

async function errorFrom(response) {
  let body = null;
  try {
    body = await response.json();
  } catch {
    // an older server answers in plain text
  }
  const error = body?.error;
  return new ApiError(kindOfStatus(response.status), { status: response.status, message: String(body?.message ?? error?.message ?? (typeof error === "string" ? error : "")), hint: String(body?.hint ?? error?.hint ?? ""), data: body });
}

/**
 * The client for /api/ (game-server.mjs). It gets the session's token by itself, with the key from the printed address
 * (key.js); when the server has restarted (403) it takes the new token once and tries again, so only a page that really
 * is too old needs a reload.
 */
export function createApi({ base = "", fetch: fetchFn = (...args) => globalThis.fetch(...args), keys = storedKeys, remember = rememberKey } = {}) {
  let token = null;
  let current = null;

  async function raw(path, init) {
    try {
      return await fetchFn(`${base}${path}`, { cache: "no-store", ...init });
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      throw new ApiError("network", { message: error?.message });
    }
  }
  async function session() {
    let response;
    // Several projects may have used this port, one after the other: the key of this one is among the last few.
    for (const key of [...keys(), null]) {
      response = await raw("/api/session", key ? { headers: { "x-loxper-key": key } } : undefined);
      if (response.status === 401) continue;
      if (response.ok && key) remember(key);
      break;
    }
    if (!response.ok) throw await errorFrom(response);
    const value = await response.json().catch(() => null);
    if (!value?.token) throw new ApiError("old", { status: response.status });
    token = value.token;
    current = value;
    return value;
  }
  async function request(method, path, { json, body, headers = {}, signal, keepalive } = {}) {
    if (!token) await session();
    const send = () => raw(path, { method, signal, ...(keepalive ? { keepalive } : {}), headers: { ...headers, "x-loxper-token": token, ...(json !== undefined ? { "content-type": "application/json" } : {}) }, body: json !== undefined ? JSON.stringify(json) : body });
    let response = await send();
    if (response.status === 403) {
      const before = token;
      await session();
      if (token !== before) response = await send();
    }
    if (!response.ok) throw await errorFrom(response);
    return response;
  }
  const json = async (method, path, options) => (await request(method, path, options)).json().catch(() => null);

  async function stream(path, payload, onEvent, signal) {
    const response = await request("POST", path, { json: payload, signal });
    let last = null;
    const reader = createLineReader((event) => {
      last = event;
      onEvent(event);
    });
    const decoder = new TextDecoder();
    const body = response.body.getReader();
    try {
      for (;;) {
        const { value, done } = await body.read();
        if (done) break;
        reader.push(decoder.decode(value, { stream: true }));
      }
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      throw new ApiError("cut");
    }
    reader.push(decoder.decode());
    reader.end();
    if (!last || !["done", "error", "character", "blueprint"].includes(last.type)) throw new ApiError("cut");
    return last;
  }

  // XMLHttpRequest, because fetch can't say how much of a file has gone up.
  async function upload(file, { name = file.name || "file", onProgress = () => {}, signal } = {}) {
    if (!token) await session();
    const once = () =>
      new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `${base}/api/uploads?name=${encodeURIComponent(name)}`);
        xhr.setRequestHeader("x-loxper-token", token);
        xhr.setRequestHeader("content-type", file.type || "application/octet-stream");
        xhr.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded / event.total);
        xhr.onerror = () => reject(new ApiError("network"));
        xhr.onabort = () => reject(new DOMException("stopped", "AbortError"));
        xhr.onload = () => {
          let value = null;
          try {
            value = JSON.parse(xhr.responseText);
          } catch {
            // answered below by its status
          }
          if (xhr.status >= 200 && xhr.status < 300 && value?.id) resolve(value);
          else reject(new ApiError(kindOfStatus(xhr.status), { status: xhr.status, message: String(value?.message ?? value?.error ?? ""), hint: String(value?.hint ?? "") }));
        };
        signal?.addEventListener("abort", () => xhr.abort(), { once: true });
        xhr.send(file);
      });
    try {
      return await once();
    } catch (error) {
      if (error.kind !== "stale") throw error;
      const before = token;
      await session();
      if (token === before) throw error;
      return once();
    }
  }

  return {
    session,
    current: () => current,
    request,
    upload,
    uploadBlob: async (id) => (await request("GET", `/api/uploads/${encodeURIComponent(id)}`)).blob(),
    chat: ({ who, text: message, attachments = [], mode = "talk", about = null }, onEvent, signal) => stream("/api/chat", { who, text: message, attachments, mode, about: aboutPayload(about) }, onEvent, signal),
    stopChat: (who) => json("POST", "/api/chat/stop", { json: { who } }),
    // → { messages, running }
    history: async (who) => readHistory(await json("GET", `/api/chat/${encodeURIComponent(who)}`)),
    clearChat: (who) => json("DELETE", `/api/chat/${encodeURIComponent(who)}`),
    saveCrew: (crew) => json("PUT", "/api/crew", { json: crew }),
    saveCharacter: (character) => json("PUT", "/api/character", { json: character }),
    // Where the project is built from now on: { place, build } → { place }
    savePlace: (place) => json("PUT", "/api/place", { json: place }),
    // leaving: the page is going away, and the browser finishes the request without it
    saveGame: (save, { leaving = false } = {}) => json("PUT", "/api/save", { json: save, keepalive: leaving }),
    // The collection, across projects: → { builds: [summary], folder } · one whole record · { kept, id, finished, fresh }
    builds: () => json("GET", "/api/builds"),
    build: (id) => json("GET", `/api/builds/${encodeURIComponent(id)}`),
    recordBuild: ({ blueprint, biome }) => json("PUT", "/api/builds", { json: { blueprint, biome } }),
    removeBuild: (id) => json("DELETE", `/api/builds/${encodeURIComponent(id)}`),
    // The townspeople's small model: → { model: { name, gb } | null, reason } and { line | null, why, reason }
    folk: () => json("GET", "/api/folk"),
    folkTalk: (question) => json("POST", "/api/folk/talk", { json: question }),
    drawCharacter: (uploadId, onEvent, signal) => stream("/api/character/draw", { upload: uploadId }, onEvent, signal),
    drawBlueprint: ({ wish, replace = false } = {}, onEvent = () => {}, signal) => stream("/api/blueprint/draw", { ...(wish ? { wish } : {}), ...(replace ? { replace } : {}) }, onEvent, signal),
  };
}

const aboutPayload = (about) => {
  const out = {};
  for (const key of ["taskId", "milestoneId", "thing"]) if (about?.[key]) out[key] = about[key];
  return out;
};

// ================================================================ window pieces (shared with world-card.js)

export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (key === "class") element.className = value;
    else if (key === "text") element.textContent = value;
    else if (key === "style") for (const [name, v] of Object.entries(value)) element.style.setProperty(name, v);
    else if (key.startsWith("on") && typeof value === "function") element.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key in element && typeof value !== "string" && key !== "list") element[key] = value;
    else element.setAttribute(key, value === true ? "" : value);
  }
  element.append(...children.flat().filter((child) => child != null && child !== false));
  return element;
}

/** replaceChildren that leaves out what isn't there. */
export const fill = (element, ...children) => element.replaceChildren(...children.flat().filter((child) => child != null && child !== false));

export const reducedMotion = () => Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

const SVG = "http://www.w3.org/2000/svg";

// Pixels as one SVG path in the text's own colour: sharp at any size, and it follows hover and focus colours.
function pixelSvg(w, tall, scale, draw) {
  const cells = new Set();
  const s = { w, h: tall, px: (x, y) => cells.add(y * 4096 + x), rect: (x, y, rw, rh) => { for (let yy = y; yy < y + rh; yy += 1) for (let xx = x; xx < x + rw; xx += 1) cells.add(yy * 4096 + xx); } };
  draw(s);
  const height = tall === 9 && ![...cells].some((cell) => cell >= 7 * 4096) ? 7 : tall; // nothing hangs below the line: centre on the letters
  let d = "";
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!cells.has(y * 4096 + x)) continue;
      let end = x;
      while (cells.has(y * 4096 + end + 1)) end += 1;
      d += `M${x} ${y}h${end - x + 1}v1h${x - end - 1}z`;
      x = end;
    }
  }
  const svg = document.createElementNS(SVG, "svg");
  for (const [name, value] of Object.entries({ viewBox: `0 0 ${w} ${height}`, width: w * scale, height: height * scale, "aria-hidden": "true", focusable: "false", "shape-rendering": "crispEdges" })) svg.setAttribute(name, value);
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", d);
  path.setAttribute("fill", "currentColor");
  svg.append(path);
  return svg;
}

/** Words in the game's own letters (screen readers get the text). small: the 3×5 capitals. */
export function pixelText(value, { scale = 2, small = false, hidden = false } = {}) {
  const font = small ? "3x5" : "5x7";
  const svg = pixelSvg(Math.max(1, textWidth(value, font)), small ? 5 : 9, scale, (s) => text(s, value, 0, 0, "#fff", { font }));
  const element = h("span", { class: "lx-pixel" }, svg);
  if (!hidden) element.append(h("span", { class: "lx-sr", text: value }));
  return element;
}

const ICONS = {
  close: ["x.....x", "xx...xx", ".xx.xx.", "..xxx..", ".xx.xx.", "xx...xx", "x.....x"],
  restart: ["..xxxx.x", ".x....xx", "x....xxx", "x.......", "x......x", "x......x", ".x....x.", "..xxxx.."],
  clip: ["...xxx..", "..x...x.", "..x.x.x.", "..x.x.x.", "..x.x.x.", "..x.x.x.", "..x.x.x.", "..x.x...", "..x...x.", "...xxx.."],
  send: ["x......", "xxx....", "xxxxx..", "xxxxxxx", "xxxxx..", "xxx....", "x......"],
  stop: ["xxxxxxx", "xxxxxxx", "xxxxxxx", "xxxxxxx", "xxxxxxx", "xxxxxxx", "xxxxxxx"],
  down: ["xxxxxxx", ".xxxxx.", "..xxx..", "...x..."],
  left: ["...x", "..xx", ".xxx", "xxxx", ".xxx", "..xx", "...x"],
  right: ["x...", "xx..", "xxx.", "xxxx", "xxx.", "xx..", "x..."],
  copy: ["xxxxxx..", "x....x..", "x.xxxxxx", "x.x....x", "x.x....x", "xxx....x", "..x....x", "..xxxxxx"],
  check: [".......x", "......xx", "x....xx.", "xx..xx..", ".xxxx...", "..xx...."],
  dice: ["xxxxxxxxx", "x.......x", "x.xx....x", "x.xx....x", "x...x...x", "x....xx.x", "x....xx.x", "x.......x", "xxxxxxxxx"],
  camera: ["..xxxx...", "xxxxxxxxx", "xxx...xxx", "xx..x..xx", "xx.x.x.xx", "xx..x..xx", "xxx...xxx", "xxxxxxxxx"],
  alert: ["xx", "xx", "xx", "xx", "..", "xx"],
};
export function pixelIcon(name, scale = 2) {
  const rows = ICONS[name];
  return pixelSvg(rows[0].length, rows.length, scale, (s) => rows.forEach((row, y) => [...row].forEach((ch, x) => ch === "x" && s.px(x, y))));
}

export const luma = (color) => {
  const [r, g, b] = parseColor(color);
  return r * 0.299 + g * 0.587 + b * 0.114;
};

// Every portrait canvas starts at this size, so another painter given as options.portrait can count on it.
export const FACE = { w: 20, h: 18, top: { mira: 1 } };

/** A robot's bust on its own canvas. mood: "rest" | "blink" | "talk" | "talk2" | "think". The default for options.portrait. */
export function paintFace(canvas, who, mood = "rest") {
  if (canvas.width !== FACE.w || canvas.height !== FACE.h) {
    canvas.width = FACE.w;
    canvas.height = FACE.h;
  }
  const ctx = canvas.getContext("2d");
  const s = canvasSurface(ctx);
  const color = CREW[who]?.color ?? "#d9a13a";
  s.rect(0, 0, FACE.w, FACE.h, mix(color, "#1f1a3a", 0.72));
  for (let y = 0; y < FACE.h; y += 2) for (let x = (y / 2) % 2; x < FACE.w; x += 2) if (y > 10) s.px(x, y, mix(color, "#1f1a3a", 0.6));
  paintRobot(s, who, { think: "mid" }[mood] ?? mood, who === "mendel" ? 1 : 2, 2 - (FACE.top[who] ?? 0) * 2);
}

/** Keeps the keyboard inside an open window and gives the focus back after it. → { release() } */
export function trapFocus(container, { onEscape }) {
  const before = document.activeElement;
  const inside = () => [...container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length);
  const onKey = (event) => {
    // The game's keys never fire while a window is open. keyup is let through, so a key held while opening is released.
    event.stopPropagation();
    if (event.key === "Escape" && !event.isComposing) {
      event.preventDefault();
      onEscape();
    } else if (event.key === "Tab") {
      const list = inside();
      if (!list.length) return;
      const at = list.indexOf(document.activeElement);
      const next = event.shiftKey ? (at <= 0 ? list.length - 1 : at - 1) : at === list.length - 1 || at < 0 ? 0 : -1;
      if (next >= 0 && (event.shiftKey ? at <= 0 : true)) {
        event.preventDefault();
        list[next].focus();
      }
    }
  };
  // Focus that fell out (a removed button, a click on the world) comes back with the next key.
  const onStray = (event) => {
    if (container.contains(event.target)) return;
    onKey(event);
    if (event.key === "Tab" || event.key.length === 1) inside()[0]?.focus();
  };
  container.addEventListener("keydown", onKey);
  window.addEventListener("keydown", onStray, true);
  return {
    release() {
      container.removeEventListener("keydown", onKey);
      window.removeEventListener("keydown", onStray, true);
      if (before?.isConnected) before.focus?.({ preventScroll: true });
    },
  };
}

export async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- Markdown tokens → elements

function inlineNodes(inlines) {
  return inlines.map((token) => {
    if (token.type === "br") return document.createElement("br");
    if (token.type === "code") return h("code", { text: token.text });
    if (token.type === "strong" || token.type === "em") return h(token.type, {}, inlineNodes(token.children));
    if (token.type === "link") {
      // Where it leads is never hidden behind its words: an agent may repeat what it read somewhere.
      const host = new URL(token.href).host;
      const says = plainText(token.children);
      return h("a", { href: token.href, title: token.href, target: "_blank", rel: "noopener noreferrer" }, inlineNodes(token.children), says.includes(host) ? null : ` (${host})`);
    }
    return document.createTextNode(token.text);
  });
}

/** One line of ours or the server's with `commands` in it. */
export const hintNodes = (value) => inlineNodes(parseInline(String(value ?? "")));

function listNode(items, start) {
  const root = h(items[0].ordered ? "ol" : "ul", {});
  if (items[0].ordered && start > 1) root.start = start;
  for (let i = 0; i < items.length; ) {
    const item = items[i];
    const li = h("li", {}, item.checked == null ? null : h("span", { class: "lx-check", "data-on": item.checked ? "yes" : "no", role: "img", "aria-label": item.checked ? "done:" : "open:" }), inlineNodes(item.inlines));
    let end = i + 1;
    while (end < items.length && items[end].depth > item.depth) end += 1;
    if (end > i + 1) li.append(listNode(items.slice(i + 1, end), Number.parseInt(items[i + 1].marker, 10) || 1));
    if (item.checked != null) li.className = "lx-task";
    root.append(li);
    i = end;
  }
  return root;
}

function blockNode(block) {
  if (block.type === "heading") return h("p", { class: "lx-heading", role: "heading", "aria-level": String(Math.min(6, block.level + 2)) }, inlineNodes(block.inlines));
  if (block.type === "rule") return h("hr");
  if (block.type === "quote") return h("blockquote", {}, inlineNodes(block.inlines));
  if (block.type === "list") return listNode(block.items, block.start);
  if (block.type === "table") {
    const row = (cells, tag) => h("tr", {}, cells.map((cell) => h(tag, {}, inlineNodes(cell))));
    return h("div", { class: "lx-table", tabindex: "0", role: "region", "aria-label": "Table" }, h("table", {}, h("thead", {}, row(block.headInlines, "th")), h("tbody", {}, block.rowInlines.map((cells) => row(cells, "td")))));
  }
  if (block.type === "code") {
    const said = h("span", { text: "Copy" });
    const button = h("button", { type: "button", class: "lx-code-copy", "aria-label": "Copy this code" }, pixelIcon("copy", 1.5), said);
    button.addEventListener("click", async () => {
      said.textContent = (await copyText(block.text)) ? "Copied" : "Select and copy";
      setTimeout(() => (said.textContent = "Copy"), 1600);
    });
    return h("div", { class: "lx-code" }, h("div", { class: "lx-code-head" }, h("span", { text: block.lang || "text" }), button), h("pre", { tabindex: "0" }, h("code", { text: block.text })));
  }
  return h("p", {}, inlineNodes(block.inlines));
}

/** Draws Markdown into an element. While an answer streams only the blocks that changed are drawn again. */
export function renderMarkdown(container, source, { open = false } = {}) {
  const blocks = parseMarkdown(source, { open });
  const known = container.lxBlocks ?? [];
  const keys = blocks.map((block) => JSON.stringify(block));
  keys.forEach((key, index) => {
    if (known[index] === key) return;
    const node = blockNode(blocks[index]);
    if (container.children[index]) container.children[index].replaceWith(node);
    else container.append(node);
  });
  while (container.children.length > blocks.length) container.lastElementChild.remove();
  container.lxBlocks = keys;
}

// ---------------------------------------------------------------- which tool and model

const providerOf = (session, id) => (session?.providers ?? []).find((p) => p.id === id) ?? null;
/** What a robot runs on; without a choice, the first tool that's here. */
export const settingFor = (session, who) => (session?.crew?.[who]?.provider ? session.crew[who] : { provider: installedProviders(session)[0]?.id ?? null, model: null });
export const installedProviders = (session) => (session?.providers ?? []).filter((p) => p.installed);

/**
 * Tool and model for one robot (or all five): a form in an element of your own.
 * options: { session, value: { provider, model }, title, submitLabel, note, onSave(value) → Promise, onReset?, onCancel? }
 */
export function createModelPicker({ session, value, title, submitLabel = "Use it", note = "", onSave, onReset, onCancel }) {
  const providers = session?.providers ?? [];
  const id = `lx-pick-${Math.random().toString(36).slice(2, 8)}`;
  const draft = { provider: value?.provider ?? installedProviders(session)[0]?.id ?? null, model: value?.model ?? null };
  if (!providerOf(session, draft.provider)?.installed) {
    draft.provider = installedProviders(session)[0]?.id ?? draft.provider;
    if (draft.provider !== value?.provider) draft.model = null;
  }
  const error = h("p", { class: "lx-field-error", role: "alert" });
  const models = h("div", { class: "lx-chips", role: "radiogroup", "aria-label": "Model" });
  const custom = h("input", { type: "text", id: `${id}-model`, class: "lx-input", placeholder: "or type a model's name", autocomplete: "off", spellcheck: "false", maxlength: "120" });
  const tag = h("canvas", { class: "lx-tag", "aria-hidden": "true" });
  const submit = h("button", { type: "submit", class: "lx-button is-primary" }, submitLabel);

  function drawTag() {
    const model = modelOf(draft);
    tag.width = textWidth(model.short, "3x5") + 14;
    tag.height = 9;
    tag.style.width = `${tag.width * 3}px`;
    paintModelTag(canvasSurface(tag.getContext("2d")), tag.width / 2, 0, model);
  }
  function drawModels() {
    const provider = providerOf(session, draft.provider);
    const offered = (provider?.models ?? []).map((m) => ({ ...m, id: m.id || null }));
    const list = offered.some((m) => m.id === null) ? offered : [{ id: null, label: "Its default" }, ...offered];
    const known = list.some((m) => m.id === draft.model);
    models.replaceChildren(
      ...list.map((m) => {
        const input = h("input", { type: "radio", name: `${id}-m`, value: m.id ?? "", checked: m.id === draft.model });
        input.addEventListener("change", () => {
          draft.model = m.id;
          custom.value = "";
          drawTag();
        });
        return h("label", { class: "lx-chip" }, input, h("span", { text: m.label || modelOf({ provider: draft.provider, model: m.id }).label }));
      }),
    );
    custom.value = known ? "" : draft.model ?? "";
    drawTag();
  }
  custom.addEventListener("input", () => {
    draft.model = custom.value.trim() || null;
    for (const input of models.querySelectorAll("input")) input.checked = !custom.value.trim() && input.value === "";
    drawTag();
  });

  const tools = h("div", { class: "lx-tools", role: "radiogroup", "aria-label": "Tool" });
  for (const provider of providers) {
    const model = modelOf({ provider: provider.id });
    const input = h("input", { type: "radio", name: `${id}-t`, value: provider.id, checked: provider.id === draft.provider, disabled: !provider.installed });
    input.addEventListener("change", () => {
      draft.provider = provider.id;
      draft.model = provider.id === value?.provider ? value?.model ?? null : null;
      drawModels();
    });
    const facts = [provider.version ? String(provider.version).slice(0, 24) : "installed", provider.images === false ? "can't see images" : null].filter(Boolean).join(", ");
    const state = provider.installed ? [facts, provider.note].filter(Boolean).join(". ") : provider.checking ? "Still checking whether it's here…" : provider.note || "Not installed on this computer.";
    tools.append(h("label", { class: `lx-tool${provider.installed ? "" : " is-missing"}` }, input, badgeElement(model, { label: false }), h("span", { class: "lx-tool-text" }, h("strong", { text: provider.label || model.tool }), h("small", {}, hintNodes(state)))));
  }

  const form = h(
    "form",
    { class: "lx-picker", "aria-label": title, novalidate: true },
    h("div", { class: "lx-picker-head" }, h("h3", { text: title }), tag),
    tools,
    h("div", { class: "lx-field" }, h("label", { class: "lx-label", for: `${id}-model`, text: "Model" }), models, custom),
    note ? h("p", { class: "lx-note", text: note }) : null,
    error,
    h("div", { class: "lx-row is-end" }, onCancel ? h("button", { type: "button", class: "lx-button", onclick: onCancel }, "Cancel") : null, submit),
    onReset ? h("button", { type: "button", class: "lx-link", onclick: onReset }, "Go back to what the agent's file says") : null,
  );
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!installedProviders(session).length) return void (error.textContent = "No tool is installed yet. Install one of these first.");
    error.textContent = "";
    submit.disabled = true;
    try {
      await onSave({ ...draft });
    } catch (problem) {
      const said = describeError(problem);
      error.textContent = `${said.title}. ${said.body}`;
    }
    submit.disabled = false;
  });
  drawModels();
  return { element: form, focus: () => (form.querySelector("input[type=radio]:checked:not(:disabled)") ?? custom).focus() };
}

export const CHAT_ONLY_NOTE = "This is for talking here. When the crew builds in Claude Code, the agents' own files (.claude/agents) decide.";

// ================================================================ the chat window

/**
 * createChat(root, options) → { open(who, about?, { text? }), close(), isOpen(), who(), setSession(session, { error }?), setAbout(about),
 *   unread() → [who], running() → [who], onEvent(listener) → stop listening, destroy() }
 * options: { api = createApi(), crew = CREW, portrait(canvas, who, mood), speak(who, text), busy(who, on),
 *   inFlight() → false | true | number | [{ taskId }], owner() → name, prompt(who) → the plan's next command, shown when nobody
 *   can answer here, onClose(), onCrew(crew) after a tool or model was saved, onEvent(event) }
 * events: { type: "open" | "close" | "switch" | "send" | "answer" | "error" | "crew" | "unread", who, … }
 */
export function createChat(root, options = {}) {
  const { api = createApi(), crew = CREW, portrait = paintFace, speak = () => {}, busy = () => {}, inFlight = () => false, owner = () => "", prompt = () => "", onClose = () => {}, onCrew = () => {} } = options;
  const listeners = new Set(options.onEvent ? [options.onEvent] : []);
  const emit = (event) => listeners.forEach((listener) => listener(event));

  let session; // undefined: not known yet · null: this server can't chat
  let sessionError = null;
  let active = null;
  let about = null;
  let trap = null;
  let picker = null;
  let serial = 0;
  const threads = new Map(CREW_ORDER.map((who) => [who, { who, messages: [], loaded: false, loading: null, running: null, draft: "", files: [], mode: "talk", unread: false, note: "", scroll: null }]));

  // ---------------------------------------------------------------- the frame

  const uid = `lx-chat-${Math.random().toString(36).slice(2, 7)}`;
  const face = h("canvas", { class: "lx-face", width: FACE.w, height: FACE.h, "aria-hidden": "true" });
  const nameTitle = h("h2", { id: `${uid}-name`, class: "lx-chat-name" });
  const jobText = h("p", { class: "lx-chat-job" });
  const modelButton = h("button", { type: "button", class: "lx-model-button", "aria-expanded": "false" });
  const restart = h("button", { type: "button", class: "lx-icon-button", "aria-label": "Start over", title: "Start over" }, pixelIcon("restart"));
  const closeButton = h("button", { type: "button", class: "lx-icon-button", "aria-label": "Close", title: "Close (Esc)" }, pixelIcon("close"));
  const tabs = h("div", { class: "lx-tabs", role: "tablist", "aria-label": "Who you're talking to" });
  const sheet = h("div", { class: "lx-sheet" });
  const sheetLayer = h("div", { class: "lx-sheet-layer", hidden: true }, sheet);
  const log = h("div", { class: "lx-log", role: "log", "aria-live": "off", tabindex: "0", "aria-label": "The conversation" });
  const toEnd = h("button", { type: "button", class: "lx-to-end", hidden: true }, pixelIcon("down"), h("span", { text: "Newest" }));
  const aboutChip = h("div", { class: "lx-about", hidden: true });
  const fileRow = h("ul", { class: "lx-files", "aria-label": "Attached" });
  const input = h("textarea", { class: "lx-text", id: `${uid}-text`, rows: "1", maxlength: String(MAX_TEXT) });
  const picking = h("input", { type: "file", multiple: true, hidden: true, tabindex: "-1" });
  const attach = h("button", { type: "button", class: "lx-icon-button", "aria-label": "Attach files", title: "Attach files (or paste, or drop them here)" }, pixelIcon("clip"));
  const talkButton = h("button", { type: "button", role: "radio", class: "lx-mode-button", "data-mode": "talk" }, pixelText("Talk", { scale: 2 }));
  const workButton = h("button", { type: "button", role: "radio", class: "lx-mode-button", "data-mode": "work" }, pixelText("Work", { scale: 2 }));
  const modes = h("div", { class: "lx-mode", role: "radiogroup", "aria-label": "What this message may do" }, talkButton, workButton);
  const modeHint = h("p", { class: "lx-mode-hint", id: `${uid}-mode` });
  const send = h("button", { type: "submit", class: "lx-send" });
  const caution = h("p", { class: "lx-caution", role: "status", hidden: true });
  const problem = h("p", { class: "lx-field-error", role: "alert", hidden: true });
  const composer = h("form", { class: "lx-composer" }, caution, problem, h("div", { class: "lx-box" }, aboutChip, fileRow, h("label", { class: "lx-sr", for: `${uid}-text`, text: "Your message" }), input, h("div", { class: "lx-bar" }, attach, modes, modeHint, send)), picking);
  const dropping = h("div", { class: "lx-drop", hidden: true, "aria-hidden": "true" });
  const live = h("p", { class: "lx-sr", "aria-live": "polite" });
  const windowEl = h(
    "section",
    { class: "lx-chat", role: "dialog", "aria-modal": "true", "aria-labelledby": `${uid}-name` },
    tabs,
    h("div", { class: "lx-frame", id: `${uid}-panel`, role: "tabpanel" }, h("header", { class: "lx-chat-head" }, h("div", { class: "lx-face-box" }, face), h("div", { class: "lx-chat-who" }, nameTitle, jobText, modelButton), h("div", { class: "lx-chat-actions" }, restart, closeButton)), h("div", { class: "lx-body" }, h("div", { class: "lx-log-box" }, log, toEnd), composer, sheetLayer), dropping),
    live,
  );
  const layer = h("div", { class: "lx-layer", hidden: true }, windowEl);
  root.append(layer);

  const tabButtons = new Map();
  for (const who of CREW_ORDER) {
    const canvas = h("canvas", { class: "lx-tab-face", width: FACE.w, height: FACE.h, "aria-hidden": "true" });
    const state = h("span", { class: "lx-tab-state" });
    const button = h("button", { type: "button", role: "tab", class: "lx-tab", "aria-controls": `${uid}-panel`, style: { "--who": crew[who].color, "--on": luma(crew[who].color) > 140 ? "#16121f" : "#fff" } }, canvas, h("span", { class: "lx-tab-name" }, pixelText(crew[who].name, { scale: 2 })), state);
    button.addEventListener("click", () => switchTo(who));
    tabButtons.set(who, { button, canvas, state });
    tabs.append(button);
  }
  tabs.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const at = CREW_ORDER.indexOf(active);
    const next = step ? CREW_ORDER[(at + step + CREW_ORDER.length) % CREW_ORDER.length] : event.key === "Home" ? CREW_ORDER[0] : event.key === "End" ? CREW_ORDER.at(-1) : null;
    if (!next) return;
    event.preventDefault();
    switchTo(next, { focus: false });
    tabButtons.get(next).button.focus();
  });

  // ---------------------------------------------------------------- faces: blink, talk, think

  let faceTimer = null;
  let beat = 0;
  function tickFaces() {
    beat += 1;
    for (const who of CREW_ORDER) {
      const thread = threads.get(who);
      const message = thread.running?.message;
      const talking = message && message.shown < message.text.length;
      const blink = (beat + hashString(who)) % 28 < 1;
      const mood = talking ? ["talk", "rest", "talk2", "rest"][beat % 4] : message ? (beat % 12 < 6 ? "think" : "rest") : blink ? "blink" : "rest";
      const { canvas } = tabButtons.get(who);
      if (canvas.lxMood !== mood) {
        portrait(canvas, who, mood);
        canvas.lxMood = mood;
      }
      if (who === active && (face.lxMood !== mood || face.lxWho !== who)) {
        portrait(face, who, mood);
        face.lxMood = mood;
        face.lxWho = who;
      }
    }
  }

  // ---------------------------------------------------------------- can they answer at all?

  const canChat = () => Boolean(session && session.chat !== false && installedProviders(session).length);
  const stillLooking = () => Boolean(session) && !installedProviders(session).length && (session.providers ?? []).some((p) => p.checking);
  const canWork = () => canChat() && session.work !== false && !session.example;
  const settingOf = (who) => settingFor(session, who);

  function blockedReason() {
    if (canChat() || session === undefined) return null;
    if (stillLooking()) return { title: "Looking for the crew's tools", body: "One moment: checking which agent tools are on this computer.", tools: [] };
    if (!session) {
      if (sessionError?.kind === "locked") return { ...describeError(sessionError), tools: [] };
      const network = sessionError?.kind === "network";
      return {
        title: network ? "The server doesn't answer" : "This server can't pass messages yet",
        body: network ? "Start the game again in the project's folder (npx create-loxper game), then reload this page." : "It's older than this page. Stop it, start the game again and reload.",
        tools: [],
      };
    }
    if (session.chat === false) return { title: "Nobody can answer here", body: session.note || "This server only shows the world.", tools: [] };
    return { title: "Nobody is home yet", body: "The crew talks through an agent tool on this computer, and none is installed. Install one of these and reload:", tools: session.providers ?? [] };
  }

  // ---------------------------------------------------------------- the conversation

  const thread = () => threads.get(active);

  function messageNode(t, message) {
    const own = message.role === "owner";
    const node = h("article", { class: `lx-message ${own ? "is-owner" : "is-robot"}`, "aria-label": own ? "You wrote" : `${crew[t.who].name} answered` });
    message.node = node;
    if (own) {
      if (message.attachments?.length) node.append(attachmentList(message.attachments));
      if (message.text) node.append(h("div", { class: "lx-bubble", text: message.text }));
      if (message.mode === "work") node.append(h("p", { class: "lx-work-mark" }, pixelText("Work", { small: true, scale: 2, hidden: true }), h("span", { text: "could edit the project" })));
      return node;
    }
    message.caption = h("div", { class: "lx-caption" });
    message.steps = h("div", { class: "lx-steps" });
    message.body = h("div", { class: "lx-answer" });
    message.foot = h("div", { class: "lx-foot" });
    node.append(message.caption, message.steps, message.body, message.foot);
    drawMessage(t, message);
    return node;
  }

  function drawMessage(t, message) {
    if (!message.node) return;
    const running = t.running?.message === message;
    // the caption: which model said this, when it isn't the one before it
    const previous = t.messages.slice(0, t.messages.indexOf(message)).findLast((m) => m.role === "robot" && m.model);
    const same = previous && previous.model.provider === message.model?.provider && previous.model.model === message.model?.model;
    message.caption.replaceChildren(...(message.model && !same ? [badgeElement(modelOf(message.model), { detail: true })] : []));
    message.caption.hidden = !message.caption.children.length;
    drawSteps(message, running);
    const shown = running ? message.text.slice(0, message.shown) : message.text;
    message.body.classList.toggle("is-typing", Boolean(running && shown));
    renderMarkdown(message.body, shown, { open: running });
    const waiting = running && !message.text;
    message.foot.replaceChildren(
      ...(waiting ? [h("p", { class: "lx-thinking" }, h("span", { class: "lx-dots", "aria-hidden": "true" }, h("i"), h("i"), h("i")), h("span", { text: message.steps.childElementCount ? "" : waitingLine(t.who, message.serial) }))] : []),
      ...(message.stopped ? [h("p", { class: "lx-note", text: message.text ? "You stopped it here." : "Stopped before the answer." })] : []),
      ...(message.error ? [errorBox(t, message)] : []),
    );
  }

  function drawSteps(message, running) {
    const tools = message.tools ?? [];
    const key = `${tools.length}:${running}`;
    if (message.stepsKey === key) return;
    message.stepsKey = key;
    const line = (label) => h("li", { text: label });
    if (!tools.length) message.steps.replaceChildren();
    else if (running) {
      // the last three, live; the rest is a number
      const hidden = tools.length - 3;
      fill(message.steps, h("ul", { class: "lx-step-list" }, hidden > 0 ? h("li", { class: "is-more", text: `${plural(hidden, "step")} before` }) : null, tools.slice(-3).map(line)));
    } else if (tools.length <= 2) message.steps.replaceChildren(h("ul", { class: "lx-step-list is-done" }, tools.map(line)));
    else message.steps.replaceChildren(h("details", {}, h("summary", { text: `${plural(tools.length, "step")} to get here` }), h("ul", { class: "lx-step-list is-done" }, tools.map(line))));
  }

  function errorBox(t, message) {
    const said = describeError(message.error, { who: t.who, provider: message.model?.provider ?? settingOf(t.who).provider });
    const act = { reload: ["Reload the page", () => location.reload()], retry: ["Try again", () => retry(t, message)], model: ["Pick another tool", () => openPicker()] }[said.action];
    return h("div", { class: "lx-error", role: "group", "aria-label": "Problem" }, h("strong", { text: said.title }), h("p", {}, hintNodes(said.body)), act ? h("button", { type: "button", class: "lx-button", onclick: act[1] }, act[0]) : null);
  }

  function attachmentList(files) {
    return h(
      "ul",
      { class: "lx-files is-sent", "aria-label": "Attached" },
      files.map((file) => {
        const item = h("li", { class: "lx-file" });
        if (isImage(file)) {
          const img = h("img", { alt: file.name, class: "lx-thumb is-large" });
          item.classList.add("is-image");
          item.append(img);
          if (file.url) img.src = file.url;
          else if (file.id) api.uploadBlob(file.id).then((blob) => (img.src = file.url = URL.createObjectURL(blob)), () => item.replaceChildren(...docChip(file)));
        } else item.append(...docChip(file));
        return item;
      }),
    );
  }
  const docChip = (file) => [h("span", { class: "lx-doc", text: fileKind(file.name, file.type) }), h("span", { class: "lx-file-text" }, h("span", { class: "lx-file-name", text: file.name, title: file.name }), file.size ? h("small", { text: fileSize(file.size) }) : null)];

  // The plan's next command, to copy: what a robot could say before anybody could write to it.
  function nextStep(t) {
    const command = String(prompt(t.who) ?? "").trim();
    if (!command) return null;
    const button = h("button", { type: "button", class: "lx-button" }, "Copy");
    button.addEventListener("click", async () => (button.textContent = (await copyText(command)) ? "Copied" : "Couldn't copy"));
    return h("div", { class: "lx-next" }, h("p", { class: "lx-note", text: "Or go on with the plan:" }), h("code", { text: command }), button);
  }

  function emptyState(t) {
    const blocked = blockedReason();
    if (blocked)
      return h(
        "div",
        { class: "lx-empty" },
        h("div", { class: "lx-blocked" }, pixelIcon("alert", 3), h("strong", { text: blocked.title }), h("p", {}, hintNodes(blocked.body)), blocked.tools.length ? h("ul", { class: "lx-blocked-tools" }, blocked.tools.map((p) => h("li", {}, badgeElement(modelOf({ provider: p.id }), { label: false }), h("span", {}, h("strong", { text: p.label || toolOf(p.id).label }), p.note ? h("small", {}, hintNodes(p.note)) : null)))) : null),
        h("p", { class: "lx-note", text: `Until then: write your question below, copy it, and paste it into Claude Code. ${crew[t.who].name} answers there.` }),
        nextStep(t),
      );
    return h(
      "div",
      { class: "lx-empty" },
      h("div", { class: "lx-greeting" }, h("p", { text: greeting(t.who, about, { owner: owner() }) })),
      h("div", { class: "lx-asks", role: "group", "aria-label": "Things to ask" }, suggestions(t.who, about).map((ask) => h("button", { type: "button", class: "lx-ask", onclick: () => submit(ask) }, ask))),
    );
  }

  function drawLog() {
    const t = thread();
    if (!t) return;
    if (t.loading && !t.messages.length) log.replaceChildren(h("p", { class: "lx-note lx-loading", text: "Finding your last conversation…" }));
    else if (!t.messages.length) log.replaceChildren(emptyState(t));
    else log.replaceChildren(...t.messages.map((m) => m.node ?? messageNode(t, m)));
    if (!t.messages.length) log.scrollTop = 0; // a greeting is read from its start
    else if (t.scroll != null) log.scrollTop = t.scroll;
    else follow(t);
    noteScroll();
  }

  // t.scroll: null follows the conversation, a number is where the reader stopped.
  const nearEnd = () => log.scrollHeight - log.scrollTop - log.clientHeight < 48;
  function noteScroll() {
    const t = thread();
    if (!t) return;
    const end = nearEnd();
    t.scroll = end ? null : log.scrollTop;
    toEnd.hidden = end || !t.messages.length;
  }
  log.addEventListener("scroll", noteScroll, { passive: true });
  toEnd.addEventListener("click", () => {
    const t = thread();
    if (t.running) t.running.toEnd = true;
    log.scrollTop = log.scrollHeight;
    input.focus();
  });
  // An answer is followed until its question reaches the top: a long one is then read from its beginning, at your pace.
  function follow(t) {
    if (t.who !== active) return;
    if (t.scroll == null) {
      const question = t.messages.findLast((m) => m.role === "owner")?.node;
      const end = log.scrollHeight - log.clientHeight;
      log.scrollTop = question && !t.running?.toEnd ? Math.min(end, question.offsetTop - log.offsetTop - 14) : end;
    }
    toEnd.hidden = nearEnd();
  }

  function add(t, message) {
    message.serial = ++serial;
    if (t.who === active && !t.messages.length) log.replaceChildren();
    t.messages.push(message);
    const node = messageNode(t, message);
    if (t.who === active) log.append(node);
    return message;
  }

  function load(t) {
    if (t.loaded || t.loading || !canChat()) return;
    const mine = t.messages; // a message sent while the history is on its way stays below it
    t.loading = api.history(t.who).then(
      ({ messages, running }) => {
        t.loaded = true;
        t.messages = [...(mine.length ? [] : messages.map(asKept)), ...mine];
        if (running && !t.running && !mine.length) resume(t, running);
      },
      () => {}, // no history is not worth an error: the next opening asks again
    );
    t.loading.then(() => {
      t.loading = null;
      if (t.who !== active) return;
      drawLog();
      drawHead();
    });
  }
  const asKept = (m) => ({ ...m, serial: ++serial, shown: m.text.length });

  // The server goes on when the page is reloaded or the connection drops: look in until the answer is there.
  async function resume(t, now) {
    const message = { role: "robot", ...now, tools: now.tools ?? [], shown: now.text.length, serial: ++serial };
    t.messages.push(message);
    const running = (t.running = { message, stop: new AbortController(), stopping: false, away: true });
    busy(t.who, true);
    typing();
    if (t.who === active) drawLog();
    refresh(t);
    let missed = 0;
    while (t.running === running && missed < 5) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      try {
        const kept = await api.history(t.who);
        missed = 0;
        if (t.running !== running) return;
        if (kept.running) {
          Object.assign(message, { text: kept.running.text, tools: kept.running.tools, model: kept.running.model ?? message.model });
          drawMessage(t, message);
          follow(t);
          continue;
        }
        t.messages = kept.messages.map(asKept);
        break;
      } catch {
        missed += 1;
      }
    }
    t.running = null;
    busy(t.who, false);
    if (missed) message.error = new ApiError("cut");
    const last = t.messages.at(-1);
    if (last?.role === "robot") told(t, last);
    if (t.who === active) drawLog();
    refresh(t);
  }

  // ---------------------------------------------------------------- the head, the tabs, the composer

  function drawHead() {
    const t = thread();
    if (!t) return;
    windowEl.style.setProperty("--who", crew[t.who].color);
    nameTitle.replaceChildren(pixelText(crew[t.who].name, { scale: 3 }));
    jobText.textContent = jobLine(t.who);
    modelButton.hidden = !canChat();
    if (canChat()) {
      const setting = settingOf(t.who);
      const model = modelOf(setting);
      const missing = providerOf(session, setting.provider)?.installed === false;
      fill(modelButton, badgeElement(model, { detail: true }), missing ? h("span", { class: "lx-model-tool is-missing", text: "not installed" }) : model.isDefault ? null : h("span", { class: "lx-model-tool", text: `in ${model.tool || "its tool"}` }), pixelIcon("down", 1.5));
      modelButton.setAttribute("aria-label", `${crew[t.who].name} answers with ${model.label}${model.tool && !model.isDefault ? ` in ${model.tool}` : ""}. Change`);
    }
    restart.hidden = !t.messages.length;
    drawTabs();
  }

  function drawTabs() {
    for (const [who, { button, state }] of tabButtons) {
      const t = threads.get(who);
      const on = who === active;
      button.setAttribute("aria-selected", String(on));
      button.tabIndex = on ? 0 : -1;
      const kind = t.running ? "running" : t.unread ? "unread" : "";
      if (state.dataset.kind !== kind) {
        state.dataset.kind = kind;
        state.replaceChildren(...(kind ? [h("span", { class: "lx-sr", text: kind === "running" ? "answering" : "new answer" })] : []));
      }
    }
  }

  function crewAtWork() {
    const now = inFlight();
    if (Array.isArray(now)) return { on: now.length > 0, what: now.length ? `The crew is building right now (${now.map((e) => e.taskId ?? e).slice(0, 3).join(", ")}${now.length > 3 ? "…" : ""}).` : "" };
    if (typeof now === "number") return { on: now > 0, what: `The crew is building ${plural(now, "task")} right now.` };
    return { on: Boolean(now), what: "The crew is building right now." };
  }

  function drawComposer() {
    const t = thread();
    if (!t) return;
    const can = canChat();
    const working = t.mode === "work" && canWork();
    composer.classList.toggle("is-work", working);
    for (const button of [talkButton, workButton]) {
      const on = (button.dataset.mode === "work") === working;
      button.setAttribute("aria-checked", String(on));
      button.tabIndex = on ? 0 : -1;
    }
    workButton.setAttribute("aria-disabled", String(can && !canWork()));
    modes.hidden = !can;
    modeHint.textContent = !can ? "Copies your question for Claude Code." : t.note || (working ? "May edit the project, under its own rules." : "Looks, changes nothing.");
    const crewNow = working ? crewAtWork() : { on: false };
    const { provider } = settingOf(t.who);
    const blind = can && t.files.some(isImage) && providerOf(session, provider)?.images === false;
    const cautions = [
      crewNow.on ? `${crewNow.what} Edits from here can get in their way: it's safer to wait, or to stay on Talk.` : "",
      blind ? `${toolOf(provider).label} can't see images. Documents are fine; for the picture, switch ${crew[t.who].name} to another tool.` : "",
    ].filter(Boolean);
    caution.hidden = !cautions.length;
    if (cautions.length) caution.replaceChildren(pixelIcon("alert"), h("span", { text: cautions.join(" ") }));
    // send, stop or copy
    const uploading = t.files.filter((f) => f.state === "sending").length;
    const kind = !can && session !== undefined ? "copy" : t.running ? "stop" : "send";
    if (send.dataset.kind !== kind) {
      send.dataset.kind = kind;
      send.type = kind === "stop" ? "button" : "submit";
      send.replaceChildren(pixelIcon({ copy: "copy", stop: "stop", send: "send" }[kind]), pixelText({ copy: "Copy", stop: "Stop", send: "Send" }[kind], { scale: 2 }));
    }
    send.disabled = kind === "send" && (session === undefined || uploading > 0 || (!t.draft.trim() && !t.files.some((f) => f.state === "ready")));
    send.title = uploading ? `Waiting for ${plural(uploading, "file")}` : "";
    attach.hidden = !can;
    input.placeholder = can || session === undefined ? `Write to ${crew[t.who].name}` : `Ask ${crew[t.who].name} (you'll paste it into Claude Code)`;
    const subject = subjectOf(about);
    aboutChip.hidden = !subject;
    if (subject) {
      const drop = h("button", { type: "button", class: "lx-chip-x", "aria-label": `Don't mention ${subject.label}` }, pixelIcon("close", 1));
      drop.addEventListener("click", () => {
        about = null;
        drawComposer();
        if (!t.messages.length) drawLog();
        input.focus();
      });
      aboutChip.replaceChildren(h("span", { text: `About ${subject.label}` }), drop);
    }
  }

  function grow() {
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, Math.max(120, Math.round(windowEl.clientHeight * 0.32)))}px`;
  }
  function say(message) {
    problem.textContent = message;
    problem.hidden = !message;
  }

  // ---------------------------------------------------------------- attachments

  function addFiles(list) {
    const t = thread();
    if (!t || !canChat()) return;
    const { ok, refused } = sortFiles([...list], t.files.length);
    say(refused.join(" "));
    for (const file of ok) {
      const name = /^image\.\w+$/.test(file.name) ? `screenshot-${++serial}.${file.name.split(".").pop()}` : file.name;
      startUpload(t, { key: ++serial, file, name, type: file.type, size: file.size, url: isImage(file) ? URL.createObjectURL(file) : null });
    }
    drawFiles();
    input.focus();
  }
  function startUpload(t, entry) {
    Object.assign(entry, { state: "sending", progress: 0, stop: new AbortController() });
    if (!t.files.includes(entry)) t.files.push(entry);
    const update = () => t.who === active && drawFiles();
    api.upload(entry.file, { name: entry.name, signal: entry.stop.signal, onProgress: (p) => ((entry.progress = p), update()) }).then(
      (saved) => (Object.assign(entry, { state: "ready", id: saved.id, name: saved.name ?? entry.name, type: saved.type || entry.type }), update()),
      (error) => {
        if (error?.name === "AbortError") return;
        const said = describeError(error, { who: t.who });
        Object.assign(entry, { state: "failed", why: error.kind === "refused" || error.kind === "server" ? error.detail || said.title : said.title });
        update();
      },
    );
  }
  function drawFiles() {
    const t = thread();
    fileRow.hidden = !t.files.length;
    // rows are kept while a file goes up, so the focus on its button survives
    const rows = new Map([...fileRow.children].map((li) => [li.lxKey, li]));
    fileRow.replaceChildren(
      ...t.files.map((entry) => {
        let li = rows.get(entry.key);
        if (!li || li.lxState !== entry.state) {
          li = h("li", { class: `lx-file is-${entry.state}` });
          li.lxKey = entry.key;
          li.lxState = entry.state;
          const remove = h("button", { type: "button", class: "lx-file-x", "aria-label": `Remove ${entry.name}` }, pixelIcon("close", 1));
          remove.addEventListener("click", () => {
            entry.stop.abort();
            if (entry.url) URL.revokeObjectURL(entry.url);
            t.files.splice(t.files.indexOf(entry), 1);
            say("");
            drawFiles();
            drawComposer();
            input.focus();
          });
          const state = entry.state === "failed" ? h("small", { class: "is-bad", text: entry.why }) : h("small", { text: entry.state === "sending" ? "uploading" : fileSize(entry.size) });
          fill(
            li,
            entry.url ? h("img", { class: "lx-thumb", src: entry.url, alt: "" }) : h("span", { class: "lx-doc", text: fileKind(entry.name, entry.type) }),
            h("span", { class: "lx-file-text" }, h("span", { class: "lx-file-name", text: entry.name, title: entry.name }), state),
            entry.state === "failed" ? h("button", { type: "button", class: "lx-file-again", onclick: () => (startUpload(t, entry), drawFiles()) }, "Again") : null,
            remove,
            entry.state === "sending" ? h("span", { class: "lx-progress", role: "progressbar", "aria-label": `Uploading ${entry.name}`, "aria-valuemin": "0", "aria-valuemax": "100" }) : null,
          );
        }
        const bar = li.querySelector(".lx-progress");
        if (bar) {
          bar.style.setProperty("--done", `${Math.round(entry.progress * 100)}%`);
          bar.setAttribute("aria-valuenow", String(Math.round(entry.progress * 100)));
        }
        return li;
      }),
    );
    drawComposer();
  }

  attach.addEventListener("click", () => picking.click());
  picking.addEventListener("change", () => {
    addFiles(picking.files);
    picking.value = "";
  });
  layer.addEventListener("paste", (event) => {
    const files = [...(event.clipboardData?.files ?? [])];
    if (!files.length) return;
    event.preventDefault();
    addFiles(files);
  });
  // The whole page is the target while the window is open: a file dropped beside it must not open in the browser.
  const hasFiles = (event) => [...(event.dataTransfer?.types ?? [])].includes("Files");
  let over = 0;
  const setDropping = (on) => {
    dropping.hidden = !on;
    if (on) fill(dropping, h("div", {}, pixelText(canChat() ? `Drop it for ${crew[active].name}` : "Nobody can open files here", { scale: 3 }), canChat() ? h("p", { text: "Images, PDFs, text, anything up to 20 MB." }) : null));
  };
  layer.addEventListener("dragenter", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    over += 1;
    if (over === 1) setDropping(true);
  });
  layer.addEventListener("dragover", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  });
  layer.addEventListener("dragleave", (event) => {
    if (!hasFiles(event)) return;
    over = Math.max(0, over - 1);
    if (!over) setDropping(false);
  });
  layer.addEventListener("drop", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    over = 0;
    setDropping(false);
    addFiles(event.dataTransfer.files);
  });

  // ---------------------------------------------------------------- sending and streaming

  async function submit(message = null) {
    const t = thread();
    if (!t) return;
    const body = (message ?? t.draft).trim();
    if (!canChat()) {
      if (session === undefined) return;
      const copied = await copyText(promptFor(t.who, body, { about, mode: "talk" }));
      say("");
      t.note = copied ? "Copied. Paste it into Claude Code." : "Couldn't copy: select your text and copy it by hand.";
      drawComposer();
      return;
    }
    if (t.running || t.files.some((f) => f.state === "sending")) return;
    const files = message == null ? t.files.filter((f) => f.state === "ready") : [];
    if (!body && !files.length) return;
    if (message == null) {
      t.draft = "";
      t.files = t.files.filter((f) => f.state === "failed");
      input.value = "";
      grow();
    }
    say("");
    add(t, { role: "owner", text: body, attachments: files.map(({ id, name, type, size, url }) => ({ id, name, type, size, url })), mode: t.mode });
    t.scroll = null;
    run(t, { text: body, attachments: files.map((f) => f.id), mode: t.mode, about });
    drawFiles();
    input.focus();
  }

  function retry(t, message) {
    if (t.running) return;
    const at = t.messages.indexOf(message);
    const asked = t.messages.slice(0, at).findLast((m) => m.role === "owner");
    // from an earlier visit the question is all there is; it goes again as Talk, never as Work
    const request = message.request ?? (asked && { text: asked.text, attachments: asked.attachments.map((f) => f.id).filter(Boolean), mode: "talk", about: null });
    if (!request) return;
    t.messages.splice(at, 1);
    message.node.remove();
    run(t, request);
    if (t.who === active) input.focus();
  }

  async function run(t, request) {
    const message = add(t, { role: "robot", text: "", shown: 0, tools: [], model: null, request });
    const stop = new AbortController();
    t.running = { message, stop, breakNext: false, stopping: false };
    busy(t.who, true);
    emit({ type: "send", who: t.who, mode: request.mode });
    drawMessage(t, message);
    refresh(t);
    typing();
    try {
      await api.chat(
        { who: t.who, ...request },
        (event) => {
          if (event.type === "start" || event.type === "model") message.model = { provider: event.provider ?? message.model?.provider ?? null, model: event.model ?? message.model?.model ?? null };
          else if (event.type === "text" && event.delta) {
            // what it says after looking something up is a new paragraph
            if (t.running.breakNext && message.text && !/\n\s*$/.test(message.text)) message.text += "\n\n";
            t.running.breakNext = false;
            message.text += event.delta;
          } else if (event.type === "tool" && event.label) {
            if (message.tools.at(-1) !== event.label) message.tools.push(String(event.label));
            t.running.breakNext = true;
          } else if (event.type === "done") {
            if (event.text && !message.text.trimEnd().endsWith(event.text.trimEnd())) message.text = event.text;
            if (event.stopped) message.stopped = true;
          } else if (event.type === "error") {
            message.error = new ApiError("agent", { code: String(event.code ?? ""), message: String(event.message ?? ""), hint: String(event.hint ?? "") });
            if (event.text && !message.text) message.text = event.text;
          }
          drawMessage(t, message);
          follow(t);
        },
        stop.signal,
      );
      if (!message.text && !message.error && !message.stopped && !t.running.stopping) message.error = new ApiError("agent");
    } catch (error) {
      if (error?.name !== "AbortError") message.error = error instanceof ApiError ? error : new ApiError("server", { message: error?.message });
      // a dropped connection doesn't stop the robot: pick the answer up where the server has it
      const kept = message.error?.kind === "cut" && !t.running.stopping ? await api.history(t.who).catch(() => null) : null;
      if (kept?.running) {
        t.messages = kept.messages.map(asKept);
        return resume(t, kept.running);
      }
    }
    if (t.running.stopping) {
      message.stopped = true;
      message.error = null;
    }
    // the answer is whole: what isn't shown yet is typed out quickly, then the robot is free
    await caughtUp(message, t);
    t.running = null;
    message.shown = message.text.length;
    drawMessage(t, message);
    follow(t);
    busy(t.who, false);
    told(t, message);
    refresh(t);
  }

  // An answer has ended: say so where the owner is looking.
  function told(t, message) {
    const watching = isOpen() && t.who === active && !document.hidden;
    if (message.text && !message.stopped && !message.error) {
      if (!watching) t.unread = true;
      speak(t.who, bubbleLine(message.text));
      if (watching) live.textContent = `${crew[t.who].name}: ${plainOf(message.text)}`;
    } else if (message.error && watching) {
      const said = describeError(message.error, { who: t.who, provider: message.model?.provider });
      live.textContent = `${said.title}. ${said.body}`;
    } else if (message.error) t.unread = true;
    emit({ type: message.error ? "error" : "answer", who: t.who, text: message.text, error: message.error ?? null, stopped: Boolean(message.stopped) });
    if (t.unread) emit({ type: "unread", who: t.who });
  }
  const plainOf = (value) => parseMarkdown(value).map((b) => (b.type === "code" ? "(code)" : b.type === "list" ? b.items.map((it) => plainText(it.inlines)).join(". ") : b.inlines ? plainText(b.inlines) : "")).filter(Boolean).join(" ");

  function refresh(t) {
    drawTabs();
    if (t.who !== active) return;
    drawHead();
    drawComposer();
  }

  // Letters arrive in lumps and appear at a steady pace, faster the further behind they are.
  let typer = null;
  const step = () => {
    let any = false;
    for (const t of threads.values()) {
      const message = t.running?.message;
      if (!message) continue;
      any = true;
      const left = message.text.length - message.shown;
      if (left <= 0) continue;
      message.shown = reducedMotion() ? message.text.length : Math.min(message.text.length, message.shown + Math.max(2, Math.ceil(left / 10)));
      if (/[\uD800-\uDBFF]/.test(message.text[message.shown - 1] ?? "")) message.shown += 1; // never half an emoji
      drawMessage(t, message);
      follow(t);
    }
    if (!any) {
      clearInterval(typer);
      typer = null;
    }
  };
  const typing = () => (typer ??= setInterval(step, 33));
  const caughtUp = (message, t) =>
    new Promise((resolve) => {
      const from = Date.now();
      const check = () => (message.shown >= message.text.length || t.running?.stopping || Date.now() - from > 2500 ? resolve() : setTimeout(check, 40));
      check();
    });

  function stopNow() {
    const t = thread();
    if (!t?.running) return;
    const { running } = t;
    running.stopping = true;
    api.stopChat(t.who).catch(() => {});
    // the server ends the stream itself; if it doesn't, this side hangs up
    setTimeout(() => t.running === running && running.stop.abort(), 1500);
    input.focus();
  }

  // ---------------------------------------------------------------- the sheet under the head: the model, starting over

  function openSheet(node, from) {
    closeSheet(false);
    picker = { from };
    sheet.replaceChildren(node);
    sheetLayer.hidden = false;
    from?.setAttribute("aria-expanded", "true");
    for (const under of [log.parentElement, composer]) under.inert = true;
  }
  function closeSheet(back = true) {
    if (!picker) return;
    picker.from?.setAttribute("aria-expanded", "false");
    const { from } = picker;
    picker = null;
    for (const under of [log.parentElement, composer]) under.inert = false;
    sheetLayer.hidden = true;
    sheet.replaceChildren();
    if (back) (from?.isConnected && !from.hidden ? from : input).focus();
  }
  function openPicker() {
    const t = thread();
    const choose = async (value) => {
      const saved = await api.saveCrew({ [t.who]: value });
      session.crew = saved?.crew ?? { ...session.crew, [t.who]: value };
      // the next thing anybody does is write, so the text box gets the focus, not the button that opened the sheet
      closeSheet(false);
      refresh(t);
      say("");
      input.focus();
      onCrew(session.crew);
      emit({ type: "crew", who: t.who, crew: session.crew });
    };
    const pickerForm = createModelPicker({
      session,
      value: settingOf(t.who),
      title: `${crew[t.who].name} answers with`,
      submitLabel: `Use it for ${crew[t.who].name}`,
      note: CHAT_ONLY_NOTE,
      onCancel: () => closeSheet(),
      onSave: choose,
      onReset: settingOf(t.who).source === "saved" ? () => choose(null).catch((error) => say(describeError(error).title)) : null,
    });
    openSheet(pickerForm.element, modelButton);
    pickerForm.focus();
  }
  modelButton.addEventListener("click", () => (picker?.from === modelButton ? closeSheet() : openPicker()));
  restart.addEventListener("click", () => {
    if (picker?.from === restart) return closeSheet();
    const t = thread();
    const yes = h("button", { type: "button", class: "lx-button is-danger" }, "Start over");
    yes.addEventListener("click", async () => {
      yes.disabled = true;
      if (t.running) stopNow();
      try {
        await api.clearChat(t.who);
      } catch (error) {
        yes.disabled = false;
        const said = describeError(error, { who: t.who });
        return say(`${said.title}. ${said.body}`);
      }
      for (const m of t.messages) for (const file of m.attachments ?? []) if (file.url) URL.revokeObjectURL(file.url);
      t.messages = [];
      t.loaded = true;
      t.scroll = null;
      closeSheet(false);
      drawHead();
      drawLog();
      input.focus();
    });
    openSheet(h("div", { class: "lx-confirm" }, h("p", { text: `Start over with ${crew[t.who].name}? The conversation is deleted, and he forgets it.`.replace("he forgets", t.who === "nixie" ? "she forgets" : "he forgets") }), h("div", { class: "lx-row is-end" }, h("button", { type: "button", class: "lx-button", onclick: () => closeSheet() }, "Keep it"), yes)), restart);
    yes.focus();
  });

  // ---------------------------------------------------------------- keys and clicks

  input.addEventListener("input", () => {
    const t = thread();
    t.draft = input.value;
    t.note = "";
    grow();
    drawComposer();
  });
  const touch = () => Boolean(globalThis.matchMedia?.("(pointer: coarse)").matches);
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing || touch()) return;
    event.preventDefault();
    const t = thread();
    if (t.running) {
      t.note = `${crew[t.who].name} is still answering. Yours is kept here.`;
      drawComposer();
    } else submit();
  });
  composer.addEventListener("submit", (event) => {
    event.preventDefault();
    submit();
  });
  send.addEventListener("click", () => send.dataset.kind === "stop" && stopNow());

  function setMode(mode, focus = false) {
    const t = thread();
    t.note = "";
    if (mode === "work" && !canWork()) t.note = session?.example ? "Work is off here: this is the example project." : session?.note || "Work is off on this server.";
    else t.mode = mode;
    drawComposer();
    if (focus) (t.mode === "work" ? workButton : talkButton).focus();
  }
  talkButton.addEventListener("click", () => setMode("talk"));
  workButton.addEventListener("click", () => setMode("work"));
  modes.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    setMode(thread().mode === "work" ? "talk" : "work", true);
  });
  closeButton.addEventListener("click", () => close());
  layer.addEventListener("pointerdown", (event) => {
    if (event.target === layer) close();
    else if (event.target === sheetLayer) closeSheet();
  });

  // ---------------------------------------------------------------- open, switch, close

  function switchTo(who, { focus = true } = {}) {
    if (!threads.has(who)) return;
    const changed = who !== active;
    closeSheet(false);
    say("");
    active = who;
    const t = thread();
    t.unread = false;
    t.note = "";
    input.value = t.draft;
    drawHead();
    drawLog();
    drawFiles();
    grow();
    load(t);
    if (faceTimer) tickFaces();
    if (focus) input.focus();
    if (changed) emit({ type: "switch", who });
  }

  function open(who = active ?? "mira", at = null, { text: prefill = "" } = {}) {
    if (!threads.has(who)) who = "mira";
    about = at;
    for (const t of threads.values()) t.mode = "talk"; // Work is chosen each time, never left on
    const first = layer.hidden;
    layer.hidden = false;
    if (first) {
      trap = trapFocus(windowEl, { onEscape: () => (picker ? closeSheet() : close()) });
      faceTimer = setInterval(() => !reducedMotion() && tickFaces(), 130);
      for (const { canvas } of tabButtons.values()) canvas.lxMood = null;
    }
    if (prefill) threads.get(who).draft = prefill;
    active = null;
    switchTo(who);
    tickFaces();
    if (session === undefined) connect();
    emit({ type: "open", who, about });
  }

  function close() {
    if (layer.hidden) return;
    closeSheet(false);
    layer.hidden = true;
    over = 0;
    setDropping(false);
    clearInterval(faceTimer);
    faceTimer = null;
    trap?.release();
    trap = null;
    onClose();
    emit({ type: "close", who: active });
  }

  const isOpen = () => !layer.hidden;

  let connecting = null;
  function connect() {
    connecting ??= api.session().then(
      (value) => setSession(value),
      (error) => setSession(null, { error }),
    ).finally(() => (connecting = null));
    return connecting;
  }

  let looking = null;
  function setSession(value, { error = null, round = 0 } = {}) {
    session = value;
    clearTimeout(looking);
    // right after the server starts it is still looking which tools are here
    if (stillLooking() && round < 20) looking = setTimeout(() => api.session().then((next) => setSession(next, { round: round + 1 }), () => {}), 1200);
    sessionError = error;
    if (!isOpen()) return;
    drawHead();
    drawLog();
    drawComposer();
    load(thread());
  }

  return {
    open,
    close,
    isOpen,
    who: () => active,
    setSession,
    setAbout(value) {
      about = value;
      if (!isOpen()) return;
      drawComposer();
      if (!thread().messages.length) drawLog();
    },
    unread: () => CREW_ORDER.filter((who) => threads.get(who).unread),
    running: () => CREW_ORDER.filter((who) => threads.get(who).running),
    onEvent(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy() {
      close();
      clearTimeout(looking);
      for (const t of threads.values()) t.running?.stop.abort();
      layer.remove();
    },
  };
}


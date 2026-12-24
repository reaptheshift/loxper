// The game's windows, as far as they go without a browser: which model a robot runs on, the stream of an answer, the
// Markdown in it, what the robots say, the client for /api, and the colours read from a photo.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const badges = await load("model-badges.js");
const chat = await load("world-chat.js");
const card = await load("world-card.js");
const { CHARACTER_OPTIONS, normalizeCharacter, randomCharacter } = await load("player-art.js");
const { CREW } = await load("world-voice.js");
const { gridSurface } = await load("world-art.js");

// ---------------------------------------------------------------- models

test("modelOf names the models people use, by maker", () => {
  const cases = {
    opus: ["claude", "Opus"], // an alias: no version is claimed
    "claude-opus-5-6": ["claude", "Opus 5.6"],
    "claude-sonnet-5-6[1m]": ["claude", "Sonnet 5.6"],
    "claude-haiku-4-5-20251001": ["claude", "Haiku 4.5"],
    "claude-3-5-sonnet-20241022": ["claude", "Sonnet 3.5"],
    "claude-opus-4-5@20251101": ["claude", "Opus 4.5"],
    "us.anthropic.claude-sonnet-4-5-20250929-v1:0": ["claude", "Sonnet 4.5"],
    "anthropic/claude-sonnet-4.5": ["claude", "Sonnet 4.5"],
    "gpt-6.3-astra": ["openai", "GPT-6.3 Astra"],
    "gpt-5-codex": ["openai", "GPT-5 Codex"],
    "gpt-4o": ["openai", "GPT-4o"],
    o3: ["openai", "o3"],
    "o4-mini": ["openai", "o4-mini"],
    "gemini-3-pro-preview": ["gemini", "Gemini 3 Pro"],
    "gemini-3-pro[1m]": ["gemini", "Gemini 3 Pro"],
    "composer-2": ["cursor", "Composer 2"],
    "grok-4": ["grok", "Grok 4"],
    "mistral-large-latest": ["mistral", "Mistral Large"],
    "deepseek-r1": ["deepseek", "DeepSeek R1"],
    "llama3.3:70b": ["llama", "Llama 3.3 70B"],
    "qwen3-coder:30b": ["qwen", "Qwen 3 Coder 30B"],
    "weird-thing_v9": ["other", "Weird Thing V9"],
  };
  for (const [model, [maker, label]] of Object.entries(cases)) {
    const m = badges.modelOf({ model });
    assert.deepEqual([m.maker, m.label], [maker, label], model);
    assert.equal(m.id, model, "the raw name stays");
    assert.equal(m.isDefault, false);
  }
  assert.equal(badges.modelOf({ model: "claude-sonnet-5-6[1m]" }).detail, "1M context");
});

test("without a model the tool is named, with its default", () => {
  for (const [provider, maker, label] of [["claude", "claude", "Claude Code · default"], ["codex", "openai", "Codex · default"], ["cursor", "cursor", "Cursor · default"]]) {
    for (const model of [null, undefined, "", "default", "inherit"]) {
      const m = badges.modelOf({ provider, model });
      assert.deepEqual([m.maker, m.label, m.isDefault], [maker, label, true], `${provider} ${model}`);
    }
  }
  assert.equal(badges.modelOf().label, "Unknown model");
  assert.equal(badges.modelOf({ provider: "zed-ai" }).tool, "Zed AI");
});

test("the model's name decides the maker, the tool decides who gets what is sent", () => {
  const local = badges.modelOf({ provider: "ollama", model: "qwen3-coder:30b" });
  assert.equal(local.maker, "qwen");
  assert.equal(local.company, null, "a local model sends nothing to anybody");
  assert.equal(badges.modelOf({ provider: "claude", model: "opus" }).company, "Anthropic");
  assert.equal(badges.modelOf({ provider: "codex", model: "gpt-5-codex" }).company, "OpenAI");
});

test("a hostile model name is only text, and never too long", () => {
  const m = badges.modelOf({ provider: "claude", model: `<img src=x onerror=alert(1)>${"x".repeat(500)}` });
  assert.ok(m.label.length <= 40);
  assert.ok(m.short.length <= 12);
  assert.ok(!m.svg.includes("onerror"));
  assert.equal(m.svg, badges.MAKERS[m.maker].svg, "the drawing is one of the constants");
});

test("every mark is 9×9, uses only its own colours, and is outlined", () => {
  for (const maker of Object.values(badges.MAKERS)) {
    assert.equal(maker.glyph.length, 9, maker.id);
    for (const [y, row] of maker.glyph.entries()) {
      assert.equal(row.length, 9, `${maker.id} row ${y}`);
      for (const [x, ch] of [...row].entries()) {
        assert.ok(ch === "." || maker.glyphColors[ch], `${maker.id}: "${ch}" has no colour`);
        if (x === 0 || y === 0 || x === 8 || y === 8) assert.ok(ch === "." || ch === "k", `${maker.id}: the edge is outline only`);
      }
    }
    for (const key of Object.keys(maker.glyphColors)) assert.ok(maker.glyph.some((row) => row.includes(key)), `${maker.id}: colour ${key} is never used`);
    assert.match(maker.color, /^#[0-9a-f]{6}$/);
    assert.match(maker.svg, /^<svg viewBox="0 0 24 24"/);
    assert.doesNotMatch(maker.svg, /undefined|NaN|<script|\son\w+=/);
  }
  const marks = Object.values(badges.MAKERS).map((m) => m.glyph.join(""));
  assert.equal(new Set(marks).size, marks.length, "no two makers share a mark");
});

test("the badge and the name tag stay inside the box they report", () => {
  const painted = (s) => {
    let box = null;
    for (let y = 0; y < s.h; y += 1)
      for (let x = 0; x < s.w; x += 1)
        if (s.bytes[(y * s.w + x) * 4 + 3]) box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y];
    return box;
  };
  const one = gridSurface(20, 20);
  badges.paintBadge(one, { provider: "claude", model: "opus" }, 5, 5);
  const [x0, y0, x1, y1] = painted(one);
  assert.ok(x0 >= 5 && y0 >= 5 && x1 < 14 && y1 < 14);
  for (const model of ["claude-opus-5-6", "gpt-6.3-astra", "qwen3-coder:30b", null]) {
    const s = gridSurface(120, 24);
    const tag = badges.paintModelTag(s, 60, 6, badges.modelOf({ provider: "claude", model }));
    const [a, b, c, d] = painted(s);
    assert.equal(tag.h, 9);
    assert.ok(a >= tag.x && b >= tag.y && c < tag.x + tag.w && d < tag.y + tag.h, String(model));
    assert.ok(Math.abs(tag.x + tag.w / 2 - 60) <= 1, "centred");
  }
});

// ---------------------------------------------------------------- the stream

test("the line reader puts split lines together and skips broken ones", () => {
  const events = [{ type: "start" }, { type: "text", text: "Zdravo, šta ćeš?" }, { type: "tool", name: "Read", label: "reads docs/plan/PLAN.md" }, { type: "done" }];
  const all = events.map((e) => JSON.stringify(e)).join("\n");
  for (const size of [1, 2, 7, 1000]) {
    const got = [];
    const reader = chat.createLineReader((e) => got.push(e));
    for (let i = 0; i < all.length; i += size) reader.push(all.slice(i, i + size));
    reader.end(); // the last line has no line break
    assert.deepEqual(got, events, `pieces of ${size}`);
  }
  const got = [];
  const reader = chat.createLineReader((e) => got.push(e));
  reader.push('\r\n\n{"type":"start"}\r\n{broken\n"text"\n42\nnull\n{"type":"done"}\n');
  reader.end();
  assert.deepEqual(got.map((e) => e.type), ["start", "done"]);
});

// A server made of functions: enough of fetch for the client.
function fakeFetch(handler) {
  const calls = [];
  const fetch = async (url, options = {}) => {
    calls.push({ url, method: options.method ?? "GET", token: options.headers?.["x-loxper-token"], body: typeof options.body === "string" ? JSON.parse(options.body) : undefined });
    return handler(url, options, calls);
  };
  return { fetch, calls };
}
const reply = (status, value) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
const streamOf = (chunks, { fail = false } = {}) => {
  let i = 0;
  // one piece per read, so what came before a dropped connection has been read by then
  return new Response(new ReadableStream({ pull: (c) => (i < chunks.length ? c.enqueue(chunks[i++]) : fail ? c.error(new Error("gone")) : c.close()) }, { highWaterMark: 0 }));
};

test("the client streams an answer, also when a letter is cut in two", async () => {
  const bytes = new TextEncoder().encode('{"type":"start"}\n{"type":"text","text":"šta"}\n{"type":"done"}\n');
  const cut = bytes.indexOf(0xc5) + 1; // in the middle of š
  const { fetch, calls } = fakeFetch((url) => (url.endsWith("/api/session") ? reply(200, { token: "t1" }) : streamOf([bytes.slice(0, cut), bytes.slice(cut)])));
  const api = chat.createApi({ fetch });
  const events = [];
  await api.chat({ who: "bram", text: "hi", about: { taskId: "T004", title: "Board page" } }, (e) => events.push(e));
  assert.deepEqual(events.map((e) => e.text ?? e.type), ["start", "šta", "done"]);
  assert.equal(calls[1].token, "t1");
  assert.deepEqual(calls[1].body, { who: "bram", text: "hi", attachments: [], mode: "talk", about: { taskId: "T004" } }, "only the ids of what you stand at are sent");
});

test("a new token after the server restarted is fetched once, by itself", async () => {
  let token = "new";
  const { fetch, calls } = fakeFetch((url, options) => {
    if (url.endsWith("/api/session")) return reply(200, { token: calls.length === 1 ? "old" : token });
    return options.headers["x-loxper-token"] === "new" ? reply(200, { crew: {} }) : reply(403, { error: "token" });
  });
  await chat.createApi({ fetch }).saveCrew({ bram: null });
  assert.equal(calls.filter((c) => c.url.endsWith("/api/crew")).length, 2);
  token = "old";
  const stuck = fakeFetch((url) => (url.endsWith("/api/session") ? reply(200, { token: "old" }) : reply(403, { error: "token" })));
  await assert.rejects(chat.createApi({ fetch: stuck.fetch }).saveCrew({}), (error) => error.kind === "stale");
  assert.equal(stuck.calls.filter((c) => c.url.endsWith("/api/crew")).length, 1, "the same token isn't tried twice");
});

test("an answer that stops without its last line is an error, not an answer", async () => {
  const line = new TextEncoder().encode('{"type":"text","text":"half"}\n');
  for (const options of [{}, { fail: true }]) {
    const { fetch } = fakeFetch((url) => (url.endsWith("/api/session") ? reply(200, { token: "t" }) : streamOf([line], options)));
    const events = [];
    await assert.rejects(chat.createApi({ fetch }).chat({ who: "mira", text: "hi" }, (e) => events.push(e)), (error) => error.kind === "cut");
    assert.equal(events[0].text, "half", "what came through is kept");
  }
  const { fetch } = fakeFetch(() => Promise.reject(new TypeError("Failed to fetch")));
  await assert.rejects(chat.createApi({ fetch }).session(), (error) => error.kind === "network");
});

test("every error says what happened and what to do", () => {
  const kinds = { network: "retry", stale: "reload", busy: "retry", old: null, big: null, cut: "retry", server: "retry", refused: "retry" };
  for (const [kind, action] of Object.entries(kinds)) {
    const said = chat.describeError(new chat.ApiError(kind), { who: "nixie", provider: "claude" });
    assert.ok(said.title && said.body, kind);
    assert.equal(said.action, action, kind);
    assert.doesNotMatch(`${said.title} ${said.body}`, /undefined|null|\[object/, kind);
  }
  assert.deepEqual([403, 404, 409, 413, 429, 500, 400].map(chat.kindOfStatus), ["stale", "old", "busy", "big", "busy", "server", "refused"]);
  const signedOut = chat.describeError(new chat.ApiError("agent", { code: "signed-out", message: "Claude Code isn't signed in on this computer.", hint: "Run `claude`, then /login." }));
  assert.deepEqual(signedOut, { title: "Claude Code isn't signed in on this computer", body: "Run `claude`, then /login.", action: "retry" });
  assert.equal(chat.describeError(new chat.ApiError("agent", { code: "not-installed" }), { provider: "codex" }).action, "model");
});

test("history is read whatever is missing from it", () => {
  const { messages, running } = chat.readHistory({
    messages: [
      { from: "owner", text: "hi", mode: "work", attachments: [{ id: "a1", name: "x.png", type: "image/png", size: 5 }] },
      { from: "robot", text: "Built.", provider: "codex", model: "gpt-5-codex", tools: ["reads a"], stopped: true },
      { from: "robot", text: "", error: { code: "limit", message: "Out of messages.", hint: "Wait." } },
      { from: "robot", text: "" }, // nothing in it: not shown
      null,
    ],
    running: true,
    current: { text: "I am", provider: "claude", tools: ["looks"] },
  });
  assert.deepEqual(messages.map((m) => m.role), ["owner", "robot", "robot"]);
  assert.equal(messages[0].mode, "work");
  assert.equal(messages[0].attachments[0].name, "x.png");
  assert.deepEqual(messages[1].model, { provider: "codex", model: "gpt-5-codex" });
  assert.equal(messages[2].error.code, "limit");
  assert.deepEqual(running, { text: "I am", tools: ["looks"], model: { provider: "claude", model: null } });
  for (const nothing of [null, undefined, {}, { messages: "x" }, []]) assert.deepEqual(chat.readHistory(nothing), { messages: [], running: null });
});

// ---------------------------------------------------------------- Markdown

const inline = (source, options) => chat.parseInline(source, options);
const text = (value) => ({ type: "text", text: value });

test("inline Markdown: bold, italics, code, links", () => {
  assert.deepEqual(inline("a **b** `c **d**` *e*"), [text("a "), { type: "strong", children: [text("b")] }, text(" "), { type: "code", text: "c **d**" }, text(" "), { type: "em", children: [text("e")] }]);
  assert.deepEqual(inline("snake_case_name and 2 * 3 * 4"), [text("snake_case_name and 2 * 3 * 4")]);
  assert.deepEqual(inline("\\*not\\*"), [text("*not*")]);
  assert.deepEqual(inline("see https://example.com/a. Then"), [text("see "), { type: "link", href: "https://example.com/a", children: [text("https://example.com/a")] }, text(". Then")]);
  assert.deepEqual(inline("[the plan](docs/plan/PLAN.md)"), [{ type: "code", text: "docs/plan/PLAN.md" }], "a file's path, not a dead link");
});

test("only http and https become links", () => {
  assert.equal(chat.safeUrl("https://example.com/x?y=1"), "https://example.com/x?y=1");
  for (const bad of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", " https://a.b", "data:text/html,x", "vbscript:x", "file:///etc/passwd", "//evil.example", "https://", 'https://a.b/"onclick=', ""]) assert.equal(chat.safeUrl(bad), null, bad);
  const links = (tokens) => tokens.flatMap((t) => [...(t.type === "link" ? [t.href] : []), ...links(t.children ?? [])]);
  for (const source of ["[x](javascript:alert(1))", "[x](JAVASCRIPT:alert`1`)", "[x](data:text/html;base64,AAAA)", "<javascript:alert(1)>", "[x]( vbscript:a )"]) assert.deepEqual(links(inline(source)), [], source);
});

test("HTML in an answer stays text", () => {
  const source = '<img src=x onerror="alert(1)"> <script>alert(1)</script>';
  const [block] = chat.parseMarkdown(source);
  assert.equal(block.type, "p");
  assert.equal(chat.plainText(block.inlines), source);
  assert.ok(block.inlines.every((t) => t.type === "text"));
});

test("a mark still being written doesn't flicker by", () => {
  assert.deepEqual(inline("so **bol", { open: true }), [text("so "), { type: "strong", children: [text("bol")] }]);
  assert.deepEqual(inline("so **", { open: true }), [text("so ")]);
  assert.deepEqual(inline("run `pnpm te", { open: true }), [text("run "), { type: "code", text: "pnpm te" }]);
  assert.deepEqual(inline("so **bol"), [text("so **bol")], "a finished text shows what it says");
});

test("blocks: paragraphs, headings, lists, code, quotes, tables", () => {
  const blocks = chat.parseMarkdown(["# Title", "One", "two", "", "- a", "  - b", "- [x] c", "", "3. three", "4. four", "", "```ts", "const a = `<b>`;", "", "```", "> said", "", "| A | B |", "|---|---|", "| 1 | 2 |", "", "---"].join("\n"));
  assert.deepEqual(blocks.map((b) => b.type), ["heading", "p", "list", "list", "code", "quote", "table", "rule"]);
  assert.deepEqual(blocks[1].inlines, [text("One"), { type: "br" }, text("two")]);
  assert.deepEqual(blocks[2].items.map((i) => [i.depth, i.checked, chat.plainText(i.inlines)]), [[0, null, "a"], [1, null, "b"], [0, true, "c"]]);
  assert.deepEqual([blocks[3].ordered, blocks[3].start], [true, 3]);
  assert.deepEqual(blocks[4], { type: "code", lang: "ts", text: "const a = `<b>`;\n", closed: true });
  assert.deepEqual([blocks[6].head, blocks[6].rows], [["A", "B"], [["1", "2"]]]);
  assert.equal(chat.parseMarkdown("```\nstill coming", { open: true })[0].closed, false);
});

test("the parser gets through anything, quickly", () => {
  const nasty = ["*".repeat(5000), "[".repeat(5000), "`".repeat(4999), "_a".repeat(3000), "**a ".repeat(2000), "> ".repeat(2000), "|".repeat(3000), "- ".repeat(2000), "https://".repeat(1000), "[a](".repeat(1500), "\\".repeat(3001), "\u0000\ud800"];
  const started = performance.now();
  for (const source of [...nasty, nasty.join("\n"), null, undefined, 42]) for (const open of [true, false]) assert.ok(Array.isArray(chat.parseMarkdown(source, { open })));
  assert.ok(performance.now() - started < 4000, "no input makes it hang");
});

// ---------------------------------------------------------------- what they say

const PLACES = [null, { taskId: "T004", title: "Board page" }, { milestoneId: "M02" }, ...["gate", "stand", "plantable", "board", "checkpoint", "depot", "dock", "charter", "works", "vault", "cornerstone", "pad", "site", "plans"].map((thing) => ({ thing })), { thing: "Something new" }];

test("each robot greets in its own words and has three things to ask, anywhere", () => {
  assert.deepEqual([...chat.CREW_ORDER].sort(), Object.keys(CREW).sort());
  for (const about of PLACES) {
    const greetings = chat.CREW_ORDER.map((who) => chat.greeting(who, about));
    assert.equal(new Set(greetings).size, 5, "nobody borrows a greeting");
    for (const who of chat.CREW_ORDER) {
      const asks = chat.suggestions(who, about);
      assert.equal(asks.length, 3, `${who} at ${JSON.stringify(about)}`);
      assert.equal(new Set(asks).size, 3, `${who} at ${JSON.stringify(about)}: no question twice`);
      for (const line of [chat.greeting(who, about), ...asks]) {
        assert.ok(line && line.length <= 130, line);
        assert.doesNotMatch(line, /[{}]|undefined|null|—/, line);
      }
      for (const ask of asks) assert.ok(ask.length <= 48, `short enough for a button: ${ask}`);
      const id = about?.taskId ?? about?.milestoneId;
      if (id) assert.ok(asks.every((ask) => ask.includes(id)), `${who} asks about ${id}`);
    }
  }
  assert.match(chat.greeting("mira", null, { owner: "Ana" }), /^Ana\. /);
  for (const who of chat.CREW_ORDER) assert.ok(chat.jobLine(who) && chat.waitingLine(who, 3));
});

test("the prompt to copy carries who, where and the question", () => {
  const prompt = chat.promptFor("toma", "Is it proven?", { about: { taskId: "T004", title: "Board page" }, files: ["a.png"] });
  assert.match(prompt, /Toma/);
  assert.match(prompt, /T004 Board page/);
  assert.match(prompt, /change nothing/);
  assert.match(prompt, /a\.png/);
  assert.match(prompt, /Is it proven\?$/);
  assert.ok(chat.promptFor("bram", "", {}).endsWith(chat.suggestions("bram")[0]), "an empty box still copies a question");
});

test("a bubble holds whole sentences while they fit", () => {
  assert.equal(chat.bubbleLine("Built. T004, checks green.\n\nMore here."), "Built. T004, checks green.");
  assert.equal(chat.bubbleLine("**Done.** See `docs/plan/PLAN.md` v1.2 now."), "Done. See docs/plan/PLAN.md v1.2 now.");
  const long = chat.bubbleLine(`${"word ".repeat(40)}end.`);
  assert.ok(long.length <= 88 && long.endsWith("…"));
  assert.equal(chat.bubbleLine(`Short one. ${"word ".repeat(40)}end.`), "Short one.");
  assert.equal(chat.bubbleLine("- first thing\n- second"), "first thing");
  assert.equal(chat.bubbleLine(""), "");
});

test("files: what can go, and why the rest can't", () => {
  const file = (name, size, type = "") => ({ name, size, type });
  const { ok, refused } = chat.sortFiles([file("a.png", 10), file("big.mov", chat.MAX_UPLOAD + 1), file("folder", 0)]);
  assert.deepEqual(ok.map((f) => f.name), ["a.png"]);
  assert.equal(refused.length, 2);
  assert.equal(chat.sortFiles([file("a", 1), file("b", 1)], chat.MAX_FILES - 1).ok.length, 1);
  assert.deepEqual([chat.fileSize(900), chat.fileSize(5000), chat.fileSize(2.5 * 1024 * 1024)], ["900 B", "5 KB", "2.5 MB"]);
  assert.deepEqual([chat.fileKind("plan.docx"), chat.fileKind("notes", "text/markdown"), chat.fileKind("x")], ["DOCX", "MARKD", "FILE"]);
  assert.ok(chat.isImage({ type: "image/png" }) && !chat.isImage({ type: "application/pdf" }));
});

// ---------------------------------------------------------------- the card

// A person in flat colours: background, hair around the head, a face, a shirt; with sunglasses, or with little hair.
function portrait({ size = 48, background, hair, skin, shirt, sunglasses = false, crop = 0 }) {
  const data = new Uint8ClampedArray(size * size * 4);
  const parse = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const [u, v] = [x / size - 0.5, y / size];
      const color = (u / 0.18) ** 2 + ((v - 0.47) / 0.22) ** 2 < 1 ? (sunglasses && v > 0.33 && v < 0.56 ? "#1d1d24" : skin) : (u / 0.25) ** 2 + ((v - 0.36 - crop / 2) / (0.27 - crop / 2)) ** 2 < 1 ? hair : v > 0.78 && Math.abs(u) < 0.4 ? shirt : background;
      const noise = ((x * 7 + y * 13) % 5) - 2;
      data.set([...parse(color).map((c) => c + noise), 255], (y * size + x) * 4);
    }
  return data;
}
const apart = (a, b) => Math.hypot(...[1, 3, 5].map((i) => Number.parseInt(a.slice(i, i + 2), 16) - Number.parseInt(b.slice(i, i + 2), 16)));

test("skin, hair and clothes are found in a photo, whoever is in it", () => {
  const people = [
    { background: "#8fb3a8", hair: "#2d1c16", skin: "#d9a074", shirt: "#c98a2b" },
    { background: "#e8e8ea", hair: "#d8b26a", skin: "#f2c9a8", shirt: "#2f5fb0" },
    { background: "#30343c", hair: "#17120f", skin: "#6b4226", shirt: "#d8d8d2" },
    { background: "#3f7fc0", hair: "#9a9a9e", skin: "#c98d63", shirt: "#7a2030" },
    { background: "#8fb3a8", hair: "#a8542a", skin: "#e0b08c", shirt: "#3a6f4a", sunglasses: true }, // most of the face is covered
    { background: "#cfd6dd", hair: "#3a2a20", skin: "#d9a074", shirt: "#c98a2b", crop: 0.14 }, // mostly wall above the head
  ];
  for (const person of people) {
    const data = portrait(person);
    const found = card.samplePhoto(data, 48, 48);
    for (const [slot, want] of [["skin", person.skin], ["hair", person.hair], ["top", person.shirt]]) assert.ok(apart(found[slot], want) < 24, `${slot}: ${found[slot]} is not ${want}`);
    assert.deepEqual(card.samplePhoto(data, 48, 48), found, "the same photo always gives the same colours");
  }
});

test("a photo of one flat colour still gives colours", () => {
  const flat = new Uint8ClampedArray(24 * 24 * 4).fill(128);
  for (const color of Object.values(card.samplePhoto(flat, 24, 24))) assert.match(color, /^#[0-9a-f]{6}$/);
});

test("a photo's colours change the colours, never the styles", () => {
  const before = randomCharacter(11);
  const after = card.withPhotoColors(before, { skin: "#c98d63", hair: "#22181c", top: "#2f6fd0" });
  assert.deepEqual([after.skin, after.hair.color, after.top.color], ["#c98d63", "#22181c", "#2f6fd0"]);
  for (const slot of ["hair", "beard", "glasses", "hat", "top", "bottom"]) assert.equal(after[slot].style, normalizeCharacter(before)[slot].style, slot);
});

test("every style in the wardrobe has a name for people", () => {
  for (const [slot, styles] of Object.entries(CHARACTER_OPTIONS)) {
    for (const style of Array.isArray(styles) ? styles : Object.keys(styles)) assert.match(card.styleName(slot, style), /^[A-Z][\w' -]+$/, `${slot}.${style}`);
  }
});

test("before a photo goes anywhere the card says where", () => {
  const provider = (id, label, more = {}) => ({ id, label, installed: true, images: true, models: [], ...more });
  const session = { providers: [provider("claude", "Claude Code"), provider("codex", "Codex")], crew: { mira: { provider: "claude", model: null } }, saving: { kept: true } };
  assert.match(card.photoNote(session), /\.loxper\/world\/.*git ignores.*Claude Code, so to Anthropic.*nowhere else/);
  assert.match(card.photoNote({ ...session, crew: { mira: { provider: "codex", model: null } } }), /Codex, so to OpenAI/);
  assert.match(card.photoNote({ ...session, saving: { kept: false } }), /temporary folder/);
  // Sveta's tool can't see pictures: the first one that can is named
  assert.equal(card.drawerOf({ ...session, providers: [provider("cursor", "Cursor", { images: false }), provider("codex", "Codex")], crew: { mira: { provider: "cursor" } } }).id, "codex");
  for (const nobody of [null, { providers: [] }, { providers: [provider("claude", "Claude Code", { installed: false })] }]) {
    assert.equal(card.drawerOf(nobody), null);
    assert.match(card.photoNote(nobody), /isn't sent/);
  }
});

// ---------------------------------------------------------------- the rules for the page

test("nothing an agent or the owner wrote is ever put in as HTML", () => {
  const sources = Object.fromEntries(["model-badges.js", "world-chat.js", "world-card.js"].map((name) => [name, readFileSync(join(APP, name), "utf8").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "")]));
  const uses = Object.entries(sources).flatMap(([name, source]) => [...source.matchAll(/\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\()[^;\n]*/g)].map((m) => `${name}: ${m[0]}`));
  assert.deepEqual(uses, ["model-badges.js: innerHTML = m.svg"], "one place, with the constant drawings");
  for (const [name, source] of Object.entries(sources)) assert.doesNotMatch(source, /https?:\/\/(?!www\.w3\.org)[a-z]/, `${name} loads nothing from outside`);
});

test("the client finds this project's key among the last few, and says when there is none", async () => {
  const kept = [];
  const door = fakeFetch((url, options) => (options.headers?.["x-loxper-key"] === "right" ? reply(200, { token: "t" }) : reply(401, { error: "Open the printed address.", locked: true })));
  await chat.createApi({ fetch: door.fetch, keys: () => ["of another project", "right"], remember: (key) => kept.push(key) }).session();
  assert.deepEqual([door.calls.length, kept], [2, ["right"]]);
  await assert.rejects(chat.createApi({ fetch: door.fetch, keys: () => ["wrong"], remember() {} }).session(), (error) => error.kind === "locked" && /terminal/.test(chat.describeError(error).body));
});

test("a save the server has a newer one for comes back with it", async () => {
  const { fetch } = fakeFetch((url) => (url.endsWith("/api/session") ? reply(200, { token: "t" }) : reply(409, { error: "newer", newer: true, save: { rev: 4 } })));
  await assert.rejects(chat.createApi({ fetch }).saveGame({ rev: 1 }), (error) => error.data.newer && error.data.save.rev === 4);
});

test("an answer made to hold up the page doesn't", () => {
  for (const text of [`# a${" ".repeat(20000)}b`, "*a ".repeat(60000), "**a ".repeat(40000), "_a_b ".repeat(30000), "`` ` ".repeat(30000), "[a](".repeat(30000), "#".repeat(100000)]) {
    const from = Date.now();
    chat.parseMarkdown(text);
    assert.ok(Date.now() - from < 1500, `${JSON.stringify(text.slice(0, 12))} took ${Date.now() - from} ms`);
  }
  assert.deepEqual(chat.parseMarkdown("## A title ##  ").map((b) => [b.level, b.source]), [[2, "A title"]]);
});

test("a picture that can hold scripts is never shown as one", () => {
  assert.equal(chat.isImage({ type: "image/svg+xml" }), false);
  assert.equal(chat.isImage({ type: "image/png" }), true);
});

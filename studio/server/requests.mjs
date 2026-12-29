/* What the person asked for, what the agent did about it, and the way back. Before every request the app's files are copied, so each
   change can be undone. It's kept outside the project, in this computer's folder for temporary files */
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/* What the person chose on the board, and the notes on it. They aren't files of the design, so an undo leaves them as they are */
export const LOOK_FILE = "look.json", NOT_DESIGN = [LOOK_FILE, "notes.json"];
const TEXT = new Set([".tsx", ".ts", ".css", ".json", ".html", ".svg", ".md"]);
export const readJson = (file, or) => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return or; } };
const text = (v, n) => String(v ?? "").slice(0, n);
export const roomOf = (folder) => path.join(os.tmpdir(), "loxper-studio-" + createHash("sha256").update(folder).digest("hex").slice(0, 12));

/* Only what a design is written in. Pictures and fonts stay where they are, so an undo never takes away a file somebody added */
export function designOf(folder) {
  const files = {};
  for (const e of fs.readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!e.isFile() || !TEXT.has(path.extname(e.name))) continue;
    const file = path.join(e.parentPath, e.name), name = path.relative(folder, file).split(path.sep).join("/");
    if (!name.startsWith("ready/") && !name.includes("node_modules/") && !NOT_DESIGN.includes(name)) files[name] = fs.readFileSync(file, "utf8");
  }
  return files;
}
const differ = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((f) => a[f] !== b[f]);

/* helper: Bojan answers right away in words, and only a wish for a change waits for the agent that draws (ask-ai.mjs) */
export function openRequests(folder, tell, helper = null) {
  const room = roomOf(folder), copies = path.join(room, "copies"), file = path.join(room, "requests.json");
  fs.mkdirSync(copies, { recursive: true, mode: 0o700 });
  const book = readJson(file, { items: [], n: 0 }), find = (id, state) => book.items.find((i) => i.id === id && i.state === state);
  const copy = (id, when) => path.join(copies, `${id}.${when}.json`), keep = (id, when, files) => fs.writeFileSync(copy(id, when), JSON.stringify(files), { mode: 0o600 });
  const save = () => fs.writeFileSync(file, JSON.stringify(book), { mode: 0o600 });
  /* Studio was closed before he answered */
  for (const one of book.items) if (one.state === "heard") Object.assign(one, { state: "asked", answer: "", doing: "" });
  let waiting = [];
  const working = () => book.items.find((i) => i.state === "working");

  /* The next request goes to the agent that waits. One that stopped in the middle gets the same one again */
  const hand = () => {
    if (waiting.length && book.news && !working()) { const news = book.news; delete book.news; save(); return void waiting.shift()(news); }
    const item = working() ?? book.items.find((i) => i.state === "asked");
    if (!waiting.length || !item) return;
    if (item.state === "asked") { item.state = "working"; item.began = Date.now(); keep(item.id, "before", designOf(folder)); }
    /* When the agent was last heard of */
    item.heard = Date.now(); save(); waiting.shift()(item); tell();
  };
  async function hear(item) {
    const at = item.where, where = [at.name ? `They point at “${at.name}”${at.text ? ` with the words “${at.text}”` : ""}` : "They talk about the whole app", at.screen && `on the screen “${at.screen}” (${at.route}), seen on: ${at.device || "Desktop"}`, item.html && `Its code: ${item.html}`].filter(Boolean).join("\n");
    const before = book.items.filter((i) => i !== item && (i.answer || i.said)).map((i) => ({ words: i.words, answer: i.answer || i.said }));
    const good = await helper.answer(item, { where, before, bojan: true }); if (item.state !== "heard") return;
    /* said: what he answered before the change was made. The agent reads it too */
    const { change, answer } = item; delete item.change; delete item.doing; Object.assign(item, !good ? { state: "asked", answer: "" } : change ? { state: "asked", said: answer, answer: "" } : { state: "answered" });
    save(); tell(item.state === "answered" ? { fresh: item.id } : undefined); hand();
  }
  return {
    state: () => ({ listening: waiting.length > 0 || !!working(), items: book.items.slice(-40).map(({ html, ...item }) => item) }),
    wait(give) { waiting.push(give); tell(); hand(); return () => { waiting = waiting.filter((w) => w !== give); setTimeout(tell, 400); }; },
    ask({ words, where = {}, html, look, voice, next, now = !helper }) {
      const asked = text(words, 2000).trim();
      if (!asked) return { error: "Nothing was written." };
      const item = { id: "r" + ++book.n, at: Date.now(), state: now || voice ? "asked" : "heard", words: asked, where: Object.fromEntries(["route", "screen", "device", "name", "text", "path", "kit", "part"].map((k) => [k, text(where[k], 400)])), html: text(where.html ?? html, 1700), had: look && typeof look === "object" ? look : {}, ...(voice && { voice: true, next }) };
      book.items.push(item); save(); tell(); hand();
      if (item.state === "heard") hear(item);
      return { id: item.id };
    },
    /* Something the agent should know without anybody asking for a change: the style guide was confirmed */
    news(what) { book.news = what; save(); hand(); },
    say(id, words) {
      const item = find(id, "working");
      if (!item) return { error: "There's no such request in work." };
      item.now = text(words, 140); item.heard = Date.now(); save(); tell();
      return { ok: true };
    },
    done(id, { words, look, onlyWords }) {
      const item = find(id, "working");
      if (!item) return { error: "There's no such request in work." };
      const now = designOf(folder), files = differ(readJson(copy(id, "before"), {}), now);
      if (!files.length && !look && !onlyWords) return { error: "No file of the design changed. Change one, or say --only-words." };
      keep(id, "after", now);
      Object.assign(item, { state: files.length || look ? "done" : "answered", answer: text(words, 600), files, look: look || null, now: "" });
      save(); tell({ changed: files.length > 0, fresh: id });
      return { ok: true, files };
    },
    cancel(id) { const item = find(id, "asked"); if (item) { item.state = "canceled"; save(); tell(); } return { ok: !!item }; },
    undo(id) {
      const item = find(id, "done");
      if (!item) return { error: "There's nothing to undo." };
      if (working()) return { error: "Wait until the change that's being made is finished." };
      const before = readJson(copy(id, "before"), {}), after = readJson(copy(id, "after"), {}), now = designOf(folder), files = differ(before, after);
      if (files.some((f) => now[f] !== after[f])) return { error: "A newer change is in the same place. Undo that one first." };
      for (const f of files) { const at = path.join(folder, f); if (before[f] === undefined) fs.rmSync(at); else { fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, before[f]); } }
      item.state = "undone"; save(); tell({ changed: files.length > 0, undone: id });
      return { ok: true };
    },
  };
}

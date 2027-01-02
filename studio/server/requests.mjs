/* What the person asked for, what the agent did about it, and the way back. There are up to three conversations, each with a Bojan of its own:
   what's asked in one goes in order, and the conversations go at the same time. Every request is worked on at a desk of its own (desks.mjs) and
   comes to the board when it's finished. What it changed is kept, so each change can be undone. The book is kept outside the project, in this
   computer's folder for temporary files */
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { MARKED, merge } from "./merge.mjs";

/* What the person chose on the board, and the notes on it. They aren't files of the design, so an undo leaves them as they are */
export const LOOK_FILE = "look.json", NOT_DESIGN = [LOOK_FILE, "notes.json"];
const TEXT = new Set([".tsx", ".ts", ".css", ".json", ".html", ".svg", ".md"]);
export const readJson = (file, or) => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return or; } };
const text = (v, n) => String(v ?? "").slice(0, n);
export const roomOf = (folder) => path.join(os.tmpdir(), "loxper-studio-" + createHash("sha256").update(folder).digest("hex").slice(0, 12));

export const isDesign = (name) => TEXT.has(path.extname(name)) && !name.startsWith("ready/") && !name.includes("node_modules/") && !NOT_DESIGN.includes(name);
/* Only what a design is written in. Pictures and fonts stay where they are, so an undo never takes away a file somebody added */
export function designOf(folder) {
  const files = {};
  for (const e of fs.readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!e.isFile() || !TEXT.has(path.extname(e.name))) continue;
    const file = path.join(e.parentPath, e.name), name = path.relative(folder, file).split(path.sep).join("/");
    if (isDesign(name)) files[name] = fs.readFileSync(file, "utf8");
  }
  return files;
}
/* A file that isn't in `files` is taken away */
export const putAll = (folder, files, names) => names.forEach((f) => { const at = path.join(folder, f); if (files[f] === undefined) return fs.rmSync(at, { force: true }); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, files[f]); });
const differ = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((f) => a[f] !== b[f]);

/* So many conversations at most. Three also draw the first version together */
export const MOST = 3;
/* After this long without a word or a saved file nobody is at it anymore, and the next agent that listens gets it */
export const QUIET = 600000;

/** helper: Bojan answers right away in words, and only a wish for a change waits for the agent that draws (ask-ai.mjs). desks: where they're
    worked on. builds(folder): fails with a sentence when what's in the folder can't be shown */
export function openRequests(folder, tell, helper = null, { desks, builds = async () => {} } = {}) {
  const room = roomOf(folder), copies = path.join(room, "copies"), file = path.join(room, "requests.json");
  fs.mkdirSync(copies, { recursive: true, mode: 0o700 });
  const book = readJson(file, { items: [], n: 0 }), find = (id, state) => book.items.find((i) => i.id === id && i.state === state);
  book.chats ??= [{ id: "c1", place: 1 }]; book.c ??= 1; for (const i of book.items) i.chat ??= "c1";
  const copy = (id, when) => path.join(copies, `${id}.${when}.json`), keep = (id, when, files) => fs.writeFileSync(copy(id, when), JSON.stringify(files), { mode: 0o600 }), forget = (id, ...whens) => whens.forEach((when) => fs.rmSync(copy(id, when), { force: true }));
  const save = () => fs.writeFileSync(file, JSON.stringify(book), { mode: 0o600 });
  /* Studio was closed before he answered, or while something was being changed: that one is handed over again */
  for (const one of book.items) if (one.state === "heard") Object.assign(one, { state: "asked", answer: "", doing: "" }); else if (one.state === "working") one.left = true;
  const works = () => book.items.filter((i) => i.state === "working"), busy = (chat) => book.items.some((i) => i.chat === chat && i.state === "working");
  desks?.clear(works().map((i) => i.id)); if (desks) for (const i of works()) if (desks.has(i.id)) desks.watch(i.id);
  let waiting = [], late = 0, landing = Promise.resolve();
  /* What the board had when a request was handed over (base), and the same with what others brought to it since (seen): what's different from
     that was changed right on the board, by an agent that doesn't know about desks */
  const minds = new Map(), mind = (id) => { if (!minds.has(id)) minds.set(id, readJson(copy(id, "work"), { base: {}, seen: {}, others: {} })); return minds.get(id); };
  const remember = (id, more) => { Object.assign(mind(id), more); keep(id, "work", mind(id)); };
  const everyoneKnows = (files, names) => { for (const i of works()) { const { seen } = mind(i.id); for (const f of names) if (files[f] === undefined) delete seen[f]; else seen[f] = files[f]; remember(i.id, { seen }); } };
  const isLeft = (i) => i.left || Date.now() - i.heard > QUIET;

  /* The next request goes to the agent that waits: one whose agent is gone, or the oldest one in a conversation where nothing is being changed */
  const hand = () => {
    clearTimeout(late);
    if (!waiting.length) return;
    if (book.news && !works().length) { const news = book.news; delete book.news; save(); return void waiting.shift()(news); }
    const again = works().find(isLeft), item = again ?? book.items.find((i) => i.state === "asked" && !busy(i.chat));
    if (!item) { const next = Math.min(...works().map((i) => i.heard + QUIET - Date.now())); if (next < Infinity) { late = setTimeout(hand, Math.max(0, next) + 50); late.unref(); } return; }
    if (!again || (desks && !desks.has(item.id))) { const made = desks?.make(item.id) ?? { files: designOf(folder), others: {} }; remember(item.id, { base: made.files, others: made.others, ...(!again && { seen: { ...made.files } }) }); }
    if (!again) Object.assign(item, { state: "working", began: Date.now() });
    delete item.left; item.heard = Date.now(); save();
    waiting.shift()({ ...item, ...(again && { again: true }), ...(desks?.has(item.id) && { desk: desks.at(item.id), next: "Give it to this chat's Bojan. He works only at the desk. Then wait again right away: what's asked in the other chats doesn't wait for this." }) });
    tell(); hand();
  };
  async function hear(item) {
    const at = item.where, where = [at.name ? `They point at “${at.name}”${at.text ? ` with the words “${at.text}”` : ""}` : "They talk about the whole app", at.screen && `on the screen “${at.screen}” (${at.route}), seen on: ${at.device || "Desktop"}`, item.html && `Its code: ${item.html}`].filter(Boolean).join("\n");
    const before = book.items.filter((i) => i !== item && i.chat === item.chat && (i.answer || i.said)).map((i) => ({ words: i.words, answer: i.answer || i.said }));
    const good = await helper.answer(item, { where, before, bojan: true, line: item.chat }); if (item.state !== "heard") return;
    /* said: what he answered before the change was made. The agent reads it too */
    const { change, answer } = item; delete item.change; delete item.doing; Object.assign(item, !good ? { state: "asked", answer: "" } : change ? { state: "asked", said: answer, answer: "" } : { state: "answered" });
    save(); tell(item.state === "answered" ? { fresh: item.id } : undefined); hand();
  }
  /* One change after another comes to the board, however many are finished at the same moment */
  async function bring(id) {
    const item = find(id, "working");
    if (!item) return { error: "There's no such request in work." };
    if (!desks?.has(id)) return { ok: true };
    const desk = desks.at(id);
    for (let tries = 0; tries < 5; tries++) {
      const { base, others } = mind(id), mine = designOf(desk), board = designOf(folder), own = differ(base, mine), next = { ...board }, clashes = [], fresh = desks.others(id, others);
      const marked = own.filter((f) => MARKED.test(mine[f] ?? ""));
      if (marked.length) return { error: `Both versions are still in ${marked.join(", ")} (between <<<<<<< and >>>>>>>). Make one of them that has both changes, take the marks away, and say done again.` };
      for (const f of own) {
        if (board[f] === base[f] || board[f] === undefined) { if (mine[f] === undefined) delete next[f]; else next[f] = mine[f]; }
        /* Taken away here, and changed by somebody else meanwhile: their work isn't thrown away without a word */
        else if (mine[f] === undefined) clashes.push(f);
        else { const { text, clash } = merge(base[f] ?? "", board[f], mine[f], { css: f.endsWith(".css") }); next[f] = text; if (clash) clashes.push(f); }
      }
      /* The desk has all of the board now, and what's different there is only this change */
      putAll(desk, next, differ(mine, next)); remember(id, { base: board });
      if (clashes.length) return { error: `Another Bojan's change came to the board meanwhile, in the same place: ${clashes.join(", ")}. It's at your desk now, both versions between <<<<<<< and >>>>>>>. Make one that keeps their change and has yours, look at the screen again, and say done again.` };
      if (!own.length && !fresh.length) return { ok: true };
      try { await builds(desk); } catch (e) { return { error: `It isn't shown yet, there's a mistake in it:\n${e.message}` }; }
      if (differ(board, designOf(folder)).length) continue;
      const files = differ(board, next), was = readJson(copy(id, "before"), {}), now = readJson(copy(id, "after"), {});
      for (const f of files) { if (!(f in now)) was[f] = board[f]; now[f] = next[f] ?? null; }
      desks.bring(id, fresh); putAll(folder, next, files);
      keep(id, "before", was); keep(id, "after", now); everyoneKnows(next, files);
      remember(id, { base: next, others: { ...others, ...Object.fromEntries(fresh.map((f) => [f, ""])) } }); item.brought = true; item.pictures = [...new Set([...(item.pictures ?? []), ...fresh])]; save();
      return { ok: true };
    }
    return { error: "The board is changing all the time. Say done again in a moment." };
  }
  const openChat = () => { const place = [1, 2, 3].slice(0, MOST).find((p) => !book.chats.some((c) => c.place === p)); if (!place) return null; const chat = { id: "c" + ++book.c, place }; book.chats.push(chat); return chat; };
  const atIt = (chat) => book.items.some((i) => i.chat === chat && ["heard", "asked", "working"].includes(i.state));
  return {
    state: () => ({ listening: waiting.length > 0 || works().length > 0, chats: book.chats, items: book.items.filter((i) => book.chats.some((c) => c.id === i.chat)).slice(-60).map(({ html, ...item }) => item) }),
    working: works,
    /* Is this file at his desk, or on the board, really different from how he found it? */
    isWork(id, name, text, atDesk) { const { base, seen } = mind(id); return (atDesk ? base : seen)[name] !== text; },
    alive(id) { const item = find(id, "working"); if (item) item.heard = Date.now(); },
    wait(give) { waiting.push(give); tell(); hand(); return () => { waiting = waiting.filter((w) => w !== give); setTimeout(tell, 400); }; },
    ask({ words, where = {}, html, look, voice, next, chat, now = !helper }) {
      const asked = text(words, 2000).trim();
      if (!asked) return { error: "Nothing was written." };
      const item = { id: "r" + ++book.n, at: Date.now(), chat: book.chats.some((c) => c.id === chat) ? chat : book.chats[0].id, state: now || voice ? "asked" : "heard", words: asked, where: Object.fromEntries(["route", "screen", "device", "name", "text", "path", "kit", "part"].map((k) => [k, text(where[k], 400)])), html: text(where.html ?? html, 1700), had: look && typeof look === "object" ? look : {}, ...(voice && { voice: true, next }) };
      book.items.push(item); save(); tell(); hand();
      if (item.state === "heard") hear(item);
      return { id: item.id, chat: item.chat };
    },
    /* Another conversation, with a Bojan who knows nothing of the first */
    openChat() { const chat = openChat(); if (!chat) return { error: `${MOST} at a time is the most.` }; save(); tell(); return { id: chat.id }; },
    closeChat(id) {
      if (book.chats.length < 2 || !book.chats.some((c) => c.id === id)) return { error: "This one stays." };
      if (atIt(id)) return { error: "He's still at work. Close it when he's finished." };
      book.chats = book.chats.filter((c) => c.id !== id); save(); tell(); return { ok: true };
    },
    /* It waits behind another change, and somebody else could do it now */
    toAnother(id) {
      const item = find(id, "asked"); if (!item) return { error: "It isn't waiting anymore." };
      const chat = book.chats.find((c) => !atIt(c.id)) ?? openChat(); if (!chat) return { error: "They're all at work. It's next in line." };
      item.chat = chat.id; save(); tell(); hand(); return { ok: true, chat: chat.id };
    },
    /* Something the agent should know without anybody asking for a change: the style guide was confirmed */
    news(what) { book.news = what; save(); hand(); },
    say(id, words) {
      const item = find(id, "working");
      if (!item) return { error: "There's no such request in work." };
      item.now = text(words, 140); item.heard = Date.now(); save(); tell();
      return { ok: true };
    },
    /** Before done: what's at the desk comes to the board */
    land: (id) => (landing = landing.then(() => bring(id))),
    done(id, { words, look, onlyWords }) {
      const item = find(id, "working");
      if (!item) return { error: "There's no such request in work." };
      if (!item.brought) { const { seen } = mind(id), now = designOf(folder), changed = differ(seen, now); if (changed.length) { keep(id, "before", Object.fromEntries(changed.map((f) => [f, seen[f]]))); keep(id, "after", Object.fromEntries(changed.map((f) => [f, now[f] ?? null]))); everyoneKnows(now, changed); item.brought = true; } }
      const files = item.brought ? [...Object.keys(readJson(copy(id, "after"), {})), ...(item.pictures ?? [])] : [];
      if (!files.length && !item.brought && !look && !onlyWords) return { error: desks?.has(id) ? `Nothing changed at your desk (${desks.at(id)}). Change a file there, or say --only-words.` : "No file of the design changed. Change one, or say --only-words." };
      Object.assign(item, { state: item.brought || look ? "done" : "answered", answer: text(words, 600), files, look: look || null, now: "" }); delete item.brought; delete item.pictures;
      desks?.drop(id); minds.delete(id); forget(id, "work");
      save(); tell({ changed: files.length > 0, fresh: id }); hand();
      return { ok: true, files };
    },
    cancel(id) { const item = find(id, "asked"); if (item) { item.state = "canceled"; save(); tell(); } return { ok: !!item }; },
    /** Only this change goes, also when newer ones are in the same files. again(): puts it back, when the rest can't do without it */
    undo(id) {
      const item = find(id, "done");
      if (!item) return { error: "There's nothing to undo." };
      const before = readJson(copy(id, "before"), {}), after = readJson(copy(id, "after"), {}), now = designOf(folder), files = Object.keys(after), to = { ...now };
      for (const f of files) {
        const was = before[f] ?? undefined, then = after[f] ?? undefined;
        if (now[f] === then) { if (was === undefined) delete to[f]; else to[f] = was; continue; }
        const back = now[f] === undefined || was === undefined || then === undefined ? { clash: true } : merge(then, now[f], was);
        if (back.clash) return { error: "A newer change is in the same place. Undo that one first." };
        to[f] = back.text;
      }
      putAll(folder, to, files); everyoneKnows(to, files); item.state = "undone"; save();
      return { ok: true, tells: () => tell({ changed: files.length > 0, undone: id }), again() { putAll(folder, now, files); everyoneKnows(now, files); item.state = "done"; save(); } };
    },
    close() { clearTimeout(late); desks?.close(); },
  };
}

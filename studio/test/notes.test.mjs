// The notes on the screens: who may write, answer and take away what, and what the plan gets from them
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { readApp } from "../server/app-folder.mjs";
import { addNote, answerNote, dropNote, NOTES_FILE, notesAsText, openNotes, readNotes } from "../server/notes.mjs";
import { designOf, openRequests } from "../server/requests.mjs";
import { startServer } from "../server/server.mjs";
import { cleanUp, projectWith } from "./help.mjs";

after(cleanUp);
const open = () => { const { folder } = projectWith("sample"), app = readApp(folder); return { folder, app, add: (by, route, words, more) => addNote(folder, app, by, { route, words, ...more }) }; };

test("the designer's note waits for an answer, the owner's own doesn't", () => {
  const { folder, app, add } = open();
  assert.deepEqual([add("designer", "now", "No account needed.").id, add("owner", "tonight", "Only Sam sees this.").id], ["n1", "n2"]);
  assert.deepEqual(openNotes(folder).map((n) => n.id), ["n1"]);
  assert.match(add("designer", "nowhere", "x").error, /There's no screen nowhere/); assert.match(add("designer", "now", " ").error, /Nothing/);
  assert.ok(answerNote(folder, "n1").ok); assert.equal(openNotes(folder).length, 0);
  assert.match(answerNote(folder, "n2", "x").error, /isn't there/, "nobody answers the owner's own note");
  answerNote(folder, "n1", "They do need one."); assert.match(notesAsText(folder, app), /What's on \(now\): No account needed\.\n  Corrected by the owner: They do need one\./);
  answerNote(folder, "n1"); assert.ok(!("answer" in readNotes(folder)[0]), "a yes takes the correction back");
});
test("only one's own note is taken away, and its number isn't used again for another one that stays", () => {
  const { folder, add } = open(); add("designer", "now", "One"); add("owner", "now", "Two"); add("owner", "now", "Three");
  assert.match(dropNote(folder, "n1").error, /Only your own/); assert.ok(dropNote(folder, "n2").ok); assert.equal(add("owner", "now", "Four").id, "n4");
});
test("notes aren't part of the design: an undo leaves them, and a broken file is no notes", () => {
  const { folder, add } = open(); add("owner", "now", "One"); assert.ok(!(NOTES_FILE in designOf(folder)));
  writeFileSync(join(folder, NOTES_FILE), "{"); assert.deepEqual(readNotes(folder), []);
});
test("the agent that waits hears about a yes to everything, also when it starts to wait later, and only once", () => {
  const { folder } = open(), requests = openRequests(folder, () => {}), got = [];
  requests.wait((m) => got.push(m)); requests.news({ confirmed: true }); assert.equal(got[0]?.confirmed, true);
  requests.news({ confirmed: true, second: true }); requests.wait((m) => got.push(m)); assert.equal(got[1]?.second, true);
  requests.wait((m) => got.push(m)); assert.equal(got.length, 2);
});
test("a correction reaches the designer as a request, and one that only looks doesn't take the agent's key", async () => {
  const { folder, add } = open(); add("designer", "now", "No account needed.");
  const studio = await startServer(folder, { quiet: true }), at = studio.address.slice(0, -1);
  try {
    const answer = await fetch(`${at}/api/noteAnswer`, { method: "POST", headers: { origin: at }, body: JSON.stringify({ id: "n1", words: "Yes, one is needed.", look: {} }) }); assert.equal(answer.status, 200);
    const events = (await fetch(`${at}/api/events`)).body.getReader(), state = JSON.parse(new TextDecoder().decode((await events.read()).value).slice(6)); events.cancel();
    assert.equal(state.notes[0].state, "corrected"); assert.match(state.items[0].words, /^About your note “No account needed\.”: Yes, one is needed\.$/); assert.equal(state.items[0].where.screen, "What's on");
    const { roomOf } = await import("../server/requests.mjs"), key = () => readFileSync(join(roomOf(folder), "key.json"), "utf8"), before = key(), other = await startServer(folder, { quiet: true, agents: false }); assert.equal(key(), before); other.close();
  } finally { studio.close(); }
});

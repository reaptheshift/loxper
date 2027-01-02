// Somebody asks for a change, the agent makes it, and it can be taken back without losing anything else
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { openRequests } from "../server/requests.mjs";
import { cleanUp, projectWith } from "./help.mjs";

after(cleanUp);
function open() {
  const { folder } = projectWith("sample"), told = [], requests = openRequests(folder, (more) => told.push(more ?? {})), at = (f) => join(folder, f);
  const next = (words) => { let got; requests.wait((item) => (got = item)); const { id } = requests.ask({ words }); assert.equal(got?.id, id); return id; };
  return { folder, told, requests, next, read: (f) => readFileSync(at(f), "utf8"), write: (f, t) => writeFileSync(at(f), t), has: (f) => existsSync(at(f)), remove: (f) => rmSync(at(f)) };
}
test("a request waits for the agent, and the agent waits for a request", () => {
  const { folder, requests } = open();
  assert.equal(requests.state().listening, false);
  const { id } = requests.ask({ words: "Bigger seats", where: { route: "now", nothing: "x" }, html: "<b>", look: { color: "#000000" } });
  let got; requests.wait((item) => (got = item));
  assert.equal(got.id, id); assert.equal(got.words, "Bigger seats"); assert.equal(got.where.route, "now"); assert.ok(!("nothing" in got.where));
  assert.equal(requests.state().listening, true, "it's still working on it"); assert.ok(!("html" in requests.state().items[0]), "the page doesn't need the code back");
  let again; requests.wait((item) => (again = item)); assert.equal(again, undefined, "one that's being worked on isn't handed out twice");
  openRequests(folder, () => {}).wait((item) => (again = item)); assert.deepEqual([again.id, again.again], [id, true], "after Studio was closed in the middle the agent gets the same one");
  assert.match(requests.ask({ words: "  " }).error, /Nothing/);
});
test("done needs a real change, and undo puts every file back", () => {
  const { requests, next, read, write, has, remove, told } = open(), id = next("Change it"), was = read("screens/help.tsx"), pay = read("screens/pay.tsx");
  assert.match(requests.done(id, { words: "Done" }).error, /No file/);
  write("screens/help.tsx", was + "// changed\n"); write("screens/fresh.tsx", "export {}\n"); remove("screens/pay.tsx");
  assert.deepEqual(requests.done(id, { words: "Done" }).files.sort(), ["screens/fresh.tsx", "screens/help.tsx", "screens/pay.tsx"]); assert.equal(told.at(-1).fresh, id);
  assert.ok(requests.undo(id).ok);
  assert.equal(read("screens/help.tsx"), was); assert.equal(read("screens/pay.tsx"), pay); assert.equal(has("screens/fresh.tsx"), false);
  assert.match(requests.undo(id).error, /nothing to undo/);
});
test("an undo never takes a newer change with it", () => {
  const { requests, next, read, write } = open(), one = next("One"), was = read("screens/help.tsx");
  write("screens/help.tsx", was + "// one\n"); requests.done(one, { words: "One" });
  const two = next("Two"); write("screens/help.tsx", was + "// one\n// two\n");
  requests.done(two, { words: "Two" });
  assert.match(requests.undo(one).error, /newer change/); assert.equal(read("screens/help.tsx"), was + "// one\n// two\n");
  requests.undo(two); assert.ok(requests.undo(one).ok); assert.equal(read("screens/help.tsx"), was);
});
test("a picture somebody added and the chosen look aren't part of an undo", () => {
  const { requests, next, read, write, has } = open(), id = next("Change it"), was = read("screens/help.tsx");
  write("screens/help.tsx", was + "// x\n"); write("photo.jpg", "x"); write("look.json", '{"changed":{"text":18}}');
  assert.deepEqual(requests.done(id, { words: "Done" }).files, ["screens/help.tsx"]); requests.undo(id);
  assert.ok(has("photo.jpg")); assert.match(read("look.json"), /18/);
});
test("what was asked is still there after Studio is started again, and can be taken back before anyone starts", () => {
  const { folder, requests } = open(), { id } = requests.ask({ words: "Later" }), again = openRequests(folder, () => {});
  assert.equal(again.state().items[0].words, "Later"); assert.ok(again.cancel(id).ok); assert.equal(again.state().items[0].state, "canceled");
});

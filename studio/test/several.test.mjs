// Several Bojans at the same time: every request at a desk of its own, and what's finished comes to the board without losing anybody's work
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { bundle } from "../server/bundle.mjs";
import { openDesks } from "../server/desks.mjs";
import { merge } from "../server/merge.mjs";
import { openRequests } from "../server/requests.mjs";
import { cleanUp, projectWith } from "./help.mjs";

const opened = []; after(() => { opened.forEach((r) => r.close()); cleanUp(); });
function open({ folder, project } = projectWith("sample"), builds) {
  const told = [], requests = openRequests(folder, (more) => told.push(more ?? {}), null, { desks: openDesks(folder), builds }), at = (f) => join(folder, f); opened.push(requests);
  /* The agent: it takes whatever is there, and waits again right away */
  const got = [], listen = () => requests.wait((item) => { got.push(item); listen(); });
  return { folder, project, told, requests, got, listen, read: (f) => readFileSync(at(f), "utf8"), at, write: (f, t) => writeFileSync(at(f), t) };
}
const finish = async (requests, id, words = "Done") => { const came = await requests.land(id); return came.error ? came : requests.done(id, { words }); };
const more = (item, name, text) => writeFileSync(join(item.desk, name), readFileSync(join(item.desk, name), "utf8") + text);

test("two changes in one file become one file with both, and the same lines are never decided by a program", () => {
  const base = "a\nb\nc\nd\ne\n";
  assert.deepEqual(merge(base, "A\nb\nc\nd\ne\n", "a\nb\nc\nd\nE\n"), { text: "A\nb\nc\nd\nE\n", clash: false });
  assert.deepEqual(merge(base, base, "a\nc\n"), { text: "a\nc\n", clash: false }); assert.deepEqual(merge(base, "x\nb\nc\nd\ne\n", "x\nb\nc\nd\ne\n").clash, false);
  const both = merge(base, "a\nB1\nc\nd\ne\n", "a\nB2\nc\nd\ne\n"); assert.equal(both.clash, true); assert.match(both.text, /<<<<<<< on the board now\nB1\n=======\nB2\n>>>>>>> your change/);
  assert.equal(merge(".a {}\n", ".a {}\n.b {}\n", ".a {}\n.c {}\n", { css: true }).text, ".a {}\n.b {}\n.c {}\n"); assert.equal(merge("x\n", "x\none\n", "x\ntwo\n").clash, true);
  assert.equal(merge('import a from "a"\nx\n', 'import a from "a"\nimport b from "b"\nx\n', 'import a from "a"\nimport c from "c"\nx\n').text, 'import a from "a"\nimport b from "b"\nimport c from "c"\nx\n');
});
test("what's asked in different conversations goes at the same time, and in one of them in order", async () => {
  const { requests, got, listen } = open(); listen();
  const one = requests.ask({ words: "One" }), next = requests.ask({ words: "After one" }), { id: chat } = requests.openChat(), two = requests.ask({ words: "Two", chat });
  assert.deepEqual(got.map((i) => i.id), [one.id, two.id]); assert.notEqual(got[0].desk, got[1].desk); assert.match(got[0].next, /wait again right away/);
  more(got[0], "screens/help.tsx", "// one\n"); assert.ok((await finish(requests, one.id)).ok); assert.deepEqual(got.map((i) => i.id), [one.id, two.id, next.id]); assert.ok(!existsSync(got[0].desk));
  assert.ok(requests.openChat().id); assert.match(requests.openChat().error, /3 at a time/); assert.match(requests.closeChat(chat).error, /still at work/);
});
test("nobody sees half a change, everybody's work stays, and each one can be undone alone", async () => {
  const { requests, got, listen, read, at } = open(), look = read("look.css"), help = read("screens/help.tsx"); listen();
  const one = requests.ask({ words: "One" }), two = requests.ask({ words: "Two", chat: requests.openChat().id }), [a, b] = got;
  more(a, "look.css", ".one { color: red; }\n"); more(b, "look.css", ".two { color: red; }\n"); more(b, "screens/help.tsx", "// two\n"); writeFileSync(join(b.desk, "photo.jpg"), "x"); rmSync(join(a.desk, "screens/pay.tsx"));
  assert.equal(read("look.css"), look);
  assert.deepEqual((await finish(requests, one.id)).files.sort(), ["look.css", "screens/pay.tsx"]); assert.deepEqual((await finish(requests, two.id)).files.sort(), ["look.css", "photo.jpg", "screens/help.tsx"]);
  assert.equal(read("look.css"), look + ".one { color: red; }\n.two { color: red; }\n"); assert.equal(read("photo.jpg"), "x"); assert.ok(!existsSync(at("screens/pay.tsx")));
  assert.ok(requests.undo(two.id).ok); assert.equal(read("look.css"), look + ".one { color: red; }\n"); assert.equal(read("screens/help.tsx"), help); assert.ok(requests.undo(one.id).ok); assert.equal(read("look.css"), look); assert.ok(existsSync(at("screens/pay.tsx")));
});
test("an older change is undone under a newer one, also while somebody is at work", async () => {
  const { requests, got, listen, read } = open(), was = read("screens/help.tsx"), lines = was.split("\n"); listen();
  const edit = (item, n, text) => { const f = join(item.desk, "screens/help.tsx"), now = readFileSync(f, "utf8").split("\n"); now.splice(n, 0, text); writeFileSync(f, now.join("\n")); };
  const one = requests.ask({ words: "One" }); edit(got[0], 1, "// one"); await finish(requests, one.id); const two = requests.ask({ words: "Two" }); edit(got[1], lines.length - 1, "// two"); await finish(requests, two.id);
  const three = requests.ask({ words: "Three" }); assert.ok(requests.undo(one.id).ok); assert.ok(!read("screens/help.tsx").includes("// one")); assert.ok(read("screens/help.tsx").includes("// two"));
  more(got[2], "screens/pay.tsx", "// three\n"); assert.deepEqual((await finish(requests, three.id)).files, ["screens/pay.tsx"]); assert.ok(!read("screens/help.tsx").includes("// one"), "what was undone doesn't come back from a desk");
});
test("the same lines twice: the second one gets both versions at the desk, and nothing comes to the board before one is made of them", async () => {
  const { requests, got, listen, read } = open(), was = read("screens/help.tsx"); listen();
  const one = requests.ask({ words: "One" }), two = requests.ask({ words: "Two", chat: requests.openChat().id }), first = (item, text) => { const f = join(item.desk, "screens/help.tsx"); writeFileSync(f, readFileSync(f, "utf8").replace(/^.*\n/, text)); };
  first(got[0], "/* one */\n"); first(got[1], "/* two */\n"); await finish(requests, one.id); const landed = read("screens/help.tsx");
  assert.match((await finish(requests, two.id)).error, /same place: screens\/help\.tsx/); assert.equal(read("screens/help.tsx"), landed); assert.match((await finish(requests, two.id)).error, /Both versions are still in/);
  const f = join(got[1].desk, "screens/help.tsx"); writeFileSync(f, readFileSync(f, "utf8").replace(/<{7}[^]*>{7}.*\n/, "/* one and two */\n")); assert.ok((await finish(requests, two.id)).ok);
  assert.match(read("screens/help.tsx"), /^\/\* one and two \*\/\n/); assert.match(requests.undo(one.id).error, /newer change/); assert.ok(requests.undo(two.id).ok); assert.equal(read("screens/help.tsx"), landed); assert.ok(requests.undo(one.id).ok); assert.equal(read("screens/help.tsx"), was);
});
test("what can't be shown together stays at the desk", async () => {
  let bad = true; const { requests, got, listen, read } = open(undefined, async () => { if (bad) throw new Error("screens/help.tsx:3: a mistake"); }), was = read("screens/help.tsx"); listen();
  const { id } = requests.ask({ words: "One" }); more(got[0], "screens/help.tsx", "// one\n"); assert.match((await finish(requests, id)).error, /isn't shown yet[^]*help\.tsx:3/); assert.equal(read("screens/help.tsx"), was); bad = false; assert.ok((await finish(requests, id)).ok);
});
test("one that waits can go to another Bojan, and a closed conversation makes room for a new one", async () => {
  const { requests, got, listen } = open(); listen(); const one = requests.ask({ words: "One" }), two = requests.ask({ words: "Two" }); assert.equal(got.length, 1);
  const { chat } = requests.toAnother(two.id); assert.deepEqual(got.map((i) => i.id), [one.id, two.id]); assert.equal(requests.state().chats.length, 2); assert.match(requests.toAnother(two.id).error, /isn't waiting/);
  more(got[1], "screens/help.tsx", "// x\n"); await finish(requests, two.id); assert.ok(requests.closeChat(chat).ok); assert.deepEqual(requests.state().items.map((i) => i.id), [one.id]); assert.match(requests.closeChat("c1").error, /stays/);
  requests.openChat(); assert.deepEqual(requests.state().chats.map((c) => c.place), [1, 2]);
});
test("Studio closed in the middle: the same desk is handed over again, and an agent that knows no desks still gets its change through", async () => {
  const mine = projectWith("sample"), first = open(mine); first.listen(); const { id } = first.requests.ask({ words: "One" }); more(first.got[0], "screens/help.tsx", "// one\n"); first.requests.close();
  const again = open(mine); again.listen(); assert.deepEqual([again.got[0].id, again.got[0].again, again.got[0].desk], [id, true, first.got[0].desk]); assert.deepEqual((await finish(again.requests, id)).files, ["screens/help.tsx"]);
  const two = again.requests.ask({ words: "Two" }); again.write("screens/pay.tsx", again.read("screens/pay.tsx") + "// right on the board\n"); assert.deepEqual((await finish(again.requests, two.id)).files, ["screens/pay.tsx"]); assert.ok(again.requests.undo(two.id).ok); assert.ok(!again.read("screens/pay.tsx").includes("right on"));
  const empty = again.requests.ask({ words: "Three" }); assert.match((await finish(again.requests, empty.id)).error, /Nothing changed at your desk/);
});
test("at a desk a screen looks as it does on the board, also in a project that hides its docs from git", async () => {
  const { requests, got, listen, folder, project } = open(projectWith("bisque")), css = async (f) => String((await bundle(f)).files.get("/built/app.css")); let board; listen();
  writeFileSync(join(folder, "screens/only-here.tsx"), 'export const a = "mt-[137px]"\n'); board = await css(folder); assert.match(board, /margin-top: 137px/); requests.ask({ words: "One" }); assert.equal(await css(got[0].desk), board); writeFileSync(join(project, ".gitignore"), "docs/\n"); assert.equal(await css(folder), board);
});

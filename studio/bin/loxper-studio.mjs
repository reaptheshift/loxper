#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { findApp, readApp, STUDIO } from "../server/app-folder.mjs";
import { callStudio } from "../server/agent.mjs";
import { keyFile } from "../server/http.mjs";
import { LOOK_FILE, readJson } from "../server/requests.mjs";

const HELP = `Loxper Studio: answer planning's questions with a tap, and see and shape every screen of an app before it's built.

  loxper-studio [folder]          open the app in this project (or in the folder). With no app: the sample
                                  one Studio for an app: when it's open already, this prints its link and ends

For the agent that draws:
  loxper-studio format            how an app's folder is written, and the parts there are
  loxper-studio check             does it build, does every screen open and fit, does every link lead where it says
  loxper-studio pictures [address …]   pictures of the screens, one file each, and one with all of them.
                                  loading/<address> is how that screen loads
                                  --device wide,desktop,laptop,side,tablet,large,phone   or all   --dark or --light   --to <folder>
                                  they are 1920, 1440, 1240, 991, 768, 486 and 360 wide. Without it: desktop and phone
                                  --press "<selector>"   after pressing it, for what opens. More than once: one after another
                                  --look '{"font":"id","color":"#hex"}'   as it would be in another look
  loxper-studio note <address> "…"     a note for the owner to say yes to.  --at "<selector>"  --name "Main button"
  loxper-studio notes             every note, with the owner's answers

For the build (after the yes, in a Next.js app):
  loxper-studio move              puts every screen into the app, with its links, its look and the made-up data. Again after a change in
                                  the design: only what changed moves, and a file somebody worked on is named, never written over
  loxper-studio compare [address …]    opens every screen here and in the running app (/design/…), on all seven sizes, light and dark:
                                  the same pixels and the same words, or it says which aren't
                                  --at http://localhost:3000   --device phone,desktop   --light or --dark   --to <folder> for the pictures
  loxper-studio connected         which screens still take the made-up data, and which have real data now
                                  --to apps/web   (move and connected) the app's folder, when it isn't the project's own

For the agent that listens:
  loxper-studio wait              waits until someone asks for something or confirms, prints it and ends
                                  a request has a desk: a copy of the app's folder where only this change is made. Wait again right away,
                                  because up to three conversations go at the same time. At a desk: check and pictures with --app <desk>
  loxper-studio say <id> "…"      what it's doing now
  loxper-studio done <id> "…"     finished, with a short answer: what changed at the desk comes to the board, when everything builds.
                                  When somebody else changed the same lines, both versions are in the file at the desk, and you make one
                                  --look '{"button":"key"}' changes the look, --only-words when nothing changed

For the agent that asks (planning's questions, docs/discovery/questions/):
  loxper-studio ask               opens the page of questions in the browser and keeps running.  --no-open only prints its link
  loxper-studio ask format        how a round of questions is written
  loxper-studio ask wait          waits for the answers, or until someone asks about a question, prints it and ends
  loxper-studio ask say "…"       what it's doing now, on the page
  loxper-studio ask show "…"      there's something to look at: the page shows the plan, the design or the tasks, with your sentence
  loxper-studio ask draws         the designer has started: the page says so, and doesn't open the design until you do
  loxper-studio ask done <id> "…" the answer to what someone asked
  loxper-studio ask close "…"     the last words on the page, and it ends
  loxper-studio ask voice         what speaking the answers needs on this computer
                                  --project <folder>   another project than this folder

The plan (every answer, the documents, the design, what's needed from the owner, and the build: a map, the tasks, and the button that starts it):
  loxper-studio plan              opens it where the project is now. It's the page of questions, so the same commands end it and listen to it

  --app <folder>   the app's folder, or a project that has one
  --port <number>  a port of your choice (otherwise the first free one from 4640 on)
  --version        which Studio this is`;

const { values: opt, positionals } = readOptions({ allowPositionals: true, options: { app: { type: "string" }, project: { type: "string" }, "no-open": { type: "boolean" }, port: { type: "string" }, look: { type: "string" }, press: { type: "string", multiple: true }, "only-words": { type: "boolean" }, device: { type: "string" }, dark: { type: "boolean" }, light: { type: "boolean" }, to: { type: "string" }, at: { type: "string" }, name: { type: "string" }, help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "v" } } });
/** A wrong option is said in words, with where the right ones are */
function readOptions(config) {
  try { return parseArgs(config); }
  catch (e) { console.error(`loxper-studio: ${e.message.split(". To specify")[0]}. See loxper-studio --help`); process.exit(1); }
}
if (opt.version) { console.log(readJson(path.join(STUDIO, "package.json"), {}).version); process.exit(0); }
const count = (app) => app.flows.reduce((n, f) => n + f.screens.length, 0);
/* What was chosen on the board counts too: that's how the screens look now */
const chosenIn = (folder) => readJson(path.join(folder, LOOK_FILE), {})?.changed ?? {};

const COMMANDS = {
  async format() { const { formatText } = await import("../server/format.mjs"); console.log(formatText()); },
  async check([asked]) {
    const folder = findApp(opt.app ?? asked), app = readApp(folder), { bundle } = await import("../server/bundle.mjs"), { findBrowser } = await import("../server/browser.mjs");
    await bundle(folder);
    const later = (await import("../server/coming.mjs")).comingIn(folder, app), left = later.length ? `\nNot drawn yet, ${later.length} of ${count(app)}: ${later.join(", ")}` : "";
    if (!findBrowser()) return console.log(`${app.name}: ${count(app)} screens, and everything builds. No screen was opened: there's no Chrome, Edge or Chromium here (LOXPER_BROWSER=<its program> names one).${left}`);
    const { tryScreens } = await import("../server/screens.mjs"), wrong = await tryScreens(folder, app, chosenIn(folder));
    if (wrong.length) throw new Error(`${wrong.length} things to fix:\n${wrong.map((w) => "  - " + w).join("\n")}`);
    console.log(`${app.name}: ${count(app)} screens open and fit on every size from 1920 to 360, and ${app.links?.length ?? 0} links lead where they say.${left}`);
  },
  async pictures(routes) {
    const folder = findApp(opt.app), app = readApp(folder), { pictures, SIZES } = await import("../server/screens.mjs"), to = path.resolve(opt.to ?? fs.mkdtempSync(path.join(os.tmpdir(), "loxper-studio-pictures-")));
    const { files, sheets } = await pictures(folder, app, { ...chosenIn(folder), ...JSON.parse(opt.look ?? "{}") }, { routes, to, press: opt.press, devices: opt.device === "all" ? Object.keys(SIZES) : (opt.device ?? "desktop,phone").split(","), dark: opt.dark ? true : opt.light ? false : undefined });
    console.log(`${files.join("\n")}${sheets.length ? `\n\nAll of them together:\n${sheets.join("\n")}` : ""}`);
  },
  async move() {
    const folder = findApp(opt.app), { moveApp } = await import("../server/move.mjs"), { projectOf } = await import("../server/app-folder.mjs"), root = projectOf(folder) ?? process.cwd(), project = path.resolve(root, opt.to ?? ".");
    const later = (await import("../server/coming.mjs")).comingIn(folder, readApp(folder)); if (later.length) throw new Error(`Nothing was moved. These screens aren't drawn yet: ${later.join(", ")}`);
    const did = moveApp(folder, readApp(folder), readJson(path.join(folder, LOOK_FILE), {}), project), list = (files) => files.map((f) => `  - ${f}`).join("\n");
    console.log(`${did.written.length} files moved${did.same.length ? `, ${did.same.length} are the same as before` : ""}.`);
    if (did.install.length) console.log(`\nInstall what they need:\n  pnpm add ${did.install.join(" ")}`);
    if (did.theirs.length) console.log(`\nSomebody worked on these, so they were left as they are. Bring the design's change in by hand:\n${list(did.theirs)}`);
    if (did.gone.length) console.log(`\nThe design doesn't have these any more:\n${list(did.gone)}`);
    console.log(`\nNow start the app and compare: loxper-studio compare --at http://localhost:3000`);
  },
  async compare(routes) {
    const folder = findApp(opt.app), { compare, report } = await import("../server/compare.mjs"), kept = readJson(path.join(folder, LOOK_FILE), {});
    const { looks, screens, found } = await compare(folder, readApp(folder), kept.confirmed ?? kept.changed ?? {}, { at: opt.at ?? "http://localhost:3000", routes, devices: opt.device && opt.device !== "all" ? opt.device.split(",") : undefined, dark: opt.dark ? true : opt.light ? false : undefined, to: opt.to && path.resolve(opt.to) });
    if (found.length) { const n = new Set(found.map((f) => f.route)).size; throw new Error(`${n} of ${screens} ${screens === 1 ? "screen isn't" : "screens aren't"} the design anymore (${looks} looks):\n${report(found)}`); }
    console.log(`${screens} ${screens === 1 ? "screen is" : "screens are"} the design, pixel for pixel and word for word (${looks} looks).`);
  },
  async connected() {
    const { connected } = await import("../server/compare.mjs"), { projectOf } = await import("../server/app-folder.mjs"), { all, waiting } = connected(path.resolve(projectOf(findApp(opt.app)) ?? process.cwd(), opt.to ?? "."));
    if (!all.length) throw new Error("No screens here yet. First: loxper-studio move");
    const list = (files) => files.map((f) => `  - src/${f}.tsx`).join("\n"), real = all.filter((f) => !waiting.includes(f));
    if (real.length) console.log(`Connected, ${real.length} of ${all.length}:\n${list(real)}`);
    if (waiting.length) console.log(`${real.length ? "\n" : ""}Still with made-up data, ${waiting.length} of ${all.length}:\n${list(waiting)}`);
  },
  async note([route, words]) {
    const folder = findApp(opt.app), { addNote } = await import("../server/notes.mjs"), made = addNote(folder, readApp(folder), "designer", { route, words, path: opt.at, name: opt.name });
    if (made.error) throw new Error(made.error);
    console.log(`Note ${made.id} is on ${route}.`);
  },
  async notes() { const folder = findApp(opt.app), { notesAsText } = await import("../server/notes.mjs"); console.log(notesAsText(folder, readApp(folder))); },
  async wait() { console.log(JSON.stringify(await callStudio(findApp(opt.app), "wait"), null, 2)); },
  async say([id, words]) { needsWords("say", id, words); await callStudio(findApp(opt.app), "say", { id, words }); },
  async done([id, words]) {
    needsWords("done", id, words);
    const { files } = await callStudio(findApp(opt.app), "done", { id, words, look: opt.look ? JSON.parse(opt.look) : null, onlyWords: opt["only-words"] });
    console.log(`Changed: ${files.join(", ") || "only the look"}`);
  },
  plan: () => COMMANDS.ask([], "?plan"),
  async ask([what = "", ...given], at = "") {
    const { askFolder, openInBrowser, startQuestions } = await import("../server/ask-server.mjs"), project = path.resolve(opt.project ?? "."), folder = askFolder(project);
    const call = (way, body) => callStudio(folder, way, body, "The questions aren't open. Open them: loxper-studio ask"), words = (n) => { if (!given[n]) throw new Error(`ask ${what} needs ${n ? "the id and " : ""}a sentence.`); return given[n]; };
    if (what === "format") return console.log((await import("../server/questions.mjs")).formatText());
    if (what === "voice") return console.log((await import("../server/voice.mjs")).voiceHelp());
    if (what === "wait") return console.log(JSON.stringify(await call("wait"), null, 2));
    if (what === "say" || what === "show") return void (await call(what, { words: words(0) }));
    if (what === "draws") return void (await call("draws"));
    if (what === "done") return void (await call("done", { words: words(1), id: given[0] }));
    if (what === "close") return void (await call("close", { words: given[0] }));
    if (what) throw new Error(`ask ${what} isn't a command. See loxper-studio --help`);
    const running = await call("here").then(() => readJson(keyFile(folder)), () => null), address = (port) => `http://127.0.0.1:${port}/${at}`;
    if (running) { if (!opt["no-open"]) openInBrowser(address(running.port)); return console.log(`The questions are open already: ${address(running.port)}`); }
    const page = await startQuestions(project, { port: Number(opt.port) || 0, onClosed: () => process.exit(0) });
    console.log(`${at ? "The plan" : "Planning's questions"}: ${page.address}${at}`); if (page.problem()) console.error(page.problem());
    if (!opt["no-open"]) openInBrowser(page.address + at);
    for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, page.close);
  },
  async open([asked]) {
    const folder = findApp(opt.app ?? asked), key = readJson(keyFile(folder), null);
    /* One Studio for an app. A second one would take the agent away from the page somebody has open */
    const there = key && (await callStudio(folder, "here").catch((e) => (e.message === "Not found" ? { version: "" } : null)));
    if (there) { const mine = readJson(path.join(STUDIO, "package.json"), {}).version; return console.log(`Loxper Studio is open already: http://127.0.0.1:${key.port}/${there.version === mine ? "" : `\nIt's an ${there.version ? `other version (${there.version}, this is ${mine})` : "older version"}. To get this one, stop that one first (process ${key.pid}) and start it again.`}`); }
    const { startServer } = await import("../server/server.mjs"), studio = await startServer(folder, { port: Number(opt.port) || 0 });
    console.log(`Loxper Studio: ${studio.address}${folder === path.join(STUDIO, "sample") ? "\nThere's no app here yet, so this is the sample." : ""}`);
    for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { studio.close(); process.exit(0); });
  },
};
const needsWords = (command, id, words) => { if (!id || !words) throw new Error(`${command} needs the request's id and a sentence.`); };

if (opt.help) console.log(HELP);
else (Object.hasOwn(COMMANDS, positionals[0] ?? "") ? COMMANDS[positionals.shift()] : COMMANDS.open)(positionals).catch((e) => { console.error(e.message); process.exit(1); });

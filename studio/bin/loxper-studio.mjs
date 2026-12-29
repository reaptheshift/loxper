#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { findApp, readApp, STUDIO } from "../server/app-folder.mjs";
import { callStudio } from "../server/agent.mjs";
import { LOOK_FILE, readJson } from "../server/requests.mjs";

const HELP = `Loxper Studio: see and shape every screen of an app before it's built.

  loxper-studio [folder]          open the app in this project (or in the folder). With no app: the sample

For the agent that draws:
  loxper-studio format            how an app's folder is written, and the parts there are
  loxper-studio check             does it build, does every screen open and fit, does every link lead where it says
  loxper-studio pictures [address …]   pictures of the screens, one file each, and one with all of them.
                                  loading/<address> is how that screen loads
                                  --device desktop,tablet,phone   --dark or --light   --to <folder>
                                  --press "<selector>"   after pressing it, for what opens. More than once: one after another
                                  --look '{"font":"id","color":"#hex"}'   as it would be in another look
  loxper-studio note <address> "…"     a note for the owner to say yes to.  --at "<selector>"  --name "Main button"
  loxper-studio notes             every note, with the owner's answers

For the agent that listens:
  loxper-studio wait              waits until someone asks for something or confirms, prints it and ends
  loxper-studio say <id> "…"      what it's doing now
  loxper-studio done <id> "…"     finished, with a short answer
                                  --look '{"button":"key"}' changes the look, --only-words when nothing changed

  --app <folder>   the app's folder, or a project that has one
  --port <number>  a port of your choice (otherwise the first free one from 4640 on)
  --version        which Studio this is`;

const { values: opt, positionals } = readOptions({ allowPositionals: true, options: { app: { type: "string" }, port: { type: "string" }, look: { type: "string" }, press: { type: "string", multiple: true }, "only-words": { type: "boolean" }, device: { type: "string" }, dark: { type: "boolean" }, light: { type: "boolean" }, to: { type: "string" }, at: { type: "string" }, name: { type: "string" }, help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "v" } } });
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
    if (!findBrowser()) return console.log(`${app.name}: ${count(app)} screens, and everything builds. No screen was opened: there's no Chrome, Edge or Chromium here (LOXPER_BROWSER=<its program> names one).`);
    const { tryScreens } = await import("../server/screens.mjs"), wrong = await tryScreens(folder, app, chosenIn(folder));
    if (wrong.length) throw new Error(`${wrong.length} things to fix:\n${wrong.map((w) => "  - " + w).join("\n")}`);
    console.log(`${app.name}: ${count(app)} screens open and fit on a computer and a phone, and ${app.links?.length ?? 0} links lead where they say.`);
  },
  async pictures(routes) {
    const folder = findApp(opt.app), app = readApp(folder), { pictures } = await import("../server/screens.mjs"), to = path.resolve(opt.to ?? fs.mkdtempSync(path.join(os.tmpdir(), "loxper-studio-pictures-")));
    const { files, sheets } = await pictures(folder, app, { ...chosenIn(folder), ...JSON.parse(opt.look ?? "{}") }, { routes, to, press: opt.press, devices: (opt.device ?? "desktop,phone").split(","), dark: opt.dark ? true : opt.light ? false : undefined });
    console.log(`${files.join("\n")}${sheets.length ? `\n\nAll of them together:\n${sheets.join("\n")}` : ""}`);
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
  async open([asked]) {
    const folder = findApp(opt.app ?? asked), { startServer } = await import("../server/server.mjs"), studio = await startServer(folder, { port: Number(opt.port) || 0 });
    console.log(`Loxper Studio: ${studio.address}${folder === path.join(STUDIO, "sample") ? "\nThere's no app here yet, so this is the sample." : ""}`);
    for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { studio.close(); process.exit(0); });
  },
};
const needsWords = (command, id, words) => { if (!id || !words) throw new Error(`${command} needs the request's id and a sentence.`); };

if (opt.help) console.log(HELP);
else (Object.hasOwn(COMMANDS, positionals[0] ?? "") ? COMMANDS[positionals.shift()] : COMMANDS.open)(positionals).catch((e) => { console.error(e.message); process.exit(1); });

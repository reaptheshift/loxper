/* From the plan wall somebody goes to the design or to the game. Whatever is open already for this project is used. Otherwise it's started here,
   and it ends together with this page's server. The game is only ever asked for its address: Studio knows nothing else about it */
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { IN_PROJECT, readApp } from "./app-folder.mjs";
import { findBrowser } from "./browser.mjs";
import { keyFile } from "./http.mjs";
import { LOOK_FILE, readJson, roomOf } from "./requests.mjs";

const get = (url) => new Promise((ok) => { const req = http.get(url, { timeout: 700 }, (res) => { let text = ""; res.setEncoding("utf8"); res.on("data", (c) => (text += c)); res.on("end", () => ok(text)); res.on("error", () => ok("")); }); req.on("timeout", () => req.destroy()); req.on("error", () => ok("")); });

export function openPlaces(project) {
  const launcher = path.join(project, ".claude", "tooling", "game.mjs"), folder = path.join(project, IN_PROJECT);
  let board = null, starting = null, child = null, game = null, taken = {};
  const boardNow = async () => { const key = readJson(keyFile(folder), null), at = key && `http://127.0.0.1:${key.port}/`; return at && (await get(at)).includes("<title>Loxper Studio") ? at : ""; };
  /* The first time it may have to be downloaded, so it gets some minutes */
  const startGame = () => new Promise((ok, no) => {
    let text = "", wrong = ""; const mine = (child = spawn(process.execPath, [launcher, "--root", project, "--json"], { cwd: project, stdio: ["ignore", "pipe", "pipe"] })), late = setTimeout(() => mine.kill(), 240000); late.unref();
    mine.stdout.on("data", (c) => { text += c; const line = text.split("\n").find((l) => l.startsWith("{") && l.endsWith("}")); if (line) try { clearTimeout(late); ok(JSON.parse(line).game); } catch { /* the rest of it is coming */ } });
    mine.stderr.on("data", (c) => (wrong = (wrong + c).slice(-600))); mine.on("error", no); mine.on("exit", () => { clearTimeout(late); child = game = null; no(new Error(wrong.trim() || "The game didn't start.")); });
  });
  return {
    async design() {
      if (!fs.existsSync(path.join(folder, "studio.json"))) throw new Error("There's no design here yet.");
      const now = await boardNow(); if (now) return now;
      starting ??= import("./server.mjs").then(({ startServer }) => startServer(folder, { quiet: true })).finally(() => (starting = null));
      return (board = await starting).address;
    },
    async game() {
      if (!fs.existsSync(launcher)) throw new Error("This project has no game.");
      game ??= startGame().catch((e) => { game = null; throw e; });
      const at = await game; if (!/^http:\/\/127\.0\.0\.1:\d+\//.test(at ?? "")) throw new Error("The game didn't say where it is.");
      return at;
    },
    /** The design's first screen as it is now, for its frame on the wall. A new one is taken only when `now` is another design. "" without a browser */
    picture(now) {
      if (taken.of === now) return taken.file;
      const file = (async () => {
        if (!findBrowser()) return "";
        const app = readApp(folder), { pictures } = await import("./screens.mjs");
        return (await pictures(folder, app, readJson(path.join(folder, LOOK_FILE), {})?.changed ?? {}, { routes: [app.home], devices: ["desktop"], dark: false, to: path.join(roomOf(folder), "wall") })).files[0];
      })().catch(() => "");
      taken = { of: now, file }; return file;
    },
    close() { board?.close(); child?.kill(); },
  };
}

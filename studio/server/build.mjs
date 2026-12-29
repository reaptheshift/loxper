/* The build, started from the page. It's a session of Claude Code on its own, in the project's folder: it goes on when this page or the terminal is closed,
   and anybody can walk in on it (claude attach). Studio starts it, looks at how it's doing, and opens a window to it. What it builds, and in which
   order, is the workflow's /autopilot */
import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { readJson, roomOf } from "./requests.mjs";

const WINDOWS = process.platform === "win32", EVERY = Number(process.env.LOXPER_CLAUDE_EVERY) || 8000;
/* Without this the session would build in a copy of its own on another branch. /autopilot keeps its robots apart itself */
const SETTINGS = { worktree: { bgIsolation: "none" } };
/* It's started in auto mode, whatever the person's own setting is: nobody sits next to a build to press yes (the owner, 2026-12-29). What the project's
   settings.json denies or asks about still holds. Never bypassPermissions */
/* What a session that started Studio left behind says who that session is, not who this one is */
export const clean = () => Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(CLAUDECODE|CLAUDE_PID|CLAUDE_CODE_(ENTRYPOINT|SESSION_ID|CHILD_SESSION|SSE_PORT|MESSAGING_\w+|SESSION_ATTENDED|EXECPATH))$/.test(name)));
const plainText = (s) => s.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "").trim();
/* On Windows the program can be a .cmd file, which starts only through cmd.exe. Everything we give it is ours: no words of anybody go in */
export const quoted = (arg) => (WINDOWS && /[^\w@+=:,./\\-]/.test(arg) ? `"${arg.replace(/"/g, '""')}"` : arg);
const run = (program, args, cwd, ms) => new Promise((ok) => { execFile(WINDOWS ? quoted(program) : program, args.map(quoted), { cwd, timeout: ms, env: clean(), shell: WINDOWS, windowsHide: true, maxBuffer: 4e6 }, (e, out, wrong) => ok({ code: e ? (e.code ?? 1) : 0, out: plainText(String(out)), wrong: plainText(String(wrong)) })); });

export const SCOPE = /^(all|M\d{2,})$/;
export function openBuild(project, folder, tell) {
  const PROGRAM = process.env.LOXPER_CLAUDE || "claude", root = path.resolve(project), room = roomOf(folder), kept = path.join(room, "build.json");
  let now = readJson(kept, null), is = "", waits = "", there = null, busy = false, clock = 0, over = false;
  const keep = () => { fs.mkdirSync(room, { recursive: true, mode: 0o700 }); fs.writeFileSync(kept, JSON.stringify(now)); };
  /** is: "" nothing was started here, "starts", "works", "waits" for the person, or "over". can: is Claude Code on this computer */
  const state = () => ({ is, waits, id: now?.id ?? "", can: there !== false });
  const set = (a, b = "") => { if (a === is && b === waits) return; [is, waits] = [a, b]; tell(); };
  async function look() {
    if (over || !now || busy) return; busy = true;
    const got = await run(PROGRAM, ["agents", "--json", "--all", "--cwd", root], root, 20000); busy = false; if (over) return;
    let one; try { one = JSON.parse(got.out).find((s) => s.id === now.id); } catch { return; }
    set(!one || ["stopped", "failed", "done"].includes(one.state) ? "over" : one.status === "waiting" || one.state === "blocked" ? "waits" : "works", one?.waitingFor ?? "");
  }
  const begin = () => { clearInterval(clock); clock = setInterval(look, EVERY); clock.unref(); look(); };
  run(PROGRAM, ["--version"], root, 20000).then(({ code }) => { there = !code; if (!there && !over) tell(); });
  if (now) begin();
  return {
    state, look,
    async start(scope) {
      if (!SCOPE.test(scope)) throw new Error("Nothing like that can be built.");
      if (["starts", "works", "waits"].includes(is)) throw new Error("It's being built already.");
      if (!fs.existsSync(path.join(root, ".claude", "commands", "autopilot.md"))) throw new Error("This project doesn't have Loxper's /autopilot.");
      const git = await run("git", ["status", "--porcelain"], root, 20000);
      if (git.code) throw new Error("This project isn't in git yet. Ask your agent to set it up.");
      if (git.out) throw new Error("Some changes aren't saved in git yet. Tell your agent: “Commit everything.” Then start it again.");
      set("starts");
      const settings = path.join(room, "build-settings.json"); fs.mkdirSync(room, { recursive: true, mode: 0o700 }); fs.writeFileSync(settings, JSON.stringify(SETTINGS));
      const got = await run(PROGRAM, ["--bg", "-n", `${path.basename(root).replace(/[^\w .-]/g, "") || "project"}: the build`, "--permission-mode", "auto", "--settings", settings, `/autopilot ${scope}`], root, 60000), id = got.out.match(/backgrounded · ([0-9a-f]{6,})/)?.[1];
      if (!id) { set(""); throw new Error((got.wrong || got.out).split("\n").filter(Boolean).slice(0, 2).join(" ").slice(0, 300) || "Claude Code didn't start."); }
      now = { id, scope, at: new Date().toISOString() }; keep(); is = "works"; waits = ""; begin(); tell();
      return { ok: true };
    },
    /** A window of the terminal with the session in it */
    async open() {
      if (!now) throw new Error("Nothing is being built from here.");
      if (process.platform === "darwin") {
        const file = path.join(room, "the-build.command"), safe = (s) => `'${s.replace(/'/g, `'\\''`)}'`;
        fs.writeFileSync(file, `#!/bin/sh\ncd ${safe(root)} && exec ${safe(PROGRAM)} attach ${now.id}\n`, { mode: 0o700 }); fs.chmodSync(file, 0o700);
        const got = await run("open", [file], root, 10000); if (got.code) throw new Error("The terminal didn't open. Use the command instead.");
      } else if (WINDOWS) spawn("cmd.exe", ["/c", "start", "cmd.exe", "/k", PROGRAM, "attach", now.id], { cwd: root, env: clean(), detached: true, stdio: "ignore" }).unref();
      else throw new Error("Open a terminal and use the command.");
      return { ok: true };
    },
    close() { over = true; clearInterval(clock); },
  };
}

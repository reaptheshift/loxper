/* The browser that's already on this computer (Chrome, Edge or Chromium), without a window. The designer sees its own screens with it, and
   every link is pressed. It's spoken to over a pipe, in the browser's own protocol, so no package is needed */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const HOME = os.homedir(), WIN = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean);
const PLACES = {
  darwin: ["Google Chrome", "Microsoft Edge", "Chromium", "Brave Browser", "Google Chrome Canary"].flatMap((n) => ["/Applications", path.join(HOME, "Applications")].map((at) => `${at}/${n}.app/Contents/MacOS/${n}`)),
  win32: WIN.flatMap((at) => ["Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe", "BraveSoftware/Brave-Browser/Application/brave.exe"].map((n) => path.join(at, n))),
};
const LINUX = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "brave-browser"];
export function findBrowser() {
  const own = process.env.LOXPER_BROWSER;
  if (own) return fs.existsSync(own) ? own : null;
  const places = PLACES[process.platform] ?? (process.env.PATH ?? "").split(path.delimiter).filter(path.isAbsolute).flatMap((at) => LINUX.map((n) => path.join(at, n)));
  return places.find((p) => fs.existsSync(p)) ?? null;
}

const TOO_LONG = 20000, TO_START = 60000; // the first tab waits for the whole browser, and that can be slow the first time
export async function openBrowser() {
  const program = findBrowser();
  if (!program) throw new Error("No Chrome, Edge or Chromium was found on this computer. LOXPER_BROWSER=<its program> names one.");
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "loxper-studio-browser-"));
  const child = spawn(program, ["--headless=new", "--remote-debugging-pipe", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-sync", "--mute-audio", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--hide-scrollbars", "--force-color-profile=srgb", "about:blank"], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  const [, , , to, from] = child.stdio, waiting = new Map(), hearers = new Set();
  let n = 0, left = "", closed = false;
  const end = (why) => { closed = true; for (const { no } of waiting.values()) no(new Error(why)); waiting.clear(); };
  child.on("error", (e) => end(`The browser didn't start: ${e.message}`)); child.on("exit", () => end("The browser closed.")); to.on("error", () => {});
  from.setEncoding("utf8");
  from.on("data", (part) => {
    const all = (left + part).split("\0"); left = all.pop();
    for (const one of all) {
      const m = JSON.parse(one), asked = waiting.get(m.id);
      if (!asked) { hearers.forEach((run) => run(m)); continue; }
      waiting.delete(m.id); clearTimeout(asked.late); m.error ? asked.no(new Error(m.error.message)) : asked.ok(m.result);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    if (closed) return no(new Error("The browser closed."));
    const id = ++n, late = setTimeout(() => { waiting.delete(id); no(new Error(`${method} took too long`)); }, method === "Target.createTarget" ? TO_START : TOO_LONG);
    waiting.set(id, { ok, no, late }); to.write(JSON.stringify({ id, method, params, sessionId }) + "\0");
  });

  /** One tab of this size, in a window of its own: a tab behind another one draws nothing. mistakes: what its scripts complained about */
  async function tab({ width, height, dark = false, calm = true, first = "" }) {
    let is = { tall: height, wide: width };
    const { targetId } = await send("Target.createTarget", { url: "about:blank", newWindow: true }), { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const say = (method, params) => send(method, params, sessionId), mistakes = [];
    const hear = (m) => {
      if (m.sessionId !== sessionId) return;
      if (m.method === "Runtime.exceptionThrown") mistakes.push((m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).split("\n")[0]);
      if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") mistakes.push(m.params.args.map((a) => a.value ?? a.description ?? "").join(" ").split("\n")[0].slice(0, 300));
    };
    hearers.add(hear);
    await Promise.all([say("Page.enable"), say("Runtime.enable"), say("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }), say("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }, { name: "prefers-reduced-motion", value: calm ? "reduce" : "no-preference" }] })]);
    /* Before anything of the page itself */
    if (first) await say("Page.addScriptToEvaluateOnNewDocument", { source: first });
    const run = async (code) => { const r = await say("Runtime.evaluate", { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).split("\n")[0]); return r.result.value; };
    /* Asked again and again until it's true. A page that's still coming has no answer yet */
    const until = async (code, time = 8000) => { for (const end = Date.now() + time; Date.now() < end; await new Promise((r) => setTimeout(r, 60))) { const yes = await run(code).catch(() => null); if (yes) return yes; } return null; };
    return {
      mistakes, run, until,
      go: (url) => say("Page.navigate", { url }),
      resize: (tall, wide = width) => { is = { tall: Math.min(tall, 16000), wide }; return say("Emulation.setDeviceMetricsOverride", { width: wide, height: is.tall, deviceScaleFactor: 1, mobile: false }); },
      async press(x, y) { for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) await say("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1 }); },
      async picture(file, tall = height, wide = width, kind = { format: "png" }, scale = 1) {
        /* Beyond the window only when it has to be: for that Chrome lays the page out once more, and now and then a list in it jumps back to its top */
        const { data } = await say("Page.captureScreenshot", { ...kind, captureBeyondViewport: Math.min(tall, 16000) > is.tall || wide > is.wide, clip: { x: 0, y: 0, width: wide, height: Math.min(tall, 16000), scale } });
        const bytes = Buffer.from(data, "base64");
        if (file) fs.writeFileSync(file, bytes);
        return bytes;
      },
      close: () => { hearers.delete(hear); return send("Target.closeTarget", { targetId }).catch(() => {}); },
    };
  }
  const gone = () => child.exitCode !== null || child.signalCode !== null;
  const waitForExit = (time) => gone() || new Promise((r) => { const late = setTimeout(r, time); child.once("exit", () => { clearTimeout(late); r(); }); });
  const close = async () => {
    send("Browser.close").catch(() => {});
    await waitForExit(4000);
    if (!gone()) { child.kill("SIGKILL"); await waitForExit(2000); }
    /* The profile was made above, for this run only. Its helpers can still be writing a moment after the browser is gone, and a leftover in the
       temporary folder is never a reason to call a good result failed */
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }); } catch {}
  };
  /* When Studio itself ends there's no time to ask */
  const kill = () => { if (!gone()) child.kill("SIGKILL"); try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} };
  return { tab, close, kill, gone };
}
/** The same work for every one in the list, some at a time: fewer on a small computer, where more only wait for each other */
export async function each(list, work, atOnce = Math.min(5, Math.max(2, os.availableParallelism()))) {
  const left = [...list.entries()], out = [];
  await Promise.all(Array.from({ length: Math.min(atOnce, list.length) }, async () => { while (left.length) { const [i, one] = left.shift(); out[i] = await work(one); } }));
  return out;
}

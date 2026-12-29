// The moving picture at the top of the READMEs (workflow/assets/loxper.webp): the real game and the real Studio, one shot
// after the other. The game's clock is moved by hand, so every picture is exactly one step later than the last.
// Run: pnpm film, or node scripts/make-film.mjs [--only build,finish] [--to <folder>] [--out <file>]   (needs Chrome, ffmpeg and img2webp)
import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs, promisify } from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const from = (file) => import(pathToFileURL(path.join(ROOT, file)));
const { openBrowser, each } = await from("studio/server/browser.mjs");
const art = await from("game/app/world-art.js");

const { values: opt } = parseArgs({ options: { only: { type: "string" }, to: { type: "string" }, out: { type: "string" } } });
const TO = path.resolve(opt.to ?? fs.mkdtempSync(path.join(os.tmpdir(), "loxper-film-")));
const FPS = 15, W = 1280, H = 720, wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- what runs in the game's page

const CAMERA = `(() => {
  let queue = [], now = performance.now();
  window.requestAnimationFrame = (run) => queue.push(run);
  const { app, play, folk } = loxperWorld, canvas = document.getElementById("world-canvas");
  const film = window.film = {
    ready: () => queue.length > 0, // the game's own next step is in our hands
    clear: null, // the parts of the bars that aren't in the picture: [x, y, w, h], or "all"
    veil: false, // what's cleared gets the dark that's beside it
    each: null,  // what happens before every step
    step(dt = 1 / ${FPS}) {
      for (let left = dt; left > 1e-6; left -= 0.05) {
        film.each?.();
        const way = app.journey;
        if (way && !way.bare) { const all = way.drawables; Object.assign(way, { bare: true, drawables: (t) => all(t).filter((d) => !String(d.key).startsWith("trip:keys:")) }); } // no hints about the keys
        app.notes = [];
        now += Math.min(0.05, left) * 1000;
        const runs = queue; queue = [];
        for (const run of runs) run(now);
      }
    },
    shoot(dt) { film.step(dt); return canvas.toDataURL("image/png").split(",")[1]; },
    /** Every piece flies to its place, from the bay and out of the owner's hands, the lowest first */
    build(after, apart) {
      const { site } = app.world, { cut } = play;
      const x = site.build.x + Math.round((site.build.w - cut.w) / 2), y = site.build.y + site.build.h - cut.h;
      const order = [...cut.pieces.values()].sort((a, b) => b.cy - a.cy || a.cx - b.cx), began = app.t + after;
      let sent = 0;
      film.each = () => {
        while (sent < order.length && app.t >= began + sent * apart) {
          const p = order[sent++], to = { x: x + p.cx, y: y + p.cy };
          const from = sent % 2 ? { x: site.x + site.w - 50, y: site.y + site.h - 40 } : { x: app.player.x, y: app.player.y - 30 };
          play.flights.push({ taskId: p.taskId, from, to, born: app.t, life: 0.45, done() {
            play.save.placed[p.taskId] = "";
            for (const [dx, dy] of [[0, 0], [-p.w / 3, p.h / 4], [p.w / 3, -p.h / 4]]) app.fx.push({ kind: "spark", x: Math.round(to.x + dx), y: Math.round(to.y + dy), color: "#ffcf4d", life: 0.6, born: app.t });
          } });
        }
      };
    },
    /** The last piece is in: the banner, everybody cheers, and rockets over the build */
    finish(life) {
      const { site } = app.world, foot = site.y + site.h, people = folk.town().people.filter((p) => !p.held).slice(0, 24);
      people.forEach((p, i) => Object.assign(p, { x: site.x + 34 + (i % 12) * 25 + (i > 11 ? 12 : 0) + ((i * 5) % 7), y: foot - (i > 11 ? 14 : 34) + ((i * 7) % 5) }));
      play.cheerUntil = app.t + 9;
      app.banner = { title: app.blueprint.name, sub: "every piece is in place", born: app.t, life };
      const began = app.t; let lit = 0;
      film.each = () => {
        for (const p of people) if (p.state !== "cheer") Object.assign(p, { state: "cheer", dir: "down", since: folk.town().t, until: folk.town().t + 9 });
        while (app.t > began + lit * 0.13) {
          const x = site.x + 40 + ((lit * 97) % 300), y = site.y + 22 + ((lit * 53) % 66), color = ["#ffcf4d", "#ff5fa2", "#6ff0dc", "#4ade80", "#a78bfa"][lit++ % 5];
          for (const [dx, dy] of [[0, 0], [-7, -4], [7, -3], [-5, 6], [6, 5]]) app.fx.push({ kind: "spark", x: x + dx, y: y + dy, color, life: 0.7, born: app.t });
          app.fx.push({ kind: "ping", x, y, color, life: 0.8, born: app.t });
        }
      };
    },
  };
  const put = CanvasRenderingContext2D.prototype.putImageData;
  CanvasRenderingContext2D.prototype.putImageData = function (image, ...at) {
    if (image.width === canvas.width && image.height === canvas.height && film.clear) {
      const px = new Uint32Array(image.data.buffer), w = image.width, h = image.height;
      const clear = (x, y, cw, ch) => { for (let r = Math.max(0, y); r < Math.min(h, y + ch); r += 1) px.fill(film.veil ? px[r * w + 2] : 0, r * w + Math.max(0, x), r * w + Math.min(w, x + cw)); };
      if (film.clear === "all") px.fill(0);
      else for (const part of [[0, 0, w, 1], [0, h - 1, w, 1], [0, 0, 1, h], [w - 1, 0, 1, h], ...film.clear]) clear(...part);
    }
    return put.call(this, image, ...at);
  };
})()`;
const BARS = "[[0,0,427,33],[0,150,427,90]]";

// ---------------------------------------------------------------- the shots

const DEMO = "mode=demo&nocard=1&nosound=1&howto=off&notitle&build=locomotive";
const site = (more) => `${DEMO}&home=neon&at=site&hour=21&ff=6000&folk=160${more}`;
const TITLE = "title&home=neon&build=locomotive&hour=21&nosound=1";
/** On the way: long enough after the start that the hints about the keys are gone */
const trip = (home, route, seconds, skip, hour = 20) => ({ q: `${DEMO}&biome=${home}&hour=${hour}`, async play(t) {
  await t.run(`film.clear = "all"; film.step(0.5);
    (() => { const { app, goTo } = loxperWorld, way = app.world.exits.find((e) => e.route === ${JSON.stringify(route)}); goTo(way.to, null, { legs: [{ route: way.route, from: app.world.biome, to: way.to }], full: true }); })();
    film.step(${skip})`);
  await t.film(seconds);
} });
/** A walk in another place */
const walk = (place, key, seconds, hour) => ({ q: `${DEMO}&biome=${place}&hour=${hour}`, async play(t) {
  await t.run(`film.clear = "all"; film.step(1); loxperWorld.app.keys.add(${JSON.stringify(key)}); film.step(0.3)`);
  await t.film(seconds);
} });

const SHOTS = {
  title: { q: TITLE, async play(t) { await t.run("film.step(1.4)"); await t.film(1); } },
  build: { q: site(""), async play(t) {
    await t.run(`film.clear = "all"; film.step(2); film.build(0.2, 0.12)`);
    await t.film(3.9);
  } },
  finish: { q: site("&placed=all"), async play(t) {
    await t.run(`film.clear = ${BARS}; film.step(1); film.finish(1.35)`);
    await t.film(2.6);
  } },
  train: trip("neon", "night-train", 0.94, 6),
  rocket: trip("neon", "rocket", 0.94, 6),
  sea: trip("harbor", "warm-sea", 0.94, 5),
  orbit: walk("orbit", "ArrowRight", 0.47, 12),
  snow: walk("snow", "ArrowLeft", 0.47, 17),
  sand: walk("sand", "ArrowRight", 0.47, 10),
  cave: walk("cave", "ArrowRight", 0.47, 12),
  studio: { studio: true, async play(t) {
    const see = (n) => t.film(n / FPS), color = async (value, n) => { await t.run(`film.change({ color: "${value}" })`); await wait(700); await see(n); };
    await see(9);
    await t.run(`(async () => {
      document.querySelector('[data-do="hello:2"]').click(); document.querySelector("[data-do=begin]").click();
      const [c, f, s, l] = await Promise.all(["camera", "frames", "state", "live"].map((name) => import("/" + name + ".js")));
      const first = f.frameOf(s.app.home) ?? f.frames[0], ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);
      const settled = (ms) => new Promise((r) => setTimeout(r, ms));
      window.film = {
        change: s.change, full: () => l.fullScreen(true),
        /** The first screen with its corner here, this close. What the board really shows is measured, because its rows move when it's still */
        async at(z, left, top) {
          c.move({ ...c.cam, z });
          for (let i = 0; i < 3; i += 1) { await settled(350); const r = first.el.querySelector(".paper").getBoundingClientRect(); c.move({ z, x: c.cam.x + left - r.left, y: c.cam.y + top - r.top }); }
          await settled(350); return { ...c.cam };
        },
        between: (from, to, k) => { const m = ease(k), z = from.z * (to.z / from.z) ** m, part = (z - from.z) / (to.z - from.z); c.move({ z, x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part }); },
      };
      document.head.append(Object.assign(document.createElement("style"), { textContent: ".zoom, .exit { visibility: hidden !important }" }));
      await film.at(0.43, 294, 120);
    })()`);
    await see(5); await color("#1f6b57", 5); await color("#4a4fb5", 5);
    await t.run(`(async () => { film.full(); await new Promise((r) => setTimeout(r, 800)); film.near = await film.at(0.6, 60, 80); film.far = await film.at(0.235, 40, 70); film.between(film.near, film.far, 0); })()`); await wait(500);
    await see(3);
    for (let i = 1; i <= 14; i += 1) { await t.run(`film.between(film.near, film.far, ${i / 14})`); await wait(40); await see(1); }
    await wait(500);
    await see(2); await color("#b4552d", 6); await color("#1f6b57", 6); await color("#b0304c", 8);
  } },
  end: { q: TITLE, async play(t) { await t.run("film.veil = true; film.clear = [[4,138,423,102]]; film.step(3)"); await t.film(1.7); } },
};

// ---------------------------------------------------------------- filming

const scratch = path.join(TO, "home");
fs.mkdirSync(scratch, { recursive: true });
const started = [];
function start(args, env, port) {
  const child = spawn(process.execPath, args, { cwd: ROOT, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  started.push(child);
  return new Promise((ok, no) => {
    let out = "";
    const hear = (d) => { out += d; const m = /127\.0\.0\.1:(\d+)|localhost:(\d+)/.exec(out); if (m) ok(`http://127.0.0.1:${m[1] ?? m[2]}`); };
    child.stdout.on("data", hear); child.stderr.on("data", hear);
    child.on("exit", () => no(new Error(`It ended: ${out}`)));
  });
}

// ---------------------------------------------------------------- the words, in the game's own letters

const WORDS = {
  build: "Every finished task is a piece",
  train: "Travel to nine worlds", rocket: "Travel to nine worlds", sea: "Travel to nine worlds", orbit: "Travel to nine worlds", snow: "Travel to nine worlds", sand: "Travel to nine worlds", cave: "Travel to nine worlds",
  studio: "Studio: every screen, before it's built",
};
function caption(name, file) {
  const s = art.gridSurface(427, 240), middle = (words, y, color, options) => art.text(s, words, Math.round((427 - art.textWidth(words, options?.font)) / 2), y, color, options);
  if (name === "end") {
    const command = "npx create-loxper@latest", w = art.textWidth(command) * 2, big = art.gridSurface(w / 2, 10);
    art.text(big, command, 0, 1, "#fff1a8");
    const x = Math.round((427 - w) / 2), y = 152;
    art.box(s, x - 12, y - 7, w + 24, 32, "#16121f", "#ffcf4d");
    for (let py = 0; py < 10; py += 1) for (let px = 0; px < w / 2; px += 1) { const c = big.get(px, py); if (c) s.rect(x + px * 2, y + py * 2, 2, 2, c); }
    middle("Spec-driven agentic development", 192, "#c9bbe6", { shadow: "#16121f" });
  } else if (WORDS[name]) {
    const w = art.textWidth(WORDS[name]);
    art.box(s, Math.round((427 - w) / 2) - 9, 215, w + 18, 17, "#16121f", "#ffcf4d");
    middle(WORDS[name], 220, "#fff1a8");
  }
  fs.writeFileSync(file, s.toPNG(3));
}

/** The shots one after the other: the game's pixels three times as big, the words on top */
async function join() {
  const run = promisify(execFile), all = path.join(TO, "all"), parts = Object.keys(SHOTS).filter((name) => fs.existsSync(path.join(TO, name)));
  fs.rmSync(all, { recursive: true, force: true }); fs.mkdirSync(all);
  await each(parts, async (name) => {
    const words = path.join(TO, `${name}-words.png`);
    caption(name, words);
    await run("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(TO, name, "%04d.png"), "-i", words, "-filter_complex",
      `[0]${SHOTS[name].studio ? "" : "scale=1281:720:flags=neighbor,"}crop=${W}:${H}:0:0,format=rgb24[a];[1]crop=${W}:${H}:0:0[b];[a][b]overlay=format=rgb,format=rgb24`, path.join(all, `${String(parts.indexOf(name)).padStart(2, "0")}-${name}-%04d.png`)]);
  }, 4);
  const files = fs.readdirSync(all).sort();
  console.log(`${files.length} pictures, ${(files.length / FPS).toFixed(1)} s: ${all}`);
  // the game's pixels are kept exactly as they are (it's smaller, too), Studio's screens like a photograph
  const order = files.flatMap((f) => [...(f.includes("-studio-") ? ["-lossy", "-q", "82"] : ["-lossless"]), "-d", String(Math.round(1000 / FPS)), path.join(all, f)]);
  const film = path.resolve(opt.out ?? path.join(TO, "loxper.webp"));
  await run("img2webp", ["-loop", "0", "-m", "4", ...order, "-o", film], { maxBuffer: 1e8 });
  console.log(`${film}: ${(fs.statSync(film).size / 1e6).toFixed(1)} MB`);
}

const wanted = (opt.only ?? Object.keys(SHOTS).join(",")).split(",");
try {
  const game = await start([path.join(ROOT, "game/app/server.mjs"), "--example", "--port", "24871"], { LOXPER_BUILDS: path.join(scratch, "builds"), LOXPER_MUSIC: path.join(scratch, "music") });
  // Studio keeps what's chosen in the app's folder, so it gets a copy of its sample
  const sample = path.join(scratch, "stalls");
  fs.cpSync(path.join(ROOT, "studio/sample"), sample, { recursive: true });
  const board = wanted.includes("studio") && await start([path.join(ROOT, "studio/bin/loxper-studio.mjs"), "--app", sample, "--port", "24872"], {});
  // a browser of its own for each: only the tab in front is drawn
  await each(wanted, async (name) => {
    const shot = SHOTS[name], folder = path.join(TO, name), browser = await openBrowser();
    try {
    fs.rmSync(folder, { recursive: true, force: true }); fs.mkdirSync(folder, { recursive: true });
    const t = await browser.tab({ width: W, height: H, calm: false });
    let n = 0;
    t.film = async (seconds) => { for (let i = 0; i < Math.round(seconds * FPS); i += 1) {
      const file = path.join(folder, `${String(n++).padStart(4, "0")}.png`);
      if (shot.studio) await t.picture(file); else fs.writeFileSync(file, Buffer.from(await t.run("film.shoot()"), "base64"));
    } };
    await t.go(shot.studio ? board : `${game}/world?${shot.q}`);
    if (shot.studio) { if (!(await t.until("!!window.studio && document.querySelectorAll('iframe').length > 0", 30000))) throw new Error("Studio didn't open"); }
    else if (!(await t.until("!!window.loxperWorld?.app?.world && !!loxperWorld.app.player", 20000))) throw new Error(`${name}: the world didn't open`);
    await wait(1200);
    if (!shot.studio) await t.run(CAMERA);
    if (!shot.studio && !(await t.until("film.ready()"))) throw new Error(`${name}: the game stands still`);
    await shot.play(t);
    console.log(`${name}: ${n} pictures${t.mistakes.length ? `, and it complained: ${t.mistakes[0]}` : ""}`);
    } catch (e) { console.error(`${name}: ${e.message}`); process.exitCode = 1; } finally { await browser.close(); }
  }, 3);
} finally { for (const child of started) { child.removeAllListeners("exit"); child.kill(); } }
await join();

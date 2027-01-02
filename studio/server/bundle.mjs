/* Turns the app's folder into one script and one style file, kept in memory. "@/…" is looked up in the app's folder first and then among
   Studio's parts, so an app can bring its own version of any part */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import esbuild from "esbuild";
import { STUDIO } from "./app-folder.mjs";

const PARTS = path.join(STUDIO, "parts"), require = createRequire(import.meta.url);
const ENDINGS = ["", ".tsx", ".ts", ".mjs", ".js", ".json", "/index.tsx", "/index.ts"];
const isFile = (f) => fs.statSync(f, { throwIfNoEntry: false })?.isFile();

const names = (folder) => ({
  name: "studio-names",
  setup(build) {
    build.onResolve({ filter: /^@\// }, ({ path: asked }) => {
      for (const root of [folder, PARTS]) for (const end of ENDINGS) { const file = path.join(root, asked.slice(2) + end); if (isFile(file)) return { path: file }; }
      return { errors: [{ text: `There's no ${asked}, neither in the app's folder nor among the parts` }] };
    });
    /* An app in somebody's project has no packages of its own yet: React and the rest are Studio's */
    build.onResolve({ filter: /^[^./@]|^@[^/]/ }, ({ path: asked, kind, importer, pluginData }) => {
      if (pluginData === "asked" || kind === "entry-point" || path.isAbsolute(asked) || importer.includes("node_modules")) return;
      return build.resolve(asked, { kind, resolveDir: STUDIO, pluginData: "asked" });
    });
  },
});

/* files: what a browser asks for. uses: which of Studio's parts the app really has in it, by their files. reach: every file of the app a
   file brings in, itself too */
export async function bundle(folder) {
  const [script, style] = await Promise.all([bundleScript(folder), bundleStyle(folder)]);
  return { files: new Map([...script.files, ...style]), uses: script.uses, reach: script.reach };
}

async function bundleScript(folder) {
  const built = await esbuild.build({
    stdin: { contents: `import { start } from ${JSON.stringify(path.join(STUDIO, "frame", "start.tsx"))};\nimport * as app from "@/app";\nstart(app);`, resolveDir: STUDIO, loader: "tsx" },
    bundle: true, write: false, metafile: true, absWorkingDir: STUDIO, outdir: "/built", entryNames: "app", assetNames: "[name]-[hash]", publicPath: "/built", format: "iife", target: "es2022", jsx: "automatic", minify: true, legalComments: "none", logLevel: "silent",
    define: { "process.env.NODE_ENV": '"production"' },
    loader: { ".jpg": "file", ".png": "file", ".webp": "file", ".svg": "file", ".woff2": "file" },
    plugins: [names(folder)],
  }).catch((e) => { throw new Error((e.errors ?? []).map((x) => `${x.location ? `${path.relative(folder, path.resolve(STUDIO, x.location.file)).split(path.sep).join("/")}:${x.location.line}: ` : ""}${x.text}`).join("\n") || e.message); });
  const files = built.outputFiles.map((f) => ["/built/" + path.basename(f.path).replace("stdin", "app"), Buffer.from(f.contents)]);
  return { files, uses: usesOf(built.metafile.inputs), reach: reachOf(folder, built.metafile.inputs) };
}

function reachOf(folder, inputs) {
  const own = new Map(Object.keys(inputs).map((key) => [path.relative(folder, path.resolve(STUDIO, key)).split(path.sep).join("/"), key])), short = new Map([...own].map(([name, key]) => [key, name]));
  return (name) => {
    const seen = new Set(), walk = (key) => { if (!key || seen.has(key) || !inputs[key]) return; seen.add(key); for (const i of inputs[key].imports) walk(i.path); };
    walk(own.get(name)); return new Set([...seen].map((key) => short.get(key)).filter((f) => !f.startsWith("..")));
  };
}

/* What the app's own files bring in, and what those parts bring in. The style guide shows every part, so what only it brings in isn't used */
function usesOf(inputs) {
  const start = Object.keys(inputs).find((f) => inputs[f].imports.some((i) => i.original === "@/app")), seen = new Set();
  const walk = (file) => { if (!file || seen.has(file) || !inputs[file]) return; seen.add(file); for (const i of inputs[file].imports) walk(i.path); };
  walk(inputs[start]?.imports.find((i) => i.original === "@/app").path);
  return [...seen].filter((f) => f.startsWith("parts/")).map((f) => f.slice(6)).sort();
}

/* Only the classes that the screens really use. An address like url(./fonts/x.woff2) is the app's own file */
async function bundleStyle(folder) {
  const own = path.join(folder, "look.css"), has = fs.existsSync(own), css = [
    `@import "${require.resolve("tailwindcss/index.css")}" source(none);`, `@import "${require.resolve("tw-animate-css")}";`,
    `@import "${path.join(PARTS, "styles", "theme.css")}";`, `@import "${path.join(PARTS, "styles", "kinds.css")}";`, `@import "${path.join(PARTS, "styles", "mail.css")}";`, `@import "${path.join(STUDIO, "frame", "frame.css")}";`, `@import "${path.join(STUDIO, "frame", "guide", "guide.css")}";`, has ? `@import "${own}";` : "",
  ].join("\n");
  const compiler = await compile(css, { base: STUDIO, onDependency() {} }).catch((e) => { throw new Error(`The styles: ${e.message}`); });
  const scanner = new Scanner({ sources: [PARTS, path.join(STUDIO, "frame")].map((base) => ({ base, pattern: "**/*.{tsx,ts}", negated: false })) });
  /* The app's own files are handed over one by one. Looking for them itself, it leaves out what git doesn't keep: every desk, and a project that hides docs/ */
  const written = fs.readdirSync(folder, { recursive: true }).filter((f) => /\.tsx?$/.test(f) && !/(^|[\\/])(\.|node_modules[\\/])|^ready[\\/]/.test(f)).map((f) => ({ content: fs.readFileSync(path.join(folder, f), "utf8"), extension: path.extname(f).slice(1) }));
  const text = compiler.build([...new Set([...scanner.scan(), ...scanner.scanFiles(written)])].sort()).replace(/url\((["']?)\.\//g, "url($1/app/");
  /* The fonts are in a file of their own: when only the styles change, a screen takes the new ones without its letters blinking */
  const FONTS = /@font-face\s*\{[^}]*\}/g;
  return [["/built/fonts.css", Buffer.from((text.match(FONTS) ?? []).join("\n"))], ["/built/app.css", Buffer.from(oneWindow(text.replace(FONTS, "")))]];
}
/* On the board a frame is as tall as its page. What an app measures by the window (100vh) would grow with the frame, and the page with it, so
   there it's measured by one window (frame/start.tsx). Anywhere else it's the browser's own unit. Only in values: a name or a query ends with { */
export const oneWindow = (css) => css.replace(/([\w-]+\s*:)([^;{}]*\d[dsl]?vh\b[^;{}]*)(?=[;}])/g, (_, name, value) => name + value.replace(/(?<![\w.-])(-?\d*\.?\d+)([dsl]?vh)\b/g, "calc(var(--one-vh, 1$2) * $1)"));

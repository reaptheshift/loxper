/* The confirmed screens, moved into the app that's being built: a Next.js project. Nothing is drawn again. The same files get other
   addresses for what they bring in, real links, and what a server and React's compiler need. The whole app can then be clicked through on
   its first day, with the made-up data, and every task after that connects one screen to the real one.

   /design/<address> always shows a screen as it was confirmed. The live site doesn't have it, so nothing made up can ever go out */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { chosenCss } from "./chosen-css.mjs";
import { packagesIn } from "./confirm.mjs";
import { STUDIO } from "./app-folder.mjs";
import { readJson } from "./requests.mjs";
import { KINDS, lookOf } from "../look/look.mjs";

const PARTS = path.join(STUDIO, "parts"), LIST = "src/design/moved.json", NOT_MOVED = /^(ready|fonts|README\.md|guide\.tsx|look\.(json|css)|fonts\.css|notes\.json)(\/|$)|\.md$/;
const read = (file) => fs.readFileSync(file, "utf8"), has = (file) => fs.existsSync(file), hash = (text) => createHash("sha256").update(text).digest("hex").slice(0, 12);
const filesIn = (folder, at = "") => fs.readdirSync(path.join(folder, at), { withFileTypes: true }).flatMap((d) => { const f = at ? `${at}/${d.name}` : d.name; return d.isDirectory() ? filesIn(folder, f) : d.name.startsWith(".") ? [] : [f]; });

/* Where a file of the design lives in the app: what stays forever is among the components, what's made up stands apart in src/design */
export function placeOf(file) {
  const [top, ...rest] = file.split("/"), name = rest.join("/");
  if (top === "components") return name.startsWith("ui/") ? `components/${name}` : `components/composites/${name}`;
  if (top === "lib") return file === "lib/studio.ts" ? "lib/studio.tsx" : file;
  if (top === "mail") return /^(letter|picture)\.ts$/.test(name) ? `components/mail/${name}` : `design/mail/${name}`;
  if (!rest.length || top === "data") return `design/${file}`;
  return `components/${file}`;
}
const bare = (file) => file.replace(/\.tsx?$/, "");

/* ---- One file ---- */

/* Every "@/…" and "../…" is looked up in the design and gets its place in the app. What's next to a file stays next to it */
function rewire(text, file, all) {
  const named = (asked) => { const found = [asked, ...[".tsx", ".ts"].map((e) => asked + e)].find((f) => all.has(f)); return found && `@/${bare(placeOf(found))}`; };
  return text.replace(/(\bfrom |\bimport\(|\bimport )"(@\/|\.\.?\/)([^"]+)"/g, (whole, word, start, rest) => {
    if (start === "@/") return `${word}"${named(rest) ?? "@/" + rest}"`;
    const at = path.posix.join(path.posix.dirname(file), start + rest), to = named(at);
    return !to || (start === "./" && path.posix.dirname(placeOf(file)) === path.posix.dirname(to.slice(2))) ? whole : `${word}"${to}"`;
  });
}
/* <a href="#/pot/x"> becomes the app's own link. A link never stands inside another one, so its end is the next </a> */
function link(text) {
  let out = "", at = 0, links = 0;
  for (const m of text.matchAll(/<a(?=\s)/g)) {
    if (m.index < at) continue;
    const end = endOfTag(text, m.index), tag = text.slice(m.index, end), close = text.indexOf("</a>", end);
    if (!/["`]#\//.test(tag) || close < 0) continue;
    out += text.slice(at, m.index) + "<Link" + tag.slice(2).replace(/(["`])#\//g, "$1/") + text.slice(end, close) + "</Link>";
    at = close + 4; links++;
  }
  out += text.slice(at);
  return links ? bring(out, `import { Link } from "@/components/link"`) : out;
}
function endOfTag(text, at) {
  for (let deep = 0; at < text.length; at++) {
    const c = text[at];
    if (c === "{") deep++; else if (c === "}") deep--;
    else if (!deep && (c === '"' || c === "'")) at = text.indexOf(c, at + 1);
    else if (!deep && c === ">") return at + 1;
  }
  return at;
}
/* After the words a file may start with, and before its other imports */
const bring = (text, line) => { const at = text.search(/^import /m); return at < 0 ? `${line}\n${text}` : text.slice(0, at) + line + "\n" + text.slice(at); };

const LIVE = /\buse[A-Z]\w*\(|\bon[A-Z]\w+=|createContext|from "(radix-ui|sonner)"/;
function finished(file, text, all, { look, lang }) {
  let out = rewire(text, file, all);
  if (file === "app.tsx") out = out.replace(/^export \* as guide from .*\n/m, "");
  /* Both ask the page itself, and on a server there is none. In the finished app the answer never changes */
  if (file === "lib/words.ts") out = out.replace(/document\.documentElement\.lang\.slice\(0, 2\)/, JSON.stringify(lang.slice(0, 2)));
  if (file === "components/ui/sonner.tsx") out = out.replace(/^\/\* Where they stand.*\n/m, "").replace(/^const place = .*$/m, `const place = ${JSON.stringify({ right: "bottom-right", top: "top-center" }[look.place] ?? "bottom-center")}`).replace("place()", "place");
  if (file.startsWith("mail/letter")) return out;
  if (file.endsWith(".tsx")) out = link(out);
  /* What a server says about the made-up data: the same as the browser at first */
  out = out.replace(/\buseSyncExternalStore\((\w+), (\(\) => \w+|\w+)\)/g, "useSyncExternalStore($1, $2, $2)");
  /* Next gives a picture its size too, so its address is one step further */
  out = out.replace(/^import (\w+) from "([^"]+\.(?:svg|png|jpe?g|webp|avif))";?$/gm, (_, name, from) => `import ${name}File from "${from}"\nconst ${name} = ${name}File.src`);
  const made = /\b(useApp|useSyncExternalStore)\(/.test(out), marks = [];
  if (!/^["']use client["']/.test(out) && file !== "state.ts" && (LIVE.test(out) || file === "app.tsx")) marks.push(`"use client"`);
  if (/^["']use client["']/.test(out)) { marks.push(`"use client"`); out = out.replace(/^["']use client["'];?\s*/, ""); }
  /* The made-up data changes in place, and React's compiler would keep showing the old. Gone as soon as the screen gets real data */
  if (made) marks.push(`"use no memo"`);
  return marks.length ? `${marks.join("\n")}\n\n${out}` : out;
}

/* ---- What the app has around the screens ---- */

const STUDIO_TS = (looks) => `"use client"

/* Going somewhere, and saying that something is done. The screens and the parts use only these */
import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

let router: ReturnType<typeof useRouter> | null = null
/* Whoever looks at the design stays in it */
const base = () => (/^\\/design(\\/|$)/.test(location.pathname) ? "/design" : "")

export const go = (route: string) => router?.push(\`\${base()}/\${route}\`)

export const say = (text: string, undo?: { name: string; run: () => void }) =>
  toast(text, { id: text, duration: undo ? 6000 : 3200, action: undo && { label: undo.name, onClick: undo.run } })

/* A button that leads somewhere: <Button {...to("help")}> */
export const to = (route: string) => ({ "data-go": route, onClick: () => go(route) })

/* The address changes, and the page stays where it is: a tab, or a panel that opens over the page */
export const goQuietly = (route: string) => { history.replaceState(null, "", \`\${base()}/\${route}\`) }
${looks ? "\n/* The look doesn't change any more */\nexport const useLook = () => 0\n" : ""}
/* Stands once in the root layout: it lends the router to go(), and notes when somebody uses the keyboard, because then nothing moves */
export function Navigation() {
  const own = useRouter()
  React.useEffect(() => {
    router = own
    const { dataset } = document.documentElement, keys = () => { dataset.input = "keyboard" }, mouse = () => { delete dataset.input }
    addEventListener("keydown", keys, true); addEventListener("pointerdown", mouse, true)
    return () => { removeEventListener("keydown", keys, true); removeEventListener("pointerdown", mouse, true) }
  }, [own])
  return null
}
`;
const LINK = `"use client"

/* A link inside the app. On the pages that show the design it stays in the design */
import * as React from "react"
import NextLink from "next/link"

const Base = React.createContext("")
export const LinkBase = Base.Provider

export function Link({ href, ...props }: Omit<React.ComponentProps<typeof NextLink>, "href"> & { href: string }) {
  return <NextLink href={React.useContext(Base) + href} {...props} />
}
`;
/* Drawn only in the browser: what's made up lives in one place there, and a server would share it between everybody who looks */
const DESIGN = `"use client"

import dynamic from "next/dynamic"

/* One screen of the design by its address, with the made-up data. Nothing here goes live */
export const Design = dynamic(() => import("@/design/shown").then((m) => m.Shown), { ssr: false })
`;
const SHOWN = (mail) => `"use client"

import * as React from "react"
import { LinkBase } from "@/components/link"
import { go } from "@/lib/studio"
import { screens } from "@/design/app"
import info from "@/design/studio.json"
${mail ? `import "@/design/mail/mail.css"\n` : ""}
const all: Record<string, React.ComponentType<{ args: string[] }>> = screens

export function Shown({ address }: { address: string[] }) {
  const route = address.map(decodeURIComponent).join("/") || info.home
  const [id, ...args] = route.split("/"), known = id in all ? id : info.missing, Screen = all[known]
  React.useEffect(() => { document.body.dataset.at = known }, [known])
${mail ? `  /* An email is written as plain HTML, so its button isn't one of our links */
  React.useEffect(() => {
    const press = (e: MouseEvent) => { const to = (e.target as Element).closest('a[href^="#/"]')?.getAttribute("href"); if (to) { e.preventDefault(); go(to.slice(2)) } }
    document.addEventListener("click", press)
    return () => document.removeEventListener("click", press)
  }, [])
` : ""}  return <LinkBase value="/design"><Screen key={route} args={args} /></LinkBase>
}
`;
const PAGE = `import { Suspense } from "react"
import { notFound } from "next/navigation"
import { Design } from "@/design/design"

/* Every screen as it was confirmed in Studio, at /design/<its address>. It stays for the whole build: loxper-studio compare looks here,
   and so does everybody who connects a screen. The live site doesn't have it */
export default function Page({ params }: PageProps<"/design/[[...address]]">) {
  if (process.env.NODE_ENV === "production") notFound()
  return <Suspense><Asked params={params} /></Suspense>
}
async function Asked({ params }: Pick<PageProps<"/design/[[...address]]">, "params">) {
  const { address = [] } = await params
  return <Design address={address} />
}
`;
/* In place of the page every new Next.js project starts with */
const FIRST = `import { redirect } from "next/navigation"

/* Until the app's first page is built, its address leads to the design */
export default function Page() {
  redirect("/design")
}
`;
const LAYOUT = (app, look) => `import type { Metadata } from "next"
import { Toaster } from "@/components/ui/sonner"
import { Navigation } from "@/lib/studio"
import "@/styles/globals.css"

export const metadata: Metadata = { title: ${JSON.stringify(app.name)} }

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="${app.lang}"${look.dark ? ` className="dark"` : ""} suppressHydrationWarning>
      <body>
        {children}
        <Navigation />
        <Toaster />
      </body>
    </html>
  )
}
`;

/* ---- All of them ---- */

/** What stands where in the app: { "src/…": text or a file to copy } */
export function filesFor(folder, app, changed) {
  const look = lookOf(app, changed), ready = path.join(folder, "ready"), ways = [...KINDS, ...(app.own ?? []).map((o) => o.key).filter(Boolean)];
  /* The parts of the style guide, what else the screens use of Studio's, and over them the app's own */
  const from = new Map(filesIn(ready).filter((f) => /\.tsx?$/.test(f)).map((f) => [f, path.join(ready, f)]));
  const own = filesIn(folder).filter((f) => !NOT_MOVED.test(f));
  for (const f of own) if (/\.(tsx?|json)$/.test(f)) from.set(f, path.join(folder, f));
  for (const seen = new Set(); ;) {
    const next = [...from].filter(([f]) => !seen.has(f)); if (!next.length) break;
    for (const [f, file] of next) { seen.add(f); for (const [, asked] of read(file).matchAll(/from "@\/([^"]+)"/g)) { const part = [".tsx", ".ts"].map((e) => asked + e).find((x) => has(path.join(PARTS, x))); if (part && !from.has(part)) from.set(part, path.join(PARTS, part)); } }
  }
  from.delete("lib/studio.ts");
  const all = new Set([...from.keys(), "lib/studio.ts"]), out = new Map(), put = (at, text) => out.set(`src/${at}`, text), mail = from.has("mail/inbox.tsx");
  for (const [f, file] of from) put(placeOf(f), finished(f, read(file), all, { look, lang: app.lang }));
  /* A picture goes along when a file asks for it by name */
  for (const f of own) if (/\.(svg|png|jpe?g|webp|avif)$/.test(f) && [...from.keys()].some((t) => path.posix.dirname(t) === path.posix.dirname(f) && read(from.get(t)).includes(`"./${path.posix.basename(f)}"`))) out.set(`src/${placeOf(f)}`, { copy: path.join(folder, f) });
  put("lib/studio.tsx", STUDIO_TS(mail)); put("components/link.tsx", LINK); put("design/design.tsx", DESIGN); put("design/shown.tsx", SHOWN(mail));
  if (mail) put("design/mail/mail.css", read(path.join(PARTS, "styles", "mail.css")));
  put("app/design/[[...address]]/page.tsx", PAGE); put("app/page.tsx", FIRST); put("app/layout.tsx", LAYOUT(app, look));
  /* The styles, and what they ask for: letters and pictures */
  const styles = path.join(ready, "styles");
  for (const f of filesIn(styles)) if (f !== "index.css" && f !== "app.css") put(`styles/${f}`, read(path.join(styles, f)));
  put("styles/globals.css", read(path.join(styles, "index.css")).replace(/^(@import "tw-animate-css";\n)([^]*)$/m, "$1$2") + `\n/* Tailwind reads every file of the project for class names. The ones in docs/ belong to drawings */\n@source not "../../docs";\n`);
  if (has(path.join(folder, "look.css"))) {
    put("styles/app.css", chosenCss(read(path.join(folder, "look.css")), look, ways));
    const asked = new Set(), ask = (css, at) => { for (const [, , f] of css.matchAll(/(url\(["']?|@import\s+["'])\.\/([^"')]+)/g)) { const file = path.posix.join(at, f); if (asked.has(file) || !has(path.join(folder, file))) continue; asked.add(file); if (file.endsWith(".css")) { const inner = read(path.join(folder, file)); put(`styles/${file}`, inner); ask(inner, path.posix.dirname(file)); } else out.set(`src/styles/${file}`, { copy: path.join(folder, file) }); } };
    ask(read(path.join(folder, "look.css")), "");
    for (const f of own.concat(filesIn(folder).filter((x) => x.startsWith("fonts/")))) if (/^fonts\/.*\.txt$/.test(f)) out.set(`src/styles/${f}`, { copy: path.join(folder, f) });
  }
  return out;
}

/* A page or a layout that somebody already made stays theirs. What create-next-app made is nobody's */
const FROM_THE_START = { "src/app/page.tsx": /To get started, edit the/, "src/app/layout.tsx": /Create Next App|geistSans/, "src/styles/globals.css": /--font-geist-mono|shadcn\/tailwind\.css/ };

export function moveApp(folder, app, kept, project) {
  const at = (f) => path.join(project, f), pack = readJson(at("package.json"), null), needs = { ...pack?.dependencies, ...pack?.devDependencies };
  if (!kept.confirmed || !has(path.join(folder, "ready", "styles", "index.css"))) throw new Error("The style guide isn't confirmed yet. The screens move after the owner's yes.");
  if (JSON.stringify(lookOf(app, kept.confirmed)) !== JSON.stringify(lookOf(app, kept.changed))) throw new Error("The look changed after the owner's yes. Confirm it again in Studio first.");
  if (!needs.next) throw new Error(`There's no Next.js app in ${project}. Set the project up first, or name the app's folder: --to apps/web.`);
  if (!has(at("src"))) throw new Error(`${project} has no src/ folder, and the screens go there.`);
  const files = filesFor(folder, app, kept.confirmed), was = readJson(at(LIST), {}), first = !Object.keys(was).length, now = {}, written = [], theirs = [], same = [];
  const bytes = (what) => (typeof what === "string" ? what : fs.readFileSync(what.copy)), current = (f) => (has(at(f)) ? fs.readFileSync(at(f)) : null);
  /* What isn't in git yet can't be brought back, so it's never written over */
  if (first) { const lost = unsaved(project, [...files.keys()].filter((f) => has(at(f)))); if (lost.length) throw new Error(`These have changes that aren't committed, and the move would write over them. Commit first:\n${lost.map((f) => "  - " + f).join("\n")}`); }
  for (const [f, what] of files) {
    const text = bytes(what), source = hash(text), before = was[f], there = current(f), own = FROM_THE_START[f];
    if (before && before[0] === source && there) { now[f] = before; same.push(f); continue; }
    if (there && (before ? hash(there) !== before[1] : own && !own.test(there.toString()))) { if (before) now[f] = before; theirs.push(f); continue; }
    fs.mkdirSync(path.dirname(at(f)), { recursive: true }); fs.writeFileSync(at(f), text); now[f] = [source, ""]; written.push(f);
  }
  tidy(project, written);
  for (const f of written) now[f][1] = hash(current(f));
  fs.writeFileSync(at(LIST), JSON.stringify(now, null, 2) + "\n"); tidy(project, [LIST]);
  const source = [...files.values()].filter((t) => typeof t === "string").join("\n"), install = packagesIn(source).filter((p) => !needs[p.slice(0, p.lastIndexOf("@"))]);
  return { written, theirs, same, gone: Object.keys(was).filter((f) => !files.has(f) && has(at(f))), install, guide: tellGuide(folder, project) };
}
function unsaved(project, files) {
  if (!files.length) return [];
  try { return execFileSync("git", ["status", "--porcelain", "-z", "--", ...files], { cwd: project, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\0").filter(Boolean).map((l) => l.slice(3)); } catch { return files; }
}
/* In the project's own way of writing, when it has one: its check looks at these files too */
function tidy(project, files) {
  const own = path.join(project, "node_modules", "prettier", "bin", "prettier.cjs"), text = files.filter((f) => /\.(tsx?|css|json)$/.test(f));
  if (has(own) && text.length) spawnSync(process.execPath, [own, "--write", "--log-level", "error", ...text.map((f) => f.replace(/[[\]]/g, "\\$&"))], { cwd: project, stdio: "ignore" });
}
/* The style guide names files, and those are the app's from now on */
function tellGuide(folder, project) {
  const root = path.resolve(folder, "..", "..", ".."), file = path.join(root, "docs", "design", "style.json"), guide = readJson(file, null), inApp = path.relative(root, project).split(path.sep).join("/"), at = (f) => (inApp ? `${inApp}/${f}` : f);
  if (!guide) return false;
  const start = "docs/design/studio/ready/", styles = ["globals", "values", "theme", "parts", "app", "fonts"].map((n) => `src/styles/${n}.css`).filter((f) => has(path.join(project, f)));
  guide.tokens = [...new Set([...styles.map(at), ...(guide.tokens ?? []).filter((t) => !t.startsWith(start))])];
  guide.parts = (guide.parts ?? []).map((p) => (p.file?.startsWith(start) ? { ...p, file: at(`src/${placeOf(p.file.slice(start.length))}`) } : p));
  const mails = at("src/components/mail/");
  if (has(path.join(project, "src/components/mail")) && !(guide.mails ?? []).includes(mails)) guide.mails = [...(guide.mails ?? []), mails];
  fs.writeFileSync(file, JSON.stringify(guide, null, 2) + "\n");
  const check = path.join(".claude", "tooling", "design-check.mjs");
  return has(path.join(root, check)) && spawnSync(process.execPath, [check, "rule"], { cwd: root }).status === 0;
}

/* Every request is worked on at a desk of its own: a copy of the app's folder. So several Bojans draw at the same time without touching each
   other's files, nobody sees half a change, and what's finished comes to the board in one piece (requests.mjs) */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { projectOf } from "./app-folder.mjs";
import { designOf, isDesign, putAll, roomOf } from "./requests.mjs";

/* In a project they stand beside the design, where the agent may write. Git never sees them */
export const deskRoot = (folder) => { const project = projectOf(folder); return project ? path.join(project, "docs", "design", ".desks") : path.join(roomOf(folder), "desks"); };
const sum = (file) => createHash("sha1").update(fs.readFileSync(file)).digest("base64");
/* Pictures and fonts: what a design has besides what it's written in */
const othersOf = (folder) => Object.fromEntries(fs.readdirSync(folder, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(folder, path.join(e.parentPath, e.name)).split(path.sep).join("/")).filter((f) => !isDesign(f) && /\.(jpe?g|png|webp|gif|avif|woff2|mp4|webm|txt)$/i.test(f) && !/(^|\/)(\.|node_modules\/)|^ready\//.test(f)).map((f) => [f, sum(path.join(folder, f))]));

/** onWork(id, name): a file at this desk was written */
export function openDesks(folder, onWork = () => {}) {
  const root = deskRoot(folder), at = (id) => path.join(root, id), watchers = new Map();
  const watch = (id) => { watchers.get(id)?.close(); try { const w = fs.watch(at(id), { recursive: true }, (_, name) => name && onWork(id, name)); w.on("error", () => {}); watchers.set(id, w); } catch { /* it's only not seen which file he's at */ } };
  return {
    at, has: (id) => fs.existsSync(path.join(at(id), "studio.json")),
    make(id) {
      fs.rmSync(at(id), { recursive: true, force: true }); fs.mkdirSync(at(id), { recursive: true }); putAll(root, { ".gitignore": "*\n" }, [".gitignore"]);
      fs.cpSync(folder, at(id), { recursive: true, mode: fs.constants.COPYFILE_FICLONE, filter: (f) => { const name = path.relative(folder, f); return !/(^|[\\/])(\.|node_modules([\\/]|$))|^ready([\\/]|$)/.test(name); } });
      watch(id); return { files: designOf(at(id)), others: othersOf(at(id)) };
    },
    watch,
    /* Pictures and fonts that are new or different at this desk */
    others(id, were) { const now = othersOf(at(id)); return Object.keys(now).filter((f) => now[f] !== were[f]); },
    bring(id, names) { for (const f of names) { const to = path.join(folder, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(at(id), f), to); } },
    drop(id) { watchers.get(id)?.close(); watchers.delete(id); fs.rmSync(at(id), { recursive: true, force: true }); },
    /* What's left of requests nobody works on anymore. Only desks have such names */
    clear(but) { for (const name of fs.existsSync(root) ? fs.readdirSync(root) : []) if (/^r\d+$/.test(name) && !but.includes(name)) this.drop(name); },
    close() { for (const w of watchers.values()) w.close(); watchers.clear(); },
  };
}

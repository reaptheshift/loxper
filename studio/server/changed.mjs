/* What a new build changed for people. Every save builds the app again, but only the screens the save reaches have to load again: the others
   stand still on the board. New styles alone load nothing again: the screens only put them on. What can't be told for sure counts as changed */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { filesOf, routesOf, wordOf } from "./coming.mjs";

const SEEN = /\.(tsx?|mjs|js|json|css|jpg|png|webp|svg|woff2)$/, NOT_IT = /^(ready|node_modules)\/|(^|\/)\.|^(look|notes)\.json$/;
const sum = (bytes) => createHash("sha1").update(bytes).digest("base64");
export const printsOf = (folder) => new Map(fs.readdirSync(folder, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(folder, path.join(e.parentPath, e.name)).split(path.sep).join("/")).filter((f) => SEEN.test(f) && !NOT_IT.test(f)).map((f) => { try { return [f, sum(fs.readFileSync(path.join(folder, f)))]; } catch { return [f, ""]; } }));

const differ = (a, b) => [...new Set([...a.keys(), ...b.keys()])].filter((f) => a.get(f) !== b.get(f));

/** Told about every good build, and before it begins. take() gives what changed since it was asked the last time: { routes, guide, styles }, or null when nothing did */
export function openChanges(folder) {
  let before = null, began = null, routes = new Set(), guide = false, styles = false;
  return {
    begins() { began = printsOf(folder); },
    built(app, { files, reach }) {
      const out = (f) => sum(files.get("/built/" + f) ?? Buffer.alloc(0)), now = { js: out("app.js"), css: out("app.css"), fonts: out("fonts.css"), files: printsOf(folder) }, was = before; before = now;
      /* Saved while it was being built: nobody knows whether it's in this one, so it counts for the next one too */
      now.late = began ? differ(began, now.files) : [];
      if (!was) return;
      const names = [...new Set([...differ(was.files, now.files), ...was.late])], screens = filesOf(folder), sameCode = was.js === now.js, letters = was.fonts !== now.fonts;
      if (was.css !== now.css && (sameCode || !names.length || names.some((f) => f.endsWith(".css")))) styles = true;
      if (sameCode && !letters) return;
      const all = !names.length || letters || names.some((f) => /\.woff2$|^(app\.tsx|studio\.json)$/.test(f)), hit = (one) => { const own = one ? new Set((one.also ?? [one.file]).flatMap((file) => [...reach(file)])) : null; return !own?.size || names.some((f) => own.has(f)); };
      for (const route of routesOf(app)) if (all || hit(screens.get(wordOf(route)))) routes.add(route);
      guide ||= all || (names.some((f) => reach("guide.tsx").has(f)));
    },
    /* What every file was in the last good build */
    prints: () => before?.files ?? new Map(),
    take() { if (!routes.size && !guide && !styles) return null; const what = { routes: [...routes], guide, styles }; routes = new Set(); guide = styles = false; return what; },
  };
}

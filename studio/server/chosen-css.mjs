/* In Studio every part can look several ways, and the chosen one stands on <html> as data-card="line". The finished app has only one way,
   so the rules of the others go, and what's left loses its condition: [data-card="line"] becomes :root, which weighs the same */

/* Text up to one of these letters, past strings, brackets and comments */
function until(css, at, ends) {
  for (let deep = 0; at < css.length; at++) {
    const c = css[at];
    if (c === "/" && css[at + 1] === "*") { at = css.indexOf("*/", at) + 1; if (!at) return css.length; }
    else if (c === '"' || c === "'") { while (css[++at] !== c && at < css.length) if (css[at] === "\\") at++; }
    else if (!deep && ends.includes(c)) return at;
    else if ("([".includes(c)) deep++;
    else if (")]".includes(c)) deep--;
  }
  return css.length;
}
function closing(css, open) { for (let deep = 0, at = open; at < css.length; at++) { at = until(css, at, "{}"); if (css[at] === "{") deep++; else if (!--deep) return at; } return css.length; }
function listOf(text) { const list = []; for (let at = 0; at <= text.length;) { const end = until(text, at, ","); list.push(text.slice(at, end).trim()); at = end + 1; } return list; }

/* The same selector without its condition, or nothing when it's for a way that wasn't chosen */
function withoutWays(selector, look, ways) {
  const way = /\[data-([\w-]+)="([^"]*)"\]/g, isOf = (name) => ways.includes(name);
  /* :is([data-table="stripes"], [data-table="rows"]) holds when one of them does */
  let left = selector.replace(/:is\((\[data-[\w-]+="[^"]*"\](?:,\s*\[data-[\w-]+="[^"]*"\])*)\)/g, (all, inside) => {
    const list = [...inside.matchAll(way)];
    if (!list.every(([, name]) => isOf(name))) return all;
    return list.find(([, name, value]) => String(look[name]) === value)?.[0] ?? list[0][0];
  });
  let fits = true;
  /* :is([data-nav="brush"] nav, [data-nav="line"] a): each of them for itself, and the ones that weren't chosen go */
  for (let at = left.indexOf(":is("); at >= 0; at = left.indexOf(":is(", at + 4)) {
    const end = until(left, at + 4, ")"), inside = left.slice(at + 4, end);
    if (!inside.includes("[data-")) continue;
    const kept = listOf(inside).map((s) => withoutWays(s, look, ways)).filter(Boolean);
    if (!kept.length) return "";
    left = `${left.slice(0, at + 4)}${kept.join(", ")}${left.slice(end)}`;
  }
  left = left.replace(way, (all, name, value) => { if (!isOf(name)) return all; if (String(look[name]) !== value) fits = false; return ":root"; });
  /* <html> is never inside something */
  return fits && !/[^\s,(>+~]\s*[\s>+~]\s*:root/.test(left) ? left : "";
}
export function chosenCss(css, look, ways) {
  let out = "";
  for (let at = 0; at < css.length;) {
    const start = at, end = until(css, at, "{;}"), before = css.slice(start, end), said = before.match(/^(?:\s|\/\*[^]*?\*\/)*/)[0], head = before.slice(said.length).trim();
    if (css[end] !== "{") { out += css.slice(start, end + 1); at = end + 1; continue; }
    const close = closing(css, end), body = css.slice(end + 1, close);
    at = close + 1;
    if (/^@(media|supports|layer|container)\b/.test(head)) { const inside = chosenCss(body, look, ways); if (inside.trim()) out += `${said}${head} {${inside}}`; continue; }
    if (head.startsWith("@")) { out += css.slice(start, at); continue; }
    const kept = listOf(head).map((s) => withoutWays(s, look, ways)).filter(Boolean);
    if (kept.length) out += `${said}${kept.join(", ")} {${body}}`;
  }
  return out.replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

/* What a stylesheet gives names to: in the light (:root) and in the dark (.dark) */
export function namedIn(css) {
  const light = {}, dark = {};
  for (let at = 0; at < css.length;) {
    const end = until(css, at, "{;}"), head = css.slice(at, end).replace(/\/\*[^]*?\*\//g, "").trim();
    if (css[end] !== "{") { at = end + 1; continue; }
    const close = closing(css, end), into = { ":root": [light], ".dark": [dark], ":root.dark": [dark], ":root, .dark": [light, dark] }[head];
    for (const names of into ?? []) for (const [, name, value] of css.slice(end + 1, close).replace(/\/\*[^]*?\*\//g, "").matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) names[name] = value.trim();
    at = close + 1;
  }
  return { light, dark: { ...light, ...dark } };
}

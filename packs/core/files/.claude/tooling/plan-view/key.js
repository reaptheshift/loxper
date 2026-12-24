// The key to the world's writing side. The address the server prints ends in #k=<key>: every page takes it out of the
// address and this browser remembers it, so later any address will do. Projects can share a port one after the other,
// so the last few keys are kept.

const STORE = "loxper.keys";
const LOOKS_RIGHT = /^[\w-]{32}$/;

function stored() {
  try {
    const list = JSON.parse(localStorage.getItem(STORE) ?? "[]");
    return Array.isArray(list) ? list.filter((key) => LOOKS_RIGHT.test(key)) : [];
  } catch {
    return [];
  }
}

function takeFromAddress() {
  const given = new URLSearchParams(location.hash.slice(1)).get("k");
  if (!given || !LOOKS_RIGHT.test(given)) return null;
  history.replaceState(null, "", location.pathname + location.search); // not in the history, nor on a screenshot
  return given;
}

// The key that worked, or was just given, comes first.
export function remember(key) {
  try {
    localStorage.setItem(STORE, JSON.stringify([key, ...stored().filter((other) => other !== key)].slice(0, 8)));
  } catch {
    // a browser that keeps nothing: the key counts for this page only
  }
}

const given = globalThis.location ? takeFromAddress() : null;
if (given) remember(given);
// The printed address opened in a window that already shows the page only changes the part after #.
globalThis.window?.addEventListener("hashchange", () => {
  const late = takeFromAddress();
  if (!late) return;
  remember(late);
  location.reload();
});

export const keys = () => [...new Set([...(given ? [given] : []), ...stored()])];

/* "Show me where": everything a choice changes gets an outline for a moment. A letter is easier to see with a color under it */
import { kitOf, partsOf } from "../look/parts.mjs"
import { styleTag } from "./look"
import { still } from "./board"

const WIDER: Record<string, string> = { color: `[data-slot="button"][data-variant="default"], nav [aria-current], [data-slot="hero"]`, space: `[data-slot="card"], form, [data-slot="hero"]` }

export function showWhere(app: Record<string, any>, id: string) {
  const sel = id && (WIDER[id] ?? partsOf(kitOf(app)).find((p: any) => p.id === id)?.sel)
  styleTag("where").textContent = !sel ? "" : ["font", "text"].includes(id)
    ? `:is(${sel}) { background: color-mix(in srgb, var(--second) 30%, transparent) !important; }`
    : `:is(${sel}) { outline: ${still ? 10 : 5}px solid var(--second) !important; outline-offset: 5px; }`
}

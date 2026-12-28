/* The smaller pieces inside a part: which one is under the mouse, where it is, and what it really looks like now */
import { BITS } from "../../look/parts.mjs"
import { contrast } from "../../look/palette.mjs"

type Bit = [name: string, selector: string, kind: "words" | "sign"]
export const bitsIn = (part: string): Record<string, Bit> => (Object.hasOwn(BITS, part) ? (BITS as any)[part] : {})
const showOf = (part: string) => document.querySelector(`#part-${part} .g-show`)

/* What's under the mouse is the smallest piece that holds it */
export function pieceAt(el: Element, part: string) {
  let best: { id: string; name: string; el: Element } | null = null
  for (const [id, [name, selector]] of Object.entries(bitsIn(part))) {
    const hit = el.closest(selector)
    if (hit && showOf(part)?.contains(hit) && (!best || best.el.contains(hit))) best = { id, name, el: hit }
  }
  return best
}
export const pieceOf = (part: string, id: string) => { const bit = bitsIn(part)[id]; return bit ? (showOf(part)?.querySelector(bit[1]) ?? null) : null }

const ring = (id: string) => { const el = document.createElement("div"); el.id = id; el.className = "point-box"; el.hidden = true; document.body.append(el); return el }
export const newRings = () => ({ over: ring("spot"), chosen: ring("picked") })
export function around(box: HTMLElement, el: Element | null, name = "") {
  box.hidden = !el?.isConnected
  if (box.hidden || !el) return
  const r = el.getBoundingClientRect(), label = document.createElement("b")
  box.style.cssText = `left:${r.x + scrollX - 5}px;top:${r.y + scrollY - 5}px;width:${r.width + 10}px;height:${r.height + 10}px;--u:1px`
  label.textContent = name; box.replaceChildren(...(name ? [label] : []))
}

/* A browser says "rgb(1, 2, 3)" or "color(srgb .1 .2 .3)" */
function hexOf(color: string) {
  const parts = color.match(/[\d.]+/g)?.map(Number)
  if (!parts || parts[3] === 0) return null
  return "#" + parts.slice(0, 3).map((x) => Math.round(color.startsWith("color(") ? x * 255 : x).toString(16).padStart(2, "0")).join("")
}
/* Its size, weight and color as they are on the page, and whether it can be read on what it stands on */
export function nowOf(el: Element | null, kind: string) {
  if (!el) return null
  const style = getComputedStyle(el), size = Math.round(kind === "sign" ? el.getBoundingClientRect().width : parseFloat(style.fontSize)), color = hexOf(style.color)
  let ground: string | null = null
  for (let e: Element | null = el; e && !ground; e = e.parentElement) ground = hexOf(getComputedStyle(e).backgroundColor)
  const large = kind === "sign" || size >= 24 || (size >= 19 && +style.fontWeight >= 700)
  return { phone: innerWidth <= 760, size, weight: +style.fontWeight, color, weak: !!color && contrast(color, ground ?? "#ffffff") < (large ? 3 : 4.5) && !el.closest(":disabled") }
}

/* While something loads. The gray shapes are measured on the finished screen, so each one stands exactly where its content will be, and a
   changed screen changes its shapes by itself. What's already known (the bars, the names of the parts) is there from the start */
const SOLID = `[data-slot="button"]:not([data-variant="ghost"], [data-variant="link"]), [data-slot="avatar"], [data-slot="badge"], [data-slot="upload"], [data-slot="input"], [data-slot="textarea"], [data-slot="select-trigger"], [data-slot="tabs-trigger"], [data-slot="checkbox"], [data-slot="switch"], [data-slot="radio-group-item"], [data-slot="progress"], [data-slot="file-row"], [data-slot="rich-text"], [data-load="solid"], img:not([data-load])`
/* Marked in the screen: it's known before anything arrives, like the name of a page or a column */
const KNOWN = "[data-known]"
const HIDDEN = `[data-slot="icon"], [data-load="hide"]`, QUIET = `[data-load="quiet"]`

type Box = { left: number; top: number; width: number; height: number }
type Bone = { x: number; y: number; w: number; h: number; radius: string; line: boolean }

export function cover(root: Element | null, host: HTMLElement) {
  if (!root) return 0
  uncover(host)
  const at = host.getBoundingClientRect(), bones: Bone[] = [], hide: Element[] = [], cut: DOMRect[] = []
  const soft = "var(--radius)"
  const put = (box: Box, radius: string, line = false) => {
    for (const c of cut) { const top = Math.max(box.top, c.top), left = Math.max(box.left, c.left); box = { top, left, width: Math.min(box.left + box.width, c.right) - left, height: Math.min(box.top + box.height, c.bottom) - top } }
    if (box.width < 3 || box.height < 3) return
    const x = box.left - at.left, y = box.top - at.top, last = bones.at(-1)
    if (last?.line && line && Math.abs(last.y - y) < 4 && x - (last.x + last.w) < 9 && x >= last.x) { last.w = x + box.width - last.x; return }
    bones.push({ x, y, w: box.width, h: box.height, radius: radius === "0px" ? soft : radius, line })
  }
  const walk = (el: Element) => {
    if (el.matches(KNOWN)) return
    if (el.matches(QUIET)) return void el.classList.add("load-quiet")
    if (el.matches(HIDDEN)) return void hide.push(el)
    const style = getComputedStyle(el)
    if (el.matches(SOLID)) { const box = el.getBoundingClientRect(); if (box.width) { put(box, style.borderTopLeftRadius); hide.push(el) } return }
    const scrolls = el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(style.overflowY)
    if (scrolls) cut.push(el.getBoundingClientRect())
    let words = false
    for (const node of el.childNodes) {
      if (node instanceof Element) walk(node)
      else if (node instanceof Text && node.data.trim()) {
        words = true
        const range = document.createRange(); range.selectNodeContents(node)
        const height = Math.round(parseFloat(style.fontSize) * 0.72)
        for (const box of range.getClientRects()) put({ left: box.left, top: box.top + (box.height - height) / 2, width: box.width, height }, soft, true)
      }
    }
    if (scrolls) cut.pop()
    if (words) hide.push(el)
  }
  walk(root)
  hide.forEach((el) => el.classList.add("load-off"))
  const layer = document.createElement("div")
  layer.className = "load-shapes"
  layer.setAttribute("aria-hidden", "true")
  for (const b of bones) { const bone = document.createElement("i"); bone.style.cssText = `left:${b.x.toFixed(1)}px;top:${b.y.toFixed(1)}px;width:${b.w.toFixed(1)}px;height:${b.h.toFixed(1)}px;border-radius:${b.radius}`; layer.append(bone) }
  host.classList.add("loading"); host.append(layer); root.setAttribute("aria-busy", "true")
  /* React writes the whole class of a part that it draws again, and the mark would be gone with it */
  const marked = new Map([...host.querySelectorAll(".load-off, .load-quiet")].map((el) => [el, el.classList.contains("load-quiet") ? "load-quiet" : "load-off"]))
  held?.disconnect(); held = new MutationObserver((all) => { for (const { target } of all) { const mark = marked.get(target as Element); if (mark && !(target as Element).classList.contains(mark)) (target as Element).classList.add(mark) } })
  held.observe(host, { subtree: true, attributeFilter: ["class"] })
  return bones.length
}

const shapesIn = (host: Element) => host.querySelector(":scope > .load-shapes")
let held: MutationObserver | null = null
const free = (host: Element) => { held?.disconnect(); held = null; host.querySelectorAll(".load-off, .load-quiet").forEach((el) => el.classList.remove("load-off", "load-quiet")); host.classList.remove("loading"); host.querySelector("[aria-busy]")?.removeAttribute("aria-busy") }
export function uncover(host: Element) { shapesIn(host)?.remove(); host.classList.remove("arriving"); free(host) }

/* The content comes in over the gray, in the same place */
export function arrive(host: Element) {
  const shapes = shapesIn(host)
  if (!shapes) return
  host.classList.add("arriving"); free(host); shapes.classList.add("gone")
  setTimeout(() => { shapes.remove(); host.classList.remove("arriving") }, 220)
}
/* A pressed button answers at once, with its own size kept */
export const working = (button: Element | null, on = true) => { if (!button) return; button.toggleAttribute("data-working", on); if (on) button.setAttribute("aria-busy", "true"); else button.removeAttribute("aria-busy") }

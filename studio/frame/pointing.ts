/* Pointing at a part of a screen: what's under the mouse, its name in plain words, and where it is in the page */
import { TAGS, kitOf, partsOf } from "../look/parts.mjs"
import { fromBoard, still, tellBoard, type Message } from "./board"

/* What's pointed at as a whole, also when the mouse is over something inside it */
const WHOLE = "button, a, label, [data-slot=button], [data-slot=badge], [data-slot=avatar], [data-slot=progress], [data-slot=upload], [data-point]"
const NOT_A_PART = ["shape", "wide", "text", "icons", "font"], ICON = "[data-slot=icon]"

const box = (id: string) => { const el = document.createElement("div"); el.id = id; el.className = "point-box"; el.hidden = true; document.body.append(el); return el }

export function setUpPointing(app: Record<string, any>) {
  const parts = partsOf(kitOf(app)), spot = box("spot"), picked = box("picked"), page = document.getElementById("app")!
  let chosen: Element | null = null, zoom = 1, hovered: Element | null = null, pointing = false

  const partAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)
    if (!el || el === document.body || el === document.documentElement || el === page || el.closest(".point-box")) return null
    return el.closest(WHOLE) ?? el.closest("svg") ?? el
  }
  const known = (el: Element) => parts.filter((p: any) => p.sel && !NOT_A_PART.includes(p.id) && el.matches(p.sel)).at(-1)
  const nameOf = (el: Element) => el === page ? "The whole screen" : (el.closest("[data-name]") === el && el.getAttribute("data-name")) || known(el)?.name || (el.matches(ICON) ? "Icon" : el.matches("svg") ? "Drawing" : TAGS[el.tagName as keyof typeof TAGS]) || (el.children.length ? "Part of the page" : "Text")
  const partOf = (el: Element) => { for (let e: Element | null = el; e && e !== page; e = e.parentElement) { const part = known(e); if (part) return part.id } return "" }
  const wordsOf = (el: Element) => (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value || el.placeholder : el.getAttribute("aria-label") || (el as HTMLElement).innerText || "").replace(/\s+/g, " ").trim().slice(0, 60)
  const pathTo = (el: Element) => {
    const out: string[] = []
    for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
      if (e.id && !e.id.includes("radix") && !e.id.startsWith("_")) { out.unshift("#" + CSS.escape(e.id)); break }
      const same = [...(e.parentElement?.children ?? [])].filter((x) => x.tagName === e!.tagName), slot = e.getAttribute("data-slot")
      out.unshift(e.tagName.toLowerCase() + (slot ? `[data-slot="${slot}"]` : "") + (same.length > 1 ? `:nth-of-type(${same.indexOf(e) + 1})` : ""))
    }
    return out.join(" > ")
  }
  const frame = (around: HTMLElement, el: Element | null, z = 1) => {
    around.hidden = !el
    if (!el) return
    const r = el.getBoundingClientRect(), gap = Math.min(6, 4 / z), name = document.createElement("b")
    around.style.cssText = `left:${r.x + scrollX - gap}px;top:${r.y + scrollY - gap}px;width:${r.width + 2 * gap}px;height:${r.height + 2 * gap}px;--u:${1 / z}px`
    name.className = r.y + scrollY < 40 / z ? "inside" : ""
    name.textContent = nameOf(el)
    around.replaceChildren(name)
  }
  const tellPicked = () => {
    if (!chosen) return
    const whole = chosen === page, r = chosen.getBoundingClientRect()
    frame(picked, chosen, zoom); spot.hidden = true
    tellBoard({ picked: { name: nameOf(chosen), text: whole ? "" : wordsOf(chosen), path: pathTo(chosen), kit: partOf(chosen), html: whole ? "" : chosen.outerHTML.replace(/ d="[^"]{80,}"/g, ` d="…"`).slice(0, 1600), widest: whole, rect: [r.x, r.y, r.width, r.height] } })
  }
  const pick = (el: Element | null) => { chosen = el ?? page; tellPicked() }
  const find = (path: string) => { try { return document.querySelector(path) } catch { return null } }
  /* One step bigger: the first part around it that really is bigger */
  const bigger = () => {
    if (!chosen) return
    const size = (el: Element) => { const r = el.getBoundingClientRect(); return r.width * r.height }, now = size(chosen)
    let el: Element | null = chosen
    do el = el.parentElement; while (el && el !== page && el !== document.body && size(el) < now * 1.12)
    if (el && el !== document.body) pick(el)
  }
  const aim = (el: Element | null, z: number) => { if (el === hovered && el) return; hovered = el; frame(spot, el && el !== chosen ? el : null, z) }

  fromBoard((m: Message) => {
    if (m.zoom) zoom = m.zoom
    if ("aim" in m) aim(m.aim && partAt(m.aim[0], m.aim[1]), m.zoom || 1)
    if (m.pick) pick(partAt(m.pick[0], m.pick[1]))
    if (m.whole) pick(page)
    if (m.bigger) bigger()
    if (m.choose) pick(find(m.choose))
    if (m.unpick) { chosen = hovered = null; spot.hidden = picked.hidden = true }
    if (m.reframe && chosen) frame(picked, chosen, zoom)
    if ("pointing" in m) { pointing = m.pointing; document.documentElement.classList.toggle("pointing", pointing); if (!pointing) spot.hidden = true }
    /* After a change: the same part again, for a moment */
    if (m.flash) {
      const el = find(m.flash)
      if (!el) return
      if (!still) el.scrollIntoView({ block: "center" })
      frame(picked, el, m.zoom || 1); picked.classList.add("flash")
      setTimeout(() => { picked.classList.remove("flash"); picked.hidden = true }, 2200)
    }
  })
  addEventListener("pointermove", (e) => { if (pointing) aim(partAt(e.clientX, e.clientY), 1) })
  for (const kind of ["pointerdown", "mousedown", "submit", "click"]) addEventListener(kind, (e) => {
    if (!pointing) return
    e.preventDefault(); e.stopImmediatePropagation()
    if (kind === "click") { zoom = 1; pick(partAt((e as MouseEvent).clientX, (e as MouseEvent).clientY)) }
  }, true)
  addEventListener("keydown", (e) => { if (pointing && e.key === "Escape") { e.stopImmediatePropagation(); tellBoard({ stopPointing: true }) } }, true)
}

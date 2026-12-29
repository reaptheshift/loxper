/* The style guide: every part of the app on one page, in the app's own look. Pressing one opens its controls next to the page */
import * as React from "react"
import type { Root } from "react-dom/client"
import { flushSync } from "react-dom"
import { kitOf, partsOf } from "../../look/parts.mjs"
import { fromBoard, tellBoard } from "../board"
import { wear } from "../look"
import { countParts, type Where } from "./count"
import { opensOf } from "./opens"
import { around, bitsIn, newRings, nowOf, pieceAt, pieceOf } from "./pieces"
import { showsOf } from "./shows"
import { valuesShown } from "./values"
import { wordsOf, type AppGuide } from "./words"

type Part = { id: string; name: string; say: string; sel?: string; file?: string; everywhere?: string; own?: boolean }
type State = { part: string; piece: string; where: Where | null; used: string[] | null; who: string }

/* One part. It's drawn once: a new look reaches it through CSS, so nothing in it starts again */
const Shown = React.memo(function Shown({ Show }: { Show?: React.ComponentType }) { return Show ? <Show /> : null })
function often(part: Part, { where, used }: State) {
  if (part.everywhere) return part.everywhere
  const n = where?.count[part.id]
  if (n) return `On ${n} ${n === 1 ? "screen" : "screens"}`
  if (!where) return "\u00a0"
  return part.file && used?.includes(part.file) ? "In something that opens" : "Not on a screen yet"
}
const Section = ({ part, state, Show }: { part: Part; state: State; Show?: React.ComponentType }) => (
  <section id={`part-${part.id}`} data-part={part.id} className={`g-part ${state.part === part.id ? "g-on" : ""}`}>
    <div className="g-about"><h3><button type="button">{part.name}</button></h3><p>{part.say.replace("{who}", state.who)}</p><p className={often(part, state).startsWith("Not") ? "g-none" : ""}>{often(part, state)}</p></div>
    <div className="g-show" data-chosen={state.part === part.id ? state.piece : undefined}><Shown Show={Show} /></div>
  </section>
)

export function openGuide(app: Record<string, any>, guide: AppGuide, root: Root) {
  const words = wordsOf(guide), kit = kitOf(app) as { group: string; list: Part[] }[], parts = partsOf(kit) as Part[], total = app.flows.flatMap((f: any) => f.screens).length
  const shows: Record<string, React.ComponentType> = { ...showsOf(words, guide), ...opensOf(words), ...valuesShown(app, words), ...guide.show }
  let state: State = { part: "", piece: "", where: null, used: null, who: "your agent" }, chosen: Element | null = null
  const draw = () => flushSync(() => root.render(
    <main className="g-page">
      <header><h1>{app.name}, part by part</h1><p>Everything the app is made of. Press a part, or only the words or the sign inside it, and it changes on {total === 1 ? "the one screen there is" : `all ${total} screens`}. When it feels right, confirm it: from then on every screen is built only from this page.</p></header>
      {kit.map(({ group, list }) => <React.Fragment key={group}><h2>{group}</h2>{list.map((part) => <Section key={part.id} part={part} state={state} Show={shows[part.id]} />)}</React.Fragment>)}
    </main>,
  ))
  document.documentElement.classList.add("g")
  draw()
  const rings = newRings(), bitNow = () => bitsIn(state.part)[state.piece]
  const mark = () => {
    if (!chosen?.isConnected) chosen = pieceOf(state.part, state.piece)
    around(rings.chosen, bitNow() ? chosen : null)
    document.querySelectorAll("[data-piece]").forEach((el) => el.toggleAttribute("data-on", (el as HTMLElement).dataset.piece === state.piece && !!el.closest(".g-on")))
  }
  const measured = () => { const bit = bitNow(); return bit ? nowOf(chosen, bit[2]) : null }
  const choose = (part: string, piece: string, el: Element | null = null) => { state = { ...state, part, piece }; chosen = el; draw(); mark() }

  const take = (target: Element, section: HTMLElement) => {
    const part = section.dataset.part!, own = target.closest<HTMLElement>("[data-piece]"), bit = target.closest(".g-show") ? pieceAt(target, part) : null
    around(rings.over, null)
    choose(part, own?.dataset.piece ?? bit?.id ?? (part === "font" ? "h1" : ""), bit?.el)
    tellBoard({ part, piece: state.piece, now: measured() })
  }
  /* A Select opens the moment it's pressed, and then the page under it hears nothing more: it's chosen right away */
  document.addEventListener("pointerdown", (e) => { const el = e.target as Element, section = el.closest("[data-slot=select-trigger]") && el.closest<HTMLElement>(".g-part"); if (section) take(el, section) }, true)
  document.addEventListener("click", (e) => {
    const el = e.target as Element, section = el.closest<HTMLElement>(".g-part")
    if (!section) return
    if (el.closest(".g-show a, .g-show [data-slot=upload]")) e.preventDefault()
    if (!el.closest("[data-slot=select-trigger]")) take(el, section)
  })
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || !(e.target instanceof Element)) return
    const part = e.target.closest<HTMLElement>(".g-part")?.dataset.part, bit = part && e.target.closest(".g-show") ? pieceAt(e.target, part) : null
    around(rings.over, bit && bit.el !== chosen ? bit.el : null, bit?.name)
  }, { passive: true })
  document.addEventListener("pointerleave", () => around(rings.over, null))
  document.addEventListener("submit", (e) => e.preventDefault())
  addEventListener("resize", mark)

  fromBoard((m) => {
    if (m.who || m.used) { state = { ...state, who: m.who ?? state.who, used: m.used ?? state.used }; draw() }
    if (m.look) { wear(m.look); requestAnimationFrame(() => { mark(); tellBoard({ now: measured() }) }) }
    if ("chosen" in m) { choose(m.chosen, m.piece ?? ""); tellBoard({ now: measured() }); if (chosen && !m.to) chosen.scrollIntoView({ block: "nearest" }) }
    if (m.to) document.getElementById(`part-${m.to}`)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
  })
  /* The board's list shows which part is on the page now */
  let passed = ""
  addEventListener("scroll", () => {
    /* The part that was pressed stays marked for as long as it's in sight */
    const own = state.part ? document.getElementById(`part-${state.part}`)?.getBoundingClientRect() : null
    const at = own && own.top > -40 && own.bottom < innerHeight ? state.part : [...document.querySelectorAll<HTMLElement>(".g-part")].findLast((el) => el.getBoundingClientRect().top < innerHeight * 0.35)?.dataset.part ?? parts[0].id
    if (at !== passed) tellBoard({ passing: (passed = at) })
  }, { passive: true })
  document.fonts.ready.then(() => { mark(); tellBoard({ ready: true }); countParts(app, (where) => { state = { ...state, where }; draw(); mark(); tellBoard({ first: where.first }) }) })
}

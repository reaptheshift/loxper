/* What runs inside every screen: it puts on the look, shows the screen its address names, and answers the board */
import * as React from "react"
import { flushSync } from "react-dom"
import { createRoot } from "react-dom/client"
import { Toaster } from "@/components/ui/sonner"
import { open as openGuide } from "./guide/open"
import { address, fromBoard, still, tellBoard } from "./board"
import type { AppGuide } from "./guide/words"
import { arrive, cover, uncover, working } from "./loading"
import { currentLook, wear } from "./look"
import { setUpPointing } from "./pointing"
import { takeStyles } from "./restyle"
import { showWhere } from "./show-where"

export type ScreenProps = { args: string[] }
export type Studio = { info: Record<string, any>; screens: Record<string, React.ComponentType<ScreenProps>>; guide?: AppGuide }

/* A screen on the board says how tall its window is, because its frame is as tall as the page */
const oneWindow = Number(address.get("still"))
/* On a slow connection a page takes this long. For the first 0.3 s the old one stays and the button works, then the gray shapes come */
const SHAPES_AFTER = 300, SLOW = 1500, LOADING = "loading"

export function start(app: Studio) {
  const { info, screens } = app, page = document.getElementById("app")!, root = createRoot(page)
  try { wear(JSON.parse(address.get("look") || "{}"), info) } catch { wear({}, info) }
  if (still) {
    document.documentElement.classList.add("still")
    if (oneWindow > 1) { document.documentElement.style.setProperty("--one-window", oneWindow + "px"); document.documentElement.style.setProperty("--one-vh", oneWindow / 100 + "px") }
    /* What opens over a page would take the keyboard, and the board has it */
    HTMLElement.prototype.focus = () => {}
  }
  document.title = info.name
  addEventListener("keydown", () => (document.documentElement.dataset.input = "keyboard"), true)
  addEventListener("pointerdown", () => delete document.documentElement.dataset.input, true)
  if (address.has("guide") || address.has("samples")) { takeStyles(() => {}); return openGuide(app, root) }

  /* gray: it's being changed right now, so on the board it stands there as its own gray shapes */
  let slow = false, timer = 0, waits = false, gray = address.has("gray")
  const seen = new Set<string>()
  const show = (route: string) => {
    const [id, ...args] = route.split("/"), Screen = screens[id] ?? screens[info.missing] ?? (() => <p>There's no screen {id}</p>)
    flushSync(() => root.render(<><Screen key={route} args={args} />{!still && <Toaster />}</>))
    /* Which screen is really shown: for an address without one, it's the page that says so */
    document.body.dataset.at = screens[id] ? id : info.missing ?? ""
  }
  const shapes = () => cover(page.querySelector("main"), page)
  const settle = () => { waits = false; document.documentElement.classList.remove("waits"); arrive(page) }

  const open = (ready = false) => {
    const parts = decodeURIComponent(location.hash).replace(/^#\/?/, "").split("/").filter(Boolean), asked = parts[0] === LOADING
    const route = parts.slice(asked ? 1 : 0).join("/") || info.home, id = route.split("/")[0], late = !asked && slow && info.loading?.includes(id) && !seen.has(route)
    clearTimeout(timer)
    if (late && !ready && page.firstChild) { working(document.activeElement?.closest("[data-slot=button]") ?? null); timer = window.setTimeout(() => open(true), SHAPES_AFTER); return tellBoard({ at: route }) }
    waits = asked || late
    uncover(page); document.documentElement.classList.toggle("waits", waits)
    show(route); scrollTo(0, 0)
    tellBoard({ at: (asked ? LOADING + "/" : "") + route })
    if (!waits) return void seen.add(route)
    shapes()
    if (still) return
    timer = window.setTimeout(() => { seen.add(route); if (asked) { history.replaceState(null, "", "#/" + route); tellBoard({ at: route }) } settle() }, asked ? SLOW + 700 : SLOW)
  }

  /* Where the buttons are that lead somewhere: the board's arrows start there */
  let spots: string[] = []
  /* The selector of a note is written by hand, so it may be a wrong one */
  const all = (sel: string) => { try { return [...document.querySelectorAll(sel)] } catch { return [] } }
  const measure = () => spots.length && requestAnimationFrame(() => document.fonts.ready.then(() => {
    const found = spots.map((sel) => [sel, all(sel).map((el) => el.getBoundingClientRect()).find((r) => r.width && r.height)] as const)
    tellBoard({ spots: Object.fromEntries(found.filter(([, r]) => r).map(([sel, r]) => [sel, [r!.x + scrollX, r!.y + scrollY, r!.width, r!.height]])) })
  }))
  const height = () => Math.ceil(oneWindow > 1 ? Math.max(oneWindow, page.getBoundingClientRect().height) : document.documentElement.scrollHeight)
  const again = () => { if (waits || gray) shapes() }

  takeStyles(() => { again(); if (still) requestAnimationFrame(() => { tellBoard({ height: height() }); measure() }) })
  fromBoard((m) => {
    if ("slow" in m) { slow = m.slow; seen.clear(); if (!waits) seen.add(location.hash.slice(2)) }
    if (m.spots) { spots = m.spots; measure() }
    if (m.look) { wear(m.look); again(); if (still) requestAnimationFrame(() => { tellBoard({ height: height() }); measure() }) }
    if ("gray" in m && m.gray !== gray) { gray = m.gray; if (gray) shapes(); else if (!waits) arrive(page) }
    if ("show" in m) showWhere(info, m.show)
    if (m.go) location.hash = "/" + m.go
  })
  setUpPointing(info)
  /* Someone pressed a button in the app: its part of the look lights up */
  addEventListener("click", (e) => { const el = e.target as Element, hit = el.closest("[data-slot=button]") ? "button" : el.closest("h1, h2, h3") ? "font" : el.closest("[data-slot=card], [data-slot=hero]") ? "color" : ""; if (hit) tellBoard({ hit }) }, true)
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("[role=dialog]")) tellBoard({ escape: true }) })
  addEventListener("hashchange", () => open())
  /* A tab or a panel changed the address without leaving the page */
  addEventListener("moved", () => { const route = location.hash.slice(2); seen.add(route); tellBoard({ at: route }) })
  addEventListener("resize", again)
  open()
  /* A picture that isn't there yet would come a moment after the rest */
  const pictures = Promise.race([Promise.allSettled([...document.images].filter((i) => i.loading !== "lazy").map((i) => i.decode())), new Promise((ok) => setTimeout(ok, 1200))])
  Promise.all([document.fonts.ready, pictures]).then(() => { again(); tellBoard({ ready: true, height: height(), look: currentLook() }) })
}

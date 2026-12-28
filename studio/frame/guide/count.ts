/* On how many screens each part really is. Every screen is opened once in a frame nobody sees, when the browser has nothing else to do */
import { partsOf, kitOf } from "../../look/parts.mjs"

export type Where = { count: Record<string, number>; first: Record<string, string> }

export function countParts(app: Record<string, any>, done: (where: Where) => void) {
  const parts = partsOf(kitOf(app)).filter((p: any) => p.sel), count: Where["count"] = {}, first: Where["first"] = {}, inMail: Where["first"] = {}
  const routes = app.flows.flatMap((f: any) => f.screens.map((s: string[]) => s[0])).filter((r: string) => !r.startsWith("loading/")), frame = document.createElement("iframe")
  frame.className = "g-counting"; frame.tabIndex = -1; frame.setAttribute("aria-hidden", "true"); frame.src = `frame.html?still=900#/${routes[0]}`
  const rest = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 16))
  const look = (i: number) => {
    const page = frame.contentDocument
    if (!page || !frame.isConnected) return
    for (const part of parts) {
      const seen = [...page.querySelectorAll(part.sel)].filter((el) => el.getBoundingClientRect().width > 0), inApp = seen.some((el) => !el.closest(".mail-program"))
      /* The inbox around an email isn't the app's. In an email there are only its own parts, and a screen shows them better */
      if (!inApp && !(part.own && seen.length)) continue
      count[part.id] = (count[part.id] ?? 0) + 1
      if (inApp) first[part.id] ??= routes[i]; else inMail[part.id] ??= routes[i]
    }
    if (i + 1 === routes.length) { frame.remove(); return done({ count, first: { ...inMail, ...first } }) }
    frame.contentWindow!.location.hash = "/" + routes[i + 1]
    /* The screen changes when the address does, and what opens over it comes a moment later */
    setTimeout(() => rest(() => look(i + 1), { timeout: 200 }), 30)
  }
  frame.addEventListener("load", () => setTimeout(() => look(0), 60), { once: true })
  document.body.append(frame)
}

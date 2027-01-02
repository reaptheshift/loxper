/* Only the styles changed: they're put on over the old ones, which leave when the new ones are here. The page itself stays as it is, with
   everything somebody opened or typed in it */
import { fromBoard } from "./board"

export function takeStyles(after: () => void) {
  fromBoard(({ styles }) => {
    if (!styles) return
    const old = [...document.querySelectorAll<HTMLLinkElement>('link[href^="/built/app.css"]')], last = old[old.length - 1], fresh = last.cloneNode() as HTMLLinkElement
    fresh.href = `/built/app.css?v=${styles}`
    fresh.onload = () => { old.forEach((one) => one.remove()); after() }
    last.after(fresh)
  })
}

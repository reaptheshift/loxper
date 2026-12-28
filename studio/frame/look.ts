/* Puts the look on this page: the values as one style, and the ways of the parts as data-… on <html> */
import { KINDS, lookOf } from "../look/look.mjs"
import { bitsCss } from "../look/parts.mjs"
import { valuesCss } from "../look/values.mjs"

type App = Record<string, any>
export type Look = Record<string, any>

export const styleTag = (id: string) => (document.getElementById(id) as HTMLStyleElement) ?? document.head.appendChild(Object.assign(document.createElement("style"), { id }))

let worn: Look = {}, app: App = {}
export const currentLook = () => worn

export function wear(changed: Look, info: App = app) {
  app = info
  worn = lookOf(app, changed)
  const root = document.documentElement
  styleTag("values").textContent = valuesCss(app, worn)
  styleTag("bits").textContent = bitsCss(worn)
  root.lang = app.lang
  root.classList.toggle("dark", worn.dark)
  for (const kind of [...KINDS, ...(app.own ?? []).map((o: App) => o.key).filter(Boolean)]) root.dataset[kind] = worn[kind]
  dispatchEvent(new Event("look"))
}

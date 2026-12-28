/* What a screen may ask for while it's still a design: to go somewhere, and to say that something is done. In the finished app the first
   one is its router and the second its notification */
import * as React from "react"
import { toast } from "sonner"

export const go = (route: string) => { location.hash = "/" + route }

export const say = (text: string, undo?: { name: string; run: () => void }) =>
  toast(text, { id: text, duration: undo ? 6000 : 3200, action: undo && { label: undo.name, onClick: undo.run } })

/* A button that leads somewhere: <Button {...to("help")}>. Studio finds it by data-go and draws its arrow from there */
export const to = (route: string) => ({ "data-go": route, onClick: () => go(route) })

/* The address changes, and the page stays where it is: a tab, or a panel that opens over the page */
export const goQuietly = (route: string) => { history.replaceState(null, "", "#/" + route); dispatchEvent(new Event("moved")) }

/* Draws again when the look changes. For the little that can't take it from CSS: the pictures in an email */
export function useLook() {
  const [look, changed] = React.useReducer((n: number) => n + 1, 0)
  React.useEffect(() => { addEventListener("look", changed); return () => removeEventListener("look", changed) }, [])
  return look
}

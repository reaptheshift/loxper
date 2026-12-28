/* What opens over a page, speaks up, waits or moves. Each one is shown in a small window of its own, so it never covers the guide */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useLook } from "@/lib/studio"
import { SPEEDS } from "../../look/look.mjs"
import { arrive, cover, working } from "../loading"
import { currentLook } from "../look"
import { CardShow } from "./shows"
import { Face, Quiet, Row, ToastBox } from "./small"
import type { Words } from "./words"

/* veil: the part's own cover over the page behind it */
function Stage({ w, veil, children }: { w: Words; veil?: string; children: (window: HTMLElement) => React.ReactNode }) {
  const [box, setBox] = React.useState<HTMLElement | null>(null)
  return (
    <div ref={setBox} className={`g-stage ${veil ? "" : "g-low"}`}>
      <div className="p-6" aria-hidden="true" inert><CardShow w={w} /></div>
      {veil && <div data-slot={veil} className="fixed inset-0 bg-overlay" />}
      {box && children(box)}
    </div>
  )
}
/* It stays open and leaves the keyboard where it is: here it's only a picture of itself */
const still = { onOpenAutoFocus: (e: Event) => e.preventDefault(), onEscapeKeyDown: (e: Event) => e.preventDefault(), "aria-describedby": undefined }

export const opensOf = (w: Words): Record<string, React.ComponentType> => ({
  toasts: () => <Stage w={w}>{() => <div className="g-toast fixed" key={w.toast.text}><ToastBox {...w.toast} /></div>}</Stage>,
  modals: () => <Stage w={w} veil="dialog-overlay">{(box) => <Dialog open modal={false}><DialogContent container={box} {...still}><DialogHeader><DialogTitle>{w.sure.title}</DialogTitle><DialogDescription>{w.sure.text}</DialogDescription></DialogHeader><DialogFooter><Button>{w.sure.yes}</Button><Button variant="secondary">{w.sure.no}</Button></DialogFooter></DialogContent></Dialog>}</Stage>,
  panels: () => <Stage w={w} veil="sheet-overlay">{(box) => <Sheet open modal={false}><SheetContent container={box} className="max-w-[380px]" {...still}><SheetHeader><SheetTitle className="flex items-center gap-3"><Face name={w.people[1]} photo={w.faces[1]} />{w.people[1]}</SheetTitle></SheetHeader><dl className="grid gap-4">{w.panel.rows.map(([name, value]) => <div key={name}><dt className="text-sm text-muted-foreground">{name}</dt><dd>{value}</dd></div>)}</dl></SheetContent></Sheet>}</Stage>,
  waits: () => <Waiting w={w} />,
  moves: Moving,
})

const LONG = 1500, REST = 2600
function Waiting({ w }: { w: Words }) {
  const place = React.useRef<HTMLDivElement>(null), buttons = React.useRef<HTMLDivElement>(null), timer = React.useRef(0), look = useLook()
  const wait = () => cover(place.current!.firstElementChild, place.current!)
  React.useEffect(() => {
    const again = () => { clearTimeout(timer.current); wait() }
    again(); document.fonts.ready.then(again); addEventListener("resize", again)
    buttons.current!.querySelectorAll("[data-slot=button]").forEach((b) => working(b))
    return () => { clearTimeout(timer.current); removeEventListener("resize", again) }
  }, [look])
  const play = () => { clearTimeout(timer.current); wait(); timer.current = window.setTimeout(() => { arrive(place.current!); timer.current = window.setTimeout(wait, REST) }, LONG) }
  return (
    <div className="grid gap-6">
      <Row><Button variant="secondary" onClick={play}>Play it</Button></Row>
      <div ref={place} className="relative"><div><CardShow w={w} /></div></div>
      <div ref={buttons}><Row><Button>{w.save}</Button><Button variant="secondary">{w.again}</Button><Quiet>Pressed, and working</Quiet></Row></div>
    </div>
  )
}
function Moving() {
  const ball = React.useRef<HTMLElement>(null), [there, setThere] = React.useState(false)
  const play = () => {
    const far = ball.current!.parentElement!.clientWidth - 56, places = [0, far].map((x) => ({ transform: `translateX(${x}px)` }))
    ball.current!.animate(there ? places.reverse() : places, { duration: Math.max(1, 280 * (SPEEDS[currentLook().speed as keyof typeof SPEEDS] ?? 1)), easing: "cubic-bezier(.2, .7, .3, 1)", fill: "forwards" })
    setThere(!there)
  }
  return <div className="flex items-center gap-5"><Button variant="secondary" onClick={play}>Play it</Button><div className="g-track"><i ref={ball} /></div></div>
}

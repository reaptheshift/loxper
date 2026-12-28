/* One pot: where it is, what happens next, and everything it has been through. Press it and it turns over, like people do with any pot */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { STAFF } from "@/data/people"
import { GLAZES, lookOf, nameOf, type Pot as PotData } from "@/data/pots"
import { aboutPot, kindOf, whereIs, isHot } from "@/data/story"
import { TurnIcon } from "@/drawings/icons"
import { Pot } from "@/drawings/pot"
import { Underside } from "@/drawings/scratch"
import { go, say, to } from "@/lib/studio"
import { drawn } from "@/pieces/board"
import { BackLink, MemberPage } from "@/pieces/frame"
import { TagName } from "@/pieces/tag"
import { Way } from "@/pieces/way"
import { NotHere } from "@/screens/lost"
import { change, potOf, putBack, step, useApp } from "@/state"

export function OnePot({ args: [id] }: { args: string[] }) {
  const app = useApp(), pot = potOf(app, id)
  if (!pot) return <NotHere />
  const { title, say: words } = aboutPot(pot), broke = pot.stage === "broke"
  return (
    <MemberPage at="shelf">
      <BackLink to="shelf">My pots</BackLink>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-16 gap-y-8 max-lg:grid-cols-1">
        <OnShelf pot={pot} />
        <div>
          <TagName tag={pot.tag} size="mid" />
          <h1 className="mt-3">{title}</h1>
          <p className="mt-3 max-w-[46ch]">{words}</p>
          {broke && pot.note && <Kindly pot={pot} />}
          <Next pot={pot} />
          <h2 data-known className="mt-12 mb-3 text-h4 max-md:mt-10">From mud to {kindOf(pot)}</h2>
          <Way pot={pot} className="-mx-4" />
        </div>
      </div>
    </MemberPage>
  )
}
/* It stands on the shelf where it really is, and the bottom of it is one press away */
function OnShelf({ pot }: { pot: PotData }) {
  const [over, setOver] = React.useState(false), where = whereIs(pot), hot = isHot(pot)
  return (
    <section data-name="The pot" className="lg:sticky lg:top-6 lg:self-start">
      <button type="button" aria-pressed={over} aria-label={over ? "Stand it up again" : "Turn it over and see its tag"} onClick={() => setOver(!over)} className="turn w-full items-end justify-items-center rounded-card pt-6">
        <span data-away={over || undefined} data-load="hide" className="grid w-full justify-items-center"><Pot {...drawn(pot)} scale={3.4} className="-mb-1.5 max-w-9/10 max-md:[--pot:.62]" name={`${nameOf(pot.tag)}, a ${kindOf(pot)}`} /></span>
        <span data-away={!over || undefined} data-load="hide" className="w-full max-w-90 pb-3 max-md:max-w-60"><Underside tag={pot.tag} look={lookOf(pot.stage)} clay={pot.clay} glaze={pot.glaze} className="w-full" /></span>
      </button>
      <span className="plank block" data-hot={hot || undefined} />
      <div className="flex items-center justify-between gap-4 pt-4"><b className="font-head text-h4 font-heading">{where}</b><Button variant="ghost" className="-mr-3 px-3 font-medium" onClick={() => setOver(!over)}><TurnIcon />{over ? "Stand it up" : "Turn it over"}</Button></div>
      {pot.glaze && <p className="text-muted-foreground">Glaze: {GLAZES[pot.glaze].name}{pot.dip ? ", dipped halfway" : ""}. {pot.stage === "waiting" ? "It's dull powder until it melts." : pot.stage === "glaze" ? "This is how it looked when it went in." : ""}</p>}
    </section>
  )
}
/* What happened, in the words of whoever found it */
const Kindly = ({ pot }: { pot: PotData }) => (
  <blockquote className="mt-6 rounded-row bg-card p-6"><p>“{pot.note}”</p><footer className="mt-3 text-sm text-muted-foreground">{STAFF.nora.name}, who opened the kiln</footer></blockquote>
)
/* The one thing to do now. Most of the time there's nothing, and then nothing stands here */
function Next({ pot }: { pot: PotData }) {
  const [asks, setAsks] = React.useState(false), name = nameOf(pot.tag)
  const take = () => { step(pot.id, "home"); go(`at-home/${pot.id}`) }
  const pieces = (words: string) => { change((s) => { s.pots = s.pots.filter((p) => p.id !== pot.id) }); go("shelf"); say(words, { name: "Undo", run: () => { change((s) => { s.pots = [...s.pots, pot] }); putBack(pot) } }) }
  if (pot.stage === "ready") return <Button className="mt-7 max-md:w-full" {...to(`glaze/${pot.id}`)}>Pick a glaze</Button>
  if (pot.stage === "out") return (
    <>
      <Button className="mt-7 max-md:w-full" data-go={`at-home/${pot.id}`} onClick={take}>I have it</Button>
      <p className="mt-3 text-sm text-muted-foreground">Press it when it's in your hand, so the shelf is free.</p>
    </>
  )
  if (pot.stage === "broke") return (
    <>
      <div className="mt-7 flex flex-wrap gap-4 max-md:grid"><Button onClick={() => pieces(`The pieces of ${name} wait for you on shelf C.`)}>Keep the pieces for me</Button><Button variant="secondary" onClick={() => setAsks(true)}>Throw them away</Button></div>
      <Dialog open={asks} onOpenChange={setAsks}><DialogContent>
        <DialogHeader><DialogTitle>Throw {name} away?</DialogTitle><DialogDescription>Nora puts the pieces into the bin today. Fired clay can't become clay again.</DialogDescription></DialogHeader>
        <DialogFooter><Button variant="destructive" onClick={() => { setAsks(false); pieces(`${name} is gone.`) }}>Throw it away</Button><Button variant="secondary" onClick={() => setAsks(false)}>Keep it</Button></DialogFooter>
      </DialogContent></Dialog>
    </>
  )
  return null
}

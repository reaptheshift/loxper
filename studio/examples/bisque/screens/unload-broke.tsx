/* Telling somebody that their pot broke. Nobody types much in gloves, so one press writes the first sentence, and every word of it can be
   changed. No jokes here */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { kilnFrom, KILNS } from "@/data/kilns"
import { firstName } from "@/data/people"
import { GLAZES, nameOf, NOW, type Pot as PotData } from "@/data/pots"
import { kindOf } from "@/data/story"
import { time } from "@/data/when"
import { CameraIcon } from "@/drawings/icons"
import { Pot } from "@/drawings/pot"
import { go, say } from "@/lib/studio"
import { drawn } from "@/pieces/board"
import { Choice, Tile } from "@/pieces/choice"
import { change, step, useApp } from "@/state"

const WHY = (pot: PotData): Record<string, [name: string, words: string]> => {
  const it = kindOf(pot), kiln = KILNS[kilnFrom(pot.kiln, "pip")].name
  return {
    crack: ["It cracked", pot.note ?? `It cracked while ${kiln} was cooling. That happens when a wall is thinner on one side, and nobody can see it before. I kept every piece for you.`],
    stuck: ["It stuck to the shelf", `The glaze ran down and glued your ${it} to the kiln shelf, and it broke when I took it off. I kept every piece for you.`],
    fell: ["I dropped it", `Your ${it} came out whole, and then it fell out of my hands. I'm sorry. I kept every piece for you.`],
  }
}
export function Tell({ pot, back }: { pot: PotData; back: string }) {
  const app = useApp(), why = WHY(pot), told = app.told[pot.id], who = firstName(pot.who), name = nameOf(pot.tag), others = app.pots.filter((p) => p.who === pot.who && p.stage === "broke" && p.id !== pot.id).length
  const [reason, setReason] = React.useState("crack"), [words, setWords] = React.useState(why.crack[1]), [asks, setAsks] = React.useState(false), [empty, setEmpty] = React.useState(false)
  const own = !Object.values(why).some(([, w]) => w === words), leave = () => (own && !told && words.trim() ? setAsks(true) : go(back))
  const send = () => { if (!words.trim()) return setEmpty(true); change((s) => { s.told[pot.id] = NOW }); step(pot.id, "broke", { note: words.trim() }); go(back); say(`${who} knows about ${name}.`) }
  return (
    <>
      <Sheet open onOpenChange={(open) => !open && leave()}>
        <SheetContent>
          <SheetHeader className="shrink-0"><SheetTitle className="text-h3">{name} broke</SheetTitle><SheetDescription>{who}'s {kindOf(pot)}{pot.glaze ? `, ${GLAZES[pot.glaze].name}` : ""}. {others ? `${who} has lost ${others} before.` : `It's the first one ${who} has lost.`}</SheetDescription></SheetHeader>
          <div data-name="The photo" className="relative flex shrink-0 flex-col items-center overflow-hidden rounded-row bg-secondary pt-5"><Pot {...drawn(pot)} look="shiny" broken scale={1.2} className="-mb-1 max-md:[--pot:.75]" name={`The photo of ${name}, broken`} /><span className="plank w-full" />{!told && <Button variant="secondary" size="icon" aria-label="Take the photo again" className="absolute top-3 right-3 size-14" onClick={() => say("The camera opens here.")}><CameraIcon /></Button>}</div>
          {told ? <section data-name="What you wrote"><h3 className="mb-3 text-h5">You wrote to {who} at {time(told)}</h3><blockquote className="rounded-row bg-card p-5">“{pot.note}”</blockquote><p className="mt-3 text-sm text-muted-foreground">It went by email and to the phone, with the photo. The pieces are on shelf C.</p></section> : (
            <form id="tell" className="grid shrink-0 gap-6" onSubmit={(e) => { e.preventDefault(); send() }}>
              <fieldset><legend className="mb-2 font-head text-h5 font-heading">What happened?</legend><Choice label="What happened" value={reason} onChange={(v) => { setReason(v); setEmpty(false); if (!own || !words.trim()) setWords(why[v][1]) }} className="gap-2">{Object.entries(why).map(([id, [title]]) => <Tile key={id} value={id} className="min-h-14 content-center bg-secondary py-3 hover:bg-secondary-hover">{title}</Tile>)}</Choice></fieldset>
              <Field><div className="flex w-full justify-between gap-3"><FieldLabel htmlFor="words">Your words to {who}</FieldLabel>{empty && <span id="words-wrong" role="alert" className="font-medium text-destructive">Write a sentence</span>}</div><Textarea id="words" value={words} rows={5} aria-invalid={empty || undefined} aria-describedby={empty ? "words-wrong" : undefined} onChange={(e) => { setWords(e.target.value); setEmpty(false) }} /></Field>
            </form>
          )}
          <SheetFooter className="sticky -bottom-8 z-1 -mx-8 mt-auto -mb-8 shrink-0 bg-popover px-8 pt-4 pb-6 max-md:-bottom-5 max-md:-mx-5 max-md:-mb-5 max-md:px-5 max-md:py-4">{told ? <Button variant="secondary" className="min-h-14" onClick={() => go(back)}>Close</Button> : <><p className="w-full text-sm text-muted-foreground">{who} gets it by email and on the phone, with the photo. Put the pieces on shelf C.</p><Button type="submit" form="tell" className="min-h-16 max-md:grow">Send it to {who}</Button><Button variant="secondary" className="min-h-14" onClick={leave}>Not now</Button></>}</SheetFooter>
        </SheetContent>
      </Sheet>
      <Dialog open={asks} onOpenChange={setAsks}><DialogContent className="max-md:max-w-80">
        <DialogHeader><DialogTitle>Throw away your words?</DialogTitle><DialogDescription>{who} hasn't got them yet.</DialogDescription></DialogHeader>
        <DialogFooter><Button variant="destructive" className="min-h-14" onClick={() => go(back)}>Throw them away</Button><Button variant="secondary" className="min-h-14" onClick={() => setAsks(false)}>Keep writing</Button></DialogFooter>
      </DialogContent></Dialog>
    </>
  )
}

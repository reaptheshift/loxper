/* A new pot, with one clean finger: a photo, three presses, and it has a name. The most used answer is already chosen */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { CLAYS, KINDS, NOW, SIZES, type Clay, type Pot as PotData, type Shape } from "@/data/pots"
import { CameraIcon } from "@/drawings/icons"
import { Lump } from "@/drawings/lump"
import { heightOf, Pot, reachOf } from "@/drawings/pot"
import { go, say } from "@/lib/studio"
import { Choice, Tile } from "@/pieces/choice"
import { BackLink, MemberPage, PageHead } from "@/pieces/frame"
import { change, potOf, useApp } from "@/state"

/* The next tag that's free. In the finished app the server gives it */
export const NEW_TAG = ["fox", 12] as const
/* The same shape three times, each one bigger, so the answer is seen before it's read */
const BIG = { one: 0.48, two: 0.72, arms: 1 }
const fits = (shape: Shape) => { const [left, right] = reachOf(shape); return Math.min(50 / heightOf(shape), 108 / (left + right)) }
const sizeFor = (shape: Shape) => (shape === "plate" ? "arms" : shape === "mug" || shape === "vase" ? "one" : "two")

export function NewPot() {
  const app = useApp(), [shape, setShape] = React.useState<Shape>("mug"), [clay, setClay] = React.useState<Clay>("gray"), [size, setSize] = React.useState("one"), [more, setMore] = React.useState(false), shown = more ? KINDS : KINDS.slice(0, 4)
  const send = () => {
    const pot: PotData = { id: NEW_TAG.join("-"), tag: [...NEW_TAG], who: app.me, shape, clay, stage: "drying", on: { drying: NOW } }
    if (!potOf(app, pot.id)) change((s) => { s.pots = [pot, ...s.pots] })
    else change((s) => { s.pots = s.pots.map((p) => (p.id === pot.id ? pot : p)) })
    go(`tag/${pot.id}`)
  }
  return (
    <MemberPage bar={false}>
      <PageHead over={<BackLink to="shelf">My pots</BackLink>} title="What did you make?" />
      <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-x-16 gap-y-8 max-lg:grid-cols-1">
        <section data-name="The photo" className="lg:sticky lg:top-6 lg:self-start">
          <div className="flex aspect-[4/3] flex-col items-center justify-end overflow-hidden rounded-row bg-secondary max-md:aspect-[3/2]">
            <Pot shape={shape} look="wet" clay={clay} scale={2} className="-mb-1.5 max-w-4/5 max-md:[--pot:.75]" name="Your photo" />
            <span className="plank w-full" />
          </div>
          <Button variant="secondary" className="mt-3 max-md:w-full" onClick={() => say("The camera opens here.")}><CameraIcon />Take it again</Button>
        </section>
        <form className="grid gap-10 max-md:gap-8" onSubmit={(e) => { e.preventDefault(); send() }}>
          <fieldset><legend className="mb-3 font-head text-h4 font-heading">It's a</legend>
            <Choice label="What it is" value={shape} onChange={(v) => { setShape(v as Shape); setSize(sizeFor(v as Shape)) }} className="grid-cols-4 max-md:grid-cols-2">
              {shown.map(([id, name]) => <Tile key={id} value={id} picture={<Pot shape={id} look="wet" className="h-auto max-h-18 w-auto max-w-3/4" />}>{name}</Tile>)}
            </Choice>
            {!more && <Button type="button" variant="secondary" className="mt-3" aria-expanded={more} onClick={() => setMore(true)}>3 more shapes</Button>}
          </fieldset>
          <fieldset><legend className="mb-3 font-head text-h4 font-heading">How big?</legend>
            <Choice label="How big it is" value={size} onChange={setSize} className="grid-cols-3 max-md:grid-cols-1 max-md:gap-2">{SIZES.map(([id, name]) => <Tile key={id} value={id} beside picture={<Pot shape={shape} look="wet" scale={fits(shape) * BIG[id]} className="max-md:[--pot:.7]" />}>{name}</Tile>)}</Choice>
          </fieldset>
          <fieldset><legend className="mb-3 font-head text-h4 font-heading">From which clay?</legend>
            <Choice label="The clay" value={clay} onChange={(v) => setClay(v as Clay)} className="grid-cols-3 max-md:grid-cols-1 max-md:gap-2">{CLAYS.map(([id, name, like]) => <Tile key={id} value={id} beside note={like} picture={<Lump clay={id} className="max-md:h-10" />} className="content-start">{name}</Tile>)}</Choice>
          </fieldset>
          <div className="max-md:sticky max-md:bottom-0 max-md:-mx-4 max-md:bg-background max-md:px-4 max-md:py-4"><Button type="submit" data-go="tag/fox-12" className="max-md:w-full">Give it a tag</Button></div>
        </form>
      </div>
    </MemberPage>
  )
}

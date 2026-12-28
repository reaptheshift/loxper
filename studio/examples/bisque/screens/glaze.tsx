/* Choosing a glaze: the test tiles from the wall, and the pot itself next to them in the one that's chosen. The app knows what the pot is,
   so it says when a glaze is wrong for it */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel } from "@/components/ui/field"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SHELF_COSTS } from "@/data/kilns"
import { GLAZES, nameOf, type GlazeId } from "@/data/pots"
import { kindOf } from "@/data/story"
import { Pot } from "@/drawings/pot"
import { TestTile } from "@/drawings/tile"
import { go, say } from "@/lib/studio"
import { Choice, Tile } from "@/pieces/choice"
import { BackLink, MemberPage, PageHead } from "@/pieces/frame"
import { NotHere } from "@/screens/lost"
import { potOf, putBack, step, useApp } from "@/state"

const FOR_FOOD = ["mug", "bowl", "plate", "jug", "teapot"], ALL = Object.keys(GLAZES) as GlazeId[]
export function Glaze({ args: [id] }: { args: string[] }) {
  const pot = potOf(useApp(), id), [glaze, setGlaze] = React.useState<GlazeId>("pond"), [melted, setMelted] = React.useState("after"), [dip, setDip] = React.useState("whole"), [wiped, setWiped] = React.useState(false), [missed, setMissed] = React.useState(false), foot = React.useRef<HTMLButtonElement>(null)
  if (!pot) return <NotHere />
  const it = kindOf(pot), eats = FOR_FOOD.includes(pot.shape), chosen = GLAZES[glaze], wrong = eats && !chosen.food, half = dip === "half" ? "half" as const : undefined
  const send = () => {
    if (!wiped) { setMissed(true); foot.current?.scrollIntoView({ block: "center" }); return foot.current?.focus() }
    const before = pot
    step(pot.id, "waiting", { glaze, dip: half }); go(`pot/${pot.id}`)
    say(`${nameOf(pot.tag)} wears ${chosen.name}. Shelf D, please.`, { name: "Undo", run: () => { putBack(before); go(`glaze/${before.id}`) } })
  }
  const group = (name: string, note: string, list: GlazeId[]) => (
    <div><h2 className="text-h4">{name}</h2><p className="mb-3 text-sm text-muted-foreground">{note}</p>
      <div className="grid grid-cols-3 gap-3 max-md:grid-cols-2">{list.map((g) => <Tile key={g} value={g} picture={<TestTile glaze={g} className="h-20" />} note={GLAZES[g].look} className="content-start">{GLAZES[g].name}</Tile>)}</div>
    </div>
  )
  /* On a computer it stands under the pot it changes, and on a phone after the glazes, so the pot at the top stays small */
  const howMuch = (
    <fieldset><legend className="mb-3 font-head text-h4 font-heading">How much of it?</legend>
      <Choice label="How much" value={dip} onChange={setDip} className="grid-cols-2">{([["whole", "All over", undefined], ["half", "Dipped halfway", "half"]] as const).map(([v, name, d]) => <Tile key={v} value={v} picture={<Pot shape={pot.shape} clay={pot.clay} look="shiny" glaze={glaze} dip={d} className="h-auto max-h-17 w-auto max-w-4/5" />}>{name}</Tile>)}</Choice>
    </fieldset>
  )
  return (
    <MemberPage bar={false}>
      <PageHead over={<BackLink to={`pot/${pot.id}`}>{nameOf(pot.tag)}</BackLink>} title="Pick a glaze" />
      <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-x-16 gap-y-8 max-lg:grid-cols-1">
        <section data-name="Your pot in this glaze" className="lg:sticky lg:top-6 lg:self-start max-lg:sticky max-lg:top-0 max-lg:z-10 max-lg:-mx-4 max-lg:bg-background max-lg:px-4 max-lg:pb-3">
          <div className="grid justify-items-center max-lg:grid-cols-[minmax(0,1fr)] max-lg:items-end">
            <span data-load="hide" className="px-4"><Pot shape={pot.shape} clay={pot.clay} look={melted === "after" ? "shiny" : "dusty"} glaze={glaze} dip={half} scale={2.6} className="-mb-1.5 max-lg:[--pot:.65]" name={`Your ${it} in ${chosen.name}`} /></span>
            <span className="plank w-full" />
          </div>
          <div className="mt-4 flex items-center justify-between gap-4"><b className="font-head text-h4 font-heading">{chosen.name}</b>
            <Tabs value={melted} onValueChange={setMelted}><TabsList aria-label="When"><TabsTrigger value="before">Today</TabsTrigger><TabsTrigger value="after">After the fire</TabsTrigger></TabsList></Tabs>
          </div>
          <p className="mt-2 text-muted-foreground max-md:hidden">{melted === "after" ? "More or less like this. The kiln has the last word." : "Glaze is dull powder until it melts, so don't worry about the color."}</p>
          <div className="mt-8 max-lg:hidden">{howMuch}</div>
        </section>
        <form className="grid gap-10 max-md:gap-8" onSubmit={(e) => { e.preventDefault(); send() }}>
          <Choice label="The glaze" value={glaze} onChange={(v) => setGlaze(v as GlazeId)} className="gap-9">
            {group(eats ? `Good for a ${it}` : "Safe for food", "You can eat and drink from these", ALL.filter((g) => GLAZES[g].food))}
            {group("Only to look at", "They're rough, and copper gets into food", ALL.filter((g) => !GLAZES[g].food))}
          </Choice>
          {wrong && <p role="alert" className="rounded-row bg-warning-soft p-5 text-warning"><b className="font-semibold">Nobody should eat from this {it} then.</b> {chosen.name} is fine for a vase. Choose one from the first group, or keep the {it} for keys.</p>}
          <div className="lg:hidden">{howMuch}</div>
          <div data-name="Wipe the foot">
            <h2 className="text-h4">Wipe the foot</h2>
            <p className="mt-1 max-w-[52ch]">Melted glaze is glue. Leave half a centimeter of bare clay at the bottom, or your {it} stays on the kiln shelf for good. That's €{SHELF_COSTS} and one {it}.</p>
            <Field orientation="horizontal" className="mt-2"><FieldLabel><Checkbox ref={foot} checked={wiped} aria-invalid={missed || undefined} onCheckedChange={(v) => { setWiped(v === true); setMissed(false) }} />The foot is clean</FieldLabel></Field>
            {missed && <p role="alert" className="mt-1 font-medium text-destructive">Turn it over and wipe it first, then tick this.</p>}
          </div>
          <div data-name="Done" className="flex flex-wrap items-center gap-x-6 gap-y-3"><Button type="submit" className="max-md:w-full">It's glazed</Button>{!wiped && <p className={missed ? "font-medium text-destructive" : "text-muted-foreground"}>One thing is missing: a clean foot</p>}</div>
        </form>
      </div>
    </MemberPage>
  )
}

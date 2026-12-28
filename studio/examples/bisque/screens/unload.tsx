/* Taking pots out. The app goes shelf by shelf from the top, the way a kiln is emptied, so most of the time it's one press for each pot.
   The place where a pot stood stays as an outline */
import * as React from "react"
import { CheckIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { afterwards, coldAt, isMelted, kilnFrom, KILNS, mayOpen, openAt, packed, SAFE, tempAt, wasIn } from "@/data/kilns"
import { firstName } from "@/data/people"
import { GLAZES, nameOf, type KilnId, type Pot as PotData } from "@/data/pots"
import { kindOf } from "@/data/story"
import { at, atNight, time } from "@/data/when"
import { count, degrees, Many } from "@/data/words"
import { Kiln } from "@/drawings/kiln"
import { Pot, reachOf } from "@/drawings/pot"
import { Underside } from "@/drawings/scratch"
import { go, say, to } from "@/lib/studio"
import { cn } from "@/lib/utils"
import { drawn } from "@/pieces/board"
import { Choice, Tile } from "@/pieces/choice"
import { BackLink, PageHead, StaffPage } from "@/pieces/frame"
import { TagName } from "@/pieces/tag"
import { change, potOf, putBack, step, useApp } from "@/state"
import { Tell } from "./unload-broke"

export const Unload = ({ args: [id] }: { args: string[] }) => { const kiln = kilnFrom(id, "pip"); return mayOpen(useApp().runs[kiln]) ? <Out kiln={kiln} /> : <Hot kiln={kiln} /> }
/* The same page, with the letter to its maker open over it */
export function Broke({ args: [id] }: { args: string[] }) {
  const pot = potOf(useApp(), id)
  return <><Out kiln={kilnFrom(pot?.kiln, "pip")} at={id} />{pot && <Tell key={id} pot={pot} back={`unload/${kilnFrom(pot.kiln, "pip")}`} />}</>
}

function Out({ kiln, at: asked }: { kiln: KilnId; at?: string }) {
  const app = useApp(), run = app.runs[kiln], { name } = KILNS[kiln], next = afterwards(run)
  /* Their places are counted once, so nothing moves while the kiln gets empty */
  const [order] = React.useState(() => packed(wasIn(app, run), kiln).map((row) => row.map((p) => p.id)))
  const rows = order.map((row) => row.flatMap((id) => potOf(app, id) ?? [])), pots = rows.flat(), left = pots.filter((p) => p.stage === run.kind), out = pots.filter((p) => p.stage === next.stage).sort((a, b) => +new Date(a.on[next.stage]!) - +new Date(b.on[next.stage]!)), broke = pots.filter((p) => p.stage === "broke")
  const [chosen, setChosen] = React.useState(asked), pot = pots.find((p) => p.id === chosen && p.stage !== "broke") ?? left[0], [fresh, setFresh] = React.useState("")
  const drawing = React.useRef<HTMLDivElement>(null)
  /* A light behind the pot it's about, in the drawing that belongs to everybody */
  React.useLayoutEffect(() => drawing.current?.querySelectorAll("[data-pot]").forEach((el) => el.toggleAttribute("data-now", el.getAttribute("data-pot") === pot?.id)))
  const take = (p: PotData) => { step(p.id, next.stage); setChosen(undefined); setFresh(p.id); say(`${nameOf(p.tag)} is on shelf ${next.shelf}.`, { name: "Undo", run: () => { putBack(p); setChosen(p.id) } }) }
  return (
    <StaffPage at="kilns">
      <PageHead className="mb-6" over={<BackLink to="kilns">Kilns</BackLink>} title={left.length ? `${Many(left.length)} still in ${name}` : `${name} is empty`} note={left.length ? "Start at the top. Turn each one over and look for its tag." : `${count(out.length, "pot")} on shelf ${next.shelf}${broke.length ? `, and ${count(broke.length, "pot")} broke` : ""}.`} />
      <div className="grid grid-cols-[minmax(0,1.200fr)_minmax(0,1fr)] gap-x-8 gap-y-10 max-md:grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-x-14">
        <section data-name={name} className="self-end max-md:mx-auto max-md:w-full max-md:max-w-75">
          <div ref={drawing} className="[&_[data-now]>rect]:fill-clay-shine/25"><Kiln kiln={kiln} rows={rows} temp={tempAt(run)} open melted ghost={(p) => p.stage !== run.kind} onPot={(p) => (p.stage === "broke" ? go(`broke/${p.id}`) : setChosen(p.id))} name={`${name}, open. Press the pot you're holding`} /></div>
          <span className="plank -mt-1 block" />
        </section>
        {pot ? <Hand key={pot.id} pot={pot} shelf={next.shelf} inside={pot.stage === run.kind} onTake={() => take(pot)} onBack={() => { putBack({ ...pot, stage: run.kind, kiln }); setChosen(pot.id) }} /> : <Turned kiln={kiln} />}
        <div className="col-span-full grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-x-14">
          <OnShelf pots={out} letter={next.shelf} fresh={fresh} onPot={setChosen} />
          {!!broke.length && <section data-name="What broke"><h2 data-known className="mb-3 text-h4">Broke</h2><div className="grid gap-3">{broke.map((p) => <Broken key={p.id} pot={p} />)}</div></section>}
        </div>
      </div>
    </StaffPage>
  )
}
/* The pot that's in somebody's hand now: how it looks, and what should be scratched into its bottom */
function Hand({ pot, shelf, inside, onTake, onBack }: { pot: PotData; shelf: string; inside: boolean; onTake: () => void; onBack: () => void }) {
  const who = firstName(pot.who)
  return (
    <section data-name="The pot in your hand" className="self-end">
      <div className="flex items-end justify-between gap-3 px-1"><span data-load="hide" className="min-w-0"><Pot {...drawn(pot)} look="shiny" scale={1.25} className="-mb-1 lg:[--pot:1.5]" name={`${nameOf(pot.tag)}, a ${kindOf(pot)}`} /></span><span data-load="hide" className="mb-3 w-22 shrink-0 lg:w-34"><Underside tag={pot.tag} look="shiny" clay={pot.clay} glaze={pot.glaze} className="w-full" /></span></div>
      <span data-known className="plank block" />
      <TagName tag={pot.tag} size="mid" className="mt-4" />
      <p className="mt-1">{who}'s {kindOf(pot)}{pot.glaze ? `, ${GLAZES[pot.glaze].name}` : ""}</p>
      {inside ? (
        <div className="mt-5 grid gap-3"><Button className="min-h-18" onClick={onTake}>It's on shelf {shelf}</Button><Button variant="secondary" className="min-h-14" {...to(`broke/${pot.id}`)}>It broke</Button><p className="text-sm text-muted-foreground">{who} hears that it's out as soon as you press.</p></div>
      ) : (
        <div className="mt-5 grid gap-3"><p className="flex items-center gap-2 font-medium"><CheckIcon className="text-success" />On shelf {shelf} since {time(pot.on[shelf === "C" ? "out" : "ready"]!)}</p><Button variant="secondary" className="min-h-14" onClick={onBack}>No, it's still in the kiln</Button><Button variant="secondary" className="min-h-14" {...to(`broke/${pot.id}`)}>It broke</Button></div>
      )}
    </section>
  )
}
/* What's out already, under the letter that's painted on the shelf. As many on one board as really stand on it, counted in millimeters */
const BOARD = 660, wide = (p: PotData) => reachOf(p.shape)[0] + reachOf(p.shape)[1] + 24
const boards = (pots: PotData[]) => pots.reduce<PotData[][]>((rows, p) => { const last = rows.at(-1)!; if (last.length && [...last, p].reduce((n, x) => n + wide(x), 0) > BOARD) rows.push([p]); else last.push(p); return rows }, [[]])
function OnShelf({ pots, letter, fresh, onPot }: { pots: PotData[]; letter: string; fresh: string; onPot: (id: string) => void }) {
  return (
    <section data-slot="board" data-name={`Shelf ${letter}`} className="max-md:[--pot:.8]">
      <h2 data-known className="sr-only">Shelf {letter}</h2>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-x-4">
        {boards(pots).map((row, i) => (
          <React.Fragment key={i}>
            {!i && <span data-known aria-hidden="true" className="relative bottom-[.06em] pl-1 font-head text-huge leading-[.74]! font-heading text-paint">{letter}</span>}
            <div className="col-start-2 flex min-h-24 items-end">{row.map((p) => <button key={p.id} type="button" aria-label={`${nameOf(p.tag)}, on shelf ${letter}`} onClick={() => onPot(p.id)} className="grid min-h-tap min-w-tap content-end justify-items-center rounded-md px-1.5 hover:bg-ghost-hover"><span data-load="hide" className={cn("-mb-0.5", fresh === p.id && "lands")}><Pot {...drawn(p)} scale={0.5} /></span></button>)}</div>
            <span data-known className="plank col-span-full" />
          </React.Fragment>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{!pots.length ? "Nothing is out yet." : pots.length === 1 ? "One out today, and its maker knows." : `${pots.length} out today, and their makers know.`}</p>
    </section>
  )
}
/* Red is what needs you: somebody has to hear it from a person, and not find an empty place on the shelf */
function Broken({ pot }: { pot: PotData }) {
  const who = firstName(pot.who), told = useApp().told[pot.id]
  return (
    <div className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-4 rounded-row bg-card p-4 max-md:grid-cols-[56px_minmax(0,1fr)]">
      <span data-load="hide"><Pot {...drawn(pot)} className="mx-auto h-16 w-auto" /></span>
      <span><TagName tag={pot.tag} bare="fill-card" /><span className={cn("block font-medium", told ? "text-muted-foreground" : "text-destructive")}>{told ? `${who} knows since ${time(told)}` : `${who} doesn't know yet`}</span></span>
      <Button variant="secondary" className="min-h-14 max-md:col-span-full" {...to(`broke/${pot.id}`)}>{told ? "What you wrote" : `Write to ${who}`}</Button>
    </div>
  )
}
/* The kiln is empty, and only now anybody can say how the firing went */
const HOW = [["good", "As it should", "Shiny, and nothing ran"], ["hot", "Too hot", "Glazes ran down to the shelf"], ["cold", "Not hot enough", "Some are still dull and rough"]]
function Turned({ kiln }: { kiln: KilnId }) {
  const [how, setHow] = React.useState("good"), app = useApp(), next = app.plans[kiln], { name } = KILNS[kiln]
  return (
    <form data-name="How it turned out" className="self-end" onSubmit={(e) => { e.preventDefault(); change((s) => { s.turned[kiln] = HOW.find(([id]) => id === how)![1] }); go("kilns"); say(`Written down. ${name} fires again ${at(next.start)}.`) }}>
      <h2 className="text-h4">How did it turn out?</h2>
      <p className="mt-2 mb-4 text-muted-foreground">Whoever fires {name} next will see it.</p>
      <Choice label="How it turned out" value={how} onChange={setHow}>{HOW.map(([id, name, more]) => <Tile key={id} value={id} note={more} className="pr-12">{name}</Tile>)}</Choice>
      <Button type="submit" className="mt-5 min-h-16 max-md:w-full">Write it down</Button>
    </form>
  )
}
/* Somebody wants to take pots out of a kiln that's still hot. There's nothing to press here but the way back */
function Hot({ kiln }: { kiln: KilnId }) {
  const app = useApp(), run = app.runs[kiln], { name } = KILNS[kiln]
  return (
    <StaffPage at="kilns">
      <PageHead over={<BackLink to="kilns">Kilns</BackLink>} title={`${name} is too hot`} />
      <div className="grid grid-cols-2 items-end gap-x-8 gap-y-8 max-md:grid-cols-1 lg:gap-x-16">
        <div className="max-md:mx-auto max-md:max-w-60"><Kiln kiln={kiln} rows={packed(wasIn(app, run), kiln)} temp={tempAt(run)} melted={isMelted(run)} name={`${name}, ${degrees(tempAt(run))}`} /><span className="plank -mt-1 block" /></div>
        <div><div role="alert" className="rounded-row bg-heat p-6 text-on-heat"><h2>{degrees(tempAt(run))}</h2><p className="mt-2 font-medium">Don't open it before {at(openAt(run))}. It's under {degrees(SAFE)} at {atNight(coldAt(run))}.</p></div><Button variant="secondary" className="mt-6 min-h-16" {...to("kilns")}>Back to the kilns</Button></div>
      </div>
    </StaffPage>
  )
}

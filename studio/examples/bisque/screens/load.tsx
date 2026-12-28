/* Planning a firing. A full kiln costs the same €28 as an empty one, so the first thing said here is how much room is left, counted the way
   everybody in the studio counts it: in mugs. What may not go in says why, and when it may */
import * as React from "react"
import { CheckIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { dryOn, fill, FIRING_COSTS, goes, KILN_IDS, kilnFrom, KILNS, kindName, KINDS_OF_FIRING, mayOpen, openAt, packed, SHELF_COSTS, sorted, stillIn, tempAt, waitingFor, whenAllDry, type FiringKind, type Plan } from "@/data/kilns"
import { firstName } from "@/data/people"
import { nameOf, NOW, type Pot as PotData } from "@/data/pots"
import { at, big, day, daysBetween, onDay, time } from "@/data/when"
import { count, degrees, euros } from "@/data/words"
import { Animal } from "@/drawings/animals"
import { Kiln } from "@/drawings/kiln"
import { Pot } from "@/drawings/pot"
import { go, say } from "@/lib/studio"
import { cn } from "@/lib/utils"
import { drawn } from "@/pieces/board"
import { Choice, Tile } from "@/pieces/choice"
import { BackLink, PageHead, StaffPage } from "@/pieces/frame"
import { change, useApp } from "@/state"

const local = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`

export function Load({ args: [id] }: { args: string[] }) {
  const app = useApp(), kiln = kilnFrom(id, "bertha"), { name, shelves } = KILNS[kiln], run = app.runs[kiln]
  const [plan, setPlan] = React.useState<Plan>(app.plans[kiln]), [asks, setAsks] = React.useState<PotData>(), [starts, setStarts] = React.useState(false)
  const { may, young } = sorted(app, plan), going = goes(app, plan), { free, share, each, eachFull } = fill(going, kiln), rows = packed(may, kiln), other: FiringKind = plan.kind === "bisque" ? "glaze" : "bisque"
  const first = app.plans[kiln].start, ready = mayOpen(run) && !stillIn(app, kiln).length, lateOnes = sorted(app, { ...plan, start: first, anyway: plan.anyway }).young, later = lateOnes.length ? local(whenAllDry(lateOnes)) : undefined, now = plan.start === NOW
  /* The times worth thinking about: now when the kiln is free, the one that's planned, and the first one when everything is dry */
  const times = [...new Set([...(ready ? [NOW] : []), first, ...(later && later > first ? [later] : [])])], never = waitingFor(other, app.pots), glazing = KILN_IDS.map((k) => app.plans[k]).find((p) => p.kiln !== kiln && p.kind === "glaze")
  const swap = (key: "left" | "anyway", pot: string) => setPlan((p) => ({ ...p, [key]: p[key].includes(pot) ? p[key].filter((x) => x !== pot) : [...p[key], pot] }))
  const press = (p: PotData) => (plan.anyway.includes(p.id) ? swap("anyway", p.id) : swap("left", p.id))
  const title = !going.length ? `Nothing goes into ${name} yet` : share > 0.95 ? `${name} is full` : share > 0.75 ? `${name} is nearly full` : share > 0.55 ? `There's room left in ${name}` : share > 0.4 ? `Half of ${name} is empty` : `${name} is mostly empty`
  const save = () => {
    const words = `${name} fires ${at(plan.start)}, with ${count(going.length, "pot")}.`
    change((s) => { s.plans[kiln] = { ...plan, sure: true } }); go("kilns"); say(words)
  }
  const start = () => {
    const ids = going.map((p) => p.id), old = app.runs[kiln]
    change((s) => { s.runs[kiln] = { kiln, kind: plan.kind, start: NOW, by: "nora" }; s.plans[kiln] = { kiln, kind: plan.kind, start: local(new Date(+openAt(s.runs[kiln]) + 6 * 3600e3)), by: "nora", left: [], anyway: [] }; s.pots = s.pots.map((p) => (ids.includes(p.id) ? { ...p, stage: plan.kind, kiln, on: { ...p.on, [plan.kind]: NOW } } : p.kiln === old.kiln ? { ...p, kiln: undefined } : p)) })
    setStarts(false); go("kilns"); say(`${name} is on. Leave it shut until ${at(openAt(app.runs[kiln]))}.`)
  }
  return (
    <StaffPage at="kilns">
      <PageHead className="mb-6" over={<BackLink to="kilns">Kilns</BackLink>} title={title} note={`A firing costs ${euros(FIRING_COSTS)}, full or not. ${going.length ? `Now that's ${euros(each)} a pot.${free ? ` With ${count(free, "more mug")} it would be ${euros(eachFull)}.` : ""}` : ""}`} />
      <div className="grid grid-cols-[minmax(0,1.150fr)_minmax(0,1fr)] gap-x-8 gap-y-10 max-md:grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:gap-x-14">
        <section data-name="What goes in" className="max-md:mx-auto max-md:w-full max-md:max-w-75 lg:sticky lg:top-6 lg:row-span-2 lg:self-start">
          <div data-load="solid"><Kiln kiln={kiln} rows={rows} ghost={(p) => plan.left.includes(p.id)} onPot={press} label={false} name={`${name} as it will be ${at(plan.start)}. Press a pot to leave it out`} className="-mr-4" /></div>
          <span className="plank -mt-1 block" />
        </section>
        <section data-name="The firing" className="md:max-lg:self-center">
          {!mayOpen(run) && <p data-name="It's still hot" className="mb-6 rounded-row bg-heat p-4 leading-snug text-on-heat"><b className="font-semibold">{name} is {degrees(tempAt(run))} now.</b> Load it {day(openAt(run))}, after {time(openAt(run))}.</p>}
          {mayOpen(run) && !!stillIn(app, kiln).length && <p className="mb-6 rounded-row bg-card p-4 leading-snug"><b className="font-semibold">{count(stillIn(app, kiln).length, "pot")} still in {name}.</b> Take them out first.</p>}
          {app.turned[kiln] && <p data-name="The last firing" className="mb-6 rounded-row bg-card p-4 leading-snug"><b className="font-semibold">The last firing:</b> {app.turned[kiln].toLowerCase()}.</p>}
          <div className="flex flex-col gap-7 lg:flex-row-reverse lg:items-start lg:justify-between">
          <Tabs value={plan.kind} onValueChange={(v) => setPlan((p) => ({ ...p, kind: v as FiringKind, start: first, left: [], anyway: [] }))}><TabsList aria-label="Which fire">{(["bisque", "glaze"] as const).map((k) => <TabsTrigger key={k} value={k} className="min-h-12">{KINDS_OF_FIRING[k].name}</TabsTrigger>)}</TabsList></Tabs>
          <div><p data-name="How much room is left"><b className="block font-head text-huge leading-[.8]! font-heading text-paint">{free}</b><span className="mt-3 block text-h4 font-medium">more mug{free === 1 ? "" : "s"} would fit</span></p>
          <p className="mt-1 text-sm text-muted-foreground">{count(going.length, "pot")} on {rows.filter((r) => r.some((p) => going.includes(p))).length} of {shelves} shelves, {degrees(KINDS_OF_FIRING[plan.kind].top)}.</p></div>
          </div>
        </section>
        <section data-name="Who goes in" className="col-span-full lg:col-span-1 lg:col-start-2">
            <h2 data-known className="text-h4">{plan.kind === "bisque" ? "Dry, on shelf A" : "Glazed, on shelf D"}</h2>
            <p data-known className="mb-3 text-sm text-muted-foreground">Press one to leave it out.</p>
            {may.length ? <Pots>{may.map((p) => <One key={p.id} pot={p} chosen={!plan.left.includes(p.id)} note={plan.anyway.includes(p.id) ? "Young, you checked" : firstName(p.who)} onPress={() => press(p)} />)}</Pots> : <p className="rounded-row bg-card p-5">{plan.kind === "bisque" ? "Nothing is dry yet." : "Nobody has glazed anything since the last firing."}</p>}
        </section>
        {/* When and the button come last, because they depend on what was chosen above */}
        <div className="col-span-full grid grid-cols-2 gap-x-14 gap-y-10 max-lg:grid-cols-1">
          {!!(young.length + never.length) && (
            <section data-name="What can't go in">
              <h2 data-known className="mb-3 text-h4">These can't go in</h2>
              <div className="grid gap-3">
                {!!young.length && <Pots few>{young.map((p) => <One key={p.id} pot={p} wet note={`Dry ${day(dryOn(p))}`} onPress={() => setAsks(p)} />)}</Pots>}
                {!!never.length && (
                  <div data-name="Wrong fire" className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5 rounded-row bg-card p-4 max-md:grid-cols-1">
                    <span data-load="hide" className="flex items-end gap-2">{never.slice(0, 4).map((p) => <Pot key={p.id} {...drawn(p)} scale={0.4} />)}</span>
                    <p className="leading-snug"><b className="font-semibold">{plan.kind === "bisque" ? `${count(never.length, "glazed pot")} on shelf D` : `${count(never.length, "raw pot")} on shelf A`}</b><br /><span className="text-sm text-muted-foreground">{plan.kind === "bisque" ? `They need ${degrees(KINDS_OF_FIRING.glaze.top)}, and this fire stops at ${degrees(KINDS_OF_FIRING.bisque.top)}. ${glazing ? `${KILNS[glazing.kiln].name} takes them ${onDay(glazing.start)}.` : "They wait for a glaze firing."}` : `Never fired. In a glaze firing they stick to the kiln shelf, and that's ${euros(SHELF_COSTS)} each time.`}</span></p>
                  </div>
                )}
              </div>
            </section>
          )}
          <section data-name="When it starts" className="self-start">
            <h2 data-known className="mb-3 text-h4">Start it</h2>
            {times.length > 1 ? (
              <Choice label="When it starts" value={plan.start} onChange={(v) => setPlan((p) => ({ ...p, start: v }))} className="grid-cols-2 max-md:grid-cols-1">
                {times.map((t) => { const with_ = sorted(app, { ...plan, start: t }), n = with_.may.filter((p) => !plan.left.includes(p.id)).length; return <Tile key={t} value={t} className="content-start pr-12" note={t === later ? `${count(n, "pot")}. The others wait ${count(daysBetween(first, t), "day")} longer` : count(n, "pot")}>{t === NOW ? "Now" : `${big(day(t))}, ${time(t)}`}</Tile> })}
              </Choice>
            ) : <p className="font-semibold">{big(at(plan.start))}</p>}
            <Button data-go="kilns" disabled={!going.length} className="mt-6 min-h-16 max-md:w-full" onClick={() => (now ? setStarts(true) : save())}>{now ? `Start ${name}` : `Plan it for ${day(plan.start)}`}</Button>
          </section>
        </div>
      </div>
      <Dialog open={!!asks} onOpenChange={(open) => !open && setAsks(undefined)}>{asks && <DialogContent>
        <DialogHeader><DialogTitle>{nameOf(asks.tag)} is {daysBetween(asks.on.drying!) < 1 ? "from today" : `${count(daysBetween(asks.on.drying!), "day")} old`}</DialogTitle><DialogDescription>Clay that's still wet inside bursts in the fire, and takes the pots around it with it. This one should be dry {at(dryOn(asks))}.</DialogDescription></DialogHeader>
        <DialogFooter><Button className="min-h-14" onClick={() => setAsks(undefined)}>Leave it out</Button><Button variant="secondary" className="min-h-14" onClick={() => { swap("anyway", asks.id); setAsks(undefined); say(`${nameOf(asks.tag)} goes in. You checked it.`) }}>I checked, it's dry</Button></DialogFooter>
      </DialogContent>}</Dialog>
      <Dialog open={starts} onOpenChange={setStarts}><DialogContent>
        <DialogHeader><DialogTitle>Start {name} now?</DialogTitle><DialogDescription>{count(going.length, "pot")}, {kindName(plan).toLowerCase()}, up to {degrees(KINDS_OF_FIRING[plan.kind].top)}. Nobody can open it before {at(openAt({ ...plan, start: NOW }))}. Is the lid down, and is nothing leaning on it?</DialogDescription></DialogHeader>
        <DialogFooter><Button className="min-h-14" onClick={start}>Start {name}</Button><Button variant="secondary" className="min-h-14" onClick={() => setStarts(false)}>Not yet</Button></DialogFooter>
      </DialogContent></Dialog>
    </StaffPage>
  )
}

const Pots = ({ children, few }: { children: React.ReactNode; few?: boolean }) => <div className={cn("grid gap-3 max-md:grid-cols-3 max-md:gap-2 max-md:[--pot:.76]", few ? "grid-cols-4" : "grid-cols-5")}>{children}</div>
/* One pot to press, large enough for a glove: how it looks, its animal and its number. wet: too young, so it's drawn as dark as it is */
function One({ pot, chosen, wet, note, onPress }: { pot: PotData; chosen?: boolean; wet?: boolean; note: React.ReactNode; onPress: () => void }) {
  return (
    <button type="button" data-slot="pot-button" data-load="solid" aria-pressed={wet ? undefined : !!chosen} aria-label={nameOf(pot.tag)} onClick={onPress} className={cn("relative grid cursor-pointer content-end justify-items-start rounded-row p-3 text-left press", chosen ? "bg-picked" : "bg-card hover:bg-secondary")}>
      {chosen && <span className="absolute right-2.5 bottom-2.5 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground"><CheckIcon className="size-4" /></span>}
      <span className="mb-2.5 flex h-20 w-full items-end">{wet ? <Pot {...drawn(pot)} look="wet" scale={0.5} className="min-w-0 shrink" /> : <Pot {...drawn(pot)} scale={0.5} className={cn("min-w-0 shrink", chosen === false && "opacity-45")} />}</span>
      <span className="flex items-center gap-1.5 font-head text-h5 font-heading"><Animal animal={pot.tag[0]} bare={chosen ? "fill-picked" : "fill-card"} className="h-6" />{pot.tag[1]}</span>
      <span className={cn("text-sm", chosen ? "text-foreground" : "text-muted-foreground")}>{note}</span>
    </button>
  )
}

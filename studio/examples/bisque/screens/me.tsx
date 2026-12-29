/* Me and Bisque: what's still mine this month, what I pay and when, which of the three messages come, and my email. The clay stands there as
   a pile, because "8.5 kg taken" doesn't tell anybody whether it's enough for one more mug */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CLAY_INCLUDED, CLAY_PRICE, MONTHLY, PEOPLE, STAFF, WHEELS_A_WEEK, type Member } from "@/data/people"
import { nameOf, NOW, type Pot as PotData } from "@/data/pots"
import { dateOf, daysBetween } from "@/data/when"
import { euros, many, Many } from "@/data/words"
import { Block, Wire } from "@/drawings/clay"
import { ArrowIcon } from "@/drawings/icons"
import { Pot, type PotProps } from "@/drawings/pot"
import { say, to } from "@/lib/studio"
import { drawn } from "@/pieces/board"
import { MemberPage, PageHead } from "@/pieces/frame"
import { change, mine, useApp } from "@/state"
import { usedIn } from "./wheels-days"

const kilo = (n: number) => `${n} kg`
const today = new Date(NOW), first = (away: number) => new Date(today.getFullYear(), today.getMonth() + away, 1), month = (d: Date) => new Intl.DateTimeFormat("en-GB", { month: "long" }).format(d)
/* A mug starts as half a kilo */
const MUG = 0.5
type Kind = "ready" | "out" | "broke"
const MESSAGES: { id: Kind; name: string; on: string; off?: string; pot: PotProps }[] = [
  { id: "ready", name: "Ready to glaze", on: "When it's back from the first fire", off: "You'll see it here, on shelf B", pot: { shape: "bowl", look: "bisque" } },
  { id: "out", name: "It's out", on: "When it stands on shelf C", off: "Look here yourself then. After six weeks a pot goes to the charity table", pot: { shape: "mug", look: "shiny", glaze: "night" } },
  { id: "broke", name: "It broke", on: "We always tell you this one", pot: { shape: "jug", look: "shiny", glaze: "yolk", broken: true } },
]
/* What was chosen stays chosen while the design is open */
let messages = { ready: true, out: true, where: "both" }
let newMail = ""

export function Me() {
  const app = useApp(), me = app.members.find((m) => m.id === app.me)!, pots = mine(app), home = pots.filter((p) => p.stage === "home").length, broke = pots.filter((p) => p.stage === "broke").length, days = daysBetween(me.since)
  const left = Math.max(0, CLAY_INCLUDED - me.clay), extra = Math.max(0, me.clay - CLAY_INCLUDED), used = usedIn(NOW.slice(0, 10), app.bookings, app.me), mugs = Math.floor(left / MUG), max = Math.max(CLAY_INCLUDED + 1, me.clay)
  return (
    <MemberPage at="me">
      <PageHead title={days ? `${days} days of mud` : "Day one"} note={`${me.name}, here since ${dateOf(me.since)}${days > 364 ? ` ${me.since.slice(0, 4)}` : ""}. ${pots.length ? `${Many(pots.length, "pot")} so far${home ? `, and ${many(home)} of them ${home === 1 ? "is" : "are"} at home` : ""}${broke ? `. ${Many(broke)} broke` : ""}.` : ""}`} />
      {!!pots.length && <SoFar pots={pots} />}
      <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-x-16 gap-y-12 lg:grid-rows-[auto_1fr] max-lg:grid-cols-1">
        <section data-name="What's left this month" className="lg:self-start">
          <div data-slot="hero">
            {/* The same block and the same wire as on Ines's page: under the wire is in the price, and what it cuts off is paid */}
            <div className="relative flex items-end justify-between gap-4 pr-5 pl-7">
              <Block kilos={me.clay} max={max} className="w-[44%] shrink-0" />
              <b className="relative bottom-[.055em] font-head text-[calc(var(--size-huge)*.98)] leading-[.74] proportional-nums font-heading text-paint">{extra || left}</b>
              <Wire max={max} />
            </div>
            <span className="plank block" />
          </div>
          <div className="flex items-baseline justify-between gap-4 pt-4"><h2 className="text-h4">{extra ? "You're past the ten" : mugs ? `Enough for ${many(mugs)} more ${mugs === 1 ? "mug" : "mugs"}` : "That was all of it"}</h2><span className="shrink-0 font-medium">{extra ? `${kilo(extra)} more` : `${kilo(left)} left`}</span></div>
          <p className="mt-2 text-muted-foreground">{extra ? `Everything over ${kilo(CLAY_INCLUDED)} is ${euros(CLAY_PRICE)} a kilo, on the next payment.` : `You took ${kilo(me.clay)} of ${CLAY_INCLUDED} in ${month(today)}. After that a kilo is ${euros(CLAY_PRICE)}, on the next payment.`} On {dateOf(first(1))} you get ten new ones.</p>
          <a href="#/wheels" data-name="Wheels this week" className="mt-7 flex min-h-19 items-center gap-5 rounded-row bg-card px-5 py-3 hover:bg-secondary"><Progress steps={WHEELS_A_WEEK} value={(Math.min(used, WHEELS_A_WEEK) / WHEELS_A_WEEK) * 100} aria-label="Wheels this week" className="shrink-0" /><span className="flex-1"><b className="block font-semibold">{used >= WHEELS_A_WEEK ? "All your wheels are booked" : `${Many(WHEELS_A_WEEK - used)} more ${WHEELS_A_WEEK - used === 1 ? "wheel" : "wheels"}`}</b><span className="text-sm text-muted-foreground">You have {used} of {WHEELS_A_WEEK} this week</span></span><ArrowIcon className="size-icon-small" /></a>
        </section>
        <div className="grid content-start gap-12 lg:row-span-2">
          <Pays me={me} extra={extra} />
          <Messages />
        </div>
        <You me={me} />
      </div>
    </MemberPage>
  )
}

/* Everything they ever made, in the order they made it, on one long shelf under the months: from the first shiny ones to the mud that's still
   drying. The one that broke stands there too. On a phone the shelf goes on below */
function SoFar({ pots }: { pots: PotData[] }) {
  const made = [...pots].sort((a, b) => +new Date(a.on.drying!) - +new Date(b.on.drying!)), months = [...new Set(made.map((p) => month(new Date(p.on.drying!))))].map((name) => ({ name, pots: made.filter((p) => month(new Date(p.on.drying!)) === name) })), half = Math.ceil(months.length / 2)
  return (
    <section data-name="Everything so far" className="mb-14 grid gap-5 max-md:mb-12 lg:flex lg:gap-0">
      {[months.slice(0, half), months.slice(half)].map((some, i) => !!some.length && (
        <div key={i} style={{ flexGrow: some.reduce((n, m) => n + m.pots.length, 0) }} className="flex">{some.map((m) => (
          <div key={m.name} style={{ flexGrow: m.pots.length }}>
            <div data-load="hide" className="-mb-0.5 flex h-24 items-end justify-around max-md:h-16 max-md:[--pot:.6]">{m.pots.map((p) => <a key={p.id} href={`#/pot/${p.id}`} data-go={`pot/${p.id}`} aria-label={nameOf(p.tag)} className="flex min-h-tap items-end rounded-md px-1 hover:bg-ghost-hover max-md:px-0.5"><Pot {...drawn(p)} scale={0.6} /></a>)}</div>
            <span data-known className="plank block rounded-none!" />
            <span className="block pt-2 pl-1 text-sm text-muted-foreground">{m.name}</span>
          </div>
        ))}</div>
      ))}
    </section>
  )
}

/* What's paid next, and when. A refused card is the first thing here, and it says what to do */
function Pays({ me, extra }: { me: Member; extra: number }) {
  const [open, setOpen] = React.useState(false), since = new Date(me.since), list: { on: Date; paid: number; what: string }[] = []
  /* In December they took two kilos more, and paid them in January */
  for (let i = 0; first(i) > since && i > -12; i--) list.push({ on: first(i), paid: MONTHLY + (i === 0 && me.id === "juno" ? 2 * CLAY_PRICE : 0), what: i === 0 && me.id === "juno" ? "A month, and 2 kg more clay" : "A month" })
  if (list.length < 11) list.push({ on: since, paid: MONTHLY, what: "The first month" })
  const refused = (p: { on: Date }) => !me.paid && +p.on === +first(0), card = () => say("The bank's own page opens here.")
  return (
    <section data-name="The next payment">
      <h2 className="text-h4">Your membership</h2>
      {!me.paid && <p role="alert" className="mt-3 rounded-row bg-warning-soft px-5 py-4 text-warning"><b className="font-semibold">Your card was refused on {dateOf(first(0))}.</b> Change it here, and we try again right away.</p>}
      <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-8 gap-y-5 rounded-row bg-card p-6 max-md:grid-cols-1 max-md:p-5">
        <span><b className="block font-head text-h1 font-heading">{euros(MONTHLY + extra * CLAY_PRICE)}</b><span className="font-medium">on {dateOf(first(1))}</span></span>
        <p className="text-muted-foreground">{extra ? `${euros(MONTHLY)} for the month and ${euros(extra * CLAY_PRICE)} for ${kilo(extra)} more clay.` : `Four wheels a week, ${kilo(CLAY_INCLUDED)} of clay and every firing are in it.`} It goes from your card by itself.</p>
        <span className="col-span-full flex flex-wrap gap-3"><Button variant="secondary" onClick={card}>Change the card</Button><Button variant="secondary" onClick={() => setOpen(true)}>What you've paid</Button></span>
      </div>
      <Sheet open={open} onOpenChange={setOpen}><SheetContent>
        <SheetHeader><SheetTitle className="text-h3">What you've paid</SheetTitle><SheetDescription>{euros(list.reduce((n, p) => n + (refused(p) ? 0 : p.paid), 0))} since {dateOf(list.at(-1)!.on)}</SheetDescription></SheetHeader>
        <Table><TableHeader><TableRow><TableHead className="pl-0">Day</TableHead><TableHead className="pr-0 text-right">Paid</TableHead></TableRow></TableHeader>
          <TableBody>{list.map((p) => <TableRow key={+p.on} className="hover:bg-transparent"><TableCell className="pl-0"><b className="block font-semibold">{dateOf(p.on)}</b><span className="text-sm text-muted-foreground">{p.what}</span></TableCell><TableCell className="pr-0 text-right font-semibold">{refused(p) ? <span className="text-destructive">Refused</span> : euros(p.paid)}</TableCell></TableRow>)}</TableBody></Table>
      </SheetContent></Sheet>
    </section>
  )
}

/* The three messages there are, each with a pot as it looks at that moment */
function Messages() {
  const [now, set] = React.useState(messages), save = (next: typeof messages) => { messages = next; set(next) }
  return (
    <section data-name="Messages">
      <h2 className="text-h4">We write to you when</h2>
      <ul className="mt-3 grid gap-2">
        {MESSAGES.map(({ id, name, on, off, pot }) => {
          const is = id === "broke" || now[id]
          return (
            <li key={id} data-load="solid"><label className="grid min-h-22 grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-5 rounded-row bg-card px-5 py-3 max-md:gap-4 max-md:px-4">
              <Pot {...pot} className="mx-auto h-13 w-auto" />
              <span><b className="block font-semibold">{name}</b><span className="text-sm text-muted-foreground">{is ? on : off}</span></span>
              {id === "broke" ? <span className="text-sm font-medium">Always</span> : <Switch checked={is} aria-label={name} onCheckedChange={(v) => { save({ ...now, [id]: v }); say(v ? `We'll write: ${name.toLowerCase()}.` : `No more messages: ${name.toLowerCase()}.`) }} />}
            </label></li>
          )
        })}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3"><span className="font-medium">How we reach you</span>
        <Tabs value={now.where} onValueChange={(where) => { save({ ...now, where }); say(where === "both" ? "They come by email and on your phone." : where === "mail" ? "They come only by email." : "They come only on your phone.") }} className="max-md:w-full"><TabsList aria-label="How we reach you"><TabsTrigger value="both">Both</TabsTrigger><TabsTrigger value="mail">Email</TabsTrigger><TabsTrigger value="phone">Phone</TabsTrigger></TabsList></Tabs>
      </div>
    </section>
  )
}

/* One value is changed where it stands. The way out is at the end, and stopping is a talk with Ines, not a button */
function You({ me }: { me: Member }) {
  const [waits, setWaits] = React.useState(newMail), rename = (name: string) => { change((s) => { s.members = s.members.map((m) => (m.id === me.id ? { ...m, name } : m)) }); const p = PEOPLE.find((m) => m.id === me.id); if (p) p.name = name; change(() => {}); say("Your name is changed.") }
  return (
    <section data-name="Your account">
      <h2 className="text-h4">You</h2>
      <div className="mt-3 grid gap-2">
        <InPlace label="Name" value={me.name} auto="name" wrong={(v) => (v ? "" : "Write your name")} onSave={rename} />
        <InPlace label="Email" value={me.mail} type="email" auto="email" wrong={(v) => (/^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$/.test(v) ? "" : "An email looks like name@example.com")} onSave={(v) => { newMail = v; setWaits(v) }} more={waits && <>Open the link we sent to <b className="font-semibold break-words text-foreground">{waits}</b>. Until then we write to the old one.</>} />
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3"><Button variant="secondary" {...to("sign-in")}>Sign out</Button><p className="text-sm text-muted-foreground">A break, or stopping? <a data-slot="link" href={`mailto:${STAFF.ines.mail}`} className="font-medium text-link underline underline-offset-3">Write to Ines</a></p></div>
    </section>
  )
}
function InPlace({ label, value, type, auto, wrong, onSave, more }: { label: string; value: string; type?: string; auto: string; wrong: (v: string) => string; onSave: (v: string) => void; more?: React.ReactNode }) {
  const [text, setText] = React.useState<string | null>(null), [error, setError] = React.useState(""), id = React.useId(), opener = React.useRef<HTMLButtonElement>(null), close = () => { setText(null); setError(""); requestAnimationFrame(() => opener.current?.focus()) }
  const save = () => { const clean = (text ?? "").trim(), bad = wrong(clean); if (bad) return setError(bad); if (clean !== value) onSave(clean); close() }
  if (text === null) return (
    <div data-load="solid" className="flex min-h-19 items-center justify-between gap-4 rounded-row bg-card py-3 pr-3 pl-5 max-md:pl-4"><span className="min-w-0"><span className="block text-sm text-muted-foreground">{label}</span><b className="block font-semibold break-words">{value}</b>{more && <span className="mt-1 block text-sm text-muted-foreground">{more}</span>}</span><Button ref={opener} variant="secondary" aria-label={`Change your ${label.toLowerCase()}`} onClick={() => setText(value)}>Change</Button></div>
  )
  return (
    <form noValidate className="rounded-row bg-card p-5 max-md:p-4" onSubmit={(e) => { e.preventDefault(); save() }} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); close() } }}>
      <span className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4"><FieldLabel htmlFor={id}>{label}</FieldLabel>{error && <span id={`${id}w`} role="alert" className="text-sm font-medium text-destructive">{error}</span>}</span>
      <Input id={id} type={type} autoComplete={auto} autoFocus value={text} aria-invalid={!!error || undefined} aria-describedby={error ? `${id}w` : undefined} onChange={(e) => { setText(e.target.value); if (error) setError(wrong(e.target.value.trim())) }} onBlur={(e) => { if (!e.relatedTarget && text) setError(wrong(text.trim())) }} />
      <span className="mt-4 flex gap-3"><Button type="submit">Save</Button><Button type="button" variant="secondary" onClick={close}>Keep the old one</Button></span>
    </form>
  )
}

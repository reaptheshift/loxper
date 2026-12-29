/* Pots that are finished and still here. The weeks are painted on the shelf like the letters are: after four somebody is reminded, after
   six the pot may go. And because the app knows who comes this week, it says who can simply be asked */
import * as React from "react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { firstName, initials, personOf } from "@/data/people"
import { nameOf, NOW, type Pot as PotData } from "@/data/pots"
import { kindOf } from "@/data/story"
import { big, dateOf, day, daysBetween, onDay } from "@/data/when"
import { Pot } from "@/drawings/pot"
import { goQuietly, say } from "@/lib/studio"
import { Board, drawn } from "@/pieces/board"
import { PageHead, StaffPage } from "@/pieces/frame"
import { TagName } from "@/pieces/tag"
import { now, putBack, step, useApp } from "@/state"
import { many, Many } from "@/data/words"
import { everybody, hereOf } from "./members-data"
import { CharityTable } from "./unclaimed-table"

const FOUR = 28, SIX = 42, DAY = 86400e3
const after = (p: PotData, days: number) => new Date(+new Date(p.on.out!) + days * DAY), waited = (p: PotData) => daysBetween(p.on.out!)
const names = (pots: PotData[]) => [...new Set(pots.map((p) => firstName(p.who)))].join(" and ")

export function Unclaimed({ args: [id] }: { args: string[] }) {
  const app = useApp(), [who, setWho] = React.useState(id), [open, setOpen] = React.useState(!!id && app.pots.some((p) => p.id === id)), [fresh, setFresh] = React.useState<string[]>([])
  const left = app.pots.filter((p) => p.stage === "out" && waited(p) >= 7).sort((a, b) => +new Date(a.on.out!) - +new Date(b.on.out!)), six = left.filter((p) => waited(p) >= SIX), four = left.filter((p) => waited(p) >= FOUR && waited(p) < SIX), soon = left.filter((p) => waited(p) < FOUR), table = app.pots.filter((p) => p.stage === "charity"), one = app.pots.find((p) => p.id === who)
  const show = (next: string) => { setWho(next); setOpen(true); goQuietly(`unclaimed/${next}`) }, close = () => { setOpen(false); goQuietly("unclaimed") }
  const move = (pots: PotData[], to: "charity" | "home", words: string) => {
    pots.forEach((p) => step(p.id, to)); setFresh(pots.map((p) => p.id)); if (open) close()
    say(words, { name: "Undo", run: () => { pots.forEach(putBack); setFresh([]) } })
  }
  const give = (pots: PotData[]) => move(pots, "charity", `${pots.map((p) => nameOf(p.tag)).join(" and ")} ${pots.length === 1 ? "is" : "are"} on the charity table.`)
  const next = four[0] ?? soon[0]
  /* The pots on a board are links with an address of their own. Here they open over the page, which stays where it is */
  const opens = (e: React.MouseEvent) => { const at = (e.target as Element).closest("[data-go^='unclaimed/']"); if (at && !e.metaKey && !e.ctrlKey) { e.preventDefault(); show(at.getAttribute("data-go")!.split("/")[1]) } }
  const charity = <CharityTable here={table} due={six} fresh={fresh} onOpen={show} />
  return (
    <StaffPage who="ines" at="unclaimed">
      <PageHead title={six.length ? `${Many(six.length, "pot")} waited six weeks` : left.length ? "Nobody has waited too long" : "Nothing left behind"} note={six.length ? `${names(six)} got two reminders ${six.length === 1 ? "about it" : "each"}. Now somebody else can have ${six.length === 1 ? "it" : "them"}.` : next ? `The next pot is due ${onDay(after(next, SIX))}.` : "Nobody has left a pot on shelf C for more than a week."}>
        {!!six.length && <Button onClick={() => give(six)}>{six.length === 1 ? "Put it on the table" : six.length === 2 ? "Put both on the table" : "Put them on the table"}</Button>}
      </PageHead>
      <div onClick={opens} className="grid grid-cols-[minmax(0,6fr)_minmax(0,5fr)] items-start gap-x-14 gap-y-12 max-lg:grid-cols-1">
        {!!six.length && <Shelf sign="6" title="Six weeks, so they may go" pots={six} words={(p) => `since ${dateOf(p.on.out!)}`} />}
        {/* The boards with several pots keep the wide side, also when there's nothing left on the first one */}
        {!!six.length && charity}
        {!!four.length && <Shelf sign="4" title="Four weeks, so we wrote" pots={four} words={(p) => `until ${dateOf(after(p, SIX))}`} />}
        {!six.length && charity}
        {!!soon.length && <Shelf title="Not that long yet" pots={soon} words={(p) => `we write on ${dateOf(after(p, FOUR))}`} />}
      </div>
      <InPerson pots={left} />
      <Sheet open={open} onOpenChange={(on) => { if (!on) close() }}><SheetContent aria-describedby={undefined}>{one && <OneLeft pot={one} onGive={() => give([one])} onTaken={() => move([one], "home", `${nameOf(one.tag)} went home with ${firstName(one.who)}.`)} onBack={() => { const from = { ...one, stage: "out" as const }; putBack(from); close(); say(`${nameOf(one.tag)} is back on shelf C.`) }} />}</SheetContent></Sheet>
    </StaffPage>
  )
}
/* On a phone two pots stand on a board, or their names lie over each other */
function Shelf({ pots, sign, title, words }: { pots: PotData[]; sign?: string; title: string; words: (pot: PotData) => string }) {
  const board = (some: PotData[], first: boolean) => <Board key={some[0].id} pots={some} scale={0.9} sign={sign} title={first ? title : undefined} to={(p) => `unclaimed/${p.id}`} words={(p) => <>{firstName(p.who)}<br />{words(p)}</>} className="md:[&>div]:grid-rows-[minmax(10rem,auto)_14px_auto] max-md:[--pot:.55] max-md:[&_a]:pr-2 max-md:[&_span[aria-hidden]]:pr-2 max-md:[&_span[aria-hidden]]:text-[calc(var(--size-huge)*.8)]" />
  return <div><div className="max-md:hidden">{board(pots, true)}</div><div className="grid gap-6 md:hidden">{Array.from({ length: Math.ceil(pots.length / 2) }, (_, i) => board(pots.slice(i * 2, i * 2 + 2), !i))}</div></div>
}

/* They booked a wheel, so they're here this week. A pot put into a hand needs no email */
function InPerson({ pots }: { pots: PotData[] }) {
  const people = everybody(useApp()).filter((m) => m.wheels > 0 && pots.some((p) => p.who === m.id))
  if (!people.length) return null
  return (
    <section data-name="Who comes anyway" className="mt-14 max-md:mt-11">
      <h2 className="mb-4 text-h4">{"You'll see them this week"}</h2>
      <ul className="grid grid-cols-2 gap-x-14 gap-y-3 max-lg:grid-cols-1">{people.map((m) => { const theirs = pots.filter((p) => p.who === m.id); return (
        <li key={m.id} className="flex min-h-19 items-center gap-4 rounded-row bg-card px-5 py-4"><Avatar size="sm"><AvatarFallback>{initials(m.name)}</AvatarFallback></Avatar><span><b className="block font-semibold">{m.name} booked {many(m.wheels, "wheel")}</b><span className="text-sm text-muted-foreground">Hand over {theirs.map((p) => nameOf(p.tag)).join(" and ")}, and shelf C has room again</span></span></li>
      ) })}</ul>
    </section>
  )
}
/* One of them, large, with what was already tried */
function OneLeft({ pot: p, onGive, onTaken, onBack }: { pot: PotData; onGive: () => void; onTaken: () => void; onBack: () => void }) {
  const person = personOf(p.who), member = everybody(now()).find((m) => m.id === p.who), due = waited(p) >= SIX, charity = p.stage === "charity"
  const did = [["Out of the kiln", new Date(p.on.out!)], ["First reminder", after(p, FOUR)], ["Second reminder, and it may go", after(p, SIX)]] as const
  return (
    <>
      <SheetHeader><SheetTitle className="text-h3"><TagName tag={p.tag} size="mid" /></SheetTitle></SheetHeader>
      <div><span className="flex justify-center"><Pot {...drawn(p)} scale={1.9} className="-mb-1 max-md:[--pot:.8]" name={`${nameOf(p.tag)}, a ${kindOf(p)}`} /></span><span className="plank block" /><b className="mt-3 block font-head text-h4 font-heading">{charity ? "The charity table" : `Shelf C for ${waited(p)} days`}</b></div>
      <a href={`#/member/${p.who}`} data-go={`member/${p.who}`} className="flex items-center gap-4 rounded-row bg-card px-4 py-3 hover:bg-secondary"><Avatar size="sm"><AvatarFallback>{initials(person.name)}</AvatarFallback></Avatar><span><b className="block font-semibold">{person.name}</b>{member && <span className="text-sm text-muted-foreground">Last here {onDay(hereOf(member))}</span>}</span></a>
      <dl className="grid gap-3">{did.map(([what, when]) => { const past = +when <= +new Date(NOW); return <div key={what} className="flex items-baseline justify-between gap-6"><dt className={past ? "font-medium" : "text-muted-foreground"}>{what}</dt><dd className={past ? "" : "text-muted-foreground"}>{big(day(when))}</dd></div> })}</dl>
      <div className="mt-2 flex flex-wrap gap-4 max-md:grid">
        {charity ? <Button variant="secondary" onClick={onBack}>Back to shelf C</Button> : due ? <><Button onClick={onGive}>Put it on the table</Button><Button variant="secondary" onClick={onTaken}>It was picked up</Button></> : <Button onClick={onTaken}>It was picked up</Button>}
      </div>
    </>
  )
}

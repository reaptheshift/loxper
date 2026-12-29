/* Ines in the evening. First who hasn't paid and what's known about them, because a refused card and somebody who left aren't the same
   thing. Then the clay, cut where it starts to cost, and at the end everybody. One member opens over it, with an address of their own */
import * as React from "react"
import { PlusIcon } from "@/components/icons"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { initials, MONTHLY, WHEELS_A_WEEK, type Member } from "@/data/people"
import { nameOf } from "@/data/pots"
import { big, day, onDay, time } from "@/data/when"
import { Pot } from "@/drawings/pot"
import { goQuietly, say } from "@/lib/studio"
import { cn } from "@/lib/utils"
import { drawn } from "@/pieces/board"
import { PageHead, StaffPage } from "@/pieces/frame"
import { useApp } from "@/state"
import { ClayShelf } from "./members-clay"
import { euros, many, Many } from "@/data/words"
import { asked, everybody, extraOf, hereOf, inStudio, invited, isAway, isNew, overWire, takeBack, yearsToday } from "./members-data"
import { NewMember, OnePerson } from "./members-one"

type Open = (id: string) => void
const page = (over: boolean) => function MembersPage({ args: [id] }: { args: string[] }) {
  const app = useApp(), people = everybody(app), unpaid = people.filter((m) => !m.paid).sort((a, b) => +new Date(hereOf(b)) - +new Date(hereOf(a))), years = people.filter((m) => yearsToday(m) > 0)
  const [who, setWho] = React.useState(over ? id : undefined), [open, setOpen] = React.useState(over && people.some((m) => m.id === id)), [adding, setAdding] = React.useState(false), [typed, setTyped] = React.useState(false), [sure, setSure] = React.useState(false), one = people.find((m) => m.id === who)
  const show = (next: string) => { setWho(next); setOpen(true); goQuietly(`member/${next}`) }
  return (
    <StaffPage who="ines" at="members">
      <PageHead title={unpaid.length ? `${people.length - unpaid.length} of ${people.length} have paid` : "Everybody has paid"} note={`${euros((people.length - unpaid.length) * MONTHLY)} is in for January${unpaid.length ? `, ${euros(unpaid.length * MONTHLY)} is missing` : ""}.`}>
        <Button variant="secondary" onClick={() => setAdding(true)}>New member<PlusIcon /></Button>
      </PageHead>
      {(!!unpaid.length || !!years.length) && (
        <div className="mb-14 grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-x-6 gap-y-8 max-md:mb-11">
          {unpaid.map((m) => <Owes key={m.id} person={m} onOpen={show} />)}
          {years.map((m) => <YearsHere key={m.id} person={m} onOpen={show} />)}
        </div>
      )}
      <ClayShelf people={people} onOpen={show} />
      <Everybody people={people} onOpen={show} />
      <Sheet open={open} onOpenChange={(on) => { setOpen(on); if (!on) goQuietly("members") }}><SheetContent aria-describedby={undefined}>{one && <OnePerson key={one.id} person={one} />}</SheetContent></Sheet>
      <Sheet open={adding} onOpenChange={(on) => (!on && typed ? setSure(true) : setAdding(on))}><SheetContent aria-describedby={undefined}>
        <NewMember onDone={() => { setAdding(false); setTyped(false) }} onTyped={setTyped} />
        <Dialog open={sure} onOpenChange={setSure}><DialogContent>
          <DialogHeader><DialogTitle>Throw this invitation away?</DialogTitle><DialogDescription>It wasn't sent yet.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="destructive" onClick={() => { setSure(false); setTyped(false); setAdding(false) }}>Throw it away</Button><Button variant="secondary" onClick={() => setSure(false)}>Keep writing</Button></DialogFooter>
        </DialogContent></Dialog>
      </SheetContent></Sheet>
    </StaffPage>
  )
}
export const Members = page(false)
export const OneMember = page(true)

/* A few of somebody's pots, small, on a board */
function Their({ who, className }: { who: string; className?: string }) {
  const pots = inStudio(useApp().pots, who)
  return <span className={cn("block", className)}><span data-load="hide" className="-mb-0.5 flex h-17 items-end gap-3 px-1">{pots.slice(0, 5).map((p) => <Pot key={p.id} {...drawn(p)} scale={0.42} className="min-w-0 shrink" name={nameOf(p.tag)} />)}</span><span data-known className="plank block" /></span>
}
/* Not paid. What Ines would otherwise look up on three lists: why, when they were last here, and what of theirs still stands around */
function Owes({ person, onOpen }: { person: Member; onOpen: Open }) {
  const pots = inStudio(useApp().pots, person.id), done = pots.filter((p) => p.stage === "out").length, away = isAway(person), wrote = asked.get(person.id)
  return (
    <section data-name="Not paid" className="grid grid-rows-[auto_1fr_auto_auto] rounded-row bg-card p-6 max-md:p-5">
      <div className="flex items-baseline justify-between gap-4"><h2 className="text-h4">{person.name}</h2><b className="font-semibold text-destructive">{euros(MONTHLY)}</b></div>
      <p className="mt-2 text-muted-foreground">{away ? `Last here ${onDay(hereOf(person))}. ${done === 1 ? "One finished pot was" : `${Many(done)} finished pots were`} never picked up.` : `${person.note ?? "Not paid yet"}. Here ${day(hereOf(person))}, with ${many(pots.length, "pot")} in the studio.`}</p>
      <Their who={person.id} className="mt-5" />
      <div className="mt-6 flex min-h-control items-center">
        {wrote ? <a href={`#/member/${person.id}`} data-go={`member/${person.id}`} onClick={(e) => { e.preventDefault(); onOpen(person.id) }} className="font-medium underline underline-offset-3">You wrote {day(wrote.at)} at {time(wrote.at)}</a>
          : <Button variant={away ? "secondary" : "default"} data-go={`member/${person.id}`} onClick={() => onOpen(person.id)} className="max-md:w-full">{away ? "Ask about staying" : "Ask for a new card"}</Button>}
      </div>
    </section>
  )
}
/* Somebody has been here for years, to the day. Nobody has to remember it any more. It's only nice to know, so it has no card and no large
   number: those belong to who hasn't paid */
function YearsHere({ person, onOpen }: { person: Member; onOpen: Open }) {
  const n = yearsToday(person)
  return (
    <a href={`#/member/${person.id}`} data-go={`member/${person.id}`} data-name="Years here" onClick={(e) => { e.preventDefault(); onOpen(person.id) }} className="group flex flex-col justify-end rounded-md py-6 max-md:py-0">
      <Their who={person.id} />
      <span className="min-h-19.5 pt-4"><b className="block font-semibold group-hover:underline">{person.name}</b><span className="text-muted-foreground">{Many(n, "year")} at Bisque today</span></span>
    </a>
  )
}

const PAGE = 16
const FILTERS: [string, string, (m: Member) => boolean][] = [["all", "Everybody", () => true], ["unpaid", "Not paid", (m) => !m.paid], ["clay", "Extra clay", (m) => overWire(m) > 0], ["away", "Away for a month", isAway], ["new", "New", isNew]]
/* Without the marks over letters, so "Kohler" finds Köhler */
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
function Everybody({ people, onOpen }: { people: Member[]; onOpen: Open }) {
  const [filter, setFilter] = React.useState("all"), [words, setWords] = React.useState(""), [at, setAt] = React.useState(0)
  const found = people.filter((m) => FILTERS.find(([id]) => id === filter)![2](m) && plain(`${m.name} ${m.mail}`).includes(plain(words.trim()))), pages = Math.ceil(found.length / PAGE), now = Math.min(at, Math.max(0, pages - 1)), clear = () => { setFilter("all"); setWords("") }
  const choose = (v: string) => { setFilter(v); setAt(0) }, count = (test: (m: Member) => boolean) => people.filter(test).length
  return (
    <section data-name="Everybody">
      <h2 data-known className="mb-4 text-h4">Everybody</h2>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <Tabs value={filter} onValueChange={choose} className="max-lg:hidden"><TabsList aria-label="Which members">{FILTERS.map(([id, name, test]) => <TabsTrigger key={id} value={id}>{name}<span className="font-normal text-muted-foreground">{count(test)}</span></TabsTrigger>)}</TabsList></Tabs>
        <Select value={filter} onValueChange={choose}><SelectTrigger aria-label="Which members" className="lg:hidden"><SelectValue /></SelectTrigger><SelectContent>{FILTERS.map(([id, name, test]) => <SelectItem key={id} value={id}>{name}, {count(test)}</SelectItem>)}</SelectContent></Select>
        <Input type="search" aria-label="Find a member" placeholder="Find a name" value={words} onChange={(e) => { setWords(e.target.value); setAt(0) }} className="max-w-64 max-lg:max-w-full" />
      </div>
      {filter === "away" && !!found.length && <p className="mb-5 max-w-[60ch] text-muted-foreground">{`${Many(found.filter((m) => m.paid).length)} of them still pay. A short message now is easier than a goodbye in spring.`}</p>}
      {invited.map((i) => <div key={i.mail} className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-row bg-card px-4 py-3"><span><b className="font-semibold">{i.name}</b> <span className="text-muted-foreground">was invited today, {i.mail}</span></span><Button variant="secondary" size="tool" onClick={() => { takeBack(i.mail); say(`${i.name}'s invitation doesn't work any more.`) }}>Take it back</Button></div>)}
      {found.length ? (
        <Table>
          <TableHeader data-known><TableRow><TableHead>Name</TableHead><TableHead>January</TableHead><TableHead className="text-right max-md:hidden">Clay</TableHead><TableHead className="pl-10 max-md:hidden">Wheels this week</TableHead><TableHead className="max-lg:hidden">Last here</TableHead></TableRow></TableHeader>
          <TableBody>{found.slice(now * PAGE, now * PAGE + PAGE).map((m) => <Line key={m.id} person={m} onOpen={onOpen} />)}</TableBody>
        </Table>
      ) : (
        <div className="py-8"><p>{words ? `Nobody here is called “${words.trim()}”.` : "Nobody, at the moment."}</p><Button variant="secondary" className="mt-4" onClick={clear}>Show everybody</Button></div>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center gap-1">
          {Array.from({ length: pages }, (_, i) => <Button key={i} variant={i === now ? "secondary" : "ghost"} size="icon" aria-current={i === now ? "page" : undefined} aria-label={`Page ${i + 1}`} onClick={() => setAt(i)}>{i + 1}</Button>)}
          <span className="ml-4 text-sm text-muted-foreground">{now * PAGE + 1} to {Math.min(found.length, now * PAGE + PAGE)} of {found.length}</span>
        </nav>
      )}
    </section>
  )
}
function Line({ person: m, onOpen }: { person: Member; onOpen: Open }) {
  const last = big(day(hereOf(m)))
  return (
    <TableRow className="cursor-pointer" onClick={() => onOpen(m.id)}>
      <TableCell className="whitespace-normal">
        <span className="flex items-center gap-4 py-2"><Avatar size="sm" className="max-md:hidden"><AvatarFallback>{initials(m.name)}</AvatarFallback></Avatar>
          <span><a href={`#/member/${m.id}`} data-go={`member/${m.id}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onOpen(m.id) }} className="relative font-semibold before:absolute before:-inset-x-2 before:-inset-y-3 hover:underline">{m.name}</a><span className="block text-sm text-muted-foreground md:hidden">{m.clay} kg, {many(m.wheels, "wheel")} this week</span></span>
        </span>
      </TableCell>
      <TableCell className="max-md:text-right">{m.paid ? <span className="text-muted-foreground">Paid</span> : <Badge variant="destructive">Not paid</Badge>}</TableCell>
      <TableCell className="text-right max-md:hidden">{m.clay} kg{extraOf(m) > 0 && <span className="block text-sm text-muted-foreground">+{euros(extraOf(m))}</span>}</TableCell>
      <TableCell className="pl-10 max-md:hidden"><Progress steps={WHEELS_A_WEEK} value={(m.wheels / WHEELS_A_WEEK) * 100} aria-label={`${m.wheels} of ${WHEELS_A_WEEK} wheels`} /></TableCell>
      <TableCell className={cn("max-lg:hidden", !isAway(m) && "text-muted-foreground")}>{last}</TableCell>
    </TableRow>
  )
}

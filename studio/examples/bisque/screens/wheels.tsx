/* Booking a wheel. The page opens with the wheel that's already yours, and next to it is the week. A time is picked and booked with one
   press, because the likeliest one is chosen. When a day is full, the same button puts you in line, and the app says until when it can
   still happen: nobody can give a wheel back later than four hours before */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { DRY_DAYS } from "@/data/kilns"
import { WHEELS_A_WEEK } from "@/data/people"
import { NOW } from "@/data/pots"
import { MINE, SLOTS, WAITING, WEEK, type Booking, type Day } from "@/data/wheels"
import { big, dateOf, day as dayName, onDay } from "@/data/when"
import { Animal } from "@/drawings/animals"
import { goQuietly, say } from "@/lib/studio"
import { cn } from "@/lib/utils"
import { MemberPage, PageHead } from "@/pieces/frame"
import { change, useApp } from "@/state"
import { at, canChange, clock, comes, freeAt, freeOn, hoursOf, lastChange, lineAt, mineAt, roomAt, same, startOf, startsIn, thisWeek, usedIn, wheelFor, type Slot } from "./wheels-days"
import { Room, WheelInFront } from "./wheels-wheel"

const PLACE = ["first", "second", "third", "fourth", "fifth", "sixth"], short = new Intl.DateTimeFormat("en-GB", { weekday: "short" })
/* Where Juno waits. It lives as long as the design is open, like everything in state.ts */
let lines: Slot[] = [WAITING]
/* The last wheel on Tuesday evening goes to somebody else while you press */
let gone: Slot[] = []
const FASTER: Slot = { date: "2027-01-19", hour: 19 }
const isOn = (list: Slot[], s: Slot) => list.some((l) => same(l, s))

export function Wheels({ args: [asked] }: { args: string[] }) {
  const { bookings, me } = useApp(), [, draw] = React.useReducer((n: number) => n + 1, 0)
  const [id, setId] = React.useState(asked), day = WEEK.find((d) => d.id === id) ?? WEEK[0], slot = (hour: number): Slot => ({ date: day.date, hour })
  const free = (s: Slot) => (isOn(gone, s) ? 0 : freeAt(s, bookings)), waits = (s: Slot) => isOn(lines, s)
  /* The time that's nearest to when they usually come. On a full day the shortest line */
  const best = (d: Day) => {
    const open = hoursOf(d).map((hour) => ({ date: d.date, hour })).filter((s) => !mineAt(s, bookings)), usual = MINE[0].hour, near = open.filter(free).sort((a, b) => Math.abs(a.hour - usual) - Math.abs(b.hour - usual) || free(b) - free(a))
    return (near[0] ?? open.filter((s) => !waits(s)).sort((a, b) => lineAt(a) - lineAt(b))[0] ?? open[0])?.hour ?? 0
  }
  const [hour, setHour] = React.useState<number>(() => best(day)), [works, setWorks] = React.useState(false), [back, setBack] = React.useState<Booking | null>(null), [asks, setAsks] = React.useState(false)
  const show = (d: Day, h: number = best(d)) => { setId(d.id); setHour(h); goQuietly(d === WEEK[0] ? "wheels" : `wheels/${d.id}`) }
  const picked = slot(hour), next = comes(bookings)[0], later = comes(bookings).slice(1), used = usedIn(day.date, bookings, me), hours = hoursOf(day), full = !!hours.length && hours.every((h) => !free(slot(h)) && !mineAt(slot(h), bookings)), here = hours.map(slot).find(waits)
  const giveBack = (b: Booking) => { setBack(b); setAsks(true) }

  const book = () => {
    if (works) return
    setWorks(true)
    window.setTimeout(() => {
      setWorks(false)
      if (same(picked, FASTER) && !isOn(gone, picked)) { gone = [...gone, picked]; return draw() }
      const wheel = wheelFor(picked, bookings)
      change((s) => { s.bookings = [...s.bookings, { id: `${picked.date}-${picked.hour}`, ...picked, wheel }] })
      say(`Wheel ${wheel} is yours ${onDay(startOf(picked))} at ${clock(hour)}.`)
    }, 600)
  }
  const getInLine = () => { lines = [...lines, picked]; draw(); say(`You're ${PLACE[lineAt(picked)]} in line for ${clock(hour)} ${onDay(startOf(picked))}.`) }
  const leaveLine = (s: Slot) => { lines = lines.filter((l) => !same(l, s)); draw(); say(`You left the line for ${clock(s.hour)}.`, { name: "Undo", run: () => { if (!isOn(lines, s)) lines = [...lines, s]; draw() } }) }

  const title = full ? `${big(dayName(startOf(slot(12))))} is full` : next ? `Wheel ${next.wheel} ${onDay(startOf(next))}` : "When do you want a wheel?"
  const note = full ? (here ? `You're ${PLACE[lineAt(here)]} in line for ${clock(here.hour)}. If a wheel gets free it's yours, and you'll know by ${at(lastChange(here))}.` : "Get in line for a time. If a wheel gets free, it goes to the first who waits.")
    : next ? `What you make on it is dry on ${dateOf(new Date(+startOf(next) + DRY_DAYS * 864e5))}.` : "There are ten, for two hours at a time, four times a week."
  return (
    <MemberPage at="wheels">
      <PageHead title={title} note={note} />
      <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-x-16 gap-y-10 max-lg:grid-cols-1">
        <section data-name={full ? "The line" : "Your wheels"} className="grid grid-cols-[minmax(0,1fr)] content-start gap-8 max-md:gap-6">
          {full ? <Line ahead={here && lineAt(here)} day={day} onDay={show} free={free} /> : next ? <Next booking={next} onBack={giveBack} /> : <Nobody />}
          {!full && later.map((b) => <Later key={b.id} booking={b} onBack={giveBack} />)}
        </section>
        <section data-name="The week">
          <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <h2 data-known className="text-h4">{full ? "Pick a time to wait for" : next ? "Book another one" : "Pick a time"}</h2>
            <span data-name="Four a week" className="flex items-center gap-3 text-sm text-muted-foreground"><Progress steps={WHEELS_A_WEEK} value={(Math.min(used, WHEELS_A_WEEK) / WHEELS_A_WEEK) * 100} aria-label="Wheels booked" />{used} of {WHEELS_A_WEEK} {thisWeek(day.date) ? "this week" : "next week"}</span>
          </div>
          <div role="group" aria-label="The day" className="grid grid-cols-7 gap-2 max-md:gap-1">
            {WEEK.map((d) => {
              const n = freeOn(d, bookings), date = new Date(`${d.date}T12:00`), inLine = lines.some((l) => l.date === d.date)
              return (
                <button key={d.id} type="button" data-load="solid" data-go={d === WEEK[0] ? "wheels" : `wheels/${d.id}`} aria-pressed={d === day} onClick={() => show(d)} className={cn("grid justify-items-center gap-0.5 rounded-row py-3 press hover:bg-secondary aria-pressed:bg-picked max-md:py-2.5", d.closed ? "text-muted-foreground" : "bg-card")}>
                  <span className="text-sm font-medium">{d === WEEK[0] ? "Today" : short.format(date)}</span><b className={cn("font-head text-h3 font-heading max-md:text-h4", d.closed && d !== day && "opacity-55")}>{date.getDate()}</b><span className={cn("text-xs whitespace-nowrap", !d.closed && !n ? "font-semibold text-foreground" : d === day ? "text-foreground" : "text-muted-foreground")}>{d.closed ? "Closed" : n ? `${n} free` : inLine ? "In line" : "Full"}</span>
                </button>
              )
            })}
          </div>
          {day.closed ? <Closed onDay={show} /> : (
            <form onSubmit={(e) => { e.preventDefault(); if (free(picked)) book(); else getInLine() }}>
              <RadioGroup aria-label="The time" value={String(hour)} onValueChange={(v) => setHour(Number(v))} className="mt-4 grid justify-items-stretch gap-2">
                {hours.map((h) => {
                  const s = slot(h), n = free(s), my = mineAt(s, bookings), line = lineAt(s)
                  return (
                    <label key={h} data-slot="tile" data-load="solid" className="grid min-h-16 cursor-pointer grid-cols-[84px_minmax(0,1fr)_132px_28px] items-center gap-x-5 rounded-row bg-card px-4 py-2 press [--press-scale:.99] hover:bg-secondary has-[[data-state=checked]]:bg-picked has-focus-visible:outline-(length:--ring-width) has-focus-visible:outline-offset-(--ring-away) has-focus-visible:outline-ring max-md:grid-cols-[84px_minmax(0,1fr)_28px] max-md:gap-x-3 max-md:gap-y-2 max-md:px-3 max-md:py-3">
                      <b className="font-head text-h4 font-heading">{clock(h)}</b>
                      <Room wheels={isOn(gone, s) ? roomAt(s, bookings).map((w) => (w === "free" ? "taken" : w)) : roomAt(s, bookings)} className="max-w-75 max-md:col-span-full max-md:row-start-2 max-md:max-w-full" />
                      <span className="text-sm font-medium">{my ? `Wheel ${my.wheel} is yours` : waits(s) ? `You're ${PLACE[line]}` : n ? `${n} free` : <span className="font-normal text-muted-foreground">{line ? `${line} in line` : "Nobody in line"}</span>}</span>
                      <RadioGroupItem value={String(h)} className="opacity-0 data-[state=checked]:opacity-100 max-md:col-start-3 max-md:row-start-1" />
                    </label>
                  )
                })}
              </RadioGroup>
              <Do {...{ picked, works, used }} free={free(picked)} mine={mineAt(picked, bookings)} waits={waits(picked)} faster={isOn(gone, picked)} onBack={giveBack} onLeave={() => leaveLine(picked)} />
            </form>
          )}
        </section>
      </div>
      <Dialog open={asks} onOpenChange={setAsks}><DialogContent>
        {back && <><DialogHeader><DialogTitle>Give wheel {back.wheel} back?</DialogTitle><DialogDescription>It's yours {onDay(startOf(back))} at {clock(back.hour)}. Whoever waits gets it at once, so you can't take it back.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="destructive" onClick={() => { setAsks(false); change((s) => { s.bookings = s.bookings.filter((b) => b.id !== back.id) }); say(`Wheel ${back.wheel} is free again. Thanks for saying so.`) }}>Give it back</Button><Button variant="secondary" onClick={() => setAsks(false)}>Keep it</Button></DialogFooter></>}
      </DialogContent></Dialog>
    </MemberPage>
  )
}

/* The one button, and next to it what happens after it. What can't be done says why, and when it can. Each button has a key: without it
   "Leave the line" would turn into "Wait" under the same finger, and that press would send the form */
function Do({ picked, free, mine, waits, works, used, faster, onBack, onLeave }: { picked: Slot; free: number; mine?: Booking; waits: boolean; works: boolean; used: number; faster: boolean; onBack: (b: Booking) => void; onLeave: () => void }) {
  const today = picked.date === NOW.slice(0, 10), when = today ? "today" : onDay(startOf(picked)), over = used >= WHEELS_A_WEEK && !today, line = lineAt(picked), name = `${when} at ${clock(picked.hour)}`
  const row = (button: React.ReactNode, words: React.ReactNode, alert?: React.ReactNode) => (
    <>{alert && <p role="alert" className="mt-4 rounded-row bg-warning-soft px-5 py-4 text-warning">{alert}</p>}
      <div data-name="Book it" className="mt-5 flex items-center gap-x-6 gap-y-3 max-md:grid">{button}<p className="max-w-[54ch] text-sm text-muted-foreground">{words}</p></div></>
  )
  if (mine) return row(canChange(mine) ? <Button key="back" type="button" variant="secondary" onClick={() => onBack(mine)}>Give it back</Button> : null, canChange(mine) ? `Wheel ${mine.wheel} is yours. You can give it back until ${at(lastChange(mine))}.` : `Wheel ${mine.wheel} is yours, and it starts in ${startsIn(mine)}. That's too late to give it back.`)
  if (waits) return row(<Button key="leave" type="button" variant="secondary" onClick={onLeave}>Leave the line</Button>, line ? `${line === 1 ? "One person is" : `${["", "", "Two", "Three", "Four", "Five"][line]} are`} in front of you. You'll know by ${at(lastChange(picked))}.` : `You're the first in line. You'll know by ${at(lastChange(picked))}.`)
  if (over) return row(<Button key="off" type="submit" disabled>{free ? `Book ${name}` : `Wait for ${clock(picked.hour)}`}</Button>, `You have four wheels that week, and that's all of them. If one is still free ${when}, you can have it on the day itself.`)
  if (!free) return canChange(picked)
    ? row(<Button key="wait" type="submit">Wait for {clock(picked.hour)}</Button>, `${line ? `You'd be ${PLACE[line]} in line.` : "You'd be the first in line."} You'll know by ${at(lastChange(picked))}.`, faster && <><b className="font-semibold">Somebody took the last wheel just now.</b> You don't have one {name}.</>)
    : row(null, `All ten are taken, and it starts in ${startsIn(picked)}. Nobody can give one back any more.`)
  return row(<Button key="book" type="submit" data-working={works || undefined} aria-busy={works || undefined}>Book {name}</Button>, canChange(picked) ? `Two hours. You can give it back until ${at(lastChange(picked))}.` : `Two hours. It starts in ${startsIn(picked)}, so you can't give it back any more.`)
}

/* It stands there with its number, and what will be made on it is still only an outline */
const Floor = () => <span data-known className="block h-1.5 rounded-md bg-plank" />
const Next = ({ booking: b, onBack }: { booking: Booking; onBack: (b: Booking) => void }) => (
  <div data-slot="hero" className="max-lg:grid max-lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] max-lg:items-center max-lg:gap-x-5">
    <div data-load="hide"><WheelInFront number={b.wheel} pot={{ shape: "vase", look: "ghost" }} /><Floor /></div>
    <div className="flex items-center justify-between gap-4 pt-4 max-lg:grid max-lg:gap-3 max-lg:pt-0 max-md:gap-2">
      <span><b className="block font-head text-h4 font-heading max-md:text-base">{clock(b.hour)} to {clock(b.hour + 2)}</b><span className="text-sm text-muted-foreground">{canChange(b) ? `You can give it back until ${at(lastChange(b))}` : `Starts in ${startsIn(b)}`}</span></span>
      {canChange(b) && <Button variant="secondary" className="max-lg:justify-self-start" onClick={() => onBack(b)}>Give it back</Button>}
    </div>
  </div>
)
const Later = ({ booking: b, onBack }: { booking: Booking; onBack: (b: Booking) => void }) => (
  <div data-name="A later one" className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-5 rounded-row bg-card py-3 pr-3 pl-5 max-md:gap-4 max-md:pl-4">
    <b data-load="hide" aria-hidden="true" className="font-head text-h1 font-heading text-paint">{b.wheel}</b>
    <span><b className="block font-semibold">{big(dayName(startOf(b)))}, {clock(b.hour)}</b><span className="text-sm text-muted-foreground">Wheel {b.wheel}{thisWeek(b.date) ? "" : ", next week"}{canChange(b) ? "" : `, in ${startsIn(b)}`}</span></span>
    {canChange(b) && <Button variant="secondary" onClick={() => onBack(b)}>Give it back</Button>}
  </div>
)
const Nobody = () => <div data-slot="hero" className="max-lg:hidden"><div data-load="hide"><WheelInFront pot={{ shape: "vase", look: "ghost" }} /></div><Floor /></div>

/* Whoever waits stands in line before the wheel, and yours is the painted one */
function Line({ ahead, day, onDay, free }: { ahead?: number; day: Day; onDay: (d: Day, h: number) => void; free: (s: Slot) => number }) {
  const other = WEEK.slice(WEEK.indexOf(day) + 1).concat(WEEK).flatMap((d) => hoursOf(d).map((hour) => ({ d, hour, n: free({ date: d.date, hour }) }))).filter(({ hour, n }) => n && hour === MINE[0].hour)[0], n = ahead === undefined ? 0 : ahead + 1
  return (
    <>
      <div data-slot="hero">
        <div data-load="hide" className="flex items-end justify-between gap-2">
          <span className={cn("flex min-w-0 flex-1 items-end pb-0.5", n > 3 ? "gap-0.5" : "gap-2 max-md:gap-1")}>{Array.from({ length: n }, (_, i) => <Animal key={i} animal="duck" className={cn("h-auto w-20 min-w-0 shrink max-md:w-16", i > 0 && "text-switch-off")} />)}</span>
          <WheelInFront pot={{ shape: "vase", look: "wet" }} className="w-1/2 shrink-0" />
        </div>
        <Floor />
        <p className="pt-3 text-sm text-muted-foreground">{n ? <><b className="font-semibold text-foreground">The blue one is you.</b> {ahead ? `${ahead === 1 ? "One is" : `${["", "", "Two", "Three", "Four", "Five"][ahead]} are`} in front of you.` : "Nobody is in front of you."}</> : "You aren't in line yet."}</p>
      </div>
      {other && <div data-name="A free one instead" className="flex flex-wrap items-center justify-between gap-4 rounded-row bg-card py-3 pr-3 pl-5"><span><b className="block font-semibold">{big(dayName(new Date(`${other.d.date}T12:00`)))} at {clock(other.hour)}</b><span className="text-sm text-muted-foreground">{other.n} {other.n === 1 ? "wheel is" : "wheels are"} free, no waiting</span></span><Button variant="secondary" onClick={() => onDay(other.d, other.hour)}>Go then</Button></div>}
    </>
  )
}
function Closed({ onDay }: { onDay: (d: Day, h: number) => void }) {
  const quiet = WEEK.flatMap((d) => d.free.map((n, i) => ({ d, n, hour: SLOTS[i] }))).sort((a, b) => b.n - a.n)[0]
  return (
    <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-end gap-8 rounded-row bg-card px-8 pt-8 max-md:grid-cols-1 max-md:gap-5 max-md:px-5">
      <Animal animal="cat" bare="fill-card" className="h-40 max-md:order-last max-md:h-28" />
      <div className="self-center pb-8 max-md:pb-0"><h3 className="text-h4">Closed on Mondays</h3><p className="mt-2 text-muted-foreground">{big(dayName(new Date(`${quiet.d.date}T12:00`)))} at {clock(quiet.hour)} is the quietest time of the week. {quiet.n}{"\u00a0"}wheels are free.</p><Button variant="secondary" className="mt-5" onClick={() => onDay(quiet.d, quiet.hour)}>See {dayName(new Date(`${quiet.d.date}T12:00`))}</Button></div>
    </div>
  )
}

/* The week: what's on, where, and how it sells. A new showing is added over it */
import * as React from "react"
import { PlusIcon } from "@/components/icons"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { FILMS, ROOMS, seatsIn, type FilmId, type Planned, type RoomId } from "@/data/cinema"
import { FilmPicture } from "@/drawings/films"
import { goQuietly, say } from "@/lib/studio"
import { DeskPage, PageHead } from "@/pieces/bars"
import { change, useApp } from "@/state"

const STATES = { sale: ["On sale", "success"], draft: ["Not on sale", "secondary"], full: ["Sold out", "warning"] } as const
const DAYS = ["Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

const page = (opens: boolean) => function ProgrammePage() {
  const { week } = useApp(), [adding, setAdding] = React.useState(opens), show = (on: boolean) => { setAdding(on); goQuietly(on ? "adding" : "programme") }
  return (
    <DeskPage at="programme">
      <PageHead title="This week"><Button data-known data-go="adding" onClick={() => show(true)}><PlusIcon />Add a showing</Button></PageHead>
      <Table>
        <TableHeader data-known><TableRow><TableHead>Film</TableHead><TableHead>When</TableHead><TableHead className="max-md:hidden">Room</TableHead><TableHead className="max-lg:hidden">Sold</TableHead><TableHead className="max-md:hidden">State</TableHead></TableRow></TableHeader>
        <TableBody>{[...week].sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.time.localeCompare(b.time)).map((p) => <Line key={p.id} {...p} />)}</TableBody>
      </Table>
      <Sheet open={adding} onOpenChange={show}><SheetContent aria-describedby={undefined}><Adding onDone={() => show(false)} /></SheetContent></Sheet>
    </DeskPage>
  )
}
export const Programme = page(false)
export const AddingShowing = page(true)

function Line({ film, day, time, room, sold, state }: Planned) {
  const [word, kind] = STATES[state], all = seatsIn(room)
  return (
    <TableRow>
      <TableCell><span className="flex items-center gap-4 py-1"><FilmPicture film={film} className="h-13 w-23 shrink-0 rounded-tool max-md:hidden" /><b className="font-semibold">{FILMS[film].title}</b></span></TableCell>
      <TableCell>{day}<br className="md:hidden" /> {time}</TableCell>
      <TableCell className="max-md:hidden">{ROOMS[room].name}</TableCell>
      <TableCell className="max-lg:hidden"><span className="flex items-center gap-4"><Progress value={(sold / all) * 100} steps={12} aria-label={`${sold} of ${all} sold`} />{sold} of {all}</span></TableCell>
      <TableCell className="max-md:hidden"><Badge variant={kind}>{word}</Badge></TableCell>
    </TableRow>
  )
}

/* 1930, 19.30 and 19:30 are the same time */
const asTime = (text: string) => text.trim().replace(/^(\d{1,2})[.:\s]?(\d{2})$/, "$1:$2")

function Adding({ onDone }: { onDone: () => void }) {
  const [film, setFilm] = React.useState<FilmId>("tide"), [room, setRoom] = React.useState<RoomId>("one"), [day, setDay] = React.useState("Sunday"), [time, setTime] = React.useState("19:30"), [sale, setSale] = React.useState(true)
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const id = `p${Date.now()}`
    change((s) => { s.week.push({ id, day, time, film, room, sold: 0, state: sale ? "sale" : "draft" }) }); onDone()
    say(`${FILMS[film].title} is on ${day} at ${time}.`, { name: "Undo", run: () => change((s) => { s.week = s.week.filter((p) => p.id !== id) }) })
  }
  const choice = (id: string, label: string, value: string, set: (v: string) => void, list: [string, string][]) => <Field><FieldLabel htmlFor={id}>{label}</FieldLabel><Select value={value} onValueChange={set}><SelectTrigger id={id}><SelectValue /></SelectTrigger><SelectContent>{list.map(([v, name]) => <SelectItem key={v} value={v}>{name}</SelectItem>)}</SelectContent></Select></Field>
  return (
    <>
      <SheetHeader><SheetTitle>Add a showing</SheetTitle></SheetHeader>
      <form onSubmit={save} className="grid gap-6">
        <FilmPicture film={film} className="aspect-video w-full rounded-card" />
        {choice("film", "Film", film, (v) => setFilm(v as FilmId), Object.entries(FILMS).map(([id, f]) => [id, f.title]))}
        <div className="grid grid-cols-2 gap-3">{choice("day", "Day", day, setDay, DAYS.map((d) => [d, d]))}<Field><FieldLabel htmlFor="time">Starts at</FieldLabel><Input id="time" inputMode="numeric" value={time} onChange={(e) => setTime(e.target.value)} onBlur={() => setTime(asTime(time))} /></Field></div>
        <fieldset><legend className="mb-2 font-label">Room</legend><RadioGroup value={room} onValueChange={(v) => setRoom(v as RoomId)}>{Object.entries(ROOMS).map(([id, r]) => <Field key={id} orientation="horizontal"><FieldLabel className="flex items-center gap-3"><RadioGroupItem value={id} />{r.name}, {seatsIn(id as RoomId)} seats</FieldLabel></Field>)}</RadioGroup></fieldset>
        <Field orientation="horizontal"><FieldLabel className="flex items-center gap-3"><Switch checked={sale} onCheckedChange={setSale} />On sale at once</FieldLabel></Field>
        <div className="flex flex-wrap gap-2"><Button type="submit">Add it</Button><Button type="button" variant="secondary" onClick={onDone}>Cancel</Button></div>
      </form>
    </>
  )
}

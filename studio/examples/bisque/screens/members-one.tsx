/* One member, over the list: the money and the one thing to do about it, the clay, the wheels, and their pots. And the short form for a
   new one */
import * as React from "react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { CLAY_INCLUDED, initials, MONTHLY, STAFF, WHEELS_A_WEEK, type Member } from "@/data/people"
import { shortly, whereIs } from "@/data/story"
import { dateOf, day, onDay, time } from "@/data/when"
import { Pot } from "@/drawings/pot"
import { say } from "@/lib/studio"
import { drawn } from "@/pieces/board"
import { TagName } from "@/pieces/tag"
import { useApp } from "@/state"
import { Block, Wire } from "@/drawings/clay"
import { euros, many, Many } from "@/data/words"
import { asked, edit, everybody, extraOf, hereOf, inStudio, invite, isAway, overWire, wrote } from "./members-data"

const first = (m: Member) => m.name.split(" ")[0]
const started = (m: Member) => `${dateOf(m.since)} ${m.since.slice(0, 4)}`
/* What was changed in a message and not sent yet is still there when the panel opens again */
const drafts = new Map<string, string>()
/* The words are ready, and they can be changed before they go */
const letterTo = (m: Member) => (isAway(m)
  ? `Hi ${first(m)},\n\nwe haven't seen you since ${dateOf(hereOf(m))}, and your pots are finished and waiting on shelf C. Do you want to stay a member? If not, tell me and I'll stop the payments.\n\nInes`
  : `Hi ${first(m)},\n\nyour card was refused on 1 January, so this month isn't paid yet. You can put in another card on your page in Bisque, under Me.\n\nInes`)

export function OnePerson({ person: m }: { person: Member }) {
  const pots = inStudio(useApp().pots, m.id)
  return (
    <>
      <SheetHeader><div className="flex items-center gap-4"><Avatar size="lg"><AvatarFallback>{initials(m.name)}</AvatarFallback></Avatar><div className="min-w-0"><SheetTitle className="text-h3">{m.name}</SheetTitle><p className="text-sm text-muted-foreground">Member since {started(m)}</p></div></div></SheetHeader>
      <Money person={m} />
      <Clay person={m} />
      <section className="flex items-center justify-between gap-6"><div><h3 className="text-h5">Wheels this week</h3><p className="text-sm text-muted-foreground">{m.wheels} of {WHEELS_A_WEEK}. Last here {onDay(hereOf(m))}</p></div><Progress steps={WHEELS_A_WEEK} value={(m.wheels / WHEELS_A_WEEK) * 100} aria-label={`${m.wheels} of ${WHEELS_A_WEEK} wheels`} /></section>
      <section data-name="Their pots">
        <h3 className="text-h5">{pots.length ? `${Many(pots.length, "pot")} in the studio` : "No pots in the studio"}</h3>
        <ul className="mt-3 grid gap-1">{pots.map((p) => (
          <li key={p.id} className="grid min-h-15 grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-4"><Pot {...drawn(p)} className="mx-auto h-12 w-auto max-w-16" /><span><TagName tag={p.tag} /><span className="block text-sm text-muted-foreground">{shortly(p)}</span></span><b className="font-semibold">{whereIs(p)}</b></li>
        ))}</ul>
      </section>
    </>
  )
}
/* This month, and what the next payment comes to */
function Money({ person: m }: { person: Member }) {
  const done = asked.get(m.id), [words, setWords] = React.useState(() => drafts.get(m.id) ?? letterTo(m)), [empty, setEmpty] = React.useState(false), next = MONTHLY + extraOf(m)
  const send = (e: React.FormEvent) => { e.preventDefault(); if (!words.trim()) return setEmpty(true); wrote(m.id, words.trim()); say(`Sent to ${first(m)}.`) }
  const cash = () => { edit(m.id, { paid: true }); say(`${first(m)} has paid for January.`, { name: "Undo", run: () => edit(m.id, { paid: false }) }) }
  return (
    <section data-name="The money" className="rounded-row bg-card p-5">
      <div className="flex items-baseline justify-between gap-4"><h3 className="text-h5">January</h3><b className={m.paid ? "font-semibold" : "font-semibold text-destructive"}>{m.paid ? `${euros(MONTHLY)}, paid` : `${euros(MONTHLY)}, not paid`}</b></div>
      {!m.paid && <p className="mt-1 text-muted-foreground">{m.note}.</p>}
      {m.paid && <p className="mt-1 text-muted-foreground">On 1 February it's {euros(next)}{extraOf(m) ? `, with ${overWire(m)} kg of extra clay` : ""}.</p>}
      {!m.paid && (done ? (
        <div className="mt-4"><p className="font-medium">You wrote {day(done.at)} at {time(done.at)}</p><p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{done.words}</p><Button variant="secondary" className="mt-5" onClick={cash}>Paid in cash</Button></div>
      ) : (
        <form onSubmit={send} className="mt-4 grid gap-4">
          <Field><FieldLabel htmlFor="letter">Your message</FieldLabel><Textarea id="letter" rows={8} value={words} aria-invalid={empty || undefined} onChange={(e) => { setWords(e.target.value); drafts.set(m.id, e.target.value); setEmpty(false) }} />{empty ? <FieldError>Write something first.</FieldError> : <FieldDescription>Goes to {m.mail} from {STAFF.ines.mail}</FieldDescription>}</Field>
          <div className="flex flex-wrap gap-4"><Button type="submit">Send it</Button><Button type="button" variant="secondary" onClick={cash}>Paid in cash</Button></div>
        </form>
      ))}
    </section>
  )
}
/* The same block and wire as on the page. One press for each kilo that was taken or written down wrong */
function Clay({ person: m }: { person: Member }) {
  const max = Math.max(CLAY_INCLUDED + 4, m.clay), left = CLAY_INCLUDED - m.clay, set = (kilos: number) => edit(m.id, { clay: Math.max(0, kilos) })
  return (
    <section data-name="Their clay" className="grid grid-cols-[132px_minmax(0,1fr)] items-end gap-6">
      <div><div className="relative px-6"><Block kilos={m.clay} max={max} className="w-full" /><Wire max={max} /></div><span className="plank block" /></div>
      <div>
        <h3 className="text-h5">{m.clay} kg of clay</h3>
        <p className="text-sm text-muted-foreground" aria-live="polite">{left > 0 ? `${left} kg more are in the price` : left === 0 ? `Exactly the ${CLAY_INCLUDED} kg in the price` : `${-left} kg over the ${CLAY_INCLUDED}, so ${euros(extraOf(m))} more on 1 February`}</p>
        <div className="mt-3 flex gap-2"><Button variant="secondary" size="icon" aria-label="One kilo less" disabled={m.clay <= 0} onClick={() => set(m.clay - 1)}><Sign /></Button><Button variant="secondary" size="icon" aria-label="One kilo more" onClick={() => set(m.clay + 1)}><Sign plus /></Button></div>
      </div>
    </section>
  )
}
const Sign = ({ plus }: { plus?: boolean }) => <svg data-slot="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="var(--icon-line)" strokeLinecap="round" aria-hidden="true" className="size-icon"><path d={plus ? "M5 12h14M12 5v14" : "M5 12h14"} /></svg>

const isMail = (text: string) => /^\S+@\S+\.\S+$/.test(text.trim())
export function NewMember({ onDone, onTyped }: { onDone: () => void; /* Whether something would be lost */ onTyped: (typed: boolean) => void }) {
  const people = everybody(useApp()), [name, setName] = React.useState(""), [mail, setMail] = React.useState(""), [wrong, setWrong] = React.useState<{ name?: string; mail?: string }>({}), nameAt = React.useRef<HTMLInputElement>(null), mailAt = React.useRef<HTMLInputElement>(null)
  const look = () => ({ name: name.trim() ? undefined : "Write their name.", mail: !isMail(mail) ? "Write the whole address, like name@example.com." : people.some((m) => m.mail === mail.trim().toLowerCase()) ? "Somebody with this address is already a member." : undefined })
  React.useEffect(() => onTyped(!!(name.trim() || mail.trim())), [name, mail, onTyped])
  const send = (e: React.FormEvent) => {
    e.preventDefault()
    const found = look(); setWrong(found)
    if (found.name) return nameAt.current?.focus()
    if (found.mail) return mailAt.current?.focus()
    invite({ name: name.trim(), mail: mail.trim().toLowerCase() }); onDone(); say(`${name.trim()} is invited.`)
  }
  return (
    <>
      <SheetHeader><SheetTitle className="text-h3">New member</SheetTitle></SheetHeader>
      <form noValidate onSubmit={send} className="grid gap-6">
        <Field><FieldLabel htmlFor="name">Name</FieldLabel><Input ref={nameAt} id="name" autoComplete="off" value={name} aria-invalid={!!wrong.name || undefined} onChange={(e) => { setName(e.target.value); setWrong({ ...wrong, name: undefined }) }} />{wrong.name && <FieldError>{wrong.name}</FieldError>}</Field>
        <Field><FieldLabel htmlFor="mail">Email</FieldLabel><Input ref={mailAt} id="mail" type="email" autoComplete="off" placeholder="name@example.com" value={mail} aria-invalid={!!wrong.mail || undefined} onBlur={() => mail && setWrong({ ...wrong, mail: look().mail })} onChange={(e) => { setMail(e.target.value); if (wrong.mail) setWrong({ ...wrong, mail: undefined }) }} />{wrong.mail && <FieldError>{wrong.mail}</FieldError>}</Field>
        <p className="text-muted-foreground">They get a link by email and sign in with it. It's {euros(MONTHLY)} a month: {many(WHEELS_A_WEEK)} wheels a week, {CLAY_INCLUDED} kg of clay, and every firing.</p>
        <Button type="submit" className="justify-self-start">Send the invitation</Button>
      </form>
    </>
  )
}

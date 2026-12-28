/* A name, an email, and how they pay. Two fields, and the ticket is already there to look at */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { PRICE } from "@/data/cinema"
import { go } from "@/lib/studio"
import { GuestPage, PageHead } from "@/pieces/bars"
import { BackLink } from "@/pieces/links"
import { Ticket } from "@/pieces/ticket"
import { change, showingOf, useApp } from "@/state"

const WRONG = { name: "Write your name, so we know who's coming.", mail: "The ticket goes to this email, and it isn't whole yet." }
const right = { name: (v: string) => v.trim().length > 1, mail: (v: string) => /^\S+@\S+\.\S+$/.test(v.trim()) }

export function Pay({ args }: { args: string[] }) {
  const app = useApp(), showing = showingOf(app, args[0]), seats = app.mine, [touched, setTouched] = React.useState<Record<string, boolean>>({}), [how, setHow] = React.useState("card"), total = seats.length * PRICE
  const wrong = (id: "name" | "mail") => touched[id] && !right[id](app.buyer[id])
  const field = (id: "name" | "mail", label: string, more: React.ComponentProps<"input">) => (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} value={app.buyer[id]} aria-invalid={wrong(id) || undefined} onBlur={() => setTouched({ ...touched, [id]: true })} onChange={(e) => change((s) => { s.buyer[id] = e.target.value })} {...more} />
      {wrong(id) && <FieldError>{WRONG[id]}</FieldError>}
    </Field>
  )
  const send = (e: React.FormEvent) => { e.preventDefault(); setTouched({ name: true, mail: true }); if (right.name(app.buyer.name) && right.mail(app.buyer.mail)) { change((s) => { s.returned = false }); go("ticket") } }
  return (
    <GuestPage>
      <PageHead back={<BackLink to={`seats/${showing.id}`}>Choose other seats</BackLink>} title="Almost yours" />
      <Ticket showing={showing} seats={seats} />
      <form noValidate onSubmit={send} className="mt-10 grid grid-cols-2 gap-x-14 gap-y-9 max-md:grid-cols-1">
        <div className="grid content-start gap-4"><h2 className="mb-1">Where it goes</h2>{field("name", "Your name", { autoComplete: "name" })}{field("mail", "Email", { type: "email", autoComplete: "email" })}</div>
        <fieldset className="grid content-start justify-items-start gap-4">
          <legend className="mb-3 font-head text-h2 font-heading">How you pay</legend>
          <RadioGroup value={how} onValueChange={setHow}>
            {[["card", "By card, now"], ["desk", "At the box office, before the film"]].map(([id, text]) => <Field key={id} orientation="horizontal"><FieldLabel className="flex items-center gap-3"><RadioGroupItem value={id} />{text}</FieldLabel></Field>)}
          </RadioGroup>
          <Button type="submit" data-go="ticket" className="mt-3 max-md:w-full">{how === "card" ? `Pay £${total}` : `Keep them for me, £${total}`}</Button>
          <p className="text-muted-foreground">You can give them back until an hour before the film.</p>
        </fieldset>
      </form>
    </GuestPage>
  )
}

/* At the door: a code or a name, one press, and they sit down in the room next to it */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { FILMS, insideOf, ROOMS, soldIn, type Order } from "@/data/cinema"
import { Room } from "@/drawings/room"
import { say } from "@/lib/studio"
import { DeskPage, PageHead } from "@/pieces/bars"
import { BackLink } from "@/pieces/links"
import { change, showingOf, useApp } from "@/state"

export function Door({ args }: { args: string[] }) {
  const app = useApp(), showing = showingOf(app, args[0]), [typed, setTyped] = React.useState(""), [missed, setMissed] = React.useState(false), inside = insideOf(showing.orders), sold = soldIn(showing.orders)
  const wanted = typed.trim().toLowerCase(), coming = showing.orders.filter((o) => !o.here), found = coming.filter((o) => !wanted || o.name.toLowerCase().includes(wanted) || o.code.toLowerCase().startsWith(wanted))
  const move = (order: Order, here: boolean) => change((s) => { showingOf(s, showing.id).orders.find((o) => o.code === order.code)!.here = here })
  const letIn = (order: Order) => { move(order, true); setTyped(""); setMissed(false); say(`${order.name} is in: ${order.seats.join(", ")}.`, { name: "Undo", run: () => move(order, false) }) }
  const send = (e: React.FormEvent) => { e.preventDefault(); if (wanted && found[0]) letIn(found[0]); else if (wanted) setMissed(true) }
  return (
    <DeskPage at="tonight">
      <PageHead known={false} back={<BackLink to="tonight">Tonight</BackLink>} title={`${FILMS[showing.film].title}, ${showing.time}`} note={`${ROOMS[showing.room].name}. ${inside} of ${sold} are in.`} />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.150fr)] items-start gap-8 max-lg:grid-cols-1">
        <section>
          <form onSubmit={send} className="mb-6">
            <Field><FieldLabel htmlFor="code">Code or name</FieldLabel>
              <span className="flex gap-2"><Input id="code" autoComplete="off" value={typed} aria-invalid={missed || undefined} onChange={(e) => { setTyped(e.target.value); setMissed(false) }} /><Button type="submit">Let in</Button></span>
              {missed && <FieldError>Nobody with that code or name is still waiting.</FieldError>}
            </Field>
          </form>
          {found.length ? (
            <Table>
              <TableHeader data-known><TableRow><TableHead>Still coming</TableHead><TableHead>Seats</TableHead><TableHead><span className="sr-only">Let in</span></TableHead></TableRow></TableHeader>
              <TableBody>{found.map((o) => <TableRow key={o.code}><TableCell><b className="block font-semibold">{o.name}</b><span className="text-sm text-muted-foreground">{o.code}</span></TableCell><TableCell>{o.seats.join(", ")}</TableCell><TableCell className="text-right"><Button variant="secondary" size="tool" aria-label={`Let in ${o.name}`} onClick={() => letIn(o)}>Let in</Button></TableCell></TableRow>)}</TableBody>
            </Table>
          ) : <p className="rounded-card bg-card px-card-x py-card-y text-muted-foreground">{coming.length ? "Nobody by that name is still waiting." : "Everyone who bought a ticket is in. You can close the door."}</p>}
        </section>
        <section className="dark sticky top-6 overflow-hidden rounded-card bg-house px-6 max-lg:static max-lg:order-first max-md:order-last max-md:-mx-4 max-md:rounded-none max-md:px-2"><Room room={showing.room} film={showing.film} orders={showing.orders} name={`${inside} people are in`} /></section>
      </div>
    </DeskPage>
  )
}

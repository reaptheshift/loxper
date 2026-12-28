/* The ticket they show at the door, and the way to give it back */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Room } from "@/drawings/room"
import { say, to } from "@/lib/studio"
import { GuestPage, PageHead } from "@/pieces/bars"
import { Ticket } from "@/pieces/ticket"
import { change, showingOf, useApp } from "@/state"

export const CODE = "N8RA"
const page = (asks: boolean) => function MyTicketPage() {
  const app = useApp(), showing = showingOf(app, "bus-2045"), [sure, setSure] = React.useState(asks)
  if (app.returned || !app.mine.length) return (
    <GuestPage at="ticket">
      <Empty><EmptyHeader><EmptyMedia><Room room="attic" className="w-90 max-w-full overflow-hidden! rounded-card bg-house" /></EmptyMedia><EmptyTitle>No ticket yet</EmptyTitle><EmptyDescription>There are three films tonight, and most of the good seats are still free.</EmptyDescription></EmptyHeader><EmptyContent><Button {...to("now")}>See what's on</Button></EmptyContent></Empty>
    </GuestPage>
  )
  return (
    <GuestPage at="ticket">
      <PageHead known={false} title={`See you tonight, ${app.buyer.name.split(" ")[0] || "you"}`} note="Show this at the door, on your phone or on paper." />
      <Ticket showing={showing} seats={app.mine} code={CODE} />
      <div className="mt-5 flex flex-wrap gap-2 max-md:grid"><Button onClick={() => say("It's in your calendar.")}>Add to calendar</Button><Button variant="secondary" onClick={() => setSure(true)}>Give it back</Button></div>
      <section className="mt-14 grid grid-cols-[minmax(0,1fr)_minmax(0,1.300fr)] items-center gap-10 max-md:grid-cols-1 max-md:gap-6">
        <div><h2 data-known>Your way in</h2><p className="mt-3 max-w-[40ch]">Doors open half an hour before the film. Room One is up the stairs, on the left, and your seats are the yellow ones.</p></div>
        <div className="dark overflow-hidden rounded-card bg-house px-6 max-md:px-2"><Room room={showing.room} film={showing.film} orders={showing.orders} everyoneIsIn mine={app.mine} name="Your seats in Room One" /></div>
      </section>
      <Dialog open={sure} onOpenChange={setSure}>
        <DialogContent>
          <DialogHeader><DialogTitle>Give the ticket back?</DialogTitle><DialogDescription>Your seats go to somebody else, and the money is back on your card in two or three days.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="destructive" onClick={() => { change((s) => { s.returned = true }); setSure(false) }}>Give it back</Button><Button variant="secondary" onClick={() => setSure(false)}>Keep it</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </GuestPage>
  )
}
export const MyTicket = page(false)
export const GivingBack = page(true)
export function NoTicket() { React.useState(() => change((s) => { s.returned = true })); return <MyTicket /> }

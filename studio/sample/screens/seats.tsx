/* Choosing seats in the room itself. What's chosen is on a ticket next to it, all the time */
import { Button } from "@/components/ui/button"
import { FILMS, PRICE, ROOMS, rowName, SEATS, seatsIn, seatWords, soldIn, type Showing } from "@/data/cinema"
import { Room } from "@/drawings/room"
import { to } from "@/lib/studio"
import { GuestPage, PageHead } from "@/pieces/bars"
import { BackLink } from "@/pieces/links"
import { change, showingOf, useApp } from "@/state"

const MOST = 6
/* Two seats next to each other, as close to the middle of the back as there are */
function bestTwo({ room, orders }: Showing) {
  const taken = new Set(orders.flatMap((o) => o.seats)), pairs: { seats: string[]; cost: number }[] = []
  for (let row = 0; row < ROOMS[room].rows; row++) for (let first = 1; first < SEATS; first++) {
    const seats = [rowName(row) + first, rowName(row) + (first + 1)]
    if (!seats.some((s) => taken.has(s))) pairs.push({ seats, cost: (ROOMS[room].rows - 1 - row) * 1.2 + Math.abs(first - 4) })
  }
  return pairs.sort((a, b) => a.cost - b.cost)[0]?.seats ?? []
}
export function ChooseSeats({ args }: { args: string[] }) {
  const app = useApp(), showing = showingOf(app, args[0]), film = FILMS[showing.film], taken = new Set(showing.orders.flatMap((o) => o.seats)), mine = app.mine.filter((s) => !taken.has(s) && rowName(ROOMS[showing.room].rows - 1) >= s[0])
  const choose = (seats: string[]) => change((s) => { s.mine = seats.sort() })
  const press = (seat: string) => choose(mine.includes(seat) ? mine.filter((s) => s !== seat) : [...mine, seat].slice(-MOST))
  return (
    <GuestPage>
      <PageHead back={<BackLink to="now">On tonight</BackLink>} title="Where would you like to sit?" note={`${film.title}, tonight at ${showing.time}`} />
      <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-6 max-lg:grid-cols-1">
        <section className="dark overflow-hidden rounded-card bg-house px-8 max-md:-mx-4 max-md:rounded-none max-md:px-0">
          <Room view="plan" room={showing.room} film={showing.film} orders={showing.orders} everyoneIsIn mine={mine} numbers onSeat={press} className="mx-auto max-w-170 pb-6" />
        </section>
        <aside data-name="What you chose" className="sticky top-6 rounded-card bg-card px-card-x py-card-y max-lg:static">
          <h2>{mine.length ? seatWords(mine) : "Press a seat"}</h2>
          <p className="mt-1 text-muted-foreground">{mine.length ? `${ROOMS[showing.room].name}. ${mine.length} × £${PRICE}` : `${seatsIn(showing.room) - soldIn(showing.orders)} of them are free. Row ${rowName(ROOMS[showing.room].rows - 1)} is at the back.`}</p>
          {!!mine.length && <p className="mt-5 flex items-baseline justify-between"><span>Together</span><b className="text-h2 font-semibold">£{mine.length * PRICE}</b></p>}
          <div className="mt-5 grid gap-2">
            <Button disabled={!mine.length} {...to(`pay/${showing.id}`)}>Continue</Button>
            <Button variant="secondary" onClick={() => choose(bestTwo(showing))}>Find the best two</Button>
          </div>
        </aside>
      </div>
    </GuestPage>
  )
}

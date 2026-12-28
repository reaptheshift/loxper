/* The box office's first page: every room tonight, as full as it really is. The next one to start is the big one */
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { FILMS, insideOf, ROOMS, seatsIn, soldIn, type Showing } from "@/data/cinema"
import { Room } from "@/drawings/room"
import { to } from "@/lib/studio"
import { DeskPage, PageHead } from "@/pieces/bars"
import { useApp } from "@/state"

export function Tonight() {
  const { showings } = useApp(), [next, ...later] = showings, sold = showings.reduce((n, s) => n + soldIn(s.orders), 0), all = showings.reduce((n, s) => n + seatsIn(s.room), 0), coming = soldIn(next.orders) - insideOf(next.orders)
  return (
    <DeskPage at="tonight">
      <PageHead title="Tonight" note={`${sold} of ${all} seats are sold`}><Button variant="secondary" {...to("now")}>Sell a ticket</Button></PageHead>
      <div className="grid grid-cols-[minmax(0,1.700fr)_minmax(0,1fr)] gap-5 max-lg:grid-cols-1">
        <section data-slot="hero" data-name="The next film" className="dark flex flex-col overflow-hidden rounded-card bg-house text-foreground">
          <div className="flex flex-wrap items-end justify-between gap-5 px-8 pt-7 pb-2 max-md:px-5 max-md:pt-5">
            <div><p className="font-label text-ticket">{next.soon}</p><h2 className="mt-1 text-h1">{FILMS[next.film].title}</h2><p className="mt-1 text-muted-foreground">{next.time}, {ROOMS[next.room].name}. {insideOf(next.orders)} are in, {coming} still coming.</p></div>
            <Button className="max-md:w-full" {...to(`door/${next.id}`)}>Open the door list</Button>
          </div>
          <Room room={next.room} film={next.film} orders={next.orders} name={`${insideOf(next.orders)} people are in, ${coming} tickets are still coming`} className="mx-auto mt-auto max-w-200" />
        </section>
        <div className="grid gap-5 max-lg:grid-cols-3 max-md:grid-cols-1">{later.map((s) => <Later key={s.id} showing={s} />)}</div>
      </div>
      <p className="mt-5 flex flex-wrap gap-x-7 gap-y-2 text-muted-foreground"><Sign kind="here">Somebody sits there</Sign><Sign kind="waiting">Sold, not here yet</Sign><Sign kind="free">Free</Sign></p>
    </DeskPage>
  )
}
function Later({ showing }: { showing: Showing }) {
  const sold = soldIn(showing.orders), all = seatsIn(showing.room)
  return (
    <a href={`#/door/${showing.id}`} data-slot="card" data-go={`door/${showing.id}`} className="grid grid-cols-[minmax(0,1fr)_46%] items-end overflow-hidden rounded-card bg-card hover:bg-secondary max-lg:grid-cols-1">
      <div className="self-center px-card-x py-5"><b className="block text-h3 font-semibold">{showing.time}</b><h3 data-slot="card-title" className="mt-0.5 text-h4">{FILMS[showing.film].title}</h3><p data-slot="card-description" className="mt-2 text-sm text-muted-foreground">{ROOMS[showing.room].name}<br />{sold} of {all} sold</p></div>
      <Room room={showing.room} film={showing.film} orders={showing.orders} name={`${sold} of ${all} seats are sold`} className="dark self-stretch overflow-hidden! bg-house px-2" />
    </a>
  )
}
/* What the seats mean, drawn as they are in the room */
export function Sign({ kind, children }: { kind: "here" | "waiting" | "free"; children: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="-54 -40 108 130" aria-hidden="true" className="h-7">{kind === "here" && <circle cy="-8" r="28" className="fill-foreground" />}<path d="M-50 88V26C-50 6-40-2-20-2H20C40-2 50 6 50 26V88Z" className="fill-seat" />{kind === "waiting" && <path d="M-30 24H30V38A7 7 0 0 0 30 52V66H-30V52A7 7 0 0 0-30 38Z" className="fill-ticket" />}</svg>
      {children}
    </span>
  )
}
export function NothingTonight() {
  return (
    <DeskPage at="tonight">
      <PageHead title="Tonight" />
      <Empty><EmptyHeader><EmptyMedia><Room room="two" className="w-105 max-w-full overflow-hidden! rounded-card bg-house" /></EmptyMedia><EmptyTitle>The house is dark tonight</EmptyTitle><EmptyDescription>Nothing is planned for today. The next film is on Wednesday at 18:00.</EmptyDescription></EmptyHeader><EmptyContent><Button {...to("adding")}>Add a showing</Button></EmptyContent></Empty>
    </DeskPage>
  )
}

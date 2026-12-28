/* The first page: the next film as if they already sat in the last row, and what else is on tonight */
import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FILMS, ROOMS, seatsIn, soldIn, type FilmId, type Showing } from "@/data/cinema"
import { ArrowIcon } from "@/drawings/icons"
import { FilmPicture } from "@/drawings/films"
import { Room } from "@/drawings/room"
import { to } from "@/lib/studio"
import { GuestPage } from "@/pieces/bars"
import { useApp } from "@/state"

const left = (s: Showing) => seatsIn(s.room) - soldIn(s.orders)
const seatsLeft = (n: number) => (n === 1 ? "The last seat" : n <= 10 ? `Only ${n} seats left` : `${n} seats left`)

export function WhatsOn() {
  const showings = useApp().showings, times = showings.filter((s) => s.film === "bus"), [id, setId] = React.useState("bus-2045"), showing = times.find((s) => s.id === id)!, film = FILMS.bus
  return (
    <GuestPage at="now">
      <section data-slot="hero" className="dark grid grid-cols-[minmax(0,1fr)_56%] items-end overflow-hidden rounded-card bg-house text-foreground max-lg:grid-cols-[minmax(0,1fr)_50%] max-md:flex max-md:flex-col-reverse">
        <div className="self-center py-12 pr-6 pl-12 max-lg:pl-8 max-md:w-full max-md:self-start max-md:px-5 max-md:pt-6 max-md:pb-6">
          <h1 className="text-big">{film.title}</h1>
          <p className="mt-4 max-w-[34ch] text-h4 text-pretty max-md:text-base">{film.say}</p>
          <p className="mt-3 text-muted-foreground">{film.minutes} minutes. {film.from}. {film.age}.</p>
          <div role="group" aria-label="When" className="mt-8 flex gap-2 max-md:mt-6">
            {times.map((s) => <button key={s.id} type="button" aria-pressed={s.id === id} onClick={() => setId(s.id)} className="press min-h-control rounded-md bg-secondary px-5 py-1.5 text-left leading-tight hover:bg-secondary-hover aria-pressed:bg-foreground aria-pressed:text-background max-md:flex-1"><b className="block text-h4 font-semibold">{s.time}</b><span className="block pb-1 text-sm">{left(s)} seats left</span></button>)}
          </div>
          <Button className="mt-3 max-md:w-full" {...to(`seats/${showing.id}`)}>Choose your seats</Button>
        </div>
        <Room room={showing.room} film="bus" orders={showing.orders} everyoneIsIn name={`${ROOMS[showing.room].name}: ${soldIn(showing.orders)} of ${seatsIn(showing.room)} seats are taken`} />
      </section>
      <h2 data-known className="mt-14 mb-5">Also tonight</h2>
      <div className="grid grid-cols-2 gap-5 max-md:grid-cols-1">
        {showings.filter((s) => s.film !== "bus").map((s) => <Other key={s.id} showing={s} film={s.film} />)}
      </div>
    </GuestPage>
  )
}

function Other({ showing, film }: { showing: Showing; film: FilmId }) {
  const free = left(showing), { title, say, minutes } = FILMS[film]
  return (
    <a href={`#/seats/${showing.id}`} data-slot="card" data-go={`seats/${showing.id}`} className="group grid content-start overflow-hidden rounded-card bg-card transition-[scale] active:scale-99 hover:bg-secondary">
      <FilmPicture film={film} className="aspect-video w-full" />
      <div className="px-card-x pt-5 pb-card-y">
        <div className="flex items-baseline justify-between gap-4"><h3 data-slot="card-title">{title}</h3><b className="text-h3 font-semibold">{showing.time}</b></div>
        <p data-slot="card-description" className="mt-1 text-muted-foreground">{say}</p>
        <p className="mt-4 flex items-center gap-3 text-muted-foreground"><Badge variant={free <= 10 ? "warning" : "secondary"}>{seatsLeft(free)}</Badge>{minutes} minutes<ArrowIcon className="ml-auto text-link" /></p>
      </div>
    </a>
  )
}

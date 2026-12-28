/* The ticket: the one yellow thing in the app. The small part has what they look at on the way to their seat */
import { FILMS, ROOMS, seatWords, type Showing } from "@/data/cinema"
import { FilmPicture } from "@/drawings/films"
import { cn } from "@/lib/utils"

/* The order's code as bars, so the door can read it. Always the same for the same code */
export function Bars({ code, className }: { code: string; className?: string }) {
  const bits = [...code].flatMap((c) => c.charCodeAt(0).toString(2).padStart(7, "0").split("")), widths = [...bits, "1", "0", "1"].map((b) => (b === "1" ? 5 : 2.500))
  let x = 0
  return <svg data-name="The code for the door" viewBox={`0 0 ${widths.reduce((a, w) => a + w + 2.500, 0)} 40`} preserveAspectRatio="none" role="img" aria-label={`Code ${code}`} className={cn("block h-10 w-full fill-on-ticket", className)}>{widths.map((w, i) => { const at = x; x += w + 2.500; return <rect key={i} x={at} width={w} height="40" /> })}</svg>
}

export function Ticket({ showing, seats, code, className }: { showing: Showing; seats: string[]; code?: string; className?: string }) {
  const film = FILMS[showing.film]
  return (
    <article data-slot="ticket" data-name="The ticket" data-load="solid" className={cn("ticket grid grid-cols-[minmax(0,1fr)_var(--stub)] overflow-hidden rounded-card bg-ticket text-on-ticket [--stub:190px] max-md:grid-cols-1 max-md:[--stub:176px]", className)}>
      <div className="grid grid-cols-[38%_minmax(0,1fr)] max-md:grid-cols-1">
        <FilmPicture film={showing.film} className="h-full min-h-44 w-full max-md:h-44" />
        <div className="self-center px-7 py-6 max-md:px-5 max-md:pb-7">
          <h2>{film.title}</h2>
          <p className="mt-1">Tonight at {showing.time}, {ROOMS[showing.room].name}</p>
          <p className="mt-4 font-label">{seatWords(seats)}</p>
        </div>
      </div>
      <div className="flex flex-col justify-center gap-3 border-l-2 border-dashed border-on-ticket/35 px-6 py-5 max-md:h-(--stub) max-md:border-t-2 max-md:border-l-0 max-md:px-5">
        <b className="font-head text-big font-heading">{seats.join(" ") || "–"}</b>
        {code ? <Bars code={code} /> : <span>Not paid yet</span>}
      </div>
    </article>
  )
}

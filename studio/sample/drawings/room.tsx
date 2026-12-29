/* The room, seen from the last row: the screen, the seats, and a head in every seat where somebody sits. It's how the whole app shows how
   full a film is. "plan" has seats large enough to press, "house" is the same room as you'd really see it */
import * as React from "react"
import { cn } from "@/lib/utils"
import { ROOMS, rowName, SEATS, type FilmId, type Order, type RoomId } from "@/data/cinema"
import { OnScreen } from "./films"
import { Person } from "./people"

const WIDE = 1000, VIEWS = { plan: { far: 0.9, step: 1.06, screen: 400 }, house: { far: 0.6, step: 0.76, screen: 520 } }
/* free, waiting (sold, and they aren't here yet), here, mine */
type SeatState = "free" | "waiting" | "here" | "mine"
type Props = { room: RoomId; film?: FilmId; orders?: Order[]; view?: keyof typeof VIEWS; mine?: string[]; everyoneIsIn?: boolean; numbers?: boolean; onSeat?: (seat: string) => void; name?: string; className?: string }

export function Room({ room, film, orders = [], view = "house", mine = [], everyoneIsIn, numbers, onSeat, name, className }: Props) {
  const { far, step, screen } = VIEWS[view], rows = ROOMS[room].rows, tall = (screen * 9) / 16, states = new Map<string, SeatState>()
  for (const order of orders) for (const seat of order.seats) states.set(seat, order.here || everyoneIsIn ? "here" : "waiting")
  for (const seat of mine) states.set(seat, "mine")
  const first = 24 + tall + (view === "plan" ? 92 : 66), cells = Array.from({ length: rows }, (_, row) => ((WIDE - 40) / SEATS) * (far + ((1 - far) * row) / Math.max(1, rows - 1)))
  const under = (row: number) => first + cells.slice(0, row).reduce((sum, cell) => sum + cell * step, 0), y = under(rows), placed = cells.map((cell, row) => ({ row, cell, y: under(row) }))
  const height = Math.round(view === "plan" ? y : y - placed.at(-1)!.cell * 0.12), left = (WIDE - screen) / 2, slope = 1.05, from = 24 + tall, deep = height + 3000
  /* A new head comes up only when somebody sits down now, not when the page opens */
  const [live, setLive] = React.useState(false)
  React.useEffect(() => { const timer = setTimeout(() => setLive(true), 400); return () => clearTimeout(timer) }, [])
  return (
    <svg data-slot="room" data-ui-check="to-scale" data-name="The room" data-load="quiet" viewBox={`0 0 ${WIDE} ${height}`} className={cn("block w-full overflow-visible", live && "room-live", className)} {...(onSeat ? { role: "group", "aria-label": name ?? "Choose your seats" } : name ? { role: "img", "aria-label": name } : { "aria-hidden": true })}>
      {/* The light of the screen on the floor. It goes on past the edges, as far as the picture lets it */}
      <path d={`M${left} ${from}H${left + screen}l${(deep - from) * slope} ${deep - from}H${left - (deep - from) * slope}Z`} className="fill-house-lit" />
      <rect x={left - 8} y={16} width={screen + 16} height={tall + 16} rx="6" className="fill-film-light" />
      {film && <OnScreen film={film} x={left} y={24} width={screen} height={tall} />}
      {placed.map(({ row, cell, y }) => (
        <g key={row}>
          {Array.from({ length: SEATS }, (_, i) => {
            const seat = rowName(row) + (i + 1)
            return <Seat key={seat} seat={seat} state={states.get(seat) ?? "free"} x={WIDE / 2 + (i - (SEATS - 1) / 2) * cell} y={y} cell={cell} number={numbers ? i + 1 : undefined} kind={(row * 5 + i * 3 + (row * i) % 4) % 7} onPress={onSeat} />
          })}
        </g>
      ))}
    </svg>
  )
}

const WORDS: Record<SeatState, string> = { free: "free", waiting: "sold", here: "taken", mine: "yours" }
function Seat({ seat, state, x, y, cell, number, kind, onPress }: { seat: string; state: SeatState; x: number; y: number; cell: number; number?: number; kind: number; onPress?: (seat: string) => void }) {
  const scale = cell / 120, open = !!onPress && (state === "free" || state === "mine")
  const press = open ? { role: "checkbox", "aria-checked": state === "mine", tabIndex: 0, onClick: () => onPress!(seat), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); onPress!(seat) } } } : {}
  return (
    <g data-seat={state} aria-label={onPress ? `Row ${seat[0]}, seat ${seat.slice(1)}, ${WORDS[state]}` : undefined} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(3)})`} {...press}>
      {/* The whole place can be pressed, also between two seats */}
      {open && <rect x="-60" y="-34" width="120" height="127" fill="transparent" />}
      {(state === "here" || state === "mine") && <g transform="translate(0 -9)"><Person kind={kind} /></g>}
      <path data-part="back" d="M-50 88V26C-50 6-40-2-20-2H20C40-2 50 6 50 26V88Z" className={state === "mine" ? "fill-ticket" : state === "here" && onPress ? "fill-seat-taken" : "fill-seat"} />
      {state === "waiting" && <path data-part="stub" d="M-26 30H26V41A5 5 0 0 0 26 51V62H-26V51A5 5 0 0 0-26 41Z" className="fill-ticket" />}
      {number !== undefined && state !== "waiting" && <><rect x="-19" y="30" width="38" height="32" rx="6" className={state === "mine" ? "fill-on-ticket" : "fill-plate"} /><text y="54" fontSize="24" textAnchor="middle" className={cn("font-head font-bold", state === "mine" ? "fill-ticket" : "fill-on-plate")}>{number}</text></>}
    </g>
  )
}

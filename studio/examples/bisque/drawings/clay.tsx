/* Clay, cut with a wire. Everybody's kilos stand on the board as one block, and a wire is stretched where the ten kilos end that are in
   the price: what it cuts off is paid extra. Two wooden handles and a wire are how clay is really cut */
import { CLAY_INCLUDED } from "@/data/people"
import { cn } from "@/lib/utils"

/* The height of one kilo, and how far a cut slice slides away. In the drawing's own units, which are pixels at full size */
const KILO = 10, WIDE = 78, DEEP = 18, FACE = WIDE - DEEP, LIFT = 6
const WIRE = CLAY_INCLUDED * KILO

/* One piece with its top at y: the front, the cut side and the top, like the lumps by the door */
function Piece({ y, tall, shift = 0 }: { y: number; tall: number; shift?: number }) {
  const l = shift, r = shift + FACE
  return (
    <g>
      <path d={`M${l + 1} ${y + 1}C${l} ${y + tall / 3} ${l + 2} ${y + (tall * 2) / 3} ${l + 1} ${y + tall}L${r} ${y + tall}L${r + 1} ${y}Z`} style={{ fill: "var(--clay-wet)" }} />
      <path d={`M${r} ${y}L${r + DEEP} ${y - 8}V${y + tall - 8}L${r} ${y + tall}Z`} style={{ fill: "color-mix(in oklab, var(--clay-shade) 26%, var(--clay-wet))" }} />
      <path d={`M${l + 1} ${y + 1}L${l + DEEP} ${y - 8}H${r + DEEP}L${r} ${y + 1}Z`} style={{ fill: "color-mix(in oklab, var(--clay-shine) 20%, var(--clay-wet))" }} />
    </g>
  )
}
/* max: the kilos the tallest one has, so all of them stand in the same height */
export function Block({ kilos, max, className }: { kilos: number; max: number; className?: string }) {
  const under = Math.min(kilos, CLAY_INCLUDED) * KILO, over = Math.max(0, kilos - CLAY_INCLUDED) * KILO, tall = max * KILO + LIFT + 10
  return (
    <svg viewBox={`0 ${-tall} ${WIDE + 6} ${tall}`} aria-hidden="true" className={cn("block", className)}>
      {under > 0 && <Piece y={-under} tall={under} />}
      {over > 0 && <Piece y={-under - LIFT - over} tall={over} shift={5} />}
    </svg>
  )
}
/* How high the wire is, as a share of the drawing, for the words that stand next to it */
export const wireAt = (max: number) => ((WIRE + LIFT / 2) / (max * KILO + LIFT + 10)) * 100
/* The wire over the whole board. Its height is a share of the drawing's, so it lies right at every size */
export const Wire = ({ max, className }: { max: number; className?: string }) => (
  <span aria-hidden="true" style={{ bottom: `${wireAt(max)}%` }} className={cn("pointer-events-none absolute inset-x-0 flex translate-y-1/2 items-center", className)}>
    <i className="h-9 w-2.5 rounded-row bg-paint" /><i className="h-0.5 flex-1 bg-plank-front" /><i className="h-9 w-2.5 rounded-row bg-paint" />
  </span>
)

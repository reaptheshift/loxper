/* A test tile, the way glazes hang on the wall over the buckets: a slip of clay with a hole for the nail, dipped once all over and once
   more at the top, so you see it thin and thick. The foot stays bare */
import type { GlazeId } from "@/data/pots"
import { cn } from "@/lib/utils"
import { stroke } from "./brush"
import { glazeColor } from "./pot"

export function TestTile({ glaze, className }: { glaze: GlazeId; className?: string }) {
  const color = glazeColor(glaze), rough = glaze === "frog" || glaze === "soot"
  return (
    <svg data-slot="test-tile" viewBox="0 0 64 92" aria-hidden="true" className={cn("block h-23 w-auto shrink-0", className)}>
      <path fillRule="evenodd" d="M7 3 58 1.500 61 90 4 91ZM32 8a5 5 0 1 0 .1 0Z" style={{ fill: "var(--clay-stone)" }} />
      <path fillRule="evenodd" d="M7 3 58 1.500 60.500 76C54 80 50 75 43 78 36 81 32 76 25 77.500 17 80 12 75 4.600 78ZM32 8a5 5 0 1 0 .1 0Z" style={{ fill: color }} />
      <path fillRule="evenodd" d="M7 3 58 1.500 59.300 40C53 45 47 39 40 43 31 47 24 40 17 44 12 46 9 42 5.900 43ZM32 8a5 5 0 1 0 .1 0Z" style={{ fill: "var(--clay-shade)" }} opacity=".22" />
      {rough ? <g style={{ fill: "var(--clay-shine)" }} opacity=".22">{Array.from({ length: 16 }, (_, i) => <circle key={i} cx={10 + ((i * 17) % 46)} cy={24 + ((i * 23) % 50)} r={i % 3 ? 0.8 : 1.2} />)}</g> : <path d={stroke([[14, 14, 1], [13.500, 30, 4], [13, 52, 3.500], [12.500, 64, 0.6]], 0)} style={{ fill: "var(--clay-shine)" }} opacity=".55" />}
    </svg>
  )
}

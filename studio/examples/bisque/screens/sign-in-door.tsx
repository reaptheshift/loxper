/* The door of the studio with its painted sign, as the brief has it. The window is a real hole: behind the door stand the shelves, and
   when the door opens there's more of the same room. In millimeters: 1,100 wide and 2,050 high */
import * as React from "react"
import { SHELVES_INSIDE } from "./sign-in-pots"
import { AnimalPaint } from "@/drawings/animals"
import { PotInk, reachOf } from "@/drawings/pot"
import { cn } from "@/lib/utils"

const W = 1100, H = 2050, steel = "var(--steel)", dark = "var(--steel-dark)", shade = "var(--clay-shade)", PITCH = 292, BIG = 1.7
const HOLE = "M178 170H922A18 18 0 0 1 940 188V1002A18 18 0 0 1 922 1020H178A18 18 0 0 1 160 1002V188A18 18 0 0 1 178 170Z"
export function Door({ open, says, className }: { open?: boolean; says: [string, string]; className?: string }) {
  return (
    <div data-slot="door" data-name="The door" className={cn("relative", className)} style={{ aspectRatio: `${W + 80} / ${H + 40}` }}>
      <svg viewBox={`-40 -40 ${W + 80} ${H + 40}`} aria-hidden="true" className="absolute inset-0 size-full">
        <path d={`M-40 -40H${W + 40}V${H}H-40Z`} style={{ fill: dark }} /><path d={`M0 0H${W}V${H}H0Z`} style={{ fill: "var(--heat-cold)" }} />
        {SHELVES_INSIDE.map((row, i) => {
          const y = 366 + i * PITCH, reach = row.map((p) => reachOf(p.shape)), used = reach.reduce((n, [l, r]) => n + (l + r) * BIG, 0), gap = (W - 60 - used) / (row.length - 1)
          let x = 30
          return <g key={i}>{row.map((p, k) => { const [l, r] = reach[k], at = x + l * BIG; x += (l + r) * BIG + gap; return <g key={k} transform={`translate(${at.toFixed(1)} ${y}) scale(${BIG})`}><PotInk {...p} look="shiny" /></g> })}<path d={`M18 ${y}H${W - 18}V${y + 16}H18Z`} style={{ fill: steel }} /></g>
        })}
      </svg>
      {/* It turns around its hinges on the left. A little longer than anything else moves, because it's what people came to see: they're in */}
      <div className="absolute inset-0 perspective-[1500px]">
        <svg data-ui-check="slow-motion" viewBox={`-40 -40 ${W + 80} ${H + 40}`} aria-hidden="true" className="absolute inset-0 size-full overflow-visible" style={{ transformOrigin: `${(40 / (W + 80)) * 100}% 40%`, transform: open ? "rotateY(-46deg)" : "rotateY(0deg)", transition: "transform calc(var(--time-travel) * 1.5) var(--ease-out)" }}>
          <path fillRule="evenodd" d={`M6 6H${W - 6}V${H - 8}H6Z${HOLE}`} style={{ fill: "var(--brick)" }} />
          <path d={HOLE} fill="none" style={{ stroke: steel }} strokeWidth="26" />
          {/* The window catches the light from the street */}
          <path d="M300 184H430L250 1006H174V760Z" style={{ fill: "var(--clay-shine)" }} opacity=".09" />
          {/* The door is as light in the dark, so its paint stays the dark one */}
          <g className="text-paint-on-light">
            <text x="156" y="1262" textLength="704" lengthAdjust="spacingAndGlyphs" className="font-head font-heading" fontSize="178" fill="currentColor">Bisque</text>
            <g transform="translate(150 1330) scale(3.300)"><AnimalPaint animal="fox" bare="fill-brick" /></g>
          </g>
          <text x="560" y="1462" className="font-medium" fontSize="62" style={{ fill: shade }}>{says[0]}</text><text x="560" y="1542" className="font-semibold" fontSize="62" style={{ fill: shade }}>{says[1]}</text>
          <path d={`M60 1780H${W - 60}V${H - 62}H60Z`} style={{ fill: steel }} />
          {[[90, 1810], [W - 90, 1810], [90, H - 92], [W - 90, H - 92]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="9" style={{ fill: dark }} />)}
          {/* The handle is on the side away from the hinges */}
          <rect x="982" y="1060" width="62" height="250" rx="31" style={{ fill: steel }} /><path d="M1013 1112m-20 0a20 20 0 0 1 20-20h0a20 20 0 0 1 0 40H906a20 20 0 0 1 0-40h107" style={{ fill: dark }} /><circle cx="1013" cy="1246" r="15" style={{ fill: dark }} />
          {[330, 1660].map((y) => <rect key={y} x="-14" y={y} width="30" height="150" rx="6" style={{ fill: steel }} />)}
        </svg>
      </div>
    </div>
  )
}

/* A block of clay, the way it comes out of its bag, with the corner that the wire has just cut off */
import * as React from "react"
import type { Clay } from "@/data/pots"
import { cn } from "@/lib/utils"

const TOP = "M4 20 28 5C30 4 32 4 34 4L88 7 66 24 10 23C6 23 3 22 4 20Z", FRONT = "M3 21C5 23 8 23 11 23L66 24 65 56 9 55C5 55 4 53 4 50Z", CUT = "M66 24 88 7C90 18 89 30 87 39L65 56Z"
export function Lump({ clay, className }: { clay: Clay; className?: string }) {
  const id = React.useId().replace(/:/g, ""), color = clay === "porcelain" ? "color-mix(in oklab, var(--clay-wet) 16%, var(--glaze-milk))" : "var(--clay-wet)", shade = "var(--clay-shade)"
  return (
    <svg data-slot="lump" viewBox="0 0 94 60" aria-hidden="true" className={cn("block h-12 w-auto shrink-0", className)}>
      <clipPath id={`l${id}`}><path d={TOP} /><path d={FRONT} /><path d={CUT} /></clipPath>
      <g style={{ fill: color, stroke: color }} strokeWidth="1.500" strokeLinejoin="round"><path d={TOP} /><path d={FRONT} /><path d={CUT} /></g>
      <path d={TOP} style={{ fill: "var(--clay-shine)" }} opacity=".16" /><path d={CUT} style={{ fill: shade }} opacity=".24" />
      <g clipPath={`url(#l${id})`} fill="none" style={{ stroke: shade }} opacity=".22" strokeWidth="1.300"><path d="M66 32C74 28 82 22 90 15M66 40C74 36 82 30 90 23M66 48C74 44 82 38 90 31" /></g>
      {clay === "speckled" && <g clipPath={`url(#l${id})`} style={{ fill: "var(--clay-speck)" }}>{Array.from({ length: 34 }, (_, i) => <circle key={i} cx={5 + ((i * 37) % 84)} cy={6 + ((i * 23) % 50)} r={i % 3 ? 1.1 : 1.8} />)}</g>}
    </svg>
  )
}

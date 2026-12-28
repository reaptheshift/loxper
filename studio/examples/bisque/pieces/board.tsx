/* A shelf with pots on it: they stand on the board next to each other in their real sizes, each with its tag underneath. It's how the whole
   app shows where things are */
import * as React from "react"
import { lookOf, nameOf, type Pot as PotData } from "@/data/pots"
import { shortly } from "@/data/story"
import { Pot } from "@/drawings/pot"
import { cn } from "@/lib/utils"
import { TagName } from "./tag"

export const drawn = (p: PotData) => ({ shape: p.shape, look: lookOf(p.stage), clay: p.clay, glaze: p.glaze, dip: p.dip, broken: p.stage === "broke" })

type Props = { pots: PotData[]; /* Pixels for a millimeter */ scale?: number; sign?: string; title?: React.ReactNode; hot?: boolean; to?: (pot: PotData) => string; words?: (pot: PotData) => React.ReactNode; lands?: string; end?: React.ReactNode; size?: "small" | "mid"; className?: string }
/* sign: the letter that's painted on the shelf. hot: the board is inside a kiln. lands: the pot that has just been put there.
   end: what stands at the other end of the board, such as when it all comes out */
export function Board({ pots, scale = 1, sign, title, hot, end, to = (p) => `pot/${p.id}`, words = shortly, lands, size = "small", className }: Props) {
  return (
    <section data-slot="board" data-name="A shelf" className={cn("max-md:[--pot:.8]", className)}>
      {title && <h2 data-known={hot ? undefined : true} className="mb-1 text-h4">{title}</h2>}
      <div className="grid grid-rows-[auto_14px_auto] items-end" style={{ gridTemplateColumns: `${sign ? "auto " : ""}repeat(${pots.length}, minmax(0, auto)) 1fr` }}>
        <span data-known={hot ? undefined : true} data-load={hot ? "solid" : undefined} className="plank col-span-full row-start-2" data-hot={hot || undefined} />
        {sign && <span data-known aria-hidden="true" className="row-start-1 relative bottom-[.06em] pr-7 pl-1 font-head text-huge leading-[.74]! font-heading text-paint max-md:pr-4">{sign}</span>}
        {pots.map((p, i) => (
          <a key={p.id} href={`#/${to(p)}`} data-go={to(p)} aria-label={nameOf(p.tag)} style={{ gridColumn: i + (sign ? 2 : 1) }} className="group row-span-3 row-start-1 grid grid-rows-subgrid items-end rounded-md pr-6 last-of-type:pr-0 max-md:pr-4">
            <span data-load="hide" className={cn("row-start-1 pt-4", lands === p.id && "lands")}><Pot {...drawn(p)} scale={scale} className="-mb-1" /></span>
            <span className="row-start-3 grid gap-0.5 self-start pt-3"><TagName tag={p.tag} size={size} className="group-hover:underline" /><span className="text-sm text-balance text-muted-foreground">{words(p)}</span></span>
          </a>
        ))}
        {end && <span className="col-start-[-2] row-start-1 justify-self-end pb-3 text-right">{end}</span>}
      </div>
    </section>
  )
}

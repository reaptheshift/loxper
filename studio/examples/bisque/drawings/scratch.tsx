/* The bottom of a pot, with its tag scratched into it: that's how everybody in a pottery finds out whose it is. Seen from below: the pot
   around it, the foot it stands on, and the hollow inside the foot */
import * as React from "react"
import { cn } from "@/lib/utils"
import { nameOf, type Tag } from "@/data/pots"
import { animalLines } from "./animals"
import { glazeColor, type PotProps } from "./pot"

/* Letters as a needle makes them: only straight pulls and short bends, each in a field of 10 by 14 */
const LETTERS: Record<string, string> = {
  A: "M0 14 5 0 10 14M2.200 9H8", B: "M1 0V14M1 0C9 0 9 6.500 1 6.500 10.500 6.500 10.500 14 1 14", C: "M9.500 2C5-1.500 0 2 .500 7.500 1 14 6.500 15 9.500 12", D: "M1 0V14C12 14 12 0 1 0", E: "M9 0H1V14H9.500M1 7H7.500", F: "M9 0H1V14M1 6.500H7.500",
  G: "M9.500 2.500C5-1.500 0 2 .500 7.500 1 14.500 9 15 9.500 8H6", H: "M1 0V14M9 0V14M1 7H9", I: "M5 0V14", J: "M8 0V10C8 15 1 15 1 10.500", K: "M1 0V14M9 0 1 8M4 5.500 9.500 14", L: "M1 0V14H9", N: "M1 14V0L9 14V0", O: "M5 0C-1.500 0-1.500 14 5 14 11.500 14 11.500 0 5 0Z",
  P: "M1 14V0C10.500 0 10.500 8 1 8", R: "M1 14V0C10.500 0 10.500 7.500 1 7.500M4.500 7.500 9.500 14", S: "M9 2C6-1 1 0 1 3.500 1 7.500 9.500 6.500 9.500 10.500 9.500 14.500 2.500 15 .500 11.500", T: "M0 0H10M5 0V14", U: "M1 0V9C1 15.500 9 15.500 9 9V0", W: "M0 0 2.500 14 5 4 7.500 14 10 0", X: "M0 0 10 14M10 0 0 14",
  "0": "M5 0C-1 0-1 14 5 14 11 14 11 0 5 0Z", "1": "M2 3 5.500 0V14", "2": "M1 3C2-1 9-1 9 3.500 9 7 4 10 .500 14H9.500", "3": "M1 1.500C4-1 9 0 8.500 3.500 8 6.500 5 6.500 4 6.500 6.500 6.500 9.500 7.500 9 10.500 8.500 14.500 3 15 .500 12", "4": "M7 14V0L0 9.500H10", "5": "M8.500 0H2L1.500 6C5 4.500 9.500 6 9 10 8.500 14.500 3 15 .500 12.500",
  "6": "M8 0C3 2 0 7 1 10.500 2 15 9 15 9 10 9 6 3 5.500 1 9.500", "7": "M.500 0H9.500L4 14", "8": "M5 6.500C0 5.500 .500 0 5 0 9.500 0 10 5.500 5 6.500-.500 7.500 0 14 5 14 10 14 10.500 7.500 5 6.500", "9": "M9 4C8.500-1.500 .500-1 1 4 1.500 8.500 8 8 9 4 9.500 8 8 12 5 14",
}
/* thick: how wide a line is where it stands, so every line of one tag is as wide as the others */
export const Scratches = ({ lines, thick = 1.8, className }: { lines: string[]; thick?: number; className?: string }) => (
  <g className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
    {/* The needle pushes up a light edge next to every line */}
    {lines.map((d, i) => <path key={i} d={d} pathLength={1} data-part="scratch" transform="translate(.7 .8)" style={{ stroke: "var(--clay-shine)", "--n": i } as React.CSSProperties} strokeWidth={thick * 0.8} opacity=".5" />)}
    {lines.map((d, i) => <path key={i} d={d} pathLength={1} data-part="scratch" style={{ stroke: "var(--clay-speck)", "--n": i } as React.CSSProperties} strokeWidth={thick} />)}
  </g>
)
/* live: it's being scratched in at this moment */
export function Underside({ tag, look, clay = "gray", glaze, live, className }: { tag: Tag; live?: boolean; className?: string } & Pick<PotProps, "look" | "clay" | "glaze">) {
  const glazed = !!glaze && (look === "dusty" || look === "shiny"), ink = `var(--clay-${look === "shiny" ? "stone" : look === "dusty" ? "bisque" : look === "ghost" ? "dry" : look})`, bare = clay === "porcelain" && look !== "wet" ? `color-mix(in oklab, ${ink} 45%, var(--glaze-milk))` : ink
  const words = nameOf(tag), wide = [...words].reduce((n, c) => n + (c === " " ? 8 : 14), -4), scale = Math.min(1.5, 116 / wide)
  let x = 0
  return (
    <svg data-slot="underside" data-name="The bottom of the pot" viewBox="-104 -104 208 208" role="img" aria-label={`${words} is scratched into the bottom`} className={cn("block", live && "scratching", className)}>
      <circle r="102" style={{ fill: glazed ? glazeColor(glaze, look === "dusty") : bare }} />
      <circle r="102" style={{ fill: "var(--clay-shade)" }} opacity=".16" />
      <circle r="88" style={{ fill: bare }} />
      <circle r="77" style={{ fill: "var(--clay-shade)" }} opacity=".17" />
      <circle cx="1.500" cy="2" r="75" style={{ fill: bare }} />
      <g transform="rotate(-5)">
        <g transform="translate(-37 -56) scale(.74)"><Scratches lines={animalLines(tag[0])} thick={2.4} /></g>
        <g transform={`translate(${(-wide * scale) / 2} 22) scale(${scale})`}>
          {[...words].map((c, i) => { const at = x; x += c === " " ? 8 : 14; return c === " " ? null : <g key={i} transform={`translate(${at} ${((i * 7) % 3) - 1}) rotate(${((i * 5) % 7) - 3} 5 7)`}><Scratches lines={LETTERS[c].split(/(?=M)/)} thick={1.8 / scale} className="[&_[data-part=scratch]]:[--late:1]" /></g> })}
        </g>
      </g>
    </svg>
  )
}

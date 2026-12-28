/* A pot, as it looks at this moment: dark while it's wet, pale when it's dry, pink after the first fire, dusty under a glaze that isn't
   melted, and shiny when it's out. Everything is in millimeters and stands on y = 0, so a mug next to a vase has the right size, also
   inside a kiln */
import * as React from "react"
import { cn } from "@/lib/utils"
import type { Clay, GlazeId, Shape } from "@/data/pots"
import { stroke, type Dab } from "./brush"

/* wet, dry, bisque: bare clay. dusty: glazed, not fired yet. shiny: out of the glaze firing. ghost: it isn't there yet */
export type Look = "wet" | "dry" | "bisque" | "dusty" | "shiny" | "ghost"
type Form = { profile: [radius: number, height: number][]; handle?: Dab[]; spout?: Dab[]; lid?: true; saucer?: true }

/* Half of each pot, from the rim down to the foot */
export const FORMS: Record<Shape, Form> = {
  mug: { profile: [[41, 96], [40, 78], [41, 52], [41, 24], [36, 8], [31, 0]], handle: [[38, 80, 9], [54, 83, 10], [68, 70, 10], [67, 47, 9], [54, 30, 9], [38, 27, 11]] },
  bowl: { profile: [[80, 72], [77, 56], [66, 34], [46, 15], [32, 9], [31, 0]] },
  vase: { profile: [[23, 138], [17, 126], [19, 112], [38, 92], [52, 66], [48, 34], [34, 10], [29, 0]] },
  plate: { profile: [[112, 25], [100, 17], [70, 8], [58, 5], [56, 0]] },
  jug: { profile: [[33, 136], [30, 120], [35, 100], [50, 72], [51, 42], [40, 12], [35, 0]], handle: [[29, 122, 9], [50, 128, 11], [66, 108, 11], [64, 78, 10], [49, 57, 11]], spout: [[-26, 128, 14], [-36, 134, 9], [-44, 137, 5]] },
  teapot: { profile: [[27, 92], [50, 82], [64, 58], [60, 30], [44, 8], [40, 0]], handle: [[46, 80, 9], [70, 92, 10], [90, 74, 10], [84, 46, 9], [62, 32, 10]], spout: [[-54, 38, 24], [-74, 52, 15], [-86, 78, 11], [-93, 84, 9]], lid: true },
  planter: { profile: [[62, 112], [61, 98], [56, 60], [50, 22], [48, 14]], saucer: true },
}
export const heightOf = (shape: Shape) => FORMS[shape].profile[0][1]
/* How far it reaches to the left and to the right of its middle */
export const reachOf = (shape: Shape): [number, number] => { const f = FORMS[shape], r = Math.max(...f.profile.map(([x]) => x), f.saucer ? 70 : 0), far = (d?: Dab[]) => Math.max(0, ...(d ?? []).map(([x, , w]) => Math.abs(x) + w / 2)); return [Math.max(r, far(f.spout)), Math.max(r, far(f.handle))] }

const f1 = (v: number) => v.toFixed(1), up = ([x, y, w]: Dab): Dab => [x, -y, w]
/* The profile as a smooth line down one side */
function side(profile: [number, number][]) {
  const at = (i: number) => profile[Math.min(profile.length - 1, Math.max(0, i))], out: [number, number][] = []
  for (let i = 0; i < profile.length - 1; i++) for (let s = 0; s < 8; s++) { const t = s / 8, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)) as [number, number]) }
  return [...out, profile.at(-1)!]
}
const radiusAt = (line: [number, number][], y: number) => { for (let i = 1; i < line.length; i++) if (line[i][1] <= y) { const [r0, y0] = line[i - 1], [r1, y1] = line[i]; return r1 + ((r0 - r1) * (y - y1)) / (y0 - y1 || 1) } return line.at(-1)![0] }

const BARE: Record<string, string> = { wet: "var(--clay-wet)", dry: "var(--clay-dry)", bisque: "var(--clay-bisque)", dusty: "var(--clay-bisque)", shiny: "var(--clay-stone)" }
export const glazeColor = (glaze: GlazeId, dusty = false) => (dusty ? `color-mix(in oklab, var(--glaze-${glaze}) 38%, var(--glaze-powder))` : `var(--glaze-${glaze})`)

/* A crack starts open at the rim, turns wherever the wall is thin, sends one arm aside and ends as thin as a hair */
const CRACK = [[0, 0, 3.6], [2.5, 0.06, 2.8], [-1, 0.11, 2.6], [3.5, 0.18, 2.3], [2, 0.25, 2.2], [8, 0.32, 2.1], [4.5, 0.4, 1.7], [9.5, 0.47, 1.4], [8, 0.55, 1.1], [13, 0.63, 0.7], [12, 0.7, 0.1]], ARM = [[8, 0.32, 1.7], [14, 0.36, 1.3], [17, 0.35, 1], [22, 0.42, 0.7], [27, 0.43, 0.1]]
const crack = (x0: number, y0: number, tall: number) => [CRACK, ARM].map((line) => { const at = (side: number) => line.map(([x, y, w]) => `${f1(x0 + x + (side * w) / 2)} ${f1(y0 + y * tall - (side * w) / 6)}`); return `M${at(-1).join("L")}L${at(1).reverse().join("L")}Z` }).join("")

/* Which ones a page can swallow */
const PALE: GlazeId[] = ["milk"], PALE_POWDER: GlazeId[] = ["milk", "yolk", "pond"], DARK: GlazeId[] = ["night", "soot", "penny", "plum"]
export type PotProps = { shape: Shape; look: Look; clay?: Clay; glaze?: GlazeId; dip?: "whole" | "half"; broken?: boolean }
/* The inside of a pot, for a drawing that has its own svg */
export function PotInk({ shape, look, clay = "gray", glaze, dip = "whole", broken }: PotProps) {
  const id = React.useId().replace(/:/g, ""), form = FORMS[shape], line = side(form.profile), [rim, tall] = form.profile[0], foot = form.profile.at(-1)!, low = foot[1]
  const flat = Math.max(3, rim * 0.15), bend = Math.min(3.6, Math.max(2, foot[0] * 0.1)), right = line.map(([r, y]) => `${f1(r)} ${f1(-y)}`), left = [...line].reverse().map(([r, y]) => `${f1(-r)} ${f1(-y)}`)
  const body = `M${right.join("L")}A${foot[0]} ${f1(bend)} 0 0 1 ${left[0]}L${left.join("L")}A${rim} ${f1(flat)} 0 0 1 ${rim} ${-tall}Z`
  const handle = form.handle && stroke(form.handle.map(up), 0, 14), spout = form.spout && stroke(form.spout.map(up), 0, 14)
  if (look === "ghost") return <g fill="none" stroke="currentColor" strokeWidth="2.6" strokeDasharray="7 6" strokeLinecap="round">{handle && <path d={handle} />}{spout && <path d={spout} />}<path d={body} style={{ fill: "var(--ghost-under, var(--background))" }} /><path d={`M${-rim} ${-tall}A${rim} ${f1(flat)} 0 0 0 ${rim} ${-tall}`} /></g>

  const glazed = !!glaze && (look === "dusty" || look === "shiny"), shiny = look === "shiny", bare = clay === "porcelain" && look !== "wet" ? `color-mix(in oklab, ${BARE[look]} 45%, var(--glaze-milk))` : BARE[look], paint = glazed ? glazeColor(glaze, !shiny) : bare
  /* A glaze never reaches the foot: melted glaze would glue the pot to the shelf. Its edge is uneven, and a melted one runs a little */
  const edge = dip === "half" ? tall * 0.52 : low + Math.max(4, tall * 0.09), wide = radiusAt(line, edge) + 4, wave = Array.from({ length: 9 }, (_, i) => { const x = wide - (i * wide) / 4, run = shiny && (i === 6 || i === 2) ? tall * (i === 6 ? 0.055 : 0.03) : 0; return `${f1(x)} ${f1(-edge + bend * Math.sqrt(Math.max(0, 1 - (x / wide) ** 2)) + (i % 2 ? 1.6 : -1.2) + run)}` })
  const coat = `M${wide + 90} ${-tall - 60}V${f1(-edge)}L${wave[0]}${wave.slice(1).map((p, i) => { const [x, y] = p.split(" ").map(Number), [px, py] = wave[i].split(" ").map(Number); return `C${f1(px - (px - x) / 2)} ${f1(py)} ${f1(px - (px - x) / 2)} ${f1(y)} ${f1(x)} ${f1(y)}` }).join("")}L${-wide - 110} ${f1(-edge)}V${-tall - 60}Z`
  const all = <>{handle && <path d={handle} />}{spout && <path d={spout} />}<path d={body} /></>
  const pale = glazed ? (shiny ? PALE : PALE_POWDER).includes(glaze) : look === "bisque" || (clay === "porcelain" && look !== "wet"), dark = glazed && shiny && DARK.includes(glaze)
  return (
    <g>
      {(pale || dark) && <g fill="none" strokeLinejoin="round" style={{ stroke: `color-mix(in oklab, ${paint} 50%, var(${pale ? "--clay-shade" : "--clay-shine"}))`, strokeWidth: `var(${pale ? "--edge-pale" : "--edge-dark"})` }}>{[handle, spout, body, form.lid && `M${-rim - 2} ${-tall}C${-rim} ${-tall - 13} ${rim} ${-tall - 13} ${rim + 2} ${-tall}Z`, !form.lid && `M${-rim} ${-tall}A${rim} ${f1(flat)} 0 0 1 ${rim} ${-tall}`].map((d, i) => d && <path key={i} d={d} vectorEffect="non-scaling-stroke" />)}</g>}
      <defs>
        <clipPath id={`b${id}`}><path d={body} /></clipPath>
        {glazed && <clipPath id={`c${id}`}><path d={coat} /></clipPath>}
      </defs>
      {form.saucer && <path d={`M-70-16H70L58 0H-58Z`} style={{ fill: bare }} />}
      <g style={{ fill: bare }}>{all}</g>
      {clay === "speckled" && !glazed && look !== "wet" && <g clipPath={`url(#b${id})`} style={{ fill: "var(--clay-speck)" }} opacity=".55">{Array.from({ length: 26 }, (_, i) => <circle key={i} cx={f1(((i * 47) % (2 * 80)) - 80)} cy={f1(-((i * 31) % tall))} r={i % 3 ? 0.9 : 1.5} />)}</g>}
      {glazed && <g clipPath={`url(#c${id})`} style={{ fill: paint }}>{all}</g>}
      {glazed && clay === "speckled" && shiny && <g clipPath={`url(#b${id})`} style={{ fill: "var(--clay-speck)" }} opacity=".4">{Array.from({ length: 22 }, (_, i) => <circle key={i} cx={f1(((i * 47) % 160) - 80)} cy={f1(-((i * 37) % tall))} r={i % 3 ? 0.8 : 1.4} />)}</g>}
      {/* The side away from the window, and the rings the fingers left while the wheel turned */}
      <g clipPath={`url(#b${id})`}>
        <path d={`M${right.map((p) => { const [x, y] = p.split(" ").map(Number); return `${f1(x * 0.36 + 4)} ${y}` }).join("L")}V14H140V${-tall - 20}H${f1(rim * 0.36)}Z`} style={{ fill: "var(--clay-shade)" }} opacity={shiny ? 0.2 : 0.13} />
        {shape !== "plate" && [0.3, 0.44, 0.61, 0.76].map((h) => { const y = low + (tall - low) * h, r = radiusAt(line, y); return <path key={h} d={`M${f1(-r)} ${f1(-y)}A${f1(r)} ${f1(r * 0.13)} 0 0 0 ${f1(r)} ${f1(-y)}`} fill="none" style={{ stroke: "var(--clay-shade)" }} strokeWidth="1.500" opacity={glazed ? 0.1 : 0.2} /> })}
      </g>
      {/* You look a little into it from above */}
      <ellipse cx="0" cy={-tall} rx={rim} ry={f1(flat)} style={{ fill: paint }} />
      {form.lid ? <><path d={`M${-rim - 2} ${-tall}C${-rim} ${-tall - 13} ${rim} ${-tall - 13} ${rim + 2} ${-tall}Z`} style={{ fill: paint }} /><circle cx="0" cy={-tall - 15} r="7.500" style={{ fill: paint }} /></> : <><ellipse cx="0" cy={-tall + 0.8} rx={rim - 3.4} ry={f1(Math.max(1.6, flat - 2))} style={{ fill: paint }} /><ellipse cx="0" cy={-tall + 0.8} rx={rim - 3.4} ry={f1(Math.max(1.6, flat - 2))} style={{ fill: "var(--clay-shade)" }} opacity={shape === "plate" ? 0.14 : shape === "bowl" ? 0.3 : 0.42} /></>}
      {shiny && glazed && <>
        {/* Where the glaze is thin, over the rim, the clay comes through */}
        {!form.lid && <path d={`M${1.2 - rim} ${-tall}A${rim - 1.2} ${f1(flat)} 0 0 0 ${rim - 1.2} ${-tall}`} fill="none" style={{ stroke: "var(--clay-stone)" }} strokeWidth="2.200" opacity=".75" />}
        {/* Copper green and black are dry to touch, so no window shines in them */}
        {shape !== "plate" && glaze !== "frog" && glaze !== "soot" && <path d={stroke([0.9, 0.78, 0.62, 0.5].map((h, i) => { const y = low + (tall - low) * h; return [-radiusAt(line, y) * 0.68, -y, [2, 7, 6, 1][i]] as Dab }), 0)} style={{ fill: "var(--clay-shine)" }} opacity=".62" />}
      </>}
      {broken && <path d={crack(-rim * 0.25, -tall + flat * 0.9, tall)} style={{ fill: "var(--clay-shade)" }} />}
    </g>
  )
}

/* One pot by itself. scale: how many pixels a millimeter gets, for pots that stand next to each other. --pot makes all of them smaller */
export function Pot({ scale, className, name, ...pot }: PotProps & { scale?: number; className?: string; name?: string }) {
  const [left, right] = reachOf(pot.shape), tall = heightOf(pot.shape), over = (FORMS[pot.shape].lid ? 25 : pot.shape === "plate" ? 18 : 14), w = left + right + 4, h = tall + over + 7
  return <svg data-slot="pot" viewBox={`${-left - 2} ${-tall - over} ${w} ${h}`} style={scale ? { width: `calc(${f1(w * scale)}px * var(--pot, 1))` } : undefined} className={cn("block h-auto max-w-full shrink-0 overflow-visible text-muted-foreground", className)} {...(name ? { role: "img", "aria-label": name } : { "aria-hidden": true })}><PotInk {...pot} /></svg>
}

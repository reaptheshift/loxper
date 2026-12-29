/* A kiln, cut open in front so you see what stands on its shelves. Millimeters again, so the pots in it have their real size. What glows
   is the air inside, in the color it really has at that temperature: nothing glows below 500 °C, and it still burns */
import * as React from "react"
import { cn } from "@/lib/utils"
import { KILNS } from "@/data/kilns"
import { lookOf, nameOf, type KilnId, type Pot } from "@/data/pots"
import { PotInk, reachOf } from "./pot"

const PITCH = 166, SLAB = 13, WALL = 74, JACKET = 14
export const heatOf = (temp: number) => (temp <= 60 ? "var(--heat-cold)" : temp < 500 ? "var(--heat-black)" : temp < 700 ? "var(--heat-red)" : temp < 900 ? "var(--heat-cherry)" : temp < 1100 ? "var(--heat-orange)" : "var(--heat-yellow)")
/* How strongly the heat lies over the pots */
const glowOn = (temp: number) => (temp < 500 ? 0 : temp < 700 ? 0.42 : temp < 900 ? 0.48 : 0.52)

/* A pot without an owner is somebody else's, seen by a member: paler, in bare clay, and it can't be pressed */
type Props = { kiln: KilnId; rows?: Pot[][]; temp?: number; open?: boolean; /* The top is behind it, so the glaze has melted */ melted?: boolean; onPot?: (pot: Pot) => void; ghost?: (pot: Pot) => boolean; label?: boolean; name?: string; className?: string }
export function Kiln({ kiln, rows = [], temp = 20, open, melted, onPot, ghost, label = true, name, className }: Props) {
  const { shelves, room } = KILNS[kiln], wide = room * 118 + 24, tall = shelves * PITCH + 22, out = wide / 2 + WALL + JACKET, floor = 0, top = -tall, heat = heatOf(temp), glow = glowOn(temp)
  return (
    <svg data-slot="kiln" data-ui-check="to-scale" data-name={KILNS[kiln].name} data-load="quiet" viewBox={`${-out - 26} ${top - (open ? 330 : 128)} ${2 * out + 190} ${tall + (open ? 330 : 128) + 150}`} className={cn("edges-in-the-dark block w-full", className)} {...(onPot ? { role: "group", "aria-label": name ?? KILNS[kiln].name } : name ? { role: "img", "aria-label": name } : { "aria-hidden": true })}>
      {/* Legs, then the steel jacket with its bands, then soft brick */}
      <g style={{ fill: "var(--steel-dark)" }}>{[-out + 40, out - 66].map((x) => <path key={x} d={`M${x} ${WALL}h26v64h-26z`} />)}<rect x={-out + 14} y={WALL + 58} width={2 * out - 28} height="13" rx="4" /></g>
      <rect x={-out} y={top - 6} width={2 * out} height={tall + WALL + 12} rx="10" style={{ fill: "var(--steel)" }} />
      <rect x={-out + JACKET} y={top - 6} width={2 * (out - JACKET)} height={tall + WALL} style={{ fill: "var(--brick)" }} />
      {Array.from({ length: shelves + 1 }, (_, i) => <path key={i} d={`M${-out + JACKET} ${floor - i * PITCH + 24}H${-wide / 2}M${wide / 2} ${floor - i * PITCH + 24}H${out - JACKET}`} fill="none" style={{ stroke: "var(--steel)" }} strokeWidth="3" opacity=".6" />)}
      <rect x={-wide / 2} y={top - 6} width={wide} height={tall + 6} style={{ fill: heat }} />
      {/* The wires that heat it lie in grooves in the brick, two to a shelf */}
      {Array.from({ length: shelves * 2 }, (_, i) => [-1, 1].map((s) => <rect key={`${i}${s}`} x={s < 0 ? -wide / 2 - 17 : wide / 2} y={-46 - i * (PITCH / 2)} width="17" height="15" rx="3" style={{ fill: temp >= 500 ? heat : "var(--steel-dark)" }} />))}
      {Array.from({ length: shelves }, (_, i) => {
        const y = floor - (shelves - 1 - i) * PITCH - 10, row = rows[i] ?? [], reach = row.map((p) => reachOf(p.shape)), used = reach.reduce((n, [l, r]) => n + l + r, 0), gap = Math.min(34, (wide - 30 - used) / Math.max(1, row.length)), from = -(used + gap * (row.length - 1)) / 2
        let x = from
        return (
          <g key={i}>
            {/* Three posts carry every shelf but the lowest, which stands on short ones */}
            {i < shelves - 1 && [-wide / 2 + 22, wide / 2 - 36].map((px) => <rect key={px} x={px} y={y + SLAB} width="14" height={PITCH - SLAB} style={{ fill: "var(--brick)" }} opacity={temp >= 500 ? 0.55 : 0.8} />)}
            {row.map((p, k) => {
              const [l, r] = reach[k], at = x + l, press = onPot && p.who && { role: "button", tabIndex: 0, "aria-label": `${nameOf(p.tag)}`, onClick: () => onPot(p), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPot(p) } }, className: "kiln-pot" }
              x += l + r + gap
              return (
                <g key={p.id} data-pot={p.id} transform={`translate(${at.toFixed(1)} ${y})`} {...press}>
                  {press && <rect x={-l - 8} y={-PITCH + 10} width={l + r + 16} height={PITCH - 10} fill="transparent" />}
                  <g opacity={p.who || ghost?.(p) ? undefined : 0.55} style={{ color: "var(--clay-dry)", "--ghost-under": heat } as React.CSSProperties}><PotInk shape={p.shape} look={ghost?.(p) ? "ghost" : !p.who ? "dry" : melted && p.glaze ? "shiny" : lookOf(p.stage)} clay={p.clay} glaze={p.glaze} dip={p.dip} /></g>
                </g>
              )
            })}
            <rect x={-wide / 2 + 12} y={y} width={wide - 24} height={SLAB} rx="2" style={{ fill: "var(--brick)" }} />
          </g>
        )
      })}
      {glow > 0 && <rect x={-wide / 2} y={top - 6} width={wide} height={tall + 6} style={{ fill: heat, pointerEvents: "none" }} opacity={glow} />}
      {/* The hinge is at the back: open, the lid stands up behind the kiln and shows its brick side */}
      {open ? (
        <g><rect x={-out + 10} y={top - 304} width={2 * out - 20} height="290" rx="22" style={{ fill: "var(--steel)" }} /><rect x={-out + 30} y={top - 284} width={2 * out - 60} height="270" rx="10" style={{ fill: "var(--brick)" }} /><path d={`M${-out + 30} ${top - 194}H${out - 30}M${-out + 30} ${top - 104}H${out - 30}`} style={{ stroke: "var(--steel)" }} strokeWidth="3" opacity=".6" /><path d={`M${-out} ${top - 14}h${2 * out}v14h${-2 * out}z`} style={{ fill: "var(--steel-dark)" }} /></g>
      ) : (
        <g><rect x={-out} y={top - 74} width={2 * out} height="68" rx="10" style={{ fill: "var(--steel)" }} /><rect x={-out + JACKET} y={top - 60} width={2 * (out - JACKET)} height="54" style={{ fill: "var(--brick)" }} /><path d={`M-42 ${top - 74}v-26h84v26`} fill="none" style={{ stroke: "var(--steel-dark)" }} strokeWidth="13" strokeLinejoin="round" /></g>
      )}
      {/* The controller: the one number everybody looks at */}
      {label && <g transform={`translate(${out - 6} ${-tall * 0.55 - 60})`}><rect width="156" height="124" rx="12" style={{ fill: "var(--steel-dark)" }} /><rect x="14" y="16" width="128" height="58" rx="6" style={{ fill: "var(--heat-cold)" }} /><text x="78" y="58" textAnchor="middle" className="font-head" style={{ fill: temp > 60 ? "var(--heat-yellow)" : "var(--clay-shine)" }} fontSize="34">{temp}°</text><circle cx="42" cy="99" r="10" style={{ fill: temp > 60 ? "var(--heat-orange)" : "var(--steel)" }} /><rect x="66" y="91" width="58" height="16" rx="8" style={{ fill: "var(--steel)" }} /></g>}
    </svg>
  )
}

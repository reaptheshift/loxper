/* A potter's wheel, from the front and from above. In millimeters like the pots, so what stands on it has its real size: legs, the case
   with the motor and its painted number, the pan that catches the mud, the head that turns, and the pedal on its cable */
import * as React from "react"
import { PotInk, type PotProps } from "@/drawings/pot"
import { cn } from "@/lib/utils"

const steel = "var(--steel)", dark = "var(--steel-dark)", shade = "var(--clay-shade)"
export function WheelInFront({ number, pot, className }: { number?: number; pot?: PotProps; className?: string }) {
  return (
    <svg data-slot="wheel" data-name="The wheel" viewBox="-336 -700 844 702" aria-hidden="true" className={cn("block h-auto w-full text-muted-foreground", className)}>
      {/* The cable leaves the case low on its side and lies on the floor before it reaches the pedal */}
      <path d="M262 -214C330 -214 304 -10 352 -9L384 -14" fill="none" style={{ stroke: dark }} strokeWidth="9" strokeLinecap="round" />
      <path d="M372 0V-26L496 -66C500 -67 502 -65 502 -61V0Z" style={{ fill: dark }} /><path d="M366 -28 494 -70 499 -58 370 -16Z" style={{ fill: steel }} />
      {[-1, 1].map((s) => <g key={s} transform={`scale(${s} 1)`}><path d="M196 -200H238L252 -12H214Z" style={{ fill: dark }} /><path d="M208 -14H258V0H208Z" style={{ fill: shade }} opacity=".7" /></g>)}
      <path d="M-222 -112H222V-96H-222Z" style={{ fill: dark }} />
      <rect x="-270" y="-434" width="540" height="246" rx="16" style={{ fill: steel }} />
      <path d="M96 -434H254A16 16 0 0 1 270 -418V-204A16 16 0 0 1 254 -188H96Z" style={{ fill: shade }} opacity=".12" />
      {number !== undefined && <text x="-8" y="-234" textAnchor="middle" className="fill-current font-head font-heading text-paint-on-light" fontSize="206">{number}</text>}
      {/* The pan is two halves that slide around the head. You look a little into it */}
      <path d="M-318 -524 -288 -424H288L318 -524Z" style={{ fill: "var(--brick)" }} /><path d="M108 -485 96 -424H288L318 -524Z" style={{ fill: shade }} opacity=".12" />
      <ellipse cx="0" cy="-524" rx="318" ry="40" style={{ fill: "var(--brick)" }} /><ellipse cx="0" cy="-523" rx="304" ry="33" style={{ fill: shade }} opacity=".34" />
      <path d="M-30 -536H30V-506H-30Z" style={{ fill: dark }} />
      <path d="M-178 -550V-538A178 22 0 0 0 178 -538V-550Z" style={{ fill: dark }} /><ellipse cx="0" cy="-550" rx="178" ry="22" style={{ fill: steel }} />
      <ellipse cx="0" cy="-550" rx="120" ry="14.500" fill="none" style={{ stroke: dark }} strokeWidth="2" opacity=".5" />
      {pot && <g transform="translate(0 -548)"><PotInk {...pot} /></g>}
    </svg>
  )
}
/* The ten wheels of the room, seen from above: an empty one shows its head, on a taken one stands wet clay, and yours is painted */
export function Room({ wheels, className }: { wheels: ("free" | "taken" | "mine")[]; className?: string }) {
  return (
    <svg data-slot="room" data-name="The ten wheels" viewBox="0 0 296 26" aria-hidden="true" className={cn("block h-auto w-full", className)}>
      {wheels.map((is, i) => (
        <g key={i} transform={`translate(${13 + i * 30} 13)`}>
          {is === "taken" ? <><circle r="8.500" style={{ fill: "var(--clay-wet)" }} opacity=".62" /><circle r="5.500" style={{ fill: shade }} opacity=".28" /></>
            : is === "mine" ? <><circle r="13" style={{ fill: "var(--paint)" }} /><circle r="4" style={{ fill: "var(--card)" }} /></>
            : <><circle r="13" style={{ fill: "var(--paint)" }} /><circle r="10" style={{ fill: "var(--card)" }} /><circle r="2.500" style={{ fill: "var(--paint)" }} /></>}
        </g>
      ))}
    </svg>
  )
}

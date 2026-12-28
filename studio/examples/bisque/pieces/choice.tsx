/* One choice out of a few, shown as what it is and not only as a word. The whole tile can be pressed */
import * as React from "react"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { cn } from "@/lib/utils"

export function Choice({ label, value, onChange, children, className }: { label: string; value: string; onChange: (value: string) => void; children: React.ReactNode; className?: string }) {
  return <RadioGroup aria-label={label} value={value} onValueChange={onChange} className={cn("grid justify-items-stretch gap-3", className)}>{children}</RadioGroup>
}
export function Tile({ value, picture, children, note, beside, className }: { value: string; /* On a phone the picture stands next to the words, so three choices stay low */ beside?: boolean; picture?: React.ReactNode; children: React.ReactNode; note?: React.ReactNode; className?: string }) {
  return (
    <label data-slot="tile" data-load="solid" className={cn("relative grid cursor-pointer content-end rounded-row bg-card p-4 press hover:bg-secondary has-[[data-state=checked]]:bg-picked has-focus-visible:outline-(length:--ring-width) has-focus-visible:outline-offset-(--ring-away) has-focus-visible:outline-ring", beside && "max-md:grid-cols-[76px_minmax(0,1fr)] max-md:content-center max-md:gap-x-4", className)}>
      <RadioGroupItem value={value} className="absolute top-3 right-3 opacity-0 data-[state=checked]:opacity-100" />
      {picture && <span className={cn("mb-3 flex items-end", beside ? "h-14 max-md:row-span-2 max-md:mb-0 max-md:h-13 max-md:items-center" : "h-20")}>{picture}</span>}
      <b className={cn("font-semibold", beside && !note && "max-md:row-span-2 max-md:self-center")}>{children}</b>
      {note && <span className="text-sm text-muted-foreground">{note}</span>}
    </label>
  )
}

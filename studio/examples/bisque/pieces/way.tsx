/* The way of a pot, from mud to a hand. Every step shows the pot itself as it looked then, and the steps to come only as an outline */
import type { Pot as PotData } from "@/data/pots"
import { pathOf } from "@/data/story"
import { Pot } from "@/drawings/pot"
import { cn } from "@/lib/utils"

export function Way({ pot, className }: { pot: PotData; className?: string }) {
  return (
    <ol data-slot="way" data-name="Its way" className={cn("grid gap-1", className)}>
      {pathOf(pot).map((s) => (
        <li key={s.stage} aria-current={s.state === "now" ? "step" : undefined} className={cn("grid min-h-19 grid-cols-[76px_minmax(0,1fr)] items-center gap-4 rounded-card px-4 py-2", s.state === "now" && "bg-card [--ghost-under:var(--card)]")}>
          <Pot shape={pot.shape} clay={pot.clay} look={s.look} glaze={pot.glaze} dip={pot.dip} broken={pot.stage === "broke" && s.state === "now"} className={cn("mx-auto h-15 max-w-19", s.state === "later" && "opacity-60")} />
          <span><b className={cn("block font-semibold", s.state === "later" && "font-medium text-muted-foreground")}>{s.title}</b>{s.when && <span className="text-sm text-muted-foreground">{s.when}</span>}</span>
        </li>
      ))}
    </ol>
  )
}

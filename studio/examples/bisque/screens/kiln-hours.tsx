/* A firing, hour by hour: each bar is one hour, as high as it was hot and in the color it had. What's still to come has no color
   yet, and an hour when it's cold is painted like the time it opens. So nobody has to read a curve: they count bars until it's blue */
import { coldAt, SAFE, tempAt, topAt, type Firing } from "@/data/kilns"
import { NOW } from "@/data/pots"
import { day, time } from "@/data/when"
import { cn } from "@/lib/utils"

const HOUR = 3600e3
const colorOf = (temp: number, later: boolean) => (temp <= SAFE ? "var(--hour-cold)" : later ? "var(--hour-later)" : temp < 500 ? "var(--hour-black)" : temp < 700 ? "var(--hour-red)" : temp < 900 ? "var(--heat-cherry)" : temp < 1100 ? "var(--heat-orange)" : "var(--heat-yellow)")
export function Hours({ firing: f, opens }: { firing: Firing; opens: Date }) {
  const start = +new Date(f.start), n = Math.round((+opens - start) / HOUR), top = tempAt(f, topAt(f)), now = Math.floor((+new Date(NOW) - start) / HOUR), at = (when: Date) => `${((+when - start) / HOUR / n) * 100}%`
  const heat = Array.from({ length: n }, (_, i) => tempAt(f, new Date(start + (i + 0.5) * HOUR)))
  return (
    <figure data-name="Hour by hour" className="grid gap-2">
      <figcaption data-load="hide" className="sr-only">It started {day(f.start)} at {time(f.start)}, reached {top} °C {day(topAt(f))} at {time(topAt(f))}, and is below {SAFE} °C {day(coldAt(f))} at {time(coldAt(f))}.</figcaption>
      <div aria-hidden="true" data-load="solid" className="flex h-44 items-end gap-1 max-md:h-36 max-md:gap-0.5">
        {heat.map((t, i) => <span key={i} style={{ height: `${Math.max(3, (t / top) * 100)}%`, background: colorOf(t, i > now) }} className={cn("flex-1 rounded-tool", i === now && "outline-2 outline-offset-2 outline-foreground")} />)}
      </div>
      <div aria-hidden="true" className="relative h-11 text-sm">
        <span className="absolute left-0">{time(f.start)}<br /><span className="text-muted-foreground">Started</span></span>
        <span style={{ left: at(new Date(NOW)) }} className="absolute -translate-x-1/2 text-center"><b className="font-semibold">Now</b><br />{tempAt(f)} °C</span>
        <span style={{ left: at(coldAt(f)) }} className="absolute -translate-x-1/2 text-center max-md:-translate-x-2/3">{time(coldAt(f))}<br /><span className="text-muted-foreground">{SAFE} °C</span></span>
        <span className="absolute right-0 text-right">{time(opens)}<br /><span className="text-muted-foreground">Open</span></span>
      </div>
    </figure>
  )
}

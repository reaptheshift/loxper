/* The heat over the days, one line for each kiln. What was measured is solid, and what's still to come is only an outline, like a pot
   that isn't there yet. Below every hill stands the moment when somebody may open that kiln */
import * as React from "react"
import { cn } from "@/lib/utils"
import { coldAt, KILNS, openAt, tempAt, type Firing } from "@/data/kilns"
import { NOW, type KilnId } from "@/data/pots"
import { day, time } from "@/data/when"

const HOUR = 3600e3, DAY = 24 * HOUR, HIGH = 1330
/* say: what comes out of it, under the moment it can be opened. later: it's only planned */
export type Hill = { firing: Firing; say?: string; later?: boolean }
export type Line = { kiln: KilnId; hills: Hill[] }
type Props = { lines: Line[]; from: string; days: number; /* The last time the sensor answered */ silent?: string; /* Read by a person, from the box on the kiln */ read?: { temp: number; at: string }; label: string; className?: string }

/* A pole in the ground under the hill, with its words next to it. Near the right edge, and next to now, they stand on the other side */
const Mark = ({ at, left = at > 84, children }: { at: number; left?: boolean; children: React.ReactNode }) => <span style={left ? { right: `${100 - at}%` } : { left: `${at}%` }} className={cn("absolute top-0 flex h-full items-end border-foreground pb-1.5 whitespace-nowrap", left ? "border-r-2 pr-2 text-right max-md:pr-1" : "border-l-2 pl-2 max-md:pl-1")}><span>{children}</span></span>
const short = new Intl.DateTimeFormat("en-GB", { weekday: "short" })
export function Heat({ lines, from, days, silent, read, label, className }: Props) {
  const start = +new Date(from), span = days * DAY, x = (when: Date | string | number) => ((+new Date(when) - start) / span) * 100, y = (temp: number) => 100 - (temp / HIGH) * 100, now = x(NOW)
  const path = (f: Firing, a: number, b: number, ground: boolean) => {
    const points: string[] = [], step = HOUR / 2
    for (let t = a; t < b + step; t += step) { const when = Math.min(t, b); points.push(`${x(when).toFixed(2)} ${y(tempAt(f, new Date(when))).toFixed(2)}`) }
    return ground ? `M${x(a).toFixed(2)} 100L${points.join("L")}L${x(b).toFixed(2)} 100Z` : `M${points.join("L")}`
  }
  return (
    <figure data-slot="heat" data-name="The heat" aria-label={label} className={cn("relative", className)}>
      <div data-known className="grid" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
        {Array.from({ length: days }, (_, i) => { const d = new Date(start + i * DAY), today = day(d) === "today"; return <span key={i} className={cn("px-2 pb-2 text-sm max-md:px-1", today ? "font-semibold" : "text-muted-foreground")}>{today ? "Today" : <>{short.format(d)}<span className="max-md:hidden"> {d.getDate()}</span></>}</span> })}
      </div>
      <div className="relative grid gap-3">
        {/* Every second day a little lighter, so the eye finds the midnight */}
        <div data-known aria-hidden="true" className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>{Array.from({ length: days }, (_, i) => <i key={i} className={i % 2 ? "" : "bg-card"} />)}</div>
        {lines.map(({ kiln, hills }) => (
          <div key={kiln} className="relative">
            {lines.length > 1 && <b data-known className="absolute top-2 left-2 z-1 text-sm font-semibold max-md:left-1">{KILNS[kiln].name}</b>}
            <div data-load="hide" className="relative mt-9 h-26">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full overflow-hidden">
                {hills.map(({ firing, later }) => {
                  const a = +new Date(firing.start), end = +coldAt(firing) + 5 * HOUR, seen = later ? a : Math.min(end, +new Date(silent ?? NOW))
                  return (
                    <g key={firing.start}>
                      {!later && <path d={path(firing, a, seen, true)} className="fill-heat" />}
                      {seen < end && <path d={path(firing, seen, end, false)} fill="none" vectorEffect="non-scaling-stroke" className="stroke-muted-foreground" strokeWidth="2.4" strokeDasharray="7 6" strokeLinecap="round" />}
                    </g>
                  )
                })}
              </svg>
              {read && <i style={{ left: `${x(read.at)}%`, top: `${y(read.temp)}%` }} className="absolute z-1 size-4 -translate-1/2 rounded-full bg-paint" />}
            </div>
            <div data-known className="relative h-1 bg-plank" />
            <div data-load="hide" className={cn("relative h-14 text-sm leading-tight", silent ? "max-lg:text-xs" : "max-md:text-xs")}>
              {silent ? <Mark at={x(silent)}><b className="font-semibold">Silent since {time(silent)}</b><br />Then only expected</Mark> : hills.map(({ firing, say }) => {
                const opens = openAt(firing), past = +opens <= +new Date(NOW), at = x(past ? coldAt(firing) : opens)
                return at < 0 ? null : <Mark key={firing.start} at={at} left={past || undefined}>{past ? <b className="font-semibold">Cold, {time(coldAt(firing))}</b> : <b className="font-semibold"><span className="max-lg:hidden">Open </span>{short.format(opens)} {time(opens)}</b>}{say && <><br />{say}</>}</Mark>
              })}
            </div>
          </div>
        ))}
        <span data-load="hide" aria-hidden="true" style={{ left: `${now}%` }} className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-paint" />
        <span data-load="hide" style={{ left: `${now}%` }} className="absolute top-1 ml-2 text-sm font-semibold text-paint">{time(NOW)}</span>
      </div>
    </figure>
  )
}

/* Everybody's clay on one board, under one wire. What the wire cuts off is paid extra */
import { CLAY_INCLUDED, type Member } from "@/data/people"
import { euros } from "@/data/words"
import { Block, Wire, wireAt } from "@/drawings/clay"
import { cn } from "@/lib/utils"
import { extraOf, overWire } from "./members-data"

/* Who took the most, from the highest block down */
export function ClayShelf({ people, onOpen }: { people: Member[]; onOpen: (id: string) => void }) {
  const top = [...people].sort((a, b) => b.clay - a.clay).slice(0, 8), max = Math.max(top[0].clay, CLAY_INCLUDED + 4), extra = people.reduce((n, m) => n + extraOf(m), 0), all = people.reduce((n, m) => n + m.clay, 0)
  return (
    <section data-name="The clay" className="mb-14 max-md:mb-11">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1"><h2 className="text-h4">Clay since 1 January</h2><p className="text-muted-foreground">{all.toLocaleString("en-GB")} kg have left the buckets</p></div>
      <div className="grid grid-cols-[minmax(0,1fr)_240px] max-lg:grid-cols-1">
        <div className="relative col-start-1 row-start-1 grid grid-cols-8 items-end gap-x-3 px-6 max-md:grid-cols-5 max-md:gap-x-1 max-md:px-4" data-load="solid">
          {top.map((m, i) => <Block key={m.id} kilos={m.clay} max={max} className={cn("w-full max-w-24", i > 4 && "max-md:hidden")} />)}
        </div>
        {/* What the wire means, above it and under it */}
        <div className="relative col-start-1 row-start-1 lg:col-end-3"><Wire max={max} /></div>
        <div className="relative col-start-2 row-start-1 pr-8 text-right max-lg:hidden">
          <p style={{ bottom: `${wireAt(max)}%` }} className="absolute right-8 pb-3"><b className="block font-head text-h3 font-heading">{euros(extra)}</b><span className="text-sm text-muted-foreground">for what's over {CLAY_INCLUDED} kg, on the next payments</span></p>
          <p style={{ top: `${100 - wireAt(max)}%` }} className="absolute right-8 pt-3 text-sm text-muted-foreground">{CLAY_INCLUDED} kg are in the price</p>
        </div>
        <span data-known className="plank col-span-full row-start-2" />
        <ul className="col-start-1 row-start-3 grid grid-cols-8 gap-x-3 px-6 pt-1.5 max-md:grid-cols-5 max-md:gap-x-1 max-md:px-4">
          {top.map((m, i) => (
            <li key={m.id} className={cn("min-w-0", i > 4 && "max-md:hidden")}>
              <a href={`#/member/${m.id}`} data-go={`member/${m.id}`} onClick={(e) => { e.preventDefault(); onOpen(m.id) }} className="-mx-0.5 grid rounded-md px-0.5 py-1.5 hover:bg-secondary">
                <b className="truncate font-semibold max-lg:text-sm">{m.name.split(" ")[0]}</b><span className="text-sm text-muted-foreground">{m.clay} kg</span>
                {overWire(m) > 0 && <span className="text-sm font-medium whitespace-nowrap">{`+${euros(extraOf(m))}`}</span>}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-4 text-muted-foreground lg:hidden"><b className="font-semibold text-foreground">{euros(extra)}</b> for what's over {CLAY_INCLUDED} kg, on the next payments.</p>
    </section>
  )
}

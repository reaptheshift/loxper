/* The charity table by the door. A pot that's due stands there as an outline, and becomes real when somebody carries it over */
import type { Pot as PotData } from "@/data/pots"
import { nameOf } from "@/data/pots"
import { Pot } from "@/drawings/pot"
import { cn } from "@/lib/utils"
import { drawn } from "@/pieces/board"

export function CharityTable({ here, due, fresh, onOpen }: { here: PotData[]; due: PotData[]; /* Just carried over */ fresh: string[]; onOpen: (id: string) => void }) {
  return (
    <section data-name="The charity table" className="max-md:[--pot:.72]">
      <h2 data-known className="mb-1 text-h4">The charity table</h2>
      <div className="flex min-h-40 items-end gap-6 px-8 pt-4 max-md:min-h-28 max-md:gap-4 max-md:px-4">
        {here.map((p) => <button key={p.id} type="button" data-load="hide" data-ui-check="slow-motion" aria-label={`${nameOf(p.tag)}, on the charity table`} onClick={() => onOpen(p.id)} className={cn("min-w-0 rounded-md", fresh.includes(p.id) && "lands")}><Pot {...drawn(p)} scale={0.9} className="-mb-1" /></button>)}
        {due.map((p) => <span key={p.id} data-load="hide" className="min-w-0 opacity-70"><Pot shape={p.shape} look="ghost" scale={0.9} className="-mb-1" /></span>)}
      </div>
      <span data-known className="plank block" />
      {/* Two legs and the bar between them */}
      <span data-known aria-hidden="true" className="relative mx-7 block h-21 max-md:mx-4 max-md:h-19"><i className="absolute inset-y-0 left-0 w-3 bg-plank-front" /><i className="absolute inset-y-0 right-0 w-3 bg-plank-front" /><i className="absolute inset-x-0 top-10 h-2 bg-plank-front" /></span>
    </section>
  )
}

/* The next firing, seen as a kiln that's being filled. Members see how full it is and their own pots, nobody else's: every other pot
   stands there in bare clay, with nobody's name on it. An outline is a place that's still free, counted in mugs like on Nora's tablet */
import { Button } from "@/components/ui/button"
import { asSeenBy, fill, goes, KILNS, packed, roomOf, type Plan } from "@/data/kilns"
import { nameOf, NOW, type Pot } from "@/data/pots"
import { big, day, time } from "@/data/when"
import { count } from "@/data/words"
import { Kiln } from "@/drawings/kiln"
import { to } from "@/lib/studio"
import { cn } from "@/lib/utils"
import { TagName } from "@/pieces/tag"

const places = (n: number): Pot[] => Array.from({ length: n }, (_, i) => ({ id: `free-${i}`, tag: ["fox", 0], who: "", shape: "mug", clay: "gray", stage: "drying", on: { drying: NOW } }))

export function NextFiring({ firing: f, pots, me, width }: { firing: Plan; pots: Pot[]; me: string; /* Both kilns are drawn in the same scale, so the small one is really smaller */ width: string }) {
  const { name } = KILNS[f.kiln], all = goes({ pots }, f), mine = all.filter((p) => p.who === me), { taken, free: room, all: places_ } = fill(all, f.kiln)
  /* Only fired pots can be glazed, so only those could still make it into a glaze firing */
  const could = f.kind === "glaze" ? pots.filter((p) => p.who === me && p.stage === "ready").filter((p) => roomOf([p]) <= room) : [], waits = could[0], free = room - (waits ? roomOf([waits]) : 0)
  const rows = packed([...asSeenBy(me, all), ...(waits ? [waits] : []), ...places(free)], f.kiln)
  const when = `${day(f.start)} at ${time(f.start)}`
  return (
    <section data-name={`${name}, next`} className="row-span-2 grid grid-rows-subgrid gap-y-6 max-md:row-span-1 max-md:grid-rows-none">
      <div data-load="solid" className={cn("self-end", width)}><Kiln kiln={f.kiln} rows={rows} label={false} ghost={(p) => p.id.startsWith("free") || p === waits} name={`${name}: ${taken} of ${places_} places are taken`} className="-ml-[2%] w-[116%] max-w-none" /></div>
      <div>
        <h3 className="text-h5">{name}, {when}</h3>
        <p className="mt-1 text-muted-foreground">{f.kind === "bisque" ? "First fire" : "Second fire, for glazed pots"}. {all.length ? `${count(all.length, "pot")}${room ? `, and room for ${count(room, "more mug")}` : ". It's full"}` : "Nothing in it yet"}.</p>
        {mine.map((p) => <a key={p.id} href={`#/pot/${p.id}`} data-go={`pot/${p.id}`} className="mt-3 flex min-h-tap w-fit items-center gap-3 rounded-md hover:underline"><TagName tag={p.tag} /><span>goes in</span></a>)}
        {waits && (
          <div data-name="It could go too" className="mt-2">
            <p className="max-w-[40ch]"><b className="font-semibold">{nameOf(waits.tag)} still fits.</b> Glaze it before {big(day(f.start))}, {time(f.start)}, and it goes in too.</p>
            <Button className="mt-5 max-md:w-full" {...to(`glaze/${waits.id}`)}>Glaze {nameOf(waits.tag)}</Button>
          </div>
        )}
      </div>
    </section>
  )
}

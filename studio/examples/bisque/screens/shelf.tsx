/* The member's first page answers the question Ines hears twenty times a day. What's out stands in front, the rest behind it in the order
   it comes closer */
import { PlusIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { KILN_IDS, KILNS, tempAt } from "@/data/kilns"
import { GLAZES, nameOf, type Pot as PotData } from "@/data/pots"
import { isHot, kindOf, outOn, shortly } from "@/data/story"
import { big, day, onDay, time } from "@/data/when"
import { Many } from "@/data/words"
import { Pot } from "@/drawings/pot"
import { ArrowIcon } from "@/drawings/icons"
import { to } from "@/lib/studio"
import { Board, drawn } from "@/pieces/board"
import { MemberPage, PageHead } from "@/pieces/frame"
import { TagName } from "@/pieces/tag"
import { First } from "@/screens/first"
import { mine, useApp } from "@/state"

/* What a board says at its other end */
const End = ({ over, children }: { over: string; children: string }) => <><span className="block text-sm text-muted-foreground">{over}</span><b className="font-head text-h3 font-heading">{children}</b></>
export function MyPots() {
  const app = useApp(), pots = mine(app), at = (...stages: PotData["stage"][]) => pots.filter((p) => stages.includes(p.stage)), out = at("out"), ready = at("ready"), inside = at("glaze", "bisque"), waits = at("waiting", "drying"), broke = at("broke"), home = at("home"), front = out[0], going = ready.length + inside.length + waits.length
  if (!pots.length) return <First />
  return (
    <MemberPage at="shelf" add>
      <PageHead title={front ? `Your ${kindOf(front)} is out` : ready.length ? `${big(kindOf(ready[0]))} ready to glaze` : "Nothing is out yet"} note={front ? `${nameOf(front.tag)} is on shelf C since ${time(front.on.out!)}. ${Many(going)} more ${going === 1 ? "is" : "are"} on the way.` : going ? `${Many(going)} on the way.` : "Everything you made is at home."}>
        <Button variant="secondary" className="max-md:hidden" {...to("new-pot")}>New pot<PlusIcon /></Button>
      </PageHead>
      <div className={front ? "grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-x-16 gap-y-10 max-lg:grid-cols-1" : "max-w-180"}>
        {front && <section data-name="What's out">
          <Out pot={front} />
          {broke.map((p) => (
            <a key={p.id} href={`#/pot/${p.id}`} data-go={`pot/${p.id}`} className="mt-8 grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-4 rounded-md bg-card p-4 hover:bg-secondary">
              <span data-load="hide"><Pot {...drawn(p)} className="mx-auto h-13 w-auto" /></span>
              <span><b className="block font-semibold">{nameOf(p.tag)} broke in the kiln</b><span className="text-sm text-muted-foreground">Nora kept the pieces and wrote to you</span></span>
              <ArrowIcon className="size-icon-small" />
            </a>
          ))}
          {!!home.length && <a href="#/at-home" className="mt-10 block max-lg:hidden"><HomeRow pots={home} /></a>}
        </section>}
        <div className="grid content-start gap-10 max-md:gap-9">
          {!!ready.length && <Board title="Your turn" sign="B" pots={ready} words={(p) => `Pink since ${day(p.on.ready!)}`} end={<Button variant="secondary" {...to(`glaze/${ready[0].id}`)}>Pick a glaze</Button>} />}
          {KILN_IDS.map((k) => {
            const there = inside.filter((p) => p.kiln === k), hot = there.some(isHot)
            return !!there.length && <Board key={k} title={`In ${KILNS[k].name}, ${tempAt(app.runs[k])} °C`} hot={hot} pots={there} words={(p) => (hot ? `${big(kindOf(p))}, ${p.stage === "glaze" && p.glaze ? GLAZES[p.glaze].name : "its first fire"}` : shortly(p))} end={hot ? <End over={`Out ${onDay(outOn(there[0]))} at`}>{time(outOn(there[0]))}</End> : undefined} />
          })}
          {!!waits.length && <Board title="Waiting for a kiln" pots={waits} />}
          {!!home.length && <a href="#/at-home" className={front ? "lg:hidden" : ""}><HomeRow pots={home} /></a>}
        </div>
      </div>
    </MemberPage>
  )
}
/* What they took home, small: a reason to come back and make another one */
const HomeRow = ({ pots }: { pots: PotData[] }) => (
  <span data-name="At home" className="block max-md:[--pot:.8]"><span className="flex items-baseline justify-between"><b className="font-head text-h4 font-heading">At home</b><span className="text-sm text-muted-foreground">{pots.length} pots</span></span>
    <span data-load="hide" className="mt-4 -mb-1 flex items-end justify-between px-1">{pots.slice(0, 5).map((p) => <Pot key={p.id} {...drawn(p)} scale={0.5} />)}</span><span data-known className="plank block" /></span>
)
/* Large, on the shelf where it really is */
function Out({ pot }: { pot: PotData }) {
  return (
    <div data-slot="hero">
      <a href={`#/pot/${pot.id}`} aria-label={`${nameOf(pot.tag)}, on shelf C`} className="block">
        <span className="flex items-end justify-between gap-4 px-2">
          <span data-load="hide" className="lands -mb-1.5 min-w-0"><Pot {...drawn(pot)} scale={2.5} className="max-md:[--pot:.8]" /></span>
          <span data-known aria-hidden="true" className="font-head text-[calc(var(--size-huge)*2.4)] leading-[.74] font-heading text-paint relative bottom-[.055em]">C</span>
        </span>
        <span data-known className="plank block" />
        <span className="flex flex-wrap items-center justify-between gap-3 pt-4"><TagName tag={pot.tag} size="mid" /><span className="font-medium">Shelf C, by the door</span></span>
      </a>
      <Button className="mt-6 max-md:w-full" {...to(`pot/${pot.id}`)}>Have a look at it</Button>
    </div>
  )
}

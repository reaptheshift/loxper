/* The first time somebody comes in, and the shelf of whoever has no pots. It looks like the shelf will look later: the first mug is only
   an outline, on the shelf where it will stand tonight. Under it is what nobody expects of mud: how long it takes, and what it does */
import { Button } from "@/components/ui/button"
import { DRY_DAYS } from "@/data/kilns"
import { NOW } from "@/data/pots"
import { WEEK } from "@/data/wheels"
import { dateOf, day } from "@/data/when"
import { Pot, type Look } from "@/drawings/pot"
import { to } from "@/lib/studio"
import { cn } from "@/lib/utils"
import { MemberPage } from "@/pieces/frame"
import { useApp } from "@/state"
import { clock, freeAt, hoursOf, startsIn } from "./wheels-days"

const after = (days: number) => new Date(+new Date(NOW) + days * 864e5)
/* A date never breaks in two */
const whole = (d: Date) => dateOf(d).replace(" ", "\u00a0")
/* Two to four weeks, from the brief */
const EARLY = after(14), LATE = after(28)
const WAY: { look: Look; hot?: true; when: string; what: string; more: string }[] = [
  { look: "wet", when: "Today", what: "You make it", more: "It gets an animal and a number, and goes on shelf A." },
  { look: "dry", hot: true, when: `From ${day(after(DRY_DAYS))}`, what: "First fire, 1,000 °C", more: "Once it's dry. Inside for a whole day." },
  { look: "bisque", when: "We'll write to you", what: "You glaze it", more: "It's pink now, and it drinks water." },
  { look: "dusty", hot: true, when: "When a kiln is full", what: "Second fire, 1,240 °C", more: "The dust melts and turns into glass." },
  { look: "shiny", when: `From ${dateOf(EARLY)}`, what: "It's yours", more: "On shelf C, by the door." },
]
export function First() {
  const { bookings } = useApp(), today = WEEK[0], hour = hoursOf(today).find((h) => freeAt({ date: today.date, hour: h }, bookings)), slot = { date: today.date, hour: hour ?? 0 }, n = hour ? freeAt(slot, bookings) : 0
  return (
    <MemberPage at="shelf">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-16 gap-y-7 pt-4 max-lg:grid-cols-1 max-md:pt-2">
        <div data-slot="hero" data-name="Your first shelf">
          <span className="flex items-end justify-between gap-4 px-2">
            <span className="-mb-1.5 min-w-0"><Pot shape="mug" look="ghost" scale={2.7} className="overflow-visible max-md:[--pot:.6]" name="Your first pot, still only an outline" /></span>
            <span aria-hidden="true" className="relative bottom-[.06em] font-head text-[calc(var(--size-huge)*2.6)] leading-[.74] font-heading text-paint max-md:text-[calc(var(--size-huge)*2)]">A</span>
          </span>
          <span className="plank block" />
        </div>
        <div>
          <h1>Your shelf is empty</h1>
          <p className="mt-3 max-w-[46ch]">Make a mug today, and it's in your hands between {whole(EARLY)} and {whole(LATE)}. Mud takes its time.</p>
          <div className="mt-7 flex flex-wrap gap-4 max-md:grid"><Button {...to("new-pot")}>Add your first pot</Button><Button variant="secondary" {...to("wheels")}>Book a wheel</Button></div>
          {!!hour && <p data-name="A wheel right now" className="mt-4 text-sm text-muted-foreground">Nothing made yet? {n === 1 ? "One wheel is" : `${n} wheels are`} free at {clock(hour)}, in {startsIn(slot)}.</p>}
        </div>
      </div>
      <section data-name="What will happen to it" className="mt-20 max-md:mt-12">
        <h2 className="text-h4 max-md:mb-3">What will happen to it</h2>
        <ol className="grid grid-cols-5 max-lg:grid-cols-1 max-lg:gap-6">
          {WAY.map(({ look, hot, when, what, more }) => (
            <li key={what} className="grid grid-rows-[178px_14px_auto] max-lg:grid-cols-[104px_minmax(0,1fr)] max-lg:grid-rows-[92px_14px] max-lg:gap-x-5">
              <Pot shape="mug" look={look} glaze="yolk" scale={1.45} className="-mb-1 self-end max-lg:justify-self-center max-lg:[--pot:.58]" />
              <span className={cn("plank", "max-lg:row-start-2")} data-hot={hot} />
              <span className="pt-4 pr-6 max-lg:col-start-2 max-lg:row-span-2 max-lg:row-start-1 max-lg:self-center max-lg:p-0"><span className="block text-sm text-muted-foreground">{when}</span><b className="block font-semibold">{what}</b><span className="mt-1 block text-sm text-muted-foreground">{more}</span></span>
            </li>
          ))}
        </ol>
      </section>
    </MemberPage>
  )
}

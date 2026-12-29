/* The kilns, as a member sees them: how hot, until when, and whether a pot of theirs can still go into the next one. Other people's pots
   stand there without a name or a glaze. About the heat the page is short and serious */
import { Button } from "@/components/ui/button"
import { asSeenBy, coldAt, inKiln, isMelted, KILN_IDS, KILNS, mayOpen, openAt, packed, SAFE, stillIn, tempAt, wasIn } from "@/data/kilns"
import { nameOf, type Pot } from "@/data/pots"
import { kindOf } from "@/data/story"
import { big, day, onDay, time } from "@/data/when"
import { Many } from "@/data/words"
import { ArrowIcon } from "@/drawings/icons"
import { Kiln } from "@/drawings/kiln"
import { go } from "@/lib/studio"
import { MemberPage, PageHead } from "@/pieces/frame"
import { TagName } from "@/pieces/tag"
import { useApp } from "@/state"
import { Hours } from "./kiln-hours"
import { NextFiring } from "./kiln-next"

/* An oven at home ends here. It says more than a number alone */
const HOME_OVEN = 250
const oven = (temp: number) => (temp > 2 * HOME_OVEN ? "more than twice as hot as an oven at home" : temp > HOME_OVEN ? "hotter than an oven at home" : "still hot enough to burn a hand")

export function MemberKiln() {
  const app = useApp(), { pots, me } = app, fire = app.runs.bertha, temp = tempAt(fire), opens = openAt(fire), all = packed(inKiln(pots, "bertha"), "bertha"), rows = packed(asSeenBy(me, all.flat()), "bertha"), mine = rows.flat().filter((p) => p.who === me)
  return (
    <MemberPage at="kiln">
      <PageHead title={`Bertha is at ${temp} °C`} note={mine.length ? `${mine.map((p) => nameOf(p.tag)).join(" and ")} ${mine.length === 1 ? "is" : "are"} in there until ${day(opens)}, ${time(opens)}.` : "None of your pots are in there now."} />
      <div className="mb-16 grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-end gap-x-16 gap-y-8 max-lg:grid-cols-1 max-md:mb-12">
        <div data-slot="hero" data-load="solid"><Kiln kiln="bertha" rows={rows} temp={temp} melted={isMelted(fire)} onPot={(p) => go(`pot/${p.id}`)} name={`Bertha at ${temp} °C`} className="-ml-[3%] w-[108%] max-w-none max-lg:mx-auto max-lg:w-full max-lg:max-w-105 max-md:max-w-72" /></div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 max-md:gap-8">
          <div>
            <p className="text-muted-foreground">Nobody opens it before</p>
            <p data-load="hide" className="relative bottom-[.055em] mt-6 font-head text-[calc(var(--size-huge)*2)] leading-[.74] font-heading text-paint max-md:text-[calc(var(--size-huge)*1.5)]">{time(opens)}</p>
            <span data-load="solid" data-hot className="plank block" />
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 pt-4"><b className="font-head text-h4 font-heading">{big(day(opens))}</b><span className="text-muted-foreground">below {SAFE} °C at {time(coldAt(fire))}, in the night</span></div>
          </div>
          <Hours firing={fire} opens={opens} />
          <p data-name="Don't touch" className="max-w-[56ch]"><b className="font-semibold">Don't lift the lid and don't lean on it.</b> It's {oven(temp)}. In a few hours it stops glowing, and it still burns.</p>
          {mine.map((p) => <PotLink key={p.id} pot={p} words={`Your ${kindOf(p)}. Press it to see where it's been`} />)}
        </div>
      </div>
      <Pip />
      <h2 data-known className="mb-6 text-h4">What goes next</h2>
      {/* One scale for both: 1098 and 862 are how wide the two drawings are */}
      <div className="grid grid-cols-[1098fr_862fr] grid-rows-[auto_auto] gap-x-20 max-md:grid-cols-1 max-md:gap-y-14">
        {KILN_IDS.map((k) => app.plans[k]).map((f) => <NextFiring key={f.kiln} firing={f} pots={pots} me={me} width={f.kiln === "bertha" ? "w-full max-w-90 max-md:max-w-75" : "w-full max-w-[282px] max-md:max-w-[236px]"} />)}
      </div>
    </MemberPage>
  )
}
const PotLink = ({ pot, words }: { pot: Pot; words: string }) => (
  <a href={`#/pot/${pot.id}`} data-go={`pot/${pot.id}`} className="flex min-h-19 items-center justify-between gap-4 rounded-row bg-card px-5 py-4 hover:bg-secondary"><span><TagName tag={pot.tag} bare="bg-card" /><span className="mt-0.5 block text-sm text-muted-foreground">{words}</span></span><ArrowIcon className="size-icon-small" /></a>
)
/* The small one. While Nora empties it, when it's empty, and when it's on again. What of theirs came out of it is on the shelf */
function Pip() {
  const app = useApp(), run = app.runs.pip, temp = tempAt(run), open = mayOpen(run), left = stillIn(app, "pip"), theirs = left.filter((p) => p.who === app.me), out = app.pots.filter((p) => p.who === app.me && p.stage === "out"), { name } = KILNS.pip
  const words = !open ? `Nobody opens it before ${time(openAt(run))} ${onDay(openAt(run))}${theirs.length ? `. ${theirs.map((p) => nameOf(p.tag)).join(" and ")} ${theirs.length === 1 ? "is" : "are"} in there` : ""}.` : left.length ? `It's down to ${temp} °C, and Nora is taking the pots out. ${Many(left.length)} still in there${out[0] ? `, and ${nameOf(out[0].tag)} is on shelf C` : ""}.` : "Everything that was in it is on the shelves."
  return (
    <section data-name="Pip" className="mb-18 grid grid-cols-[180px_minmax(0,1fr)_auto] items-end gap-x-10 gap-y-5 max-md:mb-14 max-md:grid-cols-[120px_minmax(0,1fr)] max-md:gap-x-5">
      <Kiln kiln="pip" rows={left.length ? packed(asSeenBy(app.me, wasIn(app, run)), "pip") : []} ghost={(p) => p.stage !== run.kind} melted={isMelted(run)} open={open} temp={temp} label={false} className="-mb-1" />
      <div><h2 className="text-h4">{!open ? `${name} is on` : left.length ? `${name} is open` : `${name} is empty`}</h2><p className="mt-1 max-w-[48ch] text-muted-foreground">{words}</p></div>
      {out[0] && <Button variant="secondary" data-go={`pot/${out[0].id}`} onClick={() => go(`pot/${out[0].id}`)} className="max-md:col-span-2">See {nameOf(out[0].tag)}</Button>}
    </section>
  )
}

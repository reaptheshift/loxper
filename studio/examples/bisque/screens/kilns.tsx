/* The tablet on the wall by the kilns. From across the room it says one thing: which one may be opened. Everything else comes after that */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { coldAt, goes, isMelted, KILN_IDS, KILNS, mayOpen, openAt, packed, SAFE, stillIn, tempAt, wasIn } from "@/data/kilns"
import { NOW, type KilnId } from "@/data/pots"
import { at, atNight, time } from "@/data/when"
import { count, degrees } from "@/data/words"
import { Kiln } from "@/drawings/kiln"
import { say, to } from "@/lib/studio"
import { cn } from "@/lib/utils"
import { PageHead, StaffPage } from "@/pieces/frame"
import { useApp } from "@/state"
import { Heat, type Hill } from "./kilns-heat"

/* A temperature as a sign. Orange means: keep your hands away */
const Sign = ({ temp, hot }: { temp: number; hot: boolean }) => <span data-name="How hot it is" data-load="solid" className={cn("block w-fit rounded-md px-3.5 pt-1 pb-1.5 font-head text-h1 font-heading whitespace-nowrap", hot ? "bg-heat text-on-heat" : "bg-card")}>{degrees(temp)}</span>

export function Kilns({ args: [state] }: { args: string[] }) { return state === "silent" ? <Silent /> : <Both /> }

const FROM = "2027-01-13T00:00"
function Both() {
  const app = useApp(), cold = KILN_IDS.filter((k) => mayOpen(app.runs[k])), hot = KILN_IDS.filter((k) => !cold.includes(k))
  const title = !hot.length ? "Both kilns are cold" : !cold.length ? "Leave both kilns shut" : <><span className="block">{KILNS[cold[0]].name} is cold.</span>Leave {KILNS[hot[0]].name} shut</>
  const hills = (k: KilnId): Hill[] => [{ firing: app.runs[k], say: mayOpen(app.runs[k]) && !stillIn(app, k).length ? "Empty now" : `${stillIn(app, k).length} in it` }, { firing: app.plans[k], say: `${count(goes(app, app.plans[k]).length, "pot")}, ${app.plans[k].kind}`, later: true }].slice(0, goes(app, app.plans[k]).length ? 2 : 1)
  /* A week, or longer when something opens after it */
  const days = Math.max(7, ...KILN_IDS.map((k) => Math.ceil((+openAt(app.plans[k]) - +new Date(FROM)) / 864e5)))
  return (
    <StaffPage at="kilns">
      <PageHead title={title} note={`The sensors read them every five minutes. Last time at ${time(NOW)}.`} />
      <div className="grid grid-cols-2 grid-rows-[auto_14px_auto] lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] max-md:grid-cols-1 max-md:grid-rows-none max-md:gap-8">
        <span data-known className="plank col-span-full row-start-2 max-md:hidden" />
        {KILN_IDS.map((k) => <One key={k} kiln={k} first={k === cold.find((c) => stillIn(app, c).length)} />)}
      </div>
      <section className="mt-12 max-md:mt-10">
        <h2 data-known className="mb-4 text-h4">When you can open them</h2>
        <Heat lines={KILN_IDS.map((k) => ({ kiln: k, hills: hills(k) }))} from={FROM} days={days} label="How hot both kilns were and will be, from Wednesday on, and when each can be opened" />
      </section>
    </StaffPage>
  )
}
/* Both stand on one floor and in one scale, as they do in the room. first: what's best done now, so its button is the painted one */
function One({ kiln, first }: { kiln: KilnId; first: boolean }) {
  const app = useApp(), run = app.runs[kiln], temp = tempAt(run), open = mayOpen(run), left = stillIn(app, kiln), all = wasIn(app, run), next = app.plans[kiln], waits = goes(app, next), { name } = KILNS[kiln], cold = coldAt(run), opens = openAt(run)
  const [verdict, more] = !open ? [`Shut until ${at(opens)}`, `${+cold < +opens ? `Under ${degrees(SAFE)} at ${atNight(cold)}, and nobody's here then. ` : ""}${count(left.length, "pot")} in it.`]
    : left.length ? ["You can open it", `Cold since ${time(cold)}. ${left.length === all.length ? count(left.length, "pot") : `${left.length} of ${all.length} pots`} still in it.`]
    : ["Empty and cold", `Next: ${next.kind}, ${at(next.start)}, with ${count(waits.length, "pot")}.`]
  return (
    <section data-name={name} className={cn("row-span-3 row-start-1 grid grid-rows-subgrid max-md:row-auto max-md:grid-cols-[136px_minmax(0,1fr)] max-md:grid-rows-none max-md:items-end max-md:gap-x-5 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-x-5", kiln === "pip" ? "md:col-start-2 md:pl-3" : "md:col-start-1")}>
      <div data-load="quiet" className={cn("-mb-1 self-end [--k:268px] max-md:mb-0 max-md:[--k:136px] lg:[--k:324px]", kiln === "bertha" ? "w-(--k)" : "w-[calc(var(--k)*.785)]")}><Kiln kiln={kiln} rows={left.length ? packed(all, kiln) : []} ghost={(p) => p.stage !== run.kind} temp={temp} open={open} melted={isMelted(run)} name={`${name}, ${degrees(temp)}, ${open ? "cold" : "too hot to open"}`} /></div>
      <div className="row-start-3 pt-5 pr-4 max-md:row-auto max-md:p-0 lg:col-start-2 lg:row-start-1 lg:self-end lg:pt-0 lg:pb-7">
        <h2 data-known className="mb-2 text-h4">{name}</h2>
        <Sign temp={temp} hot={!open} />
        <p className="mt-4 leading-snug font-semibold">{verdict}</p>
        <p className="mt-1 text-sm text-muted-foreground">{more}</p>
        {open && !!left.length ? <Button variant={first ? "default" : "secondary"} className="mt-5 min-h-16" {...to(`unload/${kiln}`)}>Take them out</Button> : <Button variant="secondary" className="mt-5 min-h-16" {...to(`load/${kiln}`)}>{next.sure ? "Change the next one" : "Plan the next one"}</Button>}
      </div>
    </section>
  )
}

/* The last thing Bertha's sensor said */
const LAST = "2027-01-14T10:15", FAR = 120
/* What the box on the kiln shows while nothing reaches it. The same box as on the drawing, in the same millimeters */
const SilentBox = () => <svg viewBox="-480 -1312 1098 1462" aria-hidden="true" className="absolute inset-0 size-full"><g transform="translate(448 -711.200)"><rect width="156" height="124" rx="12" className="fill-steel-dark" /><rect x="14" y="16" width="128" height="58" rx="6" style={{ fill: "var(--heat-cold)" }} /><path d="M46 45h22M88 45h22" strokeWidth="9" className="stroke-steel" /><circle cx="42" cy="99" r="10" className="fill-steel" /><rect x="66" y="91" width="58" height="16" rx="8" className="fill-steel" /></g></svg>
const Step = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => <li className="grid grid-cols-[34px_minmax(0,1fr)]"><b data-known className="font-head text-h4 font-heading text-paint">{n}</b><div><b className="font-semibold">{title}</b>{children}</div></li>

/* When nobody knows how hot it is, it's hot. The app stops counting the hours, and only a number that somebody has read opens the lid */
function Silent() {
  const app = useApp(), run = app.runs.bertha, last = tempAt(run, LAST), should = tempAt(run), pip = stillIn(app, "pip")
  const [typed, setTyped] = React.useState(""), [wrong, setWrong] = React.useState(""), [read, setRead] = React.useState<number>(), [told, setTold] = React.useState(false)
  const problem = (words: string) => { const n = Number(words.replace(/[^\d.,-]/g, "").replace(",", ".")); return !words.trim() || Number.isNaN(n) ? "Only the number, like 570" : n < 0 || n > 1300 ? "Between 0 and 1,300" : "" }
  const save = () => { const bad = problem(typed); setWrong(bad); if (!bad) { setRead(Math.round(Number(typed.replace(/[^\d.,]/g, "").replace(",", ".")))); say("Written down.") } }
  const odd = read !== undefined && Math.abs(read - should) > FAR
  return (
    <StaffPage at="kilns">
      <PageHead title="Bertha doesn't answer" note={`The sensor has been silent since ${time(LAST)}. Nobody can say how hot it is in there.`} />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.150fr)] gap-x-8 gap-y-8 max-md:grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr] lg:gap-x-16">
        <div className="grid content-start gap-10 max-md:contents lg:row-span-2">
          <div data-load="quiet" className="max-md:order-1 max-md:mx-auto max-md:w-60"><div className="relative"><Kiln kiln="bertha" rows={packed(stillIn(app, "bertha"), "bertha")} temp={last} melted label={false} name={`Bertha, ${degrees(last)} at ${time(LAST)}. Nobody knows how hot it is now`} /><SilentBox /></div><span className="plank -mt-1 block" /></div>
          <section className="max-md:order-3">
            <h2 data-known className="mb-3 text-h4">The last we heard</h2>
            <Heat lines={[{ kiln: "bertha", hills: [{ firing: run }] }]} from="2027-01-13T00:00" days={3} silent={LAST} read={read === undefined ? undefined : { temp: read, at: NOW }} label={`Bertha was measured until ${time(LAST)}. After that it's only what we expect`} />
          </section>
        </div>
        <div className="max-md:contents">
          <div role="alert" data-name="Don't open it" className="rounded-row bg-heat p-6 text-on-heat"><h2>Don't open it</h2><p className="mt-2 font-medium">It was {degrees(last)} at {time(LAST)}. Waiting long enough doesn't make it safe. Only a number under {degrees(SAFE)} does.</p></div>
          <div className="max-md:order-2">
          <h2 data-known className="mt-8 text-h4">What to do now</h2>
          <ol className="mt-4 grid gap-7">
            <Step n={1} title="Read the box on Bertha">
              {read === undefined ? (
                <form noValidate onSubmit={(e) => { e.preventDefault(); save() }}>
                  <p className="text-muted-foreground">By now it should say about {degrees(should)}.</p>
                  <Field className="mt-3"><div className="flex flex-wrap justify-between gap-x-3"><FieldLabel htmlFor="read">What it says, in °C</FieldLabel>{wrong && <span id="read-wrong" role="alert" className="font-medium text-destructive">{wrong}</span>}</div>
                    <div className="flex flex-wrap gap-3"><Input id="read" inputMode="numeric" autoComplete="off" value={typed} aria-invalid={!!wrong || undefined} aria-describedby={wrong ? "read-wrong" : undefined} onChange={(e) => { setTyped(e.target.value); if (wrong) setWrong(problem(e.target.value)) }} className="min-h-16 w-32 text-h4" /><Button type="submit" className="min-h-16">Write it down</Button></div>
                  </Field>
                </form>
              ) : (
                <div className="mt-2">
                  <Sign temp={read} hot={odd || read > SAFE} />
                  <p className="mt-2 text-muted-foreground">Read by Nora at {time(NOW)}.</p>
                  {odd ? <p role="alert" className="mt-3 rounded-row bg-warning-soft p-4 text-warning"><b className="font-semibold">That's {degrees(Math.abs(read - should))} {read > should ? "more" : "less"} than it should be.</b> Read it once more. If it says the same, go to step 2, and keep the lid shut.</p> : <p className="mt-1">It's cooling as it should. Read it again before anybody touches the lid.</p>}
                  <Button variant="secondary" className="mt-4 min-h-14" onClick={() => { setRead(undefined); setTyped("") }}>Read it again</Button>
                </div>
              )}
            </Step>
            <Step n={2} title="Is the box dark too? Switch Bertha off at the wall">
              <p className="text-muted-foreground">It's only cooling now, so the pots lose nothing. Then tell Ines, and leave the lid shut.</p>
              <Button variant="secondary" className="mt-3 min-h-14" disabled={told} onClick={() => { setTold(true); say("Ines knows that Bertha is silent.") }}>{told ? "Ines knows" : "Tell Ines"}</Button>
            </Step>
          </ol>
          </div>
        </div>
        <section data-name="Pip" className="flex self-start max-md:order-4 md:max-lg:col-span-full lg:col-start-2 flex-wrap items-center justify-between gap-4 rounded-row bg-card p-5"><p><b className="font-semibold">Pip is fine, {degrees(tempAt(app.runs.pip))}.</b><br /><span className="text-muted-foreground">{pip.length ? `${count(pip.length, "pot")} still in it.` : "It's empty."}</span></p>{!!pip.length && <Button variant="secondary" className="min-h-14" {...to("unload/pip")}>Take them out</Button>}</section>
      </div>
    </StaffPage>
  )
}

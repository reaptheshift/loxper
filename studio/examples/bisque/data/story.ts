/* What a pot says about itself: where it is, what happens next and when. The app counts the hours, so nobody has to ask */
import { now } from "@/state"
import { dryOn, goes, isDry, isMelted, KILN_IDS, KILNS, mayOpen, openAt, tempAt, type Plan } from "./kilns"
import { KINDS, lookOf, nameOf, shelfOf, type Pot, type Stage } from "./pots"
import { big, dateOf, day, daysBetween, onDay, time } from "./when"

export const kindOf = (p: Pot) => KINDS.find(([id]) => id === p.shape)![1].toLowerCase()
/* The firing it's in, as Nora and Teo have it now */
export const runOf = (p: Pot) => now().runs[p.kiln ?? "bertha"]
export const outOn = (p: Pot) => openAt(runOf(p))
const inside = (p: Pot) => p.stage === "bisque" || p.stage === "glaze"
export const isHot = (p: Pot) => inside(p) && !mayOpen(runOf(p))
const plans = () => KILN_IDS.map((k) => now().plans[k]).sort((a, b) => +new Date(a.start) - +new Date(b.start))
/* The next firing that takes it. None: it's too young, or Nora left it out */
const planOf = (p: Pot): Plan | undefined => plans().find((plan) => goes(now(), plan).some((x) => x.id === p.id))
const nextGlaze = () => plans().find((plan) => plan.kind === "glaze")

/* A few words for a label under the pot */
export function shortly(p: Pot): string {
  const plan = planOf(p)
  switch (p.stage) {
    case "drying": return plan ? `${isDry(p) ? "Dry. " : ""}Goes into ${KILNS[plan.kiln].name} ${onDay(plan.start)}` : isDry(p) ? "Dry. Waits for the next fire" : `Dries until ${day(dryOn(p))}`
    case "bisque": case "glaze": return isHot(p) ? `Out ${onDay(outOn(p))} at ${time(outOn(p))}` : `${KILNS[runOf(p).kiln].name} is open. It comes out now`
    case "ready": return "Ready to glaze"
    case "waiting": return plan ? `${KILNS[plan.kiln].name} fires it ${onDay(plan.start)}` : "Waits for the next fire"
    case "out": return `Out since ${onDay(p.on.out!) === "today" ? time(p.on.out!) : dateOf(p.on.out!)}`
    case "home": return `Yours since ${dateOf(p.on.home!)}`
    case "broke": return "Broke in the kiln"
    case "charity": return "On the charity table"
  }
}
/* The top of its own page */
export function aboutPot(p: Pot): { title: string; say: string } {
  const it = kindOf(p), run = runOf(p), kiln = KILNS[run.kiln].name, plan = planOf(p), next = plan && KILNS[plan.kiln].name
  if (inside(p) && !isHot(p)) return { title: `${kiln} is open`, say: `It's cold, and Nora is taking the pots out. We'll write as soon as your ${it} is on its shelf.` }
  switch (p.stage) {
    case "drying": return plan
      ? { title: isDry(p) ? "Dry, and next in line" : "Nearly dry, and next in line", say: `It goes into ${next} ${onDay(plan.start)} for its first fire. We'll write when you can glaze it.` }
      : isDry(p) ? { title: "Dry, and waiting", say: "It goes into the next first fire that has room for it. We'll write when you can glaze it." }
      : { title: `Drying until ${day(dryOn(p))}`, say: "Clay that's still wet inside blows up in the kiln, so it waits five days. It needs nothing from you." }
    case "bisque": return { title: `In ${kiln} until ${day(outOn(p))}`, say: "Its first fire. After it, you can glaze it." }
    case "ready": return { title: "Your turn: glaze it", say: `Your ${it} had its first fire. It's pink, it drinks water, and it waits for you on shelf B.` }
    case "waiting": return plan
      ? { title: `Second fire ${onDay(plan.start)}`, say: `It stands on shelf D with its glaze on. ${next} is next, and we'll write when your ${it} is out.` }
      : { title: "Waiting for its second fire", say: `It stands on shelf D with its glaze on. We'll write when your ${it} is out.` }
    case "glaze": return { title: `In ${kiln} until ${day(outOn(p))}`, say: `It's ${tempAt(run)} °C in there and the glaze ${isMelted(run) ? "has melted" : "hasn't melted yet"}. Nobody has seen it since it went in, and nobody will before ${time(outOn(p))}, when we open.` }
    case "out": return { title: `Your ${it} is out`, say: day(p.on.out!) === "today" ? `Nora took it out of ${KILNS[p.kiln ?? "pip"].name} at ${time(p.on.out!)}. It's on shelf C, and it's still a little warm.` : `It's on shelf C since ${dateOf(p.on.out!)}, and it waits for you.` }
    case "home": return { title: `Yours since ${dateOf(p.on.home!)}`, say: `${madeIn(p)} days from mud to ${it}, and two fires.` }
    case "broke": return { title: `Your ${kindOf(p)} broke`, say: "It happened in the glaze firing. We're sorry: it was nearly done." }
    case "charity": return { title: "On the charity table", say: "Nobody came for it in six weeks, so somebody else drinks from it now." }
  }
}
export type Station = { stage: Stage; look: ReturnType<typeof lookOf>; title: string; when: string; state: "done" | "now" | "later" }
const ORDER: Stage[] = ["drying", "bisque", "ready", "waiting", "glaze", "out", "home"]
/* Its whole way, from mud to a hand */
export function pathOf(p: Pot): Station[] {
  const broke = p.stage === "broke", at = broke ? 5 : ORDER.indexOf(p.stage), titles: Record<string, string> = { drying: "Dries on shelf A", bisque: "First fire, 1,000 °C", ready: at > 2 ? "On shelf B until you glazed it" : "On shelf B until you glaze it", waiting: "Waits on shelf D", glaze: "Second fire, 1,240 °C", out: broke ? "Broke in the kiln" : "Out, on shelf C", home: "In your hands" }
  const plan = planOf(p), glazing = nextGlaze()
  const later: Partial<Record<Stage, string>> = p.stage === "drying"
    ? { bisque: plan ? big(day(plan.start)) : isDry(p) ? "The next one with room" : `The first one after ${dateOf(dryOn(p))}`, ready: "We'll write to you", glaze: "When Pip or Bertha is full", out: "About a day and a half later" }
    : p.stage === "ready" ? { waiting: "Until the next glaze firing", glaze: glazing ? `The next one is ${onDay(glazing.start)}` : "When Pip or Bertha is full", out: "About a day and a half later" }
    : p.stage === "waiting" ? { glaze: plan ? big(day(plan.start)) : "The next one with room", out: plan ? big(day(openAt(plan))) : "About a day and a half later" }
    : p.stage === "glaze" ? { out: isHot(p) ? `${big(day(outOn(p)))}, ${time(outOn(p))}` : "Any minute now" }
    : p.stage === "bisque" ? { ready: isHot(p) ? `${big(day(outOn(p)))}, ${time(outOn(p))}` : "Any minute now" } : {}
  return ORDER.slice(0, broke ? 6 : 7).map((stage, i) => {
    const on = p.on[stage === "out" && broke ? "broke" : stage], state = i < at ? "done" : i === at ? "now" : "later"
    /* Glazing is done the moment it goes to wait */
    const shown = stage === "ready" && at > 2 ? p.on.waiting : on
    return { stage, look: state === "later" ? "ghost" : stage === "drying" ? "wet" : stage === "bisque" ? "dry" : stage === "ready" && at > 2 ? "dusty" : lookOf(stage), title: titles[stage], when: state === "later" ? later[stage] ?? "" : shown ? `${big(day(shown))}, ${time(shown)}` : "", state }
  })
}
export const madeIn = (p: Pot) => daysBetween(p.on.drying!, p.on.home ?? p.on.out)
export const whereIs = (p: Pot) => { const shelf = shelfOf(p.stage); return shelf ? `Shelf ${shelf}` : p.kiln ? KILNS[p.kiln].name : "" }

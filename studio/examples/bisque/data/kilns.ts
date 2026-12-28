/* The two kilns, what's in them and what comes next. Now is Thursday, January 14, 10:40 */
import { NOW, ROOM, type KilnId, type Pot, type Stage } from "./pots"

/* shelves: how many, and how many mugs fit on one */
export const KILNS: Record<KilnId, { name: string; say: string; shelves: number; room: number }> = {
  bertha: { name: "Bertha", say: "The big one, seven shelves", shelves: 7, room: 6 },
  pip: { name: "Pip", say: "The small one, three shelves", shelves: 3, room: 4 },
}
/* Hours up, hours down until it can be opened, and the top. From the owner's answers */
export const KINDS_OF_FIRING = { bisque: { name: "Bisque", top: 1000, up: 10, down: 14 }, glaze: { name: "Glaze", top: 1240, up: 12, down: 20 } } as const
export type FiringKind = keyof typeof KINDS_OF_FIRING
export type Firing = { kiln: KilnId; kind: FiringKind; start: string; by: string }
/* A firing that's still to come. left: dry, but Nora left it out. anyway: younger than five days, and she says it's dry */
export type Plan = Firing & { left: string[]; anyway: string[]; sure?: boolean }
export const KILN_IDS: KilnId[] = ["bertha", "pip"]
export const kilnFrom = (id: string | undefined, otherwise: KilnId): KilnId => (id === "bertha" || id === "pip" ? id : otherwise)
export const kindName = (f: { kind: FiringKind }) => KINDS_OF_FIRING[f.kind].name
/* Nobody opens a kiln above this */
export const SAFE = 60
export const FIRING_COSTS = 28, SHELF_COSTS = 90

/* How it stands at 10:40. From here on it lives in state.ts, where Nora can change it: ask there, never here */
export const RUNS_NOW: Record<KilnId, Firing> = {
  bertha: { kiln: "bertha", kind: "glaze", start: "2027-01-13T18:00", by: "teo" },
  pip: { kiln: "pip", kind: "glaze", start: "2027-01-12T21:30", by: "teo" },
}
export const PLANS_NOW: Record<KilnId, Plan> = {
  bertha: { kiln: "bertha", kind: "bisque", start: "2027-01-15T14:00", by: "nora", left: [], anyway: [] },
  pip: { kiln: "pip", kind: "glaze", start: "2027-01-17T10:00", by: "teo", left: [], anyway: [] },
}
const HOUR = 3600e3
export const topAt = (f: Firing) => new Date(+new Date(f.start) + KINDS_OF_FIRING[f.kind].up * HOUR)
export const coldAt = (f: Firing) => new Date(+topAt(f) + KINDS_OF_FIRING[f.kind].down * HOUR)
/* It climbs slower at the start and at the end, and it cools fast while it's hot and slowly when it isn't */
export function tempAt(f: Firing, when: string | Date = NOW) {
  const { top, up, down } = KINDS_OF_FIRING[f.kind], hours = (+new Date(when) - +new Date(f.start)) / HOUR
  if (hours <= 0) return 20
  if (hours <= up) { const t = hours / up; return Math.round(20 + (top - 20) * (0.75 * t + 0.25 * t * t * (3 - 2 * t))) }
  return Math.round(20 + (top - 20) * Math.exp((-Math.log((top - 20) / (SAFE - 20)) * (hours - up)) / down))
}
/* Cold in the night means open in the morning, when somebody is here. On Mondays nobody is, so then it's Tuesday */
export function openAt(f: Firing) { const d = coldAt(f); if (d.getDay() === 1) { d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0) } if (d.getHours() < 8) d.setHours(8, 0, 0, 0); return d }
export const mayOpen = (f: Firing) => +coldAt(f) <= +new Date(NOW) && tempAt(f) <= SAFE
/* Glaze is dull powder until the kiln has been at its top */
export const isMelted = (f: Firing) => f.kind === "glaze" && +topAt(f) <= +new Date(NOW)
/* A first fire leads to shelf B, where people come to glaze, and the second one to shelf C */
export const afterwards = (f: Firing): { stage: Stage; shelf: "B" | "C" } => (f.kind === "bisque" ? { stage: "ready", shelf: "B" } : { stage: "out", shelf: "C" })
export const roomOf = (pots: Pot[]) => pots.reduce((n, p) => n + ROOM[p.shape], 0)
export const roomIn = (kiln: KilnId) => KILNS[kiln].shelves * KILNS[kiln].room
/* How full it is, and what that makes one pot cost. Counted here for everybody, in mugs: a free place is one mug more */
export function fill(pots: Pot[], kiln: KilnId) {
  const all = roomIn(kiln), taken = roomOf(pots), free = Math.max(0, all - taken)
  return { all, taken, free, share: taken / all, each: FIRING_COSTS / Math.max(1, pots.length), eachFull: FIRING_COSTS / Math.max(1, pots.length + free) }
}
/* Pots as a member sees them: their own, and everybody else's only as a shape in bare clay, with nobody's name on it */
export const asSeenBy = (me: string, pots: Pot[]): Pot[] => pots.map((p, i) => (p.who === me ? p : { ...p, id: `other-${i}`, tag: ["fox", 0], who: "", clay: "gray", glaze: undefined, dip: undefined, note: undefined }))
export const inKiln = (pots: Pot[], kiln: KilnId) => pots.filter((p) => p.kiln === kiln && (p.stage === "bisque" || p.stage === "glaze"))

/* Dry enough for a firing that starts then: five days on shelf A */
export const DRY_DAYS = 5
export const dryOn = (p: Pot) => new Date(+new Date(p.on.drying ?? NOW) + DRY_DAYS * 24 * HOUR)
export const isDry = (p: Pot, when: string | Date = NOW) => +dryOn(p) <= +new Date(when)
type Room = { pots: Pot[] }
/* Everything that was in this firing, also what's out of the kiln by now */
export const wasIn = (s: Room, f: Firing) => s.pots.filter((p) => p.kiln === f.kiln || p.on[f.kind] === f.start)
export const stillIn = (s: Room, kiln: KilnId) => inKiln(s.pots, kiln)
/* A bisque firing takes from shelf A, and a glaze firing from shelf D */
export const waitingFor = (kind: FiringKind, pots: Pot[]) => pots.filter((p) => (kind === "bisque" ? p.stage === "drying" : p.stage === "waiting"))
/* Who may go in, and who is too young for it. A second fire has nobody too young: what's glazed was fired before */
export function sorted(s: Room, plan: Plan) {
  const all = waitingFor(plan.kind, s.pots), ripe = (p: Pot) => plan.kind === "glaze" || isDry(p, plan.start) || plan.anyway.includes(p.id)
  return { may: all.filter(ripe), young: all.filter((p) => !ripe(p)) }
}
export const goes = (s: Room, plan: Plan) => sorted(s, plan).may.filter((p) => !plan.left.includes(p.id))
/* The first afternoon when all of these are dry. The studio is closed on Mondays */
export function whenAllDry(pots: Pot[]) {
  const d = new Date(Math.max(...pots.map((p) => +dryOn(p)))), last = +d
  d.setHours(14, 0, 0, 0)
  while (+d < last || d.getDay() === 1) d.setDate(d.getDate() + 1)
  return d
}

/* Which pot stands on which shelf, from the top down: the big ones first, and a shelf is never fuller than it is */
export function packed(pots: Pot[], kiln: KilnId): Pot[][] {
  const { shelves, room } = KILNS[kiln], rows: Pot[][] = Array.from({ length: shelves }, () => [])
  for (const pot of [...pots].sort((a, b) => ROOM[b.shape] - ROOM[a.shape])) rows.filter((r) => roomOf(r) + ROOM[pot.shape] <= room).at(-1)?.push(pot)
  return rows
}

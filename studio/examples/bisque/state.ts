/* What a person changes while they click through the design. In the finished app this comes from the server */
import * as React from "react"
import { PLANS_NOW, RUNS_NOW, type Firing, type Plan } from "@/data/kilns"
import { NOW, POTS, type KilnId, type Pot, type Stage } from "@/data/pots"
import { PEOPLE, type Member } from "@/data/people"
import { MINE, WAITING, type Booking } from "@/data/wheels"

const state = {
  pots: structuredClone(POTS) as Pot[],
  members: structuredClone(PEOPLE) as Member[],
  bookings: structuredClone(MINE) as Booking[],
  /* What's firing or cooling in each kiln, and what goes into it next. Nora and Teo change it, and members read the same */
  runs: structuredClone(RUNS_NOW) as Record<KilnId, Firing>,
  plans: structuredClone(PLANS_NOW) as Record<KilnId, Plan>,
  /* How the last firing in it turned out, in the words of whoever emptied it. The next one to load it reads them */
  turned: {} as Partial<Record<KilnId, string>>,
  /* Whose maker knows that it broke, and since when */
  told: { "snail-9": "2027-01-14T09:58" } as Record<string, string>,
  /* Where Juno waits in line, and the last wheel on Tuesday evening, which goes to somebody else while you press */
  lines: [WAITING] as { date: string; hour: number }[],
  gone: [] as { date: string; hour: number }[],
  /* Which messages come, and an address that waits for its link */
  messages: { ready: true, out: true, where: "both" },
  newMail: "",
  /* Whose app this is */
  me: "juno",
}
export type State = typeof state

let version = 0
const listeners = new Set<() => void>()
const listen = (run: () => void) => { listeners.add(run); return () => { listeners.delete(run) } }

export function change(run: (state: State) => void) { run(state); version++; listeners.forEach((tell) => tell()) }
export function useApp() { React.useSyncExternalStore(listen, () => version, () => version); return state }
/* As it is at this moment, for what happens once when a page opens */
export const now = () => state
export const potOf = (s: State, id: string) => s.pots.find((p) => p.id === id)
export const mine = (s: State) => s.pots.filter((p) => p.who === s.me)
/* A pot takes its next step now */
export const step = (id: string, stage: Stage, more: Partial<Pot> = {}) => change((s) => { s.pots = s.pots.map((p) => (p.id === id ? { ...p, ...more, stage, on: { ...p.on, [stage]: NOW } } : p)) })
export const putBack = (pot: Pot) => change((s) => { s.pots = s.pots.map((p) => (p.id === pot.id ? pot : p)) })

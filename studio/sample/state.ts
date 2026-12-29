/* What a person changes while they click through the design. In the finished app this comes from the server */
import * as React from "react"
import { TONIGHT, WEEK, type Planned, type Showing } from "@/data/cinema"

const state = {
  showings: structuredClone(TONIGHT) as Showing[],
  week: structuredClone(WEEK) as Planned[],
  /* Nora's seats, and who she said she is */
  mine: ["E6", "E7"],
  buyer: { name: "Nora Lindqvist", mail: "nora@example.com" },
  returned: false,
}
export type State = typeof state

let version = 0
const listeners = new Set<() => void>()
const listen = (run: () => void) => { listeners.add(run); return () => { listeners.delete(run) } }

export function change(run: (state: State) => void) { run(state); version++; listeners.forEach((tell) => tell()) }
export function useApp() { React.useSyncExternalStore(listen, () => version, () => version); return state }
export const showingOf = (s: State, id: string) => s.showings.find((x) => x.id === id) ?? s.showings[0]

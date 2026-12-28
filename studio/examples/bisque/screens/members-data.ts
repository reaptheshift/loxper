/* What Ines sees about people: all 64 of them, what they owe, and when each was last here. The fifteen who have pots in the story live in
   data/people.ts, the others only here. In the finished app all of it comes from the server */
import { CLAY_INCLUDED, CLAY_PRICE, type Member } from "@/data/people"
import { NOW, type Pot } from "@/data/pots"
import { big, daysBetween } from "@/data/when"
import { change, type State } from "@/state"

/* name, since, kilos this month, wheels this week, last here */
const OTHERS = `Ada Lindholm|2024-05-14|6|1|01-12
Agnes Moreau|2025-09-30|4.5|2|01-13
Alba Ruiz|2025-02-04|7|1|01-10
Anton Weiss|2026-03-17|3|1|01-09
Arif Demir|2026-08-04|8|3|01-13
Astrid Holm|2024-04-23|5|1|01-08
Bruno Keller|2025-10-14|2.5|0|01-06
Carmen Ortiz|2025-05-06|7.5|2|01-12
Cedric Blanc|2026-06-09|0|0|11-28
Chloe Bennett|2026-09-01|6.5|2|01-13
Dario Conti|2025-12-02|5|1|01-10
Dina Farouk|2026-04-28|8.5|3|01-13
Edith Lang|2024-10-08|3.5|1|01-07
Elio Marino|2026-02-03|4|1|01-09
Emre Aydin|2025-07-22|0|0|12-05
Esther Vos|2026-10-20|6|2|01-12
Felix Aubert|2025-03-25|2|0|01-05
Freya Dahl|2026-01-27|7|2|01-13
Gael Fournier|2024-06-11|4|1|01-08
Greta Nowak|2025-11-18|5.5|2|01-12
Hugo Almeida|2026-05-05|3|1|01-10
Ida Bergström|2024-11-05|6|1|01-09
Imran Qureshi|2026-07-21|8|3|01-13
Jana Horvat|2025-04-15|0|0|12-12
Jonas Eklund|2026-11-10|5|2|01-12
Kaja Wójcik|2025-08-05|4.5|1|01-07
Kofi Mensah|2026-03-31|7|2|01-13
Lara Santos|2027-01-05|3|2|01-12
Lina Haugen|2025-06-24|2.5|0|01-06
Luca Ferrante|2026-08-25|6|1|01-10
Maja Kovač|2024-07-02|5|1|01-09
Malik Traoré|2026-09-22|7.5|3|01-13
Marlon Reyes|2025-01-28|3|1|01-08
Nadia Karim|2026-06-30|6.5|2|01-12
Niklas Brandvold|2025-10-07|0|0|11-14
Olga Sorokina|2024-08-20|4|1|01-07
Oscar Lefèvre|2026-10-27|5.5|2|01-13
Petra Zeman|2025-02-18|3.5|1|01-09
Priya Nair|2027-01-11|1.5|1|01-13
Quentin Roy|2026-04-07|2|0|01-05
Ravi Menon|2025-12-09|8|2|01-12
Ruth Adler|2024-05-28|5|1|01-08
Selma Yildiz|2026-02-24|6|2|01-13
Simon Hartley|2025-09-09|4|1|01-10
Stella Romano|2026-07-14|0|0|12-09
Tara Quinn|2026-12-01|7|3|01-13
Ugo Bassi|2025-05-20|3|1|01-07
Vera Stanek|2024-09-17|4.5|1|01-09
Yusuf Osman|2026-05-26|6.5|2|01-12`
const idOf = (name: string) => name.split(" ")[0].toLowerCase()
const dated = (d: string) => `${+d.slice(0, 2) > 1 ? 2026 : 2027}-${d}T18:00`
/* The fifteen, by their last pot or their last wheel */
const HERE: Record<string, string> = { juno: "01-12", amara: "01-12", tomas: "01-09", mei: "01-13", rosa: "01-12", samir: "01-13", hanna: "01-09", leo: "01-13", pavel: "01-10", zoe: "01-13", bea: "01-12", omar: "01-13", ivan: "11-19", clara: "01-08", marta: "01-09" }
let others: Member[] = OTHERS.split("\n").map((line) => {
  const [name, since, clay, wheels, here] = line.split("|")
  HERE[idOf(name)] = here
  return { id: idOf(name), name, mail: `${idOf(name)}@example.com`, since, paid: true, clay: +clay, wheels: +wheels }
})
export const everybody = (s: State) => [...s.members, ...others].sort((a, b) => a.name.localeCompare(b.name))
export const edit = (id: string, more: Partial<Member>) => change((s) => { const run = (list: Member[]) => list.map((m) => (m.id === id ? { ...m, ...more } : m)); s.members = run(s.members); others = run(others) })
export const hereOf = (m: { id: string }) => dated(HERE[m.id] ?? "01-14")

/* Above the wire it costs more */
export const overWire = (m: Member) => Math.max(0, m.clay - CLAY_INCLUDED)
export const extraOf = (m: Member) => overWire(m) * CLAY_PRICE
/* Somebody who pays and doesn't come is somebody who's about to leave */
export const AWAY_DAYS = 28
export const isAway = (m: Member) => m.wheels === 0 && daysBetween(hereOf(m)) >= AWAY_DAYS
export const isNew = (m: Member) => m.since.slice(0, 7) === NOW.slice(0, 7)
/* Full years here, on the day itself */
export const yearsToday = (m: Member) => (m.since.slice(5) === NOW.slice(5, 10) ? +NOW.slice(0, 4) - +m.since.slice(0, 4) : 0)
/* What of theirs is still in the studio */
export const inStudio = (pots: Pot[], id: string) => pots.filter((p) => p.who === id && p.stage !== "home" && p.stage !== "charity")

/* Who has been written to, and who was asked to join. Kept while somebody clicks through the design */
export const asked = new Map<string, { at: string; words: string }>()
export type Invited = { name: string; mail: string }
export let invited: Invited[] = []
export const invite = (one: Invited) => change(() => { invited = [...invited, one] })
export const takeBack = (mail: string) => change(() => { invited = invited.filter((i) => i.mail !== mail) })
export const wrote = (id: string, words: string) => change(() => { asked.set(id, { at: NOW, words }) })

/* A small cinema with three rooms, what it shows tonight, and who has a ticket. All made up */
export type FilmId = "bus" | "tide" | "garden"
export const FILMS: Record<FilmId, { title: string; say: string; minutes: number; from: string; age: string }> = {
  bus: { title: "Night Bus 9", say: "The last round of the night, and one passenger who won't get off.", minutes: 96, from: "Portugal, 2025", age: "12 and over" },
  tide: { title: "Low Tide", say: "Twice a day the sea leaves. One morning it doesn't come back.", minutes: 104, from: "Ireland, 2024", age: "Everyone" },
  garden: { title: "The Long Garden", say: "Two neighbors, one hedge and forty years of not talking.", minutes: 88, from: "Italy, 2025", age: "Everyone" },
}
export const ROOMS = { one: { name: "Room One", rows: 6 }, two: { name: "Room Two", rows: 5 }, attic: { name: "The Attic", rows: 4 } }
export type RoomId = keyof typeof ROOMS
export const SEATS = 8, PRICE = 9
export const rowName = (row: number) => "ABCDEF"[row]

/* One order: a name, its seats, and whether they're already in the room */
export type Order = { code: string; name: string; seats: string[]; here: boolean }
export type Showing = { id: string; film: FilmId; room: RoomId; time: string; soon?: string; orders: Order[] }

const NAMES = ["Ida Holm", "Tomas Reyes", "Grace Okafor", "Milan Petrov", "Ruth Adler", "Jun Mori", "Ella Quinn", "Sami Aziz", "Clara Voss", "Ben Doyle", "Nadia Farah", "Oskar Lind", "Priya Nair", "Leo Marchetti", "Hana Sato", "Felix Braun", "Amara Diallo", "Peter Novak", "Lucy Chen", "Hugo Santos", "Vera Kolar", "Dan Whitlock", "Inez Moreau", "Karl Jensen"]
/* The middle of the back rows goes first, as in any cinema. Two of three come in pairs */
function fill(rows: number, seats: number, here: number, start: number): Order[] {
  const wanted = Array.from({ length: rows }, (_, i) => rows - 1 - i).flatMap((row) => [3, 1, 5, 7].map((first) => ({ row, first, cost: (rows - 1 - row) * 1.3 + Math.abs(first - 3.500) + ((row * 7 + first * 5 + start) % 4) }))).sort((a, b) => a.cost - b.cost)
  const orders: Order[] = []
  let sold = 0
  for (const { row, first } of wanted) {
    if (sold >= seats) break
    const n = orders.length + start, size = Math.min(first === 7 ? 1 : n % 3 === 1 ? 1 : 2, seats - sold), names = Array.from({ length: size }, (_, i) => `${rowName(row)}${first + i + (first === 7 ? 1 : 0)}`)
    orders.push({ code: ["B7K2", "M4TQ", "R9XA", "H2LP", "W6ND", "C8VE", "T3JS", "K5YG"][n % 8] + (n > 7 ? String.fromCharCode(64 + (n >> 3)) : ""), name: NAMES[n % NAMES.length], seats: names, here: false })
    sold += size
  }
  let inside = 0
  for (const order of orders) { if (inside >= here) break; if ((orders.indexOf(order) + start) % 5 === 4) continue; order.here = true; inside += order.seats.length }
  return orders
}
export const TONIGHT: Showing[] = [
  { id: "bus-1830", film: "bus", room: "one", time: "18:30", soon: "Starts in 12 minutes", orders: fill(6, 33, 21, 0) },
  { id: "garden-1900", film: "garden", room: "attic", time: "19:00", orders: fill(4, 24, 3, 7) },
  { id: "tide-2000", film: "tide", room: "two", time: "20:00", orders: fill(5, 13, 0, 11) },
  { id: "bus-2045", film: "bus", room: "one", time: "20:45", orders: fill(6, 19, 0, 3) },
]
export type Planned = { id: string; day: string; time: string; film: FilmId; room: RoomId; sold: number; state: "sale" | "draft" | "full" }
export const WEEK: Planned[] = [
  { id: "p1", day: "Wednesday", time: "18:00", film: "garden", room: "attic", sold: 32, state: "full" },
  { id: "p2", day: "Wednesday", time: "20:30", film: "tide", room: "one", sold: 22, state: "sale" },
  { id: "p3", day: "Thursday", time: "19:00", film: "bus", room: "one", sold: 17, state: "sale" },
  { id: "p4", day: "Friday", time: "18:30", film: "bus", room: "one", sold: 41, state: "sale" },
  { id: "p5", day: "Friday", time: "21:00", film: "tide", room: "two", sold: 9, state: "sale" },
  { id: "p6", day: "Saturday", time: "16:00", film: "garden", room: "two", sold: 0, state: "draft" },
  { id: "p7", day: "Saturday", time: "20:00", film: "bus", room: "one", sold: 0, state: "draft" },
]
export const seatsIn = (room: RoomId) => ROOMS[room].rows * SEATS
export const soldIn = (orders: Order[]) => orders.reduce((n, o) => n + o.seats.length, 0)
export const insideOf = (orders: Order[]) => orders.reduce((n, o) => n + (o.here ? o.seats.length : 0), 0)
/* ["C4", "C5"] is "Row C, 4 and 5" */
export function seatWords(seats: string[]) {
  const rows = [...new Set(seats.map((s) => s[0]))].sort()
  return rows.map((row) => { const n = seats.filter((s) => s[0] === row).map((s) => s.slice(1)).sort(); return `Row ${row}, ${n.length > 1 ? n.slice(0, -1).join(", ") + " and " : ""}${n.at(-1)}` }).join("; ")
}

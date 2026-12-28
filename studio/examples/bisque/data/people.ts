/* Everybody at Bisque. All of them are made up. Money is in euros, and it's January 2027 */
export type Person = { id: string; name: string; mail: string }
export const STAFF: Record<"ines" | "nora" | "teo", Person> = {
  ines: { id: "ines", name: "Ines Duarte", mail: "ines@bisque.example" }, nora: { id: "nora", name: "Nora Vidal", mail: "nora@bisque.example" }, teo: { id: "teo", name: "Teo Marsh", mail: "teo@bisque.example" },
}
/* paid: this month. late: the card was refused. clay: kilos taken this month, and 10 are in the price */
export type Member = Person & { since: string; paid: boolean; clay: number; wheels: number; note?: string }
export const MONTHLY = 95, CLAY_INCLUDED = 10, CLAY_PRICE = 3, MEMBERS = 64, WHEELS_A_WEEK = 4
const member = (id: string, name: string, since: string, clay: number, wheels: number, paid = true, note?: string): Member => ({ id, name, mail: `${id}@example.com`, since, clay, wheels, paid, note })
export const PEOPLE: Member[] = [
  member("juno", "Juno Hale", "2026-10-06", 8.5, 1), member("amara", "Amara Osei", "2025-03-11", 14, 4), member("tomas", "Tomas Lindqvist", "2024-09-02", 6, 1), member("mei", "Mei Tanaka", "2026-02-17", 11, 3),
  member("rosa", "Rosa Ferreira", "2025-11-04", 9, 2), member("samir", "Samir Haddad", "2026-05-20", 17.5, 4), member("hanna", "Hanna Köhler", "2025-06-01", 4, 1), member("leo", "Leo Brandt", "2026-09-15", 7, 2, false, "The card was refused on 1 January"),
  member("pavel", "Pavel Novotný", "2024-04-09", 10, 2), member("zoe", "Zoe Marchetti", "2026-11-24", 5.5, 3), member("bea", "Bea Whitlock-Montgomery", "2025-01-14", 12, 2), member("omar", "Omar Rahimi", "2026-07-07", 9.5, 3),
  member("ivan", "Ivan Petrov", "2025-08-19", 0, 0, false, "Hasn't been here since November"), member("clara", "Clara Nygaard", "2026-01-13", 2, 0), member("marta", "Marta Silva", "2025-10-28", 3, 1),
]
export const personOf = (id: string): Person => PEOPLE.find((p) => p.id === id) ?? STAFF[id as keyof typeof STAFF] ?? PEOPLE[0]
export const firstName = (id: string) => personOf(id).name.split(" ")[0]
export const initials = (name: string) => name.split(/[ -]/).map((w) => w[0]).slice(0, 2).join("")

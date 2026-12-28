/* Ten wheels, six times a day, closed on Mondays. Each line of a day is how many wheels are still free at 9, 11, 13, 15, 17 and 19 */
export const WHEELS = 10, SLOTS = [9, 11, 13, 15, 17, 19] as const
export const CANCEL_HOURS = 4
export type Day = { id: string; date: string; free: number[]; closed?: true }
export const WEEK: Day[] = [
  { id: "thu", date: "2027-01-14", free: [3, 1, 4, 5, 0, 0] }, { id: "fri", date: "2027-01-15", free: [7, 6, 5, 4, 1, 2] }, { id: "sat", date: "2027-01-16", free: [0, 0, 0, 0, 0, 0] }, { id: "sun", date: "2027-01-17", free: [2, 0, 0, 1, 3, 6] },
  { id: "mon", date: "2027-01-18", free: [], closed: true }, { id: "tue", date: "2027-01-19", free: [9, 8, 8, 6, 2, 1] }, { id: "wed", date: "2027-01-20", free: [8, 9, 7, 6, 3, 0] },
]
/* Juno's: the wheel's number, and when. waits: how many are in front of them for a free wheel */
export type Booking = { id: string; date: string; hour: number; wheel: number }
export const MINE: Booking[] = [{ id: "b1", date: "2027-01-15", hour: 17, wheel: 4 }, { id: "b2", date: "2027-01-20", hour: 17, wheel: 7 }]
export const WAITING = { date: "2027-01-16", hour: 11, before: 2 }

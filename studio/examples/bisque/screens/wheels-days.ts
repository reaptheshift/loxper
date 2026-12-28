/* What the week of the wheels says when somebody asks it: which are free, which is mine, how long I can still change my mind */
import { PEOPLE } from "@/data/people"
import { NOW } from "@/data/pots"
import { CANCEL_HOURS, MINE, SLOTS, WAITING, WEEK, WHEELS, type Booking, type Day } from "@/data/wheels"
import { onDay, time } from "@/data/when"

const HOUR = 3600e3, now = +new Date(NOW)
export type Slot = { date: string; hour: number }
export const same = (a: Slot, b: Slot) => a.date === b.date && a.hour === b.hour
export const startOf = ({ date, hour }: Slot) => new Date(`${date}T${String(hour).padStart(2, "0")}:00`)
export const clock = (hour: number) => `${hour}:00`
/* 13:00 tomorrow, 7:00 on Saturday */
export const at = (when: Date) => `${time(when)} ${onDay(when)}`
/* Until four hours before somebody can give a wheel back. After that nothing changes any more, for whoever has it and whoever waits */
export const lastChange = (s: Slot) => new Date(+startOf(s) - CANCEL_HOURS * HOUR)
export const canChange = (s: Slot) => +lastChange(s) > now
/* 20 minutes, 2 hours */
export function startsIn(s: Slot) {
  const minutes = Math.round((+startOf(s) - now) / 60e3), hours = Math.round(minutes / 60)
  return minutes < 60 ? `${minutes} minutes` : `${hours} ${hours === 1 ? "hour" : "hours"}`
}
export const hoursOf = (day: Day) => (day.closed ? [] : SLOTS.filter((hour) => +startOf({ date: day.date, hour }) > now))
export const comes = (bookings: Booking[]) => bookings.filter((b) => +startOf(b) + 2 * HOUR > now).sort((a, b) => +startOf(a) - +startOf(b))
export const mineAt = (s: Slot, bookings: Booking[]) => bookings.find((b) => same(b, s))
const count = (list: Slot[], s: Slot) => list.filter((b) => same(b, s)).length
export const freeAt = (s: Slot, bookings: Booking[]) => Math.max(0, (WEEK.find((d) => d.date === s.date)?.free[SLOTS.indexOf(s.hour as (typeof SLOTS)[number])] ?? 0) + count(MINE, s) - count(bookings, s))
export const freeOn = (day: Day, bookings: Booking[]) => hoursOf(day).reduce((n, hour) => n + freeAt({ date: day.date, hour }, bookings), 0)

/* The ten of them at one hour. Always the same ones are taken, and the wheel that was mine is the first to be free again */
export function roomAt(s: Slot, bookings: Booking[]): ("free" | "taken" | "mine")[] {
  const my = mineAt(s, bookings)?.wheel, was = mineAt(s, MINE)?.wheel, seed = +s.date.slice(-2) * 7 + s.hour, taken = WHEELS - freeAt(s, bookings) - (my ? 1 : 0)
  const order = Array.from({ length: WHEELS }, (_, i) => i + 1).filter((w) => w !== my).sort((a, b) => (a === was ? 1 : b === was ? -1 : ((a * 37 + seed * a) % 11) - ((b * 37 + seed * b) % 11) || a - b)), gone = new Set(order.slice(0, Math.max(0, taken)))
  return Array.from({ length: WHEELS }, (_, i) => (i + 1 === my ? "mine" : gone.has(i + 1) ? "taken" : "free"))
}
export const wheelFor = (s: Slot, bookings: Booking[]) => roomAt(s, bookings).indexOf("free") + 1

/* How many others wait for a wheel at that hour */
const LINES: Record<string, Record<number, number>> = { "2027-01-14": { 17: 1 }, "2027-01-16": { 9: 1, 11: WAITING.before, 13: 4, 15: 5, 17: 3 }, "2027-01-17": { 13: 2 } }
export const lineAt = (s: Slot) => LINES[s.date]?.[s.hour] ?? 0

/* Four a week, and a week starts on Monday. data/people knows how many Juno has this week, also the one that's over */
const monday = (when: string) => { const d = new Date(when), back = (d.getDay() + 6) % 7; return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back).toDateString() }
export const thisWeek = (date: string) => monday(`${date}T12:00`) === monday(NOW)
export function usedIn(date: string, bookings: Booking[], who: string) {
  const week = (list: Booking[]) => list.filter((b) => monday(`${b.date}T12:00`) === monday(`${date}T12:00`)).length
  return week(bookings) + (thisWeek(date) ? Math.max(0, (PEOPLE.find((p) => p.id === who)?.wheels ?? 0) - week(MINE)) : 0)
}

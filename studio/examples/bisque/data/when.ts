/* Days and times the way people in the studio say them. Everything is counted from the same moment */
import { NOW } from "./pots"

const DAY = 86400e3, midnight = (d: Date) => +new Date(d.getFullYear(), d.getMonth(), d.getDate())
const as = (options: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat("en-GB", options); return (d: Date) => f.format(d) }
const weekday = as({ weekday: "long" }), date = as({ day: "numeric", month: "long" })
type When = string | Date
export const time = (when: When) => { const d = new Date(when); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}` }
/* today, tomorrow, Sunday, 26 January */
export function day(when: When) {
  const d = new Date(when), away = Math.round((midnight(d) - midnight(new Date(NOW))) / DAY)
  return away === 0 ? "today" : away === 1 ? "tomorrow" : away === -1 ? "yesterday" : away > 1 && away < 7 ? weekday(d) : date(d)
}
export const onDay = (when: When) => { const said = day(when); return /^(today|tomorrow|yesterday)$/.test(said) ? said : `on ${said}` }
/* "tomorrow at 8:00", and "2:00 tonight" for the hours people still call today */
export const at = (when: When) => `${day(when)} at ${time(when)}`
export const atNight = (when: Date) => (when.getHours() < 5 && day(when) === "tomorrow" ? `${time(when)} tonight` : at(when))
export const dateOf = (when: When) => date(new Date(when))
export const daysBetween = (from: When, to: When = NOW) => Math.round((midnight(new Date(to)) - midnight(new Date(from))) / DAY)
export const big = (words: string) => words[0].toUpperCase() + words.slice(1)

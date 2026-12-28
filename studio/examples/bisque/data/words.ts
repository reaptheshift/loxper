/* Numbers and money the way people say them. One place, so nobody writes €3 on one page and €3.00 on another */
import { big } from "./when"

const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]
/* five, five pots, one pot, 11 pots. Many: the same at the start of a sentence */
export const many = (n: number, what?: string) => `${COUNT[n] ?? n}${what ? ` ${what}${n === 1 ? "" : "s"}` : ""}`
export const Many = (n: number, what?: string) => big(many(n, what))
/* 5 pots: with a numeral, for the tablet on the wall, where it's read from far away */
export const count = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`
export const euros = (n: number) => `€${n.toLocaleString("en-GB", Number.isInteger(n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const degrees = (n: number) => `${n.toLocaleString("en-GB")}\u00a0°C`

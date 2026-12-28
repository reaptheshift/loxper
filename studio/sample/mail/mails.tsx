/* Every email Stalls sends, with its real words */
import type { Mail, OtherMail } from "@/mail/inbox"
import { FilmPicture } from "@/drawings/films"
import { Logo } from "@/drawings/icons"

const stalls = { from: "Stalls", face: <Logo className="w-6" />, sender: "Stalls", sign: <Logo /> }
export const MAILS: Record<string, Mail> = {
  ticket: { id: "mail", ...stalls, at: "17:04", subject: "Your ticket for Night Bus 9", title: "Row E, seats 6 and 7 are yours", drawing: <FilmPicture film="bus" wide />, height: 250, alt: "Night Bus 9", text: "Night Bus 9, tonight at 20:45 in Room One. Doors open half an hour before, up the stairs and on the left.", button: ["Open your ticket", "ticket"], small: "Can't come? You can give it back until an hour before the film.", address: "The button doesn't work? Open this address:" },
  back: { id: "mail/back", ...stalls, at: "17:32", subject: "Your ticket is given back", title: "Maybe another evening", text: "Your seats for Night Bus 9 are free again, and £18 is on its way to your card. It takes two or three days.", button: ["See what's on", "now"] },
}
export const BOX: { address: string; mails: (Mail | OtherMail)[] } = {
  address: "nora@example.com",
  mails: [MAILS.back, MAILS.ticket, ["Ida Holm", "Tonight?", "I'm buying the popcorn if you get the seats.", "16:41"], ["The library", "Two books are due on Friday", "You can keep them for two more weeks online.", "12:10"], ["Mum", "Sunday lunch", "Your brother is coming too, so be on time.", "9:26"], ["Bike shop", "It's ready", "New brakes and a new chain. We're open until six.", "Mon"]],
}

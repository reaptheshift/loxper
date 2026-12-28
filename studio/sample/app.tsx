/* Stalls: every screen by its address. studio.json says what they're called and what leads where */
import { Inbox } from "@/mail/inbox"
import { BOX, MAILS } from "@/mail/mails"
import { Door } from "@/screens/door"
import { Help, NotHere } from "@/screens/help"
import { GivingBack, MyTicket, NoTicket } from "@/screens/my-ticket"
import { Pay } from "@/screens/pay"
import { AddingShowing, Programme } from "@/screens/programme"
import { ChooseSeats } from "@/screens/seats"
import { NothingTonight, Tonight } from "@/screens/tonight"
import { WhatsOn } from "@/screens/whats-on"
import info from "@/studio.json"

const WORDS = { inbox: "Inbox", sent: "Sent", drafts: "Drafts", bin: "Bin", to: "to" }
const Email = ({ args: [id] }: { args: string[] }) => <Inbox mail={MAILS[id] ?? MAILS.ticket} box={BOX.address} words={WORDS} mails={BOX.mails} />

export const screens = {
  now: WhatsOn, seats: ChooseSeats, pay: Pay, ticket: MyTicket, "give-back": GivingBack, "no-ticket": NoTicket, mail: Email, help: Help,
  tonight: Tonight, door: Door, programme: Programme, adding: AddingShowing, "day-off": NothingTonight, lost: NotHere,
}
export * as guide from "@/guide"
export { info }

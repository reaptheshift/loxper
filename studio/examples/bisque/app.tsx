/* Bisque: every screen by its address. studio.json says what they're called and what leads where */
import { Inbox } from "@/mail/inbox"
import { BOX, MAILS } from "@/mail/mails"
import { AtHome } from "@/screens/at-home"
import { First } from "@/screens/first"
import { Glaze } from "@/screens/glaze"
import { MemberKiln } from "@/screens/kiln"
import { Kilns } from "@/screens/kilns"
import { Load } from "@/screens/load"
import { NotHere } from "@/screens/lost"
import { Me } from "@/screens/me"
import { Members, OneMember } from "@/screens/members"
import { NewPot } from "@/screens/new-pot"
import { OnePot } from "@/screens/pot"
import { MyPots } from "@/screens/shelf"
import { SignIn } from "@/screens/sign-in"
import { NewTag } from "@/screens/tag"
import { Unclaimed } from "@/screens/unclaimed"
import { Broke, Unload } from "@/screens/unload"
import { Wheels } from "@/screens/wheels"
import info from "@/studio.json"

const WORDS = { inbox: "Inbox", sent: "Sent", drafts: "Drafts", bin: "Bin", to: "to" }
const Email = ({ args: [id] }: { args: string[] }) => <Inbox mail={MAILS[id] ?? MAILS.ready} box={BOX.address} words={WORDS} mails={BOX.mails} />

export const screens = {
  shelf: MyPots, "new-pot": NewPot, tag: NewTag, pot: OnePot, glaze: Glaze, "at-home": AtHome,
  "sign-in": SignIn, first: First, wheels: Wheels, kiln: MemberKiln, me: Me,
  kilns: Kilns, load: Load, unload: Unload, broke: Broke,
  members: Members, member: OneMember, unclaimed: Unclaimed,
  mail: Email, lost: NotHere,
}
export * as guide from "@/guide"
export { info }

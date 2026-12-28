/* What the parts in the style guide say. An app brings its own words, in its own language, as guide.words in app.tsx; what it leaves out
   comes from here */
import type * as React from "react"
import type { BadgeKind } from "./small"

export const WORDS = {
  brand: "Harbor" as React.ReactNode,
  links: ["Home", "Orders", "Help"],
  people: ["Mila Novak", "Jonas Weber", "Ana Costa", "Omar Haddad", "Li Wei"],
  faces: [] as string[],
  main: "Continue", other: "See all", add: "Add someone", off: "Send", save: "Save", again: "Send again",
  sizes: { big: "Good morning", h1: "Orders for today", h2: "Waiting for you", h3: "Six bread rolls", h4: "What you need", h5: "How it's delivered", h6: "Works in the shop", text: "Everything you ordered is packed and on its way to you.", small: "Last seen three days ago", tiny: "Waiting" } as Record<string, string>,
  text: ["Everything you ordered is packed and on its way. We'll send you a message when it's an hour away, so you know when to be at home.", "This is what less important words look like.", "And this is the smallest text, for example a time: 7:20"],
  link: "Forgot your password?",
  field: { name: "Name", value: "Mila Novak", mail: "Email", hint: "name@example.com", title: "Title", wrong: "Write a title first." },
  note: { name: "Your note", value: "Please leave it with the neighbor if I'm not at home." },
  choice: { name: "When?", list: ["Today", "Tomorrow", "Next week", "I'll pick it up"] },
  ticks: ["The address is right", "Somebody is at home"], when: ["At once", "A few days later", "On a day I choose"], switches: ["Shown to everyone", "Asks for a signature"],
  file: { title: "Add a picture", note: "Drop it here or choose it, up to 25 MB" },
  tabs: ["About", "Files", "Messages"],
  card: { over: "The corner shop", name: "Six bread rolls", text: "Baked this morning. Next: collect them by ten" },
  table: { heads: ["Who", "Ordered", "State"], rows: ["Six bread rolls", "A birthday cake", "Two loaves", "Coffee and a roll"] },
  tags: [["Draft", "secondary"], ["Waiting", "info"], ["Done", "success"], ["Sent back", "warning"]] as [string, BadgeKind][],
  progress: { done: 14, all: 24, text: "14 of 24" },
  questions: [["How do I sign in?", "Open the email you got and press the button. You choose a password and you're in."], ["How long is it kept?", "For as long as you have an account. You can come back to it whenever you like."], ["Can I change my mind?", "Yes, until it's packed. After that, write to us."]],
  empty: { title: "Nothing here yet", text: "Your first order shows up here the moment you send it.", button: "Order something" },
  toast: { text: "It's saved.", undo: "Undo" },
  sure: { title: "Cancel this order?", text: "Nobody starts packing it, and you get your money back.", yes: "Cancel it", no: "Keep it" },
  panel: { rows: [["Next step", "It's being packed"], ["Payment", "Paid by card"]] },
  tip: "Play it", chosen: "chosen",
  long: ["Everything you ordered is packed and on its way to you. We'll send you a message when it's an hour away.", "If you aren't at home, the driver leaves it with a neighbor and writes down whose name is on the door.", "You can still change the address until the parcel leaves our house. After that, call the driver.", "When it arrives, open it at once. If something is broken, take a picture of it."],
}
export type Words = typeof WORDS
/* What app.tsx may export as guide */
export type AppGuide = {
  words?: Partial<Words>
  /* Parts drawn in the app's own way, by their id in the style guide */
  show?: Record<string, React.ComponentType>
  /* Small samples of the app's own choices for Studio's panel, by the key of the choice */
  samples?: Record<string, React.ReactNode>
  icons?: React.ComponentType[]
  footPicture?: React.ReactNode
}
export const wordsOf = (guide?: AppGuide): Words => ({ ...WORDS, ...guide?.words })

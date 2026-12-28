/* The three emails Bisque sends, with their real words. Each says when, because that's what people would ask next */
import type { Mail, OtherMail } from "@/mail/inbox"
import { POTS } from "@/data/pots"
import { Logo } from "@/drawings/icons"
import { ShelfPicture } from "./mails-pictures"

const pot = (id: string) => POTS.find((p) => p.id === id)!
const bisque = { from: "Bisque", face: <Logo className="w-7" />, sender: "Bisque", sign: <Logo />, height: 220, address: "The button doesn't work? Open this address:" }
export const MAILS: Record<string, Mail> = {
  ready: {
    id: "mail", ...bisque, at: "Sun", subject: "OWL 7 is ready to glaze", title: "Your bowl is ready to glaze",
    drawing: <ShelfPicture pot={pot("owl-7")} sign="B" signX={36} x={352} scale={1.12} tiles={["night", "pond", "milk", "yolk"]} />, alt: "A pink bowl on shelf B, under four glaze tiles",
    text: "OWL 7 had its first fire. It's pink, it drinks water, and it waits for you on shelf B. The next glaze firing is on Tuesday evening: glaze it before that, and it's out on Thursday.",
    button: ["Pick a glaze", "glaze/owl-7"], small: "Wipe the foot when you're done. Melted glaze is glue.",
  },
  out: {
    id: "mail/out", ...bisque, at: "9:50", subject: "Your mug is out. Shelf C", title: "Your mug is out",
    drawing: <ShelfPicture pot={{ ...pot("hare-31"), stage: "out" }} sign="C" signX={318} x={136} scale={1.72} />, alt: "A deep blue mug on shelf C",
    text: "HARE 31 is on shelf C, by the door, and it's still a little warm. It took 23 days and two fires.",
    button: ["Have a look at it", "pot/hare-31"], small: "It can stay there for six weeks, until 25 February. After that it goes to the charity table.",
  },
  broke: {
    id: "mail/broke", ...bisque, at: "9:58", subject: "SNAIL 9 broke in the kiln", title: "Your jug broke in the kiln",
    drawing: <ShelfPicture pot={pot("snail-9")} x={260} scale={1.22} />, alt: "A yellow jug with a crack from the rim down",
    text: "We're sorry. SNAIL 9 cracked in its last firing. Nora opened Pip this morning, and writes:",
    quote: pot("snail-9").note, button: ["See what happened", "pot/snail-9"], small: "The pieces are on shelf C. Keep them, or let us throw them away.",
  },
}
export const BOX: { address: string; mails: (Mail | OtherMail)[] } = {
  address: "juno@example.com",
  mails: [MAILS.broke, MAILS.out, ["The library", "Two books are due on Friday", "You can keep them for two more weeks online.", "8:12"], ["Mum", "Is that a mug or a vase?", "I put flowers in it, I hope that's all right.", "Wed"], MAILS.ready],
}

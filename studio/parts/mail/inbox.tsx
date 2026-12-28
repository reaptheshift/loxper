/* An email where people really see it: in their inbox. The mail program is nobody's in particular, gray and in plain letters, so it's
   never taken for the app. Only Studio shows it; what goes into the project is the letter */
import * as React from "react"
import { BinIcon, DraftsIcon, InboxIcon, SentIcon } from "@/mail/icons"
import { letter, PICTURE_WIDTH, valuesHere, type LetterText, type Picture } from "@/mail/letter"
import { pictureOf } from "@/mail/picture"
import { Button } from "@/components/ui/button"
import { useLook } from "@/lib/studio"
import { cn } from "@/lib/utils"

/* sign: the sender's logo, as a drawing. picture: a drawing on the look's tint, or a photo */
export type Mail = LetterText & { id: string; from: string; face: React.ReactNode; at: string; subject: string; sender: string; sign: React.ReactNode; drawing?: React.ReactNode; photo?: string; alt?: string; height?: number; quoteFace?: string }
/* What else is in the box, so the email stands among others */
export type OtherMail = [from: string, subject: string, first: string, at: string]
export type Words = { inbox: string; sent: string; drafts: string; bin: string; to: string }

export function Inbox({ mail, mails, box, words }: { mail: Mail; mails: (Mail | OtherMail)[]; box: string; words: Words }) {
  return (
    <main className="mail-program">
      <aside><p>{box}</p>{([[InboxIcon, words.inbox, mails.length], [SentIcon, words.sent], [DraftsIcon, words.drafts], [BinIcon, words.bin]] as const).map(([Icon, name, count], i) => <span key={name} data-on={!i || undefined}><Icon />{name}<i>{count}</i></span>)}</aside>
      <section className="mail-list"><h2>{words.inbox}</h2>{mails.map((m) => (Array.isArray(m) ? <Row key={m[1]} from={m[0]} subject={m[1]} first={m[2]} at={m[3]} face={<span className="mail-face">{m[0][0]}</span>} /> : <Row key={m.id} on={m === mail} route={m.id} from={m.from.split(",")[0]} subject={m.subject} first={m.text} at={m.at} face={<span className="mail-face">{m.face}</span>} />))}</section>
      <section className="mail-open">
        <header><h2>{mail.subject}</h2><div><span className="mail-face">{mail.face}</span><p><b>{mail.from}</b><span>{words.to} {box}</span></p><time>{mail.at}</time></div></header>
        <Letter mail={mail} />
      </section>
    </main>
  )
}
function Row({ from, subject, first, at, face, route, on }: { from: string; subject: string; first: string; at: string; face: React.ReactNode; route?: string; on?: boolean }) {
  const inner = <>{face}<span><b>{from}<i>{at}</i></b><b>{subject}</b><small>{first}</small></span></>
  return route ? <a href={`#/${route}`} aria-current={on || undefined}>{inner}</a> : <div>{inner}</div>
}

/* The letter's pictures are drawn first, out of sight, in the look of this moment. Then the letter is written around them */
export function Letter({ mail, className }: { mail: Mail; className?: string }) {
  const look = useLook(), drawn = React.useRef<HTMLDivElement>(null), [html, setHtml] = React.useState("")
  React.useLayoutEffect(() => {
    const value = valuesHere(), at = (name: string) => drawn.current!.querySelector<SVGSVGElement>(`[data-is=${name}] svg`), words = getComputedStyle(drawn.current!.querySelector("[data-slot=button]")!)
    const picture = at("picture"), height = mail.height ?? 200, wide: Picture | undefined = mail.photo ? { src: mail.photo, width: PICTURE_WIDTH, height, alt: mail.alt ?? "" } : picture ? { src: pictureOf(picture, PICTURE_WIDTH, height, value("tint"), { over: 24 }), width: PICTURE_WIDTH, height, alt: mail.alt ?? "" } : undefined
    setHtml(letter({ ...mail, sign: { src: pictureOf(at("sign")!, 36, 36), width: 36, height: 36, alt: "" }, picture: wide, face: mail.quoteFace ? { src: mail.quoteFace, width: 40, height: 40, alt: "" } : undefined, buttonSize: parseFloat(words.fontSize), buttonColor: words.color }, value))
  }, [mail, look])
  return (
    <>
      <div ref={drawn} aria-hidden="true" className="invisible absolute size-0 overflow-hidden"><span data-is="sign">{mail.sign}</span><span data-is="picture">{mail.drawing}</span><Button tabIndex={-1}>{mail.button[0]}</Button></div>
      <article data-name="The email" className={cn("mail-letter", className)} dangerouslySetInnerHTML={{ __html: html }} />
    </>
  )
}

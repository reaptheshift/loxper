/* Signing in is coming through the door. An email is enough: the link in it opens the door, and this page lets people in by itself, also
   when they open the link on another phone. It never says whether an address belongs to somebody */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { STAFF } from "@/data/people"
import { go, say, to } from "@/lib/studio"
import { Door } from "./sign-in-door"

const MINUTES = 15
const wrongWith = (mail: string) => (!mail ? "Write your email first" : !mail.includes("@") ? "The @ is missing" : !/^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$/.test(mail) ? "Something is missing after the @, like in .com" : "")
/* Who has just asked for a link, for the page after the button. Opened by its address, that page waits */
let asked = ""
export function SignIn({ args: [page] }: { args: string[] }) {
  const sent = page === "sent", [mail, setMail] = React.useState(asked || (sent ? "juno@example.com" : "")), [opens, setOpens] = React.useState(false), [error, setError] = React.useState(""), [is, setIs] = React.useState<"writes" | "sends" | "failed">("writes"), field = React.useRef<HTMLInputElement>(null), head = React.useRef<HTMLHeadingElement>(null)
  /* A screen reader hears what has changed, and the door opens. In the design somebody opens the link two seconds later */
  React.useEffect(() => {
    if (!sent) return
    head.current?.focus()
    const door = window.setTimeout(() => setOpens(true), 60), link = asked ? window.setTimeout(() => { asked = ""; go("first") }, 2600) : 0
    return () => { clearTimeout(door); clearTimeout(link) }
  }, [sent])
  const send = () => {
    const clean = mail.trim(), wrong = wrongWith(clean)
    if (is === "sends") return
    setMail(clean); setError(wrong)
    if (wrong) return field.current?.focus()
    setIs("sends")
    window.setTimeout(() => { if (!navigator.onLine) return setIs("failed"); asked = clean; go("sign-in/sent") }, 400)
  }
  return (
    <main className="grid min-h-screen grid-cols-[minmax(0,1fr)_minmax(0,1fr)] max-md:grid-cols-1 max-md:grid-rows-[auto_1fr]">
      <div className="relative grid justify-items-center overflow-hidden bg-secondary max-md:h-76">
        <span className="absolute inset-x-0 bottom-0 h-[7vh] bg-plank max-md:hidden" />
        <Door open={opens} says={["Open today", "until 21:00"]} className="mb-[7vh] h-[min(80vh,80vw)] self-end max-md:-mt-5 max-md:mb-0 max-md:h-124 max-md:self-start" />
      </div>
      <div className="grid content-center px-10 py-12 max-md:content-start max-md:px-4 max-md:pt-8">
        <div className="mx-auto w-full max-w-105">
          {sent ? (
            <div>
              <h1 ref={head} tabIndex={-1} className="outline-none">Look in your email</h1>
              <p className="mt-3">If <b className="font-semibold break-words">{mail}</b> belongs to a member, a link is there now. Open it within {MINUTES} minutes, on any phone or computer, and this door opens too.</p>
              <div className="mt-7 flex flex-wrap gap-4 max-md:grid"><Button variant="secondary" onClick={() => { asked = ""; say("We sent a new link. The old one doesn't work any more.") }}>Send it again</Button><Button variant="secondary" className="px-3 font-medium" {...to("sign-in")}>Use another email</Button></div>
            </div>
          ) : (
            <form noValidate onSubmit={(e) => { e.preventDefault(); send() }}>
              <h1>Come in</h1>
              <p className="mt-3 text-muted-foreground">We send you a link, and it opens the door. There's no password to remember.</p>
              <Field className="mt-7">
                <span className="flex flex-wrap items-baseline justify-between gap-x-4"><FieldLabel htmlFor="mail">Email</FieldLabel>{error && <span id="mail-wrong" role="alert" className="text-sm font-medium text-destructive">{error}</span>}</span>
                <Input ref={field} id="mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@example.com" value={mail} aria-invalid={!!error || undefined} aria-describedby={error ? "mail-wrong" : undefined} onChange={(e) => { setMail(e.target.value); if (error) setError(wrongWith(e.target.value.trim())) }} onBlur={() => { const clean = mail.trim(); setMail(clean); if (clean) setError(wrongWith(clean)) }} />
              </Field>
              {is === "failed" && <p role="alert" className="mt-4 rounded-row bg-warning-soft px-5 py-4 text-warning">You're offline, so the link wasn't sent. Your email is still here.</p>}
              <Button type="submit" data-go="sign-in/sent" data-working={is === "sends" || undefined} aria-busy={is === "sends" || undefined} className="mt-5 max-md:w-full">{is === "failed" ? "Try again" : "Send me the link"}</Button>
              <FieldDescription className="mt-8">Not a member yet? <a data-slot="link" data-ui-check="inline-link" href={`mailto:${STAFF.ines.mail}`} className="font-medium text-link underline underline-offset-3">Write to Ines</a></FieldDescription>
            </form>
          )}
        </div>
      </div>
    </main>
  )
}

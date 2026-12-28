/* What people ask before they come, and a page that isn't there */
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Room } from "@/drawings/room"
import { to } from "@/lib/studio"
import { GuestPage, PageHead } from "@/pieces/bars"

export const QUESTIONS = [
  ["Can I give my ticket back?", "Yes, until an hour before the film. Open your ticket, press “Give it back”, and the money is on your card in two or three days."],
  ["I lost the email", "Tell us your name at the door. It's on the list next to your seats."],
  ["Can I come late?", "We keep your seats for the first twenty minutes. After that we close the door, so nobody has to stand up in the dark."],
  ["Is there a lift?", "Yes, to Room One and Room Two. The Attic is up a narrow staircase, and we're sorry about that."],
  ["Can I bring my own food?", "Bring whatever doesn't rustle."],
]
export function Help() {
  return (
    <GuestPage className="max-w-190">
      <PageHead title="Before you come" />
      <Accordion type="single" collapsible defaultValue="0">{QUESTIONS.map(([q, a], i) => <AccordionItem key={q} value={String(i)}><AccordionTrigger>{q}</AccordionTrigger><AccordionContent>{a}</AccordionContent></AccordionItem>)}</Accordion>
      <p className="mt-8">Something else? Call the box office from six o'clock on: <b className="font-semibold">01632 960 118</b></p>
    </GuestPage>
  )
}
export function NotHere() {
  return (
    <GuestPage>
      <Empty><EmptyHeader><EmptyMedia><Room room="attic" orders={[{ code: "", name: "", seats: ["C3"], here: true }]} className="w-90 max-w-full overflow-hidden! rounded-card bg-house" /></EmptyMedia><EmptyTitle>There's nothing on this screen</EmptyTitle><EmptyDescription>The page you're looking for was moved, or it never was here.</EmptyDescription></EmptyHeader><EmptyContent><Button {...to("now")}>See what's on tonight</Button></EmptyContent></Empty>
    </GuestPage>
  )
}

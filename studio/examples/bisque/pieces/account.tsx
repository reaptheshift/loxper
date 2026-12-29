/* Who's signed in, for the people who work here. The tablet by the kilns is shared, so the way out is two presses away, also on a phone */
import * as React from "react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { initials, STAFF } from "@/data/people"
import { to } from "@/lib/studio"
import { cn } from "@/lib/utils"

export function Account({ who, className }: { who: keyof typeof STAFF; className?: string }) {
  const [open, setOpen] = React.useState(false), { name, mail } = STAFF[who]
  return (
    <>
      <button type="button" data-name="Account" onClick={() => setOpen(true)} className={cn("flex min-h-12 items-center gap-3 rounded-md px-2 text-left font-medium hover:bg-secondary", className)}><Avatar size="sm"><AvatarFallback>{initials(name)}</AvatarFallback></Avatar><span>{name}<span className="sr-only">, your account</span></span></button>
      <Dialog open={open} onOpenChange={setOpen}><DialogContent>
        <DialogHeader><DialogTitle>{name}</DialogTitle><DialogDescription>Signed in as {mail}. Sign out when somebody else takes over.</DialogDescription></DialogHeader>
        <DialogFooter><Button className="min-h-14" {...to("sign-in")}>Sign out</Button><Button variant="secondary" className="min-h-14" onClick={() => setOpen(false)}>Stay</Button></DialogFooter>
      </DialogContent></Dialog>
    </>
  )
}

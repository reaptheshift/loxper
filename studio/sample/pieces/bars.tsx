/* The bar over every page: one for the people who come to see a film, one for those who work here */
import * as React from "react"
import { PageFooter } from "@/components/page-footer"
import { TopBar } from "@/components/top-bar"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Logo } from "@/drawings/icons"
import { cn } from "@/lib/utils"

const BRAND = <><Logo />Stalls</>

export function GuestPage({ at, children, className }: { at?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className="mx-auto max-w-wide">
      <TopBar brand={BRAND} home="now" links={[{ to: "now", name: "On tonight" }, { to: "ticket", name: "Your ticket" }]} at={at} />
      <main className={cn("px-10 pt-2 pb-20 max-md:px-4 max-md:pt-1", className)}>{children}</main>
      <PageFooter brand={BRAND} links={[{ to: "help", name: "Help" }]}><span className="max-md:w-full">3 Mill Lane, doors open at 18:00</span></PageFooter>
    </div>
  )
}
export function DeskPage({ at, children }: { at: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-wide">
      <TopBar brand={BRAND} home="tonight" links={[{ to: "tonight", name: "Tonight" }, { to: "programme", name: "Programme" }]} at={at}>
        <span className="font-medium max-md:hidden">Sam Osei</span>
        <Avatar className="max-md:hidden"><AvatarFallback>SO</AvatarFallback></Avatar>
      </TopBar>
      <main className="px-10 pt-2 pb-20 max-md:px-4 max-md:pt-1">{children}</main>
    </div>
  )
}

/* The top of a page: its name, a line about it, and what can be done there */
export function PageHead({ title, known = true, back, note, children }: { title: string; known?: boolean; back?: React.ReactNode; note?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div>{back}<h1 data-known={known || undefined}>{title}</h1>{note && <p className="mt-1 text-muted-foreground">{note}</p>}</div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  )
}

/* What stands around every page. Members have a bar at the top, and on a phone one at the bottom, near a clean thumb. Nora, Teo and Ines
   have a menu at the side, and it only shows what's theirs */
import * as React from "react"
import { SideMenu } from "@/components/side-menu"
import { TopBar } from "@/components/top-bar"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { PlusIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { initials, personOf, STAFF } from "@/data/people"
import { BackIcon, KilnIcon, Logo, MeIcon, PeopleIcon, PotIcon, ShelfIcon, WheelIcon } from "@/drawings/icons"
import { to } from "@/lib/studio"
import { cn } from "@/lib/utils"
import { useApp } from "@/state"
import { Account } from "./account"

export const BRAND = <><Logo />Bisque</>
const PLACES = [{ to: "shelf", name: "My pots", Icon: PotIcon }, { to: "wheels", name: "Wheels", Icon: WheelIcon }, { to: "kiln", name: "Kilns", Icon: KilnIcon }, { to: "me", name: "Me", Icon: MeIcon }]

/* at: which of the four places it belongs to. add: "New pot" at the top of a phone. bar={false}: a page with one job and its own button */
export function MemberPage({ at, add, bar = true, children, className }: { at?: string; add?: boolean; bar?: boolean; children: React.ReactNode; className?: string }) {
  const { me } = useApp(), name = personOf(me).name
  return (
    <div className={cn("mx-auto min-h-screen max-w-wide", bar && "max-md:pb-28")}>
      <TopBar brand={BRAND} home="shelf" links={PLACES.slice(0, 3)} at={at} className="max-md:[&_nav]:hidden">
        {add && <Button variant="secondary" size="tool" {...to("new-pot")} className="mr-3 min-h-tap md:hidden">New pot<PlusIcon /></Button>}
        <a href="#/me" className="flex items-center gap-3 rounded-full font-medium"><span className="max-md:sr-only">{name}<span className="sr-only">, your account</span></span><Avatar><AvatarFallback>{initials(name)}</AvatarFallback></Avatar></a>
      </TopBar>
      <main className={cn("px-10 pt-4 pb-20 max-md:px-4 max-md:pt-1 max-md:pb-10", className)}>{children}</main>
      {bar && (
        <nav data-slot="bottom-bar" aria-label="Main places" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 bg-card px-2 pt-1.5 pb-[max(10px,env(safe-area-inset-bottom))] md:hidden">
          {PLACES.map(({ to, name, Icon }) => <a key={to} href={`#/${to}`} aria-current={at === to ? "page" : undefined} className="grid min-h-14 content-center justify-items-center gap-0.5 rounded-md pb-1.5 text-xs font-medium aria-[current]:font-current"><Icon />{name}</a>)}
        </nav>
      )}
    </div>
  )
}
/* who: Nora and Teo see the kilns and the shelves, Ines sees the people and the money too */
export function StaffPage({ who = "nora", at, children, className }: { who?: keyof typeof STAFF; at: string; children: React.ReactNode; className?: string }) {
  const links = [{ to: "kilns", name: "Kilns", Icon: KilnIcon }, { to: "unclaimed", name: "Unclaimed", Icon: ShelfIcon }, ...(who === "ines" ? [{ to: "members", name: "Members", Icon: PeopleIcon }] : [])]
  return (
    <div className="mx-auto grid min-h-screen grid-cols-[var(--side)_minmax(0,1fr)] max-md:relative max-md:block">
      <SideMenu brand={BRAND} home="kilns" links={links} at={at}><Account who={who} className="-mx-2 flex-1" /></SideMenu>
      {/* On a phone the menu has no room for a name, so it stands next to the logo */}
      <Account who={who} className="absolute top-2 right-2 flex-row-reverse text-sm md:hidden" />
      <main className={cn("max-w-wide px-work-x py-work-y pb-20 max-md:px-4", className)}>{children}</main>
    </div>
  )
}
/* The top of a page: its name, a line about it, and what can be done there */
export function PageHead({ title, known, over, note, children, className }: { title: React.ReactNode; known?: boolean; over?: React.ReactNode; note?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 max-md:mb-6", className)}>
      <div className="max-w-[60ch]">{over}<h1 data-known={known || undefined}>{title}</h1>{note && <p className="mt-3 max-w-[46ch] text-muted-foreground max-md:mt-2">{note}</p>}</div>
      {children && <div className="flex flex-wrap items-center gap-4">{children}</div>}
    </div>
  )
}
/* The way back, over a page's name */
export const BackLink = ({ to, children }: { to: string; children: React.ReactNode }) => (
  <a href={`#/${to}`} data-known className="mb-2 flex min-h-tap w-fit items-center gap-2 font-medium text-muted-foreground hover:text-foreground"><BackIcon className="size-icon-small" />{children}</a>
)

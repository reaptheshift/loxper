import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export type MenuLink = { to: string; name: string; Icon: React.ComponentType; waiting?: number }

/* On a phone it moves to the top, with every link in sight. shadcn's own Sidebar hides behind a button there, so this one is ours */
export function SideMenu({ brand, home, links, at, children, className }: { brand: React.ReactNode; home: string; links: MenuLink[]; at: string; children?: React.ReactNode; className?: string }) {
  return (
    <aside data-slot="side-menu" className={cn("sticky top-0 flex h-screen flex-col bg-card px-4 py-6 max-md:static max-md:h-auto max-md:p-3", className)}>
      <a data-slot="brand" href={`#/${home}`} className="flex w-fit items-center gap-3 px-2 pb-8 font-head text-brand font-brand max-md:pt-1 max-md:pb-3">{brand}</a>
      <nav className="grid auto-cols-fr gap-1 max-md:grid-flow-col">
        {links.map(({ to, name, Icon, waiting }) => (
          <a key={to} href={`#/${to}`} aria-current={at === to ? "page" : undefined} className="relative flex min-h-12 items-center gap-4 rounded-md px-3 font-medium hover:bg-secondary aria-[current]:bg-selected aria-[current]:font-current max-md:flex-col max-md:gap-0.5 max-md:px-0.5 max-md:py-2 max-md:text-xs">
            <Icon />
            <span>{name}</span>
            {!!waiting && <Badge variant="count" className="ml-auto max-md:absolute max-md:top-1 max-md:right-2.5">{waiting}</Badge>}
          </a>
        ))}
      </nav>
      {children && <div className="mt-auto flex items-center gap-3 px-2 leading-tight max-md:hidden">{children}</div>}
    </aside>
  )
}

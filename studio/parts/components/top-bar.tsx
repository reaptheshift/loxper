import * as React from "react"
import { cn } from "@/lib/utils"

/* The bar over a page: the app's name, where people can go, and who's in */
export function TopBar({ brand, home, links, at, children, className }: { brand: React.ReactNode; home: string; links: { to: string; name: string }[]; at?: string; children?: React.ReactNode; className?: string }) {
  return (
    <header data-slot="top-bar" className={cn("flex min-h-20 items-center gap-8 px-10 max-md:min-h-16 max-md:gap-3 max-md:px-4", className)}>
      <a data-slot="brand" href={`#/${home}`} className="flex min-h-tap items-center gap-3 font-head text-brand font-brand">{brand}</a>
      <nav className="flex gap-1">
        {links.map(({ to, name }) => <a key={to} href={`#/${to}`} aria-current={at === to ? "page" : undefined} className="flex min-h-tap items-center rounded-md px-4 font-medium hover:bg-ghost-hover aria-[current]:bg-secondary">{name}</a>)}
      </nav>
      {children && <div className="ml-auto flex items-center gap-3">{children}</div>}
    </header>
  )
}

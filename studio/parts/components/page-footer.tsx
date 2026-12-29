import * as React from "react"
import { cn } from "@/lib/utils"

/* The end of a page, with what people rarely need. picture: what stands over it when the look says "On a picture" */
export function PageFooter({ brand, links, picture, children, className }: { brand: React.ReactNode; links: { to: string; name: string }[]; picture?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <footer data-slot="page-footer" className={cn("mx-auto max-w-wide px-10 pb-10 max-md:px-4 max-md:pb-24", className)}>
      {picture && <div data-slot="footer-picture" className="hidden">{picture}</div>}
      <div data-slot="footer-row" className="flex items-center gap-6 pt-4 text-muted-foreground max-md:flex-wrap max-md:gap-x-4 max-md:gap-y-2">
        <span data-slot="brand" className="flex items-center gap-3 font-head text-base font-brand text-foreground">{brand}</span>
        <nav className="ml-auto flex flex-wrap gap-x-6 max-md:ml-0 max-md:w-full">{links.map(({ to, name }) => <a key={to} href={`#/${to}`} className="flex min-h-tap min-w-tap items-center hover:text-foreground">{name}</a>)}</nav>
        {children}
      </div>
    </footer>
  )
}

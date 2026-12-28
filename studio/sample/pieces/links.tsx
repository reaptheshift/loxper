import * as React from "react"
import { BackIcon } from "@/drawings/icons"

/* The way back over a page's name */
export const BackLink = ({ to, children }: { to: string; children: React.ReactNode }) => (
  <a href={`#/${to}`} data-known className="mb-1 flex min-h-tap w-fit items-center gap-2 text-muted-foreground hover:text-foreground"><BackIcon className="size-icon-small" />{children}</a>
)

import * as React from "react"
import { DownloadIcon } from "@/components/icons"
import { cn } from "@/lib/utils"

/* A file someone can take: its name, what kind it is and how large */
export function FileRow({ name, note, className, ...props }: { name: string; note: string } & React.ComponentProps<"button">) {
  return (
    <button type="button" data-slot="file-row" className={cn("flex w-full items-center gap-4 rounded-row bg-card px-5 py-4 text-left hover:bg-secondary", className)} {...props}>
      <DownloadIcon />
      <span><b className="font-bold">{name}</b><small className="block text-sm text-muted-foreground">{note}</small></span>
    </button>
  )
}

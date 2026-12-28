import * as React from "react"
import { UploadIcon } from "@/components/icons"
import { cn } from "@/lib/utils"

/* Press it, or drop a file in. The browser's own file field is there, only out of sight */
export function Upload({ title, note, picture, accept, onFile, className }: { title: React.ReactNode; note?: React.ReactNode; picture?: string; accept?: string; onFile?: (file: File) => void; className?: string }) {
  const take = (files: FileList | null) => files?.[0] && onFile?.(files[0])
  return (
    <label
      data-slot="upload"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); take(e.dataTransfer.files) }}
      className={cn("flex min-h-32 w-full cursor-pointer items-center gap-5 rounded-card bg-tint p-6 hover:bg-selected has-focus-visible:outline-(length:--ring-width) has-focus-visible:outline-offset-(--ring-away) has-focus-visible:outline-ring", className)}
    >
      <input type="file" accept={accept} className="sr-only" onChange={(e) => take(e.target.files)} />
      {picture ? <img src={picture} alt="" className="h-23 w-33 rounded-row bg-background object-contain" /> : <UploadIcon className="size-8.5" />}
      <span><b data-slot="upload-title" className="font-bold">{title}</b>{note && <small data-slot="upload-note" className="block text-base text-muted-foreground">{note}</small>}</span>
    </label>
  )
}

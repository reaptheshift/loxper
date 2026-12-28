import * as React from "react"
import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "min-h-field w-full min-w-0 rounded-md border border-input bg-background px-4 py-3 font-normal disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground",
        "aria-invalid:border-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Input }

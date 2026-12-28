"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Progress as ProgressPrimitive } from "radix-ui"

function Progress({
  className,
  value,
  steps,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root> & {
  /* How many there are to finish. With "Steps" chosen, each one gets a block of its own */
  steps?: number
}) {
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      data-steps={steps}
      className={cn(
        "relative max-w-full overflow-hidden bg-secondary",
        "h-progress-h w-progress rounded-full",
        className
      )}
      value={value}
      style={steps ? ({ "--steps": steps } as React.CSSProperties) : undefined}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className="h-full w-full flex-1 bg-primary transition-transform duration-travel ease-in-out"
        style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
      />
    </ProgressPrimitive.Root>
  )
}

export { Progress }

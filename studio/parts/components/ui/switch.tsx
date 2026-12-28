"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Switch as SwitchPrimitive } from "radix-ui"

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer inline-flex shrink-0 items-center h-switch-h w-switch-w rounded-full px-1 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-switch-off",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none block size-knob rounded-full bg-knob transition-[translate] duration-show ease-in-out data-[state=checked]:translate-x-[calc(var(--switch-width)-var(--switch-knob)-2*var(--space))]"
        )}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }

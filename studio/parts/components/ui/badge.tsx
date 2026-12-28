import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 rounded-md px-3 py-0.75 text-sm font-label whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a&]:hover:bg-primary-hover",
        secondary:
          "bg-secondary text-secondary-foreground [a&]:hover:bg-secondary-hover",
        destructive:
          "bg-destructive-fill text-knob",
        info: "bg-tint text-link",
        success: "bg-success-soft text-success",
        warning: "bg-warning-soft text-warning",
        /* On a photograph, the same in light and dark */
        photo: "bg-photo text-photo-foreground",
        /* How many are waiting */
        count: "h-6 min-w-6 rounded-full bg-second px-2 py-0 text-xs font-bold proportional-nums text-second-foreground",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
)

function Badge({
  className,
  variant = "secondary",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }

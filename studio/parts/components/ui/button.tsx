import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2.5 rounded-md font-semibold whitespace-nowrap press disabled:pointer-events-none disabled:bg-secondary disabled:text-muted-foreground",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover",
        destructive:
          "bg-destructive-fill text-knob",
        outline:
          "border border-input bg-background hover:bg-ghost-hover",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary-hover",
        ghost:
          "font-normal hover:bg-secondary",
        link: "text-link underline underline-offset-3",
      },
      size: {
        default: "min-h-control px-control-x",
        quiet: "min-h-control-quiet px-control-quiet-x",
        tool: "min-h-10 min-w-tap rounded-tool px-4 after:absolute after:inset-x-0 after:-inset-y-0.5",
        icon: "size-tap",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  /* One main button on a screen: the others are a little lower */
  size = variant === "default" ? "default" : "quiet",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }

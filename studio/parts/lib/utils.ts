import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/* shadcn's cn(). tailwind-merge has to hear about the app's own names: without this it takes text-h3 for a color,
   and throws it away as soon as text-foreground stands next to it */
const merge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["huge", "big", "h1", "h2", "h3", "h4", "h5", "brand"],
      radius: ["row", "box", "tool", "card"],
      shadow: ["over", "lift"],
      font: ["head"],
      "font-weight": ["words", "label", "current", "heading", "brand"],
      container: ["wide", "dialog", "sheet"],
      spacing: ["control", "control-x", "control-quiet", "control-quiet-x", "field", "tap", "icon", "icon-small", "box", "check", "switch-w", "switch-h", "knob", "avatar", "avatar-sm", "avatar-lg", "progress", "progress-h", "row", "card-x", "card-y", "work-x", "work-y", "side", "aside", "film"],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return merge(clsx(inputs))
}

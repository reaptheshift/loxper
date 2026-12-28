import * as React from "react"
import { EyeIcon, EyeOffIcon } from "@/components/icons"
import { Input } from "@/components/ui/input"
import { word } from "@/lib/words"

/* A password people can look at while they type it */
export function Password(props: React.ComponentProps<typeof Input>) {
  const [seen, setSeen] = React.useState(false)
  return (
    <span data-slot="password" className="relative block w-full">
      <Input {...props} type={seen ? "text" : "password"} className="pr-14" />
      <button type="button" aria-label={word(seen ? "hide" : "show")} onClick={() => setSeen(!seen)} className="absolute top-1/2 right-1 grid size-tap -translate-y-1/2 place-items-center rounded-md hover:bg-ghost-hover">{seen ? <EyeOffIcon /> : <EyeIcon />}</button>
    </span>
  )
}

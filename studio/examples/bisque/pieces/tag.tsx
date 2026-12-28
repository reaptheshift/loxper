/* A tag as people read it: the painted animal and its number */
import * as React from "react"
import { nameOf, type Tag } from "@/data/pots"
import { Animal } from "@/drawings/animals"
import { cn } from "@/lib/utils"

const SIZES = { small: ["gap-2 text-base", "h-5.5"], mid: ["gap-2.5 text-h4", "h-7"], large: ["gap-4 text-h2", "h-13 max-md:h-10"] }
/* bare: the class of the ground it stands on, so the eye of the animal has its color */
export const TagName = ({ tag, size = "small", bare, className }: { tag: Tag; size?: keyof typeof SIZES; bare?: string; className?: string }) => (
  <span data-slot="tag-name" data-name="The tag" className={cn("inline-flex w-fit items-center font-head font-heading whitespace-nowrap", SIZES[size][0], className)}><Animal animal={tag[0]} bare={bare} className={SIZES[size][1]} />{nameOf(tag)}</span>
)

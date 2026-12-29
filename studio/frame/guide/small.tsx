/* Small pieces the style guide and the samples share */
import * as React from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import type { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel } from "@/components/ui/field"
import { sign } from "@/components/icons"
import { Switch } from "@/components/ui/switch"

/* For the menu, until the app brings icons of its own */
export const SIGNS = [
  sign(<path d="M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z" />),
  sign(<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" />),
  sign(<><circle cx="12" cy="12" r="8.500" /><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.500v.01" /></>),
]
export type BadgeKind = React.ComponentProps<typeof Badge>["variant"]
export const Row = ({ top = false, children }: { top?: boolean; children: React.ReactNode }) => <div className={`flex flex-wrap gap-4 ${top ? "items-start" : "items-center"}`}>{children}</div>
export const Quiet = ({ children }: { children: React.ReactNode }) => <span className="text-muted-foreground">{children}</span>
/* A control and its words: pressing either one works */
export function Beside({ words, children }: { words: string; children: (id: string) => React.ReactNode }) {
  const id = React.useId()
  return <Field orientation="horizontal">{children(id)}<FieldLabel htmlFor={id}>{words}</FieldLabel></Field>
}
export const Tick = ({ words, on }: { words: string; on?: boolean }) => <Beside words={words}>{(id) => <Checkbox id={id} defaultChecked={on} />}</Beside>
export const OnOff = ({ words, on }: { words: string; on?: boolean }) => <Beside words={words}>{(id) => <Switch id={id} defaultChecked={on} />}</Beside>
export const Face = ({ name, photo }: { name: string; photo?: string }) => <Avatar>{photo ? <AvatarImage src={photo} alt={name} /> : <AvatarFallback>{name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</AvatarFallback>}</Avatar>
export const ToastBox = ({ text, undo }: { text: string; undo?: string }) => (
  <div data-slot="toast" className="flex w-fit max-w-full items-center gap-5 rounded-row bg-(--toast-bg) p-4 font-medium text-(--toast-ink)"><span>{text}</span>{undo && <button type="button" className="font-bold underline underline-offset-3">{undo}</button>}</div>
)
export const TipBox = ({ text }: { text: string }) => <span data-slot="tooltip-content" className="w-fit rounded-md bg-foreground px-3 py-2 text-sm font-words text-background">{text}</span>

import * as React from "react"
import { Button } from "@/components/ui/button"
import { word } from "@/lib/words"

const TOOLS = [["bold", "bold"], ["h3", "heading"], ["insertUnorderedList", "list"]]

/* shadcn/ui has no text editor, so this is ours, with its buttons */
export function RichText({ label, children }: { label: string; children: React.ReactNode }) {
  const area = React.useRef<HTMLDivElement>(null)
  const run = (does: string) => {
    area.current?.focus()
    if (does === "h3") document.execCommand("formatBlock", false, "<h3>")
    else document.execCommand(does)
  }
  return (
    <div data-slot="rich-text" className="w-full overflow-hidden rounded-md border border-input has-[[role=textbox]:focus-visible]:outline-(length:--ring-width) has-[[role=textbox]:focus-visible]:outline-offset-(--ring-away) has-[[role=textbox]:focus-visible]:outline-ring">
      <div role="toolbar" aria-label={word("tools")} className="flex gap-1 bg-card p-2">
        {TOOLS.map(([does, name]) => <Button key={does} type="button" variant="ghost" size="tool" aria-label={word(name)} onClick={() => run(does)}>{does === "bold" ? <b>B</b> : word(name)}</Button>)}
      </div>
      <div ref={area} role="textbox" aria-multiline="true" aria-label={label} contentEditable suppressContentEditableWarning className="min-h-50 px-6 py-5 outline-hidden [&_h3]:mt-5 [&_h3]:mb-2 [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </div>
    </div>
  )
}

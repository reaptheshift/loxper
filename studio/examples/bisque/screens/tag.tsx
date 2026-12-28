/* The moment a pot gets its name. What has to be scratched is shown the way it's scratched */
import { Button } from "@/components/ui/button"
import { nameOf, NOW, type Pot as PotData } from "@/data/pots"
import { dryOn } from "@/data/kilns"
import { day } from "@/data/when"
import { Underside } from "@/drawings/scratch"
import { say, to, go } from "@/lib/studio"
import { MemberPage } from "@/pieces/frame"
import { TagName } from "@/pieces/tag"
import { potOf, useApp } from "@/state"

const NEW: PotData = { id: "fox-12", tag: ["fox", 12], who: "juno", shape: "mug", clay: "gray", stage: "drying", on: { drying: NOW } }
export function NewTag({ args: [id] }: { args: string[] }) {
  const pot = potOf(useApp(), id) ?? NEW, name = nameOf(pot.tag)
  return (
    <MemberPage bar={false}>
      <div className="grid grid-cols-2 items-center gap-x-16 gap-y-7 max-lg:grid-cols-1 lg:min-h-150">
        <Underside tag={pot.tag} look="wet" clay={pot.clay} live className="mx-auto w-full max-w-125 max-md:max-w-75" />
        <div>
          <TagName tag={pot.tag} size="mid" />
          <h1 className="mt-3">Scratch this into the bottom</h1>
          <ol className="mt-6 grid gap-4">
            {[["Do it now, while the clay is soft.", "Can't draw a fox? The letters are enough."], ["Put it on shelf A, by the window.", "Bottom down again, please."], [`It dries until ${day(dryOn(pot))}.`, "Then it goes into the kiln, and we write when it's your turn."]].map(([what, more], i) => (
              <li key={what} className="grid grid-cols-[34px_minmax(0,1fr)]"><b className="font-head text-h4 font-heading text-paint">{i + 1}</b><span><b className="font-semibold">{what}</b><br /><span className="text-muted-foreground">{more}</span></span></li>
            ))}
          </ol>
          <div className="mt-8 flex flex-wrap gap-4 max-md:grid"><Button data-go="shelf" onClick={() => { go("shelf"); say(`${name} is on shelf A.`) }}>It's on shelf A</Button><Button variant="secondary" {...to("new-pot")}>Change something</Button></div>
        </div>
      </div>
    </MemberPage>
  )
}

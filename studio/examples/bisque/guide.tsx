/* What Bisque says and shows in the style guide: its own words, and the parts no other app has */
import { inKiln, packed, tempAt } from "@/data/kilns"
import { GLAZES, KINDS, POTS, type GlazeId } from "@/data/pots"
import { Animal, ANIMALS, type AnimalId } from "@/drawings/animals"
import * as DRAWN from "@/drawings/icons"
import { Kiln } from "@/drawings/kiln"
import { Pot } from "@/drawings/pot"
import { Underside } from "@/drawings/scratch"
import { TestTile } from "@/drawings/tile"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Board } from "@/pieces/board"
import { Way } from "@/pieces/way"
import { now } from "@/state"

const { Logo, ...signs } = DRAWN
export const icons = Object.values(signs)
export const words = {
  brand: <><Logo />Bisque</>,
  links: ["My pots", "Wheels", "Kilns"],
  people: ["Juno Hale", "Amara Osei", "Tomas Lindqvist", "Mei Tanaka", "Samir Haddad"],
  main: "Pick a glaze", other: "Turn it over", add: "New pot", off: "It's glazed", save: "Give it a tag", again: "Take it again",
  sizes: { big: "Shelf C", h1: "Your mug is out", h2: "Your turn: glaze it", h3: "In Bertha until tomorrow", h4: "Waiting for a kiln", h5: "Dries on shelf A", h6: "By the window", text: "It goes into Bertha tomorrow for its first fire. We'll write when you can glaze it.", small: "Out tomorrow at 8:00", tiny: "570 °C" },
  text: ["Melted glaze is glue. Leave half a centimeter of bare clay at the bottom, or your bowl stays on the kiln shelf for good.", "This is what less important words look like.", "And this is the smallest text, for example a time: 9:50"],
  link: "See what happened",
  field: { name: "Your name", value: "Juno Hale", mail: "Email", hint: "name@example.com", title: "Tag", wrong: "There's no pot with that tag on this shelf." },
  note: { name: "How did it turn out?", value: "Hotter at the top than we thought. The blues ran a little." },
  choice: { name: "Clay", list: ["Gray stoneware", "Speckled", "Porcelain"] },
  ticks: ["The foot is clean", "It's on shelf D"], when: ["All over", "Dipped halfway", "Only inside"], switches: ["Write when it's ready to glaze", "Write when it's out"],
  file: { title: "Add a photo of the pot", note: "Take one or choose it, up to 25 MB" },
  tabs: ["Today", "After the fire"],
  card: { over: "Shelf B", name: "OWL 7", text: "A bowl that had its first fire. Pick a glaze" },
  table: { heads: ["Pot", "Where", "State"], rows: ["HARE 31", "OWL 7", "GOAT 4", "DUCK 22"] },
  tags: [["Drying", "secondary"], ["Your turn", "info"], ["Out", "success"], ["Too young", "warning"]] as [string, "secondary" | "info" | "success" | "warning"][],
  progress: { done: 5, all: 7, text: "5 of 7 shelves" },
  questions: [["Why do I have to wait five days?", "Clay that's wet inside turns to steam in the kiln, and then the pot blows up. Sometimes the ones next to it too."], ["Can I open the kiln a little?", "No. Above 60 °C it burns you, and the cold air cracks what's inside."], ["Why is my glaze the wrong color?", "Before the fire every glaze is dull powder. Look at the test tiles instead."]],
  toast: { text: "OWL 7 wears Pond. Shelf D, please.", undo: "Undo" },
  sure: { title: "Throw SNAIL 9 away?", text: "Nora puts the pieces into the bin today. Fired clay can't become clay again.", yes: "Throw it away", no: "Keep it" },
  panel: { rows: [["Glaze", "Night Bus"], ["Out since", "9:50 today"]] },
  tip: "Turn it over",
  long: ["Dry it slowly. A handle dries faster than the mug, and that's how it lets go.", "Wipe the foot. Every time.", "The kiln goes when it's full. It costs the same with one mug in it.", "Pots nobody picks up in six weeks go to the charity table, and somebody else will love them."],
}
const pot = (id: string) => POTS.find((p) => p.id === id)!
export const show = {
  animals: () => <div className="grid grid-cols-6 items-end gap-x-6 gap-y-8 max-md:grid-cols-3">{(Object.keys(ANIMALS) as AnimalId[]).map((a, i) => <figure key={a} className="grid justify-items-start gap-3"><Animal animal={a} className="h-auto w-full max-w-30" /><figcaption className="font-head font-heading">{a.toUpperCase()} {i * 3 + 4}</figcaption></figure>)}</div>,
  pots: () => (
    <div className="grid gap-10">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-5">{(["wet", "dry", "bisque", "dusty", "shiny", "ghost"] as const).map((look, i) => <figure key={look} className="grid gap-3"><Pot shape="mug" look={look} glaze="night" scale={1} /><figcaption className="text-sm text-muted-foreground">{["Wet", "Dry", "Fired once", "Glazed", "Out", "Not yet"][i]}</figcaption></figure>)}</div>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-5">{KINDS.map(([id], i) => <Pot key={id} shape={id} look="shiny" glaze={(Object.keys(GLAZES) as GlazeId[])[i]} scale={0.9} />)}</div>
      <div className="flex flex-wrap gap-x-6 gap-y-5">{(Object.keys(GLAZES) as GlazeId[]).map((g) => <figure key={g} className="grid gap-2"><TestTile glaze={g} /><figcaption className="text-sm">{GLAZES[g].name}</figcaption></figure>)}</div>
    </div>
  ),
  board: () => <div className="grid gap-10"><Board sign="B" pots={[pot("owl-7")]} words={() => "Pick a glaze"} /><Board title="In Bertha" hot pots={[pot("goat-4"), pot("fox-8")]} /></div>,
  under: () => <div className="flex flex-wrap gap-8"><Underside tag={["fox", 12]} look="wet" className="w-60" /><Underside tag={["hare", 31]} look="shiny" glaze="night" className="w-60" /></div>,
  kiln: () => <div className="grid grid-cols-2 items-end gap-6"><Kiln kiln="bertha" rows={packed(inKiln(POTS, "bertha"), "bertha")} temp={tempAt(now().runs.bertha)} melted /><Kiln kiln="pip" open rows={packed(inKiln(POTS, "pip"), "pip")} temp={tempAt(now().runs.pip)} melted /></div>,
  way: () => <Way pot={pot("goat-4")} className="max-w-120" />,
  empties: () => <Empty className="py-4"><EmptyHeader><EmptyMedia><Animal animal="snail" className="h-30" /></EmptyMedia><EmptyTitle>Nothing on this shelf</EmptyTitle><EmptyDescription>What you make stands here, from the day it's wet.</EmptyDescription></EmptyHeader><EmptyContent><Button>Add your first pot</Button></EmptyContent></Empty>,
}
export const samples = { animal: <span className="grid h-full place-items-center p-3"><Animal animal="fox" className="h-auto w-full max-w-24" /></span> }

/* Everything about pots: what they are, whose, and where they stand on Thursday, January 14, 2027 at 10:40 */
import type { AnimalId } from "@/drawings/animals"
import type { Look } from "@/drawings/pot"

export const NOW = "2027-01-14T10:40"
export type Shape = "mug" | "bowl" | "vase" | "plate" | "jug" | "teapot" | "planter"
export type Clay = "gray" | "speckled" | "porcelain"
export type GlazeId = "night" | "pond" | "penny" | "milk" | "yolk" | "frog" | "soot" | "plum"
export type Tag = [animal: AnimalId, number: number]
/* drying → bisque → ready (to glaze) → waiting (for the glaze firing) → glaze → out → home. Or broke, or charity */
export type Stage = "drying" | "bisque" | "ready" | "waiting" | "glaze" | "out" | "home" | "broke" | "charity"
export type ShelfId = "A" | "B" | "C" | "D"
export type KilnId = "bertha" | "pip"
export type Pot = {
  id: string; tag: Tag; who: string; shape: Shape; clay: Clay; glaze?: GlazeId; dip?: "half"; stage: Stage
  /* Bertha or Pip, while it's in one */
  kiln?: KilnId
  /* When each step began: the path on a pot's own page */
  on: Partial<Record<Stage, string>>
  note?: string
}

/* How much room one takes in a kiln, counted in mugs */
export const ROOM: Record<Shape, number> = { mug: 1, bowl: 2, vase: 1, plate: 3, jug: 2, teapot: 2, planter: 2 }
export const SIZES = [["one", "One hand holds it", "a mug, a small vase"], ["two", "It needs two hands", "a bowl, a jug, a teapot"], ["arms", "It needs both arms", "a big plate, a floor vase"]] as const
export const KINDS: [Shape, string][] = [["mug", "Mug"], ["bowl", "Bowl"], ["plate", "Plate"], ["vase", "Vase"], ["jug", "Jug"], ["teapot", "Teapot"], ["planter", "Planter"]]
export const CLAYS: [Clay, string, string][] = [["gray", "Gray stoneware", "The bucket by the door"], ["speckled", "Speckled", "Iron spots come through the glaze"], ["porcelain", "Porcelain", "White, and it cracks when it's hurried"]]

/* food: may somebody eat or drink from it */
export const GLAZES: Record<GlazeId, { name: string; look: string; food: boolean }> = {
  night: { name: "Night Bus", look: "Deep blue, runs a little", food: true },
  pond: { name: "Pond", look: "Pale green, pools in the rings", food: true },
  milk: { name: "Milk", look: "White, hides everything", food: true },
  yolk: { name: "Yolk", look: "Warm yellow, thin on edges", food: true },
  penny: { name: "Old Penny", look: "Brown, almost black where it's thick", food: true },
  plum: { name: "Plum Jam", look: "Dark red. Or gray, if Bertha is in a mood", food: true },
  frog: { name: "Frog", look: "Copper green, dry to touch", food: false },
  soot: { name: "Soot", look: "Black and rough", food: false },
}
export const SHELVES: Record<ShelfId, { name: string; at: string }> = {
  A: { name: "Shelf A", at: "Drying, by the window" }, B: { name: "Shelf B", at: "Ready to glaze" }, C: { name: "Shelf C", at: "Out of the kiln" }, D: { name: "Shelf D", at: "Glazed, waiting for the fire" },
}
export const shelfOf = (stage: Stage): ShelfId | undefined => ({ drying: "A", ready: "B", out: "C", broke: "C", waiting: "D" } as Partial<Record<Stage, ShelfId>>)[stage]
export const lookOf = (stage: Stage): Look => ({ drying: "dry", bisque: "dry", ready: "bisque", waiting: "dusty", glaze: "dusty" } as Partial<Record<Stage, Look>>)[stage] ?? "shiny"

export const nameOf = ([animal, number]: Tag) => `${animal.toUpperCase()} ${number}`
const pot = (animal: AnimalId, number: number, who: string, shape: Shape, clay: Clay, stage: Stage, on: Pot["on"], more: Partial<Pot> = {}): Pot => ({ id: `${animal}-${number}`, tag: [animal, number], who, shape, clay, stage, on, ...more })
const BERTHA = { kiln: "bertha" as const }, PIP = { kiln: "pip" as const }

export const POTS: Pot[] = [
  /* Juno's */
  pot("hare", 31, "juno", "mug", "gray", "out", { drying: "2026-12-22T18:10", bisque: "2026-12-29T14:00", ready: "2026-12-31T09:30", waiting: "2027-01-05T19:20", glaze: "2027-01-12T21:30", out: "2027-01-14T09:50" }, { glaze: "night" }),
  pot("owl", 7, "juno", "bowl", "gray", "ready", { drying: "2026-12-30T17:40", bisque: "2027-01-08T14:00", ready: "2027-01-10T09:15" }),
  pot("goat", 4, "juno", "vase", "speckled", "glaze", { drying: "2026-12-19T15:05", bisque: "2026-12-29T14:00", ready: "2026-12-31T09:30", waiting: "2027-01-07T18:30", glaze: "2027-01-13T18:00" }, { glaze: "pond", dip: "half", ...BERTHA }),
  pot("duck", 22, "juno", "planter", "gray", "waiting", { drying: "2026-12-29T19:00", bisque: "2027-01-08T14:00", ready: "2027-01-10T09:15", waiting: "2027-01-12T18:45" }, { glaze: "penny" }),
  pot("bear", 5, "juno", "mug", "porcelain", "drying", { drying: "2027-01-09T12:20" }),
  pot("snail", 9, "juno", "jug", "gray", "broke", { drying: "2026-12-22T18:15", bisque: "2026-12-29T14:00", ready: "2026-12-31T09:30", waiting: "2027-01-05T19:30", glaze: "2027-01-12T21:30", broke: "2027-01-14T09:55" }, { glaze: "yolk", note: "It cracked from the rim down while Pip was cooling. The wall is a little thinner on one side, and that's all it takes. The yellow is lovely, so I kept every piece for you." }),
  /* At home, since October */
  pot("cat", 18, "juno", "bowl", "speckled", "home", { drying: "2026-11-21T16:00", home: "2026-12-19T15:00" }, { glaze: "milk" }),
  pot("pig", 2, "juno", "mug", "gray", "home", { drying: "2026-11-14T16:00", home: "2026-12-12T11:10" }, { glaze: "plum" }),
  pot("crow", 40, "juno", "plate", "gray", "home", { drying: "2026-11-05T18:00", home: "2026-12-03T18:20" }, { glaze: "pond" }),
  pot("fox", 3, "juno", "mug", "gray", "home", { drying: "2026-10-20T18:00", home: "2026-11-19T17:45" }, { glaze: "yolk" }),
  pot("pike", 11, "juno", "vase", "gray", "home", { drying: "2026-10-10T18:00", home: "2026-11-07T13:00" }, { glaze: "soot" }),
  /* In Bertha with GOAT 4, until tomorrow */
  pot("fox", 8, "amara", "mug", "gray", "glaze", {}, { glaze: "yolk", ...BERTHA }), pot("fox", 9, "amara", "mug", "gray", "glaze", {}, { glaze: "yolk", ...BERTHA }), pot("owl", 3, "tomas", "teapot", "gray", "glaze", {}, { glaze: "frog", ...BERTHA }), pot("pig", 14, "mei", "bowl", "speckled", "glaze", {}, { glaze: "milk", ...BERTHA }),
  pot("cat", 25, "rosa", "jug", "gray", "glaze", {}, { glaze: "plum", ...BERTHA }), pot("bear", 1, "samir", "mug", "gray", "glaze", {}, { glaze: "night", ...BERTHA }), pot("bear", 2, "samir", "mug", "gray", "glaze", {}, { glaze: "night", ...BERTHA }), pot("crow", 44, "hanna", "planter", "gray", "glaze", {}, { glaze: "penny", ...BERTHA }),
  pot("duck", 17, "leo", "bowl", "gray", "glaze", {}, { glaze: "pond", ...BERTHA }), pot("goat", 6, "leo", "bowl", "gray", "glaze", {}, { glaze: "pond", ...BERTHA }), pot("hare", 28, "ines", "vase", "gray", "glaze", {}, { glaze: "soot", ...BERTHA }), pot("pike", 13, "pavel", "plate", "gray", "glaze", {}, { glaze: "milk", ...BERTHA }),
  pot("snail", 5, "zoe", "mug", "speckled", "glaze", {}, { glaze: "milk", ...BERTHA }), pot("hedgehog", 12, "zoe", "mug", "speckled", "glaze", {}, { glaze: "milk", ...BERTHA }), pot("owl", 5, "bea", "jug", "gray", "glaze", {}, { glaze: "night", ...BERTHA }), pot("fox", 6, "bea", "vase", "gray", "glaze", {}, { glaze: "plum", ...BERTHA }),
  pot("cat", 21, "omar", "teapot", "gray", "glaze", {}, { glaze: "penny", ...BERTHA }), pot("pig", 9, "omar", "mug", "gray", "glaze", {}, { glaze: "penny", ...BERTHA }), pot("pig", 10, "omar", "mug", "gray", "glaze", {}, { glaze: "penny", ...BERTHA }), pot("bear", 8, "mei", "bowl", "gray", "glaze", {}, { glaze: "frog", ...BERTHA }),
  /* In Pip, cold since this morning: Nora is taking them out */
  pot("hedgehog", 4, "tomas", "mug", "gray", "glaze", {}, { glaze: "pond", ...PIP }), pot("crow", 38, "hanna", "bowl", "gray", "glaze", {}, { glaze: "plum", ...PIP }), pot("duck", 15, "rosa", "mug", "gray", "glaze", {}, { glaze: "yolk", ...PIP }), pot("pike", 7, "samir", "teapot", "gray", "glaze", {}, { glaze: "night", ...PIP }), pot("goat", 2, "amara", "vase", "speckled", "glaze", {}, { glaze: "milk", ...PIP }), pot("fox", 5, "leo", "mug", "gray", "glaze", {}, { glaze: "frog", ...PIP }),
  /* Dry, or drying, on shelf A. The next bisque firing is tomorrow at 14:00 */
  pot("cat", 30, "mei", "bowl", "gray", "drying", { drying: "2027-01-06T18:00" }), pot("cat", 31, "mei", "bowl", "gray", "drying", { drying: "2027-01-06T18:05" }), pot("crow", 47, "pavel", "jug", "gray", "drying", { drying: "2027-01-07T16:00" }), pot("duck", 25, "zoe", "mug", "speckled", "drying", { drying: "2027-01-07T19:00" }), pot("duck", 26, "zoe", "mug", "speckled", "drying", { drying: "2027-01-07T19:05" }),
  pot("goat", 9, "omar", "planter", "gray", "drying", { drying: "2027-01-08T12:00" }), pot("hare", 34, "rosa", "teapot", "gray", "drying", { drying: "2027-01-08T17:00" }), pot("hedgehog", 15, "bea", "mug", "gray", "drying", { drying: "2027-01-08T18:00" }), pot("owl", 11, "samir", "plate", "gray", "drying", { drying: "2027-01-08T18:30" }), pot("pig", 17, "hanna", "vase", "gray", "drying", { drying: "2027-01-09T11:00" }), pot("pike", 16, "tomas", "mug", "gray", "drying", { drying: "2027-01-09T14:00" }), pot("pike", 17, "tomas", "mug", "gray", "drying", { drying: "2027-01-09T14:05" }),
  /* Too young for tomorrow */
  pot("bear", 11, "amara", "bowl", "gray", "drying", { drying: "2027-01-12T18:00" }), pot("snail", 14, "leo", "jug", "gray", "drying", { drying: "2027-01-13T17:30" }),
  /* Glazed, on shelf D. Pip fires them on Sunday */
  pot("crow", 42, "pavel", "mug", "gray", "waiting", {}, { glaze: "yolk" }), pot("owl", 9, "rosa", "bowl", "gray", "waiting", {}, { glaze: "pond" }), pot("hare", 29, "hanna", "vase", "gray", "waiting", {}, { glaze: "plum" }),
  /* On shelf C, and nobody comes for them */
  pot("pig", 6, "ivan", "teapot", "gray", "out", { out: "2026-12-01T10:00" }, { glaze: "frog" }), pot("hedgehog", 1, "clara", "vase", "gray", "out", { out: "2026-12-02T10:00" }, { glaze: "yolk" }), pot("crow", 33, "ivan", "mug", "gray", "out", { out: "2026-12-15T10:00" }, { glaze: "milk" }), pot("goat", 1, "marta", "bowl", "speckled", "out", { out: "2026-12-16T10:00" }, { glaze: "night" }), pot("duck", 9, "marta", "mug", "gray", "out", { out: "2026-12-16T10:00" }, { glaze: "penny" }), pot("bear", 3, "leo", "planter", "gray", "out", { out: "2026-12-29T10:00" }, { glaze: "soot" }),
]

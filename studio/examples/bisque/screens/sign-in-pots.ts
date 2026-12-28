/* What stands behind the door: finished pots of everybody, on six shelves */
import type { PotProps } from "@/drawings/pot"

const p = (shape: PotProps["shape"], glaze: PotProps["glaze"], more: Partial<PotProps> = {}): Omit<PotProps, "look"> => ({ shape, glaze, ...more })
export const SHELVES_INSIDE: Omit<PotProps, "look">[][] = [
  [p("vase", "yolk"), p("mug", "night"), p("teapot", "milk"), p("vase", "plum"), p("mug", "pond")],
  [p("mug", "yolk"), p("jug", "pond", { dip: "half" }), p("bowl", "penny"), p("mug", "milk", { clay: "speckled" }), p("vase", "night")],
  [p("bowl", "plum"), p("vase", "milk", { clay: "speckled" }), p("mug", "frog"), p("jug", "yolk"), p("mug", "night", { dip: "half" })],
  [p("mug", "pond"), p("planter", "penny"), p("bowl", "night"), p("mug", "yolk"), p("mug", "plum")],
  [p("plate", "milk"), p("vase", "frog"), p("mug", "penny"), p("jug", "night")],
  [p("planter", "pond"), p("mug", "plum"), p("mug", "plum"), p("teapot", "yolk"), p("mug", "milk")],
]

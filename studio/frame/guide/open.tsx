/* A frame that isn't a screen: the style guide, or the small samples for the panel */
import type { Root } from "react-dom/client"
import { address } from "../board"
import type { Studio } from "../start"
import { openGuide } from "./page"
import { handOver } from "./samples"

export function open({ info, guide = {} }: Studio, root: Root) {
  if (address.has("samples")) handOver(root, document.getElementById("app")!, guide)
  else openGuide(info, guide, root)
}

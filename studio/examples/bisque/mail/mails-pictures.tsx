/* The pictures in the emails. A mail program gets them as one flat image, so there are no letters from a font in them: the shelf's letter
   is painted with the same brush as the animals. 520 by 220, the size they're shown in */
import { stroke, type Dab } from "@/drawings/brush"
import { glazeColor, PotInk } from "@/drawings/pot"
import type { GlazeId, Pot } from "@/data/pots"
import { lookOf } from "@/data/pots"

const FLOOR = 196
const SIGNS: Record<"B" | "C", Dab[][]> = {
  B: [[[12, -108, 19], [11, -58, 24], [12, -9, 20]], [[12, -106, 17], [48, -106, 21], [66, -84, 25], [46, -61, 19], [14, -58, 15]], [[14, -58, 15], [58, -54, 22], [76, -31, 27], [54, -10, 21], [12, -9, 17]]],
  C: [[[80, -84, 15], [58, -106, 22], [26, -96, 28], [12, -58, 32], [26, -20, 28], [58, -11, 23], [84, -32, 13]]],
}
/* A slip of clay on a nail, dipped twice, like the ones over the buckets */
const Tile = ({ glaze, x, tilt }: { glaze: GlazeId; x: number; tilt: number }) => (
  <g transform={`translate(${x} 12) rotate(${tilt}) scale(.82)`}>
    <path fillRule="evenodd" d="M-25-5 26-6.500 29 82-28 83ZM0 0a5 5 0 1 0 .1 0Z" style={{ fill: "var(--clay-stone)" }} />
    <path fillRule="evenodd" d="M-25-5 26-6.500 28.500 68C22 72 18 67 11 70 4 73 0 68-7 69.500-15 72-20 67-27.400 70ZM0 0a5 5 0 1 0 .1 0Z" style={{ fill: glazeColor(glaze) }} />
    <path fillRule="evenodd" d="M-25-5 26-6.500 27.300 32C21 37 15 31 8 35-1 39-8 32-15 36-20 38-23 34-26.100 35ZM0 0a5 5 0 1 0 .1 0Z" style={{ fill: "var(--clay-shade)" }} opacity=".22" />
    <circle cx="0" cy="3.500" r="3.200" style={{ fill: "var(--plank-front)" }} />
  </g>
)
type Scene = { pot: Pick<Pot, "shape" | "clay" | "glaze" | "stage">; x: number; scale: number; sign?: "B" | "C"; signX?: number; tiles?: GlazeId[] }
export const ShelfPicture = ({ pot, x, scale, sign, signX = 0, tiles = [] }: Scene) => (
  <svg viewBox="0 0 520 220" aria-hidden="true">
    {/* The app's own gray, not the blue tint a letter puts behind its pictures */}
    <rect width="520" height="220" style={{ fill: "var(--card)" }} />
    <rect y={FLOOR} width="520" height="9" style={{ fill: "var(--plank)" }} /><rect y={FLOOR + 8} width="520" height="16" style={{ fill: "var(--plank-front)" }} />
    {tiles.map((g, i) => <Tile key={g} glaze={g} x={236 + i * 62} tilt={[2, -3, 1, -1, 3][i % 5]} />)}
    {sign && <g transform={`translate(${signX} ${FLOOR}) scale(1.32)`} style={{ fill: "var(--primary)" }}>{SIGNS[sign].map((dabs, i) => <path key={i} d={stroke(dabs, 0.03)} />)}</g>}
    <g transform={`translate(${x} ${FLOOR}) scale(${scale})`}><PotInk shape={pot.shape} look={lookOf(pot.stage)} clay={pot.clay} glaze={pot.glaze} broken={pot.stage === "broke"} /></g>
  </svg>
)

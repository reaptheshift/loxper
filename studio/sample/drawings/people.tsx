/* People from behind, as they're seen from the last row. Six heads, so a full room never looks like one person many times */
import * as React from "react"

const HEADS: [hair: string, skin: string, more: React.ReactNode][] = [
  ["fill-hair-2", "fill-skin-1", null],
  ["fill-hair-1", "fill-skin-2", <circle key="b" cy="-30" r="12" />],
  ["fill-hair-4", "fill-skin-1", <path key="l" d="M-26 0C-28 20-27 34-30 48H30C27 34 28 20 26 0Z" />],
  ["fill-hair-1", "fill-skin-3", <g key="c"><circle cx="-21" cy="-13" r="12" /><circle cx="21" cy="-13" r="12" /><circle cx="-10" cy="-25" r="12" /><circle cx="10" cy="-25" r="12" /><circle cx="-25" cy="5" r="11" /><circle cx="25" cy="5" r="11" /></g>],
  ["fill-hair-5", "fill-skin-1", null],
  ["fill-hair-6", "fill-skin-1", <path key="t" d="M-9 0C-12 22-6 36 0 46C6 36 12 22 9 0Z" />],
  ["fill-hair-3", "fill-skin-2", <path key="s" d="M-26 0C-28 12-26 24-24 30H24C26 24 28 12 26 0Z" />],
]
/* 0 to 6. The middle of the head is at 0, 0 and it's 52 wide. The rest is behind the seat */
export function Person({ kind }: { kind: number }) {
  const [hair, skin, more] = HEADS[kind % HEADS.length]
  return (
    <g data-part="person">
      <g className={skin}><rect x="-10" y="14" width="20" height="34" rx="6" /><circle cx="-26" cy="4" r="6" /><circle cx="26" cy="4" r="6" /></g>
      <g className={hair}><circle r="26" />{more}</g>
    </g>
  )
}

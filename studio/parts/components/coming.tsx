/* Where a screen will be, before it's drawn: gray shapes in the app's own corners and color. It only stands in, so nothing is confirmed or
   built while a screen still has it */
const SHAPES = {
  list: ["title", "line", ...Array(7).fill("row")],
  cards: ["title", "line", ...Array(6).fill("card")],
  form: ["title", "line", "label", "field", "label", "field", "label", "tall", "button"],
  read: ["title", "line", "picture", "text", "text", "text", "short", "text", "text", "short"],
}
export function Coming({ as = "read" }: { as?: keyof typeof SHAPES }) {
  return (
    <div data-coming={as} data-load="quiet" aria-busy="true">
      <span className="sr-only">This screen isn't drawn yet</span>
      {SHAPES[as].map((shape, i) => <i key={i} data-shape={shape} />)}
    </div>
  )
}

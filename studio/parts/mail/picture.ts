/* A drawing with its colors written out, so it can stand alone as a picture: no mail program knows the app's variables */
const KEEP = ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "opacity"]

export function pictureOf(drawing: SVGSVGElement, width: number, height: number, ground = "", { over = 0, corner = 0 } = {}) {
  const copy = drawing.cloneNode(true) as SVGSVGElement, from = [drawing, ...drawing.querySelectorAll("*")], to = [copy, ...copy.querySelectorAll("*")] as SVGElement[]
  from.forEach((el, i) => {
    const style = getComputedStyle(el)
    for (const name of KEEP) to[i].style.setProperty(name, style.getPropertyValue(name))
    to[i].removeAttribute("class")
  })
  copy.querySelectorAll("title").forEach((t) => t.remove())
  /* Something tall gets room over its head, something wide fills the picture */
  const box = drawing.viewBox.baseVal, room = box.width > 2 * box.height ? 0 : over, scale = Math.min(width / box.width, (height - room) / box.height), w = box.width * scale, h = box.height * scale
  for (const [name, value] of Object.entries({ x: (width - w) / 2, y: height - h, width: w, height: h })) copy.setAttribute(name, value.toFixed(1))
  copy.setAttribute("overflow", "visible")
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${ground ? `<rect width="${width}" height="${height}" rx="${corner}" fill="${ground}"/>` : ""}${new XMLSerializer().serializeToString(copy)}</svg>`
  return "data:image/svg+xml," + encodeURIComponent(svg)
}

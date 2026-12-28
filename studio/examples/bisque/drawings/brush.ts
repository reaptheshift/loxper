/* A loaded brush: a stroke is a line of points with a width at each, [x, y, width]. It comes out as one filled shape, thick where the
   brush was pressed and thin where it was lifted, with the small unevenness of a hand. Everything painted in Bisque is made with it */
export type Dab = [x: number, y: number, width: number]
export type Spot = [x: number, y: number]

const n = (v: number) => +v.toFixed(1)
/* Always the same unevenness for the same place, so nothing changes between two pictures */
const shake = (seed: number) => { const v = Math.sin(seed * 127.1) * 43758.5453; return v - Math.floor(v) - 0.5 }
/* A smooth line through every point */
const between = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)

function along(points: number[][], closed: boolean, steps = 7) {
  const at = (i: number) => (closed ? points[(i + points.length) % points.length] : points[Math.min(points.length - 1, Math.max(0, i))]), out: number[][] = []
  for (let i = 0; i < points.length - (closed ? 0 : 1); i++) for (let s = 0; s < steps; s++) out.push(at(i).map((_, k) => between(at(i - 1)[k], at(i)[k], at(i + 1)[k], at(i + 2)[k], s / steps)))
  if (!closed) out.push(points.at(-1)!)
  return out
}
const lineTo = (points: number[][]) => points.map(([x, y], i) => `${i ? "L" : "M"}${n(x)} ${n(y)}`).join("")

export function stroke(dabs: Dab[], rough = 0.09, steps = 7) {
  const line = along(dabs, false, steps), left: number[][] = [], right: number[][] = []
  line.forEach(([x, y, w], i) => {
    const [ax, ay] = line[Math.max(0, i - 1)], [bx, by] = line[Math.min(line.length - 1, i + 1)], long = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / long, ny = (bx - ax) / long
    const wl = Math.max(0.2, w / 2) * (1 + rough * shake(i + x)), wr = Math.max(0.2, w / 2) * (1 + rough * shake(i * 3 + y))
    left.push([x + nx * wl, y + ny * wl]); right.push([x - nx * wr, y - ny * wr])
  })
  /* A brush lands round, and leaves the way it was lifted */
  const end = (p: number[], w: number) => `A${n(w / 2)} ${n(w / 2)} 0 0 1 ${n(p[0])} ${n(p[1])}`
  const back = right.reverse(), last = line.at(-1)!, first = line[0]
  return `${lineTo(left)}${end(back[0], last[2]).replace("0 0 1", "0 0 0")}${lineTo(back).replace("M", "L")}${end(left[0], first[2]).replace("0 0 1", "0 0 0")}Z`
}
/* Drawn the same way round as a stroke, so where the two lie over each other stays painted */
const area = (p: number[][]) => p.reduce((sum, [x, y], i) => { const [bx, by] = p[(i + 1) % p.length]; return sum + x * by - bx * y }, 0)
export const blob = (points: Spot[]) => lineTo(along(area(points) > 0 ? [...points].reverse() : points, true)) + "Z"
/* The same line without a brush: a needle in soft clay */
export const needle = (points: number[][], closed = false) => lineTo(along(points, closed, 5)) + (closed ? "Z" : "")

// What stands where in the courtyard, in site metres. The outlines (drive, beds, walkway) are traced from the
// developer's site plan (tools/trace/courtyard.py); the equipment and planting are our own suggestion.
import YARD from '../data/real/courtyard.json'

export type Pt = [number, number]
const data = YARD as unknown as { drive: Pt[][]; island: Pt[][]; bed: Pt[][]; ribbon: Pt[][]; lawn: Pt[][] }
export const DRIVE = data.drive[0]
export const ISLAND = data.island[0]
export const RIBBONS = data.ribbon
/** the big middle bed holds three smaller fields on the sheet; the largest is the playground */
export const PLAY: Pt[] = [[53.4, 42.2], [65.6, 37.3], [66.5, 39.7], [60.2, 48.4], [57.3, 48.4]]
export const BEDS: Pt[][] = [
  [[46.3, 45.3], [51.1, 43.4], [54.4, 47.9], [54, 48.4], [50.7, 48.4]],
  [[67.3, 42.4], [69.2, 46.4], [64.8, 48.4], [63.2, 48]],
  ...data.bed.slice(1),
]
export const LAWNS = data.lawn
export const FOUNTAIN: Pt = [80.6, 48.2]
export const PERGOLA: Pt = [40.6, 35.4]

/** x, y, kind (column in trees.webp), height factor */
export const TREES: [number, number, number, number][] = [
  [47.6, 38.6, 3, 1], [50.6, 36.4, 2, 0.85], [54.2, 35.6, 4, 0.8], [57.6, 34.4, 3, 0.95], [60.4, 33.7, 2, 0.75],
  [38.7, 46.3, 4, 0.8], [39.6, 49.4, 2, 0.95], [43, 49.9, 3, 0.85],
  [48.9, 45.6, 3, 0.8], [51.6, 46.9, 2, 0.6],
  [67.6, 44.4, 3, 0.7],
  [71, 38.4, 4, 0.75], [72.7, 41.4, 3, 0.9],
  [77.6, 38.2, 2, 0.85], [79.6, 39.7, 3, 0.75], [77.4, 40.9, 4, 0.65],
  [98.6, 39.2, 0, 0.7], [101.2, 38.3, 3, 1], [101.4, 45.6, 2, 0.9], [91, 38.4, 4, 0.7], [87.3, 55.6, 3, 0.9], [33.4, 28.9, 2, 0.8],
]
/** crown sizes of the tree pictures in metres, by kind */
export const TREE_SIZE = [14.27, 11.18, 8.5, 7.04, 9.4, 12.06, 9.73, 1.75]

export const inside = ([x, y]: Pt, poly: Pt[]) => {
  let on = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i]
    const [bx, by] = poly[j]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on
  }
  return on
}
/** points every `step` metres along a closed outline, moved inwards by `inset` */
export function along(poly: Pt[], step: number, inset: number): Pt[] {
  const out: Pt[] = []
  let rest = 0
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i]
    const [bx, by] = poly[(i + 1) % poly.length]
    const len = Math.hypot(bx - ax, by - ay)
    if (len < 1e-6) continue
    const [ux, uy] = [(bx - ax) / len, (by - ay) / len]
    for (; rest < len; rest += step) {
      const p: Pt = [ax + ux * rest, ay + uy * rest]
      const a: Pt = [p[0] - uy * inset, p[1] + ux * inset]
      const b: Pt = [p[0] + uy * inset, p[1] - ux * inset]
      if (inside(a, poly)) out.push(a)
      else if (inside(b, poly)) out.push(b)
    }
    rest -= len
  }
  return out
}
let seed = 7
export const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const edgeOf = (poly: Pt[], step: number, inset: number) => along(poly, step, inset).map(([x, y]) => [x + (rnd() - 0.5) * 0.2, y + (rnd() - 0.5) * 0.2] as Pt)
/** low shrubs along the beds' edges, every second bed side */
export const SHRUBS: [number, number, number, number][] = [...BEDS, ...LAWNS.slice(0, 4)].flatMap((b) =>
  edgeOf(b, 1.15, 0.75).filter(() => rnd() > 0.35).map(([x, y]) => [x, y, 7, 0.45 + rnd() * 0.3] as [number, number, number, number]),
)
export const FLOWERS: Pt[] = BEDS.flatMap((b) => edgeOf(b, 0.16, 0.3).filter((_, i) => Math.floor(i / 22) % 3 !== 2))

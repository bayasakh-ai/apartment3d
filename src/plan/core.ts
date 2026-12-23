// The stairs, lifts and entrance doors of one floor as plain boxes (plan metres), read by scene/Core.tsx.
import type { Box3 } from './exterior'
import type { Plan, PlanCore, R } from './types'

export const LIFT_CAR = 2.2 // cabin height
export const DOOR_H = 2.1

/** Openings in the floor slab: the flights and the lift shafts. */
export function coreHoles(core: PlanCore): R[] {
  const s = core.stairs
  const well: R = core.landing === 's' ? { ...s, y1: core.treads[1] } : { ...s, y0: core.treads[0] }
  return [well, ...core.lifts.map((l) => l.shaft)]
}

/** Cut rectangles out of rectangles. */
export function subtract(rects: R[], holes: R[]): R[] {
  let out = rects
  for (const h of holes)
    out = out.flatMap((r) => {
      if (h.x0 >= r.x1 || h.x1 <= r.x0 || h.y0 >= r.y1 || h.y1 <= r.y0) return [r]
      const x0 = Math.max(r.x0, h.x0)
      const x1 = Math.min(r.x1, h.x1)
      return [
        { ...r, y1: h.y0 },
        { ...r, y0: h.y1 },
        { x0: r.x0, x1: x0, y0: Math.max(r.y0, h.y0), y1: Math.min(r.y1, h.y1) },
        { x0: x1, x1: r.x1, y0: Math.max(r.y0, h.y0), y1: Math.min(r.y1, h.y1) },
      ].filter((q) => q.x1 - q.x0 > 0.01 && q.y1 - q.y0 > 0.01)
    })
  return out
}

/**
 * Two flights per floor with a landing half-way. `top` cuts everything above that height (the section
 * view); the flights below the floor are always there, seen through the opening.
 */
export function stairBoxes(core: PlanCore, floorHeight: number, top: number) {
  const s = core.stairs
  const [t0, t1] = core.treads
  const [w0, w1] = core.spine
  const half = floorHeight / 2
  const N = 10 // risers per flight
  const dy = (t1 - t0) / N
  const south = core.landing === 's'
  const steps: Box3[] = []
  const edges: Box3[] = []
  // the thin wall between the flights, as on the sheet
  const m = (w0 + w1) / 2
  const spine: Box3[] = [{ x0: m - 0.06, x1: m + 0.06, y0: t0 - 0.05, y1: t1 + 0.05, z0: -floorHeight * 2, z1: Math.min(top, floorHeight) }]
  // y of the k-th tread counted from the floor's own landing
  const span = (k: number): [number, number] => (south ? [t1 - (k + 1) * dy, t1 - k * dy] : [t0 + k * dy, t0 + (k + 1) * dy])
  const far: R = south ? { ...s, y1: t0 } : { ...s, y0: t1 }
  const push = (list: Box3[], b: Box3) => {
    if (b.z0 >= top) return
    list.push({ ...b, z1: Math.min(b.z1, top) })
  }
  for (const base of [-floorHeight, 0]) {
    for (let k = 0; k < N; k++) {
      // up along the right-hand flight, then back along the left-hand one
      const up = base + ((k + 1) * half) / N
      const [a, b] = span(k)
      push(steps, { x0: m + 0.06, x1: s.x1, y0: a, y1: b, z0: up - 0.24, z1: up })
      const back = base + half + ((k + 1) * half) / N
      const [c, d] = span(N - 1 - k)
      if (k < N - 1) push(steps, { x0: s.x0, x1: m - 0.06, y0: c, y1: d, z0: back - 0.24, z1: back })
      // the dark strip on every tread's edge
      push(edges, { x0: m + 0.06, x1: s.x1, y0: south ? b - 0.04 : a, y1: south ? b : a + 0.04, z0: up, z1: up + 0.006 })
      if (k < N - 1) push(edges, { x0: s.x0, x1: m - 0.06, y0: south ? c : d - 0.04, y1: south ? c + 0.04 : d, z0: back, z1: back + 0.006 })
    }
    push(steps, { ...far, z0: base + half - 0.2, z1: base + half })
  }
  return { steps, edges, spine }
}

/** The inside of the stairwell and the shafts under the opened floor, so an opening shows depth, not the sky. */
export function wellBoxes(core: PlanCore, depth: number): Box3[] {
  const out: Box3[] = []
  const t = 0.05
  for (const r of [core.stairs, ...core.lifts.map((l) => l.shaft)]) {
    out.push(
      { x0: r.x0, x1: r.x0 + t, y0: r.y0, y1: r.y1, z0: -depth, z1: -0.01 },
      { x0: r.x1 - t, x1: r.x1, y0: r.y0, y1: r.y1, z0: -depth, z1: -0.01 },
      { x0: r.x0, x1: r.x1, y0: r.y0, y1: r.y0 + t, z0: -depth, z1: -0.01 },
      { x0: r.x0, x1: r.x1, y0: r.y1 - t, y1: r.y1, z0: -depth, z1: -0.01 },
      { ...r, z0: -depth - 0.1, z1: -depth },
    )
  }
  return out
}

/** Entrance doors: a closed leaf in a frame. */
export function doorBoxes(plan: Plan, top: number) {
  const leaf: Box3[] = []
  const frame: Box3[] = []
  const h = Math.min(DOOR_H, top)
  for (const d of plan.doors ?? []) {
    const along = d.axis === 'h' ? ([d.x0, d.x1] as const) : ([d.y0, d.y1] as const)
    const mid = d.axis === 'h' ? (d.y0 + d.y1) / 2 : (d.x0 + d.x1) / 2
    const th = d.axis === 'h' ? d.y1 - d.y0 : d.x1 - d.x0
    const put = (a0: number, a1: number, t: number, z0: number, z1: number): Box3 =>
      d.axis === 'h' ? { x0: a0, x1: a1, y0: mid - t / 2, y1: mid + t / 2, z0, z1 } : { y0: a0, y1: a1, x0: mid - t / 2, x1: mid + t / 2, z0, z1 }
    leaf.push(put(along[0] + 0.05, along[1] - 0.05, 0.06, 0, h - (top > DOOR_H ? 0.05 : 0)))
    frame.push(put(along[0], along[0] + 0.05, th + 0.03, 0, h), put(along[1] - 0.05, along[1], th + 0.03, 0, h))
    if (top > DOOR_H) frame.push(put(along[0], along[1], th + 0.03, h - 0.05, h))
  }
  return { leaf, frame }
}

import type { Plan, PlanWindow, R } from './types'

// Exterior details derived from the plan: window frames on the outside face, and balconies
// in front of living-room windows. Boxes are in plan metres with a height range (floor-relative).

export type Box3 = R & { z0: number; z1: number }
export type ExteriorParts = { frames: Box3[]; balconySlabs: Box3[]; balconyGlass: Box3[]; balconyRails: Box3[] }

const SILL = 0.85
const HEAD = 2.4
const FRAME = 0.07 // frame profile width
const PROTRUDE = 0.06
const BALCONY_DEPTH = 1.3
const RAIL_H = 1.05

const inRooms = (plan: Plan, x: number, y: number) => plan.rooms.some((r) => r.rects.some((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1))

/** +1 / -1 = direction (across the wall) that points outside the building, or 0 if unclear. */
function outward(plan: Plan, w: PlanWindow): 1 | -1 | 0 {
  const cx = (w.x0 + w.x1) / 2
  const cy = (w.y0 + w.y1) / 2
  const probe = 0.5
  const plus = w.axis === 'h' ? inRooms(plan, cx, w.y1 + probe) : inRooms(plan, w.x1 + probe, cy)
  const minus = w.axis === 'h' ? inRooms(plan, cx, w.y0 - probe) : inRooms(plan, w.x0 - probe, cy)
  if (plus && !minus) return -1
  if (minus && !plus) return 1
  return 0
}

/** Build a box from "along the wall" [a0,a1] and "across" [c0,c1] for a wall of the given axis. */
function box(axis: 'h' | 'v', a0: number, a1: number, c0: number, c1: number, z0: number, z1: number): Box3 {
  const [lo, hi] = [Math.min(c0, c1), Math.max(c0, c1)]
  return axis === 'h' ? { x0: a0, x1: a1, y0: lo, y1: hi, z0, z1 } : { y0: a0, y1: a1, x0: lo, x1: hi, z0, z1 }
}

export function exteriorParts(plan: Plan, balconies: boolean): ExteriorParts {
  const out: ExteriorParts = { frames: [], balconySlabs: [], balconyGlass: [], balconyRails: [] }
  const livingRects = plan.rooms.filter((r) => r.kind === 'living').flatMap((r) => r.rects)

  for (const w of plan.windows) {
    const s = outward(plan, w)
    if (!s) continue
    const [a0, a1] = w.axis === 'h' ? [w.x0, w.x1] : [w.y0, w.y1]
    const face = w.axis === 'h' ? (s > 0 ? w.y1 : w.y0) : s > 0 ? w.x1 : w.x0
    const len = a1 - a0

    // frame ring + centre mullion + projecting sill
    out.frames.push(
      box(w.axis, a0, a0 + FRAME, face, face + s * PROTRUDE, SILL, HEAD),
      box(w.axis, a1 - FRAME, a1, face, face + s * PROTRUDE, SILL, HEAD),
      box(w.axis, a0, a1, face, face + s * PROTRUDE, HEAD - FRAME, HEAD + 0.02),
      box(w.axis, a0 - 0.04, a1 + 0.04, face - s * 0.02, face + s * 0.16, SILL - 0.05, SILL),
    )
    if (len > 1.8) {
      const c = (a0 + a1) / 2
      out.frames.push(box(w.axis, c - FRAME / 2, c + FRAME / 2, face, face + s * PROTRUDE, SILL, HEAD))
    }

    // balcony in front of living-room windows
    if (!balconies || len < 1.2) continue
    const cx = (w.x0 + w.x1) / 2
    const cy = (w.y0 + w.y1) / 2
    const living = livingRects.some((q) => gapTo(q, cx, cy) < 0.5)
    if (!living) continue
    const b0 = a0 - 0.3
    const b1 = a1 + 0.3
    const far = face + s * BALCONY_DEPTH
    out.balconySlabs.push(box(w.axis, b0, b1, face, far, -0.18, 0))
    out.balconyGlass.push(
      box(w.axis, b0, b1, far - s * 0.04, far - s * 0.01, 0.1, RAIL_H),
      box(w.axis, b0, b0 + 0.03, face, far, 0.1, RAIL_H),
      box(w.axis, b1 - 0.03, b1, face, far, 0.1, RAIL_H),
    )
    out.balconyRails.push(
      box(w.axis, b0, b1, far - s * 0.05, far, RAIL_H, RAIL_H + 0.05),
      box(w.axis, b0, b0 + 0.05, face, far, RAIL_H, RAIL_H + 0.05),
      box(w.axis, b1 - 0.05, b1, face, far, RAIL_H, RAIL_H + 0.05),
    )
  }
  return out
}

function gapTo(q: R, x: number, y: number) {
  return Math.max(0, q.x0 - x, x - q.x1) + Math.max(0, q.y0 - y, y - q.y1)
}

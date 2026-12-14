import type { Opening, UnitType } from '../data/types'

export const WALL_T = 0.15
export const DOOR_HEAD = 2.1
export const SILL = 0.85
export const WINDOW_HEAD = 2.4

/** A box in unit-local plan space: centre (x, y) on the plan, z = height of the centre. */
export type Box = { x: number; y: number; z: number; sx: number; sy: number; sz: number; kind: 'wall' | 'glass' }

type Seg = { axis: 'h' | 'v'; at: number; from: number; to: number }

const r = (n: number) => Math.round(n * 1000) / 1000

/** Collect every room edge, then merge overlapping edges on the same line so shared walls are drawn once. */
function wallLines(t: UnitType): Seg[] {
  const groups = new Map<string, [number, number][]>()
  const add = (axis: 'h' | 'v', at: number, a: number, b: number) => {
    const key = `${axis}:${r(at)}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push([Math.min(a, b), Math.max(a, b)])
  }
  for (const room of t.plan) {
    add('h', room.y, room.x, room.x + room.w)
    add('h', room.y + room.d, room.x, room.x + room.w)
    add('v', room.x, room.y, room.y + room.d)
    add('v', room.x + room.w, room.y, room.y + room.d)
  }
  const out: Seg[] = []
  for (const [key, spans] of groups) {
    const [axis, atStr] = key.split(':') as ['h' | 'v', string]
    spans.sort((p, q) => p[0] - q[0])
    let [cs, ce] = spans[0]
    for (let i = 1; i < spans.length; i++) {
      const [s, e] = spans[i]
      if (s <= ce + 1e-6) ce = Math.max(ce, e)
      else {
        out.push({ axis, at: +atStr, from: cs, to: ce })
        ;[cs, ce] = [s, e]
      }
    }
    out.push({ axis, at: +atStr, from: cs, to: ce })
  }
  return out
}

function onLine(o: Opening, s: Seg) {
  return o.axis === s.axis && Math.abs(o.at - s.at) < 1e-6 && o.from < s.to && o.to > s.from
}

function pushBox(out: Box[], s: Seg, a: number, b: number, z0: number, z1: number, kind: Box['kind'], thick = WALL_T) {
  if (b - a < 1e-3 || z1 - z0 < 1e-3) return
  const mid = (a + b) / 2
  const len = b - a
  const h = z1 - z0
  if (s.axis === 'h') out.push({ x: mid, y: s.at, z: z0 + h / 2, sx: len, sy: thick, sz: h, kind })
  else out.push({ x: s.at, y: mid, z: z0 + h / 2, sx: thick, sy: len, sz: h, kind })
}

/** Turn a unit type's rooms + openings into wall and glass boxes. */
export function buildUnitBoxes(t: UnitType, wallHeight: number): Box[] {
  const out: Box[] = []
  for (const s of wallLines(t)) {
    const ops = t.openings.filter((o) => onLine(o, s)).sort((p, q) => p.from - q.from)
    let cursor = s.from
    for (const o of ops) {
      const a = Math.max(o.from, s.from)
      const b = Math.min(o.to, s.to)
      pushBox(out, s, cursor, a, 0, wallHeight, 'wall') // solid wall up to the opening
      if (o.kind === 'door') {
        pushBox(out, s, a, b, DOOR_HEAD, wallHeight, 'wall')
      } else {
        pushBox(out, s, a, b, 0, SILL, 'wall')
        pushBox(out, s, a, b, WINDOW_HEAD, wallHeight, 'wall')
        pushBox(out, s, a, b, SILL, WINDOW_HEAD, 'glass', 0.03)
      }
      cursor = b
    }
    pushBox(out, s, cursor, s.to, 0, wallHeight, 'wall')
  }
  return out
}

/** Section cut: keep only what is below `h` (used for the dollhouse floor view). */
export function cutBoxes(boxes: Box[], h: number): Box[] {
  const out: Box[] = []
  for (const b of boxes) {
    const z0 = b.z - b.sz / 2
    const z1 = Math.min(b.z + b.sz / 2, h)
    if (z1 - z0 < 1e-3) continue
    out.push({ ...b, z: (z0 + z1) / 2, sz: z1 - z0 })
  }
  return out
}

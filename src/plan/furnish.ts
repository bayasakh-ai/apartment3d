import type { Plan, PlanFurniture, PlanRoom, R } from './types'

// Places simple furniture in rooms that have none, so imported plans read as homes, not empty boxes.
// Rules are deliberately simple: the window wall is the "front"; beds go with the head on the opposite wall,
// the sofa and TV face each other across the room, kitchens get a counter on the longest wall.

type Edge = 'n' | 's' | 'w' | 'e' // n = y0 (top of drawing), s = y1, w = x0, e = x1
const INSET = 0.06

const area = (r: R) => (r.x1 - r.x0) * (r.y1 - r.y0)
const gap = (a: R, b: R) => Math.max(0, a.x0 - b.x1, b.x0 - a.x1) + Math.max(0, a.y0 - b.y1, b.y0 - a.y1)
const opposite = (e: Edge): Edge => ({ n: 's', s: 'n', w: 'e', e: 'w' })[e] as Edge
const sides = (e: Edge): [Edge, Edge] => (e === 'n' || e === 's' ? ['w', 'e'] : ['n', 's'])
const wallLen = (r: R, e: Edge) => (e === 'n' || e === 's' ? r.x1 - r.x0 : r.y1 - r.y0)
const depthFrom = (r: R, e: Edge) => (e === 'n' || e === 's' ? r.y1 - r.y0 : r.x1 - r.x0)

/** Box of `len` along wall `e`, `dep` deep, centred at fraction `at` of the wall, `off` metres away from it. */
function against(r: R, e: Edge, len: number, dep: number, at = 0.5, off = 0): R {
  const L = wallLen(r, e)
  const c = (e === 'n' || e === 's' ? r.x0 : r.y0) + L * at
  const a0 = c - len / 2
  const a1 = c + len / 2
  switch (e) {
    case 'n':
      return { x0: a0, x1: a1, y0: r.y0 + INSET + off, y1: r.y0 + INSET + off + dep }
    case 's':
      return { x0: a0, x1: a1, y1: r.y1 - INSET - off, y0: r.y1 - INSET - off - dep }
    case 'w':
      return { y0: a0, y1: a1, x0: r.x0 + INSET + off, x1: r.x0 + INSET + off + dep }
    case 'e':
      return { y0: a0, y1: a1, x1: r.x1 - INSET - off, x0: r.x1 - INSET - off - dep }
  }
}

function windowEdge(plan: Plan, room: PlanRoom, main: R): Edge | null {
  const wins = plan.windows.filter((w) => gap(w, main) < 0.4)
  if (!wins.length) return null
  const w = wins.sort((a, b) => area(b) - area(a))[0]
  const cx = (w.x0 + w.x1) / 2
  const cy = (w.y0 + w.y1) / 2
  const d: [Edge, number][] = [
    ['n', Math.abs(cy - main.y0)],
    ['s', Math.abs(cy - main.y1)],
    ['w', Math.abs(cx - main.x0)],
    ['e', Math.abs(cx - main.x1)],
  ]
  void room
  return d.sort((a, b) => a[1] - b[1])[0][0]
}

function furnishRoom(plan: Plan, room: PlanRoom): PlanFurniture[] {
  const main = [...room.rects].sort((a, b) => area(b) - area(a))[0]
  if (!main) return []
  const out: PlanFurniture[] = []
  const add = (r: R, kind: PlanFurniture['kind'], h: number) => out.push({ ...r, kind, h, room: room.id })
  const w = main.x1 - main.x0
  const d = main.y1 - main.y0
  const win: Edge = windowEdge(plan, room, main) ?? (w >= d ? 'n' : 'w')

  if (room.kind === 'bedroom') {
    const head = opposite(win)
    const L = wallLen(main, head)
    const D = depthFrom(main, head)
    if (D < 2.5 || L < 1.2) return out
    const bedW = L >= 2.8 && D >= 3 ? 1.6 : 0.9
    add(against(main, head, bedW, 2.0, 0.5), 'bed', 0.5)
    if (L / 2 - bedW / 2 >= 1.15) add(against(main, head, 1.0, 0.6, (INSET + 0.55) / L), 'wardrobe', 2.1)
  } else if (room.kind === 'living') {
    const [s1, s2] = sides(win)
    const L = wallLen(main, s1)
    const W = depthFrom(main, s1)
    if (L < 2.6 || W < 2.4) return out
    add(against(main, s1, 2.2, 0.9, 0.55), 'sofa', 0.8)
    add(against(main, s1, 2.4, 2.0, 0.55, 0.95), 'rug', 0.01)
    add(against(main, s1, 1.1, 0.6, 0.55, 1.35), 'table', 0.4)
    if (W >= 3.2) add(against(main, s2, 1.6, 0.4, 0.55), 'tv', 0.55)
  } else if (room.kind === 'kitchen') {
    const edges: Edge[] = (['n', 's', 'w', 'e'] as Edge[]).filter((e) => e !== win)
    const e = edges.sort((a, b) => wallLen(main, b) - wallLen(main, a))[0]
    const L = wallLen(main, e)
    if (L < 1.5 || depthFrom(main, e) < 1.6) return out
    add(against(main, e, Math.min(L - 0.3, 3.2), 0.6, 0.5), 'counter', 0.9)
  } else if (room.kind === 'bath') {
    const e: Edge = w >= d ? 'n' : 'w'
    const L = wallLen(main, e)
    if (L < 1.7 || depthFrom(main, e) < 1.3) return out
    add(against(main, e, 1.6, 0.75, (INSET + 0.8) / L), 'tub', 0.55)
  }
  return out
}

/** Furniture for every apartment room that has none yet. */
export function autoFurnish(plan: Plan): PlanFurniture[] {
  const has = new Set(plan.furniture.map((f) => f.room))
  return plan.rooms.filter((r) => r.unit && !has.has(r.id)).flatMap((r) => furnishRoom(plan, r))
}

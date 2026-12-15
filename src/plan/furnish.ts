import type { Plan, PlanFurniture, PlanRoom, R } from './types'

// Places furniture in rooms that have none, so plans read as homes, not empty boxes.
// The window wall is the room's "front": beds have their head on the opposite wall, the sofa and TV face
// each other across the room, kitchens line the back wall, and the dining table sits between.

export type Edge = 'n' | 's' | 'w' | 'e' // n = y0 (top of drawing), s = y1, w = x0, e = x1
const INSET = 0.05

const area = (r: R) => (r.x1 - r.x0) * (r.y1 - r.y0)
const gap = (a: R, b: R) => Math.max(0, a.x0 - b.x1, b.x0 - a.x1) + Math.max(0, a.y0 - b.y1, b.y0 - a.y1)
export const opposite = (e: Edge): Edge => ({ n: 's', s: 'n', w: 'e', e: 'w' })[e] as Edge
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

/**
 * The largest clear rectangle inside a room (rooms traced from drawings are made of many strips).
 * Rasterises the room on a 10 cm grid and runs the classic largest-rectangle-in-histogram scan.
 */
export function mainRect(room: PlanRoom): R | null {
  const rs = room.rects
  if (!rs.length) return null
  if (rs.length === 1) return rs[0]
  const S = 0.1
  const x0 = Math.min(...rs.map((r) => r.x0))
  const y0 = Math.min(...rs.map((r) => r.y0))
  const W = Math.ceil((Math.max(...rs.map((r) => r.x1)) - x0) / S)
  const H = Math.ceil((Math.max(...rs.map((r) => r.y1)) - y0) / S)
  const grid = new Uint8Array(W * H)
  for (const r of rs) {
    const i0 = Math.max(0, Math.round((r.x0 - x0) / S))
    const i1 = Math.min(W, Math.round((r.x1 - x0) / S))
    const j0 = Math.max(0, Math.round((r.y0 - y0) / S))
    const j1 = Math.min(H, Math.round((r.y1 - y0) / S))
    for (let j = j0; j < j1; j++) grid.fill(1, j * W + i0, j * W + i1)
  }
  const h = new Int32Array(W)
  let best = { a: 0, i0: 0, i1: 0, j0: 0, j1: 0 }
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) h[i] = grid[j * W + i] ? h[i] + 1 : 0
    const st: number[] = []
    for (let i = 0; i <= W; i++) {
      const cur = i < W ? h[i] : 0
      while (st.length && h[st[st.length - 1]] >= cur) {
        const top = st.pop()!
        const left = st.length ? st[st.length - 1] + 1 : 0
        const a = h[top] * (i - left)
        if (a > best.a) best = { a, i0: left, i1: i, j0: j - h[top] + 1, j1: j + 1 }
      }
      st.push(i)
    }
  }
  if (!best.a) return rs[0]
  return { x0: x0 + best.i0 * S, x1: x0 + best.i1 * S, y0: y0 + best.j0 * S, y1: y0 + best.j1 * S }
}

function windowEdge(plan: Plan, main: R): Edge | null {
  const wins = plan.windows.filter((w) => gap(w, main) < 0.6)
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
  return d.sort((a, b) => a[1] - b[1])[0][0]
}

/** A box placed by fractions of the room: `u` from the back wall (0) to the window (1), `v` across. */
function inRoom(r: R, win: Edge, lenAcross: number, depAlong: number, u: number, v: number): R {
  const back = opposite(win)
  const across = sides(win)
  const D = depthFrom(r, back)
  const L = wallLen(r, back)
  const along = D * u
  const at = L * v
  if (back === 'n' || back === 's') {
    const y = back === 'n' ? r.y0 + along : r.y1 - along
    const x = (across[0] === 'w' ? r.x0 : r.x1) + (across[0] === 'w' ? at : -at)
    return { x0: x - lenAcross / 2, x1: x + lenAcross / 2, y0: y - depAlong / 2, y1: y + depAlong / 2 }
  }
  const x = back === 'w' ? r.x0 + along : r.x1 - along
  const y = (across[0] === 'n' ? r.y0 : r.y1) + (across[0] === 'n' ? at : -at)
  return { y0: y - lenAcross / 2, y1: y + lenAcross / 2, x0: x - depAlong / 2, x1: x + depAlong / 2 }
}

function furnishRoom(plan: Plan, room: PlanRoom): PlanFurniture[] {
  const main = mainRect(room)
  if (!main) return []
  const out: PlanFurniture[] = []
  const add = (r: R, kind: PlanFurniture['kind'], h: number, face?: Edge) => out.push({ ...r, kind, h, room: room.id, face })
  const w = main.x1 - main.x0
  const d = main.y1 - main.y0
  const win: Edge = windowEdge(plan, main) ?? (w >= d ? 'n' : 'w')
  const back = opposite(win)
  const name = room.name.toLowerCase()

  if (room.kind === 'bedroom') {
    const L = wallLen(main, back)
    const D = depthFrom(main, back)
    if (D < 2.4 || L < 1.2) return out
    const bedW = L >= 2.7 && D >= 2.9 ? 1.6 : L >= 2.2 ? 1.2 : 0.9
    const bedAt = L >= 3.6 ? 0.42 : 0.5
    add(against(main, back, bedW, 2.05, bedAt), 'bed', 0.5, win)
    const sideRoom = (L * bedAt - bedW / 2) / L
    if (sideRoom * L >= 0.55) add(against(main, back, 0.45, 0.4, (L * bedAt - bedW / 2 - 0.3) / L), 'nightstand', 0.5, win)
    if (((1 - bedAt) * L - bedW / 2) >= 0.55) add(against(main, back, 0.45, 0.4, (L * bedAt + bedW / 2 + 0.3) / L), 'nightstand', 0.5, win)
    // wardrobe on a side wall, near the back
    const [s1] = sides(win)
    const sideL = wallLen(main, s1)
    if (sideL - 2.1 >= 0.9 && depthFrom(main, s1) >= bedW + 1.2) {
      const len = Math.min(1.8, sideL - 2.3)
      if (len >= 0.9) add(against(main, s1, len, 0.6, (sideL - len / 2 - 0.1) / sideL), 'wardrobe', 2.2, opposite(s1))
    }
    if (D >= 3.2) add(inRoom(main, win, Math.min(bedW + 0.8, L - 0.4), 1.2, 0.72, bedAt), 'rug', 0.01)
  } else if (room.kind === 'living') {
    const combined = /kitchen|гал тогоо/.test(name)
    const [s1, s2] = sides(win)
    const D = depthFrom(main, back)
    const L = wallLen(main, back)
    if (D < 2.6 || L < 2.4) return out
    const kitchenDepth = combined && D >= 5 ? 0.42 : 0 // share of the room given to kitchen + dining
    const lc = kitchenDepth ? kitchenDepth + (1 - kitchenDepth) * 0.55 : 0.55 // centre of the sitting area
    const sideL = wallLen(main, s1)
    const sofaLen = Math.min(2.4, Math.max(1.6, sideL * (1 - kitchenDepth) - 0.6))
    // sitting area: sofa on one side wall, TV on the other, rug and table between
    const s1At = lc
    add(against(main, s1, sofaLen, 0.92, s1At), 'sofa', 0.82, opposite(s1))
    if (L >= 3.0) add(against(main, s2, Math.min(1.8, sofaLen), 0.42, s1At), 'tv', 0.55, opposite(s2))
    if (L >= 3.4) {
      add(against(main, s1, Math.min(2.4, sofaLen + 0.2), Math.min(1.8, L - 2.0), s1At, 0.7), 'rug', 0.01)
      add(against(main, s1, 0.9, 0.55, s1At, 1.2), 'table', 0.42)
    }
    if (kitchenDepth) {
      add(against(main, back, Math.min(L - 0.4, 3.4), 0.62, 0.5), 'counter', 0.9, win)
      if (D >= 5.8) add(inRoom(main, win, 1.4, 0.85, 0.26, 0.5), 'dining', 0.75)
    }
    add(against(main, win, 0.4, 0.4, 0.08), 'plant', 1.1)
  } else if (room.kind === 'kitchen') {
    const edges: Edge[] = (['n', 's', 'w', 'e'] as Edge[]).filter((e) => e !== win)
    const e = edges.sort((a, b) => wallLen(main, b) - wallLen(main, a))[0]
    const L = wallLen(main, e)
    if (L < 1.5 || depthFrom(main, e) < 1.6) return out
    add(against(main, e, Math.min(L - 0.3, 3.4), 0.62, 0.5), 'counter', 0.9, opposite(e))
    if (depthFrom(main, e) >= 2.9 && wallLen(main, e) >= 2.2) add(against(main, e, 1.3, 0.85, 0.5, 1.4), 'dining', 0.75)
  } else if (room.kind === 'bath') {
    const e: Edge = w >= d ? 'n' : 'w'
    const L = wallLen(main, e)
    const D = depthFrom(main, e)
    if (L < 1.4 || D < 1.2) return out
    if (L >= 1.6) add(against(main, e, 1.6, 0.72, (INSET + 0.8) / L), 'tub', 0.56, opposite(e))
    const o = opposite(e)
    const left = L >= 1.6 ? 0.25 : 0.5
    if (D >= 1.5) {
      add(against(main, o, 0.4, 0.62, left), 'toilet', 0.8, e)
      if (L >= 1.6) add(against(main, o, 0.6, 0.46, Math.min(0.8, left + 0.45)), 'basin', 0.85, e)
    }
  } else if (room.kind === 'hall') {
    const e = (['n', 's', 'w', 'e'] as Edge[]).sort((a, b) => wallLen(main, b) - wallLen(main, a))[0]
    const L = wallLen(main, e)
    if (L >= 1.2 && depthFrom(main, e) >= 1.3) add(against(main, e, Math.min(1.4, L - 0.9), 0.38, 0.5), 'cabinet', 1.1, opposite(e))
  } else if (room.kind === 'balcony') {
    const e = (['n', 's', 'w', 'e'] as Edge[]).sort((a, b) => wallLen(main, a) - wallLen(main, b))[0]
    if (depthFrom(main, e) >= 1) add(against(main, e, 0.4, 0.4, 0.5), 'plant', 1.0)
  } else if (room.kind === 'other' && /dressing|хувцас/.test(name)) {
    for (const e of sides(win)) {
      const L = wallLen(main, e)
      if (L >= 1.2) add(against(main, e, Math.min(L - 0.4, 3), 0.6, 0.5), 'wardrobe', 2.2, opposite(e))
    }
  }
  return out
}

/** Furniture for every apartment room that has none yet. */
export function autoFurnish(plan: Plan): PlanFurniture[] {
  const has = new Set(plan.furniture.map((f) => f.room))
  return plan.rooms.filter((r) => r.unit && !has.has(r.id)).flatMap((r) => furnishRoom(plan, r))
}

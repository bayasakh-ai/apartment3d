import type { Opening, Room, UnitType } from '../data/types'

// Editor space: meters, x to the right, y downward (same as the plan image).
export type ERoom = Room
export type EOpening = { id: string; kind: 'door' | 'window'; axis: 'h' | 'v'; at: number; from: number; to: number }
export type WindowSide = 'top' | 'bottom' | 'left' | 'right'

export type EditorDoc = {
  unitId: string
  unitName: string
  rooms: number
  windowSide: WindowSide
  ppm: number // image pixels per meter
  scaled: boolean // true once the user calibrated the scale
  imageOpacity: number
  roomsList: ERoom[]
  openings: EOpening[]
}

export const EMPTY_DOC: EditorDoc = {
  unitId: 'C',
  unitName: 'Type C',
  rooms: 2,
  windowSide: 'top',
  ppm: 50,
  scaled: false,
  imageOpacity: 0.6,
  roomsList: [],
  openings: [],
}

export const ROOM_KINDS: Room['kind'][] = ['living', 'bedroom', 'kitchen', 'bath', 'hall']

export const round = (v: number, step = 0.01) => Math.round(v / step) * step
export const cm = (v: number) => Math.round(v * 100) / 100
export const uid = () => Math.random().toString(36).slice(2, 9)

/** Snap a value to the nearest candidate within `tol`, otherwise to the grid. */
export function snap(v: number, candidates: number[], tol: number, grid: number) {
  let best = v
  let bestD = tol
  for (const c of candidates) {
    const d = Math.abs(c - v)
    if (d < bestD) {
      bestD = d
      best = c
    }
  }
  return bestD < tol ? best : round(v, grid)
}

export function edgeCandidates(rooms: ERoom[], skipId?: string) {
  const xs: number[] = []
  const ys: number[] = []
  for (const r of rooms) {
    if (r.id === skipId) continue
    xs.push(r.x, r.x + r.w)
    ys.push(r.y, r.y + r.d)
  }
  return { xs, ys }
}

/** Find the room edge nearest to a dragged line and turn the drag into an opening on it. */
export function snapOpening(rooms: ERoom[], a: { x: number; y: number }, b: { x: number; y: number }, tol: number) {
  const horizontal = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y)
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  let best: { axis: 'h' | 'v'; at: number; lo: number; hi: number } | null = null
  let bestD = tol
  for (const r of rooms) {
    const edges = horizontal
      ? [
          { axis: 'h' as const, at: r.y, lo: r.x, hi: r.x + r.w },
          { axis: 'h' as const, at: r.y + r.d, lo: r.x, hi: r.x + r.w },
        ]
      : [
          { axis: 'v' as const, at: r.x, lo: r.y, hi: r.y + r.d },
          { axis: 'v' as const, at: r.x + r.w, lo: r.y, hi: r.y + r.d },
        ]
    for (const e of edges) {
      const along = horizontal ? mid.x : mid.y
      const across = horizontal ? mid.y : mid.x
      if (along < e.lo - tol || along > e.hi + tol) continue
      const d = Math.abs(across - e.at)
      if (d < bestD) {
        bestD = d
        best = e
      }
    }
  }
  if (!best) return null
  const p = horizontal ? [a.x, b.x] : [a.y, b.y]
  const from = cm(Math.max(Math.min(...p), best.lo))
  const to = cm(Math.min(Math.max(...p), best.hi))
  if (to - from < 0.3) return null
  return { axis: best.axis, at: cm(best.at), from, to }
}

/** Convert the drawing into the viewer's UnitType: origin at the corner, window side at y = 0. */
export function toUnitType(doc: EditorDoc): UnitType | null {
  if (!doc.roomsList.length) return null
  const minX = Math.min(...doc.roomsList.map((r) => r.x))
  const minY = Math.min(...doc.roomsList.map((r) => r.y))
  const maxX = Math.max(...doc.roomsList.map((r) => r.x + r.w))
  const maxY = Math.max(...doc.roomsList.map((r) => r.y + r.d))

  // point transform so that the chosen window side becomes y = 0
  const T = (x: number, y: number): [number, number] => {
    switch (doc.windowSide) {
      case 'top':
        return [x - minX, y - minY]
      case 'bottom':
        return [maxX - x, maxY - y]
      case 'left':
        return [maxY - y, x - minX]
      case 'right':
        return [y - minY, maxX - x]
    }
  }
  const swap = doc.windowSide === 'left' || doc.windowSide === 'right'
  const width = cm(swap ? maxY - minY : maxX - minX)
  const depth = cm(swap ? maxX - minX : maxY - minY)

  const plan: Room[] = doc.roomsList.map((r) => {
    const [x1, y1] = T(r.x, r.y)
    const [x2, y2] = T(r.x + r.w, r.y + r.d)
    return { id: r.id, name: r.name, kind: r.kind, x: cm(Math.min(x1, x2)), y: cm(Math.min(y1, y2)), w: cm(Math.abs(x2 - x1)), d: cm(Math.abs(y2 - y1)) }
  })

  const openings: Opening[] = doc.openings.map((o) => {
    const p1 = o.axis === 'h' ? T(o.from, o.at) : T(o.at, o.from)
    const p2 = o.axis === 'h' ? T(o.to, o.at) : T(o.at, o.to)
    const horizontal = Math.abs(p1[1] - p2[1]) < 1e-6
    return horizontal
      ? { kind: o.kind, axis: 'h', at: cm(p1[1]), from: cm(Math.min(p1[0], p2[0])), to: cm(Math.max(p1[0], p2[0])) }
      : { kind: o.kind, axis: 'v', at: cm(p1[0]), from: cm(Math.min(p1[1], p2[1])), to: cm(Math.max(p1[1], p2[1])) }
  })

  return { id: doc.unitId, name: doc.unitName, rooms: doc.rooms, width, depth, plan, openings, furniture: [] }
}

export function warnings(doc: EditorDoc, t: UnitType | null): string[] {
  const out: string[] = []
  if (!doc.scaled) out.push('Scale not set yet: use the Scale tool on a known dimension.')
  if (!t) return out
  const rs = doc.roomsList
  for (let i = 0; i < rs.length; i++)
    for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i]
      const b = rs[j]
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
      const oy = Math.min(a.y + a.d, b.y + b.d) - Math.max(a.y, b.y)
      if (ox > 0.02 && oy > 0.02) out.push(`"${a.name}" and "${b.name}" overlap.`)
    }
  if (!t.openings.some((o) => o.kind === 'window' && o.axis === 'h' && Math.abs(o.at) < 1e-6))
    out.push('No window on the window side. Check the "Window side" setting.')
  if (!t.openings.some((o) => o.kind === 'door' && o.axis === 'h' && Math.abs(o.at - t.depth) < 1e-6))
    out.push('No entry door on the corridor side (opposite the windows).')
  return out
}

export function toTypeScript(t: UnitType) {
  const name = `TYPE_${t.id.replace(/\W/g, '_').toUpperCase()}`
  return `export const ${name}: UnitType = ${JSON.stringify(t, null, 2)}\n`
}

const KEY = 'apt3d-editor-v1'
export function loadDoc(): EditorDoc {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...EMPTY_DOC, ...JSON.parse(raw) }
  } catch {
    /* storage unavailable */
  }
  return EMPTY_DOC
}
export function saveDoc(doc: EditorDoc) {
  try {
    localStorage.setItem(KEY, JSON.stringify(doc))
  } catch {
    /* storage unavailable */
  }
}

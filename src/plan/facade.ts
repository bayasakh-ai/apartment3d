import type { Box3 } from './exterior'
import type { Plan, R } from './types'

// The outside of a building, rebuilt from its footprint so corners are always clean.
// Traced plans are made of many wall pieces that leave steps, gaps and overlaps on the outside;
// here the floor is rasterised (10 cm), closed, and its outline walked: each outline stretch is
// a solid wall, a wall with a window, or the glazed front of a balcony.

const S = 0.1 // grid size, m
const T = 0.3 // facade thickness, m
const SILL = 0.85
const HEAD = 2.45
const FRAME = 0.06
const RECESS = 0.16 // how deep the windows sit
const BAND = 0.06
const FIN = 0.28 // side fins of the balconies
const PARAPET = 0.95

/** `skip`: faces never seen from outside, by letter (n s w e, t top, b bottom) */
export type ShellBox = Box3 & { skip?: string }
export type Facade = {
  walls: ShellBox[]
  glass: ShellBox[]
  frames: ShellBox[]
  balconyGlass: ShellBox[]
  balconyRails: ShellBox[]
  slab: R[]
  /** the band that marks each floor on the outside */
  bands: ShellBox[]
  /** the wall around the roof */
  parapet: Box3[]
}

type Grid = { w: number; h: number; x0: number; y0: number; a: Uint8Array }

function grid(rects: R[], x0: number, y0: number, w: number, h: number): Grid {
  const a = new Uint8Array(w * h)
  for (const r of rects) {
    const i0 = Math.max(0, Math.round((r.x0 - x0) / S))
    const i1 = Math.min(w, Math.round((r.x1 - x0) / S))
    const j0 = Math.max(0, Math.round((r.y0 - y0) / S))
    const j1 = Math.min(h, Math.round((r.y1 - y0) / S))
    for (let j = j0; j < j1; j++) a.fill(1, j * w + i0, j * w + i1)
  }
  return { w, h, x0, y0, a }
}
const at = (g: Grid, i: number, j: number) => (i < 0 || j < 0 || i >= g.w || j >= g.h ? 0 : g.a[j * g.w + i])

function morph(g: Grid, r: number, dilate: boolean): Grid {
  // separable square structuring element
  const tmp = new Uint8Array(g.w * g.h)
  const out = new Uint8Array(g.w * g.h)
  for (let j = 0; j < g.h; j++)
    for (let i = 0; i < g.w; i++) {
      let v = dilate ? 0 : 1
      for (let k = -r; k <= r; k++) {
        const x = at(g, i + k, j)
        if (dilate ? x : !x) {
          v = dilate ? 1 : 0
          break
        }
      }
      tmp[j * g.w + i] = v
    }
  const t: Grid = { ...g, a: tmp }
  for (let j = 0; j < g.h; j++)
    for (let i = 0; i < g.w; i++) {
      let v = dilate ? 0 : 1
      for (let k = -r; k <= r; k++) {
        const x = at(t, i, j + k)
        if (dilate ? x : !x) {
          v = dilate ? 1 : 0
          break
        }
      }
      out[j * g.w + i] = v
    }
  return { ...g, a: out }
}
const close = (g: Grid, r: number) => morph(morph(g, r, true), r, false)
const open = (g: Grid, r: number) => morph(morph(g, r, false), r, true)

/** fill everything not reachable from the border */
function fillHoles(g: Grid): Grid {
  const out = new Uint8Array(g.w * g.h).fill(1)
  const stack: number[] = []
  const push = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= g.w || j >= g.h) return
    const k = j * g.w + i
    if (g.a[k] || !out[k]) return
    out[k] = 0
    stack.push(k)
  }
  for (let i = 0; i < g.w; i++) push(i, 0), push(i, g.h - 1)
  for (let j = 0; j < g.h; j++) push(0, j), push(g.w - 1, j)
  while (stack.length) {
    const k = stack.pop()!
    const i = k % g.w
    const j = (k / g.w) | 0
    push(i + 1, j), push(i - 1, j), push(i, j + 1), push(i, j - 1)
  }
  return { ...g, a: out }
}

/** grid → rectangles (row runs stacked down while identical) */
function toRects(g: Grid): R[] {
  const out: R[] = []
  let open_: { i0: number; i1: number; j0: number }[] = []
  for (let j = 0; j <= g.h; j++) {
    const runs: [number, number][] = []
    if (j < g.h) {
      let s = -1
      for (let i = 0; i <= g.w; i++) {
        const v = i < g.w && g.a[j * g.w + i]
        if (v && s < 0) s = i
        if (!v && s >= 0) runs.push([s, i]), (s = -1)
      }
    }
    const next: typeof open_ = []
    for (const o of open_) {
      const k = runs.findIndex(([a, b]) => a === o.i0 && b === o.i1)
      if (k >= 0) {
        next.push(o)
        runs.splice(k, 1)
      } else out.push({ x0: g.x0 + o.i0 * S, x1: g.x0 + o.i1 * S, y0: g.y0 + o.j0 * S, y1: g.y0 + j * S })
    }
    for (const [a, b] of runs) next.push({ i0: a, i1: b, j0: j })
    open_ = next
  }
  return out
}

type Kind = 0 | 1 | 2 // wall, window, balcony glazing

export function buildFacade(plan: Plan, floorHeight: number): Facade {
  const all: R[] = [...plan.walls, ...plan.windows, ...plan.solids, ...plan.rooms.flatMap((r) => r.rects)]
  const f: Facade = { walls: [], glass: [], frames: [], balconyGlass: [], balconyRails: [], slab: [], bands: [], parapet: [] }
  if (!all.length) return f
  const pad = 1
  const x0 = Math.min(...all.map((r) => r.x0)) - pad
  const y0 = Math.min(...all.map((r) => r.y0)) - pad
  const w = Math.ceil((Math.max(...all.map((r) => r.x1)) + pad - x0) / S)
  const h = Math.ceil((Math.max(...all.map((r) => r.y1)) + pad - y0) / S)

  // whole floor, closed and without holes; tiny notches removed
  const foot = open(fillHoles(close(grid(all, x0, y0, w, h), 3)), 2)
  // balconies (with their own walls/glazing) and the rest of the floor
  const balRooms = plan.rooms.filter((r) => r.kind === 'balcony').flatMap((r) => r.rects)
  const bal = morph(grid(balRooms, x0, y0, w, h), 4, true)
  const mainA = new Uint8Array(w * h)
  for (let k = 0; k < w * h; k++) mainA[k] = foot.a[k] && !bal.a[k] ? 1 : 0
  const main = open(fillHoles({ ...foot, a: mainA }), 2)
  const balcA = new Uint8Array(w * h)
  for (let k = 0; k < w * h; k++) balcA[k] = foot.a[k] && !main.a[k] ? 1 : 0
  const balc = open({ ...foot, a: balcA }, 2)

  f.slab = toRects(main).map((r) => inset(r, 0.03))
  for (const r of toRects(balc)) f.slab.push(inset(r, 0.03))

  const windows = plan.windows
  const winAt = (axis: 'h' | 'v', line: number, along: number) =>
    windows.some((q) =>
      axis === 'h'
        ? q.x1 - q.x0 >= q.y1 - q.y0 && along > q.x0 + 0.02 && along < q.x1 - 0.02 && Math.abs((q.y0 + q.y1) / 2 - line) < 0.7
        : q.y1 - q.y0 > q.x1 - q.x0 && along > q.y0 + 0.02 && along < q.y1 - 0.02 && Math.abs((q.x0 + q.x1) / 2 - line) < 0.7,
    )

  // walk the outline of `m` (solid stretches use `kindOf`)
  const outline = (m: Grid, other: Grid | null, kindOf: (axis: 'h' | 'v', line: number, along: number) => Kind) => {
    // four directions: n (outside above), s, w, e
    const dirs = [
      { axis: 'h' as const, di: 0, dj: -1 },
      { axis: 'h' as const, di: 0, dj: 1 },
      { axis: 'v' as const, di: -1, dj: 0 },
      { axis: 'v' as const, di: 1, dj: 0 },
    ]
    for (const d of dirs) {
      const lines = d.axis === 'h' ? m.h : m.w
      const len = d.axis === 'h' ? m.w : m.h
      for (let L = 0; L < lines; L++) {
        let run: { k: Kind; s: number } | null = null
        for (let t = 0; t <= len; t++) {
          let kind: Kind | -1 = -1
          if (t < len) {
            const i = d.axis === 'h' ? t : L
            const j = d.axis === 'h' ? L : t
            const outside = !at(m, i + d.di, j + d.dj) && !(other && at(other, i + d.di, j + d.dj) && kindOf === balcKind)
            if (at(m, i, j) && outside) {
              const line = d.axis === 'h' ? y0 + (d.dj < 0 ? L : L + 1) * S : x0 + (d.di < 0 ? L : L + 1) * S
              const along = (d.axis === 'h' ? x0 : y0) + (t + 0.5) * S
              kind = kindOf(d.axis, line, along)
            }
          }
          if (run && kind !== run.k) {
            emit(d, L, run.s, t, run.k)
            run = null
          }
          if (kind !== -1 && !run) run = { k: kind as Kind, s: t }
        }
      }
    }
  }
  const balcKind = (axis: 'h' | 'v', line: number, along: number): Kind => (winAt(axis, line, along) ? 2 : 0)
  const mainKind = (axis: 'h' | 'v', line: number, along: number): Kind => (winAt(axis, line, along) ? 1 : 0)

  function emit(d: { axis: 'h' | 'v'; di: number; dj: number }, L: number, s: number, e: number, k: Kind) {
    const a0 = (d.axis === 'h' ? x0 : y0) + s * S
    const a1 = (d.axis === 'h' ? x0 : y0) + e * S
    const outer = d.axis === 'h' ? y0 + (d.dj < 0 ? L : L + 1) * S : x0 + (d.di < 0 ? L : L + 1) * S
    const inward = d.axis === 'h' ? -d.dj : -d.di // +1: inside is towards larger coordinate
    /** a box along this stretch: from b0 to b1, starting `o` metres behind the outer face (negative = sticks out) */
    // the face towards the rooms, and the two ends of this stretch
    const back = d.axis === 'h' ? (inward > 0 ? 's' : 'n') : inward > 0 ? 'e' : 'w'
    const ends = d.axis === 'h' ? 'we' : 'ns'
    const at2 = (b0: number, b1: number, o: number, z0: number, z1: number, th: number, skip = ''): ShellBox => {
      const p = outer + inward * o
      const q = outer + inward * (o + th)
      const lo = Math.min(p, q)
      const hi = Math.max(p, q)
      return d.axis === 'h' ? { x0: b0, x1: b1, y0: lo, y1: hi, z0, z1, skip } : { y0: b0, y1: b1, x0: lo, x1: hi, z0, z1, skip }
    }
    const c = (o: number, z0: number, z1: number, th = T, skip = '') => at2(a0, a1, o, z0, z1, th, skip)
    if (k === 1 && a1 - a0 < 0.5) k = 0

    // every floor ends in a band that stands out from the wall and throws a thin shadow
    if (k !== 2) f.bands.push(at2(a0 - BAND, a1 + BAND, -BAND, -0.16, 0.06, BAND + 0.1, back))
    f.parapet.push(at2(a0, a1, 0, 0, PARAPET, 0.22), at2(a0 - 0.05, a1 + 0.05, -0.05, PARAPET, PARAPET + 0.07, 0.32))

    if (k === 0) {
      f.walls.push(c(0, 0, floorHeight, T, back + 'tb'))
      return
    }
    if (k === 1) {
      f.walls.push(c(0, 0, SILL, T, back + 'tb'), c(0, HEAD, floorHeight, T, back + 't'))
      // the window sits deep in the wall, inside a thin metal surround with a sill that sticks out
      f.glass.push(c(RECESS + 0.03, SILL, HEAD, 0.03, back + 'tb' + ends))
      const bar = (b0: number, b1: number, z0: number, z1: number, skip = 'tb') => f.frames.push(at2(b0, b1, RECESS, z0, z1, 0.08, back + skip))
      bar(a0, a0 + FRAME, SILL, HEAD)
      bar(a1 - FRAME, a1, SILL, HEAD)
      bar(a0, a1, HEAD - FRAME, HEAD, ends + 't')
      bar(a0, a1, SILL, SILL + FRAME, ends + 'b')
      const n = Math.max(1, Math.round((a1 - a0) / 1.3))
      for (let m = 1; m < n; m++) {
        const x = a0 + ((a1 - a0) * m) / n
        bar(x - FRAME / 2, x + FRAME / 2, SILL, HEAD)
      }
      const trim = (b0: number, b1: number, o: number, z0: number, z1: number, skip = 'tb') => f.frames.push(at2(b0, b1, -o, z0, z1, o + 0.02, back + skip))
      trim(a0 - 0.07, a0, 0.05, SILL, HEAD)
      trim(a1, a1 + 0.07, 0.05, SILL, HEAD)
      trim(a0 - 0.07, a1 + 0.07, 0.05, HEAD, HEAD + 0.07, '')
      f.frames.push(at2(a0 - 0.1, a1 + 0.1, -0.1, SILL - 0.05, SILL, RECESS + 0.1, back))
      return
    }

    // balcony: a parapet, glazing set back behind it, and the side fins of the developer's drawing
    const BG = 0.16
    f.walls.push(c(0, 0, 0.95, 0.14, 'tb' + ends), c(0, floorHeight - 0.3, floorHeight, 0.24, 't' + ends))
    f.bands.push(at2(a0, a1, -0.05, 0.95, 1.01, BG + 0.12, ends), at2(a0, a1, -0.05, -0.16, 0.06, 0.2, back + ends))
    f.balconyGlass.push(c(BG, 1.01, floorHeight - 0.3, 0.02, back + 'tb' + ends))
    const n = Math.max(1, Math.round((a1 - a0) / 1.2))
    for (let m = 0; m <= n; m++) {
      const x = a0 + ((a1 - a0) * m) / n
      f.balconyRails.push(at2(x - FRAME / 2, x + FRAME / 2, BG - 0.03, 1.01, floorHeight - 0.3, 0.08, back + 'tb'))
    }
    f.balconyRails.push(c(BG - 0.03, 2.2, 2.25, 0.08, back + ends))
    if (a1 - a0 > 1.9) for (const x of [a0, a1 - 0.24]) f.walls.push(at2(x, x + 0.24, -FIN, 0, floorHeight, FIN + 0.2, back + 'tb'))
  }

  outline(main, null, mainKind)
  outline(balc, main, balcKind)
  return f
}

function inset(r: R, d: number): R {
  return { x0: r.x0 + d, x1: r.x1 - d, y0: r.y0 + d, y1: r.y1 - d }
}

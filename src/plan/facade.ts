import type { Box3 } from './exterior'
import type { Plan, R } from './types'

// The outside of a building, rebuilt from its footprint so corners are always clean.
// Traced plans are made of many wall pieces that leave steps, gaps and overlaps on the outside;
// here the floor is rasterised (10 cm), closed, and its outline walked: each outline stretch is
// a solid wall, a wall with a window, or the glazed front of a balcony.

const S = 0.1 // grid size, m
const T = 0.3 // facade thickness, m
// The finish of the developer's picture: light panels, windows stacked in dark recessed strips,
// balconies with railings inside light frames, a glazed ground floor. The developer confirmed the
// balconies are glazed, so clear sliding panes stand in front of the railing.
const IN_SILL = 0.85 // the opening seen from the rooms
const IN_HEAD = 2.4
const DARK = 0.1 // how deep the dark strips sit behind the panels
const RAIL = 1.05
const FRAME = 0.06
const RECESS = 0.18 // how deep the windows sit
const BAND = 0.06
const FIN = 0.28 // side fins of the balconies
export const PARAPET = 1.3

/** `skip`: faces never seen from outside, by letter (n s w e, t top, b bottom) */
export type ShellBox = Box3 & { skip?: string; tint?: string }
/** ground floor with shop windows, the storey with the dark band, or the daycare's coloured windows */
export type FacadeVariant = '' | 'lobby' | 'band' | 'kids'
export type Facade = {
  walls: ShellBox[]
  glass: ShellBox[]
  frames: ShellBox[]
  /** the same openings' frames as the rooms see them */
  inner: ShellBox[]
  /** dark panels: between the windows of a strip, behind the balconies, the band */
  dark: ShellBox[]
  /** light lines on the blank walls, and the glow around them at night */
  leds: ShellBox[]
  glow: ShellBox[]
  /** the bars of the railing */
  balconyGlass: ShellBox[]
  /** the clear glazing in front of it */
  balconyPane: ShellBox[]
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

type Kind = 0 | 1 | 2 | 3 | 4 // wall, window, balcony front, wall behind a balcony, glass behind a balcony

const KIDS = ['#4a6fd0', '#e39a2d', '#2e9b45', '#d8232f']

/** Windows drawn along a balcony's outer edge are its railing, not a wall with glass. */
export function isRailing(plan: Plan, q: R): boolean {
  const near = (r: R, d: number) => r.x0 < q.x1 + d && r.x1 > q.x0 - d && r.y0 < q.y1 + d && r.y1 > q.y0 - d
  return plan.rooms.some((r) => r.kind === 'balcony' && r.rects.some((k) => near(k, 0.12))) && !plan.rooms.some((r) => r.kind !== 'balcony' && r.rects.some((k) => near(k, 0.12)))
}

export function buildFacade(plan: Plan, floorHeight: number, variant: FacadeVariant = ''): Facade {
  const lobby = variant === 'lobby'
  let kid = 0
  const SILL = lobby ? 0.12 : 0.55
  const HEAD = lobby ? 2.6 : 2.5
  const all: R[] = [...plan.walls, ...plan.windows, ...plan.solids, ...plan.rooms.flatMap((r) => r.rects)]
  const f: Facade = { walls: [], glass: [], frames: [], inner: [], dark: [], leds: [], glow: [], balconyGlass: [], balconyPane: [], balconyRails: [], slab: [], bands: [], parapet: [] }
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

  // the plate stays 20 cm behind the panels so its edge doesn't show between the windows; balconies keep theirs
  const plate = morph(main, 2, false)
  const slabA = new Uint8Array(w * h)
  for (let k = 0; k < w * h; k++) slabA[k] = plate.a[k] || balc.a[k] ? 1 : 0
  f.slab = toRects({ ...foot, a: slabA })

  const windows = plan.windows
  const winAt = (axis: 'h' | 'v', line: number, along: number) =>
    windows.some((q) =>
      axis === 'h'
        ? q.x1 - q.x0 >= q.y1 - q.y0 && along > q.x0 + 0.02 && along < q.x1 - 0.02 && Math.abs((q.y0 + q.y1) / 2 - line) < 0.7
        : q.y1 - q.y0 > q.x1 - q.x0 && along > q.y0 + 0.02 && along < q.y1 - 0.02 && Math.abs((q.x0 + q.x1) / 2 - line) < 0.7,
    )

  // walk the outline of `m` (solid stretches use `kindOf`)
  const outline = (m: Grid, other: Grid | null, kindOf: (axis: 'h' | 'v', line: number, along: number, i: number, j: number) => Kind) => {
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
              kind = kindOf(d.axis, line, along, i + d.di * 2, j + d.dj * 2)
            }
          }
          if (run && kind !== run.k) {
            emit(d, L, run.s, t, run.k, m)
            run = null
          }
          if (kind !== -1 && !run) run = { k: kind as Kind, s: t }
        }
      }
    }
  }
  const balcKind = (axis: 'h' | 'v', line: number, along: number): Kind => (winAt(axis, line, along) ? 2 : 0)
  const mainKind = (axis: 'h' | 'v', line: number, along: number, i: number, j: number): Kind => {
    const win = winAt(axis, line, along)
    if (at(balc, i, j)) return win ? 4 : 3
    return win ? 1 : 0
  }

  function emit(d: { axis: 'h' | 'v'; di: number; dj: number }, L: number, s: number, e: number, k: Kind, m: Grid) {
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
    const len = a1 - a0
    if (k === 1 && len < 0.5) k = 0
    if (k === 4 && len < 0.6) k = 3

    // bands and the roof edge
    if (k < 2) f.bands.push(at2(a0 - BAND, a1 + BAND, -BAND, -0.16, 0.06, BAND + 0.1, back))
    if (k < 3) f.parapet.push(at2(a0, a1, 0, 0, PARAPET, 0.24))

    /** a glazed opening with its frame: b0..b1 wide, z0..z1 high, `o` behind the face */
    const opening = (b0: number, b1: number, z0: number, z1: number, o: number, pane: number, transom = 0) => {
      f.glass.push(at2(b0, b1, o + 0.03, z0, z1, 0.03, back + 'tb' + ends))
      const bar = (c0: number, c1: number, y0_: number, y1_: number, skip = 'tb') => f.frames.push(at2(c0, c1, o, y0_, y1_, 0.08, back + skip))
      bar(b0, b0 + FRAME, z0, z1)
      bar(b1 - FRAME, b1, z0, z1)
      bar(b0, b1, z1 - FRAME, z1, ends + 't')
      bar(b0, b1, z0, z0 + FRAME, ends)
      if (transom) bar(b0, b1, transom, transom + FRAME, ends)
      const n = Math.max(1, Math.round((b1 - b0) / pane))
      for (let q = 1; q < n; q++) {
        const x = b0 + ((b1 - b0) * q) / n
        bar(x - FRAME / 2, x + FRAME / 2, z0, z1)
      }
    }
    /** the frame the rooms see, at the height of the inner opening */
    const innerFrame = (o: number) => {
      const bar = (c0: number, c1: number, y0_: number, y1_: number) => f.inner.push(at2(c0, c1, o, y0_, y1_, 0.08))
      bar(a0, a0 + FRAME, IN_SILL, IN_HEAD)
      bar(a1 - FRAME, a1, IN_SILL, IN_HEAD)
      bar(a0, a1, IN_HEAD - FRAME, IN_HEAD)
      bar(a0, a1, IN_SILL, IN_SILL + FRAME)
      const n = Math.max(1, Math.round(len / 1.3))
      for (let q = 1; q < n; q++) {
        const x = a0 + (len * q) / n
        bar(x - FRAME / 2, x + FRAME / 2, IN_SILL, IN_HEAD)
      }
    }

    if (k === 0) {
      const isBalcony = m === balc
      // under the first balconies the ground floor stays open
      if (isBalcony && lobby) return
      const accent = d.axis === 'v' && !isBalcony && len > 1.2
      if (lobby && len > 3.2) {
        // shop windows in the long blank walls
        const n = Math.max(1, Math.floor(len / 4.2))
        const list = accent ? f.dark : f.walls
        let x = a0
        for (let q = 0; q < n; q++) {
          const mid = a0 + (len * (q + 0.5)) / n
          list.push(at2(x, mid - 1.25, 0, 0, floorHeight, T, back + 'tb'))
          list.push(at2(mid - 1.25, mid + 1.25, 0, HEAD, floorHeight, T, back + 't' + ends))
          opening(mid - 1.25, mid + 1.25, 0.05, HEAD, RECESS, 0.85, 2.05)
          x = mid + 1.25
        }
        list.push(at2(x, a1, 0, 0, floorHeight, T, back + 'tb'))
        return
      }
      const dark = accent && (lobby || variant === 'band')
      if (dark) f.dark.push(c(0, 0, floorHeight, T, back + 'tb' + ends))
      else f.walls.push(c(0, 0, floorHeight, T, back + 'tb'))
      if (isBalcony) {
        // the balcony's side wall is dark on the inside; its outer edge makes the light frame
        f.dark.push(c(T, 0, floorHeight - 0.2, 0.02, (back === 's' ? 'n' : back === 'n' ? 's' : back === 'e' ? 'w' : 'e') + 'tb' + ends))
      } else if (!lobby && len > 2.6) {
        const x = a0 + len * (len > 5 ? 0.3 : 0.5)
        f.leds.push(at2(x - 0.025, x + 0.025, -0.02, 0, floorHeight, 0.04, back + 'tb'))
        f.glow.push(at2(x - 0.55, x + 0.55, -0.03, 0, floorHeight, 0.01, back + 'tb' + ends))
      }
      return
    }
    if (k === 1) {
      if (variant === 'kids') {
        // the daycare: chunky frames in bright colours around the windows
        f.walls.push(c(0, 0, SILL, T, back + 'tb'), c(0, HEAD, floorHeight, T, back + 't'))
        const tint = KIDS[kid++ % KIDS.length]
        const t2 = (b0: number, b1: number, z0: number, z1: number) => f.frames.push({ ...at2(b0, b1, -0.14, z0, z1, RECESS + 0.14, back), tint })
        t2(a0 - 0.02, a0 + 0.14, SILL - 0.02, HEAD + 0.02)
        t2(a1 - 0.14, a1 + 0.02, SILL - 0.02, HEAD + 0.02)
        t2(a0 - 0.02, a1 + 0.02, HEAD - 0.12, HEAD + 0.02)
        t2(a0 - 0.02, a1 + 0.02, SILL - 0.02, SILL + 0.12)
      } else f.dark.push(c(DARK, 0, SILL, T - DARK, back + 'tb' + ends), c(DARK, HEAD, floorHeight, T - DARK, back + 't' + ends))
      opening(a0, a1, SILL, HEAD, RECESS, lobby ? 0.85 : 1.1, lobby ? 2.05 : 0)
      innerFrame(RECESS)
      return
    }
    if (k === 3 || k === 4) {
      // the back wall of an open balcony
      if (k === 4) {
        opening(a0, a1, 0.08, IN_HEAD, 0.06, 1)
        f.dark.push(c(0, IN_HEAD, floorHeight, T, back + 't' + ends))
        innerFrame(0.06)
      } else f.dark.push(c(0, 0, floorHeight, T, back + 'tb' + ends))
      return
    }

    // balcony front: clear glazing and a railing between the light side fins, under a thin light slab edge
    if (lobby) return
    f.walls.push(c(-0.04, -0.2, 0.06, 0.14, ends))
    f.balconyGlass.push(c(0.1, 0.08, RAIL, 0.012, 'tb' + ends))
    const rails = [c(0.08, RAIL - 0.05, RAIL, 0.06, ends), c(0.02, 0.06, 0.1, 0.1, ends)]
    const ceil = floorHeight - 0.2
    f.balconyPane.push(c(0.035, 0.1, ceil - 0.05, 0.012, back + 'tb' + ends))
    const panes = Math.max(2, Math.round(len / 0.85))
    for (let q = 0; q <= panes; q++) {
      const x = a0 + 0.02 + ((len - 0.04) * q) / panes
      const post = (skip: string) => at2(x - 0.02, x + 0.02, 0.02, 0.1, ceil, 0.045, skip)
      f.frames.push(post(back + 'tb'))
      f.inner.push(post(''))
    }
    f.frames.push(c(0.015, ceil - 0.06, ceil, 0.055, back + 't' + ends))
    f.inner.push(c(0.015, ceil - 0.06, ceil, 0.055))
    f.balconyRails.push(...rails)
    f.inner.push(...rails)
    if (len > 1.9) {
      for (const x of [a0, a1 - 0.16]) f.walls.push(at2(x, x + 0.16, -FIN, -0.2, floorHeight - 0.2, FIN + 0.1, 'tb'))
      f.leds.push(at2((a0 + a1) / 2 - 0.12, (a0 + a1) / 2 + 0.12, 0.7, floorHeight - 0.23, floorHeight - 0.2, 0.24, 't'))
    }
  }

  outline(main, null, mainKind)
  outline(balc, main, balcKind)
  return f
}

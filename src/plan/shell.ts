import type { Plan, R } from './types'

/**
 * Outside-only version of a plan. From outside the building you only ever see the outer walls,
 * their windows and the slab edge, so inner partitions, cores and room slabs are dropped there.
 * The full plan is still used for the floor you open.
 */

const EPS = 1e-6

/** Every rectangle that is part of the floor. */
function allRects(plan: Plan): R[] {
  return [...plan.rooms.flatMap((r) => r.rects), ...plan.walls, ...plan.windows, ...plan.solids]
}

/**
 * The footprint as a few large rectangles: split on every edge coordinate, mark covered cells,
 * then merge cells greedily (runs along x, then equal runs down y). Exact, no rounding.
 */
export function footprintRects(plan: Plan): R[] {
  const rs = allRects(plan)
  if (!rs.length) return []
  const uniq = (v: number[]) => [...new Set(v.map((x) => Math.round(x * 1e4) / 1e4))].sort((a, b) => a - b)
  const xs = uniq(rs.flatMap((r) => [r.x0, r.x1]))
  const ys = uniq(rs.flatMap((r) => [r.y0, r.y1]))
  const nx = xs.length - 1
  const ny = ys.length - 1
  const cov = new Uint8Array(nx * ny)
  for (const r of rs) {
    for (let j = 0; j < ny; j++) {
      const cy = (ys[j] + ys[j + 1]) / 2
      if (cy < r.y0 - EPS || cy > r.y1 + EPS) continue
      for (let i = 0; i < nx; i++) {
        const cx = (xs[i] + xs[i + 1]) / 2
        if (cx >= r.x0 - EPS && cx <= r.x1 + EPS) cov[j * nx + i] = 1
      }
    }
  }
  const used = new Uint8Array(nx * ny)
  const out: R[] = []
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      if (!cov[j * nx + i] || used[j * nx + i]) continue
      let i1 = i
      while (i1 + 1 < nx && cov[j * nx + i1 + 1] && !used[j * nx + i1 + 1]) i1++
      let j1 = j
      grow: while (j1 + 1 < ny) {
        for (let k = i; k <= i1; k++) if (!cov[(j1 + 1) * nx + k] || used[(j1 + 1) * nx + k]) break grow
        j1++
      }
      for (let jj = j; jj <= j1; jj++) for (let k = i; k <= i1; k++) used[jj * nx + k] = 1
      out.push({ x0: xs[i], x1: xs[i1 + 1], y0: ys[j], y1: ys[j1 + 1] })
    }
  }
  return out
}

function inside(rs: R[], x: number, y: number) {
  return rs.some((r) => x >= r.x0 - EPS && x <= r.x1 + EPS && y >= r.y0 - EPS && y <= r.y1 + EPS)
}

/** True when any side of the rectangle touches the outside. */
function onOutside(r: R, rs: R[], probe = 0.15, step = 0.4): boolean {
  const pts: [number, number][] = []
  const nx = Math.max(1, Math.ceil((r.x1 - r.x0) / step))
  const ny = Math.max(1, Math.ceil((r.y1 - r.y0) / step))
  for (let i = 0; i <= nx; i++) {
    const x = r.x0 + ((r.x1 - r.x0) * i) / nx
    pts.push([x, r.y0 - probe], [x, r.y1 + probe])
  }
  for (let j = 0; j <= ny; j++) {
    const y = r.y0 + ((r.y1 - r.y0) * j) / ny
    pts.push([r.x0 - probe, y], [r.x1 + probe, y])
  }
  return pts.some(([x, y]) => !inside(rs, x, y))
}

export function shellPlan(plan: Plan): Plan {
  const rs = allRects(plan)
  return {
    ...plan,
    walls: plan.walls.filter((w) => onOutside(w, rs)),
    windows: plan.windows.filter((w) => onOutside(w, rs)),
    solids: plan.solids.filter((s) => onOutside(s, rs)),
  }
}

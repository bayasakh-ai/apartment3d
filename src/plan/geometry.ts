import { BoxGeometry, BufferGeometry, Float32BufferAttribute } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Box3 } from './exterior'
import type { Plan, R } from './types'

export const SILL = 0.85
export const WINDOW_HEAD = 2.4

type ToWorld = (x: number, y: number) => [number, number]

function box(r: R, z0: number, z1: number, toWorld: ToWorld): BoxGeometry | null {
  const w = r.x1 - r.x0
  const d = r.y1 - r.y0
  const h = z1 - z0
  if (w < 1e-3 || d < 1e-3 || h < 1e-3) return null
  const g = new BoxGeometry(w, h, d)
  const [x, z] = toWorld((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2)
  g.translate(x, z0 + h / 2, z)
  return g
}

function merge(parts: (BoxGeometry | null)[]): BufferGeometry {
  const ok = parts.filter((p): p is BoxGeometry => !!p)
  if (!ok.length) return new BufferGeometry()
  const g = mergeGeometries(ok, false)
  ok.forEach((p) => p.dispose())
  return g ?? new BufferGeometry()
}

/** Walls (cut at `height`), window sills/heads and solid cores. */
export function wallsGeometry(plan: Plan, height: number, fullHeight: number, toWorld: ToWorld) {
  const parts: (BoxGeometry | null)[] = []
  for (const w of plan.walls) parts.push(box(w, 0, height, toWorld))
  for (const w of plan.windows) {
    parts.push(box(w, 0, Math.min(SILL, height), toWorld))
    if (height > WINDOW_HEAD) parts.push(box(w, WINDOW_HEAD, height, toWorld))
  }
  for (const s of plan.solids) parts.push(box(s, 0, height >= fullHeight ? fullHeight : height, toWorld))
  return merge(parts)
}

/** Thin glass panes inside window openings. */
export function glassGeometry(plan: Plan, height: number, toWorld: ToWorld) {
  const top = Math.min(WINDOW_HEAD, height)
  const parts = plan.windows.map((w) => {
    const t = 0.04
    const r: R =
      w.axis === 'h'
        ? { x0: w.x0, x1: w.x1, y0: (w.y0 + w.y1) / 2 - t / 2, y1: (w.y0 + w.y1) / 2 + t / 2 }
        : { y0: w.y0, y1: w.y1, x0: (w.x0 + w.x1) / 2 - t / 2, x1: (w.x0 + w.x1) / 2 + t / 2 }
    return box(r, SILL, top, toWorld)
  })
  return merge(parts)
}

/** Floor slab under everything (rooms, walls, cores). */
export function slabGeometry(plan: Plan, thickness: number, toWorld: ToWorld) {
  const rs = [...plan.rooms.flatMap((r) => r.rects), ...plan.walls, ...plan.windows, ...plan.solids]
  return merge(rs.map((r) => box(r, -thickness, 0, toWorld)))
}

export function rectsGeometry(rects: R[], z0: number, z1: number, toWorld: ToWorld) {
  return merge(rects.map((r) => box(r, z0, z1, toWorld)))
}

/**
 * Replace box UVs with world-space UVs in metres (u along the wall, v = height),
 * so facade textures (panels, bricks) keep their real size on walls of any length.
 */
export function worldUV<T extends BufferGeometry>(g: T): T {
  const pos = g.getAttribute('position')
  const nor = g.getAttribute('normal')
  if (!pos || !nor) return g
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const nx = Math.abs(nor.getX(i))
    const ny = Math.abs(nor.getY(i))
    if (ny > 0.5) {
      uv[i * 2] = x
      uv[i * 2 + 1] = z
    } else if (nx > 0.5) {
      uv[i * 2] = z
      uv[i * 2 + 1] = y
    } else {
      uv[i * 2] = x
      uv[i * 2 + 1] = y
    }
  }
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return g
}

export function boxes3Geometry(boxes: Box3[], toWorld: ToWorld) {
  return merge(boxes.map((b) => box(b, b.z0, b.z1, toWorld)))
}

import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Box3 } from './exterior'
import { isRailing } from './facade'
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
    if (isRailing(plan, w)) continue
    parts.push(box(w, 0, Math.min(SILL, height), toWorld))
    if (height > WINDOW_HEAD) parts.push(box(w, WINDOW_HEAD, height, toWorld))
  }
  // the wall above each entrance door
  if (height > 2.1) for (const d of plan.doors ?? []) parts.push(box(d, 2.1, height, toWorld))
  if (height > 2.1)
    for (const l of plan.core?.lifts ?? []) {
      const e = plan.core!.lobby !== 'w'
      parts.push(box({ x0: e ? l.shaft.x1 : l.shaft.x0 - 0.23, x1: e ? l.shaft.x1 + 0.23 : l.shaft.x0, y0: l.door[0], y1: l.door[1] }, 2.1, height, toWorld))
    }
  for (const s of plan.solids) parts.push(box(s, 0, height >= fullHeight ? fullHeight : height, toWorld))
  return merge(parts)
}

/** Thin glass panes inside window openings. */
export function glassGeometry(plan: Plan, height: number, toWorld: ToWorld) {
  const top = Math.min(WINDOW_HEAD, height)
  const parts = plan.windows.filter((w) => !isRailing(plan, w)).map((w) => {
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

/**
 * Boxes for the outside of the towers, without the faces nobody can see (`skip`: back, ends, top, bottom).
 * Twenty floors times four buildings repeat them, so this halves the work for the phone.
 */
export function shellGeometry(boxes: (Box3 & { skip?: string; tint?: string })[], toWorld: ToWorld) {
  const pos: number[] = []
  const nor: number[] = []
  const idx: number[] = []
  const col: number[] = []
  const uv: number[] = [] // 0..1 across each face
  const tinted = boxes.some((b) => b.tint)
  const tone = new Color()
  const face = (n: [number, number, number], ...p: [number, number, number][]) => {
    const k = pos.length / 3
    for (const q of p) {
      pos.push(...q)
      nor.push(...n)
      if (tinted) col.push(tone.r, tone.g, tone.b)
    }
    uv.push(0, 0, 1, 0, 1, 1, 0, 1)
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  for (const b of boxes) {
    if (b.x1 - b.x0 < 1e-3 || b.y1 - b.y0 < 1e-3 || b.z1 - b.z0 < 1e-3) continue
    const [ax, az] = toWorld(b.x0, b.y0)
    const [bx, bz] = toWorld(b.x1, b.y1)
    const [x0, x1, z0, z1] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz)]
    const [y0, y1] = [b.z0, b.z1]
    const s = b.skip ?? ''
    if (tinted) tone.set(b.tint ?? '#ffffff')
    if (!s.includes('w')) face([-1, 0, 0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0])
    if (!s.includes('e')) face([1, 0, 0], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1])
    if (!s.includes('n')) face([0, 0, -1], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0])
    if (!s.includes('s')) face([0, 0, 1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1])
    if (!s.includes('t')) face([0, 1, 0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0])
    if (!s.includes('b')) face([0, -1, 0], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1])
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  if (tinted) g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}

export function boxes3Geometry(boxes: Box3[], toWorld: ToWorld) {
  return merge(boxes.map((b) => box(b, b.z0, b.z1, toWorld)))
}

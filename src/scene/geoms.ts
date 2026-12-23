import type { BufferGeometry } from 'three'
import type { BuildingData } from '../data/building'
import { boxes3Geometry, glassGeometry, rectsGeometry, shellGeometry, wallsGeometry, worldUV } from '../plan/geometry'
import { coreHoles, subtract } from '../plan/core'
import { buildFacade, type Facade } from '../plan/facade'

export const CUT_HEIGHT = 1.2 // section cut for the floor overview, like an architectural plan

const facades = new Map<string, Facade>()
function facadeOf(b: BuildingData, pi: number): Facade {
  const k = `${b.id}:${pi}`
  if (!facades.has(k)) facades.set(k, buildFacade(b.plans[pi], b.spec.floorHeight))
  return facades.get(k)!
}

/** What every building needs from outside: outer walls, windows and one slab plate per floor. */
function build(b: BuildingData, pi: number) {
  const { toWorld } = b
  const plan = b.plans[pi]
  // the outside is rebuilt from the floor's outline (clean corners, windows cut into the wall,
  // glazed balcony fronts); the traced walls are used only inside
  const f = facadeOf(b, pi)
  return {
    facade: worldUV(shellGeometry(f.walls, toWorld)),
    glassFull: shellGeometry(f.glass, toWorld),
    slab: rectsGeometry(f.slab, -0.2, 0, toWorld),
    /** the opened floor's slab, with holes for the stairs and the lifts */
    floorSlab: rectsGeometry(plan.core ? subtract(f.slab, coreHoles(plan.core)) : f.slab, -0.2, 0, toWorld),
    bands: shellGeometry(f.bands, toWorld),
    roof: roofGeometry(b, f),
    frames: shellGeometry(f.frames, toWorld),
    balconyGlass: shellGeometry(f.balconyGlass, toWorld),
    balconyRails: shellGeometry(f.balconyRails, toWorld),
  }
}
/** The flat roof with its parapet and the lift machine room over the core. */
function roofGeometry(b: BuildingData, f: Facade) {
  const core = b.plans[0].core
  const boxes = [...f.slab.map((r) => ({ ...r, z0: -0.2, z1: 0.12 })), ...f.parapet]
  if (core) {
    const all = [core.stairs, ...core.lifts.map((l) => l.shaft)]
    const r = { x0: Math.min(...all.map((q) => q.x0)) - 0.25, x1: Math.max(...all.map((q) => q.x1)) + 0.25, y0: Math.min(...all.map((q) => q.y0)) - 0.25, y1: Math.max(...all.map((q) => q.y1)) + 0.25 }
    boxes.push({ ...r, z0: 0, z1: 2.9 }, { x0: r.x0 - 0.15, x1: r.x1 + 0.15, y0: r.y0 - 0.15, y1: r.y1 + 0.15, z0: 2.9, z1: 3.05 })
  }
  return boxes3Geometry(boxes, b.toWorld)
}
export type Geo = ReturnType<typeof build>

// Floors with the same plan share geometry: it is built once per plan.
const cache = new Map<string, Geo>()
export function geoOf(b: BuildingData, pi = 0): Geo {
  const k = `${b.id}:${pi}`
  if (!cache.has(k)) cache.set(k, build(b, pi))
  return cache.get(k)!
}

/** Inner walls and glass: built only when a floor of that building is opened. */
function buildInterior(b: BuildingData, pi: number) {
  const { spec, toWorld } = b
  const plan = b.plans[pi]
  const f = facadeOf(b, pi)
  return {
    /** the window and balcony frames with all their faces, seen from the rooms */
    frames: boxes3Geometry([...f.frames, ...f.balconyRails], toWorld),
    wallsFull: worldUV(wallsGeometry(plan, spec.wallHeight, spec.floorHeight, toWorld)),
    wallsCut: worldUV(wallsGeometry(plan, CUT_HEIGHT, spec.floorHeight, toWorld)),
    glassFull: glassGeometry(plan, spec.wallHeight, toWorld),
    glassCut: glassGeometry(plan, CUT_HEIGHT, toWorld),
  }
}
const interiorCache = new Map<string, ReturnType<typeof buildInterior>>()
export function interiorOf(b: BuildingData, pi = 0) {
  const k = `${b.id}:${pi}`
  if (!interiorCache.has(k)) interiorCache.set(k, buildInterior(b, pi))
  return interiorCache.get(k)!
}

const roomCache = new Map<string, BufferGeometry>()
export function roomFloorGeometry(b: BuildingData, roomId: string, pi = 0) {
  const key = `${b.id}:${pi}:${roomId}`
  if (!roomCache.has(key)) {
    const room = b.plans[pi].rooms.find((r) => r.id === roomId)
    roomCache.set(key, worldUV(rectsGeometry(room?.rects ?? [], 0.0, 0.05, b.toWorld)))
  }
  return roomCache.get(key)!
}

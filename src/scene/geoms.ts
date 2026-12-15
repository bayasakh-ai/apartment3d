import type { BufferGeometry } from 'three'
import type { BuildingData } from '../data/building'
import { boxes3Geometry, glassGeometry, rectsGeometry, wallsGeometry, worldUV } from '../plan/geometry'
import { buildFacade } from '../plan/facade'

export const CUT_HEIGHT = 1.2 // section cut for the floor overview, like an architectural plan

/** What every building needs from outside: outer walls, windows and one slab plate per floor. */
function build(b: BuildingData, pi: number) {
  const { spec, toWorld } = b
  const plan = b.plans[pi]
  // the outside is rebuilt from the floor's outline (clean corners, windows cut into the wall,
  // glazed balcony fronts); the traced walls are used only inside
  const f = buildFacade(plan, spec.floorHeight)
  return {
    facade: worldUV(boxes3Geometry(f.walls, toWorld)),
    glassFull: boxes3Geometry(f.glass, toWorld),
    slab: rectsGeometry(f.slab, -0.2, 0, toWorld),
    frames: boxes3Geometry(f.frames, toWorld),
    balconySlabs: boxes3Geometry([], toWorld),
    balconyGlass: boxes3Geometry(f.balconyGlass, toWorld),
    balconyRails: boxes3Geometry(f.balconyRails, toWorld),
  }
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
  return {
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

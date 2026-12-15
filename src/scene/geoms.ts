import type { BufferGeometry } from 'three'
import type { BuildingData } from '../data/building'
import { exteriorParts } from '../plan/exterior'
import { boxes3Geometry, glassGeometry, rectsGeometry, wallsGeometry, worldUV } from '../plan/geometry'
import { footprintRects, shellPlan } from '../plan/shell'

export const CUT_HEIGHT = 1.2 // section cut for the floor overview, like an architectural plan

/** What every building needs from outside: outer walls, windows and one slab plate per floor. */
function build(b: BuildingData) {
  const { plan, spec, toWorld } = b
  const ext = exteriorParts(plan, true)
  const shell = shellPlan(plan)
  return {
    facade: worldUV(wallsGeometry(shell, spec.floorHeight, spec.floorHeight, toWorld)),
    glassFull: glassGeometry(shell, spec.wallHeight, toWorld),
    slab: rectsGeometry(footprintRects(plan), -0.2, 0, toWorld),
    frames: boxes3Geometry(ext.frames, toWorld),
    balconySlabs: boxes3Geometry(ext.balconySlabs, toWorld),
    balconyGlass: boxes3Geometry(ext.balconyGlass, toWorld),
    balconyRails: boxes3Geometry(ext.balconyRails, toWorld),
  }
}
export type Geo = ReturnType<typeof build>

// Every floor of a building uses the same typical plan, so its geometry is built once and shared.
const cache = new Map<string, Geo>()
export function geoOf(b: BuildingData): Geo {
  if (!cache.has(b.id)) cache.set(b.id, build(b))
  return cache.get(b.id)!
}

/** Inner walls and glass: built only when a floor of that building is opened. */
function buildInterior(b: BuildingData) {
  const { plan, spec, toWorld } = b
  return {
    wallsFull: wallsGeometry(plan, spec.wallHeight, spec.floorHeight, toWorld),
    wallsCut: wallsGeometry(plan, CUT_HEIGHT, spec.floorHeight, toWorld),
    glassFull: glassGeometry(plan, spec.wallHeight, toWorld),
    glassCut: glassGeometry(plan, CUT_HEIGHT, toWorld),
  }
}
const interiorCache = new Map<string, ReturnType<typeof buildInterior>>()
export function interiorOf(b: BuildingData) {
  if (!interiorCache.has(b.id)) interiorCache.set(b.id, buildInterior(b))
  return interiorCache.get(b.id)!
}

const roomCache = new Map<string, BufferGeometry>()
export function roomFloorGeometry(b: BuildingData, roomId: string) {
  const key = `${b.id}:${roomId}`
  if (!roomCache.has(key)) {
    const room = b.plan.rooms.find((r) => r.id === roomId)
    roomCache.set(key, rectsGeometry(room?.rects ?? [], 0.0, 0.05, b.toWorld))
  }
  return roomCache.get(key)!
}

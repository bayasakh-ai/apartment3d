import type { BufferGeometry } from 'three'
import type { BuildingData } from '../data/building'
import { exteriorParts } from '../plan/exterior'
import { boxes3Geometry, glassGeometry, rectsGeometry, slabGeometry, wallsGeometry, worldUV } from '../plan/geometry'

export const CUT_HEIGHT = 1.2 // section cut for the floor overview, like an architectural plan

function build(b: BuildingData) {
  const { plan, spec, toWorld } = b
  const ext = exteriorParts(plan, true)
  return {
    wallsFull: wallsGeometry(plan, spec.wallHeight, spec.floorHeight, toWorld),
    wallsCut: wallsGeometry(plan, CUT_HEIGHT, spec.floorHeight, toWorld),
    facade: worldUV(wallsGeometry(plan, spec.floorHeight, spec.floorHeight, toWorld)),
    glassFull: glassGeometry(plan, spec.wallHeight, toWorld),
    glassCut: glassGeometry(plan, CUT_HEIGHT, toWorld),
    slab: slabGeometry(plan, 0.2, toWorld),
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

const roomCache = new Map<string, BufferGeometry>()
export function roomFloorGeometry(b: BuildingData, roomId: string) {
  const key = `${b.id}:${roomId}`
  if (!roomCache.has(key)) {
    const room = b.plan.rooms.find((r) => r.id === roomId)
    roomCache.set(key, rectsGeometry(room?.rects ?? [], 0.0, 0.05, b.toWorld))
  }
  return roomCache.get(key)!
}

import type { BufferGeometry } from 'three'
import { PLAN, SPEC, toWorld } from '../data/building'
import { exteriorParts } from '../plan/exterior'
import { boxes3Geometry, glassGeometry, rectsGeometry, slabGeometry, wallsGeometry, worldUV } from '../plan/geometry'

export const CUT_HEIGHT = 1.2 // section cut for the floor overview, like an architectural plan

// Every floor uses the same typical plan, so the heavy geometry is built once and shared.
const EXT = exteriorParts(PLAN, true)

export const GEO = {
  wallsFull: wallsGeometry(PLAN, SPEC.wallHeight, SPEC.floorHeight, toWorld),
  wallsCut: wallsGeometry(PLAN, CUT_HEIGHT, SPEC.floorHeight, toWorld),
  facade: worldUV(wallsGeometry(PLAN, SPEC.floorHeight, SPEC.floorHeight, toWorld)),
  glassFull: glassGeometry(PLAN, SPEC.wallHeight, toWorld),
  glassCut: glassGeometry(PLAN, CUT_HEIGHT, toWorld),
  slab: slabGeometry(PLAN, 0.2, toWorld),
  frames: boxes3Geometry([...EXT.frames], toWorld),
  balconySlabs: boxes3Geometry(EXT.balconySlabs, toWorld),
  balconyGlass: boxes3Geometry(EXT.balconyGlass, toWorld),
  balconyRails: boxes3Geometry(EXT.balconyRails, toWorld),
}

const roomCache = new Map<string, BufferGeometry>()
export function roomFloorGeometry(roomId: string) {
  if (!roomCache.has(roomId)) {
    const room = PLAN.rooms.find((r) => r.id === roomId)
    roomCache.set(roomId, rectsGeometry(room?.rects ?? [], 0.0, 0.05, toWorld))
  }
  return roomCache.get(roomId)!
}

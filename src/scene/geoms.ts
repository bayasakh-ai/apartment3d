import type { BufferGeometry } from 'three'
import type { BuildingData } from '../data/building'
import { boxes3Geometry, glassGeometry, rectsGeometry, shellGeometry, wallsGeometry, worldUV } from '../plan/geometry'
import { coreHoles, subtract } from '../plan/core'
import { buildFacade, type Facade, type FacadeVariant } from '../plan/facade'

export const CUT_HEIGHT = 1.2 // section cut for the floor overview, like an architectural plan

const facades = new Map<string, Facade>()
function facadeOf(b: BuildingData, pi: number, v: FacadeVariant = ''): Facade {
  const k = `${b.id}:${pi}:${v}`
  if (!facades.has(k)) facades.set(k, buildFacade(b.plans[pi], b.spec.floorHeight, v))
  return facades.get(k)!
}

/** What every building needs from outside: outer walls, windows and one slab plate per floor. */
function build(b: BuildingData, pi: number, v: FacadeVariant) {
  const { toWorld } = b
  const plan = b.plans[pi]
  // the outside is rebuilt from the floor's outline (clean corners, windows cut into the wall,
  // glazed balcony fronts); the traced walls are used only inside
  const f = facadeOf(b, pi, v)
  return {
    facade: worldUV(shellGeometry(f.walls, toWorld)),
    glassFull: shellGeometry(f.glass, toWorld),
    slab: rectsGeometry(f.slab, -0.2, 0, toWorld),
    /** the opened floor's slab, with holes for the stairs and the lifts */
    floorSlab: rectsGeometry(plan.core ? subtract(f.slab, coreHoles(plan.core)) : f.slab, -0.2, 0, toWorld),
    bands: shellGeometry(f.bands, toWorld),
    dark: shellGeometry(f.dark, toWorld),
    leds: shellGeometry(f.leds, toWorld),
    glow: shellGeometry(f.glow, toWorld),
    roof: rectsGeometry(f.slab, -0.2, 0.12, toWorld),
    /** the parapet and the lift machine room, clad like the walls */
    crown: worldUV(crownGeometry(b, f)),
    frames: shellGeometry(f.frames, toWorld),
    balconyGlass: worldUV(shellGeometry(f.balconyGlass, toWorld)),
    balconyRails: shellGeometry(f.balconyRails, toWorld),
  }
}
function crownGeometry(b: BuildingData, f: Facade) {
  const core = b.plans[0].core
  const boxes = [...f.parapet]
  if (core) {
    const all = [core.stairs, ...core.lifts.map((l) => l.shaft)]
    const r = { x0: Math.min(...all.map((q) => q.x0)) - 0.25, x1: Math.max(...all.map((q) => q.x1)) + 0.25, y0: Math.min(...all.map((q) => q.y0)) - 0.25, y1: Math.max(...all.map((q) => q.y1)) + 0.25 }
    boxes.push({ ...r, z0: 0, z1: 2.9 }, { x0: r.x0 - 0.15, x1: r.x1 + 0.15, y0: r.y0 - 0.15, y1: r.y1 + 0.15, z0: 2.9, z1: 3.05 })
  }
  return boxes3Geometry(boxes, b.toWorld)
}
export type Geo = ReturnType<typeof build>

/** Which look a floor has from outside. */
export function variantOf(b: BuildingData, n: number, lobby: boolean): FacadeVariant {
  if (b.spec.use === 'daycare') return 'kids'
  if (lobby || (b.spec.use === 'service' && n === 1)) return 'lobby'
  return n === 5 && b.spec.floors > 9 ? 'band' : ''
}

// Floors with the same plan share geometry: it is built once per plan.
const cache = new Map<string, Geo>()
export function geoOf(b: BuildingData, pi = 0, v: FacadeVariant = ''): Geo {
  const k = `${b.id}:${pi}:${v}`
  if (!cache.has(k)) cache.set(k, build(b, pi, v))
  return cache.get(k)!
}

/** Inner walls and glass: built only when a floor of that building is opened. */
function buildInterior(b: BuildingData, pi: number) {
  const { spec, toWorld } = b
  const plan = b.plans[pi]
  const f = facadeOf(b, pi)
  return {
    /** the window and balcony frames with all their faces, seen from the rooms */
    frames: boxes3Geometry(f.inner, toWorld),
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

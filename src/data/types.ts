// All plan coordinates are in meters.
// Plan space: x = along the facade, y = depth. y = 0 is the exterior (window) side of a unit.
// World space (three.js): x = plan x, z = plan y, y = up.

export type Rect = { x: number; y: number; w: number; d: number }

export type Room = Rect & {
  id: string
  name: string
  kind: 'living' | 'bedroom' | 'kitchen' | 'bath' | 'hall'
}

/** An opening in a wall line. axis 'h' = wall along x at y = `at`; 'v' = wall along y at x = `at`. */
export type Opening = {
  kind: 'door' | 'window'
  axis: 'h' | 'v'
  at: number
  from: number
  to: number
}

export type Furniture = Rect & { kind: 'sofa' | 'table' | 'bed' | 'counter' | 'tub' | 'wardrobe'; h: number }

export type UnitType = {
  id: string
  name: string
  rooms: number // number of rooms in the local sense (e.g. "2 өрөө")
  width: number
  depth: number
  plan: Room[]
  openings: Opening[]
  furniture: Furniture[]
}

export type UnitStatus = 'available' | 'reserved' | 'sold'

/** Where a unit sits on the floor plate. rot 180 = mirrored to the other side of the corridor. */
export type Placement = { slot: string; typeId: string; x: number; y: number; rot: 0 | 180 }

export type Unit = {
  id: string // e.g. "703"
  floor: number // 1-based floor number
  slot: string
  type: UnitType
  placement: Placement
  status: UnitStatus
  area: number // m²
  pricePerM2: number // ₮
  price: number // ₮
}

export type Floor = { number: number; units: Unit[] }

export type Building = {
  name: string
  address: string
  plateWidth: number
  plateDepth: number
  floorHeight: number
  wallHeight: number
  floors: Floor[] // index 0 = floor 1 (lobby)
  core: Rect
  corridor: Rect
}

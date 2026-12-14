// All plan coordinates are in meters.
// Plan space: x = along the facade, y = depth. y = 0 is the exterior (window) side of a unit.
// Used by the plan tracer (#/editor) and the sample building; the viewer itself uses src/plan/types.ts.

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

/** Where a unit sits on the floor plate. rot 180 = mirrored to the other side of the corridor. */
export type Placement = { slot: string; typeId: string; x: number; y: number; rot: 0 | 180 }

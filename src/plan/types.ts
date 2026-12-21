// Generic, plan-based building model. Any floor plan (traced, imported or generated) ends up here.
// Plan coordinates are meters: x to the right, y downward (as on the drawing). World: x = x, z = y, y = up.

export type R = { x0: number; y0: number; x1: number; y1: number }

export type RoomKind = 'living' | 'bedroom' | 'kitchen' | 'bath' | 'hall' | 'corridor' | 'balcony' | 'other'

export type PlanRoom = {
  id: string
  name: string
  kind: RoomKind
  rects: R[] // floor area as rectangles (any shape)
  area: number // m²
  cx: number
  cy: number
  unit: string | null // unit slot, null = common area
}

export type PlanWindow = R & { axis: 'h' | 'v' }

export type FurnitureKind = 'sofa' | 'table' | 'bed' | 'counter' | 'tub' | 'wardrobe' | 'tv' | 'rug' | 'nightstand' | 'dining' | 'plant' | 'toilet' | 'basin' | 'cabinet'
/** `face`: the side of the room the piece's front looks towards (n = up on the drawing). */
export type PlanFurniture = R & { kind: FurnitureKind; h: number; room: string; face?: 'n' | 's' | 'w' | 'e' }

export type PlanUnit = { slot: string; name: string }

export type Plan = {
  walls: R[]
  windows: PlanWindow[]
  solids: R[] // full-height solid blocks (lift/stair cores)
  rooms: PlanRoom[]
  units: PlanUnit[]
  furniture: PlanFurniture[]
}

export type FacadeStyle = 'glass' | 'metal' | 'brick' | 'concrete'

export type BuildingSpec = {
  name: string
  address: string
  floors: number // total floors including the ground floor
  groundIsLobby: boolean
  floorHeight: number
  wallHeight: number
  basePricePerM2: number
  /** where north points on the drawing, degrees clockwise from up (0 = north is up) */
  northAngle?: number
  /** exterior look */
  facade?: { style: FacadeStyle; color: string; balconies?: boolean }
  /** the typical floor plan */
  plan: Plan
  /** what the building is for; service units are leased, the daycare has no units */
  use?: 'residential' | 'service' | 'daycare'
  /** floors whose plan differs from the typical one (inclusive floor ranges) */
  floorPlans?: { from: number; to: number; plan: Plan }[]
  /** how this building's typical plan was made from the source sheet: mirrored left↔right across a
   *  width, or turned 180° inside width × height. Rendered pictures of the source plan follow it. */
  planFrame?: { mirrorW?: number; turn?: [number, number] }
}

/** A хотхон: several buildings placed on one site (metres, y down like the drawings). */
export type ComplexBuilding = { id: string; label: string; spec: BuildingSpec; x: number; y: number } // plan origin on the site
export type ComplexSpec = {
  name: string
  address: string
  northAngle?: number
  buildings: ComplexBuilding[]
  courtyard?: R[]
}

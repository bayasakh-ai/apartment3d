import { ACTIVE_MODEL, DEFAULT_PROJECT } from '../content/site'
import { autoFurnish } from '../plan/furnish'
import type { BuildingSpec, ComplexSpec, Plan, PlanRoom, R, RoomKind } from '../plan/types'
import { REAL_COMPLEX } from './real'

export type UnitStatus = 'available' | 'reserved' | 'sold'

export type Unit = {
  id: string // floor + slot, e.g. "7A" (unique within its building)
  /** a rental unit in the service building: leased, not sold */
  lease?: boolean
  buildingId: string
  floor: number
  slot: string
  name: string
  rooms: PlanRoom[]
  roomCount: number // "өрөө" = living + bedrooms
  area: number
  status: UnitStatus
  pricePerM2: number
  price: number
  cx: number // plan centre (m)
  cy: number
  bbox: R
}

/** `plan` indexes BuildingData.plans: floors that share a plan share geometry. */
export type Floor = { number: number; units: Unit[]; plan: number }

/** One building of the complex, with everything the viewer needs. */
export type BuildingData = {
  id: string
  label: string
  spec: BuildingSpec
  /** the typical floor plan (= plans[0]) */
  plan: Plan
  /** every distinct floor plan of the building; plans[0] is the typical one */
  plans: Plan[]
  /** plan of a floor */
  planOf: (floor: number) => Plan
  planIndexOf: (floor: number) => number
  floors: Floor[]
  units: Unit[]
  roomCounts: number[]
  bounds: R // plan coordinates
  size: number
  height: number
  /** plan point (m) -> world [x, z]; already includes the building's place on the site */
  toWorld: (x: number, y: number) => [number, number]
  /** building centre in world coordinates */
  world: { x: number; z: number }
  floorBaseY: (n: number) => number
  findUnit: (id: string | null) => Unit | null
}

// ---------- which complex is shown ----------
export const STORAGE_BUILDING = 'apt3d-building-v1'
export const STORAGE_ACTIVE = 'apt3d-active'

// Buildings / complexes published with the site: drop a JSON into src/data/published/.
// The first one (by file name) is what every visitor sees by default.
type Published = BuildingSpec | ComplexSpec
const publishedFiles = import.meta.glob<Published>('./published/*.json', { eager: true, import: 'default' })
const firstPublished = Object.keys(publishedFiles).sort().map((k) => publishedFiles[k])[0] ?? null

const isComplex = (x: Published): x is ComplexSpec => Array.isArray((x as ComplexSpec).buildings)
/** A single building becomes a complex of one. */
export function asComplex(x: Published): ComplexSpec {
  if (isComplex(x)) return x
  return { name: x.name, address: x.address, northAngle: x.northAngle, buildings: [{ id: '1', label: '1', x: 0, y: 0, spec: x }] }
}
export const PUBLISHED: ComplexSpec | null = firstPublished ? asComplex(firstPublished) : null

export type Source = 'sample' | 'published' | 'imported'

function loadComplex(): { complex: ComplexSpec; source: Source } {
  // a project added in admin brings its own 3D model
  if (ACTIVE_MODEL) return { complex: { ...asComplex(ACTIVE_MODEL as Published), name: DEFAULT_PROJECT.name.mn || DEFAULT_PROJECT.slug }, source: 'published' }
  let active: string | null = null
  try {
    active = localStorage.getItem(STORAGE_ACTIVE)
    if (active === 'imported') {
      const raw = localStorage.getItem(STORAGE_BUILDING)
      if (raw) return { complex: asComplex(JSON.parse(raw) as Published), source: 'imported' }
    }
  } catch {
    /* storage unavailable or bad data: fall back below */
  }
  if (PUBLISHED && active !== 'sample') return { complex: PUBLISHED, source: 'published' }
  return { complex: REAL_COMPLEX, source: 'sample' }
}
const loaded = loadComplex()
export const COMPLEX = loaded.complex
export const SOURCE = loaded.source
/** the built-in complex, whose courtyard is modelled (scene/Courtyard.tsx) */
export const HAS_YARD = SOURCE === 'sample' && !!COMPLEX.courtyard
export const MULTI = COMPLEX.buildings.length > 1
/** Unit statuses and leads of admin-added projects are stored as "<project>:<building>". */
export const SCOPE = ACTIVE_MODEL ? `${DEFAULT_PROJECT.slug}:` : ''

export function hasImported() {
  try {
    return !!localStorage.getItem(STORAGE_BUILDING)
  } catch {
    return false
  }
}
export function switchBuilding(to: Source) {
  try {
    localStorage.setItem(STORAGE_ACTIVE, to)
  } catch {
    /* ignore */
  }
  window.location.hash = `#/p/${DEFAULT_PROJECT.slug}/3d`
  window.location.reload()
}

// ---------- geometry helpers ----------
export function boundsOf(rs: R[]): R {
  return {
    x0: Math.min(...rs.map((r) => r.x0)),
    y0: Math.min(...rs.map((r) => r.y0)),
    x1: Math.max(...rs.map((r) => r.x1)),
    y1: Math.max(...rs.map((r) => r.y1)),
  }
}
const planBounds = (p: Plan) => boundsOf([...p.walls, ...p.rooms.flatMap((r) => r.rects)])

// Site in metres: every building's plan bounds moved to its place on the site.
const siteRects = COMPLEX.buildings.map((b) => {
  const pb = planBounds(b.spec.plan)
  return { x0: pb.x0 + b.x, y0: pb.y0 + b.y, x1: pb.x1 + b.x, y1: pb.y1 + b.y }
})
/** site bounds in site metres (all buildings + courtyard) */
export const SITE = boundsOf([...siteRects, ...(COMPLEX.courtyard ?? [])])
export const SITE_CENTER = { x: (SITE.x0 + SITE.x1) / 2, y: (SITE.y0 + SITE.y1) / 2 }
export const SITE_SIZE = Math.max(SITE.x1 - SITE.x0, SITE.y1 - SITE.y0)
/** site point (m) -> world [x, z] with the site centred on the origin */
export const siteToWorld = (x: number, y: number): [number, number] => [x - SITE_CENTER.x, y - SITE_CENTER.y]

// ---------- units ----------
function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return ((h >>> 0) % 1000) / 1000
}
function statusFor(id: string): UnitStatus {
  const r = hash(id)
  return r < 0.55 ? 'available' : r < 0.72 ? 'reserved' : 'sold'
}
const COUNTS_AS_ROOM: RoomKind[] = ['living', 'bedroom']
const ROOM_ORDER: RoomKind[] = ['hall', 'living', 'kitchen', 'bedroom', 'bath', 'other', 'balcony', 'corridor']
const byRoomOrder = (a: PlanRoom, b: PlanRoom) => ROOM_ORDER.indexOf(a.kind) - ROOM_ORDER.indexOf(b.kind) || a.name.localeCompare(b.name)

function makeBuilding(cb: ComplexSpec['buildings'][number]): BuildingData {
  const spec = cb.spec
  // rooms without furniture (e.g. imported plans) get furniture placed automatically
  const furnished = (p: Plan): Plan => ({ ...p, furniture: [...p.furniture, ...autoFurnish(p)] })
  const plans = [spec.plan, ...(spec.floorPlans ?? []).map((f) => f.plan)].map(furnished)
  const planIndexOf = (n: number) => {
    const i = (spec.floorPlans ?? []).findIndex((f) => n >= f.from && n <= f.to)
    return i < 0 ? 0 : i + 1
  }
  const plan = plans[0]
  const bounds = boundsOf(plans.map(planBounds))
  const toWorld = (x: number, y: number) => siteToWorld(x + cb.x, y + cb.y)
  const [wx, wz] = toWorld((bounds.x0 + bounds.x1) / 2, (bounds.y0 + bounds.y1) / 2)
  const floorBaseY = (n: number) => (n - 1) * spec.floorHeight

  const floors: Floor[] = []
  const firstResidential = spec.groundIsLobby && spec.floors > 1 ? 2 : 1
  for (let n = 1; n <= spec.floors; n++) {
    const pi = planIndexOf(n)
    if (n < firstResidential) {
      floors.push({ number: n, units: [], plan: pi })
      continue
    }
    const fp = plans[pi]
    const units = [...fp.units].sort((a, b) => a.slot.localeCompare(b.slot, undefined, { numeric: true })).map((pu): Unit => {
      const rooms = fp.rooms.filter((r) => r.unit === pu.slot).sort(byRoomOrder)
      const area = Math.round(rooms.reduce((s, r) => s + r.area, 0) * 100) / 100
      const bbox = boundsOf(rooms.flatMap((r) => r.rects))
      const cx = rooms.reduce((s, r) => s + r.cx * r.area, 0) / (area || 1)
      const cy = rooms.reduce((s, r) => s + r.cy * r.area, 0) / (area || 1)
      const id = `${n}${pu.slot}`
      const pricePerM2 = Math.round((spec.basePricePerM2 * (1 + 0.015 * (n - firstResidential))) / 1000) * 1000
      return {
        id,
        lease: spec.use === 'service' || undefined,
        buildingId: cb.id,
        floor: n,
        slot: pu.slot,
        name: pu.name,
        rooms,
        roomCount: Math.max(1, rooms.filter((r) => COUNTS_AS_ROOM.includes(r.kind)).length),
        area,
        status: statusFor(`${cb.id}-${id}`),
        pricePerM2,
        price: Math.round(area * pricePerM2),
        cx,
        cy,
        bbox,
      }
    })
    floors.push({ number: n, units, plan: pi })
  }
  const units = floors.flatMap((f) => f.units)
  return {
    id: cb.id,
    label: cb.label,
    spec,
    plan,
    plans,
    planOf: (n) => plans[planIndexOf(n)],
    planIndexOf,
    floors,
    units,
    roomCounts: [...new Set(units.filter((u) => !u.lease).map((u) => u.roomCount))].sort((a, b) => a - b),
    bounds,
    size: Math.max(bounds.x1 - bounds.x0, bounds.y1 - bounds.y0),
    height: spec.floors * spec.floorHeight,
    toWorld,
    world: { x: wx, z: wz },
    floorBaseY,
    findUnit: (id) => (id ? units.find((u) => u.id === id) ?? null : null),
  }
}

/** apartments for sale (rental units of the service building are leased) */
export const forSale = (u: Unit) => !u.lease
export const BUILDINGS: BuildingData[] = COMPLEX.buildings.map(makeBuilding)
export const NORTH_ANGLE = COMPLEX.northAngle ?? BUILDINGS[0]?.spec.northAngle ?? 0
export const MAX_HEIGHT = Math.max(...BUILDINGS.map((b) => b.height))

export function getBuilding(id: string | null | undefined): BuildingData {
  return BUILDINGS.find((b) => b.id === id) ?? BUILDINGS[0]
}

export const STATUS_COLOR: Record<UnitStatus, string> = {
  available: '#3fb27f',
  reserved: '#e0a33a',
  sold: '#c25a4e',
}

/** set from the settings: show full numbers instead of "сая / тэрбум" */
export const priceFormat = { full: false }

export function formatMNT(v: number) {
  if (priceFormat.full) return `${Math.round(v).toLocaleString('en-US')} ₮`
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2)} тэрбум ₮`
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)} сая ₮`
  return `${v.toLocaleString()} ₮`
}

export function rectDims(r: R) {
  return `${(r.x1 - r.x0).toFixed(1)} × ${(r.y1 - r.y0).toFixed(1)} m`
}

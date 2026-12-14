import type { BuildingSpec, PlanRoom, R, RoomKind } from '../plan/types'
import { autoFurnish } from '../plan/furnish'
import { SAMPLE_SPEC } from './sample'

export type UnitStatus = 'available' | 'reserved' | 'sold'

export type Unit = {
  id: string // e.g. "703"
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

export type Floor = { number: number; units: Unit[] }

// ---------- which building is shown ----------
export const STORAGE_BUILDING = 'apt3d-building-v1'
export const STORAGE_ACTIVE = 'apt3d-active'

// Buildings published with the site: drop a JSON from "Download building JSON" into src/data/published/.
// The first one (by file name) is what every visitor sees by default.
const publishedFiles = import.meta.glob<BuildingSpec>('./published/*.json', { eager: true, import: 'default' })
export const PUBLISHED: BuildingSpec | null = Object.keys(publishedFiles).sort().map((k) => publishedFiles[k])[0] ?? null

export type Source = 'sample' | 'published' | 'imported'

function loadSpec(): { spec: BuildingSpec; source: Source } {
  let active: string | null = null
  try {
    active = localStorage.getItem(STORAGE_ACTIVE)
    if (active === 'imported') {
      const raw = localStorage.getItem(STORAGE_BUILDING)
      if (raw) return { spec: JSON.parse(raw) as BuildingSpec, source: 'imported' }
    }
  } catch {
    /* storage unavailable or bad data: fall back below */
  }
  if (PUBLISHED && active !== 'sample') return { spec: PUBLISHED, source: 'published' }
  return { spec: SAMPLE_SPEC, source: 'sample' }
}
const loaded = loadSpec()
export const SPEC = loaded.spec
export const SOURCE = loaded.source
// rooms without furniture (e.g. imported plans) get simple furniture placed automatically
export const PLAN = { ...SPEC.plan, furniture: [...SPEC.plan.furniture, ...autoFurnish(SPEC.plan)] }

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
  window.location.hash = '#/'
  window.location.reload()
}

// ---------- plan bounds ----------
function boundsOf(rs: R[]): R {
  return {
    x0: Math.min(...rs.map((r) => r.x0)),
    y0: Math.min(...rs.map((r) => r.y0)),
    x1: Math.max(...rs.map((r) => r.x1)),
    y1: Math.max(...rs.map((r) => r.y1)),
  }
}
export const BOUNDS = boundsOf([...PLAN.walls, ...PLAN.rooms.flatMap((r) => r.rects)])
export const CENTER = { x: (BOUNDS.x0 + BOUNDS.x1) / 2, y: (BOUNDS.y0 + BOUNDS.y1) / 2 }
export const SIZE = Math.max(BOUNDS.x1 - BOUNDS.x0, BOUNDS.y1 - BOUNDS.y0)

/** plan point (m) -> world [x, z] with the building centred on the origin */
export function toWorld(x: number, y: number): [number, number] {
  return [x - CENTER.x, y - CENTER.y]
}

export const HEIGHT = SPEC.floors * SPEC.floorHeight
export function floorBaseY(floorNumber: number) {
  return (floorNumber - 1) * SPEC.floorHeight
}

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

function buildFloors(): Floor[] {
  const floors: Floor[] = []
  const firstResidential = SPEC.groundIsLobby ? 2 : 1
  for (let n = 1; n <= SPEC.floors; n++) {
    if (n < firstResidential) {
      floors.push({ number: n, units: [] })
      continue
    }
    const units = PLAN.units.map((pu): Unit => {
      const rooms = PLAN.rooms.filter((r) => r.unit === pu.slot)
      const area = Math.round(rooms.reduce((s, r) => s + r.area, 0) * 10) / 10
      const bbox = boundsOf(rooms.flatMap((r) => r.rects))
      const cx = rooms.reduce((s, r) => s + r.cx * r.area, 0) / (area || 1)
      const cy = rooms.reduce((s, r) => s + r.cy * r.area, 0) / (area || 1)
      const id = `${n}${pu.slot}`
      const pricePerM2 = Math.round((SPEC.basePricePerM2 * (1 + 0.015 * (n - firstResidential))) / 1000) * 1000
      return {
        id,
        floor: n,
        slot: pu.slot,
        name: pu.name,
        rooms,
        roomCount: Math.max(1, rooms.filter((r) => COUNTS_AS_ROOM.includes(r.kind)).length),
        area,
        status: statusFor(id),
        pricePerM2,
        price: Math.round(area * pricePerM2),
        cx,
        cy,
        bbox,
      }
    })
    floors.push({ number: n, units })
  }
  return floors
}

export const FLOORS = buildFloors()
export const ALL_UNITS = FLOORS.flatMap((f) => f.units)
export const ROOM_COUNTS = [...new Set(ALL_UNITS.map((u) => u.roomCount))].sort((a, b) => a - b)

export function findUnit(id: string | null) {
  return id ? ALL_UNITS.find((u) => u.id === id) ?? null : null
}

export const STATUS_COLOR: Record<UnitStatus, string> = {
  available: '#3fb27f',
  reserved: '#e0a33a',
  sold: '#c25a4e',
}

export function formatMNT(v: number) {
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2)} тэрбум ₮`
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)} сая ₮`
  return `${v.toLocaleString()} ₮`
}

export function rectDims(r: R) {
  return `${(r.x1 - r.x0).toFixed(1)} × ${(r.y1 - r.y0).toFixed(1)} m`
}

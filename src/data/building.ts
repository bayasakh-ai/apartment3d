import type { Building, Floor, Placement, Unit, UnitStatus } from './types'
import { UNIT_TYPES } from './unitTypes'

// Sample building: 12 floors, 28 m × 14 m plate, 2 m corridor in the middle.
// South side (y 0–6): A, B, A.  North side (y 8–14, mirrored): B, core, B.
const PLATE_W = 28
const PLATE_D = 14
const FLOORS = 12

const PLACEMENTS: Placement[] = [
  { slot: '01', typeId: 'A', x: 0, y: 0, rot: 0 },
  { slot: '02', typeId: 'B', x: 8, y: 0, rot: 0 },
  { slot: '03', typeId: 'A', x: 20, y: 0, rot: 0 },
  { slot: '04', typeId: 'B', x: 0, y: 8, rot: 180 },
  { slot: '05', typeId: 'B', x: 16, y: 8, rot: 180 },
]

const BASE_PRICE_PER_M2 = 4_500_000 // ₮, sample value

// Deterministic pseudo-random so the sample looks the same on every load.
function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return ((h >>> 0) % 1000) / 1000
}

function statusFor(id: string): UnitStatus {
  const r = hash(id)
  return r < 0.55 ? 'available' : r < 0.72 ? 'reserved' : 'sold'
}

function buildFloors(): Floor[] {
  const floors: Floor[] = [{ number: 1, units: [] }] // floor 1 = lobby / commercial
  for (let n = 2; n <= FLOORS; n++) {
    const units: Unit[] = PLACEMENTS.map((p) => {
      const type = UNIT_TYPES[p.typeId]
      const id = `${n}${p.slot}`
      const area = type.width * type.depth
      const pricePerM2 = Math.round((BASE_PRICE_PER_M2 * (1 + 0.015 * (n - 2))) / 1000) * 1000
      return { id, floor: n, slot: p.slot, type, placement: p, status: statusFor(id), area, pricePerM2, price: area * pricePerM2 }
    })
    floors.push({ number: n, units })
  }
  return floors
}

export const BUILDING: Building = {
  name: 'Sample Residence',
  address: 'Ulaanbaatar · sample data',
  plateWidth: PLATE_W,
  plateDepth: PLATE_D,
  floorHeight: 3,
  wallHeight: 2.8,
  floors: buildFloors(),
  core: { x: 12, y: 8, w: 4, d: 6 },
  corridor: { x: 0, y: 6, w: PLATE_W, d: 2 },
}

export const ALL_UNITS = BUILDING.floors.flatMap((f) => f.units)

export function findUnit(id: string | null) {
  return id ? ALL_UNITS.find((u) => u.id === id) ?? null : null
}

/** Unit-local plan point -> world [x, z] (building centred on the origin). */
export function unitToWorld(unit: Unit, lx: number, ly: number): [number, number] {
  const { x, y, rot } = unit.placement
  const t = unit.type
  const px = rot === 0 ? x + lx : x + t.width - lx
  const py = rot === 0 ? y + ly : y + t.depth - ly
  return [px - BUILDING.plateWidth / 2, py - BUILDING.plateDepth / 2]
}

export function floorBaseY(floorNumber: number) {
  return (floorNumber - 1) * BUILDING.floorHeight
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

import type { BuildingSpec, FacadeStyle, PlanRoom, R, RoomKind } from '../plan/types'
import type { Analysis, Barrier, DetectedRoom, Px } from './detect'

/** What the user decided about one room. Stored by a point inside the room so it survives re-detection. */
export type RoomEdit = { x: number; y: number; unit?: string | null; name?: string; kind?: RoomKind; excluded?: boolean }

export type ImportSession = {
  image: { url: string; w: number; h: number } | null
  ppm: number | null // pixels per meter
  ppmSource: 'doors' | 'measured' | null
  barriers: Barrier[]
  edits: RoomEdit[]
  units: { slot: string; name: string }[]
  building: { name: string; address: string; floors: number; groundIsLobby: boolean; basePricePerM2: number; northAngle?: number; facade?: { style: FacadeStyle; color: string } }
}

export const EMPTY_SESSION: ImportSession = {
  image: null,
  ppm: null,
  ppmSource: null,
  barriers: [],
  edits: [],
  units: [],
  building: { name: 'My Building', address: 'Ulaanbaatar', floors: 9, groundIsLobby: true, basePricePerM2: 4_500_000 },
}

const KEY = 'apt3d-import-v1'
export function loadSession(): ImportSession {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...EMPTY_SESSION, ...JSON.parse(raw) }
  } catch {
    /* ignore */
  }
  return EMPTY_SESSION
}
export function saveSession(s: ImportSession): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
    return true
  } catch {
    try {
      // image too big for storage: keep everything else
      localStorage.setItem(KEY, JSON.stringify({ ...s, image: null }))
    } catch {
      /* ignore */
    }
    return false
  }
}

export const UNIT_COLORS = ['#4e9af1', '#f17c4e', '#5cc98a', '#c46ee0', '#e8c547', '#4fd1d9', '#ef6f9b', '#9aa86b', '#8f8cf2', '#d99a5b']

// ---------- geometry helpers ----------
const rArea = (r: Px) => (r.x1 - r.x0) * (r.y1 - r.y0)
export function anchorOf(room: DetectedRoom) {
  const main = [...room.rects].sort((a, b) => rArea(b) - rArea(a))[0]
  return { x: Math.round((main.x0 + main.x1) / 2), y: Math.round((main.y0 + main.y1) / 2) }
}
export function roomAt(rooms: DetectedRoom[], x: number, y: number) {
  return rooms.find((r) => r.rects.some((q) => x >= q.x0 && x < q.x1 && y >= q.y0 && y < q.y1)) ?? null
}

/** The latest edit whose point lies in this room. */
export function editFor(room: DetectedRoom, edits: RoomEdit[]): RoomEdit {
  const merged: RoomEdit = { ...anchorOf(room) }
  for (const e of edits) if (room.rects.some((q) => e.x >= q.x0 && e.x < q.x1 && e.y >= q.y0 && e.y < q.y1)) Object.assign(merged, e)
  return merged
}

export function guessKind(areaM2: number, touchesWindow: boolean): RoomKind {
  if (areaM2 < 5.5) return 'bath'
  if (!touchesWindow) return areaM2 < 7 ? 'bath' : areaM2 < 16 ? 'hall' : 'corridor'
  return areaM2 >= 17 ? 'living' : 'bedroom'
}
export const KIND_NAME: Record<RoomKind, string> = {
  living: 'Living room',
  bedroom: 'Bedroom',
  kitchen: 'Kitchen',
  bath: 'Bathroom',
  hall: 'Hall',
  balcony: 'Balcony',
  corridor: 'Corridor',
  other: 'Room',
}

export type ResolvedRoom = { det: DetectedRoom; edit: RoomEdit; kind: RoomKind; name: string; unit: string | null; areaM2: number }

/** Combine detection + edits into final room data (names numbered per apartment). */
export function resolveRooms(rooms: DetectedRoom[], s: ImportSession): ResolvedRoom[] {
  const ppm = s.ppm ?? 50
  const out: ResolvedRoom[] = []
  for (const det of rooms) {
    const edit = editFor(det, s.edits)
    if (edit.excluded) continue
    const areaM2 = det.area / (ppm * ppm)
    const kind = edit.kind ?? guessKind(areaM2, det.touchesWindow)
    const unit = edit.unit && s.units.some((u) => u.slot === edit.unit) ? edit.unit : null
    out.push({ det, edit, kind, name: edit.name ?? KIND_NAME[kind], unit, areaM2 })
  }
  // the biggest guessed room of each apartment is its living room
  for (const u of s.units) {
    const guessed = out.filter((r) => r.unit === u.slot && !r.edit.kind)
    if (out.some((r) => r.unit === u.slot && r.edit.kind === 'living') || !guessed.length) continue
    const big = guessed.reduce((a, b) => (b.areaM2 > a.areaM2 ? b : a))
    if (big.areaM2 >= 12) {
      for (const r of guessed) if (r !== big && r.kind === 'living') r.kind = 'bedroom'
      big.kind = 'living'
    }
    for (const r of guessed) if (!r.edit.name) r.name = KIND_NAME[r.kind]
  }
  // number repeated default names inside an apartment: Bedroom 1, Bedroom 2
  for (const u of [null, ...s.units.map((q) => q.slot)]) {
    const inUnit = out.filter((r) => r.unit === u && !r.edit.name)
    const counts = new Map<string, number>()
    for (const r of inUnit) counts.set(r.name, (counts.get(r.name) ?? 0) + 1)
    const seen = new Map<string, number>()
    for (const r of inUnit)
      if ((counts.get(r.name) ?? 0) > 1) {
        const n = (seen.get(r.name) ?? 0) + 1
        seen.set(r.name, n)
        r.name = `${r.name} ${n}`
      }
  }
  return out
}

/** Pixels -> meters, origin at the plan's top-left wall corner. */
export function toSpec(a: Analysis, rooms: DetectedRoom[], s: ImportSession): BuildingSpec {
  const ppm = s.ppm ?? a.ppmFromDoors ?? 50
  const ox = Math.min(...a.walls.map((w) => w.x0))
  const oy = Math.min(...a.walls.map((w) => w.y0))
  const m = (r: Px): R => ({ x0: (r.x0 - ox) / ppm, y0: (r.y0 - oy) / ppm, x1: (r.x1 - ox) / ppm, y1: (r.y1 - oy) / ppm })
  const resolved = resolveRooms(rooms, s)
  const planRooms: PlanRoom[] = resolved.map((r, i) => ({
    id: `room${i + 1}`,
    name: r.name,
    kind: r.kind,
    rects: r.det.rects.map(m),
    area: Math.round(r.areaM2 * 10) / 10,
    cx: (r.det.cx - ox) / ppm,
    cy: (r.det.cy - oy) / ppm,
    unit: r.unit,
  }))
  const usedUnits = s.units.filter((u) => planRooms.some((r) => r.unit === u.slot))
  return {
    name: s.building.name,
    address: s.building.address,
    floors: s.building.floors,
    groundIsLobby: s.building.groundIsLobby && s.building.floors > 1,
    floorHeight: 3,
    wallHeight: 2.8,
    basePricePerM2: s.building.basePricePerM2,
    northAngle: s.building.northAngle ?? 0,
    facade: s.building.facade ?? { style: 'metal', color: '#c9b48a' },
    plan: {
      walls: a.walls.map(m),
      windows: a.windows.map((w) => ({ ...m(w), axis: w.axis })),
      solids: [],
      rooms: planRooms,
      units: usedUnits,
      furniture: [],
    },
  }
}

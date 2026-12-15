import { useStore } from '../store'
import { SCOPE, BUILDINGS, type UnitStatus } from './building'

// Live apartment statuses and prices from the backend (set on the admin page).
// Without a backend (local dev, static hosting) the sample statuses stay as they are.

export type UnitOverride = { b: string; u: string; status: UnitStatus | null; pricePerM2: number | null; price: number | null; note?: string | null }

// remember each unit's original price so overrides can be removed again
const base = new Map<string, { pricePerM2: number }>()
for (const b of BUILDINGS) for (const u of b.units) base.set(`${b.id}/${u.id}`, { pricePerM2: u.pricePerM2 })

/** The plan's own price per m² for a unit (before any admin change). */
export function basePricePerM2(buildingId: string, unitId: string) {
  return base.get(`${buildingId}/${unitId}`)?.pricePerM2 ?? 0
}

export function applyOverrides(list: UnitOverride[]) {
  const map = new Map(list.map((o) => [`${o.b}/${o.u}`, o]))
  for (const b of BUILDINGS)
    for (const u of b.units) {
      const o = map.get(`${SCOPE}${b.id}/${u.id}`)
      const orig = base.get(`${b.id}/${u.id}`)!
      // with a live backend, apartments without a saved status are on sale
      u.status = o?.status ?? 'available'
      u.pricePerM2 = o?.pricePerM2 ?? orig.pricePerM2
      u.price = o?.price ?? Math.round(u.area * u.pricePerM2)
    }
  useStore.setState((s) => ({ live: true, dataVersion: s.dataVersion + 1 }))
}

async function fetchUnits(): Promise<UnitOverride[] | null> {
  try {
    const r = await fetch('/api/units', { headers: { accept: 'application/json' }, cache: 'no-store' })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null
    const data = (await r.json()) as { units: UnitOverride[] }
    return data.units
  } catch {
    return null
  }
}

/** Reload live data now (e.g. after the admin saved changes). */
export async function refreshLive() {
  const units = await fetchUnits()
  if (units) applyOverrides(units)
}

let started = false
/** Load live data now and refresh it every minute while the page is open. */
export function startLiveData() {
  if (started) return
  started = true
  const load = async () => {
    const units = await fetchUnits()
    if (units) applyOverrides(units)
  }
  void load()
  setInterval(() => {
    if (document.visibilityState === 'visible') void load()
  }, 60_000)
}

export type LeadInput = { name: string; phone: string; message?: string; building?: string; unit?: string; website?: string; topic?: 'unit' | 'lease' | 'developer' | 'project' | 'general' }

/** Send a booking request. Returns an error key or null on success. */
export async function sendLead(input: LeadInput): Promise<null | 'invalid' | 'rate' | 'offline'> {
  try {
    const r = await fetch('/api/leads', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...input, page: window.location.href }),
    })
    if (r.ok) return null
    if (r.status === 429) return 'rate'
    if (r.status === 400) return 'invalid'
    return 'offline'
  } catch {
    return 'offline'
  }
}

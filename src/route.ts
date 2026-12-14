import { BUILDINGS, MULTI } from './data/building'
import { activeBuilding, useStore } from './store'

// Viewer deep links, e.g. for QR codes on brochures:
//   #/b/3                    building 3 of the хотхон
//   #/b/3/floor/7            a floor
//   #/b/3/unit/703           an apartment
//   #/b/3/unit/703/room/<id> a room
// Older single-building links (#/floor/7, #/unit/703) still work and open the first building.
export function routeFromHash(hash = window.location.hash) {
  const s = useStore.getState()
  let parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  let buildingId = BUILDINGS[0].id
  if (parts[0] === 'b' && parts[1]) {
    if (!BUILDINGS.some((b) => b.id === parts[1])) return
    buildingId = parts[1]
    parts = parts.slice(2)
    if (!parts.length) {
      s.goBuilding(buildingId)
      return
    }
  }
  if (!parts.length) return
  s.goBuilding(buildingId)
  applyInside(parts)
}

function applyInside(parts: string[]) {
  const s = useStore.getState()
  const b = activeBuilding()
  if (parts[0] === 'floor' && parts[1]) {
    const n = parseInt(parts[1], 10)
    if (b.floors.some((f) => f.number === n && f.units.length)) s.goFloor(n)
  } else if (parts[0] === 'unit' && parts[1]) {
    const u = b.findUnit(parts[1])
    if (!u) return
    s.goUnit(u.id, u.floor)
    if (parts[2] === 'room' && parts[3] && u.rooms.some((r) => r.id === parts[3])) s.goRoom(parts[3])
  }
}

export function hashForState(): string {
  const { view, floor, unitId, roomId, buildingId } = useStore.getState()
  const pre = MULTI ? `#/b/${buildingId}` : '#'
  if (view === 'room' && unitId && roomId) return `${pre}/unit/${unitId}/room/${roomId}`
  if (view === 'unit' && unitId) return `${pre}/unit/${unitId}`
  if (view === 'floor' && floor !== null) return `${pre}/floor/${floor}`
  if (view === 'building' && MULTI) return pre
  return '#/'
}

/** Link to an apartment, for QR codes. */
export function unitLink(root: string, buildingId: string, unitId: string) {
  return MULTI ? `${root}#/b/${buildingId}/unit/${unitId}` : `${root}#/unit/${unitId}`
}
export function floorLink(root: string, buildingId: string, floor: number) {
  return MULTI ? `${root}#/b/${buildingId}/floor/${floor}` : `${root}#/floor/${floor}`
}

let started = false
export function startRouting() {
  if (started) return
  started = true
  const isViewer = () => !/^#\/(import|editor|qr|admin)/.test(window.location.hash)
  if (isViewer()) routeFromHash()
  // keep the address bar in sync so any view can be shared
  useStore.subscribe((st, prev) => {
    if (!isViewer()) return
    if (st.view === prev.view && st.floor === prev.floor && st.unitId === prev.unitId && st.roomId === prev.roomId && st.buildingId === prev.buildingId) return
    const h = hashForState()
    if (window.location.hash !== h) history.replaceState(null, '', h)
  })
  window.addEventListener('hashchange', () => {
    if (isViewer() && window.location.hash !== hashForState()) routeFromHash()
  })
}

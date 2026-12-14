import { findUnit } from './data/building'
import { useStore } from './store'

// Viewer deep links, e.g. for QR codes on brochures:
//   #/floor/7   #/unit/703   #/unit/703/room/<roomId>
export function routeFromHash(hash = window.location.hash) {
  const s = useStore.getState()
  const parts = hash.replace(/^#\/?/, '').split('/')
  if (parts[0] === 'floor' && parts[1]) {
    const n = parseInt(parts[1], 10)
    if (n > 0) s.goFloor(n)
  } else if (parts[0] === 'unit' && parts[1]) {
    const u = findUnit(parts[1])
    if (!u) return
    s.goUnit(u.id, u.floor)
    if (parts[2] === 'room' && parts[3] && u.rooms.some((r) => r.id === parts[3])) s.goRoom(parts[3])
  }
}

export function hashForState(): string {
  const { view, floor, unitId, roomId } = useStore.getState()
  if (view === 'room' && unitId && roomId) return `#/unit/${unitId}/room/${roomId}`
  if (view === 'unit' && unitId) return `#/unit/${unitId}`
  if (view === 'floor' && floor !== null) return `#/floor/${floor}`
  return '#/'
}

let started = false
export function startRouting() {
  if (started) return
  started = true
  const isViewer = () => !/^#\/(import|editor|qr)/.test(window.location.hash)
  if (isViewer()) routeFromHash()
  // keep the address bar in sync so any view can be shared
  useStore.subscribe((st, prev) => {
    if (!isViewer()) return
    if (st.view === prev.view && st.floor === prev.floor && st.unitId === prev.unitId && st.roomId === prev.roomId) return
    const h = hashForState()
    if (window.location.hash !== h) history.replaceState(null, '', h)
  })
  window.addEventListener('hashchange', () => {
    if (isViewer() && window.location.hash !== hashForState()) routeFromHash()
  })
}

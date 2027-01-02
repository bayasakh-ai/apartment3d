import { DEFAULT_PROJECT } from './content/site'
import { BUILDINGS, MULTI } from './data/building'
import { activeBuilding, useStore } from './store'

// Site map (hash routes):
//   #/                       product home          #/about   #/contact
//   #/p/<project>            project page
//   #/p/<project>/3d         3D viewer of the project, with deep links for QR codes:
//     …/3d/b/3                    building 3 of the хотхон
//     …/3d/b/3/floor/7            a floor
//     …/3d/b/3/unit/703           an apartment
//     …/3d/b/3/unit/703/room/<id> a room
// Older links (#/b/3/…, #/unit/703, #/floor/7) still work: they open the viewer of the first project.

export const VIEWER = `#/p/${DEFAULT_PROJECT.slug}/3d`

const LEGACY = /^#\/(b|unit|floor)\//
export const isViewerHash = (hash = window.location.hash) => hash === VIEWER || hash.startsWith(`${VIEWER}/`) || LEGACY.test(hash)

/** viewer sub-path parts, e.g. ['b', '3', 'unit', '703'] */
function viewerParts(hash: string) {
  const rest = hash.startsWith(VIEWER) ? hash.slice(VIEWER.length) : hash.replace(/^#/, '')
  return rest.split('/').filter(Boolean)
}

export function routeFromHash(hash = window.location.hash) {
  const s = useStore.getState()
  let parts = viewerParts(hash)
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
  if (!parts.length) {
    // the viewer's own front door: start from the overview
    if (MULTI && s.view !== 'site') s.goSite()
    else if (!MULTI && s.view !== 'building') s.goBuilding()
    return
  }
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
  const pre = MULTI ? `${VIEWER}/b/${buildingId}` : VIEWER
  if (view === 'room' && unitId && roomId) return `${pre}/unit/${unitId}/room/${roomId}`
  if (view === 'unit' && unitId) return `${pre}/unit/${unitId}`
  if (view === 'floor' && floor !== null) return `${pre}/floor/${floor}`
  if (view === 'building' && MULTI) return pre
  return VIEWER
}

/** Links to an apartment or floor, for QR codes. */
export function unitLink(root: string, buildingId: string, unitId: string) {
  return MULTI ? `${root}${VIEWER}/b/${buildingId}/unit/${unitId}` : `${root}${VIEWER}/unit/${unitId}`
}
export function floorLink(root: string, buildingId: string, floor: number) {
  return MULTI ? `${root}${VIEWER}/b/${buildingId}/floor/${floor}` : `${root}${VIEWER}/floor/${floor}`
}

let started = false
export function startRouting() {
  if (started) return
  started = true
  // old links: move them under the project viewer
  if (LEGACY.test(window.location.hash)) history.replaceState(null, '', `${VIEWER}${window.location.hash.slice(1)}`)
  if (isViewerHash()) routeFromHash()
  // keep the address bar in sync so any view can be shared
  useStore.subscribe((st, prev) => {
    if (!isViewerHash()) return
    if (st.view === prev.view && st.floor === prev.floor && st.unitId === prev.unitId && st.roomId === prev.roomId && st.buildingId === prev.buildingId) return
    const h = hashForState()
    if (window.location.hash !== h) history.replaceState(null, '', h)
  })
  window.addEventListener('hashchange', () => {
    if (LEGACY.test(window.location.hash)) {
      history.replaceState(null, '', `${VIEWER}${window.location.hash.slice(1)}`)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
      return
    }
    if (isViewerHash() && window.location.hash !== hashForState()) routeFromHash()
  })
}

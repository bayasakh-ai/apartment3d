import { create } from 'zustand'
import { BUILDINGS, MULTI, getBuilding } from './data/building'
import type { Lang } from './i18n'
import type { FacadeStyle } from './plan/types'
import type { Season } from './scene/solar'

export type View = 'site' | 'building' | 'floor' | 'unit' | 'room'

type State = {
  view: View
  buildingId: string
  hoverBuilding: string | null
  /** true once live statuses/prices came from the backend */
  live: boolean
  /** bumps whenever live data changes, so views re-render */
  dataVersion: number
  floor: number | null
  unitId: string | null
  roomId: string | null
  hour: number
  season: Season
  lang: Lang
  facadeStyle: FacadeStyle
  facadeColor: string
  balconies: boolean
  hoverFloor: number | null
  hoverUnit: string | null
  roomsFilter: number | null
  goSite: () => void
  goBuilding: (id?: string) => void
  setHoverBuilding: (id: string | null) => void
  goFloor: (floor: number) => void
  goUnit: (unitId: string, floor: number) => void
  goRoom: (roomId: string) => void
  back: () => void
  setHour: (h: number) => void
  setSeason: (s: Season) => void
  setLang: (l: Lang) => void
  setFacade: (style: FacadeStyle, color: string) => void
  setBalconies: (on: boolean) => void
  setHoverFloor: (f: number | null) => void
  setHoverUnit: (u: string | null) => void
  setRoomsFilter: (n: number | null) => void
}

function initialLang(): Lang {
  try {
    const v = localStorage.getItem('apt3d-lang')
    if (v === 'en' || v === 'mn') return v
  } catch {
    /* ignore */
  }
  return 'mn'
}

export const useStore = create<State>((set, get) => ({
  view: MULTI ? 'site' : 'building',
  buildingId: BUILDINGS[0].id,
  hoverBuilding: null,
  live: false,
  dataVersion: 0,
  floor: null,
  unitId: null,
  roomId: null,
  hour: 13,
  season: 'today',
  lang: initialLang(),
  facadeStyle: BUILDINGS[0].spec.facade?.style ?? 'metal',
  facadeColor: BUILDINGS[0].spec.facade?.color ?? '#c9b48a',
  balconies: BUILDINGS[0].spec.facade?.balconies ?? true,
  hoverFloor: null,
  hoverUnit: null,
  roomsFilter: null,
  goSite: () => set(MULTI ? { view: 'site', floor: null, unitId: null, roomId: null, hoverBuilding: null } : { view: 'building', floor: null, unitId: null, roomId: null }),
  goBuilding: (id) =>
    set((s) => {
      const target = id ? getBuilding(id).id : s.buildingId
      return {
        view: 'building',
        buildingId: target,
        floor: null,
        unitId: null,
        roomId: null,
        hoverBuilding: null,
        hoverFloor: null,
        roomsFilter: target !== s.buildingId ? null : s.roomsFilter,
      }
    }),
  setHoverBuilding: (hoverBuilding) => set({ hoverBuilding }),
  goFloor: (floor) => set({ view: 'floor', floor, unitId: null, roomId: null, hoverFloor: null }),
  goUnit: (unitId, floor) => set({ view: 'unit', floor, unitId, roomId: null, hoverUnit: null }),
  goRoom: (roomId) => set({ view: 'room', roomId }),
  back: () => {
    const s = get()
    if (s.view === 'room') set({ view: 'unit', roomId: null })
    else if (s.view === 'unit') set({ view: 'floor', unitId: null })
    else if (s.view === 'floor') s.goBuilding()
    else if (s.view === 'building') s.goSite()
  },
  setHour: (hour) => set({ hour }),
  setSeason: (season) => set({ season }),
  setFacade: (facadeStyle, facadeColor) => set({ facadeStyle, facadeColor }),
  setBalconies: (balconies) => set({ balconies }),
  setLang: (lang) => {
    try {
      localStorage.setItem('apt3d-lang', lang)
    } catch {
      /* ignore */
    }
    set({ lang })
  },
  setHoverFloor: (hoverFloor) => set({ hoverFloor }),
  setHoverUnit: (hoverUnit) => set({ hoverUnit }),
  setRoomsFilter: (roomsFilter) => set({ roomsFilter }),
}))

/** The building currently being explored. */
export function useBuilding() {
  return getBuilding(useStore((s) => s.buildingId))
}
export const activeBuilding = () => getBuilding(useStore.getState().buildingId)

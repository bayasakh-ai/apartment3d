import type { FloorStyle, WallStyle } from './scene/finishes'
import { create } from 'zustand'
import { BUILDINGS, MULTI, getBuilding, priceFormat } from './data/building'
import type { Lang } from './i18n'
import type { FacadeStyle } from './plan/types'
import type { Season } from './scene/solar'

export type Settings = {
  /** 3D quality: auto picks by device */
  quality: 'auto' | 'high' | 'low'
  shadows: boolean
  /** smooth camera moves (off = instant, for motion sensitivity or slow phones) */
  motion: boolean
  /** prices as "249.6 сая ₮" or "249,600,000 ₮" */
  priceFormat: 'short' | 'full'
  /** colour theme of the site */
  theme: 'light' | 'dark'
  /** satellite photo of the real location under the 3D model */
  realMap: boolean
}
const SETTINGS_KEY = 'apt3d-settings'
export const DEFAULT_SETTINGS: Settings = { quality: 'auto', shadows: true, motion: true, priceFormat: 'short', theme: 'light', realMap: true }
function initialSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
  } catch {
    /* ignore */
  }
  return DEFAULT_SETTINGS
}

export type View = 'site' | 'building' | 'floor' | 'unit' | 'room'

type State = {
  view: View
  buildingId: string
  hoverBuilding: string | null
  /** true once live statuses/prices came from the backend */
  live: boolean
  settings: Settings
  settingsOpen: boolean
  setSettings: (patch: Partial<Settings>) => void
  setSettingsOpen: (open: boolean) => void
  /** attribution line of the map imagery shown in 3D ('' = none) */
  mapCredit: string
  setMapCredit: (credit: string) => void
  /** side menu (drawer) */
  menuOpen: boolean
  setMenuOpen: (open: boolean) => void
  /** saved apartments, as "buildingId:unitId", kept on this device */
  saved: string[]
  toggleSaved: (buildingId: string, unitId: string) => void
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
  /** names over the 3D view hidden (eye button) */
  labelsHidden: boolean
  toggleLabels: () => void
  hoverFloor: number | null
  hoverUnit: string | null
  roomsFilter: number | null
  /** in the site view: looking at the courtyard */
  yard: boolean
  goYard: () => void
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
  /** interior finishes the buyer is trying (whole apartment) */
  floorStyle: FloorStyle
  wallStyle: WallStyle
  setFinish: (f: { floorStyle?: FloorStyle; wallStyle?: WallStyle }) => void
  setHoverFloor: (f: number | null) => void
  setHoverUnit: (u: string | null) => void
  setRoomsFilter: (n: number | null) => void
}

const SAVED_KEY = 'apt3d-saved'
function initialSaved(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}
export const savedKey = (buildingId: string, unitId: string) => `${buildingId}:${unitId}`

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
  yard: false,
  goYard: () => set({ view: 'site', yard: true, floor: null, unitId: null, roomId: null, hoverBuilding: null }),
  view: MULTI ? 'site' : 'building',
  buildingId: BUILDINGS[0].id,
  hoverBuilding: null,
  live: false,
  settings: initialSettings(),
  settingsOpen: false,
  setSettings: (patch) =>
    set((s) => {
      const settings = { ...s.settings, ...patch }
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
      } catch {
        /* ignore */
      }
      priceFormat.full = settings.priceFormat === 'full'
      return { settings }
    }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen, menuOpen: false }),
  mapCredit: '',
  setMapCredit: (mapCredit) => set({ mapCredit }),
  menuOpen: false,
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  saved: initialSaved(),
  toggleSaved: (buildingId, unitId) =>
    set((s) => {
      const k = savedKey(buildingId, unitId)
      const saved = s.saved.includes(k) ? s.saved.filter((x) => x !== k) : [...s.saved, k]
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(saved))
      } catch {
        /* ignore */
      }
      return { saved }
    }),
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
  goSite: () => set(MULTI ? { view: 'site', yard: false, floor: null, unitId: null, roomId: null, hoverBuilding: null } : { view: 'building', floor: null, unitId: null, roomId: null }),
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
    else if (s.view === 'building' || s.yard) s.goSite()
  },
  setHour: (hour) => set({ hour }),
  setSeason: (season) => set({ season }),
  setFacade: (facadeStyle, facadeColor) => set({ facadeStyle, facadeColor }),
  setBalconies: (balconies) => set({ balconies }),
  labelsHidden: false,
  toggleLabels: () => set((s) => ({ labelsHidden: !s.labelsHidden })),
  floorStyle: 'oak',
  wallStyle: 'white',
  setFinish: (f) => set(f),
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

priceFormat.full = useStore.getState().settings.priceFormat === 'full'
